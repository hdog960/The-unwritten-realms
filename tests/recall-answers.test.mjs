import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame,memoryFor,sceneKnowledge} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';

const act=(state,text)=>applyAction(state,text).state;
const camp=()=>act(act(newGame(),'Enter the forest'),'Follow the smoke');
const bridge=()=>act(newGame(),'Approach the bridge');

test('pledge recall returns the exact durable promise and its open status',()=>{
 const promise="Mara, you have my word that I'll return your star map after I study it.";
 let state=act(camp(),promise);state.history=[];state=loadGame(JSON.stringify(state));
 for(const question of ['Remind me what I pledged to Mara.','What promise did I make to Mara?','Recall my word to Mara.']){
  const before=JSON.stringify(state),answer=applyAction(state,question);
  assert.ok(answer.outcome.includes(promise),question);
  assert.match(answer.outcome,/open commitment/);
  assert.deepEqual(answer.state.inventory,state.inventory);
  assert.deepEqual(answer.state.memory,state.memory);
  assert.equal(JSON.stringify(state),before);
 }
});

test('commitment recall binds the listener even when the contents name another actor',()=>{
 let state=act(camp(),'I pledge to Mara that I will inspect the tower.');
 state=act(act(act(state,'Return to the forest'),'Return to the road'),'Approach the bridge');
 state=act(state,'I pledge to Gorren that I will tell Mara about the bridge.');
 state.history=[];state=loadGame(state);
 const mara=memoryFor(state,'Remind me what I pledged to Mara.');
 assert.equal(mara.commitments.length,1);assert.deepEqual(mara.commitments[0].audience,['mara']);
 assert.match(mara.summary,/inspect the tower/);assert.doesNotMatch(mara.summary,/pledge to Gorren/);
 const gorren=memoryFor(state,'Remind me what I pledged to Gorren.');
 assert.equal(gorren.commitments.length,1);assert.deepEqual(gorren.commitments[0].audience,['ogre']);
 assert.match(memoryFor(state,'What did I pledge to tell Mara?').summary,/open commitment/);
});

test('speech recall quotes actual testimony without turning its claim into an event',()=>{
 const words='I tell Gorren that Mara already paid the toll.';
 let state=act(bridge(),words);state.history=[];state=loadGame(state);
 const answer=applyAction(state,'What did I tell Gorren?');
 assert.ok(answer.outcome.includes(JSON.stringify(words)));
 assert.match(answer.outcome,/not whether the reported events happened/);
 assert.equal(answer.state.gold,12);assert.equal(answer.state.flags.ogre,'guarding');
 assert.deepEqual(answer.state.memory,state.memory);
 const noSpeech=applyAction(camp(),'What did I say to Mara?');
 assert.match(noSpeech.outcome,/no recorded statement/);
 assert.doesNotMatch(noSpeech.outcome,/Mara says/);
});

test('current toll answers separate a reported payment, actual payment and story passage',()=>{
 const claimed=act(bridge(),'I tell Gorren that Mara already paid the toll.');
 const unpaid=applyAction(claimed,'Has the crossing actually been paid for?');
 assert.match(unpaid.outcome,/No toll payment is recorded/);
 assert.equal(unpaid.state.gold,12);assert.equal(unpaid.state.flags.ogre,'guarding');
 const paid=act(claimed,'Pay the ogre three crowns');
 const answer=applyAction(paid,'Has the crossing actually been paid for?');
 assert.match(answer.outcome,/already paid/);assert.equal(answer.state.gold,9);
 assert.deepEqual(answer.state.memory,paid.memory);
 const story=act(bridge(),'Tell the ogre a good story');
 assert.equal(story.flags.ogre,'charmed');
 const storyAnswer=applyAction(story,'Has the toll been paid?');
 assert.match(storyAnswer.outcome,/No toll payment is recorded/);
 assert.match(storyAnswer.outcome,/accepted your story and allows passage/);
});

test('position questions preserve real posture and cover without guaranteeing concealment',()=>{
 const crouched=act(newGame(),'Crouch');
 const plain=applyAction(crouched,'What position am I in now?');
 assert.match(plain.outcome,/posture is crouched/);assert.match(plain.outcome,/not established a position behind cover/);
 const covered=act(crouched,'Hide behind the boughs');
 assert.equal(covered.flags.coverId,'crossroads.cover');
 const answer=applyAction(loadGame(covered),'Where am I now?');
 assert.match(answer.outcome,/dripping boughs/);assert.match(answer.outcome,/does not establish whether a watcher can see you/);
 assert.deepEqual(answer.state.flags,covered.flags);
});

