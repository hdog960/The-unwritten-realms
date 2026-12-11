import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,loadGame,applyAction,applyActionPlan,sceneKnowledge,actionContext} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
const valley=()=>({...newGame(),scene:'valley'});
const step=(state,capability,target,input)=>applyActionPlan(state,input,{version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability,target}]});

test('a close reed inspection discovers an actionable object without taking its contents',()=>{
 const state=valley(),before=structuredClone(state);
 assert.equal(sceneKnowledge(state).publicEntities.some(entity=>entity.id==='valley.bowl'),false);
 const result=applyAction(state,'Inspect the reeds');
 assert.equal(result.state.flags.reedsInspected,true);
 assert.equal(result.state.flags.reedsSearched,false);
 assert.equal(result.state.gold,12);assert.deepEqual(result.state.inventory,state.inventory);
 assert.match(result.outcome,/cracked clay bowl/i);assert.match(result.outcome,/three old crowns/i);
 assert.doesNotMatch(result.outcome,/you (?:take|collect|pocket)|monster|attacks/i);
 assert.ok(sceneKnowledge(result.state).publicEntities.some(entity=>entity.id==='valley.coins'));
 assert.deepEqual(state,before);assert.equal(loadGame(result.state).flags.reedsInspected,true);
});

test('passive arrival, a general look, a peek and listening do not expose the concealed reward',()=>{
 for(const [capability,target,input] of [['peek','valley.reeds','Peek toward the reeds'],['listen','valley.reeds','Listen to the reeds'],['observe','here','Look around']]){
  const state=valley(),result=step(state,capability,target,input);
  assert.equal(result.state.flags.reedsInspected,false,input);assert.equal(result.state.flags.reedsSearched,false,input);
  assert.equal(result.state.gold,12,input);assert.doesNotMatch(result.outcome,/clay bowl|three old crowns/i,input);
  assert.equal(sceneKnowledge(result.state).publicEntities.some(entity=>entity.id==='valley.coins'),false,input);
 }
});

test('inspection and later acquisition share the existing one-time reeds reward with search',()=>{
 const inspected=applyAction(valley(),'Inspect the reeds').state;
 const taken=step(inspected,'take','valley.coins','Take the three crowns');
 assert.equal(taken.executedSteps,1);assert.equal(taken.state.gold,15);
 assert.equal(taken.state.flags.reedsSearched,true);assert.equal(taken.state.flags.reedsInspected,true);
 assert.equal(taken.state.flags.reedsSearchPerformed,false);
 assert.doesNotMatch(applyAction(taken.state,'Have I searched the reeds?').outcome,/establishes that you searched/i);
 assert.equal(taken.state.inventory.length,inspected.inventory.length);
 const again=applyAction(loadGame(taken.state),'Search the reeds');
 assert.equal(again.state.gold,15);assert.match(again.outcome,/empty/i);
 assert.equal(again.state.flags.reedsSearchPerformed,true);
 assert.match(applyAction(again.state,'Have I searched the reeds?').outcome,/establishes that you searched/i);
 const after=applyAction(again.state,'Inspect the reeds');
 assert.match(after.outcome,/empty.*bowl|bowl.*empty/i);
 assert.equal(sceneKnowledge(after.state).publicEntities.some(entity=>entity.id==='valley.coins'),false);
});

test('search-first saves migrate to known empty reeds without reintroducing a reward',()=>{
 const searched=applyAction(valley(),'Search the reeds').state;
 assert.equal(searched.gold,15);delete searched.flags.reedsInspected;delete searched.flags.reedsSearchPerformed;
 const loaded=loadGame(searched),result=applyAction(loaded,'Inspect the reeds');
 assert.equal(result.state.gold,15);assert.equal(result.state.flags.reedsInspected,true);
 assert.equal(result.state.flags.reedsSearchPerformed,true);
 assert.match(result.outcome,/empty/i);assert.doesNotMatch(result.outcome,/three old crowns/i);
});

test('readying and relaxing record stance without damage, attacks, equipment or posture changes',()=>{
 const state=valley();Object.assign(state.flags,{posture:'crouched',coverId:'valley.cover'});
 const result=step(state,'ready','self','Brace for a fight');
 assert.equal(result.executedSteps,1);assert.equal(result.state.flags.combatReady,true);
 assert.match(result.outcome,/ready|brace|guard/i);
 for(const key of ['hp','gold','inventory'])assert.deepEqual(result.state[key],state[key]);
 assert.equal(result.state.flags.posture,'crouched');assert.equal(result.state.flags.coverId,'valley.cover');
 const relaxed=step(loadGame(result.state),'relax','self','Lower my guard');
 assert.equal(relaxed.state.flags.combatReady,false);
 assert.equal(sceneKnowledge(result.state).interaction.combatReady,true);
});

test('new preparation and knowledge flags validate strictly while older saves remain loadable',()=>{
 for(const key of ['combatReady','reedsInspected','reedsSearchPerformed']){
  const legacy=newGame();delete legacy.flags[key];assert.ok(loadGame(legacy));
  const invalid=newGame();invalid.flags[key]='yes';assert.equal(loadGame(invalid),null);
 }
});

test('road inspection respects a silent bell and pool inspection respects the restored lens',()=>{
 const road=newGame();road.flags.bellState='silent';
 assert.doesNotMatch(applyAction(road,'Inspect the road').outcome,/bell sounds|bell rings|bell tolls/i);
 const vault={...newGame(),scene:'vault'};vault.flags.ending='restored';
 const result=step(vault,'observe','vault.pool','Inspect the pool');
 assert.equal(result.executedSteps,1);assert.match(result.outcome,/clear|restored/i);
 assert.doesNotMatch(result.outcome,/empty lens|black water/i);
});

test('all authored scenes offer preparation and useful object inspections without acquiring resources',()=>{
 for(const scene of ['crossroads','valley','bridge','forest','chapel','fortress','camp','tower','vault']){
  const state={...newGame(),scene},catalog=getSceneAffordances(state);
  assert.ok(catalog.capabilities.find(cap=>cap.id==='ready')?.targetIds.includes('self'),scene);
  assert.ok(catalog.capabilities.find(cap=>cap.id==='relax')?.targetIds.includes('self'),scene);
 }
 for(const [scene,target] of [['camp','camp.stew'],['tower','tower.lantern'],['chapel','chapel.reliquary'],['fortress','fortress.hatch']]){
  const state={...newGame(),scene},entity=getSceneAffordances(state).entities.find(item=>item.id===target);
  const result=step(state,'observe',target,'Inspect '+entity.label);
  assert.equal(result.executedSteps,1,target);assert.notEqual(result.outcome,'You take a careful look. '+entity.description,target);
  for(const key of ['gold','hp','inventory'])assert.deepEqual(result.state[key],state[key],target);
 }
});
