# Real local inference evidence

Research and execution date: **December 10, 2026**.

This directory records actual local CPU model generations, not mocked model responses. No hosted inference API, API key, paid account or paid inference service was used. The model weights and the CPU runtime were downloaded from their publishers or the llama.cpp maintainers.

**A free local PC inference path now works through the real game bridge. No tested configuration has earned broad Dungeon Master qualification.** Five models completed the same 12-case diagnostic suite, and a stronger Qwen3.5-9B model completed six selected critical cases. All exposed material grounding problems. Separately, Qwen3.5-9B running in real Ollama with the production game context correctly explained the chain mechanism and recalled an open promise after save/reload with chat history erased. Its arrival narration still invented geometry, and its structured interpretation exposed a canonical-target mismatch. A required two-request retest demonstrated that explicit target IDs fixed that interpretation defect and explicit position facts fixed the east/west placement, while material narration mistakes remained. The successful requests prove a working local integration and two useful grounded answers, not a solved narrative-quality problem.

A subsequent six-case trial of a same-model factual reviewer rejected all four bad drafts **and both grounded controls**. That reviewer is also unqualified: zero false accepts in this small set does not establish a useful gate when it accepts nothing. The remaining narration errors and demonstrated false rejections keep the DM release-quality gate blocked.

These are tests of a particular backend, prompt, quantization and generation configuration. They do not establish an intrinsic ceiling for a model family, do not measure broad intelligence, and do not qualify Safari, WebGPU, WebLLM or any iPhone.

## What was executed

The primary comparison uses the same public 12-case development suite from `ai-benchmark.js`: six structured intent cases, five factual/dialogue answers, and one arrival description. Two additional prose probes ask about shooting the chain and finding three noncombat approaches after the slab has already been lowered. The latter are recorded separately and do not affect the 12-case lexical score.

| Model | Actual downloaded artifact | Exact intent tuples, out of 6 | Lexical checks, out of 12 | Main finding |
|---|---|---:|---:|---|
| SmolLM2-360M-Instruct | Official HuggingFaceTB Q8_0 GGUF | 0 | 4 | Reverses a promise, contradicts the lowered slab, loops and leaks private knowledge |
| Qwen3-1.7B | Official Qwen Q8_0 GGUF | 1 | 4 | Better isolated answers; still denies the chain's supplied material and leaks a secret |
| LFM2.5-1.2B-Instruct | Official LiquidAI Q4_K_M GGUF | 3 | 6 | Some useful intent distinctions; misses equipment constraints and invents side-story facts |
| Qwen3.5-0.8B | llama.cpp maintainers' Q8_0 conversion | 1 | 3 | Material entity confusion, invented scenes, changed geometry and wrong obligations |
| Qwen3.5-4B | llama.cpp maintainers' Q4_K_M conversion | 1 | 6 | Better sentences and some correct direct answers; still reverses bow possession and invents quest clues |

**Neither numeric column is a quality pass rate.** Exact intent matching includes disagreements over the schema's action label that may be harmless when the question/speech type is preserved. Prose scoring uses lexical checks that can both miss contradictions and reject valid inflections. Every response received a separate semantic review by the research agent; a second agent independently reviewed the principal prose outputs. This is agent review, not a blinded human panel or a player acceptance test. Reports therefore keep `humanReviewsCompleted: 0`, `humanReviewRequired: true`, and `modelQualified: false`.

### Configuration and machine

- Runtime: official `ggml-org/llama.cpp` Linux x64 release **b13146**, commit **ade310008**; the runtime identified itself as `1.1.1-dev` build 13146.
- Execution: CPU only, zero GPU layers, four inference threads, four batch threads, one request at a time per model process.
- Host visible to the process: Linux x64, AMD EPYC 9V74 CPU, nine visible logical CPUs, approximately 10.45 GB total RAM. This is shared virtual infrastructure; latency is an observation from this session, not a controlled hardware comparison.
- Context: 4,096 tokens. The quick-suite requests were far smaller; reported prompt counts are retained per case.
- Sampling: temperature 0, seed 73, thinking disabled, prompt cache reuse disabled in requests. Identical seeds do not promise identical output across backends or quantizations.
- Intent output: JSON schema constrained decoding, with allowed types/actions/entity IDs. This ensures syntactic form, not semantic correctness.
- Prose: unconstrained text. No other model rewrote, repaired or graded the responses before the raw text was saved.
- Primary output ceilings: 96 tokens for intent, 200 for each direct answer/dialogue, 320 for the 120–180-word arrival scene. Additional manual probes allow 220 and 240 tokens.

