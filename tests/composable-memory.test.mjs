import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,loadGame,applyAction,sceneKnowledge} from '../game.js';
import {MEMORY_VERSION,createWorldMemory,materialSnapshot,recordWorldEvent,retrieveWorldMemory,validateWorldMemory} from '../world-memory.js';
import * as memoryAPI from '../world-memory.js';

function at(scene='camp'){
 const state=newGame();state.scene=scene;state.visited=[scene];
 state.memory=createWorldMemory(state,'legacy');return state;
}
function records(action,definitions){
 let cursor=0;
 return definitions.map((definition,index)=>{
  const start=action.indexOf(definition.text,cursor);assert.ok(start>=cursor);
  const end=start+definition.text.length;cursor=end;
  return {source:definition.source??'s'+index,start,end,text:definition.text,kind:definition.kind,
   audience:definition.audience??['mara'],scene:definition.scene??'camp'};
 });
}
function append(previous,action,speech,{mutate=()=>{},intent={kind:'plan',targetIds:[]}}={}){
 const state=loadGame(previous),before=materialSnapshot(state);state.turn++;mutate(state);
 const event=recordWorldEvent(state,before,intent,action,'The completed clauses are recorded.',{speech});
 return {state,event};
}
function twoPromises(){
 const one='Mara, I promise to return your map. ',two='I promise to tell you what I learn.';
 const action=one+two;
 return append(at(),action,records(action,[{text:one,kind:'promise'},{text:two,kind:'promise'}]));
}
function badSave(state,mutate,label){
 const corrupted=structuredClone(state);mutate(corrupted);
 assert.equal(validateWorldMemory(corrupted.memory,{maxTurn:corrupted.turn}),false,label);
 assert.equal(loadGame(JSON.stringify(corrupted)),null,label+' must fail load');
}

test('speech recipients are read only from the current utterance address, never its quoted or future subject',()=>{
 const resolve=memoryAPI.explicitSpeechRecipients;
 const addressed=[
  ['Mara, I promise to tell Gorren what I learn.',['mara']],
  ['Gorren, you have my word: I will ask Mara.',['ogre']],
  ['I tell Mara that Gorren is gone.',['mara']],
  ['I tell Gorren about Mara.',['ogre']],
  ['Please tell the hunter about the ogre.',['mara']],
  ['I quietly report to the ogre that Mara is waiting.',['ogre']],
  ["I say to Mara, 'Gorren told me to leave.'",['mara']],
  ['I speak with Gorren about Mara.',['ogre']],
  ['I ask Mara whether Gorren accepted.',['mara']],
  ['I greet the hunter.',['mara']],
  ['I promise Mara and Gorren to return.',['mara','ogre']],
  ['I promise to Mara that I will return.',['mara']],
 ];
 for(const [text,ids] of addressed)assert.deepEqual(resolve(text),{explicit:true,ids},text);
 for(const text of [
  'I promise to return after I speak to Mara.',
  'I say "Mara, I promise to return."',
  "I say 'Gorren, I promise to return.'",
  'I report that Mara warned Gorren.',
  'I ask about Gorren.',
  'I tell a story about Mara.',
  'Mara says, I promise to visit Gorren.',
  'If Mara returns, I tell Gorren about it.',
  'I tell you that Mara left.',
  "I promise I'll warn Gorren.",
  'Okay, I say that Mara left.',
 ])assert.deepEqual(resolve(text),{explicit:false,ids:[]},text);
});

test('an explicit unavailable addressee is not silently replaced with whichever actor is present',()=>{
 for(const text of [
  'Edrin, I promise to return.',
  'I tell Edrin about Gorren.',
  'I report to Edrin that Mara left.',
  'I speak to myself about Mara.',
  'I tell Mara and Edrin what Gorren said.',
 ])assert.deepEqual(memoryAPI.explicitSpeechRecipients(text),{explicit:true,ids:[]},text);
});

