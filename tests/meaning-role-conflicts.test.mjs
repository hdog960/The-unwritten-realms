import assert from 'node:assert/strict';
import test from 'node:test';
import {applyAction,newGame,loadGame} from '../game.js';
import {rolePair} from '../meaning-roles.js';
import {passageTerms} from '../meaning-terms.js';
import {meaningTask} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {localQuestion} from '../meaning-recall.js';
import {discoursePlan} from '../meaning-discourse.js';
import {learnedPickup} from '../meaning-custody.js';

const at=(...commands)=>commands.reduce((s,c)=>loadGame(applyAction(s,c).state),newGame());
const road=at('look behind me','go to Thornwood','take the branch','go to the road','crouch');
const forest=at('go to Thornwood');
const bridge=at('go to the bridge');
const chapel=at('go to the valley','inspect the reeds','take the bowl','go to the chapel');
const valley=at('go to Thornwood','take the branch','go to the road','go to the valley');

function verify(s,text,acts,denied=[]){
  const before=structuredClone(s);
  const task=meaningTask(s,text);
  const decode=ids=>task.decode({text:JSON.stringify({acts:ids}),finishReason:'stop'});
  assert.ok(task,text);
  for(const proposal of denied){
    assert.equal(decode(proposal),null,proposal.join());
    assert.equal(resolveMeaning(s,text,proposal),null,proposal.join());
  }
  assert.deepEqual(decode(acts),acts);
  const turn=resolveMeaning(s,text,acts);
  assert.ok(turn,text);
  assert.deepEqual(s,before);
  const a=loadGame(turn.state);
  assert.deepEqual(a,turn.state);
  assert.equal(a.turn,s.turn+1);
  assert.equal(a.history.at(-2).text,text);
  return a;
}

test('a reference to a sound gives a destination after standing',()=>{
  const text='Up out of this squat and off towards that bell I heard on the left.';
  const s=verify(road,text,['stand','go_valley'],[['hear_bell'],['go_valley'],['stand'],['go_valley','stand']]);
  assert.equal(s.scene,'valley');
  assert.equal(s.flags.posture,'standing');
  assert.deepEqual(s.inventory,road.inventory);
  assert.equal(rolePair(newGame(),text),undefined);
  for(const other of ['right','far bank','left or right'])
    assert.equal(rolePair(road,text.replace('left',other)),undefined);
  assert.equal(rolePair(road,text.replace(' and off',' then head').replace('left','right')),undefined);
});

test('a greeting at the destination cannot be left behind',()=>{
  const t="Let's take the smoky way down. Once we're there, find whoever's cooking and say hi for me.";
  const a=verify(forest,t,['go_camp','on_arrival_talk'],[['go_camp'],['on_arrival_talk'],['on_arrival_talk','go_camp']]);
  assert.equal(a.scene,'camp');
  assert.equal(a.inventory.length,forest.inventory.length+1);
  assert.match(a.inventory.at(-1),/map/i);
});

test('a held item need not be studied, and other discoveries still work',()=>{
  for(const suffix of ['Hang on to my bowl as well.','Keep my cracked clay bowl in my pack.','My bowl stays with me.']){
    const t="I'll have that little silver piece out of the shrine. "+suffix;
    const a=verify(chapel,t,['take_charm'],[['take_charm','study_bowl'],['study_bowl']]);
    assert.equal(a.inventory.length,chapel.inventory.length+1);
    assert.ok(a.inventory.includes('Cracked clay bowl'));
    assert.equal(a.gold,chapel.gold);
    assert.equal(a.flags.bowlStudied,chapel.flags.bowlStudied);
    assert.doesNotMatch(a.history.at(-1).text,/etch|figures/i);
  }
  const hoist=at('go to Thornwood','take the branch','go to the road','go to the bridge');
  verify(hoist,"Reckon that contraption could hold my weight? I give the hoist's stopping mechanism a thorough visual once-over, keeping my stick well clear.",['view_brake'],[['view_brake','inspect_branch']]);
});

test('watching for a duration does not require the subject to appear first',()=>{
  const s=newGame();
  const a=verify(s,'Freeze and watch over my shoulder for as long as it takes to spot the culprit.',['wait_watch']);
  assert.deepEqual(a.inventory,s.inventory);
  assert.equal(a.scene,'crossroads');
  assert.match(a.history.at(-1).text,/stag|deer|antler/i);
  assert.equal(resolveMeaning(s,'Watch behind me as long as someone gives permission.',['wait_watch']),null);
});

