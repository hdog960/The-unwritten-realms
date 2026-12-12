import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,actionContext,applyActionPlan} from '../game.js';
import {validateActionRequest,planningRestrictionsFor} from '../action-contracts.js';
import {actionPlanFormat,buildActionPlanPrompt,uncommittedPlanFeedback,ACTION_PLAN_LIMITS} from '../action-plan.js';
import {interpretPCAction} from '../action-interpreter.js';
import {materialSnapshot} from '../world-memory.js';

const step=(source,capability,target)=>({source,capability,target});
const plan=(clauses,steps)=>({version:2,mode:'attempt',clauses,steps});
const one=(capability,target='crossroads.noise')=>plan({s0:'attempt'},[step('s0',capability,target)]);
function can(context,source,capability,target){
  const schema=JSON.parse(actionPlanFormat(context).schema);
  return (schema.oneOf||[schema]).some(root=>root.properties?.mode?.const==='attempt'&&
    root.properties.steps.items.oneOf.some(row=>row.properties.source.enum.includes(source)&&
      row.properties.capability.enum.includes(capability)&&row.properties.target.enum.includes(target)));
}
const visualRule=(context,source)=>planningRestrictionsFor(context).find(row=>row.source===source)?.restrictions
  .some(rule=>rule.forbid?.includes('listen'))||false;

test('operative gaze and body orientation with a visual purpose cannot be reduced to listening',()=>{
  // This checks method agreement, not every reference grammar. The engine
  // separately still mistakes "my gaze" for a carried possession; that
  // deferred execution failure is preserved in the evaluation evidence.
  const state=newGame(),before=structuredClone(state);
  for(const input of [
    'I direct my gaze toward the sound behind me.',
    'I pivot to see what moved behind me.',
    'I swivel my body to identify the source of that snapping.',
    'I rotate my head to inspect the place where the branch snapped.',
    'Without closing my eyes, I pivot to see what moved.',
    'I pivot to see what moved, without listening for it.'
  ]){
    const context=actionContext(state,input),agreement=validateActionRequest(state,input,one('listen'));
    assert.equal(agreement.allowed,false,input);
    assert.match(agreement.reason,/look|visual/i);
    assert.equal(validateActionRequest(state,input,one('observe')).allowed,true,input);
    assert.equal(can(context,'s0','listen','crossroads.noise'),false,input);
    assert.equal(can(context,'s0','observe','crossroads.noise'),true,input);
    assert.equal(visualRule(context,'s0'),true,input);
  }
  assert.deepEqual(state,before);
});

// Preserve the real failed proposal: replay establishes admission behavior,
// not whether a language model will produce a different answer next time.
const recordedInput='I keep my feet planted and turn to find out what snapped that branch.';
test('the recorded listen substitution is rejected before focus, discovery or other game effects',()=>{
  const before=newGame(),saved=structuredClone(before),wrong=one('listen');
  const result=applyActionPlan(before,recordedInput,wrong);
  assert.equal(result.executedSteps,0);
  assert.equal(result.planRejected,true);
  assert.equal(result.recordedClarification,true);
  assert.deepEqual(result.steps,[]);assert.equal(result.event,null);
  assert.deepEqual(materialSnapshot(result.state),materialSnapshot(before));
  assert.deepEqual(result.state.flags,before.flags);
  assert.deepEqual(result.state.memory,before.memory);
  assert.deepEqual(result.plan,wrong,'The rejected model choice remains evidence, not a rewritten observation');
  const feedback=uncommittedPlanFeedback(before,result);
  assert.equal(feedback?.stage,'admission');assert.match(feedback.reason,/look|visual/i);
  const correct=applyActionPlan(before,recordedInput,one('observe'));
  assert.equal(correct.executedSteps,1);assert.equal(correct.state.flags.noiseInvestigated,true);
  assert.equal(correct.state.scene,before.scene);assert.deepEqual(before,saved);
});

test('explicit hearing methods and closed-eye restrictions do not acquire an invented visual action',()=>{
  const state=newGame();
  for(const input of [
    'I pivot toward the noise to listen closely.',
    'I turn to hear the sound behind me.',
    'I turn to find out what moved by listening alone.',
    'I pivot to find out what happened by ear.',
    'I keep my eyes closed and turn to find out what made the sound.',
    'I close my eyes and turn to find out what made the sound.',
    'I shut my eyes and turn to find out what made the sound.',
    'I turn my eyes toward the bell while listening to the noise.',
    'I turn to identify the source of the sound without looking.',
    'I only listen to the sound behind me.'
  ]){
    const context=actionContext(state,input);
    assert.equal(visualRule(context,'s0'),false,input);
    assert.equal(validateActionRequest(state,input,one('listen')).allowed,true,input);
    assert.equal(can(context,'s0','listen','crossroads.noise'),true,input);
  }
});

