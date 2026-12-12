// The Unwritten Realms — deterministic rules and persistent world state.
// This engine works without a network or AI. Local AI may embellish its outcomes.
import {createWorldMemory,validateWorldMemory,validateFlags,validateMaterialSnapshot,materialSnapshot,recordWorldEvent,retrieveWorldMemory,mentionedEntities,explicitSpeechRecipients,MAX_SAVE_CHARACTERS} from './world-memory.js';
export {MAX_SAVE_CHARACTERS} from './world-memory.js';
import {buildDMPrompt} from './dm-context.js';
import {getSceneAffordances,getSceneEntity,getActionBinding,getSceneInspection,currentBellState} from './world-affordances.js';
import {parseActionPlan} from './action-plan.js';
import {createSourceClauses,classifySourceForm,isRecallQuestion,isDescriptiveContext,descriptiveContextReferences,sourceClauseContent,outsideQuotes,families,commandHead,isLocalCall,directCommand} from './action-sources.js';
import {resolveActionReference} from './action-references.js';
import {reservesFunds,validateActionRequest,validatePlanActionCoverage,compileTurnConstraints,validateTurnConstraints,normalizeSourcePlacement,resolveConsumptionRequest} from './action-contracts.js';
import {bindActionSources} from './request-scope.js';
import {MAX_REQUEST,pledged,objective,regionalMemory} from './campaign.js';
import {phrasing,sightLine} from './action-phrasing.js';
import {routeConflict} from './route-language.js';
import {currentFrame} from './current-investigation.js';
import {landmarkReading} from './scene-language.js';
import {answerConversation,npcRequest} from './conversation.js';
import {resolveSensoryEvidence} from './sensory-evidence.js';
import {methodAnalogy,gestureSubject} from './method-analogies.js';
import {resolveFieldObservation} from './field-observation.js';
import {BIBLE,carriedForm,knownExits,hasAlignment,routeStatus} from './world-bible.js';
import {remaining,crowns,takeFromBowl,resolveRegionRequest,regionFrame,meetMara} from './region-rules.js';
import {interactionContext,naturalActionPlan,groundedActionPlan,unavailableMethod,isBroadSurvey,splitActionClauses} from './action-runtime.js';
import {readOnlyQuestionIntent,answerCompletionQuestion,questionSubjectMatches} from './question-intents.js';
import {UNRESOLVED_QUESTION_OUTCOME,pendingQuestionFrame,rebasePendingQuestion} from './read-only-question-facts.js';
export {applyQuestionSelections} from './read-only-question-facts.js';
export {actionPlanNeedsConfirmation,describeActionPlan} from './action-runtime.js';
export const VERSION = 1;
export const SCENES = {
  crossroads: { name: "The Hollow Road", exits: "the misty valley, the old bridge, a forest trail" },
  valley: { name: "The Bell-Mist Valley", exits: "the Hollow Road, the ruined chapel" },
  bridge: { name: "The Broken Bridge", exits: "the Hollow Road, the far-side fortress" },
  forest: { name: "The Thornwood", exits: "the Hollow Road, the hunter's camp, the watchtower" },
  chapel: { name: "The Sunken Chapel", exits: "the Bell-Mist Valley" },
  fortress: { name: "The Ashen Keep", exits: "the Broken Bridge" },
  camp: { name: "The Hunter's Camp", exits: "the Thornwood" },
  tower: { name: "The Starwatch Tower", exits: "the Thornwood" },
  vault: { name: "The Moon Vault", exits: "the Ashen Keep" },
  sluice: { name: "The Bellrace", exits: "the Sunken Chapel, the stair to the Ashen Keep" }
};
const opening = "The forest falls unnaturally quiet as you reach a fork in the ancient Hollow Road. To the left, a path descends into mist, where a bell rings three times. To the right, a crumbling bridge leads toward a ruined fortress. A narrow woodland trail disappears between black pines. Behind you, something large snaps a branch.\n\nWhat do you do?";
const has = (s, pattern) => pattern.test(s);
const DEFAULT_FLAGS = {
  crownsTaken:0, maraVouched:false, ropeGiven:false, gorrenFavor:null,
  ogre: "guarding", chapelRelic: false, campMet: false, bellHeard: false,
  bowlTaken:false, bowlStudied:false, maraSawBowl:false, gorrenSawBowl:false, reedsSearched: false, reedsInspected: false, reedsSearchPerformed: false, combatReady: false, readiedWeapon: null, hunterMap: false, stewUsed: false, branchFound: false,
  spearCrafted: false, towerLore: false, vaultOpen: false, alignmentLearned: false,
  ending: null, bridgeSlab: 'suspended', bridgePeg: 'split', bridgeInspected: false, ogreWarned: false,
  bridgeReleaseDisclosed: false, ogrePosition: 'landing', bridgeApproach: 'unknown',
  posture: 'standing', coverId: null, focusId: null, noiseInvestigated: false, bellState:'tolling'
};
function addItem(s, name) {
  if (!s.inventory.includes(name)) s.inventory.push(name);
}
function log(s, entry) {
  if (!s.journal.includes(entry)) s.journal.push(entry);
}
function look(s) { return arriving(s); }
export function questStatus(s) {
  if (s.flags.ending === "restored") return "Completed: You restored the moon beacon and lifted the valley's curse.";
  if (s.flags.ending === "sealed") return "Completed: You sealed away the moon beacon's dangerous power.";
  if (s.flags.ending === "claimed") return "Completed: You claimed the moon beacon. The realm may remember your choice.";
  if (s.scene === "sluice") return s.flags.sluiceOpen?"Climb the water stair to the Ashen Keep or return to the chapel.":"Study the old masonry and find a way through the grate.";
  if (s.scene === "vault") return "At the Moon Vault: discover how to control the beacon. Find its alignment and a source of moonlight.";
  if (s.flags.vaultOpen) return "The path into the Moon Vault is open. Explore beneath the Ashen Keep.";
  if (s.flags.chapelRelic) return "You have the silver moon charm. Seek the Ashen Keep and its hidden vault.";
  if (s.flags.hunterMap || s.flags.towerLore) return "You have learned about the third moon. Find the silver charm in the Sunken Chapel.";
  return "Follow the strange bell, learn why the Ashen Keep glows, and discover the secret of the third moon.";
}
export function recap(s) {
  const place = SCENES[s.scene].name;
  const discoveries = s.visited.length > 1 ? s.visited.length + " places discovered." : "Your journey has only begun.";
  const recent = s.journal.slice(-3).join(" ");
  return "You are at " + place + ". " + discoveries + " " + recent + " Next: " + questStatus(s);
}
function freeformOutcome(s, text) {
  const context=actionContext(s);
  const subjects=context.entities.filter(e=>e.visible&&['actor','object','sound','cover'].includes(e.kind)).slice(0,5).map(e=>e.label.toLowerCase());
  return "That particular interaction has not been carried out yet. You remain at "+location(s)+". "+
    (subjects.length?"Within reach or view: "+subjects.join(', ')+". ":'')+
    "You can observe your surroundings, listen, change your position or follow a known route. For another interaction, tell me what you are trying to achieve; I will check it against the current scene.";
}
export function newGame() {
  const state={ version: VERSION, turn: 0, scene: "crossroads", hp: 30, maxHp: 30, gold: 12,
    inventory: ["Rusty sword", "Travel cloak", "Dried rations"],
    flags: { ...DEFAULT_FLAGS, focusId: 'crossroads.noise' },
    visited: ["crossroads"],
    journal: ["You reached the Hollow Road and heard a bell from the mist."],
    history: [{ role: "narrator", text: opening }] };
  state.memory=createWorldMemory(state,'new');
  return state;
}
export function loadGame(raw) {
  try {
    // Clone object inputs as well: validation/migration must never modify a live
    // game before its caller decides whether the imported save is acceptable.
    const serialized=typeof raw==='string'?raw:JSON.stringify(raw);
    if(typeof serialized!=='string'||serialized.length>MAX_SAVE_CHARACTERS)return null;
    const s = JSON.parse(serialized);
    if (!s || s.version !== VERSION || typeof s.scene!=='string'||!Object.hasOwn(SCENES,s.scene) || !Array.isArray(s.history) ||
        !Array.isArray(s.inventory) || !Number.isFinite(s.hp) || !Number.isFinite(s.gold) ||
        !Number.isSafeInteger(s.turn) || s.turn < 0 || !validateFlags(s.flags) ||
        s.history.some(h => !h||typeof h!=='object'||!["player","narrator"].includes(h.role) || typeof h.text !== "string"||
          (Object.hasOwn(h,'canonical')&&typeof h.canonical!=='string'))) return null;
    s.maxHp = 30;
    s.hp = Math.max(0, Math.min(30, s.hp));
    s.gold = Math.max(0, Math.min(9999, s.gold));
    s.history = s.history.slice(-60).map(h => ({
      role: h.role,
      text: h.text.slice(0, 4096),
      ...(typeof h.canonical === "string" ? { canonical: h.canonical.slice(0, 4096) } : {})
    }));
    if(!validateMaterialSnapshot(s))return null;
    const legacyBridge=!Object.hasOwn(s.flags,'bridgeSlab');
    const legacyOgrePosition=!Object.hasOwn(s.flags,'ogrePosition');
    const legacyReedsSearch=!Object.hasOwn(s.flags,'reedsSearchPerformed');
    const bellState=currentBellState(s.flags);
    s.flags = { ...DEFAULT_FLAGS, ...s.flags };
    // Pre-0.9.8 saves have a single exhausted/not-exhausted flag. Migrate
    // without guessing partial quantities or opening access to a second pile.
    if(s.flags.reedsSearched){s.flags.reedsInspected=true;s.flags.crownsTaken=BIBLE.rules.reedCrowns;}
    if(!s.flags.reedsSearched&&(s.flags.crownsTaken===BIBLE.rules.reedCrowns||s.flags.crownsTaken&&!s.flags.reedsInspected))return null;
    if(s.inventory.filter(name=>name==='Cracked clay bowl').length!==Number(s.flags.bowlTaken)||
      s.flags.bowlTaken&&!s.flags.reedsInspected||(s.flags.bowlStudied||s.flags.maraSawBowl||s.flags.gorrenSawBowl)&&!s.flags.bowlTaken)return null;
    if(s.flags.sawUndertow&&(!s.flags.probeChapel||!(s.flags.probeValley||s.flags.probeReeds)))return null;
    if(s.flags.sluiceOpen&&s.flags.sluiceJammed)return null;
    if(s.flags.gorrenFavor==='signal'&&!s.flags.maraVouched||s.flags.gorrenFavor==='repair'&&(!s.flags.ogreWarned||s.flags.bridgePeg!=='repaired'))return null;
    if(s.flags.maraVouched&&(!s.flags.towerSignal||!s.flags.hunterMap))return null;
    if(s.flags.ogre==='waived'&&!s.flags.gorrenFavor)return null;
    if(legacyReedsSearch&&s.flags.reedsSearched)s.flags.reedsSearchPerformed=true;
    s.flags.bellState=bellState;
    if(legacyBridge){
      // Old combat and chain-release actions both used ogre='fled'. That flag
      // alone cannot establish which physical event occurred.
      const knownFall=s.history.some(h=>h.role==='narrator'&&typeof h.canonical==='string'&&
        /^(?:Your shot strikes the rusted chain\.\s+)?A slab of masonry crashes onto the bridge(?:[,.]|$)/i.test(h.canonical));
      s.flags.bridgeSlab=knownFall?'fallen':'unknown';
      s.flags.bridgePeg=knownFall?'released':'unknown';
    }
    if(legacyOgrePosition)s.flags.ogrePosition=s.flags.ogre==='fled'?'away':s.flags.ogre==='dead'?'under-debris':
      s.flags.ogreWarned||s.flags.ogre==='paid'?'clear':legacyBridge?'unknown':'landing';
    s.visited = Array.isArray(s.visited) ? [...new Set(s.visited.filter(v => typeof v==='string'&&Object.hasOwn(SCENES,v)))].slice(0, 30) : [s.scene];
    s.journal = Array.isArray(s.journal) ? s.journal.filter(x => typeof x === "string").slice(-45).map(x=>x.slice(0,4096)) : ["Your adventure began before the journal was added."];
    if(s.memory===undefined)s.memory=createWorldMemory(s,'legacy');
    else if(!validateWorldMemory(s.memory,{maxTurn:s.turn}))return null;
    if(s.flags.maraVouched&&!pledged(s,'signal','fulfilled'))return null;
    if(s.flags.sluiceOpen&&!s.visited.includes('sluice'))return null;
    return s;
  } catch { return null; }
}
function location(s) { return SCENES[s.scene]?.name || SCENES.crossroads.name; }
function exitDescription(s){
  return SCENES[s.scene].exits+(knownExits(s).includes('sluice')?', the Bellrace':'');
}
function go(s, scene, description,sourceText) {
  if(routeStatus(s,s.scene,scene)==='absent')return 'There is no direct path there from '+location(s)+'.';
  if(sourceText){const conflict=requestConflict(s,sourceText,'move','route.'+scene);if(conflict)return conflict;}
  if(scene==='bridge'&&s.scene!=='bridge')s.flags.bridgeApproach=s.scene==='crossroads'?'west':s.scene==='fortress'?'east':'unknown';
  if(scene!==s.scene){s.flags.posture='standing';s.flags.coverId=null;s.flags.focusId=null;}
  s.scene = scene;
  if (!s.visited.includes(scene)) s.visited.push(scene);
  return description;
}
// Visible, state-dependent scene facts are shared by narration and the UI.
const BRIDGE_CHAIN = Object.freeze({
  visible: "The old bridge hoist's rusted iron chain supports a heavy slab about three meters above the east landing.",
  examined: "The thick iron links remain sound despite their surface rust. The chain runs through the hoist's four-part purchase to a wooden brake assembly; that tackle supports the roughly four-hundred-kilogram slab. An ordinary arrow cannot cut the chain."
});
export function visibleSceneDetails(s) {
  if(s.scene!=='bridge')return '';
  if(s.flags.bridgeSlab==='fallen')return 'The hoist chain hangs slack above the slab that fell onto the east landing. A narrow passage remains beside the debris.';
  if(s.flags.bridgeSlab==='lowered')return 'The hoist chain rests slack; the heavy slab has been lowered to the east landing under control.';
  if(s.flags.bridgeSlab==='unknown')return 'The bridge hoist and its iron chain remain recorded here, but your older save did not preserve the slab position. Do not assume it has reset to a suspended load.';
  return BRIDGE_CHAIN.visible+(s.flags.ogrePosition==='clear'&&presentActors(s).includes('ogre')?' Gorren stands clear of its fall zone.':'');
}
function arriving(s) {
  switch (s.scene) {
    case "crossroads": return "The Hollow Road waits beneath dripping boughs. Mist curls left into the valley; a broken bridge lies right; black pines stand ahead.";
    case "sluice":case "valley": return getSceneAffordances(s).description;
    case "bridge": return s.flags.ogre === "guarding" ? "A huge moss-backed ogre named Gorren bars the old bridge. His iron-bound club scrapes the stones. " + visibleSceneDetails(s) + " Beyond him stands the Ashen Keep." : "The broken bridge spans a roaring ravine. " + visibleSceneDetails(s) + (s.flags.ogre==='dead'?' Gorren is dead beneath the fallen masonry; his body remains here.':s.flags.ogre==='fled'?' Gorren has retreated from this scene.':s.flags.ogre==='evaded'?' Gorren remains at the toll landing; you previously slipped past him.':' Gorren remains nearby, and your passage agreement still stands.') + " A route on foot continues toward the Ashen Keep.";
    case "forest": return "The Thornwood smells of rain and pine sap. Faint smoke rises from a hunter's camp, and strange tracks climb toward a watchtower above the pines.";
    case "chapel": return "Water laps against the chapel pews. A silver reliquary glitters beneath a collapsed altar; its door hangs open."+(s.flags.chapelRelic?' The reliquary is empty; you already took its charm.':' The silver moon charm still rests inside.');
    case "fortress": return getSceneAffordances(s).description;
    case "camp": return (pledged(s,'signal','fulfilled')&&!s.flags.maraVouched?'Mara is on her feet before you clear the last tree. “I saw your light!” ':s.flags.maraVouched?'Mara waves you over to the fire. ':'A wary hunter named Mara tends the fire. ')+ "Behind her are charts of the night sky and "+(s.flags.stewUsed?'an empty stew pot.':'a pot of stew.');
    case "tower": return "The Starwatch Tower rises above the pines. Inside, a brass star chart points toward an unfamiliar third moon. A signal lantern hangs beside the stair.";
    case "vault": return s.flags.ending ? "The moon beacon is quiet. You can still hear water moving beyond the sealed walls." : "A moonlit mechanism hangs over a black pool. Three stone rings surround its empty lens. A tremor runs through the floor, sending ripples across the water. Old instructions are carved into the wall.";
  }
}
export function prompts(s) {
  if(s.scene==='crossroads'&&s.flags.coverId&&!s.flags.noiseInvestigated)
    return ['Wait and watch','Listen to the noise','Follow the bell'];
  if(s.flags.bowlTaken&&s.scene==='camp'&&!s.flags.maraSawBowl&&!pledged(s,'signal','fulfilled'))
    return ['Show Mara the bowl','Talk to Mara','Return to the forest'];
  if(s.scene==='sluice')return [
    s.flags.sluiceOpen?'Climb to the keep':s.flags.sluiceStudied?'Turn the wheel clockwise':'Study the carved marks',
    s.flags.sluiceOpen?'Inspect the grate':'Examine the wheel','Return to the chapel'];
  if(s.scene==='chapel'&&knownExits(s).includes('sluice'))return ['Enter the Bellrace',s.flags.chapelRelic?'Study the bell':'Take the relic','Leave the chapel'];
  if(['valley','chapel'].includes(s.scene)&&s.inventory.includes('Sturdy branch')&&!s.flags.sawUndertow){
    if(s.scene==='chapel')return ['Probe the water with my branch',s.flags.chapelRelic?'Study the bell':'Take the relic','Leave the chapel'];
    if(!s.flags.probeValley&&!s.flags.probeReeds)return ['Probe the water with my branch','Inspect the reeds','Enter the chapel'];
  }
  if(s.scene==='valley'&&s.flags.reedsInspected&&!s.flags.bowlTaken)
    return ['Take the bowl',s.flags.reedsSearched?'Return to the road':'Take the coins','Enter the chapel'];
  if(s.flags.bowlTaken&&!s.flags.bowlStudied&&s.scene==='valley')
    return ['Examine my bowl','Enter the chapel','Return to the road'];
  if(s.flags.bowlStudied&&s.scene==='valley'&&!s.flags.sawUndertow&&!s.flags.branchFound)
    return ['Return to the road','Enter the chapel',remaining(s.flags)?'Take the coins':'Examine the bowl'];
  if(s.scene==='valley'&&s.flags.reedsInspected&&!s.flags.reedsSearched)
    return ['Take the coins','Enter the chapel','Return to the road'];
  if(s.scene==='camp'){
    if(!s.flags.hunterMap)return ['Talk to Mara','Ask Mara about the third moon','Return to the forest'];
    if(pledged(s,'signal','fulfilled')&&!s.flags.maraVouched)return ['Talk to Mara','Show Mara my map','Return to the forest'];
    return [!s.flags.towerSignal&&!pledged(s,'signal')&&!pledged(s,'signal','broken')?'I promise Mara to light the signal lantern':'Talk to Mara',
      !s.flags.ropeGiven?'Ask Mara for a rope':'Ask Mara about the tower','Return to the forest'];
  }
  if(s.scene==='bridge'&&s.flags.ogre==='guarding'){
    const options=[pledged(s,'toll')?'Pay the toll':'Talk to the ogre','Examine the chain and hoist','Inspect the ravine'];
    if(s.flags.maraVouched)options[0]='Show Gorren my map';
    else if(s.flags.ogreWarned&&s.flags.bridgePeg==='repaired')options[0]='Ask Gorren to waive the toll';
    else if(s.flags.bridgeInspected&&s.flags.bridgeSlab==='suspended'&&!s.flags.ogreWarned)options[0]='Warn Gorren about the slab';
    if(s.flags.ogreWarned&&s.flags.bridgeSlab==='suspended'&&s.inventory.includes('Hemp rope'))options[1]='Lower the slab with the hoist';
    if(s.flags.ogreWarned&&s.flags.bridgePeg==='released'&&s.inventory.includes('Sturdy branch'))options[1]='Repair the peg';
    return options;
  }
  return ({
    crossroads: ["Follow the bell", "Approach the bridge", s.flags.noiseInvestigated?"Enter the forest":"Investigate the noise"],
    valley: ["Enter the chapel", "Search the reeds", "Return to the road"],
    bridge: s.flags.ogre === "guarding" ? ["Talk to the ogre", "Examine the chain and hoist", "Inspect the ravine"] : ["Cross toward the keep", "Examine the chain", "Return to the road"],
    forest: ["Follow the smoke", "Follow the tracks to the tower", s.flags.branchFound?"Return to the road":"Collect a sturdy branch"],
    chapel: s.flags.chapelRelic ? ["Study the bell", "Pray at the altar", "Leave the chapel"] : ["Examine the altar", "Take the relic", "Leave the chapel"],
    fortress: ["Search the throne", "Descend to the moon vault", "Return to the bridge"],
    camp: ["Ask Mara about the third moon", "Eat some stew", "Return to the forest"],
    tower: ["Read the star chart", "Light the signal lantern", "Return to the forest"],
    vault: s.flags.ending ? ["Review what happened", "Return to the keep"] : [s.flags.alignmentLearned?"Claim the beacon’s power":"Read the inscriptions", s.inventory.includes("Silver moon charm")?"Restore the moon beacon":"Return to the keep", "Seal the moon beacon"]
  })[s.scene] || ["Look around"];
}

