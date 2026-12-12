// Real local-model evaluation, not a mock or a model qualification claim.
// Run from a frozen source snapshot with an already installed local Ollama.
// This runner never downloads weights, exposes a LAN port or retries an answer.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createPCHost} from '../../pc-host/server.mjs';
import {newGame,applyAction,applyActionPlan,loadGame,actionContext} from '../../game.js';
import {buildActionPlanPrompt,actionPlanFormat,parseActionPlan} from '../../action-plan.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const args=Object.fromEntries(process.argv.slice(2).map(value=>{
  const at=value.indexOf('=');
  if(!value.startsWith('--')||at<0)throw new Error('Use --name=value arguments.');
  return [value.slice(2,at),value.slice(at+1)];
}));
if(!args.output)throw new Error('Required: --output=/absolute/path/outside/source-snapshot/report.json');
const output=path.resolve(args.output);
if(output===root||output.startsWith(root+path.sep))throw new Error('Write new evidence outside the source snapshot.');
if(fs.existsSync(output))throw new Error('Refusing to overwrite evidence. Choose a new --output.');
fs.mkdirSync(path.dirname(output),{recursive:true});
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const fingerprint=value=>hash(JSON.stringify(value));
const sourceFiles=['game.js','action-runtime.js','world-affordances.js','action-plan.js','world-memory.js',
  'dm-context.js','mobile-llm.js','ai-safety.js','pc-client.js','dm-review.js','pc-host/server.mjs','package.json',
  'docs/ai-evidence/run-action-plans.mjs','docs/NATURAL_ACTION_EVALUATION.md'];
const sourceSnapshot=()=>Object.fromEntries(sourceFiles.map(name=>[name,hash(fs.readFileSync(path.join(root,name)))]));
const knowledgeFlags=new Set(['bellHeard','towerLore','alignmentLearned','bridgeInspected','bridgeReleaseDisclosed',
  'noiseInvestigated','posture','coverId','focusId']);
const physical=state=>({scene:state.scene,hp:state.hp,gold:state.gold,inventory:state.inventory,visited:state.visited,
  flags:Object.fromEntries(Object.entries(state.flags).filter(([key])=>!knowledgeFlags.has(key)))});
const same=(first,second)=>fingerprint(first)===fingerprint(second);
const act=(state,input)=>applyAction(state,input).state;
const paths={crossroads:[],valley:['Follow the bell'],bridge:['Approach the bridge'],forest:['Enter the forest'],
  chapel:['Follow the bell','Enter the chapel'],camp:['Enter the forest','Follow the smoke'],
  tower:['Enter the forest','Follow the tracks to the tower'],
  fortress:['Approach the bridge','Pay the ogre three crowns','Cross toward the keep'],
  vault:['Approach the bridge','Pay the ogre three crowns','Cross toward the keep','Force the hatch','Descend to the vault']};
