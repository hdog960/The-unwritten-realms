import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction} from '../game.js';
import {passageTerms} from '../meaning-terms.js';
import {MAX_REQUEST} from '../campaign.js';
import {meaningTask} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {BIBLE} from '../world-bible.js';

const state=applyAction(newGame(),'Head to the bridge').state;
const price="What's the charge for getting across to the fortress, and are coins my only choice? Just checking.";
const bluff='Bluff the guard. “Sir, I paid you the fee earlier.” Leave my wallet closed.';
const pay='Well, agreed, Gorren can have his 3 coins. When he receives them, head for the fortress over the bridge.';
const boast="I tap my purse and tell the big guy, 'Your toll is as good as settled.' I'm bluffing. My hands remain in my pockets.";
const counted="Gorren, 3 is fair. We count them out into the guard’s open hands, then walk across the bridge.";
const intro='Tell the ogre this one as my toll. ';
const episode='A bear taught a mouse to ask her why she was sad. The mouse replied, “You’ve lost a friend.” The bear raised her pay.';
const story=intro+episode;
const travel=' Once he laughs, on to the fortress!';
const budget='Before I talk to the guard, how much spending money have I got? Count only my wallet and exclude the dish.';
const settle='Too weary to tell Gorren a tale. Pay up from my pocket and stay put on this side for now.';
function rejects(inputs,s=state){
  for(const raw of inputs)assert.equal(passageTerms(s,raw),undefined,String(raw));
}

function resolveOnly(s,raw,id){
  const task=meaningTask(s,raw);
  assert.ok(task,raw);
  assert.deepEqual(Object.keys(JSON.parse(task.messages.at(-1).content).choices),[id],raw);
  const selection=task.decode({finishReason:'stop',text:JSON.stringify({acts:[id]})});
  const result=resolveMeaning(s,raw,selection);
  assert.ok(result,raw);
  return result;
}

test('a balance before negotiation counts the live purse without projecting a fee or moving reserves',()=>{
  const s=['go to the valley','inspect the reeds','take one crown','take the bowl','go to the road','go to the bridge']
    .reduce((s,raw)=>applyAction(s,raw).state,newGame());
  const before=structuredClone(s);
  for(const raw of [budget,'How many coins do we have before we deal with that chap? Reckon just the purse, leave the crockery out of it.',
    'What can I spend before paying him?', 'How much money is in my wallet? Just my wallet.']){
    const choice=passageTerms(s,raw);
    assert.equal(choice?.id,'fact_purse',raw);
    assert.ok(choice.balanceOnly&&!choice.fare&&!choice.cross);
    assert.equal(choice.answer,'You have 13 spendable crowns in your purse.');
    const result=resolveOnly(s,raw,choice.id);
    assert.equal(result.state.gold,s.gold);
    assert.equal(result.state.flags.crownsTaken,1);
    assert.equal(result.state.flags.ogre,'guarding');
    assert.equal(result.state.scene,'bridge');
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.equal(resolveMeaning(s,raw,['pay_here']),null);
  }
  assert.deepEqual(s,before);
  assert.equal(passageTerms({...state,gold:1},'Before paying the toll, what can we spend?')?.answer,'You have 1 spendable crown in your purse.');
  rejects([budget.replace('Before','After'),budget.replace('the guard','Mara'),budget.replace('exclude','empty'),
    budget+' Hand him the money.',budget+' Cross.', 'How much for passage? Count only my purse.'],s);
  rejects([budget]);
});

test('declining a story leaves only the independently authorized payment and local pause',()=>{
  const before=structuredClone(state);
  for(const raw of [settle,'I’m too tired to spin him a yarn. Pay up out of my own purse and stay put on this bank.',
    'No story today. Give the guard 3 coins and wait here.', 'We will not share a fable. Pay the fare and remain here.',
    'I pay up from my wallet and I want to stay on the near bank for now.']){
    const choice=passageTerms(state,raw);
    assert.equal(choice?.id,'pay_here',raw);
    assert.ok(choice.fare&&!choice.story&&!choice.cross);
    const result=resolveOnly(state,raw,choice.id);
    assert.equal(result.state.gold,state.gold-BIBLE.rules.toll);
    assert.equal(result.state.flags.ogre,'paid');
    assert.equal(result.state.scene,'bridge');
    assert.deepEqual(result.steps.map(step=>step.capability),['pay']);
    assert.equal(resolveMeaning(state,raw,['tell_story']),null);
    assert.equal(resolveMeaning(state,raw,['pay_cross']),null);
    rejects([raw],result.state);
  }
  assert.deepEqual(state,before);
  rejects([settle.split('.')[0],settle.replace('Too weary to tell','Tell'),settle.replace('Pay up','I might pay up'),
    settle.replace('Pay up','Do not pay up'),settle.replace('Pay up','Pay two crowns'),settle.replace('Pay up','Pay Mara'),
    settle.replace('my pocket','her pocket'),settle.replace('my pocket','my bowl'),settle.replace('this side','the far side'),
    settle.replace('Pay up','If I pay up'),settle.replace('Pay up','How much to pay up'),settle.replace('Pay up','I said pay up'),
    settle+' Then cross.',settle+' Tell a joke.',settle+' Pay again.',settle.slice(0,-1)+'?', '“'+settle+'”']);
  rejects([settle],{...state,gold:BIBLE.rules.toll-1});
});

