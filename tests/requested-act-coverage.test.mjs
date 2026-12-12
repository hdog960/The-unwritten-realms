import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,actionContext} from '../game.js';
import {sourceActionSlots} from '../action-sources.js';
import {validatePlanActionCoverage} from '../action-contracts.js';

const context=(scene,raw)=>actionContext({...newGame(),scene},raw);
const plan=(ctx,steps)=>({version:2,mode:'attempt',clauses:Object.fromEntries(ctx.sourceClauses.map(s=>[s.id,s.guard||'attempt'])),
  steps:steps.map(([source,capability,target])=>({source,capability,target}))});
const slots=ctx=>ctx.sourceClauses.map(s=>sourceActionSlots(s,{entities:ctx.entities}));
const check=(ctx,steps)=>validatePlanActionCoverage(ctx,plan(ctx,steps));

test('single unfamiliar attention has one grounded demand and cannot expand across catalog targets',()=>{
  for(const [scene,raw,target,other] of [
    ['tower','Without moving off this spot, I face the signal lantern for a better look; I leave it unlit.','tower.lantern','tower.chart'],
    ['camp','I appraise the cooking pot from here.','camp.pot','camp.fire'],
    ['bridge','I size up his club.','bridge.club','bridge.chain']]){
    const ctx=context(scene,raw);
    assert.equal(slots(ctx)[0].length,1,raw);
    assert.equal(check(ctx,[['s0','observe',target]]).allowed,true,raw);
    assert.equal(check(ctx,[['s0','observe',target],['s0','observe',other]]).allowed,false,raw);
    assert.equal(check(ctx,[['s0','observe',other]]).allowed,false,raw);
  }
});

test('body hearing method is one requested listen and does not license bell or environment operations',()=>{
  const ctx=context('crossroads','I cup a hand to my ear and concentrate on the sound behind me; listening only, with my eyes closed.');
  assert.equal(slots(ctx)[0].length,1);
  assert.equal(check(ctx,[['s0','listen','crossroads.noise']]).allowed,true);
  assert.equal(check(ctx,[['s0','listen','crossroads.noise'],['s0','listen','crossroads.bell']]).allowed,false);
  assert.equal(check(ctx,[['s0','listen','crossroads.bell']]).allowed,false);
});

test('focus modifiers do not add an act or erase a named passive target',()=>{
  const ctx=context('valley','I just peek toward the growth from where I am. No close examination and no reaching in.');
  assert.equal(slots(ctx)[0].length,1);
  assert.equal(check(ctx,[['s0','peek','valley.reeds']]).allowed,true);
  assert.equal(check(ctx,[['s0','peek','valley.chapel']]).allowed,false);
  assert.equal(check(ctx,[['s0','peek','valley.reeds'],['s0','listen','valley.environment']]).allowed,false);
});

test('unfamiliar preparation and inspection remain two positive acts before any effect',()=>{
  for(const [scene,raw] of [
    ['valley','I bring my rusty blade up between me and the rustling growth, then study the gaps from the path without disturbing a stalk.'],
    ['bridge',"I set my feet for trouble and study the ogre's club, without swinging at him."]]){
    const ctx=context(scene,raw),target=scene==='valley'?'valley.reeds':'bridge.club';
    assert.equal(slots(ctx)[0].length,2,raw);
    const missing=check(ctx,[['s0','observe',target]]);
    assert.equal(missing.allowed,false,raw);assert.equal(missing.code,'missing_action',raw);
  }
  const ctx=context('bridge',"I set my feet for trouble and study the ogre's club, without swinging at him.");
  const accepted=check(ctx,[['s0','ready','self'],['s0','observe','bridge.club']]);
  assert.equal(accepted.allowed,true);assert.equal(accepted.stepSources.length,2);
  assert.match(accepted.stepSources[0],/feet/);assert.doesNotMatch(accepted.stepSources[0],/club/);
  assert.match(accepted.stepSources[1],/club/);assert.doesNotMatch(accepted.stepSources[1],/feet/);
});

test('genuine unfamiliar compounds retain ordered independent acts',()=>{
  const ctx=context('bridge','I settle his demand and continue toward the keep.');
  assert.equal(slots(ctx)[0].length,2);
  assert.equal(check(ctx,[['s0','pay','bridge.ogre'],['s0','move','route.fortress']]).allowed,true);
  assert.equal(check(ctx,[['s0','pay','bridge.ogre']]).allowed,false);
  const duration=context('tower','I spend a moment reading the chart and listening to the room.');
  assert.equal(slots(duration)[0].length,2);
  assert.equal(check(duration,[['s0','read','tower.chart'],['s0','listen','here']]).allowed,true);
});

