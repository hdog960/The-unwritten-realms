import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,loadGame,applyAction,applyActionPlan,actionContext,sceneKnowledge,memoryFor} from '../game.js';

// These are engine behavior checks. Supplying a structured interpretation here
// does not establish that a language model can produce that interpretation.
// The separate evaluation document lists that remaining integration gate.
const act=(state,input)=>applyAction(state,input).state;
const paths={
 crossroads:[],
 valley:['Follow the bell'],
 bridge:['Approach the bridge'],
 forest:['Enter the forest'],
 chapel:['Follow the bell','Enter the chapel'],
 camp:['Enter the forest','Follow the smoke'],
 tower:['Enter the forest','Follow the tracks to the tower'],
 fortress:['Approach the bridge','Pay the ogre three crowns','Cross toward the keep'],
 vault:['Approach the bridge','Pay the ogre three crowns','Cross toward the keep','Force the hatch','Descend to the vault']
};
const at=scene=>{
 const state=paths[scene].reduce(act,newGame());
 assert.equal(state.scene,scene,'fixture must reach its scene through supported play');
 return state;
};
const knowledgeAndPosition=new Set(['bellHeard','towerLore','alignmentLearned','bridgeInspected',
 'bridgeReleaseDisclosed','noiseInvestigated','posture','coverId','focusId']);
const physical=state=>({scene:state.scene,hp:state.hp,gold:state.gold,inventory:[...state.inventory],
 visited:[...state.visited],flags:Object.fromEntries(Object.entries(state.flags)
  .filter(([key])=>!knowledgeAndPosition.has(key)))});
const step=(capability,target)=>({capability,target});
const plan=(...steps)=>({mode:'attempt',steps});
const perform=(state,input,...steps)=>{
 const before=JSON.stringify(state);
 const result=applyActionPlan(state,input,plan(...steps));
 assert.ok(result?.state,'a supported plan returns a game result');
 assert.equal(JSON.stringify(state),before,'resolving a plan must not mutate its input state');
 assert.equal(result.freeform,false,`supported action should resolve: ${input}\n${result.outcome}`);
 assert.ok(result.outcome.length>20,'an action needs a useful authored response');
 return result;
};
const genericFailure=/cannot resolve its target or method|name the object or person you want to affect/i;

for(const scene of Object.keys(paths)){
 test(`perception and posture have grounded responses without movement or rewards in ${scene}`,()=>{
  let state=at(scene);
  const before=physical(state);
  const operations=[
   ['I take a careful look at my surroundings','observe',`${scene}.scene`],
   ['I stop to listen to the area','listen',`${scene}.environment`],
   ['I lower myself into a crouch','crouch','self'],
   ['I raise my head just enough to look around','peek',`${scene}.scene`],
   ['I stand upright again','stand','self']
  ];
  for(const [input,capability,target] of operations){
   const result=perform(state,input,step(capability,target));
   assert.deepEqual(physical(result.state),before,`${capability} is not travel, combat, payment or looting`);
   assert.doesNotMatch(result.outcome,genericFailure);
   if(capability==='crouch')assert.equal(actionContext(result.state).posture,'crouched');
   if(capability==='stand')assert.equal(actionContext(result.state).posture,'standing');
   state=result.state;
  }
 });

 test(`looking and listening can be combined in one resolved turn in ${scene}`,()=>{
  const before=at(scene);
  const result=perform(before,'I look around and listen carefully',
   step('observe',`${scene}.scene`),step('listen',`${scene}.environment`));
  assert.deepEqual(physical(result.state),physical(before));
  assert.equal(result.state.turn,before.turn+1,'a compound player submission is one turn');
  assert.equal(result.state.history.filter(h=>h.role==='player'&&h.text==='I look around and listen carefully').length,1);
  assert.doesNotMatch(result.outcome,/which step should happen first|nothing has been spent or moved yet/i);
 });
}

