import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,actionContext} from '../game.js';
import {interpretPCAction,MAX_PLANNER_ATTEMPTS} from '../action-interpreter.js';

const at=scene=>({...newGame(),scene});
const plan=(clauses,steps=[])=>({version:2,mode:steps.length?'attempt':'clarify',clauses,steps});
const step=(source,capability,target)=>({source,capability,target});
const response=(value,finishReason='stop')=>({text:typeof value==='string'?value:JSON.stringify(value),finishReason});

test('one malformed proposal can be repaired against the unchanged request and state',async()=>{
  const state=at('bridge'),before=structuredClone(state),action='I squint at that rusty loop.';
  const wrong='{"version":2,"mode":"attempt","steps":[';
  const corrected=plan({s0:'attempt'},[step('s0','observe','bridge.chain')]);
  const calls=[];
  const result=await interpretPCAction(state,action,{generate:async(messages,options)=>{
    calls.push({messages:structuredClone(messages),options:structuredClone(options)});
    return response(calls.length===1?wrong:corrected);
  }});
  assert.equal(calls.length,2);assert.equal(MAX_PLANNER_ATTEMPTS,2);
  assert.deepEqual(state,before,'Both attempts are previews; the caller owns commit and confirmation');
  assert.equal(result.repairUsed,true);assert.equal(result.attempts[0].response.text,wrong);
  assert.equal(result.planned.executedSteps,1);assert.equal(result.planned.state.flags.bridgeInspected,true);
  assert.match(result.planned.outcome,/chain|hoist/);
  assert.ok(calls[1].messages.at(-1).content.includes(JSON.stringify(wrong)),'The exact rejected response is retained as data');
  assert.ok(calls.every(call=>call.messages.at(-1).content.includes(action)));
  assert.deepEqual(calls[1].options,calls[0].options,'Repair retains schema, temperature and output limit');
});

test('a second invalid proposal ends without a third attempt or invented game result',async()=>{
  const state=at('bridge'),before=structuredClone(state);let calls=0;
  const result=await interpretPCAction(state,'I squint at that rusty loop.',{generate:async()=>{calls++;return response('{"gold":9999}');}});
  assert.equal(calls,2);assert.equal(result.attempts.length,2);assert.equal(result.plan,null);assert.equal(result.planned,null);
  assert.deepEqual(state,before);
});

test('a repair transport failure preserves both attempt records and cannot commit a plan',async()=>{
  const state=at('bridge'),before=structuredClone(state);let calls=0;
  const result=await interpretPCAction(state,'I squint at that rusty loop.',{generate:async()=>{
    if(++calls===1)return response('{"gold":9999}');
    throw new Error('Connection interrupted');
  }});
  assert.equal(calls,2);assert.equal(result.attempts.length,2);assert.equal(result.plan,null);assert.equal(result.planned,null);
  assert.equal(result.attempts[1].phase,'repair');assert.equal(result.attempts[1].error,'Connection interrupted');
  assert.equal(result.repairUsed,true);assert.deepEqual(state,before);
});

test('a normally completed request for clarification is respected without a quality reroll',async()=>{
  let calls=0;
  const result=await interpretPCAction(at('bridge'),'I hum an old tune to shift the suspended slab.',{
    generate:async()=>{calls++;return response(plan({s0:'clarify'}));}
  });
  assert.equal(calls,1);assert.equal(result.repairUsed,false);assert.equal(result.plan.mode,'clarify');
  assert.equal(result.planned.recordedClarification,true);
});

test('repair clarification retains a specific unmet payment explanation',async()=>{
  let calls=0;
  const result=await interpretPCAction(at('bridge'),'I pay only two crowns.',{generate:async()=>{
    return response(++calls===1?plan({s0:'attempt'},[step('s0','pay','bridge.ogre')]):plan({s0:'clarify'}));
  }});
  assert.equal(calls,2);assert.equal(result.planned.recordedClarification,true);
  assert.match(result.planned.outcome,/3 crowns/);assert.equal(result.planned.state.gold,12);
  assert.equal(result.attempts[1].plan.mode,'clarify','The actual second answer remains visible in diagnostics');
});

test('incomplete transport is retained without starting a repair',async()=>{
  for(const finishReason of ['length',null]){
    let calls=0;
    const result=await interpretPCAction(at('bridge'),'I squint at that rusty loop.',{
      generate:async()=>{calls++;return response(plan({s0:'attempt'},[step('s0','observe','bridge.chain')]),finishReason);}
    });
    assert.equal(calls,1);assert.equal(result.plan,null);assert.equal(result.planned,null);
    assert.equal(result.attempts[0].response.finishReason,finishReason);
  }
});

test('an actual blocked crossing is a physical attempt, not an invitation to replan',async()=>{
  let calls=0;const state=at('bridge'),before=structuredClone(state);
  const result=await interpretPCAction(state,'Cross to the keep.',{generate:async()=>{
    calls++;return response(plan({s0:'attempt'},[step('s0','move','route.fortress')]));
  }});
  assert.equal(calls,1);assert.equal(result.planned.executedSteps,1);
  assert.equal(result.planned.steps[0].succeeded,false);assert.equal(result.planned.state.scene,'bridge');
  assert.deepEqual(state,before);
});

test('a completed observation before a blocked crossing is preserved without replanning the prefix',async()=>{
  const state=at('bridge'),action='Look at the chain, then cross to the keep.';
  assert.equal(actionContext(state,action).sourceClauses.length,2);
  let calls=0;
  const result=await interpretPCAction(state,action,{generate:async()=>{
    calls++;return response(plan({s0:'attempt',s1:'attempt'},[step('s0','observe','bridge.chain'),step('s1','move','route.fortress')]));
  }});
  assert.equal(calls,1);assert.equal(result.planned.state.flags.bridgeInspected,true);
  assert.equal(result.planned.state.scene,'bridge');assert.equal(result.planned.executedSteps,2);
  assert.match(result.planned.outcome,/earlier completed parts remain/);
});
