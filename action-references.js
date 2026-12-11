// Resolve ordinary references from public identity and canonical attention,
// never from generated prose, guessed gender, or unavailable world entities.
import {commandHead,families} from './action-sources.js';

const normalize=value=>String(value).toLowerCase().replace(/[’‘]/g,"'");
const escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const PERSONAL=new Set(['him','her']);
const GENERIC=new Set(['context','scene','environment','self']);
// Closed grammatical classes delimit an object pronoun from a following
// modifier. Otherwise her/this/that may introduce a noun phrase, which must
// retain its own target (including an unfamiliar noun) rather than become a
// person merely because its determiner can also be a pronoun.
const OBJECT_BOUNDARIES=new Set([
  'aboard','about','above','across','after','against','along','alongside','amid','among','around','as','at',
  'before','behind','below','beneath','beside','between','beyond','by','despite','down','during','except',
  'for','from','in','inside','into','near','of','off','on','onto','opposite','out','outside','over','past',
  'through','throughout','to','toward','towards','under','underneath','until','up','upon','via','with','within','without',
  'is','was','does','did','seems','looks','while','again','now','then','and','or','too'
]);
const publicEntity=entity=>entity&&entity.visible!==false&&typeof entity.id==='string';
const person=entity=>['actor','body'].includes(entity.kind);
const place=entity=>['scene','environment','route','cover'].includes(entity.kind);

function compatible(entity,word){
  if(PERSONAL.has(word))return person(entity)&&(!entity.pronouns||entity.pronouns.includes(word));
  if(word==='them')return entity.pronouns?.includes(word)||entity.referenceNumber==='plural';
  if(word==='there')return place(entity);
  if(word==='it')return !GENERIC.has(entity.kind)&&entity.kind!=='route'&&
    (person(entity)?entity.pronouns?.includes(word):entity.pronouns?.includes(word)||entity.referenceNumber!=='plural');
  return !GENERIC.has(entity.kind); // bare this/that may refer to a person or thing
}

function mentionedBefore(context,text,reference){
  const found=[];
  for(const entity of context.entities||[]){
    if(!publicEntity(entity)||GENERIC.has(entity.kind))continue;
    for(const alias of entity.aliases||[]){
      const name=normalize(alias);if(!name||/^(?:him|her|it|them|this|that|here|there)$/.test(name))continue;
      for(const match of text.matchAll(new RegExp('(?<![\\p{L}\\p{N}_])'+escape(name)+'(?![\\p{L}\\p{N}_])','gu'))){
        if(match.index<reference.index)found.push({end:match.index+match[0].length,id:entity.id});
      }
    }
  }
  return found.sort((a,b)=>b.end-a.end)[0]||null;
}

function operativeReferenceText(raw){
  const text=commandHead(raw);
  if(families(text))return text;
  // A leading modifier can mention a person, place, or instrument without
  // making it the affected object. A clear command after its clause boundary
  // supplies that object. The complete original source still goes through
  // method and constraint validation; no modifier is discarded from execution.
  // Do not strip a prefix that already starts an independent known action.
  for(const boundary of text.matchAll(/,\s*|\b(?:i|we)\s+/g)){
    const start=boundary[0].startsWith(',')?boundary.index+boundary[0].length:boundary.index;
    const command=commandHead(text.slice(start));
    if(families(command))return command;
  }
  return text;
}

/**
 * Newest-first canonical referents in this visit. An array entry is an
 * unordered group from an older event whose entity set lost target chronology.
 * Such a group cannot supply an arbitrary winner for a later pronoun.
 */
export function canonicalReferenceHistory(state,entities){
  const known=new Set((entities||[]).map(entity=>entity.id)),ids=[],seen=new Set();
  const eligible=id=>typeof id==='string'&&(known.has(id)||id.startsWith('inventory.')||id.startsWith(state.scene+'.'))&&!seen.has(id);
  const add=id=>{if(eligible(id)){seen.add(id);ids.push(id);}};
  const addUnordered=values=>{
    const group=[...new Set(values)].filter(eligible);
    for(const id of group)seen.add(id);
    if(group.length)ids.push(group.length===1?group[0]:group);
  };
  const events=state.memory?.events||[];
  for(let index=events.length-1;index>=0&&ids.length<32;index--){
    const event=events[index];
    const arrival=event.changes?.find(change=>change.field==='scene'&&change.after===state.scene&&change.before!==state.scene);
    const attention=event.changes?.find(change=>change.field==='flags.focusId');
    if(arrival){
      // A turn may travel and then inspect its destination. The engine resets
      // the ordered trail at the move, so these entries belong to this visit.
      // Consume that post-arrival evidence before excluding the earlier visit.
      add(attention?.after);
      if(Array.isArray(event.referenceTrail))for(const id of [...event.referenceTrail].reverse())add(id);
      else addUnordered((event.entities||[]).filter(id=>typeof id==='string'&&id.startsWith(state.scene+'.')));
      break;
    }
    if(event.scene!==state.scene)continue;
    add(attention?.after);
    // The explicit trail preserves repeated attention (A, B, A) truthfully.
    // An older event's entities are a set, so their order is never treated as
    // evidence. Full canonical IDs remain usable as an unordered candidate
    // group; action/outcome prose and unscoped names are not interpreted.
    if(Array.isArray(event.referenceTrail))for(const id of [...event.referenceTrail].reverse())add(id);
    addUnordered(event.entities||[]);
    add(attention?.before); // the last saved focus can predate durable events
  }
  return ids;
}

