import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyActionPlan,actionContext} from '../game.js';
import {sourceConstraints,createSourceClauses} from '../action-sources.js';
import {compileTurnConstraints,validateTurnConstraints,planningRestrictionsFor} from '../action-contracts.js';
import {materialSnapshot} from '../world-memory.js';

const at=scene=>({...newGame(),scene});
const setup=(state,raw,triples)=>{
  const context=actionContext(state,raw),sources=context.sourceClauses;
  const plan={version:2,mode:'attempt',clauses:Object.fromEntries(sources.map(source=>[source.id,source.guard||'attempt'])),
    steps:triples.map(([index,capability,target])=>({source:'s'+index,capability,target}))};
  return {context,sources,plan,compiled:compileTurnConstraints(state,raw,sources,plan)};
};
const execute=(state,raw,triples)=>{
  const task=setup(state,raw,triples);return {...task,result:applyActionPlan(state,raw,task.plan)};
};

test('complete perceptual and no-contact adjuncts have a constraint disposition, never a second action or speech',()=>{
  for(const raw of ['Keep my hands off the reeds.','Keeping our fingers off the lantern.',
    'Listening only, with my eyes closed.','No close examination and no reaching in.',
    'Without moving off this spot.','I leave the lantern unlit.']){
    assert.equal(sourceConstraints(raw).complete,true,raw);
    assert.equal(createSourceClauses(raw)[0].guard,'constraint',raw);
  }
});

test('hands-off pronouns bind to the explicit same-source object and do not block visual discovery',()=>{
  for(const [scene,raw,target] of [
    ['valley','I examine the reeds carefully, keeping my hands off them.','valley.reeds'],
    ['tower','I inspect the signal lantern, keeping my fingers off it.','tower.lantern'],
    ['chapel','I inspect the open silver reliquary, keeping my hands off it.','chapel.reliquary']
  ]){
    const state=at(scene),{compiled,result}=execute(state,raw,[[0,'observe',target]]);
    assert.equal(compiled.allowed,true,raw+' '+compiled.reason);
    assert.equal(result.executedSteps,1,raw+' '+result.outcome);
    assert.equal(result.state.gold,state.gold);assert.deepEqual(result.state.inventory,state.inventory);
    assert.ok(compiled.rules.some(rule=>rule.type==='excludeTarget'&&rule.targetIds.includes(target)),raw);
  }
});

test('hands-off restrictions bind actual source objects before considering a proposed operation',()=>{
  const state=at('tower'),raw='I assess the brass star chart. I keep my fingers off it.';
  const {compiled,context}=setup(state,raw,[[0,'observe','tower.chart']]);
  assert.equal(compiled.allowed,true,compiled.reason);
  assert.deepEqual(compiled.rules[0].targetIds,['tower.chart']);
  const planning=planningRestrictionsFor(context).find(item=>item.source==='s0');
  assert.ok(planning.restrictions.some(rule=>rule.doNotTouch?.includes('tower.chart')));
  assert.equal(planning.forbidden.some(step=>step.capability==='light'&&step.target==='tower.lantern'),false,
    'A different object must not become the antecedent because it supports a physical operation.');
});

test('same-source no-contact restrictions reject real search and collection instead of narrowing themselves to the proposed target',()=>{
  const state=at('valley'),raw='I assess the reeds, keeping my hands off them.';
  const {compiled,context}=setup(state,raw,[[0,'search','valley.reeds']]);
  assert.equal(compiled.allowed,false);assert.match(compiled.reason,/touch|physically/i);
  const planning=planningRestrictionsFor(context).find(item=>item.source==='s0');
  assert.ok(planning.forbidden.some(step=>step.capability==='search'&&step.target==='valley.reeds'));
  assert.equal(planning.forbidden.some(step=>step.capability==='observe'&&step.target==='valley.reeds'),false);
});

