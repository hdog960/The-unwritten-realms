import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,interpretIntent,loadGame} from '../game.js';

const plan=(capability,target)=>({mode:'attempt',steps:[{capability,target}]});
function atBridge(){return applyAction(newGame(),'Approach the bridge').state;}
function atKeep(){let s=atBridge();s=applyAction(s,'Pay the ogre three crowns').state;return applyAction(s,'Cross to the keep').state;}

test('forcing a hatch opens it without also deciding to descend',()=>{
 const before=atKeep();
 const result=applyActionPlan(before,'I force the hatch open, but stay in the throne room.',plan('force','fortress.hatch'));
 assert.equal(result.state.flags.vaultOpen,true);
 assert.equal(result.state.scene,'fortress');
 assert.equal(result.state.hp,before.hp-3);
 assert.doesNotMatch(result.outcome,/you descend|you enter the vault/i);
 const entered=applyAction(result.state,'Descend to the vault');
 assert.equal(entered.state.scene,'vault');
 assert.equal(entered.state.hp,result.state.hp);
 assert.ok(loadGame(entered.state));
});

test('the ordinary authored force action has the same atomic opening behavior',()=>{
 const result=applyAction(atKeep(),'Force the hatch');
 assert.equal(result.state.scene,'fortress');
 assert.equal(result.state.flags.vaultOpen,true);
});

test('using the charm to unlock does not also travel through the hatch',()=>{
 const state=atKeep();state.flags.chapelRelic=true;state.inventory.push('Silver moon charm');
 const result=applyAction(state,'Open the hatch');
 assert.equal(result.state.scene,'fortress');
 assert.equal(result.state.flags.vaultOpen,true);
 assert.equal(result.state.hp,state.hp);
 assert.ok(result.state.inventory.includes('Silver moon charm'));
 const planned=applyActionPlan(state,'Open the hatch with the silver charm, but stay in the throne room.',plan('open','fortress.hatch'));
 assert.equal(planned.executedSteps,1);
 assert.equal(planned.state.scene,'fortress');
 assert.equal(planned.state.flags.vaultOpen,true);
 assert.equal(planned.state.hp,state.hp);
});

test('a refused action does not erase an independently requested inspection',()=>{
 const state=atBridge();
 const input="I won't attack him; I examine the chain instead.";
 const intent=interpretIntent(state,input);
 assert.equal(intent.kind,'compound');
 for(const result of [applyAction(state,input),applyActionPlan(state,input,plan('observe','bridge.chain'))]){
  assert.equal(result.state.flags.bridgeInspected,true);
  assert.equal(result.state.flags.ogre,'guarding');
  assert.equal(result.state.hp,state.hp);
  assert.equal(result.state.scene,state.scene);
  assert.equal(result.state.history.at(-2).text,input);
 }
});

test('an immediate listen is preserved alongside a future conditional action',()=>{
 const state=newGame();
 const input='I listen now; if he approaches, I back away.';
 const result=applyAction(state,input);
 assert.equal(result.executedSteps,1);
 assert.equal(result.state.scene,'crossroads');
 assert.equal(result.state.flags.noiseInvestigated,false);
 assert.match(result.outcome,/hear|listen|sound|breath|bell/i);
 assert.equal(result.state.history.at(-2).text,input);
});

test('quoted clauses remain reported speech rather than executable positive clauses',()=>{
 let state=applyAction(newGame(),'Enter the forest').state;
 state=applyAction(state,'Follow the smoke').state;
 const before=structuredClone(state);
 const input='I tell Mara, "I will not attack him; I examine the chain instead."';
 const result=applyAction(state,input);
 assert.equal(result.intent.kind,'statement');
 assert.equal(result.state.flags.bridgeInspected,before.flags.bridgeInspected);
 assert.equal(result.state.scene,before.scene);
 assert.equal(result.state.gold,before.gold);
 assert.equal(result.state.hp,before.hp);
});

test('a negated observation target cannot replace the requested object',()=>{
 const state=atBridge();
 const result=applyAction(state,'I examine Gorren, not the chain.');
 assert.equal(result.state.flags.focusId,'bridge.ogre');
 assert.equal(result.state.flags.bridgeInspected,false);
 assert.match(result.outcome,/ogre|Gorren/i);
});

test('valid non-action model replies become saved exchanges with no physical effects',()=>{
 const state=atKeep();
 for(const input of ['Tell me whether that hatch is already open.','Any sense of whether that hatch is already open.']){
 const result=applyActionPlan(state,input,{mode:'question',steps:[]});
 assert.equal(result.freeform,false);
 assert.equal(result.executedSteps,0);
 assert.equal(result.state.turn,state.turn+1);
 assert.equal(result.state.history.at(-2).text,input);
 assert.equal(result.state.scene,state.scene);
 assert.equal(result.state.flags.vaultOpen,false);
 assert.equal(result.state.hp,state.hp);
 assert.match(result.outcome,/locked|sealed|closed/i);
 assert.ok(loadGame(result.state));
 }
});

