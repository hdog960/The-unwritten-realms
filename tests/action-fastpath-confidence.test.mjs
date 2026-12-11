import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,actionContext} from '../game.js';
import {naturalActionPlan} from '../action-runtime.js';
import {getSceneEntity} from '../world-affordances.js';

const bridge=()=>applyAction(newGame(),'Approach the bridge').state;

// These are diagnosed failures from the frozen evaluation, not new held-out
// evidence. Their old scores must not be changed after this regression passes.
test('diagnostic H04: an unexplained exclusion cannot make the fast path select the excluded chain',()=>{
  const state=bridge(),before=structuredClone(state);
  const raw='Check his club, leaving the chain alone.';
  assert.equal(naturalActionPlan(state,raw,'inspect'),null);
  const result=applyAction(state,raw);
  assert.equal(result.freeform,true);
  assert.equal(result.state.flags.bridgeInspected,before.flags.bridgeInspected);
  assert.notEqual(result.state.flags.focusId,'bridge.chain');
});

test('Gorren’s visible weapon has its own owned-object identity and no player-item affordance',()=>{
  const state=bridge(),club=getSceneEntity(state,'bridge.club');
  assert.ok(club?.visible);assert.equal(club.owner,'bridge.ogre');
  assert.match(club.description,/Gorren.*carr|carri.*Gorren/i);
  assert.ok(!club.capabilities.includes('take'));
  assert.equal(actionContext(state).capabilities.find(c=>c.id==='observe').targetIds.includes('bridge.club'),true);
  for(const phrase of ['Check his club','Examine the iron-bound club','Look at Gorren’s club']){
    const result=naturalActionPlan(state,phrase,'inspect');
    assert.deepEqual(result?.steps,[{capability:'observe',target:'bridge.club'}],phrase);
  }
});

test('unexplained action clauses and qualifiers route to interpretation across perception families',()=>{
  const state=bridge();
  const heads=['Look at the chain','Examine the hoist','Listen toward the ravine','Peek at Gorren'];
  const tails=['; I negotiate a new bargain',' while calculating a binding oath',' after rearranging the stones',
    ', leaving the club alone',' and silently pocket the peg'];
  for(const head of heads)for(const tail of tails){
    assert.equal(naturalActionPlan(state,head+tail,'inspect'),null,head+tail);
  }
});

test('supported named perception remains fast across harmless manner and article variations',()=>{
  const state=bridge();
  for(const verb of ['look at','inspect','examine','observe'])for(const manner of ['','carefully ','quietly ']){
    const raw='I '+manner+verb+' the chain';
    assert.deepEqual(naturalActionPlan(state,raw,'inspect')?.steps,[{capability:'observe',target:'bridge.chain'}],raw);
  }
  assert.deepEqual(naturalActionPlan(state,'I crouch then listen','action')?.steps,
    [{capability:'crouch',target:'self'},{capability:'listen',target:'here'}]);
});

test('a visible owned object disappears with its owner instead of becoming invented loot',()=>{
  const state=bridge();state.flags.ogre='fled';state.flags.ogrePosition='away';
  assert.equal(getSceneEntity(state,'bridge.club').visible,false);
  assert.equal(naturalActionPlan(state,'Check his club','inspect'),null);
  assert.deepEqual(state.inventory,['Rusty sword','Travel cloak','Dried rations']);
});

test('an explicit excluded public object cannot remain the fast path target',()=>{
  const state=bridge();
  for(const noun of ['chain','hoist','Gorren','club']){
    assert.equal(naturalActionPlan(state,'Inspect the '+noun+', not the '+noun,'inspect'),null,noun);
  }
});
