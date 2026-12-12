import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,loadGame} from '../game.js';
import {resolveActionReference} from '../action-references.js';
import {naturalActionPlan} from '../action-runtime.js';
import {objectOwnership,namedObjectTargets,explicitExcludedTargets} from '../action-sources.js';
import {planningRestrictionsFor,compileTurnConstraints} from '../action-contracts.js';

const mapId='inventory.charcoal_star_map';
const act=(state,text)=>applyAction(state,text).state;
const atCamp=()=>['Walk to the forest','Follow the smoke to camp','Speak to Mara'].reduce(act,newGame());
const target=result=>result.steps?.map(step=>step.resolvedTarget||step.target)||[];
const propose=(state,text,capability,id)=>applyActionPlan(state,text,{version:2,mode:'attempt',
  clauses:{s0:'attempt'},steps:[{source:'s0',capability,target:id}]});
const world=state=>({scene:state.scene,hp:state.hp,gold:state.gold,inventory:state.inventory,
  hunterMap:state.flags.hunterMap,towerLore:state.flags.towerLore,alignmentLearned:state.flags.alignmentLearned,
  ending:state.flags.ending,stewUsed:state.flags.stewUsed,visited:state.visited});
const unchangedRejection=(before,result,label)=>{
  assert.equal(result.executedSteps,0,label);
  assert.deepEqual(target(result),[],label);
  assert.equal(result.event,null,label);
  for(const field of ['scene','hp','gold','inventory','flags','visited','journal','memory'])
    assert.deepEqual(result.state[field],before[field],label+' preserves '+field);
};
const scopedPlan=(state,text,steps)=>{
  const context=actionContext(state,text);
  return {context,plan:{version:2,mode:'attempt',
    clauses:Object.fromEntries(context.sourceClauses.map(source=>[source.id,source.guard||'attempt'])),
    steps:steps.map(([source,capability,target])=>({source:'s'+source,capability,target}))}};
};

