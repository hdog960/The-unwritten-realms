import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,newGame} from '../game.js';
import {mismatchedTravelGoal,orderedIntent} from '../meaning-pair.js';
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

test('a whole visible landmark or named exit must agree with the route and direction',()=>{
  for(const [s,raw,first,second] of [
    [wood,'Take the branch then go to the footprints','take_branch','go_tower'],
    [wood,'Take the branch then follow the boot prints uphill','take_branch','go_tower'],
    [wood,'Take the branch then walk up to the stone watchtower','take_branch','go_tower'],
    [wood,'Take the branch then head for the faint smoke','take_branch','go_camp'],
    [wood,'Follow the campfire smoke then inspect the hunter','go_camp','view_hunter'],
    [road,'Kneel then head to the distant bell','crouch','go_valley'],
    [road,'Kneel then go to the trees','crouch','go_forest']
  ]){
    const move=pair(s,raw,first,second).find(o=>o.kind==='move');
    const target=move.ops[0].split(' ')[1];
    assert.equal(mismatchedTravelGoal(s,raw,target),false,raw);
    assert.equal(mismatchedTravelGoal(s,raw,'route.crossroads'),true,raw);
  }
});

test('unrelated nouns cannot trigger an exit or license just the first command',()=>{
  for(const [s,first,requests] of [
    [wood,'Take the branch',[
      ...['cookbook','smokehouse','smoker','campers','cooking','fingerprints','handprints','pawprints',
        'hoofprints','blueprints','old boots','silver prints','wooden tower','footprints of a rabbit']
        .map(noun=>'go to the '+noun),
      'climb the tree','climb the smoke','walk down the tracks','walk up the smoke','follow the hunting trail'
    ]],
    [road,'Kneel',['go to the mistletoe','go to the foghorn','go to the wooden bridge','go to the ash tree']]
  ])for(const travel of requests){
    const raw=first+' then '+travel,prior=structuredClone(s);
    assert.equal(orderedIntent(s,raw),undefined,raw);
    assert.equal(mismatchedTravelGoal(s,raw),true,raw);
    assert.equal(mismatchedTravelGoal(s,travel,'route.camp'),true,travel);
    assert.deepEqual(s,prior);
  }
});

test('a changed plan cannot use a landmark near the intended destination as the goal',()=>{
  const lead="I was going to follow the boot trail but I've changed my mind. ";
  const next='Go the other way, down to the camp.';
  assert.equal(mismatchedTravelGoal(wood,lead+next,'route.camp'),false);
  assert.equal(mismatchedTravelGoal(wood,lead+next,'route.tower'),true);
  for(const trip of ['Go to the other camp','Go to the pond by the camp','Go around camp','Go past camp',
    'Go away from camp','Go south of camp','Go in the opposite direction from camp'])
    assert.equal(mismatchedTravelGoal(wood,lead+trip+'.','route.camp'),true,trip);
});

test('the travel veto leaves relative clauses to their own planner',()=>{
  for(const [trip,target] of [
    ['Pick up the stick and head up where the tracks lead','route.tower'],
    ['Go down to the cookfire instead of following those prints','route.camp'],
    ['Head for wherever the smoke comes from','route.camp'],
    ['Climb in the footsteps of whoever made the tracks','route.tower']
  ])assert.equal(mismatchedTravelGoal(wood,trip,target),false,trip);
  assert.equal(mismatchedTravelGoal(wood,'Go down to the cookbook instead of following those prints','route.camp'),true);
});

test('inspection and reading bind adjectives to their own scene objects',()=>{
  pair(wood,'Inspect the faint plume then take the branch','study_smoke','take_branch');
  pair(high,'Read the brass star chart then kneel','read_chart','crouch');
  for(const [s,first] of [[wood,'Inspect the fingerprints'],[wood,'Inspect the silver branch'],
    [wood,'Inspect the campground'],[high,'Read the medical chart'],[high,'Read the clay chart'],
    [high,'Read the chartreuse']])
    assert.equal(orderedIntent(s,first+' then kneel'),undefined,first);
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
