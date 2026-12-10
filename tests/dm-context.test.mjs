import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,promptFor,sceneKnowledge,canonicalActionForProposal} from '../game.js';
import {buildDMPrompt,buildInterpretationPrompt,parseInterpretation,interpretationFormat} from '../dm-context.js';
import {buildNarrationReviewPrompt} from '../dm-review.js';

test('arrival prompt establishes DM role, useful detail, and the actual bridge objects',()=>{
 const result=applyAction(newGame(),'Approach the bridge');
 const prompt=promptFor(result,{omitOptionalMemory:true});
 assert.match(prompt[0].content,/Dungeon Master/);
 assert.match(prompt[0].content,/100–160 words/);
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
 const records=Array.from({length:8},(_,i)=>({id:i,text:'WHOLE-'+i+' '+('recorded detail '.repeat(40))+' END-'+i}));
 const prompt=buildDMPrompt(result,knowledge,{events:records},{profileId:'pc'});
 const review=buildNarrationReviewPrompt(prompt,'A'.repeat(1400)+'.');
 assert.ok(review.reduce((n,m)=>n+m.content.length,0)<=8000);
 assert.match(prompt[1].content,/"chain":\{"supports":"slab","tension":"loaded"/);
 assert.match(prompt[1].content,/"stair":\{"location":"west abutment","usable":true/);
 assert.ok(prompt[1].content.includes('Confirmed outcome: '+result.outcome));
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