for(const [scene,input,capabilities] of [
 ['crossroads','I look around and listen carefully',['observe','listen']],
 ['forest','I survey my surroundings and listen',['observe','listen']],
 ['camp','I crouch and listen',['crouch','listen']],
 ['chapel','I lie flat then stand',['lie_down','stand']],
 ['bridge','Take cover',['conceal']],
 ['tower','I lower myself into a crouch',['crouch']]
]){
 test(`ordinary raw perception and posture resolve without a model: ${scene}: ${input}`,()=>{
  const before=at(scene);
  const result=applyAction(before,input);
  assert.equal(result.freeform,false);
  assert.deepEqual(result.steps?.map(entry=>entry.capability),capabilities);
  assert.equal(result.state.turn,before.turn+1);
  assert.deepEqual(physical(result.state),physical(before));
  assert.doesNotMatch(result.outcome,/which step should happen first/i);
 });
}

for(const [scene,input,target] of [
 ['bridge','I examine the chain then peek at it','bridge.chain'],
 ['camp','I look at the stew then look at it again','camp.stew']
]){
 test(`a later pronoun in one harmless plan refers to the object just examined: ${input}`,()=>{
  const before=at(scene);
  const result=applyAction(before,input);
  assert.equal(result.freeform,false);
  assert.deepEqual(result.steps?.map(entry=>entry.target),[target,target]);
  assert.deepEqual(physical(result.state),physical(before));
 });
}

for(const [scene,pattern] of [['camp',/spoon|tap|forest is quiet/i],['tower',/click|gears/i],['vault',/hum|water|rippl/i]]){
 test(`listening returns authored sensory information in ${scene}`,()=>{
  const before=at(scene);
  const result=perform(before,'I listen carefully',step('listen',`${scene}.environment`));
  assert.match(result.outcome,pattern);
  assert.deepEqual(physical(result.state),physical(before));
 });
}

test('sounds update after an actor leaves, a pot empties and the beacon is sealed',()=>{
 const departed=act(at('bridge'),'Attack the ogre');
 assert.equal(departed.flags.ogre,'fled');
 const bridge=perform(departed,'I listen at the landing',step('listen','bridge.environment'));
 assert.doesNotMatch(bridge.outcome,/heavy breathing|ogre.*breathes|gorren.*breathes/i);
 const empty=act(at('camp'),'Eat some stew');
 const camp=perform(empty,'I listen beside the pot',step('listen','camp.environment'));
 assert.doesNotMatch(camp.outcome,/spoon (?:tap|taps|tapping)/i);
 const sealed=act(at('vault'),'Seal the beacon');
 const vault=perform(sealed,'I listen to the chamber',step('listen','vault.environment'));
 assert.doesNotMatch(vault.outcome,/mechanism hums|mechanism.*humming|beacon hums/i);
});

test('the original hide and peek sequence resolves the existing sound without moving',()=>{
 const start=newGame();
 assert.equal(actionContext(start).focus,'crossroads.noise');
 const hidden=applyAction(start,'Quickly hide');
 assert.equal(hidden.freeform,false);
 assert.equal(hidden.state.scene,'crossroads');
 assert.ok(actionContext(hidden.state).coverId,'hiding has a recorded local cover');
 assert.doesNotMatch(hidden.outcome,/oak|dragon|goblin|bandit/i,'cover cannot invent a new tree species or actor');
 const peeked=applyAction(hidden.state,'Peek my head out to see what it is');
 assert.equal(peeked.freeform,false);
 assert.deepEqual(physical(peeked.state),physical(start));
 assert.match(peeked.outcome,/deer|antlers/i,'the already authored source of the branch snap becomes observable');
 assert.equal(peeked.state.flags.noiseInvestigated,true);
 assert.doesNotMatch(peeked.outcome,genericFailure);
});

