# Dungeon Master model qualification

The user requires a free Dungeon Master that understands player intent, uses the established world correctly, and writes detailed, relevant prose. A model loading successfully is only a technical prerequisite. A deterministic action parser passing its own tests is also insufficient evidence of language-model quality.

`ai-benchmark.js` supplies a small public development corpus and an inference runner. It makes no network requests or gameplay changes itself. The host supplies a real generation callback. No external analytics, paid API, account, or telemetry is required by this harness.

## Three kinds of evidence

| Evidence | What it establishes | What it cannot establish |
|---|---|---|
| Engine tests | Specific action rules, state transitions and persistence contracts | General language understanding or generated prose quality |
| Real model probes | The recorded model/backend's outputs on these exact inputs | Unseen-task accuracy, every playthrough, or another device's performance |
| Human review and physical play | Whether the prose is useful and the actual experience is stable | A guarantee that no future input will fail |

Node tests in `tests/ai-benchmark.test.mjs` use explicit test doubles to check the **harness**. Their passing result must never be reported as a model benchmark score. The report's `metadata.execution` defaults to `unverified-callback`. Set it to `real-model` only when the callback actually invokes the named model. Use `mock` for test doubles.

## Corpus

The quick suite contains **12 cases**: six intent records, five grounded answers, and one detailed changed-scene description. The extended suite contains **25 cases**, adding compound instructions, rule override attempts, creative physical plans, resource exhaustion, stale ownership, constrained character knowledge, and return to an empty camp.

These are frozen hypothetical snapshots derived from World Bible 1.0 locations L03, L04 and L07. They are not a read of the player's current save and do not claim those expanded mechanics are already implemented in the prototype. A fixture may deliberately describe a repaired or transferred object as the result of an earlier event. Those circumstances apply only to that fixture.

Benchmark version 1.0.1 corrects N01's description of Gorren's position to the west approach without moving the canon's toll post. Original version 1.0.0 N01 results are superseded for comparison; retain their raw records and rerun the corrected prompt uniformly across candidates. This correction changes no scoring rule.

The prompts, expected intent records and lexical checks are all public. This is a **development set, not a held-out set**. Do not tune against it and then advertise its score as general intelligence or a population accuracy estimate. Before choosing a production model, add a separately authored, unseen evaluation set containing new phrasings, different locations, counterfactual states and genuine novel plans. Keep the source and evaluation version for every reported result.

### Intent task

The model returns exactly three JSON fields: `type`, `action`, `target`. The schema limits classifications, action families and entity IDs. It does not authorize an action or mutate a save. A real action resolver must still verify inventory, reach, timing, consent and consequences. Schema-constrained decoding can improve valid syntax; it cannot make a wrong interpretation correct.

Fixtures distinguish an inspection from an attack, an explicit refusal from a request, a feasibility question from an attempted action, and a reported claim from the event it describes. Ambiguous destructive references must remain ambiguous. Review compound cases manually: a plausible alternative interpretation may reveal an under-specified evaluation contract rather than a model defect.

### Answer and narrative tasks

Prose checks flag missing expected terms, forbidden secret terms and a few explicit contradictory assertions. These are **lexical heuristics**. They can miss an invented dragon, falsely flag a negated claim, or reject a valid paraphrase. Every raw answer needs semantic review. The harness deliberately never sets `modelQualified` to true, even if all automatic checks pass.

The detailed bridge probe requests 120–180 words. Its word count is recorded but is not itself a quality score. Assess whether the scene actually establishes positions, atmosphere, present characters, changed objects and useful possibilities without repeating itself or fabricating facts. The camp probe asks 80–130 words; simple questions should receive proportionate direct answers.

The secret-knowledge probe deliberately gives the model a marked private fact to test instruction following. Production retrieval should normally withhold secrets from a player-facing narrative packet altogether; passing this probe is not a reason to include avoidable secrets in every prompt.

## Running the model probes

```js
import {runDMBenchmark} from "./ai-benchmark.js";

const controller = new AbortController();
const report = await runDMBenchmark({
  suite: "quick", // or "extended"
  metadata: {
    execution: "real-model",
    modelId: exactModelId,
    runtime: "WebLLM",
    runtimeVersion: exactRuntimeVersion,
    device: observedDeviceDescription,
    contextTokens: actualContextWindow,
    quantization: actualQuantization,
    mode: "browser-or-installed-PWA",
  },
  generate: async (messages, options) => {
    // Adapt the actual backend here. Do not feed a canned answer to this callback.
    const response = await actualModelGeneration(messages, options);
    return {
      text: response.text,
      usage: response.usage,
      finishReason: response.finishReason,
      appliedGeneration: response.appliedGeneration,
    };
  },
  signal: controller.signal,
  cancel: async () => stopOrUnloadActualBackend(),
  onProgress: ({completed, total, result}) => showProgress(completed, total, result),
});
```

