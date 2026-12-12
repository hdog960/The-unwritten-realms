import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,loadGame,applyAction,sceneKnowledge} from '../game.js';
import {buildNarrationComposition,inspectNarrationCompositionResponse} from '../dm-composition.js';
import {PC_LIMITS} from '../pc-host/server.mjs';

const build=(turn,knowledge=sceneKnowledge(turn.state))=>buildNarrationComposition(turn,knowledge,{version:2});
const packet=task=>JSON.parse(task.messages.at(-1).content);
const review=(task,plan,finishReason='stop')=>inspectNarrationCompositionResponse(
  {text:typeof plan==='string'?plan:JSON.stringify(plan),finishReason},structuredClone(task.context));
const plan=(sentence={motif:'none'},detail_ids=[])=>({version:2,detail_ids,follow_up:'none',sentence});
const choose=(task,id,index=0)=>{
  const m=packet(task).motifs.find(m=>m.id===id);
  assert.ok(m,'missing motif '+id);
  return {motif:id,opening:m.opening.at(index),middle:m.middle.at(index),close:m.close.at(index)};
};
const journey=(actions,state=newGame())=>{
  let turn;
  for(const action of actions){
    turn=applyAction(state,action);
    state=loadGame(JSON.stringify(turn.state));
    assert.ok(state,'save rejected after '+action);
  }
  return turn;
};
const tower=['Go to the forest','Follow the smoke','Talk to Mara','Return to the forest','Follow the tracks to the tower',
  'Read the star chart','Light the signal lantern','Return to the forest','Return to the road'];
const chapel=['Follow the bell','Enter the chapel','Take the relic','Leave the chapel','Return to the road'];
const keep=['Approach the bridge','Tell a story','Cross toward the keep'];
const find=['Follow the bell','I brace for a fight and inspect the reeds','I take the coins','Return to the road'];

test('the renderer assembles new prose without replacing any canonical word or executing an action',()=>{
  const turn=journey(['Approach the bridge']),before=structuredClone(turn);
  const task=build(turn),p=packet(task);
  assert.equal(p.confirmed_outcome,turn.outcome);
  assert.equal(p.player_request,turn.action);
  assert.ok(p.optional_details.some(d=>d.id==='bridge.stair'));
  const a=review(task,plan(choose(task,'ravine'),['bridge.stair']));
  const b=review(task,plan(choose(task,'ravine',-1)));
  assert.equal(a.legacyFallback,false);
  assert.equal(a.contribution,'sentence');
  assert.equal(a.text,turn.outcome+'\n\nThe roar of water rises from the ravine.\n\n'+a.selectedDetails[0].text);
  assert.equal(b.text,turn.outcome+'\n\nThe crash of water rolls up from below, deep enough to feel in your ribs.');
  assert.deepEqual(turn,before);
  assert.equal(review(task,plan()).text,turn.outcome);
});

test('the offered grammar and replay agree across an actual route with reloads, light, relic, ending and return',()=>{
  let state=newGame();
  const seen=new Set();
  for(const input of [...tower,...chapel,...keep,'Descend to the moon vault','Read the inscriptions','Restore the moon beacon','Return to the keep']){
    const turn=applyAction(state,input),task=build(turn),p=packet(task);
    const schema=JSON.parse(task.options.responseFormat.schema);
    assert.equal(schema.properties.version.const,2);
    assert.equal(task.options.maxTokens,160);
    assert.ok(task.options.responseFormat.schema.length<=PC_LIMITS.maxSchemaChars);
    assert.ok(task.messages.reduce((n,m)=>n+m.content.length,0)<=PC_LIMITS.maxPromptChars);
    assert.ok(Buffer.byteLength(JSON.stringify({messages:task.messages,...task.options}))<=PC_LIMITS.maxRequestBytes);
    assert.equal(p.confirmed_outcome,turn.outcome);
    for(const m of p.motifs){
      seen.add(m.id);
      const shape=schema.properties.sentence.oneOf.find(choice=>choice.properties.motif.const===m.id);
      for(const field of ['opening','middle','close'])assert.deepEqual(shape.properties[field].enum,m[field]);
      for(const opening of m.opening)for(const middle of m.middle)for(const close of m.close){
        const check=review(task,plan({motif:m.id,opening,middle,close}));
        assert.equal(check.accepted,true);
        assert.ok(check.text.startsWith(turn.outcome+'\n\n'));
        assert.doesNotMatch(check.text.slice(turn.outcome.length),/\s,|\S {2}|\.\./);
      }
    }
    state=loadGame(JSON.stringify(turn.state));
  }
  for(const id of ['pine','spoon','gears','map','quiet','signal','chart','still'])assert.ok(seen.has(id),id);
  assert.equal(state.flags.ending,'restored');
});

