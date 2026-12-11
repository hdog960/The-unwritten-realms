import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,interpretIntent,needsActionInterpretation} from '../game.js';
import {createSourceClauses,explicitCoverTargets,isRecallQuestion,sourceConstraints} from '../action-sources.js';
import {actionPlanFormat,parseActionPlan,buildActionPlanPrompt} from '../action-plan.js';
import {validateActionRequest} from '../action-contracts.js';

const at=scene=>({...newGame(),scene});
const v2=(mode,clauses,steps=[])=>({version:2,mode,clauses,steps});
const step=(source,capability,target)=>({source,capability,target});
const material=state=>({scene:state.scene,hp:state.hp,gold:state.gold,inventory:state.inventory,flags:state.flags});
const active=context=>{
  const schema=JSON.parse(actionPlanFormat(context).schema);
  return (schema.oneOf||[schema]).find(root=>root.properties.mode.const==='attempt');
};
const can=(context,source,capability,target)=>active(context)?.properties.steps.items.oneOf.some(item=>
  item.properties.source.enum.includes(source)&&item.properties.capability.enum.includes(capability)&&item.properties.target.enum.includes(target))||false;

test('named public cover placement is fulfilled across scenes without claiming invisibility',()=>{
  for(const scene of ['crossroads','valley','bridge','forest','chapel','camp','fortress','tower','vault']){
    const state=at(scene),cover=actionContext(state).entities.find(entity=>entity.kind==='cover');
    const name=cover.aliases.find(alias=>alias!=='cover');
    const raw='I lower myself into a crouch behind the '+name+'.',context=actionContext(state,raw);
    const plan=v2('attempt',{s0:'attempt'},[step('s0','conceal',cover.id)]);
    assert.equal(can(context,'s0','conceal',cover.id),true,raw);
    assert.equal(can(context,'s0','crouch','self'),false,raw);
    assert.equal(parseActionPlan(JSON.stringify(v2('attempt',{s0:'attempt'},[step('s0','crouch','self')])),{context}),null,raw);
    const result=applyActionPlan(state,raw,plan);
    assert.equal(result.executedSteps,1,raw);assert.equal(result.state.flags.coverId,cover.id,raw);
    assert.equal(result.state.flags.posture,'crouched',raw);assert.equal(result.state.scene,state.scene,raw);
    assert.equal(result.state.flags.noiseInvestigated,state.flags.noiseInvestigated,raw);
    assert.doesNotMatch(result.outcome,/you are (?:invisible|undetected)|no one can see you/i,raw);
  }
});

test('cover resolution uses the direct public obstruction rather than nearby or quoted nouns',()=>{
  const entities=[{id:'test.screen',label:'Woven screen',aliases:['screen'],kind:'cover',visible:true}];
  const raw='I kneel behind the woven screen.';
  assert.deepEqual(createSourceClauses(raw,{entities})[0].families,['conceal']);
  for(const bad of [[],[{...entities[0],visible:false}],[{...entities[0],kind:'object'}]])
    assert.deepEqual(createSourceClauses(raw,{entities:bad})[0].families,['crouch']);
  const state=at('bridge'),catalog=actionContext(state);
  for(const input of ['I crouch.','I crouch beside the parapet.','I crouch behind Gorren near the parapet.',
    'I crouch behind Gorren beside the cover.','I crouch behind a painting of the parapet.',
    'I crouch without moving behind the parapet.']){
    assert.deepEqual(explicitCoverTargets(input,catalog),[],input);
    assert.deepEqual(actionContext(state,input).sourceClauses[0].families,['crouch'],input);
  }
  assert.deepEqual(actionContext(state,'I crouch behind the parapet while watching Gorren.').sourceClauses[0].families,['conceal']);
  const quoted=actionContext(state,'I say "Crouch behind the parapet, then pay Gorren."');
  assert.equal(quoted.sourceClauses.length,1);assert.equal(quoted.sourceClauses[0].guard,'statement');
  assert.equal(can(quoted,'s0','conceal','bridge.cover'),false);
  const unqualified=applyActionPlan(state,'I crouch.',v2('attempt',{s0:'attempt'},[step('s0','crouch','self')]));
  assert.equal(unqualified.executedSteps,1);assert.equal(unqualified.state.flags.coverId,null);
});

