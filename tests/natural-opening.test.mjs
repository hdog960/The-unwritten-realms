// Development regressions, including the player's examples. These direct
// requests and supplied plans do not constitute a model-quality evaluation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,loadGame,applyAction,applyActionPlan,actionContext,needsActionInterpretation} from '../game.js';
import {materialSnapshot} from '../world-memory.js';
import {groundedActionPlan} from '../action-runtime.js';

const step=(source,capability,target)=>({source,capability,target});
function proposal(state,input,steps){
  const clauses=Object.fromEntries(actionContext(state,input).sourceClauses.map(s=>[s.id,s.guard||'attempt']));
  return applyActionPlan(state,input,{version:2,mode:'attempt',clauses,steps});
}
function play(state,input){
  const before=structuredClone(state),result=applyAction(state,input);
  assert.equal(needsActionInterpretation(result,{pcConnected:true}),false,input);
  assert.equal(result.freeform,false,input);
  assert.ok(!result.planRejected,input+' '+result.outcome);
  assert.equal(result.state.turn,before.turn+1);
  assert.equal(result.state.history.at(-2).text,input);
  assert.deepEqual(state,before);
  assert.deepEqual(loadGame(JSON.stringify(result.state)),result.state);
  return result;
}
const path=(...commands)=>commands.reduce((state,input)=>play(state,input).state,newGame());
function unchanged(before,result){
  assert.deepEqual(materialSnapshot(result.state),materialSnapshot(before),result.action);
  assert.deepEqual(result.state.memory,before.memory);
  assert.equal(result.state.turn<=before.turn+1,true);
}

test('travel follows the current route of a sound or visible landmark across scenes',()=>{
  const before=newGame();
  for(const input of ['I rush toward the ringing bells.','Hurry towards the sound of the bell!','I sprint for the tolling bell.']){
    const result=play(before,input);
    assert.deepEqual(result.plan.steps,[step('s0','move','route.valley')]);
    assert.match(result.outcome,/rush|hurr|sprint|run|haste/i);
    assert.equal(result.state.scene,'valley');assert.equal(result.state.hp,before.hp);
    assert.equal(result.state.gold,before.gold);assert.deepEqual(result.state.inventory,before.inventory);
    unchanged(before,proposal(before,input,[step('s0','move','route.bridge')]));
    assert.equal(play(result.state,input).state.scene,'chapel');
  }
  const forest=path('Enter the forest');
  assert.equal(play(forest,'I dash towards the smoke.').state.scene,'camp');
  assert.equal(play(forest,'I run toward the footprints.').state.scene,'tower');
});

test('incompatible directions, cancellations, unknown suffixes and deferred travel do not move',()=>{
  const state=newGame();
  for(const input of ['I approach the bridge or enter the forest.','I approach the bridge and whistle.',
    'I approach the bridge after taking the branch.','I promise to approach the bridge and call out.',
    'If I approach the bridge and call out, will anyone answer?', 'I run towards that noise.']){
    unchanged(state,applyAction(state,input));
  }
  unchanged(state,proposal(state,'I go to the valley. Do not follow the bell.',[step('s0','move','route.valley')]));
  unchanged(state,proposal(state,'For this entire turn, do not follow the bell. I walk to the valley.',[step('s1','move','route.valley')]));
  const other=proposal(state,'For this entire turn, do not follow the bell. I walk to the bridge.',[step('s1','move','route.bridge')]);
  assert.equal(other.state.scene,'bridge');
});

test('visual identification preserves method and target without treating noise as listening',()=>{
  for(const input of ['I want to see what’s making that noise','I turn to see what made the sound behind me.',
    'See the source of that snap.']){
    const state=newGame(),result=play(state,input);
    assert.equal(result.state.flags.noiseInvestigated,true);
    assert.match(result.outcome,/deer/i);
    assert.deepEqual(result.plan.steps,[step('s0','observe','crossroads.noise')]);
    unchanged(state,proposal(state,input,[step('s0','listen','crossroads.noise')]));
    unchanged(state,proposal(state,input,[step('s0','observe','crossroads.bell')]));
    const repeated=play(result.state,input);
    assert.match(repeated.outcome,/gone|already|departed|no new|quiet|empty|still|vanished/i);
  }
});

test('a corner peek stays local and does not disclose an unseen find, even from behind cover',()=>{
  const before=path('Follow the bell','Hide behind the reeds');
  for(const input of ['I peek my head around the corner.','I peer past the edge.','I look around the corner.']){
    const result=play(before,input);
    assert.deepEqual(result.plan.steps,[step('s0','peek','here')]);
    assert.equal(result.state.scene,'valley');
    assert.equal(result.state.flags.coverId,before.flags.coverId);
    assert.equal(result.state.flags.reedsInspected,false);
    assert.doesNotMatch(result.outcome,/bowl|crowns/i);
    unchanged(before,proposal(before,input,[step('s0','observe','valley.reeds')]));
  }
  const arriving=play(newGame(),'I approach the bridge and peek around the corner.');
  assert.equal(arriving.state.scene,'bridge');assert.equal(arriving.steps[1].resolvedTarget,'bridge.scene');
});

