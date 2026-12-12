import test from 'node:test';
import assert from 'node:assert/strict';
import {createPCClient,discoverPCHost,PC_PROMPT_PROFILE,PC_MODELS} from '../pc-client.js';
import {PC_MODELS as HOST_MODELS} from '../pc-host/server.mjs';
const response=(data,status=200)=>({ok:status<400,status,json:async()=>data});
const memory=()=>{const values=new Map();return{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k),values};};
const token='test-session-with-no-real-credentials';

test('static deployments never become a PC host from an unrelated or malformed endpoint',async()=>{
 assert.equal(await discoverPCHost(async()=>response({},404)),null);
 assert.equal(await discoverPCHost(async()=>response({hosted:true,modelId:'some-paid-cloud-model'})),null);
 assert.equal((await discoverPCHost(async()=>response({hosted:true,modelId:'qwen3.5:9b'}))).modelId,'qwen3.5:9b');
});
test('host admission and browser discovery, status and generation share exact local package identities',async()=>{
 assert.equal(HOST_MODELS,PC_MODELS);assert.equal(PC_MODELS[0],'qwen3.5:9b');
 for(const modelId of ['qwen3.5:9b-official-text','gemma4:12b-official-text']){
  assert.equal((await discoverPCHost(async()=>response({hosted:true,modelId}))).modelId,modelId);
  const client=createPCClient({storage:memory(),fetchImpl:async path=>
   path==='./api/pair'?response({token}):path==='./api/dm/status'?response({ready:true,modelId}):response({modelId,text:'A recorded local test reply.',finishReason:'stop'})});
  await client.pair('code');assert.equal((await client.status()).modelId,modelId);
  assert.equal((await client.generate([{role:'user',content:'Inspect.'}])).modelId,modelId);
 }
 for(const modelId of ['gemma4:12b-cloud','qwen3.5:9b-official-text:cloud','gemma4:12b-official-text;echo'])
  assert.equal(await discoverPCHost(async()=>response({hosted:true,modelId})),null);
});
test('pairing and generation use only same-origin endpoints and keep the token out of URLs and game saves',async()=>{
 const requests=[];const store=memory();
 const client=createPCClient({storage:store,fetchImpl:async(path,options)=>{
  requests.push({path,options});
  if(path==='./api/pair')return response({token});
  if(path==='./api/dm/status')return response({ready:true,modelId:'qwen3.5:9b',loaded:false});
  return response({text:'The chain still holds the slab above the landing.',modelId:'qwen3.5:9b',usage:{completion_tokens:12},finishReason:'stop'});
 }});
 await assert.rejects(client.status(),/pairing code/);
 await client.pair('123456');
 assert.equal((await client.status()).loaded,false);
 const result=await client.generate([{role:'user',content:'Look at the chain.'}],{maxTokens:400,responseFormat:{type:'json_object',schema:'{}'},temperature:0,seed:73});
 assert.equal(result.modelId,'qwen3.5:9b');
 assert.deepEqual(requests.map(x=>x.path),['./api/pair','./api/dm/status','./api/dm/generate']);
 assert.equal(requests[2].options.headers.Authorization,'Bearer '+token);
 assert.equal(JSON.parse(requests[2].options.body).maxTokens,400);
 assert.equal([...store.values.keys()].some(k=>k.includes('save')),false);
 assert.equal(PC_PROMPT_PROFILE.maxPromptChars,8000);
});
test('expired PC sessions are cleared and never silently fall back to a different model',async()=>{
 const store=memory();let paired=false;
 const client=createPCClient({storage:store,fetchImpl:async path=>path==='./api/pair'?(paired=true,response({token})):response({error:'Pair again',code:'PAIR_REQUIRED'},401)});
 await client.pair('code');assert.equal(paired,true);
 await assert.rejects(client.status(),/Pair again/);
 assert.equal(store.values.size,0);
 await assert.rejects(client.status(),/pairing code/);
});
test('cancellation aborts the in-flight network request and permits a later explicit retry',async()=>{
 let calls=0;let aborted=false;
 const client=createPCClient({storage:memory(),fetchImpl:async(path,options)=>{
  if(path==='./api/pair')return response({token});
  calls++;
  if(calls>1)return response({text:'The slab remains lowered.',modelId:'qwen3.5:9b'});
  return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>{aborted=true;reject(options.signal.reason);},{once:true}));
 }});
 await client.pair('code');
 const first=client.generate([{role:'user',content:'Describe the bridge.'}]);
 await assert.rejects(client.generate([]),/already answering/);
 client.cancel();await assert.rejects(first,/stopped/);assert.equal(aborted,true);
 assert.match((await client.generate([{role:'user',content:'Describe the current slab.'}])).text,/lowered/);
});
test('cancelling after the response arrives still rejects its late body instead of saving a pairing token',async()=>{
 let finish;const store=memory();
 const client=createPCClient({storage:store,fetchImpl:async()=>({ok:true,status:200,json:()=>new Promise(resolve=>{finish=resolve;})})});
 const pairing=client.pair('code');
 await new Promise(resolve=>setImmediate(resolve));
 client.cancel();finish({token});
 await assert.rejects(pairing,/stopped/);
 assert.equal(client.hasSession(),false);assert.equal(store.values.size,0);
});