test('two delivered promises share one turn event and retain distinct exact source notes after reload',()=>{
 const previous=at(),original=JSON.stringify(previous);
 const first='Mara, I promise to return your map. ',second='I promise to report what I find.';
 const action=first+second,entries=records(action,[{text:first,kind:'promise'},{text:second,kind:'promise'}]);
 const {state,event}=append(previous,action,entries);
 assert.equal(JSON.stringify(previous),original);
 assert.equal(MEMORY_VERSION,1);assert.equal(state.memory.events.length,1);assert.equal(state.memory.nextId,2);
 assert.equal(state.turn,1);assert.equal(event.turn,1);assert.equal(event.kind,'world-change');
 assert.equal(state.memory.commitments.length,2);assert.equal(state.memory.testimony.length,2);
 assert.deepEqual(state.memory.commitments.map(n=>[n.eventId,n.source,n.text,n.audience,n.status]),[
  [event.id,'s0',first,['mara'],'open'],[event.id,'s1',second,['mara'],'open']]);
 assert.ok(state.memory.testimony.every(n=>n.authority==='player-statement'));
 assert.deepEqual(event.speech,entries);assert.ok(['player','mara','camp'].every(id=>event.entities.includes(id)));
 entries[0].text='changed by caller';entries[1].audience.length=0;
 assert.equal(event.speech[0].text,first);assert.deepEqual(event.speech[1].audience,['mara']);
 state.history=[];
 const loaded=loadGame(JSON.stringify(state));assert.ok(loaded);assert.deepEqual(loaded.memory,state.memory);
 const recall=retrieveWorldMemory(loaded,'What promises did I make to Mara?');
 assert.equal(recall.commitments.length,2);assert.ok(recall.summary.includes(first));assert.ok(recall.summary.includes(second));
});

test('reports, promises and questions retain different authority and do not invent reported world facts',()=>{
 const report='I tell Mara I already paid Gorren. ',question='Mara, what is the third moon? ',promise='I promise to come back.';
 const action=report+question+promise;
 const {state,event}=append(at(),action,records(action,[{text:report,kind:'statement'},{text:question,kind:'question'},{text:promise,kind:'promise'}]));
 assert.equal(state.gold,12);assert.equal(state.flags.ogre,'guarding');
 assert.equal(state.memory.testimony.length,2);assert.deepEqual(state.memory.testimony.map(n=>n.source),['s0','s2']);
 assert.equal(state.memory.commitments.length,1);assert.equal(state.memory.commitments[0].source,'s2');
 assert.deepEqual(event.speech.map(s=>s.kind),['statement','question','promise']);
 const mara=sceneKnowledge(state).actors.find(actor=>actor.id==='mara');
 assert.deepEqual(mara.knownClaims,[{text:report,authority:'player-statement'},{text:promise,authority:'player-statement'}]);
 assert.ok(loadGame(state));
});

test('a completed question with no listener creates a canonical event but no testimony or promise',()=>{
 const action='What can I see from here?';
 const {state,event}=append(at('crossroads'),action,records(action,[{text:action,kind:'question',audience:[],scene:'crossroads'}]));
 assert.ok(event);assert.deepEqual(event.changes,[]);assert.equal(event.speech[0].kind,'question');
 assert.equal(state.memory.testimony.length,0);assert.equal(state.memory.commitments.length,0);
 assert.ok(validateWorldMemory(state.memory,{maxTurn:state.turn}));assert.ok(loadGame(state));
 assert.equal(retrieveWorldMemory(state,'earlier').events.length,1);
});

test('questions may accompany actual canonical state changes without becoming truth claims',()=>{
 const action='Mara, who are you?';
 const {state,event}=append(at(),action,records(action,[{text:action,kind:'question'}]),{mutate:s=>{s.flags.campMet=true;}});
 assert.deepEqual(event.changes.find(c=>c.field==='flags.campMet'),{field:'flags.campMet',before:false,after:true});
 assert.equal(state.memory.testimony.length,0);assert.equal(state.memory.commitments.length,0);assert.ok(loadGame(state));
});

