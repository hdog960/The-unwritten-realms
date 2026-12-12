import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,loadGame} from '../game.js';
import {resolveActionReference,canonicalReferenceHistory} from '../action-references.js';

// Engine tests use supplied interpretations where noted; they do not claim
// that a language model can produce those interpretations.
const act=(state,input)=>applyAction(state,input).state;
const paths={
  crossroads:[],valley:['Follow the bell'],bridge:['Approach the bridge'],
  forest:['Enter the forest'],camp:['Enter the forest','Follow the smoke'],
  chapel:['Follow the bell','Enter the chapel'],tower:['Enter the forest','Follow the tracks to the tower'],
  fortress:['Approach the bridge','Pay the ogre three crowns','Cross toward the keep'],
  vault:['Approach the bridge','Pay the ogre three crowns','Cross toward the keep','Force the hatch','Descend to the vault']
};
const at=scene=>{
  const state=paths[scene].reduce(act,newGame());
  assert.equal(state.scene,scene);
  return state;
};
const proposal=(...steps)=>({version:2,mode:'attempt',
  clauses:Object.fromEntries(steps.map((_,index)=>['s'+index,'attempt'])),
  steps:steps.map(([capability,target],index)=>({source:'s'+index,capability,target}))});
const propose=(state,input,...steps)=>applyActionPlan(state,input,proposal(...steps));
const targets=result=>(result.steps||[]).map(step=>step.resolvedTarget||step.target);
const physical=state=>({scene:state.scene,hp:state.hp,gold:state.gold,inventory:state.inventory,
  ogre:state.flags.ogre,ogrePosition:state.flags.ogrePosition,slab:state.flags.bridgeSlab,
  peg:state.flags.bridgePeg,ending:state.flags.ending});
const reload=state=>{const save=structuredClone(state);save.history=[];return loadGame(JSON.stringify(save));};

for(const [scene,first,input,target] of [
  ['bridge','Study the crank','I look at him.','bridge.ogre'],
  ['camp','Examine the charts','I look at her.','camp.mara']
])test(`a personal reference after object focus addresses the present person in ${scene}`,()=>{
  const before=act(at(scene),first),result=applyAction(before,input);
  assert.equal(result.freeform,false);
  assert.deepEqual(targets(result),[target]);
  assert.equal(result.state.flags.focusId,target);
  assert.deepEqual(physical(result.state),physical(before));
  const question=applyAction(before,scene==='bridge'?'What can I see about him?':'What can I see about her?');
  assert.match(question.outcome,scene==='bridge'?/gorren/i:/mara/i);
  assert.deepEqual(physical(question.state),physical(before));
});

test('the same typed identity is used by the deterministic and supplied-plan paths',()=>{
  const before=act(at('bridge'),'Inspect the hoist');
  for(const requested of ['here','bridge.hoist']){
    const result=propose(before,'Look at him',['observe',requested]);
    assert.deepEqual(targets(result),['bridge.ogre']);
    assert.equal(result.steps[0].target,requested,'the original proposal remains reviewable');
    assert.equal(result.steps[0].resolvedTarget,'bridge.ogre');
    assert.ok(result.event.entities.includes('bridge.ogre'),'actual identity is durable evidence');
    assert.deepEqual(physical(result.state),physical(before));
  }
});

test('each compound step resolves its own source after the preceding observation',()=>{
  const before=at('bridge'),input='Examine the brake and look at him.';
  for(const result of [applyAction(before,input),propose(before,input,['observe','bridge.hoist'],['observe','here'])]){
    assert.deepEqual(targets(result),['bridge.hoist','bridge.ogre']);
    assert.match(result.steps[0].source,/brake/i);
    assert.doesNotMatch(result.steps[0].source,/him/i);
    assert.match(result.steps[1].source,/him/i);
    assert.equal(result.state.turn,before.turn+1);
    assert.equal(result.state.history.filter(entry=>entry.role==='player'&&entry.text===input).length,1);
  }
});

test('object attention remains available after person attention and save/reload',()=>{
  let state=act(at('camp'),'Inspect the charts');
  state=act(state,'Inspect Mara');
  assert.equal(state.flags.focusId,'camp.mara');
  for(const before of [state,reload(state)]){
    const result=applyAction(before,'Look at it again');
    assert.deepEqual(targets(result),['camp.charts']);
    assert.deepEqual(physical(result.state),physical(before));
  }
});