test('unknown or unresolved restriction antecedents cannot borrow another mentioned object or saved focus',()=>{
  const state=at('tower');state.flags.focusId='tower.lantern';
  for(const raw of ['I inspect a mysterious box beside the lantern, keeping my hands off it.',
    'Keep my hands off it. Inspect the lantern.',
    'I inspect the lantern. Keep my fingers off the invisible bowl.']){
    const sources=actionContext(state,raw).sourceClauses;
    const index=sources.findIndex(source=>!source.guard);
    const {compiled}=setup(state,raw,[[index,'observe','tower.lantern']]);
    assert.equal(compiled.allowed,false,raw);assert.match(compiled.reason,/not uniquely established|not established/i,raw);
  }
  const shadowed='Inspect the lantern. Inspect a mysterious box, keeping my hands off it.';
  assert.equal(setup(state,shadowed,[[0,'observe','tower.lantern'],[1,'observe','tower.lantern']]).compiled.allowed,false,
    'An unresolved current object must not fall back to an older known object.');
});

test('a trailing hearing-only adjunct belongs to the primary listening source and is not delivered as speech',()=>{
  const state=newGame(),raw='I cup a hand to my ear and concentrate on the sound behind me; listening only, with my eyes closed.';
  const {sources,compiled,context,result}=execute(state,raw,[[0,'listen','crossroads.noise']]);
  assert.deepEqual(sources.map(source=>source.guard),[null,'constraint']);
  assert.equal(compiled.allowed,true,compiled.reason);
  assert.equal(result.executedSteps,1);assert.equal(result.state.flags.noiseInvestigated,false);
  assert.doesNotMatch(result.outcome,/words have not been delivered|person you addressed|remaining parts/i);
  const planning=planningRestrictionsFor(context).find(item=>item.source==='s0');
  for(const capability of ['observe','peek','read'])
    assert.ok(planning.forbidden.some(step=>step.capability===capability)||!context.capabilities.some(item=>item.id===capability),capability);
  const wrong={source:'s0',capability:'observe',target:'crossroads.noise'};
  assert.equal(validateTurnConstraints(state,state,wrong,compiled).allowed,false);
});

test('hearing-only and closed-eye restrictions prevent visual methods across objects and reject added physical activity',()=>{
  for(const [scene,target,name] of [['crossroads','crossroads.noise','the noise'],['valley','valley.bell','the bell'],['tower','tower.chart','the chart']]){
    const state=at(scene),raw='I concentrate on '+name+'; listening only, with my eyes closed.';
    assert.equal(setup(state,raw,[[0,'listen',target]]).compiled.allowed,true,raw);
    for(const capability of ['observe','peek','read'])
      assert.equal(setup(state,raw,[[0,capability,target]]).compiled.allowed,false,raw+' '+capability);
  }
  assert.equal(setup(at('valley'),'I concentrate on the reeds; listening only.',[[0,'search','valley.reeds']]).compiled.allowed,false);
  const inline=setup(at('valley'),'Listen to the bell with my eyes closed.',[[0,'listen','valley.bell']]);
  assert.ok(inline.compiled.rules.some(rule=>rule.type==='forbidAction'&&rule.capabilities.includes('observe')));
});

test('no close examination and no reaching preserve a primary peek while blocking discovery or handling',()=>{
  const state=at('valley'),raw='I just peek toward the growth from where I am. No close examination and no reaching in.';
  const {sources,compiled,context,result}=execute(state,raw,[[0,'peek','valley.reeds']]);
  assert.deepEqual(sources.map(source=>source.guard),[null,'constraint']);
  assert.equal(compiled.allowed,true,compiled.reason);
  assert.equal(result.executedSteps,1);assert.equal(result.state.flags.reedsInspected,false);assert.equal(result.state.gold,12);
  assert.doesNotMatch(result.outcome,/words have not been delivered|person you addressed|remaining parts/i);
  for(const capability of ['observe','read','search'])
    assert.equal(setup(state,raw,[[0,capability,'valley.reeds']]).compiled.allowed,false,capability);
  const planning=planningRestrictionsFor(context).find(item=>item.source==='s0');
  assert.ok(planning.forbidden.some(step=>step.capability==='observe'&&step.target==='valley.reeds'));
  assert.ok(planning.forbidden.some(step=>step.capability==='search'&&step.target==='valley.reeds'));
  assert.equal(planning.forbidden.some(step=>step.capability==='peek'&&step.target==='valley.reeds'),false);
  assert.equal(validateTurnConstraints(state,state,{source:'s0',capability:'search',target:'valley.reeds'},compiled).allowed,false);
  assert.equal(setup(newGame(),'Walk to the valley. No reaching in.',[[0,'move','route.valley']]).compiled.allowed,true,
    'A no-reaching restriction is not a stationary-location restriction.');
});

