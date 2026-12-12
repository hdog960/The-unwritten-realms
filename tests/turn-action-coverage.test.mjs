import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,loadGame} from '../game.js';
import {materialSnapshot} from '../world-memory.js';

const at=scene=>{
  const state=newGame();state.scene=scene;state.visited=[scene];state.flags.focusId=scene+'.scene';
  return loadGame(state);
};
function proposal(state,input,steps){
  const sources=actionContext(state,input).sourceClauses;
  return {version:2,mode:'attempt',clauses:Object.fromEntries(sources.map(source=>[source.id,source.guard||'attempt'])),
    steps:steps.map(([capability,target,source='s0'])=>({source,capability,target}))};
}

test('a planner cannot turn directed attention into extra discoveries, journal entries, or focus changes',()=>{
  const state=at('tower'),input='Without moving off this spot, I face the signal lantern for a better look; I leave it unlit.';
  for(const operations of [
    [['observe','tower.lantern'],['observe','tower.scene'],['observe','tower.chart'],['observe','tower.environment']],
    [['observe','tower.chart']]
  ]){
    const result=applyActionPlan(state,input,proposal(state,input,operations));
    assert.equal(result.executedSteps,0);
    assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state));
    assert.deepEqual(result.state.journal,state.journal);
    assert.deepEqual(result.state.memory,state.memory);
    assert.equal(result.event,null);
  }
  const result=applyActionPlan(state,input,proposal(state,input,[['observe','tower.lantern']]));
  assert.equal(result.executedSteps,1);assert.equal(result.state.flags.focusId,'tower.lantern');
  assert.equal(result.state.flags.towerLore,false);assert.equal(result.state.flags.towerSignal,undefined);
  assert.deepEqual(result.state.journal,state.journal);
  assert.match(result.outcome,/lantern.*unlit/);
});

test('a combined preparation and inspection either covers both requested acts or commits neither',()=>{
  const state=at('bridge'),input="I set my feet for trouble and study the ogre's club, without swinging at him.";
  const missing=applyActionPlan(state,input,proposal(state,input,[['observe','bridge.club']]));
  assert.equal(missing.executedSteps,0);assert.deepEqual(materialSnapshot(missing.state),materialSnapshot(state));
  const result=applyActionPlan(state,input,proposal(state,input,[['ready','self'],['observe','bridge.club']]));
  assert.equal(result.executedSteps,2);assert.equal(result.state.flags.combatReady,true);
  assert.equal(result.state.flags.focusId,'bridge.club');assert.equal(result.state.flags.ogre,'guarding');
  assert.equal(result.state.hp,state.hp);assert.equal(result.state.gold,state.gold);
  assert.match(result.outcome,/guard[\s\S]*club/);
  assert.equal(result.state.turn,state.turn+1);
  assert.equal(result.state.history.at(-2).text,input);
  assert.equal(result.state.memory.events.length,state.memory.events.length+1);
});

test('coordinated targets execute their own observations in order and preserve original submitted text',()=>{
  const state=at('tower'),input='I inspect the lantern and the chart.';
  const result=applyActionPlan(state,input,proposal(state,input,[['observe','tower.lantern'],['observe','tower.chart']]));
  assert.equal(result.executedSteps,2);
  assert.deepEqual(result.steps.map(step=>step.resolvedTarget||step.target),['tower.lantern','tower.chart']);
  assert.match(result.steps[0].outcome,/lantern.*unlit/);
  assert.match(result.steps[1].outcome,/third moon.*silver ring/);
  assert.equal(result.state.flags.towerLore,true);
  assert.equal(result.state.flags.focusId,'tower.chart');
  assert.equal(result.state.history.at(-2).text,input);
  assert.equal(result.state.turn,state.turn+1);
  assert.ok(loadGame(result.state));
});

test('ordinary weapon preparation plus observation respects the untouched parts of an established object',()=>{
  const state=applyAction(newGame(),'Follow the bell').state;
  const input='I bring my rusty blade up between me and the rustling growth, then study the gaps from the path without disturbing a stalk.';
  const result=applyActionPlan(state,input,proposal(state,input,[['ready','inventory.rusty_sword'],['observe','valley.reeds']]));
  assert.equal(result.executedSteps,2,result.outcome);
  assert.equal(result.state.flags.readiedWeapon,'inventory.rusty_sword');
  assert.equal(result.state.flags.reedsInspected,true);assert.equal(result.state.flags.reedsSearchPerformed,false);
  assert.equal(result.state.flags.reedsSearched,false);assert.equal(result.state.gold,state.gold);
  assert.match(result.outcome,/sword[\s\S]*cracked clay bowl[\s\S]*three old crowns/);
  assert.ok(loadGame(result.state));
});

test('an explicit antecedent inside the submitted request outranks an incidental discovery during that turn',()=>{
  const state=applyAction(newGame(),'Follow the bell').state;
  const input='I appraise the reeds and examine them.';
  const result=applyActionPlan(state,input,proposal(state,input,[['observe','valley.reeds'],['observe','valley.reeds']]));
  assert.equal(result.executedSteps,2,result.outcome);
  assert.deepEqual(result.steps.map(step=>step.resolvedTarget||step.target),['valley.reeds','valley.reeds']);
  assert.equal(result.state.flags.focusId,'valley.reeds');
  assert.equal(result.state.flags.reedsInspected,true);assert.equal(result.state.gold,state.gold);
  assert.equal(result.state.history.at(-2).text,input);
  assert.ok(loadGame(result.state));

  const discovered=applyAction(state,'Inspect the reeds').state;
  const collected=applyAction(loadGame(discovered),'Take them');
  assert.equal(collected.state.gold,state.gold+3);
  assert.equal(collected.state.flags.reedsSearched,true);
});