test('intermediate attention persists when a compound turn returns to its starting focus',()=>{
  const before=act(at('camp'),'Inspect Mara');
  const result=applyAction(before,'Look at the charts and look at her');
  assert.deepEqual(targets(result),['camp.charts','camp.mara']);
  assert.equal(result.state.flags.focusId,before.flags.focusId);
  assert.deepEqual(result.state.flags,before.flags,'the final material state really is unchanged');
  assert.ok(result.event,'canonical intermediate references must not disappear with an unchanged final snapshot');
  assert.deepEqual(result.event.changes,[]);
  const saved=reload(result.state);
  assert.ok(saved,'a reference-only event retains the existing save format');
  assert.deepEqual(targets(applyAction(saved,'Look at it')),['camp.charts']);
});

test('repeated target chronology survives a compound turn and save/reload',()=>{
  const before=at('camp');
  const result=propose(before,'Inspect the pot; inspect the charts; inspect the pot; inspect Mara.',
    ['observe','camp.pot'],['observe','camp.charts'],['observe','camp.pot'],['observe','camp.mara']);
  assert.deepEqual(targets(result),['camp.pot','camp.charts','camp.pot','camp.mara']);
  assert.deepEqual(result.event.referenceTrail,['camp.pot','camp.charts','camp.pot','camp.mara'],
    'the canonical ordered trail must preserve repeated identities');
  const state=reload(result.state);
  assert.ok(state);
  assert.deepEqual(targets(applyAction(state,'Look at it again')),['camp.pot']);
  assert.deepEqual(physical(state),physical(before));
});

test('older event entity sets do not invent a target order that was never saved',()=>{
  const result=propose(at('camp'),'Inspect the pot; inspect the charts; inspect the pot; inspect Mara.',
    ['observe','camp.pot'],['observe','camp.charts'],['observe','camp.pot'],['observe','camp.mara']);
  delete result.state.memory.events.at(-1).referenceTrail;
  const older=reload(result.state);
  assert.ok(older,'the optional field is backward compatible');
  const reference=resolveActionReference(actionContext(older),'Look at it again',{capability:'observe'});
  assert.equal(reference.status,'ambiguous');
  assert.deepEqual(new Set(reference.candidates),new Set(['camp.pot','camp.charts']));
  assert.match(reference.reason,/older record does not preserve their order/i);
  const broad=applyAction(older,'Look at it again');
  assert.deepEqual(targets(broad),['camp.scene'],'a generic view may be useful, but cannot pretend a specific identity is known');
  assert.match(broad.outcome,/does not identify a particular object/i);
  const supplied=propose(older,'Look at it again',['observe','camp.pot']);
  assert.equal(supplied.executedSteps,0,'the model cannot supply missing chronology');
  assert.deepEqual(physical(supplied.state),physical(older));
});

test('the optional ordered reference trail is strictly validated on reload',()=>{
  const result=propose(at('camp'),'Inspect the pot; inspect Mara.',
    ['observe','camp.pot'],['observe','camp.mara']);
  for(const malformed of ['camp.pot',[null],[123],[['camp.pot']],['constructor'],['camp.unrecorded'],Array(33).fill('camp.pot')]){
    const save=structuredClone(result.state);
    save.memory.events.at(-1).referenceTrail=malformed;
    assert.equal(loadGame(JSON.stringify(save)),null,'malformed, unrecorded, or oversized trail: '+JSON.stringify(malformed));
  }
  assert.ok(reload(result.state),'the real engine-authored trail remains loadable');
});

test('neutral it remains valid for an authored creature and the undiscovered sound',()=>{
  const gorren=act(at('bridge'),'Inspect Gorren');
  assert.deepEqual(targets(applyAction(gorren,'Look at it')),['bridge.ogre']);
  const start=newGame(),result=applyAction(start,'Peek my head out to see what it is');
  assert.deepEqual(targets(result),['crossroads.noise']);
  assert.equal(start.flags.noiseInvestigated,false);
  assert.equal(result.state.flags.noiseInvestigated,true);
});