test('a mechanical purpose is one examination and cannot release, lower or switch targets',()=>{
  const before=path('Approach the bridge');
  for(const input of ['I study the chain to see whether I could lower the bridge.',
    'I examine the hoist to check if I can lower the slab.','I inspect the chain to learn how the brake works.']){
    const result=play(before,input);
    assert.equal(result.executedSteps,1);
    assert.equal(result.state.flags.bridgeInspected,true);
    assert.equal(result.state.flags.bridgeSlab,'suspended');
    assert.equal(result.state.flags.bridgePeg,'split');
    assert.equal(result.state.flags.ogrePosition,before.flags.ogrePosition);
    assert.match(result.outcome,/brake/i);
    assert.match(result.outcome,/peg/i);
    if(/lower/.test(input))assert.match(result.outcome,/deck is fixed|only the slab/i);
    unchanged(before,proposal(before,input,[step('s0','lower','bridge.hoist')]));
    unchanged(before,proposal(before,input,[step('s0','observe','bridge.ravine')]));
  }
});

test('defensive readiness, investigation, collection and a later search share one finite discovery',()=>{
  const before=path('Follow the bell');
  for(const input of ['I brace for a fight and inspect the reeds.',
    'I draw my rusty blade and look through the gaps without disturbing the stalks.',
    'I unsheathe my sword and look between the reeds without touching the stems.']){
    const first=play(before,input);
    assert.deepEqual(first.steps.map(s=>s.capability),['ready','observe']);
    assert.equal(first.state.flags.combatReady,true);
    assert.equal(first.state.flags.readiedWeapon,/brace/.test(input)?null:'inventory.rusty_sword');
    assert.equal(first.state.flags.reedsInspected,true);
    assert.equal(first.state.flags.reedsSearched,false);
    assert.equal(first.state.flags.reedsSearchPerformed,false);
    assert.equal(first.state.gold,before.gold);
    assert.match(first.outcome,/bowl/i);assert.match(first.outcome,/crowns/i);
    if(/without/.test(input))assert.match(first.outcome,/without disturbing|untouched/i);
    const taken=play(loadGame(first.state),'I take the coins.');
    assert.equal(taken.state.gold,before.gold+3);
    const later=play(loadGame(taken.state),'Search the reeds again.');
    assert.equal(later.state.gold,taken.state.gold);
    assert.equal(later.state.flags.reedsSearchPerformed,true);
    assert.equal(play(later.state,'Search the reeds').state.gold,taken.state.gold);
  }
});

test('a pronoun can restrict a named sightline without enabling a search or a different method',()=>{
  const before=path('Follow the bell');
  const look=play(before,'Look through the gaps without disturbing them.');
  assert.equal(look.state.flags.reedsInspected,true);
  const peek=play(before,'I peek through the reeds without disturbing them.');
  assert.equal(peek.state.flags.reedsInspected,false);
  const input='I draw my rusty blade and look through the gaps without disturbing the stalks.';
  const mislabeled=applyActionPlan(before,input,{version:2,mode:'statement',clauses:{s0:'statement'},steps:[]});
  assert.equal(mislabeled.planRejected,true);
  unchanged(before,mislabeled);
  const ready=step('s0','ready','inventory.rusty_sword');
  for(const steps of [[ready],[ready,step('s0','search','valley.reeds')],[ready,step('s0','observe','valley.water')],
    [step('s0','ready','self'),step('s0','observe','valley.reeds')]]){
    unchanged(before,proposal(before,input,steps));
  }
  for(const raw of ['I draw an enchanted sword and look through the gaps.',
    'I draw my sword and look through the gaps without disturbing the gate.',
    'I draw my sword and look through the gaps then whistle.']){
    unchanged(before,applyAction(before,raw));
  }
  const known=look.state;
  for(const raw of ['Take two crowns.','Take one coin.','Take half the coins.'])
    assert.equal(groundedActionPlan(known,actionContext(known,raw).sourceClauses),null);
});

test('open calls, named recipients and quoted words use the actual post-travel audience',()=>{
  const input='I approach the bridge and call out to whoever is there.';
  const arrived=play(newGame(),input);
  assert.deepEqual(arrived.event.speech[0].audience,['ogre']);
  assert.equal(arrived.event.speech[0].scene,'bridge');
  assert.equal(arrived.event.speech[0].text,'call out to whoever is there.');
  assert.match(arrived.outcome,/I HEAR YOU/i);
  assert.equal(arrived.state.memory.testimony.length,1);
  const wrong=play(newGame(),'I approach the bridge and call out to Mara.');
  assert.equal(wrong.state.scene,'bridge');assert.equal(wrong.state.memory.testimony.length,0);
  const nobody=newGame();Object.assign(nobody.flags,{ogre:'fled',ogrePosition:'away'});
  const quiet=play(nobody,input);
  assert.equal(quiet.state.scene,'bridge');assert.equal(quiet.state.memory.testimony.length,0);
  const quoted=play(newGame(),'I hurry to the bridge and shout "Pay the toll!"');
  assert.equal(quoted.state.gold,12);assert.equal(quoted.state.flags.ogre,'guarding');
  const promised=play(newGame(),'I approach the bridge and promise Gorren to pay later.');
  assert.equal(promised.state.gold,12);assert.equal(promised.state.memory.commitments[0].status,'open');
  const camp=play(path('Enter the forest'),'I follow the smoke and call out to anyone nearby.');
  assert.deepEqual(camp.event.speech[0].audience,['mara']);
  assert.equal(camp.state.flags.hunterMap,false);
});
