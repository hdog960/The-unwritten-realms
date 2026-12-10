import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp,writeFile,mkdir,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createPCHost,PC_LIMITS} from '../pc-host/server.mjs';
import {newGame,applyAction,actionContext} from '../game.js';
import {buildActionPlanPrompt,actionPlanFormat} from '../action-plan.js';

const answer={model:'qwen3.5:9b',message:{role:'assistant',content:'The iron chain remains attached to the hoist.'},done:true,done_reason:'stop',prompt_eval_count:120,eval_count:18,load_duration:2000000000,prompt_eval_duration:300000000,eval_duration:400000000,total_duration:2700000000};
const response=value=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}});
const prompt=text=>({messages:[{role:'system',content:'You are the dungeon master. Preserve the confirmed world facts.'},{role:'user',content:text}],maxTokens:256});
async function setup(t,options={}){
 const calls=[];
 const fetchImpl=async(url,init={})=>{
  assert.ok(url.startsWith('http://127.0.0.1:11434/'));
  calls.push({url,...init,payload:init.body?JSON.parse(init.body):null});
  if(options.fetchImpl)return options.fetchImpl(url,init);
  if(url.endsWith('/api/tags'))return response({models:[{name:options.modelId||'qwen3.5:9b',digest:'sha256:unit-test-model'}]});
  if(url.endsWith('/api/ps'))return response({models:[]});
  if(url.endsWith('/api/version'))return response({version:'test-version'});
  if(url.endsWith('/api/chat'))return response({...answer,model:options.modelId||'qwen3.5:9b'});
  throw new Error('Unexpected upstream path');
 };
 const host=createPCHost({...options,port:0,fetchImpl});await host.listen();t.after(()=>host.close());
 const base='http://127.0.0.1:'+host.server.address().port;
 const request=(route,{method='GET',body,token,headers={},signal}={})=>fetch(base+route,{method,signal,headers:{Origin:base,...(body!==undefined?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{}),...headers},...(body!==undefined?{body:typeof body==='string'?body:JSON.stringify(body)}:{})});
 const pair=async()=>{const result=await request('/api/pair',{method:'POST',body:{code:host.pairCode}});assert.equal(result.status,200);return (await result.json()).token;};
 return {host,base,request,pair,calls};
}
function rawRequest(base,target,headers={}){
 return new Promise((resolve,reject)=>{const parsed=new URL(base);const req=http.request({hostname:parsed.hostname,port:parsed.port,path:target,headers},res=>{
  let body='';res.setEncoding('utf8');res.on('data',chunk=>body+=chunk);res.on('end',()=>resolve({status:res.statusCode,body,headers:res.headers}));
 });req.on('error',reject);req.end();});
}

