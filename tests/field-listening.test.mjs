import assert from 'node:assert/strict';
import test from 'node:test';
import {applyAction,loadGame,newGame} from '../game.js';
import {resolveFieldObservation} from '../field-observation.js';
import {getSceneAffordances} from '../world-affordances.js';

function play(state,input){
  const result=applyAction(state,input);
  const saved=loadGame(JSON.stringify(result.state));
  assert.ok(saved,input);
  assert.equal(saved.turn,state.turn+1,input);
  return {...result,state:saved};
}
const act=(s,input)=>play(s,input).state;
const steps=result=>result.steps.map(step=>[step.capability,step.target]);

test('listening to the branch snap never identifies its source, even with repeated attempts',()=>{
  let state=newGame();
  for(const input of ['I stand still and listen for that noise again.', 'I listen for it once more.',
    'I listen for another snap without looking.', 'With my eyes closed, I listen for movement behind me.',
    'I listen to identify the source of that crack.', 'I wait to hear what snapped the branch.']){
    const result=play(state,input);
    assert.deepEqual(steps(result),[['listen','crossroads.noise']],input);
    assert.match(result.outcome,/rain|footsteps/i);
    assert.doesNotMatch(result.outcome,/deer|antlers|you see/i);
    assert.deepEqual(result.state.flags,state.flags);
    assert.equal(result.state.scene,'crossroads');
    state=result.state;
  }
});

test('holding a breath supports listening, then an explicit look can answer a question about the sound',()=>{
  for(const [hearing,look] of [
    ['I hold my breath and listen for another crack behind me.', 'What made that noise? I turn around to get a good look.'],
    ['Holding my breath, I listen for another snap.', 'Who snapped the branch? I look back over my shoulder.'],
    ['I hold my breath while listening for footsteps.', 'What made the sound behind me? I pivot to take a closer look.']
  ]){
    const initial=newGame(),heard=play(initial,hearing);
    assert.deepEqual(steps(heard),[['listen','crossroads.noise']],hearing);
    assert.match(heard.outcome,/hold your breath.*listen/i);
    assert.doesNotMatch(heard.outcome,/deer|antler/i);
    assert.deepEqual(heard.state.flags,initial.flags);
    const sight=play(heard.state,look);
    assert.deepEqual(steps(sight),[['observe','crossroads.noise']],look);
    assert.match(sight.outcome,/deer.*branch/i);
    assert.equal(sight.state.scene,'crossroads');
    assert.equal(sight.state.flags.noiseInvestigated,true);
    assert.match(play(sight.state,look).outcome,/deer.*gone/i);
  }
});

test('lowering the body and using cover are distinct preparations for listening',()=>{
  for(const [input,cover] of [
    ['I hunker down and listen for footsteps. I keep my eyes shut.',false],
    ['I crouch down, listening for any footsteps with my eyes closed.',false],
    ['Eyes shut, I crouch and listen.',false],
    ['I hide behind a tree and listen for footsteps.',true],
    ['I duck behind the nearest tree to listen for that crack again.',true]
  ]){
    const result=play(newGame(),input);
    assert.deepEqual(steps(result),[cover?['conceal','crossroads.cover']:['crouch','self'],['listen','crossroads.noise']],input);
    assert.match(result.outcome,/footsteps/i);
    assert.doesNotMatch(result.outcome,/deer|antler|you see|undetected/i);
    assert.equal(result.state.flags.coverId,cover?'crossroads.cover':null);
    assert.equal(result.state.flags.posture,'crouched');
    assert.equal(result.state.flags.noiseInvestigated,false);
    assert.equal(result.state.flags.focusId,'crossroads.noise');
  }
});

test('a deliberate look can reveal the source once, even after listening in cover',()=>{
  const hidden=act(newGame(),'Take cover and listen for the sound behind me.');
  const heard=act(hidden,'I stay hidden and listen for it again.');
  assert.equal(heard.flags.noiseInvestigated,false);
  for(const [state,input] of [[newGame(),'I crane my neck to see what made that crack behind me.'],
    [heard,'I turn my head to see what snapped the branch without leaving cover.']]){
    const sight=play(state,input);
    assert.deepEqual(steps(sight),[['observe','crossroads.noise']]);
    assert.match(sight.outcome,/deer.*branch.*bounds away/i);
    assert.equal(sight.state.flags.noiseInvestigated,true);
    assert.equal(sight.state.flags.coverId,state.flags.coverId);
    assert.equal(sight.state.scene,'crossroads');
    sight.state.history=[];
    const repeat=play(loadGame(JSON.stringify(sight.state)),'I check over my shoulder a second time. Is it still there?');
    assert.deepEqual(steps(repeat),[['observe','crossroads.noise']]);
    assert.match(repeat.outcome,/deer.*gone/i);
    assert.doesNotMatch(repeat.outcome,/steps out|bounds away/i);
    assert.deepEqual(repeat.state.flags,sight.state.flags);
  }
});

test('uncertain acts, missing targets, conflicting senses and extra clauses never partially commit',()=>{
  const state=newGame(),before=structuredClone(state);
  const {entities}=getSceneAffordances(state);
  for(const input of ['I might crouch and listen.', 'I say "I listen for the noise."',
    'I hold my breath and listen for footsteps, then leave.', 'I hold my breath and listen for a dragon.',
    'What made that noise?', 'What made that noise? I might look behind me.',
    'What made that noise? I turn around to get a good look and follow it.',
    'What made that noise? I turn to look at the bell.', 'Who rang the bell? I look behind me.',
    'I hunker down and listen for Mara.', 'I hide behind a wagon and listen for footsteps.',
    'I crouch and listen for footsteps, then go left.', 'I stand still and listen for the noise?',
    'I crane my neck to see what made that crack without looking.',
    'I keep my eyes shut and wait to see what happens.',
    'I check over my shoulder again. Is it still there?', 'I listen for footsteps if it stops raining.']){
    assert.equal(resolveFieldObservation(state,input,entities),null,input);
    assert.deepEqual(state,before);
  }
  for(const missing of ['self','crossroads.noise']){
    assert.equal(resolveFieldObservation(state,'I crouch and listen for footsteps.',entities.filter(e=>e.id!==missing)),null);
    assert.deepEqual(state,before);
  }
});

test('after the beacon choice, listen locally in the vault without shifting focus to a distant scene',()=>{
  const vault=['Follow the bell','Enter the chapel','Take the relic','Leave the chapel','Return to the road',
    'Approach the bridge','Pay the ogre three crowns','Cross to the keep','Open the hatch with the silver charm',
    'Descend to the vault','Read the inscriptions'].reduce(act,newGame());
  assert.equal(vault.scene,'vault');
  assert.equal(resolveFieldObservation(vault,'Listen for the bell',getSceneAffordances(vault).entities),null);
  for(const [action,ending] of [['Restore','restored'],['Seal','sealed'],['Claim','claimed']]){
    const ended=act(vault,action+' the beacon');
    assert.equal(ended.flags.ending,ending);
    for(const input of ['I pause and listen for the bell.', 'Listen for the chapel bell again.']){
      const result=play(ended,input);
      assert.deepEqual(steps(result),[['listen','vault.environment']]);
      assert.match(result.outcome,/water/i);
      assert.match(result.outcome,ending==='claimed'?/bell tolls/i:/hear no bell/i);
      assert.equal(result.state.scene,'vault');
      assert.deepEqual(result.state.inventory,ended.inventory);
      assert.deepEqual(result.state.flags,ended.flags);
    }
  }
});
