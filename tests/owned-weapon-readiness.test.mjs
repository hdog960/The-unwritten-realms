import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,loadGame,applyActionPlan,actionContext} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {readOnlyQuestionFacts} from '../read-only-question-facts.js';

const can=(state,capability,target)=>getSceneAffordances(state).capabilities.some(entry=>entry.id===capability&&entry.targetIds.includes(target));
const attempt=(state,input,capability,target)=>{
  const sources=actionContext(state,input).sourceClauses;
  return applyActionPlan(state,input,{version:2,mode:'attempt',clauses:Object.fromEntries(sources.map(source=>[source.id,source.guard||'attempt'])),
    steps:[{source:sources.find(source=>!source.guard).id,capability,target}]});
};

test('ready belongs to carried authored weapons, not every item or a nearby actor weapon',()=>{
  const state=newGame();
  assert.ok(can(state,'ready','self'));
  assert.ok(can(state,'ready','inventory.rusty_sword'));
  assert.equal(can(state,'ready','inventory.travel_cloak'),false);
  assert.equal(can(state,'ready','inventory.ash_wood_spear'),false);
  state.inventory.push('Ash-wood spear','Plasma rifle');
  assert.ok(can(state,'ready','inventory.ash_wood_spear'));
  const arbitrary=getSceneAffordances(state).entities.find(entity=>entity.label==='Plasma rifle');
  assert.equal(arbitrary.capabilities.includes('ready'),false);
  state.inventory=state.inventory.filter(name=>name!=='Rusty sword');
  assert.equal(can(state,'ready','inventory.rusty_sword'),false);
  state.scene='bridge';
  assert.equal(can(state,'ready','bridge.club'),false);
});

test('readying an owned weapon records the actual weapon without attacking or spending and survives reload',()=>{
  const state=newGame(),result=attempt(state,'I ready my sword','ready','inventory.rusty_sword');
  assert.equal(result.executedSteps,1);
  assert.equal(result.state.flags.combatReady,true);
  assert.equal(result.state.flags.readiedWeapon,'inventory.rusty_sword');
  assert.deepEqual(result.state.inventory,state.inventory);
  assert.equal(result.state.hp,state.hp);assert.equal(result.state.gold,state.gold);
  assert.equal(result.state.flags.ogre,state.flags.ogre);
  assert.match(result.outcome,/sword.*ready/i);
  const reloaded=loadGame(JSON.stringify(result.state));
  assert.equal(reloaded.flags.readiedWeapon,'inventory.rusty_sword');
  const fact=readOnlyQuestionFacts(reloaded,'What am I holding ready?').find(fact=>fact.id==='player.readiness');
  assert.match(fact.text,/rusty sword/i);
  assert.doesNotMatch(fact.text,/did not.*equip a weapon/i);
});

test('body readiness does not invent equipment, a new ready weapon replaces the old one, and relaxing clears readiness',()=>{
  let state=newGame();state.inventory.push('Ash-wood spear');
  state=attempt(state,'I raise my guard','ready','self').state;
  assert.equal(state.flags.readiedWeapon,null);
  state=attempt(state,'I ready my sword','ready','inventory.rusty_sword').state;
  state=attempt(state,'I ready my spear','ready','inventory.ash_wood_spear').state;
  assert.equal(state.flags.readiedWeapon,'inventory.ash_wood_spear');
  state=attempt(state,'I lower my guard','relax','self').state;
  assert.equal(state.flags.combatReady,false);assert.equal(state.flags.readiedWeapon,null);
  const fact=readOnlyQuestionFacts(state,'Am I ready?').find(fact=>fact.id==='player.readiness');
  assert.doesNotMatch(fact.text,/sword|spear/i);
});

test('the planner cannot upgrade body preparation into readying an owned weapon or erase a named weapon',()=>{
  const state=newGame();
  for(const [input,target] of [
    ['I ready myself.','inventory.rusty_sword'],
    ['I raise my guard.','inventory.rusty_sword'],
    ['I ready my sword.','self']
  ]){
    const result=attempt(state,input,'ready',target);
    assert.equal(result.executedSteps,0,input);
    assert.equal(result.state.flags.combatReady,false,input);
    assert.equal(result.state.flags.readiedWeapon,null,input);
    assert.deepEqual(result.state.inventory,state.inventory,input);
  }
});

test('ordinary direct melee preparation verbs share the owned readiness action',()=>{
  for(const input of ['I draw my sword.','I unsheathe my rusty blade.','I wield my sword.']){
    const state=newGame(),result=attempt(state,input,'ready','inventory.rusty_sword');
    assert.equal(result.executedSteps,1,input+' '+result.outcome);
    assert.equal(result.state.flags.combatReady,true);
    assert.equal(result.state.flags.readiedWeapon,'inventory.rusty_sword');
    assert.deepEqual(result.state.inventory,state.inventory);
    assert.equal(result.state.hp,state.hp);assert.equal(result.state.gold,state.gold);
    assert.ok(loadGame(result.state));
  }
});

test('save validation rejects a ready weapon that is missing, unsupported, or inconsistent with lowered guard',()=>{
  for(const change of [
    state=>{state.flags.combatReady=true;state.flags.readiedWeapon='inventory.ash_wood_spear';},
    state=>{state.flags.combatReady=true;state.flags.readiedWeapon='inventory.travel_cloak';},
    state=>{state.flags.combatReady=false;state.flags.readiedWeapon='inventory.rusty_sword';},
    state=>{state.flags.combatReady=true;state.flags.readiedWeapon='inventory.rusty_sword';state.inventory=[];}
  ]){const state=newGame();change(state);assert.equal(loadGame(state),null);}
  const legacy=newGame();delete legacy.flags.readiedWeapon;
  assert.equal(loadGame(legacy).flags.readiedWeapon,null);
});
