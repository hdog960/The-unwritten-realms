import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,actionContext,applyActionPlan} from '../game.js';
import {describedObjects,sceneReading,landmark} from '../scene-language.js';
import {focusTask} from '../focus-task.js';
import {interpretPCAction} from '../action-interpreter.js';

const at=scene=>({...newGame(),scene});
const reply=(method,finishReason='stop')=>({text:JSON.stringify({method}),finishReason});
const step=(source,capability,target)=>({source,capability,target});
const attempt=(...steps)=>({version:2,mode:'attempt',clauses:Object.fromEntries(steps.map(s=>[s.source,'attempt'])),steps});

async function focused(state,raw,response){
  const before=structuredClone(state),calls=[];
  const result=await interpretPCAction(state,raw,{generate:async(messages,options)=>{
    calls.push({messages,options});
    return response;
  }});
  assert.deepEqual(state,before,'the interpreter can only preview a turn');
  assert.equal(calls.length,1,raw);
  assert.equal(result.repairUsed,false);
  assert.deepEqual(result.attempts.map(a=>a.phase),['focused']);
  assert.deepEqual(result.attempts[0].response,response);
  return {...result,...calls[0]};
}

test('a descriptive look offers just the requested method and shows no undiscovered facts',async()=>{
  const state=at('valley'),raw='I examine the dense plants by the water.';
  state.history.push({role:'narrator',text:'UNTRUSTED glowing tree'});
  const {messages,options,plan,planned}=await focused(state,raw,reply('observe'));
  const data=JSON.parse(messages.at(-1).content);
  assert.equal(data.request,raw);
  assert.equal(data.subject,'Reeds beside the path');
  assert.deepEqual(data.methods,['observe']);
  assert.doesNotMatch(JSON.stringify(messages),/bowl|crowns|UNTRUSTED|glowing tree/i);
  const schema=JSON.parse(options.responseFormat.schema);
  assert.deepEqual(schema.required,['method']);
  assert.equal(schema.additionalProperties,false);
  assert.deepEqual(schema.properties.method.enum,['observe','clarify']);
  assert.deepEqual(plan,attempt(step('s0','observe','valley.reeds')));
  assert.equal(planned.executedSteps,1);
  assert.equal(planned.event.action,raw);
  assert.equal(planned.state.history.at(-2).text,raw);
  assert.equal(planned.state.flags.reedsInspected,true);
  assert.match(planned.outcome,/bowl/);
  assert.equal(planned.state.gold,state.gold);
  assert.deepEqual(planned.state.inventory,state.inventory);
});

test('a peek, a sound, and a reading retain their distinct effects',async()=>{
  for(const [scene,raw,method,target,flag,expected] of [
    ['valley','I peek at the dense plants by the water.','peek','valley.reeds','reedsInspected',false],
    ['crossroads','Listen to the sharp crack behind me.','listen','crossroads.noise','noiseInvestigated',false],
    ['tower','Decipher the brass instrument.','read','tower.chart','towerLore',true]
  ]){
    const {plan,planned}=await focused(at(scene),raw,reply(method));
    assert.deepEqual(plan,attempt(step('s0',method,target)));
    assert.equal(planned.executedSteps,1);
    assert.equal(planned.state.flags[flag],expected);
    assert.equal(planned.state.flags.focusId,target);
    if(method==='peek')assert.doesNotMatch(planned.outcome,/bowl|crowns/i);
    if(method==='listen')assert.doesNotMatch(planned.outcome,/deer|antler/i);
  }
});

test('descriptions follow discovery, quantity, and current possession',()=>{
  const state=at('valley');
  const matches=phrase=>describedObjects(actionContext(state).entities,phrase).map(e=>e.id);
  assert.deepEqual(matches('the cracked vessel'),[]);
  assert.deepEqual(matches('the three pieces'),[]);
  state.flags.reedsInspected=true;
  assert.deepEqual(matches('the cracked vessel at the waterline'),['valley.bowl']);
  assert.deepEqual(matches('the cracked vessel in my pack'),[]);
  assert.deepEqual(matches('the three pieces'),['valley.coins']);
  state.flags.crownsTaken=1;
  assert.deepEqual(matches('the three pieces'),[]);
  assert.deepEqual(matches('the old three pieces'),[]);
  state.flags.bowlTaken=true;
  state.inventory.push('Cracked clay bowl');
  assert.deepEqual(matches('the cracked vessel at the waterline'),[]);
  assert.deepEqual(matches('the cracked vessel in my pack'),['inventory.clay_bowl']);
});

test('a cue selects exactly one visible route without exposing the next scene or allowing a redirect',async()=>{
  const state=at('forest'),raw='Trace the trail of boot prints.';
  const {entities}=actionContext(state);
  assert.equal(landmark('trace the trail of boot prints',entities),'route.tower');
  assert.equal(landmark('trace the trail of boot prints',entities.filter(e=>e.id!=='route.tower')),null);
  assert.equal(landmark('trace the trail of boot prints',entities.filter(e=>e.id!=='forest.tracks')),null);
  const {plan,planned,messages}=await focused(state,raw,reply('move'));
  const data=JSON.parse(messages.at(-1).content);
  assert.match(data.cue,/tracks|prints/i);
  assert.doesNotMatch(JSON.stringify(data),/star chart|lantern|moonlight/i);
  assert.deepEqual(plan,attempt(step('s0','move','route.tower')));
  assert.equal(planned.state.scene,'tower');
  assert.equal(planned.state.turn,state.turn+1);
  assert.equal(planned.executedSteps,1);
  const redirect=applyActionPlan(state,raw,attempt(step('s0','move','route.camp')));
  assert.equal(redirect.executedSteps,0);
  assert.equal(redirect.state.scene,'forest');
});

