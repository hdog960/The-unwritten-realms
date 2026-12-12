import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction} from '../game.js';
import {createSourceClauses,sourceDispositionOptions,sourceConstraints,validateSourcePlan} from '../action-sources.js';
import {getSceneAffordances} from '../world-affordances.js';
import {compileTurnConstraints,validateTurnConstraints} from '../action-contracts.js';
import {bindActionSources} from '../request-scope.js';

const act=(state,input)=>applyAction(state,input).state;
const at=scene=>{
 const state=({bridge:['Approach the bridge'],camp:['Enter the forest','Follow the smoke'],
 tower:['Enter the forest','Follow the tracks to the tower'],
 fortress:['Follow the bell','Enter the chapel','Take the charm','Return to the valley','Return to the road',
  'Approach the bridge','Pay the ogre three crowns','Cross toward the keep']}[scene]||[]).reduce(act,newGame());
 assert.equal(state.scene,scene);return state;
};
const setup=(state,raw,triples,overrides={})=>{
 const sources=createSourceClauses(raw,{entities:getSceneAffordances(state).entities});
 const clauses=Object.fromEntries(sources.map(source=>[source.id,source.guard||'attempt']));
 Object.assign(clauses,overrides);
 const steps=triples.map(([index,capability,target])=>({source:'s'+index,capability,target}));
 const mode=steps.length?'attempt':Object.values(clauses).includes('promise')?'promise':Object.values(clauses)[0];
 const plan={version:2,mode,clauses,steps};
 return {sources,plan,compiled:compileTurnConstraints(state,raw,sources,plan)};
};

test('present constraints are engine-owned dispositions without weakening exact source ranges',()=>{
 for(const raw of ['Open the hatch. I am staying here.','I remain here. Inspect the hatch.',
   'Spend at most two crowns during this turn. Pay the ogre.']){
  const sources=createSourceClauses(raw);
  assert.equal(sources.map(source=>source.text).join(''),raw);
  assert.ok(sources.some(source=>source.guard==='constraint'),raw);
  for(const source of sources)assert.equal(source.text,raw.slice(source.start,source.end));
 }
 const unknown=createSourceClauses('I assess the situation.')[0];
 assert.equal(unknown.guard,null);
 assert.equal(sourceDispositionOptions(unknown).includes('constraint'),false);
 for(const raw of ['I promise to remain here.','I will stay here tomorrow.','I say "stay here".','Can I stay here?'])
  assert.notEqual(createSourceClauses(raw)[0].guard,'constraint',raw);
});

test('constraint clauses cannot be converted into rest or another executable action',()=>{
 const state=at('fortress'),raw='Open the hatch. I am staying here.';
 const {sources,plan}=setup(state,raw,[[0,'open','fortress.hatch']]);
 assert.equal(validateSourcePlan({sourceText:raw,sourceClauses:sources},plan).allowed,true);
 const wrong={...plan,clauses:{s0:'attempt',s1:'attempt'},steps:[...plan.steps,{source:'s1',capability:'rest',target:'self'}]};
 assert.equal(validateSourcePlan({sourceText:raw,sourceClauses:sources},wrong).allowed,false);
});

test('the source binder returns every speech/question and physical clause in original order',()=>{
 const state=at('camp'),raw='I promise Mara to return. What did I promise? Inspect the pot.';
 const {plan}=setup(state,raw,[[2,'observe','camp.pot']]);
 const binding=bindActionSources(state,raw,null,plan);
 assert.equal(binding.allowed,true,binding.reason);
 assert.deepEqual(binding.schedule.map(part=>part.disposition),['promise','question','attempt']);
 assert.equal(binding.schedule.map(part=>part.text).join(''),raw);
 assert.deepEqual(binding.schedule.map(part=>part.steps.length),[0,0,1]);
 assert.deepEqual(binding.sources,[binding.schedule[2].text]);
});

test('leading and explicit whole-turn no-travel rules reject contradictory later travel before execution',()=>{
 const state=at('fortress');
 for(const [raw,steps] of [
  ['Remain here. Open the hatch. Descend into the vault.',[[1,'open','fortress.hatch'],[2,'move','route.vault']]],
  ['I say "The door is ready." Open the hatch. Descend into the vault. Do not leave this room during this turn.',[[1,'open','fortress.hatch'],[2,'move','route.vault']]]
 ]){
  const original=JSON.stringify(state),result=setup(state,raw,steps).compiled;
  assert.equal(result.allowed,false,raw);assert.match(result.reason,/travel|location|remain/i);
  assert.equal(JSON.stringify(state),original);
 }
});

test('a local stay modifier permits opening without becoming a ban on a separately requested later descent',()=>{
 const state=at('fortress'),raw='Open the hatch but stay here. Descend into the vault.';
 const {plan,compiled}=setup(state,raw,[[0,'open','fortress.hatch'],[1,'move','route.vault']]);
 assert.equal(compiled.allowed,true,compiled.reason);
 assert.deepEqual(compiled.rules[0].scope,{kind:'source',sourceId:'s0'});
 const opened=structuredClone(state);opened.flags.vaultOpen=true;
 assert.equal(validateTurnConstraints(state,opened,plan.steps[0],compiled).allowed,true);
 const moved=structuredClone(opened);moved.scene='vault';
 assert.equal(validateTurnConstraints(opened,moved,plan.steps[1],compiled).allowed,true);
});

