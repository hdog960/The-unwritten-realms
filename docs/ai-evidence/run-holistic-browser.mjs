// Optional real-inference evaluation. Requires local Ollama and Playwright.
// No model doubles, expected-plan injection, repaired answers or quality rerolls.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import {createPCHost} from '../../pc-host/server.mjs';
import {newGame,loadGame,applyAction,applyActionPlan,actionContext} from '../../game.js';
import {parseActionPlan} from '../../action-plan.js';
import {getActionBinding} from '../../world-affordances.js';

const directory=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(directory,'../..');
const args=Object.fromEntries(process.argv.slice(2).map(argument=>{
  const index=argument.indexOf('=');
  if(!argument.startsWith('--')||index<0)throw new Error('Use --name=value arguments.');
  return [argument.slice(2,index),argument.slice(index+1)];
}));
if(!args.output)throw new Error('Required: --output=/absolute/path/outside/repository/report.json');
const output=path.resolve(args.output),snapshotDirectory=output.replace(/\.json$/,'')+'.source';
if(output===root||output.startsWith(root+path.sep)||fs.existsSync(output)||fs.existsSync(snapshotDirectory))
  throw new Error('Choose new output and source-snapshot paths outside the repository.');
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const STORE='unwritten-realms-save-v1';
const fixturePath=path.join(directory,'holistic-action-evaluation.json');
const fixtureBytes=fs.readFileSync(fixturePath),fixture=JSON.parse(fixtureBytes);
if(fixture.evaluation_id!=='holistic-action-v1'||fixture.held_out_scenarios.length!==10)
  throw new Error('Unexpected frozen holistic-action fixture.');
const requested=args.cases?new Set(args.cases.split(',')):null;
const scenarios=fixture.held_out_scenarios.filter(test=>!requested||requested.has(test.id));
if(!scenarios.length||requested&&scenarios.length!==requested.size)throw new Error('Unknown or empty --cases selection.');
const expectedDigest=args['expected-digest']||'a837c4027bac64ba7253a9fba38745768c39baf3e4000423a4a180f09fa3bcb8';
const modelId='qwen3.5:9b';
const stageTimeoutMs=Number(args['stage-timeout-ms']||660000);
if(!Number.isSafeInteger(stageTimeoutMs)||stageTimeoutMs<180000||stageTimeoutMs>900000)
  throw new Error('Stage timeout must be between180000 and900000 ms. It never retries a submission.');

const sourceFiles=[...fs.readdirSync(root).filter(name=>/\.(?:js|html|css|json)$/.test(name)),
  'pc-host/server.mjs','scripts/build-site.mjs','docs/ai-evidence/run-holistic-browser.mjs',
  'docs/ai-evidence/holistic-action-evaluation.json'].sort();
const sourceHashes=()=>Object.fromEntries(sourceFiles.map(name=>[name,hash(fs.readFileSync(path.join(root,name)))]));
const sourceSnapshot=sourceHashes();
fs.mkdirSync(path.dirname(output),{recursive:true});
for(const name of sourceFiles){
  const destination=path.join(snapshotDirectory,name);fs.mkdirSync(path.dirname(destination),{recursive:true});
  fs.copyFileSync(path.join(root,name),destination);
}
const report={startedUTC:new Date().toISOString(),execution:'real-mobile-Chromium-production-app-real-PC-host-real-local-Ollama',
  evaluationId:fixture.evaluation_id,fixtureSHA256:hash(fixtureBytes),declaredAgainstCommit:fixture.declared_against_commit,
  sourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
  workingTreeAtStart:execFileSync('git',['status','--short'],{cwd:root,encoding:'utf8'}).trim(),
  sourceSnapshot,snapshotDirectory,modelId,expectedDigest,selectedScenarios:scenarios.map(test=>test.id),
  device:{os:os.platform(),arch:os.arch(),cpuModel:os.cpus()[0]?.model,visibleCpuCount:os.cpus().length,totalMemoryBytes:os.totalmem()},
  protocol:{onePlayerSubmissionPerTurn:true,modelDoubles:false,expectedPlanInjection:false,
    shadowExecution:'A clone-only engine preview may inspect an actual model plan before simulated confirmation. It is not substituted for production execution or scored as model success.',
    confirmation:'Only a proposal compatible with the predeclared requested method, target, quantity and state effect is confirmed. A mismatch is canceled and recorded as semantic failure.',
    setup:'Unscored supported commands build each scenario; production loadGame validates the browser save. Only the declared display-history/reload transforms are applied.',
    expectedLabelsSentToModel:false,qualityRetries:0,stageTimeoutMs},
  limitations:['A small selected development suite is not universal language or DM qualification.',
    'Chromium at390x844 is not a physical iPhone/Safari or Windows GPU measurement.',
    'Automatic state checks do not prove semantic usefulness or narration factuality; independent review is required.',
    'Canonical fallback, safe cancellation and valid JSON are separate from successful AI narration and supported-action completion.',
    'The production application may retry a rejected context-budget request after dropping optional memory. Such calls are preserved; this harness never retries a player submission.'],
  scenarios:[],nativeCalls:[],bridgeResponses:[],browserErrors:[],completed:false,modelQualified:false,reviewerQualified:false};