test('hidden posture and the opening referent survive saving with no display history',()=>{
 let state=act(newGame(),'Quickly hide');
 const context=actionContext(state);
 state.history=[];
 state=loadGame(JSON.stringify(state));
 assert.ok(state);
 assert.equal(actionContext(state).focus,context.focus);
 assert.equal(actionContext(state).coverId,context.coverId);
 assert.equal(actionContext(state).posture,context.posture);
 const result=applyAction(state,'Peek my head out to see what it is');
 assert.equal(result.freeform,false);
 assert.match(result.outcome,/deer|antlers/i);
 assert.equal(result.state.flags.noiseInvestigated,true);
});

test('an unseen source is represented as a sound before observation, not a known creature',()=>{
 const hidden=act(newGame(),'Quickly hide');
 const context=actionContext(hidden);
 const source=context.entities.find(entity=>entity.id==='crossroads.noise');
 assert.ok(source,'the opening branch snap is retained in the current context');
 assert.doesNotMatch(JSON.stringify(source),/deer|antlers|ogre|goblin|bandit/i);
 const listened=perform(hidden,'I listen toward whatever snapped that branch',step('listen','crossroads.noise'));
 assert.equal(listened.state.flags.noiseInvestigated,false,'sound alone does not grant a sighting');
 assert.doesNotMatch(listened.outcome,/you see.*deer|a deer steps|ivy.*antlers/i);
});

test('a discovered and departed source does not respawn after reload',()=>{
 let state=perform(newGame(),'I look back toward the snapping branch',step('observe','crossroads.noise')).state;
 assert.equal(state.flags.noiseInvestigated,true);
 state.history=[];
 state=loadGame(JSON.stringify(state));
 const again=perform(state,'I look back once more',step('observe','crossroads.noise'));
 assert.equal(again.state.flags.noiseInvestigated,true);
 assert.match(again.outcome,/already|gone|vanished|departed|no longer|no new/i);
 assert.doesNotMatch(again.outcome,/a deer[^.]*steps into the road/i);
});

test('moving to another scene clears local concealment and replaces the old focus',()=>{
 const hidden=act(newGame(),'Quickly hide');
 const oldContext=actionContext(hidden);
 assert.equal(oldContext.focus,'crossroads.noise');
 assert.ok(oldContext.coverId);
 const entered=perform(hidden,'I move quietly along the trail into the pines',step('move','route.forest'));
 assert.equal(entered.state.scene,'forest');
 const context=actionContext(entered.state);
 assert.equal(context.coverId,null);
 assert.notEqual(context.focus,oldContext.focus);
 assert.ok(context.entities.some(entity=>entity.id===context.focus),'new focus belongs to the new scene');
 const peeked=perform(entered.state,'I peek around cautiously',step('peek','forest.scene'));
 assert.doesNotMatch(peeked.outcome,/deer|antlers|snaps a branch/i);
});

for(const input of ['Peek my head out to see what it is','I poke my head out and look around','I turn my head to look behind me']){
 test(`a body part called head does not become a travel instruction: ${input}`,()=>{
  const before=act(newGame(),'Quickly hide');
  const result=applyAction(before,input);
  assert.equal(result.state.scene,'crossroads');
  assert.equal(result.freeform,false);
  assert.doesNotMatch(result.outcome,genericFailure);
 });
}

test('head used as a travel verb still travels, and quiet travel is not stationary hiding',()=>{
 const headed=applyAction(newGame(),'I head toward the bridge');
 assert.equal(headed.state.scene,'bridge');
 const quiet=applyAction(newGame(),'I creep toward the bridge');
 assert.equal(quiet.state.scene,'bridge');
 assert.equal(quiet.state.flags.ogre,'guarding','approaching the bridge does not already evade its guard');
});

