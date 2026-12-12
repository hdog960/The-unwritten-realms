import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,sceneKnowledge,loadGame} from '../game.js';
import {buildNarrationComposition,inspectNarrationCompositionResponse} from '../dm-composition.js';

const BOWL='Three old crowns lie in the cracked clay bowl you spotted at the waterline.';
const COINS='Three old crowns lie within reach in the cracked bowl. They have not been collected.';
const DISCOVERY='Looking carefully between the stems, you catch a glint at the waterline: a cracked clay bowl holds three old crowns. No creature comes into view. The bowl is within reach, and the crowns remain inside it.';
const card=(id,description,kind='object')=>({id,label:id.split('.').at(-1),kind,description});
const bowl=()=>card('valley.bowl',BOWL);
const coins=()=>card('valley.coins',COINS,'item');
const environment=()=>card('valley.environment','The reeds rustle without wind.','environment');
const coverage=(details,factIds=[])=>({details:details.map(({id,description})=>({id,description})),factIds});
const fixture=(outcome=DISCOVERY,publicEntities=[bowl(),coins(),environment()])=>({
  result:{outcome,action:'Inspect the reeds',previousScene:'valley',state:{scene:'valley'},
    steps:[{capability:'observe',target:'valley.reeds',succeeded:true,outcome,
      outcomeCoverage:coverage([bowl(),coins()])}]},
  knowledge:{scene:'valley',publicEntities}
});
const build=({result,knowledge})=>buildNarrationComposition(result,knowledge);
const render=(task,detail_ids=task.context.details.map(detail=>detail.id))=>inspectNarrationCompositionResponse({
  finishReason:'stop',text:JSON.stringify({version:1,detail_ids,follow_up:'none'})
},task.context);
const prompt=task=>task.messages.map(message=>message.content).join('\n');

test('explicit completed discovery coverage removes redundant child cards while keeping a distinct scene detail',()=>{
  const input=fixture(),before=structuredClone(input),task=build(input);
  assert.deepEqual(task.context.details.map(detail=>detail.id),['valley.environment']);
  for(const id of ['valley.bowl','valley.coins']){
    assert.ok(task.context.omittedDetails.some(detail=>detail.id===id&&detail.reason==='covered-by-completed-outcome'));
  }
  assert.equal(render(task).text,DISCOVERY+'\n\nThe reeds rustle without wind.');
  assert.deepEqual(input,before);
  assert.deepEqual(build(JSON.parse(JSON.stringify(input))),task);
});

test('a later changed child description is eligible despite an earlier covered snapshot in the same turn',()=>{
  const changed='The cracked bowl now lies empty beside a fresh trail in the mud.';
  const input=fixture(DISCOVERY+'\n\nYou finish watching the trail.',[card('valley.bowl',changed),environment()]);
  input.result.steps[0].outcome=DISCOVERY;
  input.result.steps.push({capability:'listen',target:'valley.reeds',succeeded:true,outcome:'You finish watching the trail.'});
  const task=build(input);
  assert.equal(task.context.details.find(detail=>detail.id==='valley.bowl')?.text,changed);
  assert.equal(render(task).text,input.result.outcome+'\n\n'+changed+'\n\n'+environment().description);
});

test('explicit covered fact identities remove only their declared sentences and retain distinct child information',()=>{
  const newFact='A spiral is carved into the underside of the bowl.';
  const entity={...bowl(),description:BOWL+' '+newFact,detailFacts:[
    {id:'valley.bowl.contents',text:BOWL},{id:'valley.bowl.spiral',text:newFact}
  ]};
  const input=fixture(DISCOVERY,[entity]);
  input.result.steps[0].outcomeCoverage=coverage([],['valley.bowl.contents']);
  const task=build(input);
  assert.deepEqual(task.context.details.map(detail=>detail.text),[newFact]);
  assert.deepEqual(task.context.details[0].factIds,['valley.bowl.spiral']);
  assert.equal(render(task).text,DISCOVERY+'\n\n'+newFact);
});

test('a changed fact identity does not inherit coverage from its former state',()=>{
  const changed='The bowl is empty now.';
  const entity={...bowl(),description:changed,detailFacts:[{id:'valley.bowl.empty',text:changed}]};
  const input=fixture(DISCOVERY,[entity]);
  input.result.steps[0].outcomeCoverage=coverage([],['valley.bowl.contents']);
  assert.deepEqual(build(input).context.details.map(detail=>detail.text),[changed]);
});

test('mere child mentions or attention do not pretend the full child description was answered',()=>{
  const input=fixture('You glimpse the cracked clay bowl.',[bowl(),environment()]);
  delete input.result.steps[0].outcomeCoverage;
  input.result.event={referenceTrail:['valley.reeds','valley.bowl']};
  const task=build(input);
  assert.equal(task.context.details.find(detail=>detail.id==='valley.bowl')?.text,BOWL);
  assert.equal(render(task).accepted,true);
});

test('failed and unnarrated steps cannot use outcome coverage to hide an optional current fact',()=>{
  for(const missing of ['failed','not-in-outcome']){
    const input=fixture('You remain beside the reeds.');
    input.result.steps[0].outcome=DISCOVERY;
    if(missing==='failed')input.result.steps[0].succeeded=false;
    input.result.steps.push({capability:'observe',target:'valley.bowl',succeeded:false,outcome:'Not attempted.'});
    // Keep the bowl relevant through a separate successful physical result.
    input.result.steps.push({capability:'ready',target:'self',succeeded:true,outcome:'You guard the bowl.'});
    const task=build(input);
    assert.ok(task.context.details.some(detail=>detail.id==='valley.bowl'),missing);
  }
});