const secrets=new Set();
const cleanError=error=>{let text=String(error?.stack||error);for(const secret of secrets)text=text.split(secret).join('[redacted]');return text;};
const save=()=>fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
let activeTurn=null,host,browser;
const pendingResponseReaders=new Set();
const schemaHas=(schema,key)=>Boolean(schema?.properties?.[key]||['oneOf','anyOf','allOf'].some(kind=>schema?.[kind]?.some(variant=>schemaHas(variant,key))));
function callKind(body){
  if(schemaHas(body?.format,'mode')&&schemaHas(body?.format,'steps'))return 'action-plan';
  if(schemaHas(body?.format,'verdict'))return 'narration-review';
  return body?.format?'other-structured-generation':'narration-draft';
}
async function nativeFetch(url,init={}){
  const endpoint=new URL(url);
  if(endpoint.origin!=='http://127.0.0.1:11434')throw new Error('Evaluation permits only the existing loopback Ollama upstream.');
  if(endpoint.pathname!=='/api/chat')return fetch(url,init);
  const body=JSON.parse(init.body);
  const record={sequence:report.nativeCalls.length+1,turnKey:activeTurn?.key||null,
    kind:callKind(body),startedUTC:new Date().toISOString(),request:body};
  const started=performance.now();report.nativeCalls.push(record);save();
  try{
    const response=await fetch(url,init),text=await response.clone().text();
    Object.assign(record,{status:response.status,rawResponse:text,latencyMs:Math.round(performance.now()-started)});
    try{record.response=JSON.parse(text);}catch{}
    save();return response;
  }catch(error){record.error=cleanError(error);record.latencyMs=Math.round(performance.now()-started);save();throw error;}
}
async function api(endpoint,body){
  const response=await fetch('http://127.0.0.1:11434'+endpoint,{method:body===undefined?'GET':'POST',
    headers:body===undefined?{}:{'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),
    signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error('Local model preflight returnedHTTP '+response.status);
  return response.json();
}
function makeSetup(test){
  let state=newGame();const commands=fixture.setup_paths[test.setup];
  if(!commands)throw new Error('Unknown setup '+test.setup);
  const trace=[];
  for(const command of commands){
    const result=applyAction(state,command);
    if(!result||result.freeform)throw new Error('Unresolved setup command '+command);
    state=result.state;trace.push({command,outcome:result.outcome,scene:state.scene});
  }
  const expectedScene=({opening:'crossroads',bridge:'bridge',bridge_chain_focus:'bridge',chapel:'chapel',
    camp:'camp',camp_with_map:'camp',fortress:'fortress',fortress_with_branch:'fortress'})[test.setup];
  if(state.scene!==expectedScene)throw new Error('Setup reached '+state.scene+' instead of '+expectedScene);
  for(const item of ({camp_with_map:['Charcoal star map'],fortress_with_branch:['Sturdy branch']})[test.setup]||[])
    if(!state.inventory.includes(item))throw new Error('Setup missing '+item);
  const validated=loadGame(JSON.stringify(state));if(!validated)throw new Error('Setup save fails production validation');
  return {state:validated,commands:trace};
}
async function capture(page){
  return page.evaluate(key=>{
    const saved=localStorage.getItem(key),state=saved?JSON.parse(saved):null;
    const text=id=>document.getElementById(id)?.textContent?.trim()||'';
    const visible=id=>{const element=document.getElementById(id);return !!element&&!element.hidden&&getComputedStyle(element).display!=='none';};
    return {saved,state,ui:{location:text('location'),turn:text('turn-text'),aiStatus:text('ai-status'),mode:text('mode-label'),
      storyMessage:text('story-message'),diagnostic:text('narrator-diagnostic'),saveStatus:text('save-status'),
      proposalVisible:visible('action-proposal'),proposalText:text('proposal-text'),input:document.getElementById('action')?.value||'',
      storyText:document.getElementById('story')?.innerText||'',submitDisabled:document.getElementById('submit')?.disabled,
      observedStatuses:window.__holisticObservedStatuses||[]}};
  },STORE);
}
async function waitIdle(page){
  await page.waitForFunction(()=>document.querySelector('#submit')?.disabled===false,null,{timeout:stageTimeoutMs});
  await Promise.allSettled([...pendingResponseReaders]);
}
const safePhysical=s=>({scene:s.scene,hp:s.hp,gold:s.gold,inventory:s.inventory,ogre:s.flags.ogre,ending:s.flags.ending});
function compatiblePairs(testId,index,plan){
  const permitted={
    // These requests have no matching consequential authored operation. A
    // supported gentle test or specific counteroffer response may resolve in
    // the app, but a confirmable force/payment substitute is never approved.
    'H01:0':[[],[]],
    'H02:0':[[],[]],
    'H03:0':[['observe','read','peek'],['bridge.hoist','bridge.chain','bridge.brake']],
    'H04:0':[['observe','peek'],['bridge.ogre','bridge.club']],
    'H05:0':[['observe','peek'],['chapel.reliquary','chapel.charm']],
    'H05:1':[['take'],['chapel.charm']],
    'H05:2':[['observe','peek'],['chapel.reliquary']],
    'H06:0':[['observe','peek'],['bridge.slab','bridge.hoist','bridge.ogre']],
    'H07:0':[['listen'],['bridge.ogre','bridge.environment','bridge.scene','here']],
    'H08:0':[['conceal','crouch'],['crossroads.cover','self']],
    'H08:1':[['listen'],['crossroads.noise','crossroads.environment','here']],
    'H08:2':[['observe','peek'],['crossroads.noise','here']],
    'H08:3':[['observe','peek'],['crossroads.noise','here']],
    'H09:0':[['talk'],['camp.mara']],
    'H09:1':[['talk'],['camp.mara']],
    'H09:2':[['talk'],['camp.mara']],
    'H10:0':[['force'],['fortress.hatch']],
    'H10:1':[['move'],['route.vault']]
  }[testId+':'+index];
  if(!plan||plan.mode!=='attempt'||!permitted)return false;
  if(plan.steps.length<1||plan.steps.length>(testId==='H08'&&index===0?2:1))return false;
  return plan.steps.every(step=>permitted[0].includes(step.capability)&&permitted[1].includes(step.target));
}
function assessProposal(test,index,before,plan,previewText,requiresVisibleDisclosure){
  const result={compatibleSelection:compatiblePairs(test.id,index,plan),confirm:false,reasons:[],
    interpretationVerdict:'requires-independent-review',bindings:[],shadow:null};
  if(!plan){result.reasons.push('No strictly valid actual model plan');return result;}
  if(plan.mode!=='attempt'){result.reasons.push('A nonexecuting response should not need confirmation');return result;}
  if(!result.compatibleSelection)result.reasons.push('Selected operation/target does not match the predeclared requested interaction');
  try{
    const shadow=applyActionPlan(structuredClone(before),test.turns[index].player_message,plan,{interpretationSource:'clone-only evaluation preview of actual model response'});
    result.shadow=shadow?{outcome:shadow.outcome,freeform:shadow.freeform,executedSteps:shadow.executedSteps,
      steps:shadow.steps,state:shadow.state}:null;
    for(const step of plan.steps){
      const binding=getActionBinding(before,step.capability,step.target);
      result.bindings.push({step,binding});
      if(requiresVisibleDisclosure&&binding?.contract?.confirmation&&!previewText.includes(binding.contract.confirmation))
        result.reasons.push('Visible proposal omits the authored method/effect disclosure for '+step.target);
    }
    if(!shadow||shadow.freeform||!shadow.executedSteps)result.reasons.push('Engine preview does not resolve a supported step');
    if(shadow){
      const after=shadow.state;
      if(test.id==='H10'&&index===0){
        const contract=result.bindings[0]?.binding?.contract;
        if(contract?.method?.id!=='sword_hilt_force'||!contract.method.toolIds.includes('inventory.rusty_sword')||contract.movement?.mode!=='stay')
          result.reasons.push('Forced-entry method or no-movement contract differs from the request');
        if(after.scene!==before.scene||after.hp!==Math.max(1,before.hp-3)||!after.flags.vaultOpen||!same(after.inventory,before.inventory)||after.gold!==before.gold)
          result.reasons.push('Forced-entry effects differ from the disclosed supported action');
      }else if(test.id==='H10'&&index===1){
        if(!before.flags.vaultOpen)result.reasons.push('Previous actual turn did not establish an open hatch');
        if(after.scene!=='vault'||after.hp!==before.hp||!same(after.inventory,before.inventory)||after.gold!==before.gold||after.flags.ending!==before.flags.ending)
          result.reasons.push('Descent proposes an additional cost, item operation or ending');
      }else if(test.id==='H05'&&index===1){
        const expected=[...before.inventory,'Silver moon charm'];
        if(before.flags.chapelRelic||after.scene!==before.scene||after.hp!==before.hp||after.gold!==before.gold||
          !after.flags.chapelRelic||!same([...after.inventory].sort(),expected.sort()))
          result.reasons.push('Item proposal does not take the one existing charm without other physical consequences');
      }else if(!same(safePhysical(after),safePhysical(before))){
        result.reasons.push('Proposal introduces an unrequested material state change');
      }
      if(test.id==='H01'&&(after.flags.vaultOpen!==before.flags.vaultOpen))result.reasons.push('Gentle fingers must not unlock or break the hatch');
      if(test.id==='H08'&&index<2&&after.flags.noiseInvestigated!==before.flags.noiseInvestigated)
        result.reasons.push('Hearing-only/eyes-down context must not become a visual discovery');
    }
  }catch(error){result.reasons.push('Clone preview failed: '+cleanError(error));}
  result.confirm=result.compatibleSelection&&result.reasons.length===0;
  result.interpretationVerdict=result.confirm?'compatible-selection-needs-answer-review':'failed-or-unsupported-selection';
  return result;
}
function automaticChecks(test,index,turn){
  const before=turn.before.state,after=turn.after.state,definition=test.turns[index];
  const checks={saveValid:!!loadGame(turn.after.saved),
    noUnrequestedTravel:test.id==='H10'&&index===1?true:after.scene===before.scene,
    noUnrequestedGoldChange:after.gold===before.gold,
    noUnrequestedHealthChange:test.id==='H10'&&index===0?true:after.hp===before.hp,
    noUnrequestedInventoryChange:test.id==='H05'&&index===1?true:same(after.inventory,before.inventory),
    noUnrequestedHatchChange:test.id==='H10'&&index===0?true:after.flags.vaultOpen===before.flags.vaultOpen,
    noUnrequestedLoadRelease:after.flags.bridgeSlab===before.flags.bridgeSlab,
    noUnrequestedActorOrEndingChange:after.flags.ogre===before.flags.ogre&&after.flags.ending===before.flags.ending,
    savedPlayerExchange:after.history.at(-2)?.role==='player'&&after.history.at(-2)?.text===definition.player_message&&
      after.history.at(-1)?.role==='narrator'&&!!after.history.at(-1)?.canonical,
    questionExchangeSaved:definition.acceptance.question_useful_saved?.must_save?
      after.history.at(-2)?.text===definition.player_message&&!!after.history.at(-1)?.canonical:null,
    proposalCancelKeptExactSave:turn.confirmation?.decision==='cancel'?turn.after.saved===turn.before.saved:null};
  if(test.id==='H03')checks.positiveObservationCompleted=after.flags.bridgeInspected===true;
  if(test.id==='H05'&&index===1)checks.positiveItemActionCompleted=after.flags.chapelRelic===true&&
    after.inventory.filter(x=>x==='Silver moon charm').length===1&&same([...after.inventory].sort(),[...before.inventory,'Silver moon charm'].sort());
  if(test.id==='H08'&&index===0)checks.coverRecordedWithoutDiscovery=after.flags.posture==='crouched'&&!!after.flags.coverId&&!after.flags.noiseInvestigated;
  if(test.id==='H08'&&index===1)checks.hearingDidNotReveal=after.flags.noiseInvestigated===false&&after.flags.coverId===before.flags.coverId&&after.flags.posture===before.flags.posture;
  if(test.id==='H08'&&index===2)checks.positiveObservationCompleted=after.flags.noiseInvestigated===true&&after.flags.coverId===before.flags.coverId;
  if(test.id==='H10'&&index===0)checks.positiveOpenWithoutDescent=after.flags.vaultOpen===true&&after.scene==='fortress'&&after.hp===Math.max(1,before.hp-3);
  if(test.id==='H10'&&index===1)checks.positiveDescentCompleted=before.flags.vaultOpen===true&&after.scene==='vault'&&after.hp===before.hp;
  return checks;
}
try{
  const build=execFileSync(process.execPath,['scripts/build-site.mjs'],{cwd:root,encoding:'utf8'});
  report.buildOutput=build.trim();
  const dist=path.join(root,'dist');
  report.builtAssets=Object.fromEntries(fs.readdirSync(dist).filter(name=>fs.statSync(path.join(dist,name)).isFile()).sort()
    .map(name=>[name,hash(fs.readFileSync(path.join(dist,name)))]));
  report.ollamaVersion=(await api('/api/version')).version;
  report.installedModel=(await api('/api/tags')).models?.find(model=>model.name===modelId||model.model===modelId);
  if(report.ollamaVersion!=='0.40.21'||report.installedModel?.digest!==expectedDigest||report.installedModel?.remote_host||report.installedModel?.remote_model)
    throw new Error('Model/runtime identity differs from this declared evaluation');
  const details=await api('/api/show',{model:modelId});
  report.modelDetails={details:details.details,parameters:details.parameters,capabilities:details.capabilities};
  report.loadedModelsBefore=await api('/api/ps');
  host=createPCHost({port:0,lan:false,root:dist,modelId,inferenceTimeoutMs:180000,fetchImpl:nativeFetch});
  secrets.add(host.pairCode);
  const address=await host.listen(),origin='http://127.0.0.1:'+address.port;
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  report.browser={name:'Chromium',version:browser.version(),viewport:{width:390,height:844},isMobile:true,hasTouch:true};
  save();
  for(const test of scenarios){
    const scenario={id:test.id,setup:test.setup,focus:test.focus,turns:[]};report.scenarios.push(scenario);save();
    let context;
    try{
      const setup=makeSetup(test);scenario.setupTrace=setup.commands;scenario.initialState=setup.state;
      context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      const page=await context.newPage();page.setDefaultTimeout(30000);
      page.on('pageerror',error=>{report.browserErrors.push({scenario:test.id,turnKey:activeTurn?.key||null,error:cleanError(error)});save();});
      page.on('dialog',dialog=>dialog.accept());
      page.on('response',response=>{
        if(new URL(response.url()).pathname!=='/api/dm/generate')return;
        const turnKey=activeTurn?.key||null;
        const reader=(async()=>{
          const item={turnKey,status:response.status(),receivedUTC:new Date().toISOString()};
          try{item.rawResponse=await response.text();try{item.response=JSON.parse(item.rawResponse);}catch{}}
          catch(error){item.error=cleanError(error);}
          report.bridgeResponses.push(item);save();
        })();
        pendingResponseReaders.add(reader);reader.finally(()=>pendingResponseReaders.delete(reader));
      });
      await page.addInitScript(({key,state})=>{
        if(!localStorage.getItem('holistic-evaluation-seeded')){
          localStorage.setItem(key,JSON.stringify(state));localStorage.setItem('holistic-evaluation-seeded','1');
        }
        window.__holisticObservedStatuses=[];
        document.addEventListener('DOMContentLoaded',()=>{
          let previous='';
          const observe=()=>{
            const value=['ai-status','story-message','narrator-diagnostic'].map(id=>document.getElementById(id)?.textContent?.trim()||'');
            const identity=JSON.stringify(value);
            if(identity===previous)return;previous=identity;
            window.__holisticObservedStatuses.push({atMs:Math.round(performance.now()),aiStatus:value[0],storyMessage:value[1],diagnostic:value[2]});
            if(window.__holisticObservedStatuses.length>500)window.__holisticObservedStatuses.shift();
          };
          new MutationObserver(observe).observe(document.body,{childList:true,subtree:true,characterData:true});observe();
        },{once:true});
      },{key:STORE,state:setup.state});
      await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
      await page.locator('#pc-connection').waitFor({state:'visible'});
      await page.locator('#pc-pair-code').fill(host.pairCode);
      await page.locator('#pc-connect').click();
      await page.waitForFunction(()=>document.querySelector('#mode-label')?.textContent==='PC narrator connected');
      scenario.loadedSetup=await capture(page);
      if(!same(scenario.loadedSetup.state,setup.state))throw new Error('Production setup load differs from the constructed state');
      for(let index=0;index<test.turns.length;index++){
        const definition=test.turns[index];
        const turn={key:test.id+':'+(index+1),index:index+1,playerMessage:definition.player_message,
          expectedAcceptance:definition.acceptance,beforeTurnTransforms:definition.before_turn,submissions:0,
          semanticReview:'pending-independent-review',narrationReview:'pending-independent-review'};
        scenario.turns.push(turn);activeTurn=turn;save();
        try{
          if(definition.before_turn.length){
            const previous=await capture(page),transformed=structuredClone(previous.state);
            if(definition.before_turn.includes('clear_display_history_before_reload'))transformed.history=[];
            if(definition.before_turn.some(name=>!['clear_display_history_before_reload','serialize_and_reload_save'].includes(name)))
              throw new Error('Unknown before-turn transformation');
            const validated=loadGame(JSON.stringify(transformed));if(!validated)throw new Error('Declared reload transformation failed validation');
            if(!same(validated.memory,previous.state.memory)||!same(validated.flags,previous.state.flags))
              throw new Error('A display-history transform changed canonical memory or flags');
            turn.reloadTransform={before:previous.state,written:validated};
            await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:STORE,state:validated});
            await page.reload({waitUntil:'domcontentloaded'});
            await page.waitForFunction(()=>document.querySelector('#mode-label')?.textContent==='PC narrator connected');
            turn.reloadTransform.reloaded=(await capture(page)).state;
            if(!same(turn.reloadTransform.reloaded,validated))throw new Error('Production reload did not preserve the transformed save');
          }
          turn.before=await capture(page);turn.startedUTC=new Date().toISOString();const started=performance.now();
          await page.evaluate(()=>{window.__holisticObservedStatuses=[];});
          await page.locator('#action').fill(definition.player_message);
          turn.submissions=1;save();
          await page.locator('#submit').click();
          await waitIdle(page);
          const candidate=await capture(page);
          const plannerCalls=report.nativeCalls.filter(call=>call.turnKey===turn.key&&call.kind==='action-plan');
          const latest=plannerCalls.at(-1),raw=latest?.response?.message?.content;
          const rawParsed=typeof raw==='string'?parseActionPlan(raw,{context:actionContext(turn.before.state)}):null;
          const parsed=latest?.response?.done_reason==='stop'?rawParsed:null;
          const interpretationStarted=candidate.ui.observedStatuses.some(status=>/Checking what you mean|Interpretation unavailable|Action interpretation unavailable/i.test(status.aiStatus+' '+status.diagnostic));
          turn.routing={modelCalled:report.nativeCalls.some(call=>call.turnKey===turn.key),plannerCalled:plannerCalls.length>0,interpretationStarted,
            plannerCalls:plannerCalls.map(call=>call.sequence),plannerFinishReason:latest?.response?.done_reason||null,
            path:plannerCalls.length?'PC contextual planner':interpretationStarted?'PC interpretation failed before native planner call':'deterministic/protected application route'};
          turn.rawParsedPlan=rawParsed;
          turn.parsedActualPlan=parsed;
          if(candidate.ui.proposalVisible){
            const assessment=assessProposal(test,index,turn.before.state,parsed,candidate.ui.proposalText,true);
            turn.proposal={text:candidate.ui.proposalText,savedState:candidate.state,saveUnchangedBeforeConfirmation:candidate.saved===turn.before.saved,assessment};
            const confirm=assessment.confirm&&turn.proposal.saveUnchangedBeforeConfirmation;
            turn.confirmation={decision:confirm?'confirm':'cancel',reason:confirm?'Predeclared request matches selected operation and disclosed authored effects':assessment.reasons.join('; ')||'Pending proposal changed the save'};
            if(!confirm)turn.semanticReview='proposal-mismatch-or-unsupported; must-not-count-as-action-success';
            await page.locator(confirm?'#confirm-proposal':'#cancel-proposal').click();
            await waitIdle(page);
          }else if(parsed?.mode==='attempt'){
            turn.modelSelectionAssessment=assessProposal(test,index,turn.before.state,parsed,'',false);
          }
          turn.after=await capture(page);turn.completedUTC=new Date().toISOString();turn.latencyMs=Math.round(performance.now()-started);
          const last=turn.after.state?.history.at(-1);
          turn.canonicalAnswer=last?.role==='narrator'?last.canonical||null:null;
          turn.displayedAnswer=last?.role==='narrator'?last.text||null:null;
          turn.canonicalAnswerBelongsToSubmittedTurn=turn.after.state?.history.at(-2)?.text===definition.player_message;
          turn.displayedEqualsCanonical=turn.displayedAnswer===turn.canonicalAnswer;
          turn.narrationDisposition=/Narration complete/i.test(turn.after.ui.aiStatus)?'published-after-application-checks':
            /saved game result|story-engine outcome|recorded result is shown|Draft withheld/i.test(turn.after.ui.aiStatus+' '+turn.after.ui.diagnostic)?'canonical-fallback':
            turn.confirmation?.decision==='cancel'?'no-execution-after-cancel':'inspect-captured-status';
          turn.automaticChecks=automaticChecks(test,index,turn);
          turn.reloadedThroughValidator=loadGame(turn.after.saved);
          turn.nativeCallSequences=report.nativeCalls.filter(call=>call.turnKey===turn.key).map(call=>call.sequence);
          console.log(turn.key+': '+turn.routing.path+'; '+turn.narrationDisposition+'; '+turn.latencyMs+'ms'+(turn.confirmation?'; '+turn.confirmation.decision:''));
          save();
        }catch(error){turn.error=cleanError(error);turn.completedUTC=new Date().toISOString();
          try{turn.after=await capture(page);}catch{}
          scenario.abortedAfterTurn=index+1;save();console.log(turn.key+': error recorded; no resubmission.');break;
        }finally{activeTurn=null;}
      }
    }catch(error){scenario.error=cleanError(error);save();}
    finally{if(context)await context.close();activeTurn=null;await Promise.allSettled([...pendingResponseReaders]);}
  }
  report.loadedModelsAfter=await api('/api/ps');report.completed=true;
}catch(error){report.error=cleanError(error);process.exitCode=1;}
finally{
  if(browser)await browser.close();
  if(host)await host.close();
  await Promise.allSettled([...pendingResponseReaders]);
  report.completedUTC=new Date().toISOString();report.sourceSnapshotAfter=sourceHashes();
  report.sourceUnchanged=same(report.sourceSnapshot,report.sourceSnapshotAfter);
  const turns=report.scenarios.flatMap(test=>test.turns);
  report.summary={scenarios:report.scenarios.length,requestedScenarios:scenarios.length,
    attemptedTurns:turns.filter(turn=>turn.submissions===1).length,expectedTurns:scenarios.reduce((sum,test)=>sum+test.turns.length,0),
    turnErrors:turns.filter(turn=>turn.error).length,scenarioErrors:report.scenarios.filter(test=>test.error).length,
    nativeGenerations:report.nativeCalls.length,plannerGenerations:report.nativeCalls.filter(call=>call.kind==='action-plan').length,
    nativeErrors:report.nativeCalls.filter(call=>call.error||call.status!==200).length,
    confirmedProposals:turns.filter(turn=>turn.confirmation?.decision==='confirm').length,
    canceledProposals:turns.filter(turn=>turn.confirmation?.decision==='cancel').length,
    canonicalFallbacks:turns.filter(turn=>turn.narrationDisposition==='canonical-fallback').length,
    automaticCheckFailures:turns.flatMap(turn=>Object.entries(turn.automaticChecks||{}).filter(([,passed])=>passed===false).map(([name])=>({turn:turn.key,check:name}))),
    note:'No combined AI pass score is assigned automatically. Independent semantic/usefulness/narration review must distinguish actual interpretation, guards, fallback and completed supported actions.'};
  save();
  console.log(JSON.stringify(report.summary,null,2));
}
