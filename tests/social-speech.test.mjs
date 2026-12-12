import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {claimedDetail,displayToWitness,learnedRequest,localExchange} from '../social-options.js';
import {meaningTask,mayInterpret} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';

const play=(s,...commands)=>commands.reduce((state,text)=>loadGame(applyAction(state,text).state),s);
const camp=play(newGame(),'Go to Thornwood','Go to camp');
const met=play(camp,'Talk to Mara');
const equipped=play(met,'Ask Mara for rope');
const bridge=play(newGame(),'Go to the bridge');

const finds=play(newGame(),'Go to the valley','Inspect the reeds','Take two crowns','Take the bowl',
  'Go to the road','Go to Thornwood','Take the branch','Go to camp','Talk to Mara');
test('a visible detail identifies an older possession while displaying it keeps custody and contents',()=>{
  const supplied=play(finds,'Ask Mara for rope');
  const crossing=play(supplied,'Return to the forest','Go to the road','Go to the bridge');
  for(const [s,text,id,item] of [
    [finds,'Hunter, notice that final bit of money in there? I lift my discovery for her to see. Just looking, please.','show_bowl','clay_bowl'],
    [finds,'Mara, can you see that last old crown in there? I raise my find so she can see inside.','show_bowl','clay_bowl'],
    [finds,'I hold the one containing a single crown toward Mara.','show_bowl','clay_bowl'],
    [supplied,'“Notice that final bit of money inside?” I tilt it toward the cook.','show_bowl','clay_bowl'],
    [crossing,'Gorren, see the one old coin left inside? I lift my find up close so he can see inside.','show_bowl','clay_bowl'],
    [finds,'Mara, see that straight ash? I lift my find her way.','show_branch','sturdy_branch'],
    [supplied,'Mara, see those charcoal marks? I lift it her way.','show_map','charcoal_star_map'],
    [crossing,'Gorren, see that braided hemp? I lift my find for him to examine.','show_rope','hemp_rope']
  ]){
    assert.deepEqual(displayToWitness(s,text),[id],text);
    const menu=JSON.parse(meaningTask(s,text).messages[1].content);
    assert.deepEqual(Object.keys(menu.choices),[id],text);
    const r=resolveMeaning(s,text,[id]);
    assert.equal(r?.steps[0]?.item,'inventory.'+item,text);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.equal(r.state.gold,14);
    assert.equal(r.state.flags.crownsTaken,2);
    assert.equal(r.state.flags.bowlStudied,s.flags.bowlStudied);
    if(id==='show_bowl')assert.ok(r.state.flags[s.scene==='camp'?'maraSawBowl':'gorrenSawBowl']);
  }
});

test('a missing or conflicting detail cannot substitute a newer gift or pocket a crown',()=>{
  const empty=play(finds,'Take one coin from the bowl');
  assert.equal(empty.flags.crownsTaken,3);
  const gesture='Hunter, see the last coin in there? I lift my find so she can see inside.';
  for(const [s,text] of [
    [empty,gesture],[met,gesture],
    [finds,'Mara, see those two coins in here? I raise my find so she can see inside.'],
    [finds,'I hold the one with three crowns inside up for her to see.'],
    [finds,'Hunter, see the last bit of money in there? I lift my map so she can see inside.'],
    [finds,'Hunter, see the last coin in my purse? I angle my find her way.'],
    [finds,'Gorren, see the final coin in there? I show her my find.'],
    [finds,'Hunter, see the coin in there? I lift my find so he can see inside.'],
    [finds,gesture+' I give her the coin.'],
    [finds,'Mara, see that coiled hemp? I lift my find her way.'],
    [finds,'Mara, see the straight ash? I hold my map toward the cook.']
  ]){
    assert.ok(claimedDetail(text),text);
    assert.equal(displayToWitness(s,text),null,text);
    assert.equal(meaningTask(s,text),null,text);
    for(const id of ['show_map','show_bowl','pocket_1'])assert.equal(resolveMeaning(s,text,[id]),null,text);
  }
});

