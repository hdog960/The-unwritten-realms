import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve, extname, relative, isAbsolute, sep } from "node:path";
import { chromium } from "playwright";
import {createPCHost} from '../pc-host/server.mjs';
import {newGame,applyAction} from '../game.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const buildVersion = "v" + JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8")).version;
const buildCacheKey = buildVersion.slice(1).replaceAll(".", "");
const types = { ".html":"text/html", ".js":"text/javascript", ".json":"application/json", ".webmanifest":"application/manifest+json", ".svg":"image/svg+xml", ".css":"text/css" };
const actionAttemptSchema=format=>format?.oneOf?.find(variant=>variant.properties?.mode?.const==='attempt')||format;
const server=createServer(async (req,res)=>{
  const path = decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  const filename=resolve(root, "."+ (path === "/" ? "/index.html" : path));
  const child=relative(root,filename);
  if (child==='..'||child.startsWith('..'+sep)||isAbsolute(child)) { res.writeHead(403).end(); return; }
  try {
    const info=await stat(filename);
    if (!info.isFile()) throw new Error("not file");
    const data=await readFile(filename);
    res.writeHead(200,{"Content-Type":types[extname(filename)]||"application/octet-stream","Cache-Control":"no-store"});
    res.end(data);
  }catch{res.writeHead(404).end("Not found");}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
let browser;
let pcHost;
const errorList=[];
try {
  browser=await chromium.launch({headless:true,args:["--no-sandbox"],
    ...(process.env.UNWRITTEN_CHROMIUM_PATH?{executablePath:process.env.UNWRITTEN_CHROMIUM_PATH}:{})});
  const context=await browser.newContext({
    viewport:{width:390,height:844},isMobile:true,hasTouch:true,
    userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1"
  });
  const page=await context.newPage();
  page.on("pageerror",e=>errorList.push(String(e)));
  page.on("dialog",dialog=>dialog.accept());
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,"gpu",{configurable:true,value:undefined});
  });
  await page.goto(origin+"/",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelector("#mobile-ai-status")?.textContent.includes("GPU-01:"));
  assert.ok((await page.locator(".footer").innerText()).includes(buildVersion));
  assert.match(await page.locator("#location").innerText(),/Hollow Road/);
  assert.match(await page.locator("#mobile-ai-status").innerText(),/GPU-01: WebGPU is unavailable/);
  assert.equal(await page.locator("#repair-home-app").isVisible(),false);
  await page.locator("#action").fill("I sneak toward the bridge");
  await page.locator("#submit").click();
  assert.match(await page.locator("#location").innerText(),/Broken Bridge/);
  assert.match(await page.locator("#scene-details").innerText(),/iron chain supports a heavy slab about three meters above the east landing/);
  assert.match(await page.locator("#turn-text").innerText(),/TURN 1/);
  await page.locator("#action").fill("I tell the ogre a funny story");
  await page.locator("#submit").click();
  assert.match(await page.locator("#turn-text").innerText(),/TURN 2/);
  const backup=await page.evaluate(()=>localStorage.getItem("unwritten-realms-save-v1"));
  assert.ok(backup && JSON.parse(backup).flags.ogre==="charmed");
  await page.locator('[data-panel="journal"]').click();
  assert.match(await page.locator("#journal-info").innerText(),/ogre/i);
  await page.locator("#show-recap").click();
  assert.match(await page.locator("#recap-result").innerText(),/Broken Bridge/);
  await page.locator("#undo-last").click();
  assert.match(await page.locator("#turn-text").innerText(),/TURN 1/);
  await page.locator('[data-panel="map"]').click();
  assert.match(await page.locator("#map-info").innerText(),/Broken Bridge/);
  await page.reload({waitUntil:"domcontentloaded"});
  assert.match(await page.locator("#turn-text").innerText(),/TURN 1/);
  await page.locator('[data-panel="journal"]').click();
  await page.locator("#text-size").click();
  assert.equal(await page.locator("body").evaluate(el=>el.classList.contains("readable")),true);
  await page.locator("#restart").click();
  assert.match(await page.locator("#turn-text").innerText(),/TURN 0/);
  // The user's first-interaction regression must work through production UI
  // controls without any model, and its spatial context must survive reload.
  await page.locator("#action").fill("Quickly hide");
  await page.locator("#submit").click();
  await page.waitForFunction(()=>document.querySelector("#turn-text")?.textContent==="TURN 1"&&!document.querySelector("#submit")?.disabled);
  const hiddenSave=await page.evaluate(()=>JSON.parse(localStorage.getItem("unwritten-realms-save-v1")));
  assert.equal(hiddenSave.flags.posture,"crouched");
  assert.equal(hiddenSave.flags.coverId,"crossroads.cover");
  assert.equal(hiddenSave.flags.focusId,"crossroads.noise");
  assert.equal(hiddenSave.flags.noiseInvestigated,false);
  assert.doesNotMatch(hiddenSave.history.at(-1).canonical,/ancient oak|dragon|goblin/i);
  await page.locator("#action").fill("Peek my head out to see what it is");
  await page.locator("#submit").click();
  await page.waitForFunction(()=>document.querySelector("#turn-text")?.textContent==="TURN 2"&&!document.querySelector("#submit")?.disabled);
  const peekedSave=await page.evaluate(()=>JSON.parse(localStorage.getItem("unwritten-realms-save-v1")));
  assert.equal(peekedSave.scene,"crossroads");
  assert.equal(peekedSave.flags.posture,"crouched");
  assert.equal(peekedSave.flags.coverId,"crossroads.cover");
  assert.equal(peekedSave.flags.noiseInvestigated,true);
  assert.match(peekedSave.history.at(-1).canonical,/deer|antlers/i);
  assert.doesNotMatch(peekedSave.history.at(-1).canonical,/cannot resolve its target|name the object or person/i);
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelector("#turn-text")?.textContent==="TURN 2");
  const reloadedPeek=await page.evaluate(()=>JSON.parse(localStorage.getItem("unwritten-realms-save-v1")));
  for(const key of ["posture","coverId","focusId","noiseInvestigated"])assert.equal(reloadedPeek.flags[key],peekedSave.flags[key]);
  assert.match(await page.locator("#story").innerText(),/deer|antlers/i);
  await page.locator('[data-panel="journal"]').click();
  await page.locator("#import-save").setInputFiles({name:"unwritten-backup.json",mimeType:"application/json",buffer:Buffer.from(backup)});
  // File.text() and the confirmation run asynchronously after the change event;
  // both adventures are on turn 2, so only import completion distinguishes them.
  await page.waitForFunction(() => document.querySelector("#save-status")?.textContent.includes("Adventure restored and saved."), null, {timeout:10000});
  assert.match(await page.locator("#save-status").innerText(),/Adventure restored and saved/);
  assert.match(await page.locator("#turn-text").innerText(),/TURN 2/);
  const importedSave=await page.evaluate(()=>JSON.parse(localStorage.getItem("unwritten-realms-save-v1")));
  assert.equal(importedSave.scene,"bridge");
  assert.equal(importedSave.flags.ogre,"charmed");
  assert.deepEqual(importedSave.flags,JSON.parse(backup).flags,"The imported bridge state must replace the equally numbered hide/peek turn");
  assert.match(await page.locator("#location").innerText(),/Broken Bridge/);
  await page.evaluate(() => {
    const key="unwritten-realms-save-v1";
    const saved=JSON.parse(localStorage.getItem(key));
    saved.history.at(-1).text="The moon is made of confusing spaghetti.";
    localStorage.setItem(key,JSON.stringify(saved));
  });
  await page.reload({waitUntil:"domcontentloaded"});
  assert.equal(await page.locator("#clear-last").isDisabled(),false);
  await page.locator("#clear-last").click();
  assert.match(await page.locator("#story-message").innerText(),/verified game narration restored/);
  assert.ok(!(await page.locator("#story").innerText()).includes("confusing spaghetti"));
  await page.waitForFunction(()=>document.querySelector("#ai-status")?.textContent.includes("GPU-01:"));
  assert.match(await page.locator("#ai-status").innerText(),/GPU-01: WebGPU is unavailable/);
  for(const id of ["load-ai","load-ai-enhanced","load-ai-cpu","mobile-ai-consent"])assert.equal(await page.locator("#"+id).count(),0);
  assert.equal(await page.locator("#retry-360m").isVisible(),true);
  // A real Storage quota exception must not display an unsaved world change.
  const beforeQuota=await page.evaluate(()=>localStorage.getItem("unwritten-realms-save-v1"));
  await page.evaluate(()=>{
    window.__originalSetItem=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){if(key==="unwritten-realms-save-v1")throw new DOMException("Quota exceeded","QuotaExceededError");return window.__originalSetItem.call(this,key,value);};
  });
  await page.locator("#action").fill("Walk to the Hollow Road");
  await page.locator("#submit").click();
  assert.match(await page.locator("#story-message").innerText(),/not saved or applied/);
  assert.match(await page.locator("#location").innerText(),/Broken Bridge/);
  assert.equal(await page.evaluate(()=>localStorage.getItem("unwritten-realms-save-v1")),beforeQuota);
  await page.evaluate(()=>{Storage.prototype.setItem=window.__originalSetItem;delete window.__originalSetItem;});
  if(errorList.length)throw new Error("Browser JS errors: "+errorList.join(" | "));
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker?.controller),null,{timeout:10000}).catch(()=>{});
  await context.setOffline(true);
  await page.reload({waitUntil:"domcontentloaded",timeout:15000});
  assert.match(await page.locator("#location").innerText(),/Broken Bridge/);
  assert.match(await page.locator("#turn-text").innerText(),/TURN 2/);
  // Reproduce the exact symptom: HTML works but the ES-module app never loads.
  // The independent inline bootstrap must detect it and preserve saves on repair.
  const repairContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try {
    const repairPage=await repairContext.newPage();
    let blockModule=true;
    await repairPage.route("**/app.js?v="+buildCacheKey,route=>blockModule?route.abort():route.continue());
    await repairPage.goto(origin+"/",{waitUntil:"domcontentloaded"});
    assert.ok((await repairPage.locator("#mobile-ai-status").innerText()).startsWith(buildVersion + " · "));
    await repairPage.evaluate(data=>localStorage.setItem("unwritten-realms-save-v1",data),backup);
    await repairPage.locator("#load-ai-mobile").click();
    assert.match(await repairPage.locator("#mobile-ai-status").innerText(),/STARTUP-01/);
    assert.equal(await repairPage.locator("#repair-home-app").isVisible(),true);
    blockModule=false;
    await repairPage.locator("#repair-home-app").click();
    await repairPage.waitForURL(url=>url.searchParams.get('app-refresh')===buildCacheKey);
    await repairPage.waitForFunction(()=>document.querySelector("#turn-text")?.textContent==="TURN 2");
    assert.match(await repairPage.locator("#turn-text").innerText(),/TURN 2/);
    assert.equal(await repairPage.evaluate(()=>JSON.parse(localStorage.getItem("unwritten-realms-save-v1")).version),1);
    assert.equal(await repairPage.locator("#repair-home-app").isVisible(),false);
  }finally{await repairContext.close();}
  // Mock inference only: validate the actual deployed UI lifecycle, not GPU performance.
  const gatedContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
    const p=await gatedContext.newPage();
    p.on("pageerror",e=>errorList.push(String(e)));
    await p.addInitScript(()=>{
      Object.defineProperty(navigator,"gpu",{configurable:true,value:{}});
      Object.defineProperty(navigator,"standalone",{configurable:true,value:true});
      window.__workerCreated=0;window.__messages=[];
      window.Worker=class MockWorker{
        constructor(){window.__workerCreated++;}
        postMessage(data){
          window.__messages.push(data);
          if(data.type==="init"){
            this.profileId=data.profileId||"smol360";
            this.model=this.profileId==="qwen08"?"Qwen3.5-0.8B-q4f16_1-MLC":"SmolLM2-360M-Instruct-q4f16_1-MLC";
            queueMicrotask(()=>this.onmessage?.({data:{type:"ready",model:this.model,profileId:this.profileId,runtime:"0.2.89"}}));
          }
          if(data.type==="generate")queueMicrotask(()=>this.onmessage?.({data:{type:"generated",id:data.id,modelId:this.model,text:data.options?.responseFormat?'{"kind":"inspect","target":"chain"}':"The iron chain is attached to the hoist. It holds a heavy slab above the east landing.",usage:{prompt_tokens:100,completion_tokens:22},finishReason:"stop",appliedGeneration:{maxTokens:256}}}));
        }
        terminate(){}
      };
    });
    await p.goto(origin+"/",{waitUntil:"domcontentloaded"});
    await p.waitForFunction(()=>document.querySelector("#mode-label")?.textContent==="AI narrator ready");
    assert.equal(await p.evaluate(()=>window.__workerCreated),1);
    assert.deepEqual(await p.evaluate(()=>window.__messages[0]),{type:"init"});
    await p.locator("#action").fill("I walk to the bridge");
    await p.locator("#submit").click();
    await p.waitForFunction(()=>document.querySelector("#ai-status")?.textContent.includes("Narration complete"));
    assert.equal(await p.evaluate(()=>window.__messages.filter(x=>x.type==="generate").length),1);
    assert.match(await p.locator("#scene-details").innerText(),/iron chain supports a heavy slab about three meters above the east landing/);
    assert.match(await p.locator(".confirmed-result").last().innerText(),/What happened:.*ogre/s);
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem("unwritten-realms-save-v1")).turn),1);
    // A model interpretation is a proposal; the original request is preserved
    // and no rule action is committed before the player confirms it.
    await p.locator("#action").fill("I squint at that rusty loop.");
    await p.locator("#submit").click();
    await p.locator("#action-proposal").waitFor({state:"visible"});
    const pendingProposalState=await p.evaluate(()=>JSON.parse(localStorage.getItem("unwritten-realms-save-v1")));
    assert.equal(pendingProposalState.turn,1);
    assert.equal(pendingProposalState.flags.ogre,"guarding");
    // Inspect the actual request sent by app.js. The mocked reply alone would
    // still pass if production accidentally reverted to unrestricted target text.
    const interpretationRequest=await p.evaluate(()=>[...window.__messages].reverse().find(message=>message.type==="generate"&&message.options?.responseFormat));
    assert.ok(interpretationRequest,"The unfamiliar action must send an interpretation request");
    assert.match(interpretationRequest.messages.at(-1).content,/I squint at that rusty loop\./);
    assert.equal(interpretationRequest.options.responseFormat.type,"json_object");
    const interpretationSchema=JSON.parse(interpretationRequest.options.responseFormat.schema);
    const allowedTargets=interpretationSchema.properties?.target?.enum;
    assert.ok(Array.isArray(allowedTargets),"Production interpretation must constrain target IDs");
    assert.ok(allowedTargets.includes("chain"),"The visible chain must be an allowed target ID");
    assert.ok(!allowedTargets.includes("the old bridge hoist's rusted iron chain"),"A descriptive phrase is not a canonical target ID");
    assert.ok(!allowedTargets.includes("fortress"),"The blocked fortress route must not be offered as an allowed target");
    await p.locator("#confirm-proposal").click();
    await p.waitForFunction(()=>document.querySelector("#submit")?.disabled===false&&document.querySelector("#turn-text")?.textContent==="TURN 2");
    const proposed=await p.evaluate(()=>JSON.parse(localStorage.getItem("unwritten-realms-save-v1")));
    assert.equal(proposed.history.at(-2).text,"I squint at that rusty loop.");
    assert.equal(proposed.flags.bridgeInspected,true);
    const savedBeforeLab=await p.evaluate(()=>localStorage.getItem("unwritten-realms-save-v1"));
    await p.goto(origin+"/ai-lab.html",{waitUntil:"domcontentloaded"});
    await p.locator("#lab-load").waitFor({state:"visible"});
    assert.equal(await p.evaluate(()=>window.__workerCreated),0,"Lab never auto downloads a candidate");
    await p.locator("#lab-profile").selectOption("qwen08");
    await p.locator("#lab-load").click();
    await p.waitForFunction(()=>document.querySelector("#lab-status")?.dataset.phase==="ready");
    await p.locator("#lab-run").click();
    await p.waitForFunction(()=>document.querySelector("#lab-status")?.textContent.includes("12 cases finished"));
    assert.equal(await p.locator(".case-result").count(),12);
    assert.match(await p.locator("#lab-summary").innerText(),/quality is not certified/);
    assert.equal(await p.evaluate(()=>localStorage.getItem("unwritten-realms-save-v1")),savedBeforeLab);
    const downloadPromise=p.waitForEvent("download");
    await p.locator("#lab-export").click();
    const download=await downloadPromise;
    const labReport=JSON.parse(await readFile(await download.path(),"utf8"));
    assert.equal(labReport.results.length,12);
    assert.equal(labReport.summary.modelQualified,false);
    assert.equal(labReport.certification,"not-certified");
    // This downloaded report uses a test double and is deliberately not saved
    // as real-inference evidence or published with the game.
    await p.locator("#lab-stop").click();
    assert.match(await p.locator("#lab-status").innerText(),/unloaded/);
    await p.goto(origin+"/",{waitUntil:"domcontentloaded"});
    await p.waitForFunction(()=>document.querySelector("#mode-label")?.textContent==="AI narrator ready");
    assert.equal(await p.evaluate(()=>window.__workerCreated),1);
    // Recreate an unclean shutdown marker after normal pagehide cleanup.
    await p.evaluate(()=>window.addEventListener("pagehide",()=>localStorage.setItem("unwritten-realms-360m-attempt-v1",JSON.stringify({active:true,interruptions:0,phase:"Loading weights"})),{once:true}));
    await p.reload({waitUntil:"domcontentloaded"});
    assert.match(await p.locator("#ai-status").innerText(),/SAFETY-02/);
    assert.equal(await p.evaluate(()=>window.__workerCreated),0);
    await p.locator("#retry-360m").click();
    await p.waitForFunction(()=>document.querySelector("#mode-label")?.textContent==="AI narrator ready");
    assert.equal(await p.evaluate(()=>window.__workerCreated),1);
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem("unwritten-realms-save-v1")).turn),2);
  }finally{await gatedContext.close();}
  // Exercise the real PC host + browser client protocol. Only the Ollama
  // computation is stubbed; this is connection/UI evidence, not model evidence.
  const pcRequests=[];
  let pcCompositionMode='valid';
  let pcCompositionFinish='stop';
  let pcCompositionHold=null;
  let pcQuestionHandler=packet=>({version:1,answers:packet.questions.map(question=>({question_id:question.id,fact_ids:[],unknown:true}))});
  const pcPlanQueue=[];
  let pcPlanHold=null;
  let pcPlanResponse={version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability:'observe',target:'bridge.chain'}]};
  pcHost=createPCHost({port:0,root,fetchImpl:async(url,options={})=>{
    const endpoint=new URL(url).pathname;
    if(endpoint==='/api/tags')return Response.json({models:[{name:'qwen3.5:9b',digest:'browser-test-double-digest'}]});
    if(endpoint==='/api/ps')return Response.json({models:[]});
    if(endpoint==='/api/version')return Response.json({version:'test-double'});
    if(endpoint==='/api/chat'){
      const body=JSON.parse(options.body);pcRequests.push(body);
      const isComposition=Boolean(body.format?.properties?.detail_ids);
      const isQuestionSelection=Boolean(body.format?.properties?.answers);
      const isPlan=Boolean(actionAttemptSchema(body.format)?.properties?.mode);
      if(body.format?.properties?.lead&&!isComposition){
        return Response.json({model:'qwen3.5:9b',done:true,done_reason:'stop',message:{role:'assistant',content:'{"lead":"none"}'},prompt_eval_count:55,eval_count:7});
      }
      if(isQuestionSelection){
        const packet=JSON.parse(body.messages.at(-1).content);
        const selected=await pcQuestionHandler(packet,body);
        return Response.json({model:'qwen3.5:9b',done:true,done_reason:'stop',message:{role:'assistant',content:typeof selected==='string'?selected:JSON.stringify(selected)},prompt_eval_count:120,eval_count:40,load_duration:1000000,total_duration:8000000});
      }
      if(isComposition&&pcCompositionHold)await pcCompositionHold();
      const detailSchema=body.format?.properties?.detail_ids;
      const available=detailSchema?.maxItems===0?[]:detailSchema?.items?.enum||[];
      const choice=available.length?[available[0]]:[];
      const continueAllowed=body.format?.properties?.follow_up?.enum?.includes('continue');
      const normal={version:2,sentence:{motif:'none'},detail_ids:pcCompositionMode==='empty'?[]:choice,follow_up:pcCompositionMode==='empty'||!continueAllowed?'none':'continue'};
      const composition=pcCompositionMode==='duplicate'?'{"version":1,"detail_ids":[],"detail_ids":[],"follow_up":"none"}':
        pcCompositionMode==='invented'?JSON.stringify({...normal,detail_ids:['invented.dragon']}):
        pcCompositionMode==='free-text'?JSON.stringify({...normal,text:'The slab supports the chain. A silver dragon appears.'}):JSON.stringify(normal);
      const prose='The iron chain is attached to the bridge hoist. It supports a heavy stone slab above the east landing.';
      if(isPlan&&pcPlanHold)await pcPlanHold();
      const currentPlan=isPlan&&pcPlanQueue.length?pcPlanQueue.shift():pcPlanResponse;
      const planText=typeof currentPlan==='string'?currentPlan:JSON.stringify(currentPlan);
      return Response.json({model:'qwen3.5:9b',done:true,done_reason:isComposition?(pcCompositionMode==='truncated'?'length':pcCompositionFinish):'stop',message:{role:'assistant',content:isComposition?composition:isPlan?planText:body.format?'{"kind":"inspect","target":"chain"}':prose},prompt_eval_count:120,eval_count:25,load_duration:1000000,total_duration:8000000});
    }
    return Response.json({error:'Unexpected upstream endpoint'},404);
  }});
  const pcAddress=await pcHost.listen();const pcOrigin='http://127.0.0.1:'+pcAddress.port;
  const pcContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
    const p=await pcContext.newPage();p.on('pageerror',e=>errorList.push(String(e)));
    await p.addInitScript(()=>{
      window.__gpuWorkers=0;
      Object.defineProperty(navigator,'gpu',{configurable:true,value:undefined});
      window.Worker=class{constructor(){window.__gpuWorkers++;throw Error('PC mode must not start a GPU worker');}};
    });
    await p.goto(pcOrigin+'/',{waitUntil:'domcontentloaded'});
    await p.locator('#pc-connection').waitFor({state:'visible'});
    assert.equal(await p.evaluate(()=>window.__gpuWorkers),0);
    assert.equal(pcRequests.length,0);
    await p.locator('#pc-pair-code').fill(pcHost.pairCode);
    await p.locator('#pc-connect').click();
    await p.waitForFunction(()=>document.querySelector('#mode-label')?.textContent==='PC narrator connected');
    assert.equal(pcRequests.length,0,'Pairing/status does not generate or download a model');

    // The first-turn phone report: a valid contextual movement must run on
    // submission, with no second permission click. All persistence is real.
    pcPlanResponse={version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability:'move',target:'route.valley'}]};
    const beforeRush=await p.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1')));
    const rushingAction='I rush toward the ringing bells';
    await p.locator('#action').fill(rushingAction);await p.locator('#submit').click();
    await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
    assert.equal(await p.locator('#action-proposal').isVisible(),false,'Understood movement does not need a second approval');
    const rushed=await p.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1')));
    assert.equal(rushed.scene,'valley');assert.equal(rushed.turn,beforeRush.turn+1);
    assert.equal(rushed.history.at(-2).text,rushingAction);
    assert.equal(rushed.gold,beforeRush.gold);assert.equal(rushed.hp,beforeRush.hp);assert.deepEqual(rushed.inventory,beforeRush.inventory);
    assert.match(rushed.history.at(-1).canonical,/rush|hurry/i);
    assert.equal(pcRequests.length,1,'Grounded travel skips planning and composes once');

    // A separate isolated save covers the second phone report. The model is
    // doubled; real parsing, rendering, persistence and whole-turn Undo run.
    const inspectionContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
      storageState:{cookies:[],origins:[{origin:pcOrigin,localStorage:[{name:'unwritten-realms-save-v1',value:JSON.stringify(rushed)}]}]}});
    try{
      const ip=await inspectionContext.newPage();ip.on('pageerror',error=>errorList.push(String(error)));
      await ip.addInitScript(()=>Object.defineProperty(navigator,'gpu',{configurable:true,value:undefined}));
      await ip.goto(pcOrigin+'/',{waitUntil:'domcontentloaded'});
      await ip.locator('#pc-pair-code').fill(pcHost.pairCode);await ip.locator('#pc-connect').click();
      await ip.waitForFunction(()=>document.querySelector('#mode-label')?.textContent==='PC narrator connected');
      pcPlanResponse={version:2,mode:'attempt',clauses:{s0:'attempt',s1:'attempt'},steps:[
        {source:'s0',capability:'ready',target:'self'},
        {source:'s1',capability:'observe',target:'valley.reeds'}]};
      await ip.locator('#action').fill('I brace for a fight and inspect the reeds');await ip.locator('#submit').click();
      await ip.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
      assert.equal(await ip.locator('#action-proposal').isVisible(),false);
      const examined=await ip.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1')));
      assert.equal(examined.flags.combatReady,true);assert.equal(examined.flags.reedsInspected,true);
      assert.equal(examined.flags.reedsSearched,false);assert.equal(examined.flags.reedsSearchPerformed,false);
      assert.equal(examined.gold,rushed.gold);assert.deepEqual(examined.inventory,rushed.inventory);
      assert.match(examined.history.at(-1).canonical,/guard.*ready[\s\S]*cracked clay bowl[\s\S]*three old crowns/i);
      await ip.reload({waitUntil:'domcontentloaded'});
      await ip.waitForFunction(()=>document.querySelector('#mode-label')?.textContent==='PC narrator connected');
      assert.deepEqual(await ip.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1'))),examined);
      await ip.locator('[data-panel="journal"]').click();await ip.locator('#undo-last').click();
      assert.deepEqual(await ip.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1'))),rushed,'Undo restores the complete preparation and discovery turn');
    }finally{await inspectionContext.close();}
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>document.querySelector('#mode-label')?.textContent==='PC narrator connected');
    assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1'))),rushed);
    await p.locator('[data-panel="journal"]').click();await p.locator('#undo-last').click();
    assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1'))),beforeRush,'Undo restores the whole direct movement turn');
    await p.locator('[data-panel="ai"]').click();
    pcPlanResponse={version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability:'observe',target:'bridge.chain'}]};

    const arrivalRequestIndex=pcRequests.length;
    await p.locator('#action').fill('Approach the bridge');await p.locator('#submit').click();
    await p.waitForFunction(()=>document.querySelector('#ai-status')?.textContent.includes('Narration complete'));
    assert.equal(pcRequests.length,arrivalRequestIndex+1,'One typed composition call completes PC narration without a same-model critic');
    const arrivalRequest=pcRequests[arrivalRequestIndex];
    assert.equal(arrivalRequest.model,'qwen3.5:9b');assert.equal(arrivalRequest.think,false);
    assert.equal(arrivalRequest.options.num_predict,160);
    assert.ok(arrivalRequest.format.properties.detail_ids);
    assert.equal(Object.hasOwn(arrivalRequest.format.properties,'text'),false,'The model has no arbitrary prose output field');
    const arrived=await p.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1')).history.at(-1));
    assert.ok(arrived.text.startsWith(arrived.canonical),'All original results remain in their confirmed order');
    assert.ok(arrived.text.endsWith('What do you do next?'));
    assert.equal(await p.locator('#story .entry.narrator').last().innerText(),arrived.text,'A composed reply displays the complete outcome exactly once');
    assert.equal(await p.locator('#story .entry.narrator').last().locator('.confirmed-result').count(),0);
    pcCompositionMode='empty';
    await p.locator('#action').fill('Examine the chain');await p.locator('#submit').click();
    await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
    assert.match(await p.locator('#ai-status').innerText(),/no extra detail was added/);
    const answerOnly=await p.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1')).history.at(-1));
    assert.equal(answerOnly.text,answerOnly.canonical,'A valid empty selection keeps the complete result');
    assert.equal(await p.locator('#story .entry.narrator').last().innerText(),answerOnly.canonical);
    // Repeating an unchanged inspection now has no optional composition.
    // Check that optimization, then restore a fresh discovery for each
    // negative decoder case so it actually exercises the PC response.
    const repeatCount=pcRequests.length;
    await p.locator('#action').fill('Examine the chain');await p.locator('#submit').click();
    await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
    assert.equal(pcRequests.length,repeatCount,'No model call when there is nothing it can add');
    assert.match(await p.locator('#turn-source').innerText(),/Game rules only/);
    const firstInspection=async()=>{
      const bridge=applyAction(newGame(),'Approach the bridge').state;
      await p.evaluate(save=>{
        localStorage.setItem('unwritten-realms-save-v1',JSON.stringify(save));
        localStorage.removeItem('unwritten-realms-undo-v1');
      },bridge);
      await p.reload({waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>document.querySelector('#mode-label')?.textContent==='PC narrator connected');
    };
    for(const mode of ['invented','truncated','duplicate','free-text']){
      await firstInspection();
      pcCompositionMode=mode;
      const beforeRequests=pcRequests.length;
      await p.locator('#action').fill('Examine the chain');await p.locator('#submit').click();
      await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
      assert.equal(pcRequests.length,beforeRequests+1,'Invalid composition does not trigger a second model or a quality reroll');
      assert.ok(pcRequests.at(-1).format?.properties?.detail_ids);
      assert.match(await p.locator('#ai-status').innerText(),/saved game result is shown/);
      const last=await p.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1')).history.at(-1));
      assert.equal(last.text,last.canonical,'Invalid or incomplete typed selections cannot replace the saved result');
      assert.ok(!last.text.includes('slab supports the chain'));
      assert.ok(!last.text.includes('silver dragon'));
    }
    pcCompositionMode='valid';
    for(const finishReason of ['length',null]){
      await firstInspection();
      pcCompositionFinish=finishReason;
      const beforeRequests=pcRequests.length;
      const before=await p.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1')));
      await p.locator('#action').fill('Examine the chain');await p.locator('#submit').click();
      await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
      assert.equal(pcRequests.length,beforeRequests+1,'Incomplete composition stops without a retry');
      const after=await p.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1')));
      assert.equal(after.turn,before.turn+1,'The resolved action remains saved once');
      assert.equal(after.history.at(-1).text,after.history.at(-1).canonical,'Incomplete composition cannot replace the saved outcome');
      assert.equal(after.scene,before.scene);
      assert.equal(after.gold,before.gold);
      assert.match(await p.locator('#ai-status').innerText(),/saved game result is shown/);
    }
    pcCompositionFinish='stop';
    const savedPCState=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1')));
    const physicalPCState=s=>({scene:s.scene,hp:s.hp,gold:s.gold,inventory:s.inventory,flags:s.flags,visited:s.visited});
    const pcPlanRequests=()=>pcRequests.filter(request=>actionAttemptSchema(request.format)?.properties?.mode);

    // The real PC UI sends the new bounded action schema. A harmless unfamiliar
    // phrasing executes immediately while preserving the exact player message.
    const beforeNatural=await savedPCState();
    const plansBeforeNatural=pcPlanRequests().length;
    const unfamiliarAction='I squint at that rusty loop.';
    await p.locator('#action').fill(unfamiliarAction);await p.locator('#submit').click();
    await p.waitForFunction(turn=>document.querySelector('#turn-text')?.textContent===`TURN ${turn}`&&!document.querySelector('#submit')?.disabled,beforeNatural.turn+1);
    assert.equal(await p.locator('#action-proposal').isVisible(),false,'A harmless PC interpretation should not require confirmation');
    assert.equal(pcPlanRequests().length,plansBeforeNatural+1,'Unfamiliar language must reach the PC structured interpreter');
    const planRequest=pcPlanRequests().at(-1);
    assert.match(planRequest.messages.at(-1).content,/I squint at that rusty loop\./);
    const attemptSchema=actionAttemptSchema(planRequest.format);
    assert.ok(attemptSchema.properties.mode.const==='attempt'||attemptSchema.properties.mode.enum?.includes('attempt'));
    assert.equal(attemptSchema.additionalProperties,false);
    assert.equal(attemptSchema.properties.version.const,2);
    assert.ok(attemptSchema.properties.clauses.required.includes('s0'));
    assert.equal(planRequest.options.num_predict,512);
    const planStepSchema=attemptSchema.properties.steps.items;
    const stepVariants=planStepSchema.oneOf||[planStepSchema];
    assert.ok(stepVariants.length>0,'The schema must describe available action-target groups');
    for(const variant of stepVariants){
      assert.equal(variant.additionalProperties,false);
      assert.ok(Array.isArray(variant.properties?.capability?.enum));
      assert.ok(Array.isArray(variant.properties?.target?.enum));
      assert.ok(Array.isArray(variant.properties?.source?.enum));
    }
    const stepCapabilities=new Set(stepVariants.flatMap(variant=>variant.properties.capability.enum));
    const stepTargets=new Set(stepVariants.flatMap(variant=>variant.properties.target.enum));
    const allowsPair=(capability,target)=>stepVariants.some(variant=>
      variant.properties.capability.enum.includes(capability)&&variant.properties.target.enum.includes(target));
    assert.ok(stepCapabilities.has('observe'));
    assert.ok(stepTargets.has('bridge.chain'));
    assert.ok(stepTargets.has('route.fortress'),'A known route remains an identifiable attempt even while Gorren blocks it');
    assert.ok(!stepTargets.has('the old bridge hoist\'s rusted iron chain'));
    assert.ok(allowsPair('observe','bridge.chain'),'The scene chain is an observable target');
    assert.ok(allowsPair('move','route.fortress'),'The known fortress route remains a travel attempt');
    assert.equal(allowsPair('move','bridge.chain'),false,'The generation schema itself must exclude invalid capability-target pairings');
    const naturallyResolved=await savedPCState();
    assert.equal(naturallyResolved.history.at(-2).text,unfamiliarAction);
    assert.equal(naturallyResolved.flags.bridgeInspected,true);
    assert.match(naturallyResolved.history.at(-1).canonical,/chain|hoist/i);
    assert.deepEqual(physicalPCState(naturallyResolved),physicalPCState(beforeNatural));

    // A valid information request can have no executable steps and still be a
    // useful saved exchange. Its absence of effects is not a failed proposal.
    pcPlanResponse={version:2,mode:'question',clauses:{s0:'question'},steps:[]};
    const inquiry='Any sense of whether that hoist is still holding a load.';
    const beforeInquiry=await savedPCState(),plansBeforeInquiry=pcPlanRequests().length;
    await p.locator('#action').fill(inquiry);await p.locator('#submit').click();
    await p.waitForFunction(turn=>document.querySelector('#turn-text')?.textContent===`TURN ${turn}`&&!document.querySelector('#submit')?.disabled,beforeInquiry.turn+1);
    const answered=await savedPCState();
    assert.equal(pcPlanRequests().length,plansBeforeInquiry+1);
    assert.equal(await p.locator('#action-proposal').isVisible(),false);
    assert.equal(answered.history.at(-2).text,inquiry);
    assert.match(answered.history.at(-1).canonical,/slab|chain|hoist/);
    assert.deepEqual(physicalPCState(answered),physicalPCState(beforeInquiry));

    // Deterministic method/amount explanations are saved exchanges, not only
    // transient status messages. No model-authored text becomes a fact.
    pcPlanResponse={version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability:'pay',target:'bridge.ogre'}]};
    const partialPayment='I pay only two crowns.',beforeClarification=await savedPCState(),requestsBeforeClarification=pcRequests.length;
    await p.locator('#action').fill(partialPayment);await p.locator('#submit').click();
    await p.waitForFunction(turn=>document.querySelector('#turn-text')?.textContent===`TURN ${turn}`&&!document.querySelector('#submit')?.disabled,beforeClarification.turn+1);
    const clarified=await savedPCState();
    assert.deepEqual(physicalPCState(clarified),physicalPCState(beforeClarification));
    assert.equal(clarified.history.at(-2).text,partialPayment);
    assert.match(clarified.history.at(-1).canonical,/3 crowns/);
    assert.equal(pcRequests.length,requestsBeforeClarification+2,'One uncommitted planner repair precedes the saved clarification; no narrator replacement follows');
    assert.equal(await p.locator('#action-proposal').isVisible(),false);
    assert.match(await p.locator('#story-message').innerText(),/clarification.*saved/);

    // The real entry boundary keeps each part of a complete mixed turn. Only
    // model computation is doubled; dispatch, saving and memory are real.
    pcCompositionMode='invented';
    for(const [mixed,target,promise] of [
      ['I promise Gorren that I will return. Inspect his club.','bridge.club',true],
      ['What would I need to lower the slab? Inspect the hoist.','bridge.hoist',false]
    ]){
      const beforeMixed=await savedPCState(),plansBeforeMixed=pcPlanRequests().length;
      await p.locator('#action').fill(mixed);await p.locator('#submit').click();
      await p.waitForFunction(turn=>document.querySelector('#turn-text')?.textContent===`TURN ${turn}`&&!document.querySelector('#submit')?.disabled,beforeMixed.turn+1);
      const savedMixed=await savedPCState();
      for(const key of ['scene','hp','gold','inventory'])assert.deepEqual(savedMixed[key],beforeMixed[key]);
      assert.equal(savedMixed.flags.focusId,target);
      assert.equal(savedMixed.flags.bridgeSlab,beforeMixed.flags.bridgeSlab);
      assert.equal(savedMixed.memory.commitments.length,beforeMixed.memory.commitments.length+(promise?1:0));
      if(promise){
        assert.equal(savedMixed.memory.commitments.at(-1).text.trim(),'I promise Gorren that I will return.');
        assert.deepEqual(savedMixed.memory.commitments.at(-1).audience,['ogre']);
        assert.equal(savedMixed.memory.commitments.at(-1).status,'open');
        assert.match(savedMixed.history.at(-1).canonical,/promise/);
        assert.match(savedMixed.history.at(-1).canonical,/club/);
      }else assert.match(savedMixed.history.at(-1).canonical,/brake|peg|slab/);
      assert.equal(savedMixed.history.at(-2).text,mixed);
      assert.equal(pcPlanRequests().length,plansBeforeMixed,'A complete deterministic mixed turn needs no model interpretation');
      assert.equal(await p.locator('#action').inputValue(),'');
      assert.equal(savedMixed.history.at(-1).text,savedMixed.history.at(-1).canonical,'An invalid composition leaves the whole saved result visible');
    }
    pcCompositionMode='valid';

    // A single structural repair stays inside the same unsaved proposal and
    // never repeats a completed physical action. Both calls remain observable.
    pcPlanQueue.push('{"gold":9999}',{version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability:'observe',target:'bridge.chain'}]});
    const beforeRepair=await savedPCState(),plansBeforeRepair=pcPlanRequests().length;
    await p.locator('#action').fill(unfamiliarAction);await p.locator('#submit').click();
    await p.waitForFunction(turn=>document.querySelector('#turn-text')?.textContent===`TURN ${turn}`&&!document.querySelector('#submit')?.disabled,beforeRepair.turn+1);
    const repaired=await savedPCState();
    assert.equal(pcPlanRequests().length,plansBeforeRepair+2);
    assert.equal(pcPlanQueue.length,0);
    assert.equal(repaired.turn,beforeRepair.turn+1,'Both proposals lead to at most one saved turn');
    const expectedRepairState=physicalPCState(beforeRepair);
    expectedRepairState.flags={...expectedRepairState.flags,focusId:'bridge.chain'};
    assert.deepEqual(physicalPCState(repaired),expectedRepairState,'Only the requested observation may change the saved focus');
    assert.match(repaired.history.at(-1).canonical,/chain/);
    assert.ok(JSON.parse(pcPlanRequests().at(-1).messages.at(-1).content).repair);
    assert.ok(repaired.history.at(-1).text.startsWith(repaired.history.at(-1).canonical));

    // These upstream replies deliberately violate the requested schema. Neither
    // the live UI nor the rule engine may turn them into added effects or items.
    const invalidPlanReplies=[
      ['malformed JSON','{"mode":"attempt","steps":['],
      ['legacy reply under source-bound context',{mode:'attempt',steps:[{capability:'observe',target:'bridge.chain'}]}],
      ['extra state patch',{version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability:'observe',target:'bridge.chain'}],gold:9999,flags:{ogre:'dead'}}],
      ['extra step effect',{version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability:'observe',target:'bridge.chain',reward:'Jeweled crown'}]}],
      ['unavailable target',{version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability:'take',target:'bridge.jeweled_crown'}]}]
    ];
    for(const [label,reply] of invalidPlanReplies){
      pcPlanResponse=reply;
      const beforeInvalid=await savedPCState();
      const requestsBeforeInvalid=pcPlanRequests().length;
      await p.locator('#action').fill(unfamiliarAction);await p.locator('#submit').click();
      await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
      assert.equal(pcPlanRequests().length,requestsBeforeInvalid+2,`${label}: one repair is bounded and both invalid responses remain in the call record`);
      assert.equal(await p.locator('#action-proposal').isVisible(),false,`${label}: an invalid plan cannot become a confirmable proposal`);
      assert.deepEqual(physicalPCState(await savedPCState()),physicalPCState(beforeInvalid),`${label}: no model-supplied world effect may be applied`);
    }

    // A complete ordered request executes once on submission. The same turn
    // records its promise, pays the actual toll, and then crosses the bridge.
    // Reload and Undo retain or restore the whole turn without asking again.
    pcPlanResponse={version:2,mode:'attempt',clauses:{s0:'promise',s1:'attempt'},steps:[{source:'s1',capability:'pay',target:'bridge.ogre'},{source:'s1',capability:'move',target:'route.fortress'}]};
    const compoundAction='I promise Gorren to return tomorrow. Settle his demand and continue to the far stronghold.';
    const beforeCompound=await savedPCState(),plansBeforeCompound=pcPlanRequests().length;
    await p.locator('#action').fill(compoundAction);await p.locator('#submit').click();
    await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
    const completed=await savedPCState();
    assert.equal(pcPlanRequests().length,plansBeforeCompound+1,'One complete interpretation drives the entire ordered turn');
    assert.equal(await p.locator('#action-proposal').isVisible(),false);
    assert.equal(completed.scene,'fortress');
    assert.equal(completed.gold,beforeCompound.gold-3);
    assert.equal(completed.flags.ogre,'paid');
    assert.equal(completed.turn,beforeCompound.turn+1);
    assert.equal(completed.history.at(-2).text,compoundAction);
    assert.match(completed.history.at(-1).canonical,/three crowns|three-crown/i);
    assert.match(completed.history.at(-1).canonical,/cross|Ashen Keep/i);
    assert.equal(completed.memory.events.at(-1).turn,completed.turn);
    assert.equal(completed.memory.events.filter(event=>event.turn===completed.turn).length,1);
    assert.equal(completed.memory.commitments.length,beforeCompound.memory.commitments.length+1);
    assert.equal(completed.memory.commitments.at(-1).text.trim(),'I promise Gorren to return tomorrow.');
    assert.deepEqual(completed.memory.commitments.at(-1).audience,['ogre']);
    assert.equal(completed.memory.commitments.at(-1).status,'open');
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>document.querySelector('#mode-label')?.textContent==='PC narrator connected');
    assert.deepEqual(await savedPCState(),completed,'Reload retains one complete interpreted turn');
    await p.locator('[data-panel="journal"]').click();await p.locator('#undo-last').click();
    assert.deepEqual(await savedPCState(),beforeCompound,'Undo reverses the payment, journey and promise together');
    await p.locator('[data-panel="ai"]').click();

    // The question selector runs once before saving. Only its model computation
    // is doubled here; source snapshots, validation, persistence and lifecycle
    // behavior use the actual application and PC host.
    const defer=()=>{let resolve;const promise=new Promise(done=>{resolve=done;});return {promise,resolve};};
    const within=async promise=>{let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Expected question/composition request did not arrive')),10000);})]);}finally{clearTimeout(timer);}};
    const seedPC=async commands=>{
      const seeded=commands.reduce((saved,input)=>applyAction(saved,input).state,newGame());
      await p.evaluate(save=>{localStorage.setItem('unwritten-realms-save-v1',JSON.stringify(save));localStorage.removeItem('unwritten-realms-undo-v1');},seeded);
      await p.reload({waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>document.querySelector('#mode-label')?.textContent==='PC narrator connected');
      return savedPCState();
    };
    // Removing the extra approval does not weaken the commit boundary. An
    // interpreted movement cannot be applied when the primary save fails.
    const plannedMove='I hasten in the direction of the clanging';
    const beforeMoveSaveFailure=await seedPC([]);
    pcPlanResponse={version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability:'move',target:'route.valley'}]};
    await p.evaluate(()=>{
      window.__restoreMoveStorage=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){if(key==='unwritten-realms-save-v1')throw new DOMException('Test quota failure','QuotaExceededError');return window.__restoreMoveStorage.call(this,key,value);};
    });
    const requestsBeforeMoveSaveFailure=pcRequests.length;
    await p.locator('#action').fill(plannedMove);await p.locator('#submit').click();
    await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
    assert.deepEqual(await savedPCState(),beforeMoveSaveFailure);
    assert.match(await p.locator('#save-status').innerText(),/not saved or applied/);
    assert.equal(await p.locator('#action').inputValue(),plannedMove);
    assert.equal(pcRequests.length,requestsBeforeMoveSaveFailure+1,'A failed direct movement save stops before composition');
    await p.evaluate(()=>{Storage.prototype.setItem=window.__restoreMoveStorage;delete window.__restoreMoveStorage;});

    // Pausing during interpretation invalidates its eventual result. No late
    // response may apply an action after the player has paused the PC narrator.
    const beforePausedMove=await seedPC([]),planSeen=defer(),planRelease=defer(),planReturned=defer();
    pcPlanHold=async()=>{planSeen.resolve();await planRelease.promise;planReturned.resolve();};
    const requestsBeforePausedMove=pcRequests.length;
    await p.locator('#action').fill(plannedMove);await p.locator('#submit').click();
    await within(planSeen.promise);await p.locator('#pc-disconnect').click();
    planRelease.resolve();await within(planReturned.promise);
    await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
    assert.deepEqual(await savedPCState(),beforePausedMove,'A stale planner response cannot save its movement');
    assert.equal(await p.locator('#action').inputValue(),plannedMove);
    assert.equal(pcRequests.length,requestsBeforePausedMove+1,'A cancelled interpretation does not compose or retry');
    assert.match(await p.locator('#mode-label').innerText(),/paused/);
    pcPlanHold=null;
    await p.locator('#pc-connect').click();
    await p.waitForFunction(()=>document.querySelector('#mode-label')?.textContent==='PC narrator connected');

    const selectQuestionFacts=(packet,choose)=>({version:1,answers:packet.questions.map(question=>{
      const facts=packet.fact_sets.find(set=>set.id===question.fact_set).facts;
      const ids=choose(question,facts);
      return {question_id:question.id,fact_ids:ids,unknown:ids.length===0};
    })});
    const questionRequests=()=>pcRequests.filter(request=>request.format?.properties?.answers);
    pcCompositionMode='empty';
    const beforeQuestions=await seedPC(['Enter the forest','Climb to the tower','Read the star chart']);
    const questionSeen=defer(),questionRelease=defer(),questionCount=questionRequests().length;
    pcQuestionHandler=async packet=>{
      questionSeen.resolve(packet);await questionRelease.promise;
      return selectQuestionFacts(packet,question=>/learned/.test(question.text)?['knowledge.tower.chart']:['public.tower.lantern']);
    };
    await p.locator('#action').fill('What have I already learned from that chart? Has the lantern been lit?');await p.locator('#submit').click();
    const questionPacket=await within(questionSeen.promise);
    assert.equal(questionPacket.questions.length,2);assert.equal(questionPacket.fact_sets.length,1);
    assert.deepEqual(await savedPCState(),beforeQuestions,'No question reply is committed before its complete batch returns');
    assert.equal(await p.locator('#action-proposal').isVisible(),false,'A read-only question never asks for consequential confirmation');
    questionRelease.resolve();await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
    const resolvedQuestions=await savedPCState();
    assert.equal(questionRequests().length,questionCount+1);
    assert.match(resolvedQuestions.history.at(-1).canonical,/Moonlight opens what iron cannot/);
    assert.match(resolvedQuestions.history.at(-1).canonical,/unlit signal lantern/);
    assert.deepEqual(physicalPCState(resolvedQuestions),physicalPCState(beforeQuestions));
    assert.equal(Object.hasOwn(resolvedQuestions,'pendingQuestions'),false,'Selector metadata is not persisted as world state');
    await p.locator('[data-panel="journal"]').click();
    await p.locator('#undo-last').click();assert.deepEqual(await savedPCState(),beforeQuestions,'Undo restores the pre-question save once');
    await p.locator('[data-panel="ai"]').click();

    // A mixed batch retains the unsupported question while answering the other
    // one. The later composition status must not hide that partial result.
    pcQuestionHandler=packet=>selectQuestionFacts(packet,(question,facts)=>facts.length?['player.location']:[]);
    await p.locator('#action').fill('How heavy is my backpack? In which place am I standing?');await p.locator('#submit').click();
    await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
    const partialQuestions=await savedPCState();
    assert.match(partialQuestions.history.at(-1).canonical,/cannot identify the recorded detail/);
    assert.match(partialQuestions.history.at(-1).canonical,/You are at The Starwatch Tower/);
    assert.match(await p.locator('#ai-status').innerText(),/did not answer every question/);

    // A transport failure cannot discard an already validated physical result
    // or repeat it. Its unanswered question remains explicit after composition.
    const beforeMoveQuestion=await seedPC([]);
    pcQuestionHandler=async()=>{throw Error('Simulated question inference failure');};
    pcPlanResponse={version:2,mode:'attempt',clauses:{s0:'attempt',s1:'question'},steps:[{source:'s0',capability:'move',target:'route.forest'}]};
    const failedQuestionCount=questionRequests().length;
    await p.locator('#action').fill('Take the narrow trail into the pines. In which place am I standing?');await p.locator('#submit').click();
    await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
    assert.equal(await p.locator('#action-proposal').isVisible(),false,'The submitted physical action does not wait for a second approval');
    const movedWithClarification=await savedPCState();
    assert.equal(movedWithClarification.scene,'forest');assert.equal(movedWithClarification.turn,beforeMoveQuestion.turn+1);
    assert.match(movedWithClarification.history.at(-1).canonical,/You follow the narrow woodland trail/);
    assert.match(movedWithClarification.history.at(-1).canonical,/cannot identify the recorded detail/);
    assert.equal(questionRequests().length,failedQuestionCount+1,'A failed question is never rerolled');
    assert.match(await p.locator('#ai-status').innerText(),/Question interpretation was unavailable/);

    // Primary save failure leaves the old adventure untouched even when the
    // selector produced a valid answer; no subsequent composition is started.
    await seedPC([]);
    pcQuestionHandler=packet=>selectQuestionFacts(packet,()=>['player.location']);
    const beforeQuestionSaveFailure=await p.evaluate(()=>localStorage.getItem('unwritten-realms-save-v1'));
    await p.evaluate(()=>{
      window.__restoreQuestionStorage=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){if(key==='unwritten-realms-save-v1')throw new DOMException('Test quota failure','QuotaExceededError');return window.__restoreQuestionStorage.call(this,key,value);};
    });
    const beforeSaveFailureRequests=pcRequests.length;
    await p.locator('#action').fill('In which place am I standing?');await p.locator('#submit').click();
    await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
    assert.equal(await p.evaluate(()=>localStorage.getItem('unwritten-realms-save-v1')),beforeQuestionSaveFailure);
    assert.match(await p.locator('#save-status').innerText(),/not saved or applied/);
    assert.equal(pcRequests.length,beforeSaveFailureRequests+1,'A failed primary save stops before optional composition');
    await p.evaluate(()=>{Storage.prototype.setItem=window.__restoreQuestionStorage;delete window.__restoreQuestionStorage;});

    // A user pause invalidates a still-pending selector even if its upstream
    // response arrives later. The original save and unsent action remain.
    const beforeCancelledQuestion=await seedPC([]),cancelSeen=defer(),cancelRelease=defer(),cancelReturned=defer();
    pcQuestionHandler=async packet=>{cancelSeen.resolve();await cancelRelease.promise;cancelReturned.resolve();return selectQuestionFacts(packet,()=>['player.location']);};
    await p.locator('#action').fill('In which place am I standing?');await p.locator('#submit').click();
    await within(cancelSeen.promise);await p.locator('#pc-disconnect').click();
    cancelRelease.resolve();await within(cancelReturned.promise);
    await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
    assert.deepEqual(await savedPCState(),beforeCancelledQuestion);
    assert.equal(await p.locator('#action').inputValue(),'In which place am I standing?');
    assert.match(await p.locator('#mode-label').innerText(),/paused/);

    // Canceling optional prose after the main commit preserves the canonical
    // saved turn and suppresses a late composed replacement.
    await seedPC(['Approach the bridge']);
    const compositionSeen=defer(),compositionRelease=defer(),compositionReturned=defer();
    pcCompositionMode='valid';pcCompositionHold=async()=>{compositionSeen.resolve();await compositionRelease.promise;compositionReturned.resolve();};
    await p.locator('#action').fill('Examine the chain');await p.locator('#submit').click();
    await within(compositionSeen.promise);
    const committedBeforePause=await savedPCState();
    assert.equal(committedBeforePause.history.at(-1).text,committedBeforePause.history.at(-1).canonical);
    await p.locator('#pc-disconnect').click();compositionRelease.resolve();await within(compositionReturned.promise);
    await p.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
    assert.deepEqual(await savedPCState(),committedBeforePause,'Canceling prose cannot roll back or replace the canonical saved action');
    pcCompositionHold=null;
    await p.locator('#pc-connect').click();await p.waitForFunction(()=>document.querySelector('#mode-label')?.textContent==='PC narrator connected');

    const pcSave=await p.evaluate(()=>localStorage.getItem('unwritten-realms-save-v1'));
    const requestsBeforeLab=pcRequests.length;
    await p.goto(pcOrigin+'/ai-lab.html',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>!!document.querySelector('#lab-profile option[value="pc"]'));
    await p.locator('#lab-profile').selectOption('pc');
    await p.locator('#lab-load').click();
    await p.waitForFunction(()=>document.querySelector('#lab-status')?.dataset.phase==='ready');
    assert.equal(pcRequests.length,requestsBeforeLab,'The lab reuses pairing without generating during status checks');
    await p.locator('#lab-run').click();
    await p.waitForFunction(()=>document.querySelector('#lab-status')?.textContent.includes('12 cases finished'));
    assert.equal(await p.locator('.case-result').count(),12);
    assert.equal(await p.evaluate(()=>window.__gpuWorkers),0);
    assert.equal(await p.evaluate(()=>localStorage.getItem('unwritten-realms-save-v1')),pcSave);
    const downloadPromise=p.waitForEvent('download');await p.locator('#lab-export').click();
    const report=JSON.parse(await readFile(await (await downloadPromise).path(),'utf8'));
    assert.equal(report.metadata.runtime,'Ollama');assert.equal(report.metadata.modelId,'qwen3.5:9b');
    assert.equal(report.summary.modelQualified,false);
    assert.ok(!JSON.stringify(report).includes(pcHost.pairCode));
  }finally{await pcContext.close();}
  if(errorList.length)throw new Error("Browser JS errors: "+errorList.join(" | "));
  console.log("Mobile Chromium smoke PASS: story, saved hide/peek context, save failure rollback, offline, default narrator startup, legacy confirmed interpretation, PC structured natural actions, batched authored-fact question answers, question failure/cancellation/undo, licensed narration, rejected invalid compositions/plans, direct interpreted movement and ordered actions with reload/Undo/save-failure/pause protection, AI lab and export, mocked generation and crash recovery (not physical iPhone inference or model-quality evidence).");
} finally {
  if(browser)await browser.close();
  if(pcHost)await pcHost.close();
  await new Promise(r=>server.close(r));
}
