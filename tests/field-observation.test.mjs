import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {resolveFieldObservation} from '../field-observation.js';

const hide='I quickly hide while making sure nothing is sneaking up behind me.';
const wait='Wait to see if anything comes out';
const resolve=(state,raw)=>resolveFieldObservation(state,raw,getSceneAffordances(state).entities);

test('checking behind while hiding keeps the branch snap unresolved until the player waits',()=>{
  const state=newGame(),initial=structuredClone(state);
  const hidden=resolve(state,hide);
  assert.deepEqual(hidden.steps.map(s=>[s.capability,s.target]),[
    ['conceal','crossroads.cover'],['observe','crossroads.noise']
  ]);
  assert.ok(hidden.steps.every(s=>s.succeeded&&s.source===hide));
  assert.match(hidden.outcome,/dripping boughs/i);
  assert.match(hidden.outcome,/behind you/i);
  assert.match(hidden.outcome,/ferns/i);
  assert.doesNotMatch(hidden.outcome,/deer|antler|invisible|undetected/i);
  const flags={...initial.flags,posture:'crouched',coverId:'crossroads.cover',focusId:'crossroads.noise'};
  assert.deepEqual(state,{...initial,flags});

  const saved=loadGame(JSON.stringify(state));
  const seen=resolve(saved,wait);
  assert.deepEqual(seen.steps,[{capability:'wait',target:'crossroads.noise',source:wait,outcome:seen.outcome,succeeded:true}]);
  assert.match(seen.outcome,/cover.*ivy-antlered deer.*steps out.*branch.*bounds away/i);
  assert.deepEqual(saved,{...initial,flags:{...flags,noiseInvestigated:true}});

  const after=loadGame(JSON.stringify(saved));
  const again=resolve(after,'I stay hidden and wait a little longer.');
  assert.match(again.outcome,/gone/i);
  assert.doesNotMatch(again.outcome,/deer steps|ferns part/i);
  assert.deepEqual(after,saved);
});

test('rear checks and deliberate watches accept variations with grounded cover',()=>{
  for(const raw of ['Take cover and check behind me.', 'I hide under the dripping boughs, watching my back.',
    'Quietly hide while checking if anyone is creeping up on me.', 'Hide and make sure nobody’s following me!']){
    const state=newGame();
    assert.deepEqual(resolve(state,raw)?.steps.map(step=>step.capability),['conceal','observe'],raw);
    assert.equal(state.flags.noiseInvestigated,false);
  }
  for(const raw of ['Wait.', 'Wait and watch.', 'Wait a moment to see whether something emerges.',
    'I wait to see what comes out of the ferns.', 'I watch for movement.', 'Watch the ferns.', 'Hide and wait.']){
    const state=newGame();
    assert.match(resolve(state,raw)?.outcome,/deer/i,raw);
    assert.equal(state.flags.noiseInvestigated,true);
  }
});

test('local waits preserve resources, posture and undiscovered finds elsewhere',()=>{
  const valley=applyAction(newGame(),'Follow the bell').state;
  const state=applyAction(valley,'Hide behind the reeds').state;
  assert.equal(state.flags.coverId,'valley.cover');
  const before=structuredClone(state);
  const result=resolve(state,'Wait to see if anything comes out without leaving cover.');
  assert.equal(result.steps[0].target,'valley.environment');
  assert.match(result.outcome,/reeds/i);
  assert.doesNotMatch(result.outcome,/bowl|crowns|deer/i);
  assert.deepEqual(state,before);
  assert.equal(resolve(state,'Wait and watch the ferns.'),null);
  assert.equal(resolve(state,'Hide behind the boughs and wait.'),null);
  assert.deepEqual(state,before);
});

test('defer the entire turn on uncertain intent, unavailable targets or additional actions',()=>{
  const state=newGame(),before=structuredClone(state);
  for(const raw of ['Wait?', 'I might wait.', 'I say "Wait".', 'If I hide, wait.', 'Don’t wait.',
    'Wait if anything comes out.', 'What happens if I wait?', 'Stay hidden and wait.', 'Wait from cover.',
    'Wait for Mara.', 'Hide behind the dragon and wait.', 'Hide my pack and watch for movement.',
    'Hide while checking behind me, then travel to the bridge.', hide+' Inspect the bridge.',
    wait+' and follow it.', wait+' unless it rains.', 'Wait to see if anyone steals my sword.']){
    assert.equal(resolve(state,raw),null,raw);
    assert.deepEqual(state,before,raw);
  }
  const {entities}=getSceneAffordances(state);
  for(const id of ['crossroads.cover','crossroads.noise']){
    assert.equal(resolveFieldObservation(state,hide,entities.filter(e=>e.id!==id)),null);
    assert.deepEqual(state,before);
  }
});
