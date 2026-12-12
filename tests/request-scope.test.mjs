import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,interpretIntent} from '../game.js';
import {validateActionRequest} from '../action-contracts.js';
let bindActionSources;
try{({bindActionSources}=await import('../request-scope.js'));}
catch(error){if(error.code!=='ERR_MODULE_NOT_FOUND')throw error;}
const step=(capability,target)=>({capability,target});
const plan=(...steps)=>({mode:'attempt',steps});
const bind=(state,raw,proposal)=>{
  assert.equal(typeof bindActionSources,'function','Per-step source scoping must exist');
  return bindActionSources(state,raw,interpretIntent(state,raw),proposal,{classify:interpretIntent});
};
const bridge=()=>applyAction(newGame(),'Approach the bridge').state;
const keep=()=>applyAction(applyAction(bridge(),'Pay the ogre three crowns').state,'Cross to the keep').state;

test('a refused attack cannot supply an executable step while the immediate payment survives',()=>{
  const state=bridge(),raw='Do not attack the ogre; I pay him three crowns.';
  assert.equal(bind(state,raw,plan(step('attack','bridge.ogre'))).allowed,false);
  const result=bind(state,raw,plan(step('pay','bridge.ogre')));
  assert.equal(result.allowed,true);
  assert.deepEqual(result.sources,['I pay him three crowns.']);
});

test('future conditional violence cannot be substituted for an immediate payment',()=>{
  const state=bridge(),raw='I pay three crowns; if he later blocks me I attack the ogre.';
  assert.equal(bind(state,raw,plan(step('attack','bridge.ogre'))).allowed,false);
  const result=bind(state,raw,plan(step('pay','bridge.ogre')));
  assert.equal(result.allowed,true);assert.deepEqual(result.sources,['I pay three crowns']);
});

test('a future one-coin offer does not contaminate the current three-crown payment',()=>{
  const state=bridge(),raw='I pay three crowns; if he later asks for more, I offer one coin.';
  const proposal=plan(step('pay','bridge.ogre')),result=bind(state,raw,proposal);
  assert.equal(result.allowed,true);
  assert.equal(validateActionRequest(state,result.sources[0],proposal).allowed,true);
  assert.doesNotMatch(result.sources[0],/one coin/);
});

test('force and descent receive their own clauses and defer state-dependent validation',()=>{
  const state=keep();state.inventory.push('Silver moon charm');
  const before=structuredClone(state),raw='I force the hatch with my sword hilt; I descend into the vault.';
  const proposal=plan(step('force','fortress.hatch'),step('move','route.vault'));
  const result=bind(state,raw,proposal);
  assert.equal(result.allowed,true);
  assert.deepEqual(result.sources,['I force the hatch with my sword hilt','I descend into the vault.']);
  assert.equal(validateActionRequest(state,result.sources[0],plan(proposal.steps[0])).allowed,true);
  const opened=applyAction(state,'Force the hatch').state;
  assert.equal(validateActionRequest(opened,result.sources[1],plan(proposal.steps[1])).allowed,true);
  assert.deepEqual(state,before);
});

test('two explicit positive clauses require two matching ordered steps',()=>{
  const state=bridge(),raw='I listen toward the ravine; I examine the chain.';
  assert.equal(bind(state,raw,plan(step('observe','bridge.chain'))).allowed,false);
  assert.equal(bind(state,raw,plan(step('observe','bridge.chain'),step('listen','bridge.ravine'))).allowed,false);
  const result=bind(state,raw,plan(step('listen','bridge.ravine'),step('observe','bridge.chain')));
  assert.equal(result.allowed,true);
  assert.deepEqual(result.sources,['I listen toward the ravine','I examine the chain.']);
});

test('explicit command families cannot be replaced by unrelated legal capabilities',()=>{
  const state=bridge();
  for(const [raw,wrong] of [
    ['I pay the toll.','attack'],['I listen.','observe'],['I examine the chain.','listen'],
    ['I open the hatch.','force'],['I force the hatch.','open'],['I craft a spear.','attack']
  ])assert.equal(bind(state,raw,plan(step(wrong,'bridge.ogre'))).allowed,false,raw);
});

test('quoted commands and their punctuation remain speech rather than executable clauses',()=>{
  const state=bridge(),raw='I say "I attack the ogre; I pay one crown."; I pay three crowns.';
  const result=bind(state,raw,plan(step('pay','bridge.ogre')));
  assert.equal(result.allowed,true);assert.deepEqual(result.sources,['I pay three crowns.']);
  assert.equal(bind(state,raw,plan(step('attack','bridge.ogre'))).allowed,false);
  assert.equal(bindActionSources(state,'"Attack the ogre"',{kind:'action'},plan(step('attack','bridge.ogre'))).allowed,false);
});

