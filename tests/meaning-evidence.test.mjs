import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {meaningTask,mayInterpret,planForTurn} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';

const at=(...actions)=>actions.reduce((s,t)=>loadGame(applyAction(s,t).state),newGame());
const bank=at('go to the valley','inspect the reeds','take one crown');
const forest=at('go to Thornwood');
const high=at('go to Thornwood','go to the tower','read the chart');
const chapel=at('go to the valley','go to the chapel');
function play(s,raw,id){
  const before=JSON.stringify(s);
  assert.ok(mayInterpret(s,raw,applyAction(s,raw)),raw);
  const task=meaningTask(s,raw);
  assert.equal(JSON.parse(task.messages[1].content).request,raw);
  const ids=task.decode({finishReason:'stop',text:JSON.stringify({acts:[id]})});
  assert.deepEqual(ids,[id],raw);
  const r=resolveMeaning(s,raw,ids);
  assert.ok(r,raw);
  assert.equal(r.state.turn,s.turn+1);
  assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
  assert.equal(JSON.stringify(s),before);
  return r;
}
const local=(s,t)=>planForTurn(s,t).options.filter(o=>o.groundedLocal).map(o=>o.id);

test('a depth-free question about the flow leaves the find, purse and inventory alone',()=>{
  const t='If that coin had slipped out of my hand, which way would the current have carried it? Purely hypothetical.';
  const r=play(bank,t,'view_current');
  assert.match(r.outcome,/chapel/i);
  assert.deepEqual(r.state.inventory,bank.inventory);
  assert.equal(r.state.gold,13);
  assert.equal(r.state.flags.crownsTaken,1);
  assert.equal(r.state.flags.probeValley,bank.flags.probeValley);
  for(const id of ['touch_water','pocket_1','take_bowl','go_chapel'])assert.equal(resolveMeaning(bank,t,[id]),null);
  for(const u of [t.replace('slipped','not slipped'),t.replace('current','guard'),t+' Grab another one.',t.replace('that coin','I pay and a coin')])
    assert.deepEqual(local(bank,u),[],u);
});
test('a pointer is different from the subject being dated',()=>{
  const s=at('go to Thornwood','take the branch');
  const t='I use the end of my new stick to point out the boot marks to myself. Fresh? Which way was our walker headed?';
  const r=play(s,t,'age_tracks');
  assert.match(r.outcome,/recent/i);
  assert.deepEqual(r.state.inventory,s.inventory);
  assert.equal(r.state.scene,'forest');
  assert.equal(resolveMeaning(s,t,['inspect_branch']),null);
  assert.equal(resolveMeaning(s,t,['go_tower']),null);
});
test('a concealment goal preserves existing stance and does not identify an unseen animal',()=>{
  const s=at('crouch','raise my guard');
  const t="Still keeping low, I scoot behind those overhanging limbs where I won't be seen.";
  const r=play(s,t,'hide');
  assert.equal(r.state.flags.posture,s.flags.posture);
  assert.equal(r.state.flags.combatReady,s.flags.combatReady);
  assert.ok(r.state.flags.coverId);
  assert.equal(r.state.flags.noiseInvestigated,s.flags.noiseInvestigated);
  for(const u of [t.replace('I scoot','I might scoot'),t.replace('I scoot',"I don't scoot"),t+' Then stand.'])
    assert.deepEqual(local(s,u),[],u);
});
test('low exposure survives an aside and a prohibition on a physical search',()=>{
  const s=at('go to the valley');
  const t="On the off chance someone's there, steal the quickest of glances into that reed bed. No poking about.";
  const r=play(s,t,'glance_reeds');
  assert.equal(r.state.flags.reedsInspected,s.flags.reedsInspected);
  assert.equal(r.state.gold,s.gold);
  assert.equal(resolveMeaning(s,t,['part_reeds']),null);
  assert.equal(resolveMeaning(s,t,['study_reeds']),null);
});
test('a pickup requires one visible free item and a definite command',()=>{
  const t='That stout piece of wood lying around will do nicely. Pick it up before I forget.';
  const r=play(forest,t,'take_branch');
  assert.ok(r.state.inventory.includes('Sturdy branch'));
  assert.equal(r.state.scene,'forest');
  assert.equal(resolveMeaning(r.state,t,['take_branch']),null);
  for(const u of [t.replace('Pick','Maybe pick'),t.replace('Pick','I will not pick'),t.replace('wood','rope'),t.replace('wood','wood and the stick')])
    assert.deepEqual(local(forest,u),[],u);
  const charm='That little silver moon in the open box is coming with me.';
  assert.ok(play(chapel,charm,'take_charm').state.inventory.includes('Silver moon charm'));
  for(const u of [charm.replace('me','her'),charm.replace('coming','not coming'),charm.replace('moon','coin')])
    assert.deepEqual(local(chapel,u),[],u);
});
test('a completed lesson can precede a signal only when the signal is requested',()=>{
  const t="Okay, the brass thing finally makes sense. Let's get a flame going in that beacon.";
  assert.ok(play(high,t,'light_lantern').state.flags.towerSignal);
  for(const u of [t.split('.')[0],t.replace("Let's","We might"),t.replace('beacon','stove'),t.replace('get','not get')])
    assert.deepEqual(local(high,u),[],u);
});
test('expressing a suspicion about the hoist does not operate it',()=>{
  const s=at('go to the bridge');
  const t="Before I trust that hoist with my weight, can I get a closer look at the bit that's supposed to stop it?";
  const r=play(s,t,'view_brake');
  assert.equal(r.state.gold,s.gold);
  assert.equal(r.state.scene,s.scene);
  assert.equal(r.steps[0].capability,'observe');
  assert.equal(r.steps[0].target,'bridge.hoist');
  for(const u of [t+' Push the lever.',t.replace('closer look at','chance to release'),t.replace('hoist','other bridge')])
    assert.deepEqual(local(s,u),[],u);
});
