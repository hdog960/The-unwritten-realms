import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,newGame,loadGame} from '../game.js';
import {additionalCoins,directAllocation,discoveryTransfer,unboundBalance,unboundRemainder,permittedWithdrawal,containerOrder,learnedWithdrawal} from '../meaning-balance.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {mayInterpret,meaningTask} from '../meaning-task.js';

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

test('a target subtotal withdraws only the difference from this find and preserves the vessel',()=>{
  const carried=play(one,'Take the bowl','Go to the chapel','Take the silver moon charm');
  for(const [s,text,count] of [
    [one,'Bring my tally from this dish up to 2. Leave the bowl behind.',1],
    [one,'Make it a pair in my wallet from this stash.',1],
    [one,'Pocket three crowns from that find all told.',2],
    [two,'Raise the total from the clay bowl to three.',1],
    [carried,'Make it two coins in total from my bowl in my pouch. Keep both keepsakes.',1]
  ]){
    const before=structuredClone(s);
    assert.equal(directAllocation(s,text),count,text);
    const task=meaningTask(s,text);
    const options=JSON.parse(task.messages.at(-1).content).choices;
    assert.deepEqual(Object.keys(options),['pocket_'+count],text);
    const result=resolveMeaning(s,text,['pocket_'+count]);
    assert.deepEqual(s,before);
    assert.equal(result.state.gold,s.gold+count);
    assert.equal(result.state.flags.crownsTaken,s.flags.crownsTaken+count);
    assert.equal(result.state.flags.bowlTaken,s.flags.bowlTaken);
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.equal(result.steps.length,1);
    assert.equal(directAllocation(result.state,text),null);
    assert.equal(resolveMeaning(s,text,['pocket_'+(3-count)]),null);
  }
});

test('subtotal requests need a known source and a supported, unmet target',()=>{
  const text='Make it two in my purse from this find.';
  const broken=structuredClone(one);
  broken.memory.events.at(-1).changes.find(c=>c.field==='gold').after++;
  for(const s of [seen,two,broken,play(one,'Inspect the water'),play(one,'Go to the road'),{...one,gold:9999}])
    assert.equal(directAllocation(s,text),null);
  for(const raw of [
    'Make it two from her purse in my wallet.', 'Make it two in my pocket from his stash.',
    'Make it two from this haul in my pocket, leaving two behind.',
    'Make it two from the bowl in my purse. Take two more coins.',
    'Make it four from this lot in my wallet.', 'Bring my tally from this dish to one.',
    'Can I bring my total from the bowl to three?', 'Maybe make it three in my pocket from the bowl.',
    'Raise the total from this stash to two then grab the dish.'
  ])assert.equal(directAllocation(one,raw),null,raw);
});

test('an allocation binds the purse separately from the amount left on site',()=>{
  const before=structuredClone(seen);
  for(const [text,count] of [
    ['A pair into my wallet. The other one stays in the dish.',2],
    ['One for the next visitor and two for me.',2],
    ['Leave two behind, one for my pocket.',1],
    ['One crown goes straight into my purse, the rest for whoever passes by.',1],
    ['The bowl stays where it is. 2 for my coin pouch, 1 for someone else.',2],
    ['I pocket one of them. The remaining two stay there.',1],
    ['I transfer all three crowns to my wallet.',3],
  ])assert.equal(directAllocation(seen,text),count,text);
  assert.equal(directAllocation(one,'Leave one behind, one for the pouch.'),1);
  assert.equal(directAllocation(one,'Both crowns in my pocket.'),2);
  assert.deepEqual(seen,before);
});

test('a later claim of a declared share collects only the player’s allocation once',()=>{
  const before=structuredClone(seen);
  for(const [text,count] of [
    ['My cut is one crown, two for the next pilgrim passing this way. I pocket mine.',1],
    ['A pair for me. Leave the other one in the dish. Then I put my cut into my wallet.',2],
    ['One crown for the next visitor to come by, two are mine. I claim my portion.',2],
    ['One for myself, two for whoever comes along next. I simply take my share.',1],
    ['A couple of coins are mine. I collect my cut.',2]
  ]){
    assert.equal(directAllocation(seen,text),count,text);
    const choices=JSON.parse(meaningTask(seen,text).messages.at(-1).content).choices;
    assert.deepEqual(Object.keys(choices),['pocket_'+count],text);
    const r=resolveMeaning(seen,text,['pocket_'+count]);
    assert.equal(r.state.gold,seen.gold+count);
    assert.equal(r.state.flags.crownsTaken,count);
    assert.equal(r.state.flags.bowlTaken,false);
    assert.equal(r.steps.length,1);
    assert.equal(resolveMeaning(seen,text,['pocket_'+(3-count)]),null);
  }
  assert.deepEqual(seen,before);
});

test('a chosen count survives a pronoun in the following withdrawal',()=>{
  for(const [text,count] of [
    ['A pair of them should suffice. Tuck those into my wallet. Leave the bowl resting where it is.',2],
    ['I choose one crown, then put it with my other cash.',1],
    ['Two of ’em are enough. I pocket them.',2],
    ["One of these'll do fine. Add it to my money.",1],
    ["Two will do me nicely. Move 'em in with the rest of my coins.",2],
    ['I settle on a couple of those. I slide them into my purse, leaving the container lying here.',2]
  ]){
    assert.equal(directAllocation(seen,text),count,text);
    const menu=JSON.parse(meaningTask(seen,text).messages.at(-1).content).choices;
    assert.deepEqual(Object.keys(menu),['pocket_'+count],text);
    const result=resolveMeaning(seen,text,['pocket_'+count]);
    assert.equal(result.state.gold,seen.gold+count);
    assert.equal(result.state.flags.crownsTaken,count);
    assert.equal(result.state.flags.bowlTaken,false);
    assert.equal(result.steps.length,1);
    for(const wrong of ['pocket_3','take_bowl','view_bowl'])assert.equal(resolveMeaning(seen,text,[wrong]),null);
  }
});

test('a bare selection, conflicting pronoun or stale object cannot authorize a withdrawal',()=>{
  const text='A pair of these will do. Put them with my coins.';
  for(const s of [two,play(newGame(),'Go to the valley'),play(seen,'Inspect the water'),
    play(seen,'Take the bowl','Go to the chapel','Take the silver moon charm')])
    assert.equal(directAllocation(s,text),null);
  for(const raw of [
    'A pair of them should suffice.', 'I choose one crown. Pocket them.',
    'I opt for two. Stash that one.', 'Two would do. I might pocket those.',
    'Two of these. I pocket them if nobody objects.', 'One or two will do. Take them.',
    'A pair of figs is enough. I put them with my money.', 'Two coins. I transfer them to his purse.',
    'One crown. Leave the dish alone. Pocket it.', 'I pick out one coin, leave two behind, then pocket them.',
    'One will do. Pocket it and inspect the bowl.', 'Two will be enough. Do I take them?',
    "One for me. I won't put it in my purse.", 'I pocket one. I pocket it again.'
  ])assert.equal(directAllocation(seen,raw),null,raw);
});

test('a share cannot be guessed, transferred to someone else, collected twice or inferred from a different action',()=>{
  const carried=play(one,'Take the bowl');
  assert.equal(directAllocation(carried,'One for me and one for whoever comes by. I pocket my cut.'),null);
  for(const text of [
    'Pocket my share.', 'Half for me, half for whoever comes along. I claim mine.',
    'Two for me. One for someone else. I slip my share into her wallet.',
    'Two for me, two for a stranger. I take my part.', 'One for me, one for the next wanderer. I collect mine.',
    'Pocket my portion. Two for me, one for the next pilgrim.',
    'Two for me, one for the next visitor. I may collect my share.',
    'A pair for me. I collect my cut then leave.', 'One for me. I pocket my share. I collect it again.',
    'One for me, two for someone else. Pocket my half.', 'Two for me, one for the guard. I collect mine.'
  ])assert.equal(directAllocation(seen,text),null,text);
  const observe='I wonder how fast a coin would sink. Try the current with one finger. My money remains untouched.';
  for(const parser of [directAllocation,additionalCoins,discoveryTransfer])
    assert.equal(parser(carried,observe),null);
});

