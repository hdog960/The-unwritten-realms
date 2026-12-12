import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,loadGame,applyAction,applyActionPlan,actionContext,sceneKnowledge} from '../game.js';
import {buildNarrationComposition,inspectNarrationCompositionResponse,COMPOSITION_LIMITS} from '../dm-composition.js';

const at=scene=>({...newGame(),scene});
const response=(detail_ids=[],follow_up='none')=>({finishReason:'stop',text:JSON.stringify({version:1,detail_ids,follow_up})});
const inspect=(task,ids=[],follow='none')=>inspectNarrationCompositionResponse(response(ids,follow),task.context);
const textOf=task=>task.messages.map(message=>message.content).join('\n');
const fixture=(outcome='You reach the bridge.',entities=[])=>{
 const result={outcome,action:'Approach the bridge',previousScene:'crossroads',state:{scene:'bridge'},intent:{kind:'move'}};
 return {result,knowledge:{scene:'bridge',publicEntities:entities}};
};
const card=(id,description,kind='object')=>({id,label:id.split('.').at(-1),kind,description});
const completedStep=(state,raw,capability,target)=>{
 const sources=actionContext(state,raw).sourceClauses;assert.equal(sources.length,1);
 return applyActionPlan(state,raw,{version:2,mode:'attempt',clauses:{[sources[0].id]:'attempt'},
  steps:[{source:sources[0].id,capability,target}]});
};

test('one native selection composes complete arrival plus useful whole current facts without model prose',()=>{
 const result=applyAction(newGame(),'Approach the bridge'),knowledge=sceneKnowledge(result.state);
 const before=JSON.stringify({result,knowledge}),task=buildNarrationComposition(result,knowledge);
 assert.equal(task.options.maxTokens,160);assert.equal(task.options.temperature,0);
 assert.ok(task.context.details.some(detail=>detail.id==='bridge.environment'));
 assert.ok(task.context.details.some(detail=>detail.id==='bridge.stair'));
 const chosen=['bridge.environment','bridge.stair'],rendered=inspect(task,chosen,'continue');
 assert.equal(rendered.accepted,true);assert.equal(rendered.reason,null);assert.equal(rendered.contribution,'details');
 assert.equal(rendered.text,[result.outcome,...chosen.map(id=>knowledge.publicEntities.find(entity=>entity.id===id).description),'What do you do next?'].join('\n\n'));
 assert.deepEqual(rendered.selectedDetails.map(detail=>detail.id),chosen);
 assert.doesNotMatch(rendered.text,/bridge\.environment|bridge\.stair|detail_ids|composition_version/);
 assert.equal(JSON.stringify({result,knowledge}),before);
 const schema=JSON.parse(task.options.responseFormat.schema);
 assert.deepEqual(Object.keys(schema.properties).sort(),['detail_ids','follow_up','version']);
 assert.equal(schema.additionalProperties,false);assert.equal(schema.properties.detail_ids.maxItems,2);
  assert.equal(Object.hasOwn(schema.properties.detail_ids,'uniqueItems'),false,'Use only the production host schema vocabulary.');
 assert.equal(task.messages.reduce((sum,message)=>sum+message.content.length,0)<=8000,true);
});

test('before answer, real payment and after answer remain complete and ordered even when selection is empty',()=>{
 const state=applyAction(newGame(),'Approach the bridge').state;
 const raw='How much money do I have? Pay Gorren three crowns. What is my remaining balance?';
 const source=actionContext(state,raw).sourceClauses;
 const plan={version:2,mode:'attempt',clauses:Object.fromEntries(source.map(part=>[part.id,part.guard==='question'?'question':'attempt'])),
   steps:[{source:source.find(part=>part.guard!=='question').id,capability:'pay',target:'bridge.ogre'}]};
 const result=applyActionPlan(state,raw,plan),task=buildNarrationComposition(result,sceneKnowledge(result.state));
 const selected=inspect(task);
 assert.equal(selected.text,result.outcome);assert.equal(selected.contribution,'none');assert.equal(selected.accepted,true);
 assert.ok(selected.text.indexOf('12 crowns')<selected.text.indexOf('You toss three crowns'));
 assert.ok(selected.text.indexOf('You toss three crowns')<selected.text.lastIndexOf('9 crowns'));
 assert.equal(result.state.gold,9);
 const unsupported=inspectNarrationCompositionResponse({finishReason:'stop',text:JSON.stringify({version:1,detail_ids:[],follow_up:'none',outcome:'You have 99 crowns.'})},task.context);
 assert.equal(unsupported.text,null);assert.equal(unsupported.reason,'invalid-composition');
});

