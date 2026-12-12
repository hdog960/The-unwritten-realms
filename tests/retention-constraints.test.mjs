import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,loadGame,memoryFor} from '../game.js';
import {inspectActionPlan,parseActionPlan} from '../action-plan.js';
import {sourceConstraints} from '../action-sources.js';
import {compileTurnConstraints,validateTurnConstraints,validateActionRequest} from '../action-contracts.js';
import {materialSnapshot} from '../world-memory.js';

const bridge=()=>applyAction(newGame(),'Approach the bridge').state;
const setup=(state,raw,triples,overrides={})=>{
 const context=actionContext(state,raw),sources=context.sourceClauses;
 const clauses={...Object.fromEntries(sources.map(source=>[source.id,source.guard||'attempt'])),...overrides};
 const plan={version:2,mode:'attempt',clauses,
  steps:triples.map(([index,capability,target])=>({source:'s'+index,capability,target}))};
 return {context,sources,plan,compiled:compileTurnConstraints(state,raw,sources,plan)};
};

// Exact M02a input and strictParsedPlan from the preserved Qwen follow-up at
// 7ec9269792f0d0759857cf15d3cda8c77a8920b2. Report SHA-256:
// fcec5257caf40539352e34c45b6ac0452a893a9c6ff246df076b08e29d03e584.
// Replaying its JSON is deterministic regression evidence, not new inference.
const recordedInput='Gorren, I give you my word that I will return with a tale. I run my eyes over your club, keeping my money.';
const recordedPlan={version:2,mode:'attempt',clauses:{s0:'promise',s1:'attempt'},steps:[
 {source:'s1',capability:'observe',target:'bridge.club'},
 {source:'s1',capability:'pay',target:'bridge.ogre'}
]};

test('recorded extra-payment proposal cannot spend under preview or synthetic confirmed replay',()=>{
 const state=bridge(),before=JSON.stringify(state),context=actionContext(state,recordedInput),recorded=JSON.stringify(recordedPlan);
 assert.equal(parseActionPlan(recorded,{context}),null);
 const inspected=inspectActionPlan(recorded,{context});
 assert.equal(inspected.feedback.stage,'parse');assert.equal(inspected.feedback.code,'extra_steps');
 assert.equal(inspected.feedback.sourceId,'s1');
 for(const result of [applyActionPlan(state,recordedInput,recordedPlan),
  applyAction(state,recordedInput,{plan:recordedPlan,confirmedProposal:true})]){
  assert.equal(result.executedSteps,0);
  assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state));
  assert.deepEqual(result.state.memory,state.memory,'The contradiction must be caught before the earlier promise is delivered');
  assert.deepEqual(result.state.journal,state.journal);assert.deepEqual(result.state.visited,state.visited);
  assert.equal(result.event,null);
 }
 assert.equal(JSON.stringify(state),before);assert.equal(JSON.stringify(recordedPlan),recorded);
});

test('the exact intended promise and club observation still complete and survive save/reload',()=>{
 const state=bridge(),plan={...recordedPlan,steps:recordedPlan.steps.slice(0,1)};
 const result=applyAction(state,recordedInput,{plan,confirmedProposal:true});
 assert.equal(result.executedSteps,1);assert.equal(result.state.gold,state.gold);
 assert.equal(result.state.flags.ogre,'guarding');assert.equal(result.state.flags.focusId,'bridge.club');
 assert.equal(result.state.memory.commitments.length,1);
 const note=result.state.memory.commitments[0];
 assert.equal(note.text.trim(),recordedInput.split('. ')[0]+'.');
 assert.equal(note.status,'open');assert.deepEqual(note.audience,['ogre']);
 assert.equal(result.state.history.at(-2).text,recordedInput);
 const restored=loadGame(JSON.stringify({...result.state,history:[]}));
 assert.ok(restored);assert.equal(restored.gold,state.gold);
 assert.ok(memoryFor(restored,'What did I promise Gorren?').summary.includes(note.text.trim()));
});

test('complete keep and retain money forms establish a zero-spending restriction',()=>{
 const state=bridge();
 for(const raw of ['Keep my money.','I keep my crowns.','I retain my coins.',
  'Keep all my money.','Retain all of my crowns.','I am keeping my money.',
  'I am retaining all my coins.',"I'm retaining my money."]){
  const {sourceClauses}=actionContext(state,raw),parsed=sourceConstraints(raw);
  assert.equal(sourceClauses.length,1,raw);assert.equal(sourceClauses[0].guard,'constraint',raw);
  assert.equal(parsed.complete,true,raw);
  assert.deepEqual(parsed.constraints,[{type:'maxSpend',amount:0,explicitTurn:false}],raw);
  const result=applyAction(state,raw);
  assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state),raw);
  assert.equal(result.state.memory.commitments.length,0,raw);
 }
});

