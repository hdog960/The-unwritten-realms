import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,newGame} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {socialOptions} from '../social-options.js';
import {conversationChoices} from '../meaning-conversation.js';

const play=(s,...lines)=>lines.reduce((state,line)=>applyAction(state,line).state,s);
const camp=play(newGame(),'Go to Thornwood','Go to camp');
const met=play(camp,'Introduce myself to Mara');
const bridge=play(newGame(),'Go to the bridge');
const menu=(s,line)=>socialOptions(s,getSceneAffordances(s).entities,line);

function check(s,line,id){
  const before=structuredClone(s);
  const options=menu(s,line);
  const result=conversationChoices(s,line,options);
  assert.deepEqual(s,before);
  if(!id)return assert.equal(result,null,line);
  assert.deepEqual(result?.map(o=>o.id),[id],line);
  const [reply]=result;
  assert.equal(reply,options.find(o=>o.id===id));
  assert.equal(reply.kind,'query');
  assert.ok(reply.answer&&!reply.command);
  assert.deepEqual(reply.ops,[]);
}

test('a listener supplies context for informal price and alternative questions',()=>{
  for(const line of [
    'Hey big guy, what’s the going rate here?',
    'I ask the keeper what else he takes besides silver coins.',
    'Could I get past you without opening my purse?',
    'Is there another way, keeper?',
    'Any other way onto your good side, Gorren?',
    'Ogre, what would it take to reach the far side?'
  ])check(bridge,line,'ask_toll');
});

test('distinguish a route to the tower, the local news and a drawing',()=>{
  for(const [line,id] of [
    ['Hunter, which trail brings us to the beacon?','ask_starwatch'],
    ['I ask the cook about the latest around here.','ask_bells'],
    ['Mara, heard any word from Starwatch?','ask_watch'],
    ['What did you sketch on that parchment, Mara?','ask_map'],
    ['Mara, what have you drawn?','ask_map'],
    ['How’s tricks, Mara?','greet_mara']
  ])check(camp,line,id);
});

test('stock checks use the live reply even after receiving a coil',()=>{
  const equipped=play(met,'Ask Mara for rope');
  assert.ok(equipped.flags.ropeGiven);
  for(const state of [camp,met,equipped]){
    check(state,'Hey Mara, got any climbing line tucked away?','ask_rope');
    check(state,'I ask her whether she keeps any cord in her pack.','ask_rope');
    for(const line of ['Mara, could you lend me your rope?', 'Got a coil for me, Mara?',
      'I ask her if she has any rope to spare.','Mara, can I have that coil?'])check(state,line);
  }
});

test('leave active requests, reported speech, methods and remote listeners alone',()=>{
  for(const line of [
    'Mara, could you draw me a map?', 'I tell her what happened at the keep.',
    'I ask Mara for directions.', 'Mara, which trail goes to the tower? Then I leave.',
    'Mara, I promise to light the beacon.', 'Mara, do you have rope and can I borrow it?',
    'Mara, heard any news about the river?', 'Mara, what was that noise I heard?', 'What did you draw that with, Mara?',
    'I ask Gorren what happened here.', 'What news around here?', 'Mara said "Any news?"'
  ])check(camp,line);
  for(const line of [
    'Gorren, I gave you the fare.', 'Gorren, how much is the fare if I pledge a favor?', 'I promise Gorren to pay the toll.',
    'I tell the keeper a tale about a toll collector.', 'Gorren, here’s my fare in words.',
    'Gorren, can I get past with my map instead?', 'I ask the guard to waive the fee.',
    'Gorren, how much to cross after I repair the peg?', 'Gorren, can I pay the fee now?',
    'Gorren, would you accept a gemstone instead of money?', 'How much did you already take?', 'Mara, what’s the going rate?', 'What’s the going rate?'
  ])check(bridge,line);
});

test('a toll inquiry needs an available reply and an uncommitted crossing',()=>{
  const line='Gorren, what’s the going rate?';
  for(const state of [play(bridge,'Pay the toll'),play(bridge,'I promise Gorren to pay the toll')])check(state,line);
  assert.equal(conversationChoices(bridge,line,socialOptions(bridge,[],line)),null);
  assert.equal(conversationChoices(bridge,line,menu(bridge,line).filter(o=>o.id!=='ask_toll')),null);
  assert.equal(conversationChoices(newGame(),line,menu(bridge,line)),null);
});
