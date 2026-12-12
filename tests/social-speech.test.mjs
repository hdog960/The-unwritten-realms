import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {localExchange} from '../social-options.js';
import {meaningTask,mayInterpret} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';

const play=(s,...commands)=>commands.reduce((state,text)=>loadGame(applyAction(state,text).state),s);
const camp=play(newGame(),'Go to Thornwood','Go to camp');
const met=play(camp,'Talk to Mara');
const equipped=play(met,'Ask Mara for rope');
const bridge=play(newGame(),'Go to the bridge');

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
