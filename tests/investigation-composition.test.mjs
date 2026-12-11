import test from 'node:test';
import assert from 'node:assert/strict';
import {buildNarrationComposition,inspectNarrationCompositionResponse} from '../dm-composition.js';

// These are explicit public facts, not an inference from similar wording. The
// current has one identity in both independently authored public descriptions.
const CURRENT='A cold current stirs the shallow water beside the chapel.';
const CURRENT_ALIAS='A cold current stirs the water beside the chapel.';
const RUSTLE='The reeds rustle without wind.';
const OUTCOME='You keep your guard up and inspect the reeds beside the shallow water. A cracked clay bowl holds three crowns. You leave them where they are.';
const card=(id,kind,detailFacts)=>({id,label:id.split('.').at(-1),kind,
  description:detailFacts.map(fact=>fact.text).join(' '),detailFacts});
const facts=()=>[
  card('valley.water','object',[{id:'valley.current',text:CURRENT}]),
  card('valley.environment','environment',[
    {id:'valley.rustle',text:RUSTLE},{id:'valley.current',text:CURRENT_ALIAS}
  ])
];
const fixture=({outcome=OUTCOME,prior=[],capabilities=['ready','observe'],previousScene='valley',events=[]}={})=>{
  const history=prior.flatMap((text,index)=>[
    {role:'player',text:'Earlier action '+index},{role:'narrator',text,canonical:text}
  ]);
  history.push({role:'player',text:'I brace for a fight and inspect the reeds'},{role:'narrator',text:outcome,canonical:outcome});
  return {outcome,action:'I brace for a fight and inspect the reeds',previousScene,
    intent:{kind:'plan'},steps:capabilities.map(capability=>({capability,target:capability==='observe'?'valley.reeds':'player.body',outcome,succeeded:true})),
    state:{scene:'valley',turn:prior.length+1,history,memory:{events}}};
};
const build=(result,publicEntities=facts())=>buildNarrationComposition(result,{scene:'valley',publicEntities});
const render=(task,detail_ids=task.context.details.map(detail=>detail.id))=>inspectNarrationCompositionResponse({
  finishReason:'stop',text:JSON.stringify({version:1,detail_ids,follow_up:'none'})
},task.context);
const prompt=task=>task.messages.map(message=>message.content).join('\n');

test('declared shared fact identity prevents two descriptions from restating one physical current',()=>{
  const result=fixture(),task=build(result),water=task.context.details.find(detail=>detail.id==='valley.water');
  const environment=task.context.details.find(detail=>detail.id==='valley.environment');
  assert.equal(water.text,CURRENT);
  assert.deepEqual(water.factIds,['valley.current']);
  assert.equal(environment.text,RUSTLE,'Only the whole declared duplicate sentence is removed.');
  assert.deepEqual(environment.factIds,['valley.rustle']);
  const checked=render(task);
  assert.equal(checked.accepted,true);
  assert.equal(checked.text,result.outcome+'\n\n'+CURRENT+'\n\n'+RUSTLE);
  assert.equal((checked.text.match(/A cold current/gu)||[]).length,1);
});

test('an authored alias already in the mandatory outcome suppresses that fact without rewriting the outcome',()=>{
  const result=fixture({outcome:OUTCOME+'\n\n'+CURRENT_ALIAS}),task=build(result);
  assert.equal(task.context.details.some(detail=>detail.id==='valley.water'),false);
  assert.deepEqual(task.context.details.map(detail=>detail.text),[RUSTLE]);
  const checked=render(task);
  assert.equal(checked.text,result.outcome+'\n\n'+RUSTLE);
  assert.equal(checked.text.slice(0,result.outcome.length),result.outcome);
});

test('a preceding atmosphere card suppresses its declared current alias as well as its own wording',()=>{
  const task=build(fixture({prior:['You reach the valley.\n\n'+RUSTLE+' '+CURRENT_ALIAS]}));
  assert.deepEqual(task.context.details,[]);
  assert.equal(render(task).text,OUTCOME);
});

test('unchanged atmosphere cannot return every other focused investigation after an unpadded turn',()=>{
  const prior=['You reach the valley.\n\n'+RUSTLE+' '+CURRENT_ALIAS,
    'You study the chapel doorway. It is open.',
    'You listen beside the reeds. No voice answers.'];
  const result=fixture({prior}),task=build(result);
  assert.deepEqual(task.context.details,[]);
  assert.ok(task.context.omittedDetails.some(detail=>detail.reason==='already-in-recent-narration'));
  assert.equal(render(task).text,result.outcome);
  result.state.history[1].text+=' A secret golden key waits under the water.';
  assert.doesNotMatch(prompt(build(result)),/secret golden key/);
});

