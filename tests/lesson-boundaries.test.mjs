import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyActionPlan,applyAction,loadGame} from '../game.js';
import {validateActionRequest} from '../action-contracts.js';

function play(state,...inputs){
  return inputs.reduce((s,input)=>{
    const copy=structuredClone(s),result=applyAction(s,input);
    assert.deepEqual(s,copy);
    assert.ok(!result.freeform,input);
    assert.equal(result.state.history.at(-2).text,input);
    assert.equal(result.state.turn,s.turn+1);
    const loaded=loadGame(JSON.stringify(result.state));
    assert.deepEqual(loaded,result.state);
    return loaded;
  },state);
}

test('the recorded two-step model proposal cannot collect the pile when one coin was requested',()=>{
  const s=play(newGame(),'Go left','Inspect the reeds');
  const raw="I'll pocket a single coin. The others stay put.";
  const plan={version:2,mode:'attempt',clauses:{s0:'attempt',s1:'attempt'},steps:[
    {source:'s0',capability:'take',target:'valley.coins'},
    {source:'s1',capability:'observe',target:'valley.coins'}
  ]};
  const preview=applyActionPlan(s,raw,plan);
  assert.equal(preview.executedSteps,0);
  assert.equal(preview.state.gold,s.gold);
  assert.equal(preview.state.flags.crownsTaken,s.flags.crownsTaken);
  const single=play(s,raw);
  assert.equal(single.gold,s.gold+1);
  assert.equal(single.flags.crownsTaken,1);
  assert.match(single.history.at(-1).text,/two old crowns/i);
  const rest=play(single,'Take the remaining coins');
  assert.equal(rest.gold,15);
});

test('neither the search binding nor a whole-pile binding can widen limited quantities',()=>{
  const state=play(newGame(),'Go left','Inspect the reeds');
  for(const [capability,target] of [['take','valley.coins'],['search','valley.reeds']]){
    for(const raw of ['I want only one small crown.','I gather a single old coin.','Two of these golden crowns.','I grab just one.','Pocket a lone coin.']){
      const decision=validateActionRequest(state,raw,{mode:'attempt',steps:[{capability,target}]});
      assert.equal(decision.allowed,false,raw);
    }
  }
});
test('conditional movement, attention from afar, and a request to stay put keep the party on the road',()=>{
  for(const raw of ['If I took the left trail, where would that get me?', 'Where does the right path go?',
    "I'd like a closer look at the old bridge in the distance, but I'm staying at the fork."]){
    const s=play(newGame(),raw);
    assert.equal(s.scene,'crossroads');
    assert.equal(s.gold,12);assert.equal(s.flags.noiseInvestigated,false);
  }
});

test('a concrete promise in ordinary words still requires a witnessed change before anyone will vouch',()=>{
  const s=play(newGame(),'Enter forest','Go to camp','Talk to Mara',"I give Mara my word I'll light the signal for her.");
  assert.equal(s.memory.commitments.at(-1).status,'open');
  const report=play(s,'I tell Mara the lantern already flashed.');
  assert.equal(report.memory.commitments.at(-1).status,'open');
  assert.ok(!report.flags.maraVouched);
  const lit=play(s,'Go back to the woods','Go to tower','Time to keep my word. I light the signal lantern.');
  assert.equal(lit.memory.commitments.at(-1).status,'fulfilled');
  const vouch=play(lit,'Return to the woods',"Back to Mara's camp.",'Mara, could you put your mark on my map for the crossing?');
  assert.equal(vouch.flags.maraVouched,true);
  assert.equal(vouch.inventory.filter(x=>x==='Charcoal star map').length,1);
});

test('a carried identity can change during an inspection, but a wish does not choose an ending',()=>{
  const s=play(newGame(),'Go left','Enter the chapel',"I'll slip that silver charm into my pack and give it a closer look.");
  assert.deepEqual(s.inventory.filter(x=>x==='Silver moon charm'),['Silver moon charm']);
  assert.equal(s.flags.focusId,'inventory.silver_moon_charm');
  const v={...s,scene:'vault'};
  for(const raw of ['I want the power for myself.', 'I might claim it.', 'If I want the power, I will claim it.']){
    const r=applyAction(v,raw);
    assert.equal(r.state.flags.ending,null);assert.ok(!r.state.inventory.includes('Dark moon shard'));
  }
});

test('a direction without a successful operation does not open a route',()=>{
  const s=play(newGame(),'Enter forest','Take the branch','Go back to the road','Go left',
    'Probe the reeds with my branch','Enter the chapel','Probe the water with my branch','Enter the Bellrace');
  const stuck=play(s,'I try turning the wheel counterclockwise anyway.','Did the grate open?');
  assert.ok(!stuck.flags.sluiceOpen);
  assert.match(stuck.history.at(-1).text,/down/);
  const open=play(stuck,'All right, I turn the bronze wheel clockwise.','Did the grate open?');
  assert.equal(open.flags.sluiceOpen,true);
  assert.match(open.history.at(-1).text,/up/);
});
