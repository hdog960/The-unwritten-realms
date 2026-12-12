import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,loadGame} from '../game.js';
import {materialSnapshot} from '../world-memory.js';
import {parseActionPlan} from '../action-plan.js';

const at=commands=>commands.reduce((state,input)=>applyAction(state,input).state,newGame());
const plan=(clauses,steps)=>({version:2,mode:steps.length?'attempt':'statement',clauses,steps});
const step=(source,capability,target)=>({source,capability,target});

test('appearance and modal descriptions remain context before a separately requested action',()=>{
  for(const [input,target] of [
    ['The pines look like the best way out. I make for the narrow trail.','route.forest'],
    ['That mist seems cold. I follow the left path.','route.valley'],
    ['The bridge must be old. I approach it.','route.bridge']
  ]){
    const before=newGame(),context=actionContext(before,input);
    assert.equal(context.sourceClauses[0].guard,'statement',input);
    const proposed=plan({s0:'statement',s1:'attempt'},[step('s1','move',target)]);
    const result=applyActionPlan(before,input,proposed);
    assert.equal(result.state.scene,target.slice(6),input);
    assert.equal(result.executedSteps,1,input);
    assert.equal(result.state.turn,before.turn+1);
    assert.equal(result.state.memory.testimony.length,before.memory.testimony.length);
    assert.equal(result.state.memory.commitments.length,before.memory.commitments.length);
    assert.equal(result.state.history.at(-2).text,input);
    assert.doesNotMatch(result.outcome,/not present|unclear|clarif|interpretation would do more/i);
    const malicious=plan({s0:'attempt',s1:'attempt'},[step('s0','move',target),step('s1','move',target)]);
    assert.equal(parseActionPlan(JSON.stringify(malicious),{context}),null,'A description cannot authorize a duplicate action');
  }
});

test('contracted present instructions retain action families while deferred and reported forms stay protected',()=>{
  const state=at(['Enter the forest']);
  for(const input of ["I'll follow the smoke.","We'll follow the tracks."]){
    const source=actionContext(state,input).sourceClauses[0];
    assert.deepEqual(source.families,['move']);assert.equal(source.guard,null);
  }
  for(const input of ["I'll follow the smoke tomorrow.","I promise I'll follow the smoke.","I say, \"I'll follow the smoke.\""]){
    const result=applyAction(state,input);
    assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state),input);
  }
});

test('a public cue mentioned in neutral context can ground later travel without creating a discovery',()=>{
  for(const [input,target] of [
    ["That smoke must be a campfire. I'll follow it.",'route.camp'],
    ["Those footprints seem old. I'll follow them.",'route.tower'],
    ["The road looks clear. I'll follow it.",'route.crossroads']
  ]){
    const before=at(['Enter the forest']);
    const proposed=plan({s0:'statement',s1:'attempt'},[step('s1','move',target)]);
    const result=applyActionPlan(before,input,proposed);
    assert.equal(result.state.scene,target.slice(6),input);
    assert.equal(result.executedSteps,1,input);
    assert.equal(result.state.flags.campMet,false);
    assert.equal(result.state.flags.hunterMap,false);
    assert.equal(result.state.flags.towerLore,false);
    assert.equal(result.state.flags.branchFound,false);
    assert.equal(result.state.memory.testimony.length,0);
    assert.equal(result.state.memory.commitments.length,0);
    assert.ok(loadGame(JSON.stringify(result.state)));
    assert.deepEqual(before,at(['Enter the forest']),'Planning does not mutate the predecessor');
  }
});

test('neutral references support inspection and food identity across clauses without granting their descriptive claims',()=>{
  const before=at(['Enter the forest','Follow the smoke']);before.hp=10;
  const input='My dried rations look enchanted. I consume them.';
  const result=applyActionPlan(before,input,plan({s0:'statement',s1:'attempt'},[step('s1','eat','inventory.dried_rations')]));
  assert.equal(result.executedSteps,1);assert.equal(result.state.hp,15);
  assert.equal(result.state.inventory.includes('Dried rations'),false);
  assert.equal(result.state.flags.stewUsed,false);
  assert.equal(result.state.memory.testimony.length,0);
  assert.doesNotMatch(result.outcome,/enchanted|magical|not present|clarif/i);
});

test('nominal payment details and a current-place restriction form one requested payment',()=>{
  const before=at(['Approach the bridge']);
  for(const input of [
    "I'll cover the toll. Three crowns to Gorren, and I'm staying on this side for now.",
    'Pay the toll. Three crowns to the ogre, while I remain here.'
  ]){
    const context=actionContext(before,input);
    assert.equal(context.sourceClauses.length,1,input);
    assert.equal(context.sourceClauses.map(source=>source.text).join(''),input);
    const result=applyActionPlan(before,input,plan({s0:'attempt'},[step('s0','pay','bridge.ogre')]));
    assert.equal(result.state.gold,9,input);assert.equal(result.state.scene,'bridge');
    assert.equal(result.state.flags.ogre,'paid');assert.equal(result.executedSteps,1);
    assert.doesNotMatch(result.outcome,/next part|remaining parts|not been carried|clarif/i);
  }
});

test('payment elaboration retains exact amount and location restrictions instead of bypassing them',()=>{
  const before=at(['Approach the bridge']);
  const differentAmount="I'll cover the toll. Two crowns to Gorren, and I'm staying on this side for now.";
  const refused=applyActionPlan(before,differentAmount,plan({s0:'attempt'},[step('s0','pay','bridge.ogre')]));
  assert.deepEqual(materialSnapshot(refused.state),materialSnapshot(before));
  const travel="I'll cover the toll. Three crowns to Gorren, and I'm staying on this side for now.";
  const result=applyActionPlan(before,travel,plan({s0:'attempt'},[step('s0','pay','bridge.ogre'),step('s0','move','route.fortress')]));
  assert.deepEqual(materialSnapshot(result.state),materialSnapshot(before),'A complete current-location restriction is checked before any prefix is committed');
  const separate='Pay the toll. Then tell Gorren a story.';
  assert.equal(actionContext(before,separate).sourceClauses.length,2,'An independent second action is never merged into a nominal detail');
  const reported='I say I will cover the toll. Three crowns to Gorren.';
  assert.equal(actionContext(before,reported).sourceClauses.length,2,'An elaboration cannot turn reported speech into payment');
});

test('unrelated unknown instructions and price questions cannot be absorbed into one payment',()=>{
  const before=at(['Approach the bridge']);
  for(const input of [
    'I do a cartwheel. Three crowns to Gorren.',
    'I juggle pebbles. Three crowns to Gorren.',
    'I dispute the toll. Three crowns to Gorren.',
    "I'll cover the toll. Three crowns to Gorren?"
  ]){
    const context=actionContext(before,input);
    assert.equal(context.sourceClauses.length,2,input);
    const result=applyActionPlan(before,input,plan({s0:'attempt'},[step('s0','pay','bridge.ogre')]));
    assert.deepEqual(materialSnapshot(result.state),materialSnapshot(before),input);
  }
});

test('multiple contextual objects and unsupported routes never choose an arbitrary consequential target',()=>{
  const before=at(['Enter the forest']);
  for(const input of [
    "The smoke and the tracks look promising. I'll follow it.",
    "My sword looks old. I'll follow it."
  ]){
    const result=applyActionPlan(before,input,plan({s0:'statement',s1:'attempt'},[step('s1','move','route.camp')]));
    assert.deepEqual(materialSnapshot(result.state),materialSnapshot(before),input);
    assert.equal(result.executedSteps,0,input);
  }
});
