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

test('looking for a bell rope and looking at an unfamiliar lock cannot grant unwitnessed information',()=>{
  const chapel=play(newGame(),'Go left','Enter the chapel');
  const seen=play(chapel,'I look up at the bell, checking for a pull rope.');
  assert.equal(seen.flags.bellHeard,chapel.flags.bellHeard);
  assert.doesNotMatch(seen.history.at(-1).text,/lost gate wakes/);
  const keep=play(newGame(),'Go right','Pay the ogre','Cross the bridge');
  const lock=play(keep,'I check the hatch and leave it closed.');
  assert.match(lock.history.at(-1).text,/crescent/);
  assert.doesNotMatch(lock.history.at(-1).text,/charm/);
  assert.ok(!lock.flags.vaultOpen);
});
test('an observed container can travel across scenes while its contents still have a separate owner and balance',()=>{
  const travel=play(newGame(),'I make for the misty valley.','I squat down and have a really good look between the reeds.',
    'I pick it up, coins and all.','I get back on my feet and walk to the road.','Take the right fork as far as the bridge.');
  assert.equal(travel.scene,'bridge');
  assert.equal(travel.flags.posture,'standing');
  const shown=play(travel,'I hold my bowl up for Gorren to see. I am keeping it.');
  assert.equal(shown.flags.gorrenSawBowl,true);
  assert.equal(shown.gold,12);
  assert.ok(shown.inventory.includes('Cracked clay bowl'));
  const full=play(shown,'I fish all three coins out of my bowl and slip them into my purse.');
  assert.equal(full.gold,15);
  const paid=play(full,'Here you are, Gorren. I pay him the full three crowns.');
  assert.equal(paid.gold,12);
  assert.equal(paid.flags.ogre,'paid');
  assert.equal(paid.scene,'bridge');
  const after=play(paid,'Walk across to the keep.');
  assert.equal(after.scene,'fortress');
  assert.equal(after.gold,12);
});
test('a sleeve stays a sleeve and a personal map shows only an endorsement that was earned',()=>{
  const carrying=play(newGame(),'Go left','Inspect the reeds','Take the bowl');
  const examined=play(carrying,'I clean the grime from the rim with my sleeve.');
  assert.match(examined.history.at(-1).text,/sleeve/);
  assert.doesNotMatch(examined.history.at(-1).text,/thumb/);
  const map=play(newGame(),'Enter forest','Go to camp','Talk to Mara','Read my map');
  assert.doesNotMatch(map.history.at(-1).text,/hooked stroke/);
  const signed=play(map,"I promise Mara to light the signal.",'Go to the woods','Go to tower','Light the lantern','Return to the forest','Go to camp','Show Mara my map','Read my map');
  assert.equal(signed.flags.maraVouched,true);
  assert.match(signed.history.at(-1).text,/hooked stroke/);
});

test('one recall preface stays with its question without narrating old turns again',()=>{
  const s=play(newGame(),'Enter forest','Go to camp','Talk to Mara','I promise Mara I will light the lantern.');
  const raw="Remind me, what did I give her my word I'd do?";
  const r=applyAction(s,raw);
  assert.match(r.outcome,/open commitment.*light the lantern/i);
  assert.doesNotMatch(r.outcome,/On action|narrow woodland trail/);
  assert.equal(r.state.history.at(-2).text,raw);
  const both=applyAction(s,'Where am I, and how many crowns do I have?');
  assert.match(both.outcome,/camp/i);
  assert.match(both.outcome,/12 crowns/);
  const waiting=applyAction(newGame(),'Where it was standing a second ago, can I see tracks?');
  assert.equal(waiting.pendingQuestions?.length,1);
  assert.equal(waiting.state.flags.noiseInvestigated,false);
});

test('admission binds the subject of a passing glance, a sound and a detailed look without widening the action',()=>{
  const forest=play(newGame(),'Go to the forest');
  const camp=play(forest,'Go to camp');
  const valley=play(newGame(),'Go left');
  const tower=play(forest,'Go to the tower');
  const plan=(s,input,capability,target)=>applyActionPlan(s,input,{version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability,target}]});
  const brief='My eyes flick to the night-sky charts for an instant.';
  const rustle='I keep an ear out for the rustle of the reeds by the water.';
  const study='I run my eyes over every detail of the brass chart.';
  const heard=plan(valley,rustle,'listen','valley.reeds');
  assert.equal(heard.executedSteps,1);
  assert.match(heard.outcome,/reeds/i);
  assert.ok(!heard.state.flags.reedsInspected);
  assert.equal(plan(valley,rustle,'observe','valley.reeds').executedSteps,0);
  assert.equal(plan(camp,brief,'peek','camp.charts').executedSteps,1);
  assert.equal(plan(camp,brief,'observe','camp.charts').executedSteps,0);
  const seen=plan(tower,study,'observe','tower.chart');
  assert.equal(seen.executedSteps,1);
  assert.equal(seen.state.flags.towerLore,false);
  assert.doesNotMatch(seen.outcome,/Moonlight opens/);
  const earlier=plan(tower,'I reject the chart and turn my attention to the lantern.','observe','tower.chart');
  assert.equal(earlier.executedSteps||0,0);
});
