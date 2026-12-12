import assert from 'node:assert/strict';
import test from 'node:test';
import {applyAction,newGame,loadGame} from '../game.js';
import {scopedOffers} from '../meaning-offers.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {meaningTask} from '../meaning-task.js';
import {passageTerms} from '../meaning-terms.js';

const at=(...commands)=>commands.reduce((s,c)=>loadGame(applyAction(s,c).state),newGame());
const camp=at('go to Thornwood','go to camp','talk to Mara');
const bridge=at('go to the bridge');
const water=at('go to Thornwood','take the branch','go to the road','go to the valley','sound the water with my branch','go to the chapel');
function check(s,raw,action,wrong){
  const snapshot=structuredClone(s);
  const task=meaningTask(s,raw);
  const decode=acts=>task.decode({text:JSON.stringify({acts}),finishReason:'stop'});
  assert.ok(task,raw);
  assert.equal(decode([wrong]),null,raw);
  assert.equal(resolveMeaning(s,raw,[wrong]),null,raw);
  const r=resolveMeaning(s,raw,decode([action]));
  assert.ok(r,raw);
  assert.deepEqual(s,snapshot);
  assert.deepEqual(loadGame(r.state),r.state);
  assert.equal(r.state.turn,s.turn+1);
  assert.equal(r.state.history.at(-2).text,raw);
  return r.state;
}

test('an indirect request uses only what the person can spare now',()=>{
  const ask="Mara, I'd be grateful for a length of rope if you've got one going spare.";
  const pair=['I tell her I could really use a length of rope and ask if she can spare me some.',ask];
  for(const t of pair){
    const a=check(camp,t,'request_rope','ask_rope');
    assert.equal(a.flags.ropeGiven,true);
    assert.equal(a.inventory.length,camp.inventory.length+1);
    const b=check(a,t,'rope_limit','request_rope');
    assert.deepEqual(b.inventory,a.inventory);
  }
  for(const t of [ask.replace('Mara','Gorren'),ask.replace('length','pair'),ask+' Give her my map.',ask.replace('if','unless'),ask.replace('rope','satin'),"I'd be grateful for a rope."])
    assert.equal(scopedOffers(camp,t),undefined,t);
});

test('a previous method binds the memory to its site and the action to this site',()=>{
  const t="Let's try what worked in the valley. I sink the stick by the altar till the tip finds the bottom.";
  const a=check(water,t,'sound_water','go_valley');
  assert.equal(a.scene,'chapel');
  assert.deepEqual(a.inventory,water.inventory);
  assert.match(a.history.at(-1).text,/Bellrace/i);
  for(const other of [t.replace('valley','chapel'),t.replace('altar','reeds'),t.replace('stick','hand'),t+' Take the charm.'])
    assert.ok(!scopedOffers(water,other)?.length,other);
  assert.equal(resolveMeaning(at('go to Thornwood','inspect the bootprints'),"I'll pick up that fallen limb on the way back. Which way did those boots go again?",['take_branch']),null);
});

test('preserving the purse is compatible with an actual story or a bluff',()=>{
  const raw='For my fare I tell Gorren this yarn. A miser taught his echo to beg, then spent all winter trying to collect from it. I keep my wallet shut.';
  const bluff='“Check your books, big guy, my fare’s paid.” Pure bluff. Every penny stays right here in my pocket.';
  const a=check(bridge,raw,'tell_story','pay_here');
  const b=check(bridge,bluff,'ask_toll','pay_here');
  assert.equal(a.gold,bridge.gold);assert.equal(b.gold,bridge.gold);
  assert.equal(a.flags.ogre,'charmed');assert.equal(b.flags.ogre,'guarding');
  assert.equal(a.scene,'bridge');assert.equal(b.scene,'bridge');
  for(const t of [bluff.replace('big guy','Mara'),bluff.replace('bluff','truth'),raw.replace('keep','empty'),raw+' Now cross.'])
    assert.equal(passageTerms(bridge,t),undefined,t);
});

test('a pause after delivery leaves the payer on the original side',()=>{
  const raw="I count out the price of passage into the ogre's palm. I'm staying on this bank for a minute, though.";
  const paid=check(bridge,raw,'pay_here','pay_cross');
  assert.equal(paid.gold,bridge.gold-3);assert.equal(paid.scene,bridge.scene);
  assert.equal(resolveMeaning(paid,raw,['pay_here']),null);
});
