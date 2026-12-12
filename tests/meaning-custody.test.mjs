import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction} from '../game.js';
import {learnedPickup} from '../meaning-custody.js';
import {MAX_REQUEST} from '../campaign.js';

const play=(state,...actions)=>actions.reduce((s,a)=>applyAction(s,a).state,state);
const forest=play(newGame(),'Go to Thornwood');
const valley=play(newGame(),'Go to the valley');
const reeds=play(valley,'Inspect the reeds');
const chapel=play(valley,'Enter the chapel');
const equipped=play(forest,'Take the branch','Go to the road','Go to the valley');
const sounded=play(equipped,'Sound the water with my branch','Enter the chapel');
const subjects=[
  [forest,'take_branch','the fallen ash branch'],
  [reeds,'take_bowl','the cracked clay bowl'],
  [chapel,'take_charm','the silver moon charm']
];

test('a single named acquisition must match the proposed object in the live scene',()=>{
  for(const [s,id,noun] of subjects){
    const before=structuredClone(s);
    for(const raw of [
      'Take '+noun+'.', 'I carefully pick '+noun+' up.', 'I’ll bring '+noun+' with me.',
      'We place '+noun+' in our pack.', 'Okay, let me collect '+noun+' now!',
      'I’m picking up '+noun+'.', noun+' looks handy. I’ll take it along.'
    ]){
      assert.equal(learnedPickup(s,raw,id),id,raw);
      for(const [other,otherId] of subjects){
        if(otherId===id)continue;
        assert.equal(learnedPickup(s,raw,otherId),null,raw);
        assert.equal(learnedPickup(other,raw,otherId),null,raw);
      }
    }
    assert.deepEqual(s,before);
    assert.equal(learnedPickup(play(s,'Take the '+id.slice(5)),'Take '+noun,id),null);
    assert.equal(learnedPickup({...s,flags:{...s.flags,ending:'restored'}},'Take '+noun,id),null);
  }
  assert.equal(learnedPickup(valley,'Pick up the bowl','take_bowl'),null);
  assert.equal(learnedPickup({...forest,inventory:['Sturdy branch']},'Grab the branch','take_branch'),null);
});

test('the evaluated subject may supply the object, and an unchanged stance adds no action',()=>{
  const crouched=play(forest,'Crouch down');
  for(const [s,id,raw] of [
    [forest,'take_branch','That downed bough seems strong enough for our needs. We’ll lug it along, but we’re in no hurry to move on.'],
    [forest,'take_branch','I’m staying here for now. I’ll haul the sturdy stick off the trail.'],
    [forest,'take_branch','This bit of wood will come in handy, so I’ll pick it up.'],
    [forest,'take_branch','This branch seems handy. Still standing, I’ll pick it up, please.'],
    [forest,'take_branch','I take that ash limb while I remain standing.'],
    [crouched,'take_branch','Still crouched, grab the straight branch.'],
    [reeds,'take_bowl','Leaving can wait. I’ll carry the whole dish from the reeds with me.'],
    [reeds,'take_bowl','That earthenware vessel looks useful. I’m taking it with me.'],
    [chapel,'take_charm','The little silvery pendant seems interesting. Tuck it into my pocket.'],
    [chapel,'take_charm','Pocket this moon-shaped amulet from the open case. I won’t leave yet.']
  ])assert.equal(learnedPickup(s,raw,id),id,raw);
  assert.equal(learnedPickup(forest,'Still crouched, grab the straight branch.','take_branch'),null);
  assert.equal(learnedPickup(crouched,'Stay standing and grab the stick.','take_branch'),null);
});