test('an unestablished cause is answered as unknown without asking for an already named object',()=>{
 const state=applyAction(applyAction(newGame(),'Follow the bell').state,'Enter the chapel').state;
 const result=applyAction(state,'Why is this place flooded?');
 assert.match(result.outcome,/water|flooded|chapel/i);
 assert.match(result.outcome,/not established|cannot tell|do not yet know|not known/i);
 assert.doesNotMatch(result.outcome,/name the object|name.*method/i);
 assert.equal(result.state.scene,'chapel');
 assert.equal(result.state.flags.chapelRelic,false);
});

test('a planned conversation preserves its topic instead of becoming the generic greeting',()=>{
 let state=applyAction(newGame(),'Enter the forest').state;
 state=applyAction(state,'Follow the smoke').state;
 const input='I ask Mara what she knows about the bell.';
 for(const result of [applyAction(state,input),applyActionPlan(state,input,plan('talk','camp.mara'))]){
  assert.match(result.outcome,/Mara/);
  assert.match(result.outcome,/lights.*bell|bell.*lights/i);
  assert.equal(result.state.inventory.includes('Charcoal star map'),false);
  assert.equal(result.state.history.at(-2).text,input);
 }
});

test('asking an NPC for food is a conversation, not permission to consume it',()=>{
 let state=applyAction(newGame(),'Enter the forest').state;
 state=applyAction(state,'Follow the smoke').state;state.hp=15;
 for(const input of ['I ask Mara about the stew.','I ask Mara whether she has any food left.']){
  const result=applyAction(state,input);
  assert.equal(result.state.hp,15);
  assert.equal(result.state.flags.stewUsed,false);
  assert.match(result.outcome,/Mara|stew|pot/i);
 }
});

test('unknown conversation topics are not replaced by a gift or invented lore',()=>{
 let state=applyAction(newGame(),'Enter the forest').state;
 state=applyAction(state,'Follow the smoke').state;
 const result=applyActionPlan(state,'I ask Mara about the distant royal succession.',plan('talk','camp.mara'));
 assert.match(result.outcome,/does not know|cannot tell|no reliable/i);
 assert.deepEqual(result.state.inventory,state.inventory);
});

test('model-interpreted speech retains its present audience as testimony, not fact',()=>{
 let state=applyAction(newGame(),'Enter the forest').state;
 state=applyAction(state,'Follow the smoke').state;
 const result=applyActionPlan(state,'Mara, I saw broken stones on the bridge.',{mode:'statement',steps:[]});
 assert.deepEqual(result.intent.audience,['mara']);
 assert.ok(result.event);
 assert.equal(result.state.flags.ogre,state.flags.ogre);
 assert.equal(result.state.flags.bridgeSlab,state.flags.bridgeSlab);
 assert.ok(result.state.memory.testimony.some(record=>JSON.stringify(record).includes('broken stones')));
 assert.ok(loadGame(result.state));
});

test('a wrong plan cannot execute an attack that was refused or made conditional',()=>{
 const state=atBridge();
 for(const input of ['Do not attack the ogre; I pay him three crowns.','I pay the ogre three crowns; if he blocks me later I will attack him.']){
  const result=applyActionPlan(state,input,plan('attack','bridge.ogre'));
  assert.equal(result.executedSteps,0);
  assert.deepEqual(result.state,state);
  const correct=applyActionPlan(state,input,plan('pay','bridge.ogre'));
  assert.equal(correct.state.gold,state.gold-3);
  assert.equal(correct.state.flags.ogre,'paid');
 }
});

test('a future offer cannot alter the amount in the immediate payment',()=>{
 const state=atBridge();
 const result=applyActionPlan(state,'I pay the ogre three crowns; if he later needs food I will offer one coin.',plan('pay','bridge.ogre'));
 assert.equal(result.state.gold,state.gold-3);
 assert.equal(result.state.flags.ogre,'paid');
});

test('different tools in sequential clauses are checked against their own step state',()=>{
 const state=atKeep();state.flags.chapelRelic=true;state.inventory.push('Silver moon charm');
 const result=applyActionPlan(state,'I force the hatch using my sword hilt; I descend into the vault.',{mode:'attempt',steps:[
  {capability:'force',target:'fortress.hatch'},{capability:'move',target:'route.vault'}]});
 assert.equal(result.executedSteps,2);
 assert.equal(result.state.hp,state.hp-3);
 assert.equal(result.state.scene,'vault');
 assert.ok(result.state.inventory.includes('Silver moon charm'));
});
