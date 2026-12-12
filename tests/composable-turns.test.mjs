import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newGame, applyAction, applyActionPlan, actionContext, loadGame, memoryFor,
  needsActionInterpretation, SCENES
} from '../game.js';
import {parseActionPlan} from '../action-plan.js';
import {materialSnapshot} from '../world-memory.js';
import {commitSave} from '../save-store.js';

// Independent behavior acceptance tests. Plans below are supplied deterministic
// fixtures, never claimed to be model output. Setup uses actual authored actions.
// The source IDs always come from the engine's exact original-text ranges.
const BASE_PATHS = {
  crossroads: [],
  sluice: ['Enter the forest','Collect a sturdy branch','Return to the road','Follow the bell','Probe the water with my branch','Enter the chapel','Probe the water with my branch','Enter the Bellrace'],
  valley: ['Follow the bell'],
  bridge: ['Approach the bridge'],
  forest: ['Enter the forest'],
  chapel: ['Follow the bell', 'Enter the chapel'],
  camp: ['Enter the forest', 'Follow the smoke'],
  tower: ['Enter the forest', 'Follow the tracks to the tower'],
  fortress: ['Approach the bridge', 'Pay the ogre three crowns', 'Cross toward the keep'],
  vault: ['Approach the bridge', 'Pay the ogre three crowns', 'Cross toward the keep', 'Force the hatch', 'Descend to the vault']
};
function follow(actions) {
  return actions.reduce((state, input) => {
    const result = applyAction(state, input);
    assert.ok(result?.state, 'An authored setup action must resolve');
    assert.ok(loadGame(JSON.stringify(result.state)), 'Every setup state must reload');
    return result.state;
  }, newGame());
}
function at(scene) {
  const state = follow(BASE_PATHS[scene]);
  assert.equal(state.scene, scene, 'The setup must actually reach the requested scene');
  return state;
}
function keepWithCharm() {
  const state = follow([
    'Follow the bell', 'Enter the chapel', 'Take the relic',
    'Return to the valley', 'Return to the road', 'Approach the bridge',
    'Pay the ogre three crowns', 'Cross toward the keep'
  ]);
  assert.equal(state.scene, 'fortress');
  assert.ok(state.inventory.includes('Silver moon charm'));
  assert.equal(state.flags.vaultOpen, false);
  return state;
}
const clause = (text, kind, ...steps) => ({text, kind, steps});
const act = (text, capability, target) => clause(text, 'attempt', [capability, target]);
const constraint = text => clause(text, 'constraint');
const speech = (text, kind = 'statement') => clause(text, kind);
const question = text => clause(text, 'question');

function fixture(state, parts, requestedMode) {
  const raw = parts.map(part => part.text).join(' ');
  const context = actionContext(state, raw);
  let offset = 0;
  const spans = parts.map(part => {
    const span = {...part, start: offset, end: offset + part.text.length};
    offset = span.end + 1;
    return span;
  });
  const owner = span => context.sourceClauses.find(source => source.start <= span.start && source.end >= span.end);
  for (const span of spans) assert.ok(owner(span), 'An authored clause must retain one exact source range');
  const clauses = Object.fromEntries(context.sourceClauses.map(source => {
    const covered = spans.filter(span => owner(span) === source);
    assert.ok(covered.length, 'A source cannot appear without original request text');
    const meanings = covered.map(span => span.kind);
    // Constraints are engine-owned. The old baseline can represent explicit
    // prohibitions as cancel; the new guard supplies the constraint disposition.
    // No model-written rule, future target, or guessed source ID is introduced.
    const kind = meanings.includes('attempt') ? 'attempt' : meanings[0];
    return [source.id, kind === 'constraint' ? (source.guard === 'constraint' ? 'constraint' : 'cancel') : kind];
  }));
  const steps = spans.flatMap(span => span.steps.map(([capability, target]) => ({source: owner(span).id, capability, target})));
  const mode = requestedMode ?? (steps.length ? 'attempt' : parts.some(part => part.kind === 'promise') ? 'promise' : parts[0].kind);
  return {raw, context, plan: {version: 2, mode, clauses, steps}};
}
function execute(state, parts, mode) {
  const f = fixture(state, parts, mode);
  const before = JSON.stringify(state);
  const result = applyActionPlan(state, f.raw, f.plan, {interpretationSource: 'independent composable-turn acceptance fixture'});
  assert.equal(JSON.stringify(state), before, 'A simulated proposal must not mutate the live input state');
  assert.ok(loadGame(JSON.stringify(result.state)), 'The complete result must be a valid save');
  return {...f, result};
}
function oneTurn(before, result, raw, {event = false} = {}) {
  assert.equal(result.state.turn, before.turn + 1);
  assert.equal(result.state.history.length, Math.min(60, before.history.length + 2));
  assert.deepEqual(result.state.history.at(-2), {role: 'player', text: raw});
  assert.equal(result.state.history.at(-1).canonical, result.outcome);
  const added = result.state.memory.events.length - before.memory.events.length;
  assert.ok(added >= 0 && added <= 1, 'Subclauses must not become separate world turns or duplicate events');
  if (event) assert.equal(added, 1, 'Actual speech or material effects need one aggregate event');
}
function unchanged(before, result) {
  assert.deepEqual(materialSnapshot(result.state), materialSnapshot(before));
  assert.deepEqual(result.state.memory, before.memory, 'An unperformed or rejected turn must not establish testimony or promises');
}
const addedNotes = (before, after, kind) => after.memory[kind].slice(before.memory[kind].length);
const noteTexts = notes => notes.map(note => note.text.trim());
function exactNotes(before, after, expected, kind = 'testimony') {
  const notes = addedNotes(before, after, kind);
  assert.deepEqual(noteTexts(notes), expected);
  assert.ok(notes.every(note => note.eventId === after.memory.events.at(-1).id));
  return notes;
}

