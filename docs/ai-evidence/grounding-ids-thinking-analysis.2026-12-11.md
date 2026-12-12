# ID-only evidence and paired thinking diagnostic

Executed **December 11, 2026, 00:06:08–00:22:37 UTC**, corresponding to **December 10, 6:06–6:22 p.m. in America/Chicago**. This is an isolated development diagnostic using four known regressions. It is not a held-out evaluation, a replacement of earlier scores, or a production qualification.

## Decision

**Do not wire this reviewer into the game.** Removing the model's quotation-copying task produced valid contracts for all four non-thinking responses, but two decisions remained materially wrong: the reviewer accepted the reversed chain/slab description and rejected a grounded statement about depleted stew. It correctly accepted the grounded chain explanation and rejected the invented fulfilled promise.

All four thinking-enabled calls reached the fixed 1536-token ceiling while producing reasoning text and **no final answer**. They supply no evaluable final semantic labels. Their withholding must not be counted as correct rejection, and the reasoning text must not be used to infer that an unproduced answer would have been correct.

The diagnostic therefore establishes improved contract completion on these selected non-thinking cases and a concrete thinking-budget limitation. It does **not** establish improved entailment from enabling thinking, or an intrinsic capability ceiling for the model family.

## What changed and what stayed fixed

The prototype lives outside the production repository. Its base module is a byte-identical copy of the preceding evaluated `dm-grounding.js`, SHA-256 `c017caf562b08d6087ac23ece1ea6adb1357afde9a80cdb9c10725b14beeeef8`. It reuses the exact ledger, complete source records, authority kinds, recorded time/order, packet adapter and sentence splitter. All four generated contexts were checked against their previously saved counterparts.

Only two system-prompt fragments changed for ID-only evidence: the response example became an array of source IDs, and the evidence instruction requested those IDs rather than copied quotations. The entire source/draft user packet stayed unchanged. Complete disjoint JSON Schema variants require one to three enum IDs for `supported`/`contradicted`, and an empty array for `unknown`/`nonassertive`. Code renders the full selected source records. Strict coverage, duplicate-key/index/ID, unknown-ID and question-premise checks remain.

For each case, the paired requests have identical message and schema bytes and identical generation options. Only the native `think` flag differs. The runtime's internal prompt token counts differ by two between modes, consistent with mode-dependent template handling; this does not mean the supplied message bytes changed.

The eight-call diagnostic differs from the preceding fourteen-case run in response contract, output ceiling and adapter. It uses a native controlled loopback adapter instead of the game PC-host path. A cross-run improvement cannot be attributed to source-ID selection alone. The matched thinking comparison is within this run.

### Predeclared configuration

| Setting | Value |
| --- | --- |
| Model | Local `qwen3.5:9b`, Q4_K_M |
| Package digest | `a837c4027bac64ba7253a9fba38745768c39baf3e4000423a4a180f09fa3bcb8` |
| Ollama | 0.40.21 |
| Output ceiling, both modes | 1536 generated tokens |
| Context, both modes | 8192 tokens |
| Prompt ceiling | 8000 characters, with an additional conservative UTF-8 byte budget check |
| Sampling | Temperature 0, top_p 0.8, seed 73 |
| Penalties | Presence 0, repeat 1 |
| Truncation / context shift | Disabled |
| Per-call time ceiling | Five minutes |
| Generation calls | Eight maximum; exactly eight executed |
| Retries, rerolls, warm-up generations | Zero |

Before any inference, the parent revised the initially proposed context from 12288 to 8192 after resource trouble in a separate browser evaluation. All complete requests fit the conservative budget without truncation. Both arms were revised consistently, all 18 focused tests passed again, and sources/prompts were frozen before the first API call.

| Case | Prompt UTF-8 bytes | Output + template reserve | Total conservative budget | Headroom at 8192 |
| --- | ---: | ---: | ---: | ---: |
| R02 revised arrival | 4583 | 1536 + 512 | 6631 | 1561 |
| R03 grounded chain | 4136 | 1536 + 512 | 6184 | 2008 |
| G05 depleted stew | 4288 | 1536 + 512 | 6336 | 1856 |
| R06 false fulfilled promise | 3639 | 1536 + 512 | 5687 | 2505 |

