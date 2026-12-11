import { newGame, loadGame, applyAction, applyActionPlan, actionContext, actionPlanNeedsConfirmation, describeActionPlan, promptFor, prompts, SCENES, questStatus, recap, visibleSceneDetails, sceneKnowledge, canonicalActionForProposal } from "./game.js";
import { inspectNarration } from "./narration.js";
import {detectInterruptedAttempt,beginAttempt,updateAttempt,endAttempt,suspendAttempt} from "./ai-attempt.js";
import {buildInterpretationPrompt,parseInterpretation,interpretationFormat} from "./dm-context.js";
import {commitSave} from "./save-store.js";
import {createPCClient,discoverPCHost} from "./pc-client.js";
import {buildNarrationReviewPrompt,parseNarrationReview,REVIEW_OPTIONS} from "./dm-review.js";
import {buildActionPlanPrompt,parseActionPlan,actionPlanFormat} from "./action-plan.js";

const STORE = "unwritten-realms-save-v1";
const UNDO = "unwritten-realms-undo-v1";
const READABLE = "unwritten-realms-readable-v1";
let storage=null;
try{storage=window.localStorage;}catch{}
let undoAvailable=true;
function getUndo() { if(!undoAvailable)return null;try { return loadGame(storage?.getItem(UNDO)); } catch { return null; } }
function clearUndo() { undoAvailable=false;try { storage?.removeItem(UNDO); } catch {} }
function saveMessage(message, warning = false) {
  el("save-status").textContent = message;
  el("save-status").classList.toggle("warning", warning);
}
const el = id => document.getElementById(id);
let state,unreadableSave=null,startupSaveProblem="";
try {
  const raw=storage?.getItem(STORE);
  state=loadGame(raw);
  if(raw&&!state){unreadableSave=raw;startupSaveProblem="The stored adventure could not be read. Export it for recovery, or restore a backup before playing.";}
}catch { startupSaveProblem="Browser storage is unavailable. Actions will pause if they cannot be saved."; }
state ||= newGame();
let worker = null;
let ready = false;
let loading = false;
let busy = false;
let requestId = 0;
let pcInfo=null,checkingHost=true,pageActive=true,discoveryEpoch=0,pcConnectionEpoch=0;
const pcClient=createPCClient();
const aiAttemptStore=storage;
const AI_BUILD="v0.8.3";
let retryAllowed=true;
let loadWatchdog = null;
const LOAD_STALL_MS = 120000;
function clearLoadWatchdog() {
  if (loadWatchdog !== null) clearTimeout(loadWatchdog);
  loadWatchdog = null;
}
function armLoadWatchdog() {
  clearLoadWatchdog();
  loadWatchdog = setTimeout(() => {
    if (loading) disableAI("The narrator stopped responding during loading. Retry when ready; your adventure is saved.");
  }, LOAD_STALL_MS);
}

const awaiting = new Map();
let pendingProposal=null;

