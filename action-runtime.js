// Shared interaction context and a fast path for ordinary perception/posture.
// Unfamiliar language is interpreted by the structured planner, using this same
// catalog. Neither path accepts model-written state or invented scene entities.
import {carriedForm} from './world-bible.js';
import {getSceneAffordances,getActionBinding,actionContracts} from './world-affordances.js';
import {immediateTollHandover,explicitExcludedTargets,createSourceClauses,readinessCapability,sourceActionSlots,directCommand,directedOperation,namedObjectTargets,isLocalCall} from './action-sources.js';
import {canonicalReferenceHistory,resolveActionReference,rememberReference} from './action-references.js';

const PERCEPTION=new Set(['observe','listen','peek','read']);
const GUARDED=new Set(['question','cancelled','statement','promise','conditional','memory','ambiguous']);
const normalize=value=>String(value).toLowerCase().replace(/[’‘]/g,"'").replace(/\bobseve\b/g,'observe').replace(/\bexmaine\b/g,'examine')
  .replace(/\b(crouching|peeking|listening|looking|hiding)\b/g,word=>({crouching:'crouch',peeking:'peek',listening:'listen',looking:'look',hiding:'hide'}[word]));
const escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const matches=(text,alias)=>new RegExp('\\b'+escape(normalize(alias))+'\\b').test(text);
export const isBroadSurvey=input=>/\b(surroundings|around me|look around|peek around|whole (?:area|room|scene))\b/i.test(String(input));

// Scope independently phrased requests before classifying the complete turn.
// Quoted punctuation belongs to speech, and a trailing "but stay here" or
// "without using ..." remains a constraint on its own action.
export function splitActionClauses(input){
  const raw=String(input),masked=raw.split('');let quote=null;
  for(let i=0;i<raw.length;i++){
    const c=raw[i],apostrophe=(c==="'"||c==='’')&&/[\p{L}\p{N}]/u.test(raw[i-1]||'')&&/[\p{L}\p{N}]/u.test(raw[i+1]||'');
    if(quote){masked[i]=' ';if(c===quote||quote==='“'&&c==='”'||quote==='‘'&&c==='’')quote=null;continue;}
    if(c==='"'||c==='“'||c==='‘'||c==="'"&&!apostrophe){quote=c;masked[i]=' ';}
  }
  const starts='(?:i|we|if|unless|please|look|listen|peek|peer|inspect|examine|observe|read|go|walk|move|enter|return|leave|descend|take|pay|attack|shoot|force|open|hide|crouch|stand)\\b';
  const separator=new RegExp(';\\s*(?='+starts+')|(?<=[.!?])\\s+(?='+starts+')|\\s+(?:but|and then|then)\\s+(?=(?:i|we)\\b)','gi');
  const boundaries=[...masked.join('').matchAll(separator)];
  if(!boundaries.length)return [raw.trim()];
  const clauses=[];let from=0;
  for(const match of boundaries){const text=raw.slice(from,match.index).trim();if(text)clauses.push(text);from=match.index+match[0].length;}
  const last=raw.slice(from).trim();if(last)clauses.push(last);
  return clauses;
}

// Named supernatural methods need an actual character capability. A model may
// not replace an unavailable power with a different physical operation. This
// boundary is capability-based so later authored skills can enable the method.
export function unavailableMethod(state,input){
  const text=normalize(input),available=new Set(getSceneAffordances(state).capabilities.map(c=>c.id));
  const method=text.match(/(?:^|[;,]|\b(?:and|then)\b)\s*(?:please\s+)?(?:i\s+)?(?:(?:will|try to|attempt to|want to|decide to|choose to|begin to|start to|am going to)\s+)?(?:(?:[a-z]+ly|please)\s+)?(conjure|summon|teleport|levitate|fly|cast (?:a |the |my )?spell|turn invisible)\b/);
  if(!method)return null;
  const family=method[1].startsWith('cast')?'cast':method[1]==='turn invisible'?'invisibility':method[1];
  if(available.has(family))return null;
  const label=({conjure:'conjuring',summon:'summoning',teleport:'teleportation',levitate:'levitation',fly:'flight',cast:'spellcasting'})[family]||family;
  return 'Your character has no established '+label+' ability available here. The attempt does not create an item, move you, or substitute a different physical action.';
}

