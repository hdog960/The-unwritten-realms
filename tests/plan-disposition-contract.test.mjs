import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,actionContext} from '../game.js';
import {actionPlanFormat,buildActionPlanPrompt,parseActionPlan,ACTION_PLAN_LIMITS} from '../action-plan.js';

// Evaluate only the schema vocabulary emitted by this contract. These are
// decoder/engine checks, not claims that a native model understood the prose.
function accepts(schema,value){
  if(schema.oneOf&&schema.oneOf.filter(branch=>accepts(branch,value)).length!==1)return false;
  if(Object.hasOwn(schema,'const')&&schema.const!==value)return false;
  if(schema.enum&&!schema.enum.includes(value))return false;
  if(schema.type==='object'&&(!value||typeof value!=='object'||Array.isArray(value)))return false;
  if(schema.type==='array'&&!Array.isArray(value))return false;
  if(schema.type==='string'&&typeof value!=='string')return false;
  if(schema.type==='integer'&&!Number.isSafeInteger(value))return false;
  if(schema.required?.some(key=>!Object.hasOwn(value,key)))return false;
  if(schema.properties){
    if(schema.additionalProperties===false&&Object.keys(value).some(key=>!Object.hasOwn(schema.properties,key)))return false;
    if(Object.entries(schema.properties).some(([key,child])=>Object.hasOwn(value,key)&&!accepts(child,value[key])))return false;
  }
  if(Array.isArray(value)){
    if(schema.minItems!==undefined&&value.length<schema.minItems||schema.maxItems!==undefined&&value.length>schema.maxItems)return false;
    if(schema.items&&value.some(item=>!accepts(schema.items,item)))return false;
  }
  return true;
}
const contextFor=raw=>actionContext({...newGame(),scene:'valley'},raw);
const step=(source,capability='observe',target='valley.reeds')=>({source,capability,target});
const plan=(clauses,steps,mode='attempt')=>({version:2,mode,clauses,steps});
const schemaFor=context=>JSON.parse(actionPlanFormat(context).schema);
const pairs=groups=>groups.flatMap(([capabilities,targets])=>capabilities.flatMap(capability=>targets.map(target=>capability+'|'+target)));

test('the compact source protocol defines every disposition and connects steps to attempted sources',()=>{
  const raw='I appraise the surroundings.',messages=buildActionPlanPrompt(raw,contextFor(raw)),system=messages[0].content;
  for(const mode of ['attempt','question','statement','promise','conditional','cancel','constraint','clarify'])
    assert.match(system,new RegExp('\\b'+mode+'='),mode);
  assert.match(system,/first.person.*attempt/i);
  assert.match(system,/restrictions.*positive|qualifiers.*positive/i);
  assert.match(system,/not cancel.*look|not touching.*look/i);
  assert.match(system,/steps cite only attempt sources/i);
  assert.match(system,/every attempted source/i);
  assert.match(system,/steps=\[\]/);
  assert.match(system,/unfamiliar|contextual/i);
  assert.match(system,/find out if.*attempt/i);
});

test('small mixed requests cannot generate a step attached to a nonattempted source',()=>{
  const context=contextFor('I appraise the reeds. I assess the water.');
  assert.equal(context.sourceClauses.length,2);
  assert.ok(context.sourceClauses.every(source=>source.guard===null&&source.families===null));
  const schema=schemaFor(context);
  for(const disposition of ['statement','cancel','question','promise','conditional']){
    const bad=plan({s0:disposition,s1:'attempt'},[step('s0'),step('s1','observe','valley.water')]);
    assert.equal(parseActionPlan(JSON.stringify(bad),{context}),null);
    assert.equal(accepts(schema,bad),false,disposition+' cannot authorize a step');
  }
  for(const clauses of [{s0:'attempt',s1:'attempt'},{s0:'statement',s1:'attempt'},{s0:'attempt',s1:'question'}]){
    const steps=Object.entries(clauses).filter(([,mode])=>mode==='attempt').map(([source])=>step(source));
    const good=plan(clauses,steps);
    assert.equal(accepts(schema,good),true,JSON.stringify(clauses));
    assert.ok(parseActionPlan(JSON.stringify(good),{context}));
  }
});

