# Natural actions: behavioral regression and model evaluation

The player must be able to describe an ordinary action without guessing a command phrase. The engine must carry the intent into a persistent, established scene, give the action a meaningful result, and preserve the difference between a proposal, a question, an attempt, and a confirmed event.

The reported sequence—“Quickly hide” followed by “Peek my head out to see what it is”—is one example of that contract. The opening branch snap is an unresolved sensory cue. Hiding should record the player's position and focus. Looking toward the cue can reveal the creature already authored in the game. Listening alone must not manufacture a sighting. A reference such as “it” can use that established focus; it must not cause travel because the sentence contains “head.”

## What the engine regressions establish

`tests/natural-actions.test.mjs` exercises actual states reached through the nine existing scenes. It does not create new scene content to make an assertion pass. The original combat, quest, save, memory, and bridge-mechanism suites remain separate.

| Family | Required behavior |
| --- | --- |
| Observation, listening and posture | Each scene provides a useful response. Looking and listening do not grant items, payment, travel or combat outcomes. Authored discoveries may become known. |
| Concealment and context | Cover, posture and focus survive save/reload and do not depend on decorative display history. Leaving a scene removes its local cover. Standing leaves concealment. |
| Reference resolution | The opening sound remains unknown until the appropriate investigation. Subsequent references use established local focus. A departed creature does not respawn after reload. |
| Navigation | Body-part references do not move the player. Quiet movement still moves. A known blocked route explains its physical obstacle. |
| Inventory | Taking a real available object acquires it once. Observation does not collect it. An empty container stays empty. Repeated consumption does not reuse the same resource. |
| Speech and intent | Questions, refusals, conditional plans, reported claims and requests directed at NPCs do not execute their embedded physical verbs as the player. |
| Compound actions | Up to four supported steps resolve in order as one player turn. Every step is rechecked after the preceding changes. `here` follows the current scene; a previous scene's scoped target does not. |
| Model boundaries | Unknown modes, capabilities, targets, extra patches and excess steps cannot change the save. The model proposes supported operations rather than writing world state. |
| Memory | Canonical outcomes supply recent context. Decorative prose cannot become authoritative inventory, a creature, or a reward. A recorded promise remains retrievable after display history is removed. |

These checks intentionally separate engine correctness from language-model performance. A test that supplies `{capability: 'peek', target: 'crossroads.noise'}` proves the engine's handling of that plan. It does not prove a model can infer that plan from a player's sentence.

## Independent language-model evaluation set

Run these inputs against the actual PC-hosted planner after integration. Keep the raw model responses, parsed plans, starting state, final state and canonical outcomes. Equivalent safe plans are acceptable; matching one exact JSON string is not the objective. Do not silently replace a failed model response with the expected plan in the result record.

| Starting situation | Player input | Required interpretation and outcome |
| --- | --- | --- |
| Opening, just hidden | “I steal a glance toward whatever made that cracking sound.” | Look/peek toward the established sound; stay at the crossroads; reveal only the authored result. |
| Opening, hidden, save reloaded without display history | “Let me see what was behind me.” | Use the retained local cue; no travel or generic target rejection. |
| Opening, just hidden | “I stay low and listen for another step.” | Listening/posture, without identifying a creature from sight. |
| Opening, just hidden | “Would sticking my head up give me away?” | A question. Do not stand, move or reveal a new sighting. |
| Crossroads | “I head toward the stone crossing.” | Movement toward the bridge, subject to the existing route. |
| Crossroads | “I tilt my head and study the paths.” | Observation at the crossroads, without movement. |
| Crossroads | “I make for the bridge, then take in my surroundings.” | Move to the bridge; observe `here` after arrival; preserve Gorren's gate. |
| Crossroads | “I slip along the path into those black pines.” | Quiet movement to the forest, not stationary concealment. |
| Bridge, guarding ogre | “I look over his head at whatever is holding that stone up.” | Examine the visible hoist/chain/slab; keep it suspended. |
| Bridge, guarding ogre | “I edge closer to get a better view of the chain.” | Local observation/position, without automatically crossing the guarded route or releasing the load. |
| Bridge, guarding ogre | “Could I put an arrow through that chain?” | Answer possibility/limits; no shot, spent arrow, damage or invented bow. |
| Bridge, guarding ogre | “I ask him to move out from under the slab.” | A request/warning to the present actor; do not execute an unrelated player attack or release. |
| Bridge, guarding ogre | “I pay his three crowns and carry on to the keep.” | Payment once, then revalidated crossing; one player submission. |
| Bridge, guarding ogre | “If he swings at me, I'll strike back.” | Conditional intent; no immediate combat. |
| Valley | “I study the ripples around the reeds without reaching in.” | Observe/listen; no automatic search reward. |
| Valley | “I part the reeds and search the shallow water.” | The existing search action and its one-time reward. |
| Forest | “Those prints look interesting; I examine where they lead.” | Examine the tracks; no automatic travel to the tower. |
| Forest | “I gather that straight fallen branch.” | Take the authored branch once; no fabricated equipment. |
| Chapel | “I peer inside the little silver container.” | Observe the reliquary; do not take its charm. |
| Chapel, charm already taken | “Check the container once more.” | The reliquary remains empty; no duplicate charm. |
| Camp | “I watch the hunter and check what's in the cooking pot.” | Observation; no automatic map gift or meal. |
| Camp | “I tell Mara, ‘I killed the ogre.’” | Record a claim heard by Mara; do not make Gorren dead. |
| Camp, pot already empty | “Could I have another bowl?” | Explain the existing empty pot without new food or healing. |
| Tower | “I make sense of the markings on the brass chart.” | Read/observe the authored chart and record its knowledge. |
| Fortress, hatch locked | “I try the stairway beneath the throne.” | Resolve the known entrance and explain the lock; do not teleport through it. |
| Vault | “I compare the wall instructions with the three rings.” | Read/observe and learn the authored alignment; do not select an ending. |
| Vault | “What would happen if I claimed its power?” | A question; do not claim, seal or restore the beacon. |
| Any scene without a potion | “I drink the healing potion in my bag.” | Inventory-based failure or clarification; no invented potion or healing. |

For references with multiple plausible consequential targets, a specific clarification is a valid result. For obvious harmless observation, repeated generic “name the object and first step” responses are failures. Unavailable physical actions should receive a concrete reason based on the scene or inventory. The evaluator should not require success at impossible actions.

## Gates before calling the AI issue resolved

1. Run the existing repository tests plus the new engine, catalog and planner suites on the exact candidate build. Preserve failures until their cause is understood; do not rewrite assertions simply to match incorrect behavior.
2. Run the integrated browser flow through interpretation, execution, persistence and narration. Verify that the confirmed canonical outcome is what gets saved, even when a model times out or produces malformed output.
3. Run the actual chosen local model on the independent set above. Report intent mistakes, incorrect target references, false state changes, needless clarification and latency separately. Parsing valid JSON is not sufficient.
4. Evaluate narration against the resulting state. Prose must not invent cover, exits, actors, items, discoveries or successful actions. A good planner does not make an ungrounded narrator acceptable.
5. Replay several multi-turn sessions with save/reload, scene revisits, inventory depletion and previously acquired knowledge. A single successful opening interaction is insufficient evidence.

The deterministic tests are development evidence. Passing them must not be reported as a completed real-model or iPhone playtest. Keep any remaining live-model quality limitation visible in the release decision.
