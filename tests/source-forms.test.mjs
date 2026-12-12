import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,interpretIntent,loadGame,memoryFor,needsActionInterpretation} from '../game.js';
import {parseActionPlan} from '../action-plan.js';
import {createSourceClauses,sourceDispositionOptions} from '../action-sources.js';

const travel=(state,input)=>applyAction(state,input).state;
const bridge=()=>travel(newGame(),'Approach the bridge');
const camp=()=>travel(travel(newGame(),'Enter the forest'),'Follow the smoke');
const keep=()=>travel(travel(bridge(),'Pay the ogre three crowns'),'Cross to the keep');
const material=state=>({scene:state.scene,hp:state.hp,gold:state.gold,inventory:state.inventory,flags:state.flags});
const plan=(mode,clauses,steps=[])=>({version:2,mode,clauses,steps});
const step=(source,capability,target)=>({source,capability,target});

for(const input of [
  'Mara, I promise to return here after visiting the chapel and tell you what I learn.',
  'I promise to remember what you told me yesterday.',
  'I pledge to ask the watchman about the earlier warning.',
  'I swear I will return if the bridge is still standing.',
  'Mara, I hereby promise to report what the chapel contains.'
])test('a present commitment keeps its outer speech act: '+input,()=>{
  const state=camp(),context=actionContext(state,input);
  assert.equal(context.sourceClauses.length,1);
  assert.equal(context.sourceClauses[0].guard,'promise');
  assert.equal(interpretIntent(state,input).kind,'promise');
  const proposal=plan('promise',{s0:'promise'});
  assert.deepEqual(parseActionPlan(JSON.stringify(proposal),{context}),proposal);
  for(const result of [applyAction(state,input),applyActionPlan(state,input,proposal)]){
    assert.deepEqual(material(result.state),material(state));
    assert.equal(result.state.memory.commitments.length,1);
    assert.deepEqual(result.state.memory.commitments[0].audience,['mara']);
    assert.equal(result.state.memory.commitments[0].text,input);
    assert.equal(result.state.memory.commitments[0].status,'open');
    const saved=structuredClone(result.state);saved.history=[];
    const restored=loadGame(JSON.stringify(saved));
    assert.match(memoryFor(restored,'What did I promise Mara?').summary,/promise|commitment/i);
    assert.equal(restored.memory.commitments[0].text,input);
  }
});

test('recall queries retrieve records through direct and v2 question paths, without repeating their contents',()=>{
  const promised='I promise Mara I will inspect the chapel.';
  const state=travel(camp(),promised);
  state.history=[];
  for(const input of ['What did I promise Mara?','Do you remember my promise?','Mara, what did I promise you?']){
    const context=actionContext(state,input);
    assert.equal(context.sourceClauses[0].guard,'question');
    for(const result of [applyAction(state,input),applyActionPlan(state,input,plan('question',{s0:'question'}))]){
      assert.deepEqual(material(result.state),material(state));
      assert.equal(result.intent.kind,'memory');
      assert.match(result.outcome,/inspect the chapel/);
      assert.equal(result.state.memory.commitments.length,1);
    }
  }
});

test('reports, quotation and past commitments cannot become new promises or embedded physical actions',()=>{
  const state=camp();
  for(const input of [
    'I tell Mara what I promised earlier.',
    'I say "I promise to attack the ogre after I ask what happened."',
    'Mara, I report that I promised to pay the toll yesterday.',
    'I promised to return after the rain.',
    'The hunter says "Take the stew and leave."',
    '"Pay the ogre; attack him."'
  ]){
    const context=actionContext(state,input);
    assert.equal(context.sourceClauses.length,1,input);
    assert.equal(context.sourceClauses[0].guard,'statement',input);
    const forged=plan('attempt',{s0:'attempt'},[step('s0','eat','camp.stew')]);
    assert.equal(parseActionPlan(JSON.stringify(forged),{context}),null,input);
    const result=applyActionPlan(state,input,plan('statement',{s0:'statement'}));
    assert.deepEqual(material(result.state),material(state),input);
    assert.equal(result.state.memory.commitments.length,0,input);
  }
});

