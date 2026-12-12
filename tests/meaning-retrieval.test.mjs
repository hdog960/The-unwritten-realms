import test from 'node:test';
import {instrumentMenu} from '../meaning-context.js';
import {getSceneAffordances} from '../world-affordances.js';
import assert from 'node:assert/strict';
import {rankedIntents,retrievedObservation} from '../meaning-retrieval.js';
import {newGame,applyAction,loadGame} from '../game.js';
import {meaningTask,planForTurn} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {localSequence} from '../meaning-sequence.js';

const at=(...moves)=>moves.reduce((s,t)=>loadGame(applyAction(s,t).state),newGame());
const tower=at('go to Thornwood','go to the tower');
const bridge=at('go to the bridge');
const valley=at('go to Thornwood','take the branch','go to the road','go to the valley');
const camp=at('go to Thornwood','go to camp');
const ready=at('go to Thornwood','go to camp','talk to Mara','ask Mara for rope');

test('sparse ranker ignores repeated and unknown words, keys and scenes',()=>{
  const plain=rankedIntents('tower','brass chart');
  assert.equal(plain[0].id,'read_chart');
  assert.deepEqual(plain,rankedIntents('tower','brass brass chart constructor zxxxx'));
  assert.deepEqual(rankedIntents('tower','\u263A \u263A'),[]);
  assert.deepEqual(rankedIntents('constructor','brass chart'),[]);
  assert.equal(plain.length,3);
  assert.ok(plain.every(o=>Number.isFinite(o.score)&&!o.command&&!o.answer));
});

test('orientation requires reading and does not infer an order to light the lamp',()=>{
  const t="I'd like to get my bearings off that brass thing. The lamp can stay cold for now.";
  assert.equal(planForTurn(tower,t).options[0].retrieved,true);
  const prompt=meaningTask(tower,t);
  assert.equal(JSON.parse(prompt.messages[1].content).request,t);
  assert.doesNotMatch(JSON.stringify(prompt.messages),/training|weights|iron cannot/i);
  const r=resolveMeaning(tower,t,['read_chart']);
  assert.equal(r.state.flags.towerLore,true);
  assert.equal(r.state.flags.towerSignal,tower.flags.towerSignal);
  assert.equal(resolveMeaning(tower,t,['light_lantern']),null);
});

test('an observation is bounded by the stated method and time',()=>{
  const t='Follow my nose a moment longer. Can I pick out any of the ingredients from the steam before I introduce myself?';
  const r=resolveMeaning(camp,t,['smell_camp']);
  assert.match(r.outcome,/onion/i);
  assert.equal(r.state.flags.campMet,camp.flags.campMet);
  assert.equal(resolveMeaning(camp,t,['greet_mara']),null);
  const gap="Ticket's sorted. Before I set out, lean out over the break in the span for a good view of the drop.";
  const q=resolveMeaning(bridge,gap,['look_down']);
  assert.match(q.outcome,/ravine/i);
  assert.equal(q.state.scene,'bridge');
  assert.equal(q.state.gold,bridge.gold);
  assert.equal(q.state.flags.ogre,bridge.flags.ogre);
});

test('a high-scoring term cannot authorize a different method, money, or another target',()=>{
  for(const t of ['never read the brass chart','read the brass chart or go to the camp','i said i might read the brass chart',
    'read the brass chart then take the lantern','if i read the brass thing, what happens?',
    'a quick glance at the chart','burn the chart and read the lamp','pay him and go to the bridge',
    'i want to borrow a rope','see if the brake can hold me','read that wood sign at the inn'])
    assert.equal(retrievedObservation(tower,t,[]),undefined,t);
  assert.equal(retrievedObservation(bridge,'get my bearings from the brass chart',[]),undefined);
  assert.equal(retrievedObservation(tower,'read the brass chart',[{kind:'take',count:1}]),undefined);
});

test('the first operation must complete before the separate signal act is offered',()=>{
  const t="First I work through the brass chart so I know how to line things up. Then let's see if a light from up here gets a reply.";
  assert.equal(localSequence(tower,t).options[0].id,'read_chart');
  for(const ids of [['read_chart'],['light_lantern'],['light_lantern','read_chart']])
    assert.equal(resolveMeaning(tower,t,ids),null);
  const r=resolveMeaning(tower,t,['read_chart','light_lantern']);
  assert.equal(r.state.flags.towerSignal,true);
  assert.equal(r.state.flags.towerLore,true);
  assert.equal(r.state.turn,tower.turn+1);
  assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
  for(const text of ['Read the chart, then maybe light the beacon','read the chart then do not light the signal',
    'read the chart then tell her I might light the signal','read the chart, then sell it','read the chart, then pay, then move'])
    assert.equal(localSequence(tower,text),undefined,text);
});

test('past acquisitions can supply an instrument for a test before leaving',()=>{
  const t='I use my find from the woods to test the depth here, then follow the flow to the chapel.';
  const r=resolveMeaning(valley,t,['sound_water','go_chapel']);
  assert.equal(r.state.scene,'chapel');
  assert.equal(r.steps[0].item,'inventory.sturdy_branch');
  assert.equal(r.state.flags.probeValley,true);
  assert.equal(resolveMeaning(valley,t,['go_chapel']),null);
  assert.equal(resolveMeaning(valley,t,['sound_water']),null);
  assert.equal(resolveMeaning(at('go to the valley'),t,['sound_water','go_chapel']),null);
  const other=structuredClone(valley);
  other.memory.events=[];
  assert.equal(instrumentMenu(other,t.split(',')[0].toLowerCase(),getSceneAffordances(other).entities),null);
});

test('quoted second request answers with final stock and never duplicates a gift',()=>{
  const t='“Any chance of a second length, Mara?” Either way, let\'s check how many I\'ve got in my pack now.';
  const r=resolveMeaning(ready,t,['rope_limit']);
  assert.deepEqual(r.state.inventory,ready.inventory);
  assert.match(r.outcome,/hemp rope/i);
  assert.equal(r.state.turn,ready.turn+1);
  assert.equal(resolveMeaning(ready,t,['show_rope']),null);
});
