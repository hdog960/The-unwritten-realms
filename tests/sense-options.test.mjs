import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {observationDetail,senseOptions} from '../sense-options.js';
import {mayInterpret,meaningTask} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';

const options=s=>senseOptions(s,getSceneAffordances(s).entities);
const play=(s,...actions)=>actions.reduce((before,text)=>loadGame(JSON.stringify(applyAction(before,text).state)),s);
const select=(s,id)=>options(s).find(row=>row.id===id);
const run=(s,id)=>applyAction(s,select(s,id).command);
const road=newGame();
const forest=play(road,'Enter forest');
const camp=play(forest,'Follow smoke');
const tower=play(forest,'Go to tower');
const bridge=play(road,'Approach bridge');
const valley=play(road,'Follow the bell');
const chapel=play(valley,'Enter chapel');
const sluice=play(forest,'Collect a sturdy branch','Return to the road','Follow the bell',
  'Probe the water with my branch and enter the chapel','Take the relic','Probe the water with my branch. Enter the Bellrace.');
const keep=play(sluice,'Study the marks and turn the wheel clockwise','Climb to the keep');
const vault=play(keep,'Descend to the vault');

test('every sensory choice resolves against visible objects and preserves resources',()=>{
  const states=[road,forest,camp,tower,bridge,valley,chapel,sluice,keep,vault];
  assert.deepEqual(states.map(s=>s.scene),['crossroads','forest','camp','tower','bridge','valley','chapel','sluice','fortress','vault']);
  for(const s of [...states,play(road,'Hide'),play(road,'Look behind me'),play(bridge,'Inspect the chain'),
    play(camp,'Talk to Mara','Eat the stew'),play(tower,'Read the chart','Light the lantern'),
    play(valley,'Inspect reeds','Take one crown'),play(valley,'Inspect reeds','Take the bowl'),
    play(chapel,'Take the charm'),play(sluice,'Turn the wheel clockwise')]){
    const old=structuredClone(s),rows=options(s);
    assert.ok(rows.length>0&&rows.length<=13,s.scene);
    assert.equal(new Set(rows.map(row=>row.id)).size,rows.length);
    for(const row of rows){
      const key=s.scene+' '+row.id;
      assert.match(row.id,/^[a-z_]{1,24}$/);
      assert.ok(row.label.length<=60,key);
      assert.match(row.command,row.anchor,key);
      const r=applyAction(s,row.command);
      assert.ok(!r.recordedClarification&&!r.freeform&&!r.pendingQuestions?.length,key);
      assert.deepEqual(r.steps.map(x=>x.capability+' '+(x.resolvedTarget||x.target)),row.ops,key);
      assert.equal(r.steps.length,1);
      assert.notEqual(r.steps[0].succeeded,false,key);
      const saved=structuredClone(r.state);
      const detail=observationDetail(s,r.state,row);
      assert.equal(typeof detail,'string',key);
      if(!['look','wait'].includes(row.kind))assert.equal(detail,'',key);
      assert.deepEqual(r.state,saved,key);
      assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state,key);
      for(const field of ['scene','hp','gold','inventory'])assert.deepEqual(r.state[field],s[field],key);
      for(const field of ['posture','coverId','combatReady','towerSignal','sluiceOpen','ogre','bridgeSlab','crownsTaken','ending'])
        assert.equal(r.state.flags[field],s.flags[field],key);
    }
    assert.deepEqual(s,old);
  }
});

test('only the witnessed departure adds prints to a view of the road',()=>{
  for(const id of ['look_back','wait_watch']){
    const hidden=play(road,'Hide','Listen behind me');
    const seen=run(hidden,id).state;
    const choice=select(hidden,id);
    assert.match(observationDetail(hidden,seen,choice),/split hoofprints/i);
    assert.equal(observationDetail(hidden,hidden,choice),'');
    assert.equal(observationDetail(hidden,seen,select(hidden,'hear_snap')),'');
    assert.equal(observationDetail(seen,run(seen,id).state,choice),'');
    assert.equal(observationDetail(seen,run(seen,'find_tracks').state,select(seen,'find_tracks')),'');
  }
});

test('a close look identifies the stew only while a serving remains',()=>{
  const empty=play(camp,'Talk to Mara','Eat the stew');
  const pot=select(camp,'view_pot');
  const inspected=run(camp,'view_pot').state;
  const finished=run(empty,'view_pot').state;
  assert.match(observationDetail(camp,inspected,pot),/thick.*fried onions/i);
  assert.match(observationDetail(empty,finished,pot),/empty.*cooling/i);
  assert.equal(observationDetail(camp,finished,pot),'');
  assert.equal(observationDetail(camp,inspected,select(camp,'view_fire')),'');
  assert.equal(observationDetail(camp,run(camp,'view_fire').state,pot),'');
  assert.equal(observationDetail(road,inspected,pot),'');
});