export function interactionContext(state){
  const context=getSceneAffordances(state);
  const publicIds=new Set(context.entities.filter(e=>e.visible).map(e=>e.id));
  const recent=[];
  // A polished narration is never evidence, even when it is the last message.
  for(let i=0;i<(state.history||[]).length-1;i++){
    const action=state.history[i],outcome=state.history[i+1];
    if(action.role==='player'&&outcome.role==='narrator'&&typeof outcome.canonical==='string')
      recent.push({action:action.text,outcome:outcome.canonical});
  }
  const records=recent.length?recent:(state.memory?.events||[]).map(e=>({action:e.action,outcome:e.outcome}));
  return {...context,operations:actionContracts(state),posture:state.flags.posture||'standing',combatReady:state.flags.combatReady===true,readiedWeapon:state.flags.readiedWeapon??null,
    coverId:publicIds.has(state.flags.coverId)?state.flags.coverId:null,
    focus:publicIds.has(state.flags.focusId)?state.flags.focusId:context.focus,
    referenceHistory:canonicalReferenceHistory(state,context.entities),
    recent:records.slice(-4)};
}

function capabilityFor(text){
  const readiness=readinessCapability(text);if(readiness)return readiness;
  // An observation of a dangerous object must not become an attempt to use it.
  const actions=text.replace(/\btake\s+(?:some\s+)?cover\b/g,'hide').replace(/\btake (?:a |another |one more )?look\b/g,'look').replace(/\blower myself\b/g,'crouch');
  if(/\b(attack|strike|shoot|kill|take|grab|pay|release|lower|repair|force|eat|destroy|steal)\b/.test(actions))return null;
  if(/\b(hide|conceal|take cover|seek cover|get out of sight|stay hidden|remain hidden|keep hidden|duck (?:down|behind)|dive (?:behind|for cover))\b|\bcrawl\b.*\bbehind\b/.test(text))return 'conceal';
  if(!/\bstand still\b/.test(text)&&/\b(stand|straighten|rise to my feet|get (?:back )?to my feet)\b/.test(text))return 'stand';
  if(/\b(lie|lay)\s+(?:myself\s+)?(?:down|flat|prone)\b|\b(flatten myself|get flat|go prone)\b/.test(text))return 'lie_down';
  if(/\b(crouch|squat|kneel|get down|lower myself)\b/.test(text))return 'crouch';
  if(/\b(peek|peer|peep)\b|\b(?:poke|stick|raise|lift|tilt|turn)\s+(?:my|the)\s+head\b/.test(text))return 'peek';
  if(/\b(listen|hear|cock (?:my|an) ear)\b/.test(text))return 'listen';
  if(/\bread\b/.test(text))return 'read';
  if(/\b(look|inspect|examine|study|observe|check|scan|investigate|watch|survey|glance|gaze)\b/.test(text))return 'observe';
  return null;
}

function unexplainedWords(text){
  return text.replace(/\b(?:now|right now|at this moment)\b/g,'')
    .replace(/\b(?:i|my|me|we|our|the|a|an|to|at|in|on|from|for|of|out|up|down|over|around|about|and|just|enough|see|what|is|here|there|please|take|have|get|trying|try|want|can|do|begin|start|once|more|again|back|away|very|as|far|possible|only|carefully|careful|cautiously|cautious|quickly|quietly|slowly|closely|close|briefly|gently|really|better|look|looking|inspect|examine|study|observe|check|scan|investigate|watch|survey|glance|gaze|peek|peer|peep|listen|hear|whole|another|closer|surroundings|surrounding|area|place|scene|cover|hiding|hidden|head|body|eyes|ear|ears|nearby|view|position|standing|crouched|prone|current|raise|lift|poke|stick|tilt|turn|without|leaving|moving|it|him|her|them|his|its|this|that|whatever|toward|towards|hide|conceal|behind|under|inside|within|into|instead|stand|upright|straighten|rise|feet|crouch|squat|kneel|lower|myself|lie|lay|flat|flatten|duck|dive|seek|sight|stay|remain|keep|crawl|stop)\b/g,'')
    .replace(/[^a-z0-9]/g,'');
}

