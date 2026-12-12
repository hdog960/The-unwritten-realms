import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {recordWorldEvent,materialSnapshot} from '../world-memory.js';
import {answerConversation} from '../conversation.js';

function travel(state,...actions){
  return actions.reduce((s,action)=>loadGame(JSON.stringify(applyAction(s,action).state)),state);
}
const camp=()=>travel(newGame(),'Enter the forest','Follow the smoke');
const bridge=()=>travel(newGame(),'Approach the bridge');
const carry=()=>travel(newGame(),'Follow the bell','Inspect the reeds','Take the bowl','Return to the road');
const atFire=()=>travel(carry(),'Enter the forest','Follow the smoke','Show Mara the bowl');

// Compose the ordinary question record. No history or generated narration is
// needed to recover the subject and no question becomes a statement of fact.
function ask(s,raw,expected){
  const snapshot=structuredClone(s);
  const result=answerConversation(s,raw);
  assert.deepEqual(s,snapshot,raw);
  assert.ok(result,raw);
  const {actor,topic,outcome}=result;
  assert.match(outcome,expected,raw);
  const audience=[actor==='mara'?'mara':'ogre'];
  const state=structuredClone(s);
  state.turn++;
  const event=recordWorldEvent(state,materialSnapshot(s),{kind:'question',audience},raw,outcome,{
    interpretationSource:'conversation',resolvedAction:'conversation '+actor+' '+topic,
    speech:[{source:'s0',start:0,end:raw.length,text:raw,kind:'question',audience,scene:s.scene}]
  });
  assert.deepEqual(event.changes,[]);
  assert.deepEqual(state.memory.commitments,s.memory.commitments);
  assert.deepEqual(state.memory.testimony,s.memory.testimony);
  state.history=[];
  const loaded=loadGame(JSON.stringify(state));
  assert.ok(loaded);
  return loaded;
}

test('witnessing a carried find grounds it, its markings and follow-up questions without learning a shortcut',()=>{
  let s=atFire();
  s=ask(s,'Ask her about it.',/reeds.*chapel/i);
  s=ask(s,'What does the drawing mean?',/water.*stick/i);
  s=ask(s,'Why?',/current/i);
  s=ask(s,'Where?',/reeds.*altar/i);
  assert.ok(!s.flags.sawUndertow&&!s.flags.bowlStudied);
  assert.equal(s.gold,12);
  assert.ok(s.inventory.includes('Cracked clay bowl'));
  for(const event of s.memory.events.slice(-4))assert.doesNotMatch(event.outcome,/Bellrace|sluice|grate|hidden stair/i);
  assert.equal(answerConversation(travel(s,'Return to the forest','Follow the smoke'),'Why?'),null);
  assert.equal(answerConversation(travel(s,'Examine the stew pot'),'Ask her about it'),null);
  ask(travel(s,'Return to the forest','Follow the smoke'),'Mara, tell me about the clay bowl.',/branch/i);
});

test('a present actor only recognizes a find actually shown to that individual',()=>{
  const s=travel(atFire(),'Return to the forest','Return to the road','Approach the bridge');
  assert.equal(s.scene,'bridge');
  assert.equal(answerConversation(s,'Gorren, tell me about the bowl.'),null);
  const seen=travel(s,'Show Gorren my bowl');
  const dialog=ask(seen,'What do you make of it?',/Gorren.*MARA/);
  assert.doesNotMatch(dialog.memory.events.at(-1).outcome,/altar|current|Bellrace|my mother/i);
  assert.equal(dialog.flags.ogre,'guarding');
  assert.equal(dialog.gold,12);
});

test('the signal discussion distinguishes motives, directions, reports, the witnessed light and a kept promise',()=>{
  let s=ask(camp(),'I ask Mara why she watches the tower.',/Mara.*tower.*keep/);
  s=ask(s,'How?',/tracks.*Thornwood.*lantern/);
  assert.ok(!s.flags.hunterMap&&!s.flags.maraVouched);
  s=travel(s,'Talk to Mara','I promise Mara to light the signal lantern','I tell Mara that I lit the lantern');
  s=ask(s,'Do you believe me?',/dark/);
  s=ask(s,'Mara, did I keep my word?',/light.*promise/i);
  assert.ok(!s.flags.towerSignal&&!s.flags.maraVouched);
  s=travel(s,'Return to the forest','Follow the tracks to the tower','Light the signal lantern','Return to the forest','Follow the smoke');
  s=ask(s,'Mara, did I keep my word?',/kept your word/);
  s=ask(s,'Did you see the signal?',/couldn’t see who/);
  assert.equal(s.memory.commitments[0].status,'fulfilled');
  assert.ok(!s.flags.maraVouched);
  s=travel(s,'Talk to Mara');
  assert.ok(s.flags.maraVouched);
  ask(s,'What does your mark mean?',/Gorren/);
});