test('explicit carried ownership distinguishes an inventory map from nearby charts',()=>{
  const before=atCamp();
  for(const text of ['Examine my map','Inspect the map in my backpack','Study our charcoal map']){
    unchangedRejection(before,propose(before,text,'observe','camp.charts'),text+' rejects the v2 target substitution');
    const direct=applyAction(before,text),supplied=propose(before,text,'observe',mapId);
    // The strict precommit policy is source-bound v2 behavior. Legacy plans
    // retain their existing sensory reference resolution at execution.
    const legacy=applyActionPlan(before,text,{mode:'attempt',steps:[{capability:'observe',target:'camp.charts'}]});
    for(const result of [direct,supplied,legacy]){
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
  unchangedRejection(before,proposed,'unfamiliar wording cannot authorize a different owned target');
  const matching=propose(before,'Scrutinize my map','observe',mapId);
  assert.deepEqual(target(matching),[mapId],'unfamiliar wording retains explicit ownership with the correct proposal');
  assert.deepEqual(world(matching.state),world(before));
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

test('v2 rejects a substituted document while correct named reading proposals still execute',()=>{
  const camp=atCamp(),tower=['Return to the forest','Follow the tracks to the tower'].reduce(act,camp);
  unchangedRejection(tower,propose(tower,'Read the charcoal map','read','tower.chart'),'the carried map cannot become the local chart');
  unchangedRejection(tower,propose(tower,'Read the star chart','read',mapId),'the local chart cannot become the carried map');
  const map=propose(tower,'Read the charcoal map','read',mapId);
  assert.deepEqual(target(map),[mapId]);
  assert.equal(map.state.flags.towerLore,false);
  assert.match(map.outcome,/Sunken Chapel/);
  const chart=propose(tower,'Read the star chart','read','tower.chart');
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
    unchangedRejection(tower,result,request);
  }
  const lantern=propose(tower,'Examine the lantern','observe','tower.lantern');
  assert.deepEqual(target(lantern),['tower.lantern']);assert.equal(lantern.executedSteps,1);
  assert.deepEqual(world(lantern.state),world(tower));
  assert.doesNotMatch(lantern.outcome,/moonlight opens what iron cannot|third moon is marked with a silver ring/i);
});

test('owned restrictions and perception use the same current owner identity',()=>{
  const state=atCamp(),context=actionContext(state);
  for(const [name,id] of [["Mara's charts",'camp.charts'],['Mara’s map','camp.charts'],
    ["the hunter's pot",'camp.pot'],['her map','camp.charts'],['my map',mapId],
    ['our own map',mapId],['the map in my own pack',mapId]]){
    assert.deepEqual(namedObjectTargets(context.entities,name).targetIds,[id],name);
    assert.equal(resolveActionReference(context,'Inspect '+name,{capability:'observe',namedTargets:true}).target,id,name);
    assert.deepEqual(explicitExcludedTargets('Inspect the fire, not '+name,context.entities),[id],name);
  }
  const read=propose(state,'Read the map in my own pack','read',mapId);
  assert.deepEqual(target(read),[mapId]);assert.deepEqual(world(read.state),world(state));
});

test('Mara chart restrictions filter proposed attention while permitting the carried map read',()=>{
  const before=atCamp(),text="Read my map, leaving Mara's charts alone.";
  const {context,plan}=scopedPlan(before,text,[[0,'read',mapId]]);
  const restrictions=planningRestrictionsFor(context);
  assert.deepEqual(restrictions[0].restrictions,[{leaveAlone:['camp.charts']}]);
  assert.ok(restrictions[0].forbidden.some(step=>step.capability==='observe'&&step.target==='camp.charts'));
  assert.ok(!restrictions[0].forbidden.some(step=>step.target===mapId));
  for(const result of [applyActionPlan(before,text,plan),applyAction(before,'Read my map')]){
    assert.equal(result.executedSteps,1,result.outcome);assert.deepEqual(target(result),[mapId]);
    assert.match(result.outcome,/Ashen Keep.*Sunken Chapel.*Starwatch Tower/);
    assert.deepEqual(world(result.state),world(before));
  }
  const extra={...plan,steps:[...plan.steps,{source:'s0',capability:'observe',target:'camp.charts'}]};
  const blocked=applyActionPlan(before,text,extra);
  assert.equal(blocked.executedSteps,0);assert.deepEqual(world(blocked.state),world(before));
  assert.deepEqual(blocked.state.memory,before.memory);
  // Deterministic replay of the known failed source wording: the second
  // source must read the established carried referent while keeping position.
  const recorded="I want to make sense of the charcoal map I'm carrying. Read it where I stand, leaving Mara's charts alone.";
  const known=scopedPlan(before,recorded,[[0,'read',mapId],[1,'read',mapId]]);
  const repeated=applyActionPlan(before,recorded,known.plan);
  assert.equal(repeated.executedSteps,2,repeated.outcome);assert.deepEqual(target(repeated),[mapId,mapId]);
  assert.deepEqual(world(repeated.state),world(before));
  assert.equal(repeated.state.flags.posture,before.flags.posture);
});

test('a restriction on my map never excludes Mara charts with the same map alias',()=>{
  const before=atCamp();
  for(const text of ["Inspect Mara's charts, not my map.","Inspect Mara's charts, leaving my map alone."]){
    const {plan}=scopedPlan(before,text,[[0,'observe','camp.charts']]);
    const result=applyActionPlan(before,text,plan);
    assert.equal(result.executedSteps,1,text+' '+result.outcome);
    assert.deepEqual(target(result),['camp.charts']);assert.deepEqual(world(result.state),world(before));
    assert.doesNotMatch(result.outcome,/You spread out your charcoal map/);
  }
  const text="Leave my map alone. Inspect Mara's charts.",{context,plan}=scopedPlan(before,text,[[1,'observe','camp.charts']]);
  const compiled=compileTurnConstraints(before,text,context.sourceClauses,plan);
  assert.equal(compiled.allowed,true,compiled.reason);assert.deepEqual(compiled.rules[0].targetIds,[mapId]);
  const wrong={...plan,steps:[{source:'s1',capability:'read',target:mapId}]};
  assert.equal(compileTurnConstraints(before,text,context.sourceClauses,wrong).allowed,false);
});

test('a locally owned pot restriction preserves carried food consumption and excludes only the pot',()=>{
  const before=atCamp();before.hp=25;
  const text="Eat my rations; leave Mara's pot alone.",{context,plan}=scopedPlan(before,text,[[0,'eat','inventory.dried_rations']]);
  assert.deepEqual(planningRestrictionsFor(context)[0].restrictions,[{leaveAlone:['camp.pot']}]);
  const result=applyActionPlan(before,text,plan);
  assert.equal(result.executedSteps,1,result.outcome);assert.equal(result.state.hp,30);
  assert.equal(result.state.inventory.includes('Dried rations'),false);
  assert.equal(result.state.flags.stewUsed,false);assert.equal(result.state.scene,before.scene);
  assert.equal(result.state.inventory.includes('Charcoal star map'),true);
});

test('missing or ambiguous owners and missing carried items cannot bind a different possession',()=>{
  const before=atCamp(),context=actionContext(before);
  for(const name of ["Gorren's map",'his map',"Mara's map in my pack"]){
    assert.notEqual(namedObjectTargets(context.entities,name).status,'resolved',name);
    const text='Leave '+name+' alone. Read my map.',{context:scoped,plan}=scopedPlan(before,text,[[1,'read',mapId]]);
    const result=applyActionPlan(before,text,plan);
    assert.equal(result.executedSteps,0,name);assert.deepEqual(world(result.state),world(before));
    assert.equal(compileTurnConstraints(before,text,scoped.sourceClauses,plan).allowed,false);
    assert.deepEqual(planningRestrictionsFor(scoped),[],'an unresolved owner must not create a ban on every map');
  }
  const missing=structuredClone(before);missing.inventory=missing.inventory.filter(item=>item!=='Charcoal star map');
  const text="Leave my map alone. Inspect Mara's charts.",{plan}=scopedPlan(missing,text,[[1,'observe','camp.charts']]);
  assert.equal(applyActionPlan(missing,text,plan).executedSteps,0);
  assert.deepEqual(namedObjectTargets(actionContext(missing).entities,'my map').targetIds,[]);
  const ambiguous=structuredClone(context);
  ambiguous.entities.push({id:'camp.other',label:'Another hunter',kind:'actor',visible:true,
    aliases:['hunter'],pronouns:['she','her','they','them']});
  for(const name of ["the hunter's map",'her map']){
    assert.equal(objectOwnership(ambiguous.entities,name).status,'ambiguous',name);
    assert.equal(resolveActionReference(ambiguous,'Read '+name,{capability:'read'}).status,'ambiguous',name);
  }
  const generic='Leave the map alone. Inspect the fire.',bound=scopedPlan(before,generic,[[1,'observe','camp.fire']]);
  assert.equal(compileTurnConstraints(before,generic,bound.context.sourceClauses,bound.plan).allowed,false);
});

test('whole-turn action refusals retain owner scope instead of becoming bans on every readable item',()=>{
  const before=atCamp();
  for(const [restriction,request,capability,id,excluded] of [
    ["Mara's map",'Read my map','read',mapId,'camp.charts'],
    ['my map',"Inspect Mara's charts",'observe','camp.charts',mapId]
  ]){
    const text='Never read '+restriction+' during this turn. '+request+'.';
    const {context,plan}=scopedPlan(before,text,[[1,capability,id]]),rules=planningRestrictionsFor(context);
    assert.deepEqual(rules[0].restrictions[0].targets,[excluded]);
    assert.ok(!rules[0].forbidden.some(step=>step.target===id));
    const result=applyActionPlan(before,text,plan);
    assert.equal(result.executedSteps,1,result.outcome);assert.deepEqual(target(result),[id]);
  }
  const text="Never read Gorren's map during this turn. Read my map.",{context,plan}=scopedPlan(before,text,[[1,'read',mapId]]);
  assert.deepEqual(planningRestrictionsFor(context),[]);
  assert.equal(applyActionPlan(before,text,plan).executedSteps,0);
});

test('owner binding preserves attached source scope, protected speech and sequential attention',()=>{
  const before=atCamp(),text="Read my map, leaving Mara's charts alone. Inspect Mara's charts.";
  const {context,plan}=scopedPlan(before,text,[[0,'read',mapId],[1,'observe','camp.charts']]);
  const compiled=compileTurnConstraints(before,text,context.sourceClauses,plan);
  assert.equal(compiled.allowed,true,compiled.reason);
  assert.deepEqual(compiled.rules[0].scope,{kind:'source',sourceId:'s0'});
  const result=applyActionPlan(before,text,plan);
  assert.equal(result.executedSteps,2,result.outcome);assert.deepEqual(target(result),[mapId,'camp.charts']);
  assert.equal(result.state.flags.focusId,'camp.charts');assert.deepEqual(world(result.state),world(before));
  for(const first of ['I say "Leave my map alone throughout this turn."',
    "I promise Mara to leave her charts alone.","If I return, I will leave Mara's charts alone."]){
    const protectedText=first+" Inspect Mara's charts.",bound=scopedPlan(before,protectedText,[[1,'observe','camp.charts']]);
    const restrictions=compileTurnConstraints(before,protectedText,bound.context.sourceClauses,bound.plan);
    assert.equal(restrictions.allowed,true,first+' '+restrictions.reason);assert.deepEqual(restrictions.rules,[],first);
  }
});
