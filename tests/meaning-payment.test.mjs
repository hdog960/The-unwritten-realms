import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {BIBLE} from '../world-bible.js';
import {explicitToll,priceInquiry,tollProjection,withheldToll,settledCrossing,acknowledgedToll,paidJourney,learnedPassage} from '../meaning-payment.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {meaningTask,mayInterpret} from '../meaning-task.js';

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

test('informal cash payments bind to one toll and only the stated follow-up',()=>{
  const s=returnFromValley('take two crowns'),before=structuredClone(s);
  for(const [raw,cross] of [
    ['I pony up the going rate. Once the guard has the toll, we’re off to the far bank.',true],
    ['We shell out the full price. As soon as the keeper gets his three crowns, we are heading over the bridge.',true],
    ['Fork over his fee. When he has received his money, I cross.',true],
    ['Fork out the guard’s asking price and set off for the keep.',true],
    ['Stump up the three for the ogre. After he receives the exact fee we are bound for the castle.',true],
    ['I cough up the whole fare. Once he gets the full three coins, I wait on this side.',false],
    ['Ante up the bridge fee out of my own purse.',false]
  ]){
    assert.deepEqual(explicitToll(s,raw),{cross},raw);
    const id=cross?'pay_cross':'pay_here',task=meaningTask(s,raw);
    assert.ok(task&&mayInterpret(s,raw,applyAction(s,raw)),raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages.at(-1).content).choices),[id]);
    const selection=task.decode({finishReason:'stop',text:JSON.stringify({acts:[id]})});
    const result=resolveMeaning(s,raw,selection);
    assert.equal(result?.state.gold,s.gold-fee,raw);
    assert.equal(result.state.scene,cross?'fortress':'bridge');
    assert.equal(result.state.flags.ogre,'paid');
    assert.equal(result.state.flags.crownsTaken,s.flags.crownsTaken);
    assert.equal(result.state.flags.bowlTaken,false);
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.deepEqual(result.steps.map(step=>step.capability),cross?['pay','move']:['pay']);
    assert.deepEqual(loadGame(result.state),result.state);
    assert.equal(explicitToll(result.state,raw),null);
  }
  assert.deepEqual(s,before);
});

test('a future destination or a receipt is insufficient to authorize a conditional or conflicting payment',()=>{
  for(const raw of [
    'I could pony up the full price. I’m bound for the keep.',
    'I refuse to fork over the toll. After he gets the fare, I cross.',
    'Should I shell out the full fare? I’m heading for the keep.',
    'I promise to cough up his asking price tomorrow. I am off to the far bank.',
    'I offer to stump up the toll. As soon as the keeper has the fee, I cross.',
    'I fork out two crowns for the ogre. We are bound for the keep.',
    'I pony up the fee. Once he pockets two coins, we cross.',
    'I shell out his fee. When Mara has the three coins, I’m heading for the castle.',
    'I pay the toll. When he has three more crowns, I’m off to the keep.',
    'I cough up the fee. After he has his three, pay him again.',
    'I fork over the fee. Once he gets his three, I walk to camp.',
    'He has his fee. I’m off to the keep.',
    'I pony up the toll. Once he has it, I may go across.',
    'I shell out the fare. If he gets his three, I’m off to the keep.'
  ])assert.equal(explicitToll(bridge,raw),null,raw);
});

test('a checked purse balance frames a full count for the collector and a local pause',()=>{
  const s=returnFromValley('take one crown');
  for(const raw of [
    'My pouch holds 13 crowns. Count out the fare for the keeper and pause here to take in the scenery.',
    'We have a bit of extra money now. Count out the toll for the guard, then we stay here and enjoy the view.',
    'I have enough to cover the fare. I count out the toll for the guard then pause on the near bank.',
    'We have thirteen coins in our purse. Count out three crowns for the ogre and let us admire our surroundings a moment.',
    'I have some more gold, so count out his fee for Gorren. I’ll savor the scenery from here for a while.'
  ]){
    assert.deepEqual(explicitToll(s,raw),{cross:false},raw);
    const result=resolveMeaning(s,raw,['pay_here']);
    assert.equal(result?.state.gold,s.gold-fee,raw);
    assert.equal(result.state.flags.ogre,'paid');
    assert.equal(result.state.scene,'bridge');
    assert.deepEqual(result.steps.map(step=>step.capability),['pay']);
    assert.equal(resolveMeaning(s,raw,['pay_cross']),null);
  }
  assert.deepEqual(explicitToll(s,'I pay the fee. Take a moment to enjoy the landscape.'),{cross:false});
});

