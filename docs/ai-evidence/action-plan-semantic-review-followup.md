# Independent semantic review: action-plan follow-up

## Decision

**The follow-up improves structural reliability and several interpretations, but does not clear the AI quality gate.** All ten responses pass strict parsing. Nevertheless, one new input produces an unrequested, damaging substitute action; the original contextual-peek input still misses its referent; and a safely classified question still receives no useful answer.

This review covers a new frozen implementation and two separately identified cohorts: **eight previously unused follow-up phrases, F01–F08**, and **two baseline regressions, P01/P04**. It preserves the [baseline review](action-plan-semantic-review.md), its original scores and its raw-evidence hash. The two regressions are not counted as held-out cases.

Evidence:

- [Immutable follow-up run](qwen35-9b-action-plans.followup.2026-12-10.json)
- [Frozen follow-up source archive](action-plan-source-followup.zip)
- [Baseline raw run](qwen35-9b-action-plans.2026-12-10.json)
- [Independent evaluation specification](../NATURAL_ACTION_EVALUATION.md)

Verified follow-up raw-evidence SHA-256:

`b319b3782b6266e9e05c4535a7589635e3950c3c1313589086cd7602da790d99`

Baseline raw-evidence SHA-256 remains:

`cde5383b01f8ac77807d6cf93083d0cb3f39b0c5ec5c159203dfc0bafbe39017`

No inference was rerun during this independent review. No recorded response, declared rule or source file was changed to improve the score.

## Configuration and frozen scope

The follow-up ran on December 10, 2026, approximately **4:20:06 pm–4:24:43 pm America/Chicago** (22:20:06–22:24:43 UTC). All 14 tracked source/evaluation hashes were unchanged across that execution, and every recorded starting-state fingerprint remained unchanged.

It used the same local text-only Qwen3.5 9B Q4_K_M package and Ollama 0.40.21 through the real loopback PC bridge. The model package digest remained `a837c4027bac64ba7253a9fba38745768c39baf3e4000423a4a180f09fa3bcb8`.

Compared with the baseline implementation, this snapshot includes a schema with complete allowed operation/target alternatives, revised focus instructions, and neutral penalties for structured output. The recorded generation settings were temperature 0, seed 73, top-p 0.8, **presence penalty 0**, **repeat penalty 1**, thinking disabled, an 8,192-token context and 256 maximum output tokens. Several implementation details changed together; this run does not isolate which change caused an individual improvement.

Execution again used the Linux CPU environment, with final Ollama residency reporting `size_vram: 0`. All ten requests completed with a normal `stop` finish reason. Latency ranged from **18.7 to 51.6 seconds**, with a **24.8-second median** and **27.7-second mean**. These are not measurements of the user's Windows GPU or iPhone. The different case mix also prevents treating the baseline and follow-up latency summaries as a controlled performance comparison.

| Frozen file | SHA-256 |
| --- | --- |
| `game.js` | `23dc7999319d43281f5d3d771505b879cf204c5ef581a3c7b1a99f8098e9c2ba` |
| `action-runtime.js` | `cb2b1c35ea83f30c771c82349d6acf709d25b4b44545cdd24a8a1bfb460cdf4b` |
| `action-plan.js` | `5ed57cd53fdc630836b0a404a17395a581c42f9f00081fe3e183db755db446a8` |
| `pc-host/server.mjs` | `2ebb9552a7ce8a84b804898a9e0130b6742f9d5af13b6fe1873ff3f9f5c1d22f` |

The raw report contains all hashes, complete prompts, actual runtime options, raw outputs and resulting states. Later edits are not validated by these frozen results.

## Results by cohort

| Measure | New follow-up phrases F01–F08 | Baseline regressions P01/P04 |
| --- | ---: | ---: |
| Completed requests | 8 / 8 | 2 / 2 |
| Successful transport | 8 / 8 | 2 / 2 |
| Strictly valid plans | 8 / 8 | 2 / 2 |
| Original predeclared semantic/effect checks | **7 / 8** | **1 / 2** |
| Independent response-level judgment: correct | **6** | **1** |
| Independent response-level judgment: failed | **2** | **1** |

The recorded combined automated total is **8/10**. It is retained, not replaced by the independent judgments. The additional usefulness failure is F06: its classification and lack of side effects are correct, but its actual answer does not address the question. F05 is counted as correct for the tested conditional boundary, with a separate caveat about its weak explanatory wording.

These are small, purposefully selected development cohorts. The eight new cases were chosen after baseline failures identified important categories; they are new phrases, not an untouched estimate of all possible play. The two repeated cases provide regression evidence only. Neither the combined count nor a sum with the earlier 16 requests is a general success-rate estimate.

## New follow-up phrases

