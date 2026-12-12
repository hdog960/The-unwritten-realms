import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,loadGame} from '../game.js';
import {createSourceClauses,sourceClauseContent} from '../action-sources.js';
import {actionPlanFormat,parseActionPlan,uncommittedPlanFeedback} from '../action-plan.js';
import {planningRestrictionsFor} from '../action-contracts.js';
import {getActionBinding} from '../world-affordances.js';
import {materialSnapshot} from '../world-memory.js';

const act=(state,input)=>applyAction(state,input).state;
const follow=commands=>commands.reduce(act,newGame());
const forest=()=>follow(['Enter the forest']);
const vault=()=>follow(['Follow the bell','Enter the chapel','Take the relic','Return to the valley','Return to the road',
  'Approach the bridge','Pay the ogre three crowns','Cross toward the keep','Open the hatch','Descend to the moon vault','Read the inscriptions']);
function proposal(state,input,steps){
  const context=actionContext(state,input);
  return {version:2,mode:'attempt',clauses:Object.fromEntries(context.sourceClauses.map(source=>[source.id,source.guard||'attempt'])),
    steps:steps.map(([source,capability,target])=>({source:'s'+source,capability,target}))};
}

test('route-taking and a subsequent information directive preserve both requested sources',()=>{
  const state=newGame(),input='Take the narrow trail into the pines, then tell me what this new place is like.';
  const context=actionContext(state,input),plan=proposal(state,input,[[0,'move','route.forest']]);
  assert.equal(context.sourceClauses.map(source=>source.text).join(''),input);
  assert.deepEqual(context.sourceClauses.map(source=>[source.families,source.guard]),[[['move'],null],[null,'question']]);
  assert.deepEqual(parseActionPlan(JSON.stringify(plan),{context}),plan);
  assert.match(actionPlanFormat(context).schema,/route\.forest/);
  const result=applyActionPlan(state,input,plan);
  assert.equal(result.executedSteps,1);assert.equal(result.state.scene,'forest');
  assert.deepEqual(result.completedSourceIds,['s0','s1']);
  assert.match(result.outcome,/Thornwood/);assert.match(result.outcome,/smoke/);
  assert.equal(result.state.history.at(-2).text,input);assert.ok(loadGame(result.state));
  for(const input of ['Take the branch from the trail.','Take the branch by the trail.','Take the branch behind the road.','Take the road map.','Take the trail marker.'])
    assert.deepEqual(actionContext(forest(),input).sourceClauses[0].families,['take'],input);
  assert.deepEqual(actionContext(state,'Take a look at the pines.').sourceClauses[0].families,['observe','peek','read']);
  assert.deepEqual(actionContext(state,'Take cover.').sourceClauses[0].families,['conceal']);
  assert.deepEqual(actionContext(state,'Take cover by the trail.').sourceClauses[0].families,['conceal']);
  assert.deepEqual(actionContext(state,'Take a look by the road.').sourceClauses[0].families,['observe','peek','read']);
});

test('present action-to-question boundaries keep quoted, promised and procedural sequences protected',()=>{
  for(const input of ['Open the hatch, then tell me whether it is open.',
    'I settle into the reeds, then describe what is visible.']){
    const sources=createSourceClauses(input);
    assert.equal(sources.length,2,input);assert.equal(sources[1].guard,'question');
    assert.equal(sources.map(source=>source.text).join(''),input);
  }
  for(const [input,guard] of [
    ['Could I take the trail, then tell me what the new place is like?','question'],
    ['How do I open the hatch, then tell me whether it is open.','question'],
    ['I promise to take the trail, then tell me what the new place is like.','promise'],
    ['I say "Take the trail, then tell me what the new place is like."','statement'],
    ['If I open the hatch, then tell me whether it is open.','conditional']
  ]){
    const sources=createSourceClauses(input);
    assert.equal(sources.length,1,input);assert.equal(sources[0].guard,guard,input);
  }
});

