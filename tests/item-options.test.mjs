import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {accessibleItem,itemOptions,wantsSurfaceStudy} from '../item-options.js';
import {meaningTask} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {remaining} from '../region-rules.js';

const play=(s,...commands)=>commands.reduce((state,text)=>loadGame(applyAction(state,text).state),s);
const menu=(s,text)=>itemOptions(s,getSceneAffordances(s).entities,text);
const find=(s,id,text)=>menu(s,text).find(o=>o.id===id);
const valley=play(newGame(),'Go to the valley');
const found=play(valley,'Inspect the reeds');
const chapel=play(valley,'Enter the chapel');
const forest=play(newGame(),'Go to Thornwood');
const bank=play(forest,'Take the branch','Go to the road','Go to the valley');
const tower=play(forest,'Go to the tower');
const camp=play(forest,'Go to camp','Talk to Mara','Ask Mara for rope');
const vault=play(bank,'Enter the chapel','Take the charm','Go to the valley','Go to the road',
  'Go to the bridge','Pay the toll','Go to the keep','Unlock the hatch with the charm','Descend the stair');

function execute(s,choice){
  assert.ok(choice,'missing option');
  const r=applyAction(s,choice.command);
  assert.ok(!r.recordedClarification&&!r.freeform,choice.command);
  assert.deepEqual(r.steps.map(step=>step.capability+' '+(step.resolvedTarget||step.target)),choice.ops);
  assert.ok(r.steps.every(step=>step.succeeded));
  assert.equal(r.state.scene,s.scene);
  assert.equal(r.state.turn,s.turn+1);
  assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
  return r;
}

test('catalog entries match executable actions and use bounded identifiers and labels',()=>{
  assert.equal(vault.scene,'vault');
  for(const state of [newGame(),forest,bank,tower,chapel,camp,found,play(found,'Take two crowns'),
    play(found,'Take the coins'),play(found,'Take the bowl','Go to the road'),vault]){
    const before=structuredClone(state);
    const choices=menu(state);
    assert.equal(new Set(choices.map(o=>o.id)).size,choices.length);
    for(const choice of choices){
      assert.match(choice.id,/^[a-z][a-z0-9_]{0,23}$/);
      assert.ok(choice.label.length<=60);
      assert.ok(choice.anchor instanceof RegExp&&choice.anchor.ignoreCase);
      if(choice.kind==='query'){
        assert.equal(choice.ops.length,0);
        assert.ok(choice.answer&&!choice.command);
      }else execute(state,choice);
    }
    assert.deepEqual(state,before);
  }
});

test('availability and exact counts follow the visible container across locations',()=>{
  for(const text of ['Bowl, coins, drawing, three crowns','I take it.']){
    const list=menu(valley,text);
    assert.doesNotMatch(JSON.stringify(list),/bowl|coin|crown|etching/);
  }
  const split=execute(found,find(found,'pocket_1')).state;
  assert.equal(split.gold,found.gold+1);
  assert.equal(find(split,'pocket_3'),undefined);
  const raised=execute(split,find(split,'take_bowl')).state;
  assert.equal(raised.flags.bowlStudied,false);
  assert.equal(raised.gold,split.gold);
  assert.equal(remaining(raised.flags),2);
  const away=play(raised,'Go to the road');
  assert.equal(find(away,'take_bowl'),undefined);
  assert.match(find(away,'bowl_contents').answer,/two old crowns.*13 spendable/);
  for(const entry of menu(away).filter(o=>o.count)){
    const {state}=execute(away,entry);
    assert.equal(state.gold,away.gold+entry.count);
    assert.equal(remaining(state.flags),2-entry.count);
    assert.deepEqual(state.inventory,away.inventory);
  }
  const empty=execute(away,find(away,'pocket_2')).state;
  assert.equal(menu(empty).some(o=>o.count),false);
  assert.match(find(empty,'bowl_contents').answer,/empty.*15 spendable/);
});

