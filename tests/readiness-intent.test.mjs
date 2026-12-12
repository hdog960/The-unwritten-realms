import test from 'node:test';
import assert from 'node:assert/strict';
import {createSourceClauses,families,validateSourcePlan,splitKnownCommands} from '../action-sources.js';
import {resolveActionReference} from '../action-references.js';
import {naturalActionPlan,interactionContext} from '../action-runtime.js';
import {newGame,applyAction} from '../game.js';

const sourceContext=sourceText=>({sourceText,sourceClauses:createSourceClauses(sourceText)});
const plan=(context,steps)=>({version:2,mode:'attempt',clauses:Object.fromEntries(context.sourceClauses.map(source=>[source.id,'attempt'])),steps});
const perception={capability:'observe',target:'valley.reeds'};
const preparation={capability:'ready',target:'self'};
const valley=()=>applyAction(newGame(),'Follow the bell').state;

test('defensive preparation is a self action family rather than an attack or object operation',()=>{
  for(const raw of ['I brace for a fight','I brace myself','I prepare to defend myself','I ready myself for combat',
    'I raise my guard','I keep my guard up','I adopt a defensive stance','I stay ready','I steady myself for an attack'])
    assert.deepEqual(families(raw),['ready'],raw);
  for(const raw of ['I lower my guard','I drop my guard','I stand down','I stop bracing','I relax'])
    assert.deepEqual(families(raw),['relax'],raw);
  for(const raw of ['I brace the door','I ready my sword','I prepare a meal','I guard the bridge','I raise the portcullis'])
    assert.notDeepEqual(families(raw),['ready'],raw);
});

test('preparation and perception have independent exact sources in either order',()=>{
  for(const raw of ['I brace for a fight and inspect the reeds','I raise my guard and inspect the reeds',
    'I inspect the reeds and brace for an attack','I inspect the reeds and stay ready',
    'Meanwhile, I inspect the reeds and brace myself']){
    const context=sourceContext(raw),sources=context.sourceClauses;
    assert.equal(sources.length,2,raw);
    assert.equal(splitKnownCommands(raw).length,2,raw);
    assert.equal(sources.map(source=>source.text).join(''),raw);
    assert.ok(sources.some(source=>source.families?.includes('ready')),raw);
    assert.ok(sources.some(source=>source.families?.includes('observe')),raw);
    const steps=sources.map(source=>({...source.families.includes('ready')?preparation:perception,source:source.id}));
    assert.equal(validateSourcePlan(context,plan(context,steps)).allowed,true,raw);
  }
});

test('a planner cannot omit preparation or substitute an attack for it',()=>{
  const context=sourceContext('I brace for a fight and inspect the reeds');
  const omitted=plan(context,[{...perception,source:context.sourceClauses.at(-1).id}]);
  assert.equal(validateSourcePlan(context,omitted).allowed,false);
  const substituted=plan(context,[{capability:'attack',target:'bridge.ogre',source:'s0'},{...perception,source:'s1'}]);
  assert.equal(validateSourcePlan(context,substituted).allowed,false);
});

test('readiness commands retain question, cancellation, promise and conditional protection',()=>{
  for(const [raw,guard] of [['Should I brace for a fight?','question'],['I do not brace for a fight','cancel'],
    ['I promise to brace for a fight','promise'],['If it attacks, I brace for a fight','conditional']]){
    const context=sourceContext(raw);
    assert.equal(context.sourceClauses.length,1,raw);
    assert.equal(context.sourceClauses[0].guard,guard,raw);
    assert.equal(validateSourcePlan(context,plan(context,[{...preparation,source:'s0'}])).allowed,false,raw);
    assert.equal(naturalActionPlan(valley(),raw,guard==='cancel'?'cancelled':guard),null,raw);
  }
});

test('a raised guard is bodily intent and does not become a carried possession or an attention target',()=>{
  const state=valley(),context=interactionContext(state);
  for(const raw of ['I raise my guard','I prepare to defend myself','I brace for whatever is there'])
    assert.equal(resolveActionReference(context,raw,{capability:'ready'}).status,'none',raw);
  assert.equal(resolveActionReference(context,'I lower my guard',{capability:'relax'}).status,'none');
  assert.equal(resolveActionReference(context,'Inspect my guard',{capability:'observe',namedTargets:true}).status,'missing');
});

test('self readiness cannot silently perform explicitly requested equipment preparation',()=>{
  const context=interactionContext(valley());
  // Owned authored weapons now have their own ready operation; that does not
  // make self readiness an equipment action or authorize other gear methods.
  assert.equal(resolveActionReference(context,'I ready my sword',{capability:'ready'}).target,'inventory.rusty_sword');
  for(const raw of ['I ready my plasma rifle','I draw a bow','I raise my shield',
    'I brace with my sword drawn','I prepare to fight using my bow','I prepare for combat using an enchanted shield',
    'I prepare for combat using enchanted armor']){
    const reference=resolveActionReference(context,raw,{capability:'ready'});
    assert.equal(reference.status,'unavailable',raw);
    assert.match(reference.reason,/equip|weapon|item/i,raw);
    assert.equal(naturalActionPlan(valley(),raw,'action'),null,raw);
  }
  assert.equal(resolveActionReference(context,'I brace without drawing my sword',{capability:'ready'}).status,'none');
  assert.equal(resolveActionReference(context,'I prepare for a fight with courage',{capability:'ready'}).status,'none');
});

test('ordinary preparation plus inspection takes the fast path without losing either action',()=>{
  const state=valley();
  for(const raw of ['I brace for a fight and inspect the reeds','I raise my guard and inspect the reeds',
    'I ready myself for combat and inspect the reeds'])
    assert.deepEqual(naturalActionPlan(state,raw,'action')?.steps,[preparation,perception],raw);
  assert.deepEqual(naturalActionPlan(state,'I inspect the reeds and brace myself','action')?.steps,[perception,preparation]);
  assert.deepEqual(naturalActionPlan(state,'I lower my guard','action')?.steps,[{capability:'relax',target:'self'}]);
  assert.deepEqual(naturalActionPlan(state,'I stand down','action')?.steps,[{capability:'relax',target:'self'}]);
});

test('unrecognized positive additions are not discarded by the readiness fast path',()=>{
  for(const raw of ['I brace for a fight and sing a hymn','I ready myself and summon a shield',
    'I brace the door and inspect the reeds','I prepare for battle with my magic powers'])
    assert.equal(naturalActionPlan(valley(),raw,'action'),null,raw);
});

test('interaction context exposes the recorded readiness state',()=>{
  const state=valley();
  assert.equal(interactionContext(state).combatReady,false);
  state.flags.combatReady=true;
  assert.equal(interactionContext(state).combatReady,true);
});
