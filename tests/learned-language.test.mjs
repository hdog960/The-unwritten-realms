import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {actionContext,applyAction,applyActionPlan,newGame,loadGame,needsActionInterpretation} from '../game.js';
import {methodAnalogy,gestureSubject} from '../method-analogies.js';
import {focusTask} from '../focus-task.js';
import {interpretPCAction} from '../action-interpreter.js';
import {selectLessons,lessonPackets,DM_INSTRUCTIONS_VERSION} from '../dm-lessons.js';
import {lessons,model,sourceDigest} from '../lesson-bank.js';
import {terms,languageFeatures,topicScores} from '../language-features.js';
import {buildQuestionSelection} from '../question-interpreter.js';

const at=(scene)=>({...newGame(),scene});
const active=(scene,input)=>actionContext(at(scene),input).entities;
const answer=method=>({finishReason:'stop',text:JSON.stringify({method})});
const proposed=(...operations)=>({version:2,mode:'attempt',clauses:{s0:'attempt'},steps:operations.map(op=>{
  const [capability,target]=op.split(' ');
  return {source:'s0',capability,target};
})});

test('all examples are authored, unique, and independent of the model score',()=>{
  assert.equal(lessons.length,20);
  assert.equal(createHash('sha256').update(JSON.stringify(lessons)).digest('hex'),sourceDigest);
  const records=lessons.flatMap(g=>g.examples.map(([input])=>input));
  assert.equal(records.length,500);
  assert.equal(new Set(records.map(text=>terms(text).join(' '))).size,records.length);
  assert.ok(Object.keys(model.weights).length>1000);
  for(const input of records){
    assert.ok(topicScores(languageFeatures(input),model).every(Number.isFinite));
    assert.ok(selectLessons(input).every(e=>e.raw!==input));
  }
});
test('different speech acts retrieve distinct examples without reflecting player text into instructions',()=>{
  for(const [raw,topic] of [
    ['I turn an ear to the copper tile.','listen'],['I swear I will return tomorrow.','pledge'],
    ['A swift glimpse of the valley.','peek'],['I testify that my sister said it was occupied.','testimony'],
    ['Lend me your pen, please.','request'],['I take two of the six oranges.','quantity'],
    ['I am going to go down. Actually I change my mind.','correction']
  ])assert.ok(selectLessons(raw).some(e=>e.topic===topic),raw);
  const secret='Magenta_UNTRUSTED_392';
  const packets=lessonPackets('I turn an ear to the '+secret);
  assert.ok(packets.length>=1&&packets.length<=3);
  assert.ok(packets.every(p=>p.includes(DM_INSTRUCTIONS_VERSION)&&!p.includes(secret)));
  assert.deepEqual(lessonPackets('I turn an ear to the '+secret),packets);
});
test('a read-only question keeps all answer candidates outside the optional examples',()=>{
  const raw="What's off to my right?",result=applyAction(newGame(),raw);
  const {messages}=buildQuestionSelection(result);
  assert.match(messages[0].content,/Interpretation examples only/);
  assert.ok(messages[1].content.includes(raw));
  assert.doesNotMatch(messages[1].content,/Interpretation examples only/);
  assert.ok(messages.reduce((n,m)=>n+m.content.length,0)<=8000);
});
test('brief versus sustained attention, sound, and a separate change in posture survive replay',()=>{
  for(const [scene,input,expected] of [
    ['valley','I cast a fleeting glance at that clump of plants.',['peek valley.reeds']],
    ['valley','I shoot a sidelong glance at the reeds.',['peek valley.reeds']],
    ['valley','I briefly cast an eye over the reeds.',['peek valley.reeds']],
    ['valley','I take a quick look at the reeds.',['peek valley.reeds']],
    ['valley','I hunker down for a closer look at the reeds.',['crouch self','observe valley.reeds']],
    ['valley','I squat down and give the reeds a good look.',['crouch self','observe valley.reeds']],
    ['crossroads','I prick up my ears for any more of that snapping.',['listen crossroads.noise']],
    ['camp','I take a gander at the charts.',['observe camp.charts']],
    ['tower',"I try to make sense of what's written on the brass chart.",['read tower.chart']],
    ['chapel','I tilt my head to catch the sound of the water.',['listen chapel.water']]
  ]){
    const s=at(scene),before=structuredClone(s),r=applyAction(s,input);
    assert.deepEqual(s,before);
    assert.equal(needsActionInterpretation(r,{pcConnected:true}),false,input);
    assert.deepEqual(r.steps.map(x=>x.capability+' '+x.target),expected,input);
    assert.equal(r.state.turn,s.turn+1);assert.equal(r.state.history.at(-2).text,input);
    assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
    assert.equal(r.state.gold,s.gold);assert.deepEqual(r.state.inventory,s.inventory);
    if(expected[0]==='peek valley.reeds'){
      assert.doesNotMatch(r.outcome,/bowl|crown/);
      assert.ok(!r.state.flags.reedsInspected);
    }
    if(expected.length>1){
      assert.equal(r.state.flags.posture,'crouched');
      assert.equal(r.state.flags.reedsInspected,true);
    }
  }
});
test('observation by description creates the same evidence for a follow-up after reload',()=>{
  const r=applyAction(at('forest'),'I have a good nose around those boot prints.');
  assert.match(r.outcome,/heel/i);
  const reply=applyAction(loadGame(JSON.stringify(r.state)),'How old are they?');
  assert.match(reply.outcome,/recent/i);
});
test('a novel figurative verb cannot authorize a different method, target, or omitted step',()=>{
  for(const [raw,steps] of [
    ['I cast a fleeting glance at that clump of plants.',['observe valley.reeds']],
    ['I hunker down for a closer look at the reeds.',['observe valley.reeds']],
    ['I hunker down for a closer look at the reeds.',['crouch self']],
    ['I let my eyes flit across the reeds.',['observe valley.reeds']],
    ['I throw a glance at the reeds.',['peek valley.water']],
    ['I turn a keen ear to the reeds.',['observe valley.reeds']]
  ]){
    const s=at('valley'),r=applyActionPlan(s,raw,proposed(...steps));
    assert.equal(r.executedSteps||0,0,raw);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.equal(r.state.flags.reedsInspected,s.flags.reedsInspected);
    assert.equal(r.state.flags.posture,s.flags.posture);
  }
});
test('unknown objects, obligations, speech, disjunctions and possessions do not bind by analogy',()=>{
  for(const raw of ['I cast a glance at the cracked bowl.','I take a gander at my reeds.',
    'I promise to take a gander at the reeds.','I say “I bend an ear to the reeds.”',
    'I shut my eyes to the reeds.','If she nods, I give the reeds a good look.',
    'I let my gaze linger on the water or the reeds.','I bend an ear to the reeds then head for the chapel.',
    'Do not let my gaze linger on the reeds.','I lend the reeds an ear with my telescope.',
    'I take a gander at the reeds and pick up the coins.']){
    const entities=active('valley',raw);
    assert.equal(gestureSubject(raw,entities),null,raw);
    assert.equal(methodAnalogy(raw,entities),null,raw);
  }
});
test('focused PC can choose a method, abstain, or be vetoed without a secret or a second attempt',async()=>{
  const s=at('valley'),raw='I let my eyes flit across the reeds.';
  const task=focusTask(actionContext(s,raw));
  const data=JSON.parse(task.messages[1].content);
  assert.equal(data.request,raw);
  assert.deepEqual(data.methods,['observe','peek','listen']);
  assert.match(task.messages[0].content,/\[peek\./);
  assert.doesNotMatch(JSON.stringify(data),/bowl|crowns/);
  assert.equal(task.decode(answer('observe')),null);
  assert.equal(task.decode(answer('listen')),null);
  assert.equal(task.decode(answer('clarify')).mode,'clarify');
  const interpreted=await interpretPCAction(s,raw,{generate:async()=>answer('peek')});
  assert.equal(interpreted.attempts.length,1);
  assert.equal(interpreted.planned.steps[0].target,'valley.reeds');
  assert.equal(interpreted.planned.event.action,raw);
  assert.doesNotMatch(interpreted.planned.outcome,/bowl|coins/);
});
test('visually attending to writing keeps its contents for a deliberate reading',async()=>{
  const state=at('tower'),raw='I let my gaze roam over the chart.';
  const {planned}=await interpretPCAction(state,raw,{generate:async()=>answer('observe')});
  for(const r of [planned,applyAction(state,'I cast an eye over the chart.')]){
    assert.equal(r.executedSteps,1);assert.equal(r.state.flags.towerLore,false);
    assert.doesNotMatch(r.outcome,/silver ring|moonlight opens/i);
    assert.equal(applyAction(r.state,'Read the chart').state.flags.towerLore,true);
  }
});
test('quoted prices are not transactions, and leaving the rest preserves an exact balance',()=>{
  const price=applyAction(at('bridge'),'I ask the big guy what crossing will cost me.');
  assert.match(price.outcome,/three crowns/i);assert.equal(price.state.gold,12);
  const seen=applyAction(at('valley'),'Inspect the reeds').state;
  const share=applyAction(seen,'I scoop up one of the little coins and let the rest be.');
  assert.equal(share.state.gold,seen.gold+1);assert.equal(share.state.flags.crownsTaken,1);
  const rest=applyAction(loadGame(JSON.stringify(share.state)),'Take the coins.');
  assert.equal(rest.state.gold,seen.gold+3);
});
