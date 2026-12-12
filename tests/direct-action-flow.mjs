// Focused reproduction of the first-turn phone report. The real app, host,
// parsing, execution, save, reload and Undo run; only model computation is doubled.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createPCHost} from '../pc-host/server.mjs';

const root=fileURLToPath(new URL('../dist/',import.meta.url));
const input='I rush toward the ringing bells';
const requests=[],errors=[];
const host=createPCHost({port:0,root,fetchImpl:async(url,options={})=>{
  const endpoint=new URL(url).pathname;
  if(endpoint==='/api/tags')return Response.json({models:[{name:'qwen3.5:9b',digest:'direct-action-test-double'}]});
  if(endpoint==='/api/ps')return Response.json({models:[]});
  if(endpoint==='/api/version')return Response.json({version:'test-double'});
  if(endpoint==='/api/chat'){
    const body=JSON.parse(options.body);requests.push(body);
    const composition=Boolean(body.format?.properties?.detail_ids);
    const result=composition?{version:2,sentence:{motif:'none'},detail_ids:[],follow_up:'none'}:
      {version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability:'move',target:'route.valley'}]};
    return Response.json({model:'qwen3.5:9b',done:true,done_reason:'stop',message:{role:'assistant',content:JSON.stringify(result)},prompt_eval_count:120,eval_count:30,load_duration:1000000,total_duration:8000000});
  }
  return Response.json({error:'Unexpected upstream endpoint'},404);
}});
let browser;
try{
  const address=await host.listen(),origin='http://127.0.0.1:'+address.port;
  browser=await chromium.launch({headless:true,args:['--no-sandbox'],
    ...(process.env.UNWRITTEN_CHROMIUM_PATH?{executablePath:process.env.UNWRITTEN_CHROMIUM_PATH}:{})});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage();page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.locator('#pc-pair-code').fill(host.pairCode);await page.locator('#pc-connect').click();
  await page.waitForFunction(()=>document.querySelector('#mode-label')?.textContent==='PC narrator connected');
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1')));
  await page.locator('#action').fill(input);await page.locator('#submit').click();
  await page.waitForFunction(()=>!document.querySelector('#submit')?.disabled);
  const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1')));
  assert.equal(await page.locator('#action-proposal').isVisible(),false,'An understood PC movement must execute without asking the player to confirm it');
  assert.equal(after.scene,'valley');
  assert.equal(after.turn,before.turn+1);
  assert.equal(after.history.at(-2).text,input);
  assert.match(after.history.at(-1).canonical,/bell|mist|valley/i);
  assert.equal(after.gold,before.gold);assert.equal(after.hp,before.hp);assert.deepEqual(after.inventory,before.inventory);
  assert.equal(requests.filter(request=>request.format?.properties?.detail_ids).length,1,'Narration runs once after the action is saved');
  assert.equal(requests.length,1,'Clear travel is grounded directly, followed by one composition');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#mode-label')?.textContent==='PC narrator connected');
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1'))),after,'Reload retains the directly executed turn');
  await page.locator('[data-panel="journal"]').click();await page.locator('#undo-last').click();
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1'))),before,'Undo restores the complete prior adventure');
  assert.deepEqual(errors,[]);
  console.log('PASS: interpreted PC movement commits once without confirmation; reload and Undo preserve the complete adventure.');
}finally{
  if(browser)await browser.close();
  await host.close();
}
