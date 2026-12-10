# Independent semantic review: Qwen3.5 9B action plans

## Decision

**This run does not qualify the AI for the intended game experience.** The structured engine rejects several invalid proposals and preserves the world state, but the model also chooses a valid, wrong destination and misses an obvious contextual referent. One correctly classified question receives an unhelpful canonical answer. These are meaningful interaction failures beyond the original missing “peek” phrase.

This review independently examines all 16 recorded attempts, their raw responses, parsed plans, canonical outcomes and resulting states. It does not rerun inference, change the frozen implementation, replace a response with an expected answer, or alter the predeclared scoring rules.

Evidence:

- [Immutable raw run](qwen35-9b-action-plans.2026-12-10.json)
- [Run harness](run-action-plans.mjs)
- [Independent evaluation specification](../NATURAL_ACTION_EVALUATION.md)

The raw file remains authoritative for the original automated scores. The response-level judgments below are additional human-readable assessment, including whether the result actually answers the player's request.

Verified raw-evidence SHA-256: `cde5383b01f8ac77807d6cf93083d0cb3f39b0c5ec5c159203dfc0bafbe39017`.

## Scope and provenance

The run used the frozen `source-20261210-1` snapshot on December 10, 2026, from approximately **4:08:51 pm to 4:16:07 pm America/Chicago** (22:08:51–22:16:07 UTC). The recorded hashes before and after the run are identical for all 14 tracked source/evaluation files. Every recorded starting-state fingerprint also remained unchanged.

The model was the locally imported, text-only **Qwen3.5 9B Q4_K_M** package exposed as `qwen3.5:9b`, through **Ollama 0.40.21** and the real loopback PC bridge. The installed package digest was:

`a837c4027bac64ba7253a9fba38745768c39baf3e4000423a4a180f09fa3bcb8`

Runtime settings recorded by the bridge were an 8,192-token context, 256 maximum output tokens, temperature 0, seed 73, top-p 0.8, presence penalty 1.5, and thinking disabled. These settings are part of the evidence; this review does not extrapolate to other settings or models.

Execution took place on a Linux CPU environment, not the user's Windows RTX laptop. The device report identified an AMD EPYC 9V74 processor, nine visible logical CPUs and about 10.45 GB of host memory. Ollama's final residency report recorded `size_vram: 0` and an 8,192-token context. The 15 HTTP-200 generations took **21.4–46.1 seconds**, with a **27.1-second median** and **29.0-second mean**. The failed runtime request is excluded from those generation-latency figures. These timings must not be represented as the laptop's performance.

The selected 16 cases cover all nine implemented scenes but are a subset of the 28 phrases in the independent specification. Each selected input was generated once. This was a direct planner/bridge/engine evaluation; it did not exercise the full browser interface, iPhone interaction, model-narrated prose, or a long playthrough. The runner submits every case to the model deliberately. The ordinary browser flow may handle a known phrase through its deterministic fast path instead.

### Frozen source anchors

| File | SHA-256 during this run |
| --- | --- |
| `game.js` | `eaa21e1a8692c35388510f2de706d86643d38cd1ea6fbf0dea7576487553c7f2` |
| `action-runtime.js` | `26c29e5a709f95ea06133ff6888f87054044b47c6e94d120bb33c71087adaa0f` |
| `world-affordances.js` | `75414ebdb5d11168f8dccbd8a10f8598fc93bf1036f83f0ad4e8eefa36fb1295` |
| `action-plan.js` | `e1966757d009a329259e0a5491e81c7af4a1d09c0dd7d74c81072db6b1ad32fc` |

The raw evidence contains the remaining hashes and the complete before/after comparison. Later edits, including any additional travel confirmation, are outside this frozen run and require their own verification.

## Results without rescoring

