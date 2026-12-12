import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {BIBLE} from '../world-bible.js';
import {explicitToll} from '../meaning-payment.js';

const bridge=loadGame(applyAction(newGame(),'Go to the bridge').state);
const fee=BIBLE.rules.toll;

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
