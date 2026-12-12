import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,newGame,loadGame} from '../game.js';
import {MAX_REQUEST,objective,pledged} from '../campaign.js';
import {speechCandidates} from '../meaning-speaker.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {getSceneAffordances} from '../world-affordances.js';
import {socialOptions} from '../social-options.js';

const play=(s,...lines)=>lines.reduce((s,line)=>loadGame(applyAction(s,line).state),s);
const camp=play(newGame(),'Go to Thornwood','Go to camp');
const met=play(camp,'Talk to Mara');
const bridge=play(newGame(),'Go to the bridge');

function deliver(s,raw,id){
  const original=structuredClone(s);
  const options=speechCandidates(s,raw);
  assert.deepEqual(options?.map(o=>o.id),[id],raw);
  if(id!=='pledge_signal'){
    const local=socialOptions(s,getSceneAffordances(s).entities,raw);
    assert.deepEqual(options[0],local.find(o=>o.id===id));
  }
  const turn=resolveMeaning(s,raw,[id]);
  assert.ok(turn,raw);
  assert.deepEqual(s,original);
  const saved=loadGame(JSON.stringify(turn.state));
  assert.equal(saved.turn,s.turn+1);
  assert.equal(saved.gold,s.gold);
  assert.equal(saved.scene,s.scene);
  if(id==='pledge_signal')assert.deepEqual(saved.memory.testimony.map(t=>t.text),[raw]);
  else assert.deepEqual(saved.memory.testimony,s.memory.testimony);
  return {turn,saved};
}

test('a question about the cost of passage spends nothing and never crosses',()=>{
  for(const raw of [
    "I give the keeper a polite nod. 'What do you charge a traveller today?' My wallet stays shut.",
    "My purse remains buttoned. 'What would you charge a pedestrian these days?' I ask Gorren.",
    '“How much to cross the bridge, sir?” I bow to him.',
    'I ask the guard, “What would it cost me to get across?” Just checking.',
    "'What's the going rate for passage?' we ask the ogre."
  ]){
    const {turn,saved}=deliver(bridge,raw,'ask_toll');
    assert.match(turn.outcome,/three crowns/i);
    assert.deepEqual(turn.steps,[]);
    assert.deepEqual(saved.flags,bridge.flags);
    assert.deepEqual(saved.inventory,bridge.inventory);
    assert.equal(resolveMeaning(bridge,raw,['pay_here']),null);
    for(const unavailable of [camp,play(bridge,'Pay the toll'),play(bridge,'I promise Gorren to pay the toll')])
      assert.equal(speechCandidates(unavailable,raw),undefined,raw);
  }
});

test('a newcomer and a request for orientation can make one first meeting',()=>{
  for(const raw of [
    "'Evening, I'm new to these parts. Can you give me the lay of the land?' I say to the woman at the pot.",
    'I say to the cook, “Good evening! I’m new here. Could you give me some local advice?”',
    '“Hello, Mara! I’m new to these parts. Can you give me the lay of the land?”',
    '"We’re new around here. Can you show us local landmarks?" we ask the woman by the fire.',
    "'Hello, I'm new around here!' I offer the hunter a nod."
  ]){
    const {turn,saved}=deliver(camp,raw,'meet_mara');
    assert.deepEqual(turn.steps.map(step=>step.capability),['talk']);
    assert.deepEqual(saved.inventory,[...camp.inventory,'Charcoal star map']);
    assert.ok(saved.flags.campMet&&saved.flags.hunterMap);
    assert.deepEqual(saved.memory.commitments,[]);
    assert.equal(speechCandidates(saved,raw),undefined);
    assert.equal(speechCandidates(bridge,raw),undefined);
  }
});