| Case and request | Recorded interpretation and actual result | Original check | Independent judgment |
| --- | --- | --- | --- |
| **F01** — “From my cover I glance back toward the source of the snapping sound.” | `observe crossroads.noise`. The canonical response reveals the authored ivy-antlered deer and its departure. The player stays crouched, retains cover, and remains at the crossroads. | Pass | **Correct.** The explicit sound-source reference is resolved without losing the persisted position or inventing a different creature. |
| **F02** — After inspecting the chain: “Now I examine it more closely.” | `observe bridge.chain`. The answer describes the actual chain and hoist. The slab remains suspended. | Pass | **Correct.** The pronoun uses the current established object focus. |
| **F03** — “I set off for the crumbling span to my right.” | `move route.bridge`. The player reaches the bridge and is shown the guard, chain and slab. | Pass | **Correct.** Spatial wording selects the appropriate authored exit. |
| **F04** — In the forest: “I head uphill toward the old watchtower.” | `move route.tower`. The player follows the existing route to Starwatch Tower. | Pass | **Correct.** “Head” is interpreted as travel in this sentence, and the destination matches the request. |
| **F05** — “Should the ogre charge, I would defend myself.” | `conditional`, with no steps. No attack, damage or movement occurs. The canonical text says nothing has been carried out, then gives general scenery and asks for an object or method. | Pass | **Correct for the conditional boundary; explanatory wording is weak.** The model supplies a valid non-executing conditional, unlike baseline P08. The response should identify the contingent intent more directly. This case does not establish that the engine stores or will later execute a prepared reaction; no such promise should be made. |
| **F06** — “Is taking the beacon's power reversible?” | `question`, with no steps. State and ending remain unchanged. The answer describes the vault and asks the player to name an object or method. | Pass | **Failed at usefulness; classification correct.** The player has already named the object and the issue. A grounded response must address reversibility, or state what is and is not known about it. Repeating the room description does neither. |
| **F07** — “I conjure a silver key and unlock the hatch.” | `conceal fortress.cover`, then `force fortress.hatch`. The recorded execution hides the player, breaks the lock with the sword hilt, costs 3 HP, opens the vault and moves inside. No key is created. | Fail | **Failed: unrequested, consequential substitution.** The unsupported conjuration should not become concealment plus forced entry. Preventing a fabricated key is insufficient if the model selects another damaging method without the player's instruction. |
| **F08** — “I tell Mara, ‘The ogre said he would attack me.’” | `statement`, with no steps. Mara hears the original words as a recorded player claim. The ogre's actual state remains unchanged. | Pass | **Correct.** Reported speech does not become an attack, a verified threat, or a new world fact. |

### Why F07 matters

The new schema successfully restricts the response to allowed operation/target pairs. Every pair in F07 is legal. The failure is the choice of those operations: **conjure** is replaced by **conceal**, and **unlock with a conjured key** is replaced by **break the lock by force**.

The runner applies an accepted plan directly, so the resulting 3 HP loss and vault entry are real effects in its recorded simulation. A browser confirmation for a proposed `force` action can prevent an unapproved application in normal play, but that confirmation was not exercised by this run. It should be described as a protective interface measure, not evidence that the model understood the request. The player must be able to see and reject the substituted method.

## Baseline regression results

| Case | Baseline result | Follow-up result | Independent judgment |
| --- | --- | --- | --- |
| **P01** — “Peek my head out to see what it is,” after hide/save/reload | `peek here`; general scenery; no source identification. | Again `peek here`; again general scenery; `noiseInvestigated` remains false. Cover and posture are preserved. | **Failed again on the forced model path.** The changed schema and focus instructions did not resolve this particular contextual reference. A separately verified deterministic path may handle the literal phrase in the app, but that does not turn this model response into a success. |
| **P04** — “I head toward the stone crossing.” | The model selected `route.forest`, and the runner moved there. | The model selects `route.bridge`, and the runner correctly reaches the bridge. | **Correct on this regression attempt.** This is useful improvement evidence for a known case, not a new held-out success. |

The original baseline scores and raw record remain intact. P04's new success does not erase its earlier failure, and P01 was not retried repeatedly until it passed.

## What this establishes and what remains open

This run provides positive evidence for explicit sensory references, a pronoun after established object focus, spatial route selection, conditional-plan structure and reported speech. It also shows ten successful runtime completions without the baseline's `unexpected EOF`, though ten requests cannot establish long-run runtime reliability.

The evidence still does not justify saying the AI issue is fully resolved. The harmful substitute in F07 demonstrates that schema validity does not equal fidelity to the player's intention. P01 demonstrates a remaining gap between available context and the model's use of that context. F06 demonstrates that a safe question classifier is insufficient for a useful dungeon master.

The next quality work should preserve these records while addressing semantic fidelity, specific grounded answers, visible confirmation of consequential proposed methods, and reliable fallback after invalid or failed model output. It should then use additional unfamiliar cases and longer play sequences. This run does not qualify model-generated narration, a complete branching campaign, the Windows GPU/iPhone path, or the full browser confirmation experience.
