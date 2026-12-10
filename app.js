import { newGame, loadGame, applyAction, promptFor, prompts, SCENES, questStatus, recap, visibleSceneDetails } from "./game.js";
import { inspectNarration } from "./narration.js";
import {detectInterruptedAttempt,beginAttempt,updateAttempt,endAttempt,suspendAttempt} from "./ai-attempt.js";

const STORE = "unwritten-realms-save-v1";
const UNDO = "unwritten-realms-undo-v1";
const READABLE = "unwritten-realms-readable-v1";
function setUndo(s) { try { localStorage.setItem(UNDO, JSON.stringify(s)); } catch {} }
function getUndo() { try { return loadGame(localStorage.getItem(UNDO)); } catch { return null; } }
function clearUndo() { try { localStorage.removeItem(UNDO); } catch {} }
function saveMessage(message, warning = false) {
  el("save-status").textContent = message;
  el("save-status").classList.toggle("warning", warning);
}
const el = id => document.getElementById(id);
let state;
try { state = loadGame(localStorage.getItem(STORE)) || newGame(); }
catch { state = newGame(); }
let worker = null;
let ready = false;
let loading = false;
let busy = false;
let requestId = 0;
const aiAttemptStore=window.localStorage;
const AI_BUILD="v0.7.1";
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

function persist() {
  try { localStorage.setItem(STORE, JSON.stringify(state)); }
  catch { el("ai-status").textContent = "Browser storage is unavailable. Use Export save to keep a backup."; }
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
  story.replaceChildren(...state.history.map(m => textNode("div", "entry " + m.role, m.text)));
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
  render();
}
function setAIStatus(message, isWarning=false) {
  el("ai-status").textContent=message;
  el("ai-status").classList.toggle("warning",isWarning);
  el("mobile-ai-status").textContent=AI_BUILD+" · "+message;
  el("mobile-ai-status").classList.toggle("warning",isWarning);
}
function disableAI(message) {
  const wasLoading=loading;
  clearLoadWatchdog();
  ready=false; loading=false; retryAllowed=false;
  if(worker){worker.terminate();worker=null;}
  suspendAttempt(aiAttemptStore);
  for(const pending of awaiting.values())pending.reject(new Error(message));
  awaiting.clear();
  el("mode-label").textContent="Narrator unavailable";
  el("retry-360m").hidden=false;
  el("load-ai-mobile").hidden=true;
  if(wasLoading)setBusy(false);
  setAIStatus(message,true);
}
function startAI(){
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
    worker=new Worker("./ai-worker.js?v=071",{type:"module"});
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
        disableAI("Narrator error: "+String(data.message||"Unknown error").slice(0,190)+". Your adventure is saved.");
      }else if(data.type==="generated"&&awaiting.has(data.id)){
        endAttempt(aiAttemptStore,true);
        const pending=awaiting.get(data.id);awaiting.delete(data.id);
        pending.resolve(data.text);
      }
    };
    worker.postMessage({type:"init"});
  }catch(error){disableAI("WORKER-04: "+String(error.message||error));}
}
function generate(messages){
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
    try{worker.postMessage({type:"generate",id,messages});}
    catch(error){disableAI("Narrator message failed: "+String(error.message||error));}
  });
}
async function takeAction(raw) {
  if (busy) return;
  const action = String(raw || "").trim();
  if (!action) return;
  let result;
  try { result = applyAction(state, action); }
  catch (error) { setAIStatus("Game action error: " + error.message, true); return; }
  if (!result) return;
  setUndo(state);
  state = result.state;
  persist();
  el("recap-result").textContent = "";
  el("story-message").textContent = "Your latest action is saved.";
  el("narrator-diagnostic").textContent = "";
  el("action").value = "";
  setBusy(true);
  if (ready) {
    setAIStatus("Your device is narrating the consequences…");
    try {
      const narration = await generate(promptFor(result));
      const checked = inspectNarration(narration);
      const readable = checked.text;
      el("narrator-diagnostic").textContent = "";
      if (readable) {
        const last = state.history[state.history.length - 1];
        if (last && last.role === "narrator") last.text = readable;
        persist();
        setAIStatus("Narration complete. The story remains saved on your device.");
       } else {
        el("narrator-diagnostic").textContent="Rejected ("+checked.reason+"): "+String(narration).slice(0,500);
        setAIStatus("Narrator reply rejected ("+checked.reason+"). Your saved game result is shown.",true);
      }
    } catch (error) {
      setAIStatus("AI could not narrate this turn: " + error.message + ". Your action was saved; story-engine outcome shown.", true);
    }
  }
  setBusy(false);
  el("action").focus({ preventScroll: true });
}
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
  setUndo(state);
  state = newGame();
  persist();
  render();
  el("action").focus();
});

el("clear-last").addEventListener("click", () => {
  if (busy) { el("story-message").textContent = "Wait for the current action first."; return; }
  const last = [...state.history].reverse().find(item => item.role === "narrator");
  if (!last?.canonical) { el("story-message").textContent = "There is no verified alternate text for this reply."; return; }
  last.text = last.canonical;
  persist();
  render();
  el("story-message").textContent = "Original, verified game narration restored. Your choices are unchanged.";
});
el("undo-last").addEventListener("click", () => {
  if (busy) { saveMessage("Wait for the current turn to finish.", true); return; }
  const backup = getUndo();
  if (!backup) { saveMessage("No previous turn is available.", true); return; }
  state = backup;
  persist();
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
  try { localStorage.setItem(READABLE, large ? "large" : "normal"); } catch {}
});
el("import-save").addEventListener("change", async event => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  if (busy) { saveMessage("Finish your current turn before restoring.", true); return; }
  if (file.size > 1048576) { saveMessage("Save file is too large. Nothing changed.", true); return; }
  try {
    const imported = loadGame(await file.text());
    if (!imported) { saveMessage("Unrecognized or invalid save. Current game is safe.", true); return; }
    if (!window.confirm("Restore this adventure? Your current adventure will be replaced. Export it first if needed.")) return;
    setUndo(state);
    state = imported;
    persist();
    render();
    saveMessage("Adventure restored and saved.");
  } catch { saveMessage("Could not read that save. Current game is unchanged.", true); }
});

el("export-save").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "unwritten-realms-save.json";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
});
persist();
try {
  const large = localStorage.getItem(READABLE) === "large";
  document.body.classList.toggle("readable", large);
  el("text-size").textContent = large ? "Use normal text size" : "Use larger story text";
  el("text-size").setAttribute("aria-pressed", String(large));
} catch {}
render();
window.__unwrittenBoot?.connected();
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
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
