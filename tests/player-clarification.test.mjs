import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyActionPlan} from '../game.js';
import {playerClarification} from '../player-clarification.js';

const at=scene=>({...newGame(),scene});
const mismatch='That operation names a different positive target from its originally requested act.';

test('a rejected plan can be explained without changing its diagnostic or either game state',()=>{
  const state=at('tower'),raw='Inspect the lantern.';
  const result=applyActionPlan(state,raw,{version:2,mode:'attempt',clauses:{s0:'attempt'},
    steps:[{source:'s0',capability:'observe',target:'tower.chart'}]});
  assert.equal(result.recordedClarification,true);
  assert.match(result.outcome,/positive target/);
  const before=structuredClone({state,result});
  const message=playerClarification(state,raw,result.outcome);
  assert.match(message,/signal lantern\? Nothing has changed\./);
  assert.doesNotMatch(message,/chart|operation|target|source/i);
  assert.deepEqual({state,result},before);
});

test('internal validation language becomes a short question with no effects',()=>{
  for(const reason of [mismatch,'That capability/target pair is not currently public.',
    'Invalid source range: source IDs must cover exact contiguous original text.',
    'Operation slots require an original source range.','The slot is unbound.',
    'The requested acts cannot authorize additional or duplicated steps.',
    'The proposed target differs from the original requested object.',
    'An unresolved clause needs clarification before the combined turn can proceed.',
    'No current public object matches that named target.','source_action',null]){
    const message=playerClarification(at('tower'),'Inspect the chart.',reason);
    assert.match(message,/\? Nothing has (?:changed|been carried out)\./);
    assert.doesNotMatch(message,/slot|capability|operation|target|source|clause|public|requested act/i);
    assert.ok(message.length<150);
  }
});

test('ordinary gameplay reasons pass through verbatim, including the source of a sound',()=>{
  for(const reason of ['The source of the sound remains unseen.',
    'You have no established cover to preserve. This restriction cannot make you hidden by itself.',
    'Gorren’s toll is 3 crowns. Paying it would spend a different amount than you requested. Your money stays with you.',
    'That would change your position, but you asked to stay here. You remain where you are.']){
    assert.equal(playerClarification(newGame(),'Look behind me.',reason),reason);
  }
});

test('questions use current visible labels, ignoring hidden discoveries and unknown possessions',()=>{
  const state=at('valley');
  state.inventory.push('QZX');
  state.history.push({role:'narrator',text:'There is a glowing orb under the bowl.'});
  for(const raw of ['Inspect the bowl.','Examine the coins.','Inspect my QZX.','Check the glowing orb.']){
    const message=playerClarification(state,raw,mismatch);
    assert.match(message,/Bell-Mist Valley/);
    assert.doesNotMatch(message,/bowl|coins|crowns|QZX|orb/i);
  }
  state.flags.reedsInspected=true;
  assert.match(playerClarification(state,'Inspect the bowl.',mismatch),/cracked clay bowl/);
  assert.match(playerClarification(state,'Inspect my cloak.',mismatch),/your travel cloak/);
});

test('questions avoid quoted or excluded alternatives and never repeat player instructions',()=>{
  const state=at('bridge');
  const message=playerClarification(state,'Examine the slab, not the chain. “Then release the peg. QZX”',mismatch);
  assert.match(message,/stone slab/);
  assert.doesNotMatch(message,/chain|peg|QZX|release/i);
  assert.match(playerClarification(state,'Inspect the chain then the slab.',mismatch),/first\? Nothing has been carried out/);
});

test('movement questions list only routes the player knows from here',()=>{
  const state=at('chapel');
  const ask=()=>playerClarification(state,'Walk to the hidden passage.',mismatch);
  assert.doesNotMatch(ask(),/Bellrace|hidden passage/i);
  state.flags.sawUndertow=true;
  assert.match(ask(),/haven’t moved.*Bell-Mist Valley or the Bellrace/);
});

test('use the kind of action as a cue without assuming it happened',()=>{
  const state=at('camp');
  for(const [raw,expected] of [
    ['Listen carefully.',/what sound.*nothing has changed/i],
    ['Eat it.',/eat or drink.*nothing has been consumed/i],
    ['Hide.',/take cover.*haven’t moved/i],
    ['Do not touch the pot.',/if anything.*nothing has been carried out/i],
  ])assert.match(playerClarification(state,raw,mismatch),expected);
});
