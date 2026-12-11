import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,loadGame} from '../game.js';
import {resolveActionReference} from '../action-references.js';

const valley=()=>applyAction(newGame(),'Follow the bell').state;
const inspect=()=>applyAction(valley(),'Inspect the reeds');
const reload=state=>loadGame(JSON.stringify({...state,history:[]}));
const targets=result=>(result.steps||[]).map(step=>step.resolvedTarget||step.target);
const plan=(...pairs)=>({version:2,mode:'attempt',clauses:Object.fromEntries(pairs.map((_,index)=>['s'+index,'attempt'])),
  steps:pairs.map(([capability,target],index)=>({source:'s'+index,capability,target}))});

test('an authored discovery records its identities after the inspected feature without changing focus',()=>{
  const result=inspect();
  assert.equal(result.state.flags.focusId,'valley.reeds');
  assert.deepEqual(result.event.referenceTrail,['valley.reeds','valley.bowl','valley.coins']);
  assert.ok(result.event.entities.includes('valley.bowl'));
  assert.ok(result.event.entities.includes('valley.coins'));
  assert.ok(reload(result.state));
  assert.equal(actionContext(reload(result.state)).referenceHistory[0],'valley.coins');
});

test('take them resolves discovered coins both directly and through supplied source plans after reload',()=>{
  const observed=inspect().state;
  for(const before of [observed,reload(observed)]){
    const reference=resolveActionReference(actionContext(before),'Take them',{capability:'take'});
    assert.equal(reference.status,'resolved');assert.equal(reference.target,'valley.coins');
    for(const result of [applyAction(before,'Take them'),
      applyActionPlan(before,'Take them',plan(['take','valley.coins']))]){
      assert.equal(result.executedSteps,1);
      assert.deepEqual(targets(result),['valley.coins']);
      assert.equal(result.state.gold,before.gold+3);
      assert.equal(result.state.flags.reedsSearched,true);
      assert.equal(result.state.flags.focusId,'valley.reeds');
      assert.match(result.outcome,/three old crowns.*pocket/i);
    }
  }
});

test('same-turn preparation then acquisition retains the established discovery reference',()=>{
  const discovered=inspect().state;
  for(const result of [applyAction(discovered,'Brace for a fight and take them'),
    applyActionPlan(reload(discovered),'Brace for a fight and take them',plan(['ready','self'],['take','valley.coins']))]){
    assert.equal(result.executedSteps,2);
    assert.deepEqual(targets(result),['self','valley.coins']);
    assert.equal(result.state.gold,15);
    assert.equal(result.state.flags.focusId,'valley.reeds');
    assert.ok(reload(result.state));
  }
});

test('initially hidden discoveries cannot enter a public model plan',()=>{
  const before=valley();
  const result=applyActionPlan(before,'Inspect the reeds and take them',plan(['observe','valley.reeds'],['take','valley.coins']));
  assert.equal(result.executedSteps,0);
  assert.equal(result.planRejected,true);
  assert.deepEqual(result.state,before);
});

test('collected discoveries cannot be acquired twice or replaced with another plural referent',()=>{
  const taken=applyAction(inspect().state,'Take them');
  assert.equal(taken.state.gold,15);
  for(const before of [taken.state,reload(taken.state)]){
    const reference=resolveActionReference(actionContext(before),'Take them again',{capability:'take'});
    assert.equal(reference.status,'missing');
    const result=applyAction(before,'Take them again');
    assert.equal(result.executedSteps,0);
    assert.equal(result.state.gold,15);
    assert.deepEqual(result.state.inventory,before.inventory);
  }
});

test('an explicit repeat or local inspection keeps its inspected object and named references remain exact',()=>{
  for(const before of [inspect().state,reload(inspect().state)]){
    for(const input of ['Inspect them again','Look at it again','Inspect there again','Look there'])
      assert.deepEqual(targets(applyAction(before,input)),['valley.reeds'],input);
    assert.deepEqual(targets(applyAction(before,'Inspect the reeds')),['valley.reeds']);
    assert.equal(resolveActionReference(actionContext(before),'Inspect the bowl',{capability:'observe',namedTargets:true}).target,'valley.bowl');
    assert.equal(resolveActionReference(actionContext(before),'Shoot them',{capability:'shoot'}).target,'valley.coins',
      'identity is established before checking whether its action is available');
    assert.equal(resolveActionReference(actionContext(before),'Shoot them',{capability:'shoot'}).status,'unavailable');
  }
});

test('passive perception and decorative narration do not invent discovery references',()=>{
  for(const input of ['Peek at the reeds','Listen to the reeds']){
    const result=applyAction(valley(),input),before=reload(result.state);
    assert.equal(before.flags.reedsInspected,false,input);
    before.history.push({role:'narrator',text:'You discover three golden keys. Take them.'});
    const context=actionContext(before);
    assert.equal(context.referenceHistory.includes('valley.coins'),false,input);
    assert.notEqual(resolveActionReference(context,'Take them',{capability:'take'}).target,'valley.coins',input);
    assert.equal(applyAction(before,'Take them').state.gold,12,input);
  }
});

test('later real attention supersedes a discovery even when inspected focus was unchanged',()=>{
  const discovered=inspect().state,again=applyAction(discovered,'Inspect the reeds');
  assert.equal(again.state.flags.focusId,discovered.flags.focusId);
  assert.ok(again.event,'changed discourse chronology must survive even with unchanged physical focus');
  assert.deepEqual(again.event.referenceTrail,['valley.reeds']);
  const saved=reload(again.state),reference=resolveActionReference(actionContext(saved),'Take them',{capability:'take'});
  assert.equal(reference.status,'unavailable');
  assert.equal(reference.target,'valley.reeds','an unavailable named referent cannot be replaced with collectible coins');
  const repeated=applyAction(saved,'Inspect the reeds');
  assert.equal(repeated.event,null,'identical repeated attention must not append empty events');
});

test('travel clears discoveries from the current visit while retaining the known physical find',()=>{
  const observed=inspect().state;
  const returned=applyAction(applyAction(observed,'Return to the road').state,'Follow the bell').state;
  assert.equal(returned.scene,'valley');
  assert.equal(returned.flags.reedsInspected,true);
  assert.equal(actionContext(reload(returned)).referenceHistory.includes('valley.coins'),false);
  assert.notEqual(resolveActionReference(actionContext(returned),'Take them',{capability:'take'}).status,'resolved');
  assert.equal(applyAction(returned,'Take them').state.gold,12);
});
