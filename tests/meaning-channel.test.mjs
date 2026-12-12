import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {channelCandidates,channelConflict} from '../meaning-channel.js';
import {itemOptions} from '../item-options.js';
import {senseOptions} from '../sense-options.js';
import {getSceneAffordances} from '../world-affordances.js';

const play=(s,...steps)=>steps.reduce((state,cmd)=>loadGame(applyAction(state,cmd).state),s);
const valley=play(newGame(),'Go to Thornwood','Take the branch','Go to the road','Go to the valley');
const camp=play(newGame(),'Go to Thornwood','Go to camp');
const here=state=>play(state,'Go to the chapel','Take the silver moon charm');
const chapel=here(play(valley,'Sound the water with my branch'));
const local=(s,raw='')=>{
  const {entities}=getSceneAffordances(s);
  return [...senseOptions(s,entities),...itemOptions(s,entities,raw)];
};
function select(s,raw,id){
  const initial=structuredClone(s);
  const menu=channelCandidates(s,raw);
  const option=local(s,raw.replace(/clear down/,'all the way down')).find(o=>o.id===id);
  assert.ok(option,id);
  assert.deepEqual(menu,[option],raw);
  assert.equal(channelConflict(s,raw,option),false);
  assert.deepEqual(s,initial);
  const result=applyAction(s,option.command);
  assert.equal(result.steps.length,1,raw);
  assert.equal(result.state.scene,s.scene);
  assert.deepEqual(result.state.inventory,s.inventory);
  assert.equal(result.state.gold,s.gold);
  return result;
}

test('a closed-eye sound question identifies local listening subjects without discovery',()=>{
  for(const raw of [
    'I shut both eyes for a few seconds. Anything rustling among those stems?',
    'What rustles between the rushes with my eyes firmly closed?',
    'Cover my eyes. Are those tall reeds swishing?',
    'Using only my ears, what is moving in the reeds?'
  ]){
    const result=select(valley,raw,'hear_reeds');
    assert.equal(result.steps[0].target,'valley.reeds');
    assert.equal(result.state.flags.reedsInspected,false);
    assert.equal(result.state.flags.posture,valley.flags.posture);
    assert.doesNotMatch(result.outcome,/coin|crown|bowl/i);
  }
  const r=select(play(newGame(),'Crouch'),'With my eyes shut, what snapped that twig?','hear_snap');
  assert.equal(r.state.flags.noiseInvestigated,false);
  assert.equal(r.state.flags.posture,'crouched');
});

test('the restriction cannot supply a missing sense, source or additional command',()=>{
  select(valley,'Close my eyes briefly, then listen for the bell.','hear_bell');
  select(valley,'Without looking, what is splashing in the stream?','hear_water');
  select(valley,'My eyes stay closed. What can I hear?','hear_area');
  select(camp,'Eyes closed, what can I smell?','smell_camp');
  select(camp,'Using only my nose, what is cooking?','smell_camp');
  for(const [s,raw] of [
    [valley,'Eyes shut. Inspect the reeds.'],[camp,'Ears only. What can I smell?'],
    [chapel,'Eyes closed. Anything rustling in the rushes?'],[valley,'By smell alone, what is here?']
  ])assert.deepEqual(channelCandidates(s,raw),[],raw);
  for(const raw of [
    'Close my eyes.', 'What rustles in the reeds?', 'My eyes are open. Listen to the water.',
    'With my eyes shut, crouch and listen to the water.', 'Listen to the reeds, then look at them.',
    'I close my eyes and sniff the stew, then greet the cook.', 'I was told to shut my eyes.',
    '“Close my eyes and listen to the bell.”', 'If I close my eyes, can I hear water?',
    'Close my eyes. Listen for the bell and leave.', 'Close my eyes. I might listen to the water.'
  ])assert.equal(channelCandidates(valley,raw),undefined,raw);
});