test('the cost of passage must be delivered to the right hand and paid just once',()=>{
  const t="Count the price of passage into Gorren's palm for me. I want another minute on this bank afterwards.";
  const a=verify(bridge,t,['pay_here'],[['pay_cross'],['ask_toll']]);
  assert.equal(a.gold,bridge.gold-3);
  assert.equal(a.scene,'bridge');
  assert.equal(a.flags.ogre,'paid');
  assert.match(a.history.at(-1).text,/palm/);
  assert.equal(passageTerms(a,t),undefined);
  for(const other of [t.replace('into','in'),t.replace("Gorren's",'my'),t.replace('this bank','the far bank'),t.replace('Count','Maybe count'),t.replace('the price','half the price')])
    assert.equal(passageTerms(bridge,other)?.fare,undefined,other);
});

test('story amounts do not authorize a debit and character speech cannot grant passage',()=>{
  const t="Gorren gets a tale for his trouble. I'll tell him how a fortune of three crowns was lying in wait for a poor traveller, then head over to the keep.";
  const a=verify(bridge,t,['tell_story'],[['ask_story'],['pay_cross']]);
  assert.equal(a.gold,bridge.gold);
  assert.equal(a.scene,'fortress');
  for(const other of [t.replace('Gorren','Mara'),t.replace('a fortune','a toll'),t.replace('was lying','was already paid'),t.replace('him','her'),t.replace('then head','then maybe head')])
    assert.equal(passageTerms(bridge,other)?.story,undefined,other);
});

test('a hypothetical destination or a delayed negotiation only calls for a local observation',()=>{
  const flow='If I went with the current, where would I end up? Just getting my bearings.';
  const brake="What's gone wrong with the lifting gear here? I'll deal with the toll after I know.";
  const water=verify(valley,flow,['view_current'],[['go_chapel']]);
  assert.equal(water.scene,valley.scene);
  const gears=verify(bridge,brake,['view_brake'],[['pay_here'],['ask_toll']]);
  assert.equal(gears.gold,bridge.gold);
  assert.equal(gears.flags.ogre,bridge.flags.ogre);
  assert.equal(localQuestion(valley,flow.toLowerCase()+' now move.'),undefined);
  assert.equal(localQuestion(bridge,brake.toLowerCase().replace('gear','gear and the gate')),undefined);
});

test('a deferred conversation keeps the original promise and no supply request',()=>{
  const camp=at('go to Thornwood','go to camp','talk to Mara');
  const vow="Tell her she has my word that I'll get the tower beacon burning";
  const a=verify(camp,vow+'. We can talk supplies later.',['pledge_signal'],[['ask_rope']]);
  assert.deepEqual(a.inventory,camp.inventory);
  assert.equal(a.memory.commitments.length,camp.memory.commitments.length+1);
  assert.ok(JSON.stringify(a.memory.commitments).includes(vow));
  assert.equal(discoursePlan(camp,vow+'. We can talk supplies now.'),undefined);
});

test('a tool held in reserve keeps a separate hand action available',()=>{
  const t="I've got a stick if I need it later. For now skim my fingertips across the water.";
  const a=verify(valley,t,['touch_water'],[['probe_water']]);
  assert.deepEqual(a.inventory,valley.inventory);
  assert.equal(discoursePlan(valley,t.replace('a stick','a cable')),undefined);
  assert.equal(discoursePlan(valley,t.replace('my fingertips','it')),undefined);
});

test('a future trip can carry an object but cannot initiate the pickup',()=>{
  const t="That bit of fallen timber looks handy. I'll bring it along when I go up there. For now just grab it.";
  const s=at('go to Thornwood','inspect the bootprints');
  const a=verify(s,t,['take_branch'],[['take_branch','go_tower'],['go_tower']]);
  assert.equal(a.scene,'forest');
  assert.ok(a.inventory.includes('Sturdy branch'));
  assert.equal(learnedPickup(s,t.split(' For now')[0],'take_branch'),null);
  assert.equal(learnedPickup(s,t.replace('when','and'),'take_branch'),null);
  assert.equal(learnedPickup(s,t.replace('it along','the bowl along'),'take_branch'),null);
});

test('a carried remainder must agree with both the request and the actual transfer',()=>{
  const s=at('go to the valley','inspect the reeds','take the bowl');
  const text='One little clink from dish to purse, please. The other two can ride where they are.';
  const a=verify(s,text,['pocket_1'],[['pocket_2'],['take_bowl']]);
  assert.equal(a.gold,s.gold+1);
  assert.deepEqual(a.inventory,s.inventory);
  assert.equal(resolveMeaning(a,text,['pocket_1']),null);
  assert.equal(resolveMeaning(s,text.replace('two','one'),['pocket_1']),null);
});

test('an end kept in hand must be part of the exhibit the person just gave you',()=>{
  const s=at('go to Thornwood','go to camp','talk to Mara','ask Mara for rope');
  const t='Hold up the coil she just gave me for her to see. My end stays in my fist.';
  const a=verify(s,t,['show_rope'],[['show_map']]);
  assert.deepEqual(a.inventory,s.inventory);
  assert.equal(resolveMeaning(s,t.replace('coil','map'),['show_map']),null);
});
