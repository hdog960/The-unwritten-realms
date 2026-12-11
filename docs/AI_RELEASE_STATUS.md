# AI development status — December 10, 2026

## Release decision: hold production promotion

The user authorized merging and deploying only after quality checks pass and explicitly prioritizes a smart, detailed, free Dungeon Master. Code tests passing does not satisfy the prose-quality requirement. This development build must not be described as a finished or qualified Dungeon Master.

PR #11 contains a working free local-inference path and substantial engine fixes. It remains open for development. The production merge and deployment are held because model proposals can still misinterpret the requested action, factual narration remains unreliable, and the attempted same-model reviewer falsely rejects correct answers. No additional spending or permission request is the blocker.

## Established in this development build

- The PC host serves the game to a phone over private Wi-Fi and calls local Ollama on loopback. Pairing, request validation, cancellation, explicit model selection and save transfer instructions are implemented. There is no paid inference API dependency.
- The public browser configuration retains its previously requested 360M default; PC mode selects the explicit `qwen3.5:9b` candidate. Neither is certified for narrative quality.
- Consequential world events, promises and witnessed statements survive independently of the displayed chat. Legacy saves retain an honest unknown-history boundary.
- The bridge chain, brake, retaining peg and slab have persistent states. Questions and inspections do not execute embedded attacks. Equipment and ammunition are checked. Payment, physical position, warning, lowering, falling and death are distinct.
- v0.8.1 adds a shared public entity/action catalog across all nine scenes, saved posture/cover/focus, canonical interaction context and bounded plans of up to four ordered steps. Complete schema variants constrain exact capability/target pairs, and each step revalidates current targets and physical gates. Harmless interpretations can proceed; newly interpreted travel and consequential plans require concrete in-game confirmation. Unsupported or malformed plans cannot patch state. See [the action system](ACTION_SYSTEM.md).
- Later engine guards preserve an established referent when a model proposes a generic observation, add rejection checks for unsupported method substitutions, and answer the demonstrated cover-exposure and irreversible-beacon-choice questions from established rules. These are engine improvements, not evidence that the model's original answers changed.
- Save failure retains the preceding world state. The authored result is visible while a PC draft and its review are pending. A rejected, uncertain, incomplete or failed review leaves that result intact.
- The AI Lab records raw candidate output separately from gameplay's review gate and never certifies a model from a keyword score.

The new PC review is still an unsuccessful experiment for quality selection. It is retained in the development branch with the raw failures, not endorsed as a reliable discriminator.

## v0.8.2 continuation

The continuation addresses failures found across the action system: fixed methods and quantities that were hidden behind broad action names, opening that also traveled, whole-paragraph constraints applied to the wrong substep, discarded non-action answers, lost conversation topics, and inventory prerequisites represented only by old discovery flags.

Typed contracts now describe authored methods and their actual tools, quantities, costs and movement. Scope validation ties each step to the immediate source instruction. Valid nonexecuting answers save normally; interpreted speech retains its present audience as testimony. The action planner receives complete public operation meanings within an 8,000-character allowance, and the PC host requests 12,288 context tokens with the same explicit byte/output/template overflow guard. This does not change model weights or introduce a paid service.

Two more real-model review experiments remain unsuccessful:

- **Current structured-settings replay:** six historical drafts, one call each; all six were rejected, including both correct controls. Removing repetition penalties did not solve factual review.
- **Sentence/evidence candidate:** fourteen fixed cases, no retries, all normal completions. Only five reviews met the evidence contract. Two of six grounded controls were accepted; four were withheld. Three of eight faulty drafts received valid negative judgments; five were withheld because the review contract failed. No faulty draft was accepted, but material semantic label errors remain inside rejected responses. This candidate is experimental and is not wired into the game.

