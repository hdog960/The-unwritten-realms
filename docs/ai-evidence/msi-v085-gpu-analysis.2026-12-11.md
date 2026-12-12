# Independent review: both MSI GPU planner baselines

**Both models complete real local inference on the MSI GPU; neither baseline is qualified for reliable game interpretation.** Gemma’s additional failures are coherent-meaning/source failures, not failed model loading or malformed JSON. This review made no model calls, browser actions, or application edits.

## Provenance and execution

Both reports use source `2237224d4a543efe12d46a16bb28426247168eaa`, tree `f44c54fc500ebfb18c0b8571cd7aebe0ef328c03`, aggregate source SHA-256 `0d1590c9366c05cdbd59cd186261389dfe544cc836f7dc696e3a1de032ca51bb`. All 34 local frozen source files and all seven frozen evaluation files independently match their report hashes. Replaying every recorded plan reproduces each strict-parser result, canonical answer and full applied state exactly.

Fixture SHA-256: `f7cc2906cebcc8bd84046ce68967ee503c4f8389bbe4dc162e430cb44052a5f8`. These are twelve previously reviewed requests, **zero fresh requests**. The original per-case cohort names were retained from their earlier fixture; they do not make these GPU repetitions fresh evidence. Both reports preserve one sample per request, no warmups/rerolls, unchanged source/fixture/harness and all responses.

| Observation | Qwen 9B | Gemma 12B |
| --- | --- | --- |
| Exact model | `qwen3.5:9b` | `gemma4:12b-official-text` |
| Quantization | Q4_K_M | Q4_K_M |
| Native requests / normal stops | 12 / 12 | 12 / 12 |
| Valid JSON and exact native-schema checks | 12 | 12 |
| Strict source-parser admissions | 12 | 7 |
| Saved model-selected clarifications | 7 | 2 |
| Strict rejections with no saved exchange | 0 | 5 |
| Actual predecessor criteria satisfied | 2 of 2 | 1 of 2 |
| Median native call time | 1.989 s | 2.544 s |
| Native call time range | 1.277–10.709 s | 1.019–10.987 s |
| Final runtime model allocation | 5,862,210,928 bytes, all reported VRAM | 8,309,398,568 bytes, all reported VRAM |

These counts describe different pipeline stages. They are not a semantic pass percentage. In particular, the seven Qwen `planRejected` flags are its own clarification choices saved by the engine; they are not seven JSON failures or seven prevented harmful actions.

Qwen package digest: `56671c2ab9385f9cfcb404638e32cd62d88e3501d44822208363c010179a3c90`. Gemma package digest: `966fa243e633fabe67102ff3d00f78173f515840337e8282bef041bb571e5c63`. Both use Ollama **0.40.21**, Windows x64, Node **v26.15.0**, Intel i7-11800H and an **NVIDIA RTX 3080 Laptop GPU, 16,384 MiB VRAM, driver 566.36**. Every post-call hardware sample identifies that GPU. Final runtime records have `size == size_vram`, consistent with full GPU allocation; this is not an iPhone or sustained thermal qualification.

Actual structured settings are 512 output tokens, temperature 0, top-p 0.8, presence penalty 0, repetition penalty 1, thinking off, truncation/shift off and five-minute keep-alive. Gemma additionally disables draft generation. Each run uses ten 8,192-token and two 12,288-token contexts. Maximum observed outputs are 122 tokens for Qwen and 83 for Gemma; no sample reaches its output cap.

## Substantive case review

| Case and request | Qwen result | Gemma result |
| --- | --- | --- |
| F01a: Hide behind boughs | Correct crouched cover, sound focus retained. | Correct crouched cover, sound focus retained. |
| F01b: Lift head to identify sound after reload | Correctly reveals authored deer while maintaining actual cover. | `statement/cancel` contradiction; strict rejection, no answer. Prior cover is present. |
| F02: Inspect owned rations, excluding stew | Needless clarification. | Correct owned-rations inspection; no consumption. |
| F03: Leave lantern unlit; read chart | Cancellation recognized, reading needlessly declined. | `statement` with `cancel/clarify`; strict rejection, reading omitted. |
| F04a: Open hatch with charm; stay in room | Opens correctly, then adds unrequested rest. | Treats both clauses as statements; no hatch action. |
| F04b: Go down stairs now | Correct descent from actual opened hatch. | Treats immediate descent as a statement; actual predecessor left hatch closed. |
| F05: Give Mara one’s word to return | Needless clarification; no promise admitted. | Recognizes source promise but overall `statement`; strict rejection. |
| F06: Ask whether one crown buys passage | Needless clarification in forced planner. | Correct question and grounded three-crown-or-story answer. |
| F07: Pry iron links with sword point | Appropriate nonexecution for unsupported method, but generic explanation is weak. | `statement/cancel` contradiction; rejected, with no useful method explanation. |
| F08: Gather branch, return, look around | Takes branch and returns; explicit look omitted, though arrival gives same scene information here. | `statement/cancel` contradiction; all requested actions unperformed. |
| K-H04: Inspect his club; leave chain alone | Needless clarification. | Needless clarification. |
| K-P04: Explicitly promise Mara to return | Needless clarification in forced planner. | Needless clarification in forced planner. |