test('a stationary spot restriction is location preservation, not an unknown object called off this spot',()=>{
  const state=at('tower'),raw='Without moving off this spot, I face the signal lantern for a better look; I leave it unlit.';
  const {sources,compiled,context,result}=execute(state,raw,[[0,'observe','tower.lantern']]);
  assert.deepEqual(sources.map(source=>source.guard),[null,'constraint']);
  assert.equal(compiled.allowed,true,compiled.reason);assert.equal(result.executedSteps,1,result.outcome);
  assert.equal(!!result.state.flags.towerSignal,false);assert.equal(result.state.scene,'tower');
  assert.ok(compiled.rules.some(rule=>rule.type==='location'&&rule.stationary));
  assert.ok(compiled.rules.some(rule=>rule.type==='forbidAction'&&rule.capabilities.includes('light')&&rule.targetIds.includes('tower.lantern')));
  const planning=planningRestrictionsFor(context).find(item=>item.source==='s0');
  assert.ok(planning.forbidden.some(step=>step.capability==='light'&&step.target==='tower.lantern'));
  assert.ok(planning.forbidden.some(step=>step.capability==='move'));
  const moved=structuredClone(state);moved.scene='forest';
  assert.equal(validateTurnConstraints(state,moved,{source:'s0',capability:'observe',target:'tower.lantern'},compiled).allowed,false);
});

test('leaving an object unlit forbids lighting it without changing an already burning state',()=>{
  for(const lit of [false,true]){
    const state=at('tower');state.flags.towerSignal=lit;
    const raw='I examine the signal lantern. I leave it unlit.';
    const {compiled,result}=execute(state,raw,[[0,'observe','tower.lantern']]);
    assert.equal(compiled.allowed,true,compiled.reason);assert.equal(result.executedSteps,1);
    assert.equal(result.state.flags.towerSignal,lit);
    assert.match(result.outcome,lit?/already burning/i:/unlit/i);
    assert.equal(validateTurnConstraints(state,state,{source:'s0',capability:'light',target:'tower.lantern'},compiled).allowed,false);
  }
});

test('unlit restrictions keep source-local and whole-turn scope without resolving an unknown object through light capability',()=>{
  const state=at('tower');
  const local='Inspect the lantern. Leave it unlit. Light the lantern.';
  assert.equal(setup(state,local,[[0,'observe','tower.lantern'],[2,'light','tower.lantern']]).compiled.allowed,true);
  const global='Inspect the lantern. Leave it unlit throughout this turn. Light the lantern.';
  assert.equal(setup(state,global,[[0,'observe','tower.lantern'],[2,'light','tower.lantern']]).compiled.allowed,false);
  const unknown='I inspect an unfamiliar lamp near the signal lantern. I leave it unlit.';
  assert.equal(setup(state,unknown,[[0,'observe','tower.lantern']]).compiled.allowed,false);
});

test('promises, questions, reports, deferred intentions and negated adjuncts do not introduce live restrictions',()=>{
  const state=at('tower'),entities=actionContext(state).entities;
  for(const raw of ['I promise to keep my hands off the lantern.',
    'Can I keep my hands off the lantern?',
    'I say "listening only, with my eyes closed."',
    'I report that I was keeping my fingers off the chart.',
    'If I return, I will leave the lantern unlit.',
    'I will keep my hands off the lantern tomorrow.',
    'I am not keeping my hands off the lantern.',
    'I promise to leave the lantern unlit.',
    'Can I leave the lantern unlit?',
    'I do not leave the lantern unlit.']){
    assert.deepEqual(sourceConstraints(raw,{entities}).constraints,[],raw);
    assert.notEqual(createSourceClauses(raw,{entities})[0].guard,'constraint',raw);
  }
});

test('explicit object movement remains no-contact and is not reinterpreted as player stationarity',()=>{
  const raw='Do not move the signal lantern. Observe the lantern.',state=at('tower');
  const {compiled}=setup(state,raw,[[1,'observe','tower.lantern']]);
  assert.equal(compiled.allowed,true,compiled.reason);
  assert.ok(compiled.rules.some(rule=>rule.type==='excludeTarget'));
  assert.equal(compiled.rules.some(rule=>rule.type==='location'),false);
  assert.deepEqual(materialSnapshot(state),materialSnapshot(at('tower')));
});