test('an initial count check constrains the source and leaves the transfer amount to the order',()=>{
  const packed=play(one,'Take the bowl');
  const other=play(packed,'Go to the chapel','Take the silver moon charm');
  for(const [s,text,count] of [
    [seen,'Are there three old crowns in the dish? Please slip two into my pocket.',2],
    [packed,'There should still be 2 inside, right? Gently pour one of them into my wallet.',1],
    [packed,'Do I still have a pair of coins in there? Then I will pocket one.',1],
    [packed,'How many coins are left in my bowl? Transfer 1 to my purse.',1],
    [packed,'Two remain, correct? Tuck just one of these into my money pouch.',1],
    [other,'Does my clay bowl still hold two crowns? Pocket one of those.',1],
    [other,'My vessel has a pair of coins, right? Pour another one from there into my purse.',1],
    [away,'One left in my bowl? Put a single coin in my pocket.',1]
  ])assert.equal(directAllocation(s,text),count,text);

  const before=structuredClone(packed);
  const raw='Two of those left inside, yes? Tip exactly one into my wallet.';
  const result=resolveMeaning(packed,raw,['pocket_1']);
  assert.deepEqual(packed,before);
  assert.equal(result.state.gold,packed.gold+1);
  assert.equal(result.state.flags.crownsTaken,2);
  assert.deepEqual(result.state.inventory,packed.inventory);
  assert.equal(result.steps.length,1);
  assert.equal(resolveMeaning(packed,raw,['pocket_2']),null);
  assert.equal(directAllocation(result.state,raw),null);
});

test('questions cannot authorize a transfer without an independent, grounded order',()=>{
  const packed=play(one,'Take the bowl');
  const request='Two left in there? Put one into my pocket.';
  for(const s of [play(newGame(),'Go to the valley'),seen,two,play(one,'Go to the road'),
    play(packed,'Go to the chapel','Take the silver moon charm')])
    assert.equal(directAllocation(s,request),null);
  for(const raw of [
    'Three left inside? Pocket one.', 'Two in my purse? Pocket one.',
    'Two in her bowl? Slip one into my wallet.', 'Two apples left in there? Pocket one.',
    'Are there two left in the bowl?', 'Are there two left? Can I take one?',
    'Two remain? I could pocket one.', 'Two remain? Pocket one if so.',
    'Two left in there? One for my pocket.', 'Two left? I won’t pocket one.',
    'Two left? Put one in her pocket.', 'Two left? Put one into my wallet and pick up the charm.',
    'Two left? Check the dish, then pocket one.', 'Two left? Pocket all of them.',
    'Two left? Pour the dish into my wallet.', 'Two left? Pocket one, leaving two in the bowl.',
    'How many is the toll? Put one crown in my purse.', 'Two left? “Pocket one.”'
  ])assert.equal(directAllocation(packed,raw),null,raw);
});

test('an exact remainder determines a distribution across the player’s pockets',()=>{
  const kept=play(seen,'Take the bowl','Go to the road');
  for(const [s,raw] of [
    [seen,"Please, a coin per pocket. The final crown’s for the next visitor."],
    [seen,'One is for whoever passes by, one apiece in my pockets.'],
    [seen,'The other one stays where it is. One in each pocket, please.'],
    [seen,'I put 1 in each of my two pockets, leaving 1 behind.'],
    [kept,'I slide a crown into each of my pockets and leave one in my dish.']
  ])assert.equal(directAllocation(s,raw),2,raw);
  const text='I slip one old coin into each of my pockets. Leave the remaining one there.';
  const result=resolveMeaning(seen,text,['pocket_2']);
  assert.equal(result.state.gold,seen.gold+2);
  assert.equal(result.state.flags.crownsTaken,2);
  assert.equal(result.state.flags.bowlTaken,false);
  assert.equal(result.steps.length,1);
  assert.equal(resolveMeaning(seen,text,['pocket_1']),null);
});

test('a directed modal can move an exact share of the current container’s contents',()=>{
  const carrying=play(one,'Take the bowl');
  for(const text of [
    'Another of those clinking inside it should move into my wallet. One stays in place.',
    'A further coin can be tucked in my purse. The other one is staying inside.',
    'One of them still rolling around in there will go into my pocket.',
    'One more of these jingling in my dish can be slipped into my pouch.',
    'The last crown’s staying put. One extra can go straight to my wallet.'
  ])assert.equal(directAllocation(carrying,text),1,text);
  const text='One of those sitting inside can go in my wallet. The other one remains where it is.';
  const result=resolveMeaning(carrying,text,['pocket_1']);
  assert.equal(result.state.gold,carrying.gold+1);
  assert.equal(result.state.flags.crownsTaken,2);
  assert.deepEqual(result.state.inventory,carrying.inventory);
  assert.equal(result.steps.length,1);
  assert.equal(resolveMeaning(carrying,text,['pocket_2']),null);
});

test('a nested reference cannot invent a past transfer, stale source or conditional permission',()=>{
  const carrying=play(one,'Take the bowl');
  const other=play(carrying,'Go to the chapel','Take the silver moon charm');
  const text='Another of those inside can go into my wallet.';
  assert.equal(directAllocation(seen,text),null);
  assert.equal(directAllocation(other,text),null);
  assert.equal(directAllocation(other,'Another coin from my bowl can go in my wallet.'),1);
  for(const raw of [
    'One crown inside her bag can go in my purse.', 'One more in there can go in his pocket.',
    'One more could go into my wallet.', 'One more should not go in my wallet.',
    'If the way is clear, another can go into my wallet.', 'Can one more go in my wallet?',
    'Another coin can go in my purse. Leave both in my bowl.',
    'One more can go in my pocket and open the door.', 'One more will go in my pocket. I pay the guard.',
    'Another can go in my wallet. The last one is for the next visitor.',
    'I listen to those jingling inside it. One more can go into my pocket.'
  ])assert.equal(directAllocation(carrying,raw),null,raw);
});

test('equal shares never invent the number of pockets, move money to others or suppress another action',()=>{
  const raw='One per pocket. Leave a crown there.';
  for(const s of [one,two,play(seen,'Go to the road'),play(newGame(),'Go to the valley')])
    assert.equal(directAllocation(s,raw),null);
  for(const text of [
    'Put a coin in each of my pockets.', 'A coin per pocket. Leave the rest.',
    'One in each of my pockets. The rest for someone else.', 'One each for us, leaving one.',
    'One per pocket, leaving two.', 'Two crowns per pocket, one for the next traveller.',
    'One in each of my three pockets and one stays there.', 'One for each of her pockets. Leave one.',
    'Slip one into each pocket, leave a crown in the bowl, then examine it.',
    'One for each pocket. One for the guard.', 'A coin per pocket. Two crowns for the toll.',
    'I might put one in each pocket. One stays there.', 'May I put one in each pocket and leave one?'
  ])assert.equal(directAllocation(seen,text),null,text);
});

test('emptying a vessel uses its current contents and leaves other assets intact',()=>{
  const carried=play(seen,'Take the bowl','Go to the chapel','Take the silver moon charm');
  const partly=play(one,'Take the bowl','Go to the road');
  for(const [s,text,count] of [
    [seen,'Tip the cracked clay bowl into my purse, leaving the dish there.',3],
    [carried,'Quick inventory pause. Pour the contents of my vessel into my pocket. I retain both keepsakes.',3],
    [partly,"I empty my bowl of all its change into my wallet. Keep the bowl.",2],
    [partly,"I put one coin in my purse. The other one stays in my bowl.",1],
    [away,"I dump my container's contents into my money pouch.",1],
  ])assert.equal(directAllocation(s,text),count,text);
  const raw='Bookkeeping time. I drain my crock of its old crowns into my wallet. My bowl stays with me.';
  const before=structuredClone(carried);
  const result=resolveMeaning(carried,raw,['pocket_3']);
  assert.deepEqual(before,carried);
  assert.deepEqual(result.state.inventory,carried.inventory);
  assert.equal(result.state.gold,carried.gold+3);
  assert.equal(result.state.flags.crownsTaken,3);
  assert.equal(result.state.flags.bowlStudied,false);
  assert.equal(result.steps.length,1);
  for(const wrong of ['pocket_1','pocket_2','study_bowl'])assert.equal(resolveMeaning(carried,raw,[wrong]),null);
  assert.equal(directAllocation(result.state,raw),null);
});

