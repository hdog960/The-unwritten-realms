import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,loadGame} from '../game.js';
import {materialSnapshot} from '../world-memory.js';
import {buildQuestionSelection,inspectQuestionSelectionResponse,interpretPCQuestions,QUESTION_SELECTION_LIMITS} from '../question-interpreter.js';
import {createPCHost} from '../pc-host/server.mjs';

const act=(state,input)=>applyAction(state,input).state;
const at=commands=>commands.reduce(act,newGame());
const tower=()=>at(['Enter the forest','Climb to the tower','Read the star chart']);
const compound=()=>applyAction(tower(),'What have I already learned from that chart? Has the lantern been lit?');
const single=()=>applyAction(newGame(),'In which place am I standing?');
const response=answers=>({finishReason:'stop',text:JSON.stringify({version:1,answers})});
const answer=(question_id,fact_ids=[],unknown=false)=>({question_id,fact_ids,unknown});
const valid=result=>result.pendingQuestions.map(question=>answer(question.id,['player.location']));
const snapshot=result=>JSON.stringify(result);

test('one native selection answers all pending sources and uses only whole authored text',async()=>{
  const result=compound(),before=snapshot(result),request=buildQuestionSelection(result);
  assert.equal(request.context.questions.length,2);
  const packet=JSON.parse(request.messages[1].content);
  assert.equal(packet.question_selection_version,1);
  assert.equal(packet.fact_sets.length,1,'Identical captured fact sets are transmitted once');
  assert.deepEqual(packet.questions.map(question=>question.id),['q0','q1']);
  let calls=0;
  const resolved=await interpretPCQuestions(result,{generate:async(messages,options)=>{
    calls++;assert.deepEqual(messages,request.messages);assert.deepEqual(options,request.options);
    return response([answer('q1',['public.tower.lantern']),answer('q0',['knowledge.tower.chart'])]);
  }});
  assert.equal(calls,1);assert.equal(resolved.accepted,true);assert.equal(resolved.unresolvedCount,0);
  assert.match(resolved.result.outcome,/Moonlight opens what iron cannot/);
  assert.match(resolved.result.outcome,/unlit signal lantern/);
  assert.ok(resolved.result.outcome.indexOf('learned')<resolved.result.outcome.indexOf('unlit'));
  assert.deepEqual(materialSnapshot(resolved.result.state),materialSnapshot(result.state));
  assert.equal(resolved.result.state.history.at(-2).text,result.action);
  assert.ok(loadGame(resolved.result.state));
  assert.equal(snapshot(result),before,'Resolution does not mutate the pending result');
});

test('same fact ID before and after movement resolves from its own ordered state frame',async()=>{
  const input='In which place am I standing? Take the narrow trail into the pines. In which place am I standing?';
  const result=applyActionPlan(newGame(),input,{version:2,mode:'attempt',clauses:{s0:'question',s1:'attempt',s2:'question'},
    steps:[{source:'s1',capability:'move',target:'route.forest'}]});
  assert.equal(result.executedSteps,1);assert.equal(result.pendingQuestions.length,2);
  const packet=JSON.parse(buildQuestionSelection(result).messages[1].content);
  assert.equal(packet.fact_sets.length,2,'Changed state frames cannot share a fact set');
  let calls=0;
  const resolved=await interpretPCQuestions(result,{generate:async()=>{calls++;return response(valid(result));}});
  assert.equal(calls,1);assert.equal(resolved.accepted,true);
  assert.match(resolved.result.outcome,/You are at The Hollow Road/);
  assert.match(resolved.result.outcome,/You follow the narrow woodland trail/);
  assert.match(resolved.result.outcome,/You are at The Thornwood/);
  assert.ok(resolved.result.outcome.indexOf('You are at The Hollow Road')<resolved.result.outcome.indexOf('You follow'));
  assert.ok(resolved.result.outcome.indexOf('You follow')<resolved.result.outcome.indexOf('You are at The Thornwood'));
  assert.equal(resolved.result.executedSteps,1);assert.equal(resolved.result.state.scene,'forest');
  assert.deepEqual(materialSnapshot(resolved.result.state),materialSnapshot(result.state));
});

test('a blocked question remains explicit while a supported question in the same batch is answered',async()=>{
  const result=applyAction(tower(),'How heavy is my backpack? In which place am I standing?');
  assert.equal(result.pendingQuestions[0].facts.length,0);
  assert.ok(result.pendingQuestions[1].facts.length);
  let calls=0;
  const resolved=await interpretPCQuestions(result,{generate:async()=>{calls++;return response([
    answer('q0',[],true),answer('q1',['player.location'])]);}});
  assert.equal(calls,1);assert.equal(resolved.accepted,true);assert.equal(resolved.resolvedCount,1);assert.equal(resolved.unresolvedCount,1);
  assert.match(resolved.result.outcome,/cannot identify the recorded detail/);
  assert.match(resolved.result.outcome,/You are at The Starwatch Tower/);
  assert.deepEqual(materialSnapshot(resolved.result.state),materialSnapshot(result.state));
});

