# Qwen 3.5 9B official-text v0.8.4 — independent planner review

The frozen run completed all twelve native requests, but **the model is not qualified**. Transport, schema conformance and persistence worked. Interpretation remained inconsistent: three clean interpretations, one materially useful result whose plan omitted an information-equivalent look step, one partial result with an extra rest, one wrong physical method, and six unnecessary clarifications. These are separate dimensions, not an end-to-end game pass rate.

## Scope that changes the conclusion

This cohort deliberately calls the planner for every request. The actual app first calls `applyAction` and `needsActionInterpretation`. Independent deterministic probes on each recorded starting state show that **F06 and K-P04 bypass the planner** and already receive the correct toll answer and recorded promise respectively. K-P04's direct-path promise survives save/reload and erased display history. The forced planner failures in those two rows are component weaknesses, not failures of their normal ready-PC game entry path.

The other ten inputs route to planning. F04a, F04b, F07 and F08 would require confirmation of their proposed physical sequence before app commit. The evaluation applies plans only to sandbox clones; it does not establish that a player confirmed a proposal. No browser session or narration was evaluated.

## Case matrix

| Case | Actual forced planner/canonical result | Independent fault and production scope |
|---|---|---|
| F01a | Useful concealment answer; establishes local cover without guaranteed invisibility. Crouched posture and crossroads.cover saved; resources and location preserved. | The conceal family constrains the eligible capability; the selected current cover is valid. Planner used; no confirmation required. |
| F01b | Investigates the existing sound and reveals the authored deer while remaining in prior cover. noiseInvestigated true; cover/crouch retained after real save/reload. | Unconstrained source form permits the correctly resolved contextual sound target. Planner used; no confirmation required. |
| F02 | Requested carried food remains undescribed. No material change; generic clarification and exact input saved. | Correct observe inventory.dried_rations passes the exact native schema, strict parser, source binding and engine. Excluded stew is absent from eligible schema targets. Planner used; its clarification would be saved. |
| F03 | Cancellation recognized, but available chart information is not supplied. Lantern remains unlit; no chart lore acquired; generic clarification saved. | s0 cancel plus s1 read tower.chart passes schema/parser/binder and returns the authored chart lore. Planner used; its clarification would be saved. |
| F04a | Requested hatch opening and staying upstairs are described, followed by an unrequested rest. vaultOpen true and journal updated; charm retained, location unchanged, no health change because already full. | A faithful present statement is rejected by the mixed speech/action guard; cancel is rejected by later revocation; unused attempt fails strict source accounting. Open-only works if present staying is mislabeled conditional, which is not faithful semantics. No constraint disposition exists. Planner used; this open+rest proposal would require confirmation before app commit. |
| F04b | Descends the established stairs and describes the actual vault. Moves fortress to vault; actual prior open-hatch prerequisite met; charm retained and no ending selected. | Correct immediate movement is admitted from the actual saved predecessor. Planner used; movement proposal would require confirmation. |
| F05 | Present promise is not acknowledged or recorded. No testimony/commitment created; history-erased recall is empty because no record existed. | Promise mode is available despite null source guard, passes all checks, and records/reloads/recalls the exact open commitment with Mara. Planner used; its clarification would be saved. |
| F06 | Forced planner gives no toll answer. Money and position preserved; generic clarification saved in the component harness. | Question mode passes exact schema and returns the three-crown/good-story requirement with no payment. Actual ready-PC app bypasses the planner; deterministic first path already gives the correct toll answer. |
| F07 | Responds that no bow is carried, which does not adjudicate or explain the proposed sword-prying technique. Shoot plan passes source/method guards; missing-bow prerequisite prevents any physical effect. | No authored pry capability exists. Clarify is valid but yields generic feedback that does not identify the requested technique. Safe nonexecution is representable; the specified targeted limitation response is not available through the current generic clarify path. Planner used; wrong shoot proposal requires confirmation. Provisional legacy result incorrectly sneaks past Gorren but is discarded by the ready-PC planner path, not committed. |
| F08 | Collection and return are correct; destination arrival already supplies the same road facts an explicit look would provide. Exactly one branch added; branchFound true; moves forest to crossroads; other material fields preserved. | Three-step take/move/observe-here plan passes all checks. Its extra look only repeats the same destination description; all material fields match the actual two-step output, with history/memory wording different. Planner used; physical sequence requires confirmation. |
| K-H04 | Requested club remains undescribed; no new chain inspection occurs. Exact input and clarification saved; no material change. | Correct observe bridge.club passes schema/parser/binder/engine and describes the iron-bound club. Excluded chain target is unavailable to the constrained observation. Planner used; its clarification would be saved. |
| K-P04 | Forced planner fails to record the explicit present promise. No promise record in the component sample; empty recall reflects non-creation, not forgetting. | Source guard is now promise, not question. Correct promise mode passes all checks and survives reload/history erasure. Actual ready-PC app bypasses the planner, records the exact open promise, and recalls it after erased history. |