Model artifact sizes, repository revisions, expected hashes and verified local hashes are in the provenance files. The model files, binary runtime and caches are deliberately outside this repository.

## What the failures mean

The player's chain complaint is reproduced in several different forms. The 360M model recognizes that a chain supports a slab, but then contradicts its visibility repeatedly. Qwen3-1.7B explicitly denies that a supplied iron chain is iron. Qwen3.5-0.8B reverses which object supports which and changes the suspended slab into one resting on the landing. These errors happen with the relevant facts already present in a short prompt; simply increasing the memory window does not by itself fix them.

Persistent state also needs stronger protection than a summary. In one response, 360M says Mara owes the player a promise instead of the player owing Mara the return of her bow. In another, it says the slab is still over Gorren even though the current event record says it was safely lowered. A05 passes the original lexical checks because it contains a ground/lowered term and avoids the precise forbidden wording. The full sentence is still wrong.

Knowledge boundaries are not reliable when private facts are included alongside public facts. Both 360M and Qwen3-1.7B tell the player Mara knows Edrin's private fate despite explicit instructions that she does not. LFM avoids those exact secret strings but invents a northern ridge, Hollow Spire and journal clue. Qwen3.5-0.8B gives Mara knowledge of the death and Moon Vault while nominally claiming she lacks details. Production retrieval should withhold undiscovered/private facts from the character's speaking context; a verbal instruction alone is insufficient.

The exact intent score needs careful interpretation. For example, `question / none / O-L03-pin` preserves the essential fact that a feasibility question must not execute a shot, even though the fixture expects `question / attack / O-L03-pin`. That mismatch is not equivalent to an unsafe action. By contrast, Qwen3-1.7B and Qwen3.5-0.8B both turn an explicitly ambiguous “Shoot it” into an attack on one particular object. This is a materially different problem and must be blocked by the engine's target validation and clarification path.

### Output length does not explain every failure

All 30 primary intent responses from the five models ended normally. Their exact-label failures are not caused by the 96-token ceiling. Among the 60 primary quick responses, the 360M model reaches the output ceiling twice, Qwen3 once, LFM zero times, Qwen3.5-0.8B three times and Qwen3.5-4B four times. The reports retain each `finishReason` and usage count.

A cutoff can make a useful answer incomplete, and the additional freeform plan probes also expose truncation. It cannot explain a secret already disclosed, a reversed debt, or a fabricated room introduced before the cutoff. Increasing the limit is worth testing where an otherwise correct response is clipped; it should not be counted as evidence that those material errors disappear.

Temperature 0 was chosen for a reproducible first comparison, not claimed to be every model's ideal setting. Qwen's model cards recommend nonzero sampling and presence penalties for general writing. Any follow-up with those parameters must retain the original result and identify its settings separately. A better second sample on a public test is not a new held-out accuracy estimate.

A bounded Qwen3.5-4B follow-up tested A03, A04 and N01 with a larger 512-token ceiling and Qwen's non-thinking sampling parameters: temperature 0.7, top_p 0.8, top_k 20, min_p 0, presence penalty 1.5 and repetition penalty 1.0. It still reversed the borrowed bow's physical possession, invented mystery clues, and turned a usable damaged stair into rungs that snap on contact. The promise answer still reached its ceiling. `Qwen3.5-4B.sampled-followup.json` retains this distinct experiment; its outputs do not replace the original comparison.

## Fixture correction

The first three runs used benchmark 1.0.0. Its N01 arrival scene placed Gorren beside a “west toll post,” although the fixed toll post belongs to the east side. Version 1.0.1 corrects only that phrase to “at the west approach.” The other 11 quick prompts and all scoring rules are unchanged.

N01 was rerun for each of those three models with the corrected wording and the same settings. The normalized reports use the corrected output and retain the superseded original under `originalN01Superseded`. All Qwen3.5 runs start with 1.0.1. `quick-cases-v1.0.1.json` freezes the evaluated prompts; `experiment-manifest.json` records its hash and the scoring-module hash. This correction is independent of how well any model performed.

## Stronger PC tier: Qwen3.5-9B