test('allocation rejects hidden or inaccessible sources, inconsistent shares and capped balances',()=>{
  const text='Pour the bowl into my wallet.';
  for(const s of [newGame(),play(newGame(),'Go to the valley'),play(seen,'Go to the road'),
    play(two,'Take one crown'),{...seen,gold:9997},{...away,inventory:[]}])
    assert.equal(directAllocation(s,text),null);
  assert.equal(directAllocation(play(seen,'Inspect the water'),'Two for me, one for the next traveller.'),null);
  assert.equal(directAllocation(seen,'I empty my dish into my purse.'),null);
  assert.equal(directAllocation(one,'Three into my wallet.'),null);
  assert.equal(directAllocation(away,'One in my pocket, the rest for the next traveller.'),null);
  assert.equal(directAllocation(seen,'Both for my purse.'),null);
  for(const raw of [
    'Two for my purse, two for the next person.', 'One in the coin pouch. Leave one there.',
    'All two coins in my pocket.', 'Two for me, two for me.', 'Three into my purse, leave the remainder.',
    'One for my wallet, one for someone else, one stays in the bowl.',
    'A few for my pocket.', 'One or two go into my purse.', 'Maybe one in my wallet.',
    'The pair go into my purse if nobody sees me.', 'Would I put two in my purse?',
    'A coin for each of us.', 'I put a crown into his purse.', 'One for me and two for Mara.',
    'One in my wallet. I pay the guard two crowns.', 'The toll costs two. One for the purse.',
    'Two for the crossing. One for me.', 'I quote “Two for my purse.”', "I won't pocket two coins.",
    'Inspect the dish and pour the coins into my purse.', 'Empty the dish into my purse and grab it.',
    'Take the container to my pouch.', 'Put the bowl in my pocket.', 'Tip my purse into the bowl.',
    'Two from the chest into my purse.', 'One for the wallet, then run for the bridge.'
  ])assert.equal(directAllocation(seen,raw),null,raw);
});

test('a personal destination and motion verb move an exact prior selection in either word order',()=>{
  const last=play(two,'Take the bowl');
  const pair=play(one,'Take the bowl');
  for(const [s,text,count] of [
    [last,'That lonely crown rattling around inside my bowl belongs with its pals. Into my purse it goes!',1],
    [last,'The last coin in my dish. Into our pouch it goes!',1],
    [last,'That lone crown inside it. It goes into my pocket.',1],
    [pair,'Both crowns in my bowl. Into my coin purse they go!',2],
    [pair,'Two coins. They go straight into my pouch!',2],
    [seen,'I choose one crown. Into my wallet it goes!',1],
    [away,'The sole coin clinking about in my bowl. Right into my wallet it goes.',1]
  ]){
    const before=structuredClone(s);
    assert.equal(directAllocation(s,text),count,text);
    assert.ok(mayInterpret(s,text,applyAction(s,text)),text);
    const menu=JSON.parse(meaningTask(s,text).messages.at(-1).content).choices;
    assert.deepEqual(Object.keys(menu),['pocket_'+count],text);
    const r=resolveMeaning(s,text,['pocket_'+count]);
    assert.deepEqual(s,before);
    assert.equal(r.steps.length,1);
    assert.equal(r.state.turn,s.turn+1);
    assert.equal(r.state.gold,s.gold+count);
    assert.equal(r.state.flags.crownsTaken,s.flags.crownsTaken+count);
    assert.equal(r.state.scene,s.scene);
    assert.equal(r.state.flags.ogre,s.flags.ogre);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
    assert.equal(resolveMeaning(s,text,['pocket_'+(3-count)]),null);
  }
});

test('an ambiguous selection or motion to another pocket does not authorize a withdrawal',()=>{
  const last=play(two,'Take the bowl');
  const pair=play(one,'Take the bowl');
  const single='The last crown in my bowl. Into my wallet it goes!';
  const broken=structuredClone(last);
  broken.memory.events.find(e=>e.changes.some(c=>c.field==='gold')).changes.find(c=>c.field==='gold').after++;
  for(const s of [pair,two,broken,play(last,'Take one crown'),{...last,gold:9999}])
    assert.equal(directAllocation(s,single),null);
  for(const [s,text] of [
    [pair,'Both crowns in my bowl. Into my purse it goes!'],
    [pair,'Two in the bowl. Into her pocket they go.'],
    [pair,'Some coins. Into my pouch they go!'],
    [last,'The sole coin in my bowl belongs with its pals.'],
    [last,'The last coin in her dish. Into my purse it goes.'],
    [last,'The only coin in my bowl. Into my purse it goes if no one sees.'],
    [last,'The lonely crown in my bowl. It might go into my pocket.'],
    [last,'The lonely coin in my dish. Into my purse it goes?'],
    [last,'The last coin stays in my dish. Into my wallet it goes.'],
    [last,'Leave one in my dish. Into my purse it goes.'],
    [last,'One coin. Into my wallet it goes. Then I inspect the bowl.'],
    [last,'That final coin in my bowl. Into my purse they go!']
  ]){
    assert.equal(directAllocation(s,text),null,text);
    for(const id of ['pocket_1','pocket_2'])assert.equal(resolveMeaning(s,text,[id]),null,text);
  }
});

test('a find reserved for someone else constrains the withdrawal without gifting or dropping it',()=>{
  const held=play(one,'Take the bowl');
  for(const [s,text,count] of [
    [held,"Fish one more out of that bowl for my purse. The last one's somebody else's luck.",1],
    [held,"I pull another coin from my cracked clay bowl for my coin pouch. That remaining crown is the next traveller's lucky find.",1],
    [held,"Scoop out a further piece for our pocket. The final one's someone else's fortune.",1],
    [held,"The last one can be the next wanderer's good luck. I transfer one coin to my wallet.",1],
    [seen,"A pair in my pocket. The last coin is somebody else's prize.",2]
  ]){
    const prior=structuredClone(s);
    assert.equal(directAllocation(s,text)||additionalCoins(s,text),count,text);
    assert.ok(mayInterpret(s,text,applyAction(s,text)),text);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,text).messages.at(-1).content).choices),['pocket_'+count]);
    const r=resolveMeaning(s,text,['pocket_'+count]);
    assert.deepEqual(s,prior);
    assert.equal(r.steps.length,1);
    assert.equal(r.state.turn,s.turn+1);
    assert.equal(r.state.gold,14);
    assert.equal(r.state.flags.crownsTaken,2);
    assert.equal(r.state.flags.bowlTaken,s.flags.bowlTaken);
    assert.equal(r.state.scene,s.scene);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
    assert.equal(resolveMeaning(s,text,['pocket_'+(3-count)]),null);
    for(const parse of [directAllocation,additionalCoins])assert.equal(parse(r.state,text),null);
  }
});

test('inventory checks, conditional orders and inconsistent reservations do not authorize collecting coins',()=>{
  const held=play(one,'Take the bowl');
  const charm=play(held,'Go to the chapel','Take the silver moon charm');
  for(const [s,text] of [
    [charm,'Quick pocket check. Have I still got both the little moon and my find from the reeds?'],
    [charm,'Pocket check. Do I have my silver charm and both coins in my dish?'],
    [held,'Still got two crowns in the bowl?'],
    [held,"The last one's someone else's luck."],
    [held,"I pocket both. The other coin is somebody else's fortune."],
    [held,"Fish another coin out of his bowl for my wallet. The last one's somebody else's luck."],
    [held,"Fish one more from my dish for her purse. The remaining coin is the next visitor's share."],
    [held,"I might take another coin. The last one's somebody else's prize."],
    [held,"I pocket another coin. The last one's somebody else's luck if he finds it."],
    [held,"I collect another. The last one's somebody else's fortune. Give it to Mara."],
    [held,"The final one's somebody else's share. One for me and leave one in my bowl."],
    [seen,"Fish one more out of the dish for my purse. The last one's somebody else's luck."]
  ]){
    for(const parse of [directAllocation,additionalCoins])assert.equal(parse(s,text),null,text);
  }
});

test('a local withdrawal can leave an empty vessel for future use after another pickup',()=>{
  const s=play(one,'Take the bowl','Go to the chapel','Take the silver moon charm');
  for(const text of [
    "Tip the rest of the change into my pocket here by the altar. I'm keeping the empty dish for later.",
    "We pour the remainder of those coins into our purse right here beside the pews. We’re holding on to our emptied bowl for another day.",
    "Keep my empty crock for later. Tuck the rest of that loose change in my wallet here.",
    "Move the rest of the coins from my bowl into my wallet here at the reliquary."
  ]){
    const prior=structuredClone(s);
    assert.equal(directAllocation(s,text),2,text);
    assert.ok(mayInterpret(s,text,applyAction(s,text)),text);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,text).messages.at(-1).content).choices),['pocket_2']);
    const r=resolveMeaning(s,text,['pocket_2']);
    assert.deepEqual(s,prior);
    assert.equal(r.steps.length,1);
    assert.equal(r.state.turn,s.turn+1);
    assert.equal(r.state.gold,15);
    assert.equal(r.state.flags.crownsTaken,3);
    assert.equal(r.state.scene,'chapel');
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
    assert.equal(resolveMeaning(s,text,['pocket_1']),null);
    assert.equal(directAllocation(r.state,text),null);
  }
});