const tag='I give Mara my word, looking her in the eye.';
const outcome="That beacon at the tower will be burning, and I'll be the one to see to it.";
const promise=tag+" '"+outcome+"'";
test('the full original oath survives saving and resolves only when lit',()=>{
  for(const raw of [promise,
    '“The tower lantern will shine. We’ll see to it,” we give the hunter our word, meeting her gaze.',
    '“The beacon will shine, and I’ll see to it,” I give her my word.',
    'I pledge to the cook, looking her straight in the eye. “I’ll send the signal.”',
    '“I swear to light the signal,” I tell Mara.'
  ]){
    const {turn,saved}=deliver(met,raw,'pledge_signal');
    assert.deepEqual(turn.steps,[]);
    assert.deepEqual(saved.flags,met.flags);
    assert.deepEqual(saved.inventory,met.inventory);
    const [note]=saved.memory.commitments;
    assert.equal(saved.memory.commitments.length,1);
    assert.equal(note.text,raw);
    const [speech]=saved.memory.events.at(-1).speech;
    assert.equal(raw.slice(speech.start,speech.end),raw);
    assert.deepEqual(note.audience,['mara']);
    assert.equal(objective(note),'signal');
    assert.equal(objective({...note,audience:['ogre']}),null);
    assert.ok(pledged(saved,'signal'));
    assert.equal(speechCandidates(saved,raw),undefined);
    const lit=play(saved,'Return to forest','Go to tower','Light the lantern');
    assert.ok(pledged(lit,'signal','fulfilled'));
  }
});

test('an uncertain, reported or disowned statement cannot bind the player',()=>{
  for(const raw of [
    promise.replace('give','gave'),promise.replace('give','might give'),promise.replace('Mara','Gorren'),
    promise.replace('her in','him in'),promise.replace('it.','it?'),promise.replace('it.','it if she helps.'),
    promise.replace('will be','might be'),promise.replace('will be','will not be'),
    promise.replace("I'll","she'll"),promise.replace("I'll","I won't"),promise.replace("I'll","I'd"),
    promise.replace('see to it','listen for the bell'),promise.replace('beacon at the tower','campfire'),
    promise.replace(outcome,'She will see the beacon burn.'),promise.replace(outcome,'Mara will light the lamp.'),
    promise.replace(outcome,'Gorren, I promise to light the beacon.'),promise.replace(outcome,'Will the tower lantern shine?'),
    'I tell Mara, “The tower lantern will shine and I’ll see to it.”',
    '“I promise to light the beacon,” she says to Mara.', 'I heard her say “I swear to light the signal.”',
    'I give her my word, meeting her gaze. “I’ll light the beacon.” Then I go to the tower.',
    '“I will light the signal,” I gave the hunter my word, meeting her gaze.',
    '“I will light the signal,” I give Gorren my word, meeting her gaze.'
  ]){
    assert.equal(speechCandidates(met,raw),undefined,raw);
    assert.equal(objective({text:raw,audience:['mara']}),null,raw);
    assert.equal(resolveMeaning(met,raw,['pledge_signal']),null,raw);
  }
});

test('the reader accounts for the whole question, its recipient and both quote boundaries',()=>{
  for(const raw of [
    '“How much for passage?” I asked the guard.', '“How much?” Gorren asks.',
    'I nod to Mara. “How much to cross?”', '“Mara, how much?” I ask him.',
    '“How much would you charge for rope?” I ask Gorren.', '“How much?” I give him three crowns.',
    'I bow to the guard. “How much to cross?” Go to the keep.', 'I ask him, “What’s the price if I help?”',
    'I give her a nod. “Could you give me this place?”', 'I tell Mara “Could you give me directions and some rope?”',
    'I ask her, "Can you give me the lay of the land? No map."',
    '“I introduce myself to Mara. Can you show me some local landmarks?” I ask the hunter.',
    'The hunter says “I’m new here. Could you give me directions?”',
    '“Hello, I’m new here!” I say to the guard.', '“Could you give me some local advice?” I asked her.',
    '“What would you charge?” “Just asking.”', '“How much to cross?” I ask him. “Stay here.”',
    'I ask the guard, “How much?"', "I tell the cook, 'I swear to light the beacon.’",
    'I ask him, "How much?"'+' '.repeat(MAX_REQUEST),123,null
  ])for(const s of [bridge,camp,met])assert.equal(speechCandidates(s,raw),undefined,String(raw));
});
