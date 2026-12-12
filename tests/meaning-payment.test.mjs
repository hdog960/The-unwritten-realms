import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {BIBLE} from '../world-bible.js';
import {explicitToll,tollProjection} from '../meaning-payment.js';
import {resolveMeaning} from '../meaning-runtime.js';

const bridge=loadGame(applyAction(newGame(),'Go to the bridge').state);
const fee=BIBLE.rules.toll;
function returnFromValley(...actions){
  return loadGame(['go to the valley','inspect the reeds',...actions,'go to the road','go to the bridge']
    .reduce((state,action)=>applyAction(state,action).state,newGame()));
}

test('an explicit full handover alone buys passage without moving',()=>{
  const before=structuredClone(bridge);
  for(const raw of [
    'I slide the toll collector the required three coins.',
    'Pay the bridge fee out of our coin pouch.',
    'We give the full fare to the big guy.',
    'I put three crowns into his hand.',
    'Count out the full fee to the bridge guard.',
    'Please pass Gorren 3 coins for passage.',
    'Hand the exact fare to him from my pocket.',
    'I’ll settle the crossing toll in full!'
  ])assert.deepEqual(explicitToll(bridge,raw),{cross:false},raw);
  assert.deepEqual(bridge,before);
});

test('a named fare can be settled from loose funds while leaving a carried vessel intact',()=>{
  const s=returnFromValley('take one crown','take the bowl');
  for(const raw of [
    'Leave the clay bowl and its contents alone. We count out the keeper’s full toll from our spendable coins. We stay put after he is paid.',
    'I settle Gorren’s fare using only my ready money. The crowns inside the bowl remain untouched. I will cross later.',
    'I cover the guard’s crossing fee from my purse only. Do not touch the vessel.',
    'Pay the ogre’s toll with my pocket change. Keep the cracked bowl and the money in it intact. I linger on this side for now.'
  ]){
    assert.deepEqual(explicitToll(s,raw),{cross:false},raw);
    const result=resolveMeaning(s,raw,['pay_here']);
    assert.equal(result?.state.gold,s.gold-fee,raw);
    assert.equal(result.state.scene,'bridge');
    assert.equal(result.state.flags.crownsTaken,s.flags.crownsTaken);
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.deepEqual(result.steps.map(step=>step.capability),['pay']);
    assert.equal(explicitToll(result.state,raw),null,raw);
  }
  assert.deepEqual(explicitToll(s,'Count out his fare from my loose crowns. Cross the span after we are even.'),{cross:true});
});

test('a source restriction, counting money or a forecast alone cannot commit the fare',()=>{
  const s=returnFromValley('take one crown','take the bowl');
  for(const raw of [
    'The bowl and its contents are off-limits. Stay put after he is paid.',
    'Count out Gorren’s fee from my purse. Leave the bowl alone. Wait here.',
    'I count the guard’s toll in my pocket. Remain here once we are even.',
    'Count out the price from my cash. Stay put if he agrees.',
    'Pay the keeper’s toll with money from the bowl. Leave the bowl intact.',
    'I could cover his fare from my loose money. I will stay here once he is paid.',
    'Pay the toll from our cash. The purse is off limits.',
    'Pay the toll with my cash. Do not touch the bowl and take the money.',
    'Pay the toll with my cash. Leave the bowl untouched. Inspect the hoist.',
    'Cover the guard’s fee from my purse? Keep the bowl intact.',
    'Settle the reduced toll from our pockets. The bowl stays untouched.'
  ])assert.equal(explicitToll(s,raw),null,raw);
  const limited='Cover his toll from our loose money. Leave the bowl untouched.';
  assert.equal(explicitToll({...s,gold:fee-1},limited),null);
  assert.equal(explicitToll(bridge,limited),null);
});

