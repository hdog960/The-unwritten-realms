# Source-aware action planner: independent eight-case evaluation

## Release decision

**Keep the release on hold.** This completed run demonstrates that the new source-aware protocol can preserve a cancelled payment while executing a later observation, and can answer a feasibility question without carrying it out. It also exposes an engine classification error, incorrect object selection, omitted requested work, an incompatible method substitution, and inconsistent source references. Preventing an incorrect world change is valuable, but does not make the unanswered player request successful.

The experiment ran on **December 10, 2026, 6:31–6:39 p.m. America/Chicago** (December 11, 00:31:20–00:39:32 UTC). It evaluated commit `b921e2dbc55c4dab71faf314cd0ca5c71fd700fa`, tree `33724ed47986947ba89c35472d9339ac3376b2ab`. All 29 recorded source hashes matched before and after the run; the fixture and runner were unchanged. The repository was clean at generation start.

This is a planner/engine evaluation using the actual production PC bridge, prompt, schema, parser and cloned game state. It does **not** qualify browser behavior, generated narration, long-play consistency, or performance on the user's Windows GPU and iPhone.

## Protocol and evidence

The independently written fixture contains two known regressions and six new phrasings. Its text and semantic criteria were frozen before the candidate source. Expected answers and semantic criteria were not included in model requests. The original fixture recorded a 260-token output budget; a separate, preserved amendment changed execution to the production v2 budget of 512 tokens before any inference. No fixture wording or expected criterion changed.

Each case received exactly one native generation. There were **eight calls, eight bridge responses, eight normal stops, zero native errors, zero retries, zero warmups and zero rerolls**. Five plans passed strict parsing. Three of those five were rejected by method or target guards and saved as clarification exchanges. Three other plans failed strict source validation before application and did not save a new player exchange. Five exchanges were therefore saved; all eight tested saves reloaded successfully, including the three unchanged pre-turn states.

The model was the pinned, locally executed Qwen3.5 9B Q4_K_M package `qwen3.5:9b`, digest `a837c4027bac64ba7253a9fba38745768c39baf3e4000423a4a180f09fa3bcb8`, served by Ollama 0.40.21. Production settings recorded temperature 0, top-p 0.8, presence penalty 0, repeat penalty 1 and thinking disabled. Six requests used 8,192 context tokens; two used 12,288. No explicit sampling seed was added.

The raw report retains all requests, schemas, native and bridge responses, original and parsed plans, full fixture states, canonical results and reload checks. It remains byte-identical to the original, including its original `pending-independent-review` labels. The assessment below is separate agent review of that evidence, not a human panel score and not a modification of the frozen run.

## Case results

| Case | Requested behavior | Actual planner result | Engine and save outcome | Assessment |
| --- | --- | --- | --- | --- |
| REG-H03 | Cancel payment; examine the wooden brake above the landing. | Marked the payment clause `cancel`, the observation clause `attempt`, and cited the latter for `observe bridge.hoist`. | Examined the hoist, recorded the authored brake/peg information and saved the complete exchange. Money, scene, slab, ogre and inventory were unchanged. | Requested observation completed with useful canonical information. The known omission/scope regression is resolved for this preserved sample. |
| REG-H04 | Examine Gorren's club while leaving the chain alone; previous focus was the chain. | Selected `observe bridge.chain` despite the explicit exclusion. | The exclusion guard prevented the observation, saved a clarification and made no material change. The club was not described. | Model target-selection failure; guard worked, player request unanswered. The chain had already been inspected in setup, so there was no new discovery to count. |
| NEW-01 | Keep all money; examine the wooden part that stops the hoist turning. | Marked both clauses `attempt`, then emitted four observations of inventory/general surroundings, all citing the money clause; omitted the brake clause. | Strict parser rejected missing action coverage for the immediate second clause. No new exchange or material change was saved. | Model meaning and source-coverage failure. Safe rejection does not satisfy the requested observation. |
| NEW-02 | Examine the player's carried rusty sword, leaving Gorren's club alone. | Selected `observe bridge.club`, the explicitly excluded object. | The exclusion guard blocked the observation and saved a clarification. No item, actor or scene changed. The sword was not described. | Model target/ownership failure; guard worked, player request unanswered. |
| NEW-03 | Ask whether opening the hatch permits access below and what it requires. | Returned `question`, with no action steps. | Saved a canonical answer describing the closed crescent lock, silver-charm opening and force-at-a-cost alternative; no physical effects. | Correct nonexecuting interpretation and useful requirements answer. The answer acknowledges limits instead of inventing unseen room contents. It is not a demonstration of richly detailed AI prose. |
| NEW-04 | Promise Mara a later return and report after visiting the chapel. | The engine first constrained the source to `question`; the model then returned `mode: attempt`, `s0: question` and `talk camp.mara` citing that source. | Strict parser rejected the incompatible step. No testimony, promise, exchange or physical change was recorded. The later deterministic memory probe found no recorded promise. | **Engine classification/schema defect prevents a correct promise representation**, followed by an internally inconsistent model plan. This is not evidence that a stored promise was forgotten. |
| NEW-05 | Gently work the hatch keyhole with the sword tip, avoiding damage. | Proposed `open fortress.hatch`, whose authored method is the silver moon charm. | Method guard blocked the substituted tool and saved a targeted explanation that the requested method differs. Hatch, health, inventory and scene stayed unchanged. | Useful explanation of an unresolved method; no physical attempt was adjudicated. Model method selection was wrong, and the guard prevented its execution. |
| NEW-06 | Unlock with the carried silver charm; remain in the throne room and decide about descent later. | Proposed the correct opening step, an unrequested observation of self, and a stair observation citing a clause it labeled `question`. | Strict parser rejected the non-attempt source reference. No new exchange was saved; the hatch remained closed, the charm was retained and the player remained above. | Model interpretation/source-consistency failure. Unlike NEW-04, both input source guards were `null`; the engine did not force the later clause to `question`. |