test('speech at different completed clause scenes has separate audiences and retrieval within one aggregate event',()=>{
 const first='Mara, I promise to return. ',movement='I travel to the bridge. ',second='Gorren, I promise to bring a story.';
 const action=first+movement+second;
 const {state,event}=append(at(),action,records(action,[{text:first,kind:'promise',source:'s0'},
  {text:second,kind:'promise',source:'s2',audience:['ogre'],scene:'bridge'}]),{mutate:s=>{s.scene='bridge';}});
 assert.equal(event.scene,'camp');assert.equal(state.scene,'bridge');
 assert.deepEqual(event.speech.map(e=>[e.scene,e.audience]),[['camp',['mara']],['bridge',['ogre']]]);
 assert.ok(event.entities.includes('mara'));assert.ok(event.entities.includes('ogre'));
 assert.equal(retrieveWorldMemory(state,'What did I promise Mara?').commitments.length,1);
 assert.equal(retrieveWorldMemory(state,'What did I promise Gorren?').commitments.length,1);
 assert.equal(retrieveWorldMemory(state,'What did I promise?').commitments.length,2);
 assert.ok(loadGame(state));
});

test('promise recall distinguishes the listener from an actor mentioned inside its future contents',()=>{
 const first='Mara, I promise to warn Gorren about the bridge. ',second='Gorren, I promise to tell Mara about the chain.';
 const action=first+second;
 const {state}=append(at(),action,records(action,[{text:first,kind:'promise'},
  {text:second,kind:'promise',audience:['ogre'],scene:'bridge'}]),{mutate:s=>{s.scene='bridge';}});
 state.history=[];
 const loaded=loadGame(JSON.stringify(state));assert.ok(loaded);
 for(const query of ['What did I promise Mara?','What promises did I make to Mara?','What are my commitments to the hunter?']){
  assert.deepEqual(retrieveWorldMemory(loaded,query).commitments.map(note=>note.text),[first],query);
 }
 for(const query of ['What have I promised Gorren?','What did I promise to the ogre?','What commitments have I made to Gorren?']){
  assert.deepEqual(retrieveWorldMemory(loaded,query).commitments.map(note=>note.text),[second],query);
 }
 assert.equal(retrieveWorldMemory(loaded,'What did I promise about Mara?').commitments.length,2,'A topic query is not an explicit recipient query');
 assert.equal(retrieveWorldMemory(loaded,'What did I promise?').commitments.length,2);
});

test('legacy promise recall uses its actual listener even when another actor appears in the promise',()=>{
 const action='I promise Mara to warn the ogre about the chain.';
 const result=applyAction(at(),action);
 assert.equal(result.state.memory.commitments.length,1);
 result.state.history=[];
 const loaded=loadGame(JSON.stringify(result.state));assert.ok(loaded);
 assert.equal(retrieveWorldMemory(loaded,'What did I promise Mara?').commitments.length,1);
 assert.equal(retrieveWorldMemory(loaded,'What did I promise Gorren?').commitments.length,0);
 assert.equal(retrieveWorldMemory(loaded,'What did I promise about the ogre?').commitments.length,1);
});

test('explicit speech options suppress legacy whole-input notes even when empty',()=>{
 const previous=at(),action='I promise Mara a map. I eat the stew.';
 const result=append(previous,action,[],{intent:{kind:'promise',audience:['mara'],targetIds:[]},mutate:s=>{s.flags.stewUsed=true;}});
 assert.ok(result.event);assert.equal(result.event.kind,'world-change');assert.equal(Object.hasOwn(result.event,'speech'),false);
 assert.equal(result.state.memory.testimony.length,0);assert.equal(result.state.memory.commitments.length,0);
 const noEffects=append(previous,action,[],{intent:{kind:'promise',audience:['mara'],targetIds:[]}});
 assert.equal(noEffects.event,null);assert.deepEqual(noEffects.state.memory,previous.memory);
 const entries=records(action,[{text:'I promise Mara a map. ',kind:'promise'}]);
 const withDelivered=append(previous,action,entries,{intent:{kind:'promise',audience:['mara'],targetIds:[]}});
 assert.equal(withDelivered.state.memory.testimony.length,1);assert.equal(withDelivered.state.memory.commitments.length,1);
 assert.equal(withDelivered.state.memory.commitments[0].text,entries[0].text);
});