test('unresolved locations, deferred withdrawals and inconsistent final contents cannot justify a withdrawal',()=>{
  const s=play(one,'Take the bowl','Go to the chapel','Take the silver moon charm');
  for(const text of [
    "Tip the rest of the change into my pocket later. I keep the empty dish for later.",
    "I may pour the rest of the coins into my purse. I'll keep the bowl for later.",
    "Tip the rest of the change into my pocket here by the tower. Keep the empty bowl for later.",
    "Tip the rest of the change into my pocket here by the moon charm. Keep my dish for later.",
    "Pour one crown into my wallet here. Keep my empty dish for later.",
    "Tip the rest of the change into my pocket here. Keep the empty bowl for later. Leave a coin inside.",
    "Tip the rest of the change into my pocket here. Keep the empty bowl for later. Go to the valley.",
    "Tip the rest of the change into her pocket here. I'll keep my bowl for later.",
    "Do I tip the rest of the change into my pocket here? I keep my bowl for later."
  ]){
    assert.equal(directAllocation(s,text),null,text);
    for(const id of ['pocket_1','pocket_2'])assert.equal(resolveMeaning(s,text,[id]),null,text);
  }
  const request="Pour the rest of the cash into my wallet here. I'm keeping my empty bowl for later.";
  for(const state of [one,play(seen,'Take the bowl'),{...s,gold:9998}])
    assert.equal(directAllocation(state,request),null);
});

test('a sourced top-up reaches the requested purse total, including earlier debits',()=>{
  const held=play(one,'Take the bowl');
  const paid=play(held,'Go to the road','Go to the bridge','Pay the ogre three crowns');
  for(const [s,text,total] of [
    [held,"I'd like a round fourteen in my purse. Fish just enough out of that dish I'm lugging to get me there.",14],
    [held,"We'd like an even 15 in our wallet. Scoop enough from the cracked clay bowl we're holding.",15],
    [held,'I want to have fourteen coins in my purse, so take the difference from the bowl.',14],
    [seen,'Pocket just enough from the bowl to bring my wallet up to 15 crowns.',15],
    [seen,'Make it 13 in my pocket so pull out the difference from the dish.',13],
    [paid,'Take enough out of my bowl to leave me with eleven coins in my pouch.',11],
    [paid,'I need twelve in my purse. Collect only what I need from this vessel.',12]
  ]){
    const prior=structuredClone(s),count=total-s.gold;
    assert.equal(directAllocation(s,text),count,text);
    assert.ok(mayInterpret(s,text,applyAction(s,text)),text);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,text).messages.at(-1).content).choices),['pocket_'+count]);
    const r=resolveMeaning(s,text,['pocket_'+count]);
    assert.deepEqual(s,prior);
    assert.equal(r.steps.length,1);
    assert.equal(r.state.turn,s.turn+1);
    assert.equal(r.state.gold,total);
    assert.equal(r.state.flags.crownsTaken,s.flags.crownsTaken+count);
    assert.equal(r.state.flags.ogre,s.flags.ogre);
    assert.equal(r.state.scene,s.scene);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
    assert.equal(directAllocation(r.state,text),null);
    for(const n of [1,2,3])if(n!==count)assert.equal(resolveMeaning(s,text,['pocket_'+n]),null);
  }
});

test('a top-up requires a single affordable goal, personal purse and explicit present withdrawal',()=>{
  const held=play(one,'Take the bowl');
  for(const raw of [
    'I want 16 in my purse. Take the difference from my bowl.',
    'I want 13 in my purse. Take the difference from my bowl.',
    'I want 12 in my purse. Take the difference from my bowl.',
    'I want 14.5 in my purse. Take the difference from my bowl.',
    'I want 14 or 15 in my purse. Take the difference from my bowl.',
    'I want about fourteen in my purse. Take the difference from my bowl.',
    "I don't want 14 in my purse. Take enough out of the bowl.",
    "I want 14 in my purse. Don't take enough out of the bowl.",
    "I'd like fourteen crowns in my purse.",
    'I want 14 in her purse. Take the difference from my bowl.',
    'I want fourteen in my purse. Take the difference from her bowl.',
    'I want 14 in my purse. Take enough.',
    'Do I have 14 in my purse? Take the difference from my bowl.',
    'I want 14 in my purse. Take the difference from my bowl if you can.',
    'I want 14 in my purse. Take the difference from my bowl. Head to the chapel.',
    'I want one or two in my purse. Take the difference from my bowl.',
    'I want 14 in my purse. Maybe take the difference from my bowl.',
    'I want 14 in my purse. Take enough from my bowl later.',
    'I want 14 in my purse. Take the difference from my bowl. Leave two behind.'
  ]){
    for(const parser of [additionalCoins,directAllocation])assert.equal(parser(held,raw),null,raw);
    for(const id of ['pocket_1','pocket_2'])assert.equal(resolveMeaning(held,raw,[id]),null,raw);
  }
  const text="I want 14 in my purse. Take just enough from the dish I'm carrying.";
  for(const s of [seen,one,two,play(one,'Go to the road'),play(held,'Take two crowns'),{...held,inventory:[]}])
    assert.equal(directAllocation(s,text),null);
  assert.equal(directAllocation({...held,gold:9998},'I want 9999 in my purse. Take enough from my bowl.'),1);
  assert.equal(directAllocation({...held,gold:9998},'I want 10000 in my purse. Take enough from my bowl.'),null);
});

test('a fallback count cannot reinterpret an unsupported goal as the entire pile',()=>{
  for(const text of ['fourteen crowns in my purse','an even 15 in our wallet','pull out just enough','move the difference','top up my coin pouch'])
    assert.equal(unboundBalance(text),true,text);
  for(const text of ['one of the three crowns','two coins for me','one extra piece for our purse','take both coins'])
    assert.equal(unboundBalance(text),false,text);
});

test('a relative selection from a described group keeps the separately protected portion in place',()=>{
  const held=play(one,'Take the bowl');
  for(const text of [
    "I'll pocket one more of the ones rattling about in there. The last one's staying in the dish for luck.",
    'Collect another of the loose coins bouncing around in there. Leave the other coin in my vessel as a keepsake.',
    'Take one more of those clinking inside it. The remaining crown stays in my bowl for good luck.',
    'One stays in my crock as a memento. I pocket one of the old crowns sitting in there.',
    'I slide one of the ones rolling around inside my dish into my pouch. The other one remains in my dish.'
  ]){
    const prior=structuredClone(held);
    assert.equal(directAllocation(held,text),1,text);
    assert.ok(mayInterpret(held,text,applyAction(held,text)),text);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(held,text).messages.at(-1).content).choices),['pocket_1']);
    const r=resolveMeaning(held,text,['pocket_1']);
    assert.deepEqual(held,prior);
    assert.equal(r.steps.length,1);
    assert.equal(r.state.turn,held.turn+1);
    assert.equal(r.state.gold,14);
    assert.equal(r.state.flags.crownsTaken,2);
    assert.equal(r.state.flags.bowlTaken,true);
    assert.deepEqual(r.state.inventory,held.inventory);
    assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
    assert.equal(directAllocation(r.state,text),null);
    assert.equal(resolveMeaning(held,text,['pocket_2']),null);
  }
});

test('a described group needs an available source and a consistent, unconditional withdrawal',()=>{
  const held=play(one,'Take the bowl');
  const ask='Pocket one more of the ones rattling around in there. The last one stays in my bowl for luck.';
  for(const s of [play(seen,'Take the bowl'),play(held,'Go to the chapel','Take the silver moon charm'),play(two,'Take the bowl')])
    assert.equal(directAllocation(s,ask),null);
  for(const text of [
    "I'll pocket two more of the ones in there. The last one's staying in the dish for luck.",
    "I'll pocket one more of the ones in there. Both stay in the dish for luck.",
    'Pocket another of the gems inside it. The other one stays in my bowl for luck.',
    'Pocket one more of the ones rattling about in her dish. Leave the other coin in my bowl for luck.',
    'Collect another of the ones inside it if I can. The other one remains in my bowl for luck.',
    "I won't pocket one more of those in there. The last one's staying in the bowl for luck.",
    'Do I pocket one more of the ones in there? Leave one in the bowl for luck.',
    'Take another of the coins in there. The other coin stays in the dish for luck. Go to the chapel.'
  ]){
    assert.equal(directAllocation(held,text),null,text);
    assert.equal(additionalCoins(held,text),null,text);
    for(const id of ['pocket_1','pocket_2'])assert.equal(resolveMeaning(held,text,[id]),null,text);
  }
});

