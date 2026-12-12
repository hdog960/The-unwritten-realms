import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {carriedBalance,explicitAccounting} from '../meaning-cargo.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {meaningOptions} from '../meaning-options.js';
import {remaining} from '../region-rules.js';

const play=(s,...steps)=>steps.reduce((s,t)=>loadGame(applyAction(s,t).state),s);
const seen=play(newGame(),'Go to the valley','Inspect the reeds');
const one=play(seen,'Take one crown');
const two=play(one,'Take one crown');
const away=play(one,'Take the bowl','Go to the chapel');

test('an included vessel travels with its contents only when the whole group moves',()=>{
  const withBranch=play(newGame(),'Go to Thornwood','Take the branch','Go to the road','Go to the valley','Inspect the reeds','Take one crown');
  for(const [s,raw] of [
    [seen,'Take all three crowns, bowl included.'],
    [withBranch,'Both crowns can ride in their own clay bowl. Gather up the whole lot, vessel included.'],
    [two,'The last one will ride in its own dish. Scoop up the lot, bowl and all, just like that.'],
    [one,'We’ll hoist that whole bowl now, with both coins rattling about in it.'],
    [one,'I’ll bring the vessel now, with what’s left rolling around in it.']
  ]){
    const before=structuredClone(s);
    assert.deepEqual(meaningOptions(s,raw).map(o=>o.id),['take_bowl'],raw);
    const r=resolveMeaning(s,raw,['take_bowl']);
    assert.equal(r?.resolvedAction,'take valley.bowl',raw);
    assert.deepEqual(s,before);
    assert.equal(r.state.gold,s.gold);
    assert.equal(remaining(r.state.flags),remaining(s.flags));
    assert.deepEqual(r.state.inventory,[...s.inventory,'Cracked clay bowl']);
    assert.equal(resolveMeaning(s,raw,['pocket_'+remaining(s.flags)]),null);
    assert.equal(carriedBalance(r.state,raw),undefined);
  }
});

test('a purse allocation leaves the correct remainder and vessel in their prior location',()=>{
  for(const [s,raw,n] of [
    [seen,'Just a single gleaming one for our wallet, thanks. The other two can sit here in the reeds, dish included.',1],
    [seen,'The last crown stays among the rushes, bowl and all. Two bright ones for my purse.',2],
    [one,'One for my purse. The last one will sit right here, dish included.',1],
    [away,'One more out of my bowl and into my wallet, please. Save the last coin for later.',1]
  ]){
    const before=structuredClone(s),id='pocket_'+n;
    assert.deepEqual(meaningOptions(s,raw).map(o=>o.id),[id],raw);
    const r=resolveMeaning(s,raw,[id]);
    assert.equal(r?.resolvedAction,'take valley.coins',raw);
    assert.deepEqual(s,before);
    assert.equal(r.state.gold,s.gold+n);
    assert.equal(remaining(r.state.flags),remaining(s.flags)-n);
    assert.equal(r.state.flags.bowlTaken,s.flags.bowlTaken);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.equal(r.state.scene,s.scene);
    assert.equal(resolveMeaning(s,raw,['take_bowl']),null);
    assert.equal(resolveMeaning(s,raw,['pocket_'+remaining(s.flags)]),null);
  }
});

test('counting the remainder after a verified pickup changes no possessions',()=>{
  for(const [s,raw,expected] of [
    [one,'How many coins are still in there after the crown I took? Count them where they are.',/two old crowns.*13 spendable/],
    [two,'How much is left inside the bowl after the two I collected?',/one old crown.*14 spendable/]
  ]){
    assert.deepEqual(meaningOptions(s,raw).map(o=>o.id),['bowl_contents'],raw);
    const r=resolveMeaning(s,raw,['bowl_contents']);
    assert.match(r.outcome,expected);
    assert.deepEqual(r.steps,[]);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.deepEqual(r.state.flags,s.flags);
    assert.equal(r.state.gold,s.gold);
    assert.equal(resolveMeaning(s,raw,['pocket_1']),null);
  }
});