test('a mixed visual and auditory source retains both requested senses',()=>{
  const state=newGame(),input='I turn toward the ferns to see what moved, then listen for another snap.';
  const context=actionContext(state,input);
  assert.equal(context.sourceClauses.length,1);
  assert.equal(can(context,'s0','listen','crossroads.noise'),true);
  assert.equal(can(context,'s0','observe','crossroads.noise'),true);
  const result=applyActionPlan(state,input,plan({s0:'attempt'},[
    step('s0','observe','crossroads.noise'),step('s0','listen','crossroads.noise')
  ]));
  assert.equal(result.executedSteps,2);assert.equal(result.state.flags.noiseInvestigated,true);
});

test('visual method admission is scoped to its source and cannot remove a later hearing request',()=>{
  const state=newGame(),input='I pivot to see what made the sound behind me. I listen to the bell.';
  const context=actionContext(state,input);
  assert.equal(can(context,'s0','listen','crossroads.noise'),false);
  assert.equal(can(context,'s1','listen','crossroads.bell'),true);
  const result=applyActionPlan(state,input,plan({s0:'attempt',s1:'attempt'},[
    step('s0','observe','crossroads.noise'),step('s1','listen','crossroads.bell')
  ]));
  assert.equal(result.executedSteps,2);assert.equal(result.state.flags.noiseInvestigated,true);
  assert.equal(result.state.flags.focusId,'crossroads.bell');
});

test('quoted, reported, promised, hypothetical and negated orientation does not establish a present visual method',()=>{
  const state=newGame();
  for(const prefix of [
    'I say "I turn to see what moved."',
    'I report that I turn to see what moved.',
    'I promise to turn to see what moved.',
    'If I hear it again, I will turn to see what moved.',
    'Could I turn to see what moved?',
    'I do not turn to see what moved.'
  ]){
    const input=prefix+' I listen for the bell.',context=actionContext(state,input);
    const last=context.sourceClauses.at(-1);
    assert.ok(context.sourceClauses[0].guard,prefix);
    assert.equal(visualRule(context,context.sourceClauses[0].id),false,prefix);
    assert.equal(can(context,last.id,'listen','crossroads.bell'),true,prefix);
  }
});

test('mechanical turning, mental idioms and an unexplained turn do not imply a visual method',()=>{
  const state={...newGame(),scene:'bridge'};
  for(const input of [
    'I turn the hoist to see the slab move.',
    'I rotate the crank to identify the cause of its resistance.',
    'I turn my attention to the sound.',
    'I turn toward the noise.',
    'I want to know what made the sound.'
  ]){
    const context=actionContext(state,input);
    assert.equal(visualRule(context,'s0'),false,input);
    assert.equal(can(context,'s0','listen','here'),true,input);
  }
});

test('the existing single admission repair can correct the method without committing the failed preview',async()=>{
  const state=newGame(),before=structuredClone(state),wrong=one('listen'),correct=one('observe');
  const calls=[];
  const result=await interpretPCAction(state,recordedInput,{generate:async(messages,options)=>{
    calls.push({messages,options});
    return {text:JSON.stringify(calls.length===1?wrong:correct),finishReason:'stop'};
  }});
  assert.equal(calls.length,2);assert.equal(result.repairUsed,true);
  assert.deepEqual(result.attempts[0].plan,wrong);
  assert.equal(result.attempts[0].feedback?.stage,'admission');
  assert.match(result.attempts[0].feedback.reason,/look|visual/i);
  assert.equal(result.planned.executedSteps,1);assert.equal(result.planned.state.flags.noiseInvestigated,true);
  assert.deepEqual(state,before);
  assert.deepEqual(calls[1].options,calls[0].options);
  assert.ok(calls[1].messages.at(-1).content.includes(JSON.stringify(JSON.stringify(wrong))));
});

test('visual restrictions reuse compact source metadata without losing required facts or increasing the context ceiling',()=>{
  const state={...newGame(),scene:'bridge'};
  state.inventory.push('Hunting bow','Arrow','Rope','Sturdy branch','Silver moon charm','Charcoal star map','Dark moon shard');
  Object.assign(state.flags,{bridgeInspected:true,posture:'crouched',coverId:'bridge.cover',focusId:'bridge.peg'});
  const input=Array(8).fill('I turn my gaze toward the chain.').join(' ').padEnd(400,' ');
  const context=actionContext(state,input),prompt=buildActionPlanPrompt(input,context),packet=JSON.parse(prompt[1].content);
  assert.equal(ACTION_PLAN_LIMITS.pcPromptChars,8000);
  assert.ok(prompt.reduce((length,message)=>length+message.content.length,0)<=8000);
  assert.deepEqual(packet.source_clauses,context.sourceClauses.map(source=>[source.id,source.text]));
  assert.deepEqual(packet.current_public_facts.source_restrictions,[[context.sourceClauses.map(source=>source.id),[{forbid:['listen']}]]]);
  assert.deepEqual(actionPlanFormat(JSON.parse(JSON.stringify(context))),actionPlanFormat(context));
});
