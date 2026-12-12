import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,loadGame,memoryFor} from '../game.js';
import {actionPlanFormat,buildActionPlanPrompt,parseActionPlan,ACTION_PLAN_LIMITS} from '../action-plan.js';
import {AFFORDANCE_SCENES} from '../world-affordances.js';

const bridge=()=>applyAction(newGame(),'Approach the bridge').state;
const camp=()=>applyAction(applyAction(newGame(),'Enter the forest').state,'Follow the smoke').state;
const keep=()=>applyAction(applyAction(bridge(),'Pay the ogre three crowns').state,'Cross to the keep').state;
const snapshot=state=>({scene:state.scene,hp:state.hp,gold:state.gold,inventory:state.inventory,flags:state.flags});
const v2=(mode,clauses,steps=[])=>({version:2,mode,clauses,steps});
const step=(source,capability,target)=>({source,capability,target});
function context(state,raw){const c=actionContext(state,raw);assert.ok(Array.isArray(c.sourceClauses),'The engine must provide immutable source clauses');return c;}

test('source IDs identify contiguous exact original ranges, including quoted punctuation and Unicode',()=>{
  const raw='I say "Do not attack; pay nothing." 😐\nI inspect the hoist; I listen.';
  const c=context(bridge(),raw);
  assert.equal(c.sourceText,raw);
  let end=0;
  for(const source of c.sourceClauses){
    assert.equal(source.start,end);assert.equal(source.text,raw.slice(source.start,source.end));
    assert.match(source.id,/^s\d+$/);end=source.end;
  }
  assert.equal(end,raw.length);
  assert.equal(c.sourceClauses.map(s=>s.text).join(''),raw);
  assert.ok(!c.sourceClauses.some(s=>s.text.trim().startsWith('pay nothing')));
});

test('diagnostic H03: an unfamiliar refusal may be cancelled while the explicit hoist inspection executes',()=>{
  const state=bridge(),raw='Forget paying him. I inspect the hoist.';
  const c=context(state,raw);
  assert.equal(c.sourceClauses.length,2);
  assert.equal(c.sourceClauses[0].guard,null,'This refusal is model interpreted, not another sentence alias');
  const proposal=v2('attempt',{s0:'cancel',s1:'attempt'},[step('s1','observe','bridge.hoist')]);
  assert.deepEqual(parseActionPlan(JSON.stringify(proposal),{context:c}),proposal);
  const result=applyActionPlan(state,raw,proposal);
  assert.equal(result.executedSteps,1);assert.equal(result.state.flags.bridgeInspected,true);
  assert.equal(result.state.gold,state.gold);assert.equal(result.state.hp,state.hp);
  assert.equal(result.state.history.at(-2).text,raw);
  assert.equal(result.steps[0].source,raw.slice(c.sourceClauses[1].start,c.sourceClauses[1].end));
});

test('clause dispositions cannot silently drop a known positive command',()=>{
  const state=bridge(),raw='Forget paying him. I inspect the hoist.',c=context(state,raw);
  for(const disposition of ['cancel','statement','promise','conditional','question']){
    assert.equal(parseActionPlan(JSON.stringify(v2(disposition,{s0:'cancel',s1:disposition})),{context:c}),null,disposition);
  }
});

test('a later refusal revokes a matching earlier action before any physical effect',()=>{
  for(const [state,raw,capability,target] of [
    [bridge(),'Pay him three crowns. Do not pay him.','pay','bridge.ogre'],
    [bridge(),'Attack the ogre. Do not attack the ogre.','attack','bridge.ogre'],
    [bridge(),'Inspect the chain. Never inspect the chain.','observe','bridge.chain'],
    [keep(),'Force the hatch. I will not force the hatch.','force','fortress.hatch'],
    [bridge(),'Pay him three crowns. Drop that idea.','pay','bridge.ogre']
  ]){
    const result=applyActionPlan(state,raw,v2('attempt',{s0:'attempt',s1:'cancel'},[step('s0',capability,target)]));
    assert.equal(result.executedSteps,0,raw);assert.deepEqual(snapshot(result.state),snapshot(state),raw);
    assert.match(result.outcome,/later|revok|refus|cancel/i,raw);
    assert.equal(result.state.history.at(-2).text,raw);
  }
});