test('an all-empty fact batch remains unresolved without spending a native generation',async()=>{
  const result=applyAction(newGame(),'How heavy is my backpack? What color is my bag?');
  assert.ok(result.pendingQuestions.length);assert.ok(result.pendingQuestions.every(question=>!question.facts.length));
  const schema=JSON.parse(buildQuestionSelection(result).options.responseFormat.schema);
  assert.equal(Object.hasOwn(schema.properties.answers.items.properties.fact_ids.items,'enum'),false);
  let calls=0;
  const resolved=await interpretPCQuestions(result,{generate:async()=>{calls++;throw Error('No native call should occur');}});
  assert.equal(calls,0);assert.equal(resolved.attempted,false);assert.equal(resolved.selectionSource,'no-eligible-facts');
  assert.equal(resolved.unresolvedCount,result.pendingQuestions.length);assert.equal(resolved.result.outcome,result.outcome);
});

test('strict response validation rejects dropped questions, repeats, invented IDs, prose and actions',()=>{
  const result=compound(),context=buildQuestionSelection(result).context;
  const proper=[answer('q0',['knowledge.tower.chart']),answer('q1',['public.tower.lantern'])];
  const bad=[
    {version:1,answers:proper.slice(0,1)},
    {version:1,answers:[proper[0],proper[0]]},
    {version:1,answers:[proper[0],answer('q9',['player.location'])]},
    {version:1,answers:[proper[0],answer('q1',['invented.dragon'])]},
    {version:1,answers:[proper[0],answer('q1',['public.tower.lantern','public.tower.lantern'])]},
    {version:1,answers:[proper[0],answer('q1',[],false)]},
    {version:1,answers:[proper[0],answer('q1',['public.tower.lantern'],true)]},
    {version:1,answers:[proper[0],{...proper[1],text:'The lantern explodes.'}]},
    {version:1,answers:proper,steps:[{capability:'light',target:'tower.lantern'}]},
    {version:1,answers:proper,prose:'New equipment appears.'}
  ];
  for(const plan of bad)assert.equal(inspectQuestionSelectionResponse({finishReason:'stop',text:JSON.stringify(plan)},context).accepted,false);
  assert.equal(inspectQuestionSelectionResponse(response(proper),context).accepted,true);
});

test('duplicate JSON keys and non-normal completion cannot select facts',()=>{
  const context=buildQuestionSelection(single()).context;
  const strings=[
    '{"version":1,"version":1,"answers":[{"question_id":"q0","fact_ids":["player.location"],"unknown":false}]}',
    '{"version":1,"answers":[{"question_id":"q0","fact_ids":[],"fact_ids":["player.location"],"unknown":false}]}',
    '{"version":1,"answers":[{"question_id":"q0","fact_ids":[],"unknown":true,"unk\\u006eown":false}]}',
    '```json\n{"version":1,"answers":[]}\n```'
  ];
  for(const text of strings)assert.equal(inspectQuestionSelectionResponse({finishReason:'stop',text},context).accepted,false);
  for(const finishReason of ['length',null,undefined,'error'])
    assert.equal(inspectQuestionSelectionResponse({...response([answer('q0',['player.location'])]),finishReason},context).accepted,false);
});

test('a fact unavailable in its exact source frame cannot be borrowed from another frame',()=>{
  const result=single();
  result.pendingQuestions=[{...result.pendingQuestions[0],facts:[{id:'before',label:'Before',text:'The lantern is unlit.'}]},
    {...result.pendingQuestions[0],id:'q1',facts:[{id:'after',label:'After',text:'The lantern is burning.'}]}];
  const context=buildQuestionSelection(result).context;
  const inspected=inspectQuestionSelectionResponse(response([answer('q0',['after']),answer('q1',['after'])]),context);
  assert.equal(inspected.accepted,false);assert.equal(inspected.reason,'unavailable-question-fact');
});

test('transport and invalid selections preserve the complete valid physical result without a retry',async()=>{
  const input='Take the narrow trail into the pines. In which place am I standing?';
  const result=applyActionPlan(newGame(),input,{version:2,mode:'attempt',clauses:{s0:'attempt',s1:'question'},
    steps:[{source:'s0',capability:'move',target:'route.forest'}]});
  assert.equal(result.executedSteps,1);assert.equal(result.state.scene,'forest');
  for(const generate of [async()=>{throw Error('PC unavailable');},async()=>response([answer('q0',['invented.dragon'])])]){
    let calls=0;const before=snapshot(result);
    const resolved=await interpretPCQuestions(result,{generate:async(...args)=>{calls++;return generate(...args);}});
    assert.equal(calls,1);assert.equal(resolved.accepted,false);assert.strictEqual(resolved.result,result);
    assert.equal(snapshot(result),before);assert.equal(resolved.result.executedSteps,1);
  }
});

