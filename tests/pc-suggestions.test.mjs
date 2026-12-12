import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,newGame,sceneKnowledge} from '../game.js';
import {opportunities,playableLead} from '../pc-suggestions.js';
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