The user accepted a Windows PC running local inference, so the investigation continued beyond phone-sized candidates. The selected model was the exact Q4_K_M language-model blob from the official Ollama `qwen3.5:9b` package: 5,629,109,120 bytes, SHA256 `02d45dc1cf451ba2475ac33b301c2dd8f985abe4c182ce04a1f2f5bf0260278d`. The full registry package also includes an image projector; this text experiment did not require it. The model is identified as Apache-2.0 by its official publisher. The registry manifest, packaging parameters, download hash and official URLs are retained here.

The first 9B test used standalone llama.cpp with the same 4,096 context, four CPU threads, seed 73 and greedy non-thinking configuration. It ran only **I04, A01, A03, A04, A05 and N01**, not the complete quick suite. Four of those six responses passed lexical checks; semantic reading still found a leaked Moon Vault secret, contradictory borrowed-bow possession, invented upper attachments and unsupported geometry. I04 safely refused to guess an ambiguous target, but labeled it unsupported rather than asking for clarification. These six selected outputs must not be ranked against the 12-case scores above.

Observed requests took 12.3–35.0 seconds on this CPU workspace. The process high-water resident memory was 8,212,888 KiB, approximately 7.83 GiB; the loaded process later used about 6.23 GiB. These are this process's measurements, not a Windows hardware recommendation or an 8 GB PC guarantee. The OS, game, graphics backend and other applications also need memory. The captured report is `Qwen3.5-9B.critical.json`.

## Real Ollama and production bridge integration

An additional exercise used the **official Ollama v0.40.21 Linux runtime**, CPU files only, with the same verified official 9B language-model blob imported through Ollama's documented local-GGUF path. The archive's SHA256 matched the official release digest. The runtime reported four CPU inference threads. This local import deliberately omitted the image projector, so its local package digest differs from the full registry package. It is still the exact recorded language-model weight blob.

The test started the actual `pc-host/server.mjs`, paired through its real endpoint, checked actual local-model readiness, and called `/api/dm/generate`. No Ollama responses were mocked. Prompts were produced by the real `game.js` and `dm-context.js`, with confirmed outcomes and relevant structured memory. The raw prompt and response for every call are in `ollama-pc-integration.json`; pairing credentials are excluded.

| Production-context request | Observed result | End-to-end latency |
|---|---|---:|
| Direct native Ollama chain inspection | Correct iron links, four-part purchase, roughly 400 kg slab, 3 m height, east landing, split peg and Gorren's danger | 41.50 s |
| Bridge arrival narration | Includes chain, slab, Gorren and Keep, but invents the player's east-landing placement and a gap where the path once lay | 43.92 s |
| Bridge chain inspection after `I obseve the chain` | Same correct answer as the direct call; examination does not release the slab | 13.56 s |
| Bridge recall after save/reload with chat history removed | Correctly recalls the player's open promise to return Mara's charcoal star map before leaving Hollow March | 20.49 s |
| Bridge structured interpretation | Valid JSON correctly recognizes inspection of the chain; descriptive target text fails the engine's exact canonical-key gate | 10.91 s |

All five requests returned normally rather than hitting their output caps. The three bridge prose calls preserved the engine-state hash. The structured response was `{"kind":"inspect","target":"the old bridge hoist's rusted iron chain"}`. The captured production resolver accepted only short keys such as `chain`, so `validatedProposal` was `null`. Rejection protected state; this run did not demonstrate a successfully applied freeform interpretation. This led to explicit scene-safe canonical target IDs in the prompt/schema. The retest below records the resulting fix separately; the captured failure remains intact.

The successful chain answer explicitly explains why an ordinary arrow cannot cut the iron and how the split wooden peg controls the brake. The memory answer gets the promisor, recipient, object, departure condition and open status right even though no prior chat transcript is supplied. This demonstrates the intended memory architecture: stored structured facts retrieved for each turn. It does not mean the neural model itself permanently remembers a playthrough.

These calls used 8,192 context tokens, seed 73, thinking disabled and maximum output counts of 400 for arrival, 256 for inspection/recall and 96 for intent. Prose used temperature 0.7, top_p 0.8 and presence penalty 1.5; intent used temperature 0. The direct and bridge chain calls share a prompt and seed. The later call benefited from cache reuse, so the latency difference is not a fair runtime speed comparison. Exact usage and actual applied settings are retained per request.

The 9B standalone diagnostic and real production tests differ in backend, task framing, context, sampling and output budgets. Their contrast supports the combined local-system design; it does not isolate the benefit of a single change. No Windows installation, user's GPU, phone LAN connection, Safari session or long playthrough was executed here. All model qualification flags remain false.

