# v0.9.0 native PC gameplay comparison — December 11, 2026

The restricted narration path completed quickly and preserved the engine's full answers, but this candidate did not qualify the complete action-and-answer experience. Several supported requests were blocked by source or method rules, and optional details and fixed follow-up questions were repetitive. These original results remain separate from subsequent v0.9.1 repairs.

## Exact evaluated build

- Source commit: `c0c57a6cb47e9b99d66f617686e8526b8c7ccd5a`.
- Source tree: `eb986f7b5e7e6504512d1a2440f13a7fd6974231`.
- Aggregate of 37 exported source files: `e28053c3efdbdd7c7cacd53fbfe6319312e4d080520ae038e522fbc3d34673f7`.
- Fixture SHA-256: `ea5b7a265ea9d7207d094aec2f42a18d3e7e5a06e66e5bf5962e472f754b5ade`.
- Evaluation freeze SHA-256: `dcc8e1a0b8b441b9a4b358e07396640fbf2f6a36f687dfc2740bab183d1ebfc1`.

The cohort contained six known-regression turns and ten fresh turns across varied scenes. Both models attempted the same sixteen unique requests through the actual production browser application, PC HTTP host, planner, bounded repair and composition renderer. The two model packages and Ollama 0.40.21 were verified on the MSI. The installed Windows Edge browser used a mobile viewport; this was not physical iPhone or Safari execution.

The integrated application had passed 726 Node tests. The final frozen Windows preparation, build and browser gates passed. Two preceding browser-test expectation failures remain preserved: an obsolete version assertion and a new repair test that incorrectly expected the requested inspection not to change focus. Only the browser test changed between those candidates; runtime bytes stayed identical. The final gate includes the actual application and HTTP host with explicit model doubles, distinct from the real inference below.

## Native results

| Observation | Qwen 3.5 9B | Gemma 4 12B text derivative |
|---|---:|---:|
| Unique gameplay turns | 16 | 16 |
| Initial planner calls | 10 | 10 |
| Permitted production repair calls | 4 | 2 |
| Composition calls | 11 | 13 |
| Total native calls | 25 | 25 |
| HTTP 200, normal-stop responses | 25 | 25 |
| Added whole public detail cards | 7 turns | 3 turns |
| Fixed follow-up only | 0 turns | 6 turns |
| Valid selections adding no text | 4 turns | 4 turns |
| No composition after unresolved interpretation | 5 turns | 3 turns |
| Median composition request time | 636 ms | 998 ms |
| Median observed whole-turn time | 2,490.5 ms | 3,881.5 ms |
| Observed whole-turn range | 752–10,236 ms | 1,099–11,228 ms |

All fifty native requests stopped normally, with no inference transport errors. Whole-turn time includes application instrumentation and synthetic confirmation where needed. Each report preserves individual native timings, loading metadata and GPU snapshots. Qwen's two segments each began cold. Gemma retained its owned model for its second segment, so that continuation was warm. These measurements are not sustained thermal or phone-performance guarantees.

All twenty-four composition replies passed the restricted selection contract. That means they selected offered current authored cards and an allowed fixed follow-up; it does not mean the action was correct or the extra text was useful. Independent review found no unsupported fact introduced by the selected cards. It did find repeated actor descriptions, unnecessary details promoted by quoted mentions, repeated chart/inscription information, and repeated fixed questions. The UI also repeated the entire canonical result beneath its already complete composed text: seven Qwen publications and nine Gemma publications showed this duplication.

## Action and answer failures that remain in these originals

- Qwen proposed only crouching for the requested placement behind reeds, both initially and on its one permitted repair. The guard prevented an incomplete placement from being recorded as cover. The subsequent request to remain sheltered correctly inherited the actual lack of cover. Gemma completed this cover-and-observation sequence.
- Both models received an over-restricted schema for taking a trail and then describing the new place. The source classifier treated route-taking as picking up an item, and the following information directive was not represented separately. Movement was unavailable in the submitted schema. This is an interface defect, not evidence that either model refused an available move choice.
- Both models selected the correct branch-taking action. The engine rejected the collective restriction about leaving the paths alone. A further frozen-code inspection found that the neutral introductory observation would also be treated as speech requiring an audience. That latter finding is a predicted next blocker, not an additional observed native result.
- The combined inventory/location question returned the location but omitted the inventory answer. Its exact first source retained the external conjunction; the semantic question matcher did not remove that separator. Automatic state checks alone missed the missing answer.
- The hypothetical movement question preserved location but gave scenery instead of directly explaining the nonexecution boundary.
- Both models selected restoring the beacon with the carried charm and learned alignment. The method guard incorrectly classified the knowledge prerequisite as another material tool. The follow-up question was also left inside the physical source.
- The prayer's saved effects were correct, but its canonical text described kneeling while the saved posture remained standing. This was an authored outcome/state mismatch, not an invented composition fact.

No accepted extra physical or sensory operation was found in the Qwen cohort. Its four repair responses repeated the initial semantic proposals; none repaired a blocked action. The adjacent crouch-plus-conceal normalization was not exercised by a native proposal here. Positive cases retained exact promises, protected nested reports from execution, answered current lantern state, read the chart, silenced the bell, opened the hatch without descending, preserved the charm, and withheld unsupported historical equipment claims.

## Segments and controls

Qwen's first report attempted fourteen turns and then timed out while pairing the ninth independent browser context, before either H05 turn was submitted. The raw record captures the pairing wait timeout, not the pairing HTTP response. The host's eight-attempts-per-minute rule and the short elapsed run support a rate-limit explanation, but that specific response was not directly captured. Only the two previously unattempted H05 turns were then run in a separate report. Original failures and predecessor states were not replaced, and attempted gameplay was never rerolled.

Gemma deliberately used two groups of eight and one scenarios, using the unchanged runner's existing case selection. Its first segment completed fourteen turns, and its warm continuation completed H05's two turns. The source and fixture were unchanged across both models and all segments.

The eight fixed composition controls are deterministic validator/renderer checks, four supported and four invalid. They make zero native calls and are not a critic-accuracy or gameplay-success score. Qwen executed them once after its continuation. Gemma executed them in both segments: sixteen executions represent eight unique controls and eight duplicates, with no additional coverage credit. The model-wide cap remained forty-eight native calls; each used twenty-five.

## Integrity and preservation

Independent analysis passed 1,507 per-segment assertions plus all cross-segment uniqueness and call-limit checks. It reconstructed the production interpreter using the actual captured first and repair responses, verified complete prompt/schema equality, replayed every canonical result against its actual predecessor, checked confirmations and save continuity, and regenerated every composition context and rendered answer. This establishes provenance and application consistency; it does not assign a semantic pass percentage.

The first analyzer syntax error and its initial false comparisons caused by JSON's omission of optional `undefined` fields are preserved separately from the corrected audit. Source, fixture criteria and raw results were not changed to resolve those analyzer issues.

The accompanying archive contains the frozen source and evaluation bundle, four complete native reports, all application-gate attempts and logs, model ownership/cleanup receipts, deterministic controls, individual timing statistics, independent action/narration reviews and integrity analysis. Only models loaded by this evaluation were unloaded; the existing model service, live game host and player saves were preserved.

Subsequent repairs require their own source identity and fresh execution. These v0.9.0 failures are not rescored by tests of later code, and this comparison does not qualify arbitrary generated prose, the unimplemented World Bible, sustained play or physical Safari.