test('a conflicting count, source or destination cannot reduce a group to a partial pickup',()=>{
  const stale=play(one,'Look at the water');
  const corrupt=structuredClone(one);
  corrupt.flags.crownsTaken=0;
  for(const [s,raw] of [
    [seen,'The other two can ride in their own bowl. Scoop up the lot, dish and all.'],
    [one,'The other two can ride in her dish. Pick up the lot, vessel included.'],
    [one,'The other two can ride in their own bowl.'],
    [one,'Take all three, dish included.'],
    [one,'I might take the lot, bowl included.'],
    [one,'Pick up the lot, bowl included if nobody objects.'],
    [stale,'Take the lot, bowl and all.'],
    [one,'Pick up the lot, bowl included. Then go to the road.'],
    [one,'Take the lot, bowl included. One for my pocket.'],
    [seen,'One for her purse. The rest can stay here, bowl included.'],
    [seen,'One in my pocket. The rest can sit here, dish included.'],
    [seen,'Two for my purse. The other two stay here, bowl included.'],
    [seen,'Two for my purse. The rest can sit in the chapel, bowl included.'],
    [one,'Two for my purse. The rest can sit by the reeds, bowl included.'],
    [stale,'A single shiny one for my pocket. The rest can sit here, dish included.'],
    [corrupt,'One for my pocket. The rest can sit here, dish included.'],
    [away,'One for my pocket. The rest can sit here, dish included.'],
    [away,'One more into our purse, save two for later.'],
    [away,'One more into our purse, save both for later.'],
    [one,'How much is still in there after the two I took? Count it in place.'],
    [stale,'How much is still in there after the one I took?']
  ]){
    assert.equal(explicitAccounting(s,raw),true,raw);
    assert.equal(carriedBalance(s,raw),undefined,raw);
    assert.deepEqual(meaningOptions(s,raw),[],raw);
    for(const id of ['take_bowl','pocket_1','pocket_2','pocket_3'])
      assert.equal(resolveMeaning(s,raw,[id]),null,raw);
  }
});

test('a retained earlier credit and intact cargo authorize only a vessel pickup',()=>{
  for(const [s,raw] of [
    [one,"I'll carry that vessel away, change and all. The crown I pocketed stays in my pouch."],
    [one,'Keep the one I took in my purse and lift the dish with both coins inside.'],
    [two,'We’ll bring the bowl, cash and all. Those two we took remain in our wallet.'],
    [play(seen,'Take two coins'),'The two coins I collected stay with me. Hoist the dish with the last coin inside.']
  ]){
    const before=structuredClone(s);
    assert.deepEqual(meaningOptions(s,raw).map(o=>o.id),['take_bowl'],raw);
    assert.equal(carriedBalance(s,raw)?.id,'take_bowl',raw);
    const result=resolveMeaning(s,raw,['take_bowl']);
    assert.deepEqual(s,before);
    assert.equal(result?.steps.length,1,raw);
    assert.equal(result.state.flags.bowlTaken,true);
    assert.equal(result.state.gold,s.gold);
    assert.equal(remaining(result.state.flags),remaining(s.flags));
    assert.equal(resolveMeaning(s,raw,['pocket_1']),null);
    assert.equal(carriedBalance(result.state,raw),undefined);
  }
});

test('a further withdrawal reconciles the find, loose balance and remainder separately',()=>{
  for(const [s,raw,count] of [
    [one,'Make it two altogether. Fish just one more out for my wallet and leave the rest where I found it.',1],
    [one,'Pull one more out of the dish for my purse, leaving me with fourteen coins in my purse. Leave the last one inside.',1],
    [one,'Make that three crowns in all. Pocket another two coins.',2],
    [two,'Take the last one. That makes three in total.',1],
    [away,'Make it two in total. Take another crown from my bowl and leave one inside.',1]
  ]){
    const before=structuredClone(s),id='pocket_'+count;
    assert.equal(carriedBalance(s,raw)?.count,count,raw);
    assert.deepEqual(meaningOptions(s,raw).map(o=>o.id),[id],raw);
    const result=resolveMeaning(s,raw,[id]);
    assert.deepEqual(s,before);
    assert.equal(result?.steps.length,1,raw);
    assert.equal(result.state.gold,s.gold+count);
    assert.equal(remaining(result.state.flags),remaining(s.flags)-count);
    assert.equal(result.state.flags.bowlTaken,s.flags.bowlTaken);
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.equal(resolveMeaning(s,raw,['take_bowl']),null);
    assert.equal(carriedBalance(result.state,raw),undefined);
  }
});

