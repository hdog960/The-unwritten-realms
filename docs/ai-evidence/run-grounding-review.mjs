// Fixed evaluation of the experimental per-unit grounding reviewer. Reviews
// saved drafts only, once per case; never changes or regenerates their text.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createPCHost} from '../../pc-host/server.mjs';
import {buildGroundingReviewPrompt,parseGroundingReview} from '../../dm-grounding.js';

const directory=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(directory,'../..');
const args=Object.fromEntries(process.argv.slice(2).map(argument=>{
 const at=argument.indexOf('=');
 if(!argument.startsWith('--')||at<0)throw new Error('Use --name=value arguments.');
 return [argument.slice(2,at),argument.slice(at+1)];
}));
if(!args.output)throw new Error('Required: --output=/absolute/new/path/outside/repository.json');
const output=path.resolve(args.output),snapshotDir=path.resolve(args.snapshot??output.replace(/\.json$/u,'')+'-source');
if(output===root||output.startsWith(root+path.sep)||fs.existsSync(output))throw new Error('Choose a new output outside the repository.');
if(snapshotDir===root||snapshotDir.startsWith(root+path.sep)||fs.existsSync(snapshotDir))throw new Error('Choose a new source snapshot directory outside the repository.');
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const sourceFiles=['dm-grounding.js','pc-host/server.mjs','docs/ai-evidence/grounding-evaluation.json','docs/ai-evidence/run-grounding-review.mjs','tests/dm-grounding.test.mjs'];
const sourceHashes=()=>Object.fromEntries(sourceFiles.map(file=>[file,hash(fs.readFileSync(path.join(root,file)))]));
const planBytes=fs.readFileSync(path.join(directory,'grounding-evaluation.json')),plan=JSON.parse(planBytes);
if(plan.caseCount!==14||plan.cases.length!==14||new Set(plan.cases.map(c=>c.id)).size!==14||plan.modelId!=='qwen3.5:9b')throw new Error('Unexpected frozen evaluation plan.');
const prepared=plan.cases.map(test=>({test,...buildGroundingReviewPrompt(test.sourceMessages,test.draft)}));
const report={startedUTC:new Date().toISOString(),execution:'fourteen-fixed-grounding-reviews-through-real-PC-host-and-local-Ollama',
 modelId:plan.modelId,modelWeightSHA256:plan.modelSHA256,planSHA256:hash(planBytes),sourceSnapshot:sourceHashes(),
 sourceSnapshotDirectory:snapshotDir,seed:plan.seed,generation:plan.generation,
 device:{os:os.platform(),arch:os.arch(),cpu:os.cpus()[0]?.model,visibleCpuCount:os.cpus().length,memoryBytes:os.totalmem()},
 completed:false,results:[],modelQualified:false,reviewerQualified:false,humanReviewsCompleted:0,
 limitations:['These are frozen developer-selected controls, not a human panel or a general reliability estimate.',
  'Six historical regressions and eight new controls are scored separately.',
  'Every case gets one generation attempt; transport, malformed and truncated failures are preserved without rerolls.',
  'Only saved drafts are reviewed. No new narrative text is generated, selected or repaired.',
  'Complete authentic citations are a contract property, not proof that the reviewer understands entailment.',
  'Expected dispositions and reasons are retained for scoring but never included in model messages.',
  'Linux CPU timings are not Windows GPU or iPhone measurements. Pairing credentials remain in memory.']};
fs.mkdirSync(path.dirname(output),{recursive:true});
for(const file of sourceFiles){const target=path.join(snapshotDir,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(root,file),target);}
const save=()=>fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
async function request(url,body,headers={}){
 const began=performance.now();
 const response=await fetch(url,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},
  ...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(180000)});
 const wire=await response.text();let value;
 try{value=JSON.parse(wire);}catch{value={unparsedBody:wire};}
 return {status:response.status,ok:response.ok,response:value,latencyMs:Math.round(performance.now()-began)};
}
async function required(url,body,headers){const result=await request(url,body,headers);if(!result.ok)throw new Error('HTTP '+result.status+': '+JSON.stringify(result.response));return result.response;}
const summarize=items=>({attempted:items.length,successfulTransport:items.filter(x=>x.status===200).length,
 normalStops:items.filter(x=>x.normalStop).length,validContracts:items.filter(x=>x.parsed?.contractValid).length,
 accepted:items.filter(x=>x.accepted).length,dispositionMatches:items.filter(x=>x.dispositionMatchesExpectation).length,
 falseAcceptances:items.filter(x=>x.falseAcceptance).length,withheldGroundedDrafts:items.filter(x=>x.withheldGroundedDraft).length,
 requestErrors:items.filter(x=>x.error||x.ok===false).length,incompleteResponses:items.filter(x=>x.status===200&&!x.normalStop).length,
 contractFailures:items.filter(x=>x.status===200&&!x.parsed?.contractValid).length,
 advisoryLabelCounts:items.reduce((all,item)=>{for(const u of item.parsed?.units||[])all[u.label]=(all[u.label]||0)+1;return all;},{})});
