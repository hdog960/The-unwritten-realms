import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {remaining} from '../region-rules.js';
import {rolePair} from '../meaning-roles.js';
import {meaningTask} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';

const at=(...commands)=>commands.reduce((s,c)=>applyAction(s,c).state,newGame());
const wood=at('go to Thornwood','inspect the bootprints');
const bridge=at('go to the bridge','pay the ogre three crowns');
const valley=at('go to the valley','inspect the reeds');

function check(state,text,ids){
  const snapshot=structuredClone(state);
  assert.deepEqual(rolePair(state,text)?.options.map(o=>o.id),ids);
  const task=meaningTask(state,text);
  const propose=acts=>task.decode({text:JSON.stringify({acts}),finishReason:'stop'});
  for(const partial of [[ids[0]],[ids[1]],ids.toReversed()]){
    assert.equal(propose(partial),null);
    assert.equal(resolveMeaning(state,text,partial),null);
  }
  assert.deepEqual(propose(ids),ids);
  const turn=resolveMeaning(state,text,ids);
  assert.ok(turn);
  assert.equal(turn.state.turn,state.turn+1);
  assert.equal(turn.executedSteps,2);
  assert.ok(turn.steps.every(step=>step.succeeded&&step.source===text));
  assert.deepEqual(state,snapshot);
  const loaded=loadGame(turn.state);
  assert.deepEqual(loaded,turn.state);
  assert.equal(loaded.history.at(-2).text,text);
  return loaded;
}

test('a previously settled crossing precedes reading on the far side and costs nothing more',()=>{
  const text="His cut's taken care of. On across, then let's see what that writing on the throne says.";
  const s=check(bridge,text,['go_fortress','read_throne']);
  assert.equal(s.scene,'fortress');
  assert.equal(s.gold,bridge.gold);
  assert.match(s.history.at(-1).text,/third moon/i);
  assert.equal(rolePair(at('go to the bridge'),text),undefined);
  assert.equal(rolePair(s,text),undefined);
});

test('bind a part to its source, then lift the container without spending the remainder',()=>{
  const raw='Pocket a single one of those, then lift the whole dish with the others rattling around in it.';
  const s=check(valley,raw,['pocket_1','take_bowl']);
  assert.equal(s.gold,valley.gold+1);
  assert.equal(remaining(s.flags),2);
  assert.ok(s.flags.bowlTaken);
  assert.equal(rolePair(s,raw),undefined);
  assert.equal(rolePair(at('go to the valley'),raw),undefined);
  for(const text of [raw.replace('a single one','a pair'),raw.replace('those','those beads'),
    raw.replace('others','last coin'),raw.replace('dish','bucket'),raw.replace('lift','spill')])
    assert.equal(rolePair(valley,text),undefined,text);
});

test('a pickup along the way still happens in the original scene',()=>{
  const text='Scoop up that hefty bit of deadfall on my way uphill after whoever made those tracks.';
  const s=check(wood,text,['take_branch','go_tower']);
  assert.equal(s.scene,'tower');
  assert.equal(s.inventory.length,wood.inventory.length+1);
  assert.match(s.inventory.at(-1),/branch/i);
  for(const t of [text.replace('hefty bit of deadfall','bit of gold'),text.replace('uphill','away from the tower'),
    'Never '+text,'He said '+text,text.replace('uphill','maybe uphill'),text+' Then take the chart.'])
    assert.equal(rolePair(wood,t),undefined,t);
});
