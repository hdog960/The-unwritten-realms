import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,loadGame} from '../game.js';
import {resolveActionReference} from '../action-references.js';

const act=(state,input)=>applyAction(state,input).state;
const follow=commands=>commands.reduce(act,newGame());
const step=(capability,target)=>({version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability,target}]});
const targets=result=>(result.steps||[]).map(item=>item.resolvedTarget||item.target);
const material=state=>Object.fromEntries(['scene','hp','gold','inventory','flags','visited'].map(key=>[key,state[key]]));
const reload=state=>loadGame(JSON.stringify({...state,history:[]}));
const searchedReeds=()=>applyActionPlan(follow(['Follow the bell']),
  'I sweep through the reeds looking for whatever stirred.',step('search','valley.reeds')).state;

test('a follow-up there revisits the sole searched patch after reload without a second reward',()=>{
  const before=reload(searchedReeds()),input='Check there once more.';
  assert.equal(before.flags.focusId,'valley.reeds');assert.equal(before.gold,15);
  // These supplied plans are the actual initial and repair selections from
  // the native failure. Replay is engine evidence, not another model trial.
  for(const result of [applyAction(before,input),
    applyActionPlan(before,input,step('observe','here')),
    applyActionPlan(before,input,step('observe','valley.reeds'))]){
    assert.equal(result.freeform,false);
    assert.deepEqual(targets(result),['valley.reeds']);
    assert.match(result.outcome,/already-searched|empty.*bowl/i);
    assert.deepEqual(material(result.state),material(before));
    assert.equal(result.state.turn,before.turn+1);
    assert.equal(result.state.history.at(-2).text,input);
  }
});

test('a repeated search at an established local patch cannot repeat its finite reward',()=>{
  const before=reload(searchedReeds());
  const result=applyActionPlan(before,'Search there again.',step('search','valley.reeds'));
  assert.deepEqual(targets(result),['valley.reeds']);
  assert.equal(result.state.gold,15);assert.equal(result.state.flags.reedsSearched,true);
  assert.match(result.outcome,/empty/i);
  assert.deepEqual(material(result.state),material(before));
});

test('local observational follow-ups keep distinct established objects and owned objects',()=>{
  for(const [commands,first,target] of [
    [['Approach the bridge'],'Inspect the hoist','bridge.hoist'],
    [['Enter the forest','Follow the smoke'],"Inspect Mara's pot",'camp.pot'],
    [['Approach the bridge','Pay the ogre three crowns','Cross toward the keep'],'Inspect the throne','fortress.throne'],
    [['Enter the forest','Follow the tracks to the tower'],'Examine the chart','tower.chart']
  ]){
    const before=reload(act(follow(commands),first));
    assert.equal(before.flags.focusId,target,first);
    for(const input of ['Look there again.','Check there once more.','Peek over there.']){
      const result=applyActionPlan(before,input,step(input.startsWith('Peek')?'peek':'observe','here'));
      assert.deepEqual(targets(result),[target],input+' after '+first);
      assert.deepEqual(material(result.state),material(before),input+' after '+first);
    }
  }
});

test('listening there retains a known sound without inventing its unseen source',()=>{
  const before=reload(applyActionPlan(newGame(),'Listen to the noise',step('listen','crossroads.noise')).state);
  const result=applyActionPlan(before,'Listen there again.',step('listen','here'));
  assert.deepEqual(targets(result),['crossroads.noise']);
  assert.equal(result.state.flags.noiseInvestigated,false);
  assert.match(result.outcome,/source remains unseen/i);
  assert.deepEqual(material(result.state),material(before));
});

test('local observational there does not become an attack or movement target',()=>{
  const before=reload(act(follow(['Approach the bridge']),'Inspect the chain'));
  for(const [input,capability,target] of [['Shoot there.','shoot','bridge.chain'],['Go there.','move','route.fortress']]){
    const result=applyActionPlan(before,input,step(capability,target));
    assert.equal(result.executedSteps,0,input);
    assert.deepEqual(material(result.state),material(before));
  }
  const unfocused=follow(['Approach the bridge']);
  const ambiguous=applyActionPlan(unfocused,'Attack it.',step('attack','bridge.ogre'));
  assert.equal(ambiguous.executedSteps,0);assert.deepEqual(material(ambiguous.state),material(unfocused));
});

test('a carried object cannot supply a local place or a replacement local possession',()=>{
  const before=reload(act(follow(['Enter the forest','Follow the smoke']),'Inspect my sword'));
  const reference=resolveActionReference(actionContext(before),'Look there again.',{capability:'observe'});
  assert.notEqual(reference.status,'resolved');
  const result=applyActionPlan(before,'Look there again.',step('observe','camp.pot'));
  assert.equal(result.executedSteps,0);assert.deepEqual(material(result.state),material(before));
});

