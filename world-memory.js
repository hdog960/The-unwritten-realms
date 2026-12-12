// Consequential records are retained independently of the rolling chat display.
// This module does not run a model or infer facts from generated prose.
import {outsideQuotes,wordCommitmentForm} from './action-sources.js';
import {MAX_REQUEST,settlePromises,validSettlements} from './campaign.js';
import {inventoryDefinition} from './inventory-catalog.js';
export const MEMORY_VERSION = 1;
export const MAX_SAVE_CHARACTERS = 4 * 1024 * 1024;
const copy=value=>JSON.parse(JSON.stringify(value));
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
const sceneIds=new Set(['crossroads','valley','bridge','forest','chapel','fortress','camp','tower','vault','sluice']);
const safeKey=value=>typeof value==='string'&&/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(value)&&!['constructor','prototype','__proto__'].includes(value);
const boundedText=(value,max)=>typeof value==='string'&&value.length<=max;
const inventoryValid=value=>Array.isArray(value)&&value.length<=100&&value.every(x=>boundedText(x,160)&&x.length>0);
const booleanFlags=new Set(['chapelRelic','campMet','bellHeard','reedsSearched','bowlTaken','bowlStudied','maraSawBowl','gorrenSawBowl','reedsInspected','reedsSearchPerformed','combatReady','hunterMap','stewUsed','branchFound','spearCrafted','towerLore','vaultOpen','alignmentLearned','bridgeInspected','ogreWarned','ogreDistracted','towerSignal','maraVouched','ropeGiven','bridgeReleaseDisclosed','probeValley','probeChapel','probeVault','probeReeds','sawUndertow','maraSawCharm','maraSawShard','gorrenSawShard','sluiceOpen','sluiceStudied','sluiceJammed','noiseInvestigated']);
const enumFlags={readiedWeapon:[null,'inventory.rusty_sword','inventory.ash_wood_spear'],bellState:['tolling','silent','unknown'],gorrenFavor:[null,'signal','repair'],ogre:['guarding','waived','paid','charmed','evaded','fled','dead'],ogrePosition:['landing','clear','away','under-debris','unknown'],bridgeApproach:['west','east','unknown'],ending:[null,'restored','sealed','claimed'],bridgeSlab:['suspended','fallen','lowered','unknown'],bridgePeg:['split','released','repaired','unknown'],posture:['standing','crouched','prone']};
const safeEntity=value=>typeof value==='string'&&/^[a-zA-Z][a-zA-Z0-9_.-]{0,95}$/.test(value)&&!['constructor','prototype','__proto__'].includes(value);
const MAX_EVENT_SPEECH=8;
const speechKeys=['source','start','end','text','kind','audience','scene'];
const speechScenes={mara:'camp',ogre:'bridge'};
const exactKeys=(value,keys)=>plain(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const sameAudience=(left,right)=>Array.isArray(left)&&Array.isArray(right)&&left.length===right.length&&left.every((id,index)=>id===right[index]);
function sourceBoundary(text,index){
 return index===0||index===text.length||!(/[\uD800-\uDBFF]/.test(text[index-1])&&/[\uDC00-\uDFFF]/.test(text[index]));
}
function validSpeech(speech,action,{allowEmpty=false,entities}={}){
 if(!Array.isArray(speech)||speech.length>MAX_EVENT_SPEECH||!allowEmpty&&!speech.length||!boundedText(action,MAX_REQUEST))return false;
 let lastSource=-1,lastEnd=0;
 for(const entry of speech){
  if(!exactKeys(entry,speechKeys)||typeof entry.source!=='string'||!/^s[0-7]$/.test(entry.source)||
   !Number.isSafeInteger(entry.start)||!Number.isSafeInteger(entry.end)||entry.start<lastEnd||entry.end<=entry.start||entry.end>action.length||
   !sourceBoundary(action,entry.start)||!sourceBoundary(action,entry.end)||
   typeof entry.text!=='string'||!entry.text.trim()||entry.text!==action.slice(entry.start,entry.end)||
   !['statement','promise','question'].includes(entry.kind)||!sceneIds.has(entry.scene)||
   !Array.isArray(entry.audience)||entry.audience.length>2||new Set(entry.audience).size!==entry.audience.length||
   entry.audience.some(id=>typeof id!=='string'||!Object.hasOwn(speechScenes,id)||speechScenes[id]!==entry.scene))return false;
  const source=Number(entry.source.slice(1));
  if(source<=lastSource)return false;
  if(entities&&(!entities.includes('player')||!entities.includes(entry.scene)||entry.audience.some(id=>!entities.includes(id))))return false;
  lastSource=source;lastEnd=entry.end;
 }
 return true;
}
function flagValueValid(key,value){
 if(!safeKey(key))return false;
 if(booleanFlags.has(key))return typeof value==='boolean';
 if(Object.hasOwn(enumFlags,key))return enumFlags[key].includes(value);
 if(['coverId','focusId'].includes(key))return value===null||safeEntity(value);
 if(key==='crownsTaken')return Number.isInteger(value)&&value>=0&&value<=3;
 if(key==='combatCount')return Number.isSafeInteger(value)&&value>=0;
 return value===null||typeof value==='boolean'||boundedText(value,256)||(Number.isSafeInteger(value)&&Math.abs(value)<=1000000);
}
export function validateFlags(flags){
 return plain(flags)&&Object.keys(flags).length<=128&&Object.entries(flags).every(([key,value])=>flagValueValid(key,value));
}
function materialFieldValid(field,value){
 if(field==='scene')return sceneIds.has(value);
 if(field==='hp')return Number.isFinite(value)&&value>=0&&value<=30;
 if(field==='gold')return Number.isFinite(value)&&value>=0&&value<=9999;
 if(field==='inventory')return inventoryValid(value);
 if(field.startsWith('flags.'))return flagValueValid(field.slice(6),value);
 return false;
}
export function validateMaterialSnapshot(value){
 if(!plain(value)||!['scene','hp','gold','inventory'].every(key=>materialFieldValid(key,value[key]))||!validateFlags(value.flags))return false;
 const weapon=value.flags.readiedWeapon;
 return weapon==null||value.flags.combatReady===true&&value.inventory.some(name=>{
  const definition=inventoryDefinition(name);
  return definition?.readyWeapon&&'inventory.'+definition.id===weapon;
 });
}
const aliases=[
 ['mara',/\b(mara|hunter)\b/i],['ogre',/\b(ogre|gorren)\b/i],
 ['chain',/\b(chain|links)\b/i],['hoist',/\b(hoist|lifting frame)\b/i],['peg',/\b(peg|retaining pin)\b/i],
 ['slab',/\b(slab|stone cap)\b/i],['brake',/\b(brake|pawl|crank)\b/i],['bridge',/\b(bridge|ravine)\b/i],
 ['charm',/\b(charm|relic|reliquary)\b/i],['beacon',/\b(beacon|vault|shard)\b/i],
 ['sluice',/\b(bellrace|sluice|watercourse|grate|wheel)\b/i],
 ['star-chart',/\b(chart|alignment|third moon)\b/i]
];
export function mentionedEntities(text){
 return aliases.filter(([,pattern])=>pattern.test(text)).map(([id])=>id);
}
const ACTOR_ADDRESS='(?:mara|gorren|(?:the\\s+)?hunter|(?:the\\s+)?ogre)';
const actorAddress=new RegExp('^('+ACTOR_ADDRESS+'(?:\\s+(?:and|&)\\s+'+ACTOR_ADDRESS+')*)(?![\\p{L}\\p{N}\'’])','iu');
const nonNames=new Set(['i','we','you','he','she','they','it','me','us','him','her','them','my','our','your','his','their',
 'a','an','the','this','that','these','those','what','who','where','when','why','how','if','whether','about','to',
 'no','yes','okay','ok','alright','all','well','now','then','please','sorry','hey']);
function speechRecipientSlot(slot){
 const known=actorAddress.exec(slot);
 if(known){
  // Do not silently omit an unresolved member of an explicitly named group.
  if(/^\s+(?:and|&)\s+/i.test(slot.slice(known[0].length)))return {explicit:true,ids:[]};
  return {explicit:true,ids:mentionedEntities(known[1]).filter(id=>Object.hasOwn(speechScenes,id))};
 }
 if(/^(?:myself|ourselves)\b/i.test(slot))return {explicit:true,ids:[]};
 const unknown=/^([A-Z][\p{L}'’-]{1,47})(?:\s+[A-Z][\p{L}'’-]{1,47})?(?=$|[\s,.:;!?])/u.exec(slot);
 return unknown&&!nonNames.has(unknown[1].toLowerCase().split(/['’]/)[0])?{explicit:true,ids:[]}:null;
}
export function explicitSpeechRecipients(raw){
 // Read only a bounded present-address slot. Actor names in quoted words,
 // future promise contents, or reported subjects are not new listeners.
 let text=outsideQuotes(String(raw??'').slice(0,MAX_REQUEST)).trim().replace(/^(?:and then|then),?\s+/i,'');
 const vocative=/^([^,:;.!?]{1,96}),\s*(?=(?:i|we|you|please|tell|ask|say|report|promise|pledge|swear|greet|speak|talk)\b)/i.exec(text);
 if(vocative){
  const address=vocative[1].trim(),slot=speechRecipientSlot(address);
  // A vocative is the address itself, not a sentence such as "Mara says".
  if(slot&&(actorAddress.exec(address)?.[0].length===address.length||
    /^[A-Z][\p{L}'’-]{1,47}(?:\s+[A-Z][\p{L}'’-]{1,47})?$/u.test(address)))return slot;
 }
 const commitment=wordCommitmentForm(text);
 if(commitment?.recipientSlot){
  const address=commitment.recipientSlot,slot=speechRecipientSlot(address);
  if(slot)return slot;
  // An unresolved explicit addressee must not fall back to whoever happens
  // to be present. "You" and a post-word infinitive still use the audience.
  if(commitment.recipientRequired&&!/^you$/i.test(address))return {explicit:true,ids:[]};
 }
 text=text.replace(/^please\s+/i,'').replace(/^(?:i|we)\s+/i,'');
 for(let index=0;index<3;index++)text=text.replace(/^(?:please|[a-z]+ly)\s+/i,'');
 const direct=/^(?:promise|pledge|swear|tell|ask|greet|warn)\s+(?:to\s+)?(.+)$/i.exec(text);
 const prepositional=/^(?:report|say|speak|talk|admit|confess|call(?: out)?|shout(?: out)?|yell(?: out)?)\s+(?:to|with)\s+(.+)$/i.exec(text);
 const slot=direct||prepositional;
 return slot&&speechRecipientSlot(slot[1])||{explicit:false,ids:[]};
}
function commitmentRecipient(query){
 // A named listener is a relation, not a keyword inside a promised future
 // action. Keep topic-only questions broad, but honor an explicit recipient
 // using the audience already recorded when the words were delivered.
 const direct=/\b(?:promises?|promised|pledges?|pledged|swore|sworn|vows?|vowed|owe)\s+(?:to\s+)?(?:the\s+)?(mara|hunter|gorren|ogre)\b/i.exec(query);
 const nominal=/\b(?:promises?|pledges?|vows?|commitments?|(?:my|our) word)\s+(?:(?:(?:did|have|had|do)\s+)?(?:i|we)\s+(?:make|made|give|given|gave)\s+)?to\s+(?:the\s+)?(mara|hunter|gorren|ogre)\b/i.exec(query);
 const name=(direct||nominal)?.[1].toLowerCase();
 return name?(['mara','hunter'].includes(name)?'mara':'ogre'):null;
}
const commitmentQuery=/\b(?:promises?|promised|pledges?|pledged|swore|sworn|vows?|vowed|commitments?|owe)\b|\b(?:my|our) word\b/i;
function speechRecall(query){
 // Ask for the player's actual words, not an NPC's response or the truth of
 // a reported event. Exact saved testimony is the authority for this answer.
 return /\b(?:what|remind me|recall)\b[^.!?]*\b(?:i|we)\s+(?:(?:have|had|already|actually|just|previously|earlier)\s+)*(?:tell|told|say|said|report|reported|claim|claimed|admit|admitted)\b/i.test(query);
}
function testimonyRecipient(query){
 const match=/\b(?:(?:tell|told)\s+(?:to\s+)?|(?:say|said|report|reported|claim|claimed|admit|admitted)\s+to\s+)(?:the\s+)?(mara|hunter|gorren|ogre)\b/i.exec(query);
 return match?(['mara','hunter'].includes(match[1].toLowerCase())?'mara':'ogre'):null;
}
export function materialSnapshot(state){
 return copy({scene:state.scene,hp:state.hp,gold:state.gold,inventory:state.inventory,flags:state.flags});
}
export function createWorldMemory(state,origin='legacy'){
 return {version:MEMORY_VERSION,origin:{kind:origin,turn:state.turn},
  baseline:materialSnapshot(state),nextId:1,events:[],commitments:[],testimony:[]};
}
export function validateWorldMemory(memory,{maxTurn=Number.MAX_SAFE_INTEGER}={}){
 if(!plain(memory)||memory.version!==MEMORY_VERSION||!plain(memory.origin)||
  !['new','legacy'].includes(memory.origin.kind)||!Number.isSafeInteger(memory.origin.turn)||memory.origin.turn<0||memory.origin.turn>maxTurn||
  !validateMaterialSnapshot(memory.baseline)||!Number.isSafeInteger(memory.nextId)||memory.nextId<1||
  !Array.isArray(memory.events)||!Array.isArray(memory.commitments)||!Array.isArray(memory.testimony))return false;
 // The serialized save limit is the effective storage bound; records are never
 // pruned to satisfy it. This generous count guard only bounds hostile arrays.
 if(memory.events.length>MAX_SAVE_CHARACTERS||memory.commitments.length>memory.events.length*MAX_EVENT_SPEECH||memory.testimony.length>memory.events.length*MAX_EVENT_SPEECH||memory.nextId!==memory.events.length+1)return false;
 let lastId=0;let lastTurn=memory.origin.turn;
 for(const event of memory.events){
  if(!plain(event)||event.id!==lastId+1||event.id>=memory.nextId||
   !Number.isSafeInteger(event.turn)||event.turn<=lastTurn||event.turn>maxTurn||!['world-change','statement','promise'].includes(event.kind)||
   !sceneIds.has(event.scene)||!boundedText(event.action,MAX_REQUEST)||!boundedText(event.outcome,4096)||
   !Array.isArray(event.entities)||event.entities.length>32||event.entities.some(x=>!safeEntity(x))||!Array.isArray(event.changes)||event.changes.length>132)return false;
  if(Object.hasOwn(event,'resolvedAction')&&!boundedText(event.resolvedAction,MAX_REQUEST))return false;
  if(Object.hasOwn(event,'interpretationSource')&&!boundedText(event.interpretationSource,128))return false;
  if(Object.hasOwn(event,'referenceTrail')&&(!Array.isArray(event.referenceTrail)||event.referenceTrail.length>32||
   event.referenceTrail.some(id=>!safeEntity(id)||!event.entities.includes(id))))return false;
  if(Object.hasOwn(event,'speech')&&!validSpeech(event.speech,event.action,{entities:event.entities}))return false;
  const fields=new Set();
  for(const change of event.changes){
   if(!plain(change)||typeof change.field!=='string'||!Object.hasOwn(change,'after')||fields.has(change.field)||
    !materialFieldValid(change.field,change.after)||
    (Object.hasOwn(change,'before')&&!materialFieldValid(change.field,change.before)))return false;
   fields.add(change.field);
  }
  lastId=event.id;lastTurn=event.turn;
 }
 for(const [type,notes] of [['commitments',memory.commitments],['testimony',memory.testimony]]){
  const noted=new Set(),expected=new Set();
  for(const event of memory.events)for(const entry of event.speech||[]){
   if(entry.audience.length&&(type==='commitments'?entry.kind==='promise':['statement','promise'].includes(entry.kind)))
    expected.add(event.id+':'+entry.source);
  }
  for(const note of notes){
   const event=memory.events[note?.eventId-1];
   if(!plain(note)||!Number.isSafeInteger(note.eventId)||!event||!boundedText(note.text,MAX_REQUEST)||
    !Array.isArray(note.audience)||!note.audience.length||note.audience.length>2||
    note.audience.some(x=>!['mara','ogre'].includes(x)||!event.entities.includes(x)))return false;
   let kind=event.kind,key=note.eventId+':legacy';
   if(Object.hasOwn(note,'source')){
    const keys=type==='commitments'?['eventId','source','text','audience','status']:['eventId','source','text','audience','authority'];
    const entry=event.speech?.find(item=>item.source===note.source);
    if(!exactKeys(note,keys)||!entry||note.text!==entry.text||!sameAudience(note.audience,entry.audience))return false;
    kind=entry.kind;key=note.eventId+':'+note.source;
    if(!expected.has(key))return false;
    expected.delete(key);
   }else if(Object.hasOwn(event,'speech')||note.text!==event.action)return false;
   if(noted.has(key))return false;
   if(type==='commitments'&&(kind!=='promise'||!['open','fulfilled','withdrawn','broken','waived'].includes(note.status)))return false;
   if(type==='testimony'&&(!['promise','statement'].includes(kind)||note.authority!=='player-statement'))return false;
   noted.add(key);
  }
  // New source-bound speech has a complete derived note set. Missing notes
  // must not quietly erase a delivered promise while leaving its source entry.
  // Legacy records keep their original optional-note rules.
  if(expected.size)return false;
 }
 return validSettlements(memory);
}
export function recordWorldEvent(state,before,intent,action,outcome,options={}){
 const composed=Object.hasOwn(options,'speech');
 if(composed&&!validSpeech(options.speech,action,{allowEmpty:true}))throw new TypeError('Invalid completed speech records: exact ordered source ranges and canonical audiences are required.');
 const speechEntries=composed?copy(options.speech):[];
 const after=materialSnapshot(state);const changes=[];
 for(const key of ['scene','hp','gold','inventory']){
  if(JSON.stringify(before[key])!==JSON.stringify(after[key]))changes.push({field:key,before:before[key],after:after[key]});
 }
 for(const key of new Set([...Object.keys(before.flags),...Object.keys(after.flags)])){
  if(JSON.stringify(before.flags[key])!==JSON.stringify(after.flags[key]))
   changes.push({field:'flags.'+key,...(before.flags[key]===undefined?{}:{before:before.flags[key]}),after:after.flags[key]??null});
 }
 const speech=!composed&&['statement','promise'].includes(intent.kind)&&intent.audience?.length;
 // A resolved compound observation can return to its starting focus while
 // introducing another real referent in between. Retain its actual ordered
 // trail, including repeats, even when the final material snapshot is unchanged.
 // This optional field is backward compatible; decorative prose and rejected
 // proposals never supply it.
 const referenceTrail=Array.isArray(options.referenceTrail)?[...options.referenceTrail]:[];
 // A discovery can follow the inspected focus in discourse. Returning to that
 // same focus later is a real chronology change even with unchanged flags;
 // repeating the identical final identity adds no reference-only event.
 let previousReference=null;
 if(referenceTrail.length)for(let index=state.memory.events.length-1;index>=0;index--){
  const prior=state.memory.events[index],arrival=prior.changes.find(change=>change.field==='scene'&&change.before!==change.after);
  if(arrival){
   if(arrival.after===before.scene)previousReference=prior.referenceTrail?.at(-1)||null;
   break;
  }
  if(prior.scene===before.scene&&prior.referenceTrail?.length){previousReference=prior.referenceTrail.at(-1);break;}
 }
 const attention=new Set(referenceTrail).size>1||
  referenceTrail.length&&previousReference!==null&&referenceTrail.at(-1)!==previousReference;
 if(!changes.length&&!speech&&!speechEntries.length&&!attention&&!options.observed&&!options.renounce)return null;
 const event={id:state.memory.nextId++,turn:state.turn,kind:speech?intent.kind:'world-change',
  scene:before.scene,action,outcome,
  entities:[...new Set([before.scene,after.scene,...(intent.targetIds||[]),...referenceTrail,...mentionedEntities(action),...(intent.audience||[]),
   ...(speechEntries.length?['player',...speechEntries.flatMap(entry=>[entry.scene,...entry.audience])]:[])])],changes};
 if(options.resolvedAction&&options.resolvedAction!==action){event.resolvedAction=options.resolvedAction;event.interpretationSource=options.interpretationSource||'confirmed-proposal';}
 if(referenceTrail.length)event.referenceTrail=referenceTrail;
 if(speechEntries.length)event.speech=speechEntries;
 state.memory.events.push(event);
 if(speech){
  const record={eventId:event.id,text:action,audience:[...intent.audience]};
  state.memory.testimony.push({...record,authority:'player-statement'});
  if(intent.kind==='promise')state.memory.commitments.push({...record,status:'open'});
 }
 for(const entry of speechEntries){
  if(!entry.audience.length||entry.kind==='question')continue;
  const record={eventId:event.id,source:entry.source,text:entry.text,audience:[...entry.audience]};
  state.memory.testimony.push({...record,authority:'player-statement'});
  if(entry.kind==='promise')state.memory.commitments.push({...record,status:'open'});
 }
 settlePromises(state.memory,event,options);
 return event;
}
export function retrieveWorldMemory(state,query='',{limit=6}={}){
 const memory=state.memory;if(!validateWorldMemory(memory))return {events:[],commitments:[],testimony:[],summary:'No reliable event record is available.'};
 const ids=mentionedEntities(query);const assembly=['chain','hoist','peg','slab','brake'];
 // The objects have distinct identities; retrieval can follow their established
 // mechanical relationship without pretending the retaining peg is a chain.
 if(ids.some(id=>assembly.includes(id)))ids.push(...assembly.filter(id=>!ids.includes(id)));
 const cap=Math.max(1,Math.min(12,Math.floor(limit)||6));
 // Scoped action targets retain location identity, while older memory queries
 // and saved events use canonical short names. Match both without rewriting
 // history or losing a consequential pronoun action such as "I release it".
 const shortId=id=>id.includes('.')?id.slice(id.lastIndexOf('.')+1):id;
 const matches=e=>!ids.length||e.entities.some(id=>ids.includes(id)||ids.includes(shortId(id))||
   ['chart','charcoal_star_map'].includes(shortId(id))&&ids.includes('star-chart'));
 const matchingEvents=memory.events.filter(matches);
 const eventIds=new Set(matchingEvents.map(e=>e.id));
 const recipient=commitmentRecipient(query);
 const commitments=memory.commitments.filter(c=>{
  if(!eventIds.has(c.eventId))return false;
  if(recipient&&!c.audience.includes(recipient))return false;
  if(!Object.hasOwn(c,'source'))return true;
  // An aggregate event may contain promises to different listeners. Match a
  // new note to its own exact utterance, not to an unrelated clause that made
  // the enclosing event relevant. Legacy whole-event retrieval is unchanged.
  const entry=memory.events[c.eventId-1].speech.find(item=>item.source===c.source);
  return matches({entities:[entry.scene,...entry.audience,...mentionedEntities(entry.text)]});
 });
 const events=matchingEvents.slice(-cap);
 const listener=testimonyRecipient(query);
 const testimony=memory.testimony.filter(note=>{
  if(!eventIds.has(note.eventId)||listener&&!note.audience.includes(listener))return false;
  if(!Object.hasOwn(note,'source'))return true;
  const entry=memory.events[note.eventId-1].speech.find(item=>item.source===note.source);
  return matches({entities:[entry.scene,...entry.audience,...mentionedEntities(entry.text)]});
 }).slice(-cap);
 let summary;
 if(speechRecall(query)){
  summary=testimony.length?testimony.map(note=>'Recorded words to '+note.audience.map(id=>id==='mara'?'Mara':'Gorren').join(' and ')+': '+JSON.stringify(note.text)+'.').join(' ')+
   ' These records establish what you said, not whether the reported events happened.':'You have no recorded statement matching that question. Missing records do not establish that an older conversation never happened.';
 }else if(commitmentQuery.test(query)){
  summary=commitments.length?commitments.slice(-cap).map(c=>'Recorded '+c.status+' commitment: '+c.text).join(' '):'You have no recorded promise matching that question. A missing record does not establish that an older unrecorded promise never happened.';
 }else if(events.length){
  summary=events.map(e=>'On action '+e.turn+': '+e.outcome).join(' ');
 }else{
  summary=memory.origin.kind==='legacy'?'Your older save preserves its current facts, but contains no verified event record for that question. Earlier missing conversations have not been invented.':'You have no recorded event matching that question.';
 }
 return {events:copy(events),commitments:copy(commitments.slice(-cap)),testimony:copy(testimony),summary};
}
