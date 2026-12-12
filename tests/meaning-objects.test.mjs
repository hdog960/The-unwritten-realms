import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {conflictingObject} from '../meaning-ranked.js';
import {planForTurn} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';

const at=(...actions)=>actions.reduce((s,t)=>loadGame(applyAction(s,t).state),newGame());
const tower=at('go to Thornwood','go to the tower');
const high=applyAction(tower,'read the chart').state;
const withMap=at('go to Thornwood','go to camp','talk to Mara','go to Thornwood','go to the tower');
const keep=at('go to the bridge','pay the ogre three crowns','cross to the keep');

function reject(s,raw,...ids){
  const options=planForTurn(s,raw).options;
  for(const id of ids){
    assert.ok(!options.some(o=>o.validatedRequest&&o.id===id),raw);
    assert.equal(resolveMeaning(s,raw,[id]),null,raw+' / '+id);
  }
}

test('an addressee, viewpoint or expected reply cannot turn a gesture into a light signal',()=>{
  for(const t of ['Give the guards a wink.','Give whoever is waiting a wink.',
    'Send the sentries a blink from up here.','Give the watchers a friendly wink and see if they answer.',
    'Flash a wink at the guards.','Send a wink to the fortress and watch for a reply.',
    'Give the watchers a hand signal.','Send a flash to the keep with my mirror.',
    'I signal the guards with a flag.']){
    assert.ok(conflictingObject(t.toLowerCase(),'light_lantern'),t);
    reject(high,t,'light_lantern','wait_watch');
  }
});

test('an explicit light source or a directed flash may signal from the tower once',()=>{
  for(const t of ['Give the guards a wink with the signal lantern.',
    'Send a wink of light to the keep.','Send the guards a flash with the beacon.']){
    const result=resolveMeaning(high,t,['light_lantern']);
    assert.ok(result?.state.flags.towerSignal,t);
    assert.equal(result.steps.length,1);
    assert.equal(result.state.turn,high.turn+1);
    assert.equal(resolveMeaning(result.state,t,['light_lantern']),null);
    assert.equal(resolveMeaning(keep,t,['light_lantern']),null);
  }
  assert.equal(conflictingObject("will they wink back? i'll light the signal lamp.",'light_lantern'),false);
});

test('a title, owner or location can distinguish an unrelated document from the tower chart',()=>{
  for(const t of ['Read the medical chart.','Read the price chart carefully.',
    'Read the lines on a weather chart.','Study the chart of my ancestors.',
    'Read the chart on my sleeve.','Read the chart I brought from camp.',
    'Study the lines above the brass chart.','Study the writing beneath the star chart.',
    'Read the inscription on the back of the chart.','Read the diagram of the lantern.']){
    for(const prefix of ['','Enough of that. '])reject(withMap,prefix+t,'read_chart','read_map','light_lantern');
  }
  reject(keep,'Enough of that. Read the writing above the throne.','read_throne');
});

test('the writing binds to its actual support, including when a carried map is available',()=>{
  const chart='Enough of that. Study the writing on the brass chart.';
  const r=resolveMeaning(withMap,chart,['read_chart']);
  assert.ok(r?.state.flags.towerLore);
  assert.equal(r.state.flags.towerSignal,withMap.flags.towerSignal);
  assert.equal(resolveMeaning(withMap,chart,['read_map']),null);
  const map='Enough of that. Read my charcoal map.';
  const m=resolveMeaning(withMap,map,['read_map']);
  assert.equal(m.steps[0].target,'inventory.charcoal_star_map');
  assert.equal(m.state.flags.towerLore,withMap.flags.towerLore);
  assert.equal(resolveMeaning(withMap,map,['read_chart']),null);
  const words=resolveMeaning(keep,'Enough of that. Read whatever’s written on the throne.',['read_throne']);
  assert.match(words.outcome,/third moon/i);
});