for(const [scene,target] of [
  ['crossroads','crossroads.pines'],['valley','valley.reeds'],['forest','forest.tracks'],
  ['forest','forest.pines'],['fortress','fortress.banners'],['camp','camp.charts'],
  ['vault','vault.inscriptions'],['vault','vault.rings'],['camp','inventory.dried_rations']
])test(`a known plural referent survives a local save/reload: ${target}`,()=>{
  const state=at(scene),entity=actionContext(state).entities.find(item=>item.id===target);
  assert.equal(entity.referenceNumber,'plural');
  const observed=propose(state,'Examine '+entity.label,['observe',target]);
  assert.deepEqual(targets(observed),[target]);
  const before=reload(observed.state),result=applyAction(before,'Look at them again');
  assert.deepEqual(targets(result),[target]);
  assert.deepEqual(physical(result.state),physical(before));
  assert.deepEqual(targets(applyAction(before,'Look at it again')),[target],'collective it also remains valid');
});

test('a consumed plural referent cannot become a different group or person',()=>{
  let state=act(at('camp'),'Inspect my rations');
  state=propose(state,'Eat the rations',['eat','inventory.dried_rations']).state;
  assert.equal(state.inventory.includes('Dried rations'),false);
  state=reload(state);
  const reference=resolveActionReference(actionContext(state),'Look at them',{capability:'observe'});
  assert.equal(reference.status,'missing');
  const result=propose(state,'Look at them',['observe','camp.charts']);
  assert.equal(result.executedSteps,0);
  assert.match(result.outcome,/no longer available/i);
  assert.deepEqual(physical(result.state),physical(state));
});

test('a later step revalidates references after an earlier item-consuming action',()=>{
  const before=act(at('camp'),'Inspect my rations');
  const result=propose(before,'Eat the rations, then look at them.',
    ['eat','inventory.dried_rations'],['observe','here']);
  assert.deepEqual(targets(result),['inventory.dried_rations']);
  assert.equal(result.state.inventory.includes('Dried rations'),false);
  assert.match(result.outcome,/no longer available/i);
  assert.equal(result.state.flags.focusId,'inventory.dried_rations','no unrelated referent replaced the consumed group');
});

test('explicit nouns, possessions, and local qualifiers keep their named targets',()=>{
  for(const [scene,input,target] of [
    ['bridge','Look at the chain beside him.','bridge.chain'],
    ['bridge','Inspect his club.','bridge.club'],
    ['camp','Observe her charts.','camp.charts'],
    ['chapel','From here, examine the bell.','chapel.bell'],
    ['tower','Standing here, inspect the chart.','tower.chart']
  ]){
    const before=at(scene),reference=resolveActionReference(actionContext(before),input,{capability:'observe'});
    assert.equal(reference.status,'none',input);
    const result=propose(before,input,['observe',target]);
    assert.deepEqual(targets(result),[target],input);
    assert.deepEqual(physical(result.state),physical(before));
  }
});

test('leading modifiers do not make a contextual person the affected object',()=>{
  for(const [scene,input,target] of [
    ['camp','Beside her, examine the campfire.','camp.fire'],
    ['bridge','Near him, inspect the chain.','bridge.chain'],
    ['camp','Standing beside her, inspect the charts.','camp.charts'],
    ['bridge','Behind him I inspect the chain.','bridge.chain']
  ]){
    const before=at(scene);
    assert.equal(resolveActionReference(actionContext(before),input,{capability:'observe'}).status,'none',input);
    const result=propose(before,input,['observe',target]);
    assert.deepEqual(targets(result),[target],input);
    assert.deepEqual(physical(result.state),physical(before));
  }
  const before=at('bridge'),input='Inspect him beside the chain';
  assert.equal(resolveActionReference(actionContext(before),input,{capability:'observe'}).target,'bridge.ogre');
  assert.deepEqual(targets(propose(before,input,['observe','here'])),['bridge.ogre'],
    'a trailing location must not erase the actual personal target');
  const camp=at('camp');
  const unusual='Beside her, scrutinize the campfire.';
  assert.equal(resolveActionReference(actionContext(camp),unusual,{capability:'observe'}).status,'none',
    'an unfamiliar verb must not promote a modifier into the target');
  assert.deepEqual(targets(propose(camp,unusual,['observe','camp.fire'])),['camp.fire']);
  const question='Beside her, what can I learn about the campfire?';
  assert.equal(resolveActionReference(actionContext(camp),question,{capability:'observe'}).status,'none');
  const answer=applyAction(camp,question);
  assert.match(answer.outcome,/forest clearing/i);
  assert.doesNotMatch(answer.outcome,/charts of the night sky nearby/i);
  assert.deepEqual(physical(answer.state),physical(camp));
  assert.equal(resolveActionReference(actionContext(camp),'I scrutinize her beside the campfire',{capability:'observe'}).target,'camp.mara',
    'a direct personal object remains available when there is no uncertain leading qualifier');
});