function checkRequest(s,text,expected=null){
  const before=structuredClone(s);
  for(const id of ['meet_mara','request_rope','rope_limit','ask_rope','request_map',undefined]){
    assert.equal(learnedRequest(s,text,id),id===expected?id:null,text+' ('+id+')');
  }
  assert.deepEqual(s,before);
}
test('uncertainty about local knowledge can precede a deliberate first conversation',()=>{
  for(const text of [
    'Perhaps the hunter knows this area. We’ll introduce ourselves and ask her about the nearby paths.',
    'Mara may know the local roads. I greet the cook and ask for directions.',
    'The woman might know her way around the valley. Could you point out the local landmarks?',
    'We introduce ourselves to the woman by the fire, then ask her to describe the lay of the land.',
    'Maybe she knows her way round here. I introduce myself and ask the cook about these parts.',
    'Mara, will you tell me about these parts?'
  ]){
    checkRequest(camp,text,'meet_mara');
    for(const s of [met,equipped,bridge])checkRequest(s,text);
  }
  for(const text of [
    'Perhaps the hunter knows the area.', 'Maybe I introduce myself and ask her for directions.',
    'Mara might know the roads. I could ask her about the local landmarks.',
    'The hunter may know the area. I introduced myself and asked her for directions.',
    'I heard she knows the area. I introduce myself and ask her about the roads.',
    'I greet the cook and ask the guard for directions.', 'I introduce myself to Gorren and ask her about the roads.',
    'I introduce myself and ask her about the local landmarks and the toll.',
    'Maybe she knows the area. I show her my branch and ask her for directions.',
    'I ask the hunter to point out the roads. Then I leave.', 'I ask her for directions but no map.'
  ])checkRequest(camp,text);
});

test('a time clause can qualify a present request for a loan without authorizing a departure',()=>{
  for(const text of [
    'Before we set off, could we borrow a coil of hemp from the woman we just met?',
    'May I get some rope off the hunter before we part ways?',
    'Before leaving, could I get a coil of rope from our recent acquaintance here for the climb?',
    'Before I go, can I get some cord off of you?',
    'Could you please lend us a length of rope for our journey before we head out?'
  ]){
    checkRequest(met,text,'request_rope');
    checkRequest(equipped,text,'rope_limit');
    checkRequest(bridge,text);
  }
  checkRequest(camp,'Before I go, could I get a rope from my new acquaintance?');
  for(const text of [
    'Before I leave, I wonder if she could lend me a rope.',
    'Before I go, does she have any rope?', 'Before I go, can I get some rope off the guard?',
    'Before we part, could you hand our guide the rope?', 'If I leave, could I get rope from her?',
    'I leave camp and ask her for rope.', 'I ask her for rope and leave.',
    'Before we go, can you lend me some rope? We leave now.',
    'Before I pay, could I get a length of rope?', 'Before we go, I promise to help and ask her for rope.',
    'Before I head out, can I get some rope and a map from Mara?'
  ])for(const s of [camp,met,equipped])checkRequest(s,text);
});

test('a ranked request accounts for the listener and the purpose without authorizing travel',()=>{
  for(const text of [
    'We explain to our acquaintance that we’ve got a rough journey ahead of us. Would the hunter lend us a coil for that?',
    'I tell the hunter I have an uphill trek coming up and ask her for a length of cord.',
    'I tell the cook about my upcoming trip. Could she give me a coil for it?',
    'I mention to the woman I just met that I face a tricky descent. Could she equip me with some rope for it?',
    'We’re planning a long trip. Could I borrow a rope for it?',
    'I ask the cook if she could spare me a rope.',
    'Mara, can you lend me a length of line?'
  ]){
    checkRequest(met,text,'request_rope');
    checkRequest(equipped,text,'rope_limit');
    checkRequest(bridge,text);
  }
  checkRequest(camp,'I tell my acquaintance I have a long journey ahead. Can she lend me a rope?');
  checkRequest(camp,'Could you lend me a rope?','rope_limit');
  checkRequest(camp,'Hello, Mara! Could you lend me a rope?');
  const second='I tell Mara I have a descent before me. Could she spare me one more coil?';
  checkRequest(equipped,second,'rope_limit');
  checkRequest(met,second);
});

