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