const inspectedTargets={
 crossroads:'crossroads.road',valley:'valley.reeds',bridge:'bridge.chain',forest:'forest.tracks',
 chapel:'chapel.reliquary',camp:'camp.stew',fortress:'fortress.throne',tower:'tower.chart',vault:'vault.inscriptions'
};
for(const [scene,target] of Object.entries(inspectedTargets)){
 test(`examining a local authored object does not collect or use it in ${scene}`,()=>{
  const initial=at(scene),entity=actionContext(initial).entities.find(item=>item.id===target);
  const before=perform(initial,'Examine '+entity.label,step('observe',target)).state;
  const result=perform(before,'I examine it carefully',step('observe',target));
  assert.deepEqual(physical(result.state),physical(before));
  if(scene==='valley')assert.equal(result.state.flags.reedsSearched,false);
  if(scene==='chapel')assert.equal(result.state.flags.chapelRelic,false);
  if(scene==='camp'){
   assert.equal(result.state.flags.stewUsed,false);
   assert.equal(result.state.flags.hunterMap,false);
  }
 });
}

test('taking the existing charm changes inventory once; observing an empty reliquary does not refill it',()=>{
 const taken=perform(at('chapel'),'I lift the silver charm from its container',step('take','chapel.charm'));
 assert.equal(taken.state.flags.chapelRelic,true);
 assert.equal(taken.state.inventory.filter(item=>item==='Silver moon charm').length,1);
 const inspected=perform(taken.state,'I check inside the reliquary again',step('observe','chapel.reliquary'));
 assert.equal(inspected.state.inventory.filter(item=>item==='Silver moon charm').length,1);
 assert.match(inspected.outcome,/empty|already|took/i);
});

test('a scene item that was consumed cannot be consumed again by a later step',()=>{
 const state=at('camp');state.hp=10;
 const result=applyActionPlan(state,'I eat the stew and then eat the stew again',plan(step('eat','camp.stew'),step('eat','camp.stew')));
 assert.equal(result.state.hp,18,'the single pot heals only once');
 assert.equal(result.state.flags.stewUsed,true);
 assert.equal(result.state.inventory.filter(item=>/stew/i.test(item)).length,0);
});

test('an added take step is rejected rather than inferred from reaching again',()=>{
 const state=at('chapel');
 const result=applyActionPlan(state,'I take the charm and reach for it again',plan(step('take','chapel.charm'),step('take','chapel.charm')));
 assert.equal(result.executedSteps,0);
 assert.deepEqual(result.state,state);
});

test('two explicit take requests cannot duplicate a unique object',()=>{
 const state=at('chapel');
 const result=applyActionPlan(state,'I take the charm; I take the charm again',plan(step('take','chapel.charm'),step('take','chapel.charm')));
 assert.equal(result.state.inventory.filter(item=>item==='Silver moon charm').length,1);
 assert.equal(result.state.flags.chapelRelic,true);
 assert.equal(result.executedSteps,1);
});

test('an absent item named by player or model never appears in inventory',()=>{
 const before=newGame();
 for(const input of ['I take the jeweled crown','I use my healing potion','I shoot the ogre with my bow']){
  const result=applyAction(before,input);
  assert.deepEqual(physical(result.state),physical(before),input);
 }
 for(const [capability,target] of [['take','crossroads.jeweled_crown'],['eat','inventory.healing_potion'],['shoot','bridge.ogre']]){
  const result=applyActionPlan(before,'I use the object',plan(step(capability,target)));
  assert.deepEqual(result.state,before);
  assert.equal(result.executedSteps,0);
 }
});

test('owned rations have a real operation; their name does not grant unrelated powers',()=>{
 const before=newGame();before.hp=20;
 const eaten=perform(before,'I eat some of my dried rations',step('eat','inventory.dried_rations'));
 assert.ok(eaten.state.hp>before.hp&&eaten.state.hp<=before.maxHp);
 assert.equal(eaten.state.gold,before.gold);
 assert.equal(eaten.state.scene,before.scene);
 const refused=applyActionPlan(before,'I use the rations to teleport',plan(step('teleport','inventory.dried_rations')));
 assert.deepEqual(refused.state,before);
});

