import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,actionContext} from '../game.js';
import {actionPlanFormat,buildActionPlanPrompt,ACTION_PLAN_LIMITS} from '../action-plan.js';
import {AFFORDANCE_SCENES} from '../world-affordances.js';

const bridge=()=>applyAction(newGame(),'Approach the bridge').state;
function schemaFor(raw,state=bridge()){
  return JSON.parse(actionPlanFormat(actionContext(state,raw)).schema);
}
function decoderPairs(schema){
  const active=schema.oneOf?.find(variant=>variant.properties.mode.const==='attempt');
  return new Set((active?.properties.steps.items.oneOf||[]).flatMap(variant=>
    variant.properties.source.enum.flatMap(source=>variant.properties.capability.enum.flatMap(capability=>
      variant.properties.target.enum.map(target=>[source,capability,target].join('|'))))));
}

test('generation cannot cite refused speech or borrow another clause\'s action family',()=>{
  const pairs=decoderPairs(schemaFor('Do not pay him. Inspect the hoist. Listen to the ravine.'));
  assert.ok(pairs.size>0);
  assert.ok([...pairs].every(pair=>!pair.startsWith('s0|')));
  assert.ok(pairs.has('s1|observe|bridge.hoist'));
  assert.ok(pairs.has('s2|listen|bridge.ravine'));
  assert.ok(!pairs.has('s1|listen|bridge.ravine'));
  assert.ok(!pairs.has('s2|observe|bridge.hoist'));
  assert.ok([...pairs].every(pair=>!pair.includes('|pay|')&&!pair.includes('|attack|')));
});

test('explicit object exclusions constrain each source separately before generation',()=>{
  const pairs=decoderPairs(schemaFor('Inspect his club, leaving the chain alone. Inspect the chain, not his club.'));
  assert.ok(pairs.has('s0|observe|bridge.club'));
  assert.ok(!pairs.has('s0|observe|bridge.chain'));
  assert.ok(pairs.has('s1|observe|bridge.chain'));
  assert.ok(!pairs.has('s1|observe|bridge.club'));
});

test('quoted exclusions do not remove a separate positive target',()=>{
  const pairs=decoderPairs(schemaFor('I say "Leave the chain alone." Inspect the chain.'));
  assert.ok(pairs.has('s1|observe|bridge.chain'));
  assert.ok([...pairs].every(pair=>!pair.startsWith('s0|')));
});

test('only nonexecuting sources yield no executable decoder branch',()=>{
  for(const raw of ['What would happen if I released the peg?','Do not attack Gorren.','I promise to visit the chapel.']){
    const schema=schemaFor(raw);
    for(const variant of schema.oneOf||[schema]){
      assert.ok(!variant.properties.mode.enum?.includes('attempt'),raw);
      assert.notEqual(variant.properties.mode.const,'attempt',raw);
      assert.equal(variant.properties.steps.maxItems,0,raw);
    }
  }
});

test('nonexecuting generation modes respect the actual source options',()=>{
  for(const [raw,modes] of [
    ['I promise to visit the chapel.',['promise','clarify']],
    ['What would happen if I released the peg?',['question','clarify']],
    ['Do not attack Gorren.',['cancel','clarify']]
  ]){
    const schema=schemaFor(raw);
    assert.deepEqual([...new Set((schema.oneOf||[schema]).flatMap(variant=>variant.properties.mode.enum))],modes,raw);
  }
  const known=schemaFor('Inspect the chain.').oneOf.find(variant=>variant.properties.mode.enum);
  assert.deepEqual(known.properties.mode.enum,['clarify']);
});

test('the current source is last without duplicating it or removing canonical history',()=>{
  const state=applyAction(bridge(),'Inspect the chain').state;
  const raw='Check his club, leaving the chain alone.',context=actionContext(state,raw);
  const messages=buildActionPlanPrompt(raw,context),packet=JSON.parse(messages[1].content);
  assert.equal(Object.keys(packet).at(-1),'source_clauses');
  assert.equal(packet.source_clauses.map(([,text])=>text).join(''),raw);
  assert.ok(packet.recent_canonical.some(record=>record.action==='Inspect the chain'));
  assert.equal(packet.player_message,undefined);
  assert.equal(messages[0].content.includes(raw),false);
});

test('a single explicit command cannot generate extra steps, and oversized compound turns must clarify',()=>{
  const one=schemaFor('Inspect the chain.');
  assert.equal(one.oneOf[0].properties.steps.maxItems,1);
  const oversized=schemaFor('Inspect the chain. Inspect the hoist. Listen. Crouch. Stand.');
  assert.ok(!oversized.oneOf);
  assert.equal(oversized.properties.clauses.required.length,5);
  assert.equal(oversized.properties.steps.maxItems,0);
});

test('unfamiliar immediate wording retains public choices instead of being guessed by the decoder',()=>{
  const state=bridge(),raw='I assess my next opportunity.',context=actionContext(state,raw);
  assert.equal(context.sourceClauses[0].families,null);
  const pairs=decoderPairs(JSON.parse(actionPlanFormat(context).schema));
  const expected=new Set(context.capabilities.flatMap(capability=>capability.targetIds.map(target=>'s0|'+capability.id+'|'+target)));
  assert.deepEqual(pairs,expected);
  assert.ok(![...pairs].some(pair=>pair.includes('fortress.hatch')));
});

test('equivalent source choices remain compact and different families do not cross-multiply',()=>{
  for(const scene of AFFORDANCE_SCENES){
    const state=newGame();state.scene=scene;
    for(const raw of [
      'I assess this. I assess this. I assess this. I assess this. I assess this. I assess this. I assess this. I assess this.',
      'Inspect the surroundings. Listen. Crouch. Stand. Look around. Listen again. Lie down. Stand.'
    ]){
      const context=actionContext(state,raw),format=actionPlanFormat(context);
      assert.ok(format.schema.length<=ACTION_PLAN_LIMITS.maxSourceSchemaChars,scene);
      const pairs=decoderPairs(JSON.parse(format.schema));
      for(const pair of pairs){
        const [source,capability,target]=pair.split('|'),sourceClause=context.sourceClauses.find(item=>item.id===source);
        assert.ok(!sourceClause.families||sourceClause.families.includes(capability));
        assert.ok(context.capabilities.some(item=>item.id===capability&&item.targetIds.includes(target)));
      }
    }
  }
});