test('surface details stop short of hidden contents, readings and soundings',()=>{
  for(const [s,id,visible,hidden] of [
    [valley,'view_water',/foam.*chapel/i,/bowl|crowns|gravel|depth/i],
    [tower,'view_chart',/gears/i,/silver ring|moonlight|alignment/i],
    [vault,'view_pool',/ripples/i,/bottom|depth|ledge|alignment/i]
  ]){
    const after=run(s,id).state;
    const choice=select(s,id);
    const detail=observationDetail(s,after,choice);
    assert.match(detail,visible);
    assert.doesNotMatch(detail,hidden);
    assert.equal(observationDetail(s,after,{...choice,kind:'peek'}),'');
  }
  const sealed=play(vault,'Read the inscriptions','Seal the moon beacon');
  assert.equal(sealed.flags.ending,'sealed');
  assert.equal(observationDetail(sealed,run(sealed,'view_pool').state,select(sealed,'view_pool')),'');
});

test('surface contact at the chapel reveals the pull without completing a second sounding',()=>{
  const afterValley=play(forest,'Take the branch','Go to the road','Go to the valley',
    'Sound the water with my branch','Go to the chapel');
  assert.ok(afterValley.flags.probeValley&&!afterValley.flags.probeChapel);
  for(const [s,raw,id,method] of [
    [chapel,'Dip just my fingertips beside the altar. Can I feel a pull there?','touch_water','hand'],
    [afterValley,'I gently sweep my hand through the flooded steps.','touch_water','hand'],
    [afterValley,'I trail the end of the stick in the shallows, barely breaking the surface.','skim_water','dip']
  ]){
    assert.ok(mayInterpret(s,raw,applyAction(s,raw)));
    const acts=meaningTask(s,raw).decode({finishReason:'stop',text:JSON.stringify({acts:[id]})});
    const r=resolveMeaning(s,raw,acts);
    assert.deepEqual(r.steps.map(x=>[x.method,x.target]),[[method,'chapel.water']]);
    assert.match(r.outcome,method==='hand'?/current tugs at your fingertips.*under the altar/i:/foam.*under the altar/i);
    assert.doesNotMatch(r.outcome,/depth|bottom|feet|Bellrace|passage/i);
    const saved=loadGame(JSON.stringify(r.state));
    assert.equal(saved.scene,'chapel');
    assert.equal(saved.history.at(-1).canonical,r.outcome);
    assert.deepEqual(saved.inventory,s.inventory);
    assert.deepEqual(saved.journal,s.journal);
    for(const field of ['probeValley','probeChapel','sawUndertow','sluiceOpen'])
      assert.equal(saved.flags[field],s.flags[field]);
  }
  const contact={kind:'touch',id:'touch_water',command:'Dip my fingers in the water'};
  for(const action of ['Listen to the water','Inspect the water','Skim the water with my branch','Sound the water with my branch'])
    assert.equal(observationDetail(afterValley,play(afterValley,action),contact),'');
  assert.equal(observationDetail(valley,play(valley,contact.command),contact),'');
});

test('unknown contents stay off the menu, and methods reveal different amounts',()=>{
  assert.equal(select(valley,'view_bowl'),undefined);
  assert.doesNotMatch(options(valley).map(x=>x.label).join(' '),/bowl|crowns|coins/);
  for(const id of ['hear_reeds','glance_reeds','view_current']){
    const r=run(valley,id);
    assert.doesNotMatch(r.outcome,/bowl|crowns|coins/);
    assert.equal(r.state.flags.reedsInspected,false);
  }
  const looked=run(valley,'study_reeds').state;
  assert.ok(looked.flags.reedsInspected&&!looked.flags.reedsSearchPerformed);
  assert.ok(run(valley,'part_reeds').state.flags.reedsSearchPerformed);
  assert.match(run(looked,'view_bowl').outcome,/three old crowns/i);
  assert.equal(select(play(looked,'Take the bowl'),'view_bowl'),undefined);
  assert.equal(select(bridge,'view_peg'),undefined);
  assert.ok(select(run(bridge,'view_brake').state,'view_peg'));
});

test('listening and waiting in cover have different visual consequences',()=>{
  const hidden=play(road,'Hide');
  assert.equal(select(hidden,'find_tracks'),undefined);
  const listened=run(hidden,'hear_snap');
  assert.doesNotMatch(listened.outcome,/deer/);
  assert.equal(listened.state.flags.noiseInvestigated,false);
  const watched=run(listened.state,'wait_watch');
  assert.equal(watched.state.flags.coverId,'crossroads.cover');
  assert.match(watched.outcome,/in cover.*deer.*bounds away/);
  assert.match(run(watched.state,'find_tracks').outcome,/hoofprints/);
  assert.match(run(watched.state,'look_back').outcome,/long gone/);
});

