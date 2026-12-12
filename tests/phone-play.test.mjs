import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {phoneAddresses,prepareModel,play} from '../pc-host/phone-play.mjs';
import {LOCAL_BASELINE as baseline} from '../pc-host/providers.mjs';
import {createPCHost} from '../pc-host/server.mjs';

function stub(overrides={}){
  const state={refused:0,offline:false,opens:0,version:baseline.ollamaVersion,digest:baseline.digest,
    waits:0,paths:[],...overrides};
  const request=async(url,options)=>{
    const {origin,pathname}=new URL(url);
    assert.equal(origin,'http://127.0.0.1:11434');
    assert.equal(options.redirect,'error');
    state.paths.push(pathname);
    if(state.refused-->0||state.offline)throw new TypeError('offline',{cause:{code:'ECONNREFUSED'}});
    if(state.occupied)return new Response('occupied',{status:503});
    if(pathname==='/api/version')return Response.json({version:state.version});
    if(pathname==='/api/tags')return Response.json({models:state.missing?[]:[{name:baseline.modelId,
      digest:state.digest,details:{quantization_level:baseline.quantization}}]});
    if(pathname==='/api/ps')return Response.json({models:[]});
    throw new Error('Unexpected Ollama request');
  };
  return {state,request,open:async()=>{state.opens++;},sleep:async()=>{state.waits++;},log:()=>{}};
}
test('phone launch uses a running local model with no download, unload or generation',async()=>{
  const f=stub();
  const result=await prepareModel(f);
  assert.ok(result.ready&&result.baselinePinned);
  assert.equal(f.state.opens,0);
  assert.deepEqual(f.state.paths.sort(),['/api/ps','/api/tags','/api/version','/api/version']);
});
test('a refused connection starts Ollama once, waits for readiness, and times out cleanly',async()=>{
  const f=stub({refused:3});
  assert.equal((await prepareModel(f)).modelId,baseline.modelId);
  assert.equal(f.state.opens,1);
  assert.equal(f.state.waits,3);
  const off=stub({offline:true});
  await assert.rejects(prepareModel(off),/still starting/);
  assert.equal(off.state.opens,1);
  assert.equal(off.state.waits,30);
});
test('the Windows app may report temporary unavailability while starting',async()=>{
  const f=stub({refused:1}),request=f.request;
  f.request=async(...args)=>{
    if(f.state.waits===1)return new Response('',{status:503});
    if(f.state.waits===2)throw new DOMException('waiting','TimeoutError');
    return request(...args);
  };
  assert.ok((await prepareModel(f)).ready);
  assert.equal(f.state.opens,1);
  assert.equal(f.state.waits,3);
});
test('a busy service, missing weights or drift never triggers a second service or a pull',async()=>{
  for(const [options,message] of [[{occupied:true},/did not respond/],[{missing:true},/Could not verify/],
    [{version:'different'},/requires Ollama/],[{digest:'different'},/weights no longer match/]]){
    const f=stub(options);
    await assert.rejects(prepareModel(f),message);
    assert.equal(f.state.opens,0);
    assert.ok(f.state.paths.every(p=>['/api/version','/api/tags','/api/ps'].includes(p)));
  }
});
test('Wi-Fi is offered first and the PC loopback is never suggested to the phone',()=>{
  const urls=['http://127.0.0.1:8794','http://172.16.10.2:8794','http://192.168.1.64:8794'];
  assert.deepEqual(phoneAddresses(urls,{'Wi-Fi':[{address:'192.168.1.64'}]}),[urls[2],urls[1]]);
  assert.deepEqual(phoneAddresses([urls[0]],{}),[]);
});
test('Windows entry point resolves its sibling script even from a desktop shortcut',async()=>{
  const cmd=await readFile(new URL('../Play on MSI.cmd',import.meta.url),'utf8');
  assert.ok(cmd.includes('"%NODE_BIN%" "%~dp0pc-host\\phone-play.mjs"'));
  assert.match(cmd,/DisableDelayedExpansion/i);
  assert.doesNotMatch(cmd,/--pull|--port 8793|taskkill|netsh/i);
});
test('a phone playtest pairs with a fresh code and refuses to displace a busy port',async t=>{
  if(!phoneAddresses(createPCHost({lan:true,port:0}).urls()).length){
    t.skip('No private LAN interface for the actual host.');return;
  }
  const f=stub(),lines=[];
  let shortcuts=0;
  const start=listenPort=>play({request:f.request,listenPort,log:line=>lines.push(line),shortcut:async()=>{shortcuts++;}});
  const service=createServer((req,res)=>res.end('previous'));
  await new Promise(resolve=>service.listen(0,'0.0.0.0',resolve));
  t.after(()=>service.close());
  const occupied=service.address().port;
  await assert.rejects(start(occupied),/already in use/);
  assert.equal(await (await fetch('http://127.0.0.1:'+occupied)).text(),'previous');
  assert.equal(shortcuts,0);
  const host=await start(0);
  t.after(()=>host.close());
  assert.equal(shortcuts,1);
  const origin='http://127.0.0.1:'+host.server.address().port;
  const text=lines.join('\n');
  assert.doesNotMatch(text,/127\.0\.0\.1/);
  const code=text.match(/\b[A-F0-9]{4}-[A-F0-9]{4}\b/)[0];
  const response=await fetch(origin+'/api/pair',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({code})});
  assert.equal(response.status,200);
  const {token}=await response.json();
  const status=await (await fetch(origin+'/api/dm/status',{headers:{Authorization:'Bearer '+token}})).json();
  assert.ok(status.ready&&status.baselinePinned);
  assert.match(await (await fetch(origin)).text(),/Prototype v0\.12\.3/);
  assert.equal((await fetch(origin+'/pc-host/phone-play.mjs')).status,404);
  assert.equal((await fetch(origin+'/Play%20on%20MSI.cmd')).status,404);
  assert.ok(!f.state.paths.includes('/api/chat'));
});
