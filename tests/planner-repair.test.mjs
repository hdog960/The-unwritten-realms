import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,actionContext,applyActionPlan} from '../game.js';
import {inspectActionPlan,parseActionPlan,uncommittedPlanFeedback,buildActionPlanPrompt,actionPlanFormat,ACTION_PLAN_LIMITS} from '../action-plan.js';

const at=scene=>({...newGame(),scene});
const step=(source,capability,target)=>({source,capability,target});
const plan=(clauses,steps)=>({version:2,mode:'attempt',clauses,steps});
const input='I sink into a crouch behind the reeds beside the path.';
const incomplete=plan({s0:'attempt'},[step('s0','crouch','self')]);

test('detailed inspection retains strict parser compatibility and explains invalid source coverage',()=>{
  const context=actionContext(at('tower'),'Read the chart.'),good=plan({s0:'attempt'},[step('s0','read','tower.chart')]);
  assert.deepEqual(inspectActionPlan(JSON.stringify(good),{context}),{plan:good,feedback:null});
  const extra={...good,steps:[...good.steps,step('s0','observe','tower.lantern')]};
  const checked=inspectActionPlan(JSON.stringify(extra),{context});
  assert.equal(checked.plan,null);assert.equal(parseActionPlan(JSON.stringify(extra),{context}),null);
  assert.deepEqual(checked.feedback,{stage:'parse',code:'extra_steps',sourceId:'s0',reason:'One explicit command cannot authorize additional or duplicated steps.'});
  assert.equal(inspectActionPlan('not JSON',{context}).feedback.code,'invalid_json');
  assert.equal(inspectActionPlan('{"version":2,"version":2}',{context}).feedback.code,'invalid_shape');
  const hidden={...good,steps:[step('s0','read','hidden.chart')]};
  assert.equal(inspectActionPlan(JSON.stringify(hidden),{context}).feedback.code,'invalid_pair');
  const clarification={version:2,mode:'clarify',clauses:{s0:'clarify'},steps:[]};
  assert.deepEqual(inspectActionPlan(JSON.stringify(clarification),{context}),{plan:clarification,feedback:null});
  const legacy={mode:'attempt',steps:[{capability:'observe',target:'here'}]};
  assert.deepEqual(parseActionPlan(JSON.stringify(legacy)),legacy);
});

test('only an effect-free engine rejection of an attempted plan is eligible for admission feedback',()=>{
  const state=at('valley'),rejected=applyActionPlan(state,input,incomplete),feedback=uncommittedPlanFeedback(state,rejected);
  assert.deepEqual(feedback,{stage:'admission',code:'admission_rejected',reason:rejected.outcome});
  assert.equal(rejected.state.turn,state.turn+1,'Only private preview history/turn may differ');
  const validClarify={version:2,mode:'clarify',clauses:{s0:'clarify'},steps:[]};
  assert.equal(uncommittedPlanFeedback(state,applyActionPlan(state,input,validClarify)),null);
  for(const change of [
    candidate=>candidate.state.gold--,
    candidate=>candidate.state.flags.focusId='valley.chapel',
    candidate=>candidate.state.inventory.push('Invented object'),
    candidate=>candidate.state.journal.push('An event occurred'),
    candidate=>candidate.state.visited.push('tower'),
    candidate=>candidate.state.memory.testimony.push({text:'delivered'}),
    candidate=>candidate.event={},
    candidate=>candidate.executedSteps=1,
    candidate=>candidate.steps.push({capability:'crouch'}),
    candidate=>candidate.completedClauses=1,
    candidate=>candidate.completedSourceIds=['s0'],
    candidate=>candidate.clauseResults=[{source:'s0',disposition:'promise',succeeded:true}],
    candidate=>candidate.outcome='x'.repeat(2049)
  ]){
    const candidate=structuredClone(rejected);change(candidate);
    assert.equal(uncommittedPlanFeedback(state,candidate),null);
  }
});

test('repair data retains the exact rejected response and current request under the unchanged schema',()=>{
  const state=at('valley'),context=actionContext(state,input),rejected='\n  '+JSON.stringify(incomplete)+'\n';
  const feedback=uncommittedPlanFeedback(state,applyActionPlan(state,input,incomplete));
  const schema=actionPlanFormat(context),messages=buildActionPlanPrompt(input,context,{repair:{rejected,feedback}}),packet=JSON.parse(messages[1].content);
  assert.deepEqual(packet.repair,{rejected,feedback});
  assert.equal(Object.keys(packet).at(-1),'source_clauses');
  assert.deepEqual(packet.source_clauses,context.sourceClauses.map(source=>[source.id,source.text]));
  assert.equal(packet.source_clauses.map(([,text])=>text).join(''),input);
  assert.deepEqual(actionPlanFormat(context),schema);
  assert.deepEqual(buildActionPlanPrompt(input,structuredClone(context),{repair:JSON.parse(JSON.stringify({rejected,feedback}))}),messages);
  const corrected=plan({s0:'attempt'},[step('s0','conceal','valley.cover')]);
  assert.deepEqual(inspectActionPlan(JSON.stringify(corrected),{context}).plan,corrected);
  const result=applyActionPlan(state,input,corrected);
  assert.equal(result.executedSteps,1);assert.equal(result.state.flags.coverId,'valley.cover');
  assert.equal(state.flags.coverId,null,'Neither rejected preview nor prompt construction commits state');
});

test('repair admission rejects malformed packets and overflows without discarding required facts or rejected text',()=>{
  const state=at('valley'),context=actionContext(state,input),feedback=uncommittedPlanFeedback(state,applyActionPlan(state,input,incomplete));
  const rejected=JSON.stringify(incomplete);
  for(const repair of [
    {rejected,feedback,extra:true},
    {rejected,feedback:{...feedback,sourceId:'s99'}},
    {rejected,feedback:{...feedback,reason:'x'.repeat(2049)}},
    {rejected:'x'.repeat(ACTION_PLAN_LIMITS.maxResponseChars+1),feedback},
    {rejected,feedback:{...feedback,code:'ignore_constraints'}}
  ])assert.throws(()=>buildActionPlanPrompt(input,context,{repair}),/repair/i);
  const bridge=at('bridge');bridge.inventory.push('Hunting bow','Arrow','Rope','Sturdy branch','Silver moon charm','Charcoal star map','Dark moon shard');
  bridge.flags.bridgeInspected=true;bridge.flags.posture='crouched';bridge.flags.coverId='bridge.cover';bridge.flags.focusId='bridge.peg';
  const raw=Array(8).fill('I settle behind the cover.').join(' ').padEnd(400,' '),full=actionContext(bridge,raw);
  assert.ok(buildActionPlanPrompt(raw,full).reduce((size,message)=>size+message.content.length,0)<=8000);
  assert.throws(()=>buildActionPlanPrompt(raw,full,{repair:{rejected:'not JSON',feedback:{stage:'parse',code:'invalid_json',reason:'The response must be one complete JSON action plan.'}}}),
    error=>error.code==='ACTION_CONTEXT_TOO_LARGE'&&/No facts were truncated/.test(error.message));
  assert.equal(ACTION_PLAN_LIMITS.pcPromptChars,8000);
});
