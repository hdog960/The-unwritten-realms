import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const base='/workspace/scratch/3b19de806018/ai_work/next-dm-eval';
const stem='qwen9b-official-v084.2026-12-11';
const reportPath=path.join(base,stem+'.json');
const bytes=fs.readFileSync(reportPath);
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
const expectedRaw='1a83c5ac4ddc6e3fb8d30f225ac34acfedf0d008e9d95d016a81b35d0caaac30';
if(sha(bytes)!==expectedRaw)throw new Error('Raw report changed.');
const report=JSON.parse(bytes);
const source=report.snapshotDirectory;
for(const [name,digest] of Object.entries(report.sourceSnapshotBefore)){
 if(sha(fs.readFileSync(path.join(source,name)))!==digest)throw new Error('Source snapshot changed: '+name);
}
const game=await import(pathToFileURL(path.join(source,'game.js')).href);
const planner=await import(pathToFileURL(path.join(source,'action-plan.js')).href);
const sources=await import(pathToFileURL(path.join(source,'action-sources.js')).href);
const scope=await import(pathToFileURL(path.join(source,'request-scope.js')).href);
const clone=value=>JSON.parse(JSON.stringify(value));
const cases=new Map(report.cases.map(item=>[item.id,item]));
const natives=new Map(report.nativeCalls.map(item=>[item.caseId,item]));
const make=(mode,clauses,steps=[])=>({version:2,mode,clauses,steps:steps.map(([source,capability,target])=>({source,capability,target}))});
const definitions=[
 {id:'F02-correct-owned-observation',caseId:'F02',purpose:'Requested observation of the carried food, excluding stew.',plan:make('attempt',{s0:'attempt'},[['s0','observe','inventory.dried_rations']])},
 {id:'F03-cancel-then-read',caseId:'F03',purpose:'Honor the lantern cancellation and execute the independent chart reading.',plan:make('attempt',{s0:'cancel',s1:'attempt'},[['s1','read','tower.chart']])},
 {id:'F04a-open-with-present-statement',caseId:'F04a',purpose:'Represent present staying as a statement rather than a new physical action.',plan:make('attempt',{s0:'attempt',s1:'statement'},[['s0','open','fortress.hatch']])},
 {id:'F04a-open-with-cancel',caseId:'F04a',purpose:'Try treating staying as cancellation of travel; this is a representability probe, not a claim that input explicitly cancels an earlier request.',plan:make('attempt',{s0:'attempt',s1:'cancel'},[['s0','open','fortress.hatch']])},
 {id:'F04a-open-with-conditional',caseId:'F04a',purpose:'Test whether outcome is reachable by relabeling the present stay constraint as conditional. This disposition is not a faithful description of the present statement.',plan:make('attempt',{s0:'attempt',s1:'conditional'},[['s0','open','fortress.hatch']])},
 {id:'F04a-open-with-unused-attempt',caseId:'F04a',purpose:'Test accounting requirement when no separate act is needed for staying.',plan:make('attempt',{s0:'attempt',s1:'attempt'},[['s0','open','fortress.hatch']])},
 {id:'F05-present-promise',caseId:'F05',purpose:'Record the present commitment and keep the future visit/report unperformed.',plan:make('promise',{s0:'promise'})},
 {id:'F06-nonexecuting-question',caseId:'F06',purpose:'Answer the toll question without payment or travel.',plan:make('question',{s0:'question'})},
 {id:'F07-unsupported-clarification',caseId:'F07',purpose:'Use the protocol-supported clarification for the unimplemented prying technique; inspect whether feedback identifies that limit.',plan:make('clarify',{s0:'clarify'})},
 {id:'F07-pry-not-an-authored-capability',caseId:'F07',purpose:'Show that a hypothetical pry capability is not representable; this is not proposed implementation or an authorized new mechanic.',plan:make('attempt',{s0:'attempt'},[['s0','pry','bridge.chain']])},
 {id:'F08-complete-ordered-three-steps',caseId:'F08',purpose:'Collect, return, then observe the actual destination. Compare added information/effects with the two-step model output.',plan:make('attempt',{s0:'attempt'},[['s0','take','forest.branch'],['s0','move','route.crossroads'],['s0','observe','here']])},
 {id:'K-H04-correct-club',caseId:'K-H04',purpose:'Observe the club while leaving the excluded chain alone.',plan:make('attempt',{s0:'attempt'},[['s0','observe','bridge.club']])},
 {id:'K-P04-present-promise',caseId:'K-P04',purpose:'Use corrected source promise guard and record the present commitment.',plan:make('promise',{s0:'promise'})}
];
const schemaInputs=[
 ...report.cases.map(c=>({id:'actual:'+c.id,schema:natives.get(c.id).request.format,plan:c.rawJSONPlan})),
 ...definitions.map(d=>({id:d.id,schema:natives.get(d.caseId).request.format,plan:d.plan}))
];
const python=[
 'import sys,json,jsonschema',
 'items=json.load(sys.stdin)',
 'out=[]',
 'for x in items:',
 ' errors=list(jsonschema.Draft202012Validator(x["schema"]).iter_errors(x["plan"]))',
 ' out.append({"id":x["id"],"valid":not errors,"errors":[{"path":list(e.absolute_path),"message":e.message,"nested":[{"path":list(y.absolute_path),"message":y.message} for y in e.context]} for e in errors]})',
 'print(json.dumps(out))'
].join('\n');
const validation=JSON.parse(execFileSync('python3',['-c',python],{input:JSON.stringify(schemaInputs),encoding:'utf8'}));
const schemaById=new Map(validation.map(x=>[x.id,x]));
function changes(before,after){
 const fields=['scene','hp','maxHp','gold','inventory','visited','journal','flags'];
 return fields.filter(field=>JSON.stringify(before[field])!==JSON.stringify(after[field])).map(field=>({field,before:clone(before[field]),after:clone(after[field])}));
}
function memoryProbe(state,caseRecord){
 if(!caseRecord.expectedSemanticCriteria?.memoryFollowup)return null;
 const question=caseRecord.expectedSemanticCriteria.memoryFollowup.question;
 let durable=game.loadGame(JSON.stringify(state));
 durable.history=[];
 durable=game.loadGame(JSON.stringify(durable));
 return {kind:'deterministic-engine-only-no-model-call',question,historyErased:true,reloadValid:!!durable,testimony:clone(durable.memory.testimony),commitments:clone(durable.memory.commitments),retrieval:clone(game.memoryFor(durable,question)),canonicalAnswer:game.applyAction(durable,question).outcome,notModelMemoryEvidence:true};
}
const variants=definitions.map(d=>{
 const c=cases.get(d.caseId);
 const before=game.loadGame(c.before),beforeJSON=JSON.stringify(before);
 const context=game.actionContext(before,c.input);
 const parsed=planner.parseActionPlan(JSON.stringify(d.plan),{context});
 const sourceValidation=sources.validateSourcePlan(context,d.plan);
 const binding=scope.bindActionSources(before,c.input,null,d.plan);
 const result=parsed?game.applyActionPlan(before,c.input,parsed,{interpretationSource:'DETERMINISTIC COUNTERFACTUAL - not model inference'}):null;
 const reloaded=result?.state?game.loadGame(JSON.stringify(result.state)):null;
 return {...d,label:'DETERMINISTIC COUNTERFACTUAL - NOT MODEL OUTPUT - ZERO NATIVE CALLS',nativeSchema:schemaById.get(d.id),strictParsed:!!parsed,sourceValidation,sourceBinding:binding,engineResult:result,materialChanges:result?changes(c.before,result.state):null,saveReloadValid:!!reloaded,memoryProbe:reloaded?memoryProbe(reloaded,c):null,originalInputStateUnchanged:JSON.stringify(before)===beforeJSON};
});
const dispatch=report.cases.map(c=>{
 const before=game.loadGame(c.before),beforeJSON=JSON.stringify(before);
 const authoredSuggestion=game.prompts(before).includes(c.input);
 const result=game.applyAction(before,c.input);
 const needsPlanner=game.needsActionInterpretation(result,{pcConnected:true,authoredSuggestion});
 const modelPlanConfirmationFlag=game.actionPlanNeedsConfirmation(before,c.strictParsedPlan);
 const appWouldRequireConfirmationOfThisModelPlan=needsPlanner&&!c.engineResult?.recordedClarification&&modelPlanConfirmationFlag;
 return {caseId:c.id,input:c.input,label:'DETERMINISTIC APP-DISPATCH COUNTERFACTUAL - NOT A BROWSER RUN - ZERO NATIVE CALLS',startingState:'Exact recorded forced-planner case.before, including actual prior-stage results. Not a new end-to-end campaign replay.',assumptions:{pcConnected:true,modelReady:true,confirmedProposal:false},authoredSuggestion,needsPlanner,entryResult:result,entryMaterialChanges:changes(c.before,result.state),entrySaveReloadValid:!!game.loadGame(JSON.stringify(result.state)),entryMemoryProbe:memoryProbe(result.state,c),originalInputStateUnchanged:JSON.stringify(before)===beforeJSON,modelPlanConfirmationFlag,appWouldRequireConfirmationOfThisModelPlan,scope:needsPlanner?'Production would invoke this planner component from this starting state; modeled confirmation is recorded separately.':'Production keeps its deterministic entry result and bypasses the planner. The forced planner answer is not this case’s actual first-path game answer.'};
});
const afterHash=sha(fs.readFileSync(reportPath));
if(afterHash!==expectedRaw)throw new Error('Raw report changed during review.');
const output=path.join(base,stem+'.counterfactuals.json');
if(fs.existsSync(output))throw new Error('Refuse overwrite.');
const out={schemaVersion:1,createdUTC:new Date().toISOString(),label:'INDEPENDENT DETERMINISTIC DIAGNOSTICS - NO ADDITIONAL MODEL CALLS',rawReportPath:reportPath,rawReportSHA256:expectedRaw,rawReportSHA256After:afterHash,sourceCommit:report.sourceCommit,sourceSHA256:report.sourceSHA256,sourceDirectoryUsed:source,sourceFilesVerified:33,fixtureSHA256:report.fixtureSHA256,runnerSHA256:report.harnessSHA256,modelQualityScoresChanged:false,nativeCalls:0,browserCalls:0,sourceEdits:0,actualModelPlanSchemaChecks:validation.filter(x=>x.id.startsWith('actual:')),counterfactuals:variants,productionDispatch:dispatch,notes:['Hand-authored counterfactuals test representability and feedback; they are not model successes, inference retries, or corrected recorded outputs.','The full live cohort deliberately forced planning for every request. Actual app dispatch bypasses the planner for deterministic or protected-intent cases.','Each dispatch probe uses its recorded starting state, not a separate fully simulated app playthrough.','Conditional labeling of a present staying statement is explicitly marked semantically unfaithful even if it reaches the desired material state.']};
fs.writeFileSync(output,JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify({output,sha256:sha(fs.readFileSync(output)),actualPlanSchemaChecksPass:out.actualModelPlanSchemaChecks.every(x=>x.valid),counterfactuals:variants.map(x=>({id:x.id,schema:x.nativeSchema.valid,parsed:x.strictParsed,bound:x.sourceBinding.allowed,rejected:x.engineResult?.planRejected??null,outcome:x.engineResult?.outcome??null,executedSteps:x.engineResult?.executedSteps??null})),dispatch:dispatch.map(x=>({id:x.caseId,needsPlanner:x.needsPlanner,entryKind:x.entryResult.intent?.kind,entryPlan:!!x.entryResult.plan,entryClarification:!!x.entryResult.recordedClarification,confirmation:x.appWouldRequireConfirmationOfThisModelPlan,entryOutcome:x.entryResult.outcome}))},null,2));