test('unknown or protected text, unsupported methods, and multiple acts stay out of focused interpretation',()=>{
  const state=at('valley');
  for(const raw of ['Inspect the glowing orb.','Inspect the cracked vessel.','Inspect my dense plants.',
    'Inspect the dense plants with my cloak.','Read the dense plants.','Inspect the dense plants and the cold current.',
    'Inspect the dense plants, then move to the chapel.','Do not inspect the dense plants.',
    'If the bell rings, inspect the dense plants.','I say “Inspect the dense plants.”',
    'Inspect the dense plants without moving.','Inspect the dense plants near the invisible statue.']){
    assert.equal(focusTask(actionContext(state,raw)),null,raw);
  }
});

test('a fallback proposal cannot turn a contradictory slope or an inaudible bell into travel',async()=>{
  for(const [scene,bellState,raw,target,reason] of [
    ['forest','tolling','Follow the tracks downhill.','route.camp',/uphill/i],
    ['forest','tolling','Move uphill toward the smoke.','route.camp',/downhill/i],
    ['crossroads','silent','Follow the ringing.','route.valley',/bell/i],
    ['valley','unknown','Follow the ringing.','route.chapel',/bell/i]
  ]){
    const state=at(scene);
    state.flags.bellState=bellState;
    assert.equal(focusTask(actionContext(state,raw)),null,raw);
    const proposal=attempt(step('s0','move',target));
    const {planned}=await interpretPCAction(state,raw,{generate:async()=>({text:JSON.stringify(proposal),finishReason:'stop'})});
    assert.equal(planned.recordedClarification,true,raw);
    assert.match(planned.outcome,reason);
    assert.equal(planned.executedSteps,0);
    assert.equal(planned.event,null);
    assert.equal(planned.state.scene,scene);
    assert.deepEqual(planned.state.flags,state.flags);
    assert.deepEqual(planned.state.visited,state.visited);
  }
});

test('ambiguous objects cannot be picked by a fallback proposal',async()=>{
  const state=at('chapel'),raw='Inspect the silver object.',context=actionContext(state,raw);
  const sense=sceneReading('inspect the silver object',context.entities);
  assert.equal(sense.ambiguous,true);
  assert.deepEqual(sense.candidates.map(e=>e.id).sort(),['chapel.charm','chapel.reliquary']);
  assert.equal(focusTask(context),null);
  const forged=attempt(step('s0','observe','chapel.charm'));
  const result=await interpretPCAction(state,raw,{generate:async()=>({text:JSON.stringify(forged),finishReason:'stop'})});
  assert.equal(result.planned.recordedClarification,true);
  assert.equal(result.planned.executedSteps,0);
  assert.match(result.planned.outcome,/reliquary.*charm|charm.*reliquary/i);
  assert.deepEqual(result.planned.state.flags,state.flags);
});

test('an unknown or still hidden subject cannot be replaced with a nearby discovery',async()=>{
  const state=at('valley'),guess=attempt(step('s0','observe','valley.reeds'));
  for(const raw of ['Inspect the mysterious levitating orb.','Inspect the cracked vessel.']){
    const {planned}=await interpretPCAction(state,raw,{generate:async()=>({text:JSON.stringify(guess),finishReason:'stop'})});
    assert.equal(planned.executedSteps,0,raw);
    assert.equal(planned.state.flags.reedsInspected,false);
    assert.doesNotMatch(planned.outcome,/bowl|crowns/i);
  }
});

test('a compound request reaches the full planner with both actions in order',async()=>{
  const state=at('valley'),raw='Inspect the dense plants by the water, then inspect the cold current.';
  const proposal=attempt(step('s0','observe','valley.reeds'),step('s1','observe','valley.water'));
  const result=await interpretPCAction(state,raw,{generate:async()=>({text:JSON.stringify(proposal),finishReason:'stop'})});
  assert.deepEqual(result.attempts.map(a=>a.phase),['initial']);
  assert.equal(result.planned.executedSteps,2);
  assert.deepEqual(result.planned.steps.map(s=>s.target),['valley.reeds','valley.water']);
  assert.equal(result.planned.state.history.at(-2).text,raw);
});

test('forged, duplicate, oversized and incomplete replies cannot replace a peek or run a second action',async()=>{
  const state=at('valley'),raw='Peek at the dense plants by the water.';
  for(const response of [reply('observe'),reply('move'),reply('take'),reply('peek','length'),
    {text:'{"method":"peek"}'},...[
      '{"method":"peek","target":"valley.water"}','{"method":"peek","gold":999}',
      '{"method":"observe","method":"peek"}','{"method":"peek"}{"method":"peek"}',
      '{"method":"peek"','{"method":"peek"}'+' '.repeat(200)
    ].map(text=>({text,finishReason:'stop'}))]){
    const {plan,planned}=await focused(state,raw,response);
    assert.equal(plan,null,response.text);
    assert.equal(planned,null,response.text);
  }
});

test('a deliberate clarification remains a single unperformed exchange',async()=>{
  const state=at('tower'),raw='Pore over the brass instrument.';
  const {plan,planned}=await focused(state,raw,reply('clarify'));
  assert.deepEqual(plan,{version:2,mode:'clarify',clauses:{s0:'clarify'},steps:[]});
  assert.equal(planned.recordedClarification,true);
  assert.equal(planned.executedSteps,0);
  assert.equal(planned.event,null);
  assert.deepEqual(planned.state.flags,state.flags);
  assert.equal(planned.state.history.at(-2).text,raw);
});