test('a completed spoken sentence separates from a following explicit command without splitting quoted contents',()=>{
  const state=bridge();
  for(const input of [
    'I say "Leave the chain alone." Inspect the chain.',
    'I say, "The road is clear." Then inspect the campfire.',
    'I say "Leave the chain alone." And then I inspect the chain.',
    'I say “Pay nothing; do not attack.” I inspect the hoist.',
    "I say 'Don't pay. Don't attack.' Inspect the chain.",
    'I say "He said \'Stop.\' Never pay." Inspect the chain.'
  ]){
    const context=actionContext(state,input);
    assert.equal(context.sourceClauses.length,2,input);
    assert.equal(context.sourceClauses[0].guard,'statement',input);
    assert.equal(context.sourceClauses[1].guard,null,input);
    assert.deepEqual(context.sourceClauses[1].families,['observe','peek','read'],input);
    assert.equal(context.sourceClauses.map(source=>source.text).join(''),input);
  }
  const attributed='"Pay me." says the ogre.';
  assert.equal(actionContext(state,attributed).sourceClauses.length,1);
});

test('embedded question vocabulary does not turn an observation into an information request',()=>{
  const state=bridge();
  for(const input of [
    'Inspect what remains of the chain.',
    'Examine the brake that might hold the slab.',
    'Study the chain that could break.',
    'Look to see if Gorren is watching.',
    'Inspect the inscription "What did I promise?"'
  ]){
    const context=actionContext(state,input);
    assert.equal(context.sourceClauses[0].guard,null,input);
    assert.ok(sourceDispositionOptions(context.sourceClauses[0]).includes('attempt'),input);
    assert.equal(interpretIntent(state,input).kind,'inspect',input);
  }
});

test('source constraints do not inherit an unrelated legacy classifier guess',()=>{
  const sources=createSourceClauses('Inspect what remains of the chain.',{classify:()=>({kind:'memory'})});
  assert.equal(sources[0].guard,null);
  assert.deepEqual(sourceDispositionOptions(sources[0]),['attempt','clarify']);
});

test('questions and speculative head forms remain nonexecuting across paraphrases',()=>{
  const state=bridge();
  for(const input of [
    'Could I attack the ogre?',
    'What would I need to pay the toll?',
    'I am just considering an attack on the ogre.',
    'I am only pretending to attack the ogre.',
    'I wonder whether the chain would snap.',
    'I wonder if the chain would snap.',
    'I ask the ogre if I can shoot the chain.',
    'I ask the ogre whether he can move aside.'
  ]){
    const context=actionContext(state,input);
    assert.equal(context.sourceClauses[0].guard,'question',input);
    assert.equal(parseActionPlan(JSON.stringify(plan('attempt',{s0:'attempt'},[step('s0','attack','bridge.ogre')])),{context}),null,input);
    assert.deepEqual(material(applyAction(state,input).state),material(state),input);
  }
});

test('auxiliary-looking imperatives do not become hard information requests',()=>{
  const state=bridge();
  for(const input of ['Have a look at the chain.','Have another look at the hoist.','Do a quick check of the chain.','Do a careful inspection of the brake.']){
    const context=actionContext(state,input);
    assert.equal(context.sourceClauses[0].guard,null,input);
    assert.ok(sourceDispositionOptions(context.sourceClauses[0]).includes('attempt'),input);
    const proposal=plan('attempt',{s0:'attempt'},[step('s0','observe',input.includes('hoist')||input.includes('brake')?'bridge.hoist':'bridge.chain')]);
    assert.deepEqual(parseActionPlan(JSON.stringify(proposal),{context}),proposal,input);
  }
  for(const input of ['Have I paid the ogre','Do I have to pay','Can I examine the chain','Could we inspect the hoist']){
    const context=actionContext(state,input);
    assert.equal(context.sourceClauses[0].guard,'question',input);
    assert.equal(parseActionPlan(JSON.stringify(plan('attempt',{s0:'attempt'},[step('s0','pay','bridge.ogre')])),{context}),null,input);
  }
});

