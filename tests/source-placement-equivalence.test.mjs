import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyActionPlan,actionContext} from '../game.js';
import {parseActionPlan,uncommittedPlanFeedback} from '../action-plan.js';
import {normalizeSourcePlacement,planningRestrictionsFor} from '../action-contracts.js';
import {materialSnapshot} from '../world-memory.js';

const at=scene=>({...newGame(),scene});
const step=(source,capability,target)=>({source,capability,target});
const plan=(clauses,steps)=>({version:2,mode:'attempt',clauses,steps});
const raw='I sink into a crouch behind the reeds beside the path.';
const pair=[step('s0','crouch','self'),step('s0','conceal','valley.cover')];

test('the exact redundant posture-cover pair executes one authored conceal while retaining its full original proposal',()=>{
  const state=at('valley'),before=JSON.stringify(state),proposal=plan({s0:'attempt'},pair);
  const result=applyActionPlan(state,raw,proposal),single=applyActionPlan(state,raw,plan({s0:'attempt'},[pair[1]]));
  assert.deepEqual(parseActionPlan(JSON.stringify(proposal),{context:actionContext(state,raw)}),proposal);
  assert.deepEqual(result.plan,proposal);assert.equal(result.executedSteps,1);
  assert.equal(result.completedClauses,1);assert.deepEqual(result.completedSourceIds,['s0']);
  assert.deepEqual(result.normalizations,[{kind:'redundant_crouch_before_conceal',sourceStepIndexes:[0,1],source:'s0'}]);
  assert.deepEqual(materialSnapshot(result.state),materialSnapshot(single.state));
  assert.equal(result.state.flags.coverId,'valley.cover');assert.equal(result.state.flags.posture,'crouched');
  assert.equal(result.state.turn,state.turn+1);assert.equal(result.state.memory.events.length,state.memory.events.length+1);
  assert.equal(result.state.history.length,state.history.length+2);assert.equal(JSON.stringify(state),before);
  assert.equal(uncommittedPlanFeedback(state,result),null);
});

test('lone posture, intervening actions, cross-source placement and additional duplicates are not collapsed',()=>{
  const state=at('valley');
  for(const steps of [[pair[0]],[pair[0],step('s0','observe','valley.chapel'),pair[1]],[pair[0],pair[0],pair[1]]]){
    const result=applyActionPlan(state,raw,plan({s0:'attempt'},steps));
    assert.equal(result.executedSteps,0);assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state));
  }
  const separate=raw+' I hide behind the reeds.';
  const result=applyActionPlan(state,separate,plan({s0:'attempt',s1:'attempt'},[pair[0],step('s1','conceal','valley.cover')]));
  assert.equal(result.executedSteps,0);assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state));
  assert.deepEqual(normalizeSourcePlacement(state,'I settle into position.',pair).reductions,[]);
  assert.deepEqual(normalizeSourcePlacement(state,raw,[pair[0],step('s0','conceal','bridge.cover')]).reductions,[]);
});

test('original refusals and object constraints are validated before any equivalent placement reduction',()=>{
  const state=at('valley');
  const refusal='Do not crouch for this whole turn. '+raw;
  const denied=applyActionPlan(state,refusal,plan({s0:'cancel',s1:'attempt'},pair.map(item=>({...item,source:'s1'}))));
  assert.equal(denied.executedSteps,0);assert.deepEqual(materialSnapshot(denied.state),materialSnapshot(state));
  assert.match(denied.outcome,/explicitly refused|conflicts/i);
  const untouched=raw.replace(/\.$/,' without touching the reeds.');
  const restrictions=planningRestrictionsFor(actionContext(state,untouched))[0];
  assert.deepEqual(restrictions.restrictions.find(rule=>rule.doNotTouch),{doNotTouch:['valley.reeds','valley.cover']});
  assert.ok(restrictions.forbidden.some(item=>item.capability==='conceal'&&item.target==='valley.cover'));
  assert.ok(!restrictions.forbidden.some(item=>item.capability==='observe'&&item.target==='valley.reeds'));
  const blocked=applyActionPlan(state,untouched,plan({s0:'attempt'},pair));
  assert.equal(blocked.executedSteps,0);assert.deepEqual(materialSnapshot(blocked.state),materialSnapshot(state));
  assert.match(blocked.outcome,/not to touch|manipulate/i);
  for(const suffix of ['but keep myself standing','but do not crouch for this whole turn','without crouching']){
    const input=raw.replace(/\.$/,' '+suffix+'.');
    for(const steps of [pair,[pair[1]]]){
      const constrained=applyActionPlan(state,input,plan({s0:'attempt'},steps));
      assert.equal(constrained.executedSteps,0,input);assert.deepEqual(materialSnapshot(constrained.state),materialSnapshot(state),input);
      assert.match(constrained.outcome,/posture.*(?:preserve|refused)|posture you/i,input);
    }
  }
  const ordinary='Do not crouch. '+raw;
  const renewed=applyActionPlan(state,ordinary,plan({s0:'cancel',s1:'attempt'},[step('s1','conceal','valley.cover')]));
  assert.equal(renewed.executedSteps,1,'An ordinary earlier cancellation does not forbid a later independent positive request');
});

test('source coverage rejects missing or extra semantics before effects and counts complete sources',()=>{
  const state=at('valley');
  const partial=applyActionPlan(state,raw,plan({s0:'attempt'},[pair[1],pair[0]]));
  // This reversed pair adds an unrequested posture operation. Whole-plan
  // semantic admission now rejects it before the conceal prefix can commit.
  assert.equal(partial.executedSteps,0);assert.equal(partial.state.flags.coverId,state.flags.coverId);
  assert.deepEqual(materialSnapshot(partial.state),materialSnapshot(state));
  const unknown='I settle behind the reeds and listen for activity.';
  const complete=applyActionPlan(state,unknown,plan({s0:'attempt'},[pair[1],step('s0','listen','here')]));
  assert.equal(complete.executedSteps,2);assert.equal(complete.completedClauses,1);
  assert.deepEqual(complete.completedSourceIds,['s0']);
  for(const [scene,input,first,assertEffect] of [
    ['bridge','Pay Gorren. I conjure a shield.',step('s0','pay','bridge.ogre'),(before,after)=>assert.equal(after.gold,before.gold-3)],
    ['fortress','Force the hatch with my sword hilt. I conjure a shield.',step('s0','force','fortress.hatch'),(before,after)=>assert.equal(after.hp,before.hp-3)]
  ]){
    const before=at(scene),result=applyActionPlan(before,input,plan({s0:'attempt',s1:'attempt'},[first,step('s1','observe','here')]));
    // An invented observation cannot stand in for the second requested act.
    // Reject that semantic proposal before spending or forcing the hatch.
    assert.equal(result.executedSteps,0,input);assert.deepEqual(materialSnapshot(result.state),materialSnapshot(before),input);
  }
});