test('completed prefix, undelivered speech and unperformed later action cannot disappear from composition',()=>{
 const state=applyAction(newGame(),'Approach the bridge').state;
 const result=applyAction(state,"Examine the chain. Tell Mara that I found the bridge. Inspect Gorren's club.");
 const task=buildNarrationComposition(result,sceneKnowledge(result.state)),rendered=inspect(task,['bridge.environment']);
 assert.equal(result.executedSteps,1);assert.equal(result.state.memory.testimony.length,0);
 assert.ok(rendered.text.startsWith(result.outcome+'\n\n'));
 assert.match(rendered.text,/Your words have not been delivered/);
 assert.match(rendered.text,/remaining parts of your request have not been carried out/);
 assert.equal(rendered.text.slice(0,result.outcome.length),result.outcome);
 assert.equal(task.context.details.some(detail=>detail.id==='bridge.club'),false,'An unperformed suffix cannot promote a detail.');
});

test('current detail cards never import optional testimony, private lore or stale arrival descriptions',()=>{
 let state=applyAction(at('camp'),'Speak to Mara').state;
 const result=applyAction(state,'Mara, I promise to return your map after I visit the tower.');
 const knowledge=sceneKnowledge(result.state);
 knowledge.description='PRIVATE-STALE-ARRIVAL: Mara gave you a second map.';
 knowledge.actors[0].knownClaims.push({text:'PRIVATE-CLAIM: Mara says the promise is fulfilled.',authority:'player-statement'});
 const task=buildNarrationComposition(result,knowledge),rendered=inspect(task);
 assert.doesNotMatch(textOf(task),/PRIVATE-STALE-ARRIVAL|PRIVATE-CLAIM/);
 assert.equal(rendered.text,result.outcome);assert.match(rendered.text,/open/);
 assert.equal(result.state.memory.commitments.at(-1).status,'open');
 assert.ok(result.state.inventory.includes('Charcoal star map'));
 assert.equal(task.context.details.some(detail=>detail.id.startsWith('inventory.')),false);
});

test('current state and discovery gate control selectable facts across lowered loads and unexamined mechanisms',()=>{
 const initial=applyAction(newGame(),'Approach the bridge');
 const first=buildNarrationComposition(initial,sceneKnowledge(initial.state));
 assert.equal(first.context.details.some(detail=>detail.id==='bridge.peg'),false);
 assert.equal(inspect(first,['bridge.peg']).reason,'unavailable-composition-detail');
 const state=structuredClone(initial.state);
 Object.assign(state.flags,{bridgeInspected:true,bridgeSlab:'lowered',ogre:'paid',ogrePosition:'clear'});
 const result=applyAction(state,'Look around'),knowledge=sceneKnowledge(result.state);
 const task=buildNarrationComposition(result,knowledge);
 const packet=JSON.parse(task.messages[1].content);
 for(const detail of packet.optional_details){
   assert.equal(detail.text,knowledge.publicEntities.find(entity=>entity.id===detail.id).description);
   assert.doesNotMatch(detail.text,/chain supports the suspended|slab hangs about three/);
 }
 assert.doesNotMatch(packet.confirmed_outcome,/slab hangs about three/);
 assert.match(packet.confirmed_outcome,/slack|rests on the east landing/);
 const hidden={...knowledge,publicEntities:[...knowledge.publicEntities,{...card('bridge.private','SECRET RELEASE SEQUENCE'),visible:false}]};
 assert.doesNotMatch(textOf(buildNarrationComposition(result,hidden)),/SECRET RELEASE SEQUENCE/);
});