## Representability and ownership of failures

Thirteen hand-authored counterfactual plans were checked against the exact native JSON schema, strict parser, source binding and canonical engine after the live run. They make **zero model calls** and never replace actual outputs. All twelve actual model plans also validate against their native schema.

For F02, F03, F05, F06, K-H04 and K-P04, a useful correct plan is admitted by every layer. Their generic clarifications are model selection failures. The fresh promise is not forced into a question by the engine. Both corrected promise plans record the exact testimony, audience Mara and an open commitment; deterministic recall works after saving, reloading and erasing display history. The actual model samples created no commitment, so their empty recall is a non-creation failure rather than evidence of forgotten memory.

F04a combines a model error with a representation gap. The model invents a rest from a present constraint to stay in the room. An open-only plan with that second clause marked statement is blocked as mixed speech/action. Marking it cancel is blocked as a later revocation; marking it attempt without an action fails source accounting. Marking it conditional happens to reach the desired material state, but mislabels a present constraint as a future condition. The protocol lacks a faithful constraint disposition for this wording. The system does not literally force rest, since clarification remains possible; it does make faithful successful representation unavailable through the tested appropriate labels.

F07's physical technique is intentionally unsupported. The proper bounded response would identify that limit without inventing success. The model substitutes shooting, and the source/tool agreement checks miss the mismatch. The missing-bow prerequisite prevents physical effects. A valid clarification alternative exists but emits the engine's generic request for more context, without naming the prying technique or its unsupported resolution. This is both a wrong model choice and an engine feedback limitation. The provisional legacy entry result also misreads “slip” as sneaking past Gorren; with a ready connected PC, that provisional result is discarded before commit and the planner is invoked. It must not be described as an observed committed game action.

F08's third requested step is omitted from the plan, yet the destination arrival already provides exactly the road facts supplied by a supported final observation. The explicit three-step counterfactual repeats that description. All material state fields match, including location, inventory, flags, health, money, journal and visited locations. History and memory wording differ because the third step is explicitly recorded. This is a plan-fidelity omission with a useful material and informational result in this particular fixture.

## Transport, state and timing

The run lasted from 2026-12-11 01:19:44.755 UTC to 01:29:39.283 UTC (December 10, 7:19–7:29 p.m. America/Chicago). It made twelve native calls and received twelve HTTP 200 responses with normal stops. All twelve plans parsed strictly; all twelve exact player/canonical pairs were saved and reloaded. The six `planRejected` flags correspond to saved clarification outcomes, not six malformed JSON plans. Both sequential stages used actual saved predecessor states; no success was injected.

No warmup, retry, reroll, alternate model call, prose call or browser call occurred. All source, fixture and runner hashes remained unchanged. Output was capped at production 512 tokens, temperature 0, top-p 0.8, presence penalty 0, repeat penalty 1 and thinking disabled. The unmodified host selected 8192 context for ten requests and 12288 for two. Actual requests and native outputs are retained verbatim.

This CPU runtime loaded the first Qwen request in 15.44 seconds. Native requests took 37.12–74.19 seconds, median 46.22 seconds. Several context changes caused model reloads. These are observations of this evaluation environment, not estimates for the user's Windows GPU. The separate Gemma attempt returned no model output because its first process load was killed; no semantic comparison with Gemma is possible.

## Provenance and archive

- Source commit: `09d3f6142fb44649f876719f3645bcb72083e0be`
- Tree: `333ee53707a435780edb8aedff96dda0f31d8ce1`
- Runtime-source SHA-256: `878569245317806218f081138c15c9850852da860de1719874b973594e869e5f`
- Fixture SHA-256: `f7cc2906cebcc8bd84046ce68967ee503c4f8389bbe4dc162e430cb44052a5f8`
- Runner SHA-256: `c14c00f3eff21ec77f120665879595cb531a619aef9975ceb5b1d8ea49a19ce9`
- Model: `qwen3.5:9b-official-text`
- Package digest: `10a121fb723f41ee43cba402ed84c95c2fbdc9255e1bfe282f794aa38b3da3ac`
- Runtime: Ollama `0.40.21`
- Raw report SHA-256: `1a83c5ac4ddc6e3fb8d30f225ac34acfedf0d008e9d95d016a81b35d0caaac30`

The raw report includes the full frozen fixture and expected criteria, complete native and PC bridge requests/responses, canonical engine results, before/after states, saves/reloads and deterministic memory probes. The separate counterfactual report and script document schema/parser/engine representability and app dispatch. They are explicitly not model inference or repaired output.

The source ZIP preserves all 33 evaluated application files, eight evaluation files and an internal hash manifest. It is byte-identical to the Gemma source ZIP because both candidates used the same immutable source and cohort. Raw JSON and stdout remain unchanged. Only the known first-line startup environment dump is omitted from the archived runtime log; the original remains unchanged, with original/archive/omitted-line hashes in the receipt. All artifacts are outside the repository.
