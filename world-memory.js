// Consequential records are retained independently of the rolling chat display.
// This module does not run a model or infer facts from generated prose.
export const MEMORY_VERSION = 1;
export const MAX_SAVE_CHARACTERS = 4 * 1024 * 1024;
const copy=value=>JSON.parse(JSON.stringify(value));
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
const sceneIds=new Set(['crossroads','valley','bridge','forest','chapel','fortress','camp','tower','vault']);
const safeKey=value=>typeof value==='string'&&/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(value)&&!['constructor','prototype','__proto__'].includes(value);
const boundedText=(value,max)=>typeof value==='string'&&value.length<=max;
const inventoryValid=value=>Array.isArray(value)&&value.length<=100&&value.every(x=>boundedText(x,160)&&x.length>0);
const booleanFlags=new Set(['chapelRelic','campMet','bellHeard','reedsSearched','hunterMap','stewUsed','branchFound','spearCrafted','towerLore','vaultOpen','alignmentLearned','bridgeInspected','ogreWarned','ogreDistracted','towerSignal','bridgeReleaseDisclosed','noiseInvestigated']);
const enumFlags={ogre:['guarding','paid','charmed','evaded','fled','dead'],ogrePosition:['landing','clear','away','under-debris','unknown'],bridgeApproach:['west','east','unknown'],ending:[null,'restored','sealed','claimed'],bridgeSlab:['suspended','fallen','lowered','unknown'],bridgePeg:['split','released','repaired','unknown'],posture:['standing','crouched','prone']};
const safeEntity=value=>typeof value==='string'&&/^[a-zA-Z][a-zA-Z0-9_.-]{0,95}$/.test(value)&&!['constructor','prototype','__proto__'].includes(value);
function flagValueValid(key,value){
 if(!safeKey(key))return false;
 if(booleanFlags.has(key))return typeof value==='boolean';
 if(Object.hasOwn(enumFlags,key))return enumFlags[key].includes(value);
 if(['coverId','focusId'].includes(key))return value===null||safeEntity(value);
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
 return plain(value)&&['scene','hp','gold','inventory'].every(key=>materialFieldValid(key,value[key]))&&validateFlags(value.flags);
}
const aliases=[
 ['mara',/\b(mara|hunter)\b/i],['ogre',/\b(ogre|gorren)\b/i],
 ['chain',/\b(chain|links)\b/i],['hoist',/\b(hoist|lifting frame)\b/i],['peg',/\b(peg|retaining pin)\b/i],
 ['slab',/\b(slab|stone cap)\b/i],['brake',/\b(brake|pawl|crank)\b/i],['bridge',/\b(bridge|ravine)\b/i],
 ['charm',/\b(charm|relic|reliquary)\b/i],['beacon',/\b(beacon|vault|shard)\b/i],
 ['star-chart',/\b(chart|alignment|third moon)\b/i]
];
export function mentionedEntities(text){
 return aliases.filter(([,pattern])=>pattern.test(text)).map(([id])=>id);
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
 if(memory.events.length>MAX_SAVE_CHARACTERS||memory.commitments.length>memory.events.length||memory.testimony.length>memory.events.length||memory.nextId!==memory.events.length+1)return false;
 let lastId=0;let lastTurn=memory.origin.turn;
 for(const event of memory.events){
  if(!plain(event)||event.id!==lastId+1||event.id>=memory.nextId||
   !Number.isSafeInteger(event.turn)||event.turn<=lastTurn||event.turn>maxTurn||!['world-change','statement','promise'].includes(event.kind)||
   !sceneIds.has(event.scene)||!boundedText(event.action,400)||!boundedText(event.outcome,4096)||
   !Array.isArray(event.entities)||event.entities.length>32||event.entities.some(x=>!safeEntity(x))||!Array.isArray(event.changes)||event.changes.length>132)return false;
  if(Object.hasOwn(event,'resolvedAction')&&!boundedText(event.resolvedAction,400))return false;
  if(Object.hasOwn(event,'interpretationSource')&&!boundedText(event.interpretationSource,128))return false;
  if(Object.hasOwn(event,'referenceTrail')&&(!Array.isArray(event.referenceTrail)||event.referenceTrail.length>32||
   event.referenceTrail.some(id=>!safeEntity(id)||!event.entities.includes(id))))return false;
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
  const noted=new Set();
  for(const note of notes){
   const event=memory.events[note?.eventId-1];
   if(!plain(note)||!event||noted.has(note.eventId)||note.text!==event.action||!boundedText(note.text,400)||
    !Array.isArray(note.audience)||!note.audience.length||note.audience.length>2||
    note.audience.some(x=>!['mara','ogre'].includes(x)||!event.entities.includes(x)))return false;
   if(type==='commitments'&&(event.kind!=='promise'||!['open','fulfilled','withdrawn'].includes(note.status)))return false;
   if(type==='testimony'&&(!['promise','statement'].includes(event.kind)||note.authority!=='player-statement'))return false;
   noted.add(note.eventId);
  }
 }
 return true;
}
export function recordWorldEvent(state,before,intent,action,outcome,options={}){
 const after=materialSnapshot(state);const changes=[];
 for(const key of ['scene','hp','gold','inventory']){
  if(JSON.stringify(before[key])!==JSON.stringify(after[key]))changes.push({field:key,before:before[key],after:after[key]});
 }
 for(const key of new Set([...Object.keys(before.flags),...Object.keys(after.flags)])){
  if(JSON.stringify(before.flags[key])!==JSON.stringify(after.flags[key]))
   changes.push({field:'flags.'+key,...(before.flags[key]===undefined?{}:{before:before.flags[key]}),after:after.flags[key]??null});
 }
 const speech=['statement','promise'].includes(intent.kind)&&intent.audience?.length;
 // A resolved compound observation can return to its starting focus while
 // introducing another real referent in between. Retain its actual ordered
 // trail, including repeats, even when the final material snapshot is unchanged.
 // This optional field is backward compatible; decorative prose and rejected
 // proposals never supply it.
 const referenceTrail=Array.isArray(options.referenceTrail)?[...options.referenceTrail]:[];
 const attention=new Set(referenceTrail).size>1;
 if(!changes.length&&!speech&&!attention)return null;
 const event={id:state.memory.nextId++,turn:state.turn,kind:speech?intent.kind:'world-change',
  scene:before.scene,action,outcome,
  entities:[...new Set([before.scene,after.scene,...(intent.targetIds||[]),...mentionedEntities(action),...(intent.audience||[])])],changes};
 if(options.resolvedAction&&options.resolvedAction!==action){event.resolvedAction=options.resolvedAction;event.interpretationSource=options.interpretationSource||'confirmed-proposal';}
 if(referenceTrail.length)event.referenceTrail=referenceTrail;
 state.memory.events.push(event);
 if(speech){
  const record={eventId:event.id,text:action,audience:[...intent.audience]};
  state.memory.testimony.push({...record,authority:'player-statement'});
  if(intent.kind==='promise')state.memory.commitments.push({...record,status:'open'});
 }
 return event;
}
export function retrieveWorldMemory(state,query='',{limit=6}={}){
 const memory=state.memory;if(!validateWorldMemory(memory))return {events:[],commitments:[],summary:'No reliable event record is available.'};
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
 const commitments=memory.commitments.filter(c=>eventIds.has(c.eventId));
 const events=matchingEvents.slice(-cap);
 let summary;
 if(/\b(promise|promised|commitment|owe)\b/i.test(query)){
  summary=commitments.length?commitments.slice(-cap).map(c=>'Recorded '+c.status+' commitment: '+c.text).join(' '):'You have no recorded promise matching that question. A missing record does not establish that an older unrecorded promise never happened.';
 }else if(events.length){
  summary=events.map(e=>'On action '+e.turn+': '+e.outcome).join(' ');
 }else{
  summary=memory.origin.kind==='legacy'?'Your older save preserves its current facts, but contains no verified event record for that question. Earlier missing conversations have not been invented.':'You have no recorded event matching that question.';
 }
 return {events:copy(events),commitments:copy(commitments.slice(-cap)),summary};
}