test('an object pronoun before a modifier remains distinct from a possessive noun phrase',()=>{
  const before=at('camp');
  for(const input of ['I examine her beside the campfire.','I inspect her near the charts.','Look at her beneath the trees.']){
    assert.equal(resolveActionReference(actionContext(before),input,{capability:'observe'}).target,'camp.mara',input);
    const result=propose(before,input,['observe','here']);
    assert.deepEqual(targets(result),['camp.mara'],input);
    assert.deepEqual(physical(result.state),physical(before));
  }
  for(const input of ['Examine her charts.','Inspect her folded charts.','Inspect her journal.']){
    assert.equal(resolveActionReference(actionContext(before),input,{capability:'observe'}).status,'none',input);
  }
  assert.deepEqual(targets(propose(before,'Inspect her folded charts.',['observe','camp.charts'])),['camp.charts']);
});

test('instrument scope cannot replace the affected target, and the original method is still checked',()=>{
  const keep=at('fortress');
  assert.equal(resolveActionReference(actionContext(keep),'Use it to open the hatch',{capability:'open'}).status,'none');
  const bridge=act(at('bridge'),'Inspect the hoist'),input='Inspect him with my sword';
  assert.equal(resolveActionReference(actionContext(bridge),input,{capability:'observe'}).target,'bridge.ogre');
  const result=propose(bridge,input,['observe','here']);
  assert.equal(result.executedSteps,0);
  assert.match(result.outcome,/physical tool or touch method/i);
  assert.match(result.outcome,/gorren/i);
  assert.deepEqual(physical(result.state),physical(bridge));
  const leading='With my sword, inspect him';
  assert.equal(resolveActionReference(actionContext(bridge),leading,{capability:'observe'}).target,'bridge.ogre');
  const leadingResult=propose(bridge,leading,['observe','here']);
  assert.equal(leadingResult.executedSteps,0);
  assert.match(leadingResult.outcome,/physical tool or touch method/i);
  assert.match(leadingResult.outcome,/gorren/i);
  assert.deepEqual(physical(leadingResult.state),physical(bridge));
  const named='With my sword, inspect the chain';
  assert.equal(resolveActionReference(actionContext(bridge),named,{capability:'observe'}).status,'none');
  const namedResult=propose(bridge,named,['observe','bridge.chain']);
  assert.equal(namedResult.executedSteps,0,'leading instrument text remains part of method validation');
  assert.match(namedResult.outcome,/physical tool or touch method/i);
  assert.deepEqual(physical(namedResult.state),physical(bridge));
});

test('an unestablished neutral reference gives a labeled broad view rather than an arbitrary object',()=>{
  const before=at('camp');
  for(const result of [applyAction(before,'I examine it carefully'),propose(before,'I examine it carefully',['observe','here'])]){
    assert.deepEqual(targets(result),['camp.scene']);
    assert.match(result.outcome,/does not identify a particular object/i);
    assert.equal(result.state.flags.focusId,null);
    assert.deepEqual(physical(result.state),physical(before));
  }
  for(const target of ['camp.fire','camp.mara']){
    const result=propose(before,'I examine it carefully',['observe',target]);
    assert.equal(result.executedSteps,0,'the model may not assign an arbitrary known identity');
    assert.equal(result.recordedClarification,true);
    assert.deepEqual(physical(result.state),physical(before));
  }
});

test('identity is resolved before affordance and cannot turn a hoist reference into its release peg',()=>{
  let state=act(at('bridge'),'Inspect the hoist');
  state=propose(state,'Warn Gorren',['warn','bridge.ogre']).state;
  const result=propose(state,'I remove it',['release','bridge.peg']);
  assert.equal(result.executedSteps,0);
  assert.match(result.outcome,/action is not available for that target/i);
  assert.deepEqual(physical(result.state),physical(state));
  const focused=act(state,'Inspect the retaining peg');
  const released=propose(focused,'I remove it',['release','bridge.peg']);
  assert.equal(released.executedSteps,1);
  assert.equal(released.state.flags.bridgeSlab,'fallen');
  assert.equal(released.state.flags.ogrePosition,'clear');
});