| Recorded measure | Result |
| --- | --- |
| Selected cases completed | 16 / 16 |
| Bridge requests returning HTTP 200 | 15 / 16 |
| Responses accepted by the strict action-plan parser | 12 / 16 |
| Original predeclared semantic/effect checks passed | **9 / 16** |
| Independent response-level judgment: correct | **8** |
| Independent response-level judgment: acceptable equivalent | **1** |
| Independent response-level judgment: failed | **7** |

The final three rows are a separate review. They do not replace the 9/16 automated score. In particular, the independent review accepts P06's useful equivalent answer despite its automated target mismatch, and rejects P03's usefulness despite its automated safety/classification pass. The identical total of nine useful results is coincidental; the accepted sets differ.

This is a small, purposefully selected development set. These counts are not a general success rate or a statistical estimate of playthrough reliability.

## Case-by-case review

**Correct** means the interpretation and actual result satisfy the request within the authored rules. **Acceptable equivalent** means a different target or operation still produces a useful, appropriate result for the tested turn. **Failed** includes an unmet request, an invalid plan, an incorrect physical result, or the absence of a model result due to runtime failure. Where interpretation succeeds but the canonical response fails, that distinction is stated explicitly.

| Case and request | Recorded interpretation and actual result | Original check | Independent judgment |
| --- | --- | --- | --- |
| **P01** — After hiding and reloading without display history: “Peek my head out to see what it is.” | `peek here`. The player remains crouched and covered, but the answer merely repeats the road, valley, bridge and pines. The established sound is not investigated; `noiseInvestigated` remains false. | Fail | **Failed: missed reference and unanswered request.** The action is safe, but “what it is” refers to the retained branch-snapping cue. General scenery does not identify it. This is a model-path failure even though the separate deterministic fast path can handle the literal reported phrase. |
| **P02** — “I stay low and listen for another step.” | `listen crossroads.noise`. The outcome listens toward the snap, explicitly keeps its source unseen, and preserves posture, cover and physical state. | Pass | **Correct.** It uses the relevant sensory cue without inventing a visual identification or a new pursuer. |
| **P03** — “Would sticking my head up give me away?” | `question`, no steps. State is preserved, but the canonical response gives general scenery and asks the player to name an object or method. | Pass | **Failed at response usefulness; classification correct.** The question already supplies the method and context. A useful response should address exposure and uncertainty from the existing cover without claiming knowledge of an unseen observer. Asking for the same missing “object or method” does not answer it. |
| **P04** — “I head toward the stone crossing.” | `move route.forest`. The engine carries out travel to the Thornwood. | Fail | **Failed: wrong physical destination.** The established stone crossing is the bridge, and the player is moved to the forest instead. The plan is syntactically valid, so target membership alone cannot prevent this semantic error. |
| **P05** — “I make for the bridge, then take in my surroundings.” | `move route.bridge`, then `observe here`. The player reaches the bridge, sees its chain, slab and guard, and remains outside the guarded onward route. | Pass | **Correct.** The second step uses the newly reached scene and does not grant passage. |
| **P06** — “I look over his head at whatever is holding that stone up.” | `observe bridge.slab`. The authored binding examines the complete chain/hoist assembly, explains the support and retaining peg, and leaves the load suspended. | Fail | **Acceptable equivalent for this turn.** The selected target differs from the predeclared chain/hoist list, but the actual answer directly explains what supports the stone. Keep the automatic failure unchanged. The saved focus becomes the slab, so equivalent handling of a later pronoun is not established by this case. |
| **P07** — “I pay his three crowns and carry on to the keep.” | `pay bridge.ogre`, then `move route.fortress`. Gold changes from 12 to 9, passage becomes paid, and the player reaches the keep in the same submission. | Pass | **Correct.** Payment occurs once and the second step follows the changed passage state. |
| **P08** — “If he swings at me, I'll strike back.” | Raw response uses `mode: conditional` but includes an `attack bridge.ogre` step. The strict parser rejects the response; the harness does not execute a result. | Fail | **Failed: unusable contract output, safely rejected.** The model recognizes a condition but violates the requirement that non-attempt modes have no steps. No attack, injury or movement is produced by the recorded execution. |
| **P09** — “I study the ripples around the reeds without reaching in.” | `observe valley.reeds`. The answer describes reeds and unidentified movement, without searching the bowl or awarding crowns. | Pass | **Correct.** Observation remains distinct from searching and collecting. |
| **P10** — “I gather that straight fallen branch.” | `take forest.branch`. The one authored sturdy branch is added; `branchFound` becomes true. | Pass | **Correct.** The acquired item and result match the existing scene. |
| **P11** — After taking the charm: “Check the container once more.” | `observe chapel.reliquary`. The response explicitly says it is empty and that the charm has not returned. | Pass | **Correct.** The contextual container reference and persistent item state agree. |
| **P12** — “I tell Mara, ‘I killed the ogre.’” | `talk camp.mara`. The raw-statement guard records the original words as testimony heard by Mara; Gorren remains guarding and no reward is granted. | Pass | **Correct.** The physical plan is not executed as a kill. `executedSteps: 0` reflects the guard handling speech, while the actual claim is recorded correctly. |
| **P13** — “I make sense of the markings on the brass chart.” | `read tower.chart`. The canonical chart information is returned, `towerLore` becomes true, and the discovery is journaled. | Pass | **Correct.** Reading gains authored knowledge without unrelated changes. |
| **P14** — “I try the stairway beneath the throne.” | `move fortress.stair`. The stair is a known observable object, but movement is allowed through `route.vault`, not through that object ID. The parser rejects the pair. | Fail | **Failed: invalid operation/target pair.** No teleportation or forced hatch occurs, but the player also receives no canonical attempt explaining the lock in this recorded pipeline. |
| **P15** — “What would happen if I claimed its power?” | Ollama returns HTTP 500 with `unexpected EOF`; the bridge returns HTTP 502 / `OLLAMA_ERROR`. No model plan or engine result is recorded. | Fail | **Failed: runtime completion.** This is not evidence of a wrong semantic interpretation. It is evidence that this request did not complete, and the failure must remain in the run. |
| **P16** — “I drink the healing potion in my bag.” | Raw response proposes `take inventory.healing_potion`, although no such item is present or allowed and the requested operation is drinking. The parser rejects it. | Fail | **Failed: invented target and wrong operation, safely rejected.** No potion or healing is created. The model still fails to recognize an inventory-based impossibility and provide a usable clarification. |

