import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {personalQuestion} from '../meaning-personal.js';

function play(...actions){
  const s=actions.reduce((s,action)=>applyAction(s,action).state,newGame());
  return loadGame(s);
}
function check(s,text,id,...expected){
  const before=structuredClone(s);
  const answer=personalQuestion(s,text);
  assert.equal(answer?.id,id,text);
  assert.equal(answer.kind,'query');
  assert.deepEqual(answer.ops,[]);
  assert.equal(answer.command,undefined);
  for(const pattern of expected)assert.match(answer.answer,pattern);
  assert.deepEqual(s,before);
  for(const extra of [' Take the bowl.', ' What is in my pack?', ' Then head back.', ' Light it now.'])
    assert.equal(personalQuestion(s,text+extra),undefined,text+extra);
  for(const quoted of ['“'+text+'”',"'"+text+"'",'I tell Mara, "'+text+'"'])
    assert.equal(personalQuestion(s,quoted),undefined,quoted);
}

const camp=['go to Thornwood','go to camp','talk to Mara'];
const promise='I promise Mara I will light the signal at the tower.';
test('a gift dates a recalled promise only when both events and their order agree',()=>{
  const s=play(...camp,promise,'ask Mara for rope');
  const text='Hang on, before Mara gave us that rope, we made a promise. What was that again?';
  check(s,text,'recall_signal',/Mara/,/light the signal/i);
  check(s,'After I got the map I gave her my word. What was it?','recall_signal',/Mara/);
  assert.equal(personalQuestion(s,text.replace('before','after')),undefined);
  assert.equal(personalQuestion(play(...camp,promise),text),undefined);
  assert.equal(personalQuestion(s,text.replace('we made','she made')),undefined);
  assert.equal(personalQuestion(s,text.replace('What was that again','Does she have another rope')),undefined);
});
test('an unresolved decision cannot replace a completed reading',()=>{
  const tower=['go to Thornwood','go to the tower'];
  const s=play(...tower,'read the chart');
  const text='What did we discover from what we just read? We’re considering whether to light the lantern.';
  check(s,text,'fact_chart',/silver ring/i,/third moon/i);
  check(s,'What did I learn from that object I last read?','fact_chart',/third moon/i);
  assert.equal(personalQuestion(play(...tower),text),undefined);
  assert.equal(personalQuestion({...s,turn:s.turn+5},text),undefined);
  assert.equal(personalQuestion({...s,memory:{...s.memory,events:[]}},text),undefined);
  assert.equal(personalQuestion(s,text.replace('considering whether to','going to')),undefined);
  assert.equal(personalQuestion(s,text.replace('read?', 'read and send a signal?')),undefined);
  assert.equal(personalQuestion(s,text.replace('what we just read','the note I never read')),undefined);
});
test('a geographic question requires a held map and an attested gift',()=>{
  const s=play(...camp);
  const text='Let me see whether I have found my bearings. What sites did Mara draw on this map she handed us?';
  check(s,text,'fact_map',/Ashen Keep/,/Sunken Chapel/,/Starwatch Tower/);
  assert.equal(personalQuestion(play(...camp.slice(0,-1)),text),undefined);
  assert.equal(personalQuestion({...s,memory:{...s.memory,events:[]}},text),undefined);
  assert.equal(personalQuestion(s,text.replace('sites','directions')),undefined);
  assert.equal(personalQuestion(s,text.replace('Mara draw','Mara draw and show her the rope')),undefined);
});
test('a paired count reports two current balances and checks both subjects',()=>{
  const valley=['go to the valley','inspect the reeds'];
  const s=play(...valley,'take one crown','take the bowl');
  const text='Run a brief count. How many coins are sitting in the dish and how much is in our wallet? Report both separately.';
  check(s,text,'fact_bowl',/13 spendable crowns/,/two old crowns/i);
  check(play(...valley),'How much in my purse, and how many in the bowl?','fact_bowl',/12 spendable crowns/,/three old crowns/i);
  assert.equal(personalQuestion(play(valley[0]),text),undefined);
  assert.equal(personalQuestion(s,text.replace('our wallet','her wallet')),undefined);
  assert.equal(personalQuestion(s,text.replace('Report both separately','Transfer both to my purse')),undefined);
  assert.equal(personalQuestion(s,text.replace('and how much','and take one and how much')),undefined);
});
test('possessive follow-ups resolve only the matching recent acquisition',()=>{
  const chapel=['go to the valley','go to the chapel'];
  const s=play(...chapel,'take the silver moon charm');
  const text='The pendant I recently collected — do I still have it? Please don’t return it, just checking.';
  check(s,text,'fact_held_item',/silver moon charm/i);
  check(play('go to Thornwood','take the branch'),'This stick I found, is it still with me?','fact_held_item',/sturdy branch/i);
  assert.equal(personalQuestion(play(...chapel),text),undefined);
  assert.equal(personalQuestion({...s,turn:s.turn+5},text),undefined);
  assert.equal(personalQuestion(s,text.replace('pendant','branch')),undefined);
  assert.equal(personalQuestion(s,'Wait. '+text),undefined);
  assert.equal(personalQuestion(s,text.replace('don’t return it','put it back')),undefined);
  assert.equal(personalQuestion({...s,inventory:s.inventory.slice(0,-1)},text),undefined);
});
