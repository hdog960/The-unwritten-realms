import {newGame,applyAction,loadGame} from '../game.js';
import {meaningTask,planForTurn} from '../meaning-task.js';
import {discoursePlan,splitHolding} from '../meaning-discourse.js';
import {resolveMeaning} from '../meaning-runtime.js';
import assert from 'node:assert/strict';
import test from 'node:test';

const at=(...actions)=>actions.reduce((s,t)=>loadGame(applyAction(s,t).state),newGame());
const valley=at('go to the valley');
const forest=at('go to Thornwood');
const found=at('go to the valley','inspect the reeds');
const tower=at('go to Thornwood','go to the tower');
function play(s,t,...ids){
  const task=meaningTask(s,t);
  assert.ok(task,t);
  const data=JSON.parse(task.messages[1].content);
  assert.equal(data.request,t);
  const acts=task.decode({text:JSON.stringify({acts:ids}),finishReason:'stop'});
  assert.deepEqual(acts,ids,t);
  const r=resolveMeaning(s,t,acts);
  assert.ok(r,t);
  assert.equal(r.state.turn,s.turn+1);
  assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
  assert.equal(r.state.history.at(-2).text,t);
  if(ids.length>1){
    for(const subset of [ids.slice(0,1),ids.slice(1),ids.slice().reverse()])assert.equal(resolveMeaning(s,t,subset),null,t);
  }
  return r;
}
test('a hurried look has no travel or discovery effect',()=>{
  const t="Just flick a glance at the rushes. I'm in too much of a hurry to go poking about.";
  const r=play(valley,t,'glance_reeds');
  assert.equal(r.state.scene,'valley');
  assert.equal(r.state.flags.reedsInspected,valley.flags.reedsInspected);
  for(const id of ['go_crossroads','go_chapel','part_reeds'])assert.equal(resolveMeaning(valley,t,[id]),null);
  assert.equal(discoursePlan(valley,'Glance at those rushes. No time for a search. Then move.'),undefined);
});

test('a trail can supply a destination only after examining the corresponding clue',()=>{
  const t='Check how fresh those sole marks are, then go wherever the walker went.';
  const r=play(forest,t,'age_tracks','go_tower');
  assert.equal(r.state.scene,'tower');
  assert.deepEqual(r.steps.map(x=>x.target),['forest.tracks','route.tower']);
  assert.equal(resolveMeaning(forest,'Go wherever the walker went.',['go_tower']),null);
  for(const u of [t.replace('go ','perhaps go '),t.replace('the walker went','that smoke originates'),t.replace('then','then never')])
    assert.equal(discoursePlan(forest,u),undefined,u);
});
test('explicit changes of mind replace a formerly proposed journey only',()=>{
  const t="I was going to follow the boot trail but I've changed my mind. Go the other way, down to the camp.";
  const r=play(at('go to Thornwood','inspect the bootprints'),t,'go_camp');
  assert.equal(r.state.scene,'camp');
  assert.equal(r.steps.length,1);
  for(const u of [t.replace('Go','Never go'),t.replace('camp','tower'),t.replace('Go','Maybe go'),t.replace('Go','He said go'),t.replace('Go','Look around and go')])
    assert.equal(discoursePlan(forest,u),undefined,u);
});

test('a habitual preference is context, and both present orders are required',()=>{
  const t="I'm the sort who reads the instructions first. Work out the alignment from the brass diagram and only then light the signal.";
  const r=play(tower,t,'read_chart','light_lantern');
  assert.ok(r.state.flags.towerLore&&r.state.flags.towerSignal);
  for(const u of [t.replace('only then','never'),t.replace('only then','perhaps'),t.replace('sort','one who stays and the sort')])
    assert.equal(discoursePlan(tower,u),undefined,u);
});
test('a prior hiding place remains binding while the traveler stays low',()=>{
  const s=at('hide');
  const t='This cover will do nicely. Hunker down low behind it too, just in case.';
  const r=play(s,t,'fact_posture');
  assert.equal(r.state.flags.coverId,s.flags.coverId);
  assert.equal(r.state.flags.posture,s.flags.posture);
  assert.equal(r.state.flags.noiseInvestigated,s.flags.noiseInvestigated);
  assert.equal(discoursePlan(newGame(),t),undefined);
});

test('a conditional transfer can follow a manual search without a comma',()=>{
  const t="Part those reeds and go over the patch inch by inch. If there's any money there put just one coin in my purse.";
  const r=play(valley,t,'seek_then_collect');
  assert.equal(r.state.flags.crownsTaken,1);
  assert.equal(r.state.gold,13);
  assert.equal(r.state.flags.bowlTaken,valley.flags.bowlTaken);
  for(const u of [t.replace('any money','a stranger'),t.replace('my purse','her purse'),t.replace('put','do not put'),t.replace('one coin','two coin')])
    assert.ok(!planForTurn(valley,u).options.some(o=>o.onDiscovery),u);
});

test('a split withdrawal uses the new balance before acquiring and examining the vessel',()=>{
  const t='One for the purse first. Now scoop up the whole bowl, contents and all, and have a close look at the engraving.';
  const r=play(found,t,'pocket_1','take_study_bowl');
  assert.equal(r.state.gold,13);
  assert.equal(r.state.flags.crownsTaken,1);
  assert.ok(r.state.flags.bowlTaken);
  assert.match(r.outcome,/drawing/i);
  for(const u of [t.replace('the purse','her purse'),t.replace('One','None'),t.replace('whole','empty'),t.replace('One','Maybe one'),t.replace('One','Four')])
    assert.equal(splitHolding(found,u),undefined,u);
  assert.equal(splitHolding(valley,t),undefined);
  assert.equal(splitHolding(r.state,t),undefined);
});

test('travel and a physical search on arrival are one ordered turn',()=>{
  const t='Left it is. Take the way past the bell into the mist and have a careful rummage among the reeds when we get there.';
  const r=play(at('look behind me'),t,'go_valley','on_arrival_search');
  assert.equal(r.state.scene,'valley');
  assert.ok(r.state.flags.reedsInspected);
  assert.equal(r.state.gold,12);
  assert.equal(resolveMeaning(newGame(),t.replace('rummage','glance'),['go_valley','on_arrival_search']),null);
});

test('uncertain usefulness is distinct from a tentative acquisition',()=>{
  const t='That stout bit of fallen wood might come in handy on a slope. Bring it along and follow the smoke down.';
  const r=play(forest,t,'take_branch','go_camp');
  assert.ok(r.state.inventory.includes('Sturdy branch'));
  assert.equal(r.state.scene,'camp');
  for(const u of [t.replace('Bring','I might bring'),t.replace('Bring','Never bring'),t.replace('Bring','If so, bring'),t.replace('Bring','Could I bring').replace('down.','down?')])
    assert.equal(resolveMeaning(forest,u,['take_branch','go_camp']),null,u);
});