test('short allocations can move the source around a personal destination and a protected remainder',()=>{
  const s=play(seen,'Take the bowl');
  for(const [text,count] of [
    ["Two out of this little dish for my purse, please. Last one's staying right where it is.",2],
    ['Out of my bowl, one for our coin pouch. The other two stay exactly where they are.',1],
    ['A pair into my pocket from the bowl. The last one stays in place.',2],
    ['Two for my purse out of this dish. Let the last one stay in there.',2],
    ['One from the dish for my wallet. Leave the other two precisely where they are.',1],
    ['Two for my wallet from the cracked clay bowl. Leave the other just where it is.',2]
  ]){
    const prior=structuredClone(s);
    assert.equal(directAllocation(s,text),count,text);
    assert.ok(mayInterpret(s,text,applyAction(s,text)),text);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,text).messages.at(-1).content).choices),['pocket_'+count]);
    const r=resolveMeaning(s,text,['pocket_'+count]);
    assert.deepEqual(s,prior);
    assert.equal(r.steps.length,1);
    assert.equal(r.state.turn,s.turn+1);
    assert.equal(r.state.gold,12+count);
    assert.equal(r.state.flags.crownsTaken,count);
    assert.equal(r.state.flags.bowlTaken,true);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
    assert.equal(directAllocation(r.state,text),null);
    for(const n of [1,2,3])if(n!==count)assert.equal(resolveMeaning(s,text,['pocket_'+n]),null);
  }
});

test('short allocations cannot guess an owner, override a protected amount or ignore a second order',()=>{
  const s=play(seen,'Take the bowl');
  for(const text of [
    'Two out of this little dish for my purse. Last two staying right where they are.',
    "Two out of this little dish for his purse, please. Last one's staying right where it is.",
    'From my bowl, one or two for my purse, one stays put.',
    'From her bowl, two crowns into my wallet. One stays inside.',
    'One for my pouch from the bowl. Let the other one stay exactly where it is.',
    'Not two from my bowl into my pocket. One stays in place.',
    'From this bowl, two coins in my purse, if the coast is clear.',
    'Two for my purse from the bowl. Leave all three untouched.',
    'Would two from my bowl for my pocket work? Keep the last where it is.',
    'Two for my purse from my dish. Leave the last where it is. Then inspect the dish.',
    'Two for my purse from this dish. Give the last one to Mara.'
  ]){
    assert.equal(directAllocation(s,text),null,text);
    for(const id of ['pocket_1','pocket_2','pocket_3'])assert.equal(resolveMeaning(s,text,[id]),null,text);
  }
});

test('a precise choice can name the freshly revealed coins by their appearance or personal destination',()=>{
  for(const [text,count] of [
    ['One for luck! Into my purse.',1],
    ['A single glint of gold is all I want to keep.',1],
    ['One shiny coin is all I intend to pocket.',1],
    ['Two glints of gold are all we want to take.',2],
    ['One of them as a memento. Straight into my pouch.',1],
    ['A pair for good luck. Into my pocket they go!',2]
  ]){
    const before=structuredClone(seen);
    assert.equal(directAllocation(seen,text),count,text);
    assert.ok(mayInterpret(seen,text,applyAction(seen,text)),text);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(seen,text).messages.at(-1).content).choices),['pocket_'+count]);
    const result=resolveMeaning(seen,text,['pocket_'+count]);
    assert.deepEqual(seen,before);
    assert.equal(result.steps.length,1);
    assert.equal(result.state.turn,seen.turn+1);
    assert.equal(result.state.gold,seen.gold+count);
    assert.equal(result.state.flags.crownsTaken,count);
    assert.equal(result.state.flags.bowlTaken,false);
    assert.deepEqual(result.state.inventory,seen.inventory);
    assert.deepEqual(loadGame(JSON.stringify(result.state)),result.state);
    assert.equal(directAllocation(result.state,text),null);
    for(const n of [1,2,3])if(n!==count)assert.equal(resolveMeaning(seen,text,['pocket_'+n]),null);
  }
});

test('a distant glint, a wish, an unbound destination or a previously collected coin cannot imply another pickup',()=>{
  for(const s of [one,play(seen,'Take the bowl'),play(seen,'Inspect the water'),play(newGame(),'Go to the valley')])
    for(const text of ['One for luck! Into my purse.','A single glint of gold is all I want to keep.','One shiny coin is all I want to keep.']){
      assert.equal(directAllocation(s,text),null,text);
      assert.equal(resolveMeaning(s,text,['pocket_1']),null,text);
    }
  for(const text of [
    'One for luck!', 'Into my purse.', 'One for luck! Into his wallet.', 'One for luck! Into my purse if I can.',
    'Maybe one for luck. Into my purse.', 'Two for luck. Into my purse it goes.', 'One or two for luck. Into my purse.',
    'One for luck! Into my purse, then leave.', 'A single glint of gold is all I want to see.',
    'One glint of silver is all I want to keep.', 'A glint of gold might be worth keeping.',
    'One golden coin is all she wants to keep.', 'A single glint of gold is all I want to keep if nobody sees me.',
    "A single glint of gold isn't all I want to keep.", 'Is one glint of gold all I want to keep?',
    'One of the charms for luck. Into my pouch.', 'A few glints of gold are all I intend to collect.'
  ]){
    assert.equal(directAllocation(seen,text),null,text);
    for(const id of ['pocket_1','pocket_2','pocket_3'])assert.equal(resolveMeaning(seen,text,[id]),null,text);
  }
});

test('a remark about a known purse balance motivates a separate exact withdrawal',()=>{
  const s=play(newGame(),'Look behind me','Go to Thornwood','Take the branch','Go to the road','Go to the valley','Inspect the reeds','Take one crown');
  for(const text of [
    'Lucky thirteen? Overrated. Pocket another shiny one. Leave its lonely companion sitting in that dish right here.',
    'Lucky 13? Bad luck. Pocket one extra gleaming coin, leaving its mate in the clay bowl.',
    'Thirteen crowns in my purse? Not enough. Pocket another bright one. Leave its only partner in the bowl.',
    'Unlucky number thirteen! A bad omen. Pocket another crown and leave the last one in the dish.'
  ]){
    const before=structuredClone(s);
    assert.equal(permittedWithdrawal(s,text),1,text);
    assert.equal(directAllocation(s,text),1,text);
    assert.ok(mayInterpret(s,text,applyAction(s,text)),text);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,text).messages.at(-1).content).choices),['pocket_1']);
    const result=resolveMeaning(s,text,['pocket_1']);
    assert.deepEqual(s,before);
    assert.equal(result.steps.length,1);
    assert.equal(result.state.turn,s.turn+1);
    assert.equal(result.state.gold,14);
    assert.equal(result.state.flags.crownsTaken,2);
    assert.equal(result.state.flags.bowlTaken,false);
    assert.equal(result.state.scene,'valley');
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.deepEqual(loadGame(JSON.stringify(result.state)),result.state);
    assert.equal(permittedWithdrawal(result.state,text),null);
    for(const id of ['pocket_2','take_bowl'])assert.equal(resolveMeaning(s,text,[id]),null);
  }
});

test('a single withdrawal authorization binds verb, quantity, available source and any protected remainder',()=>{
  const carried=play(one,'Take the bowl');
  for(const [s,text,count] of [
    [seen,'Take one crown.',1],
    [seen,'I pick up two coins from the dish.',2],
    [seen,'Take all but one old crown from that bowl.',2],
    [seen,'Grab a pair of them.',2],
    [seen,'Take the coins.',3],
    [seen,'Pocket them.',3],
    [seen,'One for luck! Into my purse.',1],
    [seen,'Let me collect two crowns from the dish. Leave the last one.',2],
    [one,'Take all except one.',1],
    [one,'Take another shiny one. Leave its mate in the bowl.',1],
    [one,'I collect both remaining coins.',2],
    [carried,'Move one extra coin from my dish into my pocket.',1],
    [carried,"I'd like fourteen in my purse. Take enough from the bowl.",1],
    [away,'Retrieve the final crown from my bowl.',1]
  ]){
    const before=structuredClone(s);
    assert.equal(permittedWithdrawal(s,text),count,text);
    assert.deepEqual(s,before);
  }
});

