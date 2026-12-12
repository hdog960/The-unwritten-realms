import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,interpretIntent,loadGame,memoryFor} from '../game.js';
import {parseActionPlan} from '../action-plan.js';
import {materialSnapshot,explicitSpeechRecipients} from '../world-memory.js';

const travel=(state,text)=>applyAction(state,text).state;
const bridge=()=>travel(newGame(),'Approach the bridge');
const camp=()=>travel(travel(newGame(),'Enter the forest'),'Follow the smoke');
const promisePlan={version:2,mode:'promise',clauses:{s0:'promise'},steps:[]};

// Counterexamples below exercise the actual source boundary, delivery, save and
// durable recall. Supplying a plan is deterministic engine evidence, not AI.
test('present word-giving forms record one exact open commitment for the actual listener',()=>{
 for(const [setup,raw,recipient] of [
  [bridge,'Gorren, I give you my word that I will return with a tale.','ogre'],
  [bridge,'I give Gorren my word: I will return to the valley and inspect the reeds.','ogre'],
  [bridge,'I am giving the ogre my word that I will pay after I return.','ogre'],
  [bridge,'I give you my word not to cross the bridge before I return with news.','ogre'],
  [camp,"I'm giving you my word: I will inspect the tower, then read its chart.",'mara'],
  [camp,'I give my word to Mara that I will bring news.','mara'],
  [camp,'My word to Mara: I will come back after I inspect the tower.','mara'],
  [camp,'You have my word that I will listen at the chapel.','mara'],
  [camp,'We give you our word that we will come back.','mara']
 ]){
  const state=setup(),context=actionContext(state,raw);
  assert.equal(context.sourceClauses.length,1,raw);
  assert.equal(context.sourceClauses[0].guard,'promise',raw);
  assert.equal(interpretIntent(state,raw).kind,'promise',raw);
  assert.deepEqual(parseActionPlan(JSON.stringify(promisePlan),{context}),promisePlan,raw);
  for(const result of [applyAction(state,raw),applyActionPlan(state,raw,promisePlan)]){
   assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state),raw);
   assert.equal(result.state.turn,state.turn+1,raw);
   assert.equal(result.state.memory.commitments.length,1,raw);
   const note=result.state.memory.commitments[0];
   assert.equal(note.text,raw);assert.equal(note.status,'open');assert.deepEqual(note.audience,[recipient]);
   assert.equal(result.state.history.at(-2).text,raw);
   const restored=loadGame(JSON.stringify({...result.state,history:[]}));
   assert.ok(restored);assert.equal(restored.memory.commitments[0].text,raw);
   assert.ok(memoryFor(restored,'What did I promise '+(recipient==='mara'?'Mara':'Gorren')+'?').summary.includes(raw));
  }
 }
});

test('word-giving source guards prohibit talk or story operations from completing a future promise now',()=>{
 const state=bridge(),raw='I give you my word that I will tell a tale, then cross the bridge and inspect the keep.';
 const context=actionContext(state,raw);
 assert.equal(context.sourceClauses.length,1);
 assert.equal(context.sourceClauses[0].guard,'promise');
 for(const capability of ['talk','tell_story']){
  const wrong={version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability,target:'bridge.ogre'}]};
  assert.equal(parseActionPlan(JSON.stringify(wrong),{context}),null);
  const result=applyActionPlan(state,raw,wrong);
  assert.equal(result.executedSteps,0);assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state));
  assert.equal(result.state.memory.commitments.length,0);
 }
 const result=applyAction(state,raw);
 assert.equal(result.state.flags.ogre,'guarding');assert.equal(result.state.scene,'bridge');
 assert.equal(result.state.memory.commitments[0].text,raw);
});