test('stale coverage text stays out of composition prompts and unavailable children cannot be introduced by coverage',()=>{
  const input=fixture('You inspect the reeds.',[environment()]);
  input.result.steps[0].outcomeCoverage=coverage([card('valley.hidden','SECRET hidden object.')]);
  const task=build(input);
  assert.deepEqual(task.context.details.map(detail=>detail.id),['valley.environment']);
  assert.doesNotMatch(prompt(task),/SECRET|valley\.hidden|outcomeCoverage/);
});

test('coverage metadata requires bounded identities and literal complete detail snapshots',()=>{
  const invalid=[null,{},
    {details:[],factIds:['BAD ID']},
    {details:[{id:'valley.bowl',description:''}],factIds:[]},
    {details:[{id:'valley.bowl',text:BOWL}],factIds:[]},
    {details:[{id:'valley.bowl',description:BOWL},{id:'valley.bowl',description:BOWL}],factIds:[]},
    {details:[],factIds:['valley.bowl.contents','valley.bowl.contents']},
    {details:[],factIds:[],extra:'discard the outcome'}
  ];
  for(const outcomeCoverage of invalid){
    const input=fixture();input.result.steps[0].outcomeCoverage=outcomeCoverage;
    assert.throws(()=>build(input),/outcome coverage/i,JSON.stringify(outcomeCoverage));
  }
});

test('real preparation plus reeds inspection offers neither bowl nor coin restatement after the complete finding',()=>{
  const before=applyAction(newGame(),'Follow the bell').state;
  const raw='I brace for a fight and inspect the reeds';
  const result=applyAction(before,raw),task=buildNarrationComposition(result,sceneKnowledge(result.state));
  assert.equal(result.state.flags.combatReady,true);
  assert.equal(result.state.flags.reedsInspected,true);
  assert.equal(result.state.gold,before.gold);
  assert.match(result.outcome,/raise your guard/);
  assert.match(result.outcome,/cracked clay bowl holds three old crowns/);
  for(const id of ['valley.reeds','valley.bowl','valley.coins'])assert.equal(task.context.details.some(detail=>detail.id===id),false,id);
  assert.ok(task.context.details.some(detail=>detail.id==='valley.environment'),'This predecessor has not narrated that optional atmosphere yet.');
  assert.equal(render(task).text.startsWith(result.outcome),true);
});

test('real reliquary inspection covers its visible charm without acquiring it or removing distinct atmosphere',()=>{
  const state={...newGame(),scene:'chapel'},raw='Inspect the open silver reliquary';
  const result=applyActionPlan(state,raw,{version:2,mode:'attempt',clauses:{s0:'attempt'},
    steps:[{source:'s0',capability:'observe',target:'chapel.reliquary'}]});
  const task=buildNarrationComposition(result,sceneKnowledge(result.state));
  assert.equal(result.executedSteps,1);assert.equal(result.state.flags.chapelRelic,false);
  assert.equal(task.context.details.some(detail=>detail.id==='chapel.charm'),false);
  assert.ok(task.context.details.some(detail=>detail.id==='chapel.environment'));
  assert.equal(render(task).text.startsWith(result.outcome),true);
});

test('taking a revealed reward and a later empty search do not append the bowl result again',()=>{
  const inspected=applyAction(applyAction(newGame(),'Follow the bell').state,'Inspect the reeds').state;
  const taken=applyAction(inspected,'Take them');
  assert.equal(taken.state.gold,15);
  const searched=applyAction(taken.state,'Search the reeds');
  assert.equal(searched.state.gold,15);
  for(const result of [taken,searched]){
    const task=buildNarrationComposition(result,sceneKnowledge(result.state));
    assert.match(result.outcome,/bowl/i);
    assert.equal(task.context.details.some(detail=>detail.id==='valley.bowl'),false);
    assert.equal(render(task).text.startsWith(result.outcome),true);
  }
});

test('a stationary discovery and collection thread does not recycle its searched target or older atmosphere after reload',()=>{
  const inspected=applyAction(applyAction(newGame(),'Follow the bell').state,'Inspect the reeds');
  const first=buildNarrationComposition(inspected,sceneKnowledge(inspected.state));
  const written=render(first,['valley.environment']);
  assert.equal(written.accepted,true);
  inspected.state.history.at(-1).text=written.text;
  const taken=applyAction(loadGame(inspected.state),'Take them');
  const searched=applyActionPlan(loadGame(taken.state),'Search the reeds',{
    version:2,mode:'attempt',clauses:{s0:'attempt'},steps:[{source:'s0',capability:'search',target:'valley.reeds'}]
  });
  const task=buildNarrationComposition(searched,sceneKnowledge(searched.state));
  assert.equal(searched.state.gold,15);
  assert.equal(searched.state.flags.reedsSearchPerformed,true);
  assert.match(searched.outcome,/wet stones.*empty clay bowl/i);
  for(const id of ['valley.reeds','valley.bowl','valley.water','valley.environment'])
    assert.equal(task.context.details.some(detail=>detail.id===id),false,id+' repeats an already delivered finding or unchanged atmosphere');
  assert.equal(render(task).text.startsWith(searched.outcome),true);
});
