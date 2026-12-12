// Bind executable steps to the player's immediate clauses, not to refusals,
// quotations, future conditions or unrelated later methods. This is bounded
// explicit-command conflict detection, not proof of unrestricted language.
// Unknown phrasing remains a model proposal; the engine must still check each
// target, method and prerequisite after all preceding steps have resolved.
import {splitActionClauses} from './action-runtime.js';
import {getSceneAffordances} from './world-affordances.js';

import {commandHead,outsideQuotes,families,protectedSource,splitKnownCommands,stayConstraint,createSourceClauses,validateSourcePlan,sourceConstraints,directedOperation} from './action-sources.js';
const deny=reason=>({allowed:false,reason,sources:[]});
const allow=sources=>({allowed:true,reason:null,sources});

function namedTargets(text,entities){
  const normalized=outsideQuotes(text).toLowerCase().replace(/[’‘]/g,"'"),matches=[];
  for(const entity of entities){
    if(!entity.visible)continue;
    for(const alias of entity.aliases||[]){
      const key=alias.toLowerCase().replace(/[’‘]/g,"'").replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      for(const match of normalized.matchAll(new RegExp('(?<![\\p{L}\\p{N}_])'+key+'(?![\\p{L}\\p{N}_])','gu')))
        matches.push({id:entity.id,start:match.index,end:match.index+match[0].length});
    }
  }
  // An owned-object name such as "Gorren's club" identifies the club, rather
  // than independently forbidding interaction with its owner's shorter name.
  return new Set(matches.filter(match=>!matches.some(other=>other.start<=match.start&&other.end>=match.end&&(other.start<match.start||other.end>match.end))).map(match=>match.id));
}

function laterRevocation(state,sources,plan){
  if(plan.mode!=='attempt')return null;
  const indexes=new Map(sources.map((source,index)=>[source.id,index]));
  const entities=getSceneAffordances(state).entities;
  for(let index=0;index<sources.length;index++){
    const source=sources[index];if(plan.clauses[source.id]!=='cancel')continue;
    // Present restrictions have their own scoped compiler. Do not downgrade
    // a known location, object or budget rule to an ambiguous cancellation.
    const restriction=sourceConstraints(source.text);
    if(restriction.complete||restriction.explicitTurn)continue;
    const earlier=plan.steps.filter(step=>indexes.get(step.source)<index);if(!earlier.length)continue;
    const head=commandHead(source.text);
    const command=head.replace(/^(?:do not|don't|will not|won't|never|not|refuse to|avoid)\s+/,'');
    const refused=command===head?null:families(command);
    if(!refused)return 'Your later cancellation could withdraw an earlier action. Please state what you still want to do; no physical action has been carried out.';
    const matching=earlier.filter(step=>refused.includes(step.capability));if(!matching.length)continue;
    // Instrument-first wording names a tool before its affected target. The
    // tool must not be mistaken for a different, explicitly exempted target.
    const targets=namedTargets(commandHead(command),entities);
    const directed=directedOperation(command,entities);
    if(directed)targets.add(directed.target);
    if(!targets.size||matching.some(step=>targets.has(step.target)||step.target==='here'&&targets.has(state.scene+'.scene')))
      return 'Your later refusal conflicts with an earlier requested action. It has not been carried out. Please state which action you still want to take.';
  }
  return null;
}

export function bindActionSources(state,raw,intent,plan,{classify}={}){
  if(typeof raw!=='string'||!raw.trim()||!plan||!Array.isArray(plan.steps))return deny('The complete request and its proposed steps are needed before acting.');
  const entities=getSceneAffordances(state).entities;
  if(plan.version===2){
    let sources;
    try{sources=createSourceClauses(raw,{entities});}
    catch(error){return deny(error.message);}
    const result=validateSourcePlan({sourceText:raw,sourceClauses:sources,entities},plan);
    if(!result.allowed)return deny(result.reason);
    const revoked=laterRevocation(state,sources,plan);if(revoked)return deny(revoked);
    return {...allow(result.sources),schedule:result.schedule};
  }
  if(plan.mode!=='attempt')return !plan.steps.length?allow([]):deny('A question or statement cannot contain executable actions.');
  if(!plan.steps.length||plan.steps.some(step=>typeof step?.capability!=='string'||typeof step?.target!=='string'))return deny('The proposed actions are incomplete. Nothing has been carried out.');
  const given=Array.isArray(intent?.scoped)?intent.scoped:null;
  const originals=given||splitActionClauses(raw).map(text=>({text}));
  const immediate=[];let leadingConstraint='';
  for(const original of originals){
    if(typeof original?.text!=='string')return deny('The request could not be separated into complete instructions. Nothing has been carried out.');
    const kind=original.intent||(typeof classify==='function'?classify(state,original.text):originals.length===1?intent:null);
    if(protectedSource(original.text,kind))continue;
    for(const text of splitKnownCommands(original.text)){
      const partIntent=typeof classify==='function'?classify(state,text):kind;
      if(protectedSource(text,partIntent))continue;
      if(stayConstraint(text)){
        if(immediate.length)immediate.at(-1).text+='; '+text;
        else leadingConstraint+=(leadingConstraint?'; ':'')+text;
        continue;
      }
      const source=leadingConstraint?leadingConstraint+'; '+text:text;
      immediate.push({text:source,families:families(text,{entities})});leadingConstraint='';
    }
  }
  if(leadingConstraint&&!immediate.length)immediate.push({text:leadingConstraint,families:null});
  if(!immediate.length)return deny('You have not requested an immediate action here. Refusals, quotations and future conditions have not been carried out.');
  if(immediate.length>1&&immediate.length!==plan.steps.length||immediate.length===1&&immediate[0].families&&plan.steps.length!==1)
    return deny('Those steps omit or add an independently requested action. Your instructions need to be carried out together in their stated order; nothing has been carried out yet.');
  const assigned=immediate.length===1?plan.steps.map(()=>immediate[0]):immediate;
  for(let index=0;index<plan.steps.length;index++){
    const expected=assigned[index].families;
    if(expected&&!expected.includes(plan.steps[index].capability))return deny('That interpretation changes what you explicitly asked to do. Only your immediate requested action may be carried out; refused or future actions remain unperformed.');
  }
  // No initial-state binding lookup belongs here: opening a hatch may enable
  // the next descent, and tools/targets must be checked against that new state.
  return allow(assigned.map(part=>part.text));
}
