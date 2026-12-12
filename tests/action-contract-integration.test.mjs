import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,describeActionPlan} from '../game.js';
import {buildActionPlanPrompt} from '../action-plan.js';
import {AFFORDANCE_SCENES} from '../world-affordances.js';

const plan=(capability,target)=>({mode:'attempt',steps:[{capability,target}]});
const bridge=()=>applyAction(newGame(),'Approach the bridge').state;
function keep(){let s=bridge();s=applyAction(s,'Pay the ogre three crowns').state;return applyAction(s,'Cross to the keep').state;}
function material(s){return {scene:s.scene,hp:s.hp,gold:s.gold,inventory:s.inventory,flags:s.flags};}

test('raw and model-interpreted payments both preserve a different stated amount',()=>{
 const state=bridge();
 for(const input of ['Pay the ogre one crown.','I offer Gorren two crowns.','Pay the ogre no more than two coins.']){
  for(const result of [applyAction(state,input),applyActionPlan(state,input,plan('pay','bridge.ogre'))]){
   assert.deepEqual(material(result.state),material(state),input);
   assert.doesNotMatch(result.outcome,/you toss three crowns|bridge is yours/i);
  }
 }
 const paid=applyAction(state,'Pay the ogre three crowns.');
 assert.equal(paid.state.gold,state.gold-3);
 assert.equal(paid.state.flags.ogre,'paid');
});

test('a different force instrument is not replaced by a sword in either route',()=>{
 const state=keep();state.inventory.push('Sturdy branch');
 const input='Force the hatch with my branch, keeping my sword sheathed.';
 for(const result of [applyAction(state,input),applyActionPlan(state,input,plan('force','fortress.hatch'))])
  assert.deepEqual(material(result.state),material(state));
});

test('a voice-only distraction is never silently replaced by throwing a stone',()=>{
 const state=bridge(),input='I distract Gorren by shouting, without throwing anything.';
 const result=applyActionPlan(state,input,plan('distract','bridge.ogre'));
 assert.deepEqual(material(result.state),material(state));
 assert.equal(result.executedSteps,0);
});

test('bare-handed and missing-blade attacks cannot create a sword strike',()=>{
 const state=bridge();
 for(const result of [applyAction(state,'Attack the ogre using my bare hands.'),applyActionPlan(state,'Attack the ogre using my bare hands.',plan('attack','bridge.ogre'))])
  assert.deepEqual(material(result.state),material(state));
 const unarmed=structuredClone(state);unarmed.inventory=unarmed.inventory.filter(x=>x!=='Rusty sword');
 const attempted=applyAction(unarmed,'Attack the ogre');
 assert.deepEqual(material(attempted.state),material(unarmed));
 assert.doesNotMatch(attempted.outcome,/blade flashing|strike grazes/);
});

test('requesting a sword shot cannot spend a real arrow as a substitute',()=>{
 const state=bridge();state.inventory.push('Hunting bow','Arrow');
 for(const result of [applyAction(state,'Shoot the ogre with my sword.'),applyActionPlan(state,'Shoot the ogre with my sword.',plan('shoot','bridge.ogre'))])
  assert.deepEqual(material(result.state),material(state));
});

test('the confirmation discloses the actual tool, charge and local result',()=>{
 const text=describeActionPlan(keep(),plan('force','fortress.hatch'));
 assert.match(text,/sword hilt/i);assert.match(text,/3 health/);assert.match(text,/remain.*throne room/i);
 const payment=describeActionPlan(bridge(),plan('pay','bridge.ogre'));
 assert.match(payment,/3 crowns/);assert.match(payment,/remain.*bridge/i);
});

