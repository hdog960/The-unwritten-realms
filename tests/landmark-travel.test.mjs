import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {localRoute} from '../route-language.js';

const play=(...commands)=>commands.reduce((s,raw)=>loadGame(JSON.stringify(applyAction(s,raw).state)),newGame());
const forest=(...setup)=>play('Enter the forest',...setup);

function trip(before,input,scene){
  const previous=structuredClone(before);
  const result=applyAction(before,input);
  assert.deepEqual(before,previous);
  const state=loadGame(JSON.stringify(result.state));
  assert.equal(state.scene,scene,input);
  assert.deepEqual(result.steps.map(step=>[step.capability,step.target]),[['move','route.'+scene]]);
  assert.equal(state.turn,before.turn+1);
  assert.equal(state.history.at(-2).text,input);
  assert.equal(state.memory.events.at(-1).action,input);
  assert.deepEqual(state.inventory,before.inventory);
  assert.deepEqual(state.memory.testimony,before.memory.testimony);
  assert.deepEqual(state.memory.commitments,before.memory.commitments);
  for(const flag of ['campMet','stewUsed','branchFound','towerLore','alignmentLearned','towerSignal'])
    assert.equal(state.flags[flag],before.flags[flag],flag);
}

test('a neutral cue description outranks older focus without granting an inspection, meeting or lesson',()=>{
  const tracks=forest('Study the tracks');
  for(const input of [
    "The faint plume suggests someone’s got a campfire burning! I’ll make my way down the hill towards it.",
    "This smoke must be a fire. Let's move towards it.",
    "That wisp of smoke means there's a camp. I follow it."
  ])trip(tracks,input,'camp');
  const smoke=forest('Look at the smoke');
  for(const input of [
    'Those boot marks look recent. I’ll trace them uphill.',
    'Those footprints seem old. We go up the slope toward them.'
  ])trip(smoke,input,'tower');
});

test('the last inspected landmark and every direction must agree after a reload',()=>{
  const tracks=forest('Inspect the footprints');
  for(const input of [
    'I trace them straight up.',
    'Up the hill it is! Let’s follow those.',
    'Okay, uphill it is. I follow these all the way up the trail.',
    'I go uphill toward them.'
  ])trip(tracks,input,'tower');
  trip(forest('Look at the smoke'),'I head down the trail to it.','camp');
  trip(play('Listen to the bell'),'I follow it downhill.','valley');
});

test('absent, ambiguous or stale subjects cannot become a route by direction alone',()=>{
  for(const s of [forest(),forest('Inspect the prints','Inspect the branch'),forest('Inspect the prints','Wait')]){
    assert.equal(localRoute(s,'I follow those uphill.',getSceneAffordances(s).entities),null);
    assert.equal(applyAction(s,'I follow those uphill.').state.scene,'forest');
  }
  const s=forest('Inspect the tracks');
  const entities=getSceneAffordances(s).entities;
  for(const id of ['forest.tracks','route.tower']){
    assert.equal(localRoute(s,'I follow those uphill.',entities.filter(e=>e.id!==id)),null);
  }
  for(const input of [
    'Downhill it is. I follow those uphill.', 'I follow them downhill.', 'I follow it up the hill.',
    'I follow those, but I stay here.', 'I follow those tomorrow.', 'I follow those and light the signal.',
    'If I follow those, will I reach the tower?', 'I follow those if the coast is clear.', "Don't follow those.",
    'I say "I follow those."','I promise to follow them.',
    'That smoke is faint. Go up to it.', 'The smoke and the tracks look promising. I follow them.',
    'The smoke means a camp. I follow those.', 'The spider looks interesting. I follow those.'
  ]){
    assert.equal(localRoute(s,input,entities),null,input);
    assert.equal(applyAction(s,input).state.scene,'forest',input);
  }
});