for (const scene of Object.keys(SCENES)) {
  test(`a current-location question and a harmless look both resolve at ${scene}`, () => {
    const before = at(scene);
    const {raw, result} = execute(before, [question('Where am I?'), act('Look around.', 'observe', 'here')]);
    assert.equal(result.executedSteps, 1);
    assert.ok(result.outcome.includes(SCENES[scene].name));
    assert.ok(result.outcome.includes(actionContext(before).description), 'The requested observation must also have an answer');
    assert.deepEqual(materialSnapshot(result.state), materialSnapshot(before));
    assert.equal(addedNotes(before, result.state, 'testimony').length, 0);
    oneTurn(before, result, raw);
  });
}

test('a present promise and an independent inspection both resolve without gifting equipment or fulfilling the promise', () => {
  const before = at('camp');
  const promise = 'I promise Mara to return after visiting the tower.';
  const {raw, result} = execute(before, [speech(promise, 'promise'), act('I inspect the charts.', 'observe', 'camp.charts')]);
  assert.equal(result.executedSteps, 1);
  assert.equal(result.state.flags.focusId, 'camp.charts');
  assert.equal(result.state.flags.hunterMap, before.flags.hunterMap);
  assert.deepEqual(result.state.inventory, before.inventory);
  const notes = exactNotes(before, result.state, [promise], 'commitments');
  assert.deepEqual(notes[0].audience, ['mara']);
  assert.equal(notes[0].status, 'open');
  exactNotes(before, result.state, [promise]);
  oneTurn(before, result, raw, {event: true});
});

test('reports remain player claims while a separate owned-food action consumes only the requested item', () => {
  const before = at('camp'), report = 'I report to Mara that the chapel bell has stopped ringing.';
  const {raw, result} = execute(before, [speech(report), act('I eat my dried rations.', 'eat', 'inventory.dried_rations')]);
  assert.equal(result.executedSteps, 1);
  assert.ok(!result.state.inventory.includes('Dried rations'));
  assert.equal(result.state.flags.stewUsed, false);
  assert.equal(result.state.flags.bellHeard, before.flags.bellHeard);
  assert.equal(addedNotes(before, result.state, 'commitments').length, 0);
  const notes = exactNotes(before, result.state, [report]);
  assert.equal(notes[0].authority, 'player-statement');
  assert.deepEqual(notes[0].audience, ['mara']);
  oneTurn(before, result, raw, {event: true});
});

