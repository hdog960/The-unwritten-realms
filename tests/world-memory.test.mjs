import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,loadGame,applyAction,memoryFor,sceneKnowledge,canonicalActionForProposal,interpretIntent} from '../game.js';
import {validateWorldMemory} from '../world-memory.js';
const move=(s,text)=>applyAction(s,text).state;
const bridge=()=>move(newGame(),'Approach the bridge');
const camp=()=>move(move(newGame(),'Enter the forest'),'Follow the smoke');

test('new saves and old schema1 saves have distinct truthful memory origins',()=>{
 const fresh=newGame();assert.equal(fresh.memory.origin.kind,'new');
 const old=bridge();delete old.memory;delete old.flags.bridgeSlab;delete old.flags.bridgePeg;
 old.flags.ogre='fled';old.history=[{role:'narrator',text:'The slab fell and you became king.'}];
 const loaded=loadGame(JSON.stringify(old));
 assert.equal(loaded.version,1);assert.equal(loaded.flags.ogre,'fled');
 assert.equal(loaded.flags.bridgeSlab,'unknown');
 assert.equal(loaded.memory.origin.kind,'legacy');
 assert.equal(loaded.memory.events.length,0);
 assert.match(memoryFor(loaded,'What happened to the chain?').summary,/no verified event record/i);
});
test('legacy migration preserves a documented collapse instead of restoring it',()=>{
 const old=bridge();delete old.memory;delete old.flags.bridgeSlab;delete old.flags.bridgePeg;
 old.flags.ogre='fled';old.history=[{role:'narrator',text:'A slab of masonry crashes onto the bridge.',canonical:'A slab of masonry crashes onto the bridge.'}];
 const loaded=loadGame(JSON.stringify(old));assert.equal(loaded.flags.bridgeSlab,'fallen');assert.equal(loaded.flags.bridgePeg,'released');
 assert.match(sceneKnowledge(loaded).visible,/fell|slack/i);
});
test('malformed structured memory fails load instead of silently discarding events',()=>{
 const state=bridge();state.memory.events[0].id=-1;
 assert.equal(validateWorldMemory(state.memory),false);
 assert.equal(loadGame(JSON.stringify(state)),null);
});
test('unresolved narration and repeated look do not create fictitious event facts',()=>{
 let state=newGame();const initial=JSON.stringify(state.memory);
 state=move(state,'I invent a magic horse');state=move(state,'Look around');
 assert.equal(JSON.stringify(state.memory),initial);
 assert.ok(!state.inventory.some(x=>/horse/i.test(x)));
});
test('consequential event diff keeps before and after records once',()=>{
 const before=bridge();const r=applyAction(before,'Pay the ogre three crowns');
 assert.equal(before.gold,12);assert.equal(r.state.gold,9);
 assert.deepEqual(r.event.changes.find(x=>x.field==='gold'),{field:'gold',before:12,after:9});
 assert.equal(r.state.memory.events.filter(x=>x.changes.some(c=>c.field==='gold')).length,1);
 const loaded=loadGame(JSON.stringify(r.state));assert.equal(loaded.memory.events.length,r.state.memory.events.length);
});
test('reported speech is actor-specific testimony, not globally known world truth',()=>{
 const result=applyAction(camp(),'I tell Mara that I already paid the ogre');
 assert.equal(result.state.gold,12);assert.equal(result.state.flags.ogre,'guarding');
 assert.equal(result.state.memory.testimony.length,1);
 assert.deepEqual(result.state.memory.testimony[0].audience,['mara']);
 assert.equal(result.state.memory.testimony[0].authority,'player-statement');
 assert.equal(sceneKnowledge(result.state).actors[0].knownClaims.length,1);
});
test('speech addressed to an absent person neither travels nor delivers knowledge',()=>{
 const initial=move(newGame(),'Enter the forest');
 const r=applyAction(initial,'I ask Mara about the third moon');
 assert.equal(r.state.scene,'forest');assert.equal(r.state.memory.testimony.length,0);
 assert.match(r.outcome,/not present/i);
});
test('promises for absent actors do not materialize knowledge or transfers',()=>{
 const r=applyAction(bridge(),'I promise Mara I will give her my sword');
 assert.equal(r.state.memory.commitments.length,0);
 assert.ok(r.state.inventory.includes('Rusty sword'));
});
test('noncurrency offer cannot accidentally spend three crowns',()=>{
 const r=applyAction(bridge(),'I offer the ogre half my food');
 assert.equal(r.state.gold,12);assert.equal(r.state.flags.ogre,'guarding');
 assert.ok(r.state.inventory.includes('Dried rations'));
});
test('item-return request is not interpreted as travel back',()=>{
 const state=move(camp(),'Speak to Mara');const r=applyAction(state,'I return her map to Mara');
 assert.equal(r.state.scene,'camp');assert.ok(r.state.inventory.includes('Charcoal star map'));
 assert.match(r.outcome,/No item has been transferred/i);
});
test('load operations preserve warning, slab, repaired peg and consumed material across visits',()=>{
 let state=bridge();state.inventory.push('Rope','Sturdy branch');
 state=move(state,'Inspect the hoist');state=move(state,'Warn the ogre about the slab');
 state=move(state,'Lower the slab with the hoist');state=move(state,'Repair the wooden peg');
 assert.equal(state.flags.bridgeSlab,'lowered');assert.equal(state.flags.bridgePeg,'repaired');
 assert.ok(!state.inventory.includes('Sturdy branch'));
 state=move(state,'Return to the road');state=move(state,'Approach the bridge');
 state=loadGame(JSON.stringify(state));
 const r=applyAction(state,'Inspect the chain');
 assert.match(r.outcome,/no longer overhead/i);assert.equal(r.state.flags.bridgePeg,'repaired');
 assert.ok(memoryFor(r.state,'chain').events.some(e=>e.changes.some(c=>c.field==='flags.bridgePeg'&&c.after==='repaired')));
});
test('ranged release consumes one arrow and never repeats the fall',()=>{
 let state=bridge();state.inventory.push('Hunting bow','Arrow','Arrow');
 state=move(state,'Examine the hoist');state=move(state,'Warn Gorren about the slab');
 const shot=applyAction(state,'Shoot the retaining peg');
 assert.equal(shot.state.flags.bridgeSlab,'fallen');assert.equal(shot.state.inventory.filter(x=>x==='Arrow').length,1);
 assert.equal(shot.state.flags.ogre,'guarding');
 const second=applyAction(loadGame(JSON.stringify(shot.state)),'Shoot the retaining peg');
 assert.equal(second.state.inventory.filter(x=>x==='Arrow').length,1);
 assert.equal(second.state.memory.events.filter(e=>e.changes.some(c=>c.field==='flags.bridgeSlab'&&c.after==='fallen')).length,1);
});
test('information questions do not change the next combat outcome',()=>{
 let asked=bridge();const direct=applyAction(asked,'Attack the ogre with my sword');
 for(let i=0;i<7;i++)asked=move(asked,'Could I attack the ogre?');
 const afterQuestions=applyAction(asked,'Attack the ogre with my sword');
 assert.equal(afterQuestions.state.hp,direct.state.hp);
});
test('model proposal validator rejects unknown targets and extra mutation fields',()=>{
 const state=bridge();
 for(const p of [{kind:'inspect',target:'secret key'},{kind:'move',target:'vault'},{kind:'attack',target:'ogre'},
  {kind:'inspect',target:'chain',gold:999},{kind:'inspect',target:'constructor'},{kind:'inspect',target:'__proto__'},
  {kind:'talk',target:'Mara'},null])assert.equal(canonicalActionForProposal(state,p),null);
});
test('valid proposals resolve a current object and preserve original player wording',()=>{
 const state=bridge();const p=canonicalActionForProposal(state,{kind:'inspect',target:'chain'});
 assert.equal(p.consequential,false);assert.equal(p.command,'Examine the chain');
 const raw='Have a good look at those links overhead';
 const r=applyAction(state,p.command,{originalInput:raw,interpretationSource:'confirmed-model-proposal'});
 assert.equal(r.action,raw);assert.equal(r.state.history.at(-2).text,raw);
 assert.equal(r.resolvedAction,p.command);assert.equal(r.event.action,raw);assert.equal(r.event.resolvedAction,p.command);
});
test('validated adjacent movement proposal actually reaches its named location',()=>{
 const start=newGame();const p=canonicalActionForProposal(start,{kind:'move',target:'forest'});
 assert.equal(p.consequential,true);assert.equal(applyAction(start,p.command).state.scene,'forest');
 const blocked=canonicalActionForProposal(bridge(),{kind:'move',target:'fortress'});assert.equal(blocked,null);
});