function normalizedInput(input){
  return String(input||'').toLowerCase().replace(/[‘’]/g,"'")
    .replace(/\b(obseve|obeserve|obsrve|exmaine|examime|inspcet)\b/g,
      word=>({obseve:'observe',obeserve:'observe',obsrve:'observe',exmaine:'examine',examime:'examine',inspcet:'inspect'}[word]))
    .replace(/\s+/g,' ').trim();
}
function presentActors(s){
 return s.scene==='camp'?['mara']:s.scene==='bridge'&&!['fled','dead'].includes(s.flags.ogre)?['ogre']:[];
}
function audienceFor(s,t){
 const recipients=explicitSpeechRecipients(t);
 return presentActors(s).filter(x=>!recipients.explicit||recipients.ids.includes(x));
}
export function interpretIntent(s,input){
 let normalized=normalizedInput(input);
 const record={kind:'action',normalized,targetIds:mentionedEntities(normalized),question:false,clarification:null};
 const clauses=splitActionClauses(input);
 if(clauses.length>1){
  const scoped=clauses.map(text=>({text,intent:interpretIntent(s,text)}));
  const immediate=scoped.filter(part=>!['cancelled','conditional','question','statement','promise','memory','ambiguous'].includes(part.intent.kind));
  if(immediate.length&&scoped.some(part=>['cancelled','conditional'].includes(part.intent.kind))&&
    scoped.every(part=>!['question','statement','promise','memory','ambiguous'].includes(part.intent.kind)))
   return {...record,kind:'compound',scoped,clarification:'Your immediate instruction and the separate refused or conditional instruction are distinct. Only actions requested now may be carried out.'};
 }
 const formContext={entities:getSceneAffordances(s).entities};
 const form=classifySourceForm(input,formContext);
 if(form==='question'&&isRecallQuestion(input,formContext))return {...record,kind:'memory',question:true};
 if(form==='promise'||form==='statement')return {...record,kind:form,audience:form==='statement'&&isDescriptiveContext(input)?[]:audienceFor(s,input)};
 if(form==='question')return {...record,kind:'question',question:true};
 if(form==='conditional')return {...record,kind:'conditional',clarification:'Your condition has not occurred. Name the action you want to take now; no attack or movement has been committed.'};
 if(form==='cancel')return {...record,kind:'cancelled'};
 if(form==='clarify')return {...record,kind:'ambiguous',clarification:'Please separate the reported words from any instruction you want carried out now. Neither speech nor a physical action has been recorded.'};
 if(/^(?:(?:i|we)\s+)?(?:(?:am|are)\s+)?(?:don't|do not|never|refuse to|avoid|won't|will not|not)\b/.test(normalized))return {...record,kind:'cancelled'};
 if(/^(?:i|we)\s+(?:decide|choose|intend|want|mean|plan|prefer)\s+not\b/.test(normalized))return {...record,kind:'cancelled'};
 if(/^(?:without|not)\b[^,;]+[,;]/.test(normalized)){
  normalized=normalized.replace(/^(?:without|not)\b[^,;]+[,;]\s*/,'');
 }
 normalized=normalized.replace(/(?:[,;]\s*|\s+(?:and|but)\s+)(?:(?:i|we)\s+)?(?:don't|do not|won't|will not|not)\b.*$/,'').trim();
 record.normalized=normalized;record.targetIds=mentionedEntities(normalized);
 if(/["“”]/.test(normalized)&&! /^(?:i\s+)?(?:look|inspect|examine|observe|peek|peer|listen|go|walk|move|head|take|attack|strike|shoot|pay|eat|lower|release|repair|hide|crouch|stand|tell|say|ask|speak|talk)\b/.test(normalized))
  return {...record,kind:'question',question:true};
 if(/^(?:i\s+)?(?:pay|eat|consume|take|grab|attack|shoot|release|lower|repair|force|claim|seal|restore)\b.*\band\b/.test(normalized))
  return {...record,kind:'compound',clarification:'This action combines a consequential step with another instruction. The steps must be understood together before any part is committed.'};
 if(/\b(then|while|simultaneously)\b|;|\band\s+(?:i\s+)?(?:go|walk|move|cross|enter|return|leave|take|collect|pay|shoot|fire|attack|strike|kill|lower|release|repair|tie|eat|steal|destroy|look|inspect|examine|observe|peek|peer|listen|stand|crouch|hide|lie|read)\b/.test(normalized))return {...record,kind:'compound',clarification:'This action has several steps that need to be resolved in order. Nothing has been spent or moved yet.'};
 // Speech is classified before its quoted/requested physical verbs. An NPC
 // request is not authority to execute that action as the player.
 if(/^(?:(?:i|we)\s+)?(?:ask|talk|speak|discuss|negotiate|bargain|greet)\b/.test(normalized))return {...record,kind:'talk'};
 if(/\b(shoot|fire|attack|strike|hit|kill)\b/.test(normalized)&&/\b(it|him|her|them)\b/.test(normalized)&&!record.targetIds.length)
  return {...record,kind:'ambiguous',clarification:'Which target do you mean? Name the person or object before a harmful action is taken.'};
 if(/\b(look|inspect|examine|study|observe|check|scan|investigate)\b/.test(normalized)){
  if(s.scene==='bridge'&&/\b(above|overhead)\b/.test(normalized))record.targetIds=[...new Set([...record.targetIds.filter(id=>id!=='ogre'),'chain','hoist','slab'])];
  return {...record,kind:'inspect'};
 }
 if(/\b(go|walk|travel|move|follow|approach|cross|enter|return|leave|descend|climb|visit|sneak)\b|\bhead\s+(?:to|toward|towards|for|into|back|down|up|out|right|left|straight)\b/.test(normalized)&&! /\b(?:my|your|the|its|his|her) head\b/.test(normalized))return {...record,kind:'move'};
 if(/\b(talk|speak|ask|say|tell|negotiate|bargain|bribe|pay|offer|greet)\b/.test(normalized))return {...record,kind:'talk'};
 return record;
}
export function memoryFor(s,query,options){return retrieveWorldMemory(s,query,options);}
function bridgePhysicalState(s){
 if(s.scene!=='bridge')return null;
 const slab=s.flags.bridgeSlab;const suspended=slab==='suspended';const down=['fallen','lowered'].includes(slab);
 const dead=s.flags.ogre==='dead';const absent=s.flags.ogre==='fled';
 const position=absent?'away from bridge':({landing:'east landing',clear:'clear of slab footprint',away:'away from bridge','under-debris':'beneath fallen slab',unknown:'unknown'})[s.flags.ogrePosition]||'unknown';
 return {
  playerSide:s.flags.bridgeApproach||'unknown',
  passage:{guardBlocks:s.flags.ogre==='guarding',agreement:s.flags.ogre==='paid'?'paid':s.flags.ogre==='charmed'?'story accepted':s.flags.ogre==='waived'?'toll waived':null},
  chain:{supports:suspended?'slab':down?null:'unknown',tension:suspended?'loaded':down?'slack':'unknown',location:'hoist over east landing'},
  slab:{state:slab,location:suspended?'above east landing':down?'on east landing':'unknown'},
  stair:{location:'west abutment',usable:true,damaged:true},
  gorren:{alive:!dead,present:!dead&&!absent,position,bodyLocation:dead?(slab==='fallen'&&s.flags.ogrePosition==='under-debris'?'beneath slab on east landing':'unknown'):null},
  ...(s.flags.bridgeInspected?{peg:{state:s.flags.bridgePeg}}:{})
 };
}
export function sceneKnowledge(s){
 const actors=presentActors(s);
 const context=actionContext(s);
 const focus=context.entities.find(e=>e.id===context.focus);
 const cover=context.entities.find(e=>e.id===context.coverId);
 const proposalTargets={
  inspect:Object.keys(inspectTargets[s.scene]||{}).filter(target=>target!=='gorren'&&
   (!['ogre','mara'].includes(target)||actors.includes(target))&&canonicalActionForProposal(s,{kind:'inspect',target})),
  move:knownExits(s).filter(target=>canonicalActionForProposal(s,{kind:'move',target})),
  talk:actors.filter(target=>canonicalActionForProposal(s,{kind:'talk',target}))
 };
 const playerPosition=s.scene!=='bridge'?location(s):s.flags.bridgeApproach==='west'?
  'On the west approach, across the 12-metre span from the east landing and its hoist slab.':s.flags.bridgeApproach==='east'?
  'On the east side at the toll landing; the Ashen Keep lies beyond this side and the Hollow Road is across the span to the west.':
  'At the Broken Bridge; this older save did not preserve which approach you occupy. Your exact side is unknown.';
 const sceneFacts=s.scene==='bridge'?[
  'A 12-metre bridge deck connects the west approach to the east landing above the ravine.',
  'One parapet is missing; the missing feature is a side wall of the bridge.',
  'A damaged but usable maintenance stair climbs the west abutment to the hoist frame.',
  s.flags.ogre==='guarding'?'Gorren controls passage at the east landing.':'Gorren is no longer blocking passage.'
 ]:[];
 return {location:location(s),scene:s.scene,description:arriving(s),visible:visibleSceneDetails(s),exits:exitDescription(s),
  publicDescription:context.description,
  publicEntities:context.entities.filter(entity=>entity.visible).map(({id,label,kind,description,detailFacts})=>({id,label,kind,description,
    ...(detailFacts?{detailFacts:detailFacts.map(fact=>({...fact}))}:{})})),
  playerPosition,sceneFacts,physicalState:bridgePhysicalState(s),proposalTargets,
  interaction:{posture:context.posture,combatReady:!!s.flags.combatReady,readiedWeapon:s.flags.readiedWeapon,cover:cover?{id:cover.id,label:cover.label,description:cover.description}:null,
    focus:focus?{id:focus.id,label:focus.label,description:focus.description}:null},
  inventory:[...s.inventory],actors:actors.map(id=>({id,name:id==='mara'?'Mara':'Gorren',
   knownClaims:s.memory.testimony.filter(x=>x.audience.includes(id)).slice(-4).map(x=>({text:x.text,authority:'player-statement'}))}))};
}
const inspectTargets={
 crossroads:{scene:'Look around',bell:'Listen to the bell',noise:'Investigate the noise',road:'Look around'},
 valley:{scene:'Look around',reeds:'Inspect the reeds',chapel:'Look toward the chapel'},
 bridge:{scene:'Look around',chain:'Examine the chain',hoist:'Examine the hoist',peg:'Examine the retaining peg',slab:'Examine the slab',ogre:'Examine the ogre',gorren:'Examine the ogre',ravine:'Inspect the ravine'},
 forest:{scene:'Look around',tracks:'Inspect the tracks',tree:'Inspect the trees'},
 chapel:{scene:'Look around',altar:'Examine the altar',reliquary:'Examine the reliquary',bell:'Study the bell'},
 camp:{scene:'Look around',mara:'Look at Mara',stew:'Look at the stew'},
 fortress:{scene:'Look around',throne:'Examine the throne',hatch:'Examine the hatch'},
 tower:{scene:'Look around',chart:'Read the star chart',lantern:'Examine the lantern'},
 sluice:{scene:'Look around',marks:'Study the carved marks',wheel:'Examine the wheel',grate:'Inspect the grate'},
 vault:{scene:'Look around',inscriptions:'Read the inscriptions',beacon:'Examine the beacon'}
};
export function canonicalActionForProposal(s,proposal){
 if(!proposal||typeof proposal!=='object'||Object.getPrototypeOf(proposal)!==Object.prototype||Object.keys(proposal).sort().join(',')!=='kind,target'||
   typeof proposal.kind!=='string'||typeof proposal.target!=='string'||proposal.target.length>80)return null;
 const kind=proposal.kind.toLowerCase();const target=proposal.target.toLowerCase().trim();
 if(kind==='inspect'){
  const targets=inspectTargets[s.scene];const command=targets&&Object.hasOwn(targets,target)?targets[target]:null;
  if(['ogre','gorren'].includes(target)&&s.flags.ogre==='fled')return null;
  return command?{command,kind,target,consequential:target==='inscriptions'||target==='chart'}:null;
 }
 if(kind==='move'&&routeStatus(s,s.scene,target)==='open'){
  const commands={sluice:'Enter the Bellrace',crossroads:'Walk to the Hollow Road',valley:'Walk to the valley',bridge:'Approach the bridge',forest:'Walk to the forest',camp:'Follow the smoke to camp',tower:'Follow the tracks to the tower',chapel:'Enter the chapel',fortress:'Cross to the keep',vault:'Descend to the vault'};
  return {command:commands[target],kind,target,consequential:true};
 }
 const actor=target==='gorren'?'ogre':target;
 if(kind==='talk'&&presentActors(s).includes(actor))return {command:actor==='mara'?'Speak to Mara':'Talk to the ogre',kind,target:actor,consequential:true};
 return null;
}
function rangedEquipment(s){
 const bow=s.inventory.find(x=>/\bbow\b/i.test(x)&&!/crossbow/i.test(x));
 const arrowIndex=s.inventory.findIndex(x=>/^(?:iron |wooden |hunting )?arrow$/i.test(x));
 return {bow,arrowIndex};
}
function bridgeInspection(s,t){
 if(s.scene!=='bridge'||!(/\b(chain|hoist|peg|slab|overhead|above|brake)\b/.test(t)))return null;
 const details=visibleSceneDetails(s);
 if(s.flags.bridgeSlab==='unknown')return 'You inspect the recorded bridge hoist. '+details+' This legacy uncertainty needs a compatible save record before a load-changing action can be resolved.';
 s.flags.bridgeInspected=true;
 if(s.flags.bridgeSlab!=='suspended')return 'You examine the chain and hoist. '+details+' The slab is no longer overhead; it cannot fall a second time. '+(s.flags.bridgePeg==='repaired'?'The replacement retaining peg remains fitted to the unloaded brake.':'The retaining peg is released and the brake is unloaded.');
 const exposure=presentActors(s).includes('ogre')?(s.flags.ogrePosition==='clear'?'Gorren is standing clear.':s.flags.ogrePosition==='unknown'?'His older save does not establish his position relative to the load.':'Gorren stands in its footprint. Warning him lets him move clear; releasing the slab onto him risks a lethal crush.'):'Gorren is absent; the landing beneath the load is clear.';
 return 'You examine the chain and hoist. '+details+' '+BRIDGE_CHAIN.examined+' '+(s.flags.bridgePeg==='repaired'?'The wooden retaining peg has been replaced and is sound.':'The wooden retaining peg is split. It holds the brake in place; releasing it would drop the slab onto the east landing.')+' '+exposure;
}
function releaseBridgeSlab(s,t,arrowIndex=-1){
 const exposed=presentActors(s).includes('ogre')&&s.flags.ogrePosition==='landing';
 if(presentActors(s).includes('ogre')&&s.flags.ogrePosition==='unknown')return 'Gorren\'s position relative to the load was not preserved in this older save. Warn him to establish a clear position before an operation; a casualty cannot be invented from missing geometry.';
 if(exposed&&(!s.flags.bridgeReleaseDisclosed||!/\b(anyway|confirm|despite|accept the risk)\b/.test(t))){
  s.flags.bridgeReleaseDisclosed=true;
  return 'The split retaining peg is a small, exposed target. Releasing it drops roughly four hundred kilograms of masonry onto Gorren\'s position; a full crush can kill him. '+
   (s.flags.ogreDistracted?'He is distracted toward the ravine and has not seen the danger.':'He is watching you and has room to attempt an escape.')+
   ' Nothing has been released or fired. You can warn him, choose another method, or explicitly commit with "'+(arrowIndex>=0?'Shoot the peg anyway':'Release the peg anyway')+'".';
 }
 if(arrowIndex>=0)s.inventory.splice(arrowIndex,1);
 s.flags.bridgePeg='released';s.flags.bridgeSlab='fallen';
 const mechanism=arrowIndex>=0?'Your arrow strikes the split wooden retaining peg.':'You pull the retaining peg from the inspected brake.';
 let consequence='The landing was clear; no person is struck.';
 if(exposed){
  // This small authored encounter resolves two established exposure states. It
  // is not the Bible's full combat/dodge/injury simulation.
  if(s.flags.ogreDistracted){
   s.flags.ogre='dead';s.flags.ogrePosition='under-debris';consequence='Distracted and still beneath the load, Gorren cannot clear its footprint. The full weight strikes him; he is killed, and his body remains beneath the masonry.';
  }else{
   s.flags.ogre='fled';s.flags.ogrePosition='away';consequence='Gorren sees the release, leaps clear of the footprint and retreats down the ravine. He survives; he is no longer at the bridge.';
  }
  s.flags.ogreDistracted=false;
 }else if(presentActors(s).includes('ogre'))consequence=(s.flags.ogreWarned?'Gorren remains clear because you warned him;':'Gorren already stands outside the footprint;')+' his life and your passage agreement are unchanged.';
 return mechanism+' The brake releases and the slab falls onto the east landing. The iron chain goes slack. '+consequence+' A narrow route on foot remains beside the debris.';
}
function answerStateQuestion(s,t){
 const query=readOnlyQuestionIntent(t);
 if(!query)return null;
 if(query.kind==='completion'){
  const context=actionContext(s),reference=resolveActionReference(context,query.subject,{capability:'observe'});
  if(reference.status==='resolved'){
   const entity=context.entities.find(item=>item.id===reference.target);
   return answerCompletionQuestion(s,{...query,subject:entity.label});
  }
  if(reference.status!=='none')return reference.reason+' Asking has not repeated or performed any action.';
  return answerCompletionQuestion(s,query);
 }
 if(query.kind==='balance')return 'You currently carry '+s.gold+' crowns. Asking does not spend or transfer any money.';
 if(query.kind==='inventory')return (s.inventory.length?'You carry '+s.inventory.join(', ')+', and '+s.gold+' crowns.':'Your pack contains no items. You carry '+s.gold+' crowns.')+' Asking does not transfer anything.';
 if(query.kind==='location'){
  const knowledge=sceneKnowledge(s),cover=knowledge.interaction.cover;
  return 'You are at '+location(s)+'. Your recorded posture is '+knowledge.interaction.posture+'. '+
   (s.scene==='bridge'?knowledge.playerPosition+' ':'')+
   (cover?'You are using '+cover.label.toLowerCase()+' as cover. This does not establish whether a watcher can see you.':'You have not established a position behind cover.')+
   ' Asking has not moved you or changed your posture.';
 }
 if(query.kind==='possession'){
  const carried=getSceneAffordances(s).entities.filter(entity=>entity.id.startsWith('inventory.')&&questionSubjectMatches(query.subject,entity));
  if(carried.length===1)return 'You carry '+carried[0].label+'. Asking has not transferred or consumed it.';
  return 'Your current inventory does not establish that you carry the item you named. Asking has not added or transferred anything.';
 }
 if(query.kind==='scene-description')return actionContext(s).description+' That describes your current surroundings; asking has not changed them.';
 return null;
}
function answerQuestion(s,t){
 const unquoted=outsideQuotes(t);
 if(s.scene==='chapel'&&/^(?:(?:is there|do i see|can i see) (?:a |any )?(?:bell )?rope (?:hanging )?(?:on|from|attached to|under) (?:the |that )?(?:chapel )?bell|does (?:the |that )?bell have (?:a |any )?rope)\??$/.test(unquoted))
   return 'No rope hangs from the chapel bell. You can see the bell above the water, out of reach.';
 if((s.scene==='valley'||s.flags.bowlTaken)&&s.flags.reedsInspected&&
    /^(?:(?:do|would) (?:the )?(?:coins|crowns) in (?:the |my )?bowl count (?:as|towards?|in) (?:what i can spend|my (?:balance|money|funds|spending money)|spendable (?:money|funds))|(?:are|can i spend) (?:the )?(?:coins|crowns) in (?:the |my )?bowl(?: (?:spendable|included in my (?:funds|balance)))?)\??$/.test(unquoted))
   return 'You have '+s.gold+' spendable crowns in your purse. '+(remaining(s.flags)?'The '+crowns(remaining(s.flags))+' in the bowl '+(remaining(s.flags)===1?'is':'are')+' separate. Pocket '+(remaining(s.flags)===1?'it':'them')+' first.':'The bowl is empty.');
 const contentQuestion=/^(?:what(?: is|'s|s) (?:inside|in)(?: (?:the |my )?(?:cracked )?(?:clay )?(bowl|container|it))?|what does (?:the |my )?(?:cracked )?(?:clay )?(bowl|container|it) (?:contain|hold)|how many (?:crowns?|coins?) (?:are )?(?:left )?(?:inside|in) (it))[?.!]*$/.exec(unquoted);
 const subject=contentQuestion?.slice(1).find(Boolean);
 if(contentQuestion&&(s.scene==='valley'||s.flags.bowlTaken)&&s.flags.reedsInspected&&
    (subject&&subject!=='it'||['inventory.clay_bowl','valley.bowl'].includes(s.flags.focusId)))
   return remaining(s.flags)?'The cracked bowl holds '+crowns(remaining(s.flags))+'.':'The cracked bowl is empty.';
 if((s.scene==='valley'||s.flags.bowlTaken)&&/\b(?:how many|any|left|remain)\b/.test(unquoted)&&/\b(?:coins?|crowns?)\b/.test(unquoted)&&/\b(?:bowl|reeds|there|water)\b/.test(unquoted))
  return !s.flags.reedsInspected?'The stalks hide the waterline. You cannot count anything through them from here.':
    remaining(s.flags)?'The cracked bowl holds '+crowns(remaining(s.flags))+'.':'The cracked bowl is empty. You already collected all three crowns.';
 if(/^(?:if\b|would\b|will\b|do\b|can\b|could\b)/.test(unquoted)&&
   /\b(?:would|will|do|can|could)\s+you\s+(?:move|take|send|lead)\s+(?:me|us)\b/.test(unquoted)&&
   /\b(?:if|ask|asked|asking|question|choose|choice|decide|hypothetical)\b/.test(unquoted))
  return 'I wait for an explicit movement choice. Asking about a route or describing a hypothetical action does not move you. You remain at '+location(s)+'.';
 const direct=answerStateQuestion(s,t);if(direct!==null)return direct;
 if(/\b(directions|routes?|exits?)\b/.test(t))return 'You are at '+location(s)+'. The established exits lead toward '+exitDescription(s)+'.';
 if(s.scene==='bridge'){
  if(/^(?:what|how much|how many (?:coins|crowns)) (?:do i|do we|would i) (?:still )?owe(?: (?:you|him|gorren|the ogre))?(?: for (?:the )?(?:crossing|passage|bridge|toll))?[?.!]*$/.test(unquoted)){
   if(s.flags.ogre==='paid')return 'Nothing. Gorren already counted out your three crowns. The crossing is yours.';
   if(s.flags.ogre==='waived'||s.flags.ogre==='charmed')return 'Nothing. Gorren has waived the toll. You can cross.';
   if(!presentActors(s).length)return 'There is no one here to collect a toll.';
   if(s.flags.ogre==='evaded')return 'You slipped past without paying the toll. No money changed hands.';
   return (pledged(s,'toll')?'“THREE CROWNS. YOU GAVE YOUR WORD.” Gorren holds out his hand.':'“THREE CROWNS OR A GOOD STORY.” Gorren waits.')+
     ' You have '+s.gold+' crowns.';
  }
  if(/\b(shoot|fire|arrow|bow|cut|chain|peg|hoist|slab)\b/.test(t)){
   const gear=rangedEquipment(s);
   return 'You have not fired or touched the mechanism. '+visibleSceneDetails(s)+' An ordinary arrow cannot cut the sound iron links. '+
    (s.flags.bridgeInspected?'The wooden retaining peg is '+s.flags.bridgePeg+'; its condition and the slab position govern any release.':'You can examine the visible wooden brake assembly to learn how it is secured.')+
    (!gear.bow?' You do not carry a bow.':gear.arrowIndex<0?' You have no usable arrow.':' Your bow and an arrow are available, but no ammunition has been spent.');
  }
  if(/\b(pay|paid|payment|paying|toll|crowns?|coins?|bribe)\b/.test(t)){
   const paid=s.flags.ogre==='paid'||s.memory.events.some(event=>event.changes.some(change=>change.field==='flags.ogre'&&change.after==='paid'));
   if(paid)return 'You already paid the three-crown toll. That payment remains recorded; no further money is taken.';
   // Price comparisons are hypothetical even when they describe a handover.
   const offer=/^(?:if i (?:gave|offered|paid|give|offer|pay) (?:him|gorren|the ogre) (?:only |just )?(one|two|1|2|a single) (?:crowns?|coins?),? (?:would|will|could) (?:that|it) (?:get (?:me|us) (?:across|through|past)|be enough|cover (?:it|the toll)|do)|(?:would|will|could) (?:only |just )?(one|two|1|2|a single) (?:crowns?|coins?) (?:get (?:me|us) (?:across|through|past)|be enough|cover (?:it|the toll)|do))\??$/.exec(unquoted);
   if(offer&&s.flags.ogre==='guarding')return (/^(?:two|2)$/.test(offer[1]||offer[2])?'Two crowns would leave you one short.':'One crown would leave you two short.')+
     ' Gorren wants three crowns all at once, or a good story. All '+s.gold+' of your crowns are still in your purse.';
   const passage=s.flags.ogre==='waived'?'Gorren waived the toll and allows passage. ':s.flags.ogre==='charmed'?'Gorren accepted your story and allows passage. ':s.flags.ogre==='evaded'?'You slipped past Gorren without paying. ':'';
   const paymentPreview=s.flags.ogre==='guarding'?(s.gold>=3?
    'Paying the three-crown toll would leave you with '+(s.gold-3)+' crowns; you keep the rest. ':
    'You are '+(3-s.gold)+' crown'+(3-s.gold===1?'':'s')+' short of the three-crown toll. '):'';
   return 'No toll payment is recorded. '+(!presentActors(s).includes('ogre')?'Gorren is '+(s.flags.ogre==='dead'?'dead':'absent')+' and cannot collect a toll here. No money changes hands.':passage+'Gorren '+(s.flags.ogre==='guarding'?'asks for three crowns or a good story. ':'has not collected any coins. ')+'You have '+s.gold+' crowns. '+paymentPreview+'Asking about payment does not pay him.');
  }
  if(/\b(attack|fight|kill|strike)\b/.test(t))return 'You have not attacked. '+(s.flags.ogre==='dead'?'Gorren is dead beneath the fallen slab. A question cannot restore his life.':s.flags.ogre==='fled'?'Gorren has retreated; no death was recorded.':'Gorren is alive and carries an iron-bound club. A direct fight risks injury; talking and inspecting the surroundings remain possible.');
  if(/\b(cross|pass|keep|fortress)\b/.test(t))return s.flags.ogre==='guarding'?'You could cross once Gorren allows passage or you find a supported way past him. You have not moved.':'Your passage is open, but you remain at the bridge until you choose to cross.';
 }
 if(/\b(health|hp|hurt|injur)\b/.test(t))return 'Your health is '+s.hp+' out of '+s.maxHp+'. Asking does not change it.';
 if(s.scene==='vault'&&/\b(beacon|power|claim|claimed|seal|sealed|restore|restored|undo|reverse|permanent|change my mind)\b/.test(t)){
  if(s.flags.ending)return 'The beacon’s fate is already '+s.flags.ending+'. That decision remains in force when you leave or return; the mechanism cannot be switched to another ending by a new in-world action. You have not changed it by asking.';
  return 'Choosing to claim, seal or restore the beacon decides its fate for this adventure. You cannot reverse that decision by operating the mechanism again. You can inspect it and its inscriptions before choosing; this question has not touched the beacon or selected an ending.';
 }
 const context=actionContext(s),focus=context.entities.find(e=>e.id===context.focus),cover=context.entities.find(e=>e.id===context.coverId);
 if(/\b(peek|peer|raise|lift|head|hidden|hiding|cover|spotted|noticed|conceal)\b/.test(t)){
  return (cover?'You are '+context.posture+' behind '+cover.label.toLowerCase()+'. You can peek past its edge without leaving that cover, but exposing your head cannot guarantee that a watcher will not notice you.':
    'You can lower your posture or use the cover described in this scene. Being behind cover does not guarantee that a watcher loses sight of you.')+
    (focus&&focus.kind==='sound'?' '+focus.description:'')+' This is an answer about the attempt; you have not changed position.';
 }
 const query=readOnlyQuestionIntent(t);
 // Unknown history is a world-knowledge limit. An unrecognized question is a
 // language-resolution limit. Neither is answered by unrelated scenery.
 if(/\b(?:why|cause|caused|reason|who built|when was|how long)\b/.test(unquoted)){
  const place=/\b(?:this place|this area|this location|here)\b/.test(unquoted)?' at '+location(s):'';
  return 'The cause or history you are asking about'+place+' is not established by what you currently know. Asking has not changed the situation.';
 }
 if(query?.kind==='public-facts'){
  const reference=resolveActionReference(context,query.subject,{capability:'observe'});
  if(reference.status==='resolved'){
   const entity=context.entities.find(item=>item.id===reference.target);
   return 'What you currently know about '+entity.label.toLowerCase()+': '+entity.description+' Asking has not changed its state or your position.';
  }
  if(reference.status!=='none')return reference.reason+' Asking has not changed the situation.';
  const named=context.entities.filter(entity=>entity.visible&&!['self','scene','context','environment','route'].includes(entity.kind)&&questionSubjectMatches(query.subject,entity));
  if(named.length)return [...new Set(named.map(entity=>entity.description))].join(' ')+' That is the currently established information; asking has not changed the situation.';
 }
 return UNRESOLVED_QUESTION_OUTCOME;
}
function requestConflict(state,input,capability,target){
 const check=validateActionRequest(state,input,{mode:'attempt',steps:[{capability,target}]});
 return check.allowed?null:check.reason;
}
// NPC knowledge is authored and scoped to the present speaker. Dialogue keeps
// the player's actual subject; it is not a disguised inventory/action command.
// These topic records use only lore already established in the authored scene.
const DIALOGUE_TOPICS={
 mara:[
  {terms:/\b(bell|ringing|tolling|lights?|glow(?:ing)?)\b/,reply:()=>"Mara lowers her voice. 'The keep’s lights began glowing when the bell started ringing. I know they happened together; I cannot tell you what set them off.'"},
  {terms:/\b(moons?|curse|lock)\b/,reply:()=>"Mara says, 'The third moon is a lock, not a curse. The chapel’s charm and the tower’s alignment can help you understand the machine beneath the keep.'"},
  {terms:/\b(chapel|charm|relic|reliquary|amulet)\b/,reply:()=>"Mara says, 'A silver charm from the chapel can help you understand the machine beneath the keep. The tower holds the alignment that goes with it.'"},
  {terms:/\b(tower|alignment|stars?|chart)\b/,reply:()=>"Mara says, 'The tower has the alignment. A silver charm from the chapel and that knowledge can help you understand the machine beneath the keep.'"},
  {terms:/\b(stew|soup|food|pot|hungry)\b/,reply:s=>s.flags.stewUsed?"Mara glances at the pot. 'It’s empty now. You’re welcome to stay by the fire.'":"Mara gestures toward the pot. 'There is stew if you want a bowl.' You have asked about it; you have not eaten or recovered health."},
  {terms:/\b(keep|fortress|machine|beacon)\b/,reply:()=>"Mara says, 'The keep has been empty for a century. Its windows have begun to glow again. The chapel’s charm and the tower’s alignment can help you understand the machine beneath it.'"},
  {terms:/\b(map|directions|routes?)\b/,reply:s=>s.flags.hunterMap?"“You’ve got it.” Mara touches three charcoal marks on your map in turn. “The keep, the chapel, the tower. Keep it out of the rain.”":"Mara has a charcoal map showing the keep, chapel and tower. She can introduce you to those landmarks; this question has not transferred the map."}
 ],
 ogre:[
  {terms:/\b(toll|crowns?|coins?|pay(?:ment|ing)?|cross|passage|story|stories)\b/,reply:s=>s.flags.ogre==='waived'?"Gorren grins. ‘A BARGAIN IS A BARGAIN. GO THROUGH.’ The toll remains waived.":s.flags.ogre==='paid'?"Gorren taps the crowns he already accepted. 'PAID. YOU CAN PASS.' No further payment is taken.":s.flags.ogre==='charmed'?"Gorren chuckles at the story you told. 'YOU CAN PASS.' He asks for no coins.":"Gorren grips his club. 'THREE SHINY CROWNS OR GOOD STORY.' Talking about the toll does not pay it."},
  {terms:/\b(chain|slab|hoist|overhead|load)\b/,reply:s=>"You draw Gorren’s attention to the hoist. "+visibleSceneDetails(s)+" You have asked about it; neither the mechanism nor Gorren’s position has changed."}
 ]
};
function topicDialogue(s,sourceText){
 const t=normalizedInput(sourceText);
 if(!explicitSpeechRecipients(sourceText).explicit&&!/\b(?:ask|talk|speak|discuss|question|inquire|enquire)\b/.test(t))return null;
 const actor=audienceFor(s,sourceText)[0];if(!actor)return null;
 if(actor==='mara'&&/\b(?:signal|lantern|watchfire)\b/.test(t)){
   if(s.flags.maraVouched)return '“That hook on your map is my word to Gorren,” Mara says. “You kept yours.”';
   if(pledged(s,'signal','broken'))return '“I stopped watching when you went back on your word.” Mara turns to the coals.';
   if(s.flags.towerSignal)return 'Mara nods. “A light at Starwatch. Then one from the keep. I saw both.”';
   return 'Mara shades her eyes with one hand. “Nothing yet. The keep used to answer a light at Starwatch. Will you light the signal lantern for me?”';
 }
 // A greeting may use the existing introduction. A named topic gets its own
 // answer, including an explicit knowledge limit instead of unrelated gifts.
 if(!/\b(about|regarding|concerning|whether|why|what|who|where|when|how|if)\b/.test(t)&&!/^.*\bask\b.*\bfor\b/.test(t))return null;
 const topic=DIALOGUE_TOPICS[actor]?.find(entry=>entry.terms.test(t));
 if(actor==='mara')s.flags.campMet=true;
 return topic?topic.reply(s):(actor==='mara'?'Mara':'Gorren')+' has no reliable information to give you about that subject. Your question has not changed the world or transferred anything.';
}
function consumeEstablishedFood(s,target){
 if(target==='inventory.dried_rations'){
  const index=s.inventory.indexOf('Dried rations');
  if(index<0)return 'You have no dried rations left in your pack. You have not eaten or recovered health.';
  const gain=Math.min(BIBLE.rules.rationHealing,s.maxHp-s.hp);s.inventory.splice(index,1);s.hp+=gain;
  return 'You eat your dried rations and recover '+gain+' health. The ration is used up and removed from your pack.';
 }
 if(target==='camp.stew'&&s.scene==='camp'&&!s.flags.stewUsed){
  s.flags.stewUsed=true;const healed=Math.min(BIBLE.rules.stewHealing,s.maxHp-s.hp);s.hp+=healed;
  return "Mara serves a bowl of thick stew. You recover "+healed+" health. She says the old keep's lights began glowing when the bell started ringing.";
 }
 return 'That food has no available consumption result. Nothing has been consumed and your health is unchanged.';
}
function resolveIntent(s,intent,sourceText=intent.normalized){
 const t=intent.normalized;
 if(intent.kind==='cancelled')return 'You choose not to do that. No movement, attack or spending is committed. You remain at '+location(s)+'.';
 if(intent.clarification)return intent.clarification;
 if(intent.kind==='memory')return answerStateQuestion(s,t)||memoryFor(s,t).summary;
 if(intent.kind==='question'){
  if(explicitSpeechRecipients(sourceText).explicit&&!audienceFor(s,sourceText).length)
   return 'The person you addressed is not present to hear your question. It has not been delivered, and no reply from them has been established.';
  return topicDialogue(s,sourceText)||answerQuestion(s,t);
 }
 if(['statement','promise'].includes(intent.kind)){
  if(intent.kind==='statement'&&isDescriptiveContext(sourceText))return 'Your description does not change what is established here.';
  if(!intent.audience?.length)return 'The person you addressed is not present to hear you. Your words have not been delivered, and their content has not become a world event.';
  const audience=intent.audience.map(x=>x==='mara'?'Mara':'Gorren').join(' and ');
  if(intent.kind==='statement'&&isLocalCall(sourceText))return audience==='Gorren'?
   'Your call carries over the ravine. Gorren turns. '+(s.flags.ogre==='guarding'?'“I HEAR YOU. THREE CROWNS OR A STORY.”':'“ROAD’S OPEN,” he calls back.'):
   'Mara answers from beside the fire. “I hear you. Come where I can see your hands.”';
  if(intent.kind==='promise'){
   const goal=objective({text:sourceText,audience:intent.audience});
   if(goal==='signal'&&pledged(s,'signal','broken'))return 'Mara hears your new promise. “Light it if you like. I won’t vouch for you again.” You still owe her the signal.';
   if(goal==='signal'&&!s.flags.towerSignal)return 'Mara hears your promise. “Then I’ll keep watch. Come back to the fire when it’s done.” Your promise to light the lantern is open.';
   if(goal==='toll'&&s.flags.ogre==='guarding')return 'Gorren hears your promise. “LATER IS A LONG ROAD. I CAN WAIT.” The promise stays open. No crowns change hands, and he still bars the way.';
  }
  if(intent.kind==='statement'&&audience==='Mara'&&/\b(lit|lit up|ignited|lighted)\b/.test(t)&&/\b(lantern|tower|signal)\b/.test(t)&&!s.flags.towerSignal)
    return 'Mara hears your report and looks up through the pines. “Still dark from here.” Your claim alone cannot kindle a light.';
  return intent.kind==='promise'?audience+' hears your promise. Your commitment is recorded as open. You still have to keep it.':audience+' hears your report. Your words are recorded as a claim you made, not proof that the events you described happened.';
 }
 if(intent.kind==='talk'&&intent.targetIds.some(x=>['mara','ogre'].includes(x))&&!audienceFor(s,t).length)
  return 'The person you addressed is not present here. Your words do not reach them, and you have not traveled to their location.';
 if(intent.kind==='talk'&&/^(?:i\s+)?(?:ask|talk|speak|discuss|negotiate|bargain|greet)\b/.test(t)){
  if(s.scene==='bridge'&&/\b(shoot|fire|chain|peg|slab|hoist|pay|paying|toll|crowns?|coins?|cross|attack|fight|kill)\b/.test(t))return answerQuestion(s,t);
  if(/\bto\s+(?:go|walk|cross|return|leave|attack|shoot|take|give|release|lower|repair|kill|eat|consume|chew|drink)\b/.test(t))
   return 'You have made a request. No one has yet agreed to perform it, and no movement, transfer or physical action has occurred.';
 }
 if(intent.kind==='talk'){const dialogue=topicDialogue(s,sourceText);if(dialogue)return dialogue;}
 if(intent.kind==='talk'&&/\b(offer|bribe)\b/.test(t)&&! /\b(crowns?|coins?|gold|money|toll)\b/.test(t))
  return s.scene==='bridge'&&presentActors(s).includes('ogre')?'Gorren hears your offer, but the terms and quantity are not agreed. He still asks for three crowns or a good story. You keep your money and belongings.':'You have proposed an offer. No item or money changes hands before a specific exchange is agreed.';
 if(/\b(give|lend|hand)\b/.test(t)||(/\breturn\b/.test(t)&&/\b(map|sword|rope|rations?|charm|item)\b/.test(t)))
  return 'No item has been transferred. Name the actual item, its quantity and a present recipient; this exchange is not yet resolved by the available rules.';
 if(intent.kind==='inspect'){
  if(s.scene==='sluice'&&/\b(?:marks|carvings?|glyphs|masonry|inscription)\b/.test(t)){
   const learned=s.flags.sluiceStudied;s.flags.sluiceStudied=true;
   return learned?'The spiral still points clockwise. '+(s.flags.sluiceOpen?'The grate above you matches the final carving.':'The grate is down.'):
     'You follow the cuts with your eyes. A closed gate, a spiral curling right, then an open arch. '+BIBLE.discoveries.direction.truth;
  }
  const inspected=bridgeInspection(s,t);if(inspected)return inspected;
  if(s.scene==='valley'&&/\b(reeds|marsh|rushes|growth)\b/.test(t))return inspectReeds(s);
  if(s.scene==='camp'&&/\b(mara|hunter|stew|pot)\b/.test(t))return 'You observe Mara beside the campfire. '+(s.flags.stewUsed?'The stew pot has been emptied.':'A pot of stew rests beside her.')+' Observation alone does not take food or begin a bargain.';
  if(s.scene==='chapel'&&/\b(altar|relic|reliquary|charm)\b/.test(t))return arriving(s);
 }
 const consumption=resolveConsumptionRequest(s,sourceText);
 if(consumption.requested){
  if(!consumption.allowed)return consumption.reason;
  return consumeEstablishedFood(s,consumption.target);
 }
 if(s.scene==='bridge'&&/\b(warn|warning)\b/.test(t)&&/\b(ogre|gorren|slab|hoist|chain)\b/.test(t)){
  if(!presentActors(s).includes('ogre'))return 'Gorren is no longer here to hear your warning. '+visibleSceneDetails(s);
  if(s.flags.bridgeSlab!=='suspended')return 'There is no confirmed suspended load to warn him beneath. '+visibleSceneDetails(s);
  s.flags.ogreWarned=true;s.flags.ogrePosition='clear';s.flags.ogreDistracted=false;return 'You point out the suspended slab and warn Gorren. He steps clear of its fall zone. The chain and brake remain attached; no load has been released.';
 }
 if(/\b(shoot|fire an? (?:arrow|bolt)|fire (?:my |the )?(?:bow|crossbow))\b/.test(t)){
  const target=/\bpeg\b/.test(t)?'bridge.peg':/\b(chain|hoist|slab|overhead)\b/.test(t)?'bridge.chain':'bridge.ogre';
  const conflict=requestConflict(s,sourceText,'shoot',target);if(conflict)return conflict;
  const gear=rangedEquipment(s);
  if(!gear.bow)return 'You do not carry a bow for that shot. No weapon, arrow, injury or victory has been created.';
  if(gear.arrowIndex<0)return 'You have a bow but no usable arrow. Nothing is fired, and the target is unchanged.';
  if(s.scene==='bridge'&&/\b(chain|peg|hoist|slab|overhead)\b/.test(t)){
   if(s.flags.bridgeSlab!=='suspended')return 'The slab is not recorded as suspended, so that falling-load shot is unavailable. '+visibleSceneDetails(s);
   if(!/\bpeg\b/.test(t))return 'The iron chain is too sound for an ordinary arrow to cut. No shot is spent on an impossible mechanism; inspect the wooden brake assembly for an actual weak point.';
   if(!s.flags.bridgeInspected)return 'You have not examined the retaining peg closely enough to establish a weak point. Inspect the hoist first; no arrow is fired.';
   if(s.flags.bridgePeg!=='split')return 'The retaining peg is no longer split. Your earlier repair persists, so the old weak-point shot is unavailable.';
   return releaseBridgeSlab(s,t,gear.arrowIndex);
  }
  // Expenditure belongs to the completed attack below. Validating again after
  // consuming the final arrow would turn a valid tool into a missing one and
  // leave a rejected attack with an already changed inventory.
  if(!(s.scene==='bridge'&&/\b(ogre|gorren)\b/.test(t)&&s.flags.ogre==='guarding'))
   return 'No present, supported target has been resolved for that shot. Your arrow remains in your pack.';
 }
 if(s.scene==='bridge'&&/\b(lower|release|repair|fix|replace)\b/.test(t)&&/\b(slab|hoist|brake|peg|chain)\b/.test(t)){
  const capability=/\brelease\b/.test(t)&&/\bpeg\b/.test(t)?'release':/\b(lower|release)\b/.test(t)?'lower':'repair';
  const conflict=requestConflict(s,sourceText,capability,capability==='lower'?'bridge.hoist':'bridge.peg');if(conflict)return conflict;
  if(s.flags.bridgeSlab==='unknown')return 'The older save did not preserve the load position, so it is unsafe to invent a hoist operation. '+visibleSceneDetails(s);
  if(/\b(lower|release)\b/.test(t)){
   if(s.flags.bridgeSlab!=='suspended')return 'The slab is already down. '+visibleSceneDetails(s);
   if(!s.flags.bridgeInspected)return 'Examine the hoist and brake before trying to lower the heavy slab. No mechanism has been moved.';
   if(/\brelease\b/.test(t)&&/\bpeg\b/.test(t))return releaseBridgeSlab(s,t);
   if(s.flags.ogrePosition!=='clear'&&presentActors(s).includes('ogre'))return 'A controlled lowering needs the landing clear. Gorren has not been established clear of the load; you can warn him to move or explicitly choose to release the peg with him exposed.';
   if(!s.inventory.some(x=>/\brope\b/i.test(x)))return 'You need a control rope to operate the release safely. The existing hoist must bear the slab; a rope alone cannot carry the stone. You do not have that rope.';
   if(!/\b(hoist|crank|brake|purchase)\b/.test(t))return 'The slab weighs roughly four hundred kilograms; your rope cannot suspend it alone. Do you intend to use the existing hoist, with the rope controlling the brake? The slab has not moved.';
   s.flags.bridgeSlab='lowered';s.flags.bridgePeg='released';return 'You secure the control rope to the sound hoist frame, engage the crank and control the pawl while the existing four-part chain purchase bears the slab. The stone lowers to the clear east landing. '+(presentActors(s).includes('ogre')?'Gorren stays clear, and the chain remains intact.':'The chain remains intact; Gorren is not present.');
  }
  if(s.flags.bridgeSlab==='suspended')return 'The peg is holding a loaded brake. Lower the slab safely before replacing it; no repair has occurred yet.';
  if(s.flags.bridgePeg==='repaired')return 'The retaining peg has already been repaired. That repair remains recorded.';
  if(!s.inventory.includes('Sturdy branch')||!s.inventory.includes('Rusty sword'))return 'A replacement wooden peg needs suitable wood and a cutting tool. Your inventory does not contain both; the hoist is unchanged.';
  s.inventory.splice(s.inventory.indexOf('Sturdy branch'),1);s.flags.bridgePeg='repaired';return 'With the slab safely down, you carve a replacement retaining peg from the sturdy branch using your sword and fit it to the brake. The repaired peg remains in the hoist; the slab stays down.'+(s.flags.ogre==='guarding'&&s.flags.ogreWarned?' Gorren watches you seat the peg. “GOOD WORK.” This might be worth a toll.':'');
 }
 return null;
}

function resolveSpecial(s, t, context) {
  const { movement, gaze, talk, fight, sneak, sourceText=t } = context;
  const direct=directCommand(t);
  // Negated orders must never be mistaken for positive commands.
  if (/^(?:(?:i|we)\s+)?(?:don't|do not|never|refuse to|avoid)\b/.test(t))
    return "You decide not to do that. Nothing changes. You remain at " + location(s) + ".";
  if (/\b(quest|objective|mission|journal)\b/.test(t)) return questStatus(s);
  if (/\b(recap|what happened|remind me|summari[sz]e)\b/.test(t)) return recap(s);
  if (/^(?:help|what can i do|what are my options)\??$/.test(t))
    return "You can explore, inspect objects, talk, bargain, sneak, fight, rest or use items. Describe your action in your own words. " + questStatus(s);
  // Direct return travel should work after endings and without requiring exact "go back" phrasing.
  if (movement) {
    if(['chapel','fortress'].includes(s.scene)&&/\b(?:bell ?race|sluice|watercourse|water stair|hidden passage)\b/.test(t)){
      const access=routeStatus(s,s.scene,'sluice');
      if(access==='absent')return 'You can see no such opening here. The stone gives no hint of a way through.';
      if(access==='locked')return 'A closed grate cuts off the stair. Its wheel is on the far side.';
      return go(s,'sluice','You take the worn steps down to the water. '+look({...s,scene:'sluice'}),sourceText);
    }
    if(s.scene==='sluice'){
      if(/\b(?:keep|fortress|upstairs)\b/.test(t)){
        if(routeStatus(s,s.scene,'fortress')!=='open')return 'Iron bars stop you at the foot of the stair. A bronze wheel stands within reach.';
        return go(s,'fortress','You climb the water stair behind the throne. '+look({...s,scene:'fortress'}),sourceText);
      }
      if(/\b(?:chapel|church)\b/.test(t))return go(s,'chapel','You follow the channel back to the chapel. '+look({...s,scene:'chapel'}),sourceText);
    }
    const routes = {
      valley: [{ match: /\b(road|crossroads|hollow road)\b/, next: "crossroads" }],
      bridge: [{ match: /\b(road|crossroads|hollow road)\b/, next: "crossroads" }],
      forest: [{ match: /\b(road|crossroads|hollow road)\b/, next: "crossroads" }],
      chapel: [{ match: /\b(valley|outside|entrance)\b/, next: "valley" }],
      camp: [{ match: /\b(forest|thornwood|woods)\b/, next: "forest" }],
      tower: [{ match: /\b(forest|thornwood|woods)\b/, next: "forest" }],
      fortress: [{ match: /\b(bridge|broken bridge)\b/, next: "bridge" }],
      vault: [{ match: /\b(keep|fortress|upstairs|stairs|above)\b/, next: "fortress" }]
    };
    for (const route of routes[s.scene] || []) {
      if (route.match.test(t)) {
        let arrival=look({...s,scene:route.next});
        if(route.next==='fortress')arrival='You climb back to the Ashen Keep. '+arrival;
        if(route.next==='forest'&&s.visited.includes('forest')){
          if(s.scene==='tower'&&s.flags.towerSignal)arrival='A wash of gold follows you down into the Thornwood. A thread of smoke marks the way back to camp.';
          else if(s.scene==='camp'&&s.flags.maraVouched)arrival='In the Thornwood you unfold the map again. The new charcoal stroke points to the bridge beyond the Hollow Road.';
          else if(s.scene==='camp'&&pledged(s,'signal')&&!s.flags.towerSignal)arrival='Mara’s fire dwindles behind you. In the Thornwood, boot tracks climb toward Starwatch.';
        }
        return go(s,route.next,arrival,sourceText);
      }
    }
  }
  if (s.scene === "crossroads" && /\b(listen|bell|hear)\b/.test(t) && !movement) {
    s.flags.bellHeard = true;
    if(currentBellState(s.flags)!=='tolling')return getSceneAffordances(s).entities.find(entity=>entity.id==='crossroads.bell').description;
    return "You stop and listen. The bell sounds three times from the valley. The third note has a strange echo, as though another bell answers from below the earth.";
  }
  if (s.scene === "forest") {
    if (/\b(track|footprint|trail of prints|follow the tracks|watchtower|starwatch|tower)\b/.test(t) && (gaze || movement)) {
      if (movement || /\bfollow\b/.test(t)) {
        return go(s, "tower", "You follow boot prints through the trees to an old lookout tower. " + look({ ...s, scene:"tower" }),sourceText);
      }
      return "The tracks belong to a lone traveler. They lead uphill to a stone watchtower above the pines.";
    }
    if (/\b(branch|stick|wood|sapling)\b/.test(t) && /\b(take|pick|gather|collect|break|grab|find)\b/.test(t)) {
      if (s.flags.branchFound) return s.flags.bridgePeg==='repaired'?"The branch you gathered is now the bridge’s retaining peg. No second branch lies here.":
        s.flags.spearCrafted?"You already used the ash branch you gathered. There is no second one here.":"You already gathered the sturdy branch. There is no second one here.";
      s.flags.branchFound = true;
      addItem(s,"Sturdy branch");
      return "You find a fallen ash branch, straight and strong. You add it to your pack. You could sharpen it into a spear.";
    }
    if (/\b(spear|weapon|sharpen)\b/.test(t) && /\b(craft|make|carve|fashion|build|sharpen)\b/.test(t)) {
      const conflict=requestConflict(s,sourceText,'craft','inventory.sturdy_branch');if(conflict)return conflict;
      if (s.flags.spearCrafted) return "Your ash-wood spear is already finished.";
      if (!s.inventory.includes("Sturdy branch")) return "You need a straight branch before you can make a spear. Fallen wood lies along the forest trail.";
      if (!s.inventory.includes("Rusty sword")) return "You need a cutting tool to sharpen the branch. Your pack has no suitable blade, so the branch remains unchanged.";
      s.inventory = s.inventory.filter(x=>x!=="Sturdy branch");
      addItem(s,"Ash-wood spear");
      s.flags.spearCrafted = true;
      return "You use the edge of your sword to sharpen the branch. You now carry an ash-wood spear.";
    }
    if (/\b(climb|scale)\b/.test(t) && /\b(tree|pine|branches)\b/.test(t))
      return "You climb an old pine. From the top, you spot smoke from a camp and a watchtower on a hill. The ruined keep glows faintly beyond the valley.";
  }
  if (s.scene === "tower") {
    if (/\b(chart|stars?|moon|telescope|inscription|writing|read|study)\b/.test(t) && (gaze || /\b(read|study|inspect)\b/.test(t))) {
      s.flags.towerLore = true;
      return "You read the tower's star chart. The third moon is marked with a silver ring, and a note says: 'Moonlight opens what iron cannot.' You copy the alignment into your journal.";
    }
    if (/^(?:light|ignite|kindle|start|relight|turn on) (?:up )?(?:the |this |that )?(?:tower |old )?(?:signal )?(?:lantern|lamp|signal)(?: again)?$/.test(direct)) {
      if (s.flags.towerSignal) return "The lantern already burns. Its signal shines over the forest.";
      s.flags.towerSignal = true;
      return "You ignite the tower's old signal lantern. Gold light flashes through the treetops. Far away, a matching light answers from the Ashen Keep."+
        (pledged(s,'signal')?' Downhill, the flare reaches Mara’s clearing. You’ve kept your promise.':'');
    }
  }
  if (s.scene === "camp") {
    if (talk) {
      s.flags.campMet = true;
      if (!s.flags.hunterMap) {
        s.flags.hunterMap = true;
        addItem(s,"Charcoal star map");
        return "Mara welcomes you to her fire. She shows you a charcoal map of the keep, the chapel, and a tower. 'The third moon is a lock, not a curse,' she says. She gives you a copy of her map. "+meetMara(s);
      }
      return meetMara(s);
    }
  }
  if (s.scene === "chapel") {
    if (/^(?:pray|sing (?:a |the )?hymn|whisper (?:a |the )?prayer)\b/.test(direct)) {
      s.flags.bellHeard = true;
      s.flags.bellState = 'silent';
      return "You pray near the flooded altar. The bell tolls once, then falls silent. For a moment, moonlight gathers "+(s.flags.chapelRelic?'in the empty reliquary; the charm you took has not returned.':'on the silver charm in the reliquary.');
    }
    if (/\b(bell|tower)\b/.test(t) && gaze) {
      s.flags.bellHeard = true;
      return "There is no bell rope. Old letters carved into the stone read: 'When the third moon shines, the lost gate wakes.'";
    }
  }
  if (s.scene === "bridge" && s.flags.ogre === "guarding") {
    if (/\b(stone|rock|pebble)\b/.test(t) && /\b(throw|toss|hurl|lob)\b/.test(t)) {
      const conflict=requestConflict(s,sourceText,'distract','bridge.ravine');if(conflict)return conflict;
      s.flags.ogreDistracted = true;
      return "You throw a stone into the ravine. The ogre turns toward the splash, leaving a momentary gap beside the broken parapet. You could slip past it.";
    }
    if (/^(?:tell|share|sing|recite|perform) (?:(?:gorren|him|the ogre) )?(?:a |an |my |the )?(?:(?:funny|good|short|ridiculous|old|silly|long) )?(?:story|tale|joke|riddle|song)(?: (?:to|with|for) (?:gorren|him|the ogre))?$/.test(direct)) {
      s.flags.ogre = "charmed";
      return "You tell the ogre a ridiculous tale. It laughs until the bridge trembles and waves you through without asking for coins.";
    }
  }
  if (s.scene === "fortress") {
    if (/\b(stairs?|hatch|below|downstairs|vault|undercroft|cellar)\b/.test(t) &&
        (movement || /\b(open|unlock|force|break|kick|descend|push)\b/.test(t))) {
      const descend=movement||/\bdescend\b/.test(t);
      const forcing=/\b(force|break|kick|smash)\b/.test(t);
      const conflict=requestConflict(s,sourceText,descend?'move':forcing?'force':'open',descend?'route.vault':'fortress.hatch');if(conflict)return conflict;
      if (s.flags.vaultOpen || !forcing&&s.inventory.includes('Silver moon charm')) {
        const entrance=s.flags.vaultOpen?'The hatch remains open.':"You fit the silver charm into the hatch's moon-shaped keyhole. Its lock releases.";
        s.flags.vaultOpen = true;
        return descend?go(s,'vault',entrance+' You descend the spiral stair. '+look({...s,scene:'vault'}),sourceText):
          entrance+' The stairs are accessible. You remain in the throne room above them.';
      }
      if (forcing) {
        const conflict=requestConflict(s,sourceText,'force','fortress.hatch');if(conflict)return conflict;
        if(!s.inventory.includes('Rusty sword'))return 'The hatch remains locked. This method needs the sword hilt as a striking tool, and you do not carry that sword.';
        const damage=Math.min(BIBLE.rules.hatchInjury,Math.max(0,s.hp-1));s.hp-=damage;
        s.flags.vaultOpen = true;
        return 'You break the old lock with your sword hilt, bruising your shoulder for '+damage+' damage. The hatch opens onto a stairway leading down into the Moon Vault. You remain in the throne room; descending is a separate action.';
      }
      return "You find a sealed hatch beneath the throne. Its lock is shaped like a crescent moon. A silver charm might open it, or you could force it at some risk.";
    }
    if (/\b(throne|writing|message|inscription|banner)\b/.test(t) && gaze) {
      return "You brush dust from the throne. The carved message reads: 'THE THIRD MOON REMEMBERS.' Beneath the throne sits "+(s.flags.vaultOpen?"an open hatch.":"a locked hatch.");
    }
  }
  if (s.scene === "vault") {
    if (s.flags.ending && /\b(back|return|leave|retreat|go up)\b/.test(t)) return null;
    if (s.flags.ending) return "The moon beacon's fate is decided. " + questStatus(s) + " You can return to the keep or continue exploring.";
    if (/\b(inscription|read|study|examine|inspect|runes?|rings?|alignment|symbols?|walls?)\b/.test(t) && (gaze || /\b(read|study|examine|inspect)\b/.test(t))) {
      s.flags.alignmentLearned = true;
      return "You trace the path of three rings and learn the alignment. They must face the third moon, with the silver charm in the lens. Below the diagram, three lines are cut deep into the stone.\n\n“Restore the beacon and dawn returns. Seal the rings and the earth lies still. Claim the beacon’s power and this chamber goes dark.”";
    }
    if (/^(?:seal|shut down|close|silence|contain|disable) (?:away )?(?:the |this )?(?:moon )?(?:beacon|mechanism|(?:three )?(?:stone )?rings)(?: away)?$/.test(direct)) {
      const ringing=currentBellState(s.flags)==='tolling';
      s.flags.ending = "sealed";
      s.flags.bellState = 'silent';
      return "You close the three stone rings around the beacon. Its glow fades, and the tremor beneath the valley stops. "+(ringing?"The strange bell falls silent. ":"")+"You have sealed the power away.";
    }
    if (/^(?:claim|steal|take|grab|keep) (?:the |this )?(?:moon )?(?:beacon(?:'s (?:power|light|core))?|power of the (?:moon )?beacon)(?: for myself)?$/.test(direct)) {
      s.flags.ending = "claimed";
      s.flags.bellState = 'tolling';
      addItem(s,"Dark moon shard");
      return "You pull a shard from the beacon's heart. The entire vault falls dark. A cold star now glimmers in your hand. You keep the shard, but the bell can be heard far across the land.";
    }
    if (/^(?:restore|light|ignite|activate|awaken|repair|fix|align|save|turn on) (?:the |this )?(?:moon )?(?:beacon|mechanism|(?:stone )?rings)(?: (?:with|using|without) .+)?$/.test(direct)) {
      const conflict=requestConflict(s,sourceText,'restore','vault.beacon');if(conflict)return conflict;
      if (!s.inventory.includes('Silver moon charm')) return "The beacon has an empty lens. You need the silver moon charm from the flooded chapel in your pack to focus its light.";
      if (!hasAlignment(s))
        return "The silver charm fits the lens, but the stone rings turn out of order. Read the vault's inscriptions or find an old sky chart to learn the alignment.";
      s.flags.ending = "restored";
      s.flags.bellState = 'silent';
      return "You set the silver charm into the lens and turn the rings toward the third moon. Silver light spreads through the vault. The black pool clears. Dawn finally reaches the valley. You lift the charm from the settled mechanism and return it to your pack. You restored the moon beacon.";
    }
  }
  if (/\b(listen|smell|touch|feel)\b/.test(t) && !movement) {
    const sensed = {
      sluice: getSceneAffordances(s).entities.find(entity=>entity.id==='sluice.environment')?.description,
      crossroads: getSceneAffordances(s).entities.find(entity=>entity.id===s.scene+'.environment')?.description,
      valley: "The reeds rustle without wind. A cold current stirs the water beside the chapel.",
      bridge: "Water crashes in the ravine. "+(s.flags.ogre==='dead'?'Gorren lies dead beneath the fallen masonry.':s.flags.ogre==='fled'?'Gorren is gone; you hear no breathing from the toll landing.':"Gorren's heavy breathing echoes through the stones."),
      forest: "Pine needles crunch underfoot. A faint scent of smoke drifts downhill.",
      chapel: "Cold water laps against the steps. The bell above has no visible rope.",
      fortress: "An icy breeze rises from beneath the throne, carrying the smell of old stone.",
      camp: (s.flags.stewUsed?'The empty stew pot cools beside the embers.':'You hear a spoon tap the stew pot.')+" Beyond the fire, the forest is quiet.",
      tower: "The brass chart clicks faintly as its gears turn toward the night sky.",
      vault: getSceneAffordances(s).entities.find(entity=>entity.id==='vault.environment')?.description
    };
    return sensed[s.scene];
  }
  return null;
}

function applyLegacyAction(previous, input, options={}) {
  const resolvedInput=String(input||'').trim();
  const raw = String(options.originalInput ?? resolvedInput).trim();
  const constraintInput=String(options.constraintInput??raw).trim();
  if (!raw) return null;
  const s = loadGame(JSON.stringify(previous));
  if (!s) throw new Error("Invalid game state");
  const before=materialSnapshot(s);
  const intent=interpretIntent(s,resolvedInput);
  const t = intent.normalized;
  const prior = s.scene;
  s.turn++;
  let outcome = "";
  let freeform = intent.kind==='compound';
  const physicalIntent=['action','move'].includes(intent.kind);
  const back = physicalIntent&&/^(?:back|return|leave|retreat|go (?:back|home)|turn around)(?: (?:here|now|again|the (?:chapel|tower|keep|vault|forest|camp|valley|bridge|bellrace|room|area)))?$/.test(directCommand(t));
  const movement = physicalIntent&&has(t, /\b(go|walk|travel|move|follow|approach|cross|enter|return|leave|descend|take the path|explore|run|climb|visit|sneak|creep|slip|wander|venture|stroll|hike|step|make my way)\b|\bhead\s+(?:to|toward|towards|for|into|back|down|up|out|right|left|straight)\b/)&&! /\b(?:my|your|the|its|his|her) head\b/.test(t);
  const gaze = ['inspect','action'].includes(intent.kind)&&has(t, /\b(look|inspect|search|examine|study|listen|observe|investigate|check|scan)\b/);
  const fight = physicalIntent&&(has(t, /\b(attack|fight|strike|stab|slash|shoot|swing|kill|hit|charge|lunge)\b/) ||
    (has(t, /\b(throw|toss|hurl)\b/) && has(t, /\b(ogre|enemy|monster)\b/) && has(t, /\b(at|toward|towards)\b/)) ||
    (has(t, /\bfire\b/) && has(t, /\b(arrow|bolt|bow|crossbow)\b/)));
  const talk = intent.kind==='talk';
  const sneak = has(t, /\b(sneak|hide|creep|slip|distract|duck|crawl)\b/);
  const rest = has(t, /\b(rest|sleep|heal|bandage)\b/);
  const interpreted=resolveIntent(s,intent,constraintInput);
  const special = interpreted!==null?interpreted:resolveSpecial(s,t,{ movement,gaze,talk,fight,sneak,rest,sourceText:constraintInput });
  if (special !== null) {
    outcome = special;
  } else if (has(t, /\b(inventory|backpack|equipment|my items|bag)\b/)) {
    outcome = "You check your pack: " + s.inventory.join(", ") + ". You carry " + s.gold + " crowns.";
  } else if (has(t, /\b(status|health|hit points|my stats)\b/)) {
    outcome = "You steady your breathing. Health: " + s.hp + "/" + s.maxHp + ". Crowns: " + s.gold + ". Location: " + location(s) + ".";
  } else if (back) {
    const parent = { sluice:"chapel", valley: "crossroads", bridge: "crossroads", forest: "crossroads", chapel: "valley", fortress: "bridge", camp: "forest", tower: "forest", vault: "fortress" };
    outcome = s.scene === "crossroads" ? "You glance back down the dark road you came from. Its tracks have already vanished into rain." :
      go(s, parent[s.scene], "You retrace your steps. " + arriving({ ...s, scene: parent[s.scene] }),constraintInput);
  } else if (s.scene === "crossroads" && movement && (has(t, /\b(left|valley|bell|mist)\b/) || has(t, /\b(downhill)\b/))) {
    outcome = go(s, "valley", "You descend the left-hand trail. " + arriving({ ...s, scene: "valley" }),constraintInput);
  } else if (s.scene === "crossroads" && movement && has(t, /\b(right|bridge|keep|fortress|ogre)\b/)) {
    outcome = go(s, "bridge", "You approach the bridge. " + arriving({ ...s, scene: "bridge" }),constraintInput);
  } else if (s.scene === "crossroads" && movement && has(t, /\b(forest|woods|pines|trail|trees|straight|ahead)\b/)) {
    outcome = go(s, "forest", "You follow the narrow woodland trail. " + arriving({ ...s, scene: "forest" }),constraintInput);
  } else if (s.scene === "valley" && has(t, /\b(chapel|church|bell tower|bell)\b/) && (movement || has(t, /\b(enter)\b/))) {
    outcome = go(s, "chapel", "You push through the chapel's broken doorway. " + arriving({ ...s, scene: "chapel" }),constraintInput);
  } else if (s.scene === "forest" && has(t, /\b(camp|smoke|hunter|fire)\b/) && movement) {
    outcome = go(s, "camp", (s.visited.includes("camp")?"You follow the smoke back to camp. ":"Following the smoke, you find a little clearing. ") + arriving({ ...s, scene: "camp" }),constraintInput);
  } else if (s.scene === "bridge" && has(t, /\b(fortress|keep|cross|other side|far side)\b/) && movement) {
    if (s.flags.ogre === "guarding") {
      outcome = "The ogre plants its club across your way. 'TOLL,' it growls. You'll need to persuade it, pay it, fight it, or find another way around.";
    } else outcome = go(s, "fortress", "You cross the creaking stone span. " + arriving({ ...s, scene: "fortress" }),constraintInput);
  } else if (s.scene === "bridge" && (has(t, /\b(chain|overhead|above|support|rope|peg|hoist)\b/) && fight)) {
    outcome = "The hoist is a loaded mechanism. A generic strike cannot safely resolve its material, reach and load. Examine the chain, brake and retaining peg before choosing a supported method; nothing has fallen.";
  } else if (s.scene === "bridge" && s.flags.ogre === "guarding" && gaze && has(t, /\b(chain|overhead|support|rope)\b/)) {
    outcome = "You examine the chain. " + BRIDGE_CHAIN.visible + " " + BRIDGE_CHAIN.examined;
  } else if(s.scene==='bridge'&&talk&&presentActors(s).includes('ogre')&&s.flags.ogre!=='guarding'){
    outcome=s.flags.gorrenFavor==='signal'?'“TELL MARA I SAW IT TOO.” Gorren tips his head toward the tower. “KEEP ANSWERED.”':
      s.flags.gorrenFavor==='repair'?'Gorren nods at the hoist. “STILL HOLDS. SO DOES OUR BARGAIN.”':
      s.flags.ogre==='paid'?'“YOU PAID.” Gorren taps his purse. “CROSS AS YOU PLEASE.”':
      s.flags.ogre==='charmed'?'Gorren chuckles. “STILL THINKING ABOUT THAT STORY.” He leaves the crossing clear.':
      'Gorren glances at the parapet. “LIGHT FEET,” he says. “DIDN’T HEAR A THING.”';
  } else if (s.scene === "bridge" && s.flags.ogre === "guarding" && talk) {
    if (/^(?:pay|bribe|offer|give|hand)\b/.test(directCommand(t)) && s.gold >= BIBLE.rules.toll) {
      const conflict=requestConflict(s,constraintInput,'pay','bridge.ogre');
      if(conflict)outcome=conflict;
      else{
        s.gold -= BIBLE.rules.toll; s.flags.ogre = "paid";s.flags.ogrePosition='clear';
        outcome = "You toss three crowns onto the stones. The ogre counts them with an enormous finger, then steps aside. 'GOOD SMALL PERSON.' The bridge is yours.";
      }
    } else {
      outcome = "The ogre squints at you. 'THREE SHINY CROWNS OR GOOD STORY,' it says. It seems willing to talk, though its club remains ready.";
      if(pledged(s,'toll'))outcome="Gorren taps one broad palm. 'STILL WAITING FOR THOSE THREE CROWNS.' Your promised toll is still outstanding.";
      if(pledged(s,'toll','broken'))outcome="Gorren frowns. 'HEARD YOUR WORD BEFORE. COINS THIS TIME.' He bars the bridge.";
      if (/^(?:flatter|compliment) (?:gorren|the ogre|him)$/.test(directCommand(t))) { s.flags.ogre = "charmed"; outcome = "Your words catch the ogre by surprise. It laughs so hard the bridge shakes, then waves you through. 'FUNNY SMALL PERSON.'"; }
    }
  } else if (s.scene === "bridge" && s.flags.ogre === "guarding" && sneak) {
    s.flags.ogre = "evaded";s.flags.bridgeApproach='east';
    outcome = "You slip behind a fallen pillar while the ogre scratches its head. Inch by inch you edge past. When it finally looks down, you are safely on the far side.";
  } else if (s.scene === "bridge" && s.flags.ogre === "guarding" && fight) {
    const ranged = /\b(shoot|fire|throw|hurl|toss)\b/.test(t);
    const conflict=requestConflict(s,constraintInput,ranged?'shoot':'attack','bridge.ogre');
    if(conflict)outcome=conflict;
    else if(ranged&&!/\b(shoot|fire)\b/.test(t))outcome='Throwing that object at Gorren needs its own resolution. You have not fired a bow or injured him with a substituted attack.';
    else if(!ranged&&!s.inventory.includes('Rusty sword'))outcome='You do not carry the sword needed for this strike. No weapon or injury has been created; another fighting method needs its own resolution.';
    else{
    if(ranged){const gear=rangedEquipment(s);s.inventory.splice(gear.arrowIndex,1);}
    s.flags.combatCount=(Number.isSafeInteger(s.flags.combatCount)?s.flags.combatCount:0)+1;
    const damage = Math.min(4+(s.flags.combatCount%4),Math.max(0,s.hp-1));
    s.hp = Math.max(1, s.hp - damage);
    s.flags.ogre = "fled";s.flags.ogrePosition='away';
    outcome = ranged
      ? "Your hurried attack grazes the ogre's shoulder. It hurls a stone at you for " + damage + " damage, then retreats into the ravine. The bridge is open."
      : "You rush the ogre, blade flashing in the rain. Your strike grazes its arm, but its wild swing bruises you for " + damage + " damage. Startled by your ferocity, it retreats into the ravine. The bridge is open.";
    }
  } else if (s.scene === "chapel" && /^(?:take|grab|lift|pick up|collect|steal|loot) (?:the |a )?(?:silver )?(?:moon )?(?:charm|relic|amulet|treasure)(?: from (?:the )?(?:altar|reliquary))?(?: again)?$/.test(directCommand(t))) {
    if (s.flags.chapelRelic) outcome = "The reliquary stands empty. You already secured its silver moon charm.";
    else { s.flags.chapelRelic = true; s.flags.bellState = 'silent'; s.inventory.push("Silver moon charm"); outcome = "You lift a silver moon charm from the altar. It is cold as winter water. Somewhere high above, the tolling bell falls silent. The charm is now in your pack."; }
  } else if (s.scene === "camp" && talk) {
    s.flags.campMet = true;
    outcome = "The hunter studies you by firelight. 'The keep has been empty for a century,' she says. 'So why have its windows begun to glow?' She offers you a bowl of stew.";
  } else if (s.scene==='valley'&&s.flags.reedsInspected&&!s.flags.bowlTaken&&directCommand(t)==='take the bowl'){
    s.inventory.push('Cracked clay bowl');s.flags.bowlTaken=true;s.flags.focusId='inventory.clay_bowl';
    const n=remaining(s.flags);
    outcome='The mud gives a soft pop as you lift the bowl free. '+(n?'You keep it level, with '+crowns(n)+' still inside.':'A thin crack runs from the lip to the foot.');
  } else if ((s.scene === 'valley'||s.flags.bowlTaken) && s.flags.reedsInspected && !s.flags.reedsSearched &&
      /^(?:take|collect|gather|pick up|pocket) (?:the )?(?:three )?(?:old )?(?:crowns|coins)(?: from (?:the )?bowl)?$/.test(directCommand(t))) {
    const conflict=requestConflict(s,constraintInput,'take','valley.coins');
    if(conflict)outcome=conflict;
    else {
      const amount=remaining(s.flags);
      outcome=takeFromBowl(s,amount)?'You lift '+(amount===1?'the last crown':'the '+crowns(amount))+' from the cracked clay bowl and pocket '+(amount===1?'it':'them')+'. The bowl is empty now.':'There is no room for the coins. You leave them in the bowl.';
    }
  } else if (s.scene === "valley" && /^(?:search|rummage through|sift through|part|reach into) (?:the )?(?:reeds|reed ?bed|stalks|rushes|water|marsh|pond|pool|mud)(?: again)?$/.test(directCommand(t))) {
    const repeated=s.flags.reedsSearchPerformed;s.flags.reedsSearchPerformed=true;
    outcome = "You part the reeds and collect three old crowns from a cracked clay bowl. The mist briefly forms the shape of a woman before drifting apart.";
    if(s.flags.bowlTaken)outcome='You search the hollow left by the bowl. Cold water runs through a groove in the stone toward the chapel.';
    else if (!s.flags.reedsSearched) {
      const amount=remaining(s.flags);
      s.flags.reedsInspected=true;
      if(!takeFromBowl(s,amount))outcome='You find a cracked clay bowl with '+crowns(amount)+'. Your purse is full, so you leave them in place.';
      else if(amount!==3)outcome='You search the reeds and collect the remaining coins. You pocket '+crowns(amount)+', leaving the clay bowl empty.';
    }else outcome=repeated?'You search the reeds again. Nothing else lies beneath the empty bowl.':
      'You feel a groove in the wet stones beneath the empty clay bowl. A current runs along it, bending the stems from below.';
  } else if (s.scene === "fortress" && (gaze || movement)) {
    outcome = "A cold draft sighs beneath the throne. On its arm is a carved message: 'THE THIRD MOON REMEMBERS.' The iron hatch is "+(s.flags.vaultOpen?"open.":"locked.");
  } else if (s.scene === "chapel" && gaze) {
    outcome = arriving(s);
  } else if (s.scene === "crossroads" && gaze && has(t, /\b(branch|noise|behind|something|followed)\b/)) {
    outcome = s.flags.noiseInvestigated ? "You look back toward the ferns. The ivy-antlered deer already departed into the trees. Nothing new is visible where the branch snapped." :
      "You turn slowly. A pair of pale eyes watches from the ferns. A deer with antlers braided in ivy steps into the road, then vanishes between the trees without a sound.";
    s.flags.noiseInvestigated=true;
  } else if (has(t, /\b(map|where am i|directions)\b/)) {
    outcome = "You are at " + location(s) + ". Known routes lead toward " + exitDescription(s) + ".";
  } else if (rest) {
    const gain = Math.min(BIBLE.rules.restHealing, s.maxHp - s.hp); s.hp += gain;
    outcome = gain ? "You pause and tend your wounds. You recover " + gain + " health. The world does not stop moving around you." : "You take a moment to catch your breath. You are already at full health.";
  } else if (gaze) {
    outcome = arriving(s);
  } else {
    freeform = true;
    // Actions outside the authored world remain honest and useful rather than random gibberish.
    outcome = freeformOutcome(s,t);
  }
  // A distraction lasts through free inspection/questions, not a journey away
  // or an exchange that changes Gorren's attention and position.
  if(before.flags.ogreDistracted&&(s.scene!==before.scene||s.flags.ogre!==before.flags.ogre||s.hp!==before.hp||s.gold!==before.gold))s.flags.ogreDistracted=false;
  if(s.flags.sluiceStudied)log(s,'The carving shows the wheel turning clockwise.');
  if(s.flags.maraVouched)log(s,'Mara marked your map. Show it to Gorren at the bridge.');
  if(before.flags.ending!==s.flags.ending&&s.flags.ending&&s.flags.sluiceOpen){
    outcome+=s.flags.ending==='restored'?' Beneath the chapel the water runs clear. For the first time the Bellrace sings a single note.':
      s.flags.ending==='sealed'?' The answering note in the Bellrace dies away. Only the rush of water remains.':
      ' In the channel beneath the chapel, fluted stone takes up the cry of the bell.';
  }
  if(before.flags.ending!==s.flags.ending&&s.flags.ending&&s.flags.gorrenFavor){
    outcome+=s.flags.ending==='restored'?' At the bridge, the first light of dawn finds a road you opened without blood or coin.':
      s.flags.ending==='sealed'?' In the quiet you remember the bargain at the bridge. You still have a road home.':
      ' The bell follows you up through the stone. Even at the crossing, someone will hear it.';
  }
  if (s.flags.chapelRelic) log(s,"You found a silver moon charm in the Sunken Chapel.");
  if (s.flags.hunterMap) log(s,"Mara shared a charcoal map of the old kingdom.");
  if (s.flags.towerLore) log(s,"You deciphered the third moon's alignment at Starwatch Tower.");
  if (s.flags.ogre !== "guarding") log(s,"The way past Gorren on the Broken Bridge is open.");
  if (s.flags.vaultOpen) log(s,"You opened the Moon Vault beneath the Ashen Keep.");
  if (s.flags.ending === "restored") log(s,"You restored the beacon and returned dawn to the valley.");
  if (s.flags.ending === "sealed") log(s,"You sealed the moon beacon beneath the keep.");
  if (s.flags.ending === "claimed") log(s,"You claimed a shard of the moon beacon for yourself.");
  const event=recordWorldEvent(s,before,intent,raw,outcome,{resolvedAction:resolvedInput,interpretationSource:options.interpretationSource});
  s.history.push({ role: "player", text: raw }, { role: "narrator", text: outcome, canonical: outcome });
  s.history = s.history.slice(-60);
  const pending=['question','memory'].includes(intent.kind)?pendingQuestionFrame(s,{text:raw,outcome}):null;
  return { state: s, outcome, previousScene: prior, action: raw, resolvedAction:resolvedInput, freeform, intent, event,
    ...(pending?{pendingQuestions:Object.freeze([pending])}:{}) };
}

export function actionContext(state,input){
  const context=interactionContext(state);
  context.regionalMemory=regionalMemory(state);
  return typeof input==='string'?{...context,sourceText:input,sourceClauses:createSourceClauses(input,{entities:context.entities})}:context;
}
const nonExecutingKinds=new Set(['question','cancelled','statement','promise','conditional','memory','ambiguous']);
const sensoryCapabilities=new Set(['observe','listen','peek','read','conceal','stand','crouch','lie_down','ready','relax']);
function immediateInput(intent,raw){
  return intent.scoped?intent.scoped.filter(part=>!nonExecutingKinds.has(part.intent.kind)).map(part=>part.text).join('; '):raw;
}

function knownUnavailableOutcome(state,raw){
  const context=getSceneAffordances(state),sources=createSourceClauses(raw,{entities:context.entities});
  for(const [index,source] of sources.entries()){
    if(source.guard)continue;
    const command=sourceClauseContent(source,sources[index+1]);
    let reason=null;
    if(families(command,{entities:context.entities})?.includes('transfer')&&
      !context.capabilities.some(capability=>capability.id==='transfer'))
      reason='Giving or lending items is not supported by the current world rules. You keep your belongings; no item has changed hands and no conversation has been started.';
    const consumption=resolveConsumptionRequest(state,command);
    if(!reason&&consumption.requested&&!consumption.allowed&&!consumption.deferred)reason=consumption.reason;
    if(reason)return reason+(sources.length>1?' No part of this combined request has been carried out.':'');
  }
  return null;
}

function clarificationOutcome(state,raw){
  const known=knownUnavailableOutcome(state,raw);if(known)return known;
  const combined=createSourceClauses(raw,{entities:getSceneAffordances(state).entities}).length>1;
  return (combined?'I need to resolve the unclear part before carrying out this combined request. ':'I need a little more context for that action. ')+freeformOutcome(state,raw);
}

function recordNonExecutingPlan(previous,raw,plan,{withinTurn=false,semanticText=raw}={}){
  if(plan.mode==='clarify')return plan.version===2?recordClarification(previous,raw,clarificationOutcome(previous,raw),plan):{...rejectedPlan(previous,raw,clarificationOutcome(previous,raw)),plan};
  const state=loadGame(previous),before=materialSnapshot(state);
  const questionText=plan.mode==='question'?semanticText:raw;
  const kind=plan.mode==='cancel'?'cancelled':plan.mode==='question'&&isRecallQuestion(questionText,{entities:getSceneAffordances(state).entities})?'memory':plan.mode;
  const contextStatement=kind==='statement'&&isDescriptiveContext(raw);
  const intent={kind,normalized:normalizedInput(questionText),question:kind==='question'||kind==='memory',targetIds:mentionedEntities(raw),
    audience:!contextStatement&&(['statement','promise'].includes(kind)||kind==='question'&&(explicitSpeechRecipients(raw).explicit||/\b(?:ask|talk|speak|discuss|inquire|enquire)\b/i.test(raw)))?audienceFor(state,raw):[]};
  let outcome=['memory','question'].includes(kind)?resolveIntent(state,intent,questionText):
    kind==='conditional'?'You describe a conditional intention. You have not carried out its future action or changed your position.':
    kind==='cancelled'?'You choose not to act on that proposal. Your position, possessions and the scene are unchanged.':
    resolveIntent(state,intent,raw);
  if(withinTurn&&kind==='conditional')outcome='The conditional intention remains unperformed; it does not authorize its future action.';
  if(withinTurn&&kind==='cancelled')outcome='You leave the refused action unperformed.';
  if(withinTurn&&kind==='statement')outcome=resolveIntent(state,intent,raw);
  state.turn++;const event=recordWorldEvent(state,before,intent,raw,outcome,{interpretationSource:'validated non-executing plan'});
  state.history.push({role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome});state.history=state.history.slice(-60);
  const pending=['question','memory'].includes(kind)?pendingQuestionFrame(state,{text:raw,outcome}):null;
  return {state,action:raw,resolvedAction:raw,previousScene:previous.scene,outcome,freeform:false,intent,event,plan,steps:[],executedSteps:0,
    ...(pending?{pendingQuestions:Object.freeze([pending])}:{}),
    ...(contextStatement?{contextStatement:true}:{})};
}

function recordClarification(previous,raw,outcome,plan){
  const state=loadGame(previous);state.turn++;
  state.history.push({role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome});state.history=state.history.slice(-60);
  return {state,action:raw,resolvedAction:raw,previousScene:previous.scene,outcome,freeform:false,
    intent:{kind:'clarification',normalized:normalizedInput(raw),targetIds:mentionedEntities(raw)},event:null,
    plan,steps:[],executedSteps:0,recordedClarification:true,planRejected:true};
}

function rejectedPlan(previous,raw,outcome){
  return {state:loadGame(previous),action:raw,resolvedAction:raw,previousScene:previous.scene,
    outcome:outcome||'That interpretation does not match an available action and target in this scene. Nothing has been carried out.',
    freeform:true,intent:{kind:'ambiguous',normalized:raw.toLowerCase(),targetIds:[]},event:null,executedSteps:0,steps:[],planRejected:true};
}

// Close inspection reveals a find; acquisition remains an explicit, separate
// physical operation. A passive look or peek cannot run this discovery.
function inspectReeds(s){
  if(s.flags.bowlTaken)return 'A little whirlpool turns in the hollow where you lifted the bowl. The current draws the reed tips toward the chapel.';
  const known=s.flags.reedsInspected;s.flags.reedsInspected=true;
  if(s.flags.reedsSearched)return 'You check between the stems again. The empty cracked clay bowl still rests at the waterline; the crowns you collected have not returned. No creature comes into view.';
  if(s.flags.crownsTaken)return 'The cracked bowl still holds '+crowns(remaining(s.flags))+'. The rest are gone.';
  return known?'The cracked clay bowl remains at the waterline, with the same three old crowns inside. No creature comes into view as you watch the gaps between the stems.':
    'Looking carefully between the stems, you catch a glint at the waterline: a cracked clay bowl holds three old crowns. No creature comes into view. The bowl is within reach, and the crowns remain inside it.';
}
function authoredDiscoveryReferences(before,state,step){
  const item=step.capability==='take'&&carriedForm(step.target);
  if(item&&state.inventory.includes(item.name))
    return step.target==='valley.bowl'&&remaining(state.flags)?['valley.coins',item.id]:[item.id];
  // These identities and their order belong to the authored discovery above.
  // A visible catalog entry or a sentence in generated prose is not evidence
  // that the player has just discovered or attended to it.
  if(step.capability==='observe'&&step.target==='valley.reeds'&&
    !before.flags.reedsInspected&&state.flags.reedsInspected&&!state.flags.reedsSearched)
    return ['valley.bowl','valley.coins'].filter(id=>getSceneEntity(state,id)?.visible);
  return [];
}
function authoredOutcomeCoverage(state,step){
  // Only the authored resolver can declare that an outcome already delivers
  // an entire current public detail. Snapshot it so later changes remain new.
  const ids=step.capability==='search'&&step.target==='valley.reeds'?['valley.reeds','valley.bowl','valley.coins']:
    step.capability==='observe'&&step.target==='valley.reeds'?['valley.bowl','valley.coins']:
    step.capability==='take'&&step.target==='valley.coins'?['valley.bowl']:
    step.capability==='observe'&&step.target==='chapel.reliquary'?['chapel.charm']:[];
  const details=ids.map(id=>getSceneEntity(state,id)).filter(entity=>entity?.visible)
    .map(({id,description})=>({id,description}));
  return details.length?{details,factIds:[]}:null;
}
function genericStep(s,step,justPickedUp=false,options={}){
  const context=actionContext(s),target=step.target==='here'?`${s.scene}.scene`:step.target;
  const entity=getSceneEntity(s,target);
  if(!entity?.visible)return null;
  const cover=context.entities.find(e=>e.id===s.flags.coverId&&e.kind==='cover');
  if(step.capability==='ready'&&entity.owner==='self'&&entity.kind==='item'&&entity.capabilities.includes('ready')){
    const already=s.flags.combatReady&&s.flags.readiedWeapon===entity.id;
    s.flags.combatReady=true;s.flags.readiedWeapon=entity.id;
    return already?'You keep your '+entity.label.toLowerCase()+' ready, watching for trouble.':
      'You bring your '+entity.label.toLowerCase()+' into a defensive position, ready to react.';
  }
  if(['ready','relax'].includes(step.capability)&&target==='self'){
    const ready=step.capability==='ready',already=!!s.flags.combatReady===ready;
    s.flags.combatReady=ready;
    if(!ready)s.flags.readiedWeapon=null;
    return ready?(already?'You keep your guard up, ready to react.':'You steady yourself and raise your guard, ready to react.'):
      (already?'Your guard is already lowered.':'You ease out of your defensive readiness and lower your guard.');
  }
  if(step.capability==='read'){
    if(typeof entity.reading!=='string'||!entity.capabilities.includes('read'))return null;
    const endorsement=target==='inventory.charcoal_star_map'&&s.flags.maraVouched?
      ' A hooked stroke in Mara’s charcoal crosses the bridge. She told you to show it to Gorren.':'';
    return entity.reading+endorsement;
  }
  if(step.capability==='conceal'){
    if(entity.kind!=='cover')return null;
    s.flags.posture='crouched';s.flags.coverId=entity.id;
    if(s.scene==='crossroads')return 'You crouch under the dripping boughs. Through a gap in the leaves you can see the road, but the ferns hide the ground beyond it.';
    const shelter={
      valley:'You crouch behind the reeds. The stalks break up your outline, but every shift of your weight sets them whispering.',
      bridge:'You crouch behind the remaining stone parapet. It comes up to your eyes here. A little farther along, the stonework breaks off.',
      forest:'You crouch between the pines. From this angle the trunks cut the uphill trail into narrow strips.',
      chapel:'You crouch behind a pew. Cold water laps against the wood just below your knees.',
      camp:'You crouch behind the trees at the edge of camp. Firelight spills through the gaps between the trunks.',
      tower:'You crouch beside the tower stair. The stone screens you from one side of the steps.',
      sluice:'You crouch behind the stone pier. Water races past its foot.',
      fortress:'You crouch beside the throne. Its high back cuts off your view of half the room.',
      vault:'You crouch behind the stone rings. Through the open centers you can still see the pool.'
    };
    return shelter[s.scene]||'You crouch behind the nearest cover, keeping low.';
  }
  if(step.capability==='stand'){
    s.flags.posture='standing';s.flags.coverId=null;
    const rise=s.flags.combatReady?'You stand upright, guard still up':'You stand upright';
    return rise+(cover?' and step out from '+cover.label.toLowerCase():'')+'.'+(options.departing?'':' '+context.description);
  }
  if(step.capability==='crouch'||step.capability==='lie_down'){
    s.flags.posture=step.capability==='crouch'?'crouched':'prone';
    const position=step.capability==='crouch'?'You lower yourself into a crouch.':'You lie flat at your current position.';
    if(cover)return position+' You stay in cover.';
    if(s.scene==='valley'&&step.capability==='crouch')return 'You crouch until your eyes are level with the lower leaves of the reeds.';
    return position;
  }
  if(step.capability==='listen'){
    if(target==='valley.reeds')return 'The reeds rasp against one another. A few stalks knock together in a shorter, uneven rhythm. You can’t tell what moved them.';
    if(target==='crossroads.noise')return (s.flags.noiseInvestigated?
      'You listen toward the ferns where the deer disappeared. Rain patters on the leaves. No second snap follows.':
      'You hold still and listen toward the branch snap behind you. Its source remains unseen; the sound alone does not tell you what made it.')+' '+
      context.entities.find(item=>item.id==='crossroads.bell').description;
    const environment=context.entities.find(e=>e.kind==='environment');
    return 'You pause to listen'+(cover?' from your cover':'')+'. '+(entity.kind==='sound'?entity.description:environment?.description||context.description);
  }
  if(step.capability==='observe'||step.capability==='peek'){
    if(target==='valley.reeds'&&step.capability==='peek'){
      const start=cover?'You peek out through a gap in your cover. ':'You take a quick peek from where you stand. ';
      return start+(s.flags.reedsInspected?'The stems sway together. You see no creature moving among them.':
        'A few stems stir out of time with the rest. You can’t see what moved them. The waterline is hidden from this angle.');
    }
    const prefix=step.capability==='peek'?(cover?'You ease your head past the edge of your cover without leaving it. ':'You steal a quick look without moving closer. '):'You take a careful look. ';
    if(target==='crossroads.noise'){
      const discovered=s.flags.noiseInvestigated;
      s.flags.noiseInvestigated=true;
      return prefix+(discovered?'The ivy-antlered deer has already gone into the trees. The ferns where it appeared are quiet; no new creature is visible.':
        'A pair of pale eyes watches from the ferns behind you. A deer with antlers braided in ivy steps into the road, then vanishes between the trees. That was the source of the snapping branch.');
    }
    if(step.capability==='observe'&&target==='inventory.clay_bowl'){
      const mark='A line cut into the clay runs from a clump of reeds to a low arch. At either end, a tiny figure dips a long stick into the water.';
      if(s.flags.bowlStudied)return entity.description+' '+mark;
      s.flags.bowlStudied=true;
      log(s,'The bowl shows two places to sound the water with a branch — the reeds and the chapel.');
      const wipe=options.cloth?'You wipe the muddy rim with your sleeve. ':'You rub a thumb across the muddy rim. ';
      return (justPickedUp?'':entity.description+' ')+wipe+'What looked like a second crack is a drawing. '+mark;
    }
    if(step.capability==='observe'&&target==='valley.reeds')return inspectReeds(s);
    return prefix+(step.capability==='observe'?(getSceneInspection(s,target)||entity.inspection||entity.description):entity.description);
  }
  return null;
}

function authoredStepSucceeded(before,after,step){
  switch(step.capability){
    case 'move':return after.scene===step.target.slice(6);
    case 'take':return step.target==='valley.coins'?after.flags.reedsSearched&&!before.flags.reedsSearched&&after.gold===before.gold+remaining(before.flags):after.inventory.length>before.inventory.length;
    case 'eat':return after.flags.stewUsed!==before.flags.stewUsed||after.inventory.length<before.inventory.length;
    case 'pay':return after.flags.ogre==='paid';
    case 'warn':return after.flags.ogrePosition==='clear';
    case 'distract':return after.flags.ogreDistracted===true;
    case 'shoot':case 'attack':return after.flags.ogre!==before.flags.ogre||after.flags.bridgeSlab!==before.flags.bridgeSlab;
    case 'lower':return after.flags.bridgeSlab==='lowered';
    case 'repair':return after.flags.bridgePeg==='repaired';
    case 'release':return after.flags.bridgeSlab==='fallen';
    case 'tell_story':return after.flags.ogre==='charmed';
    case 'sneak':return after.flags.ogre==='evaded';
    case 'craft':return after.flags.spearCrafted===true;
    case 'light':return after.flags.towerSignal===true;
    case 'force':case 'open':return after.flags.vaultOpen===true;
    case 'restore':return after.flags.ending==='restored';
    case 'seal':return after.flags.ending==='sealed';
    case 'claim':return after.flags.ending==='claimed';
    default:return true;
  }
}

function overLimit(previous,raw){
  if(raw.length<=MAX_REQUEST)return null;
  return {state:loadGame(previous),action:raw,tooLong:true,freeform:false,executedSteps:0,steps:[],event:null,
    outcome:'This turn is longer than '+MAX_REQUEST+' characters. Split it at a natural pause. Your full message is still in the box and nothing has been done.'};
}
export function applyActionPlan(previous,input,proposal,options={}){
  const raw=String(options.originalInput??input??'').trim();
  if(raw.length>MAX_REQUEST)return overLimit(previous,raw);
  const initial=loadGame(previous);if(!initial)throw new Error('Invalid game state');
  if(!raw)return null;
  // Syntactic validity and capability/target membership are checked before any
  // simulation. Unknown targets or extra model fields cannot alter the save.
  let encoded;
  try{encoded=typeof proposal==='string'?proposal:JSON.stringify(proposal);}catch{return rejectedPlan(initial,raw);}
  let version;
  try{version=JSON.parse(encoded)?.version;}catch{return rejectedPlan(initial,raw);}
  let planningContext;
  try{planningContext=actionContext(initial,version===2?raw:undefined);}catch(error){return rejectedPlan(initial,raw,error.message);}
  const plan=parseActionPlan(encoded,{context:planningContext});
  if(!plan)return rejectedPlan(initial,raw);
  const decline=reason=>plan.version===2?recordClarification(initial,raw,reason,plan):rejectedPlan(initial,raw,reason);
  // External proposals must also preserve limits such as a fleeting
  // glance and every independent posture in a recognized expression.
  if(plan.mode==='attempt'){
    if(reservesFunds(raw)&&plan.steps.some(step=>step.capability==='pay'||step.capability==='take'&&step.target==='valley.coins'))
      return decline('Your money stays where it is. Nothing has changed hands.');
    const {entities}=getSceneAffordances(initial);
    const reading=methodAnalogy(raw,entities);
    const gesture=!reading&&gestureSubject(raw,entities);
    if(gesture&&(plan.steps.length!==1||plan.steps[0].target!==gesture.target||!gesture.allows(plan.steps[0].capability)))
      return decline('That would go beyond the attention you directed at it. Nothing has changed.');
    if(reading&&(plan.steps.length!==reading.operations.length||
      plan.steps.some((step,i)=>step.capability+' '+step.target!==reading.operations[i])))
      return decline('I couldn’t match every part of your request. Nothing has been carried out.');
  }
  const rawIntent=interpretIntent(initial,raw);
  const immediate=immediateInput(rawIntent,raw);
  if(plan.version!==2&&(nonExecutingKinds.has(rawIntent.kind)||
    /^(?:i\s+)?(?:am not|am only|am just|refuse|considering|imagine|suppose)\b/i.test(immediate)||
    /^(?:i\s+)?(?:ask|tell|say|promise)\b/i.test(immediate)&&plan.steps.some(x=>!['talk','tell_story'].includes(x.capability)))){
    const result=applyLegacyAction(initial,raw);
    return {...result,executedSteps:0,steps:[],plan};
  }
  const scope=bindActionSources(initial,raw,rawIntent,plan,{classify:interpretIntent});
  if(!scope.allowed)return decline(scope.reason);
  if(plan.version===2){
    // Validate the whole proposed instruction before the first world effect.
    // A source's original wording must account for every proposed operation;
    // an unfamiliar sentence cannot authorize unrelated catalog actions.
    const coverage=validatePlanActionCoverage(planningContext,plan);
    if(!coverage.allowed)return decline(coverage.reason);
    return executeSourceTurn(initial,raw,plan,planningContext.sourceClauses,options,coverage.stepSources,coverage.stepReferences);
  }
  if(plan.mode!=='attempt')return recordNonExecutingPlan(initial,raw,plan);
  return executePhysicalPlan(initial,raw,plan,scope,options,rawIntent);
}

// Existing physical handlers remain the authority. Source turns call this on a
// private clone for each step, then commit one aggregate turn after all guards.
function executePhysicalPlan(previous,raw,plan,scope,options,rawIntent){
  const initial=loadGame(previous),immediate=immediateInput(rawIntent,raw);
  const decline=reason=>plan.version===2?recordClarification(initial,raw,reason,plan):rejectedPlan(initial,raw,reason);
  const unavailable=unavailableMethod(initial,immediate);
  if(unavailable)return decline(unavailable);
  // A harmless observation cannot be escalated into spending, travel or harm
  // even if a model supplies a well-formed but semantically wrong plan.
  const natural=naturalActionPlan(initial,immediate,rawIntent.kind);
  if((rawIntent.kind==='inspect'||natural&&natural.steps.every(x=>sensoryCapabilities.has(x.capability)))&&
    plan.steps.some(x=>!sensoryCapabilities.has(x.capability)))return decline('You asked to observe or change posture. That interpretation would do more than you asked, so nothing has been carried out.');
  let s=initial,turnReferences=[],turnReferenceTrail=[];const outcomes=[],steps=[];
  for(const proposal of plan.steps){
    const context=actionContext(s);
    const currentId=id=>{
      const item=carriedForm(id);
      return item&&s.inventory.includes(item.name)?item.id:id;
    };
    const requested=sensoryCapabilities.has(proposal.capability)?{...proposal,target:currentId(proposal.target)}:proposal;
    context.discourseReferences=options.discourseReferences?.map(ref=>Array.isArray(ref)?ref.map(currentId):currentId(ref));
    context.referenceHistory=[...turnReferences,...context.referenceHistory].filter((id,index,ids)=>ids.indexOf(id)===index);
    if(!context.capabilities.some(c=>c.id===requested.capability&&c.targetIds.includes(requested.target))){
      outcomes.push('The remaining step cannot be carried out here: its target or action is no longer available after the earlier step.');
      break;
    }
    const stepSource=scope.sources[steps.length];
    let target=requested.target==='here'?`${s.scene}.scene`:requested.target;
    // Resolve each original step against the world after the preceding step.
    // Identity comes before capability; an unavailable action cannot redirect
    // a pronoun toward a different object that happens to support that action.
    const broadSurvey=isBroadSurvey(stepSource);
    const reference=broadSurvey?{status:'none'}:resolveActionReference(context,stepSource,{capability:requested.capability,namedTargets:true});
    let referenceNotice='';
    if(reference.status==='resolved'){
      const resolved=reference.target==='here'?`${s.scene}.scene`:reference.target;
      if(target!==resolved){
        if(['observe','listen','peek','read'].includes(requested.capability))target=resolved;
        else {outcomes.push('That reference identifies a different target from the proposed action. Name the intended target before a consequential action is taken.');break;}
      }
    }else if(reference.status==='ambiguous'&&requested.target==='here'&&
      ['observe','listen','peek','read'].includes(requested.capability)&&['it','this','that'].includes(reference.word)){
      referenceNotice='That reference does not identify a particular object yet. You survey the current surroundings without selecting or manipulating another object. ';
    }else if(reference.status!=='none'){outcomes.push(reference.reason);break;}
    const localPlan=naturalActionPlan(s,stepSource,interpretIntent(s,stepSource).kind);
    const groundedStep=localPlan?.steps.length===1?localPlan.steps[0]:null;
    if(reference.status==='none'&&requested.target==='here'&&!broadSurvey&&groundedStep&&['observe','listen','peek'].includes(requested.capability)&&
      ['observe','listen','peek'].includes(groundedStep.capability)&&groundedStep.target!=='here'&&
      context.capabilities.some(c=>c.id===requested.capability&&c.targetIds.includes(groundedStep.target)))target=groundedStep.target;
    const step={...requested,target};
    const agreement=validateActionRequest(s,stepSource,{mode:'attempt',steps:[step]},
      {discourseReferences:context.discourseReferences});
    if(!agreement.allowed){outcomes.push(agreement.reason);break;}
    const before=materialSnapshot(s);
    // Peeking sees public facts; it never manipulates an object. Only ordinary
    // examination/read bindings reveal an authored close-inspection discovery.
    const binding=step.capability==='peek'?null:getActionBinding(s,step.capability,step.target);
    let outcome,succeeded=true;
    // Gestures of visual attention do not authorize deciphering text
    // or wiping an object. Explicit inspection and reading keep their
    // original bindings. A gaze gets the public appearance of these items.
    const visualOnly=step.capability==='observe'&&
      ['tower.chart','sluice.marks','vault.inscriptions','inventory.clay_bowl'].includes(step.target)&&
      (options.visualOnly||gestureSubject(stepSource,context.entities)||methodAnalogy(stepSource,context.entities)?.visualOnly);
    if(visualOnly){
      outcome=context.entities.find(e=>e.id===step.target&&e.visible)?.description;
    }else if(step.capability==='eat'){
      // Source agreement and current public availability were checked above.
      // The canonical binding executes that identity and retains shared
      // post-action housekeeping. Reinterpreting the original sentence here
      // would veto valid model prose that already passed source agreement.
      const result=applyLegacyAction(s,binding.command,{originalInput:raw,constraintInput:binding.command});
      s=result.state;outcome=result.outcome;
      succeeded=!result.freeform&&authoredStepSucceeded(before,s,step);
    }else if(binding){
      // Only the player's own explicit acceptance can cross the authored
      // dangerous-release disclosure; the model cannot append this consent.
      const command=binding.command+(['release','shoot'].includes(step.capability)&&step.target==='bridge.peg'&&
        s.flags.bridgeReleaseDisclosed&&/\b(anyway|confirm|despite|accept the risk)\b/i.test(raw)?' anyway':'');
      const result=applyLegacyAction(s,command,{originalInput:raw,constraintInput:stepSource});
      s=result.state;outcome=result.outcome;
      succeeded=!result.freeform&&authoredStepSucceeded(before,s,step);
    }else outcome=genericStep(s,step,proposal.target!==step.target&&proposal.target==='valley.bowl',{...options,departing:plan.steps[steps.length+1]?.capability==='move'});
    if(!outcome){outcomes.push('That interaction has no established resolution yet. No effect has been invented for it.');break;}
    if(succeeded&&step.capability==='move'&&/\b(?:rush|run|dash|sprint|race|hurry|bolt|hasten|quickly|swiftly|haste)\b/i.test(stepSource)){
      outcome=outcome.replace(/^You descend the left-hand trail\./,'You rush down the left-hand trail.');
      if(!outcome.startsWith('You rush'))outcome='You hurry on, scarcely breaking stride. '+outcome;
    }
    if(step.capability==='observe'&&step.target==='valley.reeds'&&/\b(?:without|untouched|gaps|disturb)\b/i.test(stepSource))
      outcome='You look through the gaps without disturbing the stalks. '+outcome;
    if(step.capability==='observe'&&['bridge.hoist','bridge.chain','bridge.peg','bridge.slab'].includes(step.target)&&/\b(?:lower|lowering|raise|winch)\b/i.test(stepSource)){
      outcome+=' The bridge deck is fixed. The hoist moves only the slab.';
      if(s.flags.bridgeSlab==='suspended')outcome+=' A controlled descent needs a clear landing and a rope at the brake. '+(s.inventory.some(name=>/\brope\b/i.test(name))?'You have a rope.':'You have no rope.');
    }
    outcome=referenceNotice+outcome;
    const focused=getSceneEntity(s,step.target);
    if(['observe','listen','peek','talk','read','search'].includes(step.capability)&&focused&&
      !['self','scene','environment','context'].includes(focused.kind)){
      s.flags.focusId=step.target;turnReferences=[step.target,...turnReferences.filter(id=>id!==step.target)];
      turnReferenceTrail.push(step.target);
    }
    if(before.scene!==s.scene){turnReferences=[];turnReferenceTrail=[];}
    if(succeeded)for(const id of authoredDiscoveryReferences(before,s,step)){
      turnReferences=[id,...turnReferences.filter(previous=>previous!==id)];
      turnReferenceTrail.push(id);
    }
    const outcomeCoverage=succeeded?authoredOutcomeCoverage(s,step):null;
    outcomes.push(outcome);steps.push({...proposal,...(target!==proposal.target?{resolvedTarget:target}:{}),source:stepSource,succeeded,outcome,
      ...(outcomeCoverage?{outcomeCoverage}:{})});
    if(!succeeded){
      if(steps.length<plan.steps.length)outcomes.push('The later steps wait because this attempt did not succeed.');
      break;
    }
  }
  if(!steps.length)return decline(outcomes.join('\n\n'));
  // One player submission is one turn and one canonical history pair. Substep
  // simulations never leak duplicate history or multiple event turn numbers.
  const source=loadGame(previous),before=materialSnapshot(source);
  s.turn=source.turn+1;s.history=source.history;s.memory=source.memory;
  if(rawIntent.scoped?.some(part=>part.intent.kind==='conditional'))outcomes.push('You have not performed the separate conditional action; this turn resolves only what you requested now.');
  const outcome=outcomes.join('\n\n');
  const kind=plan.steps.length===1&&['observe','peek','listen'].includes(plan.steps[0].capability)?'inspect':plan.steps.length>1?'plan':rawIntent.kind;
  const intent={...rawIntent,kind,targetIds:steps.map(x=>x.resolvedTarget||x.target),clarification:undefined};
  const resolvedAction=steps.map(x=>`${x.capability} ${x.resolvedTarget||x.target}`).join('; ');
  const event=recordWorldEvent(s,before,intent,raw,outcome,{resolvedAction,interpretationSource:options.interpretationSource||'validated action plan',referenceTrail:turnReferenceTrail});
  s.history.push({role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome});s.history=s.history.slice(-60);
  return {state:s,outcome,previousScene:source.scene,action:raw,resolvedAction,freeform:false,intent,event,plan,steps,executedSteps:steps.length};
}

// Source dispositions are an ordered schedule, not one label for the whole
// message. Every substep is simulated privately. Only this aggregate result
// reaches saving, undo, narration and the player's visible history.
function executeSourceTurn(previous,raw,plan,sources,options,stepSources,stepReferences){
  if(plan.mode==='clarify'||Object.values(plan.clauses).includes('clarify'))
    return recordClarification(previous,raw,clarificationOutcome(previous,raw),plan);
  if(sources.length===1&&plan.mode!=='attempt'&&plan.mode!=='constraint')return recordNonExecutingPlan(previous,raw,plan);
  const compiled=compileTurnConstraints(previous,raw,sources,plan);
  if(!compiled.allowed)return recordClarification(previous,raw,compiled.reason,plan);
  // These operative texts come only from the precommit coverage compiler.
  // The original source stays authoritative for restrictions and history.
  const operativeText=new Map(plan.steps.map((step,index)=>[step,stepSources[index]]));
  const requestReferences=new Map(plan.steps.map((step,index)=>[step,stepReferences?.[index]??null]));
  let state=loadGame(previous),spent={crowns:0,sources:{}},referenceTrail=[],discourseReferences=[];
  const outcomes=[],steps=[],speech=[],clauseResults=[],normalizations=[],pendingQuestions=[];
  let stopped=false;
  for(const [sourceIndex,source] of sources.entries()){
    const disposition=plan.clauses[source.id],scene=state.scene;
    if(disposition==='constraint'){
      clauseResults.push({source:source.id,disposition,succeeded:true});
      continue;
    }
    if(disposition==='statement'&&isDescriptiveContext(source.text)){
      const referents=descriptiveContextReferences(source.text,{entities:getSceneAffordances(state).entities});
      if(referents!==null)discourseReferences=[referents.length===1?referents[0]:referents,...discourseReferences];
      clauseResults.push({source:source.id,disposition,succeeded:true,context:true});
      continue;
    }
    if(disposition!=='attempt'){
      const result=recordNonExecutingPlan(state,source.text,{mode:disposition,steps:[]},
        {withinTurn:true,semanticText:sourceClauseContent(source,sources[sourceIndex+1])});
      const needsAudience=!result.contextStatement&&(['statement','promise'].includes(disposition)||disposition==='question'&&explicitSpeechRecipients(source.text).explicit);
      const delivered=!needsAudience||result.intent.audience?.length>0;
      let conflict=null;
      const targets=result.contextStatement?[]:result.intent.audience?.length?result.intent.audience.map(id=>scene+'.'+id):['here'];
      for(const target of targets){
        const checked=validateTurnConstraints(state,result.state,{source:source.id,capability:target==='here'?'observe':'talk',target},compiled,spent);
        if(!checked.allowed){conflict=checked.reason;break;}
        spent=checked.spentSoFar;
      }
      if(conflict){outcomes.push(conflict);clauseResults.push({source:source.id,disposition,succeeded:false,outcome:conflict});stopped=true;break;}
      const answerStart=outcomes.join('\n\n').length+(outcomes.length?2:0),clauseIndex=clauseResults.length;
      if(delivered)for(const frame of result.pendingQuestions||[])pendingQuestions.push(rebasePendingQuestion(frame,
        {id:'q'+pendingQuestions.length,sourceId:source.id,start:answerStart,clauseIndex,text:source.text}));
      state=result.state;outcomes.push(result.outcome);
      clauseResults.push({source:source.id,disposition,succeeded:delivered,outcome:result.outcome});
      if(delivered&&!result.contextStatement&&['question','statement','promise'].includes(disposition))speech.push({source:source.id,start:source.start,end:source.end,text:source.text,kind:disposition,audience:result.intent.audience||[],scene});
      if(!delivered){stopped=true;break;}
      continue;
    }
    // Validate the original plan and all its restrictions before reducing an
    // adjacent posture/cover duplicate to the authored conceal operation.
    // Keep the proposal intact and expose the exact reduction separately.
    const normalized=normalizeSourcePlacement(state,source.text,plan.steps.filter(step=>step.source===source.id));
    const requestedSteps=normalized.steps;
    normalizations.push(...normalized.reductions.map(reduction=>({...reduction,source:source.id})));
    for(const requested of requestedSteps){
      const stepSource=operativeText.get(requested);
      const antecedents=requestReferences.get(requested);
      const stepDiscourse=antecedents?.length?
        [antecedents.length===1?antecedents[0]:antecedents,...discourseReferences]:discourseReferences;
      const result=executePhysicalPlan(state,stepSource,{version:2,mode:'attempt',clauses:{[source.id]:'attempt'},steps:[requested]},
        {sources:[stepSource]},{...options,discourseReferences:stepDiscourse},interpretIntent(state,stepSource));
      const executed=result.steps?.[0];
      if(!executed){
        outcomes.push((clauseResults.length?'For the next part: ':'')+result.outcome);
        clauseResults.push({source:source.id,disposition,succeeded:false,outcome:result.outcome});stopped=true;break;
      }
      const checked=validateTurnConstraints(state,result.state,{...requested,target:executed.resolvedTarget||requested.target},compiled,spent);
      if(!checked.allowed){
        outcomes.push(checked.reason);clauseResults.push({source:source.id,disposition,succeeded:false,outcome:checked.reason});stopped=true;break;
      }
      spent=checked.spentSoFar;
      if(state.scene!==result.state.scene){referenceTrail=[];discourseReferences=[];}
      const emittedTrail=result.event?.referenceTrail||[];
      if(emittedTrail.length)discourseReferences=[...emittedTrail.toReversed(),...discourseReferences];
      else if(['observe','listen','peek','talk','read','search'].includes(requested.capability)){
        const target=executed.resolvedTarget||requested.target,entity=getSceneEntity(result.state,target);
        if(entity&&!['context','scene','environment','self'].includes(entity.kind))discourseReferences=[target,...discourseReferences];
      }
      referenceTrail.push(...emittedTrail);
      state=result.state;steps.push({...executed,sourceId:source.id});outcomes.push(result.outcome);
      clauseResults.push({source:source.id,disposition,succeeded:executed.succeeded,outcome:result.outcome});
      if(!executed.succeeded){stopped=true;break;}
    }
    if(stopped)break;
  }
  const completedSourceIds=sources.filter(source=>{
    const results=clauseResults.filter(clause=>clause.source===source.id);
    return results.length&&results.every(clause=>clause.succeeded&&clause.disposition!=='constraint'&&!clause.context);
  }).map(source=>source.id);
  const completedClauses=completedSourceIds.length;
  // A declined first operation is still a clarification, not an empty world
  // event. Once a real prefix was completed, retain that prefix explicitly.
  if(stopped&&!completedClauses&&!steps.length)return recordClarification(previous,raw,outcomes.join('\n\n'),plan);
  if(stopped&&(completedClauses||steps.some(step=>step.succeeded)))outcomes.push('The earlier completed parts remain in effect. The remaining parts of your request have not been carried out.');
  if(!outcomes.length)outcomes.push(clauseResults.some(clause=>clause.context)?
    'Your descriptions do not change what is established here.':
    'You keep the stated restrictions. They do not perform another action or create a new position, item or promise.');
  const outcome=outcomes.join('\n\n');
  if(outcome.length>4096)return recordClarification(previous,raw,'This combined request needs more response space than one saved turn allows. Please split it into shorter turns; no part of this request has been committed.',plan);
  const origin=loadGame(previous),before=materialSnapshot(origin);
  state.turn=origin.turn+1;state.history=origin.history;state.memory=origin.memory;
  const kind=steps.length?'plan':speech.some(part=>part.kind==='promise')?'promise':speech.some(part=>part.kind==='statement')?'statement':speech.length?'question':plan.mode==='cancel'?'cancelled':plan.mode;
  const intent={kind,normalized:normalizedInput(raw),targetIds:steps.map(step=>step.resolvedTarget||step.target),audience:[]};
  const resolvedAction=steps.map(step=>`${step.capability} ${step.resolvedTarget||step.target}`).join('; ');
  const event=recordWorldEvent(state,before,intent,raw,outcome,{resolvedAction,interpretationSource:options.interpretationSource||'source-ordered turn',referenceTrail,speech,steps});
  state.history.push({role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome});state.history=state.history.slice(-60);
  return {state,action:raw,resolvedAction:resolvedAction||raw,previousScene:origin.scene,outcome,freeform:false,intent,event,plan,steps,executedSteps:steps.length,completedClauses,completedSourceIds,clauseResults,
    ...(pendingQuestions.length?{pendingQuestions:Object.freeze(pendingQuestions)}:{}),
    ...(normalizations.length?{normalizations}:{})};
}

function simpleReferenceAction(state,input,intent){
  if(nonExecutingKinds.has(intent.kind)||
    !/^(?:take|collect|grab|pick up)\s+(?:it|them|this|that)(?:\s+(?:again|now))?[.!?]*$/.test(commandHead(input)))return null;
  const reference=resolveActionReference(actionContext(state),input,{capability:'take'});
  if(reference.status==='resolved'&&getActionBinding(state,'take',reference.target))
    return {plan:{mode:'attempt',steps:[{capability:'take',target:reference.target}]}};
  return {reason:reference.reason||'That reference does not identify an established object you can take here.'};
}

function deterministicSourcePlan(state,sources){
  let preview=loadGame(state);const clauses={},steps=[];
  for(const [index,source] of sources.entries()){
    if(source.guard){if(source.guard==='clarify')return null;clauses[source.id]=source.guard;continue;}
    // Immutable ranges include the joining words before the next source. They
    // are not part of this operation's vocabulary. Only recognition uses this
    // bounded view; method validation, execution and memory retain exact text.
    const command=sourceClauseContent(source,sources[index+1])
      .replace(/^(?:and then|then),?\s+/i,'');
    const intent=interpretIntent(preview,source.text),natural=naturalActionPlan(preview,command,intent.kind)||
      simpleReferenceAction(preview,command,intent)?.plan;
    if(!natural)return null;
    const result=executePhysicalPlan(preview,source.text,natural,{sources:natural.steps.map(()=>source.text)},{},intent);
    if(result.freeform||result.planRejected||result.steps.some(step=>!step.succeeded))return null;
    preview=result.state;clauses[source.id]='attempt';
    steps.push(...natural.steps.map(step=>({...step,source:source.id})));
  }
  if(steps.length>4)return null;
  const dispositions=Object.values(clauses),mode=steps.length?'attempt':dispositions.includes('promise')?'promise':dispositions[0];
  return {version:2,mode,clauses,steps};
}

// One dispatch decision is shared with the UI. An engine clarification is a
// completed, saved answer; asking the planner again must not replace it with a
// proposal that silently drops a clause the engine cannot record atomically.
export function needsActionInterpretation(result,{pcConnected=false,authoredSuggestion=false}={}){
  if(!result||result.recordedClarification||result.intent?.kind==='region'||result.tooLong)return false;
  const protectedIntent=['question','cancelled','statement','promise','conditional','memory','ambiguous','unsupported'].includes(result.intent?.kind);
  return !!result.freeform||!!pcConnected&&!result.plan&&!protectedIntent&&!authoredSuggestion;
}

// A region verb can share a turn with another region verb or a validated
// public action. Simulate only on clones. A suffix that cannot be bound
// invalidates the whole candidate, even after a failed physical attempt.
function regionSequence(previous,raw,sources){
  if(sources.length<2||sources.some(source=>source.guard)||/["“”?!]|\b(?:except|unless|without|before|after|instead|if|only if|never|but|not|don't|must|or)\b/i.test(raw))return null;
  const commands=sources.map((source,i)=>sourceClauseContent(source,sources[i+1]).trim());
  if(!commands.some(text=>regionFrame(text,getSceneAffordances(previous).entities)))return null;
  const clarify=()=>recordClarification(previous,raw,'I can’t safely match all of those steps. Please separate them. Nothing has been carried out.',null);
  if(commands.length>4)return clarify();
  const steps=[],outcomes=[],referenceTrail=[];
  let state=loadGame(previous),stopped=false;
  for(const [i,text] of commands.entries()){
    if(!text||createSourceClauses(text,{entities:getSceneAffordances(state).entities}).length!==1)return clarify();
    const part=applyAction(state,text,{singleSource:true});
    if(!part||part.planRejected||part.freeform||part.intent.kind!=='region'&&!part.plan||part.steps?.length!==1)return clarify();
    const [step]=part.steps;
    if(['renounce','pay','attack','shoot','release','claim','restore','seal','force'].includes(step.capability))return clarify();
    if(stopped)continue;
    if(state.scene!==part.state.scene)referenceTrail.length=0;
    referenceTrail.push(...part.event?.referenceTrail||[]);
    steps.push({...step,sourceId:sources[i].id,source:text});
    outcomes.push(part.outcome);
    state=part.state;
    if(!step.succeeded){
      stopped=true;
      if(i<commands.length-1)outcomes.push('You stop there. The remaining steps wait.');
    }
  }
  const outcome=outcomes.join('\n\n');
  if(outcome.length>4096)return clarify();
  const origin=loadGame(previous);
  state.memory=origin.memory;state.history=origin.history;state.turn=origin.turn+1;
  const targetIds=steps.flatMap(step=>[step.resolvedTarget||step.target,step.item].filter(Boolean));
  const intent={kind:'region',targetIds,normalized:normalizedInput(raw)};
  const observed=step=>step.capability==='probe'&&step.succeeded&&step.target!=='self';
  const resolvedAction=steps.map(step=>step.capability+' '+(step.resolvedTarget||step.target)+
    (observed(step)&&['dip','hand'].includes(step.method)?' ['+step.method+']':'')).join('; ');
  const event=recordWorldEvent(state,materialSnapshot(origin),intent,raw,outcome,
    {resolvedAction,steps,referenceTrail,observed:steps.some(observed),interpretationSource:'ordered region actions'});
  state.history.push({role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome});
  state.history=state.history.slice(-60);
  return {state,action:raw,resolvedAction,outcome,previousScene:previous.scene,freeform:false,intent,event,steps,executedSteps:steps.length};
}

// Surface readings are complete, engine-authored paraphrases. Validate
// their operations on a clone and check exact identities even if a handler
// resolved a pronoun. Commit one turn under the original source. Never feed
// a model proposal through this channel.
function phrasedTurn(s,raw,reading){
  const {command,operations}=reading;
  const steps=operations.map((op,index)=>{
    const [capability,target]=op.split(' ');
    // A pickup can change the identity of the second step. Submit
    // the original visible identity, then check the actual carried ID.
    const prior=index&&operations[index-1].split(' ');
    if(prior&&prior[0]==='take'&&capability==='observe'&&carriedForm(prior[1])?.id===target)
      return {capability,target:prior[1]};
    return {capability,target};
  });
  const regional=steps.length===1&&['request camp.mara','bargain bridge.ogre','take valley.coins','search valley.reeds','show camp.mara','show bridge.ogre'].includes(operations[0]);
  const r=regional?applyAction(s,command,{literal:true}):applyActionPlan(s,command,{mode:'attempt',steps},{visualOnly:reading.visualOnly,cloth:reading.cloth});
  if(!r||r.freeform||r.recordedClarification||r.planRejected||!r.steps?.length||r.steps.length>steps.length)return null;
  if(r.steps.some((done,i)=>done.capability+' '+(done.resolvedTarget||done.target)!==operations[i]))return null;
  if(r.steps.length<steps.length&&r.steps.at(-1).succeeded)return null;
  const state=r.state;
  const intent={kind:'region',normalized:normalizedInput(raw),targetIds:r.steps.map(step=>step.target)};
  const resolvedAction=operations.slice(0,r.steps.length).join('; ');
  state.memory=structuredClone(s.memory);
  const performed=r.steps.map(step=>({...step,source:raw}));
  const event=recordWorldEvent(state,materialSnapshot(s),intent,raw,r.outcome,{
    resolvedAction,steps:performed,referenceTrail:r.event?.referenceTrail,interpretationSource:steps[0].capability==='show'?'regional rule':'grounded phrasing'});
  state.history.at(-2).text=raw;
  return {state,action:raw,outcome:r.outcome,previousScene:s.scene,freeform:false,intent,event,
    resolvedAction,steps:performed,executedSteps:performed.length};
}

export function applyAction(previous,input,options={}){
  if(options.plan)return applyActionPlan(previous,input,options.plan,options);
  const raw=String(options.originalInput??input??'').trim();if(!raw)return null;
  if(raw.length>MAX_REQUEST)return overLimit(previous,raw);
  const s=loadGame(previous);if(!s)throw new Error('Invalid game state');
  if(!options.originalInput){
    const before=materialSnapshot(s);
    const {entities}=getSceneAffordances(s);
    if(!options.literal){
      const head=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ');
      if(s.scene==='bridge'&&/^(?:i )?pay (?:gorren|the ogre|the toll)(?: (?:the )?(?:3|three) (?:crowns|coins))?[.,!] (?:actually,? )?(?:hold on,? |wait,? )?(?:don't|do not) pay (?:him|gorren|the ogre|the toll)(?: anything)?[.!]?$/.test(head)){
        const outcome='You stop before a single crown changes hands. Your purse stays shut.';
        s.turn++;s.history.push({role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome});s.history=s.history.slice(-60);
        return {state:s,action:raw,outcome,previousScene:s.scene,freeform:false,intent:{kind:'cancelled',normalized:head},steps:[],executedSteps:0};
      }
      // An offer of less than the price is never authorization to
      // substitute the full toll, even if accompanied by a balance question.
      if(s.scene==='bridge'&&s.flags.ogre==='guarding'&&/^(?:i )?(?:put|place|make) (?:one|two|1|2) (?:coins?|crowns?) on offer(?:,? and (?:that's|that is) (?:as high as i'll go|my limit))?[.!]?$/.test(head))
        return recordClarification(s,raw,'Gorren shakes his head. “THREE CROWNS OR A STORY.” Your money stays in your purse.',null);
      if(s.scene==='bridge'&&s.flags.ogre==='guarding'&&/^(?:i )?(?:give|hand|offer|pay) (?:gorren|the ogre|him) (?:one (?:crown|coin)|two (?:crowns|coins)) (?:toward|towards|as part of) (?:his |the )?toll(?:,? (?:then |and )(?:i )?ask (?:him )?(?:what|how much) i (?:still )?owe)?[.?!]?$/.test(head)){
        const outcome='Gorren folds your fingers back over the money. “ALL AT ONCE, LITTLE ONE. THREE CROWNS, OR TELL ME A STORY.” You keep your coins. The whole toll is still due.';
        const intent={kind:'region',targetIds:['bridge.ogre'],normalized:head};
        const step={capability:'pay',target:'bridge.ogre',source:raw,succeeded:false,outcome};
        s.turn++;s.history.push({role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome});s.history=s.history.slice(-60);
        return {state:s,action:raw,outcome,previousScene:s.scene,freeform:false,intent,steps:[step],executedSteps:1};
      }
      const oath=/^you have my word,? (mara|gorren)[.,!] (?:i'll|i will) (.+)$/.exec(head);
      if(oath&&entities.some(e=>e.id===(oath[1]==='mara'?'camp.mara':'bridge.ogre')&&e.visible)){
        const audience=[oath[1]==='mara'?'mara':'ogre'],goal=objective({text:raw,audience});
        if(goal){
          const intent={kind:'promise',normalized:head,audience};
          const outcome=resolveIntent(s,intent,raw);
          s.turn++;
          const event=recordWorldEvent(s,before,intent,raw,outcome,{speech:[{source:'s0',kind:'promise',audience,scene:s.scene,start:0,end:raw.length,text:raw}]});
          s.history.push({role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome});s.history=s.history.slice(-60);
          return {state:s,action:raw,outcome,previousScene:s.scene,freeform:false,intent,event,steps:[],executedSteps:0};
        }
      }
      const reading=npcRequest(s,raw)??phrasing(s,raw,entities);
      if(reading){
        const result=phrasedTurn(s,raw,reading);
        if(result)return result;
      }
    }
    // A request for an already-issued map is a dialogue turn. Preserve
    // ownership and never interpret it as reading someone else's charts.
    if(s.scene==='camp'&&s.flags.hunterMap&&/^ask (?:mara|the hunter|her) for (?:a |the |my )?(?:charcoal )?map$/.test(directCommand(raw))){
      const reply=applyLegacyAction(s,raw);
      return {...reply,intent:{...reply.intent,kind:'region'}};
    }
    const reply=readOnlyQuestionIntent(raw)?.kind==='balance'?null:answerConversation(s,raw);
    if(reply){
      const {outcome,actor,topic}=reply;
      const audience=[actor==='gorren'?'ogre':actor],resolvedAction='conversation '+actor+' '+topic;
      const intent={kind:'question',question:true,normalized:normalizedInput(raw),audience,targetIds:audience};
      // A question establishes conversational focus, never a claim by the
      // traveler. Keep the exact exchange in memory even after display rollover.
      const speech=[{source:'s0',start:0,end:raw.length,text:raw,kind:'question',audience,scene:s.scene}];
      s.turn++;
      const event=recordWorldEvent(s,before,intent,raw,outcome,{resolvedAction,speech,interpretationSource:'conversation'});
      s.history.push({role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome});
      s.history=s.history.slice(-60);
      return {state:s,action:raw,resolvedAction,outcome,previousScene:s.scene,freeform:false,intent,event,steps:[],executedSteps:0};
    }
    const landmark=landmarkReading(directCommand(raw),entities);
    if(landmark?.reason)return recordClarification(s,raw,landmark.reason,null);
    const sight=sightLine(s,raw);
    const method=!options.literal&&methodAnalogy(raw,entities);
    // Reuse the same observation and evidence ledger for an idiomatic
    // description of a single sense. A posture remains a separate operation.
    const simple=method?.operations?.length===1&&method.operations[0];
    const observationText=simple==='observe forest.tracks'?'Inspect the tracks':
      simple==='listen chapel.water'||simple==='listen bridge.ravine'?'Listen to the water':raw;
    const sensory=sight||resolveSensoryEvidence(s,observationText,entities);
    if(sight&&!sight.question)s.flags.focusId=sight.target;
    if(sensory){
      const {target,outcome,question}=sensory;
      const intent={kind:question?'question':'region',question,targetIds:[target],normalized:normalizedInput(raw)};
      const capability=/\b(?:listen|hear)\b/i.test(observationText)?'listen':'observe';
      const steps=question?[]:[{source:raw,capability,target,succeeded:true,outcome}];
      const resolvedAction=(question?'ask':capability)+' '+target;
      s.turn++;
      const event=recordWorldEvent(s,before,intent,raw,outcome,{resolvedAction,interpretationSource:sight?'sight line':'sensory observation',
        referenceTrail:question?[]:[target],observed:!question&&!sensory.repeat});
      s.history.push({role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome});
      s.history=s.history.slice(-60);
      return {state:s,action:raw,resolvedAction,outcome,previousScene:s.scene,freeform:false,intent,event,steps,executedSteps:steps.length,sensory};
    }
    const observation=resolveFieldObservation(s,raw,entities);
    if(observation){
      const {steps,outcome}=observation;
      s.turn++;
      const targetIds=steps.map(step=>step.target);
      const intent={kind:'region',targetIds,normalized:normalizedInput(raw)};
      const resolvedAction=steps.map(step=>step.capability+' '+step.target).join('; ');
      const event=recordWorldEvent(s,before,intent,raw,outcome,{resolvedAction,steps,referenceTrail:targetIds,interpretationSource:'field observation'});
      s.history.push({role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome});
      s.history=s.history.slice(-60);
      return {state:s,action:raw,resolvedAction,outcome,previousScene:s.scene,freeform:false,intent,event,steps,executedSteps:steps.length};
    }
    const conflict=routeConflict(s,raw,entities);
    if(conflict)return recordClarification(s,raw,conflict,null);
    if(method){
      const result=phrasedTurn(s,raw,method);
      if(result)return result;
      return recordClarification(s,raw,'I couldn’t carry out that whole request here. Nothing has changed.',null);
    }
  }
  let sources;
  try{sources=createSourceClauses(raw,{entities:getSceneAffordances(s).entities});}
  catch(error){return recordClarification(s,raw,error.message,null);}
  if(sources.some(source=>source.guard==='clarify'))
    return recordClarification(s,raw,sources.some(x=>x.guard==='clarify'&&x.families?.includes('move'))?'Which route do you mean? You remain where you are.':'Your message mixes reported speech with a possible separate instruction. Please send them as separate turns so neither part is lost. No report or physical action has been recorded.',null);
  if(!options.originalInput){
    if(!options.singleSource){
      const sequence=regionSequence(s,raw,sources);
      if(sequence)return sequence;
    }
    // A purpose such as "to see if I can reach" describes the probe.
    // Only allow a full depth-method frame, never an actual condition.
    if(sources.length===1&&(!sources[0].guard||sources[0].guard==='conditional'&&
      /\bto (?:see|check|find out) if\b/i.test(raw)&&currentFrame(raw,getSceneAffordances(s).entities))){
      const before=materialSnapshot(s);
      const resolution=resolveRegionRequest(s,raw,getSceneAffordances(s).entities);
      if(resolution){
        const {step,outcome,renounce}=resolution;
        s.turn++;
        const intent={kind:'region',targetIds:[step.target,step.item].filter(Boolean),normalized:normalizedInput(raw)};
        const resolvedAction=step.capability+' '+(renounce||step.target);
        if(s.flags.gorrenFavor)log(s,'Gorren waived the toll. The road to the keep is open.');
        if(s.flags.maraVouched)log(s,'Mara marked your map. Show it to Gorren at the bridge.');
        if(s.flags.sawUndertow)log(s,'The current runs beneath the chapel floor. Steps lead down to the Bellrace.');
        if(s.flags.sluiceOpen)log(s,'You opened the water stair from the Bellrace into the keep.');
        const event=recordWorldEvent(s,before,intent,raw,outcome,{resolvedAction,renounce,interpretationSource:'regional rule',
          observed:step.capability==='probe'&&step.succeeded&&step.target!=='self',
          ...(step.capability==='show'&&step.succeeded?{referenceTrail:[step.item,step.target]}:{})});
        s.history.push({role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome});s.history=s.history.slice(-60);
        return {state:s,action:raw,resolvedAction,outcome,previousScene:s.scene,freeform:false,intent,event,steps:[step],executedSteps:1};
      }
    }
    const command=directCommand(raw);
    if(sources.length===1&&!sources[0].guard&&s.flags.reedsInspected&&(s.flags.bowlTaken||s.scene==='valley')){
      if(/^(?:look (?:in|inside|into)|(?:inspect|check|examine) (?:the )?contents of) (?:the |my )?(?:cracked )?(?:clay )?(?:bowl|container)$/.test(command)&&
        (!command.includes('my ')||s.flags.bowlTaken)){
        const target=s.flags.bowlTaken?'inventory.clay_bowl':'valley.bowl';
        return applyActionPlan(s,raw,{mode:'attempt',steps:[{capability:'observe',target}]},options);
      }
      if(/^(?:take|pick up|grab|lift|collect) (?:the |my )?(?:cracked )?(?:clay )?(?:bowl|container)(?: without .+)?$/.test(command)){
        if(s.flags.bowlTaken)return recordClarification(s,raw,'You already have the bowl. '+getSceneEntity(s,'inventory.clay_bowl').description,null);
        if(command.includes(' without ')&&remaining(s.flags))
          return recordClarification(s,raw,'The coins are loose inside the bowl. Do you want to carry them in it, or leave the bowl here?',null);
      }
    }
    const grounded=groundedActionPlan(s,sources);
    if(grounded)return applyActionPlan(s,raw,grounded,options);
  }
  if(sources.length>1||sources.some(source=>source.guard==='constraint')){
    // A legacy single-command confirmation cannot authorize only part of the
    // original combined turn. A source-aware plan must cover it completely.
    if(options.originalInput&&options.interpretationSource)
      return recordClarification(s,raw,'That single-command interpretation does not cover your complete request. No part has been committed; the whole turn needs a contextual plan.',null);
    const complete=deterministicSourcePlan(s,sources);
    if(complete)return applyActionPlan(s,raw,complete,options);
    const pending=recordClarification(s,raw,'I need to resolve the remaining action before carrying out this combined request. No part has been committed yet.',null);
    return {...pending,freeform:true,recordedClarification:false,requiresContextualPlan:true,intent:{...pending.intent,kind:'composite'}};
  }
  if(options.originalInput&&options.interpretationSource)return applyLegacyAction(previous,input,options);
  const intent=interpretIntent(s,raw);
  const immediate=immediateInput(intent,raw);
  const unavailable=nonExecutingKinds.has(intent.kind)?null:unavailableMethod(s,immediate);
  if(unavailable){
    s.turn++;s.history.push({role:'player',text:raw},{role:'narrator',text:unavailable,canonical:unavailable});s.history=s.history.slice(-60);
    return {state:s,outcome:unavailable,previousScene:previous.scene,action:raw,resolvedAction:raw,freeform:false,intent:{...intent,kind:'unsupported'},event:null,executedSteps:0};
  }
  if(!nonExecutingKinds.has(intent.kind)&&families(immediate,{entities:getSceneAffordances(s).entities})?.includes('transfer'))
    return recordClarification(s,raw,knownUnavailableOutcome(s,raw)||clarificationOutcome(s,raw),null);
  const plan=naturalActionPlan(s,immediate,intent.kind);
  if(plan)return applyActionPlan(s,raw,plan,options);
  const referenced=simpleReferenceAction(s,immediate,intent);
  if(referenced?.plan)return applyActionPlan(s,raw,referenced.plan,options);
  if(referenced)return recordClarification(s,raw,referenced.reason,null);
  if(!nonExecutingKinds.has(intent.kind)){
    const consumption=resolveConsumptionRequest(s,immediate);
    if(consumption.requested){
      if(consumption.allowed)return applyActionPlan(s,raw,{mode:'attempt',steps:[{capability:'eat',target:consumption.target}]},options);
      const pending=recordClarification(s,raw,consumption.reason,null);
      return consumption.deferred?{...pending,freeform:true,recordedClarification:false,planRejected:false,intent}:pending;
    }
  }
  // Legacy mechanics are a bounded adapter for explicit authored verbs. A
  // phrase merely containing an object or action word cannot execute it. The
  // language planner gets unusual phrasing instead of a false success.
  let command=intent.normalized.replace(/^please\s+/,'').replace(/^(?:i|we)\s+/,'')
    .replace(/^(?:want to|try to|attempt to|decide to|choose to|will)\s+/,'')
    .replace(/^(?:(?:[a-z]+ly|just)\s+){1,3}/,'');
  if(!nonExecutingKinds.has(intent.kind)&&/^read\b/.test(command)){
    // Every supported read uses the catalog above. A legacy keyword such as
    // "map" or "read" cannot replace the requested document with directions
    // or a different local chart. Unfamiliar wording still reaches the planner.
    const reference=resolveActionReference(actionContext(s),raw,{capability:'read'});
    if(['ambiguous','missing','unavailable'].includes(reference.status))
      return recordClarification(s,raw,reference.reason,null);
    const pending=recordClarification(s,raw,'I cannot identify a readable document for that request yet. No different document has been read.',null);
    return {...pending,freeform:true,recordedClarification:false,planRejected:false,intent};
  }
  const explicit=/^(?:look|inspect|examine|search|study|observe|listen|check|scan|investigate|read|go|walk|head|travel|move|follow|approach|cross|enter|return|leave|descend|climb|visit|sneak|creep|slip|wander|venture|stroll|hike|step|make|explore|run|talk|speak|ask|say|tell|negotiate|bargain|bribe|pay|offer|greet|warn|shoot|fire|attack|fight|strike|stab|slash|swing|kill|hit|charge|lunge|throw|toss|hurl|lob|lower|release|repair|fix|replace|take|grab|pick|collect|steal|loot|open|unlock|force|break|kick|push|smash|gather|find|craft|carve|fashion|build|sharpen|light|ignite|signal|kindle|start|pray|kneel|whisper|sing|seal|close|silence|contain|disable|claim|destroy|shatter|restore|activate|awaken|align|save|rest|sleep|heal|eat|drink|bandage|hide|crouch|duck|stand|lie|smell|touch|feel|inventory|backpack|equipment|status|health|map|directions|quest|objective|mission|journal|recap|help|review)\b/.test(command);
  const canonicalInspection=Object.values(inspectTargets[s.scene]||{}).some(x=>normalizedInput(x)===intent.normalized)||
    s.scene==='bridge'&&/^examine the chain and hoist$/.test(intent.normalized);
  if((['action','move','talk'].includes(intent.kind)&&!explicit)||intent.kind==='inspect'&&!canonicalInspection||
    /\b(?:hide|conceal)\b/.test(intent.normalized)&&!nonExecutingKinds.has(intent.kind)){
    const outcome=freeformOutcome(s,raw);s.turn++;
    s.history.push({role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome});s.history=s.history.slice(-60);
    return {state:s,outcome,previousScene:previous.scene,action:raw,resolvedAction:raw,freeform:true,intent,event:null,executedSteps:0};
  }
  return applyLegacyAction(s,raw,options);
}
export function promptFor(result,options={}) {
  return buildDMPrompt(result,sceneKnowledge(result.state),memoryFor(result.state,result.action),options);
}
