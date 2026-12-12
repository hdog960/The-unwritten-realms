import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,newGame,sceneKnowledge} from '../game.js';
import {opportunities,playableLead,suggestionTask} from '../pc-suggestions.js';
import {buildNarrationComposition,inspectNarrationCompositionResponse} from '../dm-composition.js';

test('PC can point to an overlooked feature without obtaining hidden facts or performing any action',()=>{
  const turn=applyAction(newGame(),'Go left'),s=turn.state,before=structuredClone(s);
  const task=buildNarrationComposition(turn,sceneKnowledge(s),{version:2,opportunities:opportunities(s)});
  const packet=JSON.parse(task.messages.at(-1).content);
  assert.ok(packet.optional_leads.includes('Examine the water'));
  assert.doesNotMatch(JSON.stringify(packet.optional_leads),/crown|bowl|coins|bellrace/i);
  const parse=lead=>inspectNarrationCompositionResponse({finishReason:'stop',text:JSON.stringify({
    version:2,detail_ids:[],sentence:{motif:'none'},follow_up:'none',lead})},task.context);
  const selected=parse('Examine the water');
  assert.equal(selected.text,turn.outcome);
  assert.equal(playableLead(s,selected.lead),'Examine the water');
  for(const command of ['Open the gate','Examine the water and take the coins','Take the bowl',{},null]){
    assert.equal(parse(command).accepted,false);
    assert.equal(playableLead(s,command),null);
  }
  assert.equal(playableLead(applyAction(s,'Return to the road').state,selected.lead),null);
  assert.deepEqual(s,before);
});

test('questions, interruptions and clarifications stay free of prompts to act',()=>{
  const turn=applyAction(newGame(),'How much money do I have?');
  const task=buildNarrationComposition(turn,sceneKnowledge(turn.state),{version:2,opportunities:opportunities(turn.state)});
  assert.equal(task.context.leads,undefined);
  assert.equal(JSON.parse(task.options.responseFormat.schema).properties.lead,undefined);
});

test('an empty narrative choice skips generation, but a real sentence or follow-up keeps composition',()=>{
  const spoken=applyAction(newGame(),'I stand still and listen for that noise again.');
  const build=r=>buildNarrationComposition(r,sceneKnowledge(r.state),{version:2,opportunities:opportunities(r.state)}).context;
  const context=build(spoken);
  assert.deepEqual(suggestionTask(spoken,context),{skip:true});
  const travel=applyAction(newGame(),'Go left');
  assert.equal(suggestionTask(travel,build(travel)),null);
  assert.equal(suggestionTask(spoken,{...context,followUpOptions:['none','continue']}),null);
  assert.equal(suggestionTask(spoken,{...context,version:1}),null);
});

test('short lead selection keeps the whole request and outcome and cannot authorize another action',()=>{
  const state=applyAction(newGame(),'Enter forest').state;
  // Replay a licensed line from the preceding arrival. A second copy would repeat the motif.
  state.history.at(-1).text+='\n\nThe pine needles crackle, dry as old paper.';
  const result=applyAction(state,'I take the straight branch.');
  const saved=structuredClone(result.state);
  const {context}=buildNarrationComposition(result,sceneKnowledge(result.state),{version:2,opportunities:opportunities(result.state)});
  const task=suggestionTask(result,context);
  const packet=JSON.parse(task.messages.at(-1).content);
  assert.equal(packet.player_request,result.action);
  assert.equal(packet.confirmed_outcome,result.outcome);
  assert.deepEqual(packet.optional_leads,context.leads);
  const lead=packet.optional_leads[0];
  const check=(text,finishReason='stop')=>task.inspect({text,finishReason});
  assert.equal(check(JSON.stringify({lead})).lead,lead);
  assert.equal(check('{"lead":"none"}').lead,null);
  assert.equal(check('{"lead":"none"}','length').text,undefined);
  for(const text of ['{"lead":"none","lead":"none"}','{"lead":"Walk to camp"}','{"lead":"none","action":"claim"}','{"lead":"none"} now'])
    assert.ok(check(text).reason);
  assert.equal(playableLead(result.state,'Walk to camp'),null);
  assert.deepEqual(result.state,saved);
});
