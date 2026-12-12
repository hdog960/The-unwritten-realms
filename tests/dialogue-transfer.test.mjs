import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,newGame,loadGame} from '../game.js';
import {materialSnapshot} from '../world-memory.js';
import {npcRequest,answerConversation} from '../conversation.js';

const play=(s,...turns)=>turns.reduce((prior,text)=>loadGame(JSON.stringify(applyAction(prior,text).state)),s);
const camp=()=>play(newGame(),'Enter the forest','Follow the smoke');
function question(s,text,expected){
  const r=applyAction(s,text);
  assert.match(r.outcome,expected,text);
  assert.equal(r.executedSteps,0,text);
  assert.equal(r.intent.kind,'question',text);
  assert.equal(r.event.speech[0].text,text);
  assert.deepEqual(materialSnapshot(r.state),materialSnapshot(s));
  assert.deepEqual(r.state.memory.commitments,s.memory.commitments);
  assert.deepEqual(r.state.memory.testimony,s.memory.testimony);
  return loadGame(JSON.stringify({...r.state,history:[]}));
}

test('an alternative, a price quote and a balance inquiry never settle the toll',()=>{
  const s=play(newGame(),'Approach the bridge');
  for(const text of ['What’s the damage, Gorren?', 'I ask him what his price is.', 'Would two coins be enough?', 'How much to get over this bridge?'])
    question(s,text,/three crowns.*story/i);
  const offer=question(s,'Gorren, would you accept a tale instead of coins?',/story.*crowns/i);
  question(offer,'How much?',/three crowns/i);
  const open=play(s,'I promise Gorren to pay the toll');
  question(open,'I ask him if I still owe him anything.',/three crowns/i);
  question(play(open,'Pay the toll'),'Are we square now?',/nothing.*paid/i);
});

test('directions, motives and witnessed items survive a save without transferring gear',()=>{
  const s=play(newGame(),'Follow the bell','Inspect the reeds','Take the bowl','Return to the road','Enter the forest','Follow the smoke');
  const shown='I ask Mara what she thinks of the bowl I showed her earlier.';
  assert.equal(answerConversation(s,shown),null);
  const met=play(s,'Show Mara the bowl','Return to the forest','Follow the smoke');
  const motive=question(met,'Mara, why do you care about the tower?',/keep.*answer/i);
  question(motive,'Which way to Starwatch?',/tracks.*lantern/i);
  const bowl=question(motive,shown,/branch.*reeds/i);
  question(bowl,'Where exactly?',/reeds.*altar/i);
});

test('explicit requests use the map, rope and witness rules with the original source',()=>{
  const initial=camp();
  question(initial,'Mara, do you have any rope I can borrow?',/hemp rope/i);
  question(initial,'I ask her whether she might have a map.',/charcoal map/i);
  const map=applyAction(initial,'Mara, could I get a copy of your map?');
  assert.equal(map.resolvedAction,'talk camp.mara');
  assert.ok(map.state.flags.hunterMap);
  const rope=applyAction(map.state,'I ask her to lend me some rope.');
  assert.equal(rope.steps[0].source,rope.action);
  assert.equal(rope.resolvedAction,'request camp.mara');
  const again=play(rope.state,'Could I borrow some rope, Mara?','Mara, mark my map.');
  assert.equal(again.inventory.filter(x=>x==='Hemp rope').length,1);
  assert.equal(again.flags.maraVouched,false);
  const earned=play(again,'I promise Mara to light the signal lantern','Return to the forest','Follow the tracks to the tower','Light the signal lantern','Return to the forest','Follow the smoke');
  assert.ok(play(earned,'I ask Mara to put her mark on my map.').flags.maraVouched);
  for(const text of ['Mara, do you have a rope?', 'I ask her whether she could spare a map.', 'Gorren, spare a rope.',
    'Mara, show me your map.', 'Mara, lend me a rope and a map.', 'If I ask her for a rope.', 'Mara, don’t sign my map.'])
    assert.equal(npcRequest(earned,text),null,text);
});
