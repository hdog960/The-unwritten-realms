import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,actionContext,loadGame,SCENES} from '../game.js';
import {createSourceClauses} from '../action-sources.js';
import {materialSnapshot} from '../world-memory.js';
import {readOnlyQuestionIntent} from '../question-intents.js';

const paths={
  crossroads:[],valley:['Follow the bell'],bridge:['Approach the bridge'],forest:['Enter the forest'],
  chapel:['Follow the bell','Enter the chapel'],camp:['Enter the forest','Follow the smoke'],
  tower:['Enter the forest','Follow the tracks to the tower'],
  fortress:['Approach the bridge','Pay the ogre three crowns','Cross toward the keep'],
  vault:['Approach the bridge','Pay the ogre three crowns','Cross toward the keep','Force the hatch','Descend to the vault']
};
const act=(state,input)=>applyAction(state,input).state;
const at=scene=>paths[scene].reduce(act,newGame());
function unchanged(state,input){
  const before=JSON.stringify(state),result=applyAction(state,input);
  assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state),input);
  assert.deepEqual(result.state.memory.commitments,state.memory.commitments,input);
  assert.deepEqual(result.state.memory.testimony,state.memory.testimony,input);
  assert.equal(result.executedSteps||0,0,input);
  assert.equal(result.state.history.at(-2).text,input);
  assert.equal(JSON.stringify(state),before,'A question does not modify its input');
  assert.ok(loadGame(JSON.stringify(result.state)));
  return result;
}

for(const scene of Object.keys(paths))test('present owner-scoped information remains correct and read-only in '+scene,()=>{
  const state=at(scene);assert.equal(state.scene,scene);
  for(const input of ['Which possessions do I have at the moment?','What am I presently carrying?',
    'What things are inside my backpack at present?','List the contents of my bag.',
    'Show me everything I carry with me.','Could you tell me what I have right now?']){
    const result=unchanged(state,input);
    for(const item of state.inventory)assert.ok(result.outcome.includes(item),input+': '+item);
    assert.ok(result.outcome.includes(state.gold+' crowns'),input);
  }
  for(const input of ['What location am I at presently?','Where exactly am I at the moment?',
    'What is my present location?','What place am I in?']){
    const result=unchanged(state,input);
    assert.ok(result.outcome.includes(SCENES[scene].name),input);
    assert.ok(result.outcome.includes('posture is '+state.flags.posture),input);
  }
});

test('coordinated inventory and position answers use the actual crafted state after reload',()=>{
  let state=act(act(at('forest'),'Collect a sturdy branch'),'Craft a spear');
  assert.ok(state.inventory.includes('Ash-wood spear'));assert.ok(!state.inventory.includes('Sturdy branch'));
  state.history=[];state=loadGame(JSON.stringify(state));
  const input='Which things are in my pack at present, and what place am I in?';
  const result=unchanged(state,input);
  assert.match(result.outcome,/Ash-wood spear/);assert.doesNotMatch(result.outcome,/Sturdy branch/);
  assert.match(result.outcome,/12 crowns/);assert.match(result.outcome,/The Thornwood/);assert.match(result.outcome,/posture is standing/);
  assert.deepEqual(result.event.speech.map(part=>part.text),createSourceClauses(input).map(part=>part.text));
});

test('noun-led current state and completion questions both answer without performing the mentioned reading',()=>{
  const command='Light the signal lantern; do not read the star chart.';
  let state=applyActionPlan(at('tower'),command,{version:2,mode:'attempt',clauses:{s0:'attempt',s1:'cancel'},steps:[{source:'s0',capability:'light',target:'tower.lantern'}]}).state;
  assert.equal(state.flags.towerSignal,true);assert.equal(state.flags.towerLore,false);
  state.history=[];state=loadGame(state);
  const input='Is that lantern burning now, and have I studied the star chart yet?';
  const sources=createSourceClauses(input);assert.deepEqual(sources.map(source=>source.guard),['question','question']);
  assert.equal(sources.map(source=>source.text).join(''),input);
  const result=unchanged(state,input);
  assert.match(result.outcome,/already burning/);assert.match(result.outcome,/does not establish reading the star chart/);
  assert.equal(result.state.flags.towerLore,false);
});

test('knowledge completion answers change only after real learning and retain the actual source order',()=>{
  const state=at('tower');
  const input='Have I read the brass chart? Read the star chart. Have I studied the chart yet?';
  const sources=actionContext(state,input).sourceClauses;
  const plan={version:2,mode:'attempt',clauses:{s0:'question',s1:'attempt',s2:'question'},steps:[{source:'s1',capability:'read',target:'tower.chart'}]};
  assert.equal(sources.length,3);
  const result=applyActionPlan(state,input,plan);
  assert.equal(result.executedSteps,1);assert.equal(result.state.flags.towerLore,true);
  assert.ok(result.outcome.indexOf('does not establish reading')<result.outcome.indexOf("You read the tower's star chart"));
  assert.ok(result.outcome.lastIndexOf('You have read the star chart')>result.outcome.indexOf("You read the tower's star chart"));
  let saved=loadGame(result.state);saved.history=[];saved=loadGame(saved);
  assert.match(unchanged(saved,'Have I deciphered the star chart before?').outcome,/You have read the star chart/);
  assert.match(unchanged(saved,'Have I examined the star chart?').outcome,/You have read the star chart/);
});