function fullyCovered(context,target,text){
  if(target==='self'&&readinessCapability(text))return true;
  const entity=context.entities.find(item=>item.id===target);
  let remainder=text.replace(/\bread\b/g,'');
  if(entity?.owner==='self'||entity?.id.startsWith('inventory.'))
    remainder=remainder.replace(/\b(?:in|inside|from)\s+(?:my|our)\s+(?:pack|backpack|bag|inventory)\b/g,'');
  const owner=context.entities.find(item=>item.id===entity?.owner);
  if(owner)for(const alias of owner.aliases||[])
    remainder=remainder.replace(new RegExp('\\b'+escape(normalize(alias))+"'s\\b",'g'),'');
  for(const alias of [...(entity?.aliases||[])].sort((a,b)=>b.length-a.length)){
    remainder=remainder.replace(new RegExp('\\b'+escape(normalize(alias))+'\\b','g'),' ');
  }
  // A fast match must account for the whole positive clause. Recognizing one
  // noun is insufficient when an independent action, another object or an
  // unexplained qualifier remains. Such requests belong to the PC interpreter.
  return !unexplainedWords(remainder);
}

function positivePerceptionClause(context,chunk){
  const boundary=chunk.match(/\s+(?:without\b|[,;]?\s*not\b|but\s+not\b)/);
  if(!boundary)return chunk;
  const positive=chunk.slice(0,boundary.index).trim(),negative=chunk.slice(boundary.index).trim();
  if(/^(?:without|not)\s+(?:moving|leaving (?:my |the )?(?:cover|position|hiding))[.!?]*$/.test(negative))return positive;
  // A simple excluded public noun is understood. An arbitrary negative action
  // is not discarded merely because it follows "without".
  const noun=negative.replace(/^(?:but\s+)?not\s+(?:(?:the|a|an|my)\s+)?/,'').replace(/[.!?]+$/,'').trim();
  if(noun!==negative&&context.entities.some(entity=>entity.visible&&entity.aliases?.some(alias=>normalize(alias)===noun)))return positive;
  return null;
}