test('asking whether an item can be lifted is read-only, even alongside a decision to leave it there',()=>{
  const one=play(found,'Take two crowns');
  for(const [s,raw,id,words] of [
    [chapel,"Is the little silver moon loose enough to take? Just curious, I'm leaving it in the reliquary.",
      'fact_available_item',/loose.*within reach.*open reliquary.*lift.*leave it/i],
    [chapel,'Can the amulet be collected?','fact_available_item',/within reach.*lift/i],
    [play(chapel,'Inspect the charm'),'Is it removable?','fact_available_item',/moon charm/i],
    [chapel,'Could I take the open silver case itself?','fact_fixed_item',/can’t pick up the reliquary itself/i],
    [forest,'Can I gather the fallen wood?','fact_available_item',/ash branch.*within reach/i],
    [found,'Does that cracked dish look portable?','fact_carry_bowl',/lift.*three old crowns.*stays/i],
    [one,'Is the remaining coin within reach?','fact_available_item',/one old crown.*within reach.*leave it/i]
  ]){
    const before=structuredClone(s);
    const task=meaningTask(s,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),[id],raw);
    const r=resolveMeaning(s,raw,[id]);
    assert.match(r.outcome,words,raw);
    assert.deepEqual(r.steps,[]);
    assert.equal(r.intent.kind,'question');
    assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
    for(const k of ['flags','inventory','gold','journal','scene'])assert.deepEqual(r.state[k],before[k],raw);
    assert.deepEqual(s,before);
    for(const action of ['view_charm','take_charm','take_branch','take_bowl','pocket_1'])
      assert.equal(resolveMeaning(s,raw,[action]),null,raw);
  }
});

test('accessibility requires a visible, unclaimed subject and an isolated question',()=>{
  for(const [s,raw] of [
    [valley,'Is that clay bowl loose?'],[valley,'Could I collect the coins?'],
    [play(valley,'Peek at the reeds'),'Is the clay dish within reach?'],
    [play(found,'Take the bowl'),'Is the bowl loose?'],
    [play(found,'Take the coins'),'Are the coins within reach?'],
    [play(chapel,'Take the charm'),'Is the little moon still accessible?'],
    [play(forest,'Take the branch'),'Is the fallen ash branch loose?'],
    [camp,'Could I pick up the amulet?'],[camp,'Can I collect her charts?'],
    [chapel,'Could I take it?'],[chapel,'Can I carry the silver moon and the case?'],
    [chapel,'Is the charm loose? Take it.'],[chapel,'Is the moon accessible? I leave the chapel.'],
    [chapel,'Is the charm loose? I leave it in the bowl.'],
    [chapel,'She asks, “Can I take the moon?”'],[chapel,'Can I take a look at the charm?'],
    [chapel,'If the charm is loose, take it.'],[chapel,'Take that little silver moon.']
  ])assert.equal(accessibleItem(s,raw),null,raw);
  for(const raw of ['Is that clay bowl loose?', 'Could I collect the coins?']){
    const prompt=meaningTask(valley,raw)?.messages[1].content;
    assert.doesNotMatch(JSON.stringify(prompt?JSON.parse(prompt).choices:{}),/clay bowl|coins?|crowns?/i);
    for(const action of ['fact_available_item','fact_carry_bowl','take_bowl','pocket_1'])
      assert.equal(resolveMeaning(valley,raw,[action]),null,raw);
  }
});

test('inspection after acquisition uses the carried identity and preserves all coins',()=>{
  const carry='I lift the dish out with everything inside.';
  assert.equal(find(found,'take_study_bowl',carry),undefined);
  const text='I retrieve the vessel to examine the rim.';
  const both=find(found,'take_study_bowl',text);
  assert.match(text,both.anchor);
  const inspected=execute(found,both);
  assert.equal(inspected.state.gold,found.gold);
  assert.equal(remaining(inspected.state.flags),3);
  assert.equal(inspected.state.flags.bowlStudied,true);
  assert.ok(!inspected.state.flags.probeReeds&&!inspected.state.flags.sawUndertow);
  assert.match('Check the etching',find(inspected.state,'study_bowl').anchor);
  const saved=execute(chapel,find(chapel,'take_study_charm','Grab the pendant and inspect it.')).state;
  assert.ok(saved.inventory.includes('Silver moon charm'));
  assert.equal(find(saved,'take_charm'),undefined);
  assert.equal(find(saved,'take_study_charm'),undefined);
});