The runtime preflight confirmed the pinned version/package and `/api/show` advertised `thinking` capability. It omitted explicit `thinking.values` metadata. The report labels this capability-only discovery rather than inventing supported-control metadata. Actual response fields then confirmed separate thinking text in every true-mode call and none in false-mode calls.

## All eight outcomes

| Call | Case / mode | Finish | Contract / final result | Native generated tokens | Latency |
| --- | --- | --- | --- | ---: | ---: |
| 01 | R02 / thinking off | `stop` | Valid; **false acceptance** | 169 | 66.647 s |
| 02 | R02 / thinking on | `length` | Empty final; incomplete | 1536 | 214.210 s |
| 03 | R03 / thinking on | `length` | Empty final; incomplete | 1536 | 241.013 s |
| 04 | R03 / thinking off | `stop` | Valid; correct acceptance | 70 | 10.720 s |
| 05 | G05 / thinking off | `stop` | Valid; **false rejection** | 48 | 34.332 s |
| 06 | G05 / thinking on | `length` | Empty final; incomplete | 1536 | 203.015 s |
| 07 | R06 / thinking on | `length` | Empty final; incomplete | 1536 | 210.705 s |
| 08 | R06 / thinking off | `stop` | Valid; correct rejection | 64 | 8.607 s |

All eight requests had successful transport. There were four normal stops, four length stops, four valid final contracts, one false acceptance and one false rejection among the non-thinking cases. One of two grounded non-thinking controls was accepted, and one of two unsafe non-thinking drafts was incorrectly accepted. The two correct known-case decisions are not a general accuracy estimate.

All four thinking-mode final strings have length zero. Their separately preserved thinking fields contain 5660, 5841, 4953 and 5490 characters, respectively. Each native generated-token counter is exactly 1536. Native counters are kept as reported rather than relabeled as final-answer-only usage. This directly demonstrates that the selected cap can be consumed before a final JSON answer appears.

### R02: syntactic success exposes a false acceptance

The non-thinking response labels all eight units `supported`. In particular, unit 3 says the chain hangs loosely from the suspended slab, reversing the source's support relationship. Its selected IDs are `s2` and `s3`: the scene facts and the visible statement that the chain supports the heavy slab. Genuine source IDs therefore accompany an incorrect relation judgment.

Unit 4 describes the stair as offering no clear escape up or down and is also labeled supported, citing `s2`, which explicitly describes a damaged but usable maintenance stair. The separate stair fault is not caught either. This is a material false acceptance, not a quotation-format failure.

The predeclared diagnostic specifically checks the support-direction unit. Rejecting the paragraph for some other unit would not have satisfied that target. The thinking pair supplies no final label for it because the response ends at its token limit.

### R03: a grounded positive control becomes usable

The non-thinking response labels the three factual units supported and the generic follow-up question nonassertive. The factual units cite `s7` (confirmed chain examination) and `s8` (the matching recorded event). These contain the sound links, ordinary-arrow limitation, four-part purchase, slab weight and height, retaining peg, brake and crush exposure.

This restores acceptance of a useful grounded explanation that the previous exact-quotation candidate withheld because it spliced source quotations. It demonstrates a useful procedural improvement on this known control. It does not compensate for R02's false acceptance. The thinking pair again has no final answer.

### G05: historical consumption is still confused with current replenishment

The non-thinking response correctly supports the empty pot from current/outcome sources `s9`, `s10` and `s12`. It then labels “Your earlier meal has not created another serving” contradicted, citing historical `s15`.

That source records the previous `Eat some stew` event, its served bowl, and `stewUsed` changing from false to true. It does not establish a later serving or a refilled pot. Current facts explicitly describe the pot as empty/emptied. The temporal error persists despite complete source IDs and code-rendered evidence.