test('reports, promises, refusals and quoted words do not establish a completed learning event',()=>{
  const camp=at('camp');
  for(const statement of ['I tell Mara that I already read the star chart.',
    'Mara, I promise to read the star chart.','I tell Mara, "I studied the star chart."']){
    let state=act(camp,statement);assert.equal(state.flags.towerLore,false);
    state.history=[];state=loadGame(state);
    const result=unchanged(state,'Did I read the star chart?');
    assert.match(result.outcome,/does not establish reading the star chart/);
    assert.doesNotMatch(result.outcome,/You have read the star chart/);
  }
  const denied=act(at('tower'),'Do not read the star chart.');
  assert.match(unchanged(denied,'Have I studied the chart yet?').outcome,/No completed action of that kind is recorded/);
});

test('old resolved attempts without effects cannot become successful crafting history',()=>{
  const state=at('forest');
  const failed=applyAction(state,'Craft a spear');
  assert.equal(failed.state.flags.spearCrafted,false);
  const result=unchanged(failed.state,'Have I made a spear yet?');
  assert.match(result.outcome,/does not establish crafting the ash-wood spear/);
  assert.doesNotMatch(result.outcome,/establishes that you crafted/);
});

test('known movement recall uses saved journey facts without replaying travel or trusting testimony',()=>{
  for(const scene of Object.keys(paths)){
    const state=at(scene);state.history=[];
    const result=unchanged(loadGame(state),'Did I visit the '+scene+'?');
    assert.match(result.outcome,/saved journey establishes that you reached/);
  }
  const claimed=act(at('camp'),'I tell Mara that I visited the tower.');
  assert.match(unchanged(claimed,'Have I been to the tower?').outcome,/does not establish a visit/);
  assert.equal(claimed.scene,'camp');
});

test('current ownership, time and requested attributes stay distinct from other subjects',()=>{
  const state=act(at('camp'),'Eat my dried rations');
  for(const input of ['What possessions does Mara have at present?','What was in my bag earlier?',
    'Which things will I carry after I buy a sword?','What could I put in my backpack?',
    'What is the weight of my pack?','What does "where am I" mean?','What is inside her backpack?']){
    const result=unchanged(state,input);
    assert.doesNotMatch(result.outcome,/^You carry Rusty sword/,input);
    assert.doesNotMatch(result.outcome,/Your recorded posture is/,input);
  }
  const unsupported=unchanged(state,'How heavy is my backpack?');
  assert.match(unsupported.outcome,/cannot identify the recorded detail/);
  assert.doesNotMatch(unsupported.outcome,/Mara tends|pot of stew/);
  const lore=unchanged(state,'Who built the keep?');
  assert.match(lore.outcome,/history.*not established/);
  assert.doesNotMatch(lore.outcome,/cannot identify the recorded detail/);
  const completion=unchanged(state,'Did I invent a new language?');
  assert.match(completion.outcome,/cannot identify a supported completion check/);
  assert.doesNotMatch(completion.outcome,/No completed action of that kind is recorded/);
});

test('question splitting keeps quoted, conditional and refused contents protected',()=>{
  for(const input of ['I say "Is that lantern burning, and have I read the chart?"',
    'If the lantern is burning, and I read the chart, then return to camp.',
    'Do not ask whether the lantern is burning, and have I read the chart?']){
    const parts=createSourceClauses(input);
    assert.equal(parts.length,1,input);
    assert.equal(parts.map(part=>part.text).join(''),input);
  }
  for(const input of ['Is the lantern burning, and where am I?',
    'Where am I, and is the lantern burning?',
    'What am I carrying, and have I read the chart?']){
    const parts=createSourceClauses(input);
    assert.equal(parts.length,2,input);assert.deepEqual(parts.map(part=>part.guard),['question','question'],input);
  }
});

test('a question cannot authorize an injected reading step or silently omit an independent question',()=>{
  const state=at('tower'),input='Is the lantern burning, and have I read the chart?';
  const injected={version:2,mode:'attempt',clauses:{s0:'question',s1:'attempt'},steps:[{source:'s1',capability:'read',target:'tower.chart'}]};
  const refused=applyActionPlan(state,input,injected);
  assert.equal(refused.executedSteps||0,0);assert.deepEqual(materialSnapshot(refused.state),materialSnapshot(state));
  assert.equal(readOnlyQuestionIntent('Which items are inside my pack at the present time?').kind,'inventory');
  assert.equal(readOnlyQuestionIntent('What is my present location?').kind,'location');
  assert.equal(readOnlyQuestionIntent('If I sold my sword, what would I carry?'),null);
});

test('payment completion preserves the named amount and resolves the real person without paying again',()=>{
  const state=act(at('bridge'),'Pay the ogre three crowns');
  for(const input of ['Did I pay the ogre three crowns?','Have I paid him 3 coins?']){
    const result=unchanged(state,input);
    assert.match(result.outcome,/establishes that you paid the bridge toll/);
    assert.equal(result.state.gold,9);
  }
  const wrongAmount=unchanged(state,'Did I pay Gorren 100 crowns?');
  assert.match(wrongAmount.outcome,/recorded bridge toll payment was three crowns/);
  assert.match(wrongAmount.outcome,/does not establish a payment of 100 crowns/);
  assert.doesNotMatch(wrongAmount.outcome,/you paid.*100 crowns/i);
});