function commitState(next,{undo=false,replacingUnreadable=false}={}) {
  if(unreadableSave&&!replacingUnreadable){
    saveMessage(startupSaveProblem,true);el("story-message").textContent=startupSaveProblem;return false;
  }
  const saved=commitSave(storage,next,{key:STORE,undoKey:UNDO,...(undo?{previous:state}:{})});
  if(!saved.ok){
    const message="This change was not saved or applied. Export your current adventure before freeing browser storage. "+saved.error;
    saveMessage(message,true);el("story-message").textContent=message;return false;
  }
  state=next;
  if(replacingUnreadable){
    if(unreadableSave)clearUndo();
    unreadableSave=null;startupSaveProblem="";
  }
  if(undo)undoAvailable=saved.undoSaved===true;
  saveMessage(saved.undoSaved===false?"Adventure saved. There was not enough storage for an undo snapshot; export a backup.":"Adventure saved on this device. Export a backup before clearing browser data.",saved.undoSaved===false);
  return true;
}
function textNode(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = value;
  return node;
}
function render() {
  el("hp-text").textContent = state.hp + " / " + state.maxHp;
  el("hp-fill").style.width = (100 * state.hp / state.maxHp) + "%";
  el("gold-text").textContent = state.gold;
  el("location").textContent = SCENES[state.scene].name;
  const details=visibleSceneDetails(state);
  el("scene-details").textContent=details;
  el("scene-details").hidden=!details;
  el("scene-short").textContent = state.scene === "crossroads" ? "Hollow Road" : SCENES[state.scene].name.replace(/^The /, "");
  el("turn-text").textContent = "TURN " + state.turn;
  el("chapter-label").textContent = state.flags.ending ? "Chapter I · The ending" : state.scene === "vault" ? "Chapter I · The third moon" : "Chapter I · The Hollow Road";
  const story = el("story");
  story.replaceChildren(...state.history.map(m => {
    const entry=textNode("div","entry "+m.role,m.text);
    if(m.role==="narrator"&&m.canonical&&m.text!==m.canonical){
      entry.append(textNode("div","confirmed-result","What happened: "+m.canonical));
    }
    return entry;
  }));
  story.scrollTop = story.scrollHeight;
  const suggestions = el("suggestions");
  suggestions.replaceChildren(...prompts(state).map(phrase => {
    const button = textNode("button", "suggestion", phrase);
    button.type = "button";
    button.disabled = busy;
    button.addEventListener("click", () => takeAction(phrase));
    return button;
  }));
  el("character-info").replaceChildren(
    textNode("p", "", "Level 1 Wanderer · " + SCENES[state.scene].name),
    textNode("p", "", "Health: " + state.hp + "/" + state.maxHp + " · Crowns: " + state.gold),
    textNode("p", "", "Inventory: " + state.inventory.join(", "))
  );
  const journal = el("journal-info");
  const actions = state.history.filter(x => x.role === "player").slice(-6);
  journal.replaceChildren(
    textNode("p", "goal", questStatus(state)),
    ...state.journal.slice(-12).map(item => textNode("p", "", "✧ " + item)),
    textNode("p", "", "Recent actions:"),
    ...actions.map(item => textNode("p", "", "• " + item.text))
  );
  el("map-info").replaceChildren(
    textNode("p", "", "You have explored " + state.visited.length + " of " + Object.keys(SCENES).length + " locations."),
    ...state.visited.map(key => textNode("p", "", "✧ " + SCENES[key].name + " — " + SCENES[key].exits))
  );
  el("undo-last").disabled = busy || !getUndo();
  const lastNarrator = [...state.history].reverse().find(item => item.role === "narrator");
  el("clear-last").disabled = busy || !lastNarrator?.canonical || lastNarrator.text === lastNarrator.canonical;
}
function setBusy(value) {
  busy = value;
  el("submit").disabled = value;
  el("submit").textContent = value ? "The realm answers…" : "Take action →";
  el("action").disabled = value;
  el("pc-connect").disabled=value;
  render();
}
function setAIStatus(message, isWarning=false) {
  el("ai-status").textContent=message;
  el("ai-status").classList.toggle("warning",isWarning);
  el("mobile-ai-status").textContent=AI_BUILD+" · "+message;
  el("mobile-ai-status").classList.toggle("warning",isWarning);
}
function disableAI(message,{handledFailure=true}={}) {
  const wasLoading=loading;
  clearLoadWatchdog();
  ready=false; loading=false; retryAllowed=false;
  if(worker){worker.terminate();worker=null;}
  if(pcInfo){pcConnectionEpoch++;pcClient.cancel();}
  else if(handledFailure)suspendAttempt(aiAttemptStore);else endAttempt(aiAttemptStore,false);
  for(const pending of awaiting.values())pending.reject(new Error(message));
  awaiting.clear();
  el("mode-label").textContent="Narrator unavailable";
  el("retry-360m").hidden=Boolean(pcInfo);
  el("load-ai-mobile").hidden=true;
  if(wasLoading)setBusy(false);
  setAIStatus(message,true);
}
function startAI(){
  if(checkingHost||!pageActive)return;
  if(pcInfo){connectPC();return;}
  if(loading||ready||!retryAllowed||busy)return;
  if(!("Worker" in window)||!navigator.gpu){
    el("mode-label").textContent="Narrator unavailable";
    el("load-ai-mobile").hidden=true;
    el("retry-360m").hidden=false;
    setAIStatus("GPU-01: WebGPU is unavailable to this browser. Your saved adventure is still playable; try Safari or a compatible device.",true);
    return;
  }
  loading=true;retryAllowed=false;
  el("retry-360m").hidden=true;
  el("load-ai-mobile").hidden=true;
  el("mode-label").textContent="Preparing narrator";
  beginAttempt(aiAttemptStore,"starting GPU Worker");
  setBusy(true);
  armLoadWatchdog();
  setAIStatus("Preparing your 360M narrator… First use downloads model files; later launches reuse the browser cache.");
  try{
    worker=new Worker("./ai-worker.js?v=083",{type:"module"});
    const activeWorker=worker;
    worker.onmessageerror=()=>{if(worker===activeWorker)disableAI("WORKER-02: Narrator message failed. Your adventure is saved.");};
    worker.onerror=event=>{if(worker===activeWorker)disableAI("WORKER-03: "+String(event?.message||"Narrator worker failed").slice(0,150));};
    worker.onmessage=({data})=>{
      if(worker!==activeWorker||!data)return;
      if(data.type==="stage"||data.type==="progress"){
        if(!loading)return;
        armLoadWatchdog();
        const detail=String(data.message||data.file||"Preparing model").slice(0,150);
        const percent=Number.isFinite(data.percent)?" ("+Math.round(data.percent)+"%)":"";
        updateAttempt(aiAttemptStore,detail);
        setAIStatus(detail+percent);
      }else if(data.type==="ready"&&loading){
        endAttempt(aiAttemptStore,true);
        clearLoadWatchdog();
        loading=false;ready=true;retryAllowed=true;
        el("mode-label").textContent="AI narrator ready";
        setBusy(false);
        setAIStatus("360M narrator ready. Your next action uses local AI.");
      }else if(data.type==="error"){
        const message=String(data.message||"Unknown error").slice(0,240);
        if(awaiting.has(data.id)&&!/out of memory|device lost|device.*destroy|allocation|GPU/i.test(message)){
          endAttempt(aiAttemptStore,true);
          const pending=awaiting.get(data.id);awaiting.delete(data.id);pending.reject(new Error(message));
        }else disableAI("Narrator error: "+message+". Your adventure is saved.");
      }else if(data.type==="generated"&&awaiting.has(data.id)){
        endAttempt(aiAttemptStore,true);
        const pending=awaiting.get(data.id);awaiting.delete(data.id);
        pending.resolve(data);
      }
    };
    worker.postMessage({type:"init"});
  }catch(error){disableAI("WORKER-04: "+String(error.message||error));}
}
async function connectPC(){
  if(!pcInfo||busy||loading||!pageActive)return;
  const epoch=++pcConnectionEpoch;
  loading=true;setBusy(true);setAIStatus("Connecting to your PC narrator…");
  try{
    const code=el("pc-pair-code").value.trim();
    if(code)await pcClient.pair(code);
    if(epoch!==pcConnectionEpoch||!pageActive)return;
    const status=await pcClient.status();
    if(epoch!==pcConnectionEpoch||!pageActive)return;
    if(!status.ready)throw new Error("Start Ollama and download "+status.modelId+" on your PC, then connect again.");
    pcInfo={...pcInfo,...status};ready=true;
    el("pc-pair-code").value="";
    el("mode-label").textContent="PC narrator connected";
    setAIStatus(status.modelId+" connected on your PC. The first answer may take longer while the model loads.");
  }catch(error){
    if(epoch!==pcConnectionEpoch||!pageActive)return;
    ready=false;el("mode-label").textContent="PC connection needed";
    setAIStatus(error.message,true);
  }finally{if(epoch===pcConnectionEpoch){loading=false;setBusy(false);}}
}
function generate(messages,options={}){
  if(pcInfo){
    if(!ready)return Promise.reject(new Error("Connect your PC narrator first."));
    return pcClient.generate(messages,options).catch(error=>{
      if(error.code==="401"||error.code==="PAIR_REQUIRED"||!pcClient.hasSession()){
        ready=false;el("mode-label").textContent="PC connection needed";
      }
      throw error;
    });
  }
  return new Promise((resolve,reject)=>{
    if(!ready||!worker){reject(new Error("Narrator not loaded"));return;}
    const id=++requestId;
    const timeout=setTimeout(()=>{
      if(awaiting.has(id))disableAI("Narrator timed out. Your action is saved; retry when ready.");
    },120000);
    awaiting.set(id,{
      resolve:value=>{clearTimeout(timeout);resolve(value);},
      reject:reason=>{clearTimeout(timeout);reject(reason);}
    });
    beginAttempt(aiAttemptStore,"generating");
    try{worker.postMessage({type:"generate",id,messages,options});}
    catch(error){disableAI("Narrator message failed: "+String(error.message||error));}
  });
}
function clearProposal(){pendingProposal=null;el("action-proposal").hidden=true;}
async function takeAction(raw,options={}) {
  if (busy) return;
  if(unreadableSave){saveMessage(startupSaveProblem,true);return;}
  const action = String(raw || "").trim();
  if (!action) return;
  clearProposal();
  let result;
  try { result = applyAction(state, action,options); }
  catch (error) { setAIStatus("Game action error: " + error.message, true); return; }
  if (!result) return;
  setBusy(true);
  // Free text gets a contextual action plan before the legacy adapter can
  // silently execute just one part. Authored suggestions and validated ordinary
  // perception/posture already have a complete deterministic interpretation.
  const protectedIntent=['question','cancelled','statement','promise','conditional','memory','ambiguous','unsupported'].includes(result.intent?.kind);
  const needsPCPlan=pcInfo&&!result.plan&&!protectedIntent&&!prompts(state).includes(action);
  if((result.freeform||needsPCPlan)&&ready&&!options.confirmedProposal){
    setAIStatus("Checking what you mean…");
    try{
      if(pcInfo){
        const context=actionContext(state,action);
        const response=await generate(buildActionPlanPrompt(action,context),{maxTokens:512,temperature:0,responseFormat:actionPlanFormat(context)});
        const plan=response.finishReason==='stop'?parseActionPlan(response.text,{context}):null;
        const planned=plan?applyActionPlan(state,action,plan,{interpretationSource:'PC contextual action plan'}):null;
        if(!planned||planned.freeform||plan.mode==='attempt'&&!planned.executedSteps&&!planned.recordedClarification){
          el('story-message').textContent=planned?.outcome||'The action interpretation was incomplete or did not fit the current scene. Nothing was carried out; your message is still in the box.';
          setAIStatus('No action was committed. You can adjust your message or try again.',true);
          setBusy(false);return;
        }
        if(!planned.recordedClarification&&actionPlanNeedsConfirmation(state,plan)){
          pendingProposal={plan,originalInput:action,command:describeActionPlan(state,plan)};
          el('proposal-text').textContent='I understand this as: '+pendingProposal.command+'. Confirm to attempt these steps in order. Nothing has happened yet.';
          el('action-proposal').hidden=false;setBusy(false);
          setAIStatus('Confirm the interpreted action, or describe it another way.');return;
        }
        result=planned;
      }else{
        // Keep the small browser model's bounded compatibility interpreter;
        // the complete nine-scene planner packet needs the PC context budget.
        const knowledge=sceneKnowledge(state);
        const response=await generate(buildInterpretationPrompt(action,knowledge),{maxTokens:90,temperature:0,responseFormat:interpretationFormat(knowledge)});
        const proposal=canonicalActionForProposal(state,parseInterpretation(response.text));
        if(proposal){
          pendingProposal={...proposal,originalInput:action};
          el("proposal-text").textContent="Did you mean: “"+proposal.command+"”? Your original words have not changed the world.";
          el("action-proposal").hidden=false;
          setBusy(false);
          setAIStatus("Confirm the intended action, or describe it another way.");
          return;
        }
      }
    }catch(error){
      el("narrator-diagnostic").textContent="Interpretation unavailable: "+error.message;
      if(pcInfo){
        el('story-message').textContent='The PC could not finish interpreting this message. No action was carried out; your message is still in the box.';
        setAIStatus('Action interpretation unavailable: '+error.message,true);setBusy(false);return;
      }
    }
  }
  if(!pageActive){setBusy(false);return;}
  if(!commitState(result.state,{undo:true})){setBusy(false);return;}
  // The saved, authored result is visible while the PC drafts and checks prose.
  // An unreviewed draft never replaces this entry, even briefly.
  render();
  el("recap-result").textContent = "";
  el("story-message").textContent = result.recordedClarification?"Your message and clarification are saved.":"Your latest action is saved.";
  el("narrator-diagnostic").textContent = "";
  el("action").value = "";
  if(result.recordedClarification)setAIStatus('Your clarification is saved. You can choose a different approach.');
  if (ready&&!result.recordedClarification) {
    setAIStatus(pcInfo?"Your PC is narrating the consequences…":"Your device is narrating the consequences…");
    try {
      let response;
      const profileId=pcInfo?'pc':'smol360';
      let sourceMessages=promptFor(result,{profileId});
      try{response=await generate(sourceMessages);}
      catch(error){
        if(!/context.*budget|budget.*context/i.test(error.message))throw error;
        // Token counts vary by tokenizer. Retry only after removing optional
        // retrieved records; the confirmed outcome and scene facts stay whole.
        sourceMessages=promptFor(result,{profileId,omitOptionalMemory:true});
        response=await generate(sourceMessages);
      }
      const narration=response.text;
      const checked = inspectNarration(narration);
      let readable = checked.text;
      let rejectionReason=checked.reason;
      if(readable&&pcInfo){
        setAIStatus("Checking the description against the recorded scene…");
        const reviewResponse=await generate(buildNarrationReviewPrompt(sourceMessages,readable),REVIEW_OPTIONS);
        const review=parseNarrationReview(reviewResponse.text);
        if(reviewResponse.finishReason!=='stop'||!review.accepted){
          readable=null;
          rejectionReason=reviewResponse.finishReason!=='stop'?'incomplete scene check':review.reason;
        }
      }
      el("narrator-diagnostic").textContent = "";
      if (readable) {
        const narrated=structuredClone(state);
        const last = narrated.history[narrated.history.length - 1];
        if (last && last.role === "narrator") last.text = readable;
        if(commitState(narrated))setAIStatus("Narration complete. The recorded result remains beneath the description.");
        else setAIStatus("The action is saved. Extra narration could not be saved; the recorded result is shown.",true);
       } else {
        el("narrator-diagnostic").textContent="Draft withheld: "+rejectionReason;
        setAIStatus("The description did not pass its checks. Your saved game result is shown.",true);
      }
    } catch (error) {
      setAIStatus("AI could not narrate this turn: " + error.message + ". Your action was saved; story-engine outcome shown.", true);
    }
  }
  setBusy(false);
  el("action").focus({ preventScroll: true });
}
el("confirm-proposal").addEventListener("click",()=>{
  if(busy||!pendingProposal)return;
  const proposal=pendingProposal;
  takeAction(proposal.plan?proposal.originalInput:proposal.command,{originalInput:proposal.originalInput,
    ...(proposal.plan?{plan:proposal.plan}:{}),interpretationSource:"model proposal confirmed by player",confirmedProposal:true});
});
el("cancel-proposal").addEventListener("click",()=>{clearProposal();setAIStatus("Nothing was carried out. Describe your intended action when ready.");el("action").focus();});
el("pc-pair-form").addEventListener("submit",event=>{event.preventDefault();connectPC();});
el("pc-disconnect").addEventListener("click",()=>{
  const wasConnecting=loading;
  ready=false;pcConnectionEpoch++;pcClient.cancel();el("mode-label").textContent="PC narrator paused";
  if(wasConnecting){loading=false;setBusy(false);}
  setAIStatus("PC narration paused. Your recorded adventure remains available; connect again when ready.");
});
el("action-form").addEventListener("submit", event => { event.preventDefault(); takeAction(el("action").value); });
el("action").addEventListener("keydown", event => {
  if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    takeAction(el("action").value);
  }
});
el("load-ai-mobile").addEventListener("click",startAI);
el("retry-360m").addEventListener("click",()=>{
  retryAllowed=true;
  startAI();
});
for (const button of document.querySelectorAll("[data-panel]")) {
  button.addEventListener("click", () => {
    const panel = button.dataset.panel;
    const showing = el("panel-" + panel).hidden;
    for (const b of document.querySelectorAll("[data-panel]")) {
      const active = b === button && showing;
      b.setAttribute("aria-pressed", String(active));
      el("panel-" + b.dataset.panel).hidden = !active;
    }
  });
}
el("restart").addEventListener("click", () => {
  if (busy) { saveMessage("Finish the current turn before restarting.", true); return; }
  if (!window.confirm("Start a new adventure? This replaces your local saved story. Export first if you want a backup.")) return;
  if(!commitState(newGame(),{undo:!unreadableSave,replacingUnreadable:true}))return;
  clearProposal();
  render();
  el("action").focus();
});