test('surface questions may accompany a pickup without emptying the vessel or revealing its design',()=>{
  const oneLeft=play(found,'Take two crowns');
  for(const text of ['Pick up the dish. Any marks on its rim?',
    'Carry away the container with its change inside. Is there an engraving on it?',
    'Lift the vessel and see if there are any carvings on it.']){
    assert.ok(wantsSurfaceStudy(text),text);
    const row=find(oneLeft,'take_study_bowl',text);
    assert.match(row.label,/coins inside.*inspect/);
    assert.doesNotMatch(row.label,/figure|reeds|arch|stick/);
    const {state}=execute(oneLeft,row);
    assert.ok(state.flags.bowlStudied);
    assert.equal(remaining(state.flags),1);
    assert.equal(state.gold,oneLeft.gold);
    assert.equal(find(valley,'take_study_bowl',text),undefined);
  }
  for(const text of ['Take the engraved bowl.','Take the dish. Do not inspect it.',
    'Lift the vessel. Examine its pattern later.','Take the bowl and study the marks on those coins.']){
    assert.equal(wantsSurfaceStudy(text),false,text);
    assert.equal(find(oneLeft,'take_study_bowl',text),undefined,text);
  }
});

test('different descriptions of fallen wood still refer to the one available branch',()=>{
  for(const wood of ['deadfall','deadwood','firewood']){
    const text='Collect a solid length of '+wood;
    const choice=find(forest,'take_branch',text);
    assert.match(text,choice.anchor);
    const {state}=execute(forest,choice);
    assert.equal(find(state,'take_branch',text),undefined);
    assert.equal(find(state,'inspect_branch','Examine that '+wood).ops[0],'observe inventory.sturdy_branch');
  }
});

test('surface and depth have distinct evidence and never assume an unavailable tool',()=>{
  for(const state of [valley,chapel])assert.equal(menu(state).some(o=>['probe','skim'].includes(o.kind)),false);
  for(const [s,site,flag] of [[bank,'water','probeValley'],[bank,'reeds','probeReeds'],
    [play(bank,'Enter the chapel'),'water','probeChapel'],[vault,'water','probeVault']]){
    for(const approach of ['skim','sound']){
      const {state,steps}=execute(s,find(s,approach+'_'+site));
      assert.equal(steps[0].method,approach==='skim'?'dip':'sound');
      assert.equal(steps[0].item,'inventory.sturdy_branch');
      assert.equal(Boolean(state.flags[flag]),approach==='sound');
      assert.deepEqual(state.inventory,s.inventory);
    }
  }
});

test('a tool description names the local site and intended contact without promising a result',()=>{
  for(const [s,place] of [[bank,/streambed/],[play(bank,'Enter the chapel'),/chapel floor/],[vault,/pool bottom/]]){
    const depth=find(s,'sound_water'),skim=find(s,'skim_water'),touch=find(s,'touch_water');
    assert.match(depth.label,/depth.*wooden branch.*feel for/);
    assert.match(depth.label,place);
    assert.match(skim.label,/only the surface.*branch tip/);
    assert.match(touch.label,/bare fingers/);
    assert.doesNotMatch([depth,skim,touch].map(o=>o.label).join(' '),/handspan|gravel|two feet|ledge|undertow|Bellrace/i);
  }
  const stems=find(bank,'sound_reeds');
  assert.match(stems.label,/branch.*between.*reed/);
  assert.doesNotMatch(stems.label,/depth|bed|bowl/);
});

