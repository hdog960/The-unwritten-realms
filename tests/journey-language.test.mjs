import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {localRoute,routeConflict} from '../route-language.js';
import {getSceneAffordances} from '../world-affordances.js';

const entities=s=>getSceneAffordances(s).entities;
const route=(s,raw)=>localRoute(s,raw,entities(s));
function journey(state,legs){
  for(const [raw,destination] of legs){
    assert.equal(route(state,raw)?.target,'route.'+destination,raw);
    const r=applyAction(state,raw);
    assert.equal(r.state.scene,destination,raw);
    assert.equal(r.steps.length,1,raw);
    assert.equal(r.steps[0].source,raw);
    assert.equal(r.state.turn,state.turn+1);
    assert.equal(r.state.gold,state.gold);
    state=loadGame(JSON.stringify(r.state));
  }
  return state;
}

test('directions, named paths and inverted calls compose across saved arrivals',()=>{
  const bridge=journey(newGame(),[
    ["Well, let’s take the woodland path into Thornwood!",'forest'],
    ['I’m following the tracks uphill towards Starwatch.','tower'],
    ["I'll take the trail back down to the forest.",'forest'],
    ['Downhill to the hunter’s camp we go!','camp'],
    ['I double back.','forest'],
    ['Back to the Hollow Road, please.','crossroads'],
    ['I take the left-hand fork toward Bell-Mist Valley.','valley'],
    ['Through the broken doorway to the chapel we go.','chapel'],
    ["I'll double back into the valley.",'valley'],
    ['Up to the crossroads we go!','crossroads'],
    ['I turn right toward the broken bridge.','bridge']
  ]);
  const blocked=applyAction(bridge,'Cross the bridge to Ashen Keep.');
  assert.equal(blocked.state.scene,'bridge');
  assert.equal(blocked.state.gold,12);
  assert.equal(blocked.steps[0].succeeded,false);
  journey(blocked.state,[['I retrace my steps.','crossroads'],['Go straight through the black pines into the woods.','forest']]);
});

test('unnamed return uses the latest actual arrival even after a local action',()=>{
  assert.equal(route(newGame(),'Double back'),null);
  const forest=applyAction(newGame(),'Enter the forest').state;
  const camp=applyAction(forest,'Follow the smoke').state;
  const back=applyAction(camp,'Take the trail back').state;
  assert.equal(back.scene,'forest');
  journey(applyAction(back,'Look around').state,[['We double back.','camp']]);
});

test('all directions and cues must describe the same single trip',()=>{
  const start=newGame(),forest=applyAction(start,'Enter the forest').state;
  for(const [s,commands] of [
    [start,['Go left toward the bridge','Go right to the tower','Go through the woods to the tower',
      'Take the path to the chapel','Follow the woodland path to the forest without leaving the road','Take the woodland trail to the valley','Go through the pines to the bridge','Follow the bell into Thornwood']],
    [forest,['Follow the smoke up to the tower','Follow the footprints down to camp','Head uphill for the road','Go through the hatch to Starwatch']]
  ])for(const raw of commands){
    assert.equal(route(s,raw),null,raw);
    assert.ok(routeConflict(s,raw,entities(s)),raw);
    assert.equal(applyAction(s,raw).state.scene,s.scene,raw);
  }
  for(const raw of ['I won’t take the right fork to the bridge','If I take the trail into Thornwood',
    'Into the woods we go?','I say “Onward to the valley!”','I’ll head to the bridge once it’s clear',
    'We fly into Thornwood','Go right to the bridge and pay','Take the left fork to the valley or the bridge']){
    assert.equal(route(start,raw),null,raw);
    assert.equal(routeConflict(start,raw,entities(start)),null,raw);
  }
});

test('named landmarks stay on the normal gated routes through the Bellrace',()=>{
  let s=journey(newGame(),[['From here, I take the woodland trail.','forest'],
    ['Follow the smoke descending toward camp.','camp'],['Back out to the forest.','forest'],
    ['Follow the tracks climbing to the watchtower.','tower'],['Head down to the woods from here.','forest']]);
  s=applyAction(s,'Collect a sturdy branch').state;
  s=journey(s,[['Take the path back to the Hollow Road.','crossroads'],['Follow the bell to the valley.','valley']]);
  s=applyAction(s,'Probe the water with my branch').state;
  s=journey(s,[['Walk along the water toward the sunken chapel.','chapel']]);
  assert.equal(route(s,'Through the passage to the Bellrace.'),null);
  s=applyAction(s,'Take the relic').state;
  s=applyAction(s,'Probe the water with my branch').state;
  s=journey(s,[['Through the passage to the Bellrace.','sluice']]);
  const blocked=applyAction(s,'Go through the grate to the keep.');
  assert.equal(blocked.state.scene,'sluice');
  assert.equal(blocked.steps[0].succeeded,false);
  s=applyAction(blocked.state,'Turn the wheel clockwise').state;
  journey(s,[['Through the raised iron grate to Ashen Keep.','fortress'],
    ['Take the spiral stairs down into the Moon Vault.','vault'],['I climb back up the stairs to the keep.','fortress']]);
});

test('side descriptions, bearing and progressive travel stay grounded',()=>{
  for(const raw of ['I bear right toward the bridge.','I’m bearing right for the bridge.',
    'Take the bridge road to the right.','Follow the right-hand road.',
    'Take a right toward the Broken Bridge','I turn to the right for the bridge.']){
    const bridge=journey(newGame(),[[raw,'bridge']]);
    journey(bridge,[['To the road I go back.','crossroads']]);
  }
  assert.equal(route(newGame(),'Take the bridge road to the left.'),null);
  assert.equal(applyAction(newGame(),'Follow the bridge road to the left.').state.scene,'crossroads');
  journey(newGame(),[['I am following the woodland trail into the forest.','forest'],
    ['I’m following the smoke.','camp'],['Back to Thornwood we go.','forest'],
    ['I am following the tracks.','tower']]);
});