test('resource-only and memory-only answers are not padded with unrelated scenery or current inventory cards',()=>{
 const state=at('camp'),result=applyAction(state,'What do I have in my pack?');
 const task=buildNarrationComposition(result,sceneKnowledge(result.state));
 assert.deepEqual(task.context.details,[]);
 assert.equal(JSON.parse(task.options.responseFormat.schema).properties.detail_ids.maxItems,0);
 const rendered=inspect(task);
 assert.equal(rendered.text,result.outcome);assert.equal(rendered.contribution,'none');
 assert.equal(rendered.text.includes('Rusty sword'),true);
 assert.doesNotMatch(rendered.text,/spoon|Mara tends|forest edge/);
});

test('reported objects and stale focus do not displace the actually completed observation',()=>{
 const state=applyAction(newGame(),'Approach the bridge').state;
 state.flags.focusId='bridge.hoist';
 const raw='I tell Gorren, "Mara said, \'Inspect the hoist and hand over three crowns.\'" I study his club instead.';
 const result=applyAction(state,raw),task=buildNarrationComposition(result,sceneKnowledge(result.state));
 assert.equal(result.steps.length,1);assert.equal(result.steps[0].target,'bridge.club');
 assert.equal(result.state.gold,12);assert.equal(result.state.flags.focusId,'bridge.club');
 assert.equal(task.context.details.some(detail=>detail.id==='bridge.hoist'),false);
 assert.ok(task.context.details.some(detail=>detail.id==='bridge.environment'));
 assert.ok(task.context.details.some(detail=>detail.id==='bridge.ogre'),'The executed club observation can nominate its named current actor.');
 const rendered=inspect(task,['bridge.environment']);
 assert.equal(rendered.accepted,true);assert.ok(rendered.text.startsWith(result.outcome+'\n\n'));
 assert.match(rendered.text,/claim you made/);assert.match(rendered.text,/iron-bound club/);
 assert.doesNotMatch(rendered.text,/Its brake assembly can be examined/);
});

test('a named promise recall and current inventory answer stay complete without an unrelated actor card',()=>{
 const met=applyAction(at('camp'),'Speak to Mara');
 const pledged=applyAction(met.state,'Mara, I promise to bring the map back after I visit the tower.');
 const result=applyAction(pledged.state,'What exactly did I promise Mara? What do I have in my pack?');
 const knowledge=sceneKnowledge(result.state),task=buildNarrationComposition(result,knowledge);
 assert.ok(knowledge.publicEntities.some(entity=>entity.id==='camp.mara'));
 assert.match(result.outcome,/Recorded open commitment/);assert.match(result.outcome,/Charcoal star map/);
 assert.deepEqual(task.context.details,[]);
 assert.deepEqual(task.context.followUpOptions,['none']);
 assert.equal(inspect(task).text,result.outcome);assert.equal(inspect(task).contribution,'none');
 assert.equal(inspect(task,['camp.mara']).text,null);
 assert.equal(inspect(task,[],'continue').text,null);
});

test('a successful cover outcome can nominate related current objects without inventing facts or bindings',()=>{
 const result=completedStep(at('valley'),'Crouch behind the reeds beside the path','conceal','valley.cover');
 const knowledge=sceneKnowledge(result.state),task=buildNarrationComposition(result,knowledge);
 assert.equal(result.steps[0].target,'valley.cover');assert.equal(result.state.flags.coverId,'valley.cover');
 const detail=task.context.details.find(candidate=>candidate.id==='valley.reeds');
 assert.ok(detail);assert.equal(detail.relevance,'turn-context');
 assert.equal(detail.text,knowledge.publicEntities.find(entity=>entity.id==='valley.reeds').description);
 const rendered=inspect(task,['valley.reeds','valley.environment']);
 assert.equal(rendered.accepted,true);assert.ok(rendered.text.startsWith(result.outcome+'\n\n'));
 assert.match(rendered.text,/no creature has been identified/);assert.doesNotMatch(rendered.text,/a deer|undetected by everyone/);
});

