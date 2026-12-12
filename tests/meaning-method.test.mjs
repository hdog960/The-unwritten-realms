import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {itemOptions} from '../item-options.js';
import {senseOptions} from '../sense-options.js';
import {learnedMethod} from '../meaning-method.js';

const play=(s,...steps)=>steps.reduce((state,t)=>applyAction(state,t).state,s);
const valley=play(newGame(),'Go to Thornwood','Take the branch','Go to the road','Go to the valley');
const measured=play(valley,'Sound the water with my branch');
const chapel=play(measured,'Go to the chapel','Take the silver moon charm');
const relic=play(valley,'Go to the chapel','Take the silver moon charm');
const partial=play(newGame(),'Go to the valley','Inspect the reeds','Take one crown',
  'Go to the road','Go to Thornwood','Take the branch and go to the road','Go to the valley');
const empty=play(newGame(),'Go to the valley');
const proposed=['sound_water','part_reeds','sound_reeds','skim_water','touch_water','study_reeds','glance_reeds','take_bowl','pocket_3'];

function check(s,raw,expected=null){
  for(const id of proposed)assert.equal(learnedMethod(s,raw,id),id===expected?id:null,id+' / '+raw);
}

test('a depth or flow question needs an independent sounding with the named, carried tool',()=>{
  for(const [s,text] of [
    [chapel,'Can we trace that current further? I poke around along the bottom with that length of wood, where the water drains away.'],
    [chapel,'Which way does the water run? Fish about on the bed with my bit of timber under the altar.'],
    [chapel,'I use my branch to check the depth beside the pews.'],
    [chapel,"I'm wondering where the water goes. Use my walking stick to feel for the bottom."],
    [valley,'With my stick I feel for the bottom of the stream. Which way does it pull?'],
    [valley,'How deep is the stream? Press my pole down till it hits the riverbed.'],
    [valley,'I use my staff to judge how deep the shallows are.']
  ]){
    check(s,text,'sound_water');
    check({...s,inventory:[]},text);
    check({...s,scene:'forest'},text);
  }
});

test('depth measurements bind the implement independently of a secured possession',()=>{
  for(const text of [
    'With my little pendant safely tucked in a pouch, use this lump of timber to work out how deep it runs here.',
    'The silver charm is already stowed. I want to find out how deep it gets underfoot with my ash stick.',
    'How deep does it get here? With the relic safe in my pocket, I probe the bottom with my staff.',
    'Use the wood to gauge how far down the bed is beneath us. The amulet is safe in our bag.'
  ]){
    check(relic,text,'sound_water');
    check({...relic,inventory:valley.inventory},text);
    check({...relic,flags:{...relic.flags,chapelRelic:false}},text);
  }
  const bowl=play(partial,'Take the bowl');
  const packed='With the cracked clay dish secured in my bag, check the depth with the branch.';
  check(bowl,packed,'sound_water');
  check(partial,packed);
  for(const text of [
    'Put the pendant in a pocket, then gauge the depth with my branch.',
    'Use the trinket to find out how deep it gets.', 'How deep is it here? Dip my fingers in the water.',
    'How deep does it get? Skim the water with my pole.', 'With my stick, how deep it gets here.',
    'My charm is safe. I wonder how deep it gets here.', 'How deep does it get here with a stick?',
    'With the charm safe, feel for the bottom by hand with the pole.',
    'Check the depth with my fingers or the stick.', 'Use the branch and the charm to check the depth.',
    'Put the stick safely in my pocket. Feel for the floor with my hand.',
    'If my medallion is safe in my pocket, measure the depth with the stick.'
  ])check(relic,text);
});

