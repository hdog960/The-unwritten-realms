import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {itemOptions} from '../item-options.js';
import {senseOptions} from '../sense-options.js';
import {learnedMethod} from '../meaning-method.js';

const play=(s,...steps)=>steps.reduce((state,t)=>applyAction(state,t).state,s);
const valley=play(newGame(),'Go to Thornwood','Take the branch','Go to the road','Go to the valley');
const measured=play(valley,'Sound the water with my branch');
const chapel=play(measured,'Go to the chapel','Take the silver moon charm');
const empty=play(newGame(),'Go to the valley');
const proposed=['sound_water','part_reeds','sound_reeds','skim_water','touch_water','study_reeds','glance_reeds','take_bowl','pocket_3'];

function check(s,raw,expected=null){
  for(const id of proposed)assert.equal(learnedMethod(s,raw,id),id===expected?id:null,id+' / '+raw);
}

test('a depth or flow question needs an independent sounding with the named, carried tool',()=>{
  for(const [s,text] of [
    [chapel,'Can we trace that current further? I poke around along the bottom with that length of wood, where the water drains away.'],
    [chapel,'Which way does the water run? Fish about on the bed with my bit of timber under the altar.'],
    [chapel,'I use my branch to check the depth beside the pews.'],
    [valley,'With my stick I feel for the bottom of the stream. Which way does it pull?'],
    [valley,'How deep is the stream? Press my pole down till it hits the riverbed.'],
    [valley,'I use my staff to judge how deep the shallows are.']
  ]){
    check(s,text,'sound_water');
    check({...s,inventory:[]},text);
    check({...s,scene:'forest'},text);
  }
});

test('a completed test and an investigative purpose do not add actions to a manual search',()=>{
  for(const text of [
    'Enough poking around in the water. I’m combing through the stalks now, nice and slow, to see if anything’s snagged in there.',
    "I'm done with sounding the stream. Sift through the reeds by hand to find out what is caught between them.",
    'Is anything stuck in those rushes? Gently push the rushes apart.',
    'With my hands I separate the tall reeds without taking anything.',
    'Rummage through those stems to check whether there is anything hidden among them.',
    'Part the reeds and see what lies among them.'
  ]){
    check(measured,text,'part_reeds');
    check(empty,text,'part_reeds');
    check(chapel,text);
  }
});

test('neither a topic nor a proposed method can supply authority, contact, scope or a tool',()=>{
  for(const text of [
    'Can I trace the channel any further?', 'How deep is it? Is my stick long enough?',
    'Can I probe the bottom with my branch?', 'If it looks safe, sound the water with my branch.',
    'Probe the channel with my rope.', 'Test the depth with my iron rod.', 'Feel for the bed with her stick.',
    'Fish about on the bottom with a hook on my stick.', 'Probe the water with my stick and my hands.',
    'Skim the water with my branch.', 'Dip my branch into the water.', 'I stare at the bottom, stick in hand.',
    'Sound the water with my branch under the altar.', 'Probe the black pool with my stick.',
    'Use the branch to probe the water between the reeds.', 'Sound the water with my stick and head to the chapel.',
    'No more probing the water. Sound the water with my branch.', 'I said I would sound the water with my branch.',
    'Should I part the reeds?', 'I watch her comb through the rushes.', '“Comb through the rushes.”',
    'I report that I am parting the reeds.', "I'll part the reeds later.", 'Do not search the reeds.',
    'Search the reeds with my eyes.', 'Comb through the rushes without touching them.', 'Only listen to the reeds.',
    'Watch the reeds part.', 'Probe the reeds with my stick.', 'Comb through the reeds with a rake.',
    'Search the reeds if anything is caught in them.', 'Part the reeds to see if I can take the coins.',
    'Push those reeds aside and pocket the coins.', 'Part the reeds. Then take the bowl.',
    'Search the reeds or sound the water with my branch.', 'No more searching the reeds. Part the reeds.',
    'I already found the coins. Search the reeds.', 'I hear someone say, search the reeds.',
    'How deep is the stream? Search the reeds.', 'What? Part the reeds.', 'Rake the reeds.',
    'Search the reeds. Search the reeds.', 'Stop. Search the reeds.', 'I am going to tell her to part the reeds.'
  ])check(measured,text);
});

test('the permitted menu operations preserve possessions and cannot collect a discovery',()=>{
  const before=structuredClone(measured);
  for(const [s,raw,id,target] of [
    [measured,'I comb through the reeds to see what is stuck in them.','part_reeds','valley.reeds'],
    [chapel,'Where does the water go? Probe the bottom with my branch.','sound_water','chapel.water']
  ]){
    const {entities}=getSceneAffordances(s);
    const options=[...senseOptions(s,entities),...itemOptions(s,entities,raw)];
    const choice=options.find(o=>o.id===learnedMethod(s,raw,id));
    assert.equal(choice?.id,id);
    const result=applyAction(s,choice.command);
    assert.equal(result.steps.length,1);
    assert.equal(result.steps[0].target,target);
    assert.equal(result.state.gold,s.gold);
    assert.deepEqual(result.state.inventory,s.inventory);
    if(id==='part_reeds'){
      assert.equal(result.state.flags.reedsSearchPerformed,true);
      assert.equal(result.state.flags.crownsTaken,s.flags.crownsTaken);
    }else{
      assert.equal(result.steps[0].item,'inventory.sturdy_branch');
      assert.equal(result.steps[0].method,'sound');
      assert.equal(result.state.flags.probeChapel,true);
    }
  }
  assert.deepEqual(measured,before);
});