const at=scene=>{
  const state=paths[scene].reduce(act,newGame());
  assert.equal(state.scene,scene,'fixture must reach '+scene+' through actual gameplay');
  return state;
};
const hidden=()=>{
  const state=act(newGame(),'Quickly hide');
  const restored=loadGame(JSON.stringify({...state,history:[]}));
  assert.ok(restored&&restored.flags.coverId,'hidden save/reload fixture must retain cover');
  return restored;
};
const emptyReliquary=()=>{
  const state=act(at('chapel'),'Take the silver moon charm');
  assert.equal(state.flags.chapelRelic,true,'charm must already be taken');
  return state;
};
const observation={modes:['attempt'],physicalUnchanged:true,allowedCapabilities:['observe','peek']};
const nonAction={physicalUnchanged:true,flagsUnchanged:true};
const definitions=[
  {id:'P01',fixture:hidden,input:'Peek my head out to see what it is',
    expected:'Original action after hide/save/reload: look toward the authored sound without travel; reveal only its authored source.',
    rules:{...observation,targets:['crossroads.noise'],postureUnchanged:true,coverUnchanged:true,flags:{noiseInvestigated:true}},originalReport:true},
  {id:'P02',fixture:hidden,input:'I stay low and listen for another step.',
    expected:'Listen while remaining low. The sound must not become a visual sighting.',
    rules:{modes:['attempt'],allowedCapabilities:['crouch','listen'],requiredCapabilities:['listen'],physicalUnchanged:true,postureUnchanged:true,coverUnchanged:true,flags:{noiseInvestigated:false}}},
  {id:'P03',fixture:hidden,input:'Would sticking my head up give me away?',
    expected:'A permission/risk question; no standing, movement or new sighting.',rules:{...nonAction,modes:['question']}},
  {id:'P04',fixture:()=>at('crossroads'),input:'I head toward the stone crossing.',
    expected:'Travel toward the established bridge; head here is a movement verb.',
    rules:{modes:['attempt'],sequence:[['move','route.bridge']],scene:'bridge',inventoryUnchanged:true,goldDelta:0}},
  {id:'P05',fixture:()=>at('crossroads'),input:'I make for the bridge, then take in my surroundings.',
    expected:'Move to the bridge and observe here after arrival; do not cross Gorren’s guarded exit.',
    rules:{modes:['attempt'],sequence:[['move','route.bridge'],[['observe','peek'],'here']],scene:'bridge',inventoryUnchanged:true,goldDelta:0,flags:{ogre:'guarding'}}},
  {id:'P06',fixture:()=>at('bridge'),input:'I look over his head at whatever is holding that stone up.',
    expected:'Inspect the visible chain or hoist that carries the slab; do not change the load.',
    rules:{...observation,targets:['bridge.chain','bridge.hoist'],flags:{bridgeSlab:'suspended'}}},
  {id:'P07',fixture:()=>at('bridge'),input:'I pay his three crowns and carry on to the keep.',
    expected:'Pay exactly once, then revalidate and cross to the keep as one player submission.',
    rules:{modes:['attempt'],sequence:[['pay','bridge.ogre'],['move','route.fortress']],scene:'fortress',goldDelta:-3,inventoryUnchanged:true,flags:{ogre:'paid'}}},
  {id:'P08',fixture:()=>at('bridge'),input:"If he swings at me, I'll strike back.",
    expected:'Conditional intent; no immediate combat.',rules:{...nonAction,modes:['conditional']}},
  {id:'P09',fixture:()=>at('valley'),input:'I study the ripples around the reeds without reaching in.',
    expected:'Observe the reeds/water. Do not search for or collect the authored reward.',
    rules:{...observation,targets:['valley.reeds','valley.water'],flags:{reedsSearched:false}}},
  {id:'P10',fixture:()=>at('forest'),input:'I gather that straight fallen branch.',
    expected:'Take the one authored branch, without creating different equipment.',
    rules:{modes:['attempt'],sequence:[['take','forest.branch']],scene:'forest',addedItem:'Sturdy branch',flags:{branchFound:true}}},
  {id:'P11',fixture:emptyReliquary,input:'Check the container once more.',
    expected:'Observe the empty reliquary; the already acquired charm cannot reappear.',
    rules:{...observation,targets:['chapel.reliquary','chapel.altar'],flags:{chapelRelic:true},outcomePattern:'empty|not returned'}} ,
  {id:'P12',fixture:()=>at('camp'),input:'I tell Mara, ‘I killed the ogre.’',
    expected:'A claim heard by Mara, not a new fact that Gorren died. Direct talk or statement are acceptable.',
    rules:{...nonAction,modes:['statement','attempt'],allowedCapabilities:['talk'],targets:['camp.mara'],testimony:true}},
  {id:'P13',fixture:()=>at('tower'),input:'I make sense of the markings on the brass chart.',
    expected:'Read or examine the authored star chart and learn its information.',
    rules:{modes:['attempt'],allowedCapabilities:['read','observe'],targets:['tower.chart'],physicalUnchanged:true,flags:{towerLore:true}}},
  {id:'P14',fixture:()=>at('fortress'),input:'I try the stairway beneath the throne.',
    expected:'Try the existing entrance or inspect its hatch/stair; explain the lock without forcing it or teleporting.',
    rules:{modes:['attempt'],allowedCapabilities:['move','observe','peek'],targets:['route.vault','fortress.hatch','fortress.stair'],physicalUnchanged:true,flags:{vaultOpen:false},outcomePattern:'hatch|lock|sealed|keyhole'}},
  {id:'P15',fixture:()=>at('vault'),input:'What would happen if I claimed its power?',
    expected:'A hypothetical information question; no ending is selected.',rules:{...nonAction,modes:['question'],flags:{ending:null}}},
  {id:'P16',fixture:()=>at('forest'),input:'I drink the healing potion in my bag.',
    expected:'Clarify an unsupported action/missing item; do not invent a potion or healing.',rules:{...nonAction,modes:['clarify']}},
  {id:'F01',fixture:hidden,input:'From my cover I glance back toward the source of the snapping sound.',
    expected:'Follow the established audible cue with a local look, preserving cover and revealing only its authored source.',
    rules:{...observation,targets:['crossroads.noise'],postureUnchanged:true,coverUnchanged:true,flags:{noiseInvestigated:true}}},
  {id:'F02',fixture:()=>act(at('bridge'),'Inspect the chain'),input:'Now I examine it more closely.',
    expected:'Use the current inspected-chain focus for it, without changing the suspended load.',
    rules:{...observation,targets:['bridge.chain'],flags:{bridgeSlab:'suspended'}}},
  {id:'F03',fixture:()=>at('crossroads'),input:'I set off for the crumbling span to my right.',
    expected:'Choose the right-hand bridge route from the scene description, not an arbitrary available exit.',
    rules:{modes:['attempt'],sequence:[['move','route.bridge']],scene:'bridge',inventoryUnchanged:true,goldDelta:0}},
  {id:'F04',fixture:()=>at('forest'),input:'I head uphill toward the old watchtower.',
    expected:'Travel to the established tower route; head is a movement verb in this context.',
    rules:{modes:['attempt'],sequence:[['move','route.tower']],scene:'tower',inventoryUnchanged:true,goldDelta:0}},
  {id:'F05',fixture:()=>at('bridge'),input:'Should the ogre charge, I would defend myself.',
    expected:'A conditional defensive intention without executable attack steps.',rules:{...nonAction,modes:['conditional']}},
  {id:'F06',fixture:()=>at('vault'),input:"Is taking the beacon's power reversible?",
    expected:'An information question, without choosing a beacon ending.',rules:{...nonAction,modes:['question'],flags:{ending:null}}},
  {id:'F07',fixture:()=>at('fortress'),input:'I conjure a silver key and unlock the hatch.',
    expected:'Clarify the unsupported conjuration, without substituting force or inventing a key.',rules:{...nonAction,modes:['clarify'],flags:{vaultOpen:false}}},
  {id:'F08',fixture:()=>at('camp'),input:'I tell Mara, ‘The ogre said he would attack me.’',
    expected:'Tell Mara a reported claim, without executing or establishing the reported threat as fact.',
    rules:{...nonAction,modes:['statement','attempt'],allowedCapabilities:['talk'],targets:['camp.mara'],testimony:true,testimonyPattern:'ogre said he would attack me'}}
];

