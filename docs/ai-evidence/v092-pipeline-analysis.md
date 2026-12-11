# v0.9.2 native PC gameplay results — December 11, 2026

Qwen completed all 24 submitted turns without a native error. Manual review found 22 complete answers and two fresh follow-up turns with missing information. The typed question repair fixed the previous inventory/location and lantern/chart regressions, but unfamiliar question wording still exceeded its fixed grammar. v0.9.2 therefore did not qualify as complete AI gameplay. The subsequent read-only AI question interpreter is a separate implementation, not a reinterpretation of these results.

## Frozen candidate and application evidence

- Source commit: `0419f2e6431a4a38f690e88cb25d1292368e1269`.
- Tree: `da090b352aa0089547b3202aef060c5eb2fab088`.
- Aggregate SHA-256 of 38 exported source files: `ea3b8fc160941ca3bdb23b53173ff4482d2833abf6570dd0c596a79e2ae4da43`.
- Fixture SHA-256: `e31c5d5f625df9be94ce79938e811ec195c1aa620e730d5e83ec27134ff1f477`.
- Evaluation freeze SHA-256: `e86bd38953e87904e4bb565788b524d0a2360e781c0053272254dfcb9faf25a8`.

The candidate passed 762 integrated Node tests, with all 84 source/test files unchanged during the run. The first integrated run's six question compatibility regressions and one obsolete version assertion are preserved alongside the corrected final run. The exact candidate passed the Windows preparation, build and browser gate, and [GitHub quality run 48851215331](https://github.com/hdog960/The-unwritten-realms/actions/runs/48851215331). The preparation gate passed 49 checks. Browser application checks used explicit model doubles and made no native inference calls.

The native evaluation used Windows Edge at a mobile viewport, the real PC host, actual production planner and composition, and the installed `qwen3.5:9b` package on Ollama 0.40.21. The verified model digest was `56671c2ab9385f9cfcb404638e32cd62d88e3501d44822208363c010179a3c90`. This was not a physical Safari test. The first segment began with no loaded model; the continuation retained the evaluation's Qwen model. No request was manually rerolled.

## Observed results

| Measure | Result |
|---|---:|
| Unique submitted and completed turns | 24 |
| Known regression turns | 20 |
| Privately authored fresh turns | 4 |
| Complete useful answers, manual review | 22 |
| Native initial interpretation calls | 14 |
| Eligible production correction calls | 1 |
| Native composition calls | 24 |
| Total native calls | 39 |
| Successful HTTP 200 responses | 39 |
| Native or application turn errors | 0 |
| Turns adding selected public detail | 15 |
| Valid empty compositions | 9 |
| Interpreted plans requiring confirmation | 8 |
| Median observed whole-turn time | 2,530 ms |
| Median composition request time | 675 ms |
| Observed whole-turn range | 708–10,521 ms |

The timings include evaluation instrumentation and synthetic confirmation when required. The slowest turn was the first cold-load turn. They do not establish physical phone or sustained thermal performance. Qwen completed both segments below the predeclared 72-call ceiling. The optional Gemma model was not run again after its separately preserved v0.9.1 CUDA out-of-memory failure.

All twenty known requests were complete on manual review. The previously failing J01 inventory/location question now listed the actual possessions, money and location after crafting. The J02 lantern/chart question now answered both the burning lantern and the unread chart. The cover action used one eligible production correction: an initial crouch-only proposal was rejected before any state committed, and the correction established the requested concealment. The follow-up used that actual cover.

## Fresh question failures

The fresh charm pickup succeeded, added only the charm, and preserved the chapel location. Its follow-up was:

> List the possessions I have with me. In which place am I standing?

The inventory portion correctly listed the possessions and twelve crowns. The location portion returned the honest unrecognized-question fallback, despite the location being present in authoritative state. It did not move the player. This is an incomplete answer, not a successful location response.

The fresh chart-reading request correctly studied the chart while leaving the signal lantern untouched. Its follow-up was:

> What have I already learned from that chart? Has the lantern been lit?

Both questions returned an unrecognized-question fallback. The chart had actually been read and the lantern was unlit. Neither requested fact was answered. The model faithfully rendered the incomplete canonical result; narration fidelity did not repair the engine's answer-selection gap.

One automatic assertion also failed on the preceding chart-reading turn, for a separate representation reason. The fixture demanded `flags.towerSignal === false`, while the authored starting state had no `towerSignal` property and the action correctly left it absent. There was no lighting operation and the actual lantern remained unlit. The original fixture and failure are preserved. A later evaluation may explicitly replace that assertion with preservation of the original field, before its own freeze, while retaining the exact request and all other acceptance criteria. That correction cannot rescore these original reports or erase the two semantic failures.

## Integrity, narration and remaining scope

The combined reports passed 1,134 segment integrity checks and four aggregate checks. These validate source identities, actual predecessors, native/bridge request and response provenance, production replay, confirmations, saved state, canonical rendering and counts. They do not certify complete answers. Sixteen fixed deterministic composition-control executions represent eight unique controls executed in both segments; those controls made no native calls.

All 24 completed compositions retained the canonical result and selected only whole offered public facts. Fifteen added details and nine validly selected none. The UI displayed the canonical block once. An incomplete canonical answer remains incomplete even when its rendering checks pass. Minor redundant arrival prose remains a presentation limitation.

After the tail completed, cleanup unloaded only the evaluation's owned Qwen model and verified that the loaded-model list was empty. The Ollama service and unrelated processes were left running. No model weights or global runtime settings changed.

The [complete evidence archive](v092-full-pipeline-evidence.zip), companion manifest and receipt preserve both native reports, exact source and evaluation files, application gates, transfer receipts, first and final Node results, independent reviews, integrity audits and cleanup. v0.9.3 addresses the newly exposed architecture gap with a bounded read-only AI fact-selection step. Physical Safari, extended gameplay, unrestricted generated prose and the broader World Bible remain separate unqualified work.