test('travel clears a local there reference even after returning to the same scene',()=>{
  const old=searchedReeds();
  const before=reload(act(act(old,'Return to the Hollow Road'),'Follow the bell'));
  assert.equal(before.scene,'valley');assert.equal(before.flags.focusId,null);
  const reference=resolveActionReference(actionContext(before),'Look there.',{capability:'observe'});
  assert.notEqual(reference.target,'valley.reeds','A previous visit cannot supply the current place reference');
  assert.equal(actionContext(before).referenceHistory.includes('valley.reeds'),false);
  const result=applyActionPlan(before,'Look there.',step('observe','valley.reeds'));
  assert.deepEqual(targets(result),['valley.scene'],'Only the current surroundings remain established');
  assert.deepEqual(material(result.state),material(before));
});

test('an unordered older set of local objects does not invent which place was meant',()=>{
  const before=follow(['Enter the forest','Follow the smoke']);
  const input='Inspect the pot; inspect the charts; inspect Mara.';
  const result=applyActionPlan(before,input,{version:2,mode:'attempt',clauses:{s0:'attempt',s1:'attempt',s2:'attempt'},
    steps:[{source:'s0',capability:'observe',target:'camp.pot'},{source:'s1',capability:'observe',target:'camp.charts'},
      {source:'s2',capability:'observe',target:'camp.mara'}]});
  delete result.state.memory.events.at(-1).referenceTrail;
  const saved=reload(result.state),reference=resolveActionReference(actionContext(saved),'Look there again.',{capability:'observe'});
  assert.equal(reference.status,'ambiguous');
  assert.deepEqual(new Set(reference.candidates),new Set(['camp.pot','camp.charts']));
  assert.match(reference.reason,/older record does not preserve their order/);
});

test('an engine-supplied discourse cue resolves before old focus without changing observation identity',()=>{
  const before=act(follow(['Enter the forest']),'Inspect the tracks');
  const context={...actionContext(before),discourseReferences:['forest.smoke']};
  // The route association is authored in the world catalog, never supplied by
  // model text or inferred merely because a destination happens to be available.
  assert.equal(resolveActionReference(context,"I'll follow it.",{capability:'move'}).target,'route.camp');
  assert.equal(resolveActionReference(context,'Look at it.',{capability:'observe'}).target,'forest.smoke');
  assert.equal(before.flags.focusId,'forest.tracks','Resolving a clause does not write attention into the save');
});

test('a grounded public route can be followed by reference without treating every object as a route',()=>{
  const context={...actionContext(newGame()),discourseReferences:['route.forest']};
  assert.equal(resolveActionReference(context,'Follow it.',{capability:'move'}).target,'route.forest');
  context.discourseReferences=['crossroads.pines'];
  const unknownRoute=resolveActionReference(context,'Follow it.',{capability:'move'});
  assert.equal(unknownRoute.status,'unavailable');
  assert.equal(unknownRoute.target,'crossroads.pines');
});

test('unavailable cue routes and unordered descriptive mentions cannot select a convenient destination',()=>{
  const initial=actionContext(follow(['Enter the forest']));
  const missing={...initial,entities:initial.entities.filter(entity=>entity.id!=='route.camp'),discourseReferences:['forest.smoke']};
  const unresolved=resolveActionReference(missing,'Follow it.',{capability:'move'});
  assert.equal(unresolved.status,'unavailable');
  assert.equal(unresolved.target,'forest.smoke');
  const context={...initial,discourseReferences:[['forest.smoke','forest.tracks']]};
  const ambiguous=resolveActionReference(context,'Follow it.',{capability:'move'});
  assert.equal(ambiguous.status,'ambiguous');
  assert.deepEqual(new Set(ambiguous.candidates),new Set(['forest.smoke','forest.tracks']));
});

test('an unresolved descriptive subject blocks fallback to an older known object',()=>{
  const before=act(follow(['Enter the forest']),'Inspect the tracks');
  const context={...actionContext(before),discourseReferences:[[]]};
  for(const [input,capability] of [['Follow it.','move'],['Look at it.','observe']]){
    const unresolved=resolveActionReference(context,input,{capability});
    assert.equal(unresolved.status,'missing');
    assert.equal(unresolved.target,undefined,'An absent mentioned subject cannot become the previous tracks');
  }
  context.discourseReferences=['forest.smoke',[]];
  assert.equal(resolveActionReference(context,'Look at it.',{capability:'observe'}).target,'forest.smoke',
    'A genuinely later public antecedent supersedes the earlier unresolved subject');
});
