import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,loadGame,sceneKnowledge} from '../game.js';
import {remaining} from '../region-rules.js';
import {regionalObject} from '../world-bible.js';
import {playerClarification} from '../player-clarification.js';

function play(state,...commands){
  for(const raw of commands){
    const before=structuredClone(state),result=applyAction(state,raw);
    assert.deepEqual(state,before);
    state=loadGame(JSON.stringify(result.state));
    assert.deepEqual(state,result.state,raw);
    assert.equal(state.turn,before.turn+1);
    assert.equal(state.history.at(-2).text,raw);
    assert.equal(state.history.at(-1).canonical,result.outcome);
    assert.ok(!result.freeform&&!result.recordedClarification,raw+' — '+result.outcome);
  }
  return state;
}
const find=()=>play(newGame(),'Move toward the bells','Investigate the reeds');
const text=state=>state.history.at(-1).canonical;

test('the phone encounter keeps both intentions, then resolves waiting and a two-part pickup',()=>{
  const hiding=play(newGame(),'I quickly hide while making sure nothing is sneaking up behind me.');
  assert.equal(hiding.flags.coverId,'crossroads.cover');
  assert.match(text(hiding),/shoulder.*ferns/);
  const seen=play(hiding,'Wait to see if anything comes out');
  assert.match(text(seen),/ivy-antlered deer/);
  assert.equal(seen.flags.noiseInvestigated,true);
  assert.equal(seen.flags.coverId,'crossroads.cover');
  const before=play(seen,'Move toward the bells','Investigate the reeds');
  const after=play(before,'I take the bowl and investigate it');
  assert.equal(after.turn,5);
  assert.equal(after.gold,12);
  assert.equal(remaining(after.flags),3);
  assert.equal(after.flags.bowlStudied,true);
  assert.equal(after.flags.focusId,'inventory.clay_bowl');
  assert.match(text(after),/lift.*three old crowns.*drawing.*stick/s);
  assert.ok(!after.flags.sawUndertow);
  assert.equal(after.memory.events.length,before.memory.events.length+1);
  assert.deepEqual(after.inventory,[...before.inventory,'Cracked clay bowl']);
  assert.equal(regionalObject(after,'valley.bowl'),null);
  const ids=sceneKnowledge(after).publicEntities.map(e=>e.id);
  assert.ok(!ids.includes('valley.bowl')&&ids.includes('inventory.clay_bowl'));
  assert.equal(ids.filter(id=>id==='valley.coins').length,1);
});

test('a carried find moves with you, preserves partial withdrawals and cannot pay out twice',()=>{
  const before=play(find(),'Take one crown','Pick up the container','Check the contents of the bowl');
  assert.match(text(before),/two old crowns/);
  const after=play(before,'Search the reeds','Enter the chapel',"What's in the bowl?");
  assert.equal(after.gold,13);
  assert.match(text(after),/two old crowns/);
  assert.equal(regionalObject(after,'valley.coins').quantity,2);
  const paid=play(after,'I pocket the coins','Leave the chapel','Search the reeds','Investigate the reeds');
  assert.equal(paid.gold,15);
  assert.equal(remaining(paid.flags),0);
  assert.equal(regionalObject(paid,'valley.coins'),null);
  assert.doesNotMatch(text(paid),/bowl still rests/);
  assert.equal(applyAction(paid,'Take the bowl').state.inventory.length,paid.inventory.length);
  assert.equal(applyAction(paid,'Take the coins').state.gold,15);
  assert.equal(loadGame({...paid,inventory:[...paid.inventory,'Cracked clay bowl']}),null);
  assert.equal(loadGame({...paid,inventory:[]}),null);
});

test('a pickup can be referred to after transfer in a compound command or after reload',()=>{
  for(const [scene,command,name] of [['forest','take the branch and inspect it','Sturdy branch'],
    ['chapel','pick up the charm and examine it','Silver moon charm']]){
    const start={...newGame(),scene};
    const result=applyAction(start,command);
    assert.equal(result.executedSteps,2);
    assert.match(result.steps[1].resolvedTarget,/^inventory\./);
    assert.ok(play(start,command).inventory.includes(name));
  }
  const found=find(),bowl=play(found,'Take it');
  assert.equal(bowl.gold,12);
  assert.equal(play(bowl,'Investigate it').flags.bowlStudied,true);
  assert.equal(play(bowl,'Take them').gold,15);
  assert.equal(play(found,'I pick up the bowl and look it over').flags.bowlStudied,true);
  assert.equal(play(found,'Take the bowl with the coins inside').gold,12);
});

test('the planner cannot pocket coins on behalf of a container request',()=>{
  const s=find(),raw='I take the bowl and investigate it';
  const plan=target=>({version:2,mode:'attempt',clauses:{s0:'attempt',s1:'attempt'},
    steps:[{source:'s0',capability:'take',target},{source:'s1',capability:'observe',target:'valley.bowl'}]});
  const bad=applyActionPlan(s,raw,plan('valley.coins'));
  assert.ok(bad.recordedClarification);
  assert.doesNotMatch(playerClarification(s,raw,bad.outcome),/operation|target|clause/);
  assert.deepEqual(bad.state.inventory,s.inventory);
  assert.equal(bad.state.gold,12);
  const good=applyActionPlan(s,raw,plan('valley.bowl'));
  assert.equal(good.state.flags.bowlStudied,true);
  assert.equal(good.state.gold,12);
  for(const raw of ['take the bowl without the coins','pick up the bowl without taking any coins','take the bowl and leave the coins']){
    const next=applyAction(s,raw).state;
    assert.equal(next.gold,12,raw);
    assert.equal(next.flags.bowlTaken,false,raw);
  }
});

test('purpose and exclusions on reed searches never authorize collection',()=>{
  for(const raw of ["I search the reeds but don't take anything",'Search the reeds without picking anything up',
    'I search the reeds but leave everything where it is','Search the reeds for tracks']){
    const s=play(newGame(),'go left',raw);
    assert.equal(s.gold,12);
    assert.equal(s.flags.reedsInspected,true);
  }
});

test('the two witnesses remember a shown bowl without pocketing coins or granting passage',()=>{
  const carried=play(find(),'Pick up the bowl','Return to the road');
  const camp=play(carried,'Enter the forest','Follow the smoke','Show Mara the bowl');
  assert.match(text(camp),/branch/);
  assert.match(text(play(camp,'Show Mara the bowl')),/reeds/);
  const bridge=play(carried,'Approach the bridge','Show Gorren the bowl');
  assert.match(text(bridge),/OLD/);
  assert.equal(bridge.flags.ogre,'guarding');
  assert.equal(bridge.gold,12);
  assert.equal(remaining(bridge.flags),3);
});

test('a save from before the pickup feature can continue at the bowl',()=>{
  const old=find();
  for(const key of ['maraSawBowl','gorrenSawBowl','bowlTaken','bowlStudied'])delete old.flags[key];
  assert.equal(play(loadGame(old),'I take the bowl and investigate it').flags.bowlStudied,true);
});
