import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {localRoute} from '../route-language.js';

const resolve=(s,raw)=>localRoute(s,raw,getSceneAffordances(s).entities);
const play=(s,...commands)=>commands.reduce((state,raw)=>loadGame(JSON.stringify(applyAction(state,raw).state)),s);
function travel(state,raw,expected){
  const before=structuredClone(state);
  const parsed=resolve(state,raw);
  assert.equal(parsed?.target,'route.'+expected,raw);
  assert.deepEqual(state,before);
  const after=play(state,parsed.command);
  assert.equal(after.scene,expected,raw);
  assert.equal(after.turn,before.turn+1);
  return after;
}

test('local contractions, possessives, direction and place names lead to the requested destination',()=>{
  let s=travel(newGame(),"I'll head into Thornwood.",'forest');
  s=travel(s,"I go down to the hunter's camp.",'camp');
  s=travel(s,'I go back to Thornwood.','forest');
  s=travel(s,'I return to the Hollow Road.','crossroads');
  s=travel(s,'I go to Bell-Mist Valley.','valley');
  s=travel(s,'I head for the sunken chapel.','chapel');
  assert.equal(resolve(s,'I enter the Bellrace.'),null);
  assert.equal(resolve(s,'Climb down'),null);
  s=travel(s,'We’ll step back into Bell Mist Valley!','valley');
  s=travel(s,'Go uphill to the road','crossroads');
  s=travel(s,'I make my way towards the woods','forest');
  s=travel(s,'Go up to Starwatch','tower');
  s=travel(s,'Climb down to the forest','forest');
  assert.equal(s.gold,12);
});

test('an earned waterway enables named travel, without bypassing the grate or replaying a toll',()=>{
  const chapel=play(newGame(),'Enter the forest','Collect a sturdy branch','Return to the road','Follow the bell',
    'Probe the water with my branch','Enter the chapel','Take the relic','Probe the water with my branch');
  let s=travel(chapel,'I enter the Bellrace.','sluice');
  assert.equal(resolve(s,'Climb back up'),null,'two possible ascents');
  const blocked=resolve(s,'I go through to Ashen Keep.');
  assert.equal(play(s,blocked.command).scene,'sluice');
  s=play(s,'Turn the wheel clockwise');
  s=travel(s,'I go through to Ashen Keep.','fortress');
  assert.equal(resolve(s,'Climb down'),null,'two possible descents');
  s=travel(s,'I climb down into the vault.','vault');
  assert.equal(resolve(s,'Climb back up').target,'route.fortress');
  s=travel(s,'I climb back up to the keep.','fortress');
  assert.equal(s.flags.ogre,'guarding');
  assert.ok(!s.visited.includes('bridge'));
  assert.equal(s.gold,12);
});

test('travel cannot authorize a second instruction, wrong direction, future act, cue or distant destination',()=>{
  const start=newGame(),forest=play(start,'Enter the forest');
  for(const raw of ['I won’t go to the valley','I go to the Valley tomorrow','I promise I will head into Thornwood',
    'I say “I’m going to the Hollow Road”','I go to the bridge and shout','Go through to the bridge',
    'Go to the bridge. Pay the toll.',"I'll go to the bridge unless it rains",'Go up to the valley','Go to the valley?',
    'Do not go to the forest','Go to the forest or the bridge','If I go to the valley','I head for the bells',
    'Go there','Visit the chapel','Move the bridge','Climb back up','Go to the valley without moving'])
    assert.equal(resolve(start,raw),null,raw);
  for(const raw of ['I go up to camp','Go down to the tower','Go to the smoke','Follow the tracks',
    'Ascend down to the camp','I climb the pine','Go to the Moon Vault','Go back to camp after dinner'])
    assert.equal(resolve(forest,raw),null,raw);
});

test('a route needs a current unambiguous visible move binding and never implies access',()=>{
  const s=newGame(),input='Head for the bridge';
  const route=getSceneAffordances(s).entities.find(e=>e.id==='route.bridge');
  for(const entities of [[],[{...route,visible:false}],[{...route,capabilities:['observe']}],[route,route]])
    assert.equal(localRoute(s,input,entities),null);
  const bridge=travel(s,input,'bridge');
  assert.equal(localRoute(bridge,input,[route]),null);
  const blocked=play(bridge,resolve(bridge,'Walk to the keep').command);
  assert.equal(blocked.scene,'bridge');
  assert.equal(blocked.gold,12);
  assert.equal(blocked.flags.ogre,'guarding');
});

test('a conversational lead still identifies a single adjacent place and preserves original words',()=>{
  let s=newGame();
  for(const [raw,destination] of [
    ["Let's head down into the misty valley.",'valley'],
    ["Let's go back to Hollow Road.",'crossroads'],
    ['On to the Broken Bridge.','bridge'],
    ['Back to the crossroads!','crossroads'],
    ['Let’s make our way into Thornwood.','forest'],
    ['Let us walk uphill towards Starwatch.','tower'],
    ['Onward to the woods.','forest']
  ]){
    const r=applyAction(s,raw);
    assert.equal(r.state.scene,destination,raw);
    assert.equal(r.steps.length,1);
    assert.equal(r.steps[0].target,'route.'+destination);
    assert.equal(r.state.turn,s.turn+1);
    assert.equal(r.state.history.at(-2).text,raw);
    assert.equal(r.state.gold,s.gold);
    s=loadGame(JSON.stringify(r.state));
  }
  for(const raw of ["Let's not go back to Hollow Road.","Let's go to the forest tomorrow.",
    'On to the bridge or the valley', 'Off to the bell', 'On to the Broken Bridge and pay the toll',
    'Onward to the forest, unless it rains', 'Back to where I was', 'I tell her “On to the bridge!”',
    "Let's head up into the misty valley.",'Let us go to the forest?', 'On to the Moon Vault.'])
    assert.equal(resolve(newGame(),raw),null,raw);
});