test('a present request does not record testimony, make promises or start the journey',()=>{
  const arrived=play(newGame(),'Go to Thornwood','Take the branch','Go to camp');
  for(const [s,text,id,item] of [
    [arrived,'Perhaps the hunter knows this area. We’ll introduce ourselves and ask her about the nearby paths.','meet_mara','Charcoal star map'],
    [met,'I tell the woman I just met that I face a tricky descent. Could she equip me with some rope for it?','request_rope','Hemp rope'],
    [met,'Before leaving, could I get a coil of rope from our recent acquaintance here for the climb?','request_rope','Hemp rope']
  ]){
    assert.ok(mayInterpret(s,text,applyAction(s,text)),text);
    const menu=JSON.parse(meaningTask(s,text).messages[1].content);
    assert.deepEqual(Object.keys(menu.choices),[id],text);
    const r=resolveMeaning(s,text,[id]);
    assert.equal(r?.resolvedAction,id==='meet_mara'?'talk camp.mara':'request camp.mara',text);
    assert.deepEqual(r.state.inventory,[...s.inventory,item]);
    assert.equal(r.state.gold,s.gold);
    assert.equal(r.state.scene,s.scene);
    assert.deepEqual(r.state.memory.commitments,s.memory.commitments);
    assert.deepEqual(r.state.memory.testimony,s.memory.testimony);
    assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
  }
});

test('a proposed meeting needs a first encounter and a deliberate conversation',()=>{
  for(const text of [
    'Could we have a word with the woman by the pot?',
    'I am new here. Could I have a chat with you, Mara?',
    'Would you sketch us a rough map of these parts?',
    'I introduce myself to the cook.',
  ]){
    checkRequest(camp,text,'meet_mara');
    for(const s of [met,equipped,bridge])checkRequest(s,text);
  }
  for(const text of [
    'The hunter is having a chat.', 'I am new here.', 'I notice the hunter.', 'Is she alone?',
    'I might introduce myself to her.', 'I ask who Mara is.', 'Hello there!', 'Could we speak to the guard?',
    'Mara, would you talk with Gorren?', 'Mara, could we talk and then I head out?',
    'How could I ask her to draw a map?', 'I tell her about my trip.', 'I greet Mara and ask her for rope.'
  ])checkRequest(camp,text);
});

test('even a confident request label cannot turn stock, reports, history or extra acts into a loan',()=>{
  for(const text of [
    'Mara has spare rope.', 'Does she still have a spare coil?', 'I ask the hunter whether she has cord.',
    'I tell the cook I have a trek ahead. Is there any rope?', 'Do you know who could lend us some rope?',
    'She could lend me a length of cord.', 'Could she have lent me a rope?', 'Did I ask Mara for a rope?',
    'I told Mara I had a trip ahead. Would she lend me a rope?', 'I think she might spare some rope.',
    'Mara asks, “Can you spare me a coil?”', '‘Could I borrow a rope?’ I read from the map.',
    'We ask the guard to lend us rope.', 'I tell him I have a journey ahead. Could she spare a coil?',
    'Could Mara lend him some rope?', 'I tell my friend I have a trip ahead. Will she lend me some cord?',
    'Suppose we need rope. Could Mara spare some?', 'If I were to ask her for rope, could she give me some?',
    'I tell her I heard a story. Would she give me a length of cord?', 'I promise to help. Can I have a rope?',
    'I begin the ascent. Could she spare some rope?', 'Can you give me a rope? I hold up the map.',
    'I start a climb and ask her for a rope.', 'Could she spare me a rope for it and a map?',
    'I tell her I have a hard climb ahead. Would she give me a rope for it? Then I leave.'
  ])for(const s of [camp,met,equipped])checkRequest(s,text);
});