test('independent immediate action follows a word-giving promise without executing its future contents',()=>{
 const state=camp(),spoken='I give Mara my word that I will visit the chapel, then return and tell her about it.';
 const raw=spoken+' I inspect the campfire.';
 const result=applyAction(state,raw);
 assert.equal(result.executedSteps,1);
 assert.equal(result.state.flags.focusId,'camp.fire');assert.equal(result.state.scene,'camp');
 assert.equal(result.state.flags.chapelRelic,false);assert.equal(result.state.flags.hunterMap,false);
 assert.equal(result.state.memory.commitments.length,1);
 assert.equal(result.state.memory.commitments[0].text.trim(),spoken);
 assert.equal(result.state.turn,state.turn+1);
 assert.equal(result.state.history.at(-2).text,raw);
});

test('quoted, past, negative, interrogative and deferred word-giving never create a new present commitment',()=>{
 const state=bridge();
 for(const [raw,kind] of [
  ['I say "I give you my word that I will attack the ogre."','statement'],
  ['"I give you my word that I will attack the ogre."','statement'],
  ['I gave Gorren my word that I would pay, then cross the bridge.','statement'],
  ['I was giving Gorren my word that I would return.','statement'],
  ['Will I give Gorren my word that I will pay?','question'],
  ['I do not give Gorren my word that I will pay.','cancel'],
  ['I am not giving you my word that I will pay.','cancel'],
  ["I'm not giving you my word that I will return.",'cancel'],
  ["We aren't giving you our word that we will pay.",'cancel'],
  ['You do not have my word that I will pay.','cancel'],
  ["You won't have my word that I will pay.",'cancel'],
  ['My word to Gorren is not that I will pay.','cancel'],
  ['My word to Gorren will not be that I will pay.','cancel'],
  ['I will give Gorren my word that I will pay.','conditional'],
  ['I will give Gorren my word tomorrow that I will pay.','conditional'],
  ['I plan to give Gorren my word after I see the tower.','conditional'],
  ['I give Gorren my word tomorrow that I will pay.','conditional'],
  ['My word to Gorren was that I would return.','statement'],
  ['You had my word that I would pay.','statement']
 ]){
  const context=actionContext(state,raw);
  assert.equal(context.sourceClauses[0].guard,kind,raw);
  assert.equal(parseActionPlan(JSON.stringify(promisePlan),{context}),null,raw);
  const result=applyAction(state,raw);
  assert.equal(result.state.memory.commitments.length,0,raw);
  assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state),raw);
 }
 for(const raw of ['I give Gorren my word puzzle.','I give Mara my word carved onto a plaque.'])
  assert.notEqual(actionContext(state,raw).sourceClauses[0].guard,'promise',raw);
});

test('word-giving recipient slots honor an absent or unknown addressee without selecting a present topic character',()=>{
 for(const [setup,raw] of [
  [bridge,'I give Mara my word that I will tell her about Gorren.'],
  [camp,'I am giving Gorren my word that I will tell him about Mara.'],
  [camp,'I give Rhea my word that I will bring Mara news.'],
  [camp,'I give my word to Rhea: I will return with Gorren.'],
  [camp,'My word to Gorren: I will tell him about Mara.']
 ]){
  const state=setup(),context=actionContext(state,raw);
  assert.equal(context.sourceClauses[0].guard,'promise',raw);
  assert.equal(explicitSpeechRecipients(raw).explicit,true,raw);
  const result=applyAction(state,raw+' Look around.');
  assert.equal(result.executedSteps,0,raw);
  assert.equal(result.state.memory.commitments.length,0,raw);
  assert.equal(result.state.memory.testimony.length,0,raw);
  assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state),raw);
  assert.match(result.outcome,/not present|cannot hear|not.*delivered/i,raw);
 }
});

test('actor names within promised future contents do not become recipients of the present commitment',()=>{
 for(const [setup,raw,recipient] of [
  [camp,'I give you my word that I will talk to Gorren about Mara.','mara'],
  [bridge,'I give you my word to tell Mara about Gorren when I return.','ogre'],
  [camp,'You have my word: I will bring Gorren news.','mara']
 ]){
  const state=setup(),result=applyAction(state,raw);
  assert.equal(result.state.memory.commitments.length,1,raw);
  assert.deepEqual(result.state.memory.commitments[0].audience,[recipient],raw);
  assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state),raw);
 }
});