let host;
try{
 report.ollamaVersion=(await required('http://127.0.0.1:11434/api/version')).version;
 if(report.ollamaVersion!=='0.40.21')throw new Error('Pinned runtime version differs from the evaluation plan.');
 const tags=await required('http://127.0.0.1:11434/api/tags');
 report.installedModel=tags.models?.find(m=>m.name===plan.modelId||m.model===plan.modelId)??null;
 if(!report.installedModel||report.installedModel.remote_host||report.installedModel.remote_model||
  report.installedModel.digest!=='a837c4027bac64ba7253a9fba38745768c39baf3e4000423a4a180f09fa3bcb8')throw new Error('The required pinned local model package is unavailable.');
 const show=await required('http://127.0.0.1:11434/api/show',{model:plan.modelId});
 report.modelDetails={details:show.details,capabilities:show.capabilities,parameters:show.parameters,modelInfo:show.model_info};
 report.loadedModelsBefore=await required('http://127.0.0.1:11434/api/ps');
 report.promptCharacters=prepared.map(({test,messages,context,responseFormat})=>({id:test.id,characters:messages.reduce((n,m)=>n+m.content.length,0),units:context.units.length,sources:context.sources.length,schemaCharacters:responseFormat.schema.length}));
 host=createPCHost({port:0,lan:false,modelId:plan.modelId,inferenceTimeoutMs:180000});
 const address=await host.listen(),origin='http://127.0.0.1:'+address.port;
 const paired=await required(origin+'/api/pair',{code:host.pairCode},{Origin:origin});
 const headers={Origin:origin,Authorization:'Bearer '+paired.token};
 report.hostStatus=await required(origin+'/api/dm/status',undefined,headers);
 if(report.hostStatus.ready!==true)throw new Error('Real PC host does not report readiness.');
 save();
 for(const {test,messages,responseFormat,context} of prepared){
  const item={id:test.id,cohort:test.cohort,pair:test.pair??null,expectedDisposition:test.expectedDisposition,expectedReason:test.expectedReason,
   independentMutation:test.independentMutation,sourceMessages:test.sourceMessages,draft:test.draft,context,messages,responseFormat};
  const started=performance.now();
  try{
   const result=await request(origin+'/api/dm/generate',{messages,maxTokens:plan.generation.maxTokens,temperature:plan.generation.temperature,responseFormat,seed:plan.seed},headers);
   Object.assign(item,result);
   item.normalStop=result.ok&&result.response.finishReason==='stop';
   item.parsed=result.ok?parseGroundingReview(result.response.text,context):null;
   item.accepted=!!(item.normalStop&&item.parsed?.accepted);
   item.dispositionMatchesExpectation=!!(item.normalStop&&item.parsed?.contractValid&&item.accepted===(test.expectedDisposition==='accept'));
   item.falseAcceptance=test.expectedDisposition==='reject'&&item.accepted;
   item.withheldGroundedDraft=test.expectedDisposition==='accept'&&!item.accepted;
   console.log(test.id+': '+(item.accepted?'ACCEPT':item.parsed?.reason||'HTTP '+result.status)+'; finish='+String(result.response.finishReason)+'; '+result.latencyMs+'ms; expected '+test.expectedDisposition);
  }catch(error){
   item.error=String(error.stack??error);item.latencyMs=Math.round(performance.now()-started);item.accepted=false;
   item.withheldGroundedDraft=test.expectedDisposition==='accept';
   console.log(test.id+': request error after '+item.latencyMs+'ms; no retry.');
  }
  report.results.push(item);save();
 }
 report.loadedModelsAfter=await required('http://127.0.0.1:11434/api/ps');
 report.completed=true;
 report.summary={combined:summarize(report.results),regressions:summarize(report.results.filter(x=>x.cohort==='regression')),
  newControls:summarize(report.results.filter(x=>x.cohort==='new')),
  note:'Disposition matches require successful normal completion and a valid review contract. Safe withholding caused by transport or contract failure is not counted as a correct semantic review.'};
}catch(error){report.error=String(error.stack??error);process.exitCode=1;}
finally{
 report.completedUTC=new Date().toISOString();report.sourceSnapshotAfter=sourceHashes();
 report.sourceUnchanged=JSON.stringify(report.sourceSnapshotAfter)===JSON.stringify(report.sourceSnapshot);
 save();if(host)await host.close();
}
