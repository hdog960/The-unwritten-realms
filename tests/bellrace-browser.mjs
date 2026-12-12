// Play from the packaged site with native game rules, no pairing or model doubles.
// Build and serve dist, then pass the local URL as the first argument.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const origin=process.argv[2]||'http://127.0.0.1:3000/';
const browser=await chromium.launch({headless:true,...(process.env.UNWRITTEN_CHROMIUM_PATH?{executablePath:process.env.UNWRITTEN_CHROMIUM_PATH}:{})});
try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{configurable:true,value:undefined}));
  await page.goto(origin);
  const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('unwritten-realms-save-v1')));
  const panel=name=>page.locator('button[data-panel="'+name+'"]').tap();
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const send=async input=>{
    await page.locator('#action').fill(input);
    await page.locator('#submit').tap();
    await page.waitForFunction(()=>!document.querySelector('#submit').disabled);
    assert.ok(!await page.locator('#action-proposal').isVisible());
  };
  const initial=await save(),draft='I listen. '+ 'x'.repeat(800)+' Do not move.';
  await send(draft);
  assert.equal(await page.locator('#action').inputValue(),draft);
  assert.match(await page.locator('#story-message').innerText(),/Nothing was submitted/);
  assert.deepEqual(await save(),initial);
  const turn=async (input,scene)=>{
    const previous=await save();
    await send(input);
    const s=await save(),prose=await page.locator('#story .entry.narrator').last().innerText();
    console.log(JSON.stringify({turn:s.turn,input,scene:s.scene,hp:s.hp,gold:s.gold,inventory:s.inventory,prose,record:s.memory.events.find(e=>e.turn===s.turn)??null}));
    assert.equal(s.turn,previous.turn+1,input);
    assert.equal(s.history.at(-2).text,input);
    assert.equal(s.history.at(-1).canonical,prose);
    assert.equal(s.scene,scene,input);
    await fits();
    return s;
  };
  await turn('Enter the forest','forest');
  await turn('Collect a sturdy branch','forest');
  await turn('Return to the road','crossroads');
  await turn('Follow the bell','valley');
  await turn('Probe the water with my branch and enter the chapel','chapel');
  await turn('Take the relic','chapel');
  await panel('map');
  assert.doesNotMatch(await page.locator('#map-info').innerText(),/Bellrace/i);
  const discovered=await turn('Probe the water with my branch. Enter the Bellrace.','sluice');
  await page.reload();
  assert.deepEqual(await save(),discovered);
  await panel('map');
  assert.match(await page.locator('#map-info').innerText(),/Bellrace/);
  await page.setViewportSize({width:320,height:660});
  await fits();
  await page.setViewportSize({width:390,height:844});
  await turn('Walk to the keep','sluice');
  assert.ok((await turn('Turn the wheel to the left','sluice')).flags.sluiceJammed);
  assert.ok((await turn('Study the marks and turn the wheel clockwise','sluice')).flags.sluiceOpen);
  assert.match((await turn('Climb to the keep','fortress')).history.at(-1).text,/hatch.*lock/i);
  assert.match((await turn('Descend to the vault','vault')).history.at(-1).text,/tremor/i);
  const before=await turn('Read the inscriptions','vault');
  assert.match(before.history.at(-1).text,/restore.*dawn.*seal.*still.*claim.*dark/i);
  const end=await turn('Restore the beacon','vault');
  assert.equal(end.flags.ending,'restored');
  assert.doesNotMatch(end.history.at(-1).text,/bell (?:stops|falls silent)/i);
  assert.equal(end.flags.ogre,'guarding');
  assert.ok(!end.visited.includes('bridge'));
  await panel('journal');
  await page.locator('#undo-last').tap();
  await page.reload();
  assert.deepEqual(await save(),before);
  const other=await turn('Seal the beacon','vault');
  assert.equal(other.flags.ending,'sealed');
  assert.doesNotMatch(other.history.at(-1).text,/bell (?:stops|falls silent)/i);
  assert.deepEqual(errors,[]);
  console.log('Passed the Bellrace journey, rollback, reload, and alternate ending.');
}finally{
  await browser.close();
}
