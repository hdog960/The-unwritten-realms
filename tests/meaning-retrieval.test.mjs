import test from 'node:test';
import {instrumentMenu} from '../meaning-context.js';
import {getSceneAffordances} from '../world-affordances.js';
import assert from 'node:assert/strict';
import {rankedIntents,retrievedObservation} from '../meaning-retrieval.js';
import {newGame,applyAction,loadGame} from '../game.js';
import {meaningTask,planForTurn} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {localSequence} from '../meaning-sequence.js';

const at=(...moves)=>moves.reduce((s,t)=>loadGame(applyAction(s,t).state),newGame());
const tower=at('go to Thornwood','go to the tower');
const bridge=at('go to the bridge');
const valley=at('go to Thornwood','take the branch','go to the road','go to the valley');
const camp=at('go to Thornwood','go to camp');
const ready=at('go to Thornwood','go to camp','talk to Mara','ask Mara for rope');

test('sparse ranker ignores repeated and unknown words, keys and scenes',()=>{
  const plain=rankedIntents('tower','brass chart');
  assert.equal(plain[0].id,'read_chart');
  assert.deepEqual(plain,rankedIntents('tower','brass brass chart constructor zxxxx'));
  assert.deepEqual(rankedIntents('tower','\u263A \u263A'),[]);
  assert.deepEqual(rankedIntents('constructor','brass chart'),[]);
  assert.equal(plain.length,3);
  assert.ok(plain.every(o=>Number.isFinite(o.score)&&!o.command&&!o.answer));
});

test('orientation requires reading and does not infer an order to light the lamp',()=>{
  const t="I'd like to get my bearings off that brass thing. The lamp can stay cold for now.";
  assert.equal(planForTurn(tower,t).options[0].retrieved,true);
  const prompt=meaningTask(tower,t);
  assert.equal(JSON.parse(prompt.messages[1].content).request,t);
  assert.doesNotMatch(JSON.stringify(prompt.messages),/training|weights|iron cannot/i);
  const r=resolveMeaning(tower,t,['read_chart']);
  assert.equal(r.state.flags.towerLore,true);
  assert.equal(r.state.flags.towerSignal,tower.flags.towerSignal);
  assert.equal(resolveMeaning(tower,t,['light_lantern']),null);
});

test('an observation is bounded by the stated method and time',()=>{
  const t='Follow my nose a moment longer. Can I pick out any of the ingredients from the steam before I introduce myself?';
  const r=resolveMeaning(camp,t,['smell_camp']);
  assert.match(r.outcome,/onion/i);
  assert.equal(r.state.flags.campMet,camp.flags.campMet);
  assert.equal(resolveMeaning(camp,t,['greet_mara']),null);
  const gap="Ticket's sorted. Before I set out, lean out over the break in the span for a good view of the drop.";
  const q=resolveMeaning(bridge,gap,['look_down']);
  assert.match(q.outcome,/ravine/i);
  assert.equal(q.state.scene,'bridge');
  assert.equal(q.state.gold,bridge.gold);
  assert.equal(q.state.flags.ogre,bridge.flags.ogre);
});

test('a high-scoring term cannot authorize a different method, money, or another target',()=>{
  for(const t of ['never read the brass chart','read the brass chart or go to the camp','i said i might read the brass chart',
    'read the brass chart then take the lantern','if i read the brass thing, what happens?',
    'a quick glance at the chart','burn the chart and read the lamp','pay him and go to the bridge',
    'i want to borrow a rope','see if the brake can hold me','read that wood sign at the inn'])
    assert.equal(retrievedObservation(tower,t,[]),undefined,t);
  assert.equal(retrievedObservation(bridge,'get my bearings from the brass chart',[]),undefined);
  assert.equal(retrievedObservation(tower,'read the brass chart',[{kind:'take',count:1}]),undefined);
});

test('the first operation must complete before the separate signal act is offered',()=>{
  const t="First I work through the brass chart so I know how to line things up. Then let's see if a light from up here gets a reply.";
  assert.equal(localSequence(tower,t).options[0].id,'read_chart');
  for(const ids of [['read_chart'],['light_lantern'],['light_lantern','read_chart']])
    assert.equal(resolveMeaning(tower,t,ids),null);
  const r=resolveMeaning(tower,t,['read_chart','light_lantern']);
  assert.equal(r.state.flags.towerSignal,true);
  assert.equal(r.state.flags.towerLore,true);
  assert.equal(r.state.turn,tower.turn+1);
  assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
  for(const text of ['Read the chart, then maybe light the beacon','read the chart then do not light the signal',
    'read the chart then tell her I might light the signal','read the chart, then sell it','read the chart, then pay, then move'])
    assert.equal(localSequence(tower,text),undefined,text);
});

