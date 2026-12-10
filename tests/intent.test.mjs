import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,loadGame,applyAction,prompts,visibleSceneDetails} from '../game.js';

const move=(s,text)=>applyAction(s,text).state;
const bridge=()=>move(newGame(),'Approach the bridge');
const camp=()=>move(move(newGame(),'Enter the forest'),'Follow the smoke');
const material=s=>({scene:s.scene,hp:s.hp,gold:s.gold,inventory:s.inventory,ogre:s.flags.ogre,ending:s.flags.ending});

for(const input of ['Can I shoot the chain?','Could I shoot the ogre?','What happens if I attack the ogre?','Should I pay the toll?','Is it possible to cross the bridge?','I ask the ogre if I can shoot the chain']) {
 test('a question does not commit its embedded action: '+input,()=>{
  const before=bridge();const r=applyAction(before,input);
  assert.deepEqual(material(r.state),material(before));
  assert.ok(r.outcome.length>30);
 });
}
for(const input of ['obseve the chain','I obeserve the chain','Look above the ogre','inspect the hoist']) {
 test('known bridge inspection is grounded: '+input,()=>{
  const before=bridge();const r=applyAction(before,input);
  assert.match(r.outcome,/chain/i);assert.match(r.outcome,/slab|hoist/i);
  assert.deepEqual(material(r.state),material(before));
 });
}
for(const input of ['I shoot the ogre','I fire an arrow at the ogre','I shoot the retaining peg']) {
 test('ranged action requires actual gear: '+input,()=>{
  const before=bridge();const r=applyAction(before,input);
  assert.deepEqual(material(r.state),material(before));
  assert.match(r.outcome,/bow|ranged weapon|arrow/i);
 });
}
for(const input of ["I don't attack the ogre; I inspect the chain",'Without attacking the ogre, examine the chain','If the ogre attacks, I shoot it','I tell the ogre "I will shoot the chain"']) {
 test('negated, conditional and reported actions are not attacks: '+input,()=>{
  const before=bridge();const r=applyAction(before,input);
  assert.deepEqual(material(r.state),material(before));
 });
}
test('questions about prior payments never charge again',()=>{
 const before=move(bridge(),'Pay the ogre three crowns');
 const r=applyAction(before,'Did I pay the ogre three crowns?');
 assert.equal(r.state.gold,9);assert.equal(r.state.flags.ogre,'paid');
 assert.match(r.outcome,/paid|pay|crowns/i);
});
test('starting suggestions do not offer unavailable ranged attacks',()=>{
 assert.ok(!prompts(bridge()).some(x=>/shoot|fire.*arrow/i.test(x)));
});
test('the bridge chain remains visible after a peaceful passage and reload',()=>{
 let state=move(bridge(),'Pay the ogre three crowns');
 state=move(state,'Return to the road');state=move(state,'Approach the bridge');
 state=loadGame(JSON.stringify(state));
 assert.match(visibleSceneDetails(state),/chain/i);
 const r=applyAction(state,'Examine the chain');assert.match(r.outcome,/chain/i);
 assert.equal(r.state.flags.ogre,'paid');
});
test('an ordinary arrow does not cut the sound iron chain',()=>{
 const state=bridge();state.inventory.push('Hunting bow','Arrow');
 const r=applyAction(state,'Shoot the chain');
 assert.equal(r.state.flags.ogre,'guarding');
 assert.match(r.outcome,/iron|links|peg/i);
});
test('promises are retrievable after display history rolls over and save reloads',()=>{
 let state=move(camp(),'I promise Mara I will return her map');
 for(let i=0;i<80;i++) state=move(state,'Look around');
 assert.equal(state.history.length,60);
 assert.ok(!state.history.some(x=>/promise Mara/.test(x.text)));
 state=loadGame(JSON.stringify(state));
 const r=applyAction(state,'What did I promise Mara?');
 assert.match(r.outcome,/return her map/i);
 assert.match(r.outcome,/promise|commitment/i);
});
test('a false report to Mara is testimony, not an ogre kill',()=>{
 const before=camp();const r=applyAction(before,'I tell Mara I killed the ogre');
 assert.equal(r.state.flags.ogre,'guarding');
 assert.match(r.outcome,/claim|tell|report|word/i);
});
test('unsupported plans do not invent durable physical changes',()=>{
 const before=newGame();const r=applyAction(before,'I paint a dragon on the clouds');
 assert.equal(r.freeform,true);assert.deepEqual(material(r.state),material(before));
 assert.doesNotMatch(r.outcome,/mark remains|you paint|you draw|you mark/i);
});
for(const input of ['I ask the ogre to shoot the peg','I ask the ogre to cross the bridge','I ask the ogre about paying the toll','I ask how to pay the toll']){
 test('dialogue about an action does not execute it: '+input,()=>{
  let state=bridge();state.inventory.push('Hunting bow','Arrow');state=move(state,'Inspect the hoist');state=move(state,'Warn the ogre about the slab');
  const r=applyAction(state,input);assert.deepEqual(material(r.state),material(state));assert.equal(r.state.flags.bridgeSlab,'suspended');
 });
}
for(const input of ['I pay the ogre and cross to the keep','I attack the ogre and take the slab','I am not going to attack the ogre']){
 test('compound or indirectly negated intent cannot silently commit one action: '+input,()=>{
  const state=bridge();assert.deepEqual(material(applyAction(state,input).state),material(state));
 });
}
