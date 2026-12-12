import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,newGame,loadGame} from '../game.js';
import {itemOptions} from '../item-options.js';
import {getSceneAffordances} from '../world-affordances.js';
import {shareCandidates} from '../meaning-share.js';

const play=(state,...steps)=>steps.reduce((s,step)=>loadGame(applyAction(s,step).state),state);
const seen=play(newGame(),'Go to the valley','Inspect the reeds');
const one=play(seen,'Take one crown');
const packed=play(seen,'Take the bowl');
const held=play(one,'Take the bowl');
const away=play(held,'Go to the road','Go to the bridge');
const loose='Only a single gleaming coin for my purse. The rest can sit here in their dish.';
const more='One more out of my little bowl and into our spending money, please. Leave the very last one in there.';

test('one credit is selected from the live menu, preserving the bowl and the stated reserve',()=>{
  for(const [s,request,n] of [
    [seen,loose,1],
    [seen,'A single shiny one for my pouch. Let the others sit here in their little bowl.',1],
    [seen,'Two bright ones for our purse. The last one can stay in its clay dish.',2],
    [seen,'The last one stays in its dish. A pair for my wallet.',2],
    [packed,'Out of my bowl, one for my coin pouch. The other two stay where they are.',1],
    [packed,'Two of the three go in with my spending money. The last one stays inside.',2],
    [one,'Another shiny one for my pocket, leave the other one in there.',1],
    [held,more,1],
    [held,'Just 1 more from it for my purse. The final crown remains where it is.',1],
    [away,'One more for my wallet from my dish. Leave the last in it.',1],
    [away,'Leave the other coin in my bowl. A further coin from there into my pocket.',1]
  ]){
    const before=structuredClone(s);
    const choices=shareCandidates(s,request);
    assert.deepEqual(s,before);
    const live=itemOptions(s,getSceneAffordances(s).entities,request).find(o=>o.count===n);
    assert.deepEqual(choices,[live],request);
    const after=play(s,choices[0].command);
    assert.equal(after.gold,s.gold+n,request);
    assert.equal(after.flags.crownsTaken,s.flags.crownsTaken+n);
    assert.equal(after.flags.bowlTaken,s.flags.bowlTaken);
    assert.deepEqual(after.inventory,s.inventory);
    assert.equal(after.flags.ogre,s.flags.ogre);
  }
});

test('the share and remainder have independent amounts, owners and number agreement',()=>{
  for(const [s,request] of [
    [seen,'One more for my purse. The rest can sit in their dish.'],
    [seen,'Two more shiny ones for my purse. Leave the last one in there.'],
    [seen,'A shiny one for my purse. Leave the last one in the bowl.'],
    [seen,'A shiny one for my purse. Leave one in the bowl.'],
    [seen,'Two shiny ones for my purse. The rest stay in their bowl.'],
    [seen,'Two coins for my wallet. Leave the others in the bowl.'],
    [seen,'Two shiny ones for my purse. The last one stays where they are.'],
    [seen,'A pair for my purse. The last one remains in my bowl.'],
    [seen,'One from her bowl into my wallet. Leave two inside.'],
    [seen,'Two for his purse. Leave one inside.'],
    [seen,'One of the two goes into our wallet. Leave the rest in there.'],
    [seen,'One for our purse. Leave everything in the bowl.'],
    [seen,'One for my pocket. Keep the whole lot in there.'],
    [seen,'One for my wallet. Keep both in the bowl.'],
    [seen,'One for my purse. Leave the coins in the bowl.'],
    [seen,'Two shiny ones goes into my purse. Leave the last one inside.'],
    [seen,'All three for my purse. Leave the rest in the bowl.'],
    [one,'Both for my purse. Leave the very last one in there.'],
    [one,'Another one for my purse. Leave both in there.'],
    [held,'One more for my wallet. The rest can sit here in its little bowl.'],
    [held,'One more out of my dish for my purse. Leave two in it.'],
    [held,'One more from my bowl for my wallet. Leave the last one in her dish.'],
    [held,'One more from my bowl for my wallet. Leave the last one in my purse.'],
    [held,'One more from my bowl for my wallet. Leave them in the bowl.'],
    [packed,more],[packed,loose],[play(held,'Take one crown'),more]
  ])assert.deepEqual(shareCandidates(s,request),[],request);
});

test('relative quantities, pointers and custody require evidence from the current world',()=>{
  for(const s of [play(seen,'Look at the water'),play(seen,'Go to the road'),newGame()])
    assert.deepEqual(shareCandidates(s,loose),[]);
  assert.deepEqual(shareCandidates(away,'One more from it for my wallet. Leave the last one in my dish.'),[]);
  for(const corrupt of [
    s=>s.memory.events.pop(),
    s=>s.memory.events[1].entities.splice(-1),
    s=>s.memory.events[2].resolvedAction='observe valley.coins',
    s=>s.memory.events[2].changes.find(c=>c.field==='gold').after++,
    s=>s.memory.events[3].resolvedAction='observe valley.bowl',
    s=>s.memory.events[3].changes.find(c=>c.field==='inventory').after.pop(),
    s=>s.inventory.pop(),s=>s.inventory.push('Cracked clay bowl'),
    s=>s.gold++,s=>s.flags.crownsTaken=0,s=>s.flags.ending='restored'
  ]){
    const s=structuredClone(held);
    corrupt(s);
    assert.deepEqual(shareCandidates(s,more),[],String(corrupt));
  }
  const full=structuredClone(seen);
  full.memory.baseline.gold=full.gold=9998;
  assert.deepEqual(shareCandidates(full,'Two shiny ones for my purse. Leave the last one inside.'),[]);
  assert.equal(shareCandidates(full,loose)?.[0].count,1);
});

test('no transfer is inferred from questions, proposals, unrelated orders or a second action',()=>{
  for(const text of [
    'One or two for my wallet. Leave the rest in there.',
    'A few shiny ones for my purse. The rest stay in the dish.',
    'A shiny coin for my wallet if I can. Leave the rest in there.',
    'One for my pocket? Leave the others in the dish.',
    'One for my pocket. Leave two in there and pay the toll.',
    'One for my pocket. One for my wallet. Leave the last in the bowl.',
    'A shiny one for my wallet. Leave the others in there. Take the dish.',
    'One for my purse. Leave the rest inside, then count my money.',
    'One from my purse to my wallet. Leave two inside.',
    'One for my purse. Keep two inside and move one to the bridge.'
  ])assert.deepEqual(shareCandidates(seen,text),[],text);
  for(const text of [
    'How much is in my purse?', 'Put one in my pocket.', 'Leave the bowl alone.',
    'One for my wallet.', 'Pay Gorren three crowns.', 'Inspect the reeds.',
    'The one I pocketed stays in my purse. Take the bowl.',
    'One for my pocket. The rest can sit here, dish included.'
  ])assert.equal(shareCandidates(seen,text),undefined,text);
});
