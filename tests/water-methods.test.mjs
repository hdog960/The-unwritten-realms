import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {currentFrame} from '../current-investigation.js';
import {getSceneAffordances} from '../world-affordances.js';

const travel=(s,...commands)=>commands.reduce((state,text)=>loadGame(applyAction(state,text).state),s);
const bank=travel(newGame(),'Enter the forest','Take the branch','Return to the road','Follow the bell');
const chapel=travel(bank,'Sound the stream with my branch','Enter the chapel');

function probe(state,text,method){
  const r=applyAction(state,text);
  assert.equal(r.steps?.length,1,text);
  const [step]=r.steps;
  assert.equal(step.source,text);
  assert.equal(step.method,method);
  assert.equal(step.item,'inventory.sturdy_branch');
  const saved=loadGame(JSON.stringify(r.state));
  assert.equal(saved.scene,state.scene);
  assert.equal(saved.history.at(-2).text,text);
  if(step.succeeded)assert.equal(saved.memory.events.at(-1).action,text);
  assert.equal(saved.gold,state.gold);
  assert.deepEqual(saved.inventory,state.inventory);
  return {step,saved};
}

test('surface descriptions transfer to different ways of holding a branch',()=>{
  for(const text of ['I run the very tip of my branch over the top of the stream, just grazing the water.',
    'I trail the end of the stick in the shallows, barely breaking the surface.',
    'I skim the very top of the stream with this stick.',
    'I drag my pole along the surface, no deeper.']){
    const {step,saved}=probe(bank,text,'dip');
    assert.equal(step.succeeded,true);
    assert.match(step.outcome,/toward the chapel/);
    assert.doesNotMatch(step.outcome,/gravel|handspan|Bellrace/);
    assert.ok(!saved.flags.probeValley&&!saved.flags.probeReeds&&!saved.flags.sawUndertow);
  }
});

test('flow as a purpose neither supplies nor cancels an explicit sounding',()=>{
  for(const text of ['I plant the same branch in the flood waters beneath the altar as deep as I can to check the current.',
    'I sink my stick as far as it’ll go into the water near the pews to feel which way the water moves.',
    'I press the pole deep into the chapel water.']){
    const {step,saved}=probe(chapel,text,'sound');
    assert.equal(step.succeeded,true);
    assert.match(step.outcome,/two feet.*Bellrace/);
    assert.ok(saved.flags.probeChapel&&saved.flags.sawUndertow&&!saved.flags.sluiceOpen);
  }
  const {saved}=probe(chapel,'I dip my stick in the floodwater beside the altar to feel which way the current pulls.','dip');
  assert.ok(!saved.flags.probeChapel&&!saved.flags.sawUndertow);
});

test('a missing tool, mixed extent or conflicting site yields no discovery',()=>{
  const empty=travel(newGame(),'Follow the bell');
  const {step,saved}=probe(empty,'I push the same stick all the way down in the stream.','sound');
  assert.equal(step.succeeded,false);
  assert.ok(!saved.flags.probeValley);
  for(const text of ['I do not plant my branch deep into the water.',
    'I lower my branch deep into the water, barely touching the surface.',
    'I extend my stick as far as I can across the stream.',
    'I plant the branch deep.',
    'I press her stick deep into the water.',
    'I sink my branch deep into the floodwater by the pews.',
    'I plant my stick deep in the water if I see movement.',
    'I trail the very tip of my stick across the top of the stream and dive for the bottom.']){
    assert.equal(currentFrame(text,getSceneAffordances(bank).entities),null,text);
    const r=applyAction(bank,text);
    assert.ok(!r.state.flags.probeValley&&!r.state.flags.probeReeds,text);
    assert.deepEqual(r.state.inventory,bank.inventory);
  }
});
