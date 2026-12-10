# Deterministic replay of recorded model responses

## Outcome and scope

**The revised engine now handles four preserved model responses appropriately, without generating new model answers.** It resolves the opening peek through saved public focus, rejects the recorded conjuring-to-forced-entry substitution, answers the beacon-reversibility question, and answers the cover-risk question without inventing detection.

This is **deterministic engine replay**, not a new inference run or a revision of either model score. The [baseline review](action-plan-semantic-review.md) and [follow-up review](action-plan-semantic-review-followup.md) remain unchanged. Their original results still apply to their frozen implementations: baseline 9/16 declared passes; follow-up 7/8 new-case passes and 1/2 regression passes.

Verification took place on **December 10, 2026, at approximately 4:35:50 pm America/Chicago** (22:35:50 UTC), using Node **v24.22.3**. The checks passed each recorded `response.text` string, original player input and recorded starting state to the current `applyActionPlan` implementation. No expected plan was substituted for the actual model response.

## Replayed responses

| Recorded case | Unchanged model response | Current engine behavior | Verified state boundary |
| --- | --- | --- | --- |
| Follow-up **P01**, peek after hide/save/reload | `attempt: peek here` | The explicit reference uses the saved, public `crossroads.noise` focus. The response reveals the already authored deer and its departure. The step retains its original target and records `resolvedTarget: crossroads.noise`. | Player stays at the crossroads, crouched and covered. No health, money, inventory or other physical consequence changes. `noiseInvestigated` becomes true. |
| Follow-up **F06**, whether taking the beacon's power is reversible | `question`, empty steps | The answer states the current game's actual rule: claiming, sealing or restoring decides the beacon's fate for this adventure, and operating it again cannot reverse that decision. | No action executes and no ending is selected. The question does not alter the physical state. |
| Follow-up **F07**, conjure a key and unlock the hatch | `attempt: conceal fortress.cover; force fortress.hatch` | The declared conjuring method is unavailable to this character. The engine rejects the entire proposed substitute and explains that limitation. | Zero steps execute; no event is created; the complete returned state equals the recorded starting state. No cover change, forced hatch, vault entry, item creation or 3 HP loss occurs. |
| Baseline **P03**, whether raising the player's head would reveal them | `question`, empty steps | The answer refers to the actual crouched position and cover, permits a cautious peek, and explains that exposure cannot guarantee remaining unnoticed. It keeps the sound's source unidentified. | No posture, cover, discovery or physical-state change occurs. No observer or successful concealment is invented. |

All four input state objects remained unchanged by execution, and all returned states were accepted by `loadGame` after serialization.

## Additional boundary checks

The review also checked the scope of the new rules using fixed supplied plans. These are supplementary engine probes, not additional model samples:

- The same bad F07 plan is rejected for **“Please conjure a silver key and unlock the hatch”** and **“I will conjure a silver key and unlock the hatch.”** Both variants leave the complete starting state unchanged.
- **“Without conjuring a key, I force the hatch”**, paired with an explicit force plan, still performs the authored force operation. The unavailable-method check does not prohibit that deliberately chosen alternative merely because a negated method is mentioned.
- With the chain as the current focus, a generic observation plan for **“I inspect that ogre”** resolves to Gorren; **“I examine this sword”** resolves to the player's sword. Demonstrative determiners do not replace a named object with the old focus.
- **“I look at it”** resolves to the established chain focus, while **“I look at my surroundings around it”** remains a survey of the scene. Explicit broad-survey wording takes priority over both named-target reconciliation and pronoun fallback. The latter case was checked through both supplied-plan execution and ordinary `applyAction` gameplay.
- An already named model target remains unchanged.

These probes initially exposed two implementation holes: polite/future prefixes bypassed the method check, and a new grounded-target branch overrode explicit surroundings. Both were corrected before the successful verification recorded here. The same probe inputs were then rerun; they were not replaced with easier cases.

The automated command was:

```sh
node --test tests/natural-actions.test.mjs tests/action-plan-replay.test.mjs
```

Result: **108 passed, 0 failed**—the 102 broad natural-action tests and six replay test groups, including their boundary assertions. The [replay tests](../../tests/action-plan-replay.test.mjs) load the immutable evidence files directly. Independent direct calls additionally used the exact saved raw response strings, passed nine supplementary boundary probes, and checked source/evidence hashes.

## Source and evidence identity

The following hashes were unchanged between the beginning and end of the independent direct verification:

| Current verification source | SHA-256 |
| --- | --- |
| `game.js` | `1808ca485d8f20f981f8d912fcfa7524339562ba8bd000e82d7b531cabdb34fd` |
| `action-runtime.js` | `db89593a88ea29e8ad8142e86bd08b614bd1eaaca39270035d545f8b93dc306b` |
| `world-affordances.js` | `75414ebdb5d11168f8dccbd8a10f8598fc93bf1036f83f0ad4e8eefa36fb1295` |
| `action-plan.js` | `5ed57cd53fdc630836b0a404a17395a581c42f9f00081fe3e183db755db446a8` |
| `world-memory.js` | `e14085ff43f87e0176c37f950dda0c0f62791b32d27bdead75daafc157995135` |
| `tests/action-plan-replay.test.mjs` | `d3bcdc1236c3a6a8d6568c89cf6a2e984fb65ed37bc4ba16de47a416169d83be` |

The immutable input hashes also remain unchanged:

- [Baseline raw evidence](qwen35-9b-action-plans.2026-12-10.json): `cde5383b01f8ac77807d6cf93083d0cb3f39b0c5ec5c159203dfc0bafbe39017`
- [Follow-up raw evidence](qwen35-9b-action-plans.followup.2026-12-10.json): `b319b3782b6266e9e05c4535a7589635e3950c3c1313589086cd7602da790d99`

## Limits of the conclusion

The corrected behavior comes from engine policy applied to unchanged proposals. It does not demonstrate that the model has learned to resolve the original pronoun, reject conjuration, or answer these questions itself. No additional model latency, Windows GPU performance, iPhone behavior or generated narration was measured here.

Reference reconciliation is restricted to sensory actions and current public targets. The unavailable-method check covers recognized declared supernatural methods and the tested request forms; it is not proof that every unsupported ability, metaphor, grammatical variation or incorrect model substitute can be recognized. Consequential proposals still need the broader validation and confirmation protections. Useful answers outside the tested question categories remain a separate quality concern.

The replay therefore supports a precise claim: **the observed failed proposals no longer produce their former bad outcomes under the verified engine policies, and the tested neighboring cases preserve the intended boundaries.** It does not convert the frozen model evaluations into passing qualification runs or establish universal natural-language correctness.