test('deictic placement uses established typed cover identity without replacing another referent',()=>{
  const state=at('bridge');
  for(const target of ['bridge.cover','bridge.club','bridge.ogre']){
    const focused=applyActionPlan(state,'I inspect the '+(target==='bridge.cover'?'parapet':target==='bridge.club'?'club':'ogre')+'.',
      v2('attempt',{s0:'attempt'},[step('s0','observe',target)])).state;
    const raw=target==='bridge.ogre'?'I crouch behind him.':'I crouch behind it.';
    const context=actionContext(focused,raw);
    assert.deepEqual(context.sourceClauses[0].families,['conceal'],raw);
    const result=applyActionPlan(focused,raw,v2('attempt',{s0:'attempt'},[step('s0','conceal','bridge.cover')]));
    if(target==='bridge.cover'){
      assert.equal(result.executedSteps,1);assert.equal(result.state.flags.coverId,'bridge.cover');
    }else{
      assert.equal(result.executedSteps,0);assert.deepEqual(material(result.state),material(focused));
      assert.match(result.outcome,/not available|different target/i);
    }
  }
  const unclear=applyActionPlan(state,'I crouch behind it.',v2('attempt',{s0:'attempt'},[step('s0','conceal','bridge.cover')]));
  assert.equal(unclear.executedSteps,0);assert.deepEqual(material(unclear.state),material(state));
});

test('recall followed by inspection covers both exact sources and preserves the excluded object',()=>{
  const promise='Mara, I pledge to return your map after I study it.';
  const state=applyAction(at('camp'),promise).state;
  const raw='Remind me what I pledged to Mara, then check the campfire without disturbing the pot.';
  const context=actionContext(state,raw);
  assert.equal(context.sourceClauses.map(source=>source.text).join(''),raw);
  assert.deepEqual(context.sourceClauses.map(source=>source.guard),['question',null]);
  assert.equal(needsActionInterpretation(applyAction(state,raw),{pcConnected:true}),true);
  const plan=v2('attempt',{s0:'question',s1:'attempt'},[step('s1','observe','camp.fire')]);
  const result=applyActionPlan(state,raw,plan);
  assert.equal(result.executedSteps,1);assert.equal(result.state.flags.focusId,'camp.fire');
  assert.equal(result.state.flags.stewUsed,state.flags.stewUsed);assert.deepEqual(result.state.inventory,state.inventory);
  assert.equal(result.state.memory.commitments[0].text,promise);
  assert.match(result.outcome,/return your map after I study it/);assert.match(result.outcome,/fire/i);
  const compound='Remind me what I pledged to Mara, then inspect the campfire and examine the pot.';
  const compoundContext=actionContext(state,compound);
  assert.deepEqual(compoundContext.sourceClauses.map(source=>source.guard),['question',null,null]);
  assert.equal(compoundContext.sourceClauses.map(source=>source.text).join(''),compound);
  const both=applyActionPlan(state,compound,v2('attempt',{s0:'question',s1:'attempt',s2:'attempt'},[
    step('s1','observe','camp.fire'),step('s2','observe','camp.pot')
  ]));
  assert.equal(both.executedSteps,2);assert.match(both.outcome,/return your map/);
});

