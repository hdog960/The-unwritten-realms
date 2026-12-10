import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve, extname } from "node:path";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const types = { ".html":"text/html", ".js":"text/javascript", ".json":"application/json", ".webmanifest":"application/manifest+json", ".svg":"image/svg+xml", ".css":"text/css" };
const server=createServer(async (req,res)=>{
  const path = decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  const filename=resolve(root, "."+ (path === "/" ? "/index.html" : path));
  if (!filename.startsWith(root+"/")) { res.writeHead(403).end(); return; }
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
const errorList=[];
try {
  browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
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
  assert.match(await page.locator(".footer").innerText(),/v0\.7/);
  assert.match(await page.locator("#location").innerText(),/Hollow Road/);
  assert.match(await page.locator("#mobile-ai-status").innerText(),/GPU-01: WebGPU is unavailable/);
  assert.equal(await page.locator("#repair-home-app").isVisible(),false);
  await page.locator("#action").fill("I sneak toward the bridge");
  await page.locator("#submit").click();
  assert.match(await page.locator("#location").innerText(),/Broken Bridge/);
  assert.match(await page.locator("#scene-details").innerText(),/chain hangs above the ogre/);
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
  await page.locator("#import-save").setInputFiles({name:"unwritten-backup.json",mimeType:"application/json",buffer:Buffer.from(backup)});
  // File.text() and the confirmation run asynchronously after the change event;
  // wait for the actual restored state rather than racing the event handler.
  await page.waitForFunction(() => document.querySelector("#turn-text")?.textContent === "TURN 2", null, {timeout:10000});
  assert.match(await page.locator("#save-status").innerText(),/Adventure restored and saved/);
  assert.match(await page.locator("#turn-text").innerText(),/TURN 2/);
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
  assert.match(await page.locator("#ai-status").innerText(),/GPU-01: WebGPU is unavailable/);
  for(const id of ["load-ai","load-ai-enhanced","load-ai-cpu","mobile-ai-consent"])assert.equal(await page.locator("#"+id).count(),0);
  assert.equal(await page.locator("#retry-360m").isVisible(),true);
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
    await repairPage.route("**/app.js?v=071",route=>blockModule?route.abort():route.continue());
    await repairPage.goto(origin+"/",{waitUntil:"domcontentloaded"});
    assert.match(await repairPage.locator("#mobile-ai-status").innerText(),/v0\.7/);
    await repairPage.evaluate(data=>localStorage.setItem("unwritten-realms-save-v1",data),backup);
    await repairPage.locator("#load-ai-mobile").click();
    assert.match(await repairPage.locator("#mobile-ai-status").innerText(),/STARTUP-01/);
    assert.equal(await repairPage.locator("#repair-home-app").isVisible(),true);
    blockModule=false;
    await repairPage.locator("#repair-home-app").click();
    await repairPage.waitForURL(/app-refresh=071/);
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
          if(data.type==="init")queueMicrotask(()=>this.onmessage?.({data:{type:"ready",model:"SmolLM2-360M-Instruct-q4f16_1-MLC"}}));
          if(data.type==="generate")queueMicrotask(()=>this.onmessage?.({data:{type:"generated",id:data.id,text:"You walk toward the broken bridge. An ogre watches from the road."}}));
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
    assert.match(await p.locator("#scene-details").innerText(),/chain hangs above the ogre/);
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem("unwritten-realms-save-v1")).turn),1);
    await p.reload({waitUntil:"domcontentloaded"});
    await p.waitForFunction(()=>document.querySelector("#mode-label")?.textContent==="AI narrator ready");
    assert.equal(await p.evaluate(()=>window.__workerCreated),1);
    await p.evaluate(()=>localStorage.setItem("unwritten-realms-360m-attempt-v1",JSON.stringify({active:true,interruptions:0,phase:"Loading weights"})));
    await p.reload({waitUntil:"domcontentloaded"});
    assert.match(await p.locator("#ai-status").innerText(),/SAFETY-02/);
    assert.equal(await p.evaluate(()=>window.__workerCreated),0);
    await p.locator("#retry-360m").click();
    await p.waitForFunction(()=>document.querySelector("#mode-label")?.textContent==="AI narrator ready");
    assert.equal(await p.evaluate(()=>window.__workerCreated),1);
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem("unwritten-realms-save-v1")).turn),1);
  }finally{await gatedContext.close();}
  if(errorList.length)throw new Error("Browser JS errors: "+errorList.join(" | "));
  console.log("Mobile Chromium smoke PASS: story, saves, offline, default narrator startup, mocked generation and crash recovery (not physical iPhone inference).");
} finally {
  if(browser)await browser.close();
  await new Promise(r=>server.close(r));
}
