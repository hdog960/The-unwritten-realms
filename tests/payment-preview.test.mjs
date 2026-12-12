import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';

const atBridge=gold=>{const state=applyAction(newGame(),'Approach the bridge').state;state.gold=gold;return state;};
const physical=state=>Object.fromEntries(['scene','hp','gold','inventory','flags','visited'].map(key=>[key,state[key]]));

test('payment questions explain the actual cost and remaining money without paying',()=>{
  for(const input of ['Could I pay his toll and keep the rest of my coins?',
    'How many crowns would I have left after paying the toll?',
    'Can I afford the toll?']){
    const state=atBridge(12),result=applyAction(state,input);
    assert.match(result.outcome,/9 crowns/,'The requested remaining balance must be answered explicitly');
    assert.match(result.outcome,/three.crown|three crowns|3 crowns/);
    assert.deepEqual(physical(result.state),physical(state));
    assert.equal(result.state.turn,state.turn+1);
    assert.equal(result.state.history.at(-2).text,input);
    assert.ok(loadGame(result.state));
  }
});

test('payment previews calculate from current funds and never imply a negative balance',()=>{
  for(const [balance,remaining] of [[3,0],[8,5],[27,24]]){
    const state=atBridge(balance),result=applyAction(state,'What would paying the toll leave me with?');
    assert.ok(result.outcome.includes(remaining+' crowns'));
    assert.deepEqual(physical(result.state),physical(state));
  }
  const poor=atBridge(2),result=applyAction(poor,'Could I pay the toll?');
  assert.match(result.outcome,/1 crown short|need 1 more crown/);
  assert.doesNotMatch(result.outcome,/-1 crowns|remaining -/);
  assert.deepEqual(physical(result.state),physical(poor));
});

test('already settled passage is not quoted or charged as a second unpaid toll',()=>{
  const paid=applyAction(atBridge(12),'Pay the ogre three crowns').state;
  const result=applyAction(paid,'Could I pay his toll and keep the rest of my coins?');
  assert.match(result.outcome,/already paid|no further money/);
  assert.doesNotMatch(result.outcome,/6 crowns/);
  assert.deepEqual(physical(result.state),physical(paid));
});