test('a later unrelated refusal and a leading refusal do not erase a fresh positive command',()=>{
  const state=bridge();
  for(const [raw,clauses,source,capability,target] of [
    ['Inspect the hoist. Do not attack Gorren.',{s0:'attempt',s1:'cancel'},'s0','observe','bridge.hoist'],
    ['Inspect the chain. Do not inspect his club.',{s0:'attempt',s1:'cancel'},'s0','observe','bridge.chain'],
    ['Do not pay him. I pay him three crowns.',{s0:'cancel',s1:'attempt'},'s1','pay','bridge.ogre'],
    ['Forget paying him. I inspect the hoist.',{s0:'cancel',s1:'attempt'},'s1','observe','bridge.hoist']
  ]){
    const result=applyActionPlan(state,raw,v2('attempt',clauses,[step(source,capability,target)]));
    assert.equal(result.executedSteps,1,raw);
  }
});

test('hard negative, quoted and conditional sources cannot be reclassified as immediate action',()=>{
  const state=bridge();
  for(const prefix of ['Do not attack the ogre.','If he comes closer, I attack the ogre.','I say "Attack the ogre."']){
    const raw=prefix+' I inspect the hoist.',c=context(state,raw);
    const bad=v2('attempt',Object.fromEntries(c.sourceClauses.map(s=>[s.id,'attempt'])),[step('s0','attack','bridge.ogre')]);
    assert.equal(parseActionPlan(JSON.stringify(bad),{context:c}),null,raw);
  }
});

test('every source ID must have exactly one disposition and every executable step must cite an immediate source',()=>{
  const state=bridge(),raw='Do not attack the ogre; I pay three crowns.',c=context(state,raw);
  for(const bad of [
    v2('attempt',{s1:'attempt'},[step('s1','pay','bridge.ogre')]),
    v2('attempt',{s0:'cancel',s1:'attempt',invented:'cancel'},[step('s1','pay','bridge.ogre')]),
    v2('attempt',{s0:'cancel',s1:'attempt'},[step('s0','pay','bridge.ogre')]),
    v2('attempt',{s0:'cancel',s1:'attempt'},[step('other','pay','bridge.ogre')]),
    v2('attempt',{s0:'cancel',s1:'attempt'},[{...step('s1','pay','bridge.ogre'),amount:1}])
  ])assert.equal(parseActionPlan(JSON.stringify(bad),{context:c}),null);
});

test('v1 remains strict and v2 requires the engine source context rather than model-written source text',()=>{
  const state=bridge(),raw='I inspect the hoist.',legacy=actionContext(state),c=context(state,raw);
  const old={mode:'attempt',steps:[{capability:'observe',target:'bridge.hoist'}]};
  assert.deepEqual(parseActionPlan(JSON.stringify(old),{context:legacy}),old);
  assert.equal(parseActionPlan(JSON.stringify(old),{context:c}),null,'A production source context cannot fall back to v1');
  assert.equal(parseActionPlan(JSON.stringify({...old,version:2}),{context:legacy}),null);
  const current=v2('attempt',{s0:'attempt'},[step('s0','observe','bridge.hoist')]);
  assert.equal(parseActionPlan(JSON.stringify(current)),null);
  assert.equal(parseActionPlan(JSON.stringify({...current,sourceText:'I attack'}),{context:c}),null);
  const broken=structuredClone(c);broken.sourceClauses[0].start=1;
  assert.throws(()=>actionPlanFormat(broken),/source|range/i);
});

