import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame,needsActionInterpretation} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {objective,pledged} from '../campaign.js';
import {phrasing} from '../action-phrasing.js';

function turn(s,raw){
  const input=structuredClone(s),result=applyAction(s,raw);
  assert.deepEqual(s,input);
  assert.ok(!result.freeform&&!result.recordedClarification&&!result.pendingQuestions?.length,raw+' '+result.outcome);
  assert.equal(needsActionInterpretation(result,{pcConnected:true}),false,raw);
  const state=loadGame(JSON.stringify(result.state));
  assert.equal(state.turn,s.turn+1,raw);
  assert.equal(state.history.at(-2).text,raw);
  assert.equal(state.history.at(-1).canonical,result.outcome);
  if(result.event)assert.equal(result.event.action,raw);
  return {...result,state};
}
const play=(...actions)=>actions.reduce((s,raw)=>loadGame(JSON.stringify(applyAction(s,raw).state)),newGame());
const valley=()=>play('Go left');
const carry=()=>play('Go left','Inspect reeds','Take the bowl');
const camp=()=>play('Enter forest','Follow smoke','Talk to Mara');
const bridge=()=>play('Approach the bridge');

test('a line of sight is separate from travel and from the distant room',()=>{
  const start=newGame(),view=turn(start,"Can I see the fortress from where I'm standing?");
  assert.deepEqual(view.state.flags,start.flags);
  assert.deepEqual(view.state.memory,start.memory);
  assert.match(view.outcome,/fortress/);
  assert.doesNotMatch(view.outcome,/throne|hatch|stair/);
  const bridge=turn(start,'I watch that bridge.').state;
  assert.equal(bridge.scene,'crossroads');
  const move=turn(bridge,"That's my way across. I'll walk over there now.");
  assert.equal(move.state.scene,'bridge');
  assert.equal(move.state.flags.ogre,'guarding');
  assert.equal(move.state.gold,12);
});

test('two verbs use the same object. A survey alone never picks it up',()=>{
  const s=play('Go to Thornwood');
  const observed=turn(s,'Give the fallen branch a good once-over.');
  assert.equal(observed.state.flags.branchFound,false);
  const taken=turn(s,'I give that straight branch a once-over, then pick it up.');
  assert.deepEqual(taken.steps.map(x=>x.capability),['observe','take']);
  assert.equal(taken.state.inventory.length,s.inventory.length+1);
  assert.deepEqual(taken.steps.map(x=>x.target),['forest.branch','forest.branch']);
});

test('a passive peek, a low visual investigation and physically parting the stems are distinct',()=>{
  const s=valley(),peek=turn(s,'I only peek at the reeds from here. Can I see anything moving?');
  assert.deepEqual(peek.steps.map(x=>x.capability),['peek']);
  assert.equal(peek.state.flags.reedsInspected,false);
  assert.doesNotMatch(peek.outcome,/bowl|coins|crowns|cannot identify the recorded detail/);
  const study=turn(s,'Crouch down and look closely through the reeds.');
  assert.deepEqual(study.steps.map(x=>x.capability),['crouch','observe']);
  assert.equal(study.state.flags.posture,'crouched');
  assert.ok(study.state.flags.reedsInspected&&!study.state.flags.reedsSearchPerformed);
  const physical=turn(s,'Separate those stalks for a good look without taking anything.');
  assert.equal(physical.state.flags.reedsSearchPerformed,true);
  for(const result of [study,physical]){
    assert.match(result.outcome,/three old crowns/i);
    assert.equal(result.state.gold,s.gold);
    assert.deepEqual(result.state.inventory,s.inventory);
  }
});