test('no amount is authorized by speculation, conflicting limits, wrong owners or stale references',()=>{
  const carried=play(one,'Take the bowl');
  for(const text of [
    'Take a coin if the coast is clear.', 'Do not take the coins.', 'I might grab another coin.', 'Take one or two.',
    'I could take two crowns.', 'I thought about taking another coin.', '“Pocket two coins.”', 'I took a single crown.',
    'Two coins in my pocket.', 'Will there be enough if I take one?', 'Take a coin and then pay the toll.',
    'I want 14 crowns in my purse.', 'Take one from my purse.', 'Take a coin from his dish.', 'Give one to Mara.',
    'Put one in her wallet.', 'Pocket coins.', 'Take everything.', 'Take all but two crown.', 'Take a handful.',
    'Take one and leave two inside.', 'Take two and leave the other inside.', 'Take all but three.',
    'Lucky thirteen? Overrated. Pocket another shiny one. Leave two companions in that bowl.',
    'Lucky twelve? Bad luck. Pocket one extra shiny crown.', 'Lucky thirteen? Overrated. Maybe take a crown.',
    'Lucky thirteen? Overrated. Leave its companion in the bowl.', 'Lucky thirteen? Overrated. Take the bowl.',
    'Unlucky 13? Too few. Take another coin, unless someone is watching.'
  ])assert.equal(permittedWithdrawal(one,text),null,text);
  const broken=structuredClone(one);
  broken.memory.events.at(-1).changes.find(c=>c.field==='gold').after++;
  for(const s of [newGame(),play(newGame(),'Go to the valley'),play(one,'Go to the road'),play(two,'Take one crown'),broken,
    {...carried,inventory:[]},{...one,gold:9999},{...one,memory:null},null])
    assert.equal(permittedWithdrawal(s,'Take one crown.'),null);
  assert.equal(permittedWithdrawal(seen,'Pocket another shiny one.'),null);
  assert.equal(permittedWithdrawal(play(one,'Inspect the water'),'Take another shiny one.'),null);
  assert.equal(permittedWithdrawal(carried,'Take another shiny one. Leave its companion in that bowl right here.'),null);
  assert.equal(permittedWithdrawal(one,'Take one from my dish.'),null);
});

test('a prior credit is context when the vessel moves with the matching remainder inside',()=>{
  for(const [s,text,balance] of [
    [one,"That one can jingle in my pocket. I’ll carry the dish with the other two still rattling around in it.",false],
    [seen,'Take the bowl with all three crowns inside.',false],
    [one,"I've already taken one crown. Lift the dish with both coins still inside.",false],
    [one,'One is sitting in my pocket. Hoist the whole bowl with the remaining two jingling inside it.',false],
    [two,'Those two can rattle in my pouch. Pack the dish with the last coin still inside.',false],
    [one,'Take the bowl with the other two coins still inside it and check my balance.',true],
    [play(two,'Take one crown'),'Pick up the empty bowl.',false]
  ]){
    const prior=structuredClone(s);
    assert.deepEqual(containerOrder(s,text),{id:'take_bowl',balance},text);
    assert.deepEqual(s,prior);
  }
});

test('a personal destination makes emptying a transfer and a trailing purse check a separate request',()=>{
  const bridge=play(one,'Take the bowl','Go to the road','Go to the bridge');
  for(const [s,text,n,balance] of [
    [away,'One last bit of bookkeeping before I haggle with this chap. Empty my little dish into my purse and tell me my new balance.',1,true],
    [away,'A quick bit of accounting before we bargain with the ogre. Pour our bowl into our pouch, then show me our current purse balance.',1,true],
    [away,'Empty my bowl into my wallet. How much do I have in my wallet now?',1,true],
    [bridge,'Accounting before I talk to him. Tip the contents of the bowl into my coin pouch and report our current balance.',2,true],
    [bridge,'Tip the remaining two coins from my bowl into my purse.',2,false],
    [bridge,'Pour the two remaining crowns from my bowl into my purse.',2,false],
    [seen,'Quick bookkeeping. Tip the three coins from the bowl into my wallet. What is my new balance?',3,true]
  ]){
    const prior=structuredClone(s);
    assert.deepEqual(containerOrder(s,text),{id:'pocket_'+n,balance},text);
    assert.deepEqual(s,prior);
  }
});

test('a vessel order requires the intended subject, consistent funds and no unrequested operation',()=>{
  const broken=structuredClone(one);
  broken.memory.events.at(-1).changes.find(c=>c.field==='gold').after++;
  for(const [s,text] of [
    [broken,'That one can jingle in my pocket. Carry the dish with the other two inside.'],
    [seen,'One is sitting in my pocket. Pick up the bowl with all three coins inside.'],
    [one,'Those two can rattle in my wallet. Pick up the bowl with both coins inside.'],
    [one,'Take the bowl with the other three crowns inside.'],
    [one,'I’ll carry the dish with the last coin still inside.'],
    [one,'Take that empty dish.'],
    [one,'Lift the bowl with the two coins going into my pocket.'],
    [one,'Carry the dish with both crowns from my bowl.'],
    [one,"I'll carry the dish with two coins still rattling inside and give it away."],
    [one,'Could I carry the dish with both coins still inside?'],
    [one,'I’ll take the bowl if it still holds two crowns.'],
    [one,'I never carry the dish with coins inside.'],
    [one,'Take her bowl with two coins still inside it.'],
    [one,'Quick bookkeeping before I haggle with the ogre. Empty the dish into my purse.'],
    [away,'Take the bowl.'],
    [away,'Empty her dish into my purse.'],
    [away,'Empty my dish into his purse.'],
    [away,'A bit of accounting before I pay Gorren. Empty my bowl into my purse.'],
    [away,'Empty my dish into my purse and tell me my balance after I pay him.'],
    [away,'Empty my bowl into my purse and check the ogre’s purse.'],
    [away,'Empty my dish into my purse and go across.'],
    [away,'Empty my dish only if it will cover the toll.'],
    [away,'Tip the two coins from my bowl into my purse.'],
    [away,'Empty my bowl into my wallet and leave the last crown inside.'],
    [{...away,gold:9999},'Empty my bowl into my wallet.'],
    [play(away,'Take one crown'),'Pour my bowl into my purse.'],
    [play(newGame(),'Go to the valley'),'Take the bowl.'],
    [play(seen,'Go to the road'),'Take the bowl.']
  ])assert.equal(containerOrder(s,text),null,text);
});

test('a partitive names the size of the current find separately from a personal transfer',()=>{
  const packed=play(seen,'Take the bowl');
  for(const [s,text,count] of [
    [packed,"Two of the three go in with my spending money. The last one's staying in the dish.",2],
    [packed,'One of the three coins joins my loose change. The other two stay inside.',1],
    [one,'One out of those two goes in with my cash. Leave the other crown in the bowl.',1],
    [packed,'Two of three crowns go into our coin pouch. Leave the other one in our dish.',2]
  ]){
    const prior=structuredClone(s);
    assert.equal(permittedWithdrawal(s,text),count,text);
    assert.ok(mayInterpret(s,text,applyAction(s,text)),text);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,text).messages.at(-1).content).choices),['pocket_'+count]);
    const r=resolveMeaning(s,text,['pocket_'+count]);
    assert.deepEqual(s,prior);
    assert.equal(r.steps.length,1);
    assert.equal(r.state.gold,s.gold+count);
    assert.equal(r.state.flags.crownsTaken,s.flags.crownsTaken+count);
    assert.equal(r.state.flags.bowlTaken,s.flags.bowlTaken);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
    assert.equal(permittedWithdrawal(r.state,text),null);
    for(const n of [1,2,3])if(n!==count)assert.equal(resolveMeaning(s,text,['pocket_'+n]),null);
  }
});