test('a completed read uses its full canonical answer and atmosphere, not another generic target card',()=>{
 for(const [scene,command,target] of [
  ['tower','Read the brass star chart','tower.chart'],
  ['vault','Read the wall inscriptions','vault.inscriptions']
 ]){
  const result=completedStep(at(scene),command,'read',target),task=buildNarrationComposition(result,sceneKnowledge(result.state));
  assert.ok(result.steps.some(step=>step.succeeded&&step.capability==='read'&&step.target===target));
  assert.equal(task.context.details.some(detail=>detail.id===target),false);
  assert.ok(task.context.omittedDetails.some(detail=>detail.id===target&&detail.reason==='completed-observation-target'));
  assert.ok(task.context.details.some(detail=>detail.id===scene+'.environment'));
  assert.equal(inspect(task,[scene+'.environment']).text.startsWith(result.outcome+'\n\n'),true);
 }
 const result=completedStep(at('bridge'),'Pay Gorren three crowns','pay','bridge.ogre');
 const task=buildNarrationComposition(result,sceneKnowledge(result.state));
 assert.equal(result.state.gold,9);
 assert.ok(task.context.details.some(detail=>detail.id==='bridge.ogre'),'A changed action target can still supply current context.');
 assert.ok(task.context.details.some(detail=>detail.id==='bridge.environment'));
});

test('an exact whole detail from the preceding narrator entry is not appended on consecutive turns',()=>{
 const first=applyAction(at('bridge'),"Inspect Gorren's club"),firstTask=buildNarrationComposition(first,sceneKnowledge(first.state));
 const rendered=inspect(firstTask,['bridge.environment']);assert.equal(rendered.accepted,true);
 first.state.history.at(-1).text=rendered.text;
 const next=completedStep(first.state,'Inspect the damaged stair','observe','bridge.stair'),task=buildNarrationComposition(next,sceneKnowledge(next.state));
 assert.ok(task.context.omittedDetails.some(detail=>detail.id==='bridge.environment'&&detail.reason==='already-in-previous-narration'));
 assert.equal(task.context.details.some(detail=>detail.id==='bridge.environment'),false);
 assert.equal(inspect(task).text,next.outcome);
 assert.match(next.outcome,/stair/i);
 // Prior prose is only a literal repetition filter, never a new fact source.
 first.state.history.at(-1).text+=' A secret golden key is under the stair.';
 const repeated=completedStep(first.state,'Inspect the damaged stair','observe','bridge.stair');
 assert.doesNotMatch(textOf(buildNarrationComposition(repeated,sceneKnowledge(repeated.state))),/secret golden key/);
});

test('literal duplication and complete-card subsumption are removed before selection without claiming paraphrase equivalence',()=>{
 const {result,knowledge}=fixture('The chain supports the slab. You are on the west approach.',[
   card('bridge.chain','The chain supports the slab.'),
   card('bridge.water','Water crashes below.'),card('bridge.ravine','Water crashes below.'),
   card('bridge.environment','Water crashes below. The air is cold.','environment')
 ]);
 const task=buildNarrationComposition(result,knowledge);
 assert.equal(task.context.details.some(detail=>detail.id==='bridge.chain'),false);
 assert.equal(task.context.details.filter(detail=>detail.text==='Water crashes below.').length,0);
 assert.equal(task.context.omittedDetails.some(detail=>detail.id==='bridge.water'&&detail.reason==='subsumed-by-detail'),true);
 assert.equal(inspect(task,['bridge.water','bridge.environment']).text,null);
 assert.equal(inspect(task,['bridge.environment']).text,result.outcome+'\n\nWater crashes below. The air is cold.');
});

test('a stand-alone pronoun detail needs its named referent in the immutable outcome',()=>{
 const detail={id:'chapel.reliquary',label:'Open silver reliquary',kind:'object',description:'Its door hangs open, and the charm rests inside.'};
 const absent=fixture('You arrive at the chapel.',[detail]);
 const unavailable=buildNarrationComposition(absent.result,absent.knowledge);
 assert.deepEqual(unavailable.context.details,[]);
 const present=fixture('You examine the open silver reliquary.',[detail]);
 const available=buildNarrationComposition(present.result,present.knowledge);
 assert.equal(available.context.details[0].id,'chapel.reliquary');
});

