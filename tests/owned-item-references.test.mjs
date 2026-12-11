import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,loadGame} from '../game.js';
import {resolveActionReference} from '../action-references.js';
import {naturalActionPlan} from '../action-runtime.js';

const mapId='inventory.charcoal_star_map';
const act=(state,text)=>applyAction(state,text).state;
const atCamp=()=>['Walk to the forest','Follow the smoke to camp','Speak to Mara'].reduce(act,newGame());
const target=result=>result.steps?.map(step=>step.resolvedTarget||step.target)||[];
const propose=(state,text,capability,id)=>applyActionPlan(state,text,{version:2,mode:'attempt',
  clauses:{s0:'attempt'},steps:[{source:'s0',capability,target:id}]});
const world=state=>({scene:state.scene,hp:state.hp,gold:state.gold,inventory:state.inventory,
  hunterMap:state.flags.hunterMap,towerLore:state.flags.towerLore,alignmentLearned:state.flags.alignmentLearned,
  ending:state.flags.ending,stewUsed:state.flags.stewUsed,visited:state.visited});

test('explicit carried ownership distinguishes an inventory map from nearby charts',()=>{
  const before=atCamp();
  for(const text of ['Examine my map','Inspect the map in my backpack','Study our charcoal map']){
    const direct=applyAction(before,text),supplied=propose(before,text,'observe','camp.charts');
    for(const result of [direct,supplied]){
      assert.deepEqual(target(result),[mapId],text);
      assert.equal(result.state.flags.focusId,mapId);
      assert.deepEqual(world(result.state),world(before));
      assert.match(result.outcome,/map/i);
      assert.doesNotMatch(result.outcome,/charts of the night sky lie behind Mara/i);
    }
  }
});

test('carried map reading returns its authored landmarks, without granting other lore',()=>{
  const before=atCamp();
  for(const text of ['Read my map','Read the map in my bag','Read our charcoal map']){
    const result=applyAction(before,text);
    assert.deepEqual(target(result),[mapId],text);
    assert.match(result.outcome,/keep/i);
    assert.match(result.outcome,/chapel/i);
    assert.match(result.outcome,/tower/i);
    assert.equal(result.freeform,false);
    assert.deepEqual(world(result.state),world(before));
    assert.doesNotMatch(result.outcome,/three rings must|third moon is marked with a silver ring|moonlight opens what iron cannot/i);
  }
});

test('NPC ownership and ambiguous names do not silently select the readable carried copy',()=>{
  const before=atCamp(),context=actionContext(before);
  assert.equal(resolveActionReference(context,"Inspect Mara's map",{capability:'observe'}).target,'camp.charts');
  assert.deepEqual(target(applyAction(before,"Inspect Mara's map")),['camp.charts']);
  assert.equal(resolveActionReference(context,"Read Mara's map",{capability:'read'}).status,'unavailable');
  assert.equal(resolveActionReference(context,'Read the map',{capability:'read'}).status,'ambiguous');
  assert.equal(naturalActionPlan(before,'Read the map'),null);
  for(const text of ["Read Mara's map",'Read the map']){
    for(const result of [applyAction(before,text),propose(before,text,'read',mapId)]){
      assert.equal(result.executedSteps,0,text);
      assert.deepEqual(world(result.state),world(before));
      assert.match(result.outcome,/not available|whose object/i);
      assert.doesNotMatch(result.outcome,/known routes lead/i);
    }
  }
});

test('a historical map award does not create a currently missing carried item',()=>{
  const before=atCamp();before.inventory=before.inventory.filter(item=>item!=='Charcoal star map');
  assert.equal(before.flags.hunterMap,true);
  assert.equal(resolveActionReference(actionContext(before),'Examine my map',{capability:'observe'}).status,'missing');
  const result=propose(before,'Examine my map','observe','camp.charts');
  assert.equal(result.executedSteps,0);
  assert.match(result.outcome,/carried items.*named possession/i);
  assert.deepEqual(world(result.state),world(before));
});

test('reading retains the actual focused carried object across reload and travel',()=>{
  const before=atCamp(),examined=applyAction(before,'Examine my map');
  const saved=structuredClone(examined.state);saved.history=[];
  const restored=loadGame(JSON.stringify(saved));assert.ok(restored);
  const read=applyAction(restored,'Read it');
  assert.deepEqual(target(read),[mapId]);
  assert.match(read.outcome,/chapel.*tower|tower.*chapel/i);
  assert.deepEqual(world(read.state),world(restored));
  const forest=act(read.state,'Return to the forest');
  const away=applyAction(forest,'Read my map');
  assert.deepEqual(target(away),[mapId]);
  assert.equal(away.state.scene,'forest');
  assert.deepEqual(world(away.state),world(forest));
});

test('an unreadable focused item does not redirect read it to a nearby readable object',()=>{
  const before=act(atCamp(),'Inspect my sword');
  const ref=resolveActionReference(actionContext(before),'Read it',{capability:'read'});
  assert.equal(ref.status,'unavailable');assert.equal(ref.target,'inventory.rusty_sword');
  const result=propose(before,'Read it','read',mapId);
  assert.equal(result.executedSteps,0);
  assert.deepEqual(world(result.state),world(before));
  const start=newGame();
  assert.equal(resolveActionReference(actionContext(start),'Read my sword',{capability:'read'}).status,'unavailable',
    'having no read operation in the scene must not make an unreadable item valid');
});