test('a contradictory consequential proposal is rejected rather than silently retargeted',()=>{
  const state=act(at('bridge'),'Inspect Gorren');
  const result=propose(state,'Shoot it',['shoot','bridge.chain']);
  assert.equal(result.executedSteps,0);
  assert.match(result.outcome,/different target from the proposed action/i);
  assert.deepEqual(physical(result.state),physical(state));
});

test('a departed actor remains absent after reload even when another object is focused',()=>{
  let state=act(at('bridge'),'Inspect Gorren');
  state=act(state,'Attack the ogre');
  assert.equal(state.flags.ogre,'fled');
  state=reload(act(state,'Inspect the chain'));
  const result=propose(state,'Look at him',['observe','here']);
  assert.equal(result.executedSteps,0);
  assert.match(result.outcome,/no longer available/i);
  assert.deepEqual(physical(result.state),physical(state));
  assert.equal(result.state.flags.ogre,'fled');
});

test('here and there distinguish current surroundings from a remembered public route',()=>{
  const observed=propose(newGame(),'Look toward the forest route',['observe','route.forest']);
  assert.deepEqual(targets(observed),['route.forest']);
  const state=reload(observed.state);
  assert.equal(resolveActionReference(actionContext(state),'Look there',{capability:'observe'}).target,'route.forest');
  assert.deepEqual(targets(applyAction(state,'Look here')),['crossroads.scene']);
  assert.deepEqual(targets(applyAction(state,'Crouch here')),['self']);
  const moved=act(state,'Enter the forest');
  assert.equal(actionContext(moved).referenceHistory.includes('route.forest'),false);
  assert.notEqual(resolveActionReference(actionContext(moved),'Look there',{capability:'observe'}).target,'route.forest');
});

test('post-arrival observations in a travel turn belong to the new visit after reload',()=>{
  const before=act(at('forest'),'Inspect the tracks');
  const result=propose(before,'Go to the camp; inspect the charts; look at her.',
    ['move','route.camp'],['observe','here'],['observe','here']);
  assert.deepEqual(targets(result),['route.camp','camp.charts','camp.mara']);
  assert.equal(result.state.scene,'camp');
  assert.equal(result.event.scene,'forest','the aggregate event starts in the origin scene');
  assert.deepEqual(result.event.referenceTrail,['camp.charts','camp.mara']);
  const state=reload(result.state);
  assert.ok(state);
  const history=canonicalReferenceHistory(state,actionContext(state).entities);
  assert.equal(JSON.stringify(history).includes('forest.tracks'),false,'the previous visit remains out of scope');
  assert.deepEqual(targets(applyAction(state,'Look at it again')),['camp.charts']);
});

test('decorative prose never creates reference identities or guessed gender',()=>{
  const state=at('camp');
  state.history.push({role:'narrator',text:'A man in purple waves at you. His name is Invented.'});
  const context=actionContext(state);
  assert.equal(resolveActionReference(context,'Look at him',{capability:'observe'}).status,'missing');
  assert.deepEqual(canonicalReferenceHistory(state,context.entities),[]);
  assert.equal(context.entities.some(entity=>entity.label==='Invented'),false);
});

test('multiple compatible people require real attention; an absent prior person is not replaced',()=>{
  // A synthetic public catalog tests identities that the current small chapter
  // does not yet place together. No fixture is injected into the game world.
  const entities=[
    {id:'room.a',label:'First traveler',kind:'actor',visible:true,aliases:['first traveler']},
    {id:'room.b',label:'Second traveler',kind:'actor',visible:true,aliases:['second traveler']},
    {id:'room.box',label:'Box',kind:'object',visible:true,aliases:['box']}
  ];
  const context={entities,focus:'room.box',referenceHistory:[],capabilities:[{id:'observe',targetIds:entities.map(entity=>entity.id)}]};
  assert.equal(resolveActionReference(context,'Inspect him',{capability:'observe'}).status,'ambiguous');
  context.referenceHistory=['room.b'];
  assert.equal(resolveActionReference(context,'Inspect her',{capability:'observe'}).target,'room.b','unknown personal metadata does not invent gender');
  entities[1].visible=false;
  assert.equal(resolveActionReference(context,'Inspect him',{capability:'observe'}).status,'missing');
  context.referenceHistory=[];
  assert.equal(resolveActionReference(context,'Inspect them',{capability:'observe'}).status,'missing','unrelated singular objects are not synthesized into a group');
});