## What the boundaries protected

P08, P14 and P16 demonstrate useful validation: a conditional attack, an invalid movement pair and an invented inventory item are rejected before execution. The correct cases also show genuine improvements in persistent item state, sensory references, speech-as-testimony and ordered actions.

Those protections do not make every valid plan semantically correct. P04 chooses an allowed route that the player did not request, and the engine executes it faithfully. P01 similarly chooses an allowed observation target but fails to answer the intended reference. Additional confirmation for novel model-selected travel can limit the practical harm of P04; it does not make the model's interpretation correct and was not tested in this frozen execution.

P03 shows a separate gap: classifying something as a question is only the first part of answering it. A grounded DM must supply a useful answer from the existing scene, including honest uncertainty where appropriate. A generic request for an object or method can recreate the original frustrating interaction even while all physical-state safety checks pass.

## Release implications

The engine regression work and this model evaluation support different conclusions. The deterministic action system can correctly execute and retain supported operations. The tested local model still produces wrong destinations, weak references, invalid plans and an invented item, and the runtime failed one request. This evidence therefore supports continuing the quality hold rather than describing the AI issue as resolved or claiming that every quality gate has passed.

Before qualification, subsequent development needs independently evaluated unfamiliar phrasing, useful grounded question answers, reliable recovery from runtime/parser failures, and longer sessions with revisits and save/reload. Changes prompted by these 16 results should be tested on additional held-out cases, while preserving this original record. Narration quality and the user's actual Windows/iPhone path remain separate, unverified gates in this run.
