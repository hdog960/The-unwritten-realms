// Known development journeys through the deterministic game. No model or supplied plans.
import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction, loadGame, newGame, prompts, questStatus} from '../game.js';
import {materialSnapshot} from '../world-memory.js';
import {relationship} from '../campaign.js';

function journey() {
  let state = newGame();

  function turn(input, scene, prose) {
    const before = JSON.stringify(state);
    const result = applyAction(state, input);
    const label = `Turn ${state.turn + 1} in ${state.scene}: ${input} → ${result.outcome}`;
    assert.equal(JSON.stringify(state), before, label);
    assert.equal(result.freeform, false, label);
    assert.ok(!result.planRejected, label);
    assert.equal(result.state.turn, state.turn + 1, label);
    assert.equal(result.state.scene, scene, label);
    assert.match(result.outcome, prose, label);

    // The next action must work from the actual serialized predecessor, including
    // after the opening turns have dropped out of the rolling transcript.
    state = loadGame(JSON.stringify(result.state));
    assert.deepEqual(state, result.state, label);
    assert.deepEqual(state.history.at(-2), {role: 'player', text: input}, label);
    assert.deepEqual(state.history.at(-1), {
      role: 'narrator', text: result.outcome, canonical: result.outcome
    }, label);
    return state;
  }

  function unchanged(input, prose) {
    const before = state;
    turn(input, before.scene, prose);
    assert.deepEqual(materialSnapshot(state), materialSnapshot(before), input);
    assert.deepEqual(state.memory.commitments, before.memory.commitments, input);
  }

  function finish(ending, gold, hp) {
    assert.ok(state.turn >= 30);
    assert.equal(state.history.length, 60);
    assert.equal(state.flags.ending, ending);
    assert.match(questStatus(state), new RegExp('Completed:.*' + ending));
    assert.ok(state.journal.some(entry => entry.includes(ending)));
    assert.equal(state.gold, gold);
    assert.equal(state.hp, hp);
  }

  return {turn, unchanged, finish, get state() { return state; }};
}

function checkFulfillment(state, goal, action) {
  const [note] = state.memory.commitments;
  assert.equal(note.status, 'fulfilled');
  const events = state.memory.events.filter(event => event.settlements?.length);
  assert.equal(events.length, 1);
  assert.equal(events[0].action, action);
  assert.deepEqual(events[0].settlements, [
    {eventId: note.eventId, source: note.source ?? null, goal, status: 'fulfilled'}
  ]);
}