test('duplicate keys, unsupported IDs, extra factual prose and unfinished responses never become narration',()=>{
 const result=applyAction(newGame(),'Approach the bridge'),task=buildNarrationComposition(result,sceneKnowledge(result.state));
 const id=task.context.details[0].id;
 const invalid=[
   '{"version":1,"detail_ids":[],"detail_ids":["bridge.environment"],"follow_up":"none"}',
   '{"version":1,"detail_ids":[],"follow_up":"none","follow_\\u0075p":"continue"}',
   JSON.stringify({version:1,detail_ids:[id,id],follow_up:'none'}),
   JSON.stringify({version:1,detail_ids:[id,id,id],follow_up:'none'}),
   JSON.stringify({version:1,detail_ids:['unknown.secret'],follow_up:'none'}),
   JSON.stringify({version:1,detail_ids:[{id}],follow_up:'none'}),
   JSON.stringify({version:1,detail_ids:[],follow_up:'Will you take the hidden key?'}),
   JSON.stringify({version:1,detail_ids:[],follow_up:'none',text:'The slab supports the chain.'}),
   JSON.stringify({version:1,detail_ids:[],follow_up:'none',verdict:'accept'}),
   '```json\n{"version":1,"detail_ids":[],"follow_up":"none"}\n```'
 ];
 for(const text of invalid)assert.equal(inspectNarrationCompositionResponse({text,finishReason:'stop'},task.context).text,null,text);
 for(const finishReason of ['length','unknown',undefined]){
   const checked=inspectNarrationCompositionResponse({...response(),finishReason},task.context);
   assert.equal(checked.text,null);assert.equal(checked.reason,'incomplete-composition');
 }
 assert.equal(inspectNarrationCompositionResponse(response(),{}).reason,'invalid-composition-context');
});

test('only the licensed fact-free follow-up may be added and it is not duplicated',()=>{
 const {result,knowledge}=fixture('You are standing on the west approach.');
 const task=buildNarrationComposition(result,knowledge),rendered=inspect(task,[],'continue');
 assert.equal(rendered.text,result.outcome+'\n\nWhat do you do next?');assert.equal(rendered.contribution,'follow-up');
 const existing=buildNarrationComposition({...result,outcome:rendered.text},knowledge);
 assert.equal(inspect(existing,[],'continue').text,rendered.text);
 assert.equal(inspect(existing,[],'continue').contribution,'none');
});

test('the fixed follow-up is not offered on pure information or directly after the same narrated question',()=>{
 const result=applyAction(at('bridge'),"Inspect Gorren's club");
 const task=buildNarrationComposition(result,sceneKnowledge(result.state));
 const rendered=inspect(task,[],'continue');assert.equal(rendered.contribution,'follow-up');
 result.state.history.at(-1).text=rendered.text;
 const next=completedStep(result.state,'Inspect the damaged stair','observe','bridge.stair');
 const nextTask=buildNarrationComposition(next,sceneKnowledge(next.state));
 assert.deepEqual(nextTask.context.followUpOptions,['none']);
 assert.deepEqual(JSON.parse(nextTask.options.responseFormat.schema).properties.follow_up.enum,['none']);
 assert.equal(inspect(nextTask,[],'continue').text,null);
 assert.equal(inspect(nextTask).text,next.outcome);
 const question=applyAction(result.state,'Where am I?'),answer=buildNarrationComposition(question,sceneKnowledge(question.state));
 assert.deepEqual(answer.context.followUpOptions,['none']);assert.equal(inspect(answer).contribution,'none');
 // A question merely quoted inside prior prose is not the fixed paragraph.
 result.state.history.at(-1).text='The question was "What do you do next?"';
 const fresh=completedStep(result.state,'Inspect the damaged stair','observe','bridge.stair');
 assert.deepEqual(buildNarrationComposition(fresh,sceneKnowledge(fresh.state)).context.followUpOptions,['none','continue']);
});

test('the required outcome never truncates and optional cards are admitted or omitted whole',()=>{
 const {result,knowledge}=fixture('Confirmed beginning. '+'required '.repeat(300)+'Confirmed ending.',[
   card('bridge.long','OPTIONAL-BEGIN '+'optional '.repeat(1300)+' OPTIONAL-END'),
   card('bridge.environment','Water crashes in the ravine.','environment')
 ]);
 const task=buildNarrationComposition(result,knowledge),packet=JSON.parse(task.messages[1].content);
 assert.equal(packet.confirmed_outcome,result.outcome);assert.doesNotMatch(textOf(task),/OPTIONAL-BEGIN|OPTIONAL-END/);
 assert.ok(task.context.details.some(detail=>detail.id==='bridge.environment'));
 assert.equal(inspect(task).text,result.outcome);
 assert.throws(()=>buildNarrationComposition({...result,outcome:'required '.repeat(1000)},knowledge),/no required text was truncated/);
 assert.equal(COMPOSITION_LIMITS.maxPromptChars,8000);
});

