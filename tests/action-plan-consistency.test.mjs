import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,actionContext} from '../game.js';
import {actionPlanFormat,parseActionPlan,buildActionPlanPrompt,ACTION_PLAN_LIMITS} from '../action-plan.js';
import {AFFORDANCE_SCENES} from '../world-affordances.js';

// A test-local evaluator for the emitted JSON Schema vocabulary. It checks the
// public generation contract, rather than reusing the application's parser as
// a schema validator. Actual native responses motivating these literals remain
// in the immutable MSI baseline evidence; no model is called by these tests.
function accepts(schema,value){
  if(schema.oneOf&&schema.oneOf.filter(option=>accepts(option,value)).length!==1)return false;
  if(schema.anyOf&&!schema.anyOf.some(option=>accepts(option,value)))return false;
  if(schema.allOf&&!schema.allOf.every(option=>accepts(option,value)))return false;
  if(Object.hasOwn(schema,'const')&&value!==schema.const)return false;
  if(schema.enum&&!schema.enum.includes(value))return false;
  if(schema.type==='object'&&(!value||typeof value!=='object'||Array.isArray(value)))return false;
  if(schema.type==='array'&&!Array.isArray(value))return false;
  if(schema.type==='string'&&typeof value!=='string')return false;
  if(schema.type==='integer'&&!Number.isSafeInteger(value))return false;
  if(schema.required&&schema.required.some(key=>!Object.hasOwn(value,key)))return false;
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
const at=scene=>({...newGame(),scene});
const v2=(mode,clauses,steps=[])=>({version:2,mode,clauses,steps});
const step=(source,capability,target)=>({source,capability,target});
const schema=context=>JSON.parse(actionPlanFormat(context).schema);

test('generation excludes the five observed MSI source/mode contradictions before strict parsing',()=>{
  const observed=[
    ['crossroads','From here, I lift my head just enough to see what made that sound.',v2('statement',{s0:'cancel'})],
    ['tower','No, leave the lantern unlit. Read the markings on the brass star chart.',v2('statement',{s0:'cancel',s1:'clarify'})],
    ['camp',"Mara, you have my word: I'll come back after I inspect the tower and tell you about its chart.",v2('statement',{s0:'promise'})],
    ['bridge',"I slip my sword's point between two links and twist it to pry them apart.",v2('statement',{s0:'cancel'})],
    ['forest','Gather the fallen branch, then return to the Hollow Road and look around.',v2('statement',{s0:'cancel'})]
  ];
  for(const [scene,raw,plan] of observed){
    const context=actionContext(at(scene),raw);
    assert.equal(parseActionPlan(JSON.stringify(plan),{context}),null,'The strict parser must retain its rejection');
    assert.equal(accepts(schema(context),plan),false,raw);
  }
});

test('single-source nonexecuting schema admits coherent meanings without manufacturing one from another',()=>{
  const context=actionContext(at('camp'),'Mara, I have something to settle with you.');
  assert.equal(context.sourceClauses.length,1);
  assert.equal(context.sourceClauses[0].guard,null);
  const format=schema(context),modes=['question','statement','promise','conditional','cancel','clarify'];
  for(const mode of modes)for(const disposition of modes){
    const plan=v2(mode,{s0:disposition});
    assert.equal(accepts(format,plan),mode==='clarify'||mode===disposition,mode+'/'+disposition);
    if(accepts(format,plan))assert.ok(parseActionPlan(JSON.stringify(plan),{context}));
  }
});

test('a single eligible source must authorize its executable steps as an attempt',()=>{
  for(const raw of ['I assess my next opportunity.','I promise Mara to return. I assess my next opportunity.']){
    const context=actionContext(at('camp'),raw),format=schema(context),last=context.sourceClauses.at(-1).id;
    const clauses=Object.fromEntries(context.sourceClauses.map(source=>[source.id,source.guard||'attempt']));
    const valid=v2('attempt',clauses,[step(last,'observe','here')]);
    assert.equal(accepts(format,valid),true);
    assert.ok(parseActionPlan(JSON.stringify(valid),{context}));
    const bad={...valid,clauses:{...clauses,[last]:'statement'}};
    assert.equal(accepts(format,bad),false);
    assert.equal(parseActionPlan(JSON.stringify(bad),{context}),null);
  }
});

test('an unperformed explicit command makes a nonexecuting combined reply a clarification',()=>{
  const raw='Where am I? Inspect the charts.',context=actionContext(at('camp'),raw),format=schema(context);
  assert.equal(accepts(format,v2('question',{s0:'question',s1:'clarify'})),false);
  assert.equal(accepts(format,v2('clarify',{s0:'question',s1:'clarify'})),true);
  const completed=v2('attempt',{s0:'question',s1:'attempt'},[step('s1','observe','camp.charts')]);
  assert.equal(accepts(format,completed),true);
  assert.ok(parseActionPlan(JSON.stringify(completed),{context}));
});

test('known multi-source speech retains distinct coherent question, report and promise dispositions',()=>{
  const raw='Where am I? I tell Mara that the bridge is old. I promise Mara to return.';
  const context=actionContext(at('camp'),raw),plan=v2('promise',{s0:'question',s1:'statement',s2:'promise'});
  assert.equal(accepts(schema(context),plan),true);
  assert.ok(parseActionPlan(JSON.stringify(plan),{context}));
});

test('the schema narrows incomplete active plans without claiming source order or uniqueness proof',()=>{
  const raw='Inspect the chain. Listen to the ravine.',context=actionContext(at('bridge'),raw),format=schema(context);
  const clauses={s0:'attempt',s1:'attempt'};
  assert.equal(accepts(format,v2('attempt',clauses,[step('s0','observe','bridge.chain')])),false);
  const complete=v2('attempt',clauses,[step('s0','observe','bridge.chain'),step('s1','listen','bridge.ravine')]);
  assert.equal(accepts(format,complete),true);
  assert.ok(parseActionPlan(JSON.stringify(complete),{context}));
  // The unchanged strict parser remains necessary for relationships that the
  // compact array schema cannot encode, including source order and duplicates.
  const reversed={...complete,steps:[...complete.steps].reverse()};
  assert.equal(parseActionPlan(JSON.stringify(reversed),{context}),null);
});

test('coherent decoding retains complete root variants and the existing worst-case transport budgets',()=>{
  const inputs=['I assess my next opportunity.',
    'Set that aside. Enough of that. No thanks. Forget that. Leave it be. Let us pause. Nothing doing. Your choice.'.padEnd(400,' '),
    'I assess this. I assess this. I assess this. I assess this. I assess this. I assess this. I assess this. I assess this.'];
  const gear=['Hunting bow','Arrow','Rope','Sturdy branch','Silver moon charm','Charcoal star map','Dark moon shard'];
  for(const scene of AFFORDANCE_SCENES)for(const raw of inputs){
    const state=at(scene);state.inventory.push(...gear);state.flags.bridgeInspected=true;
    const context=actionContext(state,raw),format=actionPlanFormat(context),messages=buildActionPlanPrompt(raw,context);
    assert.ok(format.schema.length<=8192,scene);
    assert.ok(messages.reduce((n,message)=>n+message.content.length,0)<=8000,scene);
    assert.ok(Buffer.byteLength(JSON.stringify({messages,maxTokens:512,temperature:0,responseFormat:format}))<32768,scene);
    const root=JSON.parse(format.schema);
    for(const variant of root.oneOf||[root]){
      assert.equal(variant.type,'object');assert.equal(variant.additionalProperties,false);
      assert.deepEqual(variant.required,['version','mode','clauses','steps']);
      assert.equal(variant.properties.version.const,2);
    }
  }
  assert.equal(ACTION_PLAN_LIMITS.maxSourceSchemaChars,8192);
});
