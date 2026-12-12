import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {currentFrame,waterSense} from '../current-investigation.js';

const walk=(s,...actions)=>actions.reduce((state,action)=>applyAction(state,action).state,s);
const bank=walk(newGame(),'Enter the forest','Collect a sturdy branch','Return to the road','Follow the bell');
const chapel=walk(bank,'Enter the chapel');
const vault=walk(chapel,'Take the relic','Leave the chapel','Return to the road','Approach the bridge',
  'Pay the toll','Cross toward the keep','Open the hatch','Descend to the moon vault');
const read=(s,raw)=>currentFrame(raw,getSceneAffordances(s).entities);

test('a position narrows a sounding to one reachable patch of water',()=>{
  for(const [start,raw,flag,details] of [
    [bank,'From the bank, I lower my stick into the water to feel for the bottom.','probeValley',/gravel/],
    [bank,'I press the stick to the bottom between the rushes.','probeReeds',/pulls hard/],
    [bank,'I lower the stick into the water to see if I can touch the bottom.','probeValley',/gravel/],
    [bank,'I kneel beside the reeds and push the branch down until I feel the bottom.','probeReeds',/pulls hard/],
    [chapel,'With my branch I reach for the bottom under the collapsed altar.','probeChapel',/two feet/],
    [chapel,'I test the water beneath the altar stone with my branch.','probeChapel',/two feet/],
    [vault,'From the ledge, I lower my branch into the black pool as far as it will go.','probeVault',/without finding bottom/]
  ]){
    const r=applyAction(start,raw);
    assert.equal(r.steps?.[0]?.method,'sound',raw);
    assert.equal(r.steps[0].source,raw);
    assert.match(r.outcome,details);
    assert.ok(loadGame(r.state).flags[flag]);
    assert.deepEqual(r.state.inventory,start.inventory);
    assert.equal(r.state.gold,start.gold);
    assert.ok(!r.state.flags.sawUndertow);
  }
});

test('light contact and a short reach leave the bottom unknown',()=>{
  for(const raw of ['I skim the surface of the stream with the tip of my branch.',
    'I touch the water with my stick.', 'I trail the branch across the surface.',
    'Kneeling at the edge, I dip my hand in the water.',
    'I feel for the bottom of the stream with my hand.',
    'I reach down for the bottom with my fingers.']){
    const r=applyAction(bank,raw);
    const step=r.steps?.[0];
    assert.equal(step?.method,/branch|stick/.test(raw)?'dip':'hand',raw);
    assert.equal(step.succeeded,!raw.includes('bottom'));
    assert.doesNotMatch(r.outcome,/gravel|handspan|bellrace/i);
    assert.ok(!r.state.flags.probeValley&&!r.state.flags.probeReeds);
  }
  const empty=walk(newGame(),'Follow the bell');
  const missing=applyAction(empty,'I use my branch to feel for the bottom.');
  assert.equal(missing.steps[0].succeeded,false);
  assert.deepEqual(missing.state.inventory,empty.inventory);
});

test('hearing the altar and following foam belong to local senses',()=>{
  for(const raw of ['Which way is the foam drifting?','Where does the water flow?','Which way is the surface foam drifting?']){
    assert.deepEqual(waterSense(raw,'valley'),{key:'current',question:true});
    assert.equal(waterSense(raw,'chapel'),null);
    assert.equal(read(bank,raw),null);
    const question=applyAction(bank,raw);
    assert.equal(question.intent.kind,'question');
    assert.deepEqual(question.steps,[]);
    assert.match(question.outcome,/foam drift/);
    assert.deepEqual(question.state.flags,bank.flags);
  }
  for(const raw of ['Listen closely beside the altar','I press my ear against the altar stone and listen.']){
    assert.equal(waterSense(raw,'chapel')?.key,'echo');
    assert.equal(waterSense(raw,'valley'),null);
    assert.equal(read(chapel,raw),null);
    const hearing=applyAction(chapel,raw);
    assert.match(hearing.outcome,/hollow gulp/);
    assert.equal(hearing.steps[0].capability,'listen');
    assert.ok(!hearing.state.flags.probeChapel);
  }
});

test('a matching fragment cannot supply another method, action or location',()=>{
  for(const raw of ['I reach for the bottom with a metal rod','I dip her stick into the water',
    'I touch the surface with my branch and dive in','I lower my branch until the floor opens',
    'From the altar, I lower my branch into the stream','I use my hand and my stick to test the water',
    'I skim the water with my branch if it is safe','I would reach for the bottom with my branch',
    'I dip the stick in the stream to see how deep the black pool is','I use my stick to see the stream',
    'I lower the branch into the black pool to feel for the bottom','I watch the foam and follow it into the chapel']){
    assert.equal(read(bank,raw),null,raw);
    assert.equal(waterSense(raw,'valley'),null,raw);
  }
});
