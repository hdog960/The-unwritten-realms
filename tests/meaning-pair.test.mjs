import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,newGame} from '../game.js';
import {orderedIntent} from '../meaning-pair.js';
import {covered,viableMenu} from '../meaning-constraints.js';
import {normalize} from '../meaning-options.js';

const arrive=(...moves)=>moves.reduce((s,x)=>applyAction(s,x).state,newGame());
const road=newGame(),wood=arrive('Enter forest'),valley=arrive('Go to the valley');
const high=arrive('Enter forest','Go to the tower'),shrine=arrive('Go to the valley','Enter chapel');
const pole=arrive('Enter forest','Take the branch','Go to the road','Go to the valley');
function pair(s,raw,...ids){
  const prior=structuredClone(s);
  const plan=orderedIntent(s,raw);
  assert.deepEqual(s,prior);
  assert.ok(plan,raw);
  const {action,report,options}=plan;
  assert.equal(action,raw);
  assert.equal(report,null);
  assert.deepEqual(options.map(o=>o.id),ids);
  assert.ok(options.every(o=>o.clause));
  assert.equal(options[0].sequenceStart,true);
  assert.deepEqual(viableMenu(s,raw,options).ordered,[ids]);
  for(const acts of [options.slice(0,1),options.slice(1),options.toReversed()])
    assert.equal(covered(s,normalize(raw),acts,options),false);
  return options;
}

test('both instructions must be supported in order and in their own scenes',()=>{
  pair(road,'Kneel, then listen for the bell.','crouch','hear_bell');
  pair(road,'Listen for the bell and look behind me','hear_bell','look_back');
  pair(wood,'Study the tracks. Pick up the fallen stick.','age_tracks','take_branch');
  pair(wood,'Grab the branch and go to camp','take_branch','go_camp');
  pair(wood,'Inspect the smoke and smell the smoke','study_smoke','smell_forest');
  pair(valley,'Go to the chapel then read the bell','go_chapel','read_bell');
  pair(high,'Read the star chart and look at the lantern','read_chart','view_lantern');
  pair(shrine,'Inspect the charm and take the charm','view_charm','take_charm');
  pair(road,'Go to the valley then part the reeds','go_valley','part_reeds');
});

test('the second command is checked after a discovery, pickup or change in posture',()=>{
  pair(valley,'Part the reeds then inspect the bowl','part_reeds','view_bowl');
  pair(wood,'Take the branch then inspect my branch','take_branch','inspect_branch');
  pair(valley,'Crouch then stand up','crouch','stand');
  pair(pole,'Kneel, then probe the water with my branch','crouch','sound_water');
  pair(pole,'Dip my branch in the water then part the reeds','skim_water','part_reeds');
  pair(valley,'Dip my hand in the water then part the reeds','touch_water','part_reeds');
  pair(pole,'Probe the reeds with my stick and then listen to the water','sound_reeds','hear_water');
});

test('decline incomplete, hypothetical, mixed, unsafe or unsupported sequences atomically',()=>{
  for(const [s,requests] of [
    [road,['Kneel then move the bridge','Kneel then go to his-bridge']],
    [wood,['Take the branch then inspect it','Take the branch then pick up the branch',
      'Take the branch then go to the chapel','Take my branch then crouch',
      'She said take the branch then crouch','“Take the branch then crouch”',
      'Do I take the branch then crouch','Take the branch then crouch?',
      'Take the branch if available then crouch','Take the branch then maybe crouch',
      "Take the branch then don't crouch",'Never crouch then take the branch',
      'Crouch before taking the branch','Take the branch then crouch and go to camp',
      'Crouch then attack the hunter','Grab the branch then sell it','Inspect the branch then the tracks']],
    [valley,['Search the animal then crouch','Go to the chapel and inspect my charm',
      'Part the reeds then inspect the coins','Part the reeds then take the coins','Part the reeds then take the bowl',
      'Part the reeds then collect three crowns','Peek at the reeds then inspect the bowl',
      'Crouch then probe the water with my branch','Inspect the bowl then part the reeds']],
    [pole,['Crouch then probe the ground with my stick','Crouch then dip my cloak in the water']],
    [high,['Read the chart then light the beacon']],
    [arrive('Go to the bridge'),['Inspect the brake then pay the toll','Crouch then cross the bridge']]
  ]) for(const raw of requests){
    const before=structuredClone(s);
    assert.equal(orderedIntent(s,raw),undefined,raw);
    assert.deepEqual(s,before);
  }
});
