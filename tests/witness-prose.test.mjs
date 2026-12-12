import assert from 'node:assert/strict';
import test from 'node:test';
import {newGame,applyAction,loadGame} from '../game.js';
import {readOnlyQuestionFacts} from '../read-only-question-facts.js';
import {factsFor,resolveSensoryEvidence} from '../sensory-evidence.js';
import {verifiedPassage,witnessTask,inspectWitness} from '../witness-prose.js';
import {getSceneAffordances} from '../world-affordances.js';
function travel(...actions){
  return actions.reduce((s,x)=>loadGame(JSON.stringify(applyAction(s,x).state)),newGame());
}
const response=passage=>({text:JSON.stringify({passage}),finishReason:'stop'});
const route=['Go left'];
const details=s=>readOnlyQuestionFacts(s,'What did I see here?').filter(x=>x.id.startsWith('witness.'));
const phrase='Beneath the bridge, the water thunders as a fine hiss of spray climbs along the stonework.';

test('sensory turns offer a complete two-fact description with no hidden history, scene data or instructions',()=>{
  const scenes=[
    [[], 'I sniff the air.'],[['Wait to see if anything comes out'],'Search the ground for prints'],
    [['Enter the forest'],'I look for footprints'],[['Enter the forest'],'I sniff the smoke.'],
    [route,'Watch the current'],[[...route,'Enter the chapel'],'Listen to the water.'],
    [['Approach the bridge'],'Listen to the river'],[['Enter forest','Follow the smoke'],'I smell the stew.'],
    [['Enter forest','Go to camp','Eat the stew'],'I smell the air.']
  ];
  const unique=new Set();
  for(const [setup,action] of scenes){
    const s=travel(...setup),r=applyAction(s,action);
    const task=witnessTask(r);
    assert.ok(task,action);
    unique.add(task.canonical);
    assert.ok(!task.messages.at(-1).content.includes(action));
    assert.doesNotMatch(JSON.stringify(task.messages),/secret|sluice|password|Bellrace|player_request/i);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.equal(r.state.gold,s.gold);
    assert.equal(r.state.flags.sawUndertow,s.flags.sawUndertow);
    const clauses=factsFor(r.outcome).map(groups=>groups.map(g=>g.at(-1)).join(' '));
    const passage=clauses[1][0].toUpperCase()+clauses[1].slice(1)+' and '+clauses[0]+'.';
    assert.equal(inspectWitness(response(passage),task).text,passage);
    const saved=loadGame(JSON.stringify(r.state));
    assert.equal(saved.memory.events.at(-1).outcome,task.canonical);
    assert.equal(witnessTask(applyAction(saved,action)),null,'avoid a duplicate model call');
  }
  assert.equal(unique.size,9);
});

test('a draft can move a location or reorder facts but cannot drop, duplicate, reverse or add an event',()=>{
  const r=applyAction(travel('Approach the bridge'),'Listen to the river');
  const task=witnessTask(r);
  assert.equal(inspectWitness(response(phrase),task).contribution,'passage');
  for(const passage of [r.outcome,phrase.replace('Beneath','Above'),phrase.replace('thunders','does not thunder'),
    'The river roars below the bridge.', 'The water thunders beneath the bridge and the river roars below the bridge.',
    'Below the bridge the hiss of spray roars and water rises along the stones.',
    phrase+' A gate opens.',phrase+' You win a crown.',phrase.replace('stonework','hidden stair'),phrase+'\n',phrase.toLowerCase()]){
    assert.equal(verifiedPassage(r.outcome,passage),false,passage);
    assert.equal(inspectWitness(response(passage),task).text,undefined);
  }
  for(const reply of [{...response(phrase),finishReason:'length'},
    {finishReason:'stop',text:'{"passage":"A gate opens.","passage":"'+phrase+'"}'},
    {finishReason:'stop',text:JSON.stringify({passage:phrase,action:'claim'})}])
    assert.ok(!inspectWitness(reply,task).text);
  assert.equal(verifiedPassage('The player wins.',phrase),false);
});

test('current observation is an action, while a smell question leaves the ledger and focus alone',()=>{
  const s=travel(...route);
  assert.deepEqual(details(s),[]);
  const r=applyAction(s,'Watch which way the water flows');
  assert.match(r.outcome,/chapel/);
  assert.ok(!r.state.flags.sawUndertow&&!r.state.flags.reedsInspected);
  const draft='The reeds bend toward the chapel while thin lines of foam drift toward the chapel.';
  assert.equal(verifiedPassage(r.outcome,draft),true);
  r.state.history.at(-1).text=draft;
  const after=loadGame(JSON.stringify(r.state));
  assert.equal(after.history.at(-1).text,draft);
  assert.equal(after.history.at(-1).canonical,r.outcome);
  assert.deepEqual(details(after).map(x=>x.text),[r.outcome]);
  after.history.at(-1).text='A hidden stair opens.';
  assert.deepEqual(details(after).map(x=>x.text),[r.outcome]);
  const road=newGame(),reply=applyAction(road,'What do I smell?');
  assert.equal(witnessTask(reply),null);
  assert.deepEqual(reply.state.flags,road.flags);
  assert.deepEqual(reply.state.memory,road.memory);
  assert.deepEqual(details(reply.state),[]);
});

test('hearing, preconditions and pronouns stay separate, even with no display history',()=>{
  const before=newGame();
  const sense=(s,raw)=>resolveSensoryEvidence(s,raw,getSceneAffordances(s).entities);
  assert.equal(sense(before,'Look for hoofprints'),null);
  assert.equal(sense(before,'I sniff the air and go left'),null);
  assert.equal(sense(before,'If I see a deer, sniff the air'),null);
  const s=travel('Enter forest','I check for prints.');
  s.history=[];
  const answer=applyAction(s,'How old are they?');
  assert.match(answer.outcome,/look recent/i);
  assert.deepEqual(answer.state.memory,s.memory);
  const away=applyAction(s,'Follow the smoke').state;
  assert.deepEqual(details(away),[]);
  assert.equal(sense(away,'How fresh are they?'),null);
  const camp=applyAction(away,'I smell the stew').state;
  const empty=applyAction(camp,'Eat the stew').state;
  assert.ok(!details(empty).some(x=>x.id==='witness.supper'));
  assert.equal(sense(empty,'smell the stew'),null);
});
