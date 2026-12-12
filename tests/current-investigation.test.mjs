import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {currentFrame,resolveCurrent} from '../current-investigation.js';

const path=(s,...commands)=>commands.reduce((state,cmd)=>loadGame(JSON.stringify(applyAction(state,cmd).state)),s);
const atWater=()=>path(newGame(),'Enter the forest','Collect a sturdy branch','Return to the road','Follow the bell');
const parse=(s,raw)=>currentFrame(raw,getSceneAffordances(s).entities);
function probe(s,raw){
  const frame=parse(s,raw);
  assert.ok(frame,raw);
  const result=resolveCurrent(s,raw,frame);
  assert.equal(result.step.source,raw);
  assert.deepEqual(loadGame(s),s);
  return result;
}

test('a deliberate sounding binds the complete method, its location and its purpose',()=>{
  const before=atWater();
  for(const command of ['I carefully gauge the depth of the stream with my sturdy branch.',
    'With my stick, I probe the water','I use the straight ash branch to see how deep the water is',
    'I lower the end of the branch into the water to check the depth without stepping in.',
    'I sound the depth of the stream','I probe the valley water using my stick']){
    const s=structuredClone(before),r=probe(s,command);
    assert.equal(r.step.target,'valley.water');
    assert.equal(r.step.item,'inventory.sturdy_branch');
    assert.ok(s.flags.probeValley);
    assert.match(r.outcome,/gravel/);
    assert.doesNotMatch(r.outcome,/bellrace|altar|bowl/i);
    assert.deepEqual(s.inventory,before.inventory);
    assert.equal(s.gold,before.gold);
  }
});

test('partial contact, a flexible line and a missing tool cannot buy a sounding',()=>{
  const s=atWater();
  for(const raw of ['I touch the water','I dip my hand in the water and feel the current',
    'I dip my stick in the water to see which way the current flows','I lower my rope into the stream']){
    const r=probe(s,raw);
    assert.ok(!s.flags.probeValley);
    assert.doesNotMatch(r.outcome,/gravel|Bellrace|altar/);
  }
  const both=path(newGame(),'Enter the forest','Collect a sturdy branch','Follow the smoke','Talk to Mara','Ask Mara for a rope',
    'Return to the forest','Return to the road','Follow the bell');
  const inventory=structuredClone(both.inventory);
  const rope=probe(both,'I lower the end of my rope into the water to test the depth.');
  assert.match(rope.outcome,/no weight/);
  assert.equal(rope.step.succeeded,false);
  assert.equal(rope.step.item,'inventory.hemp_rope');
  assert.ok(!both.flags.probeValley);
  assert.deepEqual(both.inventory,inventory);
  const noBranch=path(newGame(),'Follow the bell');
  assert.equal(probe(noBranch,'I test the current with my stick').step.succeeded,false);
  assert.ok(!noBranch.flags.probeValley);
});

test('comparison uses earned observations, connects either order, and never harvests discoveries',()=>{
  for(const chapelFirst of [false,true]){
    let s=atWater();
    const sounds=['Use my stick to test the water in the reeds','Probe the water by the pews with my branch'];
    if(chapelFirst){s=path(s,'Enter the chapel');sounds.reverse();}
    assert.doesNotMatch(probe(s,'Compare the two currents').outcome,/gravel|pews|Bellrace/i);
    probe(s,sounds[0]);
    const copy=structuredClone(s);
    assert.match(probe(s,'Review my soundings').outcome,/only one/);
    assert.deepEqual(s,copy);
    s=path(s,chapelFirst?'Leave the chapel':'Enter the chapel');
    const connection=probe(s,sounds[1]);
    assert.match(connection.outcome,/two currents line up.*Bellrace/);
    assert.ok(s.flags.sawUndertow);
    assert.equal(s.flags.reedsInspected,false);
    assert.equal(s.gold,12);
    assert.match(probe(s,'Recall both soundings').outcome,/Bellrace/);
    assert.doesNotMatch(probe(s,sounds[1]).outcome,/two currents line up/);
  }
});

test('no prefix, conflicting locale, report, unknown method or condition authorizes an investigation',()=>{
  const s=atWater();
  for(const raw of ['I test the water with my stick and jump in','I test the current with my branch secretly tomorrow',
    'I lower my branch in the water and secretly take the coins','I might probe the reeds with my branch',
    'I test the water in the chapel with my stick','I probe the water using his stick',
    '“Probe the water with my branch.”','Can I sound the water with a branch?',
    'If it gets dark, test the water with my stick','I promise to test the water with a stick',
    'Do not test the current with the rope','I dip my fingers in the water to open the grate',
    'I lower the branch into the pool to see how deep it is and chase the deer',
    'Use my rope and my branch to test the water','I test the water with my stick without touching the water',
    'I use my measuring rod to check the depth'])assert.equal(parse(s,raw),null,raw);
  const frame=parse(s,'probe the water with a stick');
  s.scene='chapel';
  assert.equal(resolveCurrent(s,'probe the water with a stick',frame).step.succeeded,false);
  assert.ok(!s.flags.probeValley&&!s.flags.probeChapel);
});

test('an actual journey follows the current without losing actions or awarding coins',()=>{
  const before=atWater();
  const blocked=applyAction(before,'Probe the stream with my stick and jump into the sky.');
  assert.deepEqual(blocked.state.flags,before.flags);
  const first=applyAction(before,'Probe the reeds with my stick and enter the chapel.');
  assert.equal(first.state.scene,'chapel');
  assert.equal(first.state.turn,before.turn+1);
  assert.equal(first.state.flags.probeReeds,true);
  const second=applyAction(loadGame(first.state),'I lower my branch into the water until I feel the bottom.');
  assert.match(second.outcome,/two feet.*Bellrace/);
  const compare=applyAction(loadGame(second.state),'Compare the current here with the one in the valley');
  assert.match(compare.outcome,/reeds.*pews.*Bellrace/i);
  const arrived=path(compare.state,'Enter the Bellrace');
  assert.equal(arrived.scene,'sluice');
  assert.equal(arrived.gold,before.gold);
  assert.deepEqual(arrived.inventory,before.inventory);
  assert.equal(arrived.journal.filter(line=>/current runs beneath/i.test(line)).length,1);
});

test('a colloquial current check stays a surface observation and keeps the exact tool',()=>{
  const s=atWater();
  for(const raw of ['I dip the tip of my branch into the water here to feel for a current.',
    'I trail my fingers in the stream here to check for any pull.',
    'I put the end of the stick in the water to see which way the water is moving.',
    'I dip a hand in the reeds here and feel for movement.']){
    const r=applyAction(s,raw);
    assert.equal(r.steps?.[0].capability,'probe',raw);
    assert.equal(r.steps[0].item,/branch|stick/.test(raw)?'inventory.sturdy_branch':undefined);
    assert.match(r.outcome,/toward|direction of/);
    assert.ok(!r.state.flags.probeValley&&!r.state.flags.probeReeds&&!r.state.flags.reedsInspected);
    assert.equal(r.state.gold,s.gold);
    assert.deepEqual(r.state.inventory,s.inventory);
  }
  for(const raw of ['I put my branch into the water here and feel for a current and grab the bowl.',
    'I dip the tip of her branch into the water here to feel for a current.',
    'I dip the tip of my branch into the water here to feel for a creature.',
    'I dip my hand in the water here after I move to the chapel.',
    'If I feel a current, I dip the stick in the water here.'])assert.equal(parse(s,raw),null,raw);
  assert.equal(parse(s,'I probe the bottom of the stream with my branch.').depth,true);
});
