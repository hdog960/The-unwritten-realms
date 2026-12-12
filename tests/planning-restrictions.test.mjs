import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,loadGame} from '../game.js';
import {actionPlanFormat,buildActionPlanPrompt,inspectActionPlan,parseActionPlan,ACTION_PLAN_LIMITS} from '../action-plan.js';
import {compileTurnConstraints} from '../action-contracts.js';
import {createSourceClauses} from '../action-sources.js';
import {materialSnapshot} from '../world-memory.js';

const bridge=()=>applyAction(newGame(),'Approach the bridge').state;
const at=scene=>loadGame({...newGame(),scene,visited:['crossroads',scene]});
function pairs(context){
 const schema=JSON.parse(actionPlanFormat(context).schema),all=[];
 for(const root of schema.oneOf||[schema]){
  if(root.properties?.mode?.const!=='attempt')continue;
  for(const row of root.properties.steps.items.oneOf)
   for(const source of row.properties.source.enum)for(const capability of row.properties.capability.enum)
    for(const target of row.properties.target.enum)all.push(`${source}|${capability}|${target}`);
 }
 return new Set(all);
}
const can=(context,source,capability,target)=>pairs(context).has(`${source}|${capability}|${target}`);
const packet=context=>JSON.parse(buildActionPlanPrompt(context.sourceText,context)[1].content);

// Exact inputs and plans from the preserved native followup; deterministic
// replay cannot establish that either model will choose a better new answer.
const recordedInput='Gorren, I give you my word that I will return with a tale. I run my eyes over your club, keeping my money.';
const recordedQwen={version:2,mode:'attempt',clauses:{s0:'promise',s1:'attempt'},steps:[
 {source:'s1',capability:'observe',target:'bridge.club'},
 {source:'s1',capability:'pay',target:'bridge.ogre'}
]};
const recordedGemma={version:2,mode:'attempt',clauses:{s0:'promise',s1:'attempt'},steps:[
 {source:'s1',capability:'talk',target:'bridge.ogre'}
]};

test('generation excludes the recorded forbidden payment while preserving the intended inspection',()=>{
 const state=bridge(),context=actionContext(state,recordedInput);
 assert.equal(can(context,'s1','pay','bridge.ogre'),false);
 assert.equal(can(context,'s1','observe','bridge.club'),true);
 const facts=packet(context).current_public_facts;
 assert.ok(facts.source_restrictions.some(([source,rules])=>source==='s1'&&rules.some(rule=>rule.spendAtMost===0)));
 const correct=applyActionPlan(state,recordedInput,{...recordedQwen,steps:recordedQwen.steps.slice(0,1)});
 assert.equal(correct.executedSteps,1);assert.equal(correct.state.gold,state.gold);
 assert.equal(correct.state.flags.focusId,'bridge.club');assert.equal(correct.state.memory.commitments.length,1);
});

test('the original strict parser and execution guard still reject effects rather than rewriting saved native proposals',()=>{
 const state=bridge(),context=actionContext(state,recordedInput),recorded=JSON.stringify(recordedQwen);
 // Source-act coverage now rejects the surplus payment before execution. The
 // preserved native response remains the same rejected evidence, not a repair.
 assert.equal(parseActionPlan(recorded,{context}),null);
 const inspected=inspectActionPlan(recorded,{context});
 assert.equal(inspected.feedback.stage,'parse');assert.equal(inspected.feedback.code,'extra_steps');
 assert.equal(inspected.feedback.sourceId,'s1');
 const blocked=applyActionPlan(state,recordedInput,recordedQwen);
 assert.equal(blocked.executedSteps,0);assert.deepEqual(materialSnapshot(blocked.state),materialSnapshot(state));
 assert.deepEqual(blocked.state.memory,state.memory);
 assert.deepEqual(blocked.state.journal,state.journal);assert.deepEqual(blocked.state.visited,state.visited);
 assert.equal(blocked.event,null);assert.equal(JSON.stringify(recordedQwen),recorded);
 // A restriction filter is not a semantic classifier: the original Gemma
 // substitution remains possible and is recorded honestly as unresolved.
 assert.equal(can(context,'s1','talk','bridge.ogre'),true);
 assert.deepEqual(parseActionPlan(JSON.stringify(recordedGemma),{context}),recordedGemma);
 const wrong=applyActionPlan(state,recordedInput,recordedGemma);
 assert.equal(wrong.executedSteps,1);assert.equal(wrong.state.flags.focusId,'bridge.ogre');
});