test('a promised light earns Mara’s mark, free passage and a restored beacon', () => {
  const game = journey();
  const {turn, unchanged, finish} = game;
  turn('Investigate the noise', 'crossroads', /deer/i);
  turn('Listen to the bell', 'crossroads', /three times/i);
  turn('Enter the forest', 'forest', /smoke/i);
  turn('Follow the smoke', 'camp', /Mara/);
  const firstMeeting = turn('Talk to Mara', 'camp', /promise.*light the lantern/i);
  assert.ok(firstMeeting.inventory.includes('Charcoal star map'));
  const promise = 'I promise Mara to light the signal lantern';
  const pledge = turn(promise, 'camp', /promise.*open/i);
  assert.equal(relationship(pledge, 'mara'), 'watching the tower');
  assert.equal(pledge.memory.commitments[0].status, 'open');
  unchanged('I tell Mara that I lit the lantern', /still dark/i);
  unchanged('Show Mara my map', /still watching/i);
  assert.ok(!game.state.flags.towerSignal);
  assert.equal(game.state.flags.maraVouched, false);

  turn('Return to the forest', 'forest', /tracks/i);
  turn('Follow the tracks to the tower', 'tower', /signal lantern/i);
  const chart = turn('Read the star chart', 'tower', /alignment/i);
  assert.equal(chart.flags.towerLore, true);
  turn('Examine the lantern', 'tower', /unlit/i);
  const light = 'Light the signal lantern';
  const lit = turn(light, 'tower', /Ashen Keep.*kept your promise/i);
  assert.equal(lit.flags.towerSignal, true);
  assert.equal(lit.flags.maraVouched, false);
  checkFulfillment(lit, 'signal', light);
  unchanged(light, /already burns/i);
  turn('Return to the forest', 'forest', /smoke/i);
  turn('Follow the smoke', 'camp', /Mara/);
  const marked = turn('Show Mara my map', 'camp', /stroke.*map.*Gorren/i);
  assert.equal(marked.flags.maraVouched, true);
  assert.equal(relationship(marked, 'mara'), 'ally');
  assert.ok(marked.journal.some(entry => /marked your map/i.test(entry)));

  turn('Return to the forest', 'forest', /Thornwood/);
  turn('Return to the road', 'crossroads', /valley/i);
  turn('Follow the bell', 'valley', /chapel/i);
  turn('Inspect the reeds', 'valley', /three old crowns/i);
  turn('Enter the chapel', 'chapel', /reliquary/i);
  turn('Examine the altar', 'chapel', /silver moon charm/i);
  const relic = turn('Take the relic', 'chapel', /bell falls silent/i);
  assert.ok(relic.inventory.includes('Silver moon charm'));
  turn('Leave the chapel', 'valley', /bell remains silent/i);
  turn('Return to the road', 'crossroads', /bridge/i);
  const bridge = turn('Approach the bridge', 'bridge', /Gorren bars/i);
  assert.ok(prompts(bridge).includes('Show Gorren my map'));
  unchanged('Cross toward the keep', /toll/i);
  const passage = turn('Show Gorren my map', 'bridge', /Mara.*waives the toll/i);
  assert.equal(passage.flags.ogre, 'waived');
  assert.equal(passage.flags.gorrenFavor, 'signal');
  assert.equal(passage.gold, 12);
  assert.equal(passage.inventory.filter(item => item === 'Charcoal star map').length, 1);
  assert.equal(relationship(passage, 'ogre'), 'ally');

  turn('Cross toward the keep', 'fortress', /throne room/i);
  turn('Search the throne', 'fortress', /locked hatch/i);
  const vault = turn('Descend to the moon vault', 'vault', /silver charm.*lock releases/i);
  assert.equal(vault.flags.vaultOpen, true);
  assert.equal(vault.flags.alignmentLearned, false);
  const restored = turn('Restore the moon beacon', 'vault', /dawn.*without blood or coin/i);
  assert.ok(restored.inventory.includes('Silver moon charm'));
  unchanged('Seal the moon beacon', /decided.*restored/i);
  turn('Return to the keep', 'fortress', /Ashen Keep/i);
  turn('Return to the bridge', 'bridge', /agreement still stands/i);
  assert.ok(!game.state.history.some(entry => entry.text === promise));
  unchanged('What did I promise Mara?', /fulfilled.*light the signal lantern/i);
  checkFulfillment(game.state, 'signal', light);
  assert.equal(game.state.visited.length, 9);
  finish('restored', 12, 30);
});