test('a postcondition catches an engine candidate that violates the promised location',()=>{
 const state=at('fortress'),{plan,compiled}=setup(state,'Open the hatch but stay here.',[[0,'open','fortress.hatch']]);
 assert.equal(compiled.allowed,true);
 const wrong=structuredClone(state);wrong.scene='vault';wrong.flags.vaultOpen=true;
 assert.equal(validateTurnConstraints(state,wrong,plan.steps[0],compiled).allowed,false);
 assert.equal(state.scene,'fortress');
});

test('there after explicit travel anchors its destination and never invents a destination',()=>{
 const state=at('fortress'),{plan,compiled}=setup(state,'Descend into the vault; remain there.',[[0,'move','route.vault']]);
 assert.equal(compiled.allowed,true,compiled.reason);
 const after=structuredClone(state);after.scene='vault';
 assert.equal(validateTurnConstraints(state,after,plan.steps[0],compiled).allowed,true);
 assert.equal(setup(state,'Remain there. Inspect the hatch.',[[1,'observe','fortress.hatch']]).compiled.allowed,false);
});

test('cover and posture restrictions preserve existing state without claiming invisibility',()=>{
 const state=act(at('bridge'),'Take cover');
 assert.ok(state.flags.coverId);
 const allowed=setup(state,'Do not leave cover during this turn. Listen carefully.',[[1,'listen','here']]);
 assert.equal(allowed.compiled.allowed,true,allowed.compiled.reason);
 const discovered=structuredClone(state);discovered.flags.bridgeInspected=true;discovered.flags.focusId='bridge.chain';
 assert.equal(validateTurnConstraints(state,discovered,allowed.plan.steps[0],allowed.compiled).allowed,true);
 assert.equal(setup(state,'Do not leave cover during this turn. Stand up.',[[1,'stand','self']]).compiled.allowed,false);
 assert.equal(setup(state,'Remain crouched during this turn. Lie flat.',[[1,'lie_down','self']]).compiled.allowed,false);
 assert.equal(setup(at('bridge'),'Stay hidden. Inspect the chain.',[[1,'observe','bridge.chain']]).compiled.allowed,false);
});

test('do-not-touch permits readonly discoveries while leave-alone excludes attention',()=>{
 const state=at('tower');
 const observation=setup(state,'Do not touch the lantern during this turn. Observe the lantern.',[[1,'observe','tower.lantern']]);
 assert.equal(observation.compiled.allowed,true,observation.compiled.reason);
 const after=structuredClone(state);after.flags.towerLore=true;after.flags.focusId='tower.lantern';
 assert.equal(validateTurnConstraints(state,after,observation.plan.steps[0],observation.compiled).allowed,true);
 assert.equal(setup(state,'Do not touch the lantern during this turn. Read the chart. Light the lantern.',
  [[1,'read','tower.chart'],[2,'light','tower.lantern']]).compiled.allowed,false);
 assert.equal(setup(state,'Leave the lantern alone during this turn. Observe the lantern.',[[1,'observe','tower.lantern']]).compiled.allowed,false);
});

test('whole-turn fixed costs respect spending caps and retention floors before any partial effect',()=>{
 const state=at('bridge');
 for(const raw of ['Spend at most two crowns during this turn. Pay the ogre three crowns.',
   'Keep at least ten crowns during this turn. Pay the ogre three crowns.']){
  const result=setup(state,raw,[[1,'pay','bridge.ogre']]).compiled;
  assert.equal(result.allowed,false,raw);assert.match(result.reason,/crowns|crown/i);
 }
 assert.equal(setup(state,'Spend at most three crowns during this turn. Pay the ogre three crowns.',[[1,'pay','bridge.ogre']]).compiled.allowed,true);
 assert.equal(state.gold,12);
});

test('postchecks accumulate gross expenditure instead of allowing income to hide spending',()=>{
 const state=at('bridge'),{plan,compiled}=setup(state,'Spend at most three crowns during this turn. Inspect the club. Inspect the ravine.',
  [[1,'observe','bridge.club'],[2,'observe','bridge.ravine']]);
 assert.equal(compiled.allowed,true,compiled.reason);
 // Deliberately faulty candidate effects exercise the postcondition guard;
 // these are not claims that observing an object costs money in the game.
 const one=structuredClone(state);one.gold-=2;
 const first=validateTurnConstraints(state,one,plan.steps[0],compiled,{crowns:0});
 assert.equal(first.allowed,true);assert.equal(first.spentSoFar.crowns,2);
 const funded=structuredClone(one);funded.gold+=5;
 const two=structuredClone(funded);two.gold-=2;
 assert.equal(validateTurnConstraints(funded,two,plan.steps[1],compiled,first.spentSoFar).allowed,false);
});