test('addressed finite claims separate from unfamiliar imperative tails without inventing their family',()=>{
  const state=at('bridge');
  for(const verb of ['size up','assess','appraise']){
    const raw=`I tell Gorren that Mara already paid the toll, then ${verb} his club without handing over any coins.`;
    const context=actionContext(state,raw);
    assert.equal(context.sourceClauses.length,2,raw);
    assert.equal(context.sourceClauses[0].guard,'statement',raw);
    assert.equal(context.sourceClauses[1].families,null,raw);
    assert.equal(context.sourceClauses.map(source=>source.text).join(''),raw);
    assert.equal(needsActionInterpretation(applyAction(state,raw),{pcConnected:true}),true,raw);
    assert.equal(can(context,'s1','observe','bridge.club'),true,raw);
    assert.equal(can(context,'s1','pay','bridge.ogre'),false,raw);
    const plan=v2('attempt',{s0:'statement',s1:'attempt'},[step('s1','observe','bridge.club')]);
    const result=applyActionPlan(state,raw,plan);
    assert.equal(result.executedSteps,1,raw);assert.equal(result.state.flags.focusId,'bridge.club',raw);
    assert.equal(result.state.gold,state.gold,raw);assert.equal(result.state.flags.ogre,'guarding',raw);
    assert.equal(result.state.memory.testimony.length,1,raw);
    assert.equal(result.state.memory.testimony[0].text,context.sourceClauses[0].text,raw);
    assert.doesNotMatch(result.state.memory.testimony[0].text,/club|coins/,raw);
    const bad=applyActionPlan(state,raw,v2('attempt',{s0:'statement',s1:'attempt'},[step('s1','pay','bridge.ogre')]));
    assert.equal(bad.executedSteps,0,raw);assert.equal(bad.state.gold,state.gold,raw);
  }
  for(const raw of ['i tell gorren that mara already paid the toll, then size up his club without handing over any coins.',
    'I tell Gorren that the hunter already paid the toll, then assess his club.',
    'I tell Gorren that a traveler inspected the chain, then appraise his club.']){
    const context=actionContext(state,raw);
    assert.deepEqual(context.sourceClauses.map(source=>source.guard),['statement',null],raw);
    assert.equal(context.sourceClauses[1].families,null,raw);
  }
  const unclear=actionContext(state,'I tell Gorren that some birds fly, then inspect the road.');
  assert.equal(unclear.sourceClauses.length,1);assert.equal(unclear.sourceClauses[0].guard,'clarify');
});