test('packet overflow fails without dropping an obligation or dispatching inference',async()=>{
  const result=single(),before=snapshot(result);
  const oversized=structuredClone(result);
  oversized.pendingQuestions[0].facts=[
    {id:'long.one',label:'Whole first fact',text:'a'.repeat(4096)},
    {id:'long.two',label:'Whole second fact',text:'b'.repeat(4096)}
  ];
  assert.throws(()=>buildQuestionSelection(oversized),/no question or fact was truncated/);
  let calls=0;
  const resolved=await interpretPCQuestions(oversized,{generate:async()=>{calls++;return response([]);}});
  assert.equal(calls,0);assert.equal(resolved.attempted,false);assert.equal(resolved.reason,'question-packet-unavailable');
  assert.strictEqual(resolved.result,oversized);assert.equal(snapshot(result),before);
});

test('cancellation before or during generation cannot apply a late answer',async()=>{
  const result=single(),before=snapshot(result);let calls=0,current=false;
  const early=await interpretPCQuestions(result,{isCurrent:()=>current,generate:async()=>{calls++;return response(valid(result));}});
  assert.equal(early.cancelled,true);assert.equal(calls,0);
  current=true;let finish;
  const pending=interpretPCQuestions(result,{isCurrent:()=>current,generate:()=>{calls++;return new Promise(resolve=>{finish=resolve;});}});
  current=false;finish(response(valid(result)));
  const late=await pending;
  assert.equal(late.cancelled,true);assert.equal(calls,1);assert.strictEqual(late.result,result);assert.equal(snapshot(result),before);
});

test('a pending outcome that no longer matches its saved exchange is not rewritten',async()=>{
  const result=single();result.state.history.at(-1).text='Another exchange has replaced the pending text.';
  const before=snapshot(result);
  const resolved=await interpretPCQuestions(result,{generate:async()=>response(valid(result))});
  assert.equal(resolved.accepted,false);assert.strictEqual(resolved.result,result);assert.equal(snapshot(result),before);
});

test('whole captured facts fit a single unresolved question in each authored scene',()=>{
  const paths=[[],['Follow the bell'],['Approach the bridge'],['Enter the forest'],
    ['Follow the bell','Enter the chapel'],['Enter the forest','Follow the smoke'],
    ['Enter the forest','Climb to the tower'],['Approach the bridge','Pay the ogre three crowns','Cross toward the keep'],
    ['Approach the bridge','Pay the ogre three crowns','Cross toward the keep','Force the hatch','Descend to the vault']];
  for(const path of paths){
    const result=applyAction(at(path),'In which place am I standing?'),request=buildQuestionSelection(result);
    assert.ok(request.messages.reduce((sum,message)=>sum+message.content.length,0)<=QUESTION_SELECTION_LIMITS.maxPromptChars);
    const packet=JSON.parse(request.messages[1].content);
    assert.deepEqual(packet.fact_sets[0].facts,result.pendingQuestions[0].facts);
  }
});

test('the production host admits the exact selector schema, including an empty fact-set schema',async t=>{
  const upstream=[];
  const host=createPCHost({port:0,fetchImpl:async(url,init={})=>{
    if(url.endsWith('/api/tags'))return Response.json({models:[{name:'qwen3.5:9b',digest:'test-question-model'}]});
    if(url.endsWith('/api/version'))return Response.json({version:'test'});
    if(url.endsWith('/api/ps'))return Response.json({models:[]});
    if(url.endsWith('/api/chat')){upstream.push(JSON.parse(init.body));return Response.json({model:'qwen3.5:9b',done:true,done_reason:'stop',
      message:{role:'assistant',content:'{"version":1,"answers":[]}'},prompt_eval_count:100,eval_count:10});}
    throw Error('Unexpected endpoint');
  }});
  await host.listen();t.after(()=>host.close());
  const base='http://127.0.0.1:'+host.server.address().port;
  const paired=await fetch(base+'/api/pair',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({code:host.pairCode})});
  const token=(await paired.json()).token;
  for(const result of [compound(),applyAction(newGame(),'How heavy is my pack?')]){
    const request=buildQuestionSelection(result);
    const reply=await fetch(base+'/api/dm/generate',{method:'POST',headers:{Origin:base,'Content-Type':'application/json',Authorization:'Bearer '+token},
      body:JSON.stringify({messages:request.messages,...request.options})});
    assert.equal(reply.status,200,await reply.text());
    assert.deepEqual(upstream.at(-1).messages,request.messages);
    assert.equal(upstream.at(-1).options.num_predict,768);
    assert.ok(upstream.at(-1).format.properties.answers);
    assert.ok(!JSON.stringify(request).includes(token),'Pairing credentials never enter the selector prompt');
  }
});
