// Paired mobile flow with a loopback host and scripted model replies.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createPCHost} from '../pc-host/server.mjs';

const root=fileURLToPath(new URL('../dist/',import.meta.url));
const input='I sink onto my heels and cast a glance over my shoulder at the snap.';
const valid=['crouch','look_back'];
const model='qwen3.5:9b',requests=[],errors=[];
let acts,browser;
const host=createPCHost({port:0,root,fetchImpl:async(url,options={})=>{
  switch(new URL(url).pathname){
    case '/api/tags':return Response.json({models:[{name:model,digest:'meaning-test-double'}]});
    case '/api/ps':return Response.json({models:[]});
    case '/api/version':return Response.json({version:'test-double'});
    case '/api/chat':
      requests.push(JSON.parse(options.body));
      return Response.json({model,done:true,done_reason:'stop',message:{role:'assistant',content:JSON.stringify({acts})}});
    default:throw new Error('Unexpected upstream endpoint');
  }
}});
try{
  const address=await host.listen();
  browser=await chromium.launch({headless:true,args:['--no-sandbox'],
    ...(process.env.UNWRITTEN_CHROMIUM_PATH?{executablePath:process.env.UNWRITTEN_CHROMIUM_PATH}:{})});
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  page.on('pageerror',error=>errors.push(String(error)));
  const connected=()=>page.waitForFunction(()=>document.querySelector('#mode-label')?.textContent==='PC narrator connected');
  const snapshot=()=>page.evaluate(()=>({
    save:JSON.parse(localStorage.getItem('unwritten-realms-save-v1')),
    undo:JSON.parse(localStorage.getItem('unwritten-realms-undo-v1'))
  }));
  await page.goto('http://127.0.0.1:'+address.port,{waitUntil:'domcontentloaded'});
  await page.locator('#pc-pair-code').fill(host.pairCode);
  await page.locator('#pc-connect').click();
  await connected();
  const before=await snapshot(),action=page.locator('#action');
  await action.fill(input);
  async function submit(reply){
    acts=reply;
    const count=requests.length;
    await page.locator('#submit').click();
    await page.waitForFunction(()=>!document.querySelector('#submit').disabled);
    assert.equal(requests.length,count+1,'One interpretation and no extra narration');
    const request=requests.at(-1);
    assert.equal(JSON.parse(request.messages.at(-1).content).request,input);
    for(const id of reply)assert.ok(request.format.properties.acts.items.enum.includes(id),id+' should be offered');
  }
  for(const rejected of [['unsure'],['look_back','crouch']]){
    await submit(rejected);
    assert.match(await page.locator('#story-message').textContent(),/unsure/i);
    assert.deepEqual(await snapshot(),before);
    assert.equal(await action.inputValue(),input);
  }
  // Fail only the next adventure write, then retry the retained message.
  await page.evaluate(()=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key!=='unwritten-realms-save-v1')return write.call(this,key,value);
      Storage.prototype.setItem=write;
      throw new DOMException('Simulated storage limit','QuotaExceededError');
    };
  });
  await submit(valid);
  assert.match(await page.locator('#story-message').textContent(),/not saved or applied/i);
  assert.deepEqual(await snapshot(),before);
  assert.equal(await action.inputValue(),input);

  await submit(valid);
  const after=await snapshot(),{save}=after;
  assert.equal(await action.inputValue(),'');
  assert.deepEqual(after.undo,before.save);
  assert.equal(save.turn,before.save.turn+1);
  assert.equal(save.flags.posture,'crouched');
  assert.equal(save.flags.noiseInvestigated,true);
  assert.equal(save.history.length,before.save.history.length+2);
  assert.deepEqual(save.history.at(-2),{role:'player',text:input});
  assert.equal(save.memory.events.length,before.save.memory.events.length+1);
  const event=save.memory.events.at(-1);
  assert.equal(event.action,input);
  assert.equal(event.resolvedAction,'crouch self; observe crossroads.noise');
  assert.equal(save.history.at(-1).canonical,event.outcome);
  await page.reload({waitUntil:'domcontentloaded'});
  await connected();
  assert.deepEqual(await snapshot(),after);
  await page.locator('[data-panel="journal"]').click();
  await page.locator('#undo-last').click();
  assert.deepEqual(await snapshot(),before);
  assert.deepEqual(errors,[]);
  console.log('PASS: paired semantic choices reject uncertainty and invalid order, survive a failed save, and commit once with reload and Undo.');
}finally{
  if(browser)await browser.close();
  await host.close();
}
