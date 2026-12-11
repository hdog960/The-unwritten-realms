import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame, applyAction, applyActionPlan, actionContext, actionPlanNeedsConfirmation, loadGame, needsActionInterpretation} from '../game.js';
import {parseActionPlan} from '../action-plan.js';
import {materialSnapshot} from '../world-memory.js';

const follow = commands => commands.reduce((state, input) => applyAction(state, input).state, newGame());
const camp = () => follow(['Enter the forest', 'Follow the smoke']);
const bridge = () => follow(['Approach the bridge']);

function orderedPlan(state, input, operation) {
  const context = actionContext(state, input);
  const source = context.sourceClauses.find(part => part.guard !== 'question');
  assert.ok(source, 'The physical instruction has its own source');
  const plan = {version: 2, mode: 'attempt',
    clauses: Object.fromEntries(context.sourceClauses.map(part => [part.id, part === source ? 'attempt' : 'question'])),
    steps: [{source: source.id, ...operation}]};
  assert.deepEqual(parseActionPlan(JSON.stringify(plan), {context}), plan);
  return plan;
}

test('current player money questions use the canonical balance across scenes and ordinary quantity forms', () => {
  const questions = [
    'How much money am I holding?', 'How much money is left?',
    'How many crowns do I have?', 'How much gold am I carrying?',
    'How many coins have I got?', 'How much money do I still have?',
    'What is my balance?', "What's my current coin balance?",
    'What are my remaining funds?', 'How much gold remains?',
    'How many crowns are left in my purse?', 'How much money is in my pack?',
    'How much gold do I have left?', 'What money do I have on me?'
  ];
  for (const state of [newGame(), camp(), bridge()]) {
    for (const input of questions) {
      const before = JSON.stringify(state);
      const result = applyAction(state, input);
      assert.match(result.outcome, /You (?:have|carry|currently carry) 12 crowns\b/, input);
      assert.equal(needsActionInterpretation(result, {pcConnected: true}), false, input);
      assert.deepEqual(materialSnapshot(result.state), materialSnapshot(state), input);
      assert.equal(result.state.turn, state.turn + 1, input);
      assert.equal(result.state.history.at(-2).text, input, input);
      assert.equal(JSON.stringify(state), before, 'A question cannot mutate its input save');
    }
  }
});

test('the observed money/rations/money request answers both questions without inventing a cost', () => {
  const state = camp();
  const input = 'How much money am I holding? Consume my dried rations. How much money is left?';
  const plan = orderedPlan(state, input, {capability: 'eat', target: 'inventory.dried_rations'});
  const result = applyActionPlan(state, input, plan);
  assert.equal(actionPlanNeedsConfirmation(state, plan), true);
  assert.equal(result.planRejected, undefined);
  assert.equal(result.executedSteps, 1);
  assert.equal(result.outcome.match(/12 crowns\b/g)?.length, 2);
  const first = result.outcome.indexOf('12 crowns');
  const consumption = result.outcome.indexOf('You eat your dried rations');
  const last = result.outcome.lastIndexOf('12 crowns');
  assert.ok(first < consumption && consumption < last);
  assert.equal(result.state.gold, 12);
  assert.deepEqual(result.state.inventory, ['Rusty sword', 'Travel cloak']);
  assert.equal(result.state.flags.stewUsed, false);
  assert.equal(result.state.turn, state.turn + 1);
  assert.equal(result.state.history.at(-2).text, input);
  assert.deepEqual(loadGame(JSON.stringify(result.state)).inventory, result.state.inventory);
});

test('money questions in a payment turn read the actual state before and after the payment', () => {
  const state = bridge();
  const input = 'How much money do I have? Pay Gorren three crowns. What is my remaining balance?';
  const plan = orderedPlan(state, input, {capability: 'pay', target: 'bridge.ogre'});
  const result = applyActionPlan(state, input, plan);
  assert.equal(actionPlanNeedsConfirmation(state, plan), true);
  assert.equal(result.state.gold, 9);
  assert.equal(result.executedSteps, 1);
  assert.ok(result.outcome.indexOf('12 crowns') < result.outcome.indexOf('You toss three crowns'));
  assert.ok(result.outcome.indexOf('You toss three crowns') < result.outcome.lastIndexOf('9 crowns'));
  assert.equal(result.state.turn, state.turn + 1);
  assert.equal(result.state.memory.events.length, state.memory.events.length + 1);
  assert.equal(state.gold, 12);
});

test('resource answers read gained and spent balances after save/reload with display history removed', () => {
  for (const [commands, expected] of [
    [['Follow the bell', 'Search the reeds'], 15],
    [['Approach the bridge', 'Pay the ogre three crowns'], 9]
  ]) {
    const earned = follow(commands);
    assert.equal(earned.gold, expected, 'Setup must actually change the balance');
    const reloaded = loadGame(JSON.stringify(earned));
    reloaded.history = [];
    const result = applyAction(reloaded, 'How much money is left?');
    assert.match(result.outcome, new RegExp('\\b' + expected + ' crowns\\b'));
    assert.equal(result.state.gold, expected);
    assert.deepEqual(result.state.memory, reloaded.memory);
  }
});

test('other people, prices, hypothetical balances and earlier balances are not rewritten as current player balance requests', () => {
  const state = camp();
  for (const input of [
    'How much money does Mara have?', 'How much money does Mara carry?', 'What is her coin balance?',
    'How much gold is in Mara\'s purse?', 'How much money did I have yesterday?',
    'How much money was I carrying before I paid?',
    'How much money will I have after I pay the toll?', 'How much money would I have if I sold my sword?',
    'How much money do I owe Gorren?', 'What is my gold worth?',
    'How much money do I need for the toll?'
  ]) {
    const result = applyAction(state, input);
    assert.doesNotMatch(result.outcome, /^You (?:have|carry|currently carry) .*12 crowns\b/, input);
    assert.doesNotMatch(result.outcome, /Rusty sword.*Travel cloak.*Dried rations/, input);
    assert.deepEqual(materialSnapshot(result.state), materialSnapshot(state), input);
    assert.equal(result.executedSteps || 0, 0, input);
  }
});

test('current money answers do not replace established inventory, health or toll answers', () => {
  const state = bridge();
  assert.match(applyAction(state, 'What do I carry?').outcome, /Rusty sword.*Travel cloak.*Dried rations.*12 crowns/);
  assert.match(applyAction(state, 'What is my health?').outcome, /30 out of 30/);
  assert.match(applyAction(state, 'How much is the toll?').outcome, /three crowns or a good story/i);
});