test('hearing a claim only supports a response about that report and the speaker’s own evidence',()=>{
  const s=travel(camp(),'I tell Mara I already paid Gorren.');
  s.history=[{role:'narrator',text:'A made-up tale says the ogre has forgiven your debt.'}];
  ask(s,'Mara, do you believe me?',/can’t see Gorren/);
  const other=travel(s,'Return to the forest','Return to the road','Approach the bridge');
  assert.equal(answerConversation(other,'Do you believe me?'),null);
  const claimed=travel(other,'I tell Gorren I paid the toll.');
  ask(claimed,'Gorren, do you believe me?',/STILL WAITING/);
  assert.equal(claimed.gold,12);
  assert.equal(claimed.flags.ogre,'guarding');
});

test('toll dialogue cannot pay, waive or settle a promise',()=>{
  let s=ask(bridge(),'Gorren, why do you guard this bridge?',/CROSSING.*CROWNS/);
  s=ask(s,'What kind of story do you want?',/GOOD ONE/);
  s=travel(s,'I promise Gorren to pay the toll');
  s=ask(s,'Ask him about my promise',/WAITING/);
  assert.equal(s.gold,12);
  assert.equal(s.memory.commitments[0].status,'open');
  s=travel(s,'Pay the toll');
  s=ask(s,'Gorren, did I keep my word?',/PAID IN FULL/);
  s=ask(s,'What about the toll?',/DON’T CHARGE TWICE/);
  assert.equal(s.gold,9);
  assert.equal(s.memory.commitments[0].status,'fulfilled');
});

test('an absent actor, wrong addressee, hidden object, quote or extra instruction stays with the general resolver',()=>{
  const s=atFire();
  for(const raw of ['Gorren, tell me about the bowl','Ask him about the bowl','I said “Mara, why?”',
    'Mara, why? Then follow the smoke','Ask Mara about the bowl and pocket the coins','Don’t ask her about the bowl',
    'I promise Mara to light the signal lantern','I ask Mara what he thinks about the signal','If I ask Mara why',
    'Ask Mara whether she believes me and leave','I overheard Mara say it','Ask her to explain the shard',
    'If she believes me','Mara, what does the mark on my map mean?','Ask Mara how to enter the Bellrace']){
    assert.equal(answerConversation(s,raw),null,raw);
  }
  for(const ogre of ['dead','fled']){
    const b=bridge();b.flags.ogre=ogre;
    assert.equal(answerConversation(b,'Gorren, why do you guard this bridge?'),null);
  }
  assert.equal(answerConversation(newGame(),'Mara, tell me about the bell.'),null);
  assert.equal(answerConversation(camp(),'Mara, what does the drawing mean?'),null);
});

test('real dispatch follows a new subject across retries and reload without transferring the item',()=>{
  const start=travel(carry(),'Enter the forest','Follow the smoke','Show her my bowl');
  let state=start;
  for(const [raw,topic,answer] of [
    ['Ask her what it means','bowl',/stick/i],
    ['Why?','bowl',/current/i],
    ['Where?','bowl',/reeds.*chapel/i],
    ['Where?','bowl',/as much as I can tell/i],
    ['Mara, why do you watch the tower?','signal',/tower.*keep/i],
    ['How?','signal',/lantern/i],
    ['Ask her where the tower is','signal',/tracks/i]
  ]){
    const result=applyAction(state,raw);
    assert.equal(result.intent.kind,'question');
    assert.equal(result.resolvedAction,'conversation mara '+topic);
    assert.equal(result.event.speech[0].text,raw);
    assert.match(result.outcome,answer);
    assert.deepEqual(materialSnapshot(result.state),materialSnapshot(start));
    assert.deepEqual(result.state.memory.testimony,[]);
    state=loadGame(JSON.stringify({...result.state,history:[]}));
    assert.ok(state);
  }
});