test('past acquisitions can supply an instrument for a test before leaving',()=>{
  const t='I use my find from the woods to test the depth here, then follow the flow to the chapel.';
  const r=resolveMeaning(valley,t,['sound_water','go_chapel']);
  assert.equal(r.state.scene,'chapel');
  assert.equal(r.steps[0].item,'inventory.sturdy_branch');
  assert.equal(r.state.flags.probeValley,true);
  assert.equal(resolveMeaning(valley,t,['go_chapel']),null);
  assert.equal(resolveMeaning(valley,t,['sound_water']),null);
  assert.equal(resolveMeaning(at('go to the valley'),t,['sound_water','go_chapel']),null);
  const other=structuredClone(valley);
  other.memory.events=[];
  assert.equal(instrumentMenu(other,t.split(',')[0].toLowerCase(),getSceneAffordances(other).entities),null);
});

test('quoted second request answers with final stock and never duplicates a gift',()=>{
  const t='“Any chance of a second length, Mara?” Either way, let\'s check how many I\'ve got in my pack now.';
  const r=resolveMeaning(ready,t,['rope_limit']);
  assert.deepEqual(r.state.inventory,ready.inventory);
  assert.match(r.outcome,/hemp rope/i);
  assert.equal(r.state.turn,ready.turn+1);
  assert.equal(resolveMeaning(ready,t,['show_rope']),null);
});

test('the same high-ranking probe is valid only with evidence of the requested method',()=>{
  const t='Give the bottom by that altar the same treatment as the stretch outside. Does it all join up?';
  const measured=applyAction(valley,'sound the water with my branch').state;
  const chapel=applyAction(measured,'go to the chapel').state;
  const dry=applyAction(valley,'go to the chapel').state;
  assert.equal(rankedIntents(chapel.scene,t)[0].id,'sound_water');
  assert.equal(resolveMeaning(dry,t,['sound_water']),null);
  const r=resolveMeaning(chapel,t,['sound_water']);
  assert.equal(r.steps[0].method,'sound');
  assert.equal(r.steps[0].item,'inventory.sturdy_branch');
  assert.equal(r.state.flags.probeChapel,true);
  assert.match(r.outcome,/bellrace/i);
  for(const text of ['Give that fellow the same treatment with my branch by the water',
    'I try the same test here with a silver spoon.','Use my map to do the same test at the bottom',
    'Give the altar the same treatment as the wall.','I repeat what he said at the bottom of the steps.',
    'Do the same test here at the altar after we leave.','Give the bottom the same treatment but only if the pool is clear.'])
    assert.equal(resolveMeaning(chapel,text,['sound_water']),null,text);
});

test('the same words cannot spend twice or cross a still guarded route',()=>{
  const payment='Three it is, big fella. I hand it over and hang back on this bank.';
  const travel='All square with him now. On to the far side.';
  assert.equal(resolveMeaning(bridge,travel,['go_fortress']),null);
  const first=resolveMeaning(bridge,payment,['pay_here']);
  assert.equal(first.state.scene,'bridge');
  assert.equal(first.state.gold,9);
  assert.equal(first.state.flags.ogre,'paid');
  const paid=loadGame(JSON.stringify(first.state));
  assert.equal(resolveMeaning(paid,payment,['pay_here']),null);
  assert.equal(resolveMeaning(paid,travel,['greet_gorren','view_ogre','look_down']),null);
  const across=resolveMeaning(paid,travel,['go_fortress']);
  assert.equal(across.state.scene,'fortress');
  assert.equal(across.state.gold,9);
});

test('directions discussed, reported or merely contemplated cannot authorize travel',()=>{
  const s=at('go to Thornwood');
  for(const t of ['I am talking about how to go to camp','Could the prints go to camp?',
    'I refuse to walk uphill to the tower.','Follow the trail to the tower with my eyes',
    'I heard a voice head toward the tower','We should go to camp later']){
    for(const id of ['go_camp','go_tower'])assert.equal(resolveMeaning(s,t,[id]),null,t);
  }
});

test('remaining low for a timed vigil preserves an existing crouch and stance',()=>{
  const s=at('raise my guard','crouch');
  const t="I'm gonna stay down and give it a minute, eyes peeled for movement behind me.";
  const r=resolveMeaning(s,t,['wait_watch']);
  assert.ok(r.state.flags.noiseInvestigated);
  assert.equal(r.state.flags.posture,s.flags.posture);
  assert.equal(r.state.flags.combatReady,s.flags.combatReady);
  assert.equal(r.state.flags.coverId,s.flags.coverId);
  assert.match(r.outcome,/deer/i);
  assert.equal(resolveMeaning(s,t,['hide']),null);
  assert.equal(resolveMeaning(s,'Give it a minute. Keep my eyes shut and listen to the noise behind me.',['wait_watch']),null);
});

test('a speculative preamble never takes the place of an explicit search',()=>{
  const r=resolveMeaning(valley,'No luck at the crossing. Might be some spare cash down here though. I part those reed clumps one by one and sift through the stuff at their roots.',['part_reeds']);
  assert.equal(r.state.flags.reedsInspected,true);
  assert.equal(r.state.gold,12);
  assert.equal(r.state.flags.bowlTaken,valley.flags.bowlTaken);
  assert.equal(resolveMeaning(valley,'Should I part the reeds if there might be some cash?',['part_reeds']),null);
});

