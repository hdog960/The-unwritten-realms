import test from 'node:test';
import assert from 'node:assert/strict';
import {intentFamilies} from '../meaning-ranked.js';
import {rankedIntents} from '../meaning-retrieval.js';
import {meaningTask,planForTurn} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {newGame,loadGame,applyAction} from '../game.js';

const at=(...actions)=>actions.reduce((s,t)=>loadGame(applyAction(s,t).state),newGame());
const woods=at('go to Thornwood','inspect the bootprints','take the branch');
const high=at('go to Thornwood','go to the tower','read the chart');
function execute(s,raw,id){
  const task=meaningTask(s,raw);
  assert.ok(task,raw);
  const context=JSON.parse(task.messages[1].content);
  assert.equal(context.request,raw);
  assert.deepEqual(Object.keys(context.choices),[id]);
  const acts=task.decode({text:JSON.stringify({acts:[id]}),finishReason:'stop'});
  const result=resolveMeaning(s,raw,acts);
  assert.ok(result,raw);
  assert.equal(result.state.turn,s.turn+1);
  assert.deepEqual(loadGame(JSON.stringify(result.state)),result.state);
  return result;
}

test('a method family broadens the search but cannot authorize contact',()=>{
  const t='I dip my fingertips into the water.';
  const scene='valley';
  assert.ok(intentFamilies(scene,t,[{id:'touch_water'}]).has('sound_water'));
  assert.ok(!intentFamilies('forest',t,[{id:'touch_water'}]).has('sound_water'));
  const s=at('go to Thornwood','take the branch','go to the road','go to the valley');
  for(const q of [t,'Should I reach for the bottom with my stick?','I might use a pole to find the bottom.'])
    assert.equal(resolveMeaning(s,q,['sound_water']),null,q);
});
test('a prospective audience can supply a pronoun but cannot initiate a signal',()=>{
  const who='From here I could probably get the attention of the people across that broken span.';
  const act='Flash them a hello with the tower lamp.';
  const r=execute(high,who+' '+act,'light_lantern');
  assert.ok(r.state.flags.towerSignal);
  assert.match(r.outcome,/answers/i);
  for(const t of [who,who+' Do not '+act.toLowerCase(),who+' '+act.replace('tower lamp','mirror'),
    who+' I might '+act.toLowerCase(),who+' '+act+' Now leave.',who+' '+act.replace('hello','warning')])
    assert.ok(!planForTurn(high,t).options.some(o=>o.validatedRequest&&o.id==='light_lantern'),t);
  assert.equal(resolveMeaning(woods,who+' '+act,['light_lantern']),null);
});
test('a preferred landmark route carries the gear and does not greet the people there',()=>{
  const t="Nah, whoever left those can carry on without me. I'd sooner find the folks responsible for that smoky smell down the slope.";
  const r=execute(woods,t,'go_camp');
  assert.equal(r.state.scene,'camp');
  assert.equal(r.state.flags.campMet,woods.flags.campMet);
  assert.deepEqual(r.state.inventory,woods.inventory);
  assert.equal(resolveMeaning(woods,t,['go_tower']),null);
  for(const u of [t.replace("I'd sooner","I might"),t.replace('find','not find'),t.replace('down the slope','at the tower'),t+' Then introduce myself.'])
    assert.ok(!planForTurn(woods,u).options.some(o=>o.validatedRequest&&o.id==='go_camp'),u);
});
test('sentence candidates augment whole-message scores without changing the trained vocabulary',()=>{
  const t='The chart is made of brass. Read the brass chart. Light the signal lantern.';
  const all=intentFamilies('tower',t);
  for(const {id}of rankedIntents('tower',t))assert.ok(all.has(id));
  assert.ok(all.has('read_chart')&&all.has('light_lantern'));
  assert.ok(!planForTurn(high,t).options.some(o=>o.validatedRequest));
});

test('reasons and future plans do not crowd out a request for present aid',()=>{
  const s=at('go to Thornwood','go to camp','talk to Mara','I promise Mara I will light the signal at the tower.');
  const t="Might need something for the climb if I'm going to keep my word. See whether our host can spare a coil of rope before I head off.";
  const r=execute(s,t,'request_rope');
  assert.ok(r.state.inventory.includes('Hemp rope'));
  assert.equal(r.state.scene,'camp');
  assert.deepEqual(r.state.memory.commitments,s.memory.commitments);
  assert.equal(r.state.memory.commitments[0].status,'open');
  assert.equal(r.state.flags.towerSignal,s.flags.towerSignal);
});

test('a source can identify an instrument even with a more recent find',()=>{
  const s=at('go to Thornwood','take the branch','go to the road','go to the valley','go to the chapel','take the silver moon charm');
  const t='With the trinket safe in a pocket, use that lump of wood to find out how deep it gets here underfoot.';
  const r=execute(s,t,'sound_water');
  assert.deepEqual(r.state.inventory,s.inventory);
  assert.equal(r.state.scene,'chapel');
  assert.equal(r.steps[0].method,'sound');
  assert.equal(r.steps[0].item,'inventory.sturdy_branch');
  assert.equal(r.state.flags.sawUndertow,s.flags.sawUndertow);
  const v=at('go to the valley','inspect the reeds','take one crown','go to the road','go to Thornwood','take the branch','go to the road','go to the valley');
  const u='Back at the water now, I want to feel around for the riverbed with what I picked up in the woods. That other cash can stay put.';
  assert.ok(!rankedIntents(v.scene,u).some(c=>c.id==='sound_water'));
  const a=execute(v,u,'sound_water');
  assert.equal(a.state.gold,13);
  assert.equal(a.state.flags.crownsTaken,1);
  assert.equal(a.steps[0].method,'sound');
  assert.equal(resolveMeaning(v,u,['touch_water']),null);
});

test('paying and staying put has a different effect from a price inquiry',()=>{
  const s=at('go to the bridge');
  const t="Fine, Gorren can have his fee out of my pocket. I'm staying this side for the moment though.";
  const a=execute(s,t,'pay_here');
  assert.equal(a.state.gold,9);
  assert.equal(a.state.scene,'bridge');
  assert.equal(a.state.flags.ogre,'paid');
  assert.equal(resolveMeaning(s,t,['pay_cross']),null);
  assert.equal(resolveMeaning(a.state,t,['pay_here']),null);
});

test('the displayed item matches the origin and contents without moving any coins',()=>{
  const s=at('go to the valley','inspect the reeds','take one crown','take the bowl','go to the road','go to Thornwood','take the branch','go to camp','talk to Mara');
  const t="Let's give Mara a better look at my valley souvenir, the one with a couple of coins in it. I'm still hanging on to it.";
  const a=execute(s,t,'show_bowl');
  assert.deepEqual(a.state.inventory,s.inventory);
  assert.equal(a.state.gold,13);
  assert.equal(a.state.flags.crownsTaken,1);
  assert.equal(a.steps[0].item,'inventory.clay_bowl');
  assert.equal(resolveMeaning(s,t,['show_map']),null);
  assert.equal(resolveMeaning(s,t.replace('a couple of','three'),['show_bowl']),null);
});