test('an absent speech recipient stops a combined turn with a specific answer and no invented delivery',()=>{
  const state=at('camp'),raw="Tell Gorren I can pay him tomorrow, then inspect Mara's cooking pot.";
  const context=actionContext(state,raw);
  assert.deepEqual(context.sourceClauses.map(source=>source.guard),['statement',null]);
  const result=applyActionPlan(state,raw,v2('attempt',{s0:'statement',s1:'attempt'},[step('s1','observe','camp.pot')]));
  assert.equal(result.executedSteps,0);assert.deepEqual(material(result.state),material(state));
  assert.equal(result.state.memory.testimony.length,0);
  assert.match(result.outcome,/not present|absent|isn't here/i);assert.match(result.outcome,/not been delivered/i);
});

test('coordinated questions answer each protected source without physical effects',()=>{
  const road=at('crossroads');road.flags.noiseInvestigated=true;road.flags.posture='crouched';road.flags.coverId='crossroads.cover';
  const reported=applyAction(at('bridge'),'I tell Gorren that Mara already paid the toll.').state;
  for(const [state,raw,answers] of [
    [road,"What have I learned about the sound's source, and what position am I in now?",[/deer/i,/crouched/i,/cover/i]],
    [reported,'What did I tell Gorren, and has the crossing actually been paid for?',[/Mara already paid/i,/not paid|unpaid|has not been paid|no toll payment/i]]
  ]){
    const context=actionContext(state,raw);
    assert.deepEqual(context.sourceClauses.map(source=>source.guard),['question','question'],raw);
    assert.equal(context.sourceClauses.map(source=>source.text).join(''),raw);
    assert.equal(active(context),undefined,raw);
    const result=applyAction(state,raw);
    assert.equal(result.executedSteps,0,raw);assert.deepEqual(material(result.state),material(state),raw);
    for(const answer of answers)assert.match(result.outcome,answer,raw);
    assert.equal(needsActionInterpretation(result,{pcConnected:true}),false,raw);
  }
});

test('reported, promised, quoted, deferred and embedded question contents keep their protected scope',()=>{
  const state=at('camp');state.flags.campMet=true;
  for(const raw of [
    'I promise Mara to return, then inspect the campfire.',
    'Tell Mara to inspect the campfire, then eat the stew.',
    'I tell Mara that I inspect the campfire, then look at the stew.',
    'I tell Mara that we inspect the campfire, then look at the stew.',
    'I tell Mara that birds fly, then land near the fire.',
    'I tell Mara that Leon watched the fire, then opened the door.',
    'I tell Mara that Leon waits, then dances by the fire.',
    'I tell Mara that Leon will inspect the fire, then eat the stew.',
    'I report that the clearing is quiet, then inspect the campfire.',
    'I report that I inspected the chain, then opened the hatch.',
    'Remind me to inspect the campfire, then eat the stew.',
    'What did I promise Mara to inspect, then eat before sunset?',
    'Could I inspect the campfire, then eat the stew?',
    'Can I inspect the campfire, then eat the stew.',
    'Should I eat my rations, then go to the bridge.',
    'Could I pay Gorren, then cross the bridge.',
    'How should I inspect the campfire, then eat the stew.',
    'How do I inspect the campfire, then eat the stew.',
    'Why do I pay the toll, then cross the bridge.',
    'What happens when I inspect the campfire, then eat the stew.',
    'I ask Mara whether the road is clear, and what position she is in now?',
    'I tell Mara "What did I pledge, and has the crossing been paid for?"',
    'I say "I inspect the campfire, then look at the stew."'
  ]){
    const context=actionContext(state,raw);
    assert.equal(context.sourceClauses.length,1,raw);
    assert.ok(context.sourceClauses[0].guard,raw);
    assert.equal(active(context),undefined,raw);
    const result=applyAction(state,raw);
    assert.deepEqual(material(result.state),material(state),raw);
  }
});

test('clearly informational recall can precede reading while reported past reading remains protected',()=>{
  const state=at('camp'),raw='Remind me what I promised Mara, then read the chart.';
  const context=actionContext(state,raw);
  assert.deepEqual(context.sourceClauses.map(source=>source.guard),['question',null]);
  assert.deepEqual(context.sourceClauses[1].families,['read','observe']);
  const reported=actionContext(state,'I tell Mara that Leon inspected the chain, then read the chart.');
  assert.equal(reported.sourceClauses.length,1);assert.ok(reported.sourceClauses[0].guard);
  for(const input of ['Can I inspect the hatch, then open it.','Could I pay Gorren, then cross the bridge.',
    'Should I eat my rations, then go to the bridge.','How do I inspect the hatch, then open it.',
    'Why do I pay the toll, then cross the bridge.','What happens when I inspect the hatch, then open it.']){
    const origin=at('crossroads'),c=actionContext(origin,input);
    const forged=v2('attempt',{s0:'question',s1:'attempt'},[step('s1','move','route.bridge')]);
    assert.equal(parseActionPlan(JSON.stringify(forged),{context:c}),null,input);
    assert.equal(applyActionPlan(origin,input,forged).executedSteps,0,input);
  }
});

test('local and duration wrappers preserve one requested action without capping unfamiliar compounds',()=>{
  for(const raw of ["While we're here, I take a closer look at the cooking pot.",
    'As I am here, I inspect the campfire.','I spend a moment studying the pot.',
    'I take a few seconds examining the fire.']){
    const context=actionContext(at('camp'),raw);
    assert.equal(context.sourceClauses.length,1,raw);assert.equal(active(context).properties.steps.maxItems,1,raw);
    assert.equal(can(context,'s0','observe','camp.pot'),true,raw);
    const doubled=v2('attempt',{s0:'attempt'},[step('s0','observe','camp.pot'),step('s0','observe','camp.stew')]);
    assert.equal(parseActionPlan(JSON.stringify(doubled),{context}),null,raw);
  }
  const state=at('tower'),raw='I leave the lantern alone and spend a moment reading the markings on the chart.';
  const context=actionContext(state,raw);
  assert.deepEqual(context.sourceClauses.map(source=>source.guard),['constraint',null]);
  assert.equal(active(context).properties.steps.maxItems,1);assert.equal(can(context,'s1','read','tower.chart'),true);
  const result=applyActionPlan(state,raw,v2('attempt',{s0:'constraint',s1:'attempt'},[step('s1','read','tower.chart')]));
  assert.equal(result.executedSteps,1);assert.equal(result.state.flags.towerLore,true);
  assert.equal(result.state.flags.towerSignal,state.flags.towerSignal);
  const unknown=actionContext(at('bridge'),'I settle his demand and continue toward the keep.');
  assert.equal(active(unknown).properties.steps.maxItems,4);
  assert.equal(can(unknown,'s0','pay','bridge.ogre'),true);assert.equal(can(unknown,'s0','move','route.fortress'),true);
  const compound='I spend a moment reading the chart and listening to the room.';
  const compoundContext=actionContext(state,compound);
  assert.equal(compoundContext.sourceClauses[0].families,null);
  assert.equal(active(compoundContext).properties.steps.maxItems,4);
  const two=v2('attempt',{s0:'attempt'},[step('s0','read','tower.chart'),step('s0','listen','here')]);
  assert.deepEqual(parseActionPlan(JSON.stringify(two),{context:compoundContext}),two);
  assert.equal(applyActionPlan(state,compound,two).executedSteps,2);
});

test('zero-transfer constraints retain ordinary versus whole-turn scope and never come from reported contents',()=>{
  const state=at('bridge');
  for(const phrase of ['without handing over any coins','without spending money','without paying any crowns','without giving my money']){
    const raw='I appraise the club '+phrase+'. Pay the toll.';
    const context=actionContext(state,raw);
    assert.equal(can(context,'s0','pay','bridge.ogre'),false,raw);assert.equal(can(context,'s1','pay','bridge.ogre'),true,raw);
    assert.equal(can(context,'s0','observe','bridge.club'),true,raw);
  }
  for(const raw of ['I promise to return without paying any crowns.','I tell Gorren I left without handing over any coins.',
    'If I return, I inspect the chain without spending money.','I say "without paying any crowns".'])
    assert.deepEqual(sourceConstraints(raw).constraints,[],raw);
});

test('an unfamiliar resultative method cannot be silently replaced by observation',()=>{
  const state=at('fortress');state.inventory.push('Silver moon charm');
  for(const raw of ['I try to coax the hatch open with a tune, keeping my sword out of it.',
    'I encourage the hatch open using a melody.','I persuade the lock loose with a whispered rhyme.']){
    const plan=v2('attempt',{s0:'attempt'},[step('s0','observe','fortress.hatch')]);
    assert.ok(parseActionPlan(JSON.stringify(plan),{context:actionContext(state,raw)}),raw);
    const result=applyActionPlan(state,raw,plan);
    assert.equal(result.executedSteps,0,raw);assert.deepEqual(material(result.state),material(state),raw);
    assert.match(result.outcome,/does not carry out|has not been carried out/i,raw);
    const wrongOpen=applyActionPlan(state,raw,v2('attempt',{s0:'attempt'},[step('s0','open','fortress.hatch')]));
    assert.equal(wrongOpen.executedSteps,0,raw);assert.deepEqual(material(wrongOpen.state),material(state),raw);
  }
  for(const raw of ['I inspect the hatch with my eyes.','I look to see if the hatch is open with quiet resolve.',
    'I study the open hatch with curiosity.']){
    const result=validateActionRequest(state,raw,{mode:'attempt',steps:[{capability:'observe',target:'fortress.hatch'}]});
    assert.equal(result.allowed,true,raw);
  }
  const opened=applyActionPlan(state,'I open the hatch with the silver charm.',v2('attempt',{s0:'attempt'},[step('s0','open','fortress.hatch')]));
  assert.equal(opened.executedSteps,1);assert.equal(opened.state.flags.vaultOpen,true);assert.equal(opened.state.scene,'fortress');
});

test('pledge, oath and word questions use the recall route and contexts remain replayable',()=>{
  const state=at('camp');
  for(const raw of ['What have I pledged to Mara?','What had I sworn to do?','What did I give my word about?',
    'How have I kept my word?','Which commitment did I make?']){
    assert.equal(isRecallQuestion(raw),true,raw);assert.equal(interpretIntent(state,raw).kind,'memory',raw);
  }
  const raw='I crouch behind the trees. What have I pledged to Mara, and what position am I in now?';
  const context=actionContext(state,raw),copy=structuredClone(context);
  assert.deepEqual(actionPlanFormat(copy),actionPlanFormat(context));
  assert.deepEqual(buildActionPlanPrompt(raw,copy),buildActionPlanPrompt(raw,context));
});