test('a return trip for wood and rope earns passage by repair, then the beacon is sealed', () => {
  const game = journey();
  const {turn, unchanged, finish} = game;
  turn('Approach the bridge', 'bridge', /Gorren bars/i);
  turn('Talk to Gorren', 'bridge', /three.*crowns/i);
  unchanged('Ask Gorren to waive the toll', /Mara.*mark/i);
  turn('Examine the chain and hoist', 'bridge', /peg is split/i);
  const lower = 'Lower the slab with the hoist';
  unchanged(lower, /landing clear/i);
  const warned = turn('Warn Gorren about the slab', 'bridge', /steps clear/i);
  assert.equal(warned.flags.ogreWarned, true);
  assert.equal(warned.flags.ogrePosition, 'clear');
  unchanged(lower, /need a control rope/i);
  unchanged('Ask Gorren to waive the toll', /mend the brake/i);
  turn('Return to the road', 'crossroads', /Hollow Road/);
  turn('Enter the forest', 'forest', /Thornwood/);
  const wood = turn('Collect a sturdy branch', 'forest', /ash branch/i);
  assert.ok(wood.inventory.includes('Sturdy branch'));
  turn('Follow the smoke', 'camp', /Mara/);
  unchanged('Ask Mara for rope', /barely know you/i);
  turn('Talk to Mara', 'camp', /copy of her map/i);
  const equipped = turn('Ask Mara for rope', 'camp', /stow the hemp rope/i);
  assert.equal(equipped.flags.ropeGiven, true);
  assert.equal(equipped.inventory.filter(item => item === 'Hemp rope').length, 1);
  unchanged('Ask Mara for rope', /only one coil/i);

  turn('Return to the forest', 'forest', /Thornwood/);
  turn('Return to the road', 'crossroads', /bridge/i);
  turn('Approach the bridge', 'bridge', /Gorren stands clear/i);
  unchanged('Show Gorren my map', /no passage/i);
  unchanged('Repair the peg', /loaded brake/i);
  assert.equal(game.state.flags.bridgeSlab, 'suspended');
  assert.equal(game.state.flags.bridgePeg, 'split');
  const lowered = turn(lower, 'bridge', /stone lowers.*Gorren stays clear/i);
  assert.equal(lowered.flags.bridgeSlab, 'lowered');
  assert.equal(lowered.flags.bridgePeg, 'released');
  const fixed = turn('Repair the peg', 'bridge', /repaired peg.*good work/i);
  assert.equal(fixed.flags.bridgePeg, 'repaired');
  assert.ok(!fixed.inventory.includes('Sturdy branch'));
  assert.equal(fixed.flags.ogre, 'guarding');
  const passage = turn('Ask Gorren to waive the toll', 'bridge', /new peg.*waives the toll/i);
  assert.equal(passage.flags.ogre, 'waived');
  assert.equal(passage.flags.gorrenFavor, 'repair');
  assert.equal(passage.flags.maraVouched, false);
  assert.equal(passage.gold, 12);

  turn('Cross toward the keep', 'fortress', /throne room/i);
  turn('Search the throne', 'fortress', /locked hatch/i);
  unchanged('Descend to the moon vault', /sealed hatch/i);
  const forced = turn('Force the hatch', 'fortress', /3 damage.*hatch opens/i);
  assert.equal(forced.hp, 27);
  assert.equal(forced.flags.vaultOpen, true);
  turn('Descend to the moon vault', 'vault', /hatch remains open/i);
  turn('Read the inscriptions', 'vault', /learn the alignment/i);
  unchanged('Restore the moon beacon', /need the silver moon charm/i);
  assert.equal(game.state.flags.ending, null);
  const sealed = turn('Seal the moon beacon', 'vault', /bell falls silent.*bargain at the bridge/i);
  assert.equal(sealed.flags.bellState, 'silent');
  turn('Return to the keep', 'fortress', /Ashen Keep/i);
  turn('Return to the bridge', 'bridge', /slab has been lowered.*agreement still stands/i);
  turn('Examine the hoist', 'bridge', /peg remains fitted/i);
  turn('Return to the road', 'crossroads', /Hollow Road/);
  turn('Enter the forest', 'forest', /Thornwood/);
  assert.ok(!prompts(game.state).includes('Collect a sturdy branch'));
  unchanged('Collect a sturdy branch', /retaining peg/i);
  assert.ok(!game.state.inventory.includes('Sturdy branch'));
  turn('Follow the smoke', 'camp', /pot of stew/i);
  turn('Eat some stew', 'camp', /recover 3 health/i);
  assert.equal(game.state.flags.stewUsed, true);
  finish('sealed', 12, 30);
});