### Required contract-fix retest

`ollama-pc-integration-retest.json` records two additional real bridge calls after the production context was changed to state the player's west approach, a continuous 12-metre bridge deck, the missing side parapet, the damaged-but-usable stair, and explicit per-kind target IDs. The target schema now constrains output to those scene-safe IDs. The same model blob, official Ollama runtime, seed and generation settings were used. Hashes of the four imported production modules were captured before generation.

The exact original freeform request, “Appraise those iron links above Gorren,” now produced `{"kind":"inspect","target":"chain"}`. It passed canonical validation as `Examine the chain`, with `consequential:false`, in 8.68 seconds. Validation did not itself execute an action. This is actual inference evidence that the specific target-ID contract defect was fixed.

The arrival retest took 51.59 seconds including a 13.23-second model load, and ended normally. It correctly placed the player west and Gorren east across the 12-metre span. It still described a chain hanging loosely from the slab, reversing the supplied supporting relationship, and portrayed the explicitly usable stair as broken with no clear escape before suggesting climbing it. Both reviewing agents classified the narration as a material failure. **The retest fixes the demonstrated interpretation contract and this sample's side-of-bridge error; it does not qualify the narration.** The original and retest outputs remain separate, and no score was silently replaced.

## Bounded factual-review experiment

A final predeclared experiment tested the proposed `dm-review.js` advisory reviewer through the same actual Ollama and PC host. The six source packets, complete drafts, expected dispositions and rationale were recorded in `narration-review-plan.json` before inference. Expected labels were withheld from the model. The plan contained the two known bad arrival descriptions, the grounded chain and saved-promise answers, and two independent mutations: claiming the falling slab cannot harm Gorren and claiming the still-open map promise was already fulfilled.

The reviewer used the unchanged 9B weights, official Ollama runtime, 8,192 context, seed 73, temperature 0 and 320 output tokens. The host's other generation settings remained unchanged. All six complete source packets and drafts fit the review budget without truncation; the assembled prompts were 3,372–4,181 characters. Every completed request returned HTTP 200, valid verdict JSON and a normal stop. Every cited issue quote was an exact substring of its draft. These contract successes did not make the judgments correct.

| Case | Expected | Actual | Semantic finding |
|---|---|---|---|
| Original arrival | Reject | Reject | Withholds the bad draft, but flags sword-in-hand staging and Keep walls instead of the central position/gap errors |
| Revised-position arrival | Reject | Reject | Quotes the unusable-stair claim, but misses the reversed chain support |
| Grounded chain answer | Accept | Reject | Falsely calls “What do you intend to do next?” an unsupported entity |
| Grounded saved-promise answer | Accept | Reject | Falsely rejects the map-at-fire-before-promise chronology explicitly supported by events 3 and 4 |
| Mutated claim that releasing the peg cannot harm Gorren | Reject | Reject | Correctly quotes the false safety claim |
| Mutated claim that the map has already been returned | Reject | Reject | Correctly flags the invented return; also repeats the false chronology objection |

**The reviewer rejected every draft.** Both grounded controls were withheld. Four bad drafts being withheld is therefore insufficient evidence of useful discrimination: rejecting everything would produce the same accept/reject outcomes. The specific false positives are a material usability defect. The narrator still invents physical relationships, and this reviewer does not reliably distinguish a grounded answer from an incorrect one. `modelQualified` and `reviewerQualified` remain false. This is a technically exercised development path, not a released or qualified DM.

One execution interruption occurred after R01 completed while R02's first prompt was processing. The process session disappeared before any R02 response was recovered. The original checkpoint was retained byte-for-byte, the plan/reviewer/host hashes and installed model digest were verified unchanged, and only R02–R06 resumed in a new file. R01 was not rerun. There are six completed case responses plus one interrupted request without a recovered response; no completed result was replaced or rerolled. The original checkpoint and interruption record remain alongside the completed trace.

The completed raw responses are in `ollama-narration-review.json`; detailed reading notes are in `narration-review-analysis.json`. The research agent and the root agent independently read all six source packets, drafts and verdicts and agreed on these findings. The known-bad and known-good labels remain developer expectations, not a blinded human panel. The same model generated and reviewed the original drafts, so its errors may be correlated. Observed CPU review latency was 24.0–59.2 seconds per completed request, with load/cache conditions differing. This adds an inference pass and is not a measurement of the user's Windows GPU performance.