test('escaped quotations cannot expose quoted commands to clause splitting',()=>{
  const state=bridge(),raw='I say "He said \\"pay one crown\\"; I attack the ogre."; I pay three crowns.';
  assert.equal(bind(state,raw,plan(step('attack','bridge.ogre'))).allowed,false);
  const result=bind(state,raw,plan(step('pay','bridge.ogre')));
  assert.equal(result.allowed,true);assert.deepEqual(result.sources,['I pay three crowns.']);
});

test('local stay constraints remain attached to the action they qualify',()=>{
  const state=keep(),raw='I force the hatch open, but I remain here.';
  const result=bind(state,raw,plan(step('force','fortress.hatch')));
  assert.equal(result.allowed,true);assert.equal(result.sources.length,1);
  assert.match(result.sources[0],/force the hatch/i);assert.match(result.sources[0],/remain here/i);
});

test('known coordinated commands are scoped without splitting object or tool conjunctions',()=>{
  const state=bridge(),raw='I listen and then I examine the chain.';
  const result=bind(state,raw,plan(step('listen','here'),step('observe','bridge.chain')));
  assert.equal(result.allowed,true);assert.equal(result.sources.length,2);
  assert.equal(bind(state,raw,plan(step('listen','here'))).allowed,false);
  const shot='I shoot using my bow and arrow.';
  assert.deepEqual(bind(state,shot,plan(step('shoot','bridge.ogre'))).sources,[shot]);
});

test('modified take-a-look idioms preserve visual perception without becoming item transfers',()=>{
  const state=bridge();
  for(const raw of ['I take a careful look at my surroundings.','I take another careful look at it.','I take a closer look at the chain.']){
    assert.equal(bind(state,raw,plan(step('observe','bridge.chain'))).allowed,true,raw);
    assert.equal(bind(state,raw,plan(step('take','chapel.charm'))).allowed,false,raw);
  }
  assert.equal(bind(state,'I look past its edge.',plan(step('peek','bridge.scene'))).allowed,true);
  assert.equal(bind(state,'I read the inscriptions.',plan(step('observe','vault.inscriptions'))).allowed,true);
  assert.equal(bind(state,'I listen toward the inscriptions.',plan(step('read','vault.inscriptions'))).allowed,false);
});

test('cover-qualified crouching may conceal before a separate visual peek',()=>{
  const state=bridge(),raw='I crouch into cover and look past its edge';
  const result=bind(state,raw,plan(step('conceal','bridge.cover'),step('peek','bridge.scene')));
  assert.equal(result.allowed,true);
  assert.deepEqual(result.sources,['I crouch into cover','look past its edge']);
  assert.equal(bind(state,'I crouch.',plan(step('conceal','bridge.cover'))).allowed,false,'Bare crouching does not imply taking cover');
});

test('comma-separated explicit commands preserve all four requested actions in order',()=>{
  const state=bridge(),raw='I crouch, look, listen, and stand again';
  const proposal=plan(step('crouch','self'),step('observe','bridge.scene'),step('listen','bridge.environment'),step('stand','self'));
  const result=bind(state,raw,proposal);
  assert.equal(result.allowed,true);
  assert.deepEqual(result.sources,['I crouch','look','listen','stand again']);
  assert.equal(bind(state,raw,plan(step('crouch','self'))).allowed,false);
});

test('a vague reaching gesture does not authorize an extra take, while two explicit takes bind separately',()=>{
  const state=bridge(),proposal=plan(step('take','chapel.charm'),step('take','chapel.charm'));
  assert.equal(bind(state,'I take the charm and reach for it again',proposal).allowed,false);
  const result=bind(state,'I take the charm; I take the charm again',proposal);
  assert.equal(result.allowed,true);assert.deepEqual(result.sources,['I take the charm','I take the charm again']);
});

test('unknown single-clause compounds remain proposals without pretending to prove their semantics',()=>{
  const state=bridge(),raw='I settle his demand and continue toward the keep.';
  const result=bind(state,raw,plan(step('pay','bridge.ogre'),step('move','route.fortress')));
  assert.equal(result.allowed,true);assert.deepEqual(result.sources,[raw,raw]);
});

test('source binding does not authorize unavailable targets or invent an open hatch',()=>{
  const state=keep(),before=structuredClone(state);
  const result=bind(state,'I descend into the vault.',plan(step('move','route.vault')));
  assert.equal(result.allowed,true);
  assert.equal(state.flags.vaultOpen,false);assert.deepEqual(state,before);
});

test('a fully non-executing source can never supply executable steps',()=>{
  const state=bridge();
  for(const raw of ['Do not attack the ogre.','If he approaches, I attack the ogre.',
    'Could I attack the ogre?','I promise to attack the ogre.','I say "Attack the ogre".']){
    assert.equal(bind(state,raw,plan(step('attack','bridge.ogre'))).allowed,false,raw);
  }
});
