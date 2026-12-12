import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,promptFor,sceneKnowledge,canonicalActionForProposal} from '../game.js';
import {buildDMPrompt,buildInterpretationPrompt,parseInterpretation,interpretationFormat} from '../dm-context.js';
import {buildNarrationReviewPrompt} from '../dm-review.js';

const packetOf=messages=>JSON.parse(messages.find(message=>message.role==='user').content);
const entitiesOf=packet=>packet.current_state.entities.rows.map(row=>Object.fromEntries(packet.current_state.entities.columns.map((column,index)=>[column,row[index]])));

test('arrival prompt establishes DM role, useful detail, and the actual bridge objects',()=>{
 const result=applyAction(newGame(),'Approach the bridge');
 const prompt=promptFor(result,{omitOptionalMemory:true});
 assert.match(prompt[0].content,/Dungeon Master/);
 assert.match(prompt[0].content,/useful supported detail/);
 assert.match(prompt[0].content,/supported detail without filling a word count/);
 assert.doesNotMatch(prompt[0].content,/100–160 words/);
 assert.match(prompt[0].content,/witnessed or were told/);
 assert.match(prompt[1].content,/rusted iron chain/);
 assert.match(prompt[1].content,/east landing/);
 assert.match(prompt[1].content,/Rusty sword/);
 assert.ok(prompt[1].content.endsWith('Confirmed outcome: '+result.outcome));
 assert.ok(prompt.reduce((n,m)=>n+m.content.length,0)<2600);
});
test('production interpretation schema names exact allowed target IDs instead of free descriptions',()=>{
 const knowledge={location:'Bridge',visible:'The iron chain holds a slab.',proposalTargets:{inspect:['chain','slab'],move:['crossroads'],talk:['ogre']}};
 const schema=JSON.parse(interpretationFormat(knowledge).schema);
 assert.deepEqual(schema.properties.target.enum,['none','chain','slab','crossroads','ogre']);
 assert.ok(!schema.properties.target.enum.includes("the old bridge hoist's rusted iron chain"));
 const messages=buildInterpretationPrompt('Appraise those iron links above Gorren',knowledge);
 assert.match(messages[0].content,/EXACT target ID/);
 assert.match(messages[1].content,/"availableTargets":/);
 assert.match(messages[1].content,/"inspect":\["chain","slab"\]/);
});
test('questions receive a direct answer request without executing the discussed action',()=>{
 const state=applyAction(newGame(),'Approach the bridge').state;
 const result=applyAction(state,'Could I shoot the chain?');
 const prompt=promptFor(result,{omitOptionalMemory:true});
 assert.match(prompt[0].content,/specific question first/);
 assert.match(prompt[1].content,/do not carry a bow/);
 assert.equal(result.state.hp,state.hp);
 assert.deepEqual(result.state.inventory,state.inventory);
});
test('optional memory is admitted as whole records and never erases the confirmed result',()=>{
 const result=applyAction(newGame(),'Look around');
 const knowledge=sceneKnowledge(result.state);
 const record={text:'PROMISE-START '+'x'.repeat(9000)+' PROMISE-END',status:'open'};
 const prompt=buildDMPrompt(result,knowledge,{commitments:[record]});
 assert.doesNotMatch(prompt[1].content,/PROMISE-START/);
 assert.ok(prompt[1].content.endsWith('Confirmed outcome: '+result.outcome));
 assert.throws(()=>buildDMPrompt({...result,outcome:'essential '.repeat(1000)},knowledge),/budget/);
});
test('PC retrieval leaves room to review a detailed draft without slicing required facts',()=>{
 const result=applyAction(newGame(),'Approach the bridge');
 const knowledge=sceneKnowledge(result.state);
 const records=Array.from({length:8},(_,i)=>({id:i+10,turn:i+1,kind:'observation',scene:'bridge',outcome:'WHOLE-'+i+' '+('recorded detail '.repeat(40))+' END-'+i,changes:[]}));
 const prompt=buildDMPrompt(result,knowledge,{events:records},{profileId:'pc'});
 const review=buildNarrationReviewPrompt(prompt,'A'.repeat(1400)+'.');
 assert.ok(review.reduce((n,m)=>n+m.content.length,0)<=8000);
 assert.match(prompt[1].content,/"chain":\{"supports":"slab","tension":"loaded"/);
 assert.match(prompt[1].content,/"stair":\{"location":"west abutment","usable":true/);
 const packet=packetOf(prompt);
 assert.equal(packet.confirmed_turn.outcome,result.outcome);
 assert.ok(packet.recorded_history.events.length>0&&packet.recorded_history.events.length<records.length);
 for(const admitted of packet.recorded_history.events)assert.equal(admitted.outcome,records.find(record=>record.id===admitted.id).outcome);
 for(let i=0;i<records.length;i++)assert.equal(prompt[1].content.includes('WHOLE-'+i),prompt[1].content.includes('END-'+i));
});
test('interpretation proposals are structured, grounded and never grant state mutation',()=>{
 const state=applyAction(newGame(),'Approach the bridge').state;
 const messages=buildInterpretationPrompt('I peer at those links.',sceneKnowledge(state));
 assert.match(messages[0].content,/Never execute/);
 assert.match(messages[1].content,/I peer at those links/);
 const good=parseInterpretation('{"kind":"inspect","target":"chain"}');
 assert.equal(canonicalActionForProposal(state,good).command,'Examine the chain');
 for(const text of ['```json\n{"kind":"move","target":"camp"}\n```','{"kind":"inspect","target":"chain","gold":999}','{"kind":"attack","target":"ogre"}'])assert.equal(parseInterpretation(text),null);
 assert.equal(canonicalActionForProposal(state,parseInterpretation('{"kind":"move","target":"camp"}')),null);
});

test('combined-turn narration retains ordered answers across an actual money change',()=>{
 const state=applyAction(newGame(),'Approach the bridge').state;
 const action='How much money do I have? Pay Gorren three crowns. What is my remaining balance?';
 const context=actionContext(state,action),physical=context.sourceClauses.find(p=>p.guard!=='question');
 const plan={version:2,mode:'attempt',clauses:Object.fromEntries(context.sourceClauses.map(p=>[p.id,p===physical?'attempt':'question'])),
  steps:[{source:physical.id,capability:'pay',target:'bridge.ogre'}]};
 const result=applyActionPlan(state,action,plan),before=JSON.stringify(result);
 assert.equal(result.state.gold,9);assert.equal(result.clauseResults.length,3);
 const prompt=promptFor(result,{profileId:'pc',omitOptionalMemory:true});
 const packet=packetOf(prompt),outcome=packet.confirmed_turn.outcome;
 assert.equal(outcome,result.outcome);
 assert.ok(outcome.indexOf('12 crowns')<outcome.indexOf('You toss three crowns'));
 assert.ok(outcome.indexOf('You toss three crowns')<outcome.lastIndexOf('9 crowns'));
 assert.equal(packet.current_state.gold,9);
 assert.deepEqual(packet.confirmed_turn.changes.find(change=>change.field==='gold'),{field:'gold',before:12,after:9});
 assert.match(prompt[0].content,/combined outcome in its recorded order, including each answer/);
 assert.match(prompt[0].content,/player_request is desired intent, not proof of completion/);
 assert.equal(JSON.stringify(result),before);
 assert.doesNotThrow(()=>buildNarrationReviewPrompt(prompt,'You had twelve crowns before paying Gorren three. You now have nine crowns.'));
});

test('narration distinguishes a real completed prefix from an undelivered statement and unperformed suffix',()=>{
 const state=applyAction(newGame(),'Approach the bridge').state;
 const result=applyAction(state,"Examine the chain. Tell Mara that I found the bridge. Inspect Gorren's club.");
 assert.deepEqual(result.clauseResults.map(p=>p.succeeded),[true,false]);
 assert.equal(result.executedSteps,1);assert.equal(result.state.flags.bridgeInspected,true);
 assert.equal(result.state.memory.testimony.length,0);
 const prompt=promptFor(result,{profileId:'pc',omitOptionalMemory:true});
 const packet=packetOf(prompt);
 assert.equal(packet.confirmed_turn.outcome,result.outcome);
 assert.deepEqual(packet.confirmed_turn.steps.map(step=>[step.capability,step.target,step.succeeded]),[['observe','bridge.chain',true]]);
 assert.match(prompt[1].content,/Your words have not been delivered/);
 assert.match(prompt[1].content,/remaining parts of your request have not been carried out/);
 assert.match(prompt[0].content,/failed attempts and unperformed later parts/);
 assert.match(prompt[0].content,/a later failure does not undo an earlier completed part/);
 assert.doesNotThrow(()=>buildNarrationReviewPrompt(prompt,'x'.repeat(1800)),'The complete mixed turn and gated catalog must leave a useful review allowance');
 const browser=promptFor(result,{omitOptionalMemory:true});
 assert.ok(browser[1].content.endsWith('Confirmed outcome: '+result.outcome));
 assert.ok(browser.reduce((n,m)=>n+m.content.length,0)<=2600,'Concise guidance must preserve the full outcome within the existing browser budget');
});

test('current outcome and open commitments remain separate from historical actions and reported speech',()=>{
 const state=applyAction(newGame(),'Approach the bridge').state;
 const promise=applyAction(state,'I promise Gorren that I will return with a tale.');
 assert.equal(promise.state.memory.commitments[0].status,'open');
 const result=applyAction(promise.state,'What did I promise Gorren?');
 const before=JSON.stringify(result);
 const prompt=buildDMPrompt(result,sceneKnowledge(result.state),{commitments:promise.state.memory.commitments,events:promise.state.memory.events},{profileId:'pc'});
 const packet=packetOf(prompt);
 assert.equal(packet.confirmed_turn.outcome,result.outcome);
 assert.deepEqual(packet.recorded_history.commitments,[promise.state.memory.commitments[0]]);
 assert.match(prompt[0].content,/Current facts outrank older memory/);
 assert.match(prompt[0].content,/An open promise is unfulfilled/);
 assert.match(prompt[0].content,/reported speech establishes what was said, not its truth/);
 assert.match(prompt[0].content,/Use supplied dialogue only/);
 assert.equal(JSON.stringify(result),before);
 assert.equal(result.state.memory.commitments[0].status,'open');
});

test('the complete current public catalog reaches writer and reviewer without legacy arrival conflicts',()=>{
 let state=applyAction(newGame(),'Enter the forest').state;
 state=applyAction(state,'Climb to the watchtower').state;
 const result=applyAction(state,'Read the star chart'),knowledge=sceneKnowledge(result.state);
 const before=JSON.stringify({result,knowledge});
 const source=buildDMPrompt(result,knowledge,{}, {profileId:'pc'}),packet=packetOf(source);
 assert.deepEqual(entitiesOf(packet),knowledge.publicEntities);
 assert.equal(packet.confirmed_turn.outcome,result.outcome);
 assert.match(entitiesOf(packet).find(entity=>entity.id==='tower.lantern').description,/unlit/);
 assert.match(entitiesOf(packet).find(entity=>entity.id==='tower.scene').description,/unlit/);
 const review=buildNarrationReviewPrompt(source,'You read the chart while the lantern remains unlit.');
 assert.deepEqual(JSON.parse(review[1].content).source_user_packet,packet);
 assert.equal(JSON.stringify({result,knowledge}),before);

 state=applyAction(newGame(),'Enter the forest').state;
 state=applyAction(state,'Follow the smoke').state;
 const camp=applyAction(state,'Inspect the cooking pot'),campKnowledge=sceneKnowledge(camp.state);
 const campPacket=packetOf(buildDMPrompt(camp,campKnowledge,{}, {profileId:'pc'}));
 assert.deepEqual(entitiesOf(campPacket),campKnowledge.publicEntities);
 assert.ok(!JSON.stringify(campPacket.current_state).includes(campKnowledge.description),'Static arrival prose must not compete with current facts');
 assert.match(entitiesOf(campPacket).find(entity=>entity.id==='camp.pot').description,/beside Mara/);
});

test('public catalog encoding preserves the discovery gate and every inspected physical relation',()=>{
 const arrived=applyAction(newGame(),'Approach the bridge');
 const before=packetOf(promptFor(arrived,{profileId:'pc',omitOptionalMemory:true}));
 assert.deepEqual(entitiesOf(before),sceneKnowledge(arrived.state).publicEntities);
 assert.ok(!entitiesOf(before).some(entity=>entity.id==='bridge.peg'));
 assert.doesNotMatch(JSON.stringify(before.current_state),/four-part|four hundred kilograms|retaining peg is split/);
 const inspected=applyAction(arrived.state,'Examine the hoist');
 const source=promptFor(inspected,{profileId:'pc',omitOptionalMemory:true}),after=packetOf(source);
 assert.deepEqual(entitiesOf(after),sceneKnowledge(inspected.state).publicEntities);
 assert.match(entitiesOf(after).find(entity=>entity.id==='bridge.hoist').description,/four-part chain purchase/);
 assert.equal(after.current_state.physicalState.chain.supports,'slab');
 assert.equal(after.current_state.physicalState.stair.usable,true);
 assert.equal(after.confirmed_turn.outcome,inspected.outcome);
 assert.doesNotThrow(()=>buildNarrationReviewPrompt(source,'x'.repeat(1800)));
});

test('intent, delivered words, historical public changes and current ownership have distinct authorities',()=>{
 let state=applyAction(newGame(),'Enter the forest').state;
 state=applyAction(state,'Follow the smoke').state;
 const gift=applyAction(state,'Speak to Mara');
 const promise=applyAction(gift.state,'I promise Mara I will return the map.');
 const immediate=packetOf(promptFor(promise,{profileId:'pc',omitOptionalMemory:true}));
 assert.equal(immediate.player_request,promise.action);
 assert.equal(immediate.confirmed_turn.speech[0].text,promise.action);
 assert.equal(immediate.confirmed_turn.speech[0].kind,'promise');
 assert.deepEqual(immediate.confirmed_turn.speech[0].audience,['mara']);
 assert.match(immediate.confirmed_turn.outcome,/recorded as open/);
 assert.ok(!Object.hasOwn(immediate.current_state,'action'));

 const recall=applyAction(promise.state,'What did I promise Mara?');
 const memory={commitments:promise.state.memory.commitments,testimony:promise.state.memory.testimony,events:promise.state.memory.events};
 const packet=packetOf(buildDMPrompt(recall,sceneKnowledge(recall.state),memory,{profileId:'pc'}));
 assert.deepEqual(packet.recorded_history.commitments,memory.commitments);
 assert.deepEqual(packet.recorded_history.testimony,memory.testimony);
 const historicalGift=packet.recorded_history.events.find(event=>event.id===gift.event.id);
 assert.equal(historicalGift.outcome,gift.outcome);
 assert.deepEqual(historicalGift.changes.find(change=>change.field==='inventory'),gift.event.changes.find(change=>change.field==='inventory'));
 for(const event of packet.recorded_history.events){
   assert.equal(Object.hasOwn(event,'action'),false);
   assert.equal(Object.hasOwn(event,'resolvedAction'),false);
   assert.equal(Object.hasOwn(event,'interpretationSource'),false);
   assert.ok((event.changes||[]).every(change=>!change.field.startsWith('flags.')));
 }
 assert.doesNotMatch(JSON.stringify(packet),/flags\.|hunterMap|campMet/);
 assert.ok(entitiesOf(packet).some(entity=>entity.id==='inventory.charcoal_star_map'));
 assert.equal(packet.confirmed_turn.outcome,recall.outcome);
});

test('a complete oversized canonical catalog fails explicitly instead of deleting facts',()=>{
 const result=applyAction(newGame(),'Look around'),knowledge=sceneKnowledge(result.state);
 knowledge.publicEntities.push({id:'known.long-detail',label:'Long recorded detail',kind:'object',description:'FIRST '+('recorded fact '.repeat(700))+' LAST'});
 const before=JSON.stringify(knowledge);
 assert.throws(()=>buildDMPrompt(result,knowledge,{}, {profileId:'pc',omitOptionalMemory:true}),/Required context exceeds/);
 assert.equal(JSON.stringify(knowledge),before);
});
