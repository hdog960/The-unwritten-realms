# v0.9.1 native PC gameplay results — December 11, 2026

The action repairs worked in the reviewed cohort, but the complete experience did not yet qualify. Qwen completed all twenty attempted turns without a native runtime error; two fresh follow-up questions still omitted requested information. Gemma completed fourteen turns, then its next native request failed with a directly recorded CUDA out-of-memory error. Neither state checks nor exact narration rendering are a substitute for complete, useful answers.

## Frozen source and application checks

- Commit: `88e2d53d6522f28e0ceb4058f61885717c582ea0`.
- Tree: `56ad1c445255ab7ddda14aababdcac2792cd3e8e`.
- Aggregate of 37 exported source files: `dd7ab79dc868b650e1d3c37579dd94dab27e1158b724971d011609626b4baa7c`.
- Fixture SHA-256: `6a140c9f00bdad8013a45ecf81f970ad0463826e520a5b3b888507620eaf0333`.
- Evaluation freeze SHA-256: `91b9f4f9d4f2baec2099a80741cedf492280f88c5878f987683d4ca8e39c9632`.

The application passed 743 Node tests, the frozen Windows preparation/build/browser gate, and GitHub quality run [48845215463](https://github.com/hdog960/The-unwritten-realms/actions/runs/48845215463). The separate precommit Windows diagnostic passed too. A first local test run with an obsolete startup-version expectation is preserved separately from the corrected final test result. These application checks used explicit model doubles where appropriate; they did not supply the native responses below.

The native run used the actual production browser, PC HTTP host, action interpreter, single eligible correction and composition renderer. Windows Edge used a mobile viewport on the MSI. This is not physical iPhone/Safari execution. Ollama was 0.40.21; installed model digests were verified before dispatch. Sixteen turns were unchanged known regressions and four were privately authored fresh turns. Each turn had one player submission; no failed request was manually rerolled.

## Observed results

| Observation | Qwen 3.5 9B | Gemma 4 12B text derivative |
|---|---:|---:|
| Attempted unique turns | 20 | 15 |
| Completed application turns | 20 | 14 |
| Useful complete answers after manual review | 18 | 14 of 14 completed |
| Native initial planner calls | 12 | 9, including the failed request |
| Permitted production correction calls | 1 | 0 |
| Native composition calls | 20 | 14 |
| Total native calls | 33 | 23 |
| HTTP 200 responses | 33 | 22 |
| Native failures | 0 | 1 CUDA out of memory |
| Added public details | 13 turns | 3 turns |
| Fixed follow-up only | 0 turns | 6 turns |
| Valid empty composition | 7 turns | 5 turns |
| Median completed whole-turn time | 2,595 ms | 3,851 ms |
| Median composition request time | 646 ms | 1,003.5 ms |

The whole-turn medians include evaluation instrumentation and synthetic in-game confirmation when required. First segments began with no loaded model; continuations retained their owned model where it remained available. These timings are not a sustained thermal or phone-performance guarantee. The model-wide ceiling was sixty native calls; both stayed below it.

Qwen's sixteen known-regression turns were complete and useful. Its first cover proposal still selected only crouching, but the engine rejected it without committing state and the single production correction correctly established concealment at the requested reeds. The next turn used that actual cover. Travel followed by an arrival question, branch pickup and subsequent inventory/location questions, standing prayer, hatch opening without descending, lantern and chart actions, and beacon restoration with the retained charm all worked. Reports, quoted instructions and restrictions did not turn into extra physical actions.

The two new physical requests also worked: crafting the spear and lighting the lantern. Their fresh follow-up questions exposed remaining canonical answer defects:

- **J01:2:** “Which things are in my pack at present, and what place am I in?” produced two copies of the forest description. It did not answer the inventory, money or current-location question directly even though those facts existed.
- **J02:2:** The two-part lantern/chart question answered the lantern state but omitted whether the star chart had been studied. The real `towerLore` flag was false. The question did not study the chart, but its requested answer was missing.

Both failures passed the old state-only assertions because asking correctly left material state unchanged. Independent action and narration reviews found the missing content. The subsequent v0.9.2 question resolver is a separate implementation; it does not rescore these original outputs.

## Narration and presentation

All 34 completed composition responses preserved the complete canonical result, selected only offered whole public facts and displayed the canonical result once in the UI. Qwen's review passed 200 exact rendering/card/UI assertions; Gemma's first segment passed 140. These are fidelity checks, not a semantic success score: faithfully rendering an incomplete engine answer remains incomplete.

The five empty selections in each first segment were labeled honestly. Qwen's tail added two more empty selections. No arbitrary model prose became a world fact. One arrival response still repeated the same scene paragraph within the authored canonical result; related optional tracks/smoke details also repeated subjects. This is a remaining verbosity limitation, distinct from the removed duplicate “What happened” UI block. The full unrestricted storyteller remains outside this composition contract.

## Gemma runtime failure and incomplete coverage

Gemma completed the first fourteen known turns with the same canonical answers as Qwen and no material answer omission. On H05:1, its first tail request returned HTTP 500. The captured Ollama log records `CUDA error: out of memory` at 12:31:28 CST, followed by expiring loaded models and terminating the worker. Immediately before failure, the log reported thirteen prompt-cache entries totaling approximately 6,485 MiB. The log establishes the OOM; it does not isolate one configuration variable as its sole cause.

No canonical result or composition was completed for that failed turn. The remaining five tail turns were never attempted, including all four fresh turns. The failed request was not resubmitted. Gemma is therefore not qualified for sustained gameplay on this configuration, and the next development playtest keeps the existing Qwen default. No model weights, global Ollama settings or unrelated processes were changed to conceal the failure.

## Integrity and preservation

Qwen's combined segments passed 973 provenance/replay assertions and four cross-segment checks. The original analyzer's Gemma-tail run assumed every upstream JSON body contained a model name; the real HTTP 500 error envelope did not. That failed audit and its original script are preserved separately from the corrected error-envelope-aware audit. The corrected combined audit passed 1,675 per-segment assertions and eight cross-segment checks while retaining the native failure and five unattempted turns. This provenance result does not convert those turns into successful gameplay.

Eight fixed composition controls are deterministic application checks with no native calls. Qwen executed them in both segments: sixteen executions represent eight unique controls plus eight duplicates. Gemma executed eight controls after its first segment and none after its failed tail. Source and evaluation bytes remained unchanged throughout the actual runs. Cleanup inspected only models owned by these evaluations; both were already absent when the final cleanup helpers ran.

The [complete evidence archive](v091-full-pipeline-evidence.zip) includes frozen source and evaluation files, all four original native reports, application gates, source identities, transfers, runtime OOM log, cleanup, independent reviews and audit attempts. The companion manifest records every archived member. Subsequent repairs and their fresh tests remain separate. Physical Safari, extended play and the broader World Bible are not qualified by this evidence.
