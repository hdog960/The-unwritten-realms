import assert from 'node:assert/strict';
import test from 'node:test';
import {newGame,loadGame,applyAction} from '../game.js';
import {meaningTask} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {recoverLocal} from '../meaning-recall.js';
import {passageTerms} from '../meaning-terms.js';
import {learnedMethod} from '../meaning-method.js';
import {evidenceDisplay} from '../meaning-display.js';
import {remaining} from '../region-rules.js';
import {senseOptions} from '../sense-options.js';
import {getSceneAffordances} from '../world-affordances.js';

const at=(...setup)=>setup.reduce((s,c)=>applyAction(s,c).state,newGame());
const traveler=at('go to Thornwood','take the branch','go to the road','go to the valley','inspect the reeds','take the bowl');
const camp=at('go to Thornwood','go to camp','talk to Mara','ask Mara for rope');
const collector=at('go to the valley','inspect the reeds','take one crown','take the bowl','go to the road','go to the bridge');
const bridge=at('go to the bridge');
function play(s,t,id){
  const prior=structuredClone(s);
  const task=meaningTask(s,t);
  assert.ok(task,t);
  const proposal=task.decode({text:JSON.stringify({acts:[id]}),finishReason:'stop'});
  assert.deepEqual(proposal,[id]);
  const r=resolveMeaning(s,t,proposal);
  assert.ok(r,t);
  assert.deepEqual(s,prior);
  assert.equal(r.state.turn,s.turn+1);
  assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
  assert.equal(r.state.history.at(-2).text,t);
  return r;
}

test('only an actual display can carry the named item across a change of focus',()=>{
  for(const [item,text] of [
    ['map','Before I roll her drawing back up, turn it round so she can see it too.'],
    ['cloak','I spread the hem of my cloak out for the hunter to see, still wearing it.']
  ]){
    const r=play(camp,text,'show_'+item);
    assert.equal(r.steps.length,1);
    assert.equal(r.steps[0].target,'camp.mara');
    assert.match(r.steps[0].item,new RegExp(item+'$'));
    assert.deepEqual(r.state.inventory,camp.inventory);
    assert.equal(resolveMeaning(camp,text,['show_rope']),null);
  }
  for(const raw of ['Before I fold her map up, sell it to her.',
     'Before I pack my rope away, turn the map so she can see it.',
     'Before I put my rope away, turn it toward her and give it to her.'])
    for(const id of ['show_map','show_rope'])assert.equal(evidenceDisplay(camp,raw,id),null);
});

test('the part of the tool and the goal of a search do not replace the actual method',()=>{
  const probe='Never mind the coins. Lower the fat end of my stick into the water here till I feel the bed.';
  const r=play(traveler,probe,'sound_water');
  assert.equal(r.steps[0].method,'sound');
  assert.equal(r.steps[0].item,'inventory.sturdy_branch');
  assert.deepEqual(r.state.inventory,traveler.inventory);
  const search="I'll take my time parting the reeds in little bunches and checking right down at their roots. Anything tucked in there? Leave it in place.";
  const fresh=at('go to the valley');
  const v=play(fresh,search,'part_reeds');
  assert.equal(v.state.flags.reedsInspected,true);
  assert.equal(v.state.gold,fresh.gold);
  assert.equal(v.state.flags.bowlTaken,false);
  assert.equal(remaining(v.state.flags),3);
  assert.equal(learnedMethod(fresh,probe,'sound_water'),null);
  for(const raw of [probe.replace('my stick','my boot'),probe.replace('coins','stick'),probe+' Then take three coins.'])
    assert.equal(learnedMethod(traveler,raw,'sound_water'),null);
  assert.equal(learnedMethod(fresh,search.replace('Leave it in place','Sell it'),'part_reeds'),null);
});

test('presentation of a story, a past payment claim, and authorization to spend are distinct',()=>{
  const lie="“I've paid you already!” I tell the ogre, though of course I haven't. That's a bluff, I'm keeping my purse shut.";
  const told=play(bridge,lie,'ask_toll');
  assert.deepEqual(told.steps,[]);
  assert.equal(told.state.gold,12);
  assert.equal(told.state.flags.ogre,'guarding');
  const debit='Settle up with Gorren out of my loose cash. Leave the money rattling in the bowl alone, and hold off on the crossing.';
  const paid=play(collector,debit,'pay_here');
  assert.equal(paid.state.gold,10);
  assert.equal(remaining(paid.state.flags),2);
  assert.equal(paid.state.scene,'bridge');
  assert.equal(paid.state.flags.ogre,'paid');
  for(const raw of [debit.replace('my loose cash','her loose cash'),debit.replace('with Gorren','with Mara'),debit+' Do not pay him.'])
    assert.ok(!passageTerms(collector,raw)?.fare);
  const empty=at('Go to the valley','Search reeds','Take the bowl','Go to the road','Go to the bridge');
  assert.equal(remaining(empty.flags),0);
  assert.equal(resolveMeaning(empty,debit,['pay_here']),null);
  const tale="I offer Gorren this tale for passage. A miser paid a ferryman with his shadow. Come noon the shadow vanished, so the ferryman took the miser home and kept the sun. If that buys my way, I'm off across to the keep.";
  const r=play(bridge,tale,'tell_story');
  assert.equal(r.state.gold,12);
  assert.equal(r.state.scene,'fortress');
  assert.equal(r.steps.length,2);
  assert.ok(!passageTerms(bridge,tale.replace('the shadow vanished','I paid Gorren'))?.story);
  assert.ok(!passageTerms(bridge,tale.replace('off across','not going across'))?.cross);
});

test('a question about flow or a look over the edge never commits travel or a physical test',()=>{
  const bank=at('go to the valley','inspect the reeds');
  const follow="Money's a distraction. If I let the current be my guide, where would it lead me? Stay on this bank while I work it out.";
  const peer="I don't mind heights, I just want to know what's under that missing stretch. Peer over the edge from this side.";
  for(const [s,raw,id] of [[bridge,peer,'look_down'],[bank,follow,'view_current']]){
    const r=play(s,raw,id);
    assert.equal(r.state.scene,s.scene);
    assert.equal(r.state.gold,s.gold);
    assert.equal(r.steps.length,1);
    const senses=senseOptions(s,getSceneAffordances(s).entities);
    for(const wrong of ['never '+raw,'he said '+raw,raw+' Then jump.'])
      assert.equal(recoverLocal(s,wrong.toLowerCase(),[],senses),undefined);
  }
});

test('a condition on a local request cannot be treated as permission',()=>{
  const high=at('go to Thornwood','go to the tower');
  assert.equal(resolveMeaning(high,'Never mind that. Read the chart once I get permission.',['read_chart']),null);
  for(const when of ['once I get permission','when they let me','only on my order','later','subject to approval']){
    const text="I don't mind heights. Peer over the edge "+when+'.';
    assert.equal(resolveMeaning(bridge,text,['look_down']),null,text);
  }
});