test('attached restrictions apply to their source without forbidding a later explicit payment',()=>{
 const context=actionContext(bridge(),'I size up the club, keeping my money. Pay Gorren three crowns.');
 assert.equal(can(context,'s0','pay','bridge.ogre'),false);
 assert.equal(can(context,'s0','observe','bridge.club'),true);
 assert.equal(can(context,'s1','pay','bridge.ogre'),true);
});

test('leading, trailing and explicitly turn-wide spending limits retain execution scope',()=>{
 for(const raw of ['Keep my money. Pay Gorren three crowns.','Pay Gorren three crowns. Keep my money.',
  'I size up the club. Pay Gorren three crowns. Keep my money throughout this entire turn.']){
  const context=actionContext(bridge(),raw);
  for(const source of context.sourceClauses)assert.equal(can(context,source.id,'pay','bridge.ogre'),false,raw);
 }
 const context=actionContext(bridge(),'I size up the club. Spend at most two crowns.');
 assert.equal(can(context,'s0','pay','bridge.ogre'),false);
});

test('uncertain preceding-action scope cannot incorrectly remove a valid later payment',()=>{
 for(const raw of ['Pay Gorren three crowns. I size up the club. Keep my money.',
  'I size up the club. Keep my money. Pay Gorren three crowns.']){
  const state=bridge(),context=actionContext(state,raw),source=context.sourceClauses.find(s=>s.text.trim().startsWith('Pay'));
  assert.equal(can(context,source.id,'pay','bridge.ogre'),true,raw);
 }
});

test('quoted, reported, promised and future retention does not restrict present payment',()=>{
 for(const first of ['I say "I am keeping my money."','I report that I watched the road, keeping my money.',
  'I promise Gorren to return, retaining all my coins.','If I return tomorrow, I will keep my money.',
  'Can I keep my money?','I am not keeping my money.']){
  const context=actionContext(bridge(),first+' Pay Gorren three crowns.');
  assert.equal(can(context,context.sourceClauses.at(-1).id,'pay','bridge.ogre'),true,first);
 }
});

test('minimum retention and missing prerequisites retain potentially useful future steps',()=>{
 const retain=actionContext(bridge(),'I assess the landing, retaining at least twelve crowns.');
 assert.equal(can(retain,'s0','pay','bridge.ogre'),true,'Earlier income is unknown at generation time');
 const keep=actionContext(at('fortress'),'I assess the hatch.');
 assert.equal(can(keep,'s0','open','fortress.hatch'),true,'A missing key is rechecked during execution');
 const destination=actionContext(at('forest'),'Go to the camp. Stay there.');
 assert.equal(can(destination,'s0','move','route.camp'),true,'A destination anchor depends on the selected earlier move');
});

test('source restrictions preserve noncontact observation while excluding physical contact and movement',()=>{
 const state=at('tower'),context=actionContext(state,'I assess the lantern, leaving it untouched.');
 // The same original source explicitly identifies one lantern. Its local
 // pronoun can bind that identity before any proposed operation is selected.
 assert.equal(can(context,'s0','light','tower.lantern'),false);
 assert.equal(can(context,'s0','observe','tower.lantern'),true);
 const named=actionContext(state,'I assess the lantern. Leave the lantern untouched.');
 assert.equal(can(named,'s0','light','tower.lantern'),false);
 assert.equal(can(named,'s0','observe','tower.lantern'),true);
 const stay=actionContext(bridge(),'Stay here. I assess my options.');
 assert.equal(can(stay,'s1','move','route.crossroads'),false);
 assert.equal(can(stay,'s1','observe','bridge.club'),true);
});

test('unknown and ambiguous restriction antecedents stay unfiltered and are rejected by the authoritative resolver',()=>{
 const state=at('tower');
 for(const [raw,targets] of [
  ['I assess a mysterious box beside the lantern, leaving it untouched.',['tower.lantern']],
  ['I assess the lantern and the chart, leaving them untouched.',['tower.lantern','tower.chart']]
 ]){
  const context=actionContext(state,raw);
  assert.equal(can(context,'s0','light','tower.lantern'),true,raw);
  assert.equal(can(context,'s0','observe','tower.lantern'),true,raw);
  for(const capability of ['observe','light']){
   // Cover both named objects so this control reaches restriction binding,
   // rather than failing the new requested-act quota for an omitted chart.
   const plan={version:2,mode:'attempt',clauses:{s0:'attempt'},
    steps:targets.map((target,index)=>({source:'s0',capability:index===0?capability:'observe',target}))};
   const compiled=compileTurnConstraints(state,raw,context.sourceClauses,plan);
   assert.equal(compiled.allowed,false);assert.match(compiled.reason,/not uniquely established/i);
   const result=applyActionPlan(state,raw,plan);
   assert.equal(result.executedSteps,0,raw+' '+capability);
   assert.match(result.outcome,/not uniquely established/i);
   assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state));
   assert.deepEqual(result.state.memory,state.memory);
  }
 }
});