test('v2 prompt preserves all source text once and names the source protocol without accepting rewritten quotes',()=>{
  const raw='I say "Never reconstruct this quote; keep it exact."; I inspect the hoist.',c=context(bridge(),raw);
  const prompt=buildActionPlanPrompt(raw,c),data=JSON.parse(prompt[1].content);
  assert.equal(data.source_clauses.map(([,text])=>text).join(''),raw);
  assert.equal(data.player_message,undefined,'The immutable slices carry the full text once');
  assert.match(prompt[0].content,/source/i);assert.match(prompt[0].content,/promise/i);
  assert.ok(prompt.reduce((n,m)=>n+m.content.length,0)<=ACTION_PLAN_LIMITS.pcPromptChars);
  const schema=JSON.parse(actionPlanFormat(c).schema);
  assert.ok(JSON.stringify(schema).includes('statement'));
  assert.ok(!JSON.stringify(schema).includes('promise'),'An unrelated promise mode is not a valid reply to these particular sources');
});

test('an unfamiliar present commitment is recorded exactly as open for the actual present audience',()=>{
  const state=camp(),raw='Mara, you have my word that I will bring you the silver charm.';
  context(state,raw);
  const result=applyActionPlan(state,raw,v2('promise',{s0:'promise'}));
  assert.equal(result.executedSteps,0);assert.deepEqual(snapshot(result.state),snapshot(state));
  assert.equal(result.state.memory.commitments.length,1);
  const promise=result.state.memory.commitments[0];
  assert.deepEqual(promise.audience,['mara']);assert.equal(promise.text,raw);assert.equal(promise.status,'open');
  const saved=structuredClone(result.state);saved.history=[];
  const reloaded=loadGame(JSON.stringify(saved));assert.ok(reloaded);
  assert.match(memoryFor(reloaded,'What promise did I make?').summary,/have my word/);
  assert.equal(reloaded.memory.commitments[0].status,'open');
});

test('reports and absent listeners do not create promises or transfers',()=>{
  const raw='Mara, you have my word that I will bring you the silver charm.';
  const absent=applyActionPlan(bridge(),raw,v2('promise',{s0:'promise'}));
  assert.equal(absent.state.memory.commitments.length,0);assert.match(absent.outcome,/not present|not.*delivered/i);
  const state=camp(),report='Mara, the bridge used to shine at night.';
  const result=applyActionPlan(state,report,v2('statement',{s0:'statement'}));
  assert.equal(result.state.memory.commitments.length,0);
  assert.equal(result.state.memory.testimony.at(-1).text,report);
  assert.deepEqual(snapshot(result.state),snapshot(state));
});

test('mixed commitment and physical action preserve both meanings in one ordered turn',()=>{
  const state=camp(),raw='I promise Mara a silver charm. I eat the stew.';
  const result=applyActionPlan(state,raw,v2('attempt',{s0:'promise',s1:'attempt'},[step('s1','eat','camp.stew')]));
  assert.equal(result.executedSteps,1);assert.equal(result.state.flags.stewUsed,true);
  assert.equal(result.state.scene,state.scene);assert.equal(result.state.gold,state.gold);
  assert.equal(result.state.memory.commitments.length,1);
  assert.equal(result.state.memory.commitments[0].text.trim(),'I promise Mara a silver charm.');
  assert.deepEqual(result.state.memory.commitments[0].audience,['mara']);
  assert.equal(result.state.memory.commitments[0].status,'open');
  assert.deepEqual(result.state.inventory,state.inventory);
  assert.match(result.outcome,/promise|commitment/i);assert.match(result.outcome,/stew/i);
  assert.equal(result.state.history.at(-2).text,raw);
  assert.equal(result.state.turn,state.turn+1);
});

test('diagnostic H01: a specified physical test cannot become a visual-only success',()=>{
  const state=keep(),raw='With my bare fingers, I try the crescent lock gently; I do not break it';
  const c=context(state,raw),clauses=Object.fromEntries(c.sourceClauses.map((s,i)=>[s.id,i?'cancel':'attempt']));
  const result=applyActionPlan(state,raw,v2('attempt',clauses,[step('s0','observe','fortress.hatch')]));
  assert.equal(result.executedSteps,0);assert.deepEqual(snapshot(result.state),snapshot(state));
  assert.match(result.outcome,/physical|tool|touch|fingers/i);
  assert.equal(result.state.history.at(-2).text,raw);
  assert.equal(result.state.history.at(-1).canonical,result.outcome);
  assert.ok(loadGame(JSON.stringify(result.state)));
});

