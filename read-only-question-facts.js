import {observedFacts} from './sensory-evidence.js';
// Facts for unresolved information requests are captured before the next
// ordered source runs. A model may select these authored strings, never write
// a world effect, new fact, or a replacement for another part of the turn.
import {getSceneAffordances} from './world-affordances.js';
import {outsideQuotes} from './action-sources.js';
import {answerCompletionQuestion} from './question-intents.js';

export const UNRESOLVED_QUESTION_OUTCOME='I cannot identify the recorded detail that question asks for. Ask about your possessions, location, an object’s current state, or an action you completed. Nothing has been carried out by asking.';
const UNSUPPORTED_COMPLETION_OUTCOME='I cannot identify a supported completion check for that request. This does not establish whether an unrecorded action happened. A mention, promise, or question is not evidence of completion, and nothing has been carried out by asking.';
export const QUESTION_FACT_LIMITS=Object.freeze({maxQuestions:8,maxSelectedFacts:4,maxOutcomeCharacters:4096});
const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&
  (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const exact=(value,keys)=>plain(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const clone=value=>structuredClone(value);
const normalized=value=>outsideQuotes(String(value??'')).toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
const freezeFrame=frame=>Object.freeze({...frame,facts:Object.freeze(frame.facts.map(fact=>Object.freeze({...fact})))});

function questionScope(raw){
  const text=normalized(raw);
  const resource=/\b(?:inventory|possessions?|equipment|gear|belongings|pack|backpack|bag|purse|carrying|carries|carry|owns?|owned|holding|held|money|crowns?|coins?|funds)\b/.test(text);
  const otherOwner=resource&&/\b(?:mara|gorren|ogre|hunter|his|her|their|he|she|they)\b/.test(text)&&
    !/\b(?:my|our)\s+(?:inventory|possessions?|equipment|gear|belongings|pack|backpack|bag|purse)\b/.test(text);
  const unknownAttribute=/\b(?:how heavy|how much .*weigh|weight|temperature|what colou?r|how old|price|cost|worth|who built|who made|why|how come|what caused)\b/.test(text);
  const hypothetical=/\b(?:if|would|will|might|suppose|imagine|hypothetical)\b/.test(text);
  const historicalContents=resource&&/\b(?:yesterday|earlier|before|previously|used to|was carrying|had in|did i (?:carry|have))\b/.test(text);
  return {text,otherOwner,blocked:unknownAttribute||hypothetical||historicalContents};
}

export function readOnlyQuestionFacts(state,raw){
  const scope=questionScope(raw),catalog=getSceneAffordances(state);
  if(scope.blocked)return [];
  const entities=catalog.entities.filter(entity=>entity.visible),facts=[];
  const add=(id,label,text)=>facts.push({id,label,text});
  if(scope.otherOwner){
    // NPC possessions are not the player's inventory. Only explicit public
    // carried-object evidence is eligible; a nearby fire or a promise is not.
    for(const entity of entities){
      if(!/\b(?:carries|carry|holds|holding|wears)\b/i.test(entity.description))continue;
      if(entity.id.startsWith('inventory.')||entity.kind==='self')continue;
      if(/\b(?:mara|hunter|her|she)\b/.test(scope.text)&&!/^Mara\b/.test(entity.description))continue;
      if(/\b(?:gorren|ogre|his|he)\b/.test(scope.text)&&!/^Gorren\b/.test(entity.description))continue;
      add('public.'+entity.id,entity.label+' — publicly observed possession',entity.description);
    }
    return facts;
  }
  const place=entities.find(entity=>entity.id===state.scene+'.scene')?.label||state.scene;
  const cover=entities.find(entity=>entity.id===state.flags.coverId&&entity.kind==='cover');
  add('player.inventory','Your currently carried items and crowns',
    (state.inventory.length?'You carry '+state.inventory.join(', ')+'.':'Your pack contains no items.')+' You currently carry '+state.gold+' crowns.');
  add('player.balance','Your current crown balance','You currently carry '+state.gold+' crowns.');
  add('player.location','Your current place, posture, and cover','You are at '+place+'. Your recorded posture is '+(state.flags.posture||'standing')+'. '+
    (cover?'You are using '+cover.label.toLowerCase()+' as cover. That does not guarantee that a watcher cannot see you.':'You have not established a position behind cover.'));
  add('player.health','Your current health','Your health is '+state.hp+' out of '+state.maxHp+'.');
  const readied=entities.find(entity=>entity.id===state.flags.readiedWeapon&&entity.owner==='self'&&entity.capabilities.includes('ready'));
  add('player.readiness','Your current defensive readiness',state.flags.combatReady?
    (readied?'You hold your '+readied.label.toLowerCase()+' ready to defend yourself. You have not attacked.':
      'Your guard is raised and you are ready to react. Preparing did not initiate an attack or equip a weapon.'):
    'Your guard is lowered; no defensive preparation is currently recorded.');
  add('scene.current','Your current public surroundings',catalog.description);
  facts.push(...observedFacts(state,entities));
  for(const entity of entities){
    if(['self','scene','context','environment'].includes(entity.kind))continue;
    add('public.'+entity.id,entity.label+' — current public facts',entity.inspection||entity.description);
  }
  const knownScene=scene=>state.scene===scene||state.visited.includes(scene);
  if(knownScene('tower')||state.flags.towerLore){
    add('knowledge.tower.chart','What you have actually learned from the star chart',state.flags.towerLore?
      "You have read the star chart. You learned that the third moon is marked with a silver ring, and its note says: 'Moonlight opens what iron cannot.' You copied the alignment into your journal.":
      'Your saved progress does not establish reading the star chart. Its alignment and written note have not been learned.');
  }
  if(knownScene('vault')||state.flags.alignmentLearned){
    add('knowledge.vault.inscriptions','What you have actually learned from the vault inscriptions',state.flags.alignmentLearned?
      'You learned from the vault inscriptions that three rings must face the third moon and that the silver charm can focus its light.':
      'Your saved progress does not establish learning the ring alignment from the vault inscriptions.');
  }
  const progress=[
    ['tower','light','signal lantern','lighting the signal lantern'],
    ['forest','take','sturdy branch','gathering the sturdy branch'],
    ['forest','craft','spear','crafting the ash-wood spear'],
    ['chapel','take','silver moon charm','taking the silver moon charm'],
    ['valley','search','reeds','searching the reeds'],
    ['fortress','open','hatch','opening the vault hatch'],
    ['bridge','pay','toll','paying the bridge toll'],
    ['vault','restore','moon beacon','restoring the moon beacon'],
    ['vault','seal','moon beacon','sealing the moon beacon'],
    ['vault','claim','moon beacon','claiming the moon beacon']
  ];
  for(const [scene,operation,subject,label] of progress)if(knownScene(scene)){
    let text=answerCompletionQuestion(state,{kind:'completion',operation,subject});
    // Completion evidence and the currently visible condition answer different
    // parts of a lighting question. Keep both on the whole selectable card,
    // using this source's public catalog rather than a later turn's state.
    if(scene==='tower'&&operation==='light'){
      const lantern=entities.find(entity=>entity.id==='tower.lantern');
      if(lantern)text+=' '+lantern.description;
    }
    add('progress.'+scene+'.'+operation,'Recorded completion of '+label,text);
  }
  return facts;
}

export function pendingQuestionFrame(state,{text,outcome,sourceId='s0',clauseIndex=null}={}){
  if(outcome!==UNRESOLVED_QUESTION_OUTCOME&&outcome!==UNSUPPORTED_COMPLETION_OUTCOME)return null;
  return freezeFrame({id:'q0',sourceId,text,start:0,end:outcome.length,fallback:outcome,clauseIndex,
    facts:readOnlyQuestionFacts(state,text)});
}

export function rebasePendingQuestion(frame,{id,sourceId,start,clauseIndex,text}={}){
  return freezeFrame({...frame,id,sourceId,start:start+frame.start,end:start+frame.end,clauseIndex,text:text??frame.text});
}

export function applyQuestionSelections(result,answers){
  const fail=reason=>({ok:false,result,reason});
  const frames=result?.pendingQuestions;
  if(!Array.isArray(frames)||!frames.length||frames.length>QUESTION_FACT_LIMITS.maxQuestions||
    !Array.isArray(answers)||answers.length!==frames.length)return fail('Every pending question needs exactly one answer selection.');
  if(typeof result.outcome!=='string'||result.outcome.length>QUESTION_FACT_LIMITS.maxOutcomeCharacters)return fail('The complete outcome is unavailable or too long.');
  const answerMap=new Map(),frameIds=new Set(),patches=[];
  for(const answer of answers){
    if(!exact(answer,['question_id','fact_ids','unknown'])||typeof answer.question_id!=='string'||
      answerMap.has(answer.question_id)||typeof answer.unknown!=='boolean'||!Array.isArray(answer.fact_ids)||
      answer.fact_ids.length>QUESTION_FACT_LIMITS.maxSelectedFacts||answer.fact_ids.some(id=>typeof id!=='string')||
      new Set(answer.fact_ids).size!==answer.fact_ids.length||
      (answer.unknown?answer.fact_ids.length!==0:answer.fact_ids.length===0))return fail('Invalid or repeated question selection.');
    answerMap.set(answer.question_id,answer);
  }
  let lastEnd=0;
  for(const frame of frames){
    if(!plain(frame)||typeof frame.id!=='string'||frameIds.has(frame.id)||!Number.isSafeInteger(frame.start)||
      !Number.isSafeInteger(frame.end)||frame.start<lastEnd||frame.end<=frame.start||frame.end>result.outcome.length||
      result.outcome.slice(frame.start,frame.end)!==frame.fallback||!Array.isArray(frame.facts))return fail('Pending question positions no longer match the complete outcome.');
    frameIds.add(frame.id);lastEnd=frame.end;
    const answer=answerMap.get(frame.id);if(!answer)return fail('A pending question was omitted.');
    const facts=new Map();
    for(const fact of frame.facts){
      if(!exact(fact,['id','label','text'])||typeof fact.id!=='string'||facts.has(fact.id)||typeof fact.label!=='string'||
        typeof fact.text!=='string'||!fact.text.trim())return fail('The captured fact set is invalid.');
      facts.set(fact.id,fact.text);
    }
    if(answer.fact_ids.some(id=>!facts.has(id)))return fail('A fact was not available at this question’s position in the turn.');
    const replacement=answer.unknown?frame.fallback:answer.fact_ids.map(id=>facts.get(id)).join('\n\n');
    patches.push({frame,replacement});
  }
  if([...answerMap.keys()].some(id=>!frameIds.has(id)))return fail('An answer names an unknown question.');
  let outcome='',from=0;
  for(const {frame,replacement} of patches){outcome+=result.outcome.slice(from,frame.start)+replacement;from=frame.end;}
  outcome+=result.outcome.slice(from);
  if(outcome.length>QUESTION_FACT_LIMITS.maxOutcomeCharacters)return fail('Resolved answers exceed the complete saved turn limit; no answer was replaced.');
  const history=result.state?.history,last=history?.at(-1);
  if(!last||last.role!=='narrator'||last.text!==result.outcome||last.canonical!==result.outcome||
    history.at(-2)?.role!=='player'||history.at(-2).text!==result.action)return fail('The pending result is no longer the current uncommitted exchange.');
  for(const {frame} of patches)if(frame.clauseIndex!==null&&
    (!Number.isSafeInteger(frame.clauseIndex)||result.clauseResults?.[frame.clauseIndex]?.source!==frame.sourceId||
      result.clauseResults?.[frame.clauseIndex]?.outcome!==frame.fallback))
    return fail('The pending source no longer matches its clause result.');
  if(result.event){
    const saved=result.state.memory?.events.find(event=>event.id===result.event.id);
    if(!saved||saved.turn!==result.event.turn||saved.outcome!==result.outcome||result.event.outcome!==result.outcome)
      return fail('The pending result does not match its saved event.');
  }
  let next;
  try{next=clone(result);}catch{return fail('The pending result cannot be copied safely.');}
  next.outcome=outcome;next.state.history.at(-1).text=outcome;next.state.history.at(-1).canonical=outcome;
  if(next.event){next.event.outcome=outcome;next.state.memory.events.find(event=>event.id===next.event.id).outcome=outcome;}
  for(const {frame,replacement} of patches)if(frame.clauseIndex!==null)next.clauseResults[frame.clauseIndex].outcome=replacement;
  next.questionResolution={version:1,answers:clone(answers),resolvedCount:answers.filter(answer=>!answer.unknown).length,
    unknownCount:answers.filter(answer=>answer.unknown).length};
  next.pendingQuestions=[];
  return {ok:true,result:next};
}