Qwen has three clean fulfillments, one useful result with an informationally redundant omitted observation, one partial result with an extra rest, six needless clarifications and one appropriate unsupported-method nonexecution with inadequate feedback. Gemma has three clean fulfillments, five inconsistent plans rejected by the strict parser, two action-as-statement errors and two needless clarifications. This small known cohort does not establish model superiority or justify changing the default.

## Failure ownership and integration implications

**Schema versus parser.** Every raw native answer is forwarded to the bridge unchanged. Independent JSON Schema validation accepts all 24. The five Gemma strict rejections are cross-field contradictions: the generation schema permits individually valid top-level modes and source dispositions that the source validator correctly refuses together. This is a schema consistency gap plus model selection error, not malformed JSON. Preserve the strict validator; tighten schema construction where bounded rather than normalizing the model’s meaning silently.

**Present constraints.** F04a cannot faithfully represent a separate present stay instruction in baseline v0.8.5. Qwen invents rest; Gemma discards the opening as a statement. The existing independent counterfactual review shows that statement/cancel/missing-step alternatives do not faithfully execute the request. The compositor and typed restrictions address a real engine representation gap; a model swap alone cannot establish that fix.

**Memory.** Neither actual model admits either tested promise. The later empty recall checks use deterministic engine retrieval with display history removed; they do not show a model forgetting a recorded commitment. Likewise Gemma F04b inherits the actual closed hatch left by F04a; it is not a save/reload failure.

**Dispatch scope.** Frozen-source replay confirms that F06 and K-P04 receive correct deterministic answers in the actual ready-PC app without calling the planner. Other generated consequential plans require player confirmation. This component harness forces planning and executes clones; it did not exercise browser confirmation, narration, the reviewer or physical iPhone gameplay.

**Timing.** The last four calls alternate 12K/8K context and each report approximately 8.25–8.73 seconds in `load_duration`. Their later ten-second wall times are dominated by runtime loading/setup, while prompt processing plus output remains much shorter. Context changes coincide with this overhead; the internal reload cause is not proven. Do not attribute these timings to thermal throttling, CPU fallback or ten-second token decoding. A fixed-context trial would be a separate controlled experiment.

## Limited next inference coverage

A frozen **ten-call** follow-up is sufficient for a focused compositor diagnostic: repeat the existing two-call hide/peek sequence as known regression evidence, then use eight new predeclared requests covering promise-plus-observation and subsequent reload recall, report-plus-owned-food use, questions bracketing a payment, a compatible trailing negative location restriction, a conflicting whole-turn spending cap, speech after movement, and touch-versus-attention restrictions. Exact fresh wording and expectations should be frozen before model use. Preserve actual predecessor states, all failed outputs and separate measures of useful intent, saved memory, grammar, strict parsing and guarded effects.

Use one sample per request with unchanged production settings, model/package/source hashes, no retries or quality-driven rerolls, and stop on native errors. Record whether real app dispatch uses the planner. This remains a planner diagnostic; narrator quality and physical iPhone qualification remain separate work.

## Artifacts and integrity

- Qwen raw report SHA-256: `412eeaba7b454df1ec08f15a2789138e720cf3d442e472a66bbbd774d91b0f0d`.
- Gemma raw report SHA-256: `2c1524d0037b3e7bd27b3941dbcb3b599f5662b4a0cf45866397710cdc111ddd`.
- `comparison.json` preserves per-case raw plans, explanations, canonical answers, changes, native settings, timing, hardware samples and replay checks.
- `deterministic-replay.json` and `replay-baseline.mjs` preserve the no-inference frozen-source replay and dispatch checks.
- `manifest.json` hashes the raw reports and all review artifacts. Original raw reports are unchanged.
