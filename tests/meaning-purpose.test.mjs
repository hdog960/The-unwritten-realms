import assert from 'node:assert/strict';
import test from 'node:test';
import {applyAction,newGame,loadGame} from '../game.js';
import {purposeCandidates} from '../meaning-purpose.js';
import {travelCandidates} from '../meaning-wayfinding.js';
import {passageTerms} from '../meaning-terms.js';
import {carriedBalance} from '../meaning-cargo.js';
import {meaningTask,mayInterpret} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {covered} from '../meaning-constraints.js';

const at=(...steps)=>steps.reduce((s,t)=>loadGame(applyAction(s,t).state),newGame());
const tower=at('go to Thornwood','go to the tower','read the chart');
const bridge=at('go to the bridge');
const dish=at('go to the valley','inspect the reeds','take one crown');

function play(s,text,acts,wrong){
  const frozen=structuredClone(s);
  assert.ok(mayInterpret(s,text,applyAction(s,text)),text);
  const task=meaningTask(s,text);
  assert.ok(task,text);
  const decode=acts=>task.decode({text:JSON.stringify({acts}),finishReason:'stop'});
  assert.equal(decode(wrong),null,text);
  assert.equal(resolveMeaning(s,text,wrong),null,text);
  assert.deepEqual(decode(acts),acts,text);
  const r=resolveMeaning(s,text,acts);
  assert.ok(r,text);
  assert.deepEqual(s,frozen);
  assert.deepEqual(loadGame(r.state),r.state);
  assert.equal(r.state.turn,s.turn+1);
  return r.state;
}

test('a response to a signal is distinct from a second study or an ordered reading',()=>{
  for(const text of ['Time for Starwatch to say hello. Fire up its beacon, then see if anyone blinks back.',
    'Ignite the signal lamp and see whether the keep responds.']){
    const next=play(tower,text,['light_lantern'],['light_lantern','read_chart']);
    assert.ok(next.flags.towerSignal);
  }
  for(const t of ['Light the beacon tomorrow','If she asks me, light the lantern.',
    'Fire up the lamp and leave.','Light the lantern?','They say to fire up the beacon.'])
    assert.equal(purposeCandidates(tower,t),undefined,t);
  const first=at('go to Thornwood','go to the tower');
  assert.equal(purposeCandidates(first,'Fire up the beacon'),undefined);
  const result=play(first,'Lamp duty! Decode the brass diagram for the proper angle, then fire up that signal light.',
    ['read_chart','light_lantern'],['light_lantern','read_chart']);
  assert.ok(result.flags.towerLore&&result.flags.towerSignal);
});

test('an aside about custody can identify a different item from the one under scrutiny',()=>{
  const pack=at('go to the valley','inspect the reeds','take the bowl','go to the chapel','take the silver moon charm');
  const text='Leave my new pendant alone a minute. Any pictures engraved inside that dish I brought along?';
  const r=play(pack,text,['study_bowl'],['inspect_charm']);
  assert.deepEqual(r.inventory,pack.inventory);
  assert.equal(r.gold,pack.gold);
  assert.equal(r.flags.crownsTaken,pack.flags.crownsTaken);
  for(const t of ['Leave my dish alone. Any patterns on the bowl?', 'Leave my rope alone. Any designs on the bowl?',
    'Any coins painted on my bowl?', 'What marks on the bowl and the charm?', 'Any marks on your bowl?',
    'Any marks on the bowl? Then take the change.'])
    assert.ok(!purposeCandidates(pack,t)?.length,t);
  const camp=at('go to Thornwood','take the branch','go to camp','talk to Mara');
  const shown=play(camp,'Turn the sketch round so the woman who drew it can see it. Keep hold of my end.',['show_map'],['view_hunter']);
  assert.deepEqual(shown.inventory,camp.inventory);
});

test('a past event explains standing still without authorizing a new departure',()=>{
  const road=at('crouch','look behind me');
  const text="Now it's run off I can get up off my haunches. Straighten up right here.";
  const next=play(road,text,['stand'],['stand','go_bridge']);
  assert.equal(next.flags.posture,'standing');
  assert.equal(next.scene,road.scene);
  assert.deepEqual(purposeCandidates(at('crouch'),text),[]);
  for(const t of ['If it leaves, I can get up.','Stand up and head right.','She said stand up.','Maybe rise to my feet.'])
    assert.equal(purposeCandidates(road,t),undefined,t);
});

test('a possible price changes no state while a narrated offer may earn passage',()=>{
  for(const text of ['Hang on, does the big guy take payment in anecdotes? Just checking my options.',
    'Would the guard accept a tale for passage?']){
    const response=play(bridge,text,['ask_story'],['tell_story']);
    assert.equal(response.flags.ogre,'guarding');
    assert.equal(response.gold,bridge.gold);
    assert.equal(response.scene,'bridge');
  }
  const offer="Gorren gets a ghost story for his trouble, the one about a miser who haunted his own purse. That'll be my toll. Then I head across.";
  const r=play(bridge,offer,['tell_story'],['ask_story','greet_gorren','view_ogre']);
  assert.equal(r.scene,'fortress');
  assert.equal(r.gold,bridge.gold);
  for(const t of [offer.replace('a miser','Gorren'),offer.replace('haunted','paid'),offer.replace('head across','head to camp'),
    offer.replace('head across','might head across'),offer+' Take one crown.', 'If she agrees, '+offer])
    assert.ok(!passageTerms(bridge,t)?.cross,t);
});

test('passage after payment respects the side of the bridge, receipt and time',()=>{
  const paid=at('go to the bridge','pay the ogre three crowns');
  const request="Right, he's had his money. I'd like to be on the keep side of this gap now, please.";
  const crossed=play(paid,request,['go_fortress'],['look_down']);
  assert.equal(crossed.scene,'fortress');
  assert.equal(crossed.gold,paid.gold);
  assert.deepEqual(travelCandidates(bridge,request),[]);
  for(const t of [request.replace('now','later'),request.replace('keep side','road side'),request.replace('now','now if possible')])
    assert.ok(!travelCandidates(paid,t)?.length,t);
});

test('the carried remainder must match the bowl and never adds a second credit',()=>{
  const t='The container can come along too, with the rest still rattling around in it.';
  const moved=play(dish,t,['take_bowl'],['pocket_2']);
  assert.ok(moved.flags.bowlTaken);
  assert.equal(moved.gold,dish.gold);
  assert.equal(moved.flags.crownsTaken,1);
  for(const input of [t.replace('the rest','three crowns'),t.replace('in it','in my pocket'),t+' Give one to her.',
    t.replace('can','might'),t.replace('container','bag')])assert.equal(carriedBalance(dish,input),undefined,input);
  assert.equal(carriedBalance(at('go to the valley','inspect the reeds'),t),undefined);
});

test('an addressee is not automatically a requested greeting and observation',()=>{
  const query={id:'ask_story',kind:'query',answer:'terms'},hello={id:'greet_gorren',kind:'query',answer:'hello'};
  const person={id:'view_ogre',kind:'look'},all=[query,hello,person];
  for(const selected of [[query,hello],[query,person],all])
    assert.equal(covered(bridge,'would the guard take a yarn?',selected,all),false);
});