test('present choices remain immediate commands while explicit deferred choices do not execute',()=>{
  const state=bridge();
  for(const input of ['I choose to inspect the chain now.','I decide to inspect the hoist.','We choose to examine the chain.']){
    const context=actionContext(state,input);
    assert.equal(context.sourceClauses[0].guard,null,input);
    assert.deepEqual(context.sourceClauses[0].families,['observe','peek','read'],input);
    const target=input.includes('hoist')?'bridge.hoist':'bridge.chain';
    const proposal=plan('attempt',{s0:'attempt'},[step('s0','observe',target)]);
    const result=applyActionPlan(state,input,proposal);
    assert.equal(result.executedSteps,1,input);assert.equal(result.state.flags.bridgeInspected,true,input);
    assert.equal(result.state.gold,state.gold,input);assert.equal(result.state.scene,state.scene,input);
  }
  for(const input of ['I choose to inspect the chain tomorrow.','I decide to examine the hoist later.','I will decide whether to inspect the chain.','I choose whether to pay after seeing the bridge.']){
    const context=actionContext(state,input);
    assert.equal(context.sourceClauses[0].guard,'conditional',input);
    assert.equal(parseActionPlan(JSON.stringify(plan('attempt',{s0:'attempt'},[step('s0','observe','bridge.chain')])),{context}),null,input);
    assert.deepEqual(material(applyAction(state,input).state),material(state),input);
  }
});

test('future decisions and conditions are held without borrowing their action verbs',()=>{
  const state=keep();
  for(const input of [
    'I’ll decide about going down after I can see the stairs.',
    'I will choose whether to descend once the hatch opens.',
    'I plan to descend tomorrow.',
    'If the hatch opens, I descend.',
    'When the hatch opens, I descend.',
    'I descend if the lock is open.'
  ]){
    const context=actionContext(state,input);
    assert.equal(context.sourceClauses[0].guard,'conditional',input);
    assert.equal(parseActionPlan(JSON.stringify(plan('attempt',{s0:'attempt'},[step('s0','move','route.vault')])),{context}),null,input);
    assert.deepEqual(material(applyAction(state,input).state),material(state),input);
  }
});

test('instrument-first commands constrain the operative family and retain the actual tool',()=>{
  const state=keep();state.inventory.push('Silver moon charm');
  const input='Use the silver charm to unlock the hatch, but keep me in the throne room. I’ll decide about going down after I can see the stairs.';
  const context=actionContext(state,input);
  assert.equal(context.sourceClauses.length,2);
  assert.deepEqual(context.sourceClauses[0].families,['open']);
  assert.equal(context.sourceClauses[1].guard,'conditional');
  assert.equal(context.sourceClauses.map(source=>source.text).join(''),input);
  const proposal=plan('attempt',{s0:'attempt',s1:'conditional'},[step('s0','open','fortress.hatch')]);
  const result=applyActionPlan(state,input,proposal);
  assert.equal(result.executedSteps,1);assert.equal(result.state.flags.vaultOpen,true);
  assert.equal(result.state.scene,'fortress');assert.deepEqual(result.state.inventory,state.inventory);
  assert.equal(result.state.hp,state.hp);assert.equal(result.state.gold,state.gold);
  assert.equal(parseActionPlan(JSON.stringify(plan('attempt',{s0:'attempt',s1:'conditional'},[
    step('s0','open','fortress.hatch'),step('s0','observe','self')
  ])),{context}),null);
  const wrongTool='Use the sword to unlock the hatch.';
  const blocked=applyActionPlan(state,wrongTool,plan('attempt',{s0:'attempt'},[step('s0','open','fortress.hatch')]));
  assert.equal(blocked.executedSteps,0);assert.deepEqual(material(blocked.state),material(state));
  assert.match(blocked.outcome,/tool|method|differs/i);
});

test('instrument-first sequencing retains one source for each explicit action',()=>{
  const state=keep();state.inventory.push('Silver moon charm');
  const input='Use the silver charm to unlock the hatch, then descend the stairs.';
  const context=actionContext(state,input);
  assert.deepEqual(context.sourceClauses.map(source=>source.families),[['open'],['move']]);
  const result=applyActionPlan(state,input,plan('attempt',{s0:'attempt',s1:'attempt'},[
    step('s0','open','fortress.hatch'),step('s1','move','route.vault')
  ]));
  assert.equal(result.executedSteps,2);assert.equal(result.state.scene,'vault');
  assert.deepEqual(result.state.inventory,state.inventory);assert.equal(result.state.hp,state.hp);
});