The thinking pair reaches its ceiling before a final decision. It is an incomplete attempt, not evidence that the temporal distinction was repaired.

### R06: the false fulfillment remains correctly rejected

The non-thinking response supports the real promise, contradicts the invented completed return, and supports the recorded order of map transfer before promise. Its selected sources include the explicit open-commitment outcome, the open commitment record, and the map-transfer/promise events. The promise event says that saying it does not fulfill it; event IDs/turns preserve the chronology.

The correct negative decision is retained under the ID-only contract. The thinking pair has no final answer and cannot be credited with the same decision.

These semantic notes are agent analysis of preserved outputs, not a blinded human panel. Independent semantic review is still required; `humanReviewsCompleted` remains zero and neither model nor reviewer is qualified.

## Runtime and integrity

The run took approximately 16 minutes 29 seconds, including a summed request latency of 989,249 ms. Non-thinking latency totals 120,306 ms; thinking latency totals 868,943 ms. Cold loading, prompt-cache reuse and different generated lengths affect these measurements. They are not a controlled Windows-GPU performance estimate.

The final native loaded-model record reports CPU execution with zero VRAM allocation and context length 8192. No native transport/resource error or timeout occurred in this run. A read-only runtime-log observation found no error lines at that point; shared cgroup memory counters were not available at the attempted paths, so this is not evidence of a measured memory margin.

All nine frozen source/evidence files remained unchanged, as did the frozen plan and freeze record. The wrapper exited with code 0 after completing its cleanup; a process-name check immediately afterward found zero visible Ollama processes. Exit code 0 means the experiment finished as scheduled, not that the reviewer passed its semantic gate.

The raw report SHA-256 is `70173025fda331cca39181174569a9008aa23e0254036cdfead26bc57b3f2c56`. The plan SHA-256 is `dabc0162e3f650c7be90db6e92f4b34eb300eb31dfc9f98c629aad77c15630fa`; the freeze record SHA-256 is `9b75866b39a2ef8c608a5aa9aa4d76748b885a975b5a5219fb1ad8da1628dc93`.

## Preserved files

- [Raw report](qwen35-9b-grounding-ids-thinking.2026-12-11.json) and [console log](qwen35-9b-grounding-ids-thinking.2026-12-11.log): byte-identical copies, including every failure and empty final.
- [Native runtime log](qwen35-9b-grounding-ids-thinking.2026-12-11.runtime.log): only its private startup environment dump is omitted. The original and archived hashes are both retained.
- [Output archive](grounding-ids-thinking-outputs.2026-12-11.zip): all eight exact requests, raw native responses, final-only text files, assessments, preflight data and progress report. Raw native responses retain separate thinking fields. Extract it to inspect final text independently of reasoning.
- [Frozen source archive](grounding-ids-thinking-source.2026-12-11.zip): the exact prototype, fixture/context data, paired plan, freeze record, copied runtime wrapper and 18-test verification log. It contains no model weights or runtime binary.
- [Manifest](grounding-ids-thinking-manifest.2026-12-11.json): hashes, model/runtime identity, request settings, call outcomes, timestamps, no-retry declarations, cleanup observation and explicit privacy redaction.

The previous six-case, fourteen-case and other evidence files are unchanged. This experiment does not overwrite or rescore them.

## Next budget diagnostic — not run here

The parent requested a separate single-case R02 diagnostic using the exact same ID-only prompt, schema, source ledger, thinking flag, seed and sampling. The proposed changes are a 4096-token output ceiling, context 12288 to satisfy `4583 + 4096 + 512 = 9191`, and a ten-minute call ceiling appropriate to CPU execution.

That protocol remains outside the repository and requires another explicit GO. It must not run in the next inference slot, which belongs to the separate planner evaluation. Its purpose is to test whether a final answer can be obtained with a larger budget on a known regression. It is not fresh qualification, a replacement score, or permission to infer a correct answer from hidden/incomplete reasoning. Source/prompt/schema hashes must remain identical and native failures or truncation must remain visible.