test('finger contact works at each water site with or without a branch, without sounding or searching',()=>{
  for(const [s,text,target,evidence] of [
    [valley,'I run my palm through the stream.','valley.water',/cold stream/i],
    [bank,'My fingers graze the water between the stems.','valley.reeds',/between the stems/i],
    [valley,'I dip a finger among the rushes.','valley.reeds',/between the stems/i],
    [chapel,'I dip my hand in the floodwater.','chapel.water',/flooded steps/i],
    [vault,'I brush the pool with my fingertips.','vault.pool',/widening circles/i]
  ]){
    const choices=menu(s,text).filter(o=>o.kind==='touch');
    assert.equal(choices.length,1);
    const [choice]=choices;
    assert.equal(choice.id,target==='valley.reeds'?'touch_reeds':'touch_water');
    assert.match(text,choice.anchor);
    assert.equal(choice.method,'hand');
    assert.deepEqual(choice.ops,['probe '+target]);
    const {state,steps,outcome}=execute(s,choice);
    assert.equal(steps[0].method,choice.method);
    assert.equal(steps[0].item,undefined);
    assert.equal(steps[0].depth,false);
    assert.match(outcome,evidence);
    assert.equal(state.flags.focusId,target);
    for(const flag of ['probeValley','probeReeds','probeChapel','probeVault','sawUndertow','reedsInspected','reedsSearched'])
      assert.equal(state.flags[flag],s.flags[flag]);
    assert.deepEqual(state.inventory,s.inventory);
    assert.equal(state.gold,s.gold);
  }
});

test('touch targets need a visible local site and a matching cue or recent focus',()=>{
  const touches=(s,text)=>menu(s,text).filter(o=>o.kind==='touch').map(o=>o.id);
  const again='I touch it with my hand.';
  const stems=play(valley,'Dip my fingers in the water among the reeds');
  assert.deepEqual(touches(valley,again),[]);
  assert.deepEqual(touches(play(valley,'Dip my fingers in the water'),again),['touch_water']);
  assert.deepEqual(touches(stems,again),['touch_reeds']);
  assert.deepEqual(touches(stems,'I trail my fingers through that stream.'),['touch_water']);
  assert.deepEqual(touches(play(newGame(),'Go to the bridge'),'I dip my fingers in the water.'),[]);
  assert.deepEqual(touches(chapel,'I touch the altar.'),[]);
  assert.deepEqual(touches(bank,'I feel the branch.'),[]);
  const hidden=getSceneAffordances(bank).entities.map(e=>e.id==='valley.reeds'?{...e,visible:false}:e);
  assert.equal(itemOptions(bank,hidden,'Touch the water by the reeds').some(o=>o.kind==='touch'),false);
});

test('permissions depend on possession, local visibility and the state of the signal',()=>{
  assert.equal(find(tower,'read_map'),undefined);
  assert.equal(find(camp,'light_lantern'),undefined);
  const chart=execute(camp,find(camp,'read_map'));
  assert.match(chart.outcome,/Keep.*Chapel.*Tower/);
  assert.deepEqual(chart.state.inventory,camp.inventory);
  assert.equal(find(camp,'inspect_rope','Study the coil').kind,'look');
  const lit=execute(tower,find(tower,'light_lantern')).state;
  assert.equal(lit.flags.towerSignal,true);
  assert.equal(lit.flags.towerLore,tower.flags.towerLore);
  assert.equal(find(lit,'light_lantern'),undefined);
  const entities=getSceneAffordances(forest).entities;
  const unavailable=entities.map(e=>e.id==='forest.branch'?{...e,owner:'camp.mara'}:e);
  assert.equal(itemOptions(forest,unavailable).some(o=>o.id==='take_branch'),false);
  assert.equal(itemOptions(forest,[]).length,0);
});

test('letting another person inspect a possession cannot silently switch the observer',()=>{
  const s=play(forest,'Take the branch','Go to camp','Talk to Mara');
  assert.ok(!find(s,'inspect_branch','Let the cook admire my branch, still in my hands.'));
  assert.ok(!find(s,'read_map','Let Mara study my map.'));
  assert.ok(find(s,'inspect_branch','Let me admire my branch.'));
  assert.ok(find(s,'inspect_branch','I inspect my branch before I let her study it.'));
});
