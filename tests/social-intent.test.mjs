import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {normalize} from '../meaning-options.js';
import {claimedDetail,displayToWitness,learnedRequest,socialOptions} from '../social-options.js';
import {getSceneAffordances} from '../world-affordances.js';

const play=(s,...commands)=>commands.reduce((state,cmd)=>loadGame(applyAction(state,cmd).state),s);
const met=play(newGame(),'Go to the valley','Inspect the reeds','Take one crown','Take the bowl',
  'Go to the road','Go to Thornwood','Take the branch','Go to camp','Talk to Mara');
const sworn=play(met,'I promise Mara I will light the signal at the tower.');
const supplied=play(sworn,'Ask Mara for rope');
const bridge=play(supplied,'Return to the forest','Go to the road','Go to the bridge');

test('a possible need can explain a present appeal without changing a promise or ordering travel',()=>{
  const before=structuredClone(sworn);
  for(const text of [
    'We may need some gear for our ascent if we’re going to honour our pledge. Check with the cook whether she could lend us a length of line before we head off.',
    'Might need something for the hike to keep my word. Before heading off, see if my host can spare a coil.',
    'I could use some help on the journey. Ask the hunter for some rope before I set out.',
    'Find out if Mara will loan me some cord. I might need a rope for my descent.'
  ]){
    assert.equal(learnedRequest(sworn,text,'request_rope'),'request_rope',text);
    assert.equal(learnedRequest(sworn,text,'rope_limit'),null,text);
    assert.equal(learnedRequest(supplied,text,'request_rope'),null,text);
    assert.equal(learnedRequest(supplied,text,'rope_limit'),'rope_limit',text);
    assert.equal(learnedRequest(bridge,text,'request_rope'),null,text);
  }
  assert.deepEqual(sworn,before);
  assert.equal(supplied.scene,sworn.scene);
  assert.deepEqual(supplied.inventory,[...sworn.inventory,'Hemp rope']);
  assert.deepEqual(supplied.memory.commitments,sworn.memory.commitments);
});

test('a motive cannot substitute for the request, its recipient or an existing obligation',()=>{
  const motive='I might need something for the climb if I’m to keep my word.';
  const ask='See whether the hunter can spare some rope before I head off.';
  assert.equal(learnedRequest(met,motive+' '+ask,'request_rope'),null);
  for(const text of [
    motive, motive+' I might ask for some rope.',motive+' See if the cook has a rope.',
    motive+' See if Gorren could lend me a line.',motive+' Ask Mara to lend him some rope.',
    motive+' Ask Mara for rope before I head off to the tower.',motive+' '+ask+' We leave.',
    'She might need some help on the climb. '+ask,'I promise to help. '+ask,
    'If I need some help for my hike, ask her for rope.'
  ])assert.equal(learnedRequest(sworn,text,'request_rope'),null,text);
});

test('the origin and contents of a retained find identify one item even after a recent gift',()=>{
  for(const [s,text,id] of [
    [met,'Let’s give the cook a closer look at our valley find, the one with a pair of crowns inside. We’re keeping it.','show_bowl'],
    [supplied,'I show Mara my valley souvenir containing a couple of coins. I’m still hanging on to it.','show_bowl'],
    [bridge,'Let’s hold the souvenir from the reeds, that one holding both crowns, up for him to see.','show_bowl'],
    [bridge,'Let’s give Gorren a peek at our Thornwood discovery. It stays with us.','show_branch']
  ]){
    const before=structuredClone(s);
    assert.deepEqual(displayToWitness(s,normalize(text)),[id],text);
    const choices=socialOptions(s,getSceneAffordances(s).entities,text).filter(o=>o.kind==='show');
    assert.deepEqual(choices.map(o=>o.id),[id],text);
    const shown=play(s,choices[0].command);
    assert.deepEqual(s,before);
    assert.deepEqual(shown.inventory,s.inventory);
    assert.equal(shown.gold,13);
    assert.equal(shown.flags.crownsTaken,1);
    assert.equal(shown.scene,s.scene);
    if(id==='show_bowl')assert.ok(shown.flags[s.scene==='camp'?'maraSawBowl':'gorrenSawBowl']);
  }
});

test('a contradictory detail, owner or transfer cannot fall back to the most recent gift',()=>{
  const fewer=play(supplied,'Take one coin from the bowl');
  const display='Let’s show Mara my valley find, the one with a couple of coins inside.';
  for(const [s,text] of [
    [fewer,display],[bridge,display],[supplied,display.replace('valley','forest')],
    [supplied,display.replace('valley','chapel')],[supplied,display.replace('my','her')],
    [supplied,display.replace('my','your')],[supplied,display.replace('a couple of','three')],
    [supplied,display.replace('inside','in my purse')],[supplied,display+' She keeps it.'],
    [supplied,display+' I hand her a crown.'],[supplied,'I show the hunter my camp souvenir.']
  ]){
    assert.ok(claimedDetail(text),text);
    assert.equal(displayToWitness(s,normalize(text)),null,text);
    assert.ok(!socialOptions(s,getSceneAffordances(s).entities,text).some(o=>o.kind==='show'),text);
  }
});