test('unestablished cover and unknown compound actions are not erased by generation filtering',()=>{
 const uncovered=actionContext(bridge(),'I assess my options while staying hidden.');
 assert.equal(can(uncovered,'s0','conceal','bridge.cover'),true);
 const unknown=actionContext(bridge(),'I size up the club and take stock of the hoist.');
 const schema=JSON.parse(actionPlanFormat(unknown).schema),active=(schema.oneOf||[schema]).find(root=>root.properties.mode.const==='attempt');
 // Two structurally distinct acts remain available even though neither needs
 // a hand-written verb alias. Extra unrelated operations gain no extra slots.
 assert.equal(active.properties.steps.minItems,2);assert.equal(active.properties.steps.maxItems,2);
 assert.equal(can(unknown,'s0','observe','bridge.club'),true);assert.equal(can(unknown,'s0','observe','bridge.hoist'),true);
});

test('sensory and movement semantics are explicit alongside conversation and physical operation meanings',()=>{
 const facts=packet(actionContext(bridge(),'I assess the club.')).current_public_facts;
 const meaning=Object.fromEntries(facts.capability_meanings);
 for(const capability of ['observe','listen','peek','conceal','stand','crouch','lie_down','move'])assert.ok(meaning[capability],capability);
 assert.match(meaning.listen,/sound/i);assert.match(meaning.peek,/position|cover/i);
 assert.match(meaning.observe,/inspect|examine/i);
 assert.ok(facts.operations.some(([capability,,text])=>capability==='talk'&&/conversation/i.test(text)));
 const tower=packet(actionContext(at('tower'),'I assess the chart.')).current_public_facts;
 assert.match(Object.fromEntries(tower.capability_meanings).read,/read|text/i);
});

test('serialized contexts reproduce restrictions and forged metadata cannot hide arbitrary pairs',()=>{
 const context=actionContext(bridge(),recordedInput),copy=JSON.parse(JSON.stringify(context));
 assert.deepEqual(actionPlanFormat(copy),actionPlanFormat(context));
 assert.deepEqual(buildActionPlanPrompt(recordedInput,copy),buildActionPlanPrompt(recordedInput,context));
 const fake={...context,planningRestrictions:[{source:'s1',blocked:[{capability:'observe',target:'bridge.club'}]}]};
 assert.equal(can(fake,'s1','observe','bridge.club'),true);
 const bad=structuredClone(context);bad.operations.find(op=>op.capability==='pay').amount.value='free';
 assert.throws(()=>actionPlanFormat(bad),/operation|amount|restriction/i);
 const changed=structuredClone(context);changed.sourceClauses[1].families=['pay'];
 assert.throws(()=>actionPlanFormat(changed),/source|constraint|restriction/i);
});

test('capability-only source contexts retain schema compatibility without inventing restriction facts',()=>{
 const raw='Inspect here.',context={capabilities:[{id:'observe',targetIds:['here']}],
  sourceText:raw,sourceClauses:createSourceClauses(raw)};
 const plan={version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability:'observe',target:'here'}]};
 assert.equal(can(context,'s0','observe','here'),true);
 assert.deepEqual(parseActionPlan(JSON.stringify(plan),{context}),plan);
 assert.throws(()=>buildActionPlanPrompt(raw,context),/public entity catalog/);
 for(const entities of [null,{},'hidden'])assert.throws(()=>actionPlanFormat({...context,entities}),/entities must be an array/);
});

test('current scene catalogs retain complete required facts and bounded planning packets',()=>{
 for(const scene of ['crossroads','valley','bridge','forest','chapel','fortress','camp','tower','vault']){
  const state=at(scene),raw='I assess my options, keeping my money.',context=actionContext(state,raw);
  const prompt=buildActionPlanPrompt(raw,context),format=actionPlanFormat(context);
  assert.ok(prompt.reduce((n,m)=>n+m.content.length,0)<=ACTION_PLAN_LIMITS.pcPromptChars,scene);
  assert.ok(format.schema.length<=ACTION_PLAN_LIMITS.maxSourceSchemaChars,scene);
  assert.deepEqual(JSON.parse(prompt[1].content).source_clauses,context.sourceClauses.map(s=>[s.id,s.text]));
 }
});
