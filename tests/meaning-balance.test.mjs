import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,newGame,loadGame} from '../game.js';
import {additionalCoins,discoveryTransfer} from '../meaning-balance.js';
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

test('a search and an ordered exact pickup stay distinct and read-only in preview',()=>{
  const valley=play(newGame(),'Go to the valley');
  const before=structuredClone(valley);
  for(const [raw,count,manual] of [
    ['I examine those rushes and pocket one crown.',1,false],
    ['First, peer between the stems. If I spot some money, take two.',2,false],
    ['Take a careful look at the reed bed, then put three coins in my purse.',3,false],
    ['I sift through the reeds. Collect a pair of the coins.',2,true],
    ['Rummage among those stalks for coins and grab one.',1,true],
    ['Part the reeds and take two of the crowns if we find coins.',2,true],
    ['I spread the tall reeds. If there are crowns here, I’ll stash a couple.',2,true],
    ['Pull the reeds apart, then pick up exactly 1 coin.',1,true],
  ])assert.deepEqual(discoveryTransfer(valley,raw),{count,manual},raw);
  assert.deepEqual(valley,before);
});

test('a discovery request does not infer unobserved amounts, contents or a different site',()=>{
  const valley=play(newGame(),'Go to the valley');
  const ask='Inspect the reeds. Take five crowns.';
  for(const state of [valley,seen,one,two])
    assert.deepEqual(discoveryTransfer(state,ask),{count:5,manual:false});
  assert.equal(discoveryTransfer(play(seen,'Take the bowl'),ask),null);
  assert.equal(discoveryTransfer(play(valley,'Go to the chapel'),ask),null);
  assert.equal(discoveryTransfer(newGame(),ask),null);
});

test('unsupported contingencies, other acts, negation and ambiguous amounts cannot authorize a discovery transfer',()=>{
  const valley=play(newGame(),'Go to the valley');
  for(const raw of [
    'Check the reeds and pocket a pair.', 'Part the reeds. Take one of them.',
    'Inspect the reeds. Take the coins.', 'Inspect the reeds, take some coins.',
    'Inspect the reeds and take one or two crowns.', 'Inspect the reeds, take zero crowns.',
    'Search the reeds. If there is loot, grab two coins.', 'Inspect the reeds. If the coast is clear, take a crown.',
    'Study the reeds and pocket a coin if I hear a bell.', 'Study the reeds unless somebody is nearby. Take two coins.',
    'Check the reeds, then take two crowns if I find exactly three coins.',
    'Glance at the reeds and grab one coin.', 'Listen to the reeds. Pocket two crowns.',
    'Inspect the reeds. If I find some coins, give one to Mara.', 'Check the rushes, put one coin in her pocket.',
    'Part the reeds, take one crown and grab the bowl.', 'Study the reeds. Take two coins. Head back.',
    'I might check the reeds and take one coin.', 'Don’t inspect the reeds and collect two crowns.',
    'Inspect the reeds but do not pocket a coin.', 'I say “Part the reeds and take two crowns.”',
    'Can I inspect the reeds and pocket two coins?'
  ])assert.equal(discoveryTransfer(valley,raw),null,raw);
});

test('a requested subtotal is a constraint on a further withdrawal',()=>{
  assert.equal(additionalCoins(one,'Make it two in my wallet. Fish out one more, please.'),1);
  assert.equal(additionalCoins(one,'Make it three in my wallet. Fish out one more, please.'),null);
  assert.equal(additionalCoins(two,'Bring it to a pair in my pocket. Pocket another.'),null);
});