test('a place identifies one carried find only through an actual, unambiguous gain',()=>{
  const raw='With what we collected back in the woods, feel around for the streambed.';
  for(const text of [
    raw,'I use my discovery from the forest to plumb the water.',
    'Check the depth with the thing I found in Thornwood.',
    'Lower the stick I gathered in the woods till it touches the bed.'
  ])check(partial,text,'sound_water');
  check(relic,'Use what I picked up in the woods to test the depth.','sound_water');
  const events=partial.memory.events;
  const gained=events.find(e=>e.changes.some(c=>c.field==='flags.branchFound'));
  const pack=gained.changes.find(c=>c.field==='inventory');
  const altered=(...extra)=>({...partial,memory:{...partial.memory,events:extra}});
  const extra={scene:'forest',turn:partial.turn,changes:[
    {field:'inventory',before:partial.inventory,after:[...partial.inventory,'Hemp rope']}
  ]};
  for(const state of [
    altered(),altered({...gained,scene:'camp'}),altered({...gained,turn:partial.turn+1}),
    altered({...gained,changes:[pack]}),altered({...gained,changes:[{...pack,before:pack.after}]}),
    altered({...gained,changes:gained.changes.map(c=>c===pack?{...c,after:['Hemp rope',...pack.after]}:c)}),
    altered(gained,extra),altered(gained,{scene:'bridge',turn:partial.turn,changes:[
      {field:'inventory',before:pack.after,after:pack.before}
    ]}),
    {...partial,inventory:pack.before},{...partial,flags:{...partial.flags,branchFound:false}},
    {...partial,visited:['crossroads','valley']}
  ])check(state,raw);
  check(altered(),'Use my branch to check the depth.','sound_water');
  for(const text of [
    'Use what I picked up at camp to sound the water.', 'Probe the bed with what I found.',
    'I heard about a branch in the forest. Feel for the bottom.',
    'Use what she got in the forest to probe the water.', 'I have a branch. Feel for the bottom by hand.',
    'With what we found in the woods and my fingers, check the depth.',
    'Sound the water with my stick in the forest.', 'What did I pick up in the woods? Probe the bed.'
  ])check(partial,text);
});

test('deferring known coins preserves both balances while the branch measures only this site',()=>{
  const deferred='Back by the stream now, feel for the riverbed with what I gathered in the forest. Those remaining crowns can stay put.';
  const packed='With the trinket secure in my bag, use the piece of wood to determine how deep it gets here underfoot.';
  check(partial,'The other cash can wait. Sound the water using my find from the pines.','sound_water');
  check(valley,deferred);
  check(play(partial,'Take the coins'),deferred);
  for(const text of [
    'Pocket the remaining coins. Check the depth with the branch.',
    'Check the depth with my stick. The other cash can stay put if I get the bowl.',
    'Back at the stream, feel for the riverbed by hand. Those other coins can stay put.',
    'Back at the water, use my pole to measure the depth and head to the chapel.'
  ])check(partial,text);
  for(const [s,raw,flag] of [[partial,deferred,'probeValley'],[relic,packed,'probeChapel']]){
    const before=structuredClone(s);
    check(s,raw,'sound_water');
    const {entities}=getSceneAffordances(s);
    const choice=itemOptions(s,entities,raw).find(o=>o.id===learnedMethod(s,raw,o.id));
    const result=applyAction(s,choice.command);
    assert.equal(result.steps.length,1);
    assert.equal(result.steps[0].item,'inventory.sturdy_branch');
    assert.equal(result.steps[0].method,'sound');
    assert.equal(result.state.flags[flag],true);
    assert.ok(!result.state.flags.sawUndertow);
    assert.equal(result.state.scene,s.scene);
    assert.equal(result.state.gold,s.gold);
    assert.equal(result.state.flags.crownsTaken,s.flags.crownsTaken);
    assert.equal(result.state.flags.bowlTaken,s.flags.bowlTaken);
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.deepEqual(s,before);
  }
});