test('the bowl pays a promised toll exactly once and claiming the beacon brings the bell back', () => {
  const game = journey();
  const {turn, unchanged, finish} = game;
  turn('Approach the bridge', 'bridge', /Gorren bars/i);
  turn('Talk to the ogre', 'bridge', /three.*crowns/i);
  const pledge = turn('I promise Gorren to pay the toll', 'bridge', /no crowns.*bars the way/i);
  assert.equal(relationship(pledge, 'ogre'), 'awaiting payment');
  assert.equal(pledge.gold, 12);
  unchanged('Cross toward the keep', /toll/i);
  turn('Return to the road', 'crossroads', /Hollow Road/);
  turn('Enter the forest', 'forest', /Thornwood/);
  turn('Collect a sturdy branch', 'forest', /ash branch/i);
  turn('Return to the road', 'crossroads', /valley/i);
  turn('Follow the bell', 'valley', /reeds/i);
  unchanged('Take two crowns', /no coins in sight/i);
  turn('Test the water with my branch', 'valley', /toward the chapel/i);
  turn('Inspect the reeds', 'valley', /three old crowns/i);
  const partial = turn('Take two crowns', 'valley', /still holds one old crown/i);
  assert.equal(partial.flags.crownsTaken, 2);
  assert.equal(partial.flags.reedsSearched, false);
  assert.equal(partial.gold, 14);
  unchanged('Take two crowns', /only one old crown remains/i);
  const empty = turn('Take the last coin', 'valley', /bowl is empty/i);
  assert.equal(empty.flags.crownsTaken, 3);
  assert.equal(empty.flags.reedsSearched, true);
  const searched = turn('Search the reeds', 'valley', /empty clay bowl/i);
  assert.equal(searched.gold, 15);
  turn('Enter the chapel', 'chapel', /silver moon charm/i);
  const current = turn('Probe the water with my branch', 'chapel', /two currents line up/i);
  assert.equal(current.flags.sawUndertow, true);
  assert.ok(current.journal.some(entry => /beneath the chapel floor/i.test(entry)));
  turn('Take the relic', 'chapel', /bell falls silent/i);
  turn('Leave the chapel', 'valley', /remains silent/i);
  turn('Return to the road', 'crossroads', /bridge/i);
  turn('Approach the bridge', 'bridge', /Gorren bars/i);
  unchanged('Talk to Gorren', /promised toll is still outstanding/i);
  const payment = 'I pay Gorren three crowns';
  const paid = turn(payment, 'bridge', /three crowns.*steps aside/i);
  assert.equal(paid.flags.ogre, 'paid');
  assert.equal(paid.flags.gorrenFavor, null);
  assert.equal(paid.gold, 12);
  checkFulfillment(paid, 'toll', payment);
  unchanged('Pay the ogre three crowns', /already paid/i);

  turn('Cross toward the keep', 'fortress', /throne room/i);
  turn('Open the hatch', 'fortress', /lock releases/i);
  turn('Descend to the moon vault', 'vault', /hatch remains open/i);
  const pool = turn('Probe the pool with my branch', 'vault', /without finding bottom/i);
  assert.equal(pool.flags.probeVault, true);
  unchanged('Restore the moon beacon', /learn the alignment/i);
  assert.equal(game.state.flags.ending, null);
  turn('Read the inscriptions', 'vault', /three rings/i);
  const claimed = turn("Claim the beacon's power", 'vault', /keep the shard.*bell/i);
  assert.equal(claimed.flags.bellState, 'tolling');
  unchanged("Claim the beacon's power again", /decided.*claimed/i);
  turn('Return to the keep', 'fortress', /Ashen Keep/i);
  turn('Search the throne', 'fortress', /open hatch/i);
  turn('Return to the bridge', 'bridge', /agreement still stands/i);
  const shown = turn('Show Gorren my shard', 'bridge', /keep the shard/i);
  assert.equal(shown.flags.gorrenSawShard, true);
  assert.equal(shown.inventory.filter(item => item === 'Dark moon shard').length, 1);
  turn('Return to the road', 'crossroads', /Hollow Road/);
  turn('Listen to the bell', 'crossroads', /three times/i);
  turn('Follow the bell', 'valley', /bell tolls/i);
  turn('Enter the chapel', 'chapel', /reliquary is empty/i);
  unchanged('What did I promise Gorren?', /fulfilled.*pay the toll/i);
  checkFulfillment(game.state, 'toll', payment);
  finish('claimed', 12, 30);
});