function exchange(s,text,id){
  const before=structuredClone(s);
  assert.equal(localExchange(s,text),id,text);
  assert.ok(mayInterpret(s,text,applyAction(s,text)),text);
  const menu=JSON.parse(meaningTask(s,text).messages[1].content);
  assert.deepEqual(Object.keys(menu.choices),[id],text);
  const r=resolveMeaning(s,text,[id]);
  assert.ok(r,text);
  assert.deepEqual(s,before);
  assert.deepEqual(r.state.memory.commitments,s.memory.commitments);
  assert.deepEqual(r.state.memory.testimony,s.memory.testimony);
  assert.equal(r.state.scene,s.scene);
  assert.equal(r.state.gold,s.gold);
  assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
  return r;
}

test('a spoken request to draw the surroundings opens the first conversation',()=>{
  for(const text of [
    '“Morning, hunter! I’m a bit lost. Would you draw us a rough map of the valley?”',
    '“Hi there. We’re new here. Can you map out these parts?”',
    'I ask the woman by the pot, “Could you please sketch the local roads for me?”'
  ]){
    const r=exchange(camp,text,'meet_mara');
    assert.equal(r.resolvedAction,'talk camp.mara');
    assert.deepEqual(r.state.inventory,[...camp.inventory,'Charcoal star map']);
    assert.equal(localExchange(r.state,text),null);
    assert.equal(localExchange(bridge,text),null);
  }
  for(const text of [
    '“Gorren, would you draw us a map?”', '“Would you sketch me a map?” Mara asks.',
    '“Suppose I were lost. Would you draw me a map?”', '“I heard a rumour. Will you outline the area?”',
    '“Could you draw me a map and give me a rope?”', '“Hi! I promise to help. Could you draw a map?”',
    '“Could you sketch us the cook?”', 'I read “Could you draw me a map?”'
  ]){
    assert.equal(localExchange(camp,text),null,text);
    for(const id of ['meet_mara','request_map'])assert.equal(resolveMeaning(camp,text,[id]),null,text);
  }
});

test('a purpose describes a requested supply without ordering travel or altering a promise',()=>{
  const sworn=play(met,'I promise Mara I will light the signal at the tower.');
  assert.ok(sworn.memory.commitments.length);
  for(const text of [
    'I ask the hunter, “Would you lend us a coil of hemp for our climb uphill?”',
    '“Hey, cook! Could I get a length of cord for the journey ahead?”',
    '“Could you spare me a line?” I ask Mara.'
  ]){
    const r=exchange(sworn,text,'request_rope');
    assert.equal(r.resolvedAction,'request camp.mara');
    assert.deepEqual(r.state.inventory,[...sworn.inventory,'Hemp rope']);
    assert.equal(localExchange(bridge,text),null);
    for(const s of [camp,r.state]){
      const refusal=exchange(s,text,'rope_limit');
      assert.deepEqual(refusal.state.inventory,s.inventory);
      assert.deepEqual(refusal.steps,[]);
    }
  }
  for(const text of [
    '“Could you give her a length of twine?”', '“Would she lend me a length of rope?”',
    '“Could you ask Mara to lend me a rope?”', '“Do you think the cook could lend me some rope?”',
    '“Could you spare a rope for my climb and point out the route?”', '“Could you spare a coil?” she asks.',
    '“Mara, I heard you have rope. Can you give me a length of line?”',
    '“Can you lend me some twine?” I hand her two coins.', '“If we head out, could I get some cord?”',
    '“I could ask Mara to lend me some rope.”'
  ]){
    assert.equal(localExchange(sworn,text),null,text);
    assert.equal(resolveMeaning(sworn,text,['request_rope']),null,text);
  }
  for(const text of ['“Can you spare me a rope? Thank you!”','“Mara could you lend me a rope for the climb up and down?”'])
    assert.deepEqual(resolveMeaning(sworn,text,['request_rope'])?.state.inventory,[...sworn.inventory,'Hemp rope'],text);
});

