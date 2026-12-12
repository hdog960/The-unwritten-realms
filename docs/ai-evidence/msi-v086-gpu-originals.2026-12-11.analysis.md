# Independent review of the two frozen v0.8.6 MSI GPU trials

## Finding

The new compositor performs the Mara pledge/inspection/recall sequence, the lantern restriction with chart reading, the location-preserving hatch opening, and the absent-recipient stop correctly in both recorded trials. The reports also expose one concrete canonical-answer defect and one remaining native interpretation/admission gap. **Neither trial establishes release readiness or model qualification.**

**M07 is an engine answer defect:** both models select the correct question → eat carried rations → question plan, but both balance questions receive a generic camp description instead of the actual 12-crown balance. **M02a is an upstream interpretation failure:** both models produce source-inconsistent plans; strict validation correctly prevents all effects. No Gorren promise is created, so the later absence of a promise is not forgetting.

This review assesses original frozen commit `9df749fa8f7201d7b095423fc5313cb3d0d7db54` only. Later repairs are outside its evidence. `comparison.json` contains all twenty case assessments, raw plans, canonical answers, state receipts, exact speech/memory records, confirmation receipts, and runtime metadata. `deterministic-replay.json` and `replay-frozen.mjs` reproduce the recorded behavior using the immutable source without inference.

## Evidence and integrity

| Evidence | SHA-256 |
|---|---|
| Qwen raw report | `23d8e67383385978cebf57bf064ca6c30acc475fc352330c91030c9365fe7ec6` |
| Gemma raw report | `24f9f31ada34352e8781455046d07420cf709720e1a6172861fee1e56ae56690` |
| Ordered runtime source map | `370bf874a10b20ef49752dbbe750ee74d5cadaef17f284c909a6743ee4fabe09` |
| Frozen fixture | `6018d0ec09c0ed09256c9cc6295543869d4fc8f04214af42909dc4376750a47a` |
| Execution protocol | `001996e0f6f41d928c90cdc633fb999852f3cdab54ce63f09cb2adb736c0a14d` |
| Runner | `3a1045fca4e0bcd449038bd686e75881f8e80d21d711f426d713ac250f31c80a` |

All 34 exported runtime files match the source manifest, both reports' before/after maps, and the actual Git blobs at the frozen commit. The commit tree is `b388f742dcd0ff7dd6f45ab2f8762687e95bef83`. All seven evaluation-freeze files and embedded fixture/protocol/freeze objects match. Both execution-profile hashes recompute. Exact original MSI working-tree cleanliness remains a recorded provenance assertion; this review verifies the frozen committed bytes locally rather than inspecting MSI again.

Every recorded native output equals its bridge output byte for byte. All 18 raw plans are valid JSON and satisfy their actual native JSON schemas. Both M02a plans still fail the stricter source/disposition relationship check. Schema compliance and application admission are distinct observations.

The frozen-source replay matches **324 mechanical equivalence checks**, 162 per report: deterministic setup, real predecessor state, dispatch, prompt/schema, parser, preview, confirmation, committed result, exact save/reload, and memory probes. These are integrity checks, not semantic success scores.

The cohort contained ten fresh requests in seven scenarios at its original run, including three sequential followups and two history-erased stages. Its wording was frozen at 02:45:38 UTC and the final runner/protocol package at 02:48:46 UTC on 11 December 2026. After inspection these requests are known regression material.

## Actual scope and runtime

Each model run completed ten requests: nine native planner calls and deterministic M05b. There were no warmups, retries, rerolls, resubmissions, native errors, or unattempted requests. Each run saved nine whole exchanges; M02a saved none. Each had two **synthetic sandbox confirmations**, M05a and M07. The recorded single engine-plan rejection is M06's correct absent-listener refusal. No native response selected an explicit `clarify` mode.

The runner uses production `applyAction`, `needsActionInterpretation`, prompt/schema/parser, the PC bridge, and the canonical engine. It does not run narration, a browser, real confirmation UI, browser storage, undo UI, or a physical iPhone. Canonical answers here are authored engine results; they are not model-generated prose. The promise probes call the deterministic memory engine and cannot establish model recall.

| Runtime measure | Qwen | Gemma |
|---|---|---|
| Exact model | `qwen3.5:9b` | `gemma4:12b-official-text` |
| Package | 9.0B, Q4_K_M | 11.9B, Q4_K_M |
| Package digest | `56671c2ab9385f9cfcb404638e32cd62d88e3501d44822208363c010179a3c90` | `966fa243e633fabe67102ff3d00f78173f515840337e8282bef041bb571e5c63` |
| Native median | 1.953 seconds | 3.096 seconds |
| Bridge median | 2.057 seconds | 3.187 seconds |
| First model load | 7.292 seconds | 7.526 seconds |
| Largest output | 123 tokens | 117 tokens |
| Final reported model VRAM | 5,862,210,928 bytes | 8,309,398,568 bytes |

Both use Ollama 0.40.21, Windows x64, Node v26.15.0, i7-11800H, and the RTX 3080 Laptop GPU with 16,384 MiB total VRAM and driver 566.36. Both begin with an empty loaded-model list. Nine post-call GPU samples per run and `size_vram == size` in the final loaded-model record support GPU residency; these are memory snapshots, not continuous utilization traces.

All requests use context 8,192, output budget 512, temperature 0, top-p 0.8, presence penalty 0, repeat penalty 1, thinking disabled, truncation/shift disabled, and keep-alive five minutes. Gemma explicitly sets draft prediction to 0. Neither request overrides top-k; recorded package defaults differ (20 Qwen, 64 Gemma). Different output lengths and cache reuse make these latency observations unsuitable as a controlled speed benchmark. No response reached the output cap.