test('two present commitments are separate exact records in one event and survive reload without chat history', () => {
  const before = at('camp');
  const promises = ['I promise Mara to return tomorrow.', 'I promise Mara to bring the silver charm.'];
  const {raw, result} = execute(before, promises.map(text => speech(text, 'promise')));
  const notes = exactNotes(before, result.state, promises, 'commitments');
  exactNotes(before, result.state, promises);
  assert.ok(notes.every(note => note.status === 'open' && note.audience.join() === 'mara'));
  const durable = structuredClone(result.state); durable.history = [];
  const loaded = loadGame(JSON.stringify(durable));
  assert.ok(loaded);
  assert.deepEqual(noteTexts(loaded.memory.commitments), promises);
  const recall = memoryFor(loaded, 'What promises did I make?');
  for (const promise of promises) assert.ok(recall.summary.includes(promise));
  assert.deepEqual(materialSnapshot(result.state), materialSnapshot(before));
  oneTurn(before, result, raw, {event: true});
});

test('a question and a report keep both meanings even with no physical steps', () => {
  const before = at('camp'), report = 'I tell Mara that I heard the chapel bell.';
  const {raw, result} = execute(before, [question('Where am I?'), speech(report)], 'question');
  assert.ok(result.outcome.includes(SCENES.camp.name));
  assert.match(result.outcome, /report|claim|statement/i);
  exactNotes(before, result.state, [report]);
  assert.equal(addedNotes(before, result.state, 'commitments').length, 0);
  oneTurn(before, result, raw, {event: true});
});

test('same-turn recall can see a completed earlier promise but cannot see a later one', () => {
  const before = at('camp'), promise = 'I promise Mara to return tomorrow.';
  const afterPromise = execute(before, [speech(promise, 'promise'), question('What promise did I make?')]);
  exactNotes(before, afterPromise.result.state, [promise], 'commitments');
  assert.match(afterPromise.result.outcome, /Recorded open commitment:/);
  assert.ok(afterPromise.result.outcome.includes(promise));
  const beforePromise = execute(before, [question('What promise did I make?'), speech(promise, 'promise')]);
  const text = beforePromise.result.outcome;
  assert.match(text, /no recorded promise/i);
  assert.ok(text.search(/no recorded promise/i) < text.search(/hears your promise/i));
  exactNotes(before, beforePromise.result.state, [promise], 'commitments');
  oneTurn(before, afterPromise.result, afterPromise.raw, {event: true});
  oneTurn(before, beforePromise.result, beforePromise.raw, {event: true});
});

test('questions before and after payment answer the balance at their own source position', () => {
  const before = at('bridge');
  const {raw, result} = execute(before, [
    question('What do I carry?'), act('I pay Gorren three crowns.', 'pay', 'bridge.ogre'), question('What do I carry?')
  ]);
  const twelve = result.outcome.indexOf('12 crowns'), nine = result.outcome.indexOf('9 crowns');
  assert.ok(twelve >= 0 && nine > twelve, 'The two answers must bracket the actual payment');
  assert.equal(result.state.gold, 9);
  assert.equal(result.state.flags.ogre, 'paid');
  assert.equal(result.executedSteps, 1);
  oneTurn(before, result, raw, {event: true});
});

test('speech resolves against audience presence after movement, not just the initial scene', () => {
  const before = at('forest'), promise = 'I promise Mara to return tomorrow.';
  const arrived = execute(before, [act('Go to the camp.', 'move', 'route.camp'), speech(promise, 'promise')]);
  assert.equal(arrived.result.state.scene, 'camp');
  assert.deepEqual(exactNotes(before, arrived.result.state, [promise], 'commitments')[0].audience, ['mara']);
  oneTurn(before, arrived.result, arrived.raw, {event: true});
  const left = execute(arrived.result.state, [act('Return to the forest.', 'move', 'route.forest'), speech('I promise Mara to bring the charm.', 'promise')]);
  assert.equal(left.result.state.scene, 'forest');
  assert.equal(addedNotes(arrived.result.state, left.result.state, 'commitments').length, 0);
  assert.match(left.result.outcome, /not present|not.*delivered|cannot hear/i);
  oneTurn(arrived.result.state, left.result, left.raw, {event: true});
});

test('a named absent listener is not replaced by a present character mentioned in the promise', () => {
  for (const [scene, promise] of [
    ['bridge', 'I promise Mara I will tell her about Gorren.'],
    ['camp', 'I promise Gorren I will tell him about Mara.']
  ]) {
    const before = at(scene);
    const {raw, result} = execute(before, [speech(promise, 'promise'), act('Look around.', 'observe', 'here')]);
    assert.equal(result.executedSteps, 0, 'An undelivered first clause stops the ordered request');
    assert.equal(addedNotes(before, result.state, 'commitments').length, 0);
    assert.equal(addedNotes(before, result.state, 'testimony').length, 0);
    assert.match(result.outcome, /not present|not.*delivered|cannot hear/i);
    unchanged(before, result);
    oneTurn(before, result, raw);
  }
});

