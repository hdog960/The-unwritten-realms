import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {departureOptions} from '../meaning-options.js';
import {travelCandidates} from '../meaning-wayfinding.js';

const at=(...commands)=>loadGame(commands.reduce((s,cmd)=>applyAction(s,cmd).state,newGame()));
const bridge=at('go to the bridge');
const paid=at('go to the bridge','pay the ogre three crowns');
const forest=at('go to Thornwood','inspect the tracks','take the branch');
const valley=at('go to the valley','inspect the reeds','take the bowl');

function expectExit(s,text,dest){
  const snapshot=structuredClone(s);
  const choices=travelCandidates(s,text);
  assert.deepEqual(choices?.map(o=>o.id),['go_'+dest],text);
  assert.deepEqual(choices,departureOptions(s,dest),text);
  assert.deepEqual(s,snapshot);
}

test('a settled account describes an earlier payment and grants no new passage',()=>{
  const crossing="We’ve squared up with Gorren. Time to get our boots on the other side of the span.";
  expectExit(paid,crossing,'fortress');
  expectExit(paid,'I settled up with him. Let’s cross this bridge.','fortress');
  expectExit(paid,'The fee is paid. Put my feet on the opposite bank.','fortress');
  expectExit(paid,'Walk across to the far bank.','fortress');
  for(const flags of [{ogre:'waived'},{ogre:'charmed'},{ogrePosition:'landing'},
    {bridgeApproach:'east'},{bridgeApproach:'unknown'}])
    assert.deepEqual(travelCandidates({...paid,flags:{...paid.flags,...flags}},crossing),[]);
  assert.deepEqual(travelCandidates(bridge,crossing),[]);
  assert.deepEqual(travelCandidates(bridge,'Walk over the bridge.'),[]);
  const east=at('go to the bridge','pay the ogre three crowns','go to the keep','go to the bridge');
  expectExit(east,'Get me to the far end of the bridge.','crossroads');
  assert.deepEqual(travelCandidates(east,'Head across the span to the keep.'),[]);
});

test('a sensory direction follows one live cue, including its slope and destination',()=>{
  expectExit(forest,'We could use a little company. Follow our noses toward whoever is burning logs.','camp');
  expectExit(forest,'I’ll follow my nose down the slope to the smell of woodsmoke.','camp');
  expectExit(forest,'Head for whoever is tending that campfire.','camp');
  expectExit(forest,'Follow that plume of smoke to its source.','camp');
  expectExit(forest,'Set out uphill after whoever made those boot marks.','tower');
  expectExit(forest,'Follow the prints uphill to the watchtower.','tower');
  for(const text of ['Follow my ears to the campfire.','Follow my nose uphill to the smoke.',
    'Follow those prints downhill.','Head for the smoke to the tower.',
    'Follow my nose toward that fire to the watchtower.','Walk toward the ringing bell.'])
    assert.deepEqual(travelCandidates(forest,text),[],text);
  const sound='Follow my ears towards those three bell notes.';
  expectExit(newGame(),sound,'valley');
  expectExit(valley,sound,'chapel');
  for(const bellState of ['silent','unknown'])
    assert.deepEqual(travelCandidates({...valley,flags:{...valley.flags,bellState}},sound),[]);
  assert.deepEqual(travelCandidates(newGame(),'Walk right towards the bell.'),[]);
});

test('the current leads along the discovered channel and never up the water stair',()=>{
  expectExit(valley,'We set off on foot the same way the river’s going.','chapel');
  expectExit(valley,'Stride along the bank in the direction the water flows.','chapel');
  expectExit(valley,'Follow this current on foot to the chapel.','chapel');
  for(const text of ['Walk upstream.','Walk with the flow to the road.','Walk downstream to its source.'])
    assert.deepEqual(travelCandidates(valley,text),[],text);
  const hidden=at('go to the valley','go to the chapel');
  expectExit(hidden,'Head upstream.','valley');
  assert.deepEqual(travelCandidates(hidden,'Walk downstream.'),[]);
  const path=['go to Thornwood','take the branch','return to the road','go to the valley',
    'probe the water with my branch','enter the chapel','probe the water with my branch'];
  expectExit(at(...path),'Head wherever the stream runs.','sluice');
  const channel=at(...path,'enter the Bellrace','turn the wheel clockwise');
  assert.ok(channel.flags.sluiceOpen);
  expectExit(channel,'Walk against the current.','chapel');
  assert.deepEqual(travelCandidates(channel,'Walk downriver.'),[]);
});

test('a plan, quotation, observation or second order cannot supply a departure',()=>{
  for(const [s,order] of [[paid,'Get my boots on the far bank'],[forest,'Follow my nose towards the smoke'],
    [valley,'Set off on foot the same way the water flows']]){
    for(const text of [order+'?', 'Could I '+order, 'Do not '+order,'I might '+order,
      'He asked me to '+order,'She said, '+order,'“'+order+'”',"'"+order+"'",
      'If it looks safe, '+order,order+' unless it rains',order+' later',
      order+' but stay here',order+' and look around','Wait. '+order,order+'. Check my purse.'])
      assert.equal(travelCandidates(s,text),undefined,text);
  }
  for(const text of ['I could use some company.','Follow my nose.','I smell woodsmoke.',
    'Listen for the chimes.','Move the tracks.','Follow the smoke with my eyes.','Follow the footprints of a deer.'])
    assert.equal(travelCandidates(forest,text),undefined,text);
  for(const text of ['Which way is the current going?','Follow the current.','Follow the current with my eyes.'])
    assert.equal(travelCandidates(valley,text),undefined,text);
  for(const text of ['I squared up with him.','Pay him, then cross the bridge.',
    'I settled up with Mara. Get me to the far bank.','He said we were square. Walk across.'])
    assert.equal(travelCandidates(paid,text),undefined,text);
  for(const text of [null,{},'walk '+'to '.repeat(300)+'the smoke'])
    assert.equal(travelCandidates(forest,text),undefined);
  assert.equal(travelCandidates(null,'Go downstream.'),undefined);
});