export function rememberReference(context,target){
  if(!context.entities?.some(entity=>publicEntity(entity)&&entity.id===target))return;
  context.focus=target;
  context.referenceHistory=[target,...(context.referenceHistory||[]).flatMap(entry=>{
    if(!Array.isArray(entry))return entry===target?[]:[entry];
    const remaining=entry.filter(id=>id!==target);
    return remaining.length?[remaining.length===1?remaining[0]:remaining]:[];
  })].slice(0,32);
}

/**
 * A resolved reference is a public identity, not permission to perform a
 * capability. Callers still validate the pair and method against current state.
 * Named objects and possessive/determiner phrases do not acquire a new target.
 */
export function resolveActionReference(context,raw,{capability}={}){
  if(['stand','crouch','lie_down','rest'].includes(capability))return {status:'none'};
  // Instrument-first syntax supplies its target through the operative verb:
  // "use it to open the hatch" refers to the hatch, not to the instrument.
  // The caller keeps the complete original source for method validation.
  const text=operativeReferenceText(String(raw)),references=[];
  for(const match of text.matchAll(/\b(him|her|it|them|this|that|here|there)\b/g)){
    const next=text.slice(match.index+match[0].length).trimStart().match(/^([a-z]+)\b/)?.[1];
    if(['her','this','that'].includes(match[1])&&next&&
      !OBJECT_BOUNDARIES.has(next)&&!next.endsWith('ly'))continue;
    references.push({word:match[1],index:match.index});
  }
  // A trailing local adverb qualifies the action, not a second object:
  // "look at him here" retains the personal target. Explicit coordinated
  // references such as "look at him and there" remain unresolved together.
  if(references.some(reference=>!['here','there'].includes(reference.word))){
    for(let index=references.length-1;index>=0;index--){
      const reference=references[index];
      if(['here','there'].includes(reference.word)&&! /\b(?:and|or)\s*$/.test(text.slice(0,reference.index)))references.splice(index,1);
    }
  }
  if(!references.length)return {status:'none'};
  const first=references[0],named=mentionedBefore(context,text,first);
  const namedAnywhere=mentionedBefore(context,text,{index:Number.POSITIVE_INFINITY});
  if(!families(text)&&namedAnywhere?.end>first.index&&
    /,\s*|\b(?:i|we)\s+/.test(text.slice(first.index+first.word.length,namedAnywhere.end)))
    return {status:'none'}; // uncertain modifier scope cannot replace a later explicit noun
  if(['here','there'].includes(first.word)&&namedAnywhere){
    const between=text.slice(Math.min(first.index,namedAnywhere.end),Math.max(first.index,namedAnywhere.end));
    if(/\b(?:and|or)\b/.test(between))return {status:'ambiguous',reason:'This names more than one target; they need separate action steps.',candidates:[]};
    return {status:'none'}; // a local/origin adverb never replaces a named object
  }
  if(named){
    if(/\b(?:and|or)\s*$/.test(text.slice(named.end,first.index)))
      return {status:'ambiguous',reason:'This names more than one target; they need separate action steps.',candidates:[]};
    return {status:'none'};
  }
  if(new Set(references.map(reference=>reference.word)).size>1)
    return {status:'ambiguous',reason:'These references do not identify one target for this step.',candidates:[]};
  const word=first.word;
  if(word==='here'&&capability==='conceal')return {status:'none'};
  const allowed=context.capabilities?.find(item=>item.id===capability)?.targetIds;
  const visible=(context.entities||[]).filter(publicEntity);
  const resolved=(entity,word,kind)=>allowed&&!allowed.includes(entity.id)?
    {status:'unavailable',target:entity.id,word,kind,reason:'That reference identifies '+entity.label+', but this action is not available for that target.',candidates:[entity.id]}:
    {status:'resolved',target:entity.id,word,kind};
  if(word==='here'){
    const entity=visible.find(item=>item.id==='here');
    return entity?resolved(entity,word,'place'):
      {status:'missing',word,reason:'Here means your current location; it does not identify a different destination.',candidates:[]};
  }
  const candidates=visible.filter(entity=>compatible(entity,word));
  const byId=new Map(candidates.map(entity=>[entity.id,entity]));
  const recent=[context.focus,...(context.referenceHistory||[])];
  const kind=PERSONAL.has(word)?'person':word==='there'?'place':word==='them'?'plural-or-person':'neutral';
  for(const entry of recent){
    const matches=[];
    for(const id of Array.isArray(entry)?entry:[entry]){
      if(byId.has(id)){matches.push({id,entity:byId.get(id)});continue;}
      const known=context.entities?.find(entity=>entity.id===id);
      if(known&&!publicEntity(known)&&compatible(known,word)||!known&&typeof id==='string'&&id.startsWith('inventory.')&&['it','this','that','them'].includes(word))matches.push({id,entity:null});
    }
    if(matches.length>1)return {status:'ambiguous',word,kind,candidates:matches.map(match=>match.id),
      reason:'Several established referents fit, and the older record does not preserve their order. Name the object or person you mean.'};
    if(matches.length===1)return matches[0].entity?resolved(matches[0].entity,word,kind):
      {status:'missing',word,kind,candidates:[],reason:'The established referent is no longer available here; it has not been replaced with another target.'};
  }
  // A personal pronoun can identify the sole compatible present person.
  // Neutral/plural/place references need an established referent; catalog
  // availability alone is never a reason to pick a random object or route.
  if(PERSONAL.has(word)&&candidates.length===1)return resolved(candidates[0],word,kind);
  return {status:candidates.length?'ambiguous':'missing',word,kind,candidates:candidates.map(entity=>entity.id),
    reason:PERSONAL.has(word)?'That personal reference does not identify one compatible person present here.':
      'That reference has no single established target here. Name the object or place you mean.'};
}
