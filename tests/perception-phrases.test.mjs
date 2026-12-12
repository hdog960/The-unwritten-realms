import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction} from '../game.js';
import {meaningOptions} from '../meaning-options.js';
import {mayInterpret,meaningTask} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';

const enter=(s,command)=>applyAction(s,command).state;
const road=newGame(),forest=enter(road,'Enter forest'),camp=enter(forest,'Go to camp');
const valley=enter(road,'Go to the valley'),chapel=enter(valley,'Enter chapel');
const bridge=enter(road,'Go to the bridge');

function observe(s,raw,id,target){
  assert.ok(mayInterpret(s,raw,applyAction(s,raw)),raw);
  const task=meaningTask(s,raw);
  const acts=task.decode({finishReason:'stop',text:JSON.stringify({acts:[id]})});
  const result=resolveMeaning(s,raw,acts);
  assert.ok(result,raw);
  assert.deepEqual(result.steps.map(step=>step.resolvedTarget||step.target),[target],raw);
  assert.equal(result.state.scene,s.scene);
  assert.equal(result.state.gold,s.gold);
  assert.deepEqual(result.state.inventory,s.inventory);
  return result.state.flags;
}

test('airborne clues bind to a visible scent without taking anything or starting a conversation',()=>{
  for(const raw of ["Where's that stench coming from?",'Take a big old sniff.',
    'What do I pick up on the wind?','What are my nostrils picking up?']){
    const flags=observe(camp,raw,'smell_camp','camp.pot');
    assert.equal(flags.hunterMap,camp.flags.hunterMap);
    assert.equal(resolveMeaning(camp,raw,['view_pot']),null);
  }
  observe(forest,'Sample the air.','smell_forest','forest.smoke');
  observe(forest,'What does the breeze carry?','smell_forest','forest.smoke');
});

test('describing a sound leaves the source open among local listening choices only',()=>{
  const raw="Where's that whooshing coming from?";
  assert.deepEqual(meaningOptions(valley,raw).map(o=>o.id).sort(),['hear_bell','hear_reeds','hear_water']);
  assert.equal(observe(valley,raw,'hear_water','valley.water').reedsInspected,false);
  for(const ids of [['hear_water','hear_reeds'],['part_reeds'],['view_water'],['hear_river']])
    assert.equal(resolveMeaning(valley,raw,ids),null);
  observe(bridge,'Can we make out that distant rumble?','hear_river','bridge.ravine');
  const flags=observe(chapel,"No touching. What's making that racket?",'hear_water','chapel.water');
  assert.equal(flags.probeChapel,chapel.flags.probeChapel);
  observe(chapel,'Pinpoint that clunk.','hear_water','chapel.water');
  assert.equal(observe(road,'No peeking back. Lend an ear to that crunch.','hear_snap','crossroads.noise').noiseInvestigated,false);
});

test('a general question about nearby sounds does not force a particular source',()=>{
  for(const raw of ['Anything breaking the silence?', 'What can I hear around me?']){
    observe(valley,raw,'hear_area','valley.scene');
    assert.equal(resolveMeaning(valley,raw,['hear_water']),null);
  }
});

test('negated, conditional, quoted, and multi-act phrases cannot use the single-sense shortcut',()=>{
  for(const [s,raw,id] of [
    [camp,'No sniffing.','smell_camp'],
    [camp,"I'll breathe in once we're done.",'smell_camp'],
    [chapel,'I say "What is making that racket?"','hear_water'],
    [valley,'If I hear a splash, inspect the reeds.','hear_water'],
    [valley,'Listen to the water and collect the coins.','hear_water']
  ]){
    assert.ok(!meaningOptions(s,raw).some(o=>o.sensoryOnly),raw);
    assert.equal(resolveMeaning(s,raw,[id]),null,raw);
  }
  const bowl=enter(valley,'Inspect the reeds');
  const raw="Count what's rattling in that bowl, please.";
  assert.ok(resolveMeaning(bowl,raw,['bowl_contents']));
  assert.equal(resolveMeaning(bowl,raw,['hear_water']),null);
});
