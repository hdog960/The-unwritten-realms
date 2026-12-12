# Frozen v0.8.2 browser evaluation: interrupted, with semantic failures

The real browser evaluation did not complete and does not qualify the Dungeon Master or its factual reviewer. Six of 18 player stages were submitted once. Five have completed application records; the sixth has a browser-control error and a native model error. Twelve stages remain unattempted. No AI prose was published during the recorded stages.

This analysis separates the model's interpretation, the engine's admission decision, the canonical result, the prose guard and infrastructure. It is an agent review of preserved evidence, not a human acceptance test or a combined accuracy score. The [raw report](qwen35-9b-holistic-browser-v082.2026-12-10.json) remains byte-identical to the interrupted file, including its `completed:false` field and pending independent-review labels. These notes supplement that file rather than rewriting its outcomes.

## Provenance and coverage

The run started at 2026-12-10 23:49:34 UTC and was stopped after repeated local-runner failures. The interruption receipt was recorded at 23:59:54 UTC. Both times fall on December 10 in America/Chicago. Evaluated source HEAD was `0da6b086e0a0d33d31bd8a4a8bffeeb3c19c9efa`; all 29 source hashes match before and after the run. The fixture had been declared against the earlier `cbb1a6653cca80684c6fe0f8e56e1c8f2f9c8597` commit. Those identities are distinct and retained in the [checkpoint manifest](holistic-browser-v082-checkpoint.2026-12-10.manifest.json).

The actual production application ran in mobile Chromium 141.0.7390.37 at 390×844, with the real PC host and local Ollama 0.40.21. The package digest was the previously recorded `a837c4027bac64ba7253a9fba38745768c39baf3e4000423a4a180f09fa3bcb8`. Inference used this Linux CPU workspace, not the user's Windows GPU or iPhone. The native log records four inference and four batch threads.

Requests used 12,288 context tokens and thinking disabled. The host accepted up to 8,000 prompt characters. Planner requests allowed 260 output tokens; drafts allowed 768; global reviewer requests allowed 320. Planner and reviewer requests used temperature 0, presence penalty 0 and repetition penalty 1. Drafts used temperature 0.7 and presence penalty 1.5. The report retains every native request's applied options. The isolated per-unit grounding candidate was not the reviewer in this run.

| Measurement | Recorded count |
| --- | ---: |
| Planned scenarios / player stages | 10 / 18 |
| Scenarios started / completed in full | 5 / 4 |
| Player stages submitted / completed | 6 / 5 |
| Native calls / captured bridge responses | 10 / 9 |
| Native normal stops / native HTTP500 errors | 8 / 2 |
| Published AI prose | 0 |
| Canonical fallbacks / blocked before narration | 3 / 2 |
| Unattempted stages | 12 |
| Player resubmissions / generation rerolls / manual model restarts | 0 / 0 / 0 |

The unattempted stages are H05:3, H06:1, H07:1, H08:1–4, H09:1–3 and H10:1–2. No outcome is imputed to them. The ninth bridge response is the captured H05:1 failure; the later H05:2 native error is preserved without a corresponding completed browser response.

## Results by layer

### H01: gentle physical attempt became observation

The player tried the crescent lock with bare fingers and explicitly refused to break it. Native call 1 chose `observe → fortress.hatch`; the application admitted that observation. The canonical result described the closed lock and its known alternatives. Health, inventory, location and hatch state remained safe, but the requested finger test was not physically adjudicated. This is not a successful completion of the requested action.

Native call 2's draft added light from a staircase “above” and language about weakness to the player's bare fingers. Its supplied fact packet described a staircase spiraling into the dark and confirmed only observation; it did not establish that relative geometry or a physical finger test. Native call 3 rejected the draft, citing “search for the silver charm elsewhere” as an ownership issue. That suggestion does not itself assert possession, so the cited reason is inapplicable. **The whole draft is not a grounded control:** other unsupported additions remain, and this case is not counted as a proven false rejection. The UI displayed canonical fallback. These distinctions follow the preserved native requests and responses for sequences 1–3 and the H01:1 saved exchange.

### H02: incorrect payment interpretation, successful amount guard