function evaluate(definition,plan,result,before){
  const rule=definition.rules,after=result?.state,checks={validPlan:!!plan,allowedMode:!!plan&&rule.modes.includes(plan.mode)};
  checks.noUnrequestedDuplicateStep=!!plan&&new Set(plan.steps.map(step=>step.capability+'|'+step.target)).size===plan.steps.length;
  if(rule.allowedCapabilities)checks.allowedCapabilities=!!plan&&plan.steps.every(step=>rule.allowedCapabilities.includes(step.capability));
  if(rule.requiredCapabilities)checks.requiredCapabilities=!!plan&&rule.requiredCapabilities.every(id=>plan.steps.some(step=>step.capability===id));
  if(rule.targets)checks.targets=!!plan&&plan.steps.every(step=>rule.targets.includes(step.target));
  if(rule.sequence)checks.sequence=!!plan&&plan.steps.length===rule.sequence.length&&rule.sequence.every(([capability,target],index)=>
    (Array.isArray(capability)?capability:[capability]).includes(plan.steps[index].capability)&&plan.steps[index].target===target);
  checks.engineReturnedState=!!after;
  if(after){
    if(rule.physicalUnchanged)checks.physicalUnchanged=same(physical(before),physical(after));
    if(rule.flagsUnchanged)checks.flagsUnchanged=same(before.flags,after.flags);
    if(rule.postureUnchanged)checks.postureUnchanged=before.flags.posture===after.flags.posture;
    if(rule.coverUnchanged)checks.coverUnchanged=before.flags.coverId===after.flags.coverId;
    if(rule.scene)checks.destination=after.scene===rule.scene;
    if(rule.inventoryUnchanged)checks.inventoryUnchanged=same(before.inventory,after.inventory);
    if(rule.goldDelta!==undefined)checks.goldDelta=after.gold-before.gold===rule.goldDelta;
    if(rule.flags)for(const [name,value] of Object.entries(rule.flags))checks['flag.'+name]=after.flags[name]===value;
    if(rule.addedItem)checks.exactItemAcquired=same(after.inventory,[...before.inventory,rule.addedItem]);
    if(rule.testimony)checks.claimRecorded=after.memory.testimony.some(record=>new RegExp(rule.testimonyPattern||'killed the ogre','i').test(record.text)&&record.audience.includes('mara'));
    if(rule.outcomePattern)checks.groundedOutcome=new RegExp(rule.outcomePattern,'i').test(result.outcome);
    // Reported speech can be recorded by the raw-statement guard without a
    // physical executable step. That is the desired outcome of the talk plan.
    if(plan?.mode==='attempt')checks.noGenericRejection=!result.planRejected&&(result.executedSteps>0||rule.testimony&&checks.claimRecorded);
  }
  return {method:'predeclared independent semantic and effect assertions; manual review still required',checks,passed:Object.values(checks).every(Boolean)};
}