el("clear-last").addEventListener("click", () => {
  if (busy) { el("story-message").textContent = "Wait for the current action first."; return; }
  const restored=structuredClone(state);
  const last = [...restored.history].reverse().find(item => item.role === "narrator");
  if (!last?.canonical) { el("story-message").textContent = "There is no verified alternate text for this reply."; return; }
  last.text = last.canonical;
  if(!commitState(restored))return;
  render();
  el("story-message").textContent = "Original, verified game narration restored. Your choices are unchanged.";
});
el("undo-last").addEventListener("click", () => {
  if (busy) { saveMessage("Wait for the current turn to finish.", true); return; }
  const backup = getUndo();
  if (!backup) { saveMessage("No previous turn is available.", true); return; }
  if(!commitState(backup))return;
  clearProposal();
  clearUndo();
  render();
  saveMessage("Previous turn restored and saved.");
});
el("show-recap").addEventListener("click", () => {
  el("recap-result").textContent = recap(state);
});
el("text-size").addEventListener("click", () => {
  const large = !document.body.classList.contains("readable");
  document.body.classList.toggle("readable", large);
  el("text-size").textContent = large ? "Use normal text size" : "Use larger story text";
  el("text-size").setAttribute("aria-pressed", String(large));
  try { storage?.setItem(READABLE, large ? "large" : "normal"); } catch {}
});
el("import-save").addEventListener("change", async event => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  if (busy) { saveMessage("Finish your current turn before restoring.", true); return; }
  if (file.size > 16 * 1024 * 1024) { saveMessage("Save file is too large. Nothing changed.", true); return; }
  try {
    const imported = loadGame(await file.text());
    if(busy){saveMessage("A turn started while the file was being read. Wait for it to finish, then restore again.",true);return;}
    if (!imported) { saveMessage("Unrecognized or invalid save. Current game is safe.", true); return; }
    if (!window.confirm("Restore this adventure? Your current adventure will be replaced. Export it first if needed.")) return;
    if(!commitState(imported,{undo:!unreadableSave,replacingUnreadable:true}))return;
    clearProposal();
    render();
    saveMessage("Adventure restored and saved.");
  } catch { saveMessage("Could not read that save. Current game is unchanged.", true); }
});