test('a specific quantity clarification is saved without spending or storing the model proposal as fact',()=>{
  const state=bridge(),raw='I pay only two crowns.';
  const result=applyActionPlan(state,raw,v2('attempt',{s0:'attempt'},[step('s0','pay','bridge.ogre')]));
  assert.equal(result.executedSteps,0);assert.deepEqual(snapshot(result.state),snapshot(state));
  assert.match(result.outcome,/3|three/);assert.equal(result.state.history.at(-2).text,raw);
  assert.equal(result.state.memory.events.length,state.memory.events.length);
  const c=actionContext(loadGame(JSON.stringify(result.state)));
  assert.equal(c.recent.at(-1).action,raw);assert.equal(c.recent.at(-1).outcome,result.outcome);
  assert.doesNotMatch(result.state.history.at(-1).canonical,/"source"|"capability"/);
});

test('source IDs do not permit a sensory proposal to inspect an explicitly excluded object',()=>{
  const state=bridge();
  for(const [noun,target] of [['chain','bridge.chain'],['hoist','bridge.hoist'],['Gorren','bridge.ogre'],['club','bridge.club']]){
    const raw='I inspect the '+noun+', not the '+noun;
    const result=applyActionPlan(state,raw,v2('attempt',{s0:'attempt'},[step('s0','observe',target)]));
    assert.equal(result.executedSteps,0,noun);assert.deepEqual(snapshot(result.state),snapshot(state));
    assert.match(result.outcome,/excluded|not to|leave.*alone/i);
  }
  const raw='Check his club, leaving the chain alone.';
  const correct=applyActionPlan(state,raw,v2('attempt',{s0:'attempt'},[step('s0','observe','bridge.club')]));
  assert.equal(correct.executedSteps,1);assert.equal(correct.state.flags.bridgeInspected,false);
  const wrong=applyActionPlan(state,raw,v2('attempt',{s0:'attempt'},[step('s0','observe','bridge.chain')]));
  assert.equal(wrong.executedSteps,0);assert.equal(wrong.state.flags.bridgeInspected,false);
});

test('sensory requests may use eyes or ears but cannot substitute observation for physical tool use',()=>{
  const state=bridge();
  for(const [raw,capability,target] of [
    ['I inspect the chain with my eyes.','observe','bridge.chain'],
    ['I listen with my ears.','listen','here'],
    ['I raise my head to peek.','peek','here']
  ])assert.equal(applyActionPlan(state,raw,v2('attempt',{s0:'attempt'},[step('s0',capability,target)])).executedSteps,1,raw);
  for(const tool of ['bare fingers','sword','sturdy branch','unknown silver device']){
    const raw='With my '+tool+', I test the hoist gently.';
    const result=applyActionPlan(state,raw,v2('attempt',{s0:'attempt'},[step('s0','observe','bridge.hoist')]));
    assert.equal(result.executedSteps,0,tool);assert.equal(result.state.flags.bridgeInspected,false);
  }
});

test('an unfamiliar manner phrase is not positive evidence of physical manipulation',()=>{
  const state=bridge();
  for(const manner of ['interest','curiosity','concern','patient attention','a worried expression','fingers crossed']){
    const raw='I inspect the chain with '+manner+'.';
    const result=applyActionPlan(state,raw,v2('attempt',{s0:'attempt'},[step('s0','observe','bridge.chain')]));
    assert.equal(result.executedSteps,1,manner);
  }
  for(const method of ['my bare fingers','my sword','an unknown silver device']){
    const raw='I inspect the lock with '+method+'.',stateAtKeep=keep();
    const result=applyActionPlan(stateAtKeep,raw,v2('attempt',{s0:'attempt'},[step('s0','observe','fortress.hatch')]));
    assert.equal(result.executedSteps,0,method);
  }
});