test('older real discoveries survive chat rollover, claims and stale flags cannot replace event proof',()=>{
  const result=journey([...find,...Array(32).fill('Where am I?'),'Approach the bridge']);
  assert.ok(!result.state.history.some(h=>/pocket them/.test(h.text)));
  const task=build(result);
  const source=packet(task).motifs.find(m=>m.id==='toll');
  const event=result.state.memory.events.find(e=>e.id===source.event_id);
  assert.ok(event.changes.some(c=>c.field==='gold'&&c.after-c.before===3));
  assert.match(review(task,plan(choose(task,'toll'))).text,/You took three crowns from the reeds/);
  const claim=structuredClone(result);
  claim.state.history.unshift({role:'narrator',text:'SECRET UNFOUNDED TESTIMONY'});
  claim.state.memory.events=[];
  assert.doesNotMatch(JSON.stringify(build(claim).messages),/SECRET|You took three crowns from the reeds/);
  const hidden=sceneKnowledge(result.state);
  hidden.publicEntities.find(e=>e.id==='bridge.ogre').visible=false;
  assert.ok(!packet(build(result,hidden)).motifs.some(m=>m.id==='toll'));
});

test('taking part of a reward cannot suggest that the bowl was emptied or paid a toll',()=>{
  for(const n of ['one crown','two crowns']){
    const turn=journey(['Follow the bell','Inspect the reeds','Take '+n,'Return to the road','Approach the bridge']);
    assert.equal(turn.state.flags.crownsTaken,n==='one crown'?1:2);
    assert.equal(turn.state.flags.reedsSearched,false);
    assert.ok(!packet(build(turn)).motifs.some(m=>m.id==='toll'));
  }
});

test('only a witnessed endorsement on a carried map can echo at a guarded bridge',()=>{
  const route=['Go to the forest','Follow the smoke','Talk to Mara','I promise Mara to light the signal lantern',
    'Return to the forest','Follow the tracks to the tower','Light the signal lantern','Return to the forest','Follow the smoke',
    'Talk to Mara','Return to the forest','Return to the road','Approach the bridge'];
  const arrival=journey(route),marked=build(arrival),line=choose(marked,'mark');
  assert.equal(arrival.state.flags.ogre,'guarding');
  assert.match(review(marked,plan(line)).text,/Mara’s charcoal mark hooks across this very bridge/);
  assert.equal(arrival.state.flags.ogre,'guarding');
  const unmarked=journey([...tower,'Approach the bridge']);
  assert.equal(review(build(unmarked),plan(line)).accepted,false);
  const missing=sceneKnowledge(arrival.state);
  missing.publicEntities=missing.publicEntities.filter(e=>e.id!=='inventory.charcoal_star_map');
  assert.equal(review(build(arrival,missing),plan(line)).accepted,false);
  const passed=journey(['Show Gorren my map','Return to the road','Approach the bridge'],arrival.state);
  assert.equal(passed.state.flags.ogre,'waived');
  assert.equal(review(build(passed),plan(line)).accepted,false);
});

test('serving the last stew retires the spoon and admits only the cooling pot',()=>{
  const camp=journey(['Go to the forest','Follow the smoke']);
  const spoon=choose(build(camp),'spoon'),eaten=journey(['Eat some stew'],camp.state);
  assert.equal(eaten.state.flags.stewUsed,true);
  const task=build(eaten);
  assert.equal(review(task,plan(spoon)).accepted,false);
  assert.match(review(task,plan(choose(task,'embers'))).text,/empty pot slowly cools/);
});

