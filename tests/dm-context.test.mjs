import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,promptFor,sceneKnowledge,canonicalActionForProposal} from '../game.js';
import {buildDMPrompt,buildInterpretationPrompt,parseInterpretation} from '../dm-context.js';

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
