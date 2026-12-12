// Presentation only. Keep the original engine reason for planner feedback.
// "Source" can also mean the origin of a sound in the story.
import {commandHead,families,namedObjectTargets,protectedSource} from './action-sources.js';
import {getSceneAffordances} from './world-affordances.js';
import {inventoryDefinition} from './inventory-catalog.js';

const technicalReasons=[
  /\b(?:operations?|slots?|capabilit(?:y|ies)|clauses?|referents?|nonexecuting|executable|engine-compiled)\b/i,
  /\b(?:positive (?:targets?|acts?)|requested[ -](?:immediate |positive )?acts?|public (?:object|target|cover|action context)|body readiness|reply mode|legacy plan|JSON)\b/i,
  /\b(?:sources|source (?:s\d+|text|context|range|guard|command|id|disposition|scope|action)|(?:original|this|invalid|immediate) source)\b/i,
  /\b(?:source|slot|capability|invalid)_[a-z_]+\b/i,
  /\b(?:action plan|the plan (?:adds|omits)|proposed (?:steps?|target|actions?|cover|separate object)|candidate (?:result|step)|proposal changes|original request, not a different target)\b/i
];

function subjectName(entity){
  if(entity.kind==='actor'||entity.kind==='body'||entity.label.includes('’s '))return entity.label;
  return (entity.owner==='self'?'your ':'the ')+entity.label.toLowerCase();
}

/** Only for a wholly unperformed turn. Never quote player prose or legacy item names. */
export function playerClarification(state,raw,reason){
  if(typeof reason==='string'&&reason.trim()&&!technicalReasons.some(pattern=>pattern.test(reason)))return reason;

  const text=typeof raw==='string'?commandHead(raw):'';
  if(/\b(?:then|while|and)\b|;/.test(text)||/\b(?:order|duplicated|omits|extra steps|more than \d+ source clauses)\b/i.test(reason))
    return 'Which part would you like to try first? Nothing has been carried out.';
  if(/\b(?:restriction|preserve|spending limit|retain)\b/i.test(reason))
    return 'What do you want to do, and what should stay unchanged? Nothing has been carried out.';

  if(protectedSource(text))
    return 'What, if anything, do you want to do right now? Nothing has been carried out.';

  const {entities}=getSceneAffordances(state);
  const visible=entities.filter(e=>e.visible&&(e.owner!=='self'||inventoryDefinition(e.label)));
  const [action]=families(text,{entities:visible})||[];
  if(action==='move'){
    const routes=visible.filter(e=>e.kind==='route').map(e=>e.label.replace(/^The /,'the '));
    const choices=routes.length>1?new Intl.ListFormat('en',{type:'disjunction'}).format(routes):null;
    return 'You haven’t moved. '+(choices?'Do you mean '+choices+'?':'Which way do you want to go?');
  }
  if(action==='conceal')return 'Where do you want to take cover? You haven’t moved.';
  if(action==='eat')return 'What would you like to eat or drink? Nothing has been consumed.';
  if(action==='listen')return 'What sound are you listening for? Nothing has changed.';

  const subjects=visible.filter(e=>['actor','body','object','item','sound'].includes(e.kind));
  const positive=text.split(/\b(?:not|without|except|never|rather than|instead of|but)\b/)[0];
  const {targetIds}=namedObjectTargets(subjects,positive,{exact:false});
  const named=subjects.filter(e=>targetIds.includes(e.id));
  if(named.length===1){
    const subject=subjectName(named[0]);
    return (['observe','peek','read'].includes(action)?'What do you want to find out about ':'What would you like to do about ')+subject+'? Nothing has changed.';
  }
  const place=visible.find(e=>e.kind==='scene')?.label.replace(/^The /,'the ');
  return 'What would you like to do '+(place?'at '+place:'here')+'? Nothing has changed.';
}