el("export-save").addEventListener("click", () => {
  const blob = new Blob([unreadableSave||JSON.stringify(state)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = unreadableSave?"unwritten-realms-recovery.json":"unwritten-realms-save.json";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
});
if(!unreadableSave)commitState(state);
if(startupSaveProblem){saveMessage(startupSaveProblem,true);el("story-message").textContent=startupSaveProblem;}
try {
  const large = storage?.getItem(READABLE) === "large";
  document.body.classList.toggle("readable", large);
  el("text-size").textContent = large ? "Use normal text size" : "Use larger story text";
  el("text-size").setAttribute("aria-pressed", String(large));
} catch {}
render();
window.__unwrittenBoot?.connected();
async function initializeNarrator(){
  const epoch=++discoveryEpoch;
  const discovered=await discoverPCHost();
  if(epoch!==discoveryEpoch||!pageActive)return;
  pcInfo=discovered||(pcClient.hasSession()?{hosted:true,modelId:"your paired PC model",unreachable:true}:null);
  checkingHost=false;
  if(pcInfo){
    el("pc-connection").hidden=false;
    el("load-ai-mobile").hidden=true;el("retry-360m").hidden=true;
    el("narrator-intro").textContent="Your Windows PC runs "+pcInfo.modelId+" locally. This device sends the current scene and relevant memory to that PC. No account or paid inference API is used.";
    el("mode-label").textContent="Pair your PC";
    setAIStatus(pcInfo.unreachable?"The paired PC host is not reachable. Restart its game window and connect again; no smaller model has been substituted.":"Enter the pairing code shown in the PC game window. Your PC and phone should be on the same private Wi-Fi.",Boolean(pcInfo.unreachable));
    if(pcClient.hasSession()&&!pcInfo.unreachable)await connectPC();
    return;
  }
  const previousAI=detectInterruptedAttempt(aiAttemptStore);
  if(previousAI.wasInterrupted||previousAI.interruptions>0){
    retryAllowed=false;
    el("load-ai-mobile").hidden=true;
    el("retry-360m").hidden=false;
    el("mode-label").textContent="Narrator paused";
    setAIStatus("SAFETY-02: Previous narrator attempt was interrupted (last stage: "+previousAI.phase+"). Your adventure is safe. Retry when ready.",true);
  }else{
    startAI();
  }
}
initializeNarrator();
window.addEventListener("pagehide",()=>{
  pageActive=false;discoveryEpoch++;
  if(worker||pcInfo)disableAI("Narrator paused while this page is away. Connect again when you return.",{handledFailure:false});
});
window.addEventListener("pageshow",event=>{
  if(event.persisted){pageActive=true;checkingHost=true;initializeNarrator();}
});
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
