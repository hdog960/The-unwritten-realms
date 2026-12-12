import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,actionContext} from '../game.js';
import {actionPlanFormat,buildActionPlanPrompt,ACTION_PLAN_LIMITS} from '../action-plan.js';

const at=scene=>({...newGame(),scene});
const roots=context=>{const schema=JSON.parse(actionPlanFormat(context).schema);return schema.oneOf||[schema];};
const attempts=context=>roots(context).filter(root=>root.properties.mode.const==='attempt');
const packet=messages=>JSON.parse(messages[1].content);
const chars=messages=>messages.reduce((sum,message)=>sum+message.content.length,0);

test('one directed unfamiliar perception act cannot fill four available action slots',()=>{
  for(const [scene,raw] of [
    ['crossroads','I cup a hand to my ear and concentrate on the sound behind me; listening only, with my eyes closed.'],
    ['tower','Without moving off this spot, I face the signal lantern for a better look; I leave it unlit.'],
    ['valley','I just peek toward the growth from where I am. No close examination and no reaching in.']
  ]){
    const context=actionContext(at(scene),raw),active=attempts(context);
    assert.ok(active.length,raw);
    for(const branch of active){
      assert.equal(branch.properties.steps.minItems,1,raw);
      assert.equal(branch.properties.steps.maxItems,1,raw);
    }
    const demands=packet(buildActionPlanPrompt(raw,context)).current_public_facts.source_actions;
    assert.deepEqual(demands.map(([source,slots])=>[source,slots?.length]),[['s0',1],['s1',0]]);
  }
});

test('opaque coordination keeps its uncertainty explicit instead of claiming one proven act',()=>{
  const raw='I appraise the red and black markings.',context=actionContext(at('tower'),raw);
  for(const branch of attempts(context)){
    assert.equal(branch.properties.steps.minItems,1);
    assert.equal(branch.properties.steps.maxItems,4);
  }
  assert.deepEqual(packet(buildActionPlanPrompt(raw,context)).current_public_facts.source_actions,[['s0',null]]);
});

test('source slot quotas preserve complete genuine compounds and independent preparation',()=>{
  for(const [scene,raw] of [
    ['bridge','I settle his demand and continue toward the keep.'],
    ['tower','I spend a moment reading the chart and listening to the room.'],
    ['tower','I inspect the chart and lantern.'],
    ['valley','I brace for a fight and inspect the reeds.']
  ]){
    const active=attempts(actionContext(at(scene),raw));
    assert.ok(active.length,raw);
    for(const branch of active){
      assert.equal(branch.properties.steps.minItems,2,raw);
      assert.equal(branch.properties.steps.maxItems,2,raw);
    }
  }
});

test('targeted examples change with the request and stay separate from world facts',()=>{
  const raw='I appraise the surroundings.',context=actionContext(at('valley'),raw),messages=buildActionPlanPrompt(raw,context),data=packet(messages);
  assert.equal(data.teaching_examples,true);
  assert.match(messages[0].content,/Interpretation examples only/);
  assert.match(messages[0].content,/\[look\.\d+\]/);
  const other='I steal a fleeting glimpse of the plants.';
  const glimpse=buildActionPlanPrompt(other,actionContext(at('valley'),other));
  assert.match(glimpse[0].content,/\[peek\.\d+\]/);
  assert.doesNotMatch(messages[0].content,/\[peek\.\d+\]/);
  assert.doesNotMatch(JSON.stringify(data.current_public_facts),/\[look\.\d+\]|Interpretation examples only/);
  assert.match(messages[0].content,/choices, not tasks|choices, never tasks/);
  assert.match(messages[0].content,/source_actions/);
  assert.equal(JSON.stringify(data.current_public_facts).includes('posted fee'),false);
  assert.deepEqual(data.source_clauses,context.sourceClauses.map(source=>[source.id,source.text]));
  assert.ok(chars(messages)<=ACTION_PLAN_LIMITS.pcPromptChars);
});

test('required facts and exact sources remain complete when the whole curriculum does not fit',()=>{
  const state=at('bridge');
  state.inventory.push('Hunting bow','Arrow','Rope','Sturdy branch','Silver moon charm','Charcoal star map','Dark moon shard');
  Object.assign(state.flags,{bridgeInspected:true,posture:'crouched',coverId:'bridge.cover',focusId:'bridge.peg',combatReady:true,readiedWeapon:'inventory.rusty_sword'});
  const raw=Array(8).fill('I settle behind the cover.').join(' ').padEnd(400,' '),context=actionContext(state,raw);
  const messages=buildActionPlanPrompt(raw,context),data=packet(messages);
  assert.equal(data.teaching_examples,false);
  assert.doesNotMatch(messages[0].content,/Interpretation examples only/);
  assert.match(messages[0].content,/source_actions/);
  assert.deepEqual(data.source_clauses,context.sourceClauses.map(source=>[source.id,source.text]));
  const expanded=data.current_public_facts.allowed.flatMap(([capabilities,targets])=>capabilities.flatMap(capability=>targets.map(target=>capability+'|'+target)));
  const expected=context.capabilities.flatMap(capability=>capability.targetIds.map(target=>capability.id+'|'+target));
  assert.deepEqual(new Set(expanded),new Set(expected));
  assert.equal(expanded.length,new Set(expanded).size);
  assert.equal(data.current_public_facts.entities.find(([id])=>id==='inventory.rusty_sword')[2],
    context.entities.find(entity=>entity.id==='inventory.rusty_sword').description,'ready weapon ownership and status remain complete');
  assert.ok(chars(messages)<=8000);
});

test('fitting canonical history keeps priority over the optional teaching curriculum',()=>{
  const raw='I appraise the surroundings.',context=actionContext(at('valley'),raw);
  const withoutHistory=buildActionPlanPrompt(raw,context),required=chars(withoutHistory)-withoutHistory[0].content.slice(withoutHistory[0].content.indexOf('\nInterpretation examples only')).length;
  const latest={action:'Look around',outcome:'The latest canonical observation. '+'.'.repeat(850)};
  context.recent=[{action:'Earlier look',outcome:'The earlier canonical observation.'},latest];
  const budget=required+1100,messages=buildActionPlanPrompt(raw,context,{maxPromptChars:budget}),data=packet(messages);
  assert.deepEqual(data.recent_canonical,context.recent);
  assert.equal(data.teaching_examples,false);
  assert.doesNotMatch(messages[0].content,/Interpretation examples only/);
  assert.ok(chars(messages)<=budget);
});

test('an oversized newest canonical turn never permits substituting older records for it',()=>{
  const raw='I appraise the surroundings.',context=actionContext(at('valley'),raw);
  context.recent=[{action:'Earlier look',outcome:'Earlier canonical observation.'},{action:'Latest look',outcome:'.'.repeat(9000)}];
  const messages=buildActionPlanPrompt(raw,context),data=packet(messages);
  assert.equal(Object.hasOwn(data,'recent_canonical'),false);
  assert.equal(data.teaching_examples,true);
  assert.match(messages[0].content,/Interpretation examples only/);
});