test('an explicit reading grants lore, viewing only the surface does not',()=>{
  for(const [s,view,read,flag] of [[tower,'view_chart','read_chart','towerLore'],
    [sluice,'view_marks','read_marks','sluiceStudied'],[vault,'view_wall','read_wall','alignmentLearned']]){
    const viewed=run(s,view);
    assert.ok(!viewed.state.flags[flag]);
    const studied=run(viewed.state,read);
    assert.ok(studied.state.flags[flag]);
  }
  assert.equal(run(vault,'view_rings').state.flags.alignmentLearned,false);
});

test('scent, age and hearing return local evidence without hidden discoveries',()=>{
  assert.match(run(camp,'smell_camp').outcome,/onions/);
  assert.match(run(play(camp,'Talk to Mara','Eat the stew'),'smell_camp').outcome,/empty pot/);
  assert.match(run(forest,'age_tracks').outcome,/rain.*recent/);
  const heard=run(chapel,'hear_water');
  assert.match(heard.outcome,/hollow gulp/);
  assert.ok(!heard.state.flags.probeChapel&&!heard.state.flags.sawUndertow);
  assert.match(run(bridge,'look_down').outcome,/river.*ravine/);
  assert.ok(!run(bridge,'look_down').state.flags.bridgeInspected);
});

test('a close look confirms the loose charm can be lifted while leaving it in its case',()=>{
  const text='I check the charm without lifting it.';
  const r=resolveMeaning(chapel,text,['view_charm']);
  assert.deepEqual(r.steps.map(step=>step.capability+' '+step.target),['observe chapel.charm']);
  assert.match(r.outcome,/charm.*open reliquary.*loose.*within reach.*leave it there/i);
  assert.deepEqual(r.state.inventory,chapel.inventory);
  for(const flag of ['chapelRelic','bellState','vaultOpen'])assert.equal(r.state.flags[flag],chapel.flags[flag]);
  assert.equal(loadGame(JSON.stringify(r.state)).history.at(-1).canonical,r.outcome);
  const look=select(chapel,'view_charm');
  const taken=play(chapel,'Take the charm');
  assert.equal(select(taken,'view_charm'),undefined);
  for(const after of [chapel,taken,run(chapel,'peek_case').state,run(chapel,'view_case').state])
    assert.equal(observationDetail(chapel,after,look),'');
});

test('sound descriptions retrieve local listening options without disclosing the source in advance',()=>{
  for(const [s,id,words] of [
    [road,'hear_snap',['crunching','rustle']],
    [road,'hear_bell',['clanging','peals']],
    [valley,'hear_reeds',['swishing','rustling']],
    [valley,'hear_water',['trickling','splashing']],
    [bridge,'hear_river',['roaring','rumble','splash']],
    [chapel,'hear_water',['gulping','glug-glug','gurgles','lapping']]
  ]){
    const row=select(s,id);
    assert.equal(row.kind,'listen');
    for(const word of words)assert.match(word,row.anchor);
    assert.doesNotMatch(row.label,/deer|hoof|bowl|coin|under.*altar|undertow|Bellrace/i);
  }
  assert.doesNotMatch('gulping',select(chapel,'view_water').anchor);
  assert.doesNotMatch('swishing',select(valley,'part_reeds').anchor);
  assert.doesNotMatch('splashing',select(valley,'hear_bell').anchor);
});

test('a specific noise is distinct from an ambient survey or an inspection of a recent item',()=>{
  const s=play(forest,'Take the branch','Go to the road','Go to the valley','Enter the chapel','Take the charm');
  for(const word of ['gulping','glugging']){
    const raw='I try to place that '+word+' noise. No prodding with my stick.';
    const task=meaningTask(s,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['hear_water']);
    const heard=resolveMeaning(s,raw,['hear_water']);
    assert.deepEqual(heard.steps.map(step=>step.capability+' '+step.target),['listen chapel.water']);
    assert.deepEqual(heard.state.inventory,s.inventory);
    for(const flag of ['probeValley','probeChapel','sawUndertow'])assert.equal(heard.state.flags[flag],s.flags[flag]);
    for(const id of ['hear_area','inspect_charm','sound_water'])assert.equal(resolveMeaning(s,raw,[id]),null);
  }
  for(const raw of ['Do not listen for that gulping noise.','If I hear a glug, inspect the altar.','What can I hear around me?'])
    assert.equal(resolveMeaning(s,raw,['hear_water']),null,raw);
  assert.ok(resolveMeaning(s,'What can I hear around me?',['hear_area']));
});