test('v2 generation keeps complete disjoint active and inactive root schemas',()=>{
  const c=context(bridge(),'Forget paying him. I inspect the hoist.'),schema=JSON.parse(actionPlanFormat(c).schema);
  assert.deepEqual(Object.keys(schema),['oneOf']);
  const active=schema.oneOf.find(variant=>variant.properties.mode.const==='attempt');
  const inactive=schema.oneOf.find(variant=>variant.properties.mode.enum);
  for(const variant of [active,inactive]){
    assert.equal(variant.type,'object');assert.equal(variant.additionalProperties,false);
    assert.deepEqual(variant.required,['version','mode','clauses','steps']);
    assert.equal(variant.properties.version.const,2);
  }
  // The unfamiliar first source retains its nonacting interpretations. If it
  // is selected as an attempt, it supplies one act, alongside the one inspect.
  assert.equal(active.properties.steps.minItems,1);assert.equal(active.properties.steps.maxItems,2);
  assert.equal(inactive.properties.steps.minItems,0);assert.equal(inactive.properties.steps.maxItems,0);
  assert.ok(!inactive.properties.mode.enum.includes('attempt'));
  assert.deepEqual(active.properties.clauses.properties.s1.enum,['attempt']);
  assert.deepEqual(inactive.properties.clauses.properties.s1.enum,['clarify']);
});

test('one known command cannot acquire duplicated steps or authorize a reordered source',()=>{
  const state=bridge(),raw='I inspect the chain.',c=context(state,raw);
  assert.equal(parseActionPlan(JSON.stringify(v2('attempt',{s0:'attempt'},[
    step('s0','observe','bridge.chain'),step('s0','observe','bridge.hoist')
  ])),{context:c}),null);
  const ordered='I inspect the chain; I listen.',c2=context(state,ordered);
  assert.equal(parseActionPlan(JSON.stringify(v2('attempt',{s0:'attempt',s1:'attempt'},[
    step('s1','listen','here'),step('s0','observe','bridge.chain')
  ])),{context:c2}),null);
});

test('all scenes fit the measured v2 protocol bound with eight sources, ten carried items and complete 400-character input',()=>{
  const raw='Set that aside. Enough of that. No thanks. Forget that. Leave it be. Let us pause. Nothing doing. Your choice.'.padEnd(400,' ');
  const gear=['Hunting bow','Arrow','Rope','Sturdy branch','Silver moon charm','Charcoal star map','Dark moon shard'];
  for(const scene of AFFORDANCE_SCENES){
    const state=newGame();state.scene=scene;state.inventory.push(...gear);state.flags.bridgeInspected=true;
    state.flags.posture='crouched';if(scene==='bridge'){state.flags.coverId='bridge.cover';state.flags.focusId='bridge.peg';}
    const c=context(state,raw),messages=buildActionPlanPrompt(raw,c),responseFormat=actionPlanFormat(c);
    assert.equal(c.sourceClauses.length,8);assert.equal(c.sourceClauses.map(source=>source.text).join(''),raw);
    assert.ok(messages.reduce((n,m)=>n+m.content.length,0)<=8000,scene);
    assert.ok(responseFormat.schema.length<=ACTION_PLAN_LIMITS.maxSourceSchemaChars,scene);
    assert.ok(Buffer.byteLength(JSON.stringify({messages,maxTokens:512,temperature:0,responseFormat}))<32768,scene);
  }
  assert.equal(ACTION_PLAN_LIMITS.maxSchemaChars,4096,'Legacy v1 ceiling stays fixed');
  assert.equal(ACTION_PLAN_LIMITS.maxSourceSchemaChars,8192);
  assert.throws(()=>context(bridge(),'Unfamiliar. '.repeat(9)),/more than 8 source clauses/);
});