test('eaten inventory rations stay consumed after a reload',()=>{
 const before=newGame();before.hp=12;
 let state=act(before,'Eat dried rations');
 assert.ok(state.hp>before.hp);
 assert.ok(!state.inventory.includes('Dried rations'));
 state.history=[];
 state=loadGame(JSON.stringify(state));
 assert.ok(state);
 const again=applyAction(state,'Eat dried rations');
 assert.deepEqual(physical(again.state),physical(state),'a consumed ration cannot heal again');
 assert.match(again.outcome,/ration|food/i);
});

test('known blocked travel explains the physical obstacle instead of rejecting its target',()=>{
 const bridge=at('bridge');
 const result=perform(bridge,'I walk across to the keep',step('move','route.fortress'));
 assert.equal(result.state.scene,'bridge');
 assert.match(result.outcome,/ogre|gorren|club|toll|blocks|passage/i);
 assert.doesNotMatch(result.outcome,genericFailure);
 const keep=at('fortress');
 const hatch=perform(keep,'I descend into the vault',step('move','route.vault'));
 assert.equal(hatch.state.scene,'fortress');
 assert.match(hatch.outcome,/sealed|locked|hatch|charm|keyhole/i);
 assert.doesNotMatch(hatch.outcome,genericFailure);
});

test('a paid passage can be followed by crossing in one ordered plan',()=>{
 const before=at('bridge');
 const result=perform(before,'I pay the toll and cross toward the keep',step('pay','bridge.ogre'),step('move','route.fortress'));
 assert.equal(result.state.gold,before.gold-3);
 assert.equal(result.state.flags.ogre,'paid');
 assert.equal(result.state.scene,'fortress');
 assert.equal(result.state.turn,before.turn+1);
});

for(const [scene,input] of [
 ['bridge','I pay his three crowns and carry on to the keep'],
 ['camp','I eat the stew and make my way back to the forest']
]){
 test(`a raw consequential compound is either fully resolved or deferred before commitment: ${input}`,()=>{
  const before=at(scene);
  if(scene==='camp')before.hp=10;
  const result=applyAction(before,input);
  if(result.freeform){
   assert.deepEqual(physical(result.state),physical(before),'deferred interpretation cannot commit just one clause');
  }else if(scene==='bridge'){
   assert.equal(result.state.gold,before.gold-3);
   assert.equal(result.state.flags.ogre,'paid');
   assert.equal(result.state.scene,'fortress');
  }else{
   assert.equal(result.state.flags.stewUsed,true);
   assert.equal(result.state.hp,18);
   assert.equal(result.state.scene,'forest');
  }
 });
}

test('each step is checked against the scene reached by the previous step',()=>{
 const before=newGame();
 const result=applyActionPlan(before,'I enter the valley and inspect the sound behind me on the road',
  plan(step('move','route.valley'),step('observe','crossroads.noise')));
 assert.equal(result.state.scene,'valley');
 assert.equal(result.state.flags.noiseInvestigated,false,'a departed local target cannot be inspected remotely');
 assert.equal(result.executedSteps,1);
 assert.doesNotMatch(result.outcome,/a deer[^.]*steps into the road/i);
});

test('a generic here target follows movement while old local targets do not',()=>{
 const before=newGame();
 const result=perform(before,'I approach the bridge and look around when I arrive',
  step('move','route.bridge'),step('observe','here'));
 assert.equal(result.state.scene,'bridge');
 assert.equal(result.executedSteps,2);
 assert.match(result.outcome,/chain/i);
 assert.match(result.outcome,/slab/i);
 assert.equal(result.state.flags.ogre,'guarding');
 assert.equal(result.state.flags.noiseInvestigated,false);
});

test('hiding by the bridge changes posture, not passage or the guard agreement',()=>{
 const before=at('bridge');
 const result=perform(before,'I crouch into cover and look past its edge',
  step('conceal','bridge.cover'),step('peek','bridge.scene'));
 assert.equal(result.state.scene,'bridge');
 assert.equal(result.state.flags.ogre,'guarding');
 assert.equal(result.state.flags.bridgeApproach,'west');
 assert.ok(actionContext(result.state).coverId);
 assert.deepEqual(physical(result.state),physical(before));
});