test('a completed deposit can buy passage now and explicitly defer using it',()=>{
  for(const raw of [
    'We count out three coins from our pocket onto the keeper’s outstretched palm. We still have work to do here, so postpone the crossing.',
    'I press the required fee into his open hand. I’ve got unfinished business on the near side so I’ll wait here.',
    'Please slip the fare into Gorren’s hands, but do not step onto the span just yet.',
    'Pay the toll without crossing the bridge.',
    'I lay the three crowns on the guard’s palm then hold off on going over.',
    'I slide the entire fee into his palm. We’ll cross later.',
    'I count the toll into his hand. I’m not walking across right now.'
  ]){
    assert.deepEqual(explicitToll(bridge,raw),{cross:false},raw);
    const result=resolveMeaning(bridge,raw,['pay_here']);
    assert.equal(result?.state.gold,bridge.gold-fee,raw);
    assert.equal(result.state.scene,'bridge');
    assert.equal(result.state.flags.ogre,'paid');
    assert.deepEqual(result.steps.map(step=>step.capability),['pay']);
    assert.equal(resolveMeaning(bridge,raw,['pay_cross']),null);
  }
  assert.deepEqual(explicitToll(bridge,'Drop the whole fee into his palm and go over the bridge.'),{cross:true});
});

test('a deferral cannot turn a count, a conditional, a discount or a second act into an authorized payment',()=>{
  for(const raw of [
    'Count out the coins in my hand. I will cross later.',
    'Count three coins in the guard’s palm and stay put.',
    'Count out the fare for him. We will postpone crossing.',
    'I slip the discounted fee into his hand, but stay here.',
    'Press two crowns into his palm, but hold off on crossing.',
    'I already put three coins in his hand. I’m not crossing yet.',
    'I would deposit the fee into his open palm. Delay crossing.',
    'If the fare is lower, put three coins into his palm. Stay here.',
    'Slide the fare into his hand and defer payment.',
    'Pay the fee. I have something to do here so check the hoist.',
    'Put the fare in his hand. I still have to inspect the bridge so stay here.',
    'Give him the full fare. No crossing unless he gives me one crown back.',
    'Put the fare into his hand? I’ll go across later.'
  ])assert.equal(explicitToll(bridge,raw),null,raw);
});

test('a separately directed trip uses the new passage exactly once',()=>{
  for(const raw of [
    'Count out the whole fare out of my pouch for the ogre. Take us straight across.',
    'Give the guard the toll and make my way over the span.',
    'Pay Gorren the fee, and then I head on across to the fortress.',
    'I pass three coins over to Gorren then we continue into the keep.',
    'We hand over the full toll to him and proceed past the ogre.',
    'I will pay the toll. Then I cross the bridge to the far bank.',
    'Put 3 coins inTo the ogre’s palm, then get us to the other side.'
  ])assert.deepEqual(explicitToll(bridge,raw),{cross:true},raw);
  const paid=applyAction(bridge,'Pay the ogre three crowns').state;
  assert.equal(paid.gold,bridge.gold-fee);
  assert.equal(explicitToll(paid,'Pay the toll and cross.'),null);
});

test('context, claims, promises and tentative amounts cannot authorize a deduction',()=>{
  for(const raw of [
    'My purse contains enough for the fare. Cross now.', 'Offer the guard three coins for passage.',
    'Count out three coins for the guard.', 'Count the toll in my hand and think about crossing.',
    'I take out three crowns and cross.', 'I hope to pay the toll and cross.',
    'If he says so, pay the toll then walk across.', 'Give him three coins, then cross if he lets me.',
    'Do I pay the toll and cross?', 'Pay Gorren the toll, right?', 'I could pay the toll.',
    '“Pay the toll and cross.”', "'Hand him the toll.'", 'Pay the toll but do not cross.',
    'I tell him I paid three coins.', 'I already paid the toll.', 'I promise to pay him three.',
    'I will pay the toll tomorrow.', 'Hand him two crowns, then walk over to the keep.',
    'I pay the full toll minus a coin.', 'Pass the keeper three from the bowl.',
    'I give Mara three coins and step across.', 'I give you the toll and leave.',
    'Give the guard the fee and look over the bridge.', 'Pay the fare then cross then read the throne.',
    'Pay the toll twice.', 'Pay the toll and pay the toll.', 'Pay the toll, then stay where I am.',
    'Do not pay the toll.', 'Pay the toll or go back.', 'Pay the toll, then head back to camp.',
    'I shall say: pay the toll.', 'Pay the toll. Then.', 'pay the toll'.padEnd(801)
  ]){
    assert.equal(explicitToll(bridge,raw),null,raw);
  }
});