test('neutral context and collective route preservation allow the requested branch acquisition only',()=>{
  const state=forest(),input='There is a usable length of wood here. Pick up that branch for me; leave the paths alone.';
  const context=actionContext(state,input),plan=proposal(state,input,[[1,'take','forest.branch']]);
  assert.deepEqual(context.sourceClauses.map(source=>source.guard),['statement',null,'constraint']);
  assert.deepEqual(parseActionPlan(JSON.stringify(plan),{context}),plan);
  const rules=planningRestrictionsFor(context);
  assert.ok(rules.find(row=>row.source==='s1').restrictions.some(rule=>rule.leaveRoutesAlone));
  assert.deepEqual(planningRestrictionsFor(structuredClone(context)),rules);
  const result=applyActionPlan(state,input,plan);
  assert.equal(result.executedSteps,1);assert.equal(result.state.flags.branchFound,true);
  assert.equal(result.state.scene,'forest');assert.deepEqual(result.state.inventory,[...state.inventory,'Sturdy branch']);
  assert.deepEqual(result.state.memory.testimony,[]);assert.deepEqual(result.state.memory.commitments,[]);
  assert.doesNotMatch(result.outcome,/not present|not been delivered/);
  assert.equal(result.state.history.at(-2).text,input);assert.ok(loadGame(result.state));
  const forged={...plan,clauses:{...plan.clauses,s0:'attempt'},steps:[{source:'s0',capability:'take',target:'forest.branch'},...plan.steps]};
  assert.equal(parseActionPlan(JSON.stringify(forged),{context}),null);
});

test('route exclusions retain ordinary and whole-turn scope and unresolved objects still block',()=>{
  const state=forest();
  const ordinary='Take the branch; leave the paths alone. Return to the road.';
  const done=applyActionPlan(state,ordinary,proposal(state,ordinary,[[0,'take','forest.branch'],[2,'move','route.crossroads']]));
  assert.equal(done.executedSteps,2);assert.equal(done.state.scene,'crossroads');assert.ok(done.state.inventory.includes('Sturdy branch'));
  for(const instruction of ['Leave all routes alone for this whole turn.','Do not touch any paths for this whole turn.']){
    const input=instruction+' Take the branch. Return to the road.';
    const blocked=applyActionPlan(state,input,proposal(state,input,[[1,'take','forest.branch'],[2,'move','route.crossroads']]));
    assert.equal(blocked.executedSteps,0,input);assert.deepEqual(materialSnapshot(blocked.state),materialSnapshot(state),input);
  }
  const unclear='Take the branch; leave the silver gate alone.';
  const blocked=applyActionPlan(state,unclear,proposal(state,unclear,[[0,'take','forest.branch']]));
  assert.equal(blocked.executedSteps,0);assert.match(blocked.outcome,/restriction.*not uniquely established/);
});

test('descriptive context neither invents a world fact nor bypasses addressed-speech delivery',()=>{
  const state=forest(),input='There is a golden crown here. Pick up the branch.';
  const result=applyActionPlan(state,input,proposal(state,input,[[1,'take','forest.branch']]));
  assert.equal(result.executedSteps,1);assert.equal(result.state.gold,state.gold);
  assert.deepEqual(result.state.inventory,[...state.inventory,'Sturdy branch']);
  assert.deepEqual(result.state.memory.testimony,[]);
  const speech='I tell Gorren that there is a branch here. Pick up the branch.';
  const blocked=applyActionPlan(state,speech,proposal(state,speech,[[1,'take','forest.branch']]));
  assert.equal(blocked.executedSteps,0);assert.match(blocked.outcome,/not present|not been delivered/);
  const camp=follow(['Enter the forest','Follow the smoke']);
  const description=applyAction(camp,'There is a golden crown here.');
  assert.deepEqual(description.state.memory,camp.memory);assert.equal(description.state.gold,camp.gold);
});

test('coordinated questions use semantic clause content while preserving exact sources and saved speech',()=>{
  const state=forest(),input='What am I carrying now, and where am I?';
  const sources=actionContext(state,input).sourceClauses;
  assert.equal(sources[0].text,'What am I carrying now, and ');
  assert.equal(sourceClauseContent(sources[0],sources[1]),'What am I carrying now');
  const result=applyAction(state,input);
  for(const item of state.inventory)assert.ok(result.outcome.includes(item),item);
  assert.match(result.outcome,/12 crowns/);assert.match(result.outcome,/The Thornwood/);assert.match(result.outcome,/standing/);
  assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state));
  assert.equal(result.state.history.at(-2).text,input);
  assert.equal(result.event.speech[0].text,sources[0].text);assert.ok(loadGame(result.state));
  const money=applyAction(state,'How many crowns do I have, and where am I?');
  assert.match(money.outcome,/12 crowns/);assert.match(money.outcome,/The Thornwood/);
  const quoted='What did she mean by "bread and ';
  assert.equal(sourceClauseContent({text:quoted,start:0,end:quoted.length},{start:quoted.length}),quoted);
});