test('a completed test and an investigative purpose do not add actions to a manual search',()=>{
  for(const text of [
    'Enough poking around in the water. I’m combing through the stalks now, nice and slow, to see if anything’s snagged in there.',
    "I'm done with sounding the stream. Sift through the reeds by hand to find out what is caught between them.",
    'Is anything stuck in those rushes? Gently push the rushes apart.',
    'With my hands I separate the tall reeds without taking anything.',
    'Rummage through those stems to check whether there is anything hidden among them.',
    'I want to find out what is hiding between the reeds. Part the stems.',
    'Part the reeds and see what lies among them.'
  ]){
    check(measured,text,'part_reeds');
    check(empty,text,'part_reeds');
    check(chapel,text);
  }
});

test('neither a topic nor a proposed method can supply authority, contact, scope or a tool',()=>{
  for(const text of [
    'Can I trace the channel any further?', 'How deep is it? Is my stick long enough?',
    'Can I probe the bottom with my branch?', 'If it looks safe, sound the water with my branch.',
    'Probe the channel with my rope.', 'Test the depth with my iron rod.', 'Feel for the bed with her stick.',
    'Feel for the bottom with my limb.', 'Probe the floor with my stick.', 'Probe the BED with my TOOL.',
    'Fish about on the bottom with a hook on my stick.', 'Probe the water with my stick and my hands.',
    'Skim the water with my branch.', 'Dip my branch into the water.', 'I stare at the bottom, stick in hand.',
    'Sound the water with my branch under the altar.', 'Probe the black pool with my stick.',
    'Use the branch to probe the water between the reeds.', 'Sound the water with my stick and head to the chapel.',
    'No more probing the water. Sound the water with my branch.', 'I said I would sound the water with my branch.',
    'Should I part the reeds?', 'I watch her comb through the rushes.', '“Comb through the rushes.”',
    'I report that I am parting the reeds.', "I'll part the reeds later.", 'Do not search the reeds.',
    'I wonder what is stuck among the reeds.', 'I wonder if I should part the reeds. Part them.',
    'I want to find out if I can sell the bowl. Part the reeds.', 'Who lies? Search the reeds.',
    'Search the reeds with my eyes.', 'Comb through the rushes without touching them.', 'Only listen to the reeds.',
    'Watch the reeds part.', 'Probe the reeds with my stick.', 'Comb through the reeds with a rake.',
    'Search the reeds if anything is caught in them.', 'Part the reeds to see if I can take the coins.',
    'Push those reeds aside and pocket the coins.', 'Part the reeds. Then take the bowl.',
    'Search the reeds or sound the water with my branch.', 'No more searching the reeds. Part the reeds.',
    'I already found the coins. Search the reeds.', 'I hear someone say, search the reeds.',
    'How deep is the stream? Search the reeds.', 'What? Part the reeds.', 'Rake the reeds.',
    'Search the reeds. Search the reeds.', 'Stop. Search the reeds.', 'I am going to tell her to part the reeds.'
  ])check(measured,text);
});

test('the permitted menu operations preserve possessions and cannot collect a discovery',()=>{
  const before=structuredClone(measured);
  for(const [s,raw,id,target] of [
    [measured,'I comb through the reeds to see what is stuck in them.','part_reeds','valley.reeds'],
    [chapel,'Where does the water go? Probe the bottom with my branch.','sound_water','chapel.water']
  ]){
    const {entities}=getSceneAffordances(s);
    const options=[...senseOptions(s,entities),...itemOptions(s,entities,raw)];
    const choice=options.find(o=>o.id===learnedMethod(s,raw,id));
    assert.equal(choice?.id,id);
    const result=applyAction(s,choice.command);
    assert.equal(result.steps.length,1);
    assert.equal(result.steps[0].target,target);
    assert.equal(result.state.gold,s.gold);
    assert.deepEqual(result.state.inventory,s.inventory);
    if(id==='part_reeds'){
      assert.equal(result.state.flags.reedsSearchPerformed,true);
      assert.equal(result.state.flags.crownsTaken,s.flags.crownsTaken);
    }else{
      assert.equal(result.steps[0].item,'inventory.sturdy_branch');
      assert.equal(result.steps[0].method,'sound');
      assert.equal(result.state.flags.probeChapel,true);
    }
  }
  assert.deepEqual(measured,before);
});