test('a carried instrument and previously completed work stay separate from the pickup',()=>{
  for(const raw of [
    'Before we return to sounding the stream, stow the little amulet. Soundings can wait until later.',
    'I’ll pocket this silvery pendant before I resume measuring the depth.',
    'Having tested the water with my stick, I take the trinket from the reliquary.',
    'I used my branch to check the depth earlier. I’ll collect the moon charm now.',
    'I’ve already sounded the water. Slip the medallion into my bag.',
    'With my ash stick still in hand, I retrieve the charm.'
  ]){
    assert.equal(learnedPickup(sounded,raw,'take_charm'),'take_charm',raw);
    assert.equal(learnedPickup(chapel,raw,'take_charm'),null,raw);
    assert.equal(learnedPickup(sounded,raw,'take_branch'),null,raw);
  }
  const noHistory=play(equipped,'Enter the chapel');
  assert.equal(learnedPickup(noHistory,'I tested the water. Take the charm.','take_charm'),null);
  for(const raw of [
    'Test the water with my stick, then pocket the charm.',
    'Pocket the charm while I sound the water.',
    'Before I pocket the charm, measure the water with my branch.',
    'The amulet looks nice. My stick is still in hand. I’ll take it.',
    'Fish the charm out with my branch.', 'I lift the charm with my stick.',
    'I used my stick to check the water. Lend it to Mara.',
    'After I’ve checked the depths, I’ll take the charm.',
    'I tested the depth. I’ll take it along.', 'My branch looks sturdy. Pocket it.'
  ])assert.equal(learnedPickup(sounded,raw,'take_charm'),null,raw);
});

test('no acquisition from questions, proposals, reports, directions to others or additional acts',()=>{
  for(const [s,id,noun] of subjects){
    for(const raw of [
      'I take '+noun+'?', 'Can I carry '+noun, 'Maybe I’ll take '+noun,
      'I could collect '+noun, 'If I can, pick up '+noun, 'Take '+noun+' if it is safe.',
      'I’ll take '+noun+' later.', 'I picked up '+noun, 'I said I would grab '+noun,
      'I won’t take '+noun, 'Don’t pick up '+noun, 'They say I take '+noun,
      '“I’ll take '+noun+'.”', 'Mara, take '+noun, 'Have him pick up '+noun,
      'Give '+noun+' to her.', 'Put '+noun+' in his bag.', 'Take '+noun+' for Mara.',
      'Take '+noun+' and leave.', 'Take '+noun+' then take it again.',
      'I’ll grab '+noun+'. I inspect it.', 'Pick up '+noun+' and crouch.',
      'Take '+noun+' or the rope.', 'Take '+noun+' and the rope.',
      noun+' looks solid enough.', 'That looks useful. Grab it.', 'I’ll take it.',
      'I’m in no rush to take '+noun+'.', 'I’ll take '+noun+'. Leave it where it is.'
    ])assert.equal(learnedPickup(s,raw,id),null,raw);
  }
});

test('a modifier, receptacle, quantity or balance cannot authorize a pickup',()=>{
  for(const [s,id,raw] of [
    [chapel,'take_charm','I take the silver case.'],[chapel,'take_charm','I pocket the charm case.'],
    [chapel,'take_charm','Stash the charm inside the reliquary.'],[chapel,'take_charm','Secure the charm in the case.'],
    [chapel,'take_charm','The reliquary looks good. I take it.'],
    [forest,'take_branch','Take the branch path.'],[forest,'take_branch','Take two sticks.'],
    [forest,'take_branch','Take a piece of branch.'],[forest,'take_branch','Stow the stick on the ground.'],
    [forest,'take_branch','I gather a pair of branches.'],[forest,'take_branch','Pick up the tip of that stick.'],
    [reeds,'take_bowl','Pocket the coins in the bowl.'],[reeds,'take_bowl','Take the bowl and pocket its contents.'],
    [reeds,'take_bowl','Carry the dish with three crowns.'],[reeds,'take_bowl','Take one bowl.'],
    [reeds,'take_bowl','Stash the dish in the reeds.'],
    [reeds,'take_bowl','I have 12 crowns. I take the dish.'],[reeds,'take_bowl','Take the bowl. Count my money.'],
    [reeds,'take_bowl','That bowl looks handy. Take one from it.'],[reeds,'pocket_1','Take the bowl.']
  ])assert.equal(learnedPickup(s,raw,id),null,raw);
  for(const id of [null,{},'toString','__proto__','take_study_charm'])
    assert.equal(learnedPickup(chapel,'I take the charm',id),null);
  for(const raw of [null,{},'',' '.repeat(MAX_REQUEST)+'take the charm'])
    assert.equal(learnedPickup(chapel,raw,'take_charm'),null);
});