test('named arrival must match the route and the carried instrument before either step can commit',()=>{
  const origin=at('go to Thornwood','take the branch','go to the road');
  const t="Left at the fork for me. Once I'm down in the mist I'll jab this piece of timber in till I hit the streambed.";
  const ids=['go_valley','on_arrival_probe'];
  const r=resolveMeaning(origin,t,ids);
  assert.equal(r.state.scene,'valley');
  assert.equal(r.state.flags.probeValley,true);
  assert.equal(r.state.flags.sawUndertow,origin.flags.sawUndertow);
  assert.equal(r.state.turn,origin.turn+1);
  assert.deepEqual(r.steps.map(z=>z.capability),['move','probe']);
  assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
  for(const actions of [ids.slice(0,1),ids.slice(1),ids.slice().reverse()])assert.equal(resolveMeaning(origin,t,actions),null);
  for(const action of [t.replace('mist','camp'),t.replace('Left','Right'),t.replace('timber','rope'),t.replace("I'll jab","I might jab")]){
    assert.equal(resolveMeaning(origin,action,ids),null);
    assert.equal(resolveMeaning(origin,action,['go_valley']),null);
  }
  assert.equal(resolveMeaning(newGame(),t,ids),null);
});

function selected(s,raw,id){
  const task=meaningTask(s,raw);
  assert.ok(task,raw);
  const {request,choices}=JSON.parse(task.messages[1].content);
  assert.equal(request,raw);
  assert.deepEqual(Object.keys(choices),[id]);
  const acts=task.decode({text:JSON.stringify({acts:[id]}),finishReason:'stop'});
  assert.equal(task.decode({text:'{"acts":["unsure"]}',finishReason:'stop'}),null);
  const r=resolveMeaning(s,raw,acts);
  assert.ok(r,raw);
  assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
  return r;
}

test('the first match is a hypothesis, even when a lower-ranked action changes money',()=>{
  const t="Give the big fellow his three out of my twelve. I'll do the crossing in my own good time.";
  assert.equal(rankedIntents('bridge',t)[1].id,'pay_here');
  const r=selected(bridge,t,'pay_here');
  assert.equal(r.state.gold,9);
  assert.equal(r.state.scene,'bridge');
  assert.equal(resolveMeaning(bridge,t,['pay_cross']),null);
  assert.equal(resolveMeaning(r.state,t,['pay_here']),null);
  assert.equal(resolveMeaning(bridge,t.replace('twelve','nine'),['pay_here']),null);
});

test('physical searches survive competing sensory hypotheses, with no automatic collection',()=>{
  const t="Enough poking about underwater. I'm combing through the rushes now, nice and slow, to see if anything's caught in them.";
  const s=applyAction(valley,'sound the water with my branch').state;
  assert.equal(rankedIntents('valley',t)[2].id,'part_reeds');
  const r=selected(s,t,'part_reeds');
  assert.equal(r.state.flags.reedsInspected,true);
  assert.equal(r.state.gold,s.gold);
  assert.deepEqual(r.state.inventory,s.inventory);
  assert.equal(resolveMeaning(s,t,['glance_reeds']),null);
});

test('a travel expense in the past can explain a present reading request',()=>{
  const s=at('go to the bridge','pay the ogre three crowns','cross to the keep');
  const t='Three coins to get in here, this had better be worth reading. Go over every word on that throne.';
  const r=selected(s,t,'read_throne');
  assert.match(r.outcome,/third moon/i);
  assert.equal(r.state.gold,s.gold);
  assert.equal(r.state.scene,'fortress');
  for(const u of ['Maybe later. Go over every word on that throne.',"Don't go over every word on that throne.",
    'Go over every word on that map.', 'Go over every word on that throne or read the map.']){
    assert.equal(planForTurn(s,u).options.some(o=>o.validatedRequest&&o.id==='read_throne'),false,u);
  }
});

test('calling for a reply by light requires an active signal request from the tower',()=>{
  const s=applyAction(tower,'read the chart').state;
  const t="Enough studying. Give whoever's on watch over at the keep a flash from up here, see if they notice.";
  const r=selected(s,t,'light_lantern');
  assert.equal(r.state.flags.towerSignal,true);
  assert.match(r.outcome,/answers/i);
  assert.equal(resolveMeaning(bridge,t,['light_lantern']),null);
  for(const u of [t.replace('Give','Do not give'),t.replace('Give','Could I give')+'?',t.replace('from up here','with my mirror'),t.replace('see if they notice','then hide')]){
    assert.equal(planForTurn(s,u).options.some(o=>o.validatedRequest&&o.id==='light_lantern'),false,u);
  }
  assert.equal(planForTurn(r.state,t).options.some(o=>o.validatedRequest),false);
});