test('coordinated named objects reuse only the original verb and preserve ordering',()=>{
  for(const [scene,raw,a,b,third] of [
    ['tower','I inspect the lantern and the chart.','tower.lantern','tower.chart','tower.stairs'],
    ['bridge','I inspect the chain and the club.','bridge.chain','bridge.club','bridge.ogre']]){
    const ctx=context(scene,raw),demands=slots(ctx)[0];
    assert.equal(demands.length,2,raw);assert.ok(demands[1].ranges.length>1,raw);
    for(const slot of demands)for(const [start,end] of slot.ranges)assert.ok(raw.slice(start,end).trim(),raw);
    const good=check(ctx,[['s0','observe',a],['s0','observe',b]]);
    assert.equal(good.allowed,true,raw);assert.match(good.stepSources[1],/inspect/i);
    for(const bad of [[a],[b,a],[a,a],[a,b,third]])
      assert.equal(check(ctx,bad.map(target=>['s0','observe',target])).allowed,false,raw+' '+bad);
  }
});

test('descriptive noun coordination does not invent a second verb or arbitrary target',()=>{
  const ctx=context('tower','I appraise the red and black markings.');
  assert.equal(slots(ctx)[0],null);
  assert.equal(check(ctx,[['s0','observe','tower.lantern'],['s0','observe','tower.chart']]).allowed,false);
});

test('questions promises reports and restrictions do not acquire executable slots',()=>{
  for(const raw of ['Could I inspect the lantern and the chart?','I promise to brace and inspect the reeds.',
    'I say "raise your guard and inspect the chain".','If it attacks, I ready myself and strike.',
    'No close examination and no reaching in.']){
    const ctx=context('tower',raw);
    assert.ok(slots(ctx).every(value=>Array.isArray(value)&&value.length===0),raw);
  }
});

test('purpose and manner complements remain part of one operation',()=>{
  for(const [scene,raw] of [
    ['tower','I inspect the lantern to see whether it is lit.'],
    ['bridge','I examine the chain with care and patience.'],
    ['crossroads','I turn my head to identify the source of the noise.']]){
    const ctx=context(scene,raw);
    assert.equal(slots(ctx)[0].length,1,raw);
  }
});

test('unknown direct objects never become a later known nearby object',()=>{
  for(const raw of ['I appraise the box beside the lantern.','I assess the case with the chart beside it.']){
    const ctx=context('tower',raw);
    assert.equal(check(ctx,[['s0','observe','tower.lantern']]).allowed,false,raw);
    assert.equal(check(ctx,[['s0','observe','tower.chart']]).allowed,false,raw);
  }
});

test('declared crouch and conceal equivalence remains bounded and recorded',()=>{
  const ctx=context('valley','I sink into a crouch behind the reeds beside the path.'),demands=slots(ctx)[0];
  assert.equal(demands.length,1);assert.equal(demands[0].composite,'crouch_conceal');
  assert.equal(check(ctx,[['s0','conceal','valley.cover']]).allowed,true);
  assert.equal(check(ctx,[['s0','crouch','self'],['s0','conceal','valley.cover']]).allowed,true);
  assert.equal(check(ctx,[['s0','conceal','valley.cover'],['s0','listen','here']]).allowed,false);
});

test('an auditory body method preserves listening without a repeated hearing-only restriction',()=>{
  const ctx=context('crossroads','I cup a hand to my ear and concentrate on the sound behind me.');
  assert.deepEqual(slots(ctx)[0][0].families,['listen']);
  assert.ok(slots(ctx)[0][0].methodRanges.length);
  assert.equal(check(ctx,[['s0','listen','crossroads.noise']]).allowed,true);
  for(const capability of ['observe','peek'])assert.equal(check(ctx,[['s0',capability,'crossroads.noise']]).allowed,false);
});

test('comma-coordinated objects require every named object in order',()=>{
  const ctx=context('bridge','I appraise the chain, the club, and the hoist.');
  assert.equal(slots(ctx)[0].length,3);
  assert.equal(check(ctx,[['s0','observe','bridge.chain'],['s0','observe','bridge.club'],['s0','observe','bridge.hoist']]).allowed,true);
  assert.equal(check(ctx,[['s0','observe','bridge.chain']]).allowed,false);
  assert.equal(check(ctx,[['s0','observe','bridge.chain'],['s0','observe','bridge.club'],['s0','observe','bridge.club']]).allowed,false);
});

test('an explicit earlier object in this request outranks an incidental later discovery',()=>{
  const ctx=context('valley','I appraise the reeds and examine them.');
  const accepted=check(ctx,[['s0','observe','valley.reeds'],['s0','observe','valley.reeds']]);
  assert.equal(accepted.allowed,true);
  assert.deepEqual(accepted.stepReferences,[null,['valley.reeds']]);
  const later=context('valley','Take them.');
  assert.deepEqual(check(later,[['s0','take','valley.coins']]).stepReferences,[null]);
});