test('questions to an absent character do not get answered by a present topic character', () => {
  const before = at('camp');
  const input = 'I ask Gorren whether Mara has a map.';
  for (const result of [applyAction(before, input), execute(before, [question(input), act('Look around.', 'observe', 'here')]).result]) {
    assert.equal(result.executedSteps || 0, 0);
    assert.match(result.outcome, /not present|not.*delivered|cannot hear/i);
    assert.doesNotMatch(result.outcome, /Mara has a charcoal map/);
    unchanged(before, result);
  }
});

test('a quoted actor name in unaddressed speech does not become its listener', () => {
  const before = at('bridge');
  const report = 'I say, "Mara warned me about the tower."';
  const {raw, result} = execute(before, [speech(report), act('Look around.', 'observe', 'here')]);
  assert.equal(result.executedSteps, 1);
  const notes = exactNotes(before, result.state, [report]);
  assert.deepEqual(notes[0].audience, ['ogre']);
  assert.equal(result.state.flags.towerLore, false);
  oneTurn(before, result, raw, {event: true});
});

test('a sentence connector after quoted speech preserves both direct actions and speech', () => {
  const before = at('camp'), input = 'I say, "The road is clear." Then inspect the campfire.';
  const result = applyAction(before, input);
  assert.equal(needsActionInterpretation(result, {pcConnected: true}), false);
  assert.equal(result.executedSteps, 1);
  assert.equal(result.state.flags.focusId, 'camp.fire');
  const notes = exactNotes(before, result.state, ['I say, "The road is clear."']);
  assert.deepEqual(notes[0].audience, ['mara']);
  oneTurn(before, result, input, {event: true});
});

test('a failed physical attempt retains earlier speech and inspection but stops all later speech and payment', () => {
  const before = at('bridge'), first = 'I promise Gorren to return tomorrow.', later = 'I promise Gorren to bring a story.';
  assert.ok(!before.inventory.some(item => /bow|arrow/i.test(item)), 'The missing-bow failure must be real');
  const {raw, result} = execute(before, [
    speech(first, 'promise'), act('I inspect the hoist.', 'observe', 'bridge.hoist'),
    act('I shoot the chain.', 'shoot', 'bridge.chain'), speech(later, 'promise'),
    act('I pay Gorren three crowns.', 'pay', 'bridge.ogre')
  ]);
  assert.equal(result.state.flags.bridgeInspected, true);
  assert.equal(result.state.flags.bridgeSlab, 'suspended');
  assert.equal(result.state.flags.ogre, 'guarding');
  assert.equal(result.state.gold, before.gold);
  assert.equal(result.state.hp, before.hp);
  assert.deepEqual(result.state.inventory, before.inventory);
  const completed = result.steps.filter(step => step.succeeded);
  assert.deepEqual(completed.map(step => step.capability), ['observe']);
  assert.ok(result.steps.some(step => step.capability === 'shoot' && !step.succeeded));
  assert.ok(!result.steps.some(step => step.capability === 'pay'));
  assert.match(result.outcome, /bow|arrow/i);
  exactNotes(before, result.state, [first], 'commitments');
  exactNotes(before, result.state, [first]);
  oneTurn(before, result, raw, {event: true});
});

test('an initial failed physical attempt cannot create a later promise', () => {
  const before = at('bridge');
  const {raw, result} = execute(before, [act('Shoot the chain.', 'shoot', 'bridge.chain'), speech('I promise Gorren a story.', 'promise')]);
  assert.equal(addedNotes(before, result.state, 'commitments').length, 0);
  assert.equal(addedNotes(before, result.state, 'testimony').length, 0);
  assert.deepEqual(materialSnapshot(result.state), materialSnapshot(before));
  assert.match(result.outcome, /bow|arrow/i);
  oneTurn(before, result, raw);
});

