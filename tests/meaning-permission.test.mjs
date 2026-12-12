import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {meaningTask} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';

const at=(...actions)=>actions.reduce((s,t)=>loadGame(applyAction(s,t).state),newGame());
const woods=at('Enter forest');
const tower=at('Enter forest','Go to the tower');
function rejected(s,text,...plans){
  const before=JSON.stringify(s);
  const task=meaningTask(s,text);
  for(const acts of plans){
    assert.ok(!task?.decode({finishReason:'stop',text:JSON.stringify({acts})}),text+' decoded '+acts);
    assert.equal(resolveMeaning(s,text,acts),null,text+' committed '+acts);
  }
  assert.equal(JSON.stringify(s),before);
}
test('deferments are checked at the final boundary, including on a compound turn',()=>{
  for(const clause of ['provided it is safe','when I ask','under no circumstances','assuming it works','after I leave','tomorrow','at dusk','in my dreams','should I give the order','in two days']){
    rejected(tower,'Read the chart and only then light the signal '+clause+'.',['read_chart','light_lantern'],['light_lantern','read_chart'],['read_chart']);
    rejected(woods,'Inspect the tracks '+clause+' then go wherever they went.',['age_tracks','go_tower'],['go_tower']);
  }
  rejected(tower,'Read the chart and only then light the signal?',['light_lantern','read_chart'],['read_chart','light_lantern']);
  rejected(tower,'Read the chart under no circumstances.',['read_chart']);
  rejected(woods,'Take the branch then go to camp tomorrow.',['take_branch','go_camp']);
});
test('a reported command cannot be executed even by a competing fallback',()=>{
  for(const p of ['She said','He suggested','I was told to','I heard him say','Perhaps','I would','Should I']){
    rejected(woods,p+' take the branch then crouch',['crouch','take_branch'],['take_branch','crouch'],['take_branch']);
    rejected(woods,p+' take the branch then go to camp',['take_branch','go_camp'],['go_camp']);
  }
});
test('an opposite or excluded route is never an instruction to approach',()=>{
  const prefix="I was going to follow the boot trail but I've changed my mind. ";
  for(const clause of ['Go away from camp.', 'Go in the opposite direction from camp.', 'Go nowhere near the camp.', 'Go anywhere but camp.','Go around the camp.', 'Go to camp seems risky.'])
    rejected(woods,prefix+clause,['go_camp']);
  rejected(woods,'Take the branch then climb the tree',['take_branch'],['go_tower']);
  for(const noun of ['blueprints','hoofprints','fingerprints','pawprints'])
    rejected(woods,'Take the branch then go to the '+noun+'.',['take_branch','go_tower']);
  rejected(woods,'Take the branch then go to the cookbook.',['take_branch','go_camp']);
});
test('a gesture or a different object cannot become a signal or chart reading',()=>{
  rejected(tower,'Give the guards a wink.',['light_lantern']);
  rejected(tower,'Read the medical chart.',['read_chart']);
  rejected(tower,'Read the medical report.',['read_chart']);
  rejected(tower,'Send a flash to the keep with my mirror.',['light_lantern']);
});
test('present orders with a distinct restraint still allow what the player asked',()=>{
  const s=newGame();
  const t="Hang on, don't turn around. Going by the sound alone, can I tell what made that snap?";
  const r=resolveMeaning(s,t,['hear_snap']);
  assert.ok(r);
  assert.equal(r.state.flags.noiseInvestigated,s.flags.noiseInvestigated);
  const a=resolveMeaning(tower,'Read the chart and only then light the signal.',['read_chart','light_lantern']);
  assert.ok(a?.state.flags.towerLore&&a.state.flags.towerSignal);
});