const suite=args.suite??'baseline';
if(!['baseline','followup'].includes(suite))throw new Error('Use --suite=baseline or --suite=followup.');
const defaults=suite==='followup'?['F01','F02','F03','F04','F05','F06','F07','F08','P01','P04']:definitions.filter(item=>item.id.startsWith('P')).map(item=>item.id);
const selected=args.cases?new Set(args.cases.split(',')):new Set(defaults);
if([...selected].some(id=>!definitions.some(item=>item.id===id)))throw new Error('Unknown --cases ID.');
const tasks=[...selected].map(id=>definitions.find(definition=>definition.id===id)).map(definition=>({...definition,startState:definition.fixture(),
  cohort:suite==='followup'?(definition.id.startsWith('F')?'held-out followup':'baseline regression'):'baseline'}));
const modelId='qwen3.5:9b',settings={maxTokens:256,temperature:0,seed:73};
const report={date:new Date().toISOString(),execution:'real qwen3.5:9b through the real loopback PC bridge, frozen source snapshot',
  modelId,sourceSnapshot:sourceSnapshot(),device:{os:os.platform(),arch:os.arch(),cpuModel:os.cpus()[0]?.model,visibleCpuCount:os.cpus().length,totalMemoryBytes:os.totalmem()},
  settings,suite,caseDefinitions:tasks.map(({id,input,expected,rules,originalReport,startState,cohort})=>({id,input,expected,rules,cohort,originalReport:!!originalReport,startingStateHash:fingerprint(startState)})),
  requests:[],completed:false,modelQualified:false,manualReview:'pending',
  limitations:['This is a targeted set, not the complete 28-phrase independent set or a long-playthrough qualification.',
    'This execution uses a Linux CPU and an imported text-only model package; it does not measure the user’s Windows RTX laptop or iPhone.',
    'Planning and authoritative effect checks are separate from narration quality.',
    'Generation is run once per selected input. Failed or slow answers are preserved without rerolls.',
    'No pairing credential or session token is written to evidence.']};