function targetFor(context,capability,text){
  const allowed=context.capabilities.find(c=>c.id===capability)?.targetIds||[];
  if(['ready','relax'].includes(capability))
    return allowed.includes('self')&&resolveActionReference(context,text,{capability}).status==='none'?'self':null;
  if(['stand','crouch','lie_down'].includes(capability))return allowed.includes('self')?'self':null;
  const candidates=context.entities.filter(e=>e.visible&&allowed.includes(e.id));
  if(capability==='conceal'){
    // Cover is local and physical; taking cover does not move to another scene.
    if(/\b(toward|towards|into|to)\b.*\b(bridge|valley|camp|tower|fortress|chapel|vault|forest)\b/.test(text))return null;
    if(/\b(?:hide|conceal)\s+(?:my|the|a|an)\s+(?!body\b|head\b|face\b|self\b)\w+/.test(text))return null;
    const covers=candidates.filter(e=>e.kind==='cover');
    const named=covers.find(e=>e.aliases?.some(a=>matches(text,a)));
    if(/\b(behind|under|inside|within)\b/.test(text)&&!named)return null;
    return named?.id||covers[0]?.id||null;
  }
  if(isBroadSurvey(text)&&allowed.includes('here'))return 'here';
  const reference=resolveActionReference(context,text,{capability,namedTargets:true});
  if(reference.status==='resolved')return reference.target;
  if(reference.status==='ambiguous'&&['it','this','that'].includes(reference.word)&&allowed.includes('here'))return 'here';
  if(reference.status!=='none')return null;
  const named=candidates.filter(e=>!['self','context','scene','environment','cover','route'].includes(e.kind))
    .map(e=>({entity:e,length:Math.max(0,...(e.aliases||[]).filter(a=>matches(text,a)).map(a=>a.length))}))
    .filter(x=>x.length>0).sort((a,b)=>b.length-a.length);
  if(named.length){
    if(named[0].entity.kind==='item'&&/\b(?:ogre|gorren|mara|hunter)'s\b/.test(text))return null;
    // A longer, exact alias wins; equally specific distinct objects require the
    // planner to preserve the player's intended targets instead of guessing.
    if(named.length>1&&named[0].length===named[1].length&&named[0].entity.id!==named[1].entity.id)return null;
    return named[0].entity.id;
  }
  if(/\b(behind me|behind us|back toward the (?:noise|sound)|snapp(?:ed|ing) (?:that |the )?branch)\b/.test(text)&&allowed.includes('crossroads.noise'))return 'crossroads.noise';
  // Only genuinely general observations use the current surroundings. Unknown
  // named objects stay unresolved so they can never become invented canon.
  const remainder=unexplainedWords(text);
  if(remainder)return null;
  if(capability==='peek'&&!/\b(around|surroundings|area|scene)\b/.test(text)&&allowed.includes(context.focus))return context.focus;
  return allowed.includes('here')?'here':allowed.includes(`${context.scene}.scene`)?`${context.scene}.scene`:null;
}

export function naturalActionPlan(state,input,guardedKind){
  if(GUARDED.has(guardedKind))return null;
  const text=normalize(input).trim();
  // A conditional or quotation cannot be promoted to an order by splitting it.
  if(/\b(if|unless|would|might|could|consider|imagine)\b|["“”]/.test(text))return null;
  const chunks=text.split(/\s*;\s*|\s+then\s+|\s+(?:and|while)\s+(?=(?:i\s+)?(?:carefully\s+|quietly\s+|slowly\s+)?(?:look|listen|peek|peer|read|inspect|examine|observe|glance|stand|crouch|hide|lie|lay|raise|lift|turn|poke|stick|brace|prepare|ready|steady|keep|hold|adopt|assume|relax|lower|drop|stop|stay|remain|get|become|take)\b)/).map(s=>s.trim()).filter(Boolean);
  if(!chunks.length||chunks.length>4)return null;
  const context=interactionContext(state),steps=[];
  for(const chunk of chunks){
    // A negative qualifier names what must not be done or examined. Keep it
    // in the original request for execution checks, but don't use its nouns
    // as the positive observation target.
    const positive=positivePerceptionClause(context,chunk);if(positive===null)return null;
    const capability=capabilityFor(positive);if(!capability)return null;
    const target=targetFor(context,capability,positive);if(!target)return null;
    if(explicitExcludedTargets(chunk,context.entities).includes(target))return null;
    if(!fullyCovered(context,target,positive))return null;
    steps.push({capability,target});
    if(PERCEPTION.has(capability)&&target!=='here'&&!target.endsWith('.scene')&&!target.endsWith('.environment'))rememberReference(context,target);
  }
  return {mode:'attempt',steps};
}

// Recognize only complete, publicly grounded source slots. They still go
// through the ordinary v2 parser, precommit coverage and ordered simulation.
// Unknown qualifiers, hidden objects and unsupported suffixes defer the
// entire request to the contextual planner, never a pre-executed prefix.
function groundedSlot(context,slot){
  if(slot.methodRanges||slot.sharedVerb)return null;
  const {entities}=context,head=directCommand(slot.text);
  if(!head)return null;
  if(immediateTollHandover(slot.text)&&entities.some(e=>e.visible&&e.id==='bridge.ogre'&&e.capabilities.includes('pay')))
    return {capability:'pay',target:'bridge.ogre'};
  const directed=directedOperation(slot.text,entities);
  if(directed)return directed;
  const preparation=readinessCapability(head);
  if(preparation)return {capability:preparation,target:'self'};
  if(/^(?:draw|ready|unsheathe|wield|raise) (?!it\b|this\b|that\b)[a-z -]+$/.test(head)&&
    !/\b(?:and|or|with|without|then|to|for|from|before|after|while|against|in|at|up|out|across|beside|near|between|behind)\b/.test(head)){
    const reference=resolveActionReference(context,head,{capability:'ready'});
    if(reference.status==='resolved')return {capability:'ready',target:reference.target};
  }
  if(/^(?:take|pick up|grab|lift) (?:the )?(?:cracked )?(?:clay )?(?:bowl|container) with (?:the )?(?:coins|crowns) (?:still )?inside$/.test(head)&&
    entities.some(e=>e.id==='valley.bowl'&&e.visible))return {capability:'take',target:'valley.bowl'};
  const simple=/^(take|lift|collect|grab|pick up|search|investigate|inspect|study|examine|observe|look at|check) (.+?)(?: again| once more)?$/.exec(head);
  if(!simple||/\b(?:one|two|three|some|all|half|each|every|\d+)\b/.test(simple[2]))return null;
  const matches=namedObjectTargets(entities,simple[2]).targetIds.map(id=>entities.find(e=>e.id===id)).filter(e=>e.kind!=='cover');
  if(matches.length!==1)return null;
  const capability=simple[1]==='search'?'search':/^(?:take|lift|collect|grab|pick up)$/.test(simple[1])?'take':'observe';
  return matches[0].capabilities.includes(capability)?{capability,target:matches[0].id}:null;
}

export function groundedActionPlan(state,sources){
  const context=getSceneAffordances(state),steps=[],clauses={};
  let traveled=false;
  for(const source of sources){
    clauses[source.id]=source.guard||'attempt';
    if(source.guard){
      if(source.guard==='constraint'||source.guard==='statement'&&isLocalCall(source.text)||
        traveled&&['statement','promise'].includes(source.guard))continue;
      return null;
    }
    const slots=sourceActionSlots(source,context);
    if(!slots?.length)return null;
    for(const slot of slots){
      if(steps.length>=4)return null;
      // Only an explicitly local view is portable across travel. The
      // executor resolves "here" after travel succeeds, at that step.
      const prior=steps.at(-1);
      const inspectPickup=prior?.capability==='take'&&carriedForm(prior.target)&&
        /^(?:(?:investigate|inspect|study|examine|observe|look at|check) it|look it over)$/.test(directCommand(slot.text));
      const operation=inspectPickup?{capability:'observe',target:prior.target}:traveled&&/^(?:look|peek) around$/.test(directCommand(slot.text))?
        {capability:directCommand(slot.text).startsWith('peek')?'peek':'observe',target:'here'}:groundedSlot(context,slot);
      if(!operation)return null;
      if(traveled&&operation.target!=='here')return null;
      steps.push({source:source.id,...operation});
      if(operation.capability==='move')traveled=true;
    }
  }
  // Preserve existing single-step perception and posture semantics.
  if(!steps.length||steps.length===1&&sources.length===1&&
    (steps[0].target==='self'||steps[0].capability==='observe'&&!directedOperation(sources[0].text,context.entities)))return null;
  return {version:2,mode:'attempt',clauses,steps};
}

// Compatibility for existing callers/evidence runners. Submitting a request
// authorizes its validated game action; interpreted wording needs no second
// approval. This helper neither validates nor adopts a plan. Callers must still
// validate the original sources, current targets, constraints and effects.
export function actionPlanNeedsConfirmation(_state,_plan){
  return false;
}

export function describeActionPlan(state,plan,originalInput){
  const context=getSceneAffordances(state);
  const describeStep=step=>{
    const target=context.entities.find(e=>e.id===step.target);
    const binding=getActionBinding(state,step.capability,step.target);
    if(binding)return binding.contract.confirmation;
    const capability=context.capabilities.find(c=>c.id===step.capability);
    return (capability?.label||step.capability.replace(/_/g,' '))+' — '+(target?.label||step.target);
  };
  if(plan.version!==2||typeof originalInput!=='string')return plan.steps.map(describeStep).join('; then ');
  const sources=createSourceClauses(originalInput,{entities:context.entities});
  return sources.map(source=>{
    const mode=plan.clauses[source.id];
    if(mode==='attempt')return plan.steps.filter(step=>step.source===source.id).map(describeStep).join('; then ');
    const label={promise:'Make this promise',statement:'Say this',question:'Ask this',constraint:'Keep this restriction',cancel:'Leave this refused action unperformed',conditional:'Leave this conditional intention unperformed'}[mode]||'Clarify this';
    return label+': “'+source.text.trim()+'”';
  }).join('; then ');
}