test('invalid or incomplete source accounting rejects the entire proposal before speech or material effects', () => {
  const before = at('bridge');
  const f = fixture(before, [speech('I promise Gorren a story.', 'promise'), act('Inspect the hoist.', 'observe', 'bridge.hoist')]);
  const invalid = [
    {...f.plan, steps: []},
    {...f.plan, clauses: {[f.context.sourceClauses[0].id]: 'promise'}},
    {...f.plan, steps: [{...f.plan.steps[0], source: f.context.sourceClauses[0].id}]},
    {...f.plan, steps: [{...f.plan.steps[0], target: 'invented.unavailable'}]}
  ];
  for (const plan of invalid) {
    assert.equal(parseActionPlan(JSON.stringify(plan), {context: f.context}), null);
    const result = applyActionPlan(before, f.raw, plan);
    unchanged(before, result);
    assert.equal(result.executedSteps, 0);
  }
});

test('clear constraints do not suppress compatible actions or invent extra rest, movement or purchases', () => {
  const before = keepWithCharm();
  for (const parts of [
    [constraint('Stay in this room for this turn.'), act('Open the hatch.', 'open', 'fortress.hatch')],
    [act('Open the hatch while staying in this room.', 'open', 'fortress.hatch')]
  ]) {
    const {raw, result} = execute(before, parts);
    assert.equal(result.executedSteps, 1);
    assert.equal(result.state.flags.vaultOpen, true);
    assert.equal(result.state.scene, 'fortress');
    assert.equal(result.state.hp, before.hp);
    assert.equal(result.state.gold, before.gold);
    assert.deepEqual(result.state.inventory, before.inventory);
    assert.deepEqual(result.steps.map(step => step.capability), ['open']);
    oneTurn(before, result, raw, {event: true});
  }
});

test('a whole-turn no-travel constraint conflicts before opening or moving, regardless of placement', () => {
  const before = keepWithCharm();
  for (const parts of [
    [constraint('Do not leave this room during this turn.'), act('Open the hatch.', 'open', 'fortress.hatch'), act('Descend the stairs.', 'move', 'route.vault')],
    [act('Open the hatch.', 'open', 'fortress.hatch'), act('Descend the stairs.', 'move', 'route.vault'), constraint('For this whole turn, do not leave this room.')]
  ]) {
    const {result} = execute(before, parts);
    unchanged(before, result);
    assert.equal(result.executedSteps, 0);
    assert.match(result.outcome, /constraint|conflict|stay|remain|leave|travel/i);
  }
});

test('a spending cap is enforced across sources before any promise or payment, and allows the exact affordable toll', () => {
  const before = at('bridge'), promise = 'I promise Gorren to return tomorrow.';
  for (const cap of [2, 3]) {
    const words = cap === 2 ? 'two' : 'three';
    const {raw, result} = execute(before, [
      constraint(`Do not spend more than ${words} crowns during this turn.`),
      speech(promise, 'promise'), act('Pay Gorren three crowns.', 'pay', 'bridge.ogre')
    ]);
    if (cap === 2) {
      unchanged(before, result);
      assert.equal(result.executedSteps, 0);
      assert.match(result.outcome, /crowns|budget|spend|constraint/i);
    } else {
      assert.equal(result.state.gold, before.gold - 3);
      assert.equal(result.state.flags.ogre, 'paid');
      exactNotes(before, result.state, [promise], 'commitments');
      oneTurn(before, result, raw, {event: true});
    }
  }
});

test('untouched means no physical change: looking at that object and reading a different one remain possible', () => {
  const before = at('tower');
  const {raw, result} = execute(before, [
    constraint('Leave the lantern untouched during this turn.'),
    act('Inspect the lantern.', 'observe', 'tower.lantern'), act('Read the star chart.', 'read', 'tower.chart')
  ]);
  assert.equal(result.executedSteps, 2);
  assert.notEqual(result.state.flags.towerSignal, true);
  assert.equal(result.state.flags.towerLore, true);
  assert.equal(result.state.flags.alignmentLearned, before.flags.alignmentLearned, 'The tower chart records towerLore; the vault inscriptions have their own discovery flag');
  assert.deepEqual(result.state.inventory, before.inventory);
  oneTurn(before, result, raw, {event: true});
});

test('a global untouched-object constraint blocks manipulation before an earlier otherwise-valid discovery', () => {
  const before = at('tower');
  const {result} = execute(before, [
    constraint('Leave the lantern untouched during this turn.'),
    act('Read the star chart.', 'read', 'tower.chart'), act('Light the lantern.', 'light', 'tower.lantern')
  ]);
  unchanged(before, result);
  assert.equal(result.executedSteps, 0);
});