test('source-scoped expenditure remains separate from another independent action',()=>{
 const state=at('bridge'),{plan,compiled}=setup(state,'Inspect the club but spend at most three crowns. Inspect the ravine.',
  [[0,'observe','bridge.club'],[1,'observe','bridge.ravine']]);
 assert.equal(compiled.allowed,true,compiled.reason);
 const one=structuredClone(state);one.gold-=2;
 const first=validateTurnConstraints(state,one,plan.steps[0],compiled);
 const two=structuredClone(one);two.gold-=2;
 const second=validateTurnConstraints(one,two,plan.steps[1],compiled,first.spentSoFar);
 assert.equal(second.allowed,true);assert.equal(second.spentSoFar.crowns,4);
 assert.equal(second.spentSoFar.sources.s0,2);assert.equal(second.spentSoFar.sources.s1,2);
});

test('quotes, reports and future conditions do not author turn restrictions',()=>{
 const state=at('tower');
 for(const first of ['I say "Do not touch the lantern during this turn."',
   'I promise to leave the lantern alone.', 'If I return tomorrow, I will remain here.']){
  const {compiled}=setup(state,first+' Light the lantern.',[[1,'light','tower.lantern']]);
  assert.equal(compiled.allowed,true,first+' '+compiled.reason);assert.deepEqual(compiled.rules,[]);
 }
});

test('only exact engine sources and compiled predicates can validate a candidate',()=>{
 const state=at('bridge'),raw='Stay here. Inspect the chain.';
 const {sources,plan,compiled}=setup(state,raw,[[1,'observe','bridge.chain']]);
 assert.equal(compiled.allowed,true);
 const forged=structuredClone(sources);forged[0].text='Go to the keep.';
 assert.equal(compileTurnConstraints(state,raw,forged,plan).allowed,false);
 assert.equal(validateTurnConstraints(state,state,plan.steps[0],{allowed:true,rules:[],stepSources:['s1']}).allowed,false);
 assert.equal(sourceConstraints('I say "stay here"').complete,false);
});

test('whole-turn leave-alone applies to unequivocally addressed speech without equating dialogue with touch',()=>{
 const state=at('camp');
 for(const speech of ['I tell Mara that the road is quiet.','Mara, I promise to return.','I ask Mara whether the tower is safe.']){
  const forbidden=setup(state,'Leave Mara alone during this turn. '+speech,[]);
  assert.equal(forbidden.compiled.allowed,false,speech);
  const permitted=setup(state,'Do not touch Mara during this turn. '+speech,[]);
  assert.equal(permitted.compiled.allowed,true,permitted.compiled.reason);
  const after=structuredClone(state);after.flags.campMet=true;
  const descriptor={source:'s1',capability:'talk',target:'camp.mara'};
  assert.equal(validateTurnConstraints(state,after,descriptor,permitted.compiled).allowed,true);
 }
});

test('generic questions and quoted names are not invented addressees; resolved dialogue can still be postchecked',()=>{
 const state=at('camp');
 const generic=setup(state,'Leave Mara alone during this turn. What is in my pack?',[]);
 assert.equal(generic.compiled.allowed,true,generic.compiled.reason);
 assert.equal(validateTurnConstraints(state,state,{source:'s1',capability:'observe',target:'here'},generic.compiled).allowed,true);
 const uncertain=setup(state,'Leave Mara alone during this turn. I tell her that the path is clear.',[]);
 assert.equal(uncertain.compiled.allowed,true,'a static pronoun does not invent an addressee');
 assert.equal(validateTurnConstraints(state,state,{source:'s1',capability:'talk',target:'camp.mara'},uncertain.compiled).allowed,false);
 const quotation=setup(state,'Leave Mara alone during this turn. I say "Mara, look at this."',[]);
 assert.equal(quotation.compiled.allowed,true,'quoted names are not static recipient instructions');
});

test('question punctuation keeps a proposed restriction informational',()=>{
 const state=at('tower'),raw='Stay here? Inspect the lantern.';
 const {sources,compiled}=setup(state,raw,[[1,'observe','tower.lantern']]);
 assert.equal(sources[0].guard,'question');
 assert.equal(compiled.allowed,true,compiled.reason);
 assert.deepEqual(compiled.rules,[]);
});

test('an explicit turn-wide refusal binds even when its scope precedes the verb',()=>{
 const state=at('bridge');
 for(const first of ['Do not attack Gorren during this turn.',
   'For this whole turn, do not attack Gorren.', 'Throughout the entire request, do not attack Gorren.']){
  const {compiled}=setup(state,first+' Inspect the hoist. Attack Gorren.',
   [[1,'observe','bridge.hoist'],[2,'attack','bridge.ogre']]);
  assert.equal(compiled.allowed,false,first);
  assert.match(compiled.reason,/conflict|refus/i,first);
 }
});

test('a same-source untouched modifier permits looking without authorizing physical use',()=>{
 const state=at('tower');
 const seen=setup(state,'Observe the lantern while leaving the lantern untouched.',[[0,'observe','tower.lantern']]);
 assert.equal(seen.compiled.allowed,true,seen.compiled.reason);
 const changed=setup(state,'Light the lantern while leaving the lantern untouched.',[[0,'light','tower.lantern']]);
 assert.equal(changed.compiled.allowed,false);
});
