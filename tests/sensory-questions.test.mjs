import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame,needsActionInterpretation} from '../game.js';
import {resolveFieldObservation} from '../field-observation.js';
import {resolveSensoryEvidence,observedFacts} from '../sensory-evidence.js';
import {getSceneAffordances} from '../world-affordances.js';

const entities=s=>getSceneAffordances(s).entities;
const visit=(...actions)=>actions.reduce((s,input)=>applyAction(s,input).state,newGame());
function play(s,input){
  const before=structuredClone(s);
  const r=applyAction(s,input);
  assert.deepEqual(s,before);
  assert.equal(needsActionInterpretation(r,{pcConnected:true}),false,input);
  assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
  assert.equal(r.state.history.at(-2).text,input);
  assert.equal(r.state.turn,s.turn+1);
  for(const key of ['scene','gold','hp','inventory'])assert.deepEqual(r.state[key],s[key]);
  if(!r.steps.length){
    assert.deepEqual(r.state.flags,s.flags);
    assert.deepEqual(r.state.memory,s.memory);
  }
  return r;
}

test('a listener can stay facing forward until explicitly turning to identify a noise',()=>{
  for(const input of ['I freeze in place and listen behind me without turning.',
    'Without turning around, I listen hard over my shoulder.',
    'I only listen to the snap. I don’t look back.']){
    const r=play(newGame(),input);
    assert.equal(r.resolvedAction,'listen crossroads.noise');
    assert.match(r.outcome,/footsteps|snap/);
    assert.doesNotMatch(r.outcome,/deer|antler/);
    assert.equal(r.state.flags.noiseInvestigated,false);
  }
  for(const input of ['Who made that racket? I wheel around to take a closer look.',
    'What was that? I turn to have a look at whoever snapped that branch.',
    'I pivot to get a better look at the source of the crack.']){
    const r=play(newGame(),input);
    assert.equal(r.resolvedAction,'observe crossroads.noise');
    assert.match(r.outcome,/deer.*bounds away/);
    assert.equal(r.state.flags.noiseInvestigated,true);
    assert.match(play(r.state,input).outcome,/long gone/);
  }
});

test('a place question about marks needs both the sighting and the correct referent',()=>{
  const road=newGame(),after=visit('Look behind me');
  after.history=[];
  for(const input of ['Can I make out any tracks where the deer stood?',
    'Where it stood, are there prints on the road?']){
    assert.equal(resolveSensoryEvidence(road,input,entities(road)),null);
    const r=play(after,input);
    assert.equal(r.resolvedAction,'ask crossroads.road');
    assert.match(r.outcome,/split hoofprints/i);
    assert.doesNotMatch(r.outcome,/boot|steps out/);
  }
  const other=visit('Look behind me','Inspect the trees');
  assert.notEqual(other.flags.focusId,'crossroads.noise');
  assert.equal(resolveSensoryEvidence(other,'Where it stood, are there prints on the road?',entities(other)),null);
});

test('a question can share a look and its posture, with the same evidence after reload',()=>{
  const woods=visit('Enter forest');
  for(const [input,low] of [
    ['I crouch to examine the tracks. Do they seem recent?',true],
    ['I squat down to study those boot marks and check how fresh they look.',true],
    ['I drop to one knee for a better look at those boot prints. Are they old?',true],
    ['I study the boot prints to see how old they are.',false]
  ]){
    const r=play(woods,input);
    assert.deepEqual(r.steps.map(step=>step.capability),low?['crouch','observe']:['observe']);
    assert.equal(r.state.flags.posture,low?'crouched':'standing');
    assert.equal(r.state.flags.focusId,'forest.tracks');
    assert.match(r.outcome,/heels.*recent/);
    assert.doesNotMatch(r.outcome,/minutes|hours|Mara|Gorren/);
    const saved=loadGame(JSON.stringify(r.state));
    saved.history=[];
    assert.deepEqual(observedFacts(saved,entities(saved)).map(row=>row.id),['witness.tracks']);
    assert.match(play(saved,'How old are they?').outcome,/recent/);
  }
});

test('smelling supper respects availability and leaves the stew intact',()=>{
  const camp=visit('Enter forest','Go to camp'),empty=applyAction(camp,'Eat the stew').state;
  for(const input of ['I bend over to catch a whiff of the soup.',
    'I take a deep sniff of what’s simmering in that pot.', 'I lean closer for a sniff of dinner.']){
    const r=play(camp,input);
    assert.match(r.outcome,/onions/);
    assert.equal(r.state.flags.stewUsed,false);
    assert.equal(resolveSensoryEvidence(empty,input,entities(empty)),null);
  }
});

test('questions about sounds below a local landmark leave passage and inventory alone',()=>{
  const chapel=visit('Go to the valley','Enter the chapel'),bridge=visit('Go to the bridge');
  for(const [s,other,input,clue] of [
    [chapel,bridge,'All ears, do I hear anything coming from beneath the altar?',/hollow gulp/],
    [chapel,bridge,'Is there a noise under the collapsed altar?',/hollow gulp/],
    [bridge,chapel,'Can I hear anything below that bridge?',/river roars/]
  ]){
    const r=play(s,input);
    assert.match(r.outcome,clue);
    assert.deepEqual(r.steps,[]);
    assert.equal(resolveSensoryEvidence(other,input,entities(other)),null);
  }
});

test('an unrelated, negated or unbound clause cannot earn the compound observation',()=>{
  const road=newGame(),woods=visit('Enter forest');
  for(const [s,input] of [
    [road,"I don't turn around and listen."],
    [road,'What was that? I spin round and look at the bell.'],
    [road,'I freeze and listen over my shoulder, then follow it.'],
    [road,'I turn to look at whatever made the noise if it seems safe.'],
    [woods,'I crouch to inspect the bootprints. Are the hoofprints fresh?'],
    [woods,'I get down on one knee to inspect the tracks. Are they fresh? I follow them.'],
    [woods,'I might crouch to inspect the tracks. Are they old?'],
    [woods,'I crouch to inspect the branch. How old are they?']
  ]){
    const before=structuredClone(s);
    assert.equal(resolveFieldObservation(s,input,entities(s)),null,input);
    assert.equal(resolveSensoryEvidence(s,input,entities(s)),null,input);
    assert.deepEqual(s,before);
  }
  const before=structuredClone(woods);
  for(const missing of ['self','forest.tracks']){
    assert.equal(resolveFieldObservation(woods,'I crouch to inspect the tracks. How fresh are they?',
      entities(woods).filter(e=>e.id!==missing)),null);
    assert.deepEqual(woods,before);
  }
});