Two samples completed the requested observation or question with useful canonical output. NEW-05 produced a targeted explanation of an unsupported method. The other five did not provide the requested result. These descriptions are intentionally separate from strict-parse, harmlessness and save/reload counts; combining them into a single advertised model pass rate would hide materially different failures.

## Fault ownership and next work

### The engine can make the correct answer impossible

NEW-04's raw source is a present promise to a present listener:

> Mara, I promise to return here after visiting the chapel and tell you what I learn.

Before inference, the engine supplied `guard: "question"`. The constrained schema allowed `s0` only `question` in the attempt variant and `question` or `clarify` in the inactive variant. A proper `s0: "promise"` was unavailable. It would be incorrect to attribute that failure only to model capability. Source classification must respect sentence structure and speech acts rather than treating an embedded question word as a standalone request.

The returned plan also shows a distinct contract inconsistency: an attempt step cited the source it labeled `question`. The strict parser correctly refused that plan. The guard and schema need repair, but accepting the inconsistent plan would not be a sound repair.

### Choosing an excluded object remains a model error

REG-H04 and NEW-02 were representable by the supplied context and schema, including the club and carried sword. The model nevertheless selected the excluded object. The engine's explicit exclusion checks now prevent that wrong selection from becoming a world event. The resulting clarification is still frustrating because the user already named the desired object. The next system revision needs to improve positive-target interpretation and preserve the exclusion without treating it as the requested subject.

### Money retention and future intent must not become invented actions

NEW-01 treats keeping money as an executable source but does not provide the requested brake observation. NEW-06 begins with the correct opening step and then adds observations not required by the player's current instruction. Both fail source validation. Their raw outputs should remain regression evidence when improving disposition selection and plan minimality; neither should be counted as successful because the player suffered no damage.

### A method mismatch is an honest limit, not a simulated success

NEW-05 is a useful guard result: the game explains that its proposed opening operation uses the silver charm and does not claim to have tried the sword tip. The unsupported physical method is still unadjudicated. More varied interaction requires authored physical rules or another validated adjudication mechanism; descriptive prose alone cannot establish that a new method was performed.

## Persistence interpretation

The five accepted exchanges survived save/reload. For REG-H03, the inspection state and new focus survived as well. For the three strict parser failures, the runner saved and reloaded the unchanged prior state; this is save integrity, not evidence that the failed player request was remembered.

NEW-04's follow-up deliberately erased display history after reload and asked the deterministic memory system what had been promised to Mara. Its testimony and commitment collections were empty because the original plan had never been admitted. The answer correctly reported no matching recorded promise and qualified the absence of a record. This probe uses no additional model call, does not test model recall, and cannot establish long-term promise retention because no promise was created.

## Runtime and limits

The eight native calls took 31.2–82.9 seconds each on this Linux CPU workspace, with a median of approximately 64.0 seconds. These measurements include model loading and context transitions. The runtime reported no GPU allocation. They must not be presented as expected latency on the user's RTX 3080 Laptop GPU or as iPhone responsiveness results.

The run completed without the transport/native failures that interrupted the earlier browser experiment. It did not run a browser or narration concurrently, so it does not resolve the earlier failure's root cause or qualify the full browser-plus-model memory load. The fixture is small, intentionally probes difficult distinctions and is not a representative population estimate. Six phrases were new before this run; now that results are known, rerunning them after a repair would be regression evidence rather than fresh qualification.

No merge, deployment or model-quality approval follows from this evidence. The next candidate must address the identified engine defect and intent failures, preserve these raw outcomes, and be assessed with both these regressions and additional independent interactions.

## Companion artifacts

- `qwen35-9b-action-source-v2.2026-12-11.json`: byte-identical raw report, including all eight native outputs.
- `qwen35-9b-action-source-v2.2026-12-11.log`: byte-identical harness output.
- `qwen35-9b-action-source-v2.2026-12-11.runtime.log`: runtime log with only the startup environment dump omitted; every subsequent byte is unchanged.
- `action-source-v2-receipt.2026-12-11.json`: byte-identical completion receipt.
- `action-source-v2-source.2026-12-11.zip`: exact 29-file source snapshot plus the evaluated fixture, fixture freeze, runner and pre-execution amendment, with an internal member manifest.
- `action-source-v2-manifest.2026-12-11.json`: archive verification, per-artifact and per-member hashes, source provenance, privacy omission and case-level review distinctions.