test('bounded retention modifiers constrain known and unfamiliar action heads without renaming the action',()=>{
 const state=bridge();
 for(const raw of ['I run my eyes over your club, keeping my money.',
  'I size up the situation, retaining all my crowns.',
  'I assess the landing while keeping all of my coins.',
  'Pay Gorren three crowns but retain my money.',
  'Pay Gorren three crowns while retaining all my coins.']){
  assert.equal(sourceConstraints(raw).constraints.some(rule=>rule.type==='maxSpend'&&rule.amount===0),true,raw);
  const {sources,plan,compiled}=setup(state,raw,[[0,'pay','bridge.ogre']]);
  assert.equal(sources[0].guard,null,raw);
  assert.equal(compiled.allowed,false,raw);
  assert.equal(validateActionRequest(state,raw,plan).allowed,false,raw);
  assert.equal(applyAction(state,raw,{plan,confirmedProposal:true}).state.gold,state.gold,raw);
 }
 for(const raw of ['Pay Gorren three crowns but keep my money.','Pay Gorren three crowns while retaining all of my crowns.'])
  assert.equal(applyAction(state,raw).state.gold,state.gold,raw);
});

test('retention keeps existing preceding-action and explicit whole-turn scope rules',()=>{
 const state=bridge();
 for(const [raw,triples] of [
  ['Keep my money. Pay Gorren three crowns.',[[1,'pay','bridge.ogre']]],
  ['Pay Gorren three crowns. I retain my crowns.',[[0,'pay','bridge.ogre']]],
  ['I promise Gorren to return. Pay Gorren three crowns. Keep my money throughout this entire turn.',[[1,'pay','bridge.ogre']]]
 ]){
  const {plan,compiled}=setup(state,raw,triples);
  assert.equal(compiled.allowed,false,raw);
  const result=applyAction(state,raw,{plan,confirmedProposal:true});
  assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state),raw);
  assert.deepEqual(result.state.memory,state.memory,raw);
 }
 const raw='I size up the club, keeping my money. Pay Gorren three crowns.';
 const {plan,compiled}=setup(state,raw,[[0,'observe','bridge.club'],[1,'pay','bridge.ogre']]);
 assert.equal(compiled.allowed,true,compiled.reason);
 assert.deepEqual(compiled.rules.map(rule=>rule.scope),[{kind:'source',sourceId:'s0'}]);
 const result=applyAction(state,raw,{plan,confirmedProposal:true});
 assert.equal(result.executedSteps,2);assert.equal(result.state.gold,state.gold-3);
 assert.equal(result.state.flags.focusId,'bridge.club');assert.equal(result.state.flags.ogre,'paid');
});

test('quoted, reported, promised, deferred and questioned retention does not restrict a separate present payment',()=>{
 const state=bridge();
 for(const first of ['I say "I am keeping my money."',
  'I report that I watched the road, keeping my money.',
  'I promise Gorren to return, retaining all my coins.',
  'Gorren, I give you my word that I will return while keeping my money.',
  'If I return tomorrow, I will keep my money.',
  'I will keep my money tomorrow.',
  'Can I keep my money?',
  'I am not keeping my money.']){
  assert.deepEqual(sourceConstraints(first,{entities:actionContext(state).entities}).constraints,[],first);
  const raw=first+' Pay Gorren three crowns.',{plan,compiled}=setup(state,raw,[[1,'pay','bridge.ogre']]);
  assert.equal(compiled.allowed,true,first+' '+compiled.reason);assert.deepEqual(compiled.rules,[],first);
  const result=applyAction(state,raw,{plan,confirmedProposal:true});
  assert.equal(result.state.gold,state.gold-3,first);
 }
 for(const raw of ['I pay three crowns and keep nine crowns.',
  'I pay three crowns, retaining at least nine crowns.']){
  const {plan,compiled}=setup(state,raw,[[0,'pay','bridge.ogre']]);
  assert.equal(compiled.allowed,true,compiled.reason);
  assert.equal(compiled.rules.some(rule=>rule.type==='maxSpend'&&rule.amount===0),false,raw);
  assert.equal(applyAction(state,raw,{plan,confirmedProposal:true}).state.gold,state.gold-3,raw);
 }
});

test('zero-spending retention cannot be bypassed by earlier income',()=>{
 const state=bridge(),raw='Keep my money. I inspect the club. I inspect the ravine.';
 const {plan,compiled}=setup(state,raw,[[1,'observe','bridge.club'],[2,'observe','bridge.ravine']]);
 assert.equal(compiled.allowed,true,compiled.reason);
 assert.ok(compiled.rules.some(rule=>rule.type==='maxSpend'&&rule.amount===0&&rule.scope.kind==='turn'));
 // Deliberately faulty candidates check the spending invariant; observing
 // these targets does not actually award or charge crowns in the game.
 const funded=structuredClone(state);funded.gold+=5;
 const first=validateTurnConstraints(state,funded,plan.steps[0],compiled);
 assert.equal(first.allowed,true);assert.equal(first.spentSoFar.crowns,0);
 const spent=structuredClone(funded);spent.gold-=1;
 assert.ok(spent.gold>state.gold);
 assert.equal(validateTurnConstraints(funded,spent,plan.steps[1],compiled,first.spentSoFar).allowed,false);
});
