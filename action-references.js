import {gestureSubject} from './method-analogies.js';
import {sceneReading} from './scene-language.js';
// Resolve ordinary references from public identity and canonical attention,
// never from generated prose, guessed gender, or unavailable world entities.
import {directCommand,commandHead,families,sourceConstraints,explicitExcludedTargets,objectOwnership,sourceActionSlots,TURN_SCOPE,directedOperation} from './action-sources.js';

const normalize=value=>String(value).toLowerCase().replace(/[’‘]/g,"'");
const escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const PERSONAL=new Set(['him','her']);
const GENERIC=new Set(['context','scene','environment','self']);
const LOCAL_ATTENTION=new Set(['observe','listen','peek','read','search']);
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

function compatible(entity,word,capability){
  if(PERSONAL.has(word))return person(entity)&&(!entity.pronouns||entity.pronouns.includes(word));
  if(word==='them')return entity.pronouns?.includes(word)||entity.referenceNumber==='plural';
  // A local feature can supply the location of a follow-up look or search:
  // reeds, a throne, or a known sound need not be cataloged as whole scenes.
  // This preserves their actual identity and established attention order;
  // it does not turn a possession or arbitrary object into a travel target.
  if(word==='there')return place(entity)||LOCAL_ATTENTION.has(capability)&&['object','sound'].includes(entity.kind);
  if(word==='it')return !GENERIC.has(entity.kind)&&(entity.kind!=='route'||capability==='move')&&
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

// Ownership is part of an object's identity. In particular, a carried map
// and a local chart may share an alias without becoming interchangeable. This
// reads only the operative object phrase, never an instrument or a location
// modifier elsewhere in the request. Unfamiliar wording can still be planned;
// the bounded resolver settles explicit ownership, carried collisions, and
// named reading targets before considering which objects are readable.
function ownedPerceptionReference(context,text,capability,{namedTargets=false}={}){
  if(!['observe','listen','peek','read'].includes(capability))return null;
  // Listening at a place establishes the listener's position; it does not
  // name that place as a different sound-producing object.
  if(capability==='listen'&&/^listen\s+(?:at|from|in|within|beside|near|behind)\b/.test(text))return null;
  let phrase=text.match(/^(?:read|inspect|examine|study|observe|check|scan|investigate|watch|survey|look|glance|gaze|peek|peer|listen)\s+(?:(?:at|to|toward|towards|over|into|in|for)\s+)?(.+)$/)?.[1];
  if(!phrase)phrase=text.match(/^take\s+(?:(?:a|another|careful|closer|quick)\s+)*look\s+(?:at\s+)?(.+)$/)?.[1];
  let explicitPerception=!!phrase;
  if(!phrase&&namedTargets){
    const slots=sourceActionSlots({text,start:0,end:text.length,guard:null,families:null},{entities:context.entities||[]});
    if(slots?.length===1&&slots[0].targetText){
      phrase=slots[0].targetText;
      const identity=objectOwnership(context.entities||[],phrase);
      explicitPerception=(context.entities||[]).some(entity=>[entity.label,...entity.aliases||[]].some(alias=>{
        const name=normalize(alias).trim();
        return identity.name===name||! /\b(?:and|or|of|from|with|in|on|at|to)\b/.test(identity.name)&&
          new RegExp('^(?:[a-z-]+\\s+){1,3}'+escape(name)+'$').test(identity.name);
      }));
    }
  }
  // A new verb followed immediately by an explicit possessive still names an
  // object. Leading prepositions, questions and reported intentions do not.
  if(!phrase&&!/^(?:with|without|using|near|beside|behind|from|in|at|on|under|over|before|after|while|when|if|unless|what|who|where|how|why|say|tell|promise|remember|recall)\b/.test(text))
    phrase=text.match(/^[a-z]+\s+((?:my|our|his|her|their|[a-z]+'s)\s+.+)$/)?.[1];
  if(!phrase)return null;
  if(capability==='observe')phrase=phrase.replace(/^(?:the )?contents of /,'');
  phrase=phrase.replace(/[,;]\s*(?:(?:but|and|while)\s+)?(?:without|not|never|do not|don't)\b.*$/,'');
  phrase=phrase.replace(/(?:[,;]\s*|\s+)(?:and then|then|and)\s*$/,'')
    .replace(/[.!?,;]+$/,'').trim();
  // The declared turn-scope suffix qualifies the original restrictions; it
  // does not become part of the inspected object's name.
  phrase=phrase.replace(new RegExp('\\s+'+TURN_SCOPE+'$'),'').trim();
  // A recognized attached restriction is not part of the positive object's
  // name. It remains in the original source for independent execution checks.
  for(const boundary of phrase.matchAll(/[,;]\s*|\s+(?:and|but|while)\s+|\s+(?=without\b)/g)){
    const tail=phrase.slice(boundary.index+boundary[0].length);
    const restriction=sourceConstraints(tail,{entities:context.entities});
    if(restriction.complete&&restriction.constraints.length||explicitExcludedTargets(tail,context.entities||[]).length){
      phrase=phrase.slice(0,boundary.index).trim();break;
    }
  }
  const namedRead=capability==='read'&&/^read\s+/.test(text);
  const namedPerception=namedRead||namedTargets&&explicitPerception;
  // Bare manner and positional phrases do not name a separate object. The
  // existing neutral-reference/focus rules retain those ordinary actions.
  if(/^(?:(?:carefully|closely|quietly|slowly|briefly|again|now)\s*)+$/.test(phrase)||
    /^(?:with|using|from|out|past|back|whatever|what|something|anything)\b/.test(phrase)||/^(?:myself|ourselves)$/.test(phrase))return null;
  const leadingReference=phrase.match(/^(it|them|him|her|this|that|here|there)(?:\s+([a-z]+))?\b/);
  if(leadingReference&&(!['her','this','that'].includes(leadingReference[1])||!leadingReference[2]||
    OBJECT_BOUNDARIES.has(leadingReference[2])||leadingReference[2].endsWith('ly')))return null;
  if(capability==='read')phrase=phrase.replace(/^(?:(?:the|some)\s+)?(?:words|text|writing|markings|letters|inscriptions|notes|runes)\s+(?:on|in)\s+/,'');
  // A player's body, viewpoint and position are not entries in their pack.
  // In particular, peeking one's head out must retain its sensory referent.
  if(/^(?:my|our)\s+(?:own\s+)?(?:head|body|face|eyes?|ears?|hands?|feet|posture|position|cover|surroundings)\b/.test(phrase))return null;
  const ownership=objectOwnership(context.entities||[],phrase
    .replace(/\s+(?:with|using|without|beside|near|behind|under|above|below|toward|towards|before|after)\b.*$/,'')
    .replace(/\s+(?:again|now|instead|carefully|closely|briefly|quietly|slowly)$/,'').trim());
  const carried=ownership.selfNamed,ownerPrefix=ownership.word;
  let stripped=ownership.name;
  if(!stripped||/^(?:it|them|him|her|this|that|here|there)$/.test(stripped))return null;
  const routeNamed=namedPerception&&/\s+route$/.test(stripped);
  if(routeNamed)stripped=stripped.replace(/\s+route$/,'');
  const entities=(context.entities||[]).filter(entity=>publicEntity(entity)&&!GENERIC.has(entity.kind)&&
    (routeNamed?entity.kind==='route':entity.kind!=='route'));
  const matches=entities.map(entity=>({entity,length:Math.max(0,...(entity.aliases||[])
    .filter(alias=>new RegExp('^'+escape(normalize(alias))+'(?:$|\\s+(?:of|from|that|which|i|we)\\b)').test(stripped)||
      namedPerception&&!/\b(?:and|or|of|from|with|in|on|at|to)\b/.test(stripped)&&
        new RegExp('^(?:[a-z-]+\\s+){1,3}'+escape(normalize(alias))+'$').test(stripped)).map(alias=>alias.length))})).filter(match=>match.length);
  // A named tree is still the tree, not the separate cover relation offered
  // by standing behind it. A specifically named parapet can itself be cover.
  const noncover=matches.filter(match=>match.entity.kind!=='cover');
  if(noncover.length)matches.splice(0,matches.length,...noncover);
  if(!matches.length&&!carried&&!ownerPrefix&&
    (['listen','peek'].includes(capability)||/\b(?:that|which|who)\b/.test(stripped)))return null;
  const inventoryMatches=matches.filter(match=>match.entity.owner==='self'||match.entity.id.startsWith('inventory.'));
  const inventoryScope=entity=>entity.owner==='self'||entity.id.startsWith('inventory.');
  const missing=()=>({status:'missing',word:carried?'my':ownerPrefix,kind:'owned-item',candidates:[],
    reason:carried?'Your carried items do not establish that named possession. A nearby object has not been substituted for it.':
      namedPerception&&!ownerPrefix?'No current public object matches that named target. No other object has been substituted for it.':
      'No current public object establishes that named possession. Your carried item has not been substituted for it.'});
  if(!carried&&!inventoryMatches.length&&!namedPerception)return null;
  if(ownership.status==='ambiguous')return {status:'ambiguous',kind:'owned-item',candidates:[],reason:'The owner of that possession is not uniquely established. Name whose object you mean.'};
  if(ownership.status==='missing')return missing();
  let candidates=matches.map(match=>match.entity);
  if(carried)candidates=candidates.filter(inventoryScope);
  else if(ownerPrefix)candidates=candidates.filter(entity=>!inventoryScope(entity)&&entity.owner===ownership.owner);
  else if(candidates.length===1&&!namedPerception)return null;
  if(!candidates.length)return missing();
  if(candidates.length!==1)return {status:'ambiguous',kind:'owned-item',candidates:candidates.map(entity=>entity.id),
    reason:'That name identifies both a carried item and another object here. Specify whose object you mean.'};
  const entity=candidates[0],allowed=context.capabilities?.find(item=>item.id===capability)?.targetIds;
  if(capability&&Array.isArray(context.capabilities)&&!allowed?.includes(entity.id))return {status:'unavailable',target:entity.id,kind:'owned-item',candidates:[entity.id],
    reason:'That reference identifies '+entity.label+', but this action is not available for that target.'};
  return {status:'resolved',target:entity.id,kind:'owned-item',word:carried?'my':ownerPrefix};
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
      if(Array.isArray(event.referenceTrail))for(const id of [...event.referenceTrail].reverse())add(id);
      add(attention?.after);
      if(!Array.isArray(event.referenceTrail))addUnordered((event.entities||[]).filter(id=>typeof id==='string'&&id.startsWith(state.scene+'.')));
      break;
    }
    if(event.scene!==state.scene)continue;
    // The explicit trail preserves repeated attention (A, B, A) truthfully.
    // An older event's entities are a set, so their order is never treated as
    // evidence. Full canonical IDs remain usable as an unordered candidate
    // group; action/outcome prose and unscoped names are not interpreted.
    if(Array.isArray(event.referenceTrail))for(const id of [...event.referenceTrail].reverse())add(id);
    add(attention?.after);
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

function readinessReference(context,raw){
  const text=commandHead(String(raw)),positive=text.split(/\s+(?:without|but\s+not|not)\b/)[0].replace(/[,;]+$/,'').trim();
  const body=/^(?:myself|ourselves|(?:up\s+)?(?:my|our)\s+(?:guard|body|arms?|hands?|fists?|feet|stance|balance|breathing))\b/;
  const unsupported=()=>({status:'unavailable',kind:'equipment-method',candidates:[],
    reason:'That equipment method is not an available owned-weapon readiness action. Drawing, equipping, loading, aiming or firing has not been carried out.'});
  // Direct drawing, unsheathing and wielding share the readiness operation
  // only for an existing owned authored weapon. Nested equipment requests,
  // assumed preparation and distinct instrument methods stay protected.
  if(/^(?:equip|load|aim|fire|shoot)\b/.test(positive)||
    /\b(?:to|and|then)\s+(?:draw|unsheathe|wield|equip|load|aim|fire|shoot)\b/.test(positive)||
    /\b(?:drawn|loaded|aimed)\b/.test(positive))return unsupported();
  const directWeapon=/^(?:draw|unsheathe|wield)\b/.test(positive);
  const instrument=positive.match(/\b(?:with|using)\s+(.+)$/)?.[1];
  if(instrument&&!body.test(instrument)&&!/^(?:care|caution|courage|determination|confidence|patience|resolve)\b/.test(instrument))return unsupported();
  const object=positive.match(/^(?:brace|prepare|ready|steady|raise|lift|lower|drop|hold|bring|brandish|keep|draw|unsheathe|wield)\s+(.+)$/)?.[1];
  if(!object||body.test(object)||/^(?:to|for)\b/.test(object))return directWeapon?unsupported():{status:'none'};
  const phrase=object.replace(/\s+(?:up|out|between|across|in|at|for|to|towards?|against|beside|near|with|using|behind|without)\b.*$/,'').replace(/[.!?,;]+$/,'').trim();
  let candidates=[];
  if(/^(?:it|this|that)$/.test(phrase)){
    const reference=resolveActionReference(context,raw,{capability:'observe',namedTargets:true});
    if(reference.status!=='resolved')return reference;
    candidates=(context.entities||[]).filter(entity=>entity.id===reference.target);
  }else {
    const ownership=objectOwnership(context.entities||[],phrase);
    if(['missing','ambiguous'].includes(ownership.status))return unsupported();
    candidates=(context.entities||[]).filter(entity=>publicEntity(entity)&&
      (!ownership.owner||(entity.owner||(entity.id.startsWith('inventory.')?'self':null))===ownership.owner)&&
      [entity.label,...entity.aliases||[]].some(alias=>{
        const name=normalize(alias).trim();
        if(name===ownership.name)return true;
        // An authored label adjective may qualify an authored alias: the
        // rusty sword is also a rusty blade, without acquiring a new property.
        if(!ownership.name.endsWith(' '+name))return false;
        const descriptors=ownership.name.slice(0,-name.length).trim().split(/\s+/);
        const labelWords=new Set(normalize(entity.label).split(/\s+/));
        return descriptors.length>0&&descriptors.every(word=>labelWords.has(word));
      }));
  }
  if(candidates.length!==1)return unsupported();
  const entity=candidates[0],allowed=context.capabilities?.find(entry=>entry.id==='ready')?.targetIds;
  if(entity.owner!=='self'||!entity.capabilities?.includes('ready')||!allowed?.includes(entity.id))return unsupported();
  return {status:'resolved',kind:'owned-weapon',target:entity.id};
}

/**
 * A resolved reference is a public identity, not permission to perform a
 * capability. Callers still validate the pair and method against current state.
 * Named objects and possessive/determiner phrases do not acquire a new target.
 */
export function resolveActionReference(context,raw,{capability,namedTargets=false}={}){
  if(['ready','relax'].includes(capability))return readinessReference(context,raw);
  if(['stand','crouch','lie_down','rest'].includes(capability))return {status:'none'};
  if(namedTargets&&['observe','read','peek','listen'].includes(capability)){
    const gesture=gestureSubject(raw,context.entities||[]);
    if(gesture?.allows(capability))return {status:'resolved',target:gesture.target,kind:'described',word:null};
    const sense=sceneReading(directCommand(raw),context.entities||[]);
    if(sense?.ambiguous)return {status:'ambiguous',reason:'Which do you mean — '+sense.candidates.map(e=>e.label.toLowerCase()).join(' or ')+'?'};
    if(sense?.methods.includes(capability))return {status:'resolved',target:sense.target,kind:'described',word:null};
  }
  const directed=directedOperation(raw,context.entities||[]);
  if(directed&&directed.capability===capability)
    return {status:'resolved',kind:'directed',target:directed.target};
  // Instrument-first syntax supplies its target through the operative verb:
  // "use it to open the hatch" refers to the hatch, not to the instrument.
  // The caller keeps the complete original source for method validation.
  const text=operativeReferenceText(String(raw)),references=[];
  const owned=ownedPerceptionReference(context,text,capability,{namedTargets});
  if(owned)return owned;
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
  const resolved=(entity,word,kind)=>{
    // Following a known cue uses only its authored route association. Looking
    // or listening still addresses the cue itself. A missing route cannot be
    // replaced with another available destination.
    if(capability==='move'&&typeof entity.routeTarget==='string'){
      const route=visible.find(item=>item.id===entity.routeTarget&&item.kind==='route');
      if(route&&allowed?.includes(route.id))return {status:'resolved',target:route.id,word,kind};
    }
    return capability&&Array.isArray(context.capabilities)&&!allowed?.includes(entity.id)?
      {status:'unavailable',target:entity.id,word,kind,reason:'That reference identifies '+entity.label+', but this action is not available for that target.',candidates:[entity.id]}:
      {status:'resolved',target:entity.id,word,kind};
  };
  if(word==='here'){
    const entity=visible.find(item=>item.id==='here');
    return entity?resolved(entity,word,'place'):
      {status:'missing',word,reason:'Here means your current location; it does not identify a different destination.',candidates:[]};
  }
  const candidates=visible.filter(entity=>compatible(entity,word,capability));
  const byId=new Map(candidates.map(entity=>[entity.id,entity]));
  // Earlier descriptive clauses may establish a public antecedent within this
  // submitted turn. The engine supplies these IDs; they are not world facts,
  // saved attention, model-provided targets, or evidence from generated prose.
  const discourse=context.discourseReferences||[];
  // A discovery can introduce a newer object while attention stays on the
  // inspected feature. Honor its recorded chronology, never whichever object
  // happens to support the requested capability. Explicit perceptual repeats
  // and local "there" keep the player's inspected viewpoint.
  const repeat=LOCAL_ATTENTION.has(capability)&&(/\b(?:again|once more)\b/.test(text)||word==='there');
  const history=context.referenceHistory||[];
  // A default/legacy focus absent from the ordered record still outranks old
  // incidental entity sets (for example, cover taken beside an unseen noise).
  const recordedFocus=history.some(entry=>entry===context.focus);
  const recent=[...discourse,...(repeat||!recordedFocus?[context.focus,...history]:[...history,context.focus])];
  const kind=PERSONAL.has(word)?'person':word==='there'?'place':word==='them'?'plural-or-person':'neutral';
  for(const [index,entry] of recent.entries()){
    // An empty in-turn group means the descriptive subject was not grounded.
    // Do not replace an absent subject with a convenient older focus target.
    if(index<discourse.length&&Array.isArray(entry)&&entry.length===0)
      return {status:'missing',word,kind,candidates:[],reason:'The mentioned subject is not established here; it has not been replaced with another target.'};
    const matches=[];
    for(const id of Array.isArray(entry)?entry:[entry]){
      if(byId.has(id)){matches.push({id,entity:byId.get(id)});continue;}
      const known=context.entities?.find(entity=>entity.id===id);
      if(known&&!publicEntity(known)&&compatible(known,word,capability)||!known&&typeof id==='string'&&id.startsWith('inventory.')&&['it','this','that','them'].includes(word))matches.push({id,entity:null});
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
