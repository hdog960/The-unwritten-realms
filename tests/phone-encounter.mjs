// Full packaged phone flow. Only the upstream Ollama service is a double.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createPCHost} from '../pc-host/server.mjs';
import {LOCAL_BASELINE} from '../pc-host/providers.mjs';
const found={name:LOCAL_BASELINE.modelId,digest:LOCAL_BASELINE.digest,details:{quantization_level:LOCAL_BASELINE.quantization}};
const passage='The reeds bow toward the chapel and streaks of foam drift toward the chapel.';
let calls=0,proseCalls=0;
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const host=createPCHost({root,port:0,pinBaseline:true,fetchImpl:async(url,init={})=>{
  const endpoint=new URL(url).pathname;
  if(endpoint==='/api/tags'||endpoint==='/api/ps')return Response.json({models:[found]});
  if(endpoint==='/api/version')return Response.json({version:LOCAL_BASELINE.ollamaVersion});
  assert.equal(endpoint,'/api/chat');
  const body=JSON.parse(init.body);
  if(body.format.properties.passage){
    assert.match(body.messages.at(-1).content,/threads of foam/);
    calls++;
    const text=++proseCalls===1?passage:passage+' A secret gate opens.';
    return Response.json({done:true,done_reason:'stop',model:found.name,message:{role:'assistant',content:JSON.stringify({passage:text})}});
  }
  if(body.format.properties.lead&&!body.format.properties.detail_ids){
    calls++;
    const lead=JSON.parse(body.messages.at(-1).content).optional_leads[0];
    return Response.json({done:true,done_reason:'stop',model:found.name,message:{role:'assistant',content:JSON.stringify({lead})}});
  }
  assert.ok(body.format.properties.detail_ids);
  const packet=JSON.parse(body.messages.at(-1).content);
  const motif=packet.motifs[0];
  const sentence=motif?{motif:motif.id,opening:motif.opening[0],middle:motif.middle[0],close:motif.close[0]}:{motif:'none'};
  const draft={version:2,sentence,detail_ids:[],follow_up:'none'};
  if(packet.optional_leads){
    const lead=packet.optional_leads.find(c=>c==='Examine the water')||packet.optional_leads[0];
    assert.ok(body.format.properties.lead.enum.includes(lead));
    draft.lead=lead;
  }
  calls++;
  return Response.json({done:true,done_reason:'stop',model:found.name,message:{role:'assistant',content:JSON.stringify(draft)}});
}});
let browser;
try{
  const address=await host.listen();
  browser=await chromium.launch({headless:true,...(process.env.UNWRITTEN_CHROMIUM_PATH?{executablePath:process.env.UNWRITTEN_CHROMIUM_PATH}:{})});
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(8000);
  await p.goto('http://127.0.0.1:'+address.port+'/');
  await p.locator('#pc-pair-code').fill(host.pairCode);
  await p.locator('#pc-connect').tap();
  const connected=()=>p.waitForFunction(()=>document.querySelector('#mode-label').textContent==='PC narrator connected');
  await connected();
  const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1')));
  async function play(raw,expected,pc=true){
    const before=await save(),count=calls;
    await p.locator('#action').fill(raw);
    await p.locator('#submit').tap();
    await p.waitForFunction(()=>!document.querySelector('#submit').disabled);
    const after=await save(),receipt=await p.locator('#turn-source').innerText();
    console.log(after.turn,raw,receipt);
    assert.equal(after.turn,before.turn+1);
    assert.equal(after.history.at(-2).text,raw);
    assert.match(after.history.at(-1).canonical,expected);
    assert.equal(after.gold,12);
    assert.equal(calls,count+Number(pc));
    if(pc){
      assert.ok(receipt.includes(found.name));
      assert.ok(receipt.includes(after.history.at(-1).text===after.history.at(-1).canonical?'No extra text':'Composed a sentence'));
    }else assert.match(receipt,/Game rules only · PC disconnected/);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    return after;
  }
  await play('I quickly hide while making sure nothing is sneaking up behind me.',/shoulder.*ferns/);
  await play('Wait to see if anything comes out',/deer/);
  await play('Move toward the bells',/chapel/);
  assert.match(await p.locator('#suggestions button').first().innerText(),/✦ Examine the water/);
  const valley=await save();
  await p.locator('#suggestions button').first().tap();
  await p.waitForFunction(()=>!document.querySelector('#submit').disabled);
  const guided=await save();
  assert.equal(guided.history.at(-2).text,'Examine the water');
  assert.equal(guided.gold,12);
  assert.equal(guided.turn,valley.turn+1);
  await p.locator('[data-panel="journal"]').tap();
  await p.locator('#undo-last').tap();
  assert.deepEqual(await save(),valley);
  await p.locator('[data-panel="ai"]').tap();
  const before=await play('Investigate the reeds',/three old crowns/);
  const final=await play('I take the bowl and investigate it',/mud.*drawing/is);
  assert.equal(final.flags.bowlStudied,true);
  await p.reload();await connected();
  assert.deepEqual(await save(),final);
  assert.equal(await p.locator('#turn-source').textContent(),'');
  await p.locator('[data-panel="journal"]').tap();
  await p.locator('#undo-last').tap();
  assert.deepEqual(await save(),before);
  await p.locator('[data-panel="ai"]').tap();
  // Independent prose verification happens in the actual phone app.
  // A fabricated third event is withheld without undoing the observation.
  for(const accepted of [true,false]){
    await p.locator('#action').fill('Watch the current.');
    await p.locator('#submit').tap();
    await p.waitForFunction(()=>!document.querySelector('#submit').disabled);
    const read=await save(),last=read.history.at(-1);
    assert.match(last.canonical,/threads of foam/i);
    assert.equal(last.text,accepted?passage:last.canonical);
    assert.match(await p.locator('#turn-source').innerText(),accepted?/Wrote scene prose/:/Draft declined/);
    assert.equal(read.turn,before.turn+1);
    assert.equal(read.memory.events.at(-1).outcome,last.canonical);
    assert.equal(read.gold,before.gold);
    assert.doesNotMatch(JSON.stringify(read),/secret gate/);
    await p.reload();await connected();
    assert.deepEqual(await save(),read);
    assert.equal(await p.locator('#story .entry.narrator').last().innerText(),last.text);
    await p.locator('[data-panel="journal"]').tap();
    await p.locator('#undo-last').tap();
    assert.deepEqual(await save(),before);
    await p.locator('[data-panel="ai"]').tap();
  }
  assert.equal(proseCalls,2);
  await p.locator('#pc-disconnect').tap();
  await play('Pick up the bowl and examine it',/drawing/,false);
  assert.deepEqual(errors,[]);
  console.log('PASS: paired mobile simulation, model double, reload, Undo, disconnected play.');
}finally{await browser?.close();await host.close()}