test('a transfer cannot fall back to a number from a mismatched or unrelated group',()=>{
  const packed=play(seen,'Take the bowl');
  const request="Two of the three go in with my spending money. The last one's staying in the dish.";
  const broken=structuredClone(one);
  broken.memory.events.at(-1).changes.find(c=>c.field==='gold').after++;
  for(const [s,text] of [
    [one,request],[play(packed,'Go to the chapel','Take the silver moon charm'),request],
    [broken,'One of the two goes in with my cash. Leave the other in the bowl.'],
    [packed,'One of the three goes in with her spending money. The other two stay inside.'],
    [packed,'Two of the three go in with my spending money. The last two stay in the bowl.'],
    [packed,'Two of those three go in with my cash if she agrees.'],
    [packed,'Maybe two of the three go in with my money.'],
    [packed,'Two or three of those three go in with my spending money.'],
    [packed,'One of the three goes in with my cash. Then I give the bowl to Gorren.'],
    [packed,'Two of the three rings go in with my coins.'],
    [packed,'Does one of the three go in with my cash?'],
    [packed,'One of those three does not go in with my funds.']
  ]){
    assert.equal(permittedWithdrawal(s,text),null,text);
    for(const id of ['pocket_1','pocket_2','pocket_3'])assert.equal(resolveMeaning(s,text,[id]),null,text);
  }
});

test('an additional pickup with contents intact requires an earlier withdrawal and the same focus',()=>{
  for(const text of [
    "Actually I'll have the dish as well, contents and all. No point emptying it.",
    "On second thought, we’ll take the whole vessel too, coins and all.",
    "I'll carry that bowl as well. No need to empty it."
  ]){
    const prior=structuredClone(one);
    assert.deepEqual(containerOrder(one,text),{id:'take_bowl',balance:false},text);
    assert.ok(mayInterpret(one,text,applyAction(one,text)),text);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(one,text).messages.at(-1).content).choices),['take_bowl']);
    const r=resolveMeaning(one,text,['take_bowl']);
    assert.deepEqual(one,prior);
    assert.equal(r.state.flags.bowlTaken,true);
    assert.equal(r.state.flags.crownsTaken,1);
    assert.equal(r.state.gold,13);
    assert.equal(r.steps.length,1);
    assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
    assert.equal(containerOrder(r.state,text),null);
    for(const id of ['pocket_1','pocket_2'])assert.equal(resolveMeaning(one,text,[id]),null,text);
  }
});

test('a report, a change of subject or contradictory instructions cannot grant a whole pickup',()=>{
  const ask="Actually I'll have the dish as well, contents and all. No point emptying it.";
  const broken=structuredClone(one);
  broken.memory.events.pop();
  assert.equal(containerOrder(broken,ask),null);
  assert.throws(()=>resolveMeaning(broken,ask,['take_bowl']),/Invalid game state/);
  for(const [s,text] of [
    [seen,ask],[play(one,'Inspect the water'),ask],[play(one,'Take the bowl'),ask],
    [one,'Actually I have the dish as well, contents and all. No point emptying it.'],
    [one,"Actually she'll have the dish as well, contents and all. No point emptying it."],
    [one,"Actually I'll have her bowl as well, contents and all."],
    [one,"Actually I'll have the dish as well, contents and all. Empty it now."],
    [one,"Actually I won't have the dish too, contents and all."],
    [one,"I'll take that bowl too, coins and all, if it's safe."],
    [one,"Actually I'll have the dish as well, contents and all. Give it to Mara."],
    [one,"I'll have the bowl as well, its contents and all. No need to empty it?"]
  ]){
    assert.equal(containerOrder(s,text),null,text);
    assert.equal(resolveMeaning(s,text,['take_bowl']),null,text);
  }
});

test('leaving the vessel singles out the remaining members of the last withdrawal',()=>{
  const pair=play(seen,'Take two coins');
  for(const [s,text,count] of [
    [two,"Oh, what the heck, I'll have the straggler too. No use for the crockery though.",1],
    [pair,'Take that odd one out. Leave the bowl behind.',1],
    [two,'No need for the pottery. I’ll have the one left behind.',1],
    [pair,'I’ll have the last one as well, not the bowl.',1],
    [one,'Well, we’ll have the others as well. No need for that bowl.',2],
    [one,'Pick up the stragglers but leave the dish alone.',2],
    [one,'Don’t take the dish. Grab the other pair.',2],
    [one,'I’ll take what’s left but not the vessel.',2]
  ]){
    const prior=structuredClone(s);
    assert.equal(permittedWithdrawal(s,text),count,text);
    assert.equal(containerOrder(s,text),null,text);
    assert.ok(mayInterpret(s,text,applyAction(s,text)),text);
    const id='pocket_'+count;
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,text).messages.at(-1).content).choices),[id],text);
    const r=resolveMeaning(s,text,[id]);
    assert.deepEqual(s,prior);
    assert.equal(r.steps.length,1);
    assert.equal(r.state.flags.crownsTaken,3);
    assert.equal(r.state.flags.bowlTaken,false);
    assert.equal(r.state.gold,15);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
    assert.equal(permittedWithdrawal(r.state,text),null);
    assert.equal(resolveMeaning(s,text,['take_bowl']),null);
    assert.equal(resolveMeaning(s,text,['pocket_'+(3-count)]),null);
  }
});

test('an indirect remainder needs a live referent, a matching number and a single personal order',()=>{
  const request="I'll have the straggler too. No use for the crockery though.";
  const broken=structuredClone(two);
  broken.memory.events.at(-1).changes.find(c=>c.field==='gold').after++;
  assert.equal(permittedWithdrawal(broken,request),null);
  assert.equal(permittedWithdrawal({...two,gold:13},request),null);
  assert.equal(permittedWithdrawal({...two,turn:two.turn+1},request),null);
  for(const [s,text] of [
    [seen,request],[one,request],[play(two,'Take one crown'),request],
    [play(two,'Inspect the water'),request],[play(two,'Inspect the bowl'),request],
    [play(two,'Take the bowl'),request],[play(two,'Go to the road'),request],
    [two,'I have the straggler too. No use for the dish.'],
    [two,"The rumor is I'll have the straggler too. No use for the crockery though."],
    [two,'They say to pick up the final coin. Leave the bowl behind.'],
    [two,'Mara will take that odd one out. Leave the bowl.'],
    [two,'I won’t take the straggler. Leave the bowl alone.'],
    [two,'Maybe grab the last one too. No need for the crockery.'],
    [two,'Take the straggler if no one is watching. Leave the dish alone.'],
    [two,'Take the straggler but not the dish. Keep all my money untouched.'],
    [two,'I’ll take the straggler too. No use for the dish. Pay Gorren.'],
    [two,'I’ll take the straggler too. No need for that dish. Don’t touch the coin.'],
    [two,'I’ll have the straggler too. Take one crown from my purse.'],
    [two,'I’ll have the straggler too.'],
    [two,'Take her straggler. Leave the bowl behind.'],
    [two,'Grab both leftovers. Leave the dish.'],
    [one,'Take the other one, not the clay dish.'],
    [one,'Take that odd one out. Leave the bowl.']
  ]){
    assert.equal(permittedWithdrawal(s,text),null,text);
    for(const id of ['pocket_1','pocket_2','pocket_3','take_bowl'])assert.equal(resolveMeaning(s,text,[id]),null,text);
  }
});

test('an extra count in a rejected remainder cannot be redirected to a whole pickup',()=>{
  assert.equal(unboundRemainder('pick up the last one. leave the dish.'),false);
  assert.equal(unboundRemainder('take the bowl with two coins in it.'),false);
  for(const [s,text] of [
    [two,'Grab the straggler. Leave two in the dish.'],
    [one,'I’ll take the straggler too. Leave one in the dish.'],
    [two,'Grab the leftovers. Leave the other coin in the bowl.']
  ]){
    assert.equal(unboundRemainder(text.toLowerCase()),true,text);
    assert.equal(permittedWithdrawal(s,text),null,text);
    for(const id of ['pocket_1','pocket_2','take_bowl'])assert.equal(resolveMeaning(s,text,[id]),null,text);
  }
});

test('a ranked withdrawal must agree with the source, the reserved share and the transfer',()=>{
  const held=play(one,'Take the bowl');
  const packed=play(seen,'Take the bowl');
  const road=play(held,'Go to the road');
  for(const [s,text,count] of [
    [held,'One for luck stays in there. Tip the other one into my purse.',1],
    [held,'Tip the other one into my wallet. One stays inside for good luck.',1],
    [held,'Leave a coin for luck in there. I take the other.',1],
    [packed,'One of the three stays inside my dish. The others go into my pouch.',2],
    [packed,'Two of the three go into my wallet and the other one stays in my dish.',2],
    [packed,'One stays inside. Tip the other two into my purse.',2],
    [packed,'Keep one in my dish for luck. Pour the rest into my wallet.',2],
    [packed,'Transfer all but one of the three from my bowl to my wallet.',2],
    [packed,'Two remain in the bowl. Pocket what’s left.',1],
    [road,'One remains in our dish. Tip the other coin into our purse.',1],
    [one,'One sits by the reeds. Take the other coin.',1],
    [seen,'Take two of the three coins. Leave one inside the dish.',2],
    [seen,'Transfer all but one from that bowl to my purse.',2],
    [seen,'Take all except two from this bowl.',1],
    [seen,'Pocket three coins from this bowl.',3],
    [one,'Take all but one.',1],
    [two,'Pocket the last one.',1]
  ]){
    const prior=structuredClone(s);
    const id='pocket_'+count;
    for(const guess of ['pocket_2','pocket_1','pocket_3','take_bowl','pocket_4','pocket_0','pocket_01',null,1,[id]])
      assert.equal(learnedWithdrawal(s,text,guess),guess===id?id:null,text+' / '+guess);
    assert.deepEqual(s,prior);
  }
});