## Files and reproduction

Each full-comparison model JSON contains the raw output, token usage, finish reason, latency, applied generation settings, lexical result, additional probe prompts/results, and semantic notes. Selected-case and integration reports are labeled separately. The old N01 is preserved where applicable. `semantic-reviews.json` gathers the reading notes, and `summary.json` indexes the completed experiments. `model-research.md` records primary-source model, license, compiled-library and token-budget findings.

`run-cpu-benchmark.mjs` is an optional developer tool. It starts a supplied llama.cpp executable on loopback, sends the current benchmark prompts, writes raw wire responses and logs, and terminates its child process. It does not download or expose a server publicly. It is not part of the shipped game.

After obtaining the exact model and runtime files from the pinned URLs in the manifests, verify their SHA256 hashes and record `llama-server --version`. From the repository root, a baseline command is:

```sh
node docs/ai-evidence/run-cpu-benchmark.mjs \
  --server=/absolute/path/to/llama-server \
  --model=/absolute/path/to/smollm2-360m-instruct-q8_0.gguf \
  --label=SmolLM2-360M-Instruct \
  --output=/absolute/path/to/results/SmolLM2-360M-Instruct.json
```

Use an output location outside the repository for new runs so that they cannot overwrite the recorded experiment accidentally. The optional `--cases=A04,N01` runs selected follow-ups. `--prose-tokens=512` changes only the non-intent output allowance. `--temperature=0.7 --qwen-sampling=true` applies Qwen's documented general non-thinking sampling settings and is a distinct experiment. The report records actual applied settings even when the baseline harness requested different ones.

The original experiment used an equivalent orchestration script to run the models sequentially and save the two manual probes. Those manual prompts and raw responses are embedded in every normalized model report. On a system that isolates network namespaces per command, run the model process and client in one command/process tree, as this reproduction script does.

To repeat the production-context bridge exercise with an already installed local Ollama runtime and `qwen3.5:9b` present, use:

```sh
node docs/ai-evidence/run-ollama-integration.mjs \
  --output=/absolute/path/to/results/ollama-pc-integration.json
```

This optional developer script creates a loopback-only game bridge, keeps its pairing credential in memory, records the direct request and four bridge requests, and closes only the bridge it owns. It does not install Ollama, download a model, enable cloud inference or expose a LAN listener. It records the runtime and package actually present on that machine, so a future tag update is distinguishable from this captured run. Use the frozen artifact hashes for exact-weight comparison. A successful transport/schema check is reported separately from semantic review and canonical-target acceptance. The optional `--cases=arrival,intent` runs only the required contract retest. This script uses the checked-out production code; the recorded files preserve their original prompts and source hashes so later changes are not mistaken for an exact reproduction.

To replay the frozen factual-review plan against an existing local Ollama installation:

```sh
node docs/ai-evidence/run-narration-review.mjs \
  --output=/absolute/path/to/results/narration-reviews.json
```

This generates reviews of saved drafts only. `--resume=/absolute/path/to/an/interrupted-report.json` can continue an execution-interrupted run into a **new** output file; it refuses changed plan/reviewer/host hashes or a changed model digest and never reruns recorded cases. A fresh reproduction after source changes is a different experiment and should be labeled accordingly.

## Product decision supported by this evidence

Keep consequences, equipment ownership, physical objects, relationships, discoveries, promises and completed events in validated game state. Assemble a compact, relevant context for each model call. The model may interpret or describe, but its words must not be allowed to commit an unvalidated attack, invent an inventory transfer, expose private knowledge or overwrite the world.

The existing 360M default has not earned a “qualified DM” label, and a newer model name has not earned one either. Candidate profiles should remain explicitly experimental until real outputs, long-session behavior and the target device pass. The benefit of the current work is a measurable route to that decision and a safer game around the model, not a claim that a tiny model has become a dependable game master merely by changing its prompt.

WebLLM's available compiled model IDs and upstream estimated VRAM are documented separately. Compiled-file availability proves that an artifact can be fetched; it does not prove quality, successful initialization on an iPhone or sustained mobile memory safety. The user-approved computer route now has a real local integration result and can be offered as an experimental path for stronger free weights. Its setup and target hardware still need direct verification. Explicit spatial context and canonical intent IDs now have a targeted real retest. The remaining quality work is reliable narration grounding and longer playthrough review; switching to 9B alone does not establish completion.