test('only the live western landing with an unpaid toll accepts sufficient spendable crowns',()=>{
  const raw='Hand Gorren the fee and cross.';
  assert.deepEqual(explicitToll({...bridge,gold:fee},raw),{cross:true});
  for(const gold of [fee-1,0,NaN,Infinity,3.5,'12',10000])
    assert.equal(explicitToll({...bridge,gold},raw),null,String(gold));
  for(const effect of [
    {ogre:'dead'},{ogre:'charmed'},{ogre:'fled'},{ogre:'waived'},{ogre:'paid'},
    {ogrePosition:'away'},{ogrePosition:'unknown'},{bridgeApproach:'east'},{bridgeApproach:'unknown'}
  ])assert.equal(explicitToll({...bridge,flags:{...bridge.flags,...effect}},raw),null);
  assert.equal(explicitToll(newGame(),raw),null);
  assert.equal(explicitToll(null,raw),null);
  assert.equal(explicitToll(bridge,null),null);
});

test('assent and a present handover do not authorize a crossing',()=>{
  const richer={...bridge,gold:13};
  for(const raw of [
    'Fair enough! Gorren gets the three crowns now. I remain on the near side.',
    'Deal. The guard gets the full fee from our pouch, but we stay here.',
    "Let the toll collector have 3 from my pocket. I'm lingering at the landing.",
    'My three coins go to him and I stay put for now.',
    'The ogre can have his fee but I will hang around here for a moment.',
    'Okay, I slide him three coins. I stay at this end a little longer.'
  ])assert.deepEqual(explicitToll(richer,raw),{cross:false},raw);
  assert.equal(richer.gold,13);
  assert.deepEqual(explicitToll(richer,'Agreed, he gets the bridge toll. Then we walk over the span.'),{cross:true});
});

test('an agreement cannot be inferred from a quote, question, forecast or unsupported amount',()=>{
  for(const text of [
    'Gorren gets three coins from each traveler.', 'He gets three from my purse.',
    'Fair enough, he gets two crowns now and one later.', 'Well, does he get my three crowns?',
    'Okay, he gets the fee if the bridge is safe.', 'Sure, he gets three from the bowl.',
    'Fine, he gets three of your coins.', 'Agreed. He gets his three friends.',
    'Fine, he gets the fee. I stay here and inspect the hoist.', 'Fine, he never gets the fee.',
    'He can have three of the crowns if he agrees.', 'Yes, he got the full toll.',
    'The hunter can have the fee.', '“Fair enough, Gorren gets the toll,” I tell her.',
    'Maybe he can have my three coins.', 'No, he can have the fee.', 'He can’t have my three crowns.',
    'I promise he can have his fee.', 'The guard gets three crowns tomorrow.', 'Fine, he gets the toll, right?'
  ])assert.equal(explicitToll(bridge,text),null,text);
});

test('found money may fund an explicit transfer after a single or staggered collection',()=>{
  for(const s of [returnFromValley('take the coins'),returnFromValley('take one crown','take two crowns','take the bowl')]){
    assert.equal(s.gold,bridge.gold+fee);
    for(const raw of [
      'Our haul should settle the fee. I pass the keeper those coins we collected. Stay put.',
      'I hand over the three old crowns I found among the reeds to the ogre.',
      'Pay the bridge toll using the coins from the bowl.',
      'What we pocketed can cover the fare nicely! Toss him the 3 we picked up earlier.'
    ])assert.deepEqual(explicitToll(s,raw),{cross:false},raw);
    assert.deepEqual(explicitToll(s,'Give him my coins from the reeds, then I cross the bridge.'),{cross:true});
  }
});

test('mixed tenders draw only on pocketed funds and can defer departure',()=>{
  const one=returnFromValley('take one crown','take the bowl');
  const two=returnFromValley('take two crowns');
  for(const [s,raw] of [
    [one,'Hand the guard two coins from my pouch and the one I gathered. We will cross in a bit.'],
    [one,'I pass the old crown I picked up plus two of mine to the ogre. I’ll follow later, since I have a few things to do here.'],
    [two,'Slide him those two coins we pocketed together with 1 from our purse and stay put.'],
    [two,'Give the keeper one of my own crowns plus the two I collected among the reeds.']
  ]){
    assert.deepEqual(explicitToll(s,raw),{cross:false},raw);
    const result=resolveMeaning(s,raw,['pay_here']);
    assert.equal(result?.state.gold,s.gold-fee,raw);
    assert.equal(result.state.scene,'bridge');
    assert.equal(result.state.flags.crownsTaken,s.flags.crownsTaken);
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.deepEqual(result.steps.map(step=>step.capability),['pay']);
  }
  assert.deepEqual(explicitToll(one,'Toss him one I found plus 2 from my pocket and walk over the span.'),{cross:true});
});