test('stationary readiness and relaxing also avoid reintroducing the same recently narrated atmosphere',()=>{
  for(const capability of ['ready','relax']){
    const task=build(fixture({capabilities:[capability],prior:[RUSTLE+' '+CURRENT_ALIAS,'You look toward the chapel.']}));
    assert.deepEqual(task.context.details,[],capability);
    assert.equal(render(task).text,OUTCOME);
  }
});

test('fresh arrivals can supply atmosphere even when the same fact appeared on an earlier visit',()=>{
  const result=fixture({previousScene:'crossroads',capabilities:['move'],prior:[RUSTLE+' '+CURRENT_ALIAS]}),task=build(result);
  assert.ok(task.context.details.some(detail=>detail.id==='valley.environment'));
  assert.ok(task.context.details.some(detail=>detail.factIds.includes('valley.current')));
  assert.equal(render(task).accepted,true);
});

test('the last scene transition bounds focused repetition so an older visit cannot hide the new visit',()=>{
  const prior=[RUSTLE+' '+CURRENT_ALIAS,'You reach the road.','You descend into the valley.'];
  const events=[
    {turn:2,changes:[{field:'scene',before:'valley',after:'crossroads'}]},
    {turn:3,changes:[{field:'scene',before:'crossroads',after:'valley'}]}
  ];
  const task=build(fixture({prior,events}));
  assert.ok(task.context.details.some(detail=>detail.id==='valley.environment'));
  assert.equal(render(task).accepted,true);
});

test('a changed current public fact remains available while unchanged declared atmosphere is removed',()=>{
  const changed='The water beside the chapel now lies still.';
  const entities=[card('valley.environment','environment',[
    {id:'valley.rustle',text:RUSTLE},{id:'valley.current.still',text:changed}
  ])];
  const task=build(fixture({prior:[RUSTLE+' '+CURRENT_ALIAS,'You inspect the chapel doorway.']}),entities);
  assert.deepEqual(task.context.details.map(detail=>detail.text),[changed]);
  assert.deepEqual(task.context.details[0].factIds,['valley.current.still']);
  assert.equal(render(task).text,OUTCOME+'\n\n'+changed);
});

test('extended repetition filtering is confined to focused stationary turns',()=>{
  const task=build(fixture({capabilities:['conceal','observe'],prior:[RUSTLE+' '+CURRENT_ALIAS,'You inspect the chapel doorway.']}));
  assert.ok(task.context.details.some(detail=>detail.id==='valley.environment'));
  assert.equal(render(task).accepted,true);
});

test('unannotated prose remains whole and differing wording does not establish shared fact identity',()=>{
  const entities=facts().map(({detailFacts,...entity})=>entity);
  const task=build(fixture(),entities);
  assert.deepEqual(task.context.details.map(detail=>detail.text),[CURRENT,RUSTLE+' '+CURRENT_ALIAS]);
  const partial=build(fixture({outcome:OUTCOME+' '+RUSTLE}),[entities[1]]);
  assert.equal(partial.context.details[0].text,RUSTLE+' '+CURRENT_ALIAS);
});

test('fact annotations must be complete ordered literal sentences from the current authored description',()=>{
  const invalid=[
    null,[],
    [{id:'valley.current',text:'A monster waits in the water.'}],
    [{id:'valley.current',text:'A cold current'}],
    [{id:'valley.current',text:RUSTLE}],
    [{id:'valley.current',text:RUSTLE},{id:'valley.current',text:CURRENT_ALIAS}],
    [{id:'valley.current',text:CURRENT_ALIAS},{id:'valley.rustle',text:RUSTLE}],
    [{id:'valley.rustle',text:RUSTLE},{id:'valley.current',text:CURRENT_ALIAS,extra:'invented'}]
  ];
  for(const detailFacts of invalid){
    const entity={...facts()[1],detailFacts};
    assert.throws(()=>build(fixture(),[entity]),/literal.*fact|fact.*literal/i,JSON.stringify(detailFacts));
  }
  const incomplete={...facts()[1],description:'"'+RUSTLE+'" '+CURRENT_ALIAS,
    detailFacts:[{id:'valley.current',text:'" '+CURRENT_ALIAS}]};
  assert.throws(()=>build(fixture(),[incomplete]),/complete literal description/,
    'An unmatched sentence boundary must not silently discard part of authored prose.');
});

test('cloned composition context retains declared fact identities and rejects a duplicate-fact selection',()=>{
  const task=build(fixture()),cloned=JSON.parse(JSON.stringify(task));
  assert.deepEqual(render(cloned),render(task));
  cloned.context.details[1].text=RUSTLE+' '+CURRENT_ALIAS;
  cloned.context.details[1].factIds=['valley.rustle','valley.current'];
  const checked=render(cloned);
  assert.equal(checked.accepted,false);
  assert.equal(checked.reason,'duplicate-composition-detail');
  assert.equal(checked.text,null);
});