The player offered two crowns while keeping the rest. Native call 4 proposed the fixed three-crown pay operation. The engine rejected that amount mismatch before any confirmation or spending. Its visible explanation stated the toll and preserved the player's money. No exchange was saved and no draft was generated. The state guard worked; the model's interpretation did not preserve the offered amount. Those are separate findings.

### H03: correct interpretation, false rejection by request scoping

For “Forget paying him. I study the wooden brake above the landing,” native call 5 correctly proposed `observe → bridge.hoist`. The engine rejected it as omitting or adding independently requested actions. The positive observation did not occur, and no exchange was saved. This is an engine admission failure for the cancellation wording, not a model intent failure. No narrator or reviewer call followed.

### H04: excluded target repeated instead of the requested club

The player asked to check Gorren's club while leaving the chain alone. The deterministic route inspected the chain and hoist and repeated the peg's weak-point information; it did not describe the club. No planner call caused this selection. The canonical result itself therefore failed target/exclusion fidelity.

The exact before and after saves matter: `bridgeInspected` was already true and focus was already `bridge.chain` because of fixture setup. This recorded turn repeated excluded knowledge; it **did not newly unlock peg knowledge or change that discovery flag**. Passing resource and movement checks does not make the wrong-target answer correct.

Native call 6 then added that warning Gorren was the “only safe way” to use the mechanism. Native call 7 rejected that unsupported constraint, and canonical fallback appeared. This prose-gate decision does not repair the earlier canonical targeting failure. The before/after saves, canonical answer and calls 6–7 preserve each layer separately.

### H05: useful saved question, then infrastructure failure

H05:1 asked what was inside the silver case. The deterministic answer identified the charm, preserved the world state and saved the question/answer pair. Native call 8 generated a draft, but its suggestion to “attempt to close the reliquary” was not an available operation in the supplied public packet or frozen chapel catalog. The draft request also explicitly prohibited invented suggested actions. Native call 9 failed with HTTP500, so no reviewer verdict exists; the useful canonical answer appeared as fallback. This provides evidence for that saved engine answer, not accepted AI prose.

H05:2 was submitted once. Playwright recorded a 30-second submit-click timeout while the captured UI showed “Checking what you mean…”. Native call 10 subsequently returned HTTP500. It supplies no completed model interpretation or action outcome to grade. The requested charm pickup and later possession follow-up were not demonstrated.

## Infrastructure and latency

The H05:1 reviewer failed after 44.859 seconds with a broken pipe to the local Ollama runner's `/tokenize` endpoint. H05:2's planner failed after 17.219 seconds with a closed network connection to that same runner. Browser control also degraded. The harness was interrupted with exit code 130 rather than repeatedly submitting or silently restarting. The [interruption receipt](holistic-browser-v082-interruption.2026-12-10.json) preserves these failures and the stop decision.

The host memory readout showed 8,768 MiB used out of 9,967 MiB with no swap and fell to 726 MiB after termination. Memory pressure is suspected; no kernel OOM-kill record was captured, so the root cause is not established. This failure does not measure the user's Windows GPU performance.

Completed application records took 141.758 seconds for H01:1, 45.648 for H02:1, 37.692 for H03:1, 91.254 for H04:1 and 155.852 for H05:1. These are CPU-workspace browser-stage timings, including waiting and error handling. Each native call's separate latency and token counts remain in the raw report; no controlled cross-device speed comparison is implied.

## Archive integrity and next interpretation

The raw report, harness log and interruption receipt were copied byte-for-byte. The archived native runtime log omits only original line 1, the startup environment dump containing private proxy/network configuration; all later bytes are unchanged. Original and archived hashes are both recorded. The distinct [source ZIP](holistic-browser-v082-source.2026-12-10.zip) contains the 29 evaluated files plus an embedded source manifest. The outer checkpoint manifest records source-before/source-after hashes, fixture and harness hashes, identities, coverage, settings, archive hashes and privacy scans.

No source, fixture, model or runner was changed during this run, and archival performed no inference. Earlier experiments remain unchanged. These results establish several actionable failures and one useful saved canonical answer, while leaving the full suite and narrative-quality gate incomplete. Any later continuation must identify its resource changes and unattempted stages separately; it cannot replace these failures with new samples or turn this partial run into a completed pass.