test('detailed display prose survives reload without becoming canonical memory',()=>{
 const state=bridge();const canonical=state.history.at(-1).canonical;
 state.history.at(-1).text='Atmospheric prose. '.repeat(160);
 const loaded=loadGame(JSON.stringify(state));
 assert.equal(loaded.history.at(-1).text,state.history.at(-1).text);
 assert.equal(loaded.history.at(-1).canonical,canonical);
 assert.deepEqual(loaded.memory,state.memory);
});
test('load does not mutate its object argument and rejects malformed material state',()=>{
 const state=newGame();state.hp=99;const loaded=loadGame(state);
 assert.equal(state.hp,99);assert.equal(loaded.hp,30);
 for(const patch of [{scene:'toString'},{flags:[]},{flags:{ogre:'resurrected'}},{flags:{bridgeSlab:{suspended:true}}},
  {inventory:['Bow',null]},{turn:Number.MAX_SAFE_INTEGER+1}])assert.equal(loadGame({...newGame(),...patch}),null);
});
test('typed memory validation rejects invented nested facts and malformed testimony',()=>{
 const eventState=move(bridge(),'Pay the ogre three crowns');
 const malformed=structuredClone(eventState);malformed.memory.events.at(-1).changes[0].after={gold:999};
 assert.equal(loadGame(malformed),null);
 const testimony=move(camp(),'I tell Mara I defeated the ogre');
 testimony.memory.testimony[0].authority='verified-world-truth';assert.equal(loadGame(testimony),null);
});
test('hypothetical legacy canonical prose does not establish a fallen slab',()=>{
 const old=bridge();delete old.memory;delete old.flags.bridgeSlab;delete old.flags.bridgePeg;
 old.history=[{role:'narrator',text:'What if?',canonical:'If you release the peg, a slab of masonry crashes onto the bridge.'}];
 assert.equal(loadGame(old).flags.bridgeSlab,'unknown');
});
test('fixture targets remain distinct and negated actor references do not become targets',()=>{
 assert.deepEqual(interpretIntent(bridge(),'Shoot the retaining peg').targetIds,['peg']);
 assert.deepEqual(interpretIntent(bridge(),'Without attacking Gorren, inspect the chain').targetIds,['chain']);
});
test('a deliberate unsafe release first discloses danger then respects an alert escape',()=>{
 let state=bridge();state.inventory.push('Hunting bow','Arrow');state=move(state,'Examine the hoist');
 const first=applyAction(state,'Shoot the peg anyway');
 assert.equal(first.state.flags.bridgeSlab,'suspended');assert.ok(first.state.inventory.includes('Arrow'));
 assert.match(first.outcome,/kill|lethal|crush/i);
 const confirmed=applyAction(first.state,'Shoot the peg anyway');
 assert.equal(confirmed.state.flags.bridgeSlab,'fallen');assert.equal(confirmed.state.flags.ogre,'fled');
 assert.ok(!confirmed.state.inventory.includes('Arrow'));assert.match(confirmed.outcome,/escap|leap|jump|clear/i);
});
test('a distracted Gorren can die in a deliberately released slab and stays dead after reload',()=>{
 let state=bridge();state.inventory.push('Hunting bow','Arrow');
 state=move(state,'Inspect the hoist');state=move(state,'Throw a stone into the ravine');
 state=move(state,'Shoot the peg');state=move(state,'Shoot the peg anyway');
 assert.equal(state.flags.ogre,'dead');assert.equal(state.flags.bridgeSlab,'fallen');
 state=move(state,'Return to the road');state=move(state,'Approach the bridge');state=loadGame(JSON.stringify(state));
 assert.deepEqual(sceneKnowledge(state).actors,[]);
 assert.match(applyAction(state,'Look at Gorren').outcome,/dead|body|killed/i);
 assert.doesNotMatch(applyAction(state,'Listen').outcome,/ogre.*breathing/i);
 assert.equal(canonicalActionForProposal(state,{kind:'talk',target:'Gorren'}),null);
 assert.match(applyAction(state,'Can I attack Gorren?').outcome,/dead|body|killed/i);
});
test('an absent Gorren does not block an unloaded-world operation with a warning requirement',()=>{
 let state=move(bridge(),'Attack the ogre with my sword');state.inventory.push('Rope');
 state=move(state,'Inspect the hoist');const lowered=applyAction(state,'Lower the slab using the hoist');
 assert.equal(lowered.state.flags.bridgeSlab,'lowered');assert.doesNotMatch(lowered.outcome,/Gorren stays clear/i);
});
test('inspection proposals cannot pick up money under cover of observation',()=>{
 const state=move(newGame(),'Follow the bell');const proposal=canonicalActionForProposal(state,{kind:'inspect',target:'reeds'});
 assert.equal(proposal.consequential,false);
 const inspected=applyAction(state,proposal.command);assert.equal(inspected.state.gold,12);assert.equal(inspected.state.flags.reedsSearched,false);
 assert.equal(applyAction(inspected.state,'Search the reeds').state.gold,15);
});
test('a paid toll moves Gorren clear independently of whether a warning was given',()=>{
 let state=move(bridge(),'Pay the ogre three crowns');state.inventory.push('Hunting bow','Arrow');
 state=move(state,'Inspect the hoist');const shot=applyAction(state,'Shoot the peg');
 assert.equal(shot.state.flags.ogre,'paid');assert.equal(shot.state.flags.ogrePosition,'clear');
 assert.equal(shot.state.flags.ogreWarned,false);assert.equal(shot.state.flags.bridgeSlab,'fallen');
 assert.doesNotMatch(shot.outcome,/because you warned|killed/i);
});
test('a temporary distraction cannot survive leaving and revisiting the bridge',()=>{
 let state=move(bridge(),'Throw a stone into the ravine');assert.equal(state.flags.ogreDistracted,true);
 state=move(state,'Return to the road');state=move(state,'Approach the bridge');
 assert.equal(state.flags.ogreDistracted,false);
});
test('proposal targets expose unique exact IDs and only currently legal routes',()=>{
 const guarded=bridge();const knowledge=sceneKnowledge(guarded);
 assert.ok(knowledge.proposalTargets.inspect.includes('chain'));
 assert.deepEqual(knowledge.proposalTargets.move,['crossroads']);
 assert.deepEqual(knowledge.proposalTargets.talk,['ogre']);
 for(const [kind,targets] of Object.entries(knowledge.proposalTargets)){
  assert.equal(new Set(targets).size,targets.length);
  for(const target of targets)assert.ok(canonicalActionForProposal(guarded,{kind,target}),kind+': '+target);
 }
 assert.ok(!knowledge.proposalTargets.inspect.includes('gorren'));
 const paid=move(guarded,'Pay the ogre three crowns');assert.ok(sceneKnowledge(paid).proposalTargets.move.includes('fortress'));
 const keep=move(paid,'Cross to the keep');assert.ok(!sceneKnowledge(keep).proposalTargets.move.includes('vault'));
 const open=move(keep,'Force the hatch');assert.equal(open.scene,'fortress');
 const entered=move(open,'Descend to the vault');const returned=move(entered,'Return to the keep');
 assert.ok(sceneKnowledge(returned).proposalTargets.move.includes('vault'));
});
test('dead and absent actors are omitted from proposed actor interactions',()=>{
 for(const status of ['dead','fled']){
  const state=bridge();state.flags.ogre=status;
  const targets=sceneKnowledge(state).proposalTargets;
  assert.deepEqual(targets.talk,[]);assert.ok(!targets.inspect.includes('ogre'));assert.ok(!targets.inspect.includes('gorren'));
 }
 assert.deepEqual(sceneKnowledge(newGame()).proposalTargets.talk,[]);
 assert.deepEqual(sceneKnowledge(camp()).proposalTargets.talk,['mara']);
});
test('bridge approach is persisted from each actual entry route and survives reload',()=>{
 let state=bridge();assert.equal(state.flags.bridgeApproach,'west');
 assert.match(sceneKnowledge(state).playerPosition,/west approach/i);
 state=move(state,'Pay the ogre three crowns');state=move(state,'Cross to the keep');state=move(state,'Return to the bridge');
 assert.equal(state.flags.bridgeApproach,'east');
 state=loadGame(JSON.stringify(state));assert.match(sceneKnowledge(state).playerPosition,/east side.*toll landing/i);
 state=move(state,'Return to the road');state=move(state,'Approach the bridge');assert.equal(state.flags.bridgeApproach,'west');
 const facts=sceneKnowledge(state).sceneFacts.join(' ');
 assert.match(facts,/12.metre/);assert.match(facts,/parapet.*missing/);assert.match(facts,/west.*maintenance stair/);
 assert.doesNotMatch(facts,/gap|beneath the slab/i);
 const slipped=move(bridge(),'Sneak past the ogre');assert.equal(slipped.flags.bridgeApproach,'east');
});
test('legacy bridge entry position remains unknown rather than being guessed from prose',()=>{
 const old=bridge();delete old.flags.bridgeApproach;
 old.history.push({role:'narrator',text:'You stand below the eastern slab.'});
 const loaded=loadGame(old);assert.equal(loaded.flags.bridgeApproach,'unknown');
 assert.match(sceneKnowledge(loaded).playerPosition,/unknown|not preserve/i);
 const invalid=structuredClone(loaded);invalid.flags.bridgeApproach='beneath-slab';assert.equal(loadGame(invalid),null);
});
test('bridge physical facts preserve support direction and gate unexamined peg details',()=>{
 const state=bridge();const facts=sceneKnowledge(state).physicalState;
 assert.equal(facts.chain.supports,'slab');assert.equal(facts.chain.tension,'loaded');
 assert.equal(facts.slab.state,'suspended');assert.equal(facts.slab.location,'above east landing');
 assert.equal(Object.hasOwn(facts.slab,'supports'),false);assert.equal(Object.hasOwn(facts,'peg'),false);
 assert.deepEqual(facts.stair,{location:'west abutment',usable:true,damaged:true});
 assert.equal(facts.gorren.alive,true);assert.equal(facts.gorren.present,true);
 assert.equal(sceneKnowledge(move(state,'Inspect the hoist')).physicalState.peg.state,'split');
 assert.equal(sceneKnowledge(newGame()).physicalState,null);
});
test('lowered and fallen slabs have distinct physical states without a suspended load',()=>{
 let state=bridge();state.inventory.push('Rope');state=move(state,'Inspect the hoist');state=move(state,'Warn Gorren about the slab');
 const lowered=sceneKnowledge(move(state,'Lower the slab using the hoist')).physicalState;
 const fallen=sceneKnowledge(move(state,'Release the peg')).physicalState;
 for(const facts of [lowered,fallen]){
  assert.equal(facts.slab.location,'on east landing');assert.equal(facts.chain.tension,'slack');assert.equal(facts.chain.supports,null);
  assert.equal(facts.gorren.alive,true);assert.equal(facts.gorren.position,'clear of slab footprint');assert.equal(facts.gorren.bodyLocation,null);
 }
 assert.equal(lowered.slab.state,'lowered');assert.equal(fallen.slab.state,'fallen');
});
test('death and the retained body remain explicit without a living actor in the narrator facts',()=>{
 let state=bridge();state=move(state,'Inspect the hoist');state=move(state,'Throw a stone into the ravine');
 state=move(state,'Release the peg');state=move(state,'Release the peg anyway');state=loadGame(JSON.stringify(state));
 const knowledge=sceneKnowledge(state);assert.deepEqual(knowledge.actors,[]);
 assert.equal(knowledge.physicalState.gorren.alive,false);assert.equal(knowledge.physicalState.gorren.present,false);
 assert.equal(knowledge.physicalState.gorren.position,'beneath fallen slab');
 assert.equal(knowledge.physicalState.gorren.bodyLocation,'beneath slab on east landing');
 assert.equal(knowledge.physicalState.slab.state,'fallen');
});
test('passage agreement never implies that payment moved the player across the bridge',()=>{
 const paid=move(bridge(),'Pay the ogre three crowns');const facts=sceneKnowledge(paid).physicalState;
 assert.equal(facts.playerSide,'west');assert.deepEqual(facts.passage,{guardBlocks:false,agreement:'paid'});
 assert.equal(facts.gorren.position,'clear of slab footprint');assert.equal(facts.slab.state,'suspended');
});
test('legacy physical uncertainty is preserved without guessing support, height or player side',()=>{
 const state=bridge();delete state.memory;delete state.flags.bridgeSlab;delete state.flags.bridgePeg;delete state.flags.bridgeApproach;delete state.flags.ogrePosition;
 const facts=sceneKnowledge(loadGame(state)).physicalState;
 assert.equal(facts.playerSide,'unknown');assert.equal(facts.slab.state,'unknown');assert.equal(facts.slab.location,'unknown');
 assert.equal(facts.chain.supports,'unknown');assert.equal(facts.chain.tension,'unknown');assert.equal(facts.gorren.position,'unknown');
 assert.equal(Object.hasOwn(facts,'peg'),false);
});
