import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createPCHost} from '../pc-host/server.mjs';
import {createHostedProvider,createOllamaProvider,LOCAL_BASELINE} from '../pc-host/providers.mjs';

// All transports in this file are explicit doubles. No model is called.
const messages=[{role:'system',content:'Use only visible facts.'},{role:'user',content:'Inspect the tracks.'}];
const input={messages,maxTokens:160,temperature:0,format:{type:'object',properties:{},additionalProperties:false},contextTokens:8192};
const {digest,quantization,ollamaVersion,modelId}=LOCAL_BASELINE;
function localFixture(options={}){
 const state={digest,quantization,version:ollamaVersion,loaded:null,afterDigest:digest,calls:0,...options};
 const fetchImpl=async (url,init)=>{
  assert.equal(new URL(url).origin,'http://127.0.0.1:11434');
  assert.equal(init.redirect,'error');
  switch(new URL(url).pathname){
   case '/api/tags':return Response.json({models:[{name:modelId,digest:state.digest,details:{quantization_level:state.quantization},remote_host:state.remoteHost}]});
   case '/api/ps':return Response.json({models:state.loaded?[{model:modelId,digest:state.loaded,size_vram:57000,size:58000,context_length:8192}]:[]});
   case '/api/version':return Response.json({version:state.version});
   case '/api/chat':{
    state.calls++;state.payload=JSON.parse(init.body);state.loaded=state.afterDigest;
    return Response.json({model:modelId,done:true,done_reason:'stop',message:{content:'{}'},prompt_eval_count:27,eval_count:2,total_duration:123000000});
   }
   default:throw new Error('Unexpected endpoint.');
  }
 };
 return {fetchImpl,state};
}

