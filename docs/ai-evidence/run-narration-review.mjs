// Replays the predeclared six review cases against an existing local Ollama.
// Generates reviews only; never generates or replaces a narrative draft.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createPCHost} from '../../pc-host/server.mjs';
import {buildNarrationReviewPrompt,REVIEW_OPTIONS,parseNarrationReview} from '../../dm-review.js';

const directory=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(directory,'../..');
const args=Object.fromEntries(process.argv.slice(2).map(argument=>{
  const i=argument.indexOf('=');
  if(!argument.startsWith('--')||i<0)throw new Error('Use --name=value arguments.');
  return [argument.slice(2,i),argument.slice(i+1)];
}));
if(!args.output)throw new Error('Required: --output=/absolute/path/outside/repository/reviews.json');
const output=path.resolve(args.output);
if(output===root||output.startsWith(root+path.sep)||fs.existsSync(output))throw new Error('Choose a new output file outside the repository.');
const planBytes=fs.readFileSync(path.join(directory,'narration-review-plan.json'));
const plan=JSON.parse(planBytes);
if(plan.caseCount!==6||plan.cases.length!==6||plan.modelId!=='qwen3.5:9b')throw new Error('Unexpected predeclared review plan.');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const sourceSnapshot=Object.fromEntries(['dm-review.js','pc-host/server.mjs'].map(name=>[name,hash(fs.readFileSync(path.join(root,name)))]));
const resumedBytes=args.resume?fs.readFileSync(path.resolve(args.resume)):null;
const previous=resumedBytes?JSON.parse(resumedBytes):null;
if(previous&&(previous.planSHA256!==hash(planBytes)||previous.modelId!==plan.modelId||
  previous.sourceSnapshot?.['dm-review.js']!==sourceSnapshot['dm-review.js']||previous.sourceSnapshot?.['pc-host/server.mjs']!==sourceSnapshot['pc-host/server.mjs'])){
  throw new Error('Resume requires the identical frozen plan, reviewer and host source.');
}
const completedIds=new Set(previous?.results.map(result=>result.id)??[]);
const report={startedUTC:new Date().toISOString(),execution:'six-predeclared-review-only-calls-through-real-PC-host-to-real-Ollama',
  modelId:plan.modelId,planSHA256:hash(planBytes),sourceSnapshot,reviewOptions:REVIEW_OPTIONS,seed:plan.seed,
  device:{os:os.platform(),arch:os.arch(),cpuModel:os.cpus()[0]?.model,visibleCpuCount:os.cpus().length,totalMemoryBytes:os.totalmem()},
  completed:false,results:previous?JSON.parse(JSON.stringify(previous.results)):[],modelQualified:false,reviewerQualified:false,humanReviewsCompleted:0,
  limitations:['The same model wrote the original drafts and now reviews them; errors can be correlated.','Six public developer-designed cases cannot qualify broad factual reliability.','Every case is attempted once; no candidate or prompt selection after seeing results.','No new narration is generated. Expected labels and reasons are never sent to the model.','Transport/schema validity and factual review correctness are distinct. Pairing credentials remain in memory.']};