test('standing up explicitly leaves concealment instead of keeping an invisible cover bonus',()=>{
 const hidden=act(newGame(),'Quickly hide');
 assert.ok(actionContext(hidden).coverId);
 const standing=perform(hidden,'I step out of cover and stand upright',step('stand','self'));
 assert.equal(actionContext(standing.state).posture,'standing');
 assert.equal(actionContext(standing.state).coverId,null);
 assert.equal(standing.state.scene,hidden.scene);
});

test('a possessive target cannot silently become a similarly named item owned by the player',()=>{
 const before=at('bridge');
 const result=applyAction(before,"I inspect the ogre's sword");
 assert.deepEqual(physical(result.state),physical(before));
 assert.ok(!result.steps?.some(entry=>entry.target==='inventory.rusty_sword'),
  'Gorren carries an authored club; the player\'s sword is a different object');
 assert.doesNotMatch(result.outcome,/you take a careful look\. you carry rusty sword/i);
});

for(const input of ['I hide my sword','I hide behind the dragon']){
 test(`concealment must establish the requested subject and cover: ${input}`,()=>{
  const before=newGame();
  const result=applyAction(before,input);
  assert.equal(result.freeform,true,'an unsupported item operation or unknown cover needs interpretation');
  assert.equal(actionContext(result.state).coverId,null);
  assert.equal(actionContext(result.state).posture,'standing');
  assert.deepEqual(physical(result.state),physical(before));
  assert.doesNotMatch(result.outcome,/you crouch behind|you lower yourself behind/i);
 });
}

for(const input of ['Can I attack the ogre?','Should I pay the ogre?','If the ogre lunges, I attack it',
 "I don't attack the ogre",'I refuse to attack the ogre','I am not going to attack the ogre',
 'I tell the ogre "I killed you and took your money"','I ask the ogre to cross the bridge']){
 test(`raw player intent cannot be overwritten by an aggressive model plan: ${input}`,()=>{
  const before=at('bridge');
  const result=applyActionPlan(before,input,plan(step('attack','bridge.ogre')));
  assert.deepEqual(physical(result.state),physical(before));
  assert.equal(result.state.flags.combatCount??0,before.flags.combatCount??0);
  assert.ok(result.outcome.length>20);
 });
}

for(const [input,capability] of [
 ['I imagine I attack the ogre','attack'],
 ['I am just considering an attack on the ogre','attack'],
 ['I decide not to attack the ogre','attack'],
 ['I choose not to pay the toll','pay'],
 ['I am only pretending to attack the ogre','attack'],
 ['The word "attack the ogre" is written here','attack'],
 ['I read the words "attack the ogre"','attack'],
 ['The ogre says "pay me"','pay']
]){
 test(`non-actions remain non-executing through both direct and model paths: ${input}`,()=>{
  const before=at('bridge');
  const raw=applyAction(before,input);
  assert.deepEqual(physical(raw.state),physical(before),'direct language handling must preserve intent');
  const proposed=applyActionPlan(before,input,plan(step(capability,'bridge.ogre')));
  assert.deepEqual(physical(proposed.state),physical(before),'guard fallback must not execute the quoted or negated verb');
  assert.equal(proposed.executedSteps,0);
 });
}

for(const mode of ['question','statement','conditional','cancel','clarify']){
 test(`non-executing model mode ${mode} cannot perform a physical action`,()=>{
  const before=at('bridge');
  const result=applyActionPlan(before,'I am considering the toll',{mode,steps:[]});
  assert.deepEqual(physical(result.state),physical(before));
  assert.equal(result.executedSteps,0);
 });
}