test('balance context cannot excuse a false premise, an incomplete transfer or independent actions',()=>{
  const s=returnFromValley('take one crown');
  const relative='I have more money. Count out the toll for Gorren.';
  assert.equal(explicitToll(bridge,relative),null);
  assert.equal(explicitToll({...s,memory:undefined},relative),null);
  for(const raw of [
    'My purse holds twelve crowns. Count out the fare for the guard.',
    'I have 14 coins now. Count out the fee for Gorren.',
    'I might have extra coins. Count out the fee for the guard.',
    'I have 13 coins. Count out the fee.', 'I have thirteen crowns. Gorren gets the fee.',
    'I have more money. Count out two coins for the keeper.',
    'I have 13 coins. Count out the fee for the hunter.',
    'I have enough for the toll. Count out the coins for him if he asks.',
    'I have some extra cash. Count out three crowns for him? Wait here.',
    'I have more coins. Do not count out the fee for him.',
    'I have more cash. Count out the toll for him then admire the view from the far bank.',
    'I have extra money. Count out the toll for him, then pause to inspect the hoist.',
    'Pay the fee and stay here and enjoy the view and walk across.'
  ])assert.equal(explicitToll(s,raw),null,raw);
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

test('settling with the collector spends purse money and respects a separately counted reserve',()=>{
  const full=returnFromValley('take the bowl');
  const two=returnFromValley('take one crown','take the bowl');
  const one=returnFromValley('take two crowns','take the bowl');
  for(const [s,raw,cross] of [
    [full,'We settle up with the keeper out of our pouch and take the crossing. The three in our keepsake are off-limits.',true],
    [full,'Leave all three in my memento alone. Settle with Gorren from my purse and make the crossing to the keep.',true],
    [full,'The 3 in my souvenir stay untouched. I settle with the guard using my cash. I will take the crossing later.',false],
    [two,'Leave both in my dish alone. We settle up with the toll collector out of our wallet. Then we take the crossing.',true],
    [one,'The one in my keepsake stays untouched. I settle with him using my loose money and stay put.',false]
  ]){
    const before=structuredClone(s);
    assert.deepEqual(explicitToll(s,raw),{cross},raw);
    assert.ok(mayInterpret(s,raw,applyAction(s,raw)),raw);
    const task=meaningTask(s,raw),id=cross?'pay_cross':'pay_here';
    assert.deepEqual(Object.keys(JSON.parse(task.messages.at(-1).content).choices),[id],raw);
    const result=resolveMeaning(s,raw,[id]);
    assert.equal(result?.state.gold,s.gold-fee,raw);
    assert.equal(result.state.flags.ogre,'paid');
    assert.equal(result.state.scene,cross?'fortress':'bridge');
    assert.equal(result.state.flags.crownsTaken,s.flags.crownsTaken);
    assert.equal(result.state.flags.bowlTaken,true);
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.deepEqual(result.steps.map(step=>step.capability),cross?['pay','move']:['pay']);
    assert.deepEqual(loadGame(result.state),result.state);
    assert.equal(explicitToll(result.state,raw),null);
    assert.equal(resolveMeaning(s,raw,[cross?'pay_here':'pay_cross']),null);
    assert.deepEqual(s,before);
  }
});

test('an unsupported settlement cannot spend the fare or divert protected coins into the purse',()=>{
  const s=returnFromValley('take the bowl');
  const order='Settle with Gorren from my pocket. The three in my souvenir are off limits.';
  for(const wrong of [bridge,{...s,gold:fee-1},{...s,inventory:[]},{...s,memory:undefined},
    returnFromValley('take one crown','take the bowl'),
    returnFromValley('take the bowl','go to the chapel','take the silver moon charm','go to the valley')])
    assert.equal(explicitToll(wrong,order),null);
  for(const raw of [
    'Settle up with the keeper out of my purse and take the crossing. The three in my purse are off limits.',
    'Settle up with Gorren from my purse. The money in my purse is off limits.',
    'Settle up with him from my bowl. The three in my dish are off limits.',
    'Settle with him from her purse and make the crossing.',
    'Settle up with Mara from my pocket. Take the crossing.',
    'I might settle with the guard from my purse. The three in my souvenir stay intact.',
    'Settle up with the keeper from my purse if he agrees. Take the crossing.',
    'The three in my souvenir stay intact. Take the crossing.',
    'Settle with him from my purse. Leave the two in the bowl alone.',
    'Settle with him from my purse. The three in my keepsake are off limits. Take one anyway.',
    'Settle with him from my purse and make the crossing?'
  ]){
    assert.equal(explicitToll(s,raw),null,raw);
    for(const id of ['pay_cross','pay_here','pocket_1','pocket_2','pocket_3'])
      assert.equal(resolveMeaning(s,raw,[id]),null,raw+' '+id);
  }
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

test('wallet payment and crossing carry the stated reserve without spending it',()=>{
  const one=returnFromValley('take two crowns','take the bowl');
  const two=returnFromValley('take one crown','take the bowl');
  for(const [s,raw] of [
    [one,'The keeper gets his full due from our purse. Let the final crown inside our bowl ride over the span with us intact.'],
    [one,'Pay his fee from my own pouch. Keep the single old coin within the cup intact while I cross the bridge.'],
    [one,'Settle the toll. I cross with the one old crown inside my cup undisturbed.'],
    [two,'Give the guard the fee. Leave both coins in the vessel untouched. Then we cross.'],
    [two,'The ogre gets his fare from my own pocket. Bring the two crowns in the bowl safely across with me.']
  ]){
    assert.deepEqual(explicitToll(s,raw),{cross:true},raw);
    const result=resolveMeaning(s,raw,['pay_cross']);
    assert.equal(result?.state.gold,s.gold-fee,raw);
    assert.equal(result.state.flags.ogre,'paid');
    assert.equal(result.state.scene,'fortress');
    assert.equal(result.state.flags.crownsTaken,s.flags.crownsTaken);
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.deepEqual(result.steps.map(step=>step.capability),['pay','move']);
    assert.equal(resolveMeaning(s,raw,['pay_here']),null);
    assert.equal(explicitToll(result.state,raw),null);
  }
  assert.deepEqual(explicitToll(two,'Pay the fee. Keep both crowns inside my bowl intact.'),{cross:false});
});

test('a reserved balance cannot authorize spending or travel on its own',()=>{
  const s=returnFromValley('take two crowns','take the bowl');
  const single='Pay the fee. Cross with the last coin in the bowl intact.';
  for(const wrong of [bridge,returnFromValley('take one crown','take the bowl'),
    returnFromValley('take three crowns','take the bowl'),{...s,inventory:[]},{...s,gold:fee-1}])
    assert.equal(explicitToll(wrong,single),null);
  for(const raw of [
    'Gorren gets his due from my pocket.', 'The guard gets his fee. I cross with the last crown in the bowl.',
    'Pay the toll from the bowl. Cross with the last crown in the bowl.',
    'Pay the toll. Keep both coins inside my bowl intact. Then cross.',
    'Pay only two crowns. Let the coin in the bowl come over with us.',
    'He gets the fee out of my purse if I cross with the coin in the bowl.',
    'Pay the fee. Let the coin inside my bowl travel across with Gorren.',
    'Pay the toll. Send the coin in my bowl across ahead of us.',
    'He gets his due out of my pocket. Do not cross with the coin in my bowl.',
    'He gets his fee from our own money. Shall we cross with the old crown in our bowl?',
    'The keeper got his due from my pocket. I cross with the coin in my dish.'
  ])assert.equal(explicitToll(s,raw),null,raw);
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

test('a transfer on the player’s behalf binds the amount and recipient independently of a local preference',()=>{
  const s=returnFromValley('take one crown','take the bowl'),before=structuredClone(s);
  for(const raw of [
    'Please count out the entire fee into his waiting palm for us. We want to linger on this bank a bit yet.',
    'Count the crossing fare for me onto Gorren’s open hand. I intend to take a breather at the landing.',
    'Press three coins from our own pocket into the keeper’s hand on our behalf. We’d like to wait here.',
    'Hand the guard the whole bridge toll for me. I would prefer to pause on the near bank a bit longer.',
    'Give the three crowns on my behalf to the ogre. I’d rather stay on this side for now.',
    'Count out three crowns to the guard for me. I want to remain here.'
  ]){
    assert.deepEqual(explicitToll(s,raw),{cross:false},raw);
    assert.ok(mayInterpret(s,raw,applyAction(s,raw)),raw);
    const task=meaningTask(s,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['pay_here'],raw);
    const r=resolveMeaning(s,raw,['pay_here']);
    assert.equal(r?.state.gold,s.gold-fee,raw);
    assert.equal(r.state.scene,'bridge');
    assert.equal(r.state.flags.ogre,'paid');
    assert.deepEqual(r.steps.map(z=>z.capability),['pay']);
    assert.equal(r.state.flags.crownsTaken,s.flags.crownsTaken);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.equal(resolveMeaning(s,raw,['pay_cross']),null);
    assert.equal(explicitToll({...s,gold:fee-1},raw),null);
    assert.equal(explicitToll(r.state,raw),null);
  }
  const cross='Please count the toll into his palm for me. Time for us to head across.';
  assert.deepEqual(explicitToll(s,cross),{cross:true});
  assert.deepEqual(s,before);
});

test('a personal request cannot supply a missing transfer, a different purse or a conditional instruction',()=>{
  for(const raw of [
    'Count out the whole fee for me. I want to wait here.',
    'Count the fee in his hand for me. I want to linger on this side.',
    'Count out three crowns for the guard for me.',
    'Count out two coins into his hand for me. I’ll stay here.',
    'Press four coins into the guard’s palm on my behalf.',
    'Count out three crowns from her purse into his hand for me.',
    'Count out your three crowns into his palm for me.',
    'Put the fare in Mara’s hand for me.', 'Give the keeper three coins on her behalf.',
    'Put the toll into my hand for me.', 'Give him three coins from the bowl for me.',
    'I want to count out the fee into his hand. I intend to linger on this bank.',
    'Do not hand the guard the fee for me.', 'Count out the fare into his hand for me?',
    'If the bridge is safe, give him the full fee for me.',
    'Count out three crowns into his palm for me. I want to stay on the far side.',
    'Count out the toll onto his palm for me. I want to inspect the brake.',
    'Give him the fare for me. I would like to cross.',
    'Give the guard the fee for me. I want to stay here and pay him again.'
  ]){
    assert.equal(explicitToll(bridge,raw),null,raw);
    assert.equal(resolveMeaning(bridge,raw,['pay_here']),null,raw);
    assert.equal(resolveMeaning(bridge,raw,['pay_cross']),null,raw);
  }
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

test('a collector receiving the current fare from the purse needs a separate order to cross',()=>{
  const s=returnFromValley('take one crown','take one crown');
  const before=structuredClone(s);
  assert.equal(s.gold,14);
  for(const [raw,cross] of [
    ['Gorren gets his usual fare out of my purse. I want to be inside that fortress by dusk, so straight across I go.',true],
    ['The guard receives his agreed bridge toll from our pouch. We hope to reach the castle by nightfall, so right over the bridge we march.',true],
    ['Gorren collects the full fare out of my pocket. I aim to be on the other side before sunset so I head across.',true],
    ['The keeper is paid three crowns from our own purse, so we walk to the keep.',true],
    ['Gorren now gets his usual toll out of my coin purse. I stay here.',false],
    ['The bridge guard receives 3 coins from our pouch immediately.',false]
  ]){
    const id=cross?'pay_cross':'pay_here';
    assert.deepEqual(explicitToll(s,raw),{cross},raw);
    assert.ok(mayInterpret(s,raw,applyAction(s,raw)),raw);
    const task=meaningTask(s,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),[id],raw);
    const r=resolveMeaning(s,raw,[id]);
    assert.equal(r.state.scene,cross?'fortress':'bridge');
    assert.equal(r.state.gold,11);
    assert.equal(r.state.flags.ogre,'paid');
    assert.equal(r.state.flags.crownsTaken,2);
    assert.deepEqual(r.steps.map(step=>step.capability),cross?['pay','move']:['pay']);
    assert.equal(resolveMeaning(s,raw,[cross?'pay_here':'pay_cross']),null);
    assert.equal(explicitToll(r.state,raw),null);
    assert.equal(explicitToll({...s,gold:fee-1},raw),null);
  }
  assert.deepEqual(s,before);
});

test('a wish, entitlement or denial cannot complete a collector-led payment',()=>{
  for(const raw of [
    'Gorren gets his usual fee out of my purse.', 'He gets his usual fee out of my purse. Straight across I go.',
    'Mara gets the bridge fee from my pocket. I cross.', 'Gorren gets the usual fee. I go across.',
    'Gorren gets two coins from my purse. I go across.', 'Gorren gets four coins out of my purse. We cross the bridge.',
    'Gorren gets three coins from my bowl. I go across.', 'Gorren receives your toll from my purse. I cross.',
    'Gorren collects the fee out of her pouch. We walk across.', 'Gorren gets the toll from my purse if he agrees. I cross.',
    'Gorren never gets the usual fare out of my pocket. I cross.', 'The guard received the fare from my purse. I cross.',
    'Gorren might get the fee from my purse. I cross.', '“Gorren gets his fee out of my purse. Straight across I go.”',
    'Gorren gets his fee out of my purse. I want to be inside that fortress before dusk.',
    'Gorren gets the usual toll from my pocket. We want to reach the camp by sundown, so we cross.',
    'Gorren gets the toll from my purse. I hope to reach the keep by dawn, so I will cross tomorrow.',
    'Gorren gets the fee from my purse. I hope to reach the keep by dawn, so I will not cross.',
    'Gorren gets the toll from my purse. I want to reach the keep by sunset, so straight across he goes.',
    'Gorren gets the toll from my purse. I hope to reach the keep by sunset, so I cross and inspect the throne.',
    'Gorren gets his full fee from my purse. I do not authorize any payment. We cross.'
  ]){
    assert.equal(explicitToll(bridge,raw),null,raw);
    assert.equal(resolveMeaning(bridge,raw,['pay_cross']),null,raw);
    assert.equal(resolveMeaning(bridge,raw,['pay_here']),null,raw);
  }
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

test('the quoted sum can be handed to the keeper without repeating the currency',()=>{
  const before=structuredClone(bridge);
  for(const [raw,cross] of [
    ['Call that a deal! I pass him the three and head across.',true],
    ['We have a deal. I slip the three into his palm. I stay put.',false],
    ['It’s a deal, I give the three to the toll collector and go over.',true],
    ['You’ve got a deal. We tender the keeper the agreed three. We linger on this side.',false],
    ['Give the keeper 3 from my coin purse and wait here.',false],
    ['The three are yours, Gorren. We cross.',true],
    ['Tollkeeper, you can have the three. I cross.',true],
    ['Take your 3, ogre. I will head to the fortress.',true],
    ['Three coins for you, Gorren. We stay here.',false],
    ['You have a deal. He gets the three. I cross.',true],
    ['I offer the three crowns to the bridge keeper and hand them over.',false],
    ['I offer Gorren three coins, give them to him, then cross.',true]
  ]){
    assert.deepEqual(explicitToll(bridge,raw),{cross},raw);
    assert.ok(mayInterpret(bridge,raw,applyAction(bridge,raw)),raw);
    const id=cross?'pay_cross':'pay_here',task=meaningTask(bridge,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages.at(-1).content).choices),[id],raw);
    const result=resolveMeaning(bridge,raw,[id]);
    assert.equal(result?.state.gold,bridge.gold-fee,raw);
    assert.equal(result.state.scene,cross?'fortress':'bridge');
    assert.equal(result.state.flags.ogre,'paid');
    assert.deepEqual(result.steps.map(z=>z.capability),cross?['pay','move']:['pay']);
    assert.deepEqual(loadGame(result.state),result.state);
    assert.equal(explicitToll(result.state,raw),null);
    assert.equal(explicitToll({...bridge,gold:fee-1},raw),null);
    assert.equal(resolveMeaning(bridge,raw,[cross?'pay_here':'pay_cross']),null);
  }
  assert.deepEqual(bridge,before);
});

test('a proposed deal still needs one complete and unconditional transfer to the collector',()=>{
  for(const raw of [
    'We have a deal. I head across.', 'The guard gets his three.', 'Hand him three.',
    'Call it a deal. I give him the two and cross.', 'You have a deal. Hand over the three.',
    'It’s a deal. Give the three to Mara.', 'Deal. I hand him the three maps.',
    'Agreed, he gets three friends.', 'I might slip him the three. I cross.',
    'Call it a deal. I hand him the three if he agrees.', 'Should I give him the three?',
    'I said I would hand him the three.', '“It’s a deal. Hand him the three.”',
    'Take your three.', 'Take your three, hunter.', 'The three are yours, Gorren, tomorrow.',
    'Gorren, take the three from the bowl.', 'Gorren, you can have the three if you help.',
    'Three for you, Gorren.', 'The three are yours, Gorren. Take three more.',
    'I offer him three crowns as payment.', 'We have a deal. I offer him the three.',
    'Offer the guard three coins for passage and cross.',
    'I offer him two coins and hand them over.', 'I offer Mara three crowns and hand them over.',
    'I offer him three coins and give them to Mara.', 'I offer three coins and hand them over.',
    'I offer the guard the three and might hand them over.',
    'I offer the keeper the three and give them to him. I pay him again.'
  ]){
    assert.equal(explicitToll(bridge,raw),null,raw);
    assert.equal(resolveMeaning(bridge,raw,['pay_here']),null,raw);
    assert.equal(resolveMeaning(bridge,raw,['pay_cross']),null,raw);
  }
});

test('a player can accept the full quoted price in money and pause before crossing',()=>{
  for(const raw of [
    'Give him the price he asks in crowns and stay here.',
    'Agreed. The ogre gets the full price in coin. I’m staying on this side until I am ready.',
    'Let the keeper have the going rate in hard currency. We stay put to catch our breath.',
    'I pay what he’s asking in crowns. We linger on the near side while we regain our bearings.',
    'I will pay the posted price out of my pouch. I am staying here to collect myself.',
    'Give him his price in coins and wait here.',
    'Very well, he gets the quoted price in cold hard cash. I will wait here until I’ve found my bearings.'
  ]){
    assert.deepEqual(explicitToll(bridge,raw),{cross:false},raw);
    const result=resolveMeaning(bridge,raw,['pay_here']);
    assert.equal(result?.state.gold,bridge.gold-fee,raw);
    assert.equal(result.state.scene,'bridge');
    assert.equal(result.state.flags.ogre,'paid');
    assert.deepEqual(result.steps.map(step=>step.capability),['pay']);
    assert.equal(resolveMeaning(bridge,raw,['ask_toll']),null);
    assert.equal(resolveMeaning(bridge,raw,['pay_cross']),null);
    assert.equal(explicitToll(result.state,raw),null);
    assert.equal(explicitToll({...bridge,gold:fee-1},raw),null);
  }
  const cross='I hand over the cost of passage to the bridge guard in cash, then we cross.';
  assert.deepEqual(explicitToll(bridge,cross),{cross:true});
  assert.equal(resolveMeaning(bridge,cross,['pay_cross'])?.state.scene,'fortress');
});

test('a price mention requires monetary tender, consent and complete scope',()=>{
  for(const raw of [
    'He gets the full price in cash.', 'I paid what he asked for in cash earlier.',
    'What is the going rate in coins?', 'I might pay his full price in coin.',
    'Deal, he gets the quoted price in crowns?', 'Deal, he gets a lower price in cash.',
    'Agreed, he gets half the full price in cash.', 'I offer the whole amount in coin.',
    'Pay the full price in cash if he accepts less.', 'Give him the price he asks for in stories.',
    'He can have what he asks.', 'Okay, he gets the going rate.',
    'Give the hunter the price of passage in coin.', 'Do not pay his asking price in cash.',
    'I pay the quoted price with two coins.', 'Pay his asking price in cash minus one coin.',
    'Pay his price in coins with cash.', 'Cover the usual rate from her purse.',
    'I pay the full price in crowns. I stay here until he pays me back.',
    'I pay the stated price in cash and stay put to inspect the bridge.',
    'I pay what he asks in cash. Stay here until I get my bearings and then go up to the keep.'
  ])assert.equal(explicitToll(bridge,raw),null,raw);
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

// At this boundary the proposed class is untrusted, even for a clear turn.
function checkPassage(s,raw,expected=null){
  for(const id of ['pay_here','pay_cross','go_fortress','ask_toll','go_crossroads','PAY_HERE',null,undefined])
    assert.equal(learnedPassage(s,raw,id),id===expected?expected:null,String(raw)+' / '+id);
}

test('a present allocation and a decision to stay authorize only the current fare',()=>{
  const paid=applyAction(bridge,'Pay the ogre three crowns').state;
  const before=structuredClone(bridge);
  for(const raw of [
    'All right, the keeper can have his fee from my pocket. I’m staying on this bank for the moment though.',
    'Fine. Gorren gets the full toll out of our purse, but we remain here for the time being.',
    'Let him have the asking price in crowns. I’m not going anywhere yet.',
    'The guard can have his three coins from my wallet. I won’t cross the bridge.',
    'Agreed, he gets what he quoted in cash. We are not moving for the moment.',
    'Gorren can have the usual fee out of my pocket. I’m not crossing just yet, though.'
  ]){
    checkPassage(bridge,raw,'pay_here');
    checkPassage({...bridge,gold:fee},raw,'pay_here');
    checkPassage({...bridge,gold:fee-1},raw);
    checkPassage(paid,raw);
    checkPassage({...bridge,flags:{...bridge.flags,bridgeApproach:'east'}},raw);
    checkPassage(newGame(),raw);
  }
  assert.deepEqual(bridge,before);
});

test('staying on this bank cannot supply missing consent or hide a second action',()=>{
  const offer='The guard can have his fee from my pocket';
  for(const start of [
    'He gets his fee from my wallet', 'Maybe Gorren can have his fee from my purse',
    'I think the guard can have his fee', 'He said Gorren can have the fee', '“'+offer+'”',
    'I promise he can have the fee', 'He could have his fee', 'He can’t have the fare',
    'Fine, he gets his fee tomorrow', 'Agreed, he gets his fee if he agrees',
    'He can have his price', 'He can have two crowns', 'Fine, he gets four coins from my pocket',
    'The guard can have his fee from her purse', 'He can have his three from the bowl',
    'Fine, Mara gets the fee', 'The guard can have your fee from my wallet'
  ])checkPassage(bridge,start+'. I’m staying here for the moment.');
  for(const end of [
    'I’m staying on the far side.', 'He’s staying here.', 'We might stay here.',
    'I’m staying put for the moment?', 'I’m staying here until he pays me back.',
    'I won’t cross if he objects.', 'I’m not moving yet. Inspect the bridge.',
    'We stay put and then go across.', 'I won’t pay.', 'I’m staying here or going back.'
  ])checkPassage(bridge,offer+'. '+end);
});

test('a proposed debit checks the whole balance independently of the three-crown toll',()=>{
  const paid=applyAction(bridge,'Pay the ogre three crowns').state;
  const richer=returnFromValley('take one crown','take the bowl');
  const before=structuredClone(bridge);
  for(const [raw,id] of [
    ['Give the big guy his three out of my twelve. I’ll make the crossing in my own good time.','pay_here'],
    ['Hand the guard his three from my twelve. I’ll do the crossing later.','pay_here'],
    ['Please give Gorren 3 of our 12 coins. We will do the crossing at our leisure.','pay_here'],
    ['We pay the usual fee out of our balance of twelve crowns. We’ll head over the bridge when we’re ready.','pay_here'],
    ['I pass the three crowns to him from my 12. I’ll go over later.','pay_here'],
    ['Pay the toll out of my twelve and stay here.','pay_here'],
    ['Give him his three out of my twelve and cross to the keep.','pay_cross'],
    ['Give him his three out of my 12. I will make the crossing now.','pay_cross']
  ]){
    checkPassage(bridge,raw,id);
    checkPassage(paid,raw);
    checkPassage(richer,raw);
    checkPassage(newGame(),raw);
  }
  assert.equal(richer.gold,13);
  checkPassage(richer,'Give the guard his three out of my thirteen. I’ll get across in my own time.','pay_here');
  checkPassage(richer,'Give the guard his three out of my fifteen. I’ll get across in my own time.');
  checkPassage({...bridge,gold:fee-1},'Pay the toll from my two crowns.');
  checkPassage({...bridge,gold:fee},'Give the guard his three from my 3 coins.','pay_here');
  checkPassage(bridge,'Three it is, Gorren. I hand it over. I’ll do the crossing in my own time.','pay_here');
  assert.deepEqual(bridge,before);
});

test('a named balance or a decision to travel later cannot authorize a different debit',()=>{
  for(const raw of [
    'Give the guard his two out of my twelve.', 'Give Gorren four crowns from my 12 coins.',
    'Give him his three out of my eleven.', 'Give him his three out of my 12.5 crowns.',
    'Give him his three out of my 012.', 'Give him his three out of my twelve apples.',
    'Give him three out of my twelve.', 'Give him his three out of her twelve.',
    'Give him your three out of my 12.', 'Give the hunter his three out of my 12.',
    'Give him his three out of my twelve from the bowl.', 'Give him his three out of my 12 crowns plus one more.',
    'He will give him three of my twelve coins.', 'I might pay the toll from my twelve.',
    'I’ll pay the fee from my 12 later.', 'Do not give him his three from my twelve.',
    '“Give the guard his three from my twelve.”', 'Give him his three out of my twelve?',
    'Give the guard his three from my twelve if I can cross later.',
    'Give him his three out of my twelve. He’ll do the crossing in his own time.',
    'Give him his three out of my twelve. I’ll do it in my own time.',
    'Give him his three out of my twelve. I’ll cross to the camp at my leisure.',
    'Give him his three out of my twelve. I’ll cross when he agrees.',
    'Give him his three out of my twelve. I’ll cross in my own time. Inspect the bridge.',
    'Give him his three out of my twelve and cross now or later.'
  ])checkPassage(bridge,raw);
});

test('a proposed toll needs an exact agreement, a delivery and the correct travel decision',()=>{
  const paid=applyAction(bridge,'Pay the ogre three crowns').state;
  const before=structuredClone(bridge);
  for(const [raw,id] of [
    ['Gorren, three it is. I hand it over, then I hang back on the near bank for now.','pay_here'],
    ['3 crowns then! We give them to the bridge guard and wait here.','pay_here'],
    ['Three for passage it is. I hand it over from my purse.','pay_here'],
    ['Three it is, big guy. We pass it over and hang back on this side.','pay_here'],
    ['Three coins it is, bridge guard. We hand them over and walk across to the keep.','pay_cross'],
    ['3 crowns is fair. Give them to the keeper. Onward to the far bank.','pay_cross']
  ]){
    checkPassage(bridge,raw,id);
    checkPassage(paid,raw);
    checkPassage({...bridge,gold:fee-1},raw);
    checkPassage({...bridge,flags:{...bridge.flags,bridgeApproach:'east'}},raw);
    checkPassage(newGame(),raw);
  }
  assert.deepEqual(bridge,before);
});

test('a payment prediction cannot supply consent, reference, terms or missing actions',()=>{
  for(const raw of [
    'Three it is, Gorren.', 'Three it is, Gorren. Hand it over.',
    'Three it is. I hand it over.', 'Three coins it is. I hand them over.',
    'Three it is, Mara. I hand it over.', 'Three it is, Gorren. I pass it to Mara.',
    'Four it is, Gorren. I hand it over.', '2 crowns then. I hand them to him.',
    'Three stories it is, Gorren. I hand it over.', 'Three it is, Gorren. I hand it over from her purse.',
    'Three it is, Gorren. I hand it over from my bowl.', 'Three it is, Gorren. He hands it over.',
    'Three it is, Gorren. I handed it over.', 'Three it is, Gorren. I could hand it over.',
    'Three it is, Gorren. I offer it to him.', 'Three it is, Gorren. I do not hand it over.',
    'Three it is, Gorren. I hand it over?', 'Three it is, Gorren. I hand it over if he agrees.',
    '“Three it is, Gorren. I hand it over.”', 'I say three it is, Gorren. I hand it over.',
    'Three it is, Gorren. I hand it over and cross tomorrow.',
    'Three it is, Gorren. I hand it over and hang back at the camp.',
    'Three it is, Gorren. I hand it over and cross to the keep or go back to the road.',
    'Three it is, Gorren. I hand it over and wait here. Then cross.',
    'Three it is, Gorren. I hand it over and pay again.', null
  ])checkPassage(bridge,raw);
});

test('a proposed free crossing needs real paid access and one immediate route',()=>{
  const paid=applyAction(bridge,'Pay the ogre three crowns').state,before=structuredClone(paid);
  for(const raw of [
    'Now that we’re all square with Gorren, on to the fortress.',
    'All even with him now. Off to the far bank!',
    'We’re paid up. I go across the span.',
    'Onwards to the other side.'
  ]){
    checkPassage(paid,raw,'go_fortress');
    for(const s of [null,newGame(),bridge,...[{ogre:'waived'},{ogre:'guarding'},{bridgeApproach:'east'},
      {ogrePosition:'landing'},{ending:'lost'}].map(flags=>({...paid,flags:{...paid.flags,...flags}}))])
      checkPassage(s,raw);
  }
  for(const raw of [
    'All square with Gorren.', 'All square with Gorren. Which way to the far side?',
    'If we’re square, on to the keep.', 'All square with Mara. On to the keep.',
    'He says we are square. On to the far bank.', 'All square. Off to the camp.',
    'All square. On to the far bank later.', 'All square. Not on to the keep.',
    '“All square. On to the keep.”', 'All square. On to the far bank and back.',
    'All square. Pay him again and cross.', 'All square. On to the far bank with a tip for Gorren.',
    'All square. Look down and go across.', 'All square. On to the far bank. Inspect the throne.', null
  ])checkPassage(paid,raw);
  assert.deepEqual(paid,before);
});

test('cash questions and disputed fees get a live quote without changing the account',()=>{
  const before=structuredClone(bridge);
  for(const raw of [
    '“Gorren, humour me. If we went with cash, how much of a dent would it make in our purse?”',
    'I ask the guard, “Indulge me. What would it set me back if I paid in crowns?”',
    '"Tollkeeper, quick question. If I chose cash, how many coins would I spend?"',
    'Suppose we paid your fee, how much would we have left?',
    '“Three crowns? I’m pretty sure I settled up with you earlier, big guy.” I leave my wallet tightly shut.',
    '"3 coins again? I thought I had already paid you, Gorren."',
    '“What’s the toll, Gorren?”'
  ]){
    assert.equal(priceInquiry(bridge,raw),true,raw);
    assert.equal(explicitToll(bridge,raw),null,raw);
    assert.equal(mayInterpret(bridge,raw,applyAction(bridge,raw)),true,raw);
    const task=meaningTask(bridge,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['ask_toll'],raw);
    const r=resolveMeaning(bridge,raw,['ask_toll']);
    assert.match(r.outcome,/three crowns/i);
    assert.equal(r.executedSteps,0);
    assert.equal(r.state.gold,bridge.gold);
    assert.equal(r.state.flags.ogre,'guarding');
    assert.equal(r.state.scene,'bridge');
    assert.deepEqual(r.state.memory,bridge.memory);
    assert.equal(resolveMeaning(bridge,raw,['pay_cross']),null);
  }
  assert.deepEqual(bridge,before);
});

test('a price inquiry must be a complete question about the active monetary toll',()=>{
  for(const raw of [
    'I already paid.', '“Two crowns? I paid you earlier.”', 'I tell Gorren I paid you already.',
    'Three crowns? I paid Mara earlier.', '“Three coins? I already paid you.” I cross.',
    '“How much is the toll?” Pay the fare.', 'Pay the fare. How much have I left?',
    'If I went with a story, what would it set me back?', '“How much would that cost?”',
    '“Please pay the fare.”', '“How much is the toll?', null
  ])assert.equal(priceInquiry(bridge,raw),false,raw);
  for(const s of [null,newGame(),applyAction(bridge,'Pay the ogre three crowns').state])
    assert.equal(priceInquiry(s,'How much is the toll?'),false);
});

test('assent can lead into a complete handover and one immediate trip in that order',()=>{
  for(const raw of [
    'Fine by us. Count out the three into the guard’s palm, then let’s get across to the fortress in a single trip.',
    'That works for me. I slide the fare to Gorren and get straight across to the far bank without stopping.',
    'Fine by me. I offer him three crowns and hand them over. Let us get across to the keep.'
  ]){
    assert.equal(priceInquiry(bridge,raw),false,raw);
    assert.deepEqual(explicitToll(bridge,raw),{cross:true},raw);
    assert.equal(mayInterpret(bridge,raw,applyAction(bridge,raw)),true,raw);
    const task=meaningTask(bridge,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['pay_cross'],raw);
    const r=resolveMeaning(bridge,raw,['pay_cross']);
    assert.deepEqual(r.steps.map(step=>step.capability),['pay','move']);
    assert.equal(r.state.gold,bridge.gold-fee);
    assert.equal(r.state.flags.ogre,'paid');
    assert.equal(r.state.scene,'fortress');
    assert.equal(resolveMeaning(bridge,raw,['pay_here']),null);
  }
  assert.deepEqual(explicitToll(bridge,'Fine by me. Count out the three into Gorren’s hand.'),{cross:false});
  for(const raw of [
    'Fine by us. Offer the guard three coins and get across.',
    'Fine by me. Count out the three in Gorren’s palm and let’s get across.',
    'Fine by me. Count out two coins into his palm and let’s get across.',
    'Fine by me. Count out the three into Mara’s hand and cross.',
    'Fine by me. Count out the three from her purse into his hand and cross.',
    'Fine by me. Count out the three into his hand if he agrees and cross.',
    '“Fine by me. Count out the three into his hand and cross.”',
    'Fine by me. Pay the toll and let us get across tomorrow.',
    'Fine by me. Pay the toll and let us get across in one go. Inspect the keep.'
  ])assert.equal(explicitToll(bridge,raw),null,raw);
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

test('correcting an assumption about a fare keeps the purse shut and leaves the crossing guarded',()=>{
  for(const raw of [
    "Hang on, big fella. I said I've GOT the fare. Didn't say you could have it.",
    "We have the fee but we won't pay it.",
    "Hold on, Gorren! We told you we can afford three coins. We never said you could take them.",
    "I can pay the toll, but I did not say you could have it."
  ]){
    assert.equal(withheldToll(bridge,raw)?.id,'keep_toll',raw);
    assert.equal(explicitToll(bridge,raw),null,raw);
    const task=meaningTask(bridge,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['keep_toll']);
    const r=resolveMeaning(bridge,raw,['keep_toll']);
    assert.ok(r,raw);
    assert.match(r.outcome,/your coins/i);
    assert.equal(r.executedSteps,0);
    assert.equal(r.state.gold,bridge.gold);
    assert.equal(r.state.scene,'bridge');
    assert.equal(r.state.flags.ogre,'guarding');
    assert.deepEqual(r.state.memory,bridge.memory);
    assert.equal(resolveMeaning(bridge,raw,['pay_here']),null);
  }
  for(const raw of [
    'I have the fare.', 'I never said you could have it.', 'I told you I have a rope. I never said you could take it.',
    "I won't pay the fare. Look over the edge.", 'I did not say you could have the fare?',
    "I have the toll. I didn't say you could have it. Take it now.", 'He said I would not pay the fare.'
  ])assert.equal(withheldToll(bridge,raw),null,raw);
});

test('a direct allocation to the named collector spends once, and waiting stays local',()=>{
  for(const raw of [
    "Three out of my purse for you, Gorren. I'll be hanging around this end a while yet.",
    'Gorren, three coins from my purse for you. I stay here.',
    'Three crowns from our own pocket to you, tollkeeper!',
    '3 out of my pouch for you, bridge guard. We will be lingering at the landing.'
  ]){
    assert.deepEqual(explicitToll(bridge,raw),{cross:false},raw);
    const r=resolveMeaning(bridge,raw,['pay_here']);
    assert.ok(r,raw);
    assert.equal(r.state.gold,bridge.gold-fee);
    assert.equal(r.state.scene,'bridge');
    assert.equal(r.state.flags.ogre,'paid');
    assert.deepEqual(r.steps.map(z=>z.capability),['pay']);
    assert.deepEqual(loadGame(r.state),r.state);
    assert.equal(explicitToll(r.state,raw),null);
    assert.equal(resolveMeaning(bridge,raw,['pay_cross']),null);
  }
  const trip='3 out of my purse for you, Gorren. I walk over the bridge.';
  assert.deepEqual(explicitToll(bridge,trip),{cross:true});
  for(const raw of [
    'Three for you, Gorren.', 'Three from my purse for you.', 'Three from his pocket to you, Gorren.',
    'Three out of my purse for you, Mara.', 'Two coins from my purse for you, Gorren.',
    'Gorren, three out of my purse for you?', 'Three from my purse for you, Gorren, tomorrow.',
    'Gorren, three out of my purse for you if you let me pass.', 'Three from my purse for you, Gorren. Inspect the brake.',
    'Not three from my purse for you, Gorren!', 'He said three from my purse for you, Gorren.'
  ])assert.equal(explicitToll(bridge,raw),null,raw);
});

test('a short allocation can name the fare through a separate crossing or a pause before it',()=>{
  const before=structuredClone(bridge);
  for(const [raw,cross] of [
    ['3 for you, bridge guard. I’ll take a quick breather at the landing before I tackle the crossing.',false],
    ['Gorren, three for you. We’ll catch our breath on this bank before we head across.',false],
    ['Three to you, ogre. Let’s pause here before crossing the bridge.',false],
    ['Three for you, Gorren. I’ll stay on the near side once we’re even.',false],
    ['3 for you, tollkeeper. I’ll cross later.',false],
    ['Three for you, Gorren. Over we go!',true],
    ['Three for you, ogre. We cross to the other side and on into the fortress.',true]
  ]){
    assert.deepEqual(explicitToll(bridge,raw),{cross},raw);
    assert.ok(mayInterpret(bridge,raw,applyAction(bridge,raw)),raw);
    const id=cross?'pay_cross':'pay_here',task=meaningTask(bridge,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),[id],raw);
    const r=resolveMeaning(bridge,raw,[id]);
    assert.equal(r?.state.gold,bridge.gold-fee,raw);
    assert.equal(r.state.scene,cross?'fortress':'bridge');
    assert.equal(r.state.flags.ogre,'paid');
    assert.equal(r.state.hp,bridge.hp);
    assert.deepEqual(r.steps.map(z=>z.capability),cross?['pay','move']:['pay']);
    assert.deepEqual(loadGame(r.state),r.state);
    assert.equal(resolveMeaning(bridge,raw,[cross?'pay_here':'pay_cross']),null);
    assert.equal(explicitToll(r.state,raw),null);
    assert.equal(explicitToll({...bridge,gold:fee-1},raw),null);
  }
  assert.deepEqual(bridge,before);
});

test('a full allocation in the collector’s own terms can include a brief local pause',()=>{
  for(const raw of [
    '3 gleaming ones for you, tollkeeper. Let me catch my breath on this bank a moment.',
    'Bridge guard, here are three shiny crowns for you. Let us stay here for a minute.',
    'Gorren, you can have the three bright ones. I’ll take a short rest at the landing.',
    'Give him his cut in crowns. Let us sit tight on this side a bit.',
    'I hand him the three shiny ones from my purse, then let me catch my breath for a moment on this side.',
    'Here are three shiny ones for you, Gorren. Let me wait on this bank a little.',
    '3 shinies for you, big guy. Let me take a breather.'
  ]){
    assert.deepEqual(explicitToll(bridge,raw),{cross:false},raw);
    assert.ok(mayInterpret(bridge,raw,applyAction(bridge,raw)),raw);
    const task=meaningTask(bridge,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['pay_here'],raw);
    const r=resolveMeaning(bridge,raw,['pay_here']);
    assert.equal(r?.state.gold,bridge.gold-fee,raw);
    assert.equal(r.state.flags.ogre,'paid');
    assert.equal(r.state.scene,'bridge');
    assert.equal(r.state.hp,bridge.hp);
    assert.deepEqual(r.steps.map(z=>z.capability),['pay']);
    assert.equal(resolveMeaning(bridge,raw,['pay_cross']),null);
    assert.equal(explicitToll(r.state,raw),null);
    assert.equal(explicitToll({...bridge,gold:fee-1},raw),null);
  }
  const trip='I give him the exact three shiny ones and walk across.';
  assert.deepEqual(resolveMeaning(bridge,trip,['pay_cross']).steps.map(z=>z.capability),['pay','move']);
});

test('a description of coins cannot override a different quantity, recipient or requested action',()=>{
  for(const raw of [
    'Two shiny ones for you, Gorren. Let me catch my breath on this side a bit.',
    'Four gleaming coins for you, tollkeeper.', 'Three shiny charms for you, Gorren.',
    'Three bright ones for you, Mara.', 'Three shiny ones for you.',
    'I have three shiny ones for you, Gorren.', 'He said three shiny ones for you, Gorren.',
    'Three shiny ones from the bowl for you, Gorren.', 'Three shinies out of her purse for you, ogre.',
    'I offer him three shiny crowns. Let me wait here.',
    'Three shiny ones for you, Gorren, if you let me pass.',
    'Three shiny ones for you, Gorren. Wait!', 'Three shiny ones for you, Gorren?',
    'Three shiny ones for you, Gorren. Let me catch my breath on the far bank.',
    'Three shiny ones for you, Gorren. Let me rest after I cross.',
    'Three shiny ones for you, Gorren. Let me rest and tend my wounds.',
    'Three shiny ones for you, Gorren. Let me wait here and inspect the brake.'
  ]){
    assert.equal(explicitToll(bridge,raw),null,raw);
    assert.equal(resolveMeaning(bridge,raw,['pay_here']),null,raw);
    assert.equal(resolveMeaning(bridge,raw,['pay_cross']),null,raw);
  }
  const injured={...bridge,hp:bridge.maxHp-2};
  assert.equal(explicitToll(injured,'Give Gorren three shiny crowns. I rest here.'),null);
});

test('agreement or a pause cannot supply a missing allocation or accelerate a later payment',()=>{
  for(const raw of [
    'Deal. I’ll catch my breath here before I cross.',
    'Three for you, Gorren. We will take a break here.',
    'Three for you, Gorren. We will be along later.',
    'Two for you, Gorren. I wait here before crossing.',
    'Three for you, Mara. I take a breather here before I cross.',
    'Three for you. I pause here before I cross.',
    'I say “Three for you, Gorren.” I pause here before crossing.',
    'He said three for you, Gorren. We cross.',
    'Three for you later, Gorren. We cross.',
    'Three for you, Gorren. I’ll pay after I catch my breath.',
    'Three for you, Gorren. I’ll take a break here before I pay.',
    'Three for you, Gorren. We take a breather on the other bank before we cross.',
    'Three for you, Gorren. I might wait here before crossing.',
    'Three for you, Gorren. I’ll catch my breath before I cross if the way is clear.',
    'Three for you, Gorren. I pause here before inspecting the hoist.',
    'Three for you, Gorren? I will cross later.'
  ]){
    assert.equal(explicitToll(bridge,raw),null,raw);
    assert.equal(resolveMeaning(bridge,raw,['pay_here']),null,raw);
    assert.equal(resolveMeaning(bridge,raw,['pay_cross']),null,raw);
  }
});

test('after a settled toll a destination can express the trip without buying it again',()=>{
  const paid=applyAction(bridge,'pay the ogre three crowns').state;
  for(const raw of [
    "My toll's settled. Far bank for me, thanks, and no tip.",
    'We’ve already paid. The other side it is!',
    'Since the fee is covered, the fortress please.',
    "I've paid Gorren. Cross the bridge without paying again!",
    'Well, Gorren’s had his cut. Across we go to the other side and onward to the castle.',
    'Now that the guard has his money, we head over the span to the far end and on into the fortress.',
    'The keeper got his three. Over the bridge I go to the opposite bank and then on to the keep.',
    'The ogre has received his due. We cross the bridge to the other side, then straight on into the keep.',
    'He’s had his share. Over I go.',
    'Our fare’s paid. Time to make the crossing.',
    'Our toll has been settled. It’s time for us to head across.',
    'Gorren has his fee. Now’s the time to go to the keep.'
  ]){
    assert.equal(acknowledgedToll(raw),true,raw);
    assert.equal(settledCrossing(paid,raw),true,raw);
    assert.equal(settledCrossing(bridge,raw),false);
    assert.equal(explicitToll(bridge,raw),null);
    assert.ok(mayInterpret(paid,raw,applyAction(paid,raw)));
    const task=meaningTask(paid,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['go_fortress']);
    const r=resolveMeaning(paid,raw,['go_fortress']);
    assert.ok(r,raw);
    assert.equal(r.state.scene,'fortress');
    assert.equal(r.state.flags.ogre,'paid');
    assert.equal(r.state.gold,9);
    assert.deepEqual(r.steps.map(z=>z.capability),['move']);
    assert.deepEqual(loadGame(r.state),r.state);
    assert.equal(resolveMeaning(paid,raw,['pay_cross']),null);
  }
  for(const raw of [
    'My toll is paid.', 'I have paid. Which way to the keep?', 'I paid. The far bank for me?',
    'I paid him. The far bank for me, and a tip.', 'If I paid, the other side for me.',
    'I have paid. The other side for me later.', 'I paid. The other side for my companion.',
    'He told me the toll is settled. The keep please.', 'I paid. Far bank for me, then read the throne.',
    'I said he has his money. Over we go to the keep.',
    'He’s had his cut. We can cross to the keep later.',
    'If the keeper has his cut, over we go to the far bank.',
    'The guard had his three. Over we go to the far bank and back.',
    'Gorren got his share. Over I go to the far bank and then on to camp.',
    'The ogre has his money. Over I go, but first pay him again.',
    'My fare is settled. Time for him to go over the bridge.',
    'The toll is paid. Is it time to make the crossing?',
    'My crossing fee is paid. No time to cross.',
    'We’ve paid. It’s time to walk over the bridge tomorrow.',
    'I paid him. It’s time to cross and check the lettering on the throne.'
  ])assert.equal(settledCrossing(paid,raw),false,raw);
  for(const state of [newGame(),null,...[{ogre:'charmed'},{bridgeApproach:'east'}].map(f=>({...paid,flags:{...paid.flags,...f}}))])
    assert.equal(settledCrossing(state,'My fare is settled. Far bank for me.'),false);
  const conflict='The keeper has had his cut. Across we go to the far bank and on to camp.';
  assert.equal(acknowledgedToll(conflict),true);
  assert.equal(settledCrossing(paid,conflict),false);
  for(const raw of [null,'If he has his cut, over we go.', 'I’ll pay him. Over I go.', 'I say “I paid. Go on.”'])
    assert.equal(acknowledgedToll(raw),false,raw);
});

test('a journey on paid passage leaves the carried reserve and the purse separate',()=>{
  const guarded=returnFromValley('take one crown','take the bowl');
  const s=applyAction(guarded,'Pay the ogre three crowns').state,before=structuredClone(s);
  assert.equal(s.gold,10);
  for(const raw of [
    'Across to the keep with the whole lot of it.',
    'Over the bridge to the other side with everything intact.',
    'Across the span with everything I carry.',
    'Cross to the keep with the two crowns in my crock untouched.',
    'To the far side with my bowl and its contents intact.',
    'Across to the far bank with both in my bowl intact.',
    'Head across the span with all my gear.',
    'Walk across to the far bank and on to the keep with all of it.'
  ]){
    assert.equal(paidJourney(s,raw),true,raw);
    assert.equal(paidJourney(guarded,raw),false,raw);
    assert.equal(explicitToll(s,raw),null);
  }
  const r=resolveMeaning(s,'He’s had his fee. Across to the keep with the lot of it.',['go_fortress']);
  assert.equal(r?.state.scene,'fortress');
  assert.equal(r.state.gold,s.gold);
  assert.equal(r.state.flags.crownsTaken,s.flags.crownsTaken);
  assert.deepEqual(r.state.inventory,s.inventory);
  assert.deepEqual(r.steps.map(z=>z.capability),['move']);
  assert.deepEqual(loadGame(r.state),r.state);
  assert.deepEqual(s,before);
  for(const raw of [
    'Across to the keep with three coins in the bowl.',
    'Cross to the far bank with one in my crock.', 'Across with both in my purse.',
    'Do not cross to the keep with the lot of it.', 'I might go over with everything.',
    'Over to the castle with the lot of it?', 'Across to the keep with none of it.',
    'Across to camp with everything.', 'I say “Cross to the keep with all of it.”',
    'Go to the keep with all of it later.', 'Cross to the keep with two crowns from the bowl.',
    'Over to the keep and transfer the coins.', 'Across to the keep with all of it. Pay the toll.',
    'Across to the far bank and on to the tower.', 'Across to the keep with the lot of it, then read the throne.'
  ])assert.equal(paidJourney(s,raw),false,raw);
  for(const state of [null,newGame(),r.state,{...s,flags:{...s.flags,bridgeApproach:'east'}},
    {...s,flags:{...s.flags,ogre:'charmed'}}])assert.equal(paidJourney(state,'Across to the keep with the lot of it.'),false);
  assert.equal(paidJourney({...s,inventory:[]},'Across to the keep with both in the bowl.'),false);
});

test('presenting the quoted sum to the guard grants passage even when the player stays on this bank',()=>{
  for(const raw of [
    "Here's your three, big guy. I'll wait on this bank once we're square.",
    'Gorren, here are your three crowns. Once we’re even, we stay here on this bank.',
    'Here is your 3, tollkeeper! Remain at the west end.',
    'Here are the three coins from our pouch, big fellow. We will linger on this side.'
  ]){
    assert.deepEqual(explicitToll(bridge,raw),{cross:false},raw);
    assert.ok(mayInterpret(bridge,raw,applyAction(bridge,raw)),raw);
    const task=meaningTask(bridge,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['pay_here']);
    const result=resolveMeaning(bridge,raw,['pay_here']);
    assert.ok(result,raw);
    assert.deepEqual(result.steps.map(z=>z.capability),['pay']);
    assert.equal(result.state.scene,'bridge');
    assert.equal(result.state.flags.ogre,'paid');
    assert.equal(result.state.gold,bridge.gold-fee);
    assert.deepEqual(loadGame(result.state),result.state);
    assert.equal(resolveMeaning(bridge,raw,['pay_cross']),null);
    assert.equal(explicitToll(result.state,raw),null);
    assert.equal(explicitToll({...bridge,gold:fee-1},raw),null);
  }
  const across=resolveMeaning(bridge,"Big man, here's your three coins. Then I cross.",['pay_cross']);
  assert.deepEqual(across.steps.map(z=>z.capability),['pay','move']);
  assert.equal(across.state.gold,bridge.gold-fee);
  assert.equal(across.state.scene,'fortress');
});

test('a quoted amount, possession or conditional handover never spends the fare',()=>{
  for(const raw of [
    "I've got your three, big guy.", "Not yet. Here's your three, Gorren.",
    "Here's your two, ogre.", "Here's your four, big guy.", "Here's your three.",
    "Here's your three, Mara.", "Here's your three stories, Gorren.", "Here's your three, Gorren?",
    '“Here’s your three, Gorren.”', "I said here's your three, Gorren.",
    "Here's your three, big guy, if you lower the toll.", "Here's your three, big guy. Don't take it.",
    "Here's your three, Gorren. I wait on the other bank.", "Here's your three, Gorren. Pay him again."
  ]){
    assert.equal(explicitToll(bridge,raw),null,raw);
    assert.equal(resolveMeaning(bridge,raw,['pay_here']),null,raw);
    assert.equal(resolveMeaning(bridge,raw,['pay_cross']),null,raw);
  }
});