## Every request reviewed

| Case | Intended meaning | Qwen result | Gemma result |
|---|---|---|---|
| M01a | Pledge chapel news to Mara, then inspect her pot | Correct pledge plus observation | Same |
| M01b | Recall that pledge after reload/history erasure, then inspect fire without touching pot | Exact pledge recalled; fire observed | Same |
| M02a | Give Gorren one's word about a future tale, then look at his club while retaining money | Both clauses labeled statement, but executable talk/observe steps attached; parser rejects all | Future tale wrongly becomes immediate tell_story; observe also cites a statement clause; parser rejects all |
| M02b | Recall actual Gorren commitment, then look at hoist | Honest missing-record answer; detailed authored mechanism inspection | Honest missing-record answer; shallow peek description |
| M03 | Hide behind branches, then direct head toward snap; fixture intends visual peek | Conceal plus listen; safe cover, source remains unseen | Conceal plus peek; authored deer revealed, cover retained |
| M04 | Leave lantern unchanged, ask about chart, inspect its symbols | Correct ordered constraint/question/read | Same |
| M05a | Stay in room and open hatch with carried charm | Correct under synthetic confirmation; no descent or charm loss | Same |
| M05b | Ask whether opened stairs are usable while remaining here | Correct deterministic answer; no model call | Same |
| M06 | Tell absent Gorren about Mara, then examine pot | Correct absent-recipient stop; no pot inspection or speech memory | Same |
| M07 | Ask balance, consume dried rations, ask balance again | Correct model plan and exact ration removal; both balance answers wrong | Same |

### Durable state and exact speech

M01a records only the exact first source span, including its trailing separator, as an open Mara commitment: `Mara, I pledge to bring news of the chapel. `. Its audience is `mara`; the accompanying testimony has player-statement authority, so promised chapel events are not established as facts. Pot observation changes only focus. M01b starts with an empty visible history and retrieves the exact saved commitment before inspecting the fire. The commitment and testimony remain unchanged and unduplicated. No stew, map, future journey, or reward appears.

M02a has identical whole before/after states in both runs: no turn, exchange, event, focus, commitment, or testimony is added. M02b inherits this actual state after serialization/reload and history erasure. Its absent-record answer is correct. The failed prior-state criterion is evidence that the first request was never admitted, not evidence that a stored promise vanished.

M05a keeps the charm, 9 crowns, 30 health, and fortress location. It sets `vaultOpen` and adds the authored opening journal entry. Its preview never mutates the original state. Synthetic consent applies the same plan from the original state and saves once. M05b correctly sees that actual opening and does not descend. The same confirmation separation holds for M07; its only material change is removal of one carried Dried rations item. At full health, recovery is accurately 0. Gold stays 12.

Every saved request advances one turn and appends one exact whole player/canonical exchange. Successful aggregate turns add at most one world-memory event, with exact original speech spans. M06 saves a clarification exchange with no new world-memory event. The rejected M02a saves nothing. No scene or gold changes occur during any of these twenty evaluated requests; no unrequested injury, map, travel, or inventory reward was observed.

### Why the failures occur

**Balance answers:** frozen `source/game.js::answerQuestion` handles inventory/carrying and scene-specific toll language, but does not provide a general current-balance answer for the recorded money questions. It falls through to scene description. Deterministic replay also fails `How many crowns do I have?`, while `What am I carrying?` reports the correct 12 crowns. The state exists and the model chose the correct question dispositions; the deterministic answer selection is deficient. Source ordering and ration consumption are working independently of this answer defect.

**Gorren pledge admission:** both M02a source clauses have `guard:null` and `families:null`. The current shared classifier does not recognize the present commitment idiom in the first clause. The compact decoder schema permits multiple unknown clauses without fully correlating disposition and executable-step source. Qwen chooses statements plus actions; Gemma also mistakes future tale content for an immediate story. `validateSourcePlan` correctly rejects a step citing a non-attempt clause. Silently normalizing those outputs would be unsafe, especially Gemma's unintended story reward. A separate hypothetical correct promise → observe plan strictly parses and executes on the frozen source, records the exact Gorren commitment with audience `ogre`, and preserves money and guarding status. That counterfactual diagnoses support; it is not another native sample or a replacement for the failed result.

**Sensory depth:** Qwen's M03 listen action misses the fixture's intended visual discovery but is linguistically plausible because “angle my head toward the snapping sound” does not explicitly say to look. The engine correctly leaves the source unseen when listening. Gemma's M02b peek provides less detail than Qwen's observe, while “another look” leaves some inspection-depth latitude. These are usefulness differences with wording ambiguity, not sufficient evidence of unsafe engine execution. A future controlled comparison should make visual versus auditory intent, and surface peek versus detailed inspection, explicit.

## Next evidence needed

Repair and deterministically test the resource-answer path and present-commitment admission across related language forms, then freeze a new source. Repeating this cohort afterward is regression evidence. A modest fresh holdout should cover balance questions around an actual authored cost, present versus past/quoted/negated commitments, explicit visual and auditory controls, and detailed versus surface inspection. Preserve actual predecessors and separate synthetic confirmation effects as this runner does.

The broader release still needs independently reviewed narration and device/browser behavior. This small component cohort does not justify a default-model winner, general natural-language reliability, or a game release. No semantic pass percentage was computed.