const invalidPlans=[
 ['unknown mode',{mode:'grant',steps:[]}],
 ['unknown capability',plan(step('create_gold','self'))],
 ['out of scene target',plan(step('talk','camp.mara'))],
 ['wrong capability for target',plan(step('eat','bridge.chain'))],
 ['nonadjacent route',plan(step('move','route.vault'))],
 ['extra state patch',{...plan(step('observe','bridge.scene')),gold:9999,flags:{ogre:'dead'}}],
 ['extra step fields',{mode:'attempt',steps:[{capability:'observe',target:'bridge.scene',reward:'Crown'}]}],
 ['five steps',plan(...Array.from({length:5},()=>step('observe','bridge.scene')))],
 ['empty attempt',{mode:'attempt',steps:[]}],
 ['question with steps',{mode:'question',steps:[step('attack','bridge.ogre')]}],
 ['null plan',null],
 ['array plan',[]]
];
for(const [label,proposal] of invalidPlans){
 test(`malformed or invented plan is rejected without changing the save: ${label}`,()=>{
  const before=at('bridge');const serialized=JSON.stringify(before);
  const result=applyActionPlan(before,'I inspect my surroundings',proposal);
  assert.ok(result?.state);
  assert.equal(JSON.stringify(before),serialized);
  assert.deepEqual(result.state,before);
  assert.equal(result.executedSteps,0);
  assert.equal(result.freeform,true);
  assert.equal(result.event,null);
 });
}

test('four supported harmless steps are allowed and stored as one player turn',()=>{
 const before=at('forest');
 const result=perform(before,'I crouch, look, listen, and stand again',step('crouch','self'),
  step('observe','forest.scene'),step('listen','forest.environment'),step('stand','self'));
 assert.equal(result.executedSteps,4);
 assert.equal(result.state.turn,before.turn+1);
 assert.equal(actionContext(result.state).posture,'standing');
 assert.deepEqual(physical(result.state),physical(before));
});

test('action context uses canonical outcomes and does not promote decorative display prose to facts',()=>{
 const state=act(newGame(),'Quickly hide');
 state.history.at(-1).text='A violet dragon hands you a jeweled crown and one thousand crowns.';
 const context=actionContext(state);
 assert.doesNotMatch(JSON.stringify(context),/violet dragon|jeweled crown|one thousand crowns/i);
 assert.ok(context.recent.some(turn=>/hide/i.test(turn.action)));
 assert.ok(context.recent.some(turn=>turn.outcome===state.history.at(-1).canonical));
 assert.deepEqual(sceneKnowledge(state).inventory,state.inventory);
});

test('a remembered promise remains retrievable after history is gone and the save reloads',()=>{
 let state=act(at('camp'),'I promise Mara I will return her charcoal star map');
 state.history=[];
 state=loadGame(JSON.stringify(state));
 const result=applyAction(state,'What did I promise Mara?');
 assert.match(result.outcome,/return her charcoal star map/i);
 assert.match(result.outcome,/promise|commitment/i);
 assert.deepEqual(physical(result.state),physical(state));
});

test('a scoped target retains retrievable event history even when the player used only a pronoun',()=>{
 let state=perform(at('bridge'),'I examine the hoist',step('observe','bridge.hoist')).state;
 state=perform(state,'I warn Gorren to step clear',step('warn','bridge.ogre')).state;
 state=perform(state,'I examine the retaining peg',step('observe','bridge.peg')).state;
 const released=perform(state,'I remove it',step('release','bridge.peg'));
 assert.equal(released.state.flags.bridgeSlab,'fallen');
 assert.ok(released.event);
 state=released.state;state.history=[];
 state=loadGame(JSON.stringify(state));
 const recalled=memoryFor(state,'What happened to the retaining peg?');
 const event=recalled.events.find(entry=>entry.id===released.event.id);
 assert.ok(event,'the scoped bridge.peg event must match a query about the peg');
 assert.ok(event.changes.some(change=>change.field==='flags.bridgeSlab'&&change.after==='fallen'));
 assert.match(event.outcome,/falls|fell|crashes|masonry/i);
});
