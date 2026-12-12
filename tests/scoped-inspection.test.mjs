import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {phrasing} from '../action-phrasing.js';
import {getSceneAffordances} from '../world-affordances.js';

const travel=(...words)=>words.reduce((s,line)=>applyAction(s,line).state,newGame());
const valley=travel('Follow the bells');
const chapel=travel('Follow the bells','Enter the chapel');
const tower=travel('Go to Thornwood','Go to the tower');
const bridge=travel('Go to the bridge');
const present=(s,text)=>phrasing(s,text,getSceneAffordances(s).entities);
function check(s,text,id){
  const old=structuredClone(s);
  const result=applyAction(s,text);
  assert.deepEqual(s,old);
  const copy=loadGame(JSON.stringify(result.state));
  assert.deepEqual(copy,result.state);
  assert.equal(copy.history.at(-2).text,text);
  assert.equal(copy.turn,s.turn+1);
  assert.equal(copy.gold,s.gold);
  assert.deepEqual(copy.inventory,s.inventory);
  assert.equal(copy.scene,s.scene);
  assert.equal(result.resolvedAction,id,text);
  assert.equal(result.steps.length,1);
  assert.equal(copy.memory.events.at(-1).action,text);
  return {outcome:result.outcome,...copy};
}

test('directional looks bind the opening to the ravine, without reaching the far side',()=>{
  for(const text of ['Look down through the break in the parapet. What lies below me?',
    'I peer past the edge of the bridge to see what is beneath me.']){
    const after=check(bridge,text,'observe bridge.ravine');
    assert.match(after.outcome,/river.*below.*ravine/i);
    assert.equal(after.flags.bridgeInspected,false);
    assert.equal(after.flags.ogre,'guarding');
    assert.equal(after.hp,bridge.hp);
    assert.equal(present(valley,text),null);
  }
});

test('checking condition does not operate or touch a mechanism',()=>{
  for(const text of ["I check what condition the winch is in before touching it.",
    "I'd like to assess the state of the brake without touching anything."]){
    const after=check(bridge,text,'observe bridge.hoist');
    assert.match(after.outcome,/split/);
    assert.equal(after.flags.bridgeInspected,true);
    assert.equal(after.flags.bridgeSlab,bridge.flags.bridgeSlab);
    assert.equal(after.flags.bridgePeg,bridge.flags.bridgePeg);
    assert.equal(after.flags.ogre,bridge.flags.ogre);
  }
});

test('retained readiness changes neither gear nor the unseen encounter',()=>{
  const ready=travel('Raise my guard','Lie down');
  for(const text of ['I get to my feet, my guard still up.',"I stand up without lowering my guard."]){
    const after=check(ready,text,'stand self');
    assert.equal(after.flags.posture,'standing');
    assert.equal(after.flags.combatReady,true);
    assert.equal(after.flags.readiedWeapon,null);
    assert.equal(after.flags.noiseInvestigated,false);
    assert.match(after.outcome,/guard still up/);
    assert.equal(present(newGame(),text),null);
  }
});

test('shallow looking with an explicit restraint transfers across objects',()=>{
  for(const [s,noun,id] of [[valley,'reed bed','valley.reeds'],[tower,'star chart','tower.chart'],[chapel,'altar','chapel.altar']]){
    const after=check(s,'A fleeting look at the '+noun+'. I won’t search it.','peek '+id);
    assert.ok(!after.flags.reedsInspected&&!after.flags.chapelRelic&&!after.flags.towerLore);
    assert.doesNotMatch(after.outcome,/three crowns|bowl|moonlight opens|silver ring|alignment/);
  }
});

test('a limit on contents is compatible with examining the open container',()=>{
  for(const text of ['I look into the silver case and leave everything in place.',
    'Take a proper look inside that open box, but the charm stays there.']){
    const after=check(chapel,text,'observe chapel.reliquary');
    assert.match(after.outcome,/silver moon charm/i);
    assert.equal(after.flags.chapelRelic,false);
  }
  const empty=applyAction(chapel,'Take the silver moon charm').state;
  assert.match(check(empty,'Look inside the case, but leave everything alone.','observe chapel.reliquary').outcome,/empty/);
});

test('purpose licenses reading a local text, with a different action deferred',()=>{
  for(const text of ['Examine the chart to figure out how the rings line up. The signal light can wait.',
    'I pore over the brass disc to learn the alignment, but the lamp comes later.']){
    const after=check(tower,text,'read tower.chart');
    assert.equal(after.flags.towerLore,true);
    assert.equal(after.flags.towerSignal,tower.flags.towerSignal);
    assert.ok(!after.flags.towerSignal);
    assert.match(after.outcome,/third moon/i);
  }
  for(const text of ['Study the chart to work out the alignment. The chart can wait.',
    'Read the chart and light the lantern if I can.',
    'If I study the chart to learn the alignment, what happens?',
    'I read the chart to find out who made it.',
    "I say 'Read the chart to figure out the alignment.'",
    'Do not read the chart. The lantern can wait.'])
    assert.equal(present(tower,text),null,text);
});

test('a gift is a carried copy, distinct from a local chart',()=>{
  const words=['Go to Thornwood','Go to camp','Talk to Mara','Ask Mara for a map','Go to Thornwood','Go to the tower'];
  const s=travel(...words);
  for(const text of ['Unroll my copy to check what places are marked on it.',
    'I spread out the map the hunter gave me and check which locations it shows.']){
    const after=check(s,text,'read inventory.charcoal_star_map');
    assert.match(after.outcome,/Keep.*Chapel.*Tower/);
    assert.equal(after.flags.towerLore,false);
    assert.equal(present(tower,text),null);
  }
  assert.equal(present(s,"Unfold Mara's map and see which places it shows."),null);
});

test('linked inspection uses a carried surface without transferring contents',()=>{
  const s=travel('Go to the valley','Inspect the reeds','Take the bowl','Go to the road');
  for(const text of ['I brush the mud from the rim with my sleeve. Can I make out the design?',
    'Wipe the edge clean to see the tiny etching.']){
    const after=check(s,text,'observe inventory.clay_bowl');
    assert.match(after.outcome,/reeds.*arch.*figure.*stick/);
    assert.equal(after.flags.bowlStudied,true);
    assert.equal(after.flags.crownsTaken,s.flags.crownsTaken);
    assert.ok(!after.flags.probeValley&&!after.flags.sawUndertow);
    assert.equal(present(valley,text),null);
  }
  assert.equal(present(s,'I wipe the lip clean. Can I tell where Mara went?'),null);
});

test('a hypothetical partial fare gives the shortfall without a transaction',()=>{
  for(const [text,expected] of [['If I paid Gorren two coins, would that be enough?',/one short/i],['Would just one crown get me through?',/two short/i]]){
    const {state,outcome}=applyAction(bridge,text);
    assert.match(outcome,expected);
    assert.match(outcome,/three crowns/i);
    assert.equal(state.gold,bridge.gold);
    assert.deepEqual(state.flags,bridge.flags);
  }
});