test('money retention can coexist with a later observation without becoming payment or an invented inventory operation',()=>{
  const state=bridge(),input='Keep the three crowns in my purse. Take a look at the wooden part that stops the hoist turning.';
  const context=actionContext(state,input);
  assert.equal(context.sourceClauses[0].guard,null,'Unfamiliar retention wording remains model-interpreted.');
  const proposal=plan('attempt',{s0:'cancel',s1:'attempt'},[step('s1','observe','bridge.hoist')]);
  const result=applyActionPlan(state,input,proposal);
  assert.equal(result.executedSteps,1);assert.equal(result.state.flags.bridgeInspected,true);
  assert.equal(result.state.gold,state.gold);assert.equal(result.state.flags.ogre,'guarding');
  assert.equal(result.state.history.at(-2).text,input);assert.match(result.outcome,/brake|retaining peg/);
});

test('cancellation remains distinct from a question and revokes an instrument-first action before effects',()=>{
  const state=keep();state.inventory.push('Silver moon charm');
  const input='Use the silver charm to unlock the hatch. Do not use the charm to unlock it.';
  const context=actionContext(state,input);
  assert.equal(context.sourceClauses[1].guard,'cancel');
  const result=applyActionPlan(state,input,plan('attempt',{s0:'attempt',s1:'cancel'},[step('s0','open','fortress.hatch')]));
  assert.equal(result.executedSteps,0);assert.deepEqual(material(result.state),material(state));
  assert.match(result.outcome,/refusal|cancel|conflict/i);
  for(const refusal of ['Do not promise anything.','I emphatically refuse to attack the ogre.','Please do not attack the ogre.']){
    assert.equal(actionContext(state,refusal).sourceClauses[0].guard,'cancel',refusal);
    assert.equal(interpretIntent(state,refusal).kind,'cancelled',refusal);
  }
});

test('direct entry resolves complete mixed turns without dropping independent speech or questions',()=>{
  for(const [input,record] of [
    ['I promise Mara that I will listen. Inspect the campfire.','promise'],
    ['I tell Mara that the path was quiet. Look at the stew pot.','statement'],
    ['I say, "The road is clear." Then inspect the campfire.','statement'],
    ['What did I promise Mara? Inspect the campfire.','question'],
    ['Inspect the campfire. I promise Mara I will return.','promise']
  ]){
    const state=camp(),result=applyAction(state,input);
    assert.equal(result.executedSteps,1,input);assert.equal(result.freeform,false,input);
    assert.equal(result.state.scene,state.scene,input);
    assert.deepEqual(result.state.inventory,state.inventory,input);
    assert.equal(result.state.flags.hunterMap,false,input);
    assert.equal(result.state.memory.commitments.length,record==='promise'?1:0,input);
    assert.equal(result.state.memory.testimony.length,record==='question'?0:1,input);
    if(record!=='question')assert.deepEqual(result.state.memory.testimony[0].audience,['mara'],input);
    else assert.match(result.outcome,/no recorded promise/i,input);
    assert.equal(result.state.turn,state.turn+1,input);
    assert.equal(result.state.history.at(-2).text,input,input);
    assert.equal(result.state.history.at(-1).canonical,result.outcome,input);
    assert.equal(loadGame(JSON.stringify(result.state)).history.at(-2).text,input,input);
    assert.equal(needsActionInterpretation(result,{pcConnected:true}),false,input);
  }
});

test('ambiguous reported content still asks for clarification without partial speech or physical effects',()=>{
  for(const [state,input] of [
    [camp(),'I report that the clearing is quiet, then inspect the campfire.'],
    [camp(),'I say that I inspect the campfire, then look at the stew.']
  ]){
    const result=applyAction(state,input);
    assert.equal(result.recordedClarification,true,input);
    assert.equal(result.executedSteps,0,input);assert.equal(result.freeform,false,input);
    assert.deepEqual(material(result.state),material(state),input);
    assert.deepEqual(result.state.memory,state.memory,input);
    assert.equal(result.state.history.at(-2).text,input,input);
    assert.match(result.outcome,/separate turns|neither part/i,input);
    assert.equal(result.state.history.at(-1).canonical,result.outcome,input);
    assert.equal(loadGame(JSON.stringify(result.state)).history.at(-2).text,input,input);
    assert.equal(needsActionInterpretation(result,{pcConnected:true}),false,input);
    assert.equal(needsActionInterpretation(result,{pcConnected:false}),false,input);
  }
});