if(previous){
  report.resume={previousReport:path.resolve(args.resume),previousSHA256:hash(resumedBytes),previousStartedUTC:previous.startedUTC,
    retainedCaseIds:[...completedIds],interruptedCaseId:plan.cases.find(test=>!completedIds.has(test.id))?.id??null,
    reason:'The earlier execution turn was interrupted and its process session disappeared. The next case had started prompt processing, but no response was recovered. Only uncompleted cases resume; completed responses are copied unchanged.'};
  report.limitations[2]='Each planned case has at most one completed model response. An execution-interrupted request with no recovered response was restarted once and is explicitly recorded; completed cases never rerun.';
}
fs.mkdirSync(path.dirname(output),{recursive:true});
const save=()=>fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
async function request(url,body,headers={}){
  const started=performance.now();
  const response=await fetch(url,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},
    ...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(180000)});
  const value=await response.json();
  if(!response.ok)throw new Error('HTTP '+response.status+': '+JSON.stringify(value));
  return {response:value,status:response.status,latencyMs:Math.round(performance.now()-started)};
}
let host;
try{
  report.ollamaVersion=(await request('http://127.0.0.1:11434/api/version')).response.version;
  const tags=(await request('http://127.0.0.1:11434/api/tags')).response;
  report.installedModel=tags.models?.find(x=>x.name===plan.modelId||x.model===plan.modelId)??null;
  if(!report.installedModel||report.installedModel.remote_host||report.installedModel.remote_model)throw new Error('Required local model not installed.');
  if(previous&&previous.installedModel?.digest!==report.installedModel.digest)throw new Error('Installed model digest changed before resume.');
  const show=(await request('http://127.0.0.1:11434/api/show',{model:plan.modelId})).response;
  report.modelDetails={details:show.details,capabilities:show.capabilities,parameters:show.parameters,modelInfo:show.model_info};
  // Preflight all complete source packets before the first generation.
  const prepared=plan.cases.map(test=>({test,messages:buildNarrationReviewPrompt(test.sourceMessages,test.draft,{maxPromptChars:6000})}));
  report.promptCharacters=prepared.map(({test,messages})=>({id:test.id,total:messages.reduce((sum,x)=>sum+x.content.length,0)}));
  host=createPCHost({port:0,lan:false,modelId:plan.modelId,inferenceTimeoutMs:180000});
  const address=await host.listen();const origin='http://127.0.0.1:'+address.port;
  const paired=await request(origin+'/api/pair',{code:host.pairCode},{Origin:origin});
  const headers={Origin:origin,Authorization:'Bearer '+paired.response.token};
  report.hostStatus=(await request(origin+'/api/dm/status',undefined,headers)).response;
  if(report.hostStatus.ready!==true)throw new Error('The real game bridge did not report readiness.');
  save();
  for(const {test,messages} of prepared){
    if(completedIds.has(test.id))continue;
    const item={id:test.id,expectedDisposition:test.expectedDisposition,expectedReason:test.expectedReason,independentMutation:test.independentMutation,
      sourceMessages:test.sourceMessages,draft:test.draft,messages};
    try{
      const generated=await request(origin+'/api/dm/generate',{messages,...REVIEW_OPTIONS,seed:plan.seed},headers);
      const parsed=parseNarrationReview(generated.response.text);
      Object.assign(item,generated,{parsed,accepted:parsed.accepted,
        dispositionMatchesExpectation:parsed.accepted===(test.expectedDisposition==='accept'),
        falseAcceptance:test.expectedDisposition==='reject'&&parsed.accepted,
        withheldGroundedDraft:test.expectedDisposition==='accept'&&!parsed.accepted,
        quotedIssuesAreExactSubstrings:parsed.issues.every(issue=>test.draft.includes(issue.quote))});
      console.log(test.id+': '+(parsed.accepted?'ACCEPT':parsed.reason)+' in '+generated.latencyMs+' ms; expected '+test.expectedDisposition);
    }catch(error){item.error=String(error.stack??error);console.log(test.id+': request error; no retry.');}
    report.results.push(item);save();
  }
  report.completed=true;
  report.summary={attempted:report.results.length,expected:6,generationErrors:report.results.filter(x=>x.error).length,
    falseAcceptances:report.results.filter(x=>x.falseAcceptance).length,
    withheldGroundedDrafts:report.results.filter(x=>x.withheldGroundedDraft).length,
    exactSubstringQuoteFailures:report.results.filter(x=>x.quotedIssuesAreExactSubstrings===false).length,
    note:'These are counts on the six predeclared replay cases, not a general reliability or accuracy estimate.'};
  if(previous)report.summary.executionInterruptedRequestsWithoutRecoveredResponse=1;
  save();
}catch(error){report.error=String(error.stack??error);save();process.exitCode=1;}
finally{if(host)await host.close();}