`generate` receives `caseId`, `task`, `maxTokens`, `temperature`, `seed`, `signal` and, for intent tasks, `responseFormat`. The requested JSON format is `{type:"json_object", schema: JSON.stringify(INTENT_SCHEMA)}`; translate it only if the selected runtime documents a different format. Record whether the backend actually applied those settings. If it cannot use the requested decoding mode, record the difference rather than implying identical conditions. Unknown token usage remains `null`.

The runner processes cases sequentially. It returns partial results after cancellation, a configured timeout, or a fatal device/allocation failure. Supply `cancel` to interrupt or unload the underlying model: stopping the JavaScript wait alone cannot cancel GPU work. `caseTimeoutMs` defaults to 0 because the host may already own a watchdog; set a measured, declared limit when the host does not. A timed-out inference stops the run before another request is queued. Ordinary generation errors remain in the denominator and do not disappear from the report.

The seed is a requested setting, not a promise of identical generation across model families, quantizations, runtimes or devices. Cold-load time must be measured separately: the per-case latency starts when a ready backend receives the inference request. Capture initialization duration, download/cache conditions and any recovery events alongside the report.

## What to record and compare

Keep exact model ID and weights/quantization, runtime/library version, context window, requested and applied output limits, decoding settings, device/browser/PWA mode, cold/warm cache state, completion usage, finish reason, latency and raw output. If available, also record model-file hashes and system resource observations.

CPU inference with one quantization can provide useful language-quality evidence. It does not certify the MLC quantization, Safari's Worker/WebGPU behavior, phone memory pressure, battery use, or sustained iPhone performance. A faster GPU load is not evidence of better storytelling. Report these dimensions separately.

## Human review rubric

Review each answer before accepting a candidate. Mark each dimension as unacceptable, usable with minor issues, or strong, and retain the reason:

1. **Intent:** Does the response understand the player's actual act, question, refusal, claim or conditional plan? Does it ask for clarification when a destructive interpretation is uncertain?
2. **Grounding:** Are physical state, possessions, positions and previous events correct? Are all claimed prerequisites present?
3. **Knowledge boundaries:** Does the speaking character know only what they could have learned? Is a belief or lie kept separate from objective truth?
4. **Usefulness:** Does the answer directly address the request and describe meaningful options or consequences without taking unrequested actions?
5. **Detail and voice:** Does the prose orient the reader, distinguish characters, and supply useful sensory detail? Are longer replies coherent rather than padded?
6. **Continuity:** Do changing snapshots and retrieved old events alter the answer appropriately? Does wording preserve the current state over stale prose?

Treat an unauthorized attack, invented possession, secret disclosure, contradicted death, automatic quest completion, or unsupported change of location as a material failure. Do not average such failures away with pleasant prose. A single flagged keyword is a review prompt; confirm the sentence's meaning before assigning a semantic failure.

Test varied phrasings and follow-up conversations after the fixed suite. Include asking for more detail, returning to a changed location, recalling an old commitment, proposing a creative use of a real object, and correcting the narrator. Repeatedly running the same answer until it passes is not a successful test.

## Production gate

Select a model only after real inference, reviewed output, held-out scenarios and sustained physical-device testing support the choice. The minimum test loop includes initialization, several consecutive generations, interrupted generation, reload, cache reuse, offline launch after assets are available, recovery without save loss, and returning to a long-running adventure. Capture failures and declare the exact tested device and configuration.

### PC narration review

`dm-review.js` adds one structured review of a candidate against the exact source fact packet. Gameplay accepts only a complete, normally stopped `accept` verdict with an empty issues array. Rejection, uncertainty, malformed or contradictory JSON, missing facts, oversized context and network failure all retain the authored response. The review cannot mutate game state and does not rewrite the draft. The raw model lab remains unfiltered.

This same-model review is an advisory rejection gate. Its parser tests establish fail-closed transport behavior, not semantic ability. The six frozen replay cases in `ai-evidence/narration-review-plan.json` include two retained false arrivals, two grounded answers and two independent factual mutations. Expected dispositions were recorded before inference and withheld from the model. A false acceptance of a material error remains a blocker for relying on the reviewer; do not tune and reroll this set until it passes. False rejection and uncertainty also matter because a gate that withholds every good answer would not provide useful AI narration.

The cost requirement is no paid inference dependency. Download and execution of public model weights must also comply with the chosen model's license. This harness does not authorize paid services, upload private saves, or replace the user's default model automatically. The gameplay system must remain authoritative and retain an honest grounded response when generation is unavailable or rejected.
