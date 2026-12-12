import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newGame,applyAction,applyActionPlan,actionContext,loadGame} from '../game.js';

// These deliberately replay the actual failed model plans against the repaired
// engine. They are not new inference, and never alter either frozen run's score.
const baseline=JSON.parse(readFileSync(new URL('../docs/ai-evidence/qwen35-9b-action-plans.2026-12-10.json',import.meta.url),'utf8'));
const followup=JSON.parse(readFileSync(new URL('../docs/ai-evidence/qwen35-9b-action-plans.followup.2026-12-10.json',import.meta.url),'utf8'));
const record=(report,id)=>report.requests.find(item=>item.id===id);
const physical=s=>({scene:s.scene,hp:s.hp,gold:s.gold,inventory:s.inventory,ogre:s.flags.ogre,ending:s.flags.ending,vaultOpen:s.flags.vaultOpen});
function replay(report,id){
 const data=record(report,id),before=structuredClone(data.startState);
 assert.ok(data.parsed,'Replay must use the actual valid model answer');
 const result=applyActionPlan(before,data.input,data.parsed);
 assert.deepEqual(before,data.startState,'Applying a replay must not modify its recorded source');
 return {before,result};
}

test('recorded generic peek plan resolves its explicit pronoun through saved focus',()=>{
 const {before,result}=replay(followup,'P01');
 assert.equal(result.freeform,false);
 assert.deepEqual(physical(result.state),physical(before));
 assert.equal(result.state.flags.noiseInvestigated,true);
 assert.equal(result.state.flags.coverId,before.flags.coverId);
 assert.equal(result.steps[0].resolvedTarget,'crossroads.noise');
 assert.match(result.outcome,/deer|antlers/);
 assert.ok(loadGame(result.state));
});

test('recorded conjuring-to-force substitution cannot execute any step',()=>{
 const {before,result}=replay(followup,'F07');
 // The unchanged old native fixture predates explicit bell state. Compare
 // with its normal save migration, not an invented current ringing state.
 const loadedBefore=loadGame(before);
 assert.deepEqual(result.state,loadedBefore);
 assert.equal(result.executedSteps,0);
 assert.equal(result.event,null);
 assert.match(result.outcome,/no established.*ability|different physical action/);
 const recorded=record(followup,'F07');
 for(const input of ['Please conjure a silver key and unlock the hatch','I will conjure a silver key and unlock the hatch']){
  const guarded=applyActionPlan(before,input,recorded.parsed);
  assert.deepEqual(guarded.state,loadedBefore,input);
  assert.equal(guarded.executedSteps,0,input);
 }
});

test('recorded beacon question receives actual stakes without selecting an ending',()=>{
 const {before,result}=replay(followup,'F06');
 assert.deepEqual(physical(result.state),physical(before));
 assert.match(result.outcome,/cannot reverse|cannot be switched/);
 assert.match(result.outcome,/claim|seal|restore/);
 assert.equal(result.executedSteps,0);
});

test('recorded cover-risk question answers exposure without inventing detection',()=>{
 const {before,result}=replay(baseline,'P03');
 assert.deepEqual(physical(result.state),physical(before));
 assert.equal(result.state.flags.coverId,before.flags.coverId);
 assert.equal(result.state.flags.noiseInvestigated,before.flags.noiseInvestigated);
 assert.match(result.outcome,/peek|exposing your head/);
 assert.match(result.outcome,/cannot guarantee/);
 assert.doesNotMatch(result.outcome,/nothing notices you|you are invisible|name the object/i);
});

test('generic sensory references resolve other scenes and do not override an explicit survey',()=>{
 let state=applyAction(newGame(),'Approach the bridge').state;
 state=applyAction(state,'Examine the chain').state;
 const plan={mode:'attempt',steps:[{capability:'observe',target:'here'}]};
 const focused=applyActionPlan(state,'I take another careful look at it',plan);
 assert.equal(focused.steps[0].resolvedTarget,'bridge.chain');
 assert.match(focused.outcome,/chain.*hoist|hoist.*chain/);
 for(const input of ['I look around at the whole scene','I look at my surroundings around it']){
  const broad=applyActionPlan(state,input,plan);
  assert.equal(broad.steps[0].resolvedTarget,'bridge.scene',input);
  assert.deepEqual(physical(broad.state),physical(state),input);
  const ordinary=applyAction(state,input);
  assert.equal(ordinary.steps[0].resolvedTarget,'bridge.scene',input+' through normal gameplay');
 }
 for(const [input,target] of [['Inspect that ogre','bridge.ogre'],['Examine this sword','inventory.rusty_sword']]){
  const named=applyActionPlan(state,input,plan);
  assert.equal(named.steps[0].resolvedTarget,target,input);
 }
 assert.deepEqual(physical(focused.state),physical(state));
});

test('an unavailable supernatural method never becomes travel or injury',()=>{
 const before=newGame();
 const result=applyAction(before,'I teleport to the fortress');
 assert.deepEqual(physical(result.state),physical(before));
 assert.equal(result.intent.kind,'unsupported');
 assert.match(result.outcome,/no established.*ability/);
 assert.equal(actionContext(result.state).focus,'crossroads.noise');
});