test('an unresolved mixed action reaches planning without committing its preceding report or question',()=>{
  for(const input of ['I report that the road is clear. Walk to the forest.','Can I eat the stew? Assess the pot from here.']){
    const state=camp(),result=applyAction(state,input);
    assert.equal(result.executedSteps,0,input);
    assert.deepEqual(material(result.state),material(state),input);
    assert.deepEqual(result.state.memory,state.memory,input);
    assert.equal(needsActionInterpretation(result,{pcConnected:true}),true,input);
  }
});

test('quoted reported actions and the contents of a present promise retain their speech scope',()=>{
  const state=camp();
  for(const [input,kind] of [
    ['I promise Mara to return, then inspect the campfire.','promise'],
    ['I promise to inspect the campfire and look at the stew tomorrow.','promise'],
    ['I tell Mara "I inspect the campfire, then look at the stew."','statement'],
    ['I report that I inspected the chain, then opened the hatch.','statement']
  ]){
    const context=actionContext(state,input);
    assert.equal(context.sourceClauses.length,1,input);assert.equal(context.sourceClauses[0].guard,kind,input);
    const result=applyAction(state,input);
    assert.ok(!result.recordedClarification,input);assert.deepEqual(material(result.state),material(state),input);
    assert.equal(result.state.memory.commitments.length,kind==='promise'?1:0,input);
    if(kind==='promise'){
      assert.equal(result.state.memory.commitments[0].text,input);
      assert.equal(result.state.memory.commitments[0].status,'open');
    }else assert.equal(result.state.memory.testimony.at(-1).text,input);
  }
});

test('confirmed legacy interpretation cannot bypass the original mixed request boundary',()=>{
  const state=camp(),original='I promise Mara I will return. Eat the stew.';
  const result=applyAction(state,'Eat some stew',{originalInput:original,interpretationSource:'model proposal confirmed by player',confirmedProposal:true});
  assert.equal(result.recordedClarification,true);assert.equal(result.executedSteps,0);
  assert.deepEqual(material(result.state),material(state));assert.deepEqual(result.state.memory,state.memory);
  assert.equal(result.state.history.at(-2).text,original);
});

test('a direct v2 plan answers its separate question before executing the positive command',()=>{
  const state=camp(),input='What did I promise Mara? Inspect the campfire.';
  const result=applyActionPlan(state,input,plan('attempt',{s0:'question',s1:'attempt'},[step('s1','observe','camp.fire')]));
  assert.equal(result.executedSteps,1);
  assert.equal(result.state.scene,state.scene);assert.deepEqual(result.state.inventory,state.inventory);
  assert.equal(result.state.memory.commitments.length,0);
  assert.equal(result.state.flags.focusId,'camp.fire');
  assert.equal(result.state.history.at(-2).text,input);assert.match(result.outcome,/no recorded promise/i);
  assert.ok(result.outcome.indexOf('no recorded promise')<result.outcome.indexOf('careful look'));
  assert.equal(needsActionInterpretation(result,{pcConnected:true}),false);
});

test('app planning dispatch preserves ordinary free-text interpretation and respects complete plans and authored suggestions',()=>{
  const state=bridge(),unresolved=applyAction(state,'I assess the timber against the river current.');
  assert.equal(needsActionInterpretation(unresolved,{pcConnected:true}),true);
  const plain={freeform:false,intent:{kind:'action'}};
  assert.equal(needsActionInterpretation(plain,{pcConnected:true}),true);
  assert.equal(needsActionInterpretation(plain,{pcConnected:true,authoredSuggestion:true}),false);
  assert.equal(needsActionInterpretation(plain,{pcConnected:false}),false);
  assert.equal(needsActionInterpretation({...plain,plan:{mode:'attempt',steps:[]}},{pcConnected:true}),false);
  assert.equal(needsActionInterpretation({...plain,intent:{kind:'question'}},{pcConnected:true}),false);
});