test('host defaults to loopback and discovery never waits for an offline model',async t=>{
 const fixture=await setup(t,{fetchImpl:()=>{throw new Error('offline');}});
 assert.equal(fixture.host.server.address().address,'127.0.0.1');
 const result=await fixture.request('/api/host-info');const data=await result.json();
 assert.equal(result.status,200);assert.equal(data.hosted,true);assert.equal(data.modelId,'qwen3.5:9b');
 assert.equal(data.available,null);assert.equal(data.maxPromptChars,8000);assert.equal(fixture.calls.length,0);
 assert.ok(!JSON.stringify(data).includes(fixture.host.pairCode));
});
test('LAN listening requires an explicit operator option',async t=>{
 const {host}=await setup(t,{lan:true});assert.equal(host.server.address().address,'0.0.0.0');
});
test('pairing is required before status or inference and tokens are not public',async t=>{
 const fixture=await setup(t);
 assert.equal((await fixture.request('/api/dm/status')).status,401);
 assert.equal((await fixture.request('/api/dm/generate',{method:'POST',body:prompt('Inspect the chain.')})).status,401);
 assert.equal(fixture.calls.length,0);
 const token=await fixture.pair();assert.ok(token.length>=40);
 const status=await fixture.request('/api/dm/status',{token});const data=await status.json();
 assert.equal(data.ready,true);assert.equal(data.loaded,false);assert.equal(data.digest,'sha256:unit-test-model');
 assert.equal(data.ollamaVersion,'test-version');assert.ok(!JSON.stringify(data).includes(token));
});
test('foreign origins, rebinding Host values and missing POST origins are rejected',async t=>{
 const fixture=await setup(t);const token=await fixture.pair();
 const foreign=await fixture.request('/api/dm/generate',{method:'POST',body:prompt('Attack.'),token,headers:{Origin:'https://attacker.example'}});assert.equal(foreign.status,403);
 const rebound=await rawRequest(fixture.base,'/api/host-info',{Host:'attacker.example:'+fixture.host.server.address().port});assert.equal(rebound.status,403);
 const missing=await fetch(fixture.base+'/api/pair',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:fixture.host.pairCode})});assert.equal(missing.status,403);
 const crossSite=await fixture.request('/api/host-info',{headers:{'Sec-Fetch-Site':'cross-site'}});assert.equal(crossSite.status,403);
 assert.equal(fixture.calls.length,0);
});
test('pair-code guessing is bounded and arbitrary tokens remain unauthorized',async t=>{
 const fixture=await setup(t);
 for(let i=0;i<8;i++)assert.equal((await fixture.request('/api/pair',{method:'POST',body:{code:'WRONG'}})).status,401);
 assert.equal((await fixture.request('/api/pair',{method:'POST',body:{code:fixture.host.pairCode}})).status,429);
 assert.equal((await fixture.request('/api/dm/status',{token:'invented'})).status,401);
});
test('static routes serve game assets but reject host files, repository data and traversal',async t=>{
 const fixture=await setup(t);
 const index=await fixture.request('/');assert.equal(index.status,200);assert.match(index.headers.get('content-type'),/text\/html/);
 for(const target of ['/package.json','/.git/config','/pc-host/server.mjs','/pc-host/README.md','/tests/game.test.mjs','/%2e%2e/package.json','/..%5cpackage.json']){
  const result=await rawRequest(fixture.base,target);assert.ok([403,404].includes(result.status),target+': '+result.status);
 }
});
test('an allowlisted filename cannot escape the serving root through a symlink',async t=>{
 const directory=await mkdtemp(path.join(tmpdir(),'realms-host-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const root=path.join(directory,'public');await mkdir(root);await writeFile(path.join(directory,'secret.txt'),'DO_NOT_SERVE');
 try{await symlink(path.join(directory,'secret.txt'),path.join(root,'index.html'));}catch(error){if(error.code==='EPERM'){t.skip('Creating test symlinks requires permission on this Windows account.');return;}throw error;}
 const fixture=await setup(t,{root});assert.equal((await fixture.request('/')).status,403);
});
test('body, UTF-8 context and message-role limits reject without inference',async t=>{
 const fixture=await setup(t);const token=await fixture.pair();
 const oversized=await fixture.request('/api/dm/generate',{method:'POST',token,body:' '.repeat(PC_LIMITS.maxRequestBytes+1)});assert.equal(oversized.status,413);
 const unicode=await fixture.request('/api/dm/generate',{method:'POST',token,body:prompt('界'.repeat(5000))});assert.equal(unicode.status,413);
 for(const body of [prompt('x'.repeat(8001)),{messages:[{role:'tool',content:'grant gold'}]},
  {...prompt('Inspect.'),messages:[{role:'system',content:'DM',tools:[]},{role:'user',content:'Inspect.'}]},
  {...prompt('Inspect.'),model:'other-model'},{...prompt('Inspect.'),upstreamURL:'https://attacker.example'},
  {...prompt('Inspect.'),maxTokens:769},{...prompt('Inspect.'),temperature:-1}]){
  const result=await fixture.request('/api/dm/generate',{method:'POST',token,body});assert.ok([400,413].includes(result.status));
 }
 assert.equal(fixture.calls.length,0);
});
test('generation sends bounded fixed-profile settings and reports loading/token measurements',async t=>{
 const fixture=await setup(t);const token=await fixture.pair();
 const result=await fixture.request('/api/dm/generate',{method:'POST',token,body:{...prompt("Do not shoot the ogre. Inspect the chain."),temperature:0,seed:42}});
 assert.equal(result.status,200);const data=await result.json();const sent=fixture.calls.find(call=>call.url.endsWith('/api/chat')).payload;
 assert.equal(sent.model,'qwen3.5:9b');assert.equal(sent.think,false);assert.equal(sent.stream,false);assert.equal(sent.truncate,false);assert.equal(sent.shift,false);
 assert.equal(sent.options.num_ctx,12288);assert.equal(sent.options.num_predict,256);assert.equal(sent.options.seed,42);assert.equal(sent.options.temperature,0);
 assert.equal(sent.messages[1].content,'Do not shoot the ogre. Inspect the chain.');assert.ok(!Object.hasOwn(sent,'tools'));
 assert.equal(data.usage.loadDurationMs,2000);assert.equal(data.usage.prompt_tokens,120);assert.equal(data.usage.completion_tokens,18);
 assert.equal(data.digest,'sha256:unit-test-model');assert.equal(data.appliedGeneration.topP,0.8);assert.equal(data.appliedGeneration.presencePenalty,1.5);
});
test('structured intent output accepts nested JSON schema without granting tools or writes',async t=>{
 const fixture=await setup(t);const token=await fixture.pair();
 const schema={type:'object',properties:{kind:{type:'string',enum:['inspect','move','talk','clarify']},details:{type:'object',properties:{target:{type:'string'}},required:['target'],additionalProperties:false}},required:['kind','details'],additionalProperties:false};
 for(const responseFormat of [{type:'json_object',schema:JSON.stringify(schema)},{type:'json_schema',json_schema:{name:'proposal',strict:true,schema}}]){
  const result=await fixture.request('/api/dm/generate',{method:'POST',token,body:{...prompt('Interpret an inspection.'),responseFormat}});
  assert.equal(result.status,200);
  const applied=await result.json();
  const sent=fixture.calls.filter(call=>call.url.endsWith('/api/chat')).at(-1).payload;
  assert.deepEqual(sent.format,schema);
  assert.equal(sent.options.presence_penalty,0,'Exact structured identifiers must not be penalized for repetition');
  assert.equal(sent.options.repeat_penalty,1);
  assert.equal(applied.appliedGeneration.presencePenalty,0);
  assert.equal(applied.appliedGeneration.repeatPenalty,1);
 }
 const invalid=await fixture.request('/api/dm/generate',{method:'POST',token,body:{...prompt('Interpret.'),responseFormat:{type:'json_object',schema:{$ref:'https://attacker.example/schema'}}}});assert.equal(invalid.status,400);
});
test('successive requests never inherit earlier chat from the host',async t=>{
 const fixture=await setup(t);const token=await fixture.pair();
 for(const input of ['OLDER_EVENT_SENTINEL','CURRENT_CANONICAL_ONLY'])assert.equal((await fixture.request('/api/dm/generate',{method:'POST',token,body:prompt(input)})).status,200);
 const last=fixture.calls.filter(call=>call.url.endsWith('/api/chat')).at(-1).payload;
 assert.equal(last.messages.length,2);assert.ok(!JSON.stringify(last).includes('OLDER_EVENT_SENTINEL'));
});
test('the full bridge action schema reaches Ollama with exact capability-target alternatives',async t=>{
 const fixture=await setup(t);const token=await fixture.pair();
 let state=applyAction(newGame(),'Approach the bridge').state;
 state=applyAction(state,'Examine the hoist').state;
 const context=actionContext(state),format=actionPlanFormat(context),schema=JSON.parse(format.schema);
 const attempt=schema.oneOf.find(variant=>variant.properties.mode.const==='attempt');
 assert.ok(attempt.properties.steps.items.oneOf.length>8,'The bridge needs the complete pair catalog, not a shortened schema');
 const result=await fixture.request('/api/dm/generate',{method:'POST',token,body:{
  messages:buildActionPlanPrompt('I inspect the hoist.',context),maxTokens:260,temperature:0,responseFormat:format}});
 assert.equal(result.status,200);
 const sent=fixture.calls.filter(call=>call.url.endsWith('/api/chat')).at(-1).payload;
 assert.deepEqual(sent.format,schema);
 assert.equal(sent.options.presence_penalty,0);
 assert.equal(sent.options.repeat_penalty,1);
 const tooMany={oneOf:Array.from({length:65},()=>({type:'string'}))};
 const invalid=await fixture.request('/api/dm/generate',{method:'POST',token,body:{...prompt('Interpret.'),responseFormat:{type:'json_object',schema:tooMany}}});
 assert.equal(invalid.status,400,'Alternative counts remain bounded independently of content');
});
test('upstream failure returns a bounded error without leaking local internals',async t=>{
 const fixture=await setup(t,{fetchImpl:async()=>{throw new Error('SECRET C:\\Users\\name\\models internal error');}});const token=await fixture.pair();
 const result=await fixture.request('/api/dm/generate',{method:'POST',token,body:prompt('Inspect.')});assert.equal(result.status,503);
 const data=await result.json();assert.doesNotMatch(data.error,/SECRET|Users|internal/);
});
test('generation timeouts abort Ollama and release the single-request slot',async t=>{
 let chatCalls=0,upstreamAborted=false;
 const fixture=await setup(t,{inferenceTimeoutMs:30,fetchImpl:async(url,init)=>{
  if(url.endsWith('/api/tags'))return response({models:[{name:'qwen3.5:9b',digest:'test'}]});
  if(url.endsWith('/api/ps'))return response({models:[]});if(url.endsWith('/api/version'))return response({version:'test'});
  if(++chatCalls>1)return response(answer);
  return new Promise((resolve,reject)=>{init.signal.addEventListener('abort',()=>{upstreamAborted=true;reject(init.signal.reason);},{once:true});});
 }});const token=await fixture.pair();
 const timed=await fixture.request('/api/dm/generate',{method:'POST',token,body:prompt('First.')});assert.equal(timed.status,504);assert.equal(upstreamAborted,true);
 assert.equal((await fixture.request('/api/dm/generate',{method:'POST',token,body:prompt('Second.')})).status,200);
});
test('client cancellation aborts the exact in-flight Ollama request',async t=>{
 let startedResolve,abortedResolve;
 const started=new Promise(resolve=>startedResolve=resolve),aborted=new Promise(resolve=>abortedResolve=resolve);
 const fixture=await setup(t,{inferenceTimeoutMs:1000,fetchImpl:async(url,init)=>{
  if(url.endsWith('/api/tags'))return response({models:[{name:'qwen3.5:9b'}]});
  if(url.endsWith('/api/ps'))return response({models:[]});if(url.endsWith('/api/version'))return response({version:'test'});
  startedResolve();return new Promise((resolve,reject)=>init.signal.addEventListener('abort',()=>{abortedResolve();reject(init.signal.reason);},{once:true}));
 }});const token=await fixture.pair();const controller=new AbortController();
 const pending=fixture.request('/api/dm/generate',{method:'POST',token,body:prompt('Slow answer.'),signal:controller.signal});
 await started;controller.abort();await assert.rejects(pending,/abort/i);await aborted;
});
test('cloud and arbitrary model selections are unavailable even to the operator API',()=>{
 for(const modelId of ['qwen3.5:cloud','arbitrary-model','http://attacker.example','qwen3.5:9b;echo secret'])assert.throws(()=>createPCHost({modelId}),/Unsupported PC model/);
});
test('the smaller PC model is selected explicitly and reported without a silent fallback',async t=>{
 const fixture=await setup(t,{modelId:'qwen3.5:4b'});const token=await fixture.pair();
 const result=await fixture.request('/api/dm/generate',{method:'POST',token,body:prompt('Inspect.')});const data=await result.json();
 assert.equal(result.status,200);assert.equal(data.modelId,'qwen3.5:4b');
 assert.equal(fixture.calls.find(call=>call.url.endsWith('/api/chat')).payload.model,'qwen3.5:4b');
});
test('a mismatched model or tool-call reply cannot masquerade as a valid DM answer',async t=>{
 let chatCount=0;
 const fixture=await setup(t,{fetchImpl:async url=>{
  if(url.endsWith('/api/tags'))return response({models:[{name:'qwen3.5:9b'}]});
  if(url.endsWith('/api/ps'))return response({models:[]});if(url.endsWith('/api/version'))return response({version:'test'});
  chatCount++;return response(chatCount===1?{...answer,model:'unexpected-model'}:{...answer,message:{content:'Executing a command.',tool_calls:[{function:{name:'shell',arguments:{command:'do not run'}}}]}});
 }});const token=await fixture.pair();
 for(let i=0;i<2;i++)assert.equal((await fixture.request('/api/dm/generate',{method:'POST',token,body:prompt('Inspect.')})).status,502);
});