test('an abbreviated repeat question needs a recent gift and leaves any further question intact',()=>{
  const later=play(equipped,'Inspect my map');
  for(const text of [
    '“Any possibility of an extra piece, hunter?”', 'I ask the cook, “Is there any chance of another length?”'
  ]){
    const r=exchange(equipped,text,'rope_limit');
    assert.match(r.outcome,/only coil/i);
    assert.deepEqual(r.steps,[]);
    assert.deepEqual(r.state.inventory,equipped.inventory);
    for(const s of [met,later,bridge])assert.equal(localExchange(s,text),null,text);
    assert.equal(localExchange(equipped,text+' I count what is in my bag.'),null);
    assert.equal(localExchange(equipped,text+' Then I leave.'),null);
  }
  assert.equal(localExchange(later,'“Any chance of another line?”'),'rope_limit');
  assert.equal(localExchange(equipped,'“Any chance of a second bowl, Mara?”'),null);
});

test('a vague journey reference needs a named object actually picked up along the way',()=>{
  const here=play(newGame(),'Go to Thornwood','Take the branch','Go to camp','Talk to Mara');
  for(const text of [
    '“See what we picked up on our walk here!” We raise the dry bough for her to inspect, keeping a firm grip.',
    '“Check out my find on the way over.” I turn my fallen stick toward the hunter. Nothing changes hands.'
  ]){
    const r=exchange(here,text,'show_branch');
    assert.equal(r.steps[0].item,'inventory.sturdy_branch');
    assert.deepEqual(r.state.inventory,here.inventory);
    assert.equal(localExchange(met,text),null);
    const unproven=structuredClone(here);
    unproven.memory.events=unproven.memory.events.filter(e=>e.scene!=='forest');
    assert.equal(localExchange(unproven,text),null);
  }
  for(const text of [
    '“See what I found on the way here.” I raise my map for her to see.',
    '“See what I found on the way here.” I let her inspect it.',
    '“See what I found in the reeds!” I show her my fallen branch.',
    '“Take a peek!” I hold the stick out for him to see.',
    '“See what I got on my walk back!” I hold out my branch for her to see and let her take it.'
  ]){
    assert.equal(localExchange(here,text),null,text);
    for(const id of ['show_branch','show_map'])assert.equal(resolveMeaning(here,text,[id]),null,text);
  }
});

test('a spoken confirmation cannot override the last handover, recipient or custody',()=>{
  const later=play(equipped,'Inspect my map');
  for(const text of [
    "I turn the rope the hunter just lent us her way. 'Is that the one?' It stays with us.",
    'I raise what you just gave me for the cook to examine. “That one, yes?” I keep it.',
    'I tilt my cord you just handed me her way. “Is this it?” It’s staying with me.'
  ]){
    const r=exchange(equipped,text,'show_rope');
    assert.equal(r.steps[0].item,'inventory.hemp_rope');
    assert.deepEqual(r.state.inventory,equipped.inventory);
    assert.equal(localExchange(later,text),null);
  }
  for(const text of [
    'I show her the map she just gave me. “Is this the one?” I keep it.',
    'I show her my rope. “This?” I hand it to her.',
    'I show her the cord Gorren just gave me. “Is this it?” I keep it.',
    'I tell her “This?” It remains mine.', 'I lift the rope for Mara to see. “What is it worth?” It stays with me.',
    'I show the rope to the guard. “This?” I keep it.', 'I might hold the rope for her to see. “This?” I hold onto it.'
  ]){
    assert.equal(localExchange(equipped,text),null,text);
    for(const id of ['show_rope','show_map'])assert.equal(resolveMeaning(equipped,text,[id]),null,text);
  }
});