test('a requested comparison uses the earlier measurement at the other site, never the recent pickup',()=>{
  const before=structuredClone(chapel);
  for(const raw of [
    'Back to making depth measurements. Prod my length of timber clear down beside the pews and compare with before.',
    'Another sounding. Push my staff all the way down by the altar, then compare it with the valley reading.',
    'Use my walking stick to measure the depth under the altar. Compare that to my previous sounding.'
  ]){
    const result=select(chapel,raw,'sound_water');
    assert.equal(result.steps[0].target,'chapel.water');
    assert.equal(result.steps[0].method,'sound');
    assert.equal(result.steps[0].item,'inventory.sturdy_branch');
    assert.equal(result.state.flags.sawUndertow,true);
    assert.match(result.outcome,/Bellrace/);
    assert.equal(channelConflict(chapel,raw,local(chapel).find(o=>o.id==='inspect_branch')),true);
  }
  assert.deepEqual(chapel,before);
  const reversed=play(here(valley),'Sound the water with my branch','Leave the chapel');
  assert.equal(select(reversed,'Sound the stream with my branch and compare with the chapel.','sound_water').state.flags.sawUndertow,true);
});

test('no testimony, tool, shallow contact or stale record establishes a previous sounding',()=>{
  const raw='Probe the water with my cane and compare it with the earlier reading.';
  const claimed=here(valley);
  claimed.history.push({role:'narrator',text:'You sounded the water with the branch.'});
  for(const s of [
    claimed,here(play(valley,'Skim the water with my branch')),here(play(valley,'Dip my fingers in the water')),
    {...chapel,inventory:[]},{...chapel,turn:chapel.turn+4},{...chapel,flags:{...chapel.flags,probeValley:false}},
    {...chapel,flags:{...chapel.flags,bridgePeg:'repaired'}},{...chapel,memory:{...chapel.memory,events:[]}}
  ])assert.deepEqual(channelCandidates(s,raw),[]);
  assert.deepEqual(channelCandidates(chapel,raw.replace('earlier reading','chapel reading')),[]);
  assert.deepEqual(channelCandidates(play(newGame(),'Go to the valley'),'Probe the water using my branch.'),[]);
  select(claimed,'Probe the water with my cane.','sound_water');
});

test('the named implement and reach must match a local method',()=>{
  for(const [raw,id,method] of [
    ['Skim the stream using my staff.','skim_water','dip'],
    ['Dip my fingers into the water.','touch_water','hand'],
    ['Probe the reeds with my stick.','sound_reeds','sound']
  ])assert.equal(select(valley,raw,id).steps[0].method,method);
  for(const raw of [
    'Test the depth using my rope.', 'Gauge the depth with my fingers.',
    'Another depth test. Skim the stream with my branch.'
  ])assert.deepEqual(channelCandidates(valley,raw),[],raw);
  for(const raw of [
    'How deep is it if I lower my stick?', 'I might probe the water with my stick.',
    'Compare my depth readings.', 'Sound the water with my branch and walk to the chapel.',
    'Kneel and test the depth with my stick.', 'Inspect my branch before sounding the water.',
    'I said “test the depth with my stick.”', 'Do not probe the stream with my stick.',
    'Keep the stick clear. I feel the water with my hand.', 'Use her stick to probe the water.',
    'Lower the end of my iron rod to the bottom.', 'Check the depth under the altar with my stick.'
  ])assert.equal(channelCandidates(valley,raw),undefined,raw);
});

test('the final veto leaves unrelated and independently requested observations alone',()=>{
  const option=id=>local(valley).find(o=>o.id===id);
  for(const id of ['glance_reeds','study_reeds','wait_watch','inspect_branch'])
    assert.equal(channelConflict(valley,'Close my eyes for a moment. Anything swishing nearby?',option(id)),true,id);
  for(const raw of [
    'Do not close my eyes. Inspect the reeds.', 'Inspect the reeds, then close my eyes.',
    'Shut my eyes, open them and inspect the reeds.', 'She said “Close my eyes.” I look at the stems.',
    'Do not look back. Study those reeds.', 'Without looking at the bell, inspect the reeds.'
  ])assert.equal(channelConflict(valley,raw,option('study_reeds')),false,raw);
  for(const raw of ['Inspect my stick.', 'Examine the branch and then sound the stream with it.'])
    assert.equal(channelConflict(valley,raw,option('inspect_branch')),false,raw);
});