test('narration knowledge includes complete current public facts, including nonfocused objects',()=>{
 const tower=act(act(newGame(),'Enter the forest'),'Follow the tracks to the tower');
 const chart=act(tower,'Read the star chart');
 for(const state of [newGame(),bridge(),camp(),chart,act(chart,'Light the signal lantern')]){
  const expected=getSceneAffordances(state),actual=sceneKnowledge(state);
  assert.equal(actual.publicDescription,expected.description);
  assert.deepEqual(actual.publicEntities,expected.entities.filter(entity=>entity.visible).map(({id,label,kind,description})=>({id,label,kind,description})));
 }
 assert.match(sceneKnowledge(chart).publicDescription,/lantern is unlit/);
 assert.match(sceneKnowledge(act(chart,'Light the signal lantern')).publicDescription,/lantern is burning/);
 const uninspected=sceneKnowledge(bridge()).publicEntities;
 assert.doesNotMatch(JSON.stringify(uninspected),/retaining peg is split/);
});

test('silencing the bell remains a current fact after travel, reload and listening',()=>{
 const chapel=act(act(newGame(),'Follow the bell'),'Enter the chapel');
 assert.equal(chapel.flags.bellState,'tolling');
 for(const action of ['Take the relic','Pray at the altar']){
  let state=act(chapel,action);assert.equal(state.flags.bellState,'silent');
  state.history=[];state=loadGame(JSON.stringify(state));
  assert.match(sceneKnowledge(state).publicEntities.find(entity=>entity.id==='chapel.bell').description,/remains silent/);
  state=act(state,'Leave the chapel');
  assert.match(sceneKnowledge(state).publicDescription,/remains silent/);
  assert.doesNotMatch(sceneKnowledge(state).description,/bell tolls/);
  state=act(state,'Return to the road');
  const listening=applyAction(state,'Listen to the bell');
  assert.match(listening.outcome,/silent/);assert.doesNotMatch(listening.outcome,/bell sounds three|bell rings again/);
  assert.equal(listening.state.flags.bellState,'silent');
  const otherSound=applyAction(state,'Listen to the branch snap');
  assert.match(otherSound.outcome,/silent/);assert.doesNotMatch(otherSound.outcome,/bell.*(?:rings|audible)/);
 }
});

test('older saves preserve bell uncertainty except when canonical consequences establish silence',()=>{
 const old=newGame();delete old.flags.bellState;
 old.history.push({role:'narrator',text:'The bell has gone silent.'});
 assert.equal(loadGame(old).flags.bellState,'unknown');
 assert.match(sceneKnowledge(loadGame(old)).publicEntities.find(entity=>entity.id==='crossroads.bell').description,/does not establish/);
 const quiet=act(act(act(newGame(),'Follow the bell'),'Enter the chapel'),'Take the relic');
 delete quiet.flags.bellState;quiet.history=[];
 assert.equal(loadGame(quiet).flags.bellState,'silent');
 assert.equal(loadGame({...newGame(),flags:{...newGame().flags,bellState:'sometimes'}}),null);
});

test('each beacon ending preserves its actual bell consequence, including renewed ringing on claim',()=>{
 let state=newGame();
 for(const action of ['Follow the bell','Enter the chapel','Take the relic','Leave the chapel','Return to the road','Approach the bridge','Pay the ogre three crowns','Cross to the keep','Open the hatch with the silver charm','Descend to the vault','Read the inscriptions'])state=act(state,action);
 assert.equal(state.scene,'vault');assert.equal(state.flags.bellState,'silent');
 for(const [action,ending,bell] of [['Seal the beacon','sealed','silent'],['Restore the beacon','restored','silent'],['Claim the beacon','claimed','tolling']]){
  let ended=act(state,action);assert.equal(ended.flags.ending,ending);assert.equal(ended.flags.bellState,bell);
  ended.history=[];ended=loadGame(ended);assert.equal(ended.flags.bellState,bell);
  for(const travel of ['Return to the keep','Return to the bridge','Return to the road'])ended=act(ended,travel);
  const sound=applyAction(ended,'Listen to the bell').outcome;
  assert.match(sound,bell==='silent'?/silent/:/bell (?:notes|sounds)/);
  delete ended.flags.bellState;
  assert.equal(loadGame(ended).flags.bellState,bell,'Canonical ending establishes a missing older bell state');
 }
});