test('the terms and disputes use the same live unpaid account without a transfer',()=>{
  const original=structuredClone(state);
  for(const raw of [price,bluff,"Try to bluff Gorren: 'Friend, I handed over the three crowns last time.' See if he buys it.",
    'Is money the only option? How much to cross the bridge?']){
    const o=passageTerms(state,raw);
    assert.equal(o?.id,'ask_toll',raw);
    assert.deepEqual(o.ops,[]);
    assert.match(o.answer,/not a coin yet/i);
    assert.match(o.answer,/three crowns or a good story/i);
  }
  assert.deepEqual(state,original);
  rejects([price+' Cross.',bluff+' Now go.',"I heard him say 'I paid the toll.'","Try bluffing him. 'Go across now.'",
    'Bluff him. “I may pay the toll.”','What is the damage to the bridge?']);
});

test('a receipt needs unequivocal present consent, a matching price, sufficient funds and an explicit route',()=>{
  for(const raw of [pay,"Oh, okay, he can have his three. Once he's got them, make for the far bank across the span."]){
    const choice=passageTerms(state,raw);
    assert.equal(choice?.id,'pay_cross',raw);
    assert.equal(choice.cross,true);
    assert.equal(choice.fare,true);
  }
  rejects([pay.replace('3','4'),pay.replace('Gorren','Mara'),pay.replace('When','If'),
    pay.replace('he receives','she receives'),pay.replace('can have','can’t have'),
    pay.replace('fortress','camp'),pay.replace('head for','consider heading for'),
    'I said '+pay,'Maybe '+pay,'“'+pay+'”',pay+' Inspect the keep.',pay+' Wait.']);
  rejects([pay],{...state,gold:2});
});

test('a bluff marked before or after speech gets only the guard’s reply, even with money in a bowl',()=>{
  const carrying={...state,inventory:[...state.inventory,'Cracked clay bowl'],flags:{...state.flags,bowlTaken:true,crownsTaken:0}};
  const before=structuredClone(carrying);
  for(const raw of [boast,"Tell Gorren, ‘I've already paid you the toll.’ A bit of a bluff.",
    'I pat my pockets and bluff the ogre. “The 3 crowns are as good as paid.”',
    "I say to the big fellow, 'Your three coins are covered.' Just a bluff."]){
    const choice=passageTerms(carrying,raw);
    assert.equal(choice?.id,'ask_toll',raw);
    assert.equal(choice.kind,'query');
    assert.deepEqual(choice.ops,[]);
    assert.ok(!choice.fare&&!choice.story&&!choice.cross&&!choice.command);
    assert.match(choice.answer,/not a coin yet/i);
    assert.doesNotMatch(choice.answer,/you have|your |pocket|purse|bowl|would leave/i);
  }
  assert.deepEqual(carrying,before);
  rejects([boast.replace('the big guy','Mara'),boast.replace("I'm bluffing. ",''),
    boast.replace('tap','inspect'),boast.replace('settled','settled. Cross the bridge'),
    boast.replace('remain','hide'),boast+' Cross.',boast+' Take a coin.',boast+' Pay him.'],carrying);
});

test('counting an agreed amount into the guard’s hand needs both delivery and a definite crossing',()=>{
  for(const raw of [counted,'Three crowns then. I count them out onto his palm and cross.',
    "3 it is, tollkeeper. I count it into Gorren's hand and head over to the other bank."]){
    const choice=passageTerms(state,raw);
    assert.equal(choice?.id,'pay_cross',raw);
    assert.ok(choice.fare&&choice.cross&&!choice.story&&!choice.afterPay);
    assert.deepEqual(choice.ops,[]);
  }
  rejects([counted.replace('3','4'),counted.replace('Gorren, ',''),counted.replace('Gorren','Mara'),
    counted.replace('guard','hunter'),counted.replace('into','in'),counted.replace('into','near'),
    counted.replace('We count','He counts'),counted.replace('We count','We could count'),
    counted.replace('We count','We do not count'),counted.replace('We count','If we count'),
    counted.replace('them out','them out of the bowl'),counted.split(', then')[0],
    counted.replace('across the bridge','to camp'),'“'+counted+'”','Maybe '+counted,
    counted+' Pay him again.',counted+' Inspect the gate.',counted+' Just kidding.']);
  rejects([counted],{...state,gold:2});
});

test('the fictional speaker cannot issue travel orders or supply the traveler’s account',()=>{
  for(const [raw,cross] of [[story,false],[story+travel,true],[story+' Stay here.',false],
    [story.replace('You’ve lost a friend.', 'Cross the bridge!'),false],
    [intro+"A crow tricked a fox. The crow said, 'I won!' The fox fled."+travel,true]]){
    const choice=passageTerms({...state,gold:0},raw);
    assert.equal(choice?.id,'tell_story',raw);
    assert.equal(choice.cross,cross,raw);
  }
  rejects([intro+'I paid him yesterday. He took it.',intro+'The guard accepted the toll. The guard let me pass.',
    intro+travel,story+' If he gives me money, cross.',story+' I handed him the fee.',story+' Maybe go across.',
    story+' Walk to camp.',story+' I paid yesterday.',story+' I stayed here, and then I cross.',story+' Pay him and cross.',story+' Cross. Check the gate.',
    'If he likes stories, '+story,'I heard '+story,story.replace('mouse replied','guard replied'),
    story.replace('”',''),story.replace('Tell','Do not tell'),story.replace('the ogre','Mara')]);
});

test('the live west approach, guard and bounded request are required',()=>{
  const all=[price,pay,story,bluff,boast,counted,settle,'What can I spend before paying him?'];
  for(const flags of [{ogre:'paid'},{ogre:'charmed'},{bridgeApproach:'east'},{ogrePosition:'gone'},{ending:'dawn'}])
    rejects(all,{...state,flags:{...state.flags,...flags}});
  rejects(all,newGame());
  rejects([null,123,pay.padEnd(MAX_REQUEST+1)]);
});