test('remaining behind cover permits listening without identifying unseen noise, but contradicts standing up', () => {
  const before = applyAction(newGame(), 'Quickly hide').state;
  assert.equal(before.flags.posture, 'crouched'); assert.equal(before.flags.coverId, 'crossroads.cover');
  const listen = execute(before, [constraint('Do not leave cover during this turn.'), act('Listen toward the sound.', 'listen', 'crossroads.noise')]);
  assert.equal(listen.result.executedSteps, 1);
  assert.equal(listen.result.state.flags.coverId, before.flags.coverId);
  assert.equal(listen.result.state.flags.posture, before.flags.posture);
  assert.equal(listen.result.state.flags.noiseInvestigated, false);
  assert.match(listen.result.outcome, /unseen|not.*what|not.*identified|unknown/i);
  const stand = execute(before, [constraint('Do not leave cover during this turn.'), act('Stand up.', 'stand', 'self')]);
  unchanged(before, stand.result);
  assert.equal(stand.result.executedSteps, 0);
  const direct = applyAction(before, stand.raw);
  unchanged(before, direct);
});

test('a hypothetical ending question remains informational while an independent inscription reading succeeds', () => {
  const before = at('vault');
  const {raw, result} = execute(before, [question('What would happen if I claimed the beacon?'), act('Read the inscriptions.', 'read', 'vault.inscriptions')]);
  assert.equal(result.state.flags.ending, null);
  assert.equal(result.executedSteps, 1);
  assert.match(result.outcome, /fate|decis|cannot reverse/i);
  assert.match(result.outcome, /align|moon|ring/i);
  oneTurn(before, result, raw);
});

test('the direct entry path handles known mixed speech and perception without dropping a clause', () => {
  const before = at('camp'), promise = 'I promise Mara to return tomorrow.';
  const raw = promise + ' I inspect the campfire.';
  const result = applyAction(before, raw);
  assert.equal(result.state.flags.focusId, 'camp.fire');
  exactNotes(before, result.state, [promise], 'commitments');
  assert.equal(needsActionInterpretation(result, {pcConnected: true}), false);
  oneTurn(before, result, raw, {event: true});
});

test('an unfamiliar physical clause delegates the entire mixed input without partially committing speech', () => {
  const before = at('camp');
  const raw = 'I promise Mara to return tomorrow. I test whether the pot is too heavy for me to lift.';
  const result = applyAction(before, raw);
  unchanged(before, result);
  assert.equal(needsActionInterpretation(result, {pcConnected: true}), true);
});

test('validated previews are isolated; one commit, reload and undo retain or remove the whole composite turn', () => {
  const before = at('bridge'), promise = 'I promise Gorren to return tomorrow.';
  const f = fixture(before, [speech(promise, 'promise'), act('Pay Gorren three crowns.', 'pay', 'bridge.ogre')]);
  const values = new Map([['save', JSON.stringify(before)]]);
  const storage = {getItem: key => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key)};
  const initial = JSON.stringify(before);
  const preview = applyActionPlan(before, f.raw, f.plan);
  assert.equal(JSON.stringify(before), initial);
  assert.equal(values.get('save'), initial, 'Validating the preview has not committed the staged promise');
  assert.equal(values.has('undo'), false);
  const confirmed = applyAction(before, f.raw, {plan: f.plan});
  assert.equal(confirmed.state.gold, 9);
  exactNotes(before, confirmed.state, [promise], 'commitments');
  assert.deepEqual(confirmed.state, preview.state, 'The validated plan resolves the same request against the unchanged live state');
  assert.deepEqual(commitSave(storage, confirmed.state, {key: 'save', undoKey: 'undo', previous: before}), {ok: true, undoSaved: true});
  const loaded = loadGame(values.get('save'));
  assert.ok(loaded); assert.equal(loaded.gold, 9);
  exactNotes(before, loaded, [promise], 'commitments');
  oneTurn(before, confirmed, f.raw, {event: true});
  const backup = loadGame(values.get('undo'));
  assert.deepEqual(backup, before);
  assert.equal(commitSave(storage, backup, {key: 'save', undoKey: 'undo'}).ok, true);
  storage.removeItem('undo');
  assert.deepEqual(loadGame(values.get('save')), before, 'Undo removes both the payment and the exact commitment');
});
