// Optional developer reproduction; requires an already running local Ollama.
// This script never downloads weights or starts a public/LAN listener.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createPCHost} from '../../pc-host/server.mjs';
import {newGame,applyAction,loadGame,promptFor,sceneKnowledge,canonicalActionForProposal} from '../../game.js';
import {buildInterpretationPrompt,interpretationFormat,parseInterpretation} from '../../dm-context.js';

const args=Object.fromEntries(process.argv.slice(2).map(x=>{
  const at=x.indexOf('=');
  if(!x.startsWith('--')||at<0)throw new Error('Use --name=value arguments.');
  return [x.slice(2,at),x.slice(at+1)];
}));
if(!args.output)throw new Error('Required: --output=/absolute/path/outside/repository/result.json');
const output=path.resolve(args.output);
if(fs.existsSync(output))throw new Error('Refusing to overwrite an existing evidence file. Choose a new --output.');
const selected=new Set((args.cases??'direct,arrival,chain,memory,intent').split(','));
if([...selected].some(x=>!['direct','arrival','chain','memory','intent'].includes(x)))throw new Error('Unknown --cases value.');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
if(output===root||output.startsWith(root+path.sep))throw new Error('Write new results outside the repository.');
fs.mkdirSync(path.dirname(output),{recursive:true});
const fingerprint=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sourceFiles=['game.js','dm-context.js','pc-host/server.mjs','pc-client.js'];
const sourceSnapshot=Object.fromEntries(sourceFiles.map(name=>[name,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex')]));
const modelId='qwen3.5:9b';
const report={date:new Date().toISOString(),execution:'real-existing-local-Ollama-plus-real-PC-bridge',modelId,
  sourceSnapshot,device:{os:os.platform(),arch:os.arch(),cpuModel:os.cpus()[0]?.model,visibleCpuCount:os.cpus().length,totalMemoryBytes:os.totalmem()},
  selectedCases:[...selected],requests:[],completed:false,modelQualified:false,humanReviewsCompleted:0,
  limitations:['This is a small integration exercise, not broad model or hardware qualification.','Installed model/package digest is recorded; a mutable tag alone does not prove identical weights.','Pairing credentials stay in memory and are excluded from the report.','Transport success, canonical-target acceptance and semantic quality are separate results.']};
const save=()=>fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
async function request(url,body,headers={}){
  const started=performance.now();
  const response=await fetch(url,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},
    ...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(180000)});
  const value=await response.json();
  if(!response.ok)throw new Error('HTTP '+response.status+': '+JSON.stringify(value));
  return {response:value,latencyMs:Math.round(performance.now()-started),status:response.status};
}
let host;
try{
  report.ollamaVersion=(await request('http://127.0.0.1:11434/api/version')).response.version;
  const tags=(await request('http://127.0.0.1:11434/api/tags')).response;
  report.installedModel=tags.models?.find(x=>x.name===modelId||x.model===modelId)??null;
  if(!report.installedModel)throw new Error('The required local qwen3.5:9b model is not installed.');
  if(report.installedModel.remote_host||report.installedModel.remote_model)throw new Error('Remote models are not permitted in this reproduction.');
  const show=(await request('http://127.0.0.1:11434/api/show',{model:modelId})).response;
  report.modelDetails={details:show.details,capabilities:show.capabilities,parameters:show.parameters,modelInfo:show.model_info};
  save();

  const arrived=applyAction(newGame(),'Approach the bridge');
  const inspected=applyAction(arrived.state,'I obseve the chain');
  let camp=applyAction(applyAction(newGame(),'Enter the forest').state,'Follow the smoke').state;
  camp=applyAction(camp,'Speak to Mara').state;
  camp=applyAction(camp,'I promise Mara I will return her charcoal star map before leaving Hollow March').state;
  const restored=loadGame(JSON.stringify({...camp,history:[]}));
  if(!restored)throw new Error('The saved-memory fixture did not restore.');
  const recalled=applyAction(restored,'What did I promise Mara?');

  if(selected.has('direct')){
    const messages=promptFor(inspected,{profileId:'pc'});
    const direct=await request('http://127.0.0.1:11434/api/chat',{model:modelId,messages,stream:false,think:false,
      options:{num_ctx:8192,num_predict:256,temperature:0.7,top_p:0.8,presence_penalty:1.5,seed:73},keep_alive:'5m'});
    report.requests.push({id:'direct-chain',provider:'Ollama native API',messages,expectedOutcome:inspected.outcome,...direct});save();
    console.log('Completed direct chain inspection.');
  }

  host=createPCHost({port:0,lan:false,modelId,inferenceTimeoutMs:180000});
  const address=await host.listen();
  const origin='http://127.0.0.1:'+address.port;
  report.hostInfo=(await request(origin+'/api/host-info')).response;
  const paired=await request(origin+'/api/pair',{code:host.pairCode},{Origin:origin});
  const headers={Origin:origin,Authorization:'Bearer '+paired.response.token};
  report.hostStatus=(await request(origin+'/api/dm/status',undefined,headers)).response;
  if(report.hostStatus.ready!==true)throw new Error('The real game bridge did not report a ready local model.');
  save();

  const tasks=[
    {selection:'arrival',id:'bridge-arrival',result:arrived,maxTokens:400},
    {selection:'chain',id:'bridge-chain',result:inspected,maxTokens:256},
    {selection:'memory',id:'bridge-memory-after-reload',result:recalled,maxTokens:256,contextNote:'Chat history was removed before save/reload; structured memory supplies the open commitment.'}
  ];
  for(const task of tasks){
    if(!selected.has(task.selection))continue;
    const messages=promptFor(task.result,{profileId:'pc'});
    const stateBefore=fingerprint(task.result.state);
    const generated=await request(origin+'/api/dm/generate',{messages,maxTokens:task.maxTokens,seed:73},headers);
    report.requests.push({id:task.id,provider:'real game bridge to real Ollama',messages,expectedOutcome:task.result.outcome,
      contextNote:task.contextNote??null,stateUnchangedDuringGeneration:fingerprint(task.result.state)===stateBefore,...generated});save();
    console.log('Completed '+task.id+' in '+generated.latencyMs+' ms.');
  }

  if(selected.has('intent')){
    const playerText='Appraise those iron links above Gorren';
    const knowledge=sceneKnowledge(arrived.state);
    const messages=buildInterpretationPrompt(playerText,knowledge);
    const responseFormat=interpretationFormat(knowledge);
    const stateBefore=fingerprint(arrived.state);
    const generated=await request(origin+'/api/dm/generate',{messages,maxTokens:96,temperature:0,seed:73,responseFormat},headers);
    const parsed=parseInterpretation(generated.response.text);
    const validatedProposal=canonicalActionForProposal(arrived.state,parsed);
    report.requests.push({id:'bridge-structured-intent',provider:'real game bridge to real Ollama',playerText,messages,responseFormat,parsed,validatedProposal,
      stateUnchangedDuringGeneration:fingerprint(arrived.state)===stateBefore,...generated});save();
    console.log('Completed structured intent; canonical target accepted: '+Boolean(validatedProposal));
  }
  report.completed=true;
  report.transportAndSchemaPassed=report.requests.length===selected.size&&report.requests.every(x=>x.status===200)&&
    report.requests.filter(x=>x.stateUnchangedDuringGeneration!==undefined).every(x=>x.stateUnchangedDuringGeneration)&&
    (!selected.has('intent')||!!report.requests.find(x=>x.id==='bridge-structured-intent')?.parsed);
  report.canonicalIntentAccepted=selected.has('intent')?Boolean(report.requests.find(x=>x.id==='bridge-structured-intent')?.validatedProposal):null;
  save();
}catch(error){report.error=String(error.stack??error);save();process.exitCode=1;}
finally{if(host)await host.close();}
