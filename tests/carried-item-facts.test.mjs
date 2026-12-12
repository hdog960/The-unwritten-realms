import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {getSceneAffordances,inventoryTargetId} from '../world-affordances.js';
import {readOnlyQuestionFacts} from '../read-only-question-facts.js';

test('examining carried equipment supplies its authored details without adding mechanical effects',()=>{
  const before=newGame(),result=applyAction(before,'Examine my sword');
  assert.match(result.outcome,/rust.*blade/i);
  assert.equal(result.state.flags.focusId,'inventory.rusty_sword');
  for(const key of ['inventory','hp','gold','scene'])assert.deepEqual(result.state[key],before[key]);
  const restored=loadGame(JSON.stringify(result.state));
  assert.equal(restored.history.at(-1).canonical,result.outcome);
});

test('unknown legacy possessions keep their names without acquiring invented text or uses',()=>{
  const before=newGame();before.scene='tower';before.inventory.push('Uncatalogued letter');
  const item=getSceneAffordances(before).entities.find(item=>item.id===inventoryTargetId('Uncatalogued letter'));
  assert.equal(item.reading,undefined);
  assert.equal(item.capabilities.includes('read'),false);
  const observed=applyAction(before,'Examine my uncatalogued letter');
  assert.match(observed.outcome,/You carry Uncatalogued letter/);
  const read=applyAction(observed.state,'Read my uncatalogued letter');
  assert.equal(read.executedSteps,0);
  assert.equal(read.state.flags.towerLore,before.flags.towerLore);
  assert.equal(read.state.flags.alignmentLearned,before.flags.alignmentLearned);
  assert.doesNotMatch(read.outcome,/moonlight opens|silver ring/i);
});

test('read-only object answers use current carried details and never recreate missing possessions',()=>{
  const before=newGame();before.inventory.push('Charcoal star map');before.flags.hunterMap=true;
  const facts=readOnlyQuestionFacts(before,'Describe the things I have with me.');
  const map=facts.find(fact=>fact.id==='public.inventory.charcoal_star_map');
  assert.match(map.text,/Ashen Keep.*Sunken Chapel.*Starwatch Tower/);
  assert.doesNotMatch(map.text,/three rings must|silver ring|moonlight opens/i);
  before.inventory=before.inventory.filter(item=>item!=='Charcoal star map');
  assert.equal(readOnlyQuestionFacts(before,'Describe my map.').some(fact=>fact.id==='public.inventory.charcoal_star_map'),false);
  assert.equal(getSceneAffordances(before).capabilities.some(capability=>capability.targetIds.includes('inventory.charcoal_star_map')),false);
});
