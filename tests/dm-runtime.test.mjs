import test from 'node:test';
import assert from 'node:assert/strict';
import { getModelProfile, MODEL_PROFILES, mobileModelAppConfig, mobileCompletionRequest, generateMobileResult } from '../mobile-llm.js';
import { compactAIMessages } from '../ai-safety.js';

test('the ordinary adventure keeps its 360M default and has room for a complete description', () => {
  const p = getModelProfile();
  assert.equal(p.modelId, 'SmolLM2-360M-Instruct-q4f16_1-MLC');
  assert.equal(p.contextTokens, 1024);
  assert.equal(p.prefillTokens, 128);
  assert.equal(mobileCompletionRequest([{role:'user',content:'Describe the bridge.'}]).max_tokens, 256);
  assert.throws(() => getModelProfile('arbitrary-remote-server'), /Unknown/);
});
test('candidate configuration preserves the runtime official stop tokens and recurrent-state settings', () => {
  const p = getModelProfile('qwen08');
  const official = {model_list:[{model_id:p.modelId,model:'https://huggingface.co/mlc-ai/example',model_lib:'https://example.test/model.wasm',overrides:{context_window_size:4096,max_history_size:1,conv_config:{stop_token_ids:[248046,248044]}}}]};
  const result = mobileModelAppConfig(official,'qwen08').model_list[0];
  assert.deepEqual(result.overrides.conv_config.stop_token_ids,[248046,248044]);
  assert.equal(result.overrides.max_history_size,1);
  assert.equal(result.overrides.prefill_chunk_size,128);
  assert.equal(official.model_list[0].overrides.context_window_size,4096);
});
test('model requests disable candidate thinking and preserve JSON task constraints', () => {
  const request = mobileCompletionRequest([{role:'user',content:'Classify this question.'}],{profileId:'qwen08',responseFormat:{type:'json_object'},seed:73,maxTokens:120});
  assert.equal(request.extra_body.enable_thinking,false);
  assert.equal(Object.hasOwn(request,'enable_thinking'),false);
  assert.deepEqual(request.response_format,{type:'json_object'});
  assert.equal(request.seed,73);
  assert.equal(request.max_tokens,120);
});
test('oversized context fails visibly without slicing away the target or negation', () => {
  const messages=[{role:'system',content:'Describe only facts.'},{role:'user',content:'Do not attack. '+ 'x'.repeat(9000)+' Target: chain.'}];
  assert.throws(()=>compactAIMessages(messages),/context|budget/i);
  assert.ok(messages[1].content.endsWith('Target: chain.'));
  assert.deepEqual(compactAIMessages([{role:'user',content:'Do not shoot Gorren.'}]),[{role:'user',content:'Do not shoot Gorren.'}]);
});
test('separate requests clear stale model conversation and return actual usage diagnostics', async () => {
  let reset=0;let called;
  const engine={resetChat:async()=>{reset++;},chat:{completions:{create:async request=>{called=request;return {choices:[{message:{content:'The chain is still attached to the hoist.'},finish_reason:'stop'}],usage:{prompt_tokens:30,completion_tokens:12}};}}}};
  const result=await generateMobileResult(engine,[{role:'user',content:'Inspect the chain.'}]);
  assert.equal(reset,1);assert.equal(result.usage.completion_tokens,12);assert.equal(result.finishReason,'stop');
  assert.equal(result.modelId,MODEL_PROFILES.smol360.modelId);assert.equal(called.max_tokens,256);
});
test('actual tokenizer counts can reject an oversized request before inference without slicing facts',async()=>{
 let calls=0;
 const engine={resetChat:async()=>{},tokenize:async()=>new Int32Array(900),chat:{completions:{create:async()=>{calls++;}}}};
 await assert.rejects(generateMobileResult(engine,[{role:'user',content:'Do not shoot. The chain is still above the landing.'}]),/No world facts were truncated/);
 assert.equal(calls,0);
});
test('budget report distinguishes raw tokenizer counts from estimated template overhead',async()=>{
 const engine={resetChat:async()=>{},tokenize:async()=>new Int32Array(20),chat:{completions:{create:async()=>({choices:[{message:{content:'The iron chain is attached to the hoist.'},finish_reason:'stop'}],usage:{prompt_tokens:75,completion_tokens:12}})}}};
 const result=await generateMobileResult(engine,[{role:'system',content:'Describe facts.'},{role:'user',content:'Look at the chain.'}]);
 assert.equal(result.appliedGeneration.rawContentTokens,40);
 assert.equal(result.appliedGeneration.templateReserve,128);
 assert.equal(result.usage.prompt_tokens,75);
});