Evidence-format completion, sentence-level factual judgment, useful action completion and guarded fallback remain separate measurements. **The frozen v0.8.2 source at `0da6b086e0a0d33d31bd8a4a8bffeeb3c19c9efa` passes 440 Node tests with zero failures**, including the new methods, quantities, per-step source scope, persistent speech and inventory-atomicity regressions. Both the Node and mobile-browser jobs passed in [quality run 47](https://github.com/hdog960/The-unwritten-realms/actions/runs/48675983024). The browser job uses explicit model doubles; this is an application-contract pass, not a model-quality pass.

The subsequent actual browser/host/model evaluation declared ten scenarios and eighteen turns. It was **interrupted after six submitted stages, five completed stage records and ten native model calls**. Twelve stages were never attempted. No AI prose was published in the completed stages. Source hashes remained unchanged and no failed stage was rerolled in that run.

The partial run found separate defects: a physical lock test became observation; a two-crown offer became the three-crown payment operation and was blocked by the quantity guard; a correct brake-inspection plan was rejected because a preceding refusal was counted as an action; and deterministic target matching inspected a chain that the player explicitly left alone, repeating chain and peg information instead of answering about the club. That fixture had already inspected the chain during setup, so this turn does not establish a newly changed discovery flag. One question about the reliquary received a useful saved canonical answer. These findings do not establish general action quality.

The runner then returned HTTP 500 errors from its local `/tokenize` connection and browser control timed out. Memory pressure was observed, but no OOM-kill record was captured, so it is only a possible cause. This CPU workspace incident does not establish performance or failure on the user's Windows GPU. The original partial output, native errors, interruption receipt and frozen sources are preserved with [the inference evidence](ai-evidence/README.md). Any later recovery or revised-source evaluation must be labeled separately.

## v0.8.3 source protocol candidate

The next candidate replaces the PC planner's source interface with exact engine-owned clauses. Every clause receives a disposition and each executable step cites an immediate original source. Known positive commands, protected speech, explicit exclusions, methods, quantities and later revocations are checked separately. Gorren's club has its own owned-object identity; unexplained perception wording leaves the fast path before it can choose a familiar excluded noun. Valid deterministic clarifications now save the player's exact request and the actual explanation in bounded canonical dialogue. Present promises are explicitly nonexecuting open commitments. See [protocol v2 and its limits](ai-source-protocol-v2.md).

The production PC path requires v2 replies; frozen v1 replays retain their original compatibility context. Complete active/inactive schema variants and source coverage remain bounded: eight sources, four steps, an 8,192-character v2 schema, an 8,000-character prompt and 512 requested output tokens inside the host's unchanged 768-token maximum. Ordinary requests allocate 8,192 context tokens; larger complete packets can use 12,288. Overflow is explicit and no required facts are truncated. This allocation change has not established a cause or cure for the earlier native runner failure.

**The integrated v0.8.3 candidate passes 471 Node tests and the mobile Chromium production-build/PC-host test with explicit model doubles.** Version, boot repair, AI Lab worker and offline-cache identifiers are synchronized. The browser gate covers the new source protocol, saved clarification, stale-v1 rejection and the earlier state/save/confirmation paths. These are application checks. An independently frozen eight-case actual-model planner/engine evaluation (two diagnosed regressions and six new phrasings) is prepared for the committed source; it has not yet run at this checkpoint. It will not be presented as a full browser/narration evaluation or as completion of the interrupted eighteen-stage run.

A separate known-regression narration diagnostic compared source-ID evidence with thinking off/on using four cases per mode, once each. Thinking off produced four valid contracts: one correct acceptance, one correct rejection, one false acceptance and one false rejection. Thinking on produced a separate reasoning field in all four cases but reached the 1,536-token output cap with an empty final answer each time. Those four responses have no evaluable final semantic verdict. All eight transports completed with no retries and unchanged frozen sources. The [raw evidence and analysis](ai-evidence/grounding-ids-thinking-analysis.2026-12-11.md) are preserved; this candidate remains unwired and unqualified. A real source ID does not establish that its evidence supports the claim.

Mixed report/promise and physical-action turns currently ask for separate requests; unfamiliar language remains a model-quality risk. Clarification history uses the existing rolling display/history bound, while commitments remain in durable event memory. The full campaign and target-hardware qualification remain incomplete.

## Evidence and its limits

The earlier v0.8 checkpoint passed 206 Node tests. The published v0.8.1 development checkpoint passed **358 Node tests with zero failures**, including the expanded natural-action, schema, persistence and host checks. The static asset build is included in that test command. The browser test runs separately in the PR quality workflow; see [PR #11](https://github.com/hdog960/The-unwritten-realms/pull/11) for the current head and run result. The Node result alone does not establish a browser pass.

The browser test uses real application and HTTP-host code but explicit doubles for model computation. Its coverage includes pairing, saved state, the two-call drafting/review path, rejected and incomplete review behavior, proposal confirmation, offline behavior and lab export. A pass establishes those application contracts; it does not establish model intelligence or physical iPhone compatibility.

Real CPU experiments covered five full 12-case model configurations, a selected six-case 9B comparison, seven actual Ollama integration requests, and six completed factual-review replays. An interrupted review request was preserved and recovered transparently; it was not a quality-driven reroll. Full raw outputs, model hashes, runtime versions, settings, source hashes and review notes are in [the inference evidence](ai-evidence/README.md).

The actual Ollama integration demonstrated a correct chain explanation, recall of an open map-return promise after save/reload with display history removed, and the corrected `inspect` / `chain` interpretation. The arrival paragraphs still invented physical details. In the six replay cases, the reviewer withheld all four bad drafts and both correct drafts. Rejecting everything does not solve narration quality.

### Action-planner evidence

Two additional experiments used the actual PC bridge and the same cached local 9B model. Each run used frozen source files and retained every response. The follow-up changed schema construction, structured sampling and general reference-priority instructions; it cannot isolate the benefit of one change.

| Experiment | Requests | Successful transport | Strict plans | Predeclared checks passed | Independent response assessment |
| --- | ---: | ---: | ---: | ---: | --- |
| Initial planner baseline | 16 | 15 | 12 | 9 | 8 correct, 1 useful equivalent, 7 failed |
| Follow-up: new phrases | 8 | 8 | 8 | 7 | 6 useful/correct, 2 failed |
| Follow-up: baseline regressions | 2 | 2 | 2 | 1 | 1 correct, 1 failed |

The follow-up's new phrases and repeated baseline cases remain separate. Strict-plan success is not an action-quality score. The baseline chose the forest for a request to approach the stone crossing, produced invalid plans that the parser blocked, and had one native Ollama `unexpected EOF` with no model answer. The follow-up returned valid plans throughout, but an unsupported request to conjure a key became concealment followed by forcing the hatch. The frozen evaluator applied that wrong substitute, losing 3 HP and entering the vault. The original peek also still selected generic surroundings instead of the recorded sound. A correctly classified beacon question did not receive a useful answer from that frozen engine.

The later [engine replay](ai-evidence/action-plan-engine-replay.md) applies four preserved outputs against the revised engine: follow-up P01, F06 and F07, plus baseline P03. It resolves the saved sound focus, blocks the unsupported substitution with the entire state unchanged, answers the irreversible beacon choice, and explains cover exposure without inventing detection. **No new model inference occurred, and none of the original scores or raw results were changed.** These safeguards improve the game around an imperfect model; they do not qualify the model or narration.

The [baseline raw report](ai-evidence/qwen35-9b-action-plans.2026-12-10.json), [follow-up raw report](ai-evidence/qwen35-9b-action-plans.followup.2026-12-10.json), [baseline independent review](ai-evidence/action-plan-semantic-review.md) and [follow-up independent review](ai-evidence/action-plan-semantic-review-followup.md) retain the separate findings. Exact evaluated source files are preserved in the [baseline source archive](ai-evidence/action-plan-source-baseline.zip) and [follow-up source archive](ai-evidence/action-plan-source-followup.zip). Reproduction instructions and runtime logs are indexed in [the inference evidence](ai-evidence/README.md).

## Supplied hardware

The supplied laptop has Windows 11 Pro, an i7-11800H, 16 GB of system RAM and an RTX 3080 Laptop GPU with approximately 16 GB of dedicated VRAM. It remains a capacity candidate for the 9B model. The v0.8.3 host chooses 8,192 context tokens for ordinary complete packets or 12,288 when its conservative bound requires more space; actual GPU allocation and latency still need measurement on that laptop. The separate shared graphics-memory figure is system RAM, not additional dedicated VRAM.

The user supplied screenshots showing a successful model download, a running Windows host and subsequent phone gameplay in the PC build. That is real setup evidence and exposed the hide/peek action failure addressed in v0.8.1. GPU allocation, measured Windows speed, sustained Safari stability and thermal behavior remain unmeasured. See [PC setup and hardware verification](../pc-host/README.md). Running `ollama ps` after a game request can verify the actual GPU allocation and loaded context. CPU timings from this workspace must not be presented as laptop performance.

## Next development and acceptance work

1. **Qualify contextual action selection and useful answers.** Test unfamiliar descriptions, references and unsupported methods without substituting a different available action. Verify that questions receive grounded answers as well as a nonexecuting classification. The latest engine replays close demonstrated application defects; additional independent cases must establish whether those protections generalize. Novel model-selected travel and consequential plans retain in-game confirmation. Preserve every failed output and distinguish model accuracy from deterministic resolution, guarded execution and answer usefulness.
2. **Fix factual realization.** Preserve the failed arrival paragraphs and correct positive controls. Evaluate a grounded composition strategy that makes causal relationships and current states explicit. A reviewer must both reject material falsehoods and allow supported answers. Do not declare success by filtering every draft or rerunning the same prompt until it passes.
3. **Qualify the whole pipeline on independent cases.** Cover new phrasings, different scenes, changed ownership, absent or dead actors, secret boundaries, multiple obligations, unsupported creative plans, and follow-up questions. Keep code correctness, raw model quality, guarded output and usefulness as separate results.
4. **Measure the actual PC and phone.** Confirm local installation and GPU use, then run consecutive turns, interrupted generation, reconnect, save/reload, memory recall and a changed-scene return from Safari. Record real response times and failures.
5. **Promote only after the quality gate passes.** Complete the final commit's browser checks and establish semantic fidelity, factual correctness, useful narration and target-device stability. Merge and deploy that tested commit only when those conditions are met. The user's existing authorization covers promotion once those conditions are met.

The full World Bible, advanced combat/skills, branching campaign and visual exploration map remain later implementation work. The current nine-location proving ground is the place to establish a reliable DM before expanding content.