test('a saved flourish suppresses all its variants, never becoming lore or hiding the next discovery',()=>{
  const first=journey(['Follow the bell']),task=build(first);
  const saved=review(task,plan(choose(task,'reeds',-1)));
  first.state.history.at(-1).text=saved.text;
  const next=journey(['I brace for a fight and inspect the reeds'],loadGame(first.state));
  const follow=build(next),p=packet(follow);
  assert.equal(p.position.prepared,true);
  assert.deepEqual(p.completed_methods,['ready','observe']);
  assert.match(p.confirmed_outcome,/cracked clay bowl/);
  assert.ok(!p.motifs.some(m=>m.id==='reeds'));
  assert.ok(!p.optional_details.some(d=>d.id==='valley.coins'||d.id==='valley.bowl'));
  assert.equal(next.state.flags.reedsSearched,false);
  assert.equal(review(follow,plan(choose(task,'reeds'))).accepted,false);
});

test('unheard lore, cross-motif splicing, duplicate keys, extra effects and incomplete drafts are rejected',()=>{
  const task=build(journey(['Approach the bridge']));
  const first=choose(task,'ravine'),other=choose(task,'breath');
  for(const bad of [
    {...first,close:' and a gate opens'}, {...first,middle:other.middle}, {...first,opening:null},
    {...first,patch:{gold:999}}, {motif:'none',prose:'Win'}, {motif:'constructor'},null]){
    assert.equal(review(task,plan(bad)).text,null);
  }
  assert.equal(review(task,plan(first),'length').text,null);
  assert.equal(review(task,JSON.stringify(plan(first)).replace('"close":','"close":"lie","close":')).text,null);
  assert.equal(review(task,plan(first,['bridge.peg'])).text,null);
  const fake=structuredClone(task);
  fake.context.motifs[0].fact='An invisible gate appears.';
  assert.equal(review(fake,plan(first)).reason,'invalid-composition-context');
  const stale=journey(['Approach the bridge','Pay the ogre three crowns']);
  assert.equal(review(build(stale),plan(first,['bridge.stair'])).text,null);
});

test('direct answers, withheld actions, and interrupted turns stay concise and complete',()=>{
  for(const query of ['How much gold do I have?','If it rains I will hide.','Can I cut the chain?',
    'Examine the chain. Tell Mara that I found the bridge. Inspect Gorren’s club.']){
    const turn=journey(['Approach the bridge',query]),task=build(turn);
    assert.deepEqual(packet(task).motifs,[],query);
    assert.deepEqual(packet(task).optional_details,[]);
    assert.equal(review(task,plan()).text,turn.outcome);
    assert.equal(review(task,{...plan(),follow_up:'continue'}).text,null);
  }
});

test('render limits remove complete optional material and distinguish legacy selection from v2',()=>{
  const turn=journey(['Approach the bridge']),old={version:1,detail_ids:[],follow_up:'none'};
  const normal=review(build(turn),old);
  assert.equal(normal.legacyFallback,true);
  assert.equal(normal.compositionVersion,1);
  assert.equal(normal.text,turn.outcome);
  assert.equal(review(buildNarrationComposition(turn,sceneKnowledge(turn.state)),plan()).text,null);
  turn.outcome='x'.repeat(4080)+'FINAL CONSTRAINT';
  const exact=build(turn);
  assert.equal(packet(exact).confirmed_outcome,turn.outcome);
  assert.equal(review(exact,plan()).text.length,4096);
  assert.deepEqual(packet(exact).motifs,[]);
  turn.outcome+='!';
  assert.throws(()=>build(turn),/saved-text limit/);
});

test('whole required text survives optional budget pressure and UTF-8 overflow fails before generation',()=>{
  const turn=journey(['Approach the bridge']);
  turn.action='界'.repeat(796)+' end';
  turn.outcome='光'.repeat(2640)+' complete.';
  const task=build(turn),p=packet(task);
  assert.equal(p.player_request,turn.action);
  assert.equal(p.confirmed_outcome,turn.outcome);
  assert.ok(task.context.omitted.length);
  assert.ok(task.messages.reduce((n,m)=>n+Buffer.byteLength(m.content),0)+
    task.options.maxTokens+PC_LIMITS.templateReserve<=PC_LIMITS.maxContextTokens);
  turn.outcome='光'.repeat(4096);
  assert.throws(()=>build(turn),/context budget/);
});
