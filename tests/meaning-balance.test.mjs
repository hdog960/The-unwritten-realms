import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,newGame,loadGame} from '../game.js';
import {additionalCoins} from '../meaning-balance.js';
import {resolveMeaning} from '../meaning-runtime.js';

const play=(s,...steps)=>steps.reduce((s,t)=>loadGame(JSON.stringify(applyAction(s,t).state)),s);
const seen=play(newGame(),'Go to the valley','Inspect the reeds');
const one=play(seen,'Take one crown');
const two=play(one,'Take one crown');
const away=play(two,'Take the bowl','Go to the road','Go to the bridge');

test('relative amounts and ordinal positions require the right history',()=>{
  for(const raw of ['Pop the second crown into my wallet.', 'I snag one extra piece.',
    'I grab another one of those shiny ones.', 'Pick out a further coin, leaving one behind.']){
    assert.equal(additionalCoins(one,raw),1,raw);
    assert.equal(additionalCoins(seen,raw),null,raw);
  }
  for(const raw of ['We took one earlier. Stash the other two.', 'Pocket both of them.',
    'Take another two coins.','I collect the rest of the crowns.'])
    assert.equal(additionalCoins(one,raw),2,raw);
  assert.equal(additionalCoins(two,'Pocket the second one.'),null);
  assert.equal(additionalCoins(one,'Pocket the final crown.'),null);
  assert.equal(additionalCoins(one,'Take the third.'),null);
  assert.equal(additionalCoins(two,'Pick up the 3rd coin.'),1);
  assert.equal(additionalCoins(play(seen,'Take two coins'),'Take the last one.'),1);
  assert.equal(additionalCoins(play(two,'Take one crown'),'Take the last crown.'),null);
});

test('removing another coin preserves its container and never pays the local toll',()=>{
  const before=structuredClone(away);
  const raw="Our two coins aren't enough. Extract the last one from my dish, we’ll negotiate tomorrow.";
  assert.equal(additionalCoins(away,raw),1);
  const result=resolveMeaning(away,raw,['pocket_1']);
  assert.deepEqual(away,before);
  assert.equal(result.state.gold,15);
  assert.equal(result.state.flags.crownsTaken,3);
  assert.equal(result.state.flags.ogre,'guarding');
  assert.equal(result.state.scene,'bridge');
  assert.deepEqual(result.state.inventory,away.inventory);
  assert.equal(result.state.flags.bowlStudied,false);
  assert.equal(result.steps.length,1);
  assert.equal(resolveMeaning(away,raw,['pocket_2']),null);
  assert.equal(resolveMeaning(away,raw,['view_ogre']),null);
  assert.equal(additionalCoins(loadGame(result.state),raw),null);
});

test('missing or inconsistent evidence, inaccessible coins and stale references fail closed',()=>{
  const raw='Pocket another crown.';
  const unavailable=play(one,'Go to the road');
  assert.equal(additionalCoins(unavailable,raw),null);
  assert.equal(additionalCoins(play(one,'Inspect the water'),'Pocket one more.'),null);
  assert.equal(additionalCoins(play(one,'Inspect the water'),raw),1);
  for(const patch of [
    s=>s.memory.events.pop(),
    s=>s.memory.events.at(-1).changes.find(c=>c.field==='gold').after++,
    s=>s.memory.events.at(-1).resolvedAction='ask valley.coins',
    s=>s.flags.crownsTaken++,
    s=>s.flags.bowlTaken=true,
    s=>s.gold=9999
  ]){
    const invalid=structuredClone(one);
    patch(invalid);
    assert.equal(additionalCoins(invalid,raw),null);
  }
});

test('conditions, unrelated sources, conflicting quantities and extra actions are outside this parser',()=>{
  for(const raw of [
    'Do I pocket the second coin?', 'I won’t pocket another coin.', 'Maybe take another crown.',
    'I say “Take a second coin.”','Take a second coin if it is safe.', 'I used to take another coin.',
    'Grab another one of his coins.', 'Pocket one more of those apples.', 'Pocket one more of these rings.',
    'Put another coin into her pouch.', 'Take one more from the chest.', 'Take another crown from my purse.',
    'Pocket one more and pay Gorren.', 'Take the rest, then walk away.', 'Take the second and inspect the dish.',
    'Take one more, leaving two.', 'Grab another one one.', 'Take one more coins.', 'Take two more coin.',
    'Take one more or two.', 'Take a third of those coins.', 'I took two earlier. Take the last one.',
    'Transfer another crown.', 'Pocket another one, then hand it to her.', 'I pocket one more. I will pay later.'
  ])assert.equal(additionalCoins(one,raw),null,raw);
});
