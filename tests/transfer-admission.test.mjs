import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,loadGame,needsActionInterpretation} from '../game.js';
import {parseActionPlan,actionPlanFormat} from '../action-plan.js';

const camp=()=>({...newGame(),scene:'camp',hp:19});
const material=state=>({scene:state.scene,hp:state.hp,gold:state.gold,inventory:state.inventory,
  flags:state.flags,journal:state.journal,events:state.memory.events});
const talk={mode:'attempt',steps:[{capability:'talk',target:'camp.mara'}]};
const sourcedTalk={version:2,mode:'attempt',clauses:{s0:'attempt'},
  steps:[{source:'s0',capability:'talk',target:'camp.mara'}]};

test('unsupported transfer preserves the requested operation instead of starting a conversation',()=>{
  for(const input of ['Give my rations to Mara.','I lend Mara my sword.','Hand the map to Mara.','Donate my cloak to Mara.']){
    const state=camp(),before=material(state),context=actionContext(state,input);
    assert.deepEqual(context.sourceClauses[0].families,['transfer']);
    assert.equal(parseActionPlan(JSON.stringify(sourcedTalk),{context}),null,input);
    for(const result of [applyAction(state,input),applyActionPlan(state,input,talk),applyActionPlan(state,input,sourcedTalk)]){
      assert.deepEqual(material(result.state),before,input);
      assert.equal(result.executedSteps,0,input);
      assert.notEqual(result.resolvedAction,'talk camp.mara',input);
    }
    const answer=applyAction(state,input);
    assert.match(answer.outcome,/giving or lending.*not supported/i);
    assert.match(answer.outcome,/no conversation has been started/i);
    assert.deepEqual(material(loadGame(JSON.stringify(answer.state))),before,'reload retains actual unchanged state');
    assert.ok(actionPlanFormat(context),'the decoder still has a valid nonexecuting response shape');
  }
});

test('source clarification gives the real transfer limitation and preserves the whole request',()=>{
  const state=camp(),input='Give my rations to Mara. Inspect my sword.';
  const proposal={version:2,mode:'clarify',clauses:{s0:'clarify',s1:'clarify'},steps:[]};
  const result=applyActionPlan(state,input,proposal);
  assert.equal(result.executedSteps,0);
  assert.deepEqual(material(result.state),material(state));
  assert.match(result.outcome,/giving or lending.*not supported/i);
  assert.match(result.outcome,/No part of this combined request/);
  assert.equal(result.state.history.at(-2).text,input);
});

test('giving a word, reporting a gift, and asking about a gift remain nontransfer speech',()=>{
  const state=camp();
  for(const input of ['I give Mara my word that I will return.','I tell Mara that I gave my rations away.',
    'Can I give my sword to Mara?','Do not give my rations to Mara.']){
    const result=applyAction(state,input);
    assert.deepEqual(result.state.inventory,state.inventory,input);
    assert.equal(result.state.hp,state.hp,input);
    assert.doesNotMatch(result.outcome,/Giving or lending items is not supported/i,input);
  }
});

test('an explicit monetary handover retains the established payment contract',()=>{
  const state={...newGame(),scene:'bridge'},input='I hand him three crowns.';
  const proposal={version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability:'pay',target:'bridge.ogre'}]};
  const result=applyActionPlan(state,input,proposal);
  assert.equal(result.state.gold,state.gold-3);
  assert.equal(result.state.flags.ogre,'paid');
  const partial=applyActionPlan(state,'I hand him two crowns.',proposal);
  assert.equal(partial.state.gold,state.gold);
  assert.equal(partial.state.flags.ogre,'guarding');
});

test('a negated money mention, a gold adjective, or a loan cannot pay a toll',()=>{
  const state={...newGame(),scene:'bridge'};
  const proposal={version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability:'pay',target:'bridge.ogre'}]};
  for(const input of ['Give Gorren my sword, not my gold.','Give Gorren my gold-painted sword.',
    'Lend Gorren three crowns.','Lend the ogre three crowns.','Lend Gorren some gold coins.',
    'Donate three crowns to Gorren.','Give Gorren three crowns for his club.']){
    for(const plan of [proposal,{mode:'attempt',steps:[{capability:'pay',target:'bridge.ogre'}]}]){
      const result=applyActionPlan(state,input,plan);
      assert.deepEqual(material(result.state),material(state),input);
      assert.equal(result.executedSteps,0,input);
    }
  }
});

test('nonphysical give idioms remain available to contextual understanding',()=>{
  for(const [state,input] of [
    [camp(),'Give a detailed account of what I can see.'],
    [camp(),'Give me a description of my map.'],
    [camp(),'Give me details about the map.'],
    [camp(),'Give my sword a careful look.'],
    [{...newGame(),scene:'bridge'},'Give Gorren a warning about the suspended slab.']
  ]){
    const result=applyAction(state,input);
    assert.doesNotMatch(result.outcome,/Giving or lending items is not supported/i,input);
    assert.equal(needsActionInterpretation(result,{pcConnected:true}),true,input);
    assert.deepEqual(material(result.state),material(state),input);
  }
});