test('a second showing refreshes the subject across a save even when the witness knew it already',()=>{
  const s=travel(atFire(),'Examine the stew pot','Show her my bowl');
  assert.deepEqual(s.memory.events.at(-1).referenceTrail,['inventory.clay_bowl','camp.mara']);
  const result=applyAction(s,'Ask her about it.');
  assert.match(result.outcome,/reeds.*chapel/i);
  assert.equal(result.event.interpretationSource,'conversation');
  assert.deepEqual(result.event.changes,[]);
  assert.deepEqual(result.state.memory.testimony,s.memory.testimony);
  assert.deepEqual(loadGame(JSON.stringify(result.state)),result.state);
});

test('a watchful hunter explains her motive, including unfamiliar direct and indirect requests',()=>{
  const met=travel(camp(),'Talk to Mara');
  for(const raw of ['Mara, what keeps you watching that tower?', 'Why are you staring at the watchtower?',
    'I ask her what she hopes to see at Starwatch.', 'Mara, what are you looking for at the old keep?',
    'I ask the hunter what keeps her watching the distant tower.', 'Mara, could you tell me what draws your eye to Starwatch?']){
    const reply=applyAction(met,raw);
    assert.match(reply.outcome,/Mara.*keep.*answer/i,raw);
    assert.equal(reply.intent.kind,'question');
    assert.equal(reply.event.speech[0].text,raw);
    assert.deepEqual(materialSnapshot(reply.state),materialSnapshot(met));
    assert.deepEqual(reply.state.memory.commitments,[]);
  }
  for(const raw of ['I ask Mara for a map.', 'Mara, could you spare a coil of rope for the road?',
    'What keeps you watching the tower? I light the signal.','Mara, what are you watching for at the bridge?',
    'What keeps you watching that tower while I take your map?'])assert.equal(answerConversation(met,raw),null,raw);
});

test('asking the bridge keeper for his price cannot pay or travel',()=>{
  const s=bridge();
  for(const raw of ['Gorren, how much are you asking to let me through?', 'What do you charge for passage?',
    'How much to cross the bridge?', 'Ask him what he wants to let us pass.',
    'How many crowns do you want to let me through?', 'What is your price?', 'What would you charge to let me pass?']){
    const reply=applyAction(s,raw);
    assert.match(reply.outcome,/three crowns.*story/i,raw);
    assert.equal(reply.intent.kind,'question');
    assert.deepEqual(reply.event.speech[0].audience,['ogre']);
    assert.deepEqual(materialSnapshot(reply.state),materialSnapshot(s));
    assert.equal(reply.executedSteps,0);
  }
  for(const raw of ['I give Gorren one crown toward the toll, then ask what I still owe.',
    'How much are you asking for my sword?', 'How much would I have left after paying the toll?',
    'Mara, how much are you asking for passage?', 'Gorren, how much do I owe Mara?',
    'I ask what I owe and hand him three coins.'])assert.equal(answerConversation(s,raw),null,raw);
});

test('failure, payment and waiver give distinct receipts and never infer credit from a claim',()=>{
  const blocked=travel(bridge(),'Pay one crown','I tell Gorren I paid you already.');
  assert.equal(blocked.gold,12);
  for(const raw of ['Did I pay one crown?', 'Did you take my coin?', 'Did that crown count?', 'Did I give him a crown?'])
    ask(blocked,raw,/no crown.*three crowns.*still due/i);
  for(const raw of ['What do I still owe?', 'How much do I owe you?', 'I ask what I still owe.'])
    ask(blocked,raw,/three crowns/i);
  ask(blocked,'How much have I paid so far?',/not a coin/i);
  const paid=travel(blocked,'Pay the toll');
  assert.equal(paid.gold,9);
  ask(paid,'Did I pay one crown?',/three crowns.*nothing left/i);
  ask(paid,'How much do I owe?',/nothing.*already paid/i);
  ask(paid,'Have I already paid?',/already paid three crowns/i);
  const waived=bridge();
  waived.flags.ogre='charmed';
  ask(waived,'Do I still owe you anything?',/story.*nothing/i);
});