test('mixed sums need sufficient verified funds in each source and one unconditional transfer',()=>{
  const s=returnFromValley('take one crown','take the bowl');
  const order='Hand him one I gathered plus two from my pocket.';
  for(const missing of [bridge,{...s,memory:undefined},{...s,gold:s.gold+1}])
    assert.equal(explicitToll(missing,order),null);
  // Enough in total, but only one crown predates the find.
  const short=structuredClone(returnFromValley('take two crowns'));
  short.memory.baseline.gold=1;
  short.gold=3;
  const gain=short.memory.events.flatMap(event=>event.changes).find(change=>change.field==='gold');
  Object.assign(gain,{before:1,after:3});
  assert.equal(explicitToll(short,order),null);
  assert.deepEqual(explicitToll(short,'Hand him two I collected plus one from my pocket.'),{cross:false});
  for(const raw of [
    'Give him two I found plus one from my purse.', 'Give him one I found and one of mine.',
    'Give him two of ours plus two we picked up.', 'Hand him one I picked up plus two I found.',
    'Give him one of mine plus two of mine.', 'Give him one I took and two still in the bowl.',
    'I could hand him one I found plus two of mine.', 'Give him one I picked up plus two of hers.',
    'Give him one I found and two from my pocket if he agrees.',
    'Hand him one I gathered plus two from my pocket? I will cross later.',
    'Give him one I gathered plus two from my pocket. I’ll follow later, inspect the brake.'
  ])assert.equal(explicitToll(s,raw),null,raw);
});

test('naming the proceeds does not establish their ownership, amount or consent to spend',()=>{
  const full=returnFromValley('take three crowns');
  const claim='Give Gorren my three coins from the valley.';
  for(const s of [bridge,returnFromValley('take the bowl'),returnFromValley('take two crowns'),
    {...full,gold:bridge.gold},{...full,memory:undefined},{...full,memory:{...full.memory,events:[]}}])
    assert.equal(explicitToll(s,claim),null);
  const broken=structuredClone(full);
  broken.memory.events.flatMap(e=>e.changes).find(c=>c.field==='flags.crownsTaken').after=2;
  assert.equal(explicitToll(broken,claim),null);
  for(const raw of [
    'What I found should cover the fare.', 'Our haul will cover the price. Pay the toll.',
    'I could hand the keeper the three crowns I found.', 'Pass the guard two crowns from the bowl.',
    'I pass him the three I found if he agrees.', 'I pass him the three I found?',
    'Give Gorren my three coins from the camp.', 'Pass the hunter the coins from the valley.',
    'Do not give Gorren the coins I pocketed.', '“Toss him the coins from the bowl.”'
  ])assert.equal(explicitToll(full,raw),null,raw);
});

test('read-only toll projections link a price or crossing to a proposed balance',()=>{
  const before=structuredClone(bridge);
  for(const raw of [
    'Three to slip past the keeper, eh? What have I got left after that?',
    'How much cash will remain if we cross the bridge?',
    'If I paid your fee, what would I have in my purse?',
    'What does the crossing cost and where does that leave us?',
    'Can I afford the fare?'
  ]){
    assert.equal(tollProjection(bridge,raw),true,raw);
    assert.equal(explicitToll(bridge,raw),null,raw);
  }
  assert.deepEqual(bridge,before);
  for(const raw of [
    'Pay the toll. What do I have left?', 'What remains after the fare? Then go across.',
    'How many coins do I have left?', 'What is to the left of the bridge?',
    'I have money left for the toll.', 'How much does the story change his price?',
    '“How much is left after the toll?”', null
  ])assert.equal(tollProjection(bridge,raw),false,raw);
  for(const s of [newGame(),applyAction(bridge,'Pay the ogre three crowns').state,null])
    assert.equal(tollProjection(s,'How much remains after the toll?'),false);
});