test('an exact split and a follow-up distinguish contained crowns from the purse',()=>{
  const s=play('Go left','Inspect reeds');
  const one=turn(s,"I'll pocket one of those crowns and leave the other two in the bowl.");
  assert.equal(one.state.gold,s.gold+1);
  const reply=turn(one.state,'Do the coins in the bowl count toward what I can spend?');
  assert.match(reply.outcome,/13 spendable.*two old crowns/i);
  assert.deepEqual(reply.state.memory,one.state.memory);
  const bad=turn(one.state,'Put two coins into my purse but leave one behind.');
  assert.equal(bad.state.gold,reply.state.gold);
  assert.equal(bad.steps[0].succeeded,false);
  const last=turn(one.state,'I tip the coins from the bowl into my purse.');
  assert.equal(last.state.gold,s.gold+3);
  assert.ok(!last.state.flags.bowlTaken);
});

test('cross-scene pronouns track the carried bowl, the listener and the remaining quantity',()=>{
  let s=carry();
  for(const raw of ['Rub the mud off its rim.','Slip just one of the coins into my pocket.',"Let's go back to Hollow Road.",'On to the Broken Bridge.',"I show Gorren the bowl. I'm keeping my money."])
    s=turn(s,raw).state;
  assert.equal(s.gold,13);
  assert.ok(s.flags.bowlStudied&&s.flags.gorrenSawBowl);
  assert.equal(s.flags.ogre,'guarding');
  assert.match(turn(s,'Ask him about it.').outcome,/two|clay|dish|bowl|crowns/i);
});

test('a speaker asking for gear does not spend money or duplicate supplies',()=>{
  const s=camp(),first=turn(s,'Mara, could I have a coil of rope for the trip?');
  assert.equal(first.state.gold,s.gold);
  assert.ok(first.state.flags.ropeGiven);
  const second=turn(first.state,'Mara, could you spare a coil of rope for me?');
  assert.equal(second.state.inventory.filter(x=>x==='Hemp rope').length,1);
  assert.equal(second.steps[0].succeeded,false);
  const maps=turn(s,"I study Mara's charts then open my own map and read it.");
  assert.deepEqual(maps.steps.map(x=>x.target),['camp.charts','inventory.charcoal_star_map']);
});

test('a named oath survives a save, and only an actual signal can settle it',()=>{
  const raw="You have my word, Mara. I'll light the signal at Starwatch for you.";
  let s=turn(camp(),raw).state;
  assert.equal(s.memory.commitments.at(-1).text,raw);
  assert.equal(objective(s.memory.commitments.at(-1)),'signal');
  assert.ok(pledged(s,'signal')&&!s.flags.towerSignal);
  for(const input of ['Return to forest','Go to tower','I read the brass chart. Leave the lantern dark for now.'])s=turn(s,input).state;
  assert.ok(pledged(s,'signal')&&s.flags.towerLore&&!s.flags.towerSignal);
  s=applyAction(s,'Light the lantern').state;
  assert.ok(pledged(loadGame(JSON.stringify(s)),'signal','fulfilled'));
});

test('partial offers do not silently pay in full and explicit retractions cost nothing',()=>{
  const s=bridge();
  for(const text of ['I give Gorren one crown toward the toll, then ask what I still owe.',
    'Pay Gorren the three crowns. Actually, hold on, don’t pay him anything.']){
    const r=turn(s,text);
    assert.equal(r.state.gold,s.gold);
    assert.deepEqual(r.state.flags,s.flags);
    assert.deepEqual(r.state.memory,s.memory);
  }
});

test('no independent suffix, missing tool, quotation, wrong owner or hypothetical is dropped by paraphrase recognition',()=>{
  for(const [s,requests] of [
    [valley(),['I crouch and look closely through those reeds, then go back','If I crouch, inspect the reeds','I tell Mara to look closely at the reeds']],
    [carry(),['Do not tip the coins into my purse','Take the bowl without the coins','I slip three coins into her pocket','What if I slip a coin into my purse?']],
    [camp(),['Mara, could I have a coil of rope and stew?','Mara, could you show me the rope?', 'Read her map and keep it']],
    [bridge(),['I only look at the brake, then let go','Inspect the brake before I lower the load','Go to the valley if I pay him']]
  ])for(const raw of requests)assert.equal(phrasing(s,raw,getSceneAffordances(s).entities),null,raw);
});