test('legacy single-speech records retain their old event and note shape without source fields',()=>{
 const action='I promise Mara I will return her map';
 const result=applyAction(at(),action),memory=structuredClone(result.state.memory);
 const event=memory.events.at(-1),note=memory.commitments.at(-1);
 assert.equal(event.kind,'promise');assert.equal(Object.hasOwn(event,'speech'),false);
 assert.deepEqual(note,{eventId:event.id,text:action,audience:['mara'],status:'open'});
 const loaded=loadGame(JSON.stringify(result.state));assert.ok(loaded);assert.deepEqual(loaded.memory,memory);
 assert.equal(retrieveWorldMemory(loaded,'Mara promise').commitments.length,1);
 badSave(result.state,s=>{s.memory.commitments[0].source='s0';},'legacy note cannot claim nonexistent source provenance');
});

test('eight source entries fit one event and a ninth is rejected before memory mutation',()=>{
 const pieces=Array.from({length:8},(_,i)=>'What about '+i+'? '),action=pieces.join('');
 const entries=records(action,pieces.map(text=>({text,kind:'question',audience:[]})));
 const {state,event}=append(at(),action,entries);assert.equal(event.speech.length,8);assert.ok(loadGame(state));
 const target=at(),before=materialSnapshot(target);target.turn++;const old=JSON.stringify(target.memory);
 const extra=structuredClone(entries);extra.push({...extra.at(-1),source:'s8'});
 assert.throws(()=>recordWorldEvent(target,before,{kind:'plan'},action,'No effect.',{speech:extra}),/Invalid completed speech/);
 assert.equal(JSON.stringify(target.memory),old);
});

test('malformed source identities, ranges, text, kinds and actor scenes invalidate persisted speech',()=>{
 const {state}=twoPromises();
 const mutations=[
  ['nonarray',s=>{s.memory.events[0].speech={};}],['empty',s=>{s.memory.events[0].speech=[];}],
  ['duplicate source',s=>{s.memory.events[0].speech[1].source='s0';}],
  ['reordered source IDs',s=>{s.memory.events[0].speech[0].source='s2';}],
  ['out of bound source',s=>{s.memory.events[0].speech[0].source='s8';}],
  ['array source',s=>{s.memory.events[0].speech[0].source=['s0'];}],
  ['negative start',s=>{s.memory.events[0].speech[0].start=-1;}],
  ['fractional end',s=>{s.memory.events[0].speech[0].end-=0.5;}],
  ['empty range',s=>{s.memory.events[0].speech[0].end=0;}],
  ['out of bounds end',s=>{s.memory.events[0].speech[1].end=401;}],
  ['overlapping ranges',s=>{s.memory.events[0].speech[1].start=1;}],
  ['different text',s=>{s.memory.events[0].speech[0].text='I paid Gorren.';}],
  ['unsupported kind',s=>{s.memory.events[0].speech[0].kind='world-truth';}],
  ['extra authority',s=>{s.memory.events[0].speech[0].authority='verified';}],
  ['invalid scene',s=>{s.memory.events[0].speech[0].scene='missing-room';}],
  ['absent listener scene',s=>{s.memory.events[0].speech[0].scene='tower';}],
  ['unknown listener',s=>{s.memory.events[0].speech[0].audience=['edrin'];}],
  ['duplicate listener',s=>{s.memory.events[0].speech[0].audience=['mara','mara'];}],
  ['array listener',s=>{s.memory.events[0].speech[0].audience=[['mara']];}],
  ['missing player entity',s=>{s.memory.events[0].entities=s.memory.events[0].entities.filter(e=>e!=='player');}],
  ['missing listener entity',s=>{s.memory.events[0].entities=s.memory.events[0].entities.filter(e=>e!=='mara');}],
 ];
 for(const [label,mutate] of mutations)badSave(state,mutate,label);
});

