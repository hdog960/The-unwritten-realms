import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {objective} from '../campaign.js';
import {localPledge} from '../meaning-pledge.js';
import {introductoryGift} from '../social-options.js';
import {resolveMeaning} from '../meaning-runtime.js';

const arrive=()=>['Go to Thornwood','Go to camp'].reduce((s,raw)=>applyAction(s,raw).state,newGame());
const visitor=()=>applyAction(arrive(),'Talk to Mara').state;

test('a first conversation precedes the request for a single loan',()=>{
  const s=arrive();
  for(const raw of [
    'Introduce ourselves to the cook stirring the stew. Ask her whether we could scrounge a length of cord off of her.',
    'Chat with the camp cook, then ask if we could cadge some cord from her.',
    'Hello, Mara. Could we bum a coil of rope from you?'
  ]){
    const result=resolveMeaning(s,raw,['meet_and_request']);
    assert.equal(result?.resolvedAction,'talk camp.mara; request camp.mara',raw);
    assert.equal(result.state.turn,s.turn+1);
    assert.deepEqual(result.state.inventory,[...s.inventory,'Charcoal star map','Hemp rope']);
    assert.equal(introductoryGift(loadGame(result.state),raw),false);
    assert.equal(resolveMeaning(result.state,raw,['meet_and_request']),null);
  }
});

test('a source, sequence and actual appeal are all necessary',()=>{
  const s=arrive();
  for(const raw of [
    'Greet Mara and ask if she has any rope.',
    'If she likes me, greet Mara and ask if we can bum rope from her.',
    'Greet Mara, then ask if I can scrounge some rope off him.',
    'Ask if I can borrow rope from her, then greet Mara.',
    'Greet Mara and do not ask if I can cadge rope off her.',
    'Greet Mara and ask if I can get rope off her, then take her pack.'
  ]){
    assert.equal(introductoryGift(s,raw),false,raw);
    assert.equal(resolveMeaning(s,raw,['meet_and_request']),null,raw);
  }
});

test('the original pledge survives a separate decision to stay and a reload',()=>{
  const s=visitor();
  for(const [before,pledge,after] of [
    ['','Mara did us a favor, so we’ll give her our word that we’ll get the beacon going.',' I can hang around by the fire.'],
    ['I’ll stick around for lunch;  ','You have my word that I’ll get the light at Starwatch lit.',''],
    ['We can stay for a bit. ','“I promise to light the beacon.”','']
  ]){
    const raw=before+pledge+after;
    const result=resolveMeaning(s,raw,['pledge_signal']);
    const state=loadGame(result.state);
    const [speech]=state.memory.events.at(-1).speech;
    assert.equal(speech.start,before.length);
    assert.equal(speech.end,before.length+pledge.length);
    assert.equal(speech.text,pledge);
    assert.equal(state.memory.commitments.length,1);
    assert.equal(objective(state.memory.commitments[0]),'signal');
    assert.equal(state.scene,'camp');
    assert.equal(state.flags.stewUsed,false);
    assert.equal(state.flags.towerSignal,s.flags.towerSignal);
    assert.equal(localPledge(state,raw),null);
  }
});

test('no pledge from a report, a conditional, or an extra command',()=>{
  const s=visitor();
  for(const raw of [
    'We can stay for lunch. Mara promised to light the signal.',
    'I promise Mara to light the signal if I can. We can stay here for dinner.',
    'If we can stay for dinner, I promise Mara to light the signal.',
    'I promise Mara to light the signal. We can stay for dinner if she gives me rope.',
    'I promise Mara to light the signal. We can stay here and eat the stew.'
  ]){
    assert.equal(localPledge(s,raw),null,raw);
    assert.equal(resolveMeaning(s,raw,['pledge_signal']),null,raw);
  }
});