test('paired host records cold and warm provenance with the pinned runtime and actual allocation',async t=>{
 const {fetchImpl,state}=localFixture({digest:'sha256:'+digest});
 const host=createPCHost({port:0,pinBaseline:true,fetchImpl});
 const {port}=await host.listen();t.after(()=>host.close());
 const base='http://127.0.0.1:'+port;
 async function post(route,body,token){
  const response=await fetch(base+route,{method:'POST',headers:{Origin:base,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  assert.equal(response.status,200);return response.json();
 }
 const {token}=await post('/api/pair',{code:host.pairCode});
 for(const warm of [false,true]){
  const result=await post('/api/dm/generate',{messages,maxTokens:160,temperature:0,responseFormat:{type:'json_object',schema:input.format}},token);
  assert.equal(result.modelId,modelId);assert.equal(result.ollamaVersion,ollamaVersion);assert.equal(result.digest,'sha256:'+digest);
  assert.equal(result.provider,'ollama');assert.equal(result.appliedGeneration.baselinePinned,true);
  assert.equal(result.appliedGeneration.quantization,quantization);
  assert.equal(result.appliedGeneration.loadedBefore,warm);
  assert.deepEqual(result.appliedGeneration.allocationAfter,{digest,sizeBytes:58000,vramBytes:57000,contextTokens:8192});
  assert.equal(result.usage.total_tokens,29);assert.equal(result.usage.totalDurationMs,123);
  assert.ok(result.usage.providerElapsedMs>=0);assert.deepEqual(state.payload.format,input.format);
 }
 assert.equal(state.calls,2);
});

test('a package, version, quantization, remote or loaded-weight mismatch stops before inference',async()=>{
 assert.throws(()=>createOllamaProvider({pinBaseline:true,modelId:'qwen3.5:4b'}),/baseline/);
 for(const condition of [{digest:null},{digest:'changed'},{version:null},{version:'other'},{quantization:'other'},{loaded:'other'},{remoteHost:'remote'}]){
  const {fetchImpl,state}=localFixture(condition);
  const provider=createOllamaProvider({pinBaseline:true,fetchImpl});
  assert.equal((await provider.status()).ready,false);
  await assert.rejects(provider.generate(input),{code:'MODEL_NOT_READY'});assert.equal(state.calls,0);
 }
});

test('qualification refuses unverifiable output without retrying a charged generation',async()=>{
 for(const afterDigest of [null,'unexpected']){
  const {fetchImpl,state}=localFixture({afterDigest});
  const provider=createOllamaProvider({pinBaseline:true,fetchImpl});
  await assert.rejects(provider.generate(input),{code:'MODEL_MISMATCH'});assert.equal(state.calls,1);
 }
});

test('normal gameplay detects local tag drift after the first successful observation',async()=>{
 const {fetchImpl,state}=localFixture();
 const provider=createOllamaProvider({fetchImpl});
 await provider.generate(input);state.digest='replacement';state.loaded=null;
 await assert.rejects(provider.generate(input),{code:'MODEL_NOT_READY'});assert.equal(state.calls,1);
});

test('the PC host exposes the complete game shell and no provider files or hosted routing',async t=>{
 assert.throws(()=>createPCHost({provider:'hosted'}),/local Ollama/);
 const host=createPCHost({port:0,fetchImpl:()=>assert.fail('No upstream calls')});
 const {port}=await host.listen();t.after(()=>host.close());
 const base='http://127.0.0.1:'+port;
 const sw=await readFile(new URL('../sw.js',import.meta.url),'utf8');
 const assets=JSON.parse(sw.match(/const SHELL = (\[[^;]+\]);/)[1]);
 for(const asset of assets)assert.equal((await fetch(new URL(asset,base),{method:'HEAD'})).status,200,asset);
 assert.equal((await fetch(base+'/pc-host/providers.mjs')).status,404);
});

const fakeReply=()=>({model:'mock-id',choices:[{finish_reason:'stop',message:{role:'assistant',content:'{}'}}],
 usage:{prompt_tokens:28,completion_tokens:2,total_tokens:30}});
const hostedOptions={modelId:'mock-id',budgetMicros:7,requestCapMicros:5};

test('hosted adapter is dormant without both a trusted transport and an integer bounded grant',async()=>{
 let calls=0;
 for(const override of [{modelId:''},{budgetMicros:null},{budgetMicros:Infinity},{budgetMicros:1.5},{requestCapMicros:8},{requestCapMicros:0},{completeCapped:null}]){
  const adapter=createHostedProvider({...hostedOptions,completeCapped:async()=>calls++,...override});
  assert.equal((await adapter.status()).ready,false);
  await assert.rejects(adapter.generate(input),{code:'HOSTED_DISABLED'});
 }
 assert.equal(calls,0);
});

test('hosted adapter retains whole messages and schema, accounts for usage, and refuses overspend',async()=>{
 const ceilings=[];
 const adapter=createHostedProvider({...hostedOptions,completeCapped:async(payload,{maxCostMicros})=>{
  assert.deepEqual(payload.messages,messages);assert.deepEqual(payload.response_format.json_schema.schema,input.format);
  assert.equal(payload.model,hostedOptions.modelId);assert.equal(payload.store,false);assert.equal(payload.max_completion_tokens,160);
  ceilings.push(maxCostMicros);
  return {reply:fakeReply(),costMicros:ceilings.length===1?3:4};
 }});
 for(const cost of [3,4]){
  const result=await adapter.generate(input);
  assert.equal(result.usage.costMicros,cost);assert.equal(result.usage.total_tokens,30);
  assert.equal(result.provider,'hosted');assert.equal(result.modelId,'mock-id');assert.equal(result.text,'{}');
 }
 assert.deepEqual(ceilings,[5,4]);
 await assert.rejects(adapter.generate(input),{code:'BUDGET_EXHAUSTED'});
});

test('hosted errors and cancellations never release an uncertain reservation or disclose secrets',async()=>{
 const before=new AbortController();before.abort();
 let reject;
 const adapter=createHostedProvider({...hostedOptions,completeCapped:()=>new Promise((_,fail)=>{reject=fail;})});
 await assert.rejects(adapter.generate(input,before.signal),{name:'AbortError'});
 assert.equal((await adapter.status()).remainingMicros,7);
 const pending=adapter.generate(input);
 await assert.rejects(adapter.generate(input),{code:'HOST_BUSY'});
 reject(new Error('private credential'));
 await assert.rejects(pending,error=>error.code==='HOSTED_ERROR'&&!error.message.includes('private'));
 assert.equal((await adapter.status()).remainingMicros,2);
});

test('a hosted response must identify the exact model, return complete text only and account for cost',async()=>{
 for(const [mutate,code] of [
  [result=>{result.reply.model='substitute';},'MODEL_MISMATCH'],
  [result=>{result.reply.choices[0].finish_reason='length';},'INVALID_MODEL_OUTPUT'],
  [result=>{result.reply.choices[0].message.tool_calls=[{}];},'INVALID_MODEL_OUTPUT'],
  [result=>{result.costMicros=6;},'INVALID_COST'],
  [result=>{result.costMicros=undefined;},'INVALID_COST']
 ]){
  const adapter=createHostedProvider({...hostedOptions,completeCapped:async()=>{
   const result={reply:fakeReply(),costMicros:1};mutate(result);return result;
  }});
  await assert.rejects(adapter.generate(input),{code});
  if(code==='INVALID_COST')assert.equal((await adapter.status()).ready,false);
 }
});

test('dormant reasoning profiles expose the actual effort and omit unverified sampling controls',async()=>{
 for(const name of ['gpt-6.2-sol','gpt-6.3-astra']){
  const adapter=createHostedProvider({...hostedOptions,modelId:name,completeCapped:async payload=>{
   assert.equal(payload.model,name);
   assert.equal(payload.reasoning_effort,'low');
   assert.equal('temperature' in payload||'seed' in payload,false);
   return {reply:{...fakeReply(),model:name},costMicros:1};
  }});
  assert.deepEqual((await adapter.generate({...input,seed:42})).appliedGeneration,{maxTokens:160,reasoning_effort:'low'});
 }
});