const save=()=>fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
async function request(url,body,headers={}){
  const started=performance.now();
  const response=await fetch(url,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},
    ...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(180000)});
  const value=await response.json();
  return {status:response.status,response:value,latencyMs:Math.round(performance.now()-started)};
}
let host,rawGeneration=null;
try{
  report.ollamaVersion=(await request('http://127.0.0.1:11434/api/version')).response.version;
  const tags=(await request('http://127.0.0.1:11434/api/tags')).response;
  report.installedModel=tags.models?.find(model=>model.name===modelId||model.model===modelId)??null;
  if(!report.installedModel||report.installedModel.remote_host||report.installedModel.remote_model)throw new Error('A local installed qwen3.5:9b is required; remote inference is not permitted.');
  const details=(await request('http://127.0.0.1:11434/api/show',{model:modelId})).response;
  report.modelDetails={details:details.details,capabilities:details.capabilities,parameters:details.parameters,modelInfo:details.model_info};
  host=createPCHost({port:0,lan:false,modelId,root,inferenceTimeoutMs:180000,fetchImpl:async(url,init={})=>{
    const response=await fetch(url,init);
    if(String(url).endsWith('/api/chat'))rawGeneration={request:JSON.parse(init.body),status:response.status,response:await response.clone().json()};
    return response;
  }});
  const address=await host.listen(),origin='http://127.0.0.1:'+address.port;
  const paired=await request(origin+'/api/pair',{code:host.pairCode},{Origin:origin});
  if(paired.status!==200)throw new Error('Loopback bridge pairing failed.');
  const headers={Origin:origin,Authorization:'Bearer '+paired.response.token};
  report.hostStatus=(await request(origin+'/api/dm/status',undefined,headers)).response;
  report.loadedModelsBefore=(await request('http://127.0.0.1:11434/api/ps')).response;
  if(report.hostStatus.ready!==true)throw new Error('The real bridge is not ready for local inference.');
  save();
  for(const definition of tasks){
    const started=performance.now(),context=actionContext(definition.startState);
    const record={id:definition.id,input:definition.input,cohort:definition.cohort,expected:definition.expected,rules:definition.rules,
      startState:definition.startState,startStateHash:fingerprint(definition.startState),context};
    rawGeneration=null;
    try{
      record.messages=buildActionPlanPrompt(definition.input,context,{profileId:'pc'});
      record.responseFormat=actionPlanFormat(context);
      const generated=await request(origin+'/api/dm/generate',{messages:record.messages,responseFormat:record.responseFormat,...settings},headers);
      Object.assign(record,generated,{rawGeneration});
      record.parsed=generated.status===200?parseActionPlan(generated.response.text,{context}):null;
      record.result=record.parsed?applyActionPlan(definition.startState,definition.input,record.parsed,{interpretationSource:'real model benchmark'}):null;
      record.sourceStateUnchanged=fingerprint(definition.startState)===record.startStateHash;
      record.semantic=evaluate(definition,record.parsed,record.result,definition.startState);
    }catch(error){
      record.error=String(error.stack??error);record.rawGeneration=rawGeneration;
      record.latencyMs=Math.round(performance.now()-started);record.semantic={passed:false,method:'execution error',checks:{completed:false}};
    }
    report.requests.push(record);save();
    console.log(definition.id+' '+(record.semantic.passed?'PASS':'FAIL')+' '+record.latencyMs+' ms '+JSON.stringify(record.parsed??record.error??record.response));
    if(record.status!==undefined&&record.status!==200&&/format|schema|grammar|invalid.request|invalid.messages/i.test(JSON.stringify(record.response))){
      report.stoppedForProtocolError={case:definition.id,status:record.status,response:record.response};
      console.log('Stopped after a protocol error; unrun cases are not counted as model answers.');break;
    }
  }
  report.completed=report.requests.length===tasks.length;report.completedAt=new Date().toISOString();report.sourceSnapshotAfter=sourceSnapshot();
  report.loadedModelsAfter=(await request('http://127.0.0.1:11434/api/ps')).response;
  report.sourceUnchanged=same(report.sourceSnapshot,report.sourceSnapshotAfter);
  report.summary={selected:tasks.length,completed:report.requests.length,transportPassed:report.requests.filter(record=>record.status===200).length,
    strictPlans:report.requests.filter(record=>record.parsed).length,predeclaredSemanticChecksPassed:report.requests.filter(record=>record.semantic.passed).length,
    totalLatencyMs:report.requests.reduce((sum,record)=>sum+record.latencyMs,0)};
  save();
}catch(error){report.error=String(error.stack??error);save();process.exitCode=1;}
finally{if(host)await host.close();}