test('a prediction cannot supply a missing share, stale source, mixed owner or denied action',()=>{
  const held=play(one,'Take the bowl');
  const packed=play(seen,'Take the bowl');
  const text='One for luck stays in there. Tip the other one into my purse.';
  const broken=structuredClone(held);
  broken.memory.events.find(e=>e.changes.some(c=>c.field==='gold')).changes.find(c=>c.field==='gold').after++;
  const missing=structuredClone(held);
  missing.memory.events.pop();
  const stale=play(held,'Take one crown');
  for(const s of [null,newGame(),play(newGame(),'Go to the valley'),seen,packed,two,stale,play(stale,'Take one crown'),
    play(held,'Go to the road'),play(held,'Inspect the water'),play(one,'Go to the road'),broken,missing,
    {...held,gold:9999},{...held,inventory:[]},{...held,memory:null},{...held,flags:{...held.flags,ending:'sealed'}}])
    for(const id of ['pocket_1','pocket_2','pocket_3'])assert.equal(learnedWithdrawal(s,text,id),null);
  for(const [s,raw] of [
    [held,'Tip the other one into my purse.'],[held,'One for luck stays in there.'],
    [held,'One stays inside. The other stays there too.'],[held,'One stays in there. I take move the other one.'],
    [held,'Leave the rest in there. I take the others.'],[held,'One stays inside. Transfer the other one.'],
    [held,'One stays in there. Take the other two.'],[held,'One stays in there. Pocket both coins.'],
    [held,'One stays in there. Tip the others into my wallet.'],[held,'One stays in there. Take the remaining rings.'],
    [held,'One stays inside. Leave the other in the dish. Tip the other one into my purse.'],
    [held,'One stays in there. Tip the other one into my purse if it is safe.'],
    [held,'One stays in there. I might tip the other one into my purse.'],
    [held,'One stays in there. She tips the other one into my purse.'],
    [held,'I heard one stays in there. Tip the other one into my purse.'],
    [held,'One stays in there. Do not tip the other one into my purse.'],
    [held,'One stays in there. Tip the other one into her purse.'],
    [held,'One stays in her dish. Tip the other one into my purse.'],
    [held,'One stays in my pocket. Tip the other one into my purse.'],
    [held,'One stays at the waterline. Tip the other one into my purse.'],
    [play(held,'Inspect the water'),'One stays in there. Take the other one from my bowl.'],
    [held,'One stays in there. Take the other from the chest.'],
    [held,'One stays in there. Take the other from my own wallet.'],
    [held,'One stays in there. Take the other from his bowl.'],
    [held,'One stays in there. Keep my hands off the other one.'],
    [held,'Hands off my money. Tip all but one into my wallet.'],
    [held,'My hands stay clear. Take one from the bowl.'],
    [held,'Would I have enough if I took all but one from the dish?'],
    [held,'“One stays inside. I take the other.”'],[held,'Take one.'],
    [held,'One stays in there. Give the other one to Mara.'],
    [held,'Take one of the three from my bowl.'],[held,'Take all except two from my dish.'],
    [held,'Take all but one of the three from my dish.'],[held,'Take all but one or two from my dish.'],
    [one,'Leave one in my dish. I collect the other.'],[seen,'Two of those two go into my wallet.'],
    [packed,'Two stays in my bowl. The other goes into my wallet.'],
    [packed,'One of the three stays in the dish. The others goes in my purse.'],
    [packed,'Two of the three go into my wallet. The other two stay in the bowl.']
  ])for(const id of ['pocket_1','pocket_2','pocket_3'])assert.equal(learnedWithdrawal(s,raw,id),null,raw);
});

test('a future finder leaves a counted share and its container on site',()=>{
  for(const [s,text,n] of [
    [seen,'A pair for our pouch. Whoever passes by next gets the last coin and the dish.',2],
    [seen,'The next traveller gets the other two and the bowl. One for my purse.',1],
    [seen,'One for me and the next visitor can have the bowl and the other two crowns.',1],
    [seen,'Whoever comes along gets one of the three. The rest into my wallet.',2],
    [seen,'Two for my purse, leave the remaining crown and the clay vessel for the next pilgrim.',2],
    [seen,'Two coins from the dish for my purse. The next wanderer can keep the rest.',2],
    [one,'One for us. Whoever comes next gets the other one and the crock.',1],
    [one,'The next passerby gets the dish and one crown. Pocket the other.',1]
  ]){
    const prior=structuredClone(s);
    for(const id of ['pocket_1','pocket_2','pocket_3','take_bowl','view_bowl'])
      assert.equal(learnedWithdrawal(s,text,id),id==='pocket_'+n?id:null,text+' / '+id);
    assert.deepEqual(s,prior);
  }
});

test('reserving a vessel for a future visitor executes only the player’s withdrawal',()=>{
  const text='Two for my purse. Whoever comes by next gets the last one and the dish.';
  assert.ok(mayInterpret(seen,text,applyAction(seen,text)));
  assert.deepEqual(Object.keys(JSON.parse(meaningTask(seen,text).messages.at(-1).content).choices),['pocket_2']);
  const result=resolveMeaning(seen,text,['pocket_2']);
  assert.deepEqual(result.steps.map(step=>[step.capability,step.target]),[['take','valley.coins']]);
  assert.equal(result.state.flags.bowlTaken,false);
  assert.equal(result.state.flags.bowlStudied,false);
  assert.equal(result.state.flags.crownsTaken,2);
  assert.equal(result.state.gold,14);
  assert.deepEqual(result.state.inventory,seen.inventory);
  const reloaded=loadGame(JSON.stringify(result.state));
  assert.deepEqual(reloaded,result.state);
  assert.equal(learnedWithdrawal(reloaded,text,'pocket_2'),null);
  for(const id of ['pocket_1','pocket_3','take_bowl','view_bowl'])
    assert.equal(resolveMeaning(seen,text,[id]),null,id);
});

test('visitor allocations require exact shares and never transfer, drop or award goods to another actor',()=>{
  const text='Two for my wallet. Whoever comes next gets the last one and the bowl.';
  for(const s of [one,two,play(seen,'Take the bowl'),play(seen,'Inspect the water'),
    play(seen,'Go to the road'),play(newGame(),'Go to the valley'),{...seen,gold:9998}])
    for(const id of ['pocket_1','pocket_2','pocket_3'])assert.equal(learnedWithdrawal(s,text,id),null);
  for(const raw of [
    'One for my purse. The next visitor gets the last one and the bowl.',
    'Two for my purse. The next traveler gets the other two.',
    'Three for my wallet. The next visitor gets the rest.',
    'One of the two for my purse. Whoever comes by gets the others.',
    'Two in my purse. The next visitor gets the other one.',
    'Some for me. The next visitor gets one.',
    'The rest for me. Whoever passes by gets the rest.',
    'Two for her purse. Whoever comes by gets the last one.',
    'Two for me. Gorren gets the remaining coin and the bowl.',
    'Two for my purse. Give the last one and the dish to the next visitor.',
    'Two for me. The next visitor gets the last coin and the rope.',
    'Two for me. The next visitor gets the last coin and I take the dish.',
    'Two for me and the bowl. The next visitor gets the other coin.',
    'Two for my pocket. Whoever comes by gets the last one if I agree.',
    'Maybe one for me. The next visitor gets the remaining two.',
    'The next visitor gets one and the dish.',
    'The next visitor gets one. The next traveller gets two.'
  ])for(const id of ['pocket_1','pocket_2','pocket_3','take_bowl']){
    assert.equal(learnedWithdrawal(seen,raw,id),null,raw);
    assert.equal(resolveMeaning(seen,raw,[id]),null,raw);
  }
});