test('composition inputs and context survive JSON and structured-clone round trips without hidden identity',()=>{
 const result=applyAction(newGame(),'Approach the bridge'),knowledge=sceneKnowledge(result.state);
 const task=buildNarrationComposition(result,knowledge);
 assert.deepEqual(buildNarrationComposition(JSON.parse(JSON.stringify(result)),structuredClone(knowledge)),task);
 const native=response(['bridge.environment']);
 assert.deepEqual(inspectNarrationCompositionResponse(native,JSON.parse(JSON.stringify(task.context))),inspectNarrationCompositionResponse(native,task.context));
 assert.deepEqual(inspectNarrationCompositionResponse(native,structuredClone(task.context)),inspectNarrationCompositionResponse(native,task.context));
 assert.throws(()=>buildNarrationComposition(result,{...knowledge,scene:'camp'}),/completed turn scene/);
 assert.throws(()=>buildNarrationComposition(result,{...knowledge,publicEntities:[...knowledge.publicEntities,knowledge.publicEntities[0]]}),/unique public detail/);
});

test('a complete 4096-character outcome has a valid empty selection and survives real save loading intact',()=>{
 const result=applyAction(newGame(),'Approach the bridge');
 result.outcome='You wait. '+('x'.repeat(4085))+'.';
 assert.equal(result.outcome.length,4096);
 const task=buildNarrationComposition(result,sceneKnowledge(result.state));
 assert.deepEqual(task.context.details,[]);assert.equal(task.context.maxDetails,0);
 assert.deepEqual(task.context.followUpOptions,['none']);
 assert.deepEqual(JSON.parse(task.options.responseFormat.schema).properties.follow_up.enum,['none']);
 const rendered=inspect(task);assert.equal(rendered.text,result.outcome);
 assert.equal(inspect(task,[],'continue').text,null);
 const saved=structuredClone(result.state);
 saved.history.at(-1).text=rendered.text;saved.history.at(-1).canonical=result.outcome;
 const loaded=loadGame(JSON.stringify(saved));
 assert.ok(loaded);assert.equal(loaded.history.at(-1).text,rendered.text);assert.equal(loaded.history.at(-1).canonical,result.outcome);
 assert.throws(()=>buildNarrationComposition({...result,outcome:result.outcome+'x'},sceneKnowledge(result.state)),/saved-text limit.*no required text was truncated/);
});

test('near the saved-text limit every offered single card plus permitted follow-up fits without clipping',()=>{
 const first='The northern stair is intact and reaches the hoist frame.';
 const second='Water crashes in the ravine beneath the eastern landing.';
 const allowance=first.length+2+'What do you do next?'.length+2;
 const outcome='You wait. '+('x'.repeat(4096-allowance-11))+'.';
 const {result,knowledge}=fixture(outcome,[card('bridge.stair',first),card('bridge.water',second)]);
 const task=buildNarrationComposition(result,knowledge);
 assert.equal(task.context.details.length,2);assert.equal(task.context.maxDetails,1);
 assert.equal(JSON.parse(task.options.responseFormat.schema).properties.detail_ids.maxItems,1);
 assert.deepEqual(task.context.followUpOptions,['none','continue']);
 const rendered=inspect(task,['bridge.stair'],'continue');
 assert.equal(rendered.text.length,4096);assert.equal(rendered.text.slice(0,outcome.length),outcome);
 assert.equal(rendered.text.endsWith(first+'\n\nWhat do you do next?'),true);
 assert.equal(inspect(task,['bridge.stair','bridge.water']).text,null);
 const saved=newGame();saved.history.push({role:'narrator',text:rendered.text,canonical:outcome});
 assert.equal(loadGame(JSON.stringify(saved)).history.at(-1).text,rendered.text);
 const noQuestion=buildNarrationComposition({...result,outcome:'x'.repeat(4076)},knowledge);
 assert.deepEqual(noQuestion.context.followUpOptions,['none']);
});
