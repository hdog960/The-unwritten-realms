import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {objective,pledged} from '../campaign.js';
import {voiceOption} from '../meaning-voice.js';
import {resolveMeaning} from '../meaning-runtime.js';

const play=(s,...commands)=>commands.reduce((state,text)=>loadGame(applyAction(state,text).state),s);
const camp=play(newGame(),'Go to Thornwood','Go to camp');
const met=play(camp,'Talk to Mara');
const bridge=play(newGame(),'Go to the bridge');

function speak(s,raw,id){
  const before=structuredClone(s);
  assert.equal(voiceOption(s,raw)?.id,id,raw);
  assert.equal(voiceOption(bridge,raw),undefined,raw);
  const result=resolveMeaning(s,raw,[id]);
  assert.ok(result,raw);
  assert.deepEqual(s,before);
  const saved=loadGame(JSON.stringify(result.state));
  assert.equal(saved.scene,s.scene);
  assert.equal(saved.gold,s.gold);
  assert.equal(saved.turn,s.turn+1);
  return saved;
}

test('an address or greeting can frame a single request for local guidance',()=>{
  for(const raw of [
    '“Evening! Any chance you could put a lost traveller straight on the lay of the land?” I address the woman stirring the pot.',
    'I ask the hunter by the fire, “Hello! Could you point out some local landmarks?”',
    '‘Good morning, cook! Would you set me right about this place?’'
  ]){
    const saved=speak(camp,raw,'meet_mara');
    assert.deepEqual(saved.inventory,[...camp.inventory,'Charcoal star map']);
    assert.deepEqual(saved.memory.testimony,[]);
    assert.equal(voiceOption(saved,raw),undefined);
  }
});

test('thanks for a prior gift and an amount can frame one present loan',()=>{
  for(const raw of [
    '“Thanks for the sketch. Could you spare a length of rope as well? One would do me fine.”',
    'We ask the cook, "Thank you for your map. Would you lend us a coil of hemp too? One will suffice."',
    '“Could I borrow a line? Just one would be enough.” I ask her.'
  ]){
    const saved=speak(met,raw,'request_rope');
    assert.deepEqual(saved.inventory,[...met.inventory,'Hemp rope']);
    assert.deepEqual(saved.memory.commitments,[]);
    assert.deepEqual(saved.memory.testimony,[]);
    assert.equal(voiceOption(saved,raw)?.id,'rope_limit');
  }
  assert.equal(voiceOption(camp,'“Could I borrow a line? Just one would be enough.”')?.id,'rope_limit');
  assert.equal(voiceOption(camp,'“Thanks for your map. Can I have some rope?”'),undefined);
});

test('only the exact pledge and its attribution survive a separate closing remark',()=>{
  for(const [words,end] of [
    ['“You have my word, Mara. I’ll see that beacon burning up at Starwatch.”','That’s all I came to say.'],
    ['I tell the hunter, “I swear to kindle the beacon.”',"That's all."],
    ["'We promise to light the signal.'",'We say nothing more.']
  ]){
    const raw='  '+words+'  '+end;
    const saved=speak(met,raw,'pledge_signal');
    assert.deepEqual(saved.inventory,met.inventory);
    assert.deepEqual(saved.flags,met.flags);
    const [speech]=saved.memory.events.at(-1).speech;
    assert.equal(raw.slice(speech.start,speech.end),words);
    assert.equal(saved.memory.commitments[0].text,words);
    assert.deepEqual(speech.audience,['mara']);
    assert.equal(objective(speech),'signal');
    assert.equal(voiceOption(saved,raw),undefined);
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
});

test('reports, conditions, wrong speakers and additional acts cannot deliver speech',()=>{
  for(const raw of [
    '“Could you lend me a line?” she asks.', '“Could you lend me a line?” I asked Mara.',
    'I read “Could you lend me a line?”', 'I tell the guard, “Could you spare a coil?”',
    '“Gorren, could you spare a coil?” I ask Mara.', '“Would she lend me a coil?”',
    '“Do you have a spare rope? One would be enough.”', '“Could you spare him a line?”',
    '“Thanks. Could you spare a line? Two would do me fine.”', '“Could you spare a line?” Then I leave.',
    '“Thanks. Could you spare me a coil if I pay you?”', '“Could you lend me a line?” I pay her.',
    '“Hello! Could you set me straight on the lay of the land and give me a rope?”',
    '“Could you tell me about the area? No map.”', '“Could you tell me about the area?” Mara asks.',
    '“Could you tell me about the area?” “I promise to light the lamp.”',
    '“I promise to light the lamp.” I told the cook.', '“I swear to light the lamp.” I walk away.',
    '“I swear not to light the lamp.” That’s all.', '“I would light the lamp.” That’s all.',
    '“You have my word. I will see that beacon burning up at Starwatch if you help.” That’s all.',
    '“I promise to light the beacon.” I hand her my rope.', '“I swear to light the lamp.’'
  ])for(const s of [camp,met])assert.equal(voiceOption(s,raw),undefined,raw);
});