test('conflicting amounts, ownership, other acts and uncommitted instructions cannot move money',()=>{
  for(const [s,raw] of [
    [seen,'The one I took stays in my pocket. Take the dish.'],
    [one,'The two I took stay with me. Take the dish, money and all.'],
    [one,'I took one. Lift the dish with the last crown inside.'],
    [one,'Keep the one I collected in her purse and take the bowl.'],
    [one,'Take her dish, change and all. The one I took stays in my purse.'],
    [one,'Take the dish, money and all. Leave the rest where I found it.'],
    [one,'Make that three in total. Fish one more out for my pocket.'],
    [one,'Make that two altogether. Take another one and leave two inside.'],
    [one,'Make that three altogether. Take another two and leave the rest there.'],
    [one,'Make it two altogether. Take one more. That leaves me with 15 crowns in my purse.'],
    [one,'Make it two in all. Take another one from my bowl.'],
    [one,'Make it two altogether. Fish another one out for his purse.'],
    [one,'Make it two in total. Fish one more out of the fountain.'],
    [one,'Make that two altogether. I might take another coin.'],
    [one,'I took one. I will not take another coin.'],
    [one,'Make it two altogether. Take one more if nobody sees me.'],
    [one,'I took one. Take the bowl and put the coins in my purse.'],
    [one,'Take the bowl, money and all. I took one. Go to the chapel.'],
    [one,'I took one. “Take another coin.”'],
    [one,'The one I collected stays in my pocket.'],
    [one,'Make it two altogether. Take one more?'],
    [away,'I pocketed one. Take the bowl, cash and all.'],
    [away,'Take one more from my dish. Leave the rest where I found it.'],
    [play(one,'Look at the water'),'Make it two in all. Fish one more out for my wallet.'],
    [play(one,'Go to the road'),'I took one. Pick up the bowl, money and all.']
  ])assert.equal(carriedBalance(s,raw),undefined,raw);
});

test('credits require matching history and unbroken custody',()=>{
  const carry='Carry the bowl, cash and all. The one I took stays in my purse.';
  for(const corrupt of [
    s=>s.memory.events.pop(),
    s=>s.memory.events.at(-1).resolvedAction='observe valley.coins',
    s=>s.memory.events.at(-1).changes.find(c=>c.field==='gold').after++,
    s=>s.flags.crownsTaken++,
    s=>s.flags.bowlTaken=true,
    s=>s.gold++
  ]){
    const s=structuredClone(one);
    corrupt(s);
    assert.equal(carriedBalance(s,carry),undefined);
  }
  const spent=play(one,'Take the bowl','Go to the road','Go to the bridge','Pay the ogre three crowns');
  assert.ok(spent.gold<one.gold);
  assert.equal(carriedBalance(spent,'Make that two in total. Take another crown from my bowl.'),undefined);
});


test('failed accounting cannot be retried as a simpler pickup',()=>{
  for(const [s,raw] of [
    [one,'The two I took stay with me. Take the dish, money and all.'],
    [one,'I took one. Lift the dish with the last crown inside.'],
    [one,'Make it two in all. Take another one from my bowl.'],
    [one,'The one I collected stays in my pocket.'],
    [one,'I took one. Take the bowl and put the coins in my purse.'],
    [away,'I pocketed one. Take the bowl, cash and all.'],
    [away,'Take one more from my dish. Leave the rest where I found it.']
  ]){
    assert.ok(explicitAccounting(s,raw),raw);
    assert.equal(carriedBalance(s,raw),undefined,raw);
    assert.deepEqual(meaningOptions(s,raw),[],raw);
    for(const id of ['take_bowl','pocket_1','pocket_2'])
      assert.equal(resolveMeaning(s,raw,[id]),null,raw);
  }
  for(const raw of ['How many coins did I take?', 'I took one. How much is left in the bowl?',
    'Inspect my dish.', 'One last look at the bank.', 'Take one more.', 'I grabbed one. Read the map.',
    'Make it two in my wallet. Fish out one more, please.', 'I took one. Take the bowl and tell me my balance.'])
    assert.equal(explicitAccounting(one,raw),false,raw);
});