test('unknown intent keeps nonacting interpretations while positive explicit requests cannot become cancellations',()=>{
  const unknown=contextFor('I have something to settle here.'),schema=schemaFor(unknown);
  assert.equal(unknown.sourceClauses[0].families,null);
  for(const mode of ['question','statement','promise','conditional','cancel','clarify']){
    const value=plan({s0:mode},[],mode);
    assert.equal(accepts(schema,value),true,mode);
    assert.ok(parseActionPlan(JSON.stringify(value),{context:unknown}));
  }
  const positive=contextFor('Inspect the reeds, without handling them.');
  const canceled=plan({s0:'cancel'},[],'cancel');
  assert.equal(accepts(schemaFor(positive),canceled),false);
  assert.equal(parseActionPlan(JSON.stringify(canceled),{context:positive}),null);
});

test('a mixed guarded request preserves each protected source and every independent immediate action',()=>{
  const context=contextFor('Do not touch the water. What can I hear? I promise to return. Inspect the reeds.');
  const schema=schemaFor(context),clauses=Object.fromEntries(context.sourceClauses.map(source=>[source.id,source.guard||'attempt']));
  const good=plan(clauses,[step('s3')]);
  assert.equal(accepts(schema,good),true);
  assert.ok(parseActionPlan(JSON.stringify(good),{context}));
  for(const source of ['s0','s1','s2']){
    const wrong=plan(clauses,[step(source)]);
    assert.equal(accepts(schema,wrong),false,source);
    assert.equal(parseActionPlan(JSON.stringify(wrong),{context}),null);
  }
  assert.equal(parseActionPlan(JSON.stringify(plan(clauses,[])),{context}),null);
});

test('restored protocol and complete public pairs fit the unchanged dense-context budget',()=>{
  const state={...newGame(),scene:'bridge'};
  state.inventory.push('Hunting bow','Arrow','Rope','Sturdy branch','Silver moon charm','Charcoal star map','Dark moon shard');
  Object.assign(state.flags,{bridgeInspected:true,posture:'crouched',coverId:'bridge.cover',focusId:'bridge.peg'});
  const raw=Array(8).fill('I settle behind the cover.').join(' ').padEnd(400,' '),context=actionContext(state,raw);
  const messages=buildActionPlanPrompt(raw,context),packet=JSON.parse(messages[1].content);
  assert.equal(ACTION_PLAN_LIMITS.pcPromptChars,8000);
  assert.ok(messages.reduce((sum,message)=>sum+message.content.length,0)<=8000);
  assert.deepEqual(packet.source_clauses,context.sourceClauses.map(source=>[source.id,source.text]));
  const expanded=pairs(packet.current_public_facts.allowed);
  const expected=context.capabilities.flatMap(capability=>capability.targetIds.map(target=>capability.id+'|'+target));
  assert.deepEqual(new Set(expanded),new Set(expected));
  assert.equal(expanded.length,new Set(expanded).size,'factoring must not produce ambiguous duplicate decoder pairs');
  for(const [id,label,description] of packet.current_public_facts.entities){
    const original=context.entities.find(entity=>entity.id===id);
    assert.equal(label,original.label);
    if(description==='See scene description.')assert.ok(context.description.includes(original.description));
    else if(description==='You carry it.')assert.equal(original.description,'You carry '+label+'.');
    else assert.equal(description,original.description);
  }
  assert.ok(actionPlanFormat(context).schema.length<=ACTION_PLAN_LIMITS.maxSourceSchemaChars);
  state.flags.combatReady=true;
  assert.ok(buildActionPlanPrompt(raw,actionContext(state,raw)).reduce((sum,message)=>sum+message.content.length,0)<=8000);
});
