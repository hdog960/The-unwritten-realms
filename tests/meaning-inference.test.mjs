import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {inferredGoal} from '../meaning-inference.js';
import {passageTerms} from '../meaning-terms.js';
import {evidenceDisplay} from '../meaning-display.js';
import {travelCandidates} from '../meaning-wayfinding.js';
import {mayInterpret,meaningTask} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';

const at=(...steps)=>steps.reduce((s,t)=>loadGame(applyAction(s,t).state),newGame());
const camp=at('go to Thornwood','go to camp','talk to Mara','ask Mara for rope');
const bridge=at('go to the bridge');
const paid=at('go to the bridge','pay the ogre three crowns');
const water=at('go to Thornwood','take the branch','go to the road','go to the valley');
const tower=at('go to Thornwood','go to the tower','read the chart');

function play(s,t,id,wrong){
  const saved=structuredClone(s);
  const task=mayInterpret(s,t,applyAction(s,t))&&meaningTask(s,t);
  assert.ok(task,t);
  const answer=acts=>task.decode({finishReason:'stop',text:JSON.stringify({acts})});
  assert.equal(answer([wrong]),null,t);
  assert.equal(resolveMeaning(s,t,[wrong]),null,t);
  assert.equal(answer([id,wrong]),null,t);
  assert.deepEqual(answer([id]),[id],t);
  const r=resolveMeaning(s,t,[id]);
  assert.ok(r,t);
  assert.deepEqual(loadGame(r.state),r.state);
  assert.deepEqual(s,saved);
  assert.equal(r.state.turn,s.turn+1);
  assert.equal(r.state.history.at(-2).text,t);
  return r.state;
}

test('a recent gift can supply an unnamed exhibit only with the same witness and continued possession',()=>{
  const t="I hold up what she just gave me so she can see it properly. I'm hanging onto both ends.";
  const result=play(camp,t,'show_rope','show_map');
  assert.deepEqual(result.inventory,camp.inventory);
  for(const text of [t.replace('what','the sketch'),t.replace('she just','he just'),t.replace('both ends','the money'),t+' Then hand it to her.'])
    assert.equal(evidenceDisplay(camp,text,'show_rope'),null,text);
  assert.equal(evidenceDisplay(result,t,'show_rope'),null);
  assert.equal(evidenceDisplay(at('go to Thornwood','go to camp','talk to Mara'),t,'show_rope'),null);
});

test('a held implement does not displace an explicitly requested hand contact',()=>{
  const t="I'm after how the water feels against my skin. Just the pads of my fingers on top, stick tucked under my arm.";
  const r=play(water,t,'touch_water','sound_water');
  assert.deepEqual(r.inventory,water.inventory);
  for(const raw of ['Maybe '+t,t.replace('tucked under','on'),t.replace('my skin','my glove'),
    'Yesterday '+t,t+' I plunge in.',t.replace('my fingers','her fingers'),'Can I feel the water with my palm'])
    assert.ok(!inferredGoal(water,raw)?.length,raw);
  assert.ok(!inferredGoal(at('go to the valley'),t)?.length);
});

test('inferred departure uses a witnessed toll and a live route, with no second debit',()=>{
  const t="He's had his cut. See me safely over to the far side now.";
  const after=play(paid,t,'go_fortress','pay_cross');
  assert.equal(after.scene,'fortress');
  assert.equal(after.gold,9);
  for(const s of [bridge,after,{...paid,memory:{...paid.memory,events:[]}}])assert.ok(!inferredGoal(s,t)?.length);
  const q="Hang on, how much have I got left on me after that? I'm still on this side.";
  const a=play(paid,q,'fact_purse','ask_toll');
  assert.match(a.history.at(-1).text,/9 spendable crowns/);
  assert.deepEqual(a.flags,paid.flags);
  assert.ok(!inferredGoal(bridge,q)?.length);
});

test('an idiomatic choice of fork preserves a deferred decision about a later crossing',()=>{
  const road=at('look behind me');
  const t="Right fork for me. I'll worry about getting across once I'm there.";
  const r=play(road,t,'go_bridge','view_bridge');
  assert.equal(r.scene,'bridge');
  assert.equal(r.gold,12);
  assert.equal(r.flags.ogre,'guarding');
  for(const x of [t.replace('Right','Left'),t.replace('worry about getting','go'),t.replace('for me','for you'),t+' Pay up.'])
    assert.ok(!travelCandidates(road,x)?.length,x);
});

test('a purpose refers to the completed reading without repeating it, and body language can explain standing',()=>{
  const t='Time to put those instructions to use. I get the beacon burning for the keep.';
  assert.ok(play(tower,t,'light_lantern','read_chart').flags.towerSignal);
  for(const x of [t.replace('keep','camp'),t.replace('burning','polished'),t+' Cross afterwards.',t.replace('I get','I might get')])
    assert.ok(!inferredGoal(tower,x)?.length,x);
  assert.ok(!inferredGoal(at('go to Thornwood','go to the tower'),t)?.length);
  const s=at('crouch','look behind me');
  const a=play(s,'Well, there go my knees. Back to my full height, please.','stand','go_bridge');
  assert.equal(a.flags.posture,'standing');
  assert.equal(a.scene,s.scene);
});

test('counting a named fare into an actual recipient’s hand commits the correct toll and stays put',()=>{
  const t="I count three crowns into the ogre's palm for the fare. I'm going to linger at this end a bit longer.";
  const r=play(bridge,t,'pay_here','pay_cross');
  assert.equal(r.scene,'bridge');
  assert.equal(r.flags.ogre,'paid');
  assert.equal(r.gold,9);
  for(const x of [t.replace('three','two'),t.replace("the ogre's","someone else's"),t.replace('into','in'),
    t.replace('linger','cross'),t.replace('three','four'),t.replace('I count','I might count')])
    assert.ok(!passageTerms(bridge,x)?.fare,x);
  assert.ok(!passageTerms(r,t)?.fare);
});

test('a story attributed after quoted character dialogue earns passage without executing its plot',()=>{
  const t="'Here's one worth a crossing, Gorren. A king paid a ferryman in secrets. On the last trip he whispered, “I can swim.” The ferryman grinned. “So can I.” And that was the day the king learned who'd been stealing his fish.' I offer the yarn as my fare.";
  const r=play(bridge,t,'tell_story','pay_here');
  assert.equal(r.scene,'bridge');
  assert.equal(r.flags.ogre,'charmed');
  assert.equal(r.gold,12);
  for(const text of [t.replace('I offer','He offers'),t.replace('A king paid','I paid'),t+' Go over.',t.replace('I offer','I might offer'),t.replace('“','')])
    assert.ok(!passageTerms(bridge,text)?.story,text);
});

test('a trailing location binds to the dish when reserving its last coin',()=>{
  const dish=at('go to the valley','inspect the reeds','take one crown');
  const t='One more for my purse, please. Leave the last one sitting in the dish right there.';
  const r=play(dish,t,'pocket_1','pocket_2');
  assert.equal(r.gold,14);
  assert.equal(r.flags.crownsTaken,2);
  assert.ok(!r.flags.bowlTaken);
});
