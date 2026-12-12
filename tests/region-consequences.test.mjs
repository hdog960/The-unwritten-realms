import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,loadGame,needsActionInterpretation,actionContext,sceneKnowledge} from '../game.js';
import {buildActionPlanPrompt} from '../action-plan.js';
import {MAX_REQUEST,pledged} from '../campaign.js';
import {publicRegion} from '../world-bible.js';
const advance=(s,...a)=>a.reduce((state,t)=>{
  const result=applyAction(state,t);
  const saved=loadGame(JSON.stringify(result.state));
  assert.deepEqual(saved,result.state,t);
  return saved;
},s);
const start=(...a)=>advance(newGame(),...a);
const atCamp=()=>start('Enter the forest','Follow the smoke','Talk to Mara');
const valley=()=>start('Follow the bell','Inspect the reeds');
const proposal=(s,raw,capability,target)=>applyActionPlan(s,raw,{version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability,target}]});
test('old saves get no free favors, and a dispensed bowl has no second purse',()=>{
  const legacy=advance(valley(),'Take the coins');
  for(const flag of ['crownsTaken','maraVouched','ropeGiven','gorrenFavor','reedsInspected','reedsSearchPerformed'])delete legacy.flags[flag];
  const migrated=loadGame(legacy);
  assert.equal(migrated.flags.crownsTaken,3);
  assert.equal(migrated.flags.maraVouched,false);
  assert.equal(advance(migrated,'Search the reeds').gold,15);
  for(const changes of [{crownsTaken:4},{sawUndertow:true},{maraVouched:true},{ogre:'waived'},{sluiceOpen:true}]){
    const bad=newGame();Object.assign(bad.flags,changes);
    assert.equal(loadGame(bad),null);
  }
});
test('zero, partial, ambiguous and impossible quantities never become the default whole pile',()=>{
  const before=valley();
  for(const input of ['Take no coins','Take none of the coins','Take some coins','Take half the coins','Take four crowns','Leave the coins in the bowl','Take two but leave three coins']){
    for(const r of [applyAction(before,input),proposal(before,input,'take','valley.coins')]){
      assert.equal(r.state.gold,12,input);assert.equal(r.state.scene,'valley',input);
      assert.equal(r.state.flags.crownsTaken,0,input);
    }
  }
  const two=advance(before,'Take two coins but leave one');
  assert.equal(two.gold,14);
  assert.match(applyAction(two,'Inspect the bowl').outcome,/one old crown/);
  assert.equal(advance(two,'Take the rest of the coins','Search the reeds').gold,15);
  const one=advance(before,'I take a crown and leave the rest');
  assert.equal(one.gold,13);
  assert.equal(advance(one,'Take half the coins').gold,14);
});
test('a search with a no-collection condition can still find the bowl',()=>{
  for(const text of ['Search the reeds without taking anything','Search the reeds but leave the coins']){
    const s=start('Follow the bell'),next=advance(s,text);
    assert.equal(next.flags.reedsInspected,true);assert.equal(next.flags.reedsSearchPerformed,true);
    assert.equal(next.gold,12);assert.equal(next.scene,'valley');
    assert.equal(proposal(s,text,'search','valley.reeds').state.gold,12);
    assert.equal(advance(next,'Take the coins').gold,15);
  }
});
test('a regional compound uses the current pile, one history pair and a single event',()=>{
  const s=valley(),result=applyAction(s,'Take one crown and examine the bowl');
  assert.equal(result.steps.length,2);assert.equal(result.state.turn,s.turn+1);
  assert.equal(result.state.memory.events.length,s.memory.events.length+1);
  assert.equal(result.state.history.length,s.history.length+2);
  assert.equal(result.state.gold,13);assert.match(result.steps[1].outcome,/two old crowns/);
  assert.equal(needsActionInterpretation(result,{pcConnected:true}),false);
  const failed=applyAction(s,'Take one crown. Take three crowns. Inspect the bowl.');
  assert.equal(failed.state.gold,13);assert.match(failed.outcome,/stop there/);
  const rejected=applyAction(s,'Take one crown. Invent a teleporting chariot.');
  assert.equal(rejected.state.gold,12);assert.deepEqual(rejected.state.memory,s.memory);
});
test('the current unlocks a fourth approach to the keep with no hidden exits in prior packets',()=>{
  const s=start('Enter the forest','Collect a sturdy branch','Return to the road','Follow the bell');
  const chapel=advance(s,'Probe the water with my branch and enter the chapel','Take the relic');
  for(const packet of [publicRegion(chapel),sceneKnowledge(chapel),buildActionPlanPrompt('Look around',actionContext(chapel,'Look around'))])
    assert.doesNotMatch(JSON.stringify(packet),/bellrace|sluice|bronze wheel/i);
  assert.equal(advance(chapel,'Enter the Bellrace').scene,'chapel');
  const gate=advance(chapel,'Probe the water with my branch. Enter the Bellrace.');
  assert.equal(gate.scene,'sluice');
  const blocked=advance(gate,'Walk to the keep','Turn the wheel to the left');
  assert.equal(blocked.scene,'sluice');assert.equal(blocked.flags.sluiceJammed,true);
  const opened=advance(blocked,'Study the marks and turn the wheel clockwise','Climb to the keep');
  assert.equal(opened.scene,'fortress');assert.equal(opened.flags.sluiceOpen,true);
  assert.equal(opened.flags.ogre,'guarding');assert.ok(!opened.visited.includes('bridge'));
  const end=advance(opened,'Descend to the vault','Read the inscriptions','Restore the beacon');
  assert.equal(end.flags.ending,'restored');assert.match(end.history.at(-1).text,/Bellrace/);
});
test('changing a claim or an unlinked legacy status cannot earn Mara’s countersign',()=>{
  const plateau=advance(atCamp(),'Return to the forest','Follow the tracks to the tower','Light the signal lantern','Return to the forest','Follow the smoke');
  const after=advance(plateau,'I promise Mara to light the lantern');
  assert.equal(after.memory.commitments.at(-1).status,'open');
  after.memory.commitments.at(-1).status='fulfilled';
  assert.equal(advance(after,'Talk to Mara').flags.maraVouched,false);
  const s=advance(atCamp(),'I promise Mara to light the lantern','I tell Mara I lit the lantern','Talk to Mara');
  assert.equal(s.flags.maraVouched,false);assert.ok(pledged(s,'signal'));
  const broken=advance(s,'I withdraw my promise to Mara','Ask Mara for a rope');
  assert.ok(pledged(broken,'signal','broken'));assert.ok(!broken.inventory.includes('Hemp rope'));
  const forged=structuredClone(broken);
  forged.memory.events.find(e=>e.settlements).settlements[0].status='fulfilled';
  assert.equal(loadGame(forged),null);
});
test('using an object name, refusing a payment or reporting a story grants no proof',()=>{
  const pledgedTower=advance(atCamp(),'I promise Mara to light the signal lantern','Return to the forest','Follow the tracks to the tower');
  for(const text of ['Take the signal lantern','Touch the signal lantern','Light a candle','Signal Mara with my hands']){
    const state=advance(pledgedTower,text);
    assert.ok(!state.flags.towerSignal,text);assert.ok(pledged(state,'signal'));
  }
  const guard=start('Approach the bridge','I promise Gorren to pay the toll');
  for(const text of ['Pay nothing','Pay no toll','Tell Gorren I have no story','Tell Gorren that I cannot tell a story']){
    const state=advance(guard,text);
    assert.equal(state.gold,12,text);assert.ok(pledged(state,'toll'),text);
  }
  const waived=advance(guard,'Tell Gorren a story');
  assert.ok(pledged(waived,'toll','waived'));assert.equal(waived.gold,12);
  const vault=advance(guard,'Pay the toll','Cross toward the keep','Force the hatch','Descend to the vault');
  for(const text of ['Close my eyes','Close the hatch']){
    assert.equal(advance(vault,text).flags.ending,null);
    assert.equal(proposal(vault,text,'seal','vault.beacon').state.flags.ending,null);
  }
});
test('one oversized input, including a refusal at its end, cannot execute a truncated prefix',()=>{
  const state=start('Approach the bridge');
  const long='Pay the toll.'.padEnd(MAX_REQUEST,' ')+' Do not pay.';
  for(const result of [applyAction(state,long),proposal(state,long,'pay','bridge.ogre')]){
    assert.deepEqual(result.state,state);assert.equal(result.action,long);assert.equal(result.tooLong,true);
    assert.equal(needsActionInterpretation(result,{pcConnected:true}),false);
  }
  const accepted='I promise Gorren to remember '+('every stone '.repeat(42))+'on this bridge.';
  const saved=advance(state,accepted);
  assert.equal(saved.memory.commitments.at(-1).text,accepted);
});
test('sensory actions resolve in the actual scene even away from the water stair',()=>{
  for(const state of [start('Follow the bell'),atCamp(),start('Enter the forest')])
    assert.equal(advance(state,'Smell the air').scene,state.scene);
});
test('a toll conversation binds the recipient and time as well as the amount',()=>{
  const before=start('I approach the bridge and call out to whoever is there.','I promise to pay you later.');
  const question=applyAction(before,'What do I owe you?');
  assert.match(question.outcome,/three crowns.*word/i);
  assert.equal(question.state.gold,12);
  assert.ok(pledged(question.state,'toll'));
  for(const raw of ['I hand him three crowns.', 'Hand over three coins to Gorren', 'I give the ogre three crowns.', 'I hand the three coins to him.','I give him three crowns.']){
    const paid=advance(question.state,raw);
    assert.equal(paid.gold,9,raw);
    assert.ok(pledged(paid,'toll','fulfilled'),raw);
    assert.match(applyAction(paid,'How much do I owe Gorren?').outcome,/nothing.*already/i);
    assert.equal(advance(paid,raw).gold,9,raw);
  }
  for(const raw of ['I give Mara three crowns.','I pay her three coins.','I give him three crowns later.',
    'I give him three crowns, later.', 'I pay the toll tomorrow.', 'I give three crowns to Mara.', 'I give him two crowns.',
    'Hand him three crowns for the map.', 'I lend him three coins.','I give her three crowns.']){
    for(const result of [applyAction(before,raw),proposal(before,raw,'pay','bridge.ogre')]){
      assert.equal(result.state.gold,12,raw);
      assert.ok(pledged(result.state,'toll'),raw);
    }
  }
});