test('body parts, tool modifiers and source boundaries retain their existing meanings',()=>{
  const start=newGame();
  assert.deepEqual(target(applyAction(start,'Peek my head out to see what it is')),['crossroads.noise']);
  const before=atCamp();
  assert.equal(resolveActionReference(actionContext(before),'With my sword, inspect the charts',{capability:'observe'}).status,'none');
  for(const text of ['Can I read my map?',"I promise Mara that I will read my map later",'I do not read my map']){
    const result=applyAction(before,text);
    assert.equal(result.executedSteps||0,0,text);
    assert.deepEqual(world(result.state),world(before));
    assert.equal(result.state.flags.focusId,before.flags.focusId);
  }
  const proposed=propose(before,'Scrutinize my map','observe','camp.charts');
  assert.deepEqual(target(proposed),[mapId],'unfamiliar wording retains explicit ownership after interpretation');
  assert.deepEqual(world(proposed.state),world(before));
});

test('direct reads of missing or unreadable objects do not leak local readable lore',()=>{
  const tower=['Walk to the forest','Follow the tracks to the tower'].reduce(act,newGame());
  assert.equal(tower.flags.towerLore,false);
  for(const text of ['Read my sword','Read my map','Read the missing scroll','Read the lantern']){
    for(const result of [applyAction(tower,text),propose(tower,text,'read','tower.chart')]){
      assert.deepEqual(world(result.state),world(tower),text);
      assert.equal(result.executedSteps||0,0,text);
      assert.doesNotMatch(result.outcome,/moonlight opens what iron cannot|copied.*alignment|third moon is marked with a silver ring/i,text);
    }
  }
  const water=propose(tower,'Read the water','read','tower.chart');
  assert.equal(water.executedSteps,0);assert.equal(water.state.flags.towerLore,false);
});

test('existing authored reading still reveals only the selected local text',()=>{
  const tower=['Walk to the forest','Follow the tracks to the tower'].reduce(act,newGame());
  const chart=applyAction(tower,'Read the star chart');
  assert.deepEqual(target(chart),['tower.chart']);
  assert.equal(chart.state.flags.towerLore,true);
  assert.match(chart.outcome,/moonlight opens what iron cannot/i);
  const chapel=['Walk to the valley','Enter the chapel'].reduce(act,newGame());
  const bell=applyAction(chapel,'Read the bell');
  assert.deepEqual(target(bell),['chapel.bell']);
  assert.equal(bell.state.flags.bellHeard,true);
  assert.equal(bell.state.flags.towerLore,false);
  const vault=['Approach the bridge','Pay the ogre three crowns','Cross to the keep','Force the hatch','Descend to the vault'].reduce(act,newGame());
  const inscriptions=applyAction(vault,'Read the inscriptions');
  assert.deepEqual(target(inscriptions),['vault.inscriptions']);
  assert.equal(inscriptions.state.flags.alignmentLearned,true);
  assert.equal(inscriptions.state.flags.towerLore,false);
  assert.equal(inscriptions.state.flags.ending,null);
});

test('a known named reading target takes precedence over a different model-selected document',()=>{
  const camp=atCamp(),tower=['Return to the forest','Follow the tracks to the tower'].reduce(act,camp);
  const map=propose(tower,'Read the charcoal map','read','tower.chart');
  assert.deepEqual(target(map),[mapId]);
  assert.equal(map.state.flags.towerLore,false);
  assert.match(map.outcome,/Sunken Chapel/);
  const chart=propose(tower,'Read the star chart','read',mapId);
  assert.deepEqual(target(chart),['tower.chart']);
  assert.equal(chart.state.flags.towerLore,true);
  assert.match(chart.outcome,/Moonlight opens what iron cannot/);
});

test('ordered reading keeps source connectors and established neutral references',()=>{
  const before=atCamp(),text='Read my map, then examine it.';
  const result=applyAction(before,text);
  assert.deepEqual(target(result),[mapId,mapId]);
  assert.equal(result.state.turn,before.turn+1);
  assert.deepEqual(world(result.state),world(before));
});

test('explicit observation and reading cannot substitute a lore-bearing document for another named object',()=>{
  const tower=['Walk to the forest','Follow the tracks to the tower'].reduce(act,newGame());
  for(const [capability,requests] of [
    ['observe',['Examine the lantern','Inspect a missing scroll','Observe the water']],
    ['read',['Read the lantern','Read a missing scroll','Read the water']]
  ])for(const request of requests){
    const result=propose(tower,request,capability,'tower.chart');
    assert.equal(result.state.flags.towerLore,false,request);
    assert.deepEqual(world(result.state),world(tower),request);
    assert.doesNotMatch(result.outcome,/moonlight opens what iron cannot|copied.*alignment|third moon is marked with a silver ring/i,request);
    if(capability==='observe'&&request==='Examine the lantern')assert.deepEqual(target(result),['tower.lantern']);
    else assert.equal(result.executedSteps,0,request);
  }
});