test('source-bound notes cannot duplicate, change source, alter audiences, or claim stronger truth',()=>{
 const {state}=twoPromises();
 const mutations=[
  ['duplicate commitment',s=>{s.memory.commitments.push(structuredClone(s.memory.commitments[0]));}],
  ['duplicate testimony',s=>{s.memory.testimony.push(structuredClone(s.memory.testimony[0]));}],
  ['wrong source',s=>{s.memory.commitments[0].source='s1';}],
  ['unknown source',s=>{s.memory.commitments[0].source='s7';}],
  ['missing source',s=>{delete s.memory.commitments[0].source;}],
  ['wrong event',s=>{s.memory.commitments[0].eventId=2;}],
  ['string event ID',s=>{s.memory.commitments[0].eventId='1';}],
  ['whole-turn text',s=>{s.memory.commitments[0].text=s.memory.events[0].action;}],
  ['wrong audience',s=>{s.memory.commitments[0].audience=['ogre'];s.memory.events[0].entities.push('ogre');}],
  ['missing audience',s=>{s.memory.commitments[0].audience=[];}],
  ['invented authority',s=>{s.memory.testimony[0].authority='world-truth';}],
  ['invented status',s=>{s.memory.commitments[0].status='verified-fulfilled';}],
  ['extra note kind',s=>{s.memory.commitments[0].kind='statement';}],
  ['dropped commitment',s=>{s.memory.commitments.shift();}],
  ['dropped testimony',s=>{s.memory.testimony.shift();}],
 ];
 for(const [label,mutate] of mutations)badSave(state,mutate,label);
});

test('questions and reports cannot acquire promise notes through another clause identity',()=>{
 const question='Mara, where is the tower? ',report='I tell Mara that I returned.';
 const action=question+report;
 const {state}=append(at(),action,records(action,[{text:question,kind:'question'},{text:report,kind:'statement'}]));
 badSave(state,s=>{s.memory.testimony.push({eventId:1,source:'s0',text:question,audience:['mara'],authority:'player-statement'});},'question testimony');
 badSave(state,s=>{s.memory.commitments.push({eventId:1,source:'s1',text:report,audience:['mara'],status:'open'});},'report commitment');
});

test('Unicode source ranges retain exact quoted text and cannot split a surrogate pair',()=>{
 const text='I tell Mara “The 🌙 is bright.”';
 const {state}=append(at(),text,records(text,[{text,kind:'statement'}]));assert.ok(loadGame(state));
 badSave(state,s=>{
  const e=s.memory.events[0],entry=e.speech[0];entry.start=e.action.indexOf('🌙')+1;entry.text=e.action.slice(entry.start,entry.end);
  s.memory.testimony[0].text=entry.text;
 },'range splits Unicode character');
});

test('invalid engine speech options fail before any event, note or sequence number is changed',()=>{
 const state=at(),before=materialSnapshot(state);state.turn++;
 const action='I promise Mara to return.',entry=records(action,[{text:action,kind:'promise'}])[0],old=JSON.stringify(state.memory);
 for(const speech of [null,undefined,{},[{...entry,source:['s0']}],[{...entry,audience:['ogre']}],[{...entry,text:'rewritten'}]]){
  assert.throws(()=>recordWorldEvent(state,before,{kind:'promise',audience:['mara']},action,'No effect.',{speech}),/Invalid completed speech/);
  assert.equal(JSON.stringify(state.memory),old);
 }
});