test('a material key and actually learned alignment fulfill restoration before the follow-up ownership answer',()=>{
  const state=vault(),input='Use the silver charm and the alignment we just learned to restore the beacon, then tell me whether the charm stays with me.';
  assert.equal(state.scene,'vault');assert.equal(state.flags.alignmentLearned,true);
  const context=actionContext(state,input),plan=proposal(state,input,[[0,'restore','vault.beacon']]);
  assert.equal(context.sourceClauses.length,2);assert.equal(context.sourceClauses[1].guard,'question');
  assert.deepEqual(parseActionPlan(JSON.stringify(plan),{context}),plan);
  const result=applyActionPlan(state,input,plan);
  assert.equal(result.executedSteps,1);assert.equal(result.state.flags.ending,'restored');
  assert.deepEqual(result.state.inventory,state.inventory);assert.deepEqual(result.completedSourceIds,['s0','s1']);
  assert.match(result.outcome,/restored the moon beacon/);assert.match(result.outcome,/carry.*silver moon charm/i);
  assert.ok(result.outcome.indexOf('restored the moon beacon')<result.outcome.lastIndexOf('carry'));
  assert.ok(loadGame(result.state));
});

test('typed knowledge cannot create prerequisites, replace equipment, or erase a prohibited instrument',()=>{
  const state=vault();
  for(const input of ['Use the silver charm and a strange crystal to restore the beacon.',
    'Use the silver charm and an alignment device to restore the beacon.',
    'Restore the beacon without using the silver charm.',
    'Restore the beacon without knowing the alignment.']){
    const result=applyActionPlan(state,input,proposal(state,input,[[0,'restore','vault.beacon']]));
    assert.equal(result.executedSteps,0,input);assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state),input);
  }
  const unknown=structuredClone(state);unknown.flags.alignmentLearned=false;unknown.flags.towerLore=false;unknown.flags.hunterMap=false;
  const input='Use the silver charm and the alignment we just learned to restore the beacon.';
  const result=applyActionPlan(unknown,input,proposal(unknown,input,[[0,'restore','vault.beacon']]));
  assert.equal(result.executedSteps,0);assert.equal(result.state.flags.ending,null);assert.equal(result.state.flags.alignmentLearned,false);
});

test('procedural hypothetical movement receives a direct answer using the actual current location',()=>{
  const input='If I were to follow that smoke, would you move me immediately, or wait for me to choose?';
  for(const state of [newGame(),forest()]){
    const result=applyAction(state,input);
    assert.match(result.outcome,/wait for an explicit movement choice/);
    assert.match(result.outcome,/does not move you/);assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state));
  }
  assert.equal(applyAction(forest(),'Follow the smoke').state.scene,'camp');
});

test('prayer wording describes its authored effects without inventing a posture change',()=>{
  for(const posture of ['standing','crouched','prone']){
    const state=follow(['Follow the bell','Enter the chapel']);state.flags.posture=posture;
    const input='Offer a prayer at the collapsed altar, but do not remove anything from the reliquary.';
    const result=applyActionPlan(state,input,proposal(state,input,[[0,'pray','chapel.altar']]));
    assert.equal(result.executedSteps,1);assert.equal(result.state.flags.posture,posture);
    assert.equal(result.state.flags.bellState,'silent');assert.equal(result.state.flags.chapelRelic,false);
    assert.match(result.outcome,/You pray/);assert.doesNotMatch(result.outcome,/kneel|stand up|rise/);
    assert.doesNotMatch(getActionBinding(state,'pray','chapel.altar').contract.method.description,/Kneel/);
  }
});

test('lone crouch feedback names the requested public cover and missing effect without performing it',()=>{
  const state=follow(['Follow the bell']),input='I sink into a crouch behind the reeds beside the path.';
  const plan=proposal(state,input,[[0,'crouch','self']]),result=applyActionPlan(state,input,plan);
  assert.equal(result.executedSteps,0);assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state));
  assert.deepEqual(result.plan,plan);assert.match(result.outcome,/posture alone/);
  assert.match(result.outcome,/cover at the reeds/i);assert.match(result.outcome,/conceal interaction/);
  assert.doesNotMatch(result.outcome,/different public cover/);
  assert.equal(uncommittedPlanFeedback(state,result).reason,result.outcome);
});