test('every playable scene supplies bounded public operation meanings to the model',()=>{
 for(const scene of AFFORDANCE_SCENES){
  const state=newGame();state.scene=scene;
  const context=actionContext(state);
  assert.ok(Array.isArray(context.operations)&&context.operations.length,scene);
  const prompt=buildActionPlanPrompt('What can I do here?',context);
  assert.ok(prompt.reduce((n,m)=>n+m.content.length,0)<=8000,scene);
  const payload=JSON.parse(prompt[1].content);
  assert.ok(payload.current_public_facts.operations.length,scene);
 }
 const prompt=buildActionPlanPrompt('Could I search these reeds?',actionContext({...newGame(),scene:'valley'}));
 assert.doesNotMatch(JSON.stringify(prompt),/cracked clay bowl|three old crowns|gold.{0,10}delta/);
});

test('a stale charm discovery flag cannot unlock the hatch without the item',()=>{
 const state=keep();state.flags.chapelRelic=true;
 const result=applyAction(state,'Descend to the vault');
 assert.equal(result.state.scene,'fortress');
 assert.equal(result.state.flags.vaultOpen,false);
});

test('a conflicting stay instruction prevents travel through either execution route',()=>{
 const state=bridge();state.flags.ogre='paid';
 const input='Walk to the keep, but remain here.';
 for(const result of [applyAction(state,input),applyActionPlan(state,input,plan('move','route.fortress'))])
  assert.deepEqual(material(result.state),material(state));
});

test('the final carried arrow is validated before expenditure and completes one attack',()=>{
 const state=bridge();state.inventory.push('Hunting bow','Iron arrow');
 const input='I shoot Gorren using my bow and iron arrow';
 const result=applyActionPlan(state,input,plan('shoot','bridge.ogre'));
 assert.equal(result.steps[0].succeeded,true);
 assert.equal(result.state.flags.ogre,'fled');
 assert.equal(result.state.inventory.includes('Iron arrow'),false);
 assert.equal(result.state.hp,state.hp-5);
 assert.doesNotMatch(result.outcome,/nothing has been changed/);
});

test('restoration requires the actual charm, not an old discovery flag',()=>{
 const state=newGame();state.scene='vault';state.flags.chapelRelic=true;state.flags.alignmentLearned=true;
 for(const result of [applyAction(state,'Restore the beacon'),applyActionPlan(state,'Restore the beacon',plan('restore','vault.beacon'))]){
  assert.equal(result.state.flags.ending,null);
  assert.match(result.outcome,/need.*charm|do not carry/i);
 }
});

test('a proposed coin transfer needs permission in its own source clause',()=>{
 const s=['go to the valley','inspect the reeds','take the bowl','go to the road','go to the bridge','pay the ogre three crowns'].reduce((s,t)=>applyAction(s,t).state,newGame());
 assert.equal(s.gold,9);
 const proposal={version:2,mode:'attempt',clauses:{s0:'attempt',s1:'attempt'},steps:[
   {source:'s0',capability:'take',target:'valley.coins'},
   {source:'s1',capability:'observe',target:'inventory.clay_bowl'}]};
 const r=applyActionPlan(s,"Reckon up my spending money now that he's had his cut. Leave the little stash in the crock out of it.",proposal);
 assert.deepEqual(material(r.state),material(s));
 for(const raw of ['Tally my pocket money.', 'Take stock of my little stash.', 'Count up my spendable crowns.']){
   const attempt=applyActionPlan(s,raw,plan('take','valley.coins'));
   assert.deepEqual(material(attempt.state),material(s),raw);
 }
 const paid=applyActionPlan(s,'Pocket the three coins',plan('take','valley.coins'));
 assert.equal(paid.state.gold,12);
 assert.equal(paid.state.flags.crownsTaken,3);
});

test('a reservation in another clause still bars a financial plan',()=>{
 const s=['go to the valley','inspect the reeds','take the bowl','go to the road','go to the bridge'].reduce((s,t)=>applyAction(s,t).state,newGame());
 for(const [capability,target,text] of [
   ['pay','bridge.ogre','Pay the ogre three crowns. All my money stays put.'],
   ['take','valley.coins','Pocket the three crowns, but keep all the coins untouched.']]){
   const result=applyActionPlan(s,text,plan(capability,target));
   assert.deepEqual(material(result.state),material(s));
 }
});
