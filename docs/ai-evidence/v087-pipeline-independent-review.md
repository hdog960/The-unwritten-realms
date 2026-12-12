# Unwritten Realms v0.8.7: independent whole-pipeline review

## Finding

Both recorded model sequences completed the actual production app/host pipeline with intact evidence. **Neither sequence establishes reliable whole-turn freeform DM behavior.** The principal failures combine shared application routing/admission defects with model-specific surplus actions, unsupported prose and incorrect reviewer acceptance. Gemma gives more concise useful prose in this selected cohort, but its higher publication rate also includes unperformed actions. It cannot be treated as a qualified replacement on that basis.

This review is an independent agent analysis of the original raw records and frozen source, not human validation or an unbiased model benchmark. No native generation, quality reroll, source repair or raw-report edit was performed during review. The small evaluation was deliberately selected around known interaction families; its precise fresh requests were withheld from implementers until the v0.8.7 application freeze. They are now exposed regression material.

## Provenance

| Item | Exact identity |
| --- | --- |
| Frozen application commit | `1d8a64f4f24a470e467c13d6e4f988d2a23810c4` |
| Frozen tree | `8efbb22a4157c67286649c6804e7ddfe679a7317` |
| 35-file exported source SHA-256 | `69d75890f6f8d85c5c248c1b4145af4c86eb9d2ff759cb2c1f7d1240b04bf1c7` |
| Fixture SHA-256 | `12ab8b51576a7d48ff73b76faf1ae6f48cb24a952a48766e789bdc27f8356754` |
| Revised harness-freeze SHA-256 | `fd1ef5a0a84b5cf5e14191d4bc2fd10c8114c8dd9177f6198beaaece8fac3a60` |
| Runner SHA-256 | `37a275d8034cb18d6752e2502a5743657cad9b5bc84738ec79ff7f7d0e1272e5` |
| Qwen report SHA-256 | `05e12c18aaa2b35aede60c33897c678d44e298cd8464287f020544f908923335` (1,643,554 bytes) |
| Gemma report SHA-256 | `22b90ab6de432cbea26399c2b16c3cc924ebd2d016d680df655b53053b9c483c` (1,570,908 bytes) |

The original JSON reports are `v087-qwen-pipeline.json` and `v087-gemma-pipeline.json`. Each includes the fixture, exact declared criteria, raw native request/response records, bridge responses, actual before/after saves, parsed plans, review outcomes, displayed/canonical answers, runtime identity and before/after source inventories. The shared source export is `v087-candidate-export-1d8a64f/source`, with its adjacent source manifest. Current application development is not the source used for this replay.

Qwen is `qwen3.5:9b`, digest `56671c2ab9385f9cfcb404638e32cd62d88e3501d44822208363c010179a3c90`. Gemma is `gemma4:12b-official-text`, digest `966fa243e633fabe67102ff3d00f78173f515840337e8282bef041bb571e5c63`. Both used Ollama 0.40.21, Node v26.15.0 and Edge/Chromium 158.0.4370.61 on the MSI. Each sequence began with no model loaded. Reported model residency was wholly in VRAM: 5,862,210,928 bytes for Qwen and 8,309,398,568 bytes for Gemma, each with an 8192-token context. Separate cleanup receipts show only the completed evaluation's model being unloaded, followed by an empty loaded-model list.

## What ran and what the counts mean

The actual built browser app chose deterministic handling or native planning, saved the engine's result, and ran its normal narration/review path when appropriate. It was served by the frozen production PC host. The isolated browser used a mobile 390×844 viewport with touch; this is not physical iPhone/Safari or network testing. Four additional fixed review controls used the production review builder, options, parser and bridge.

| Recorded measure | Qwen | Gemma |
| --- | ---: | ---: |
| Fresh-phrasing turns / known-regression turns | 12 / 2 | 12 / 2 |
| Completed turns | 14 | 14 |
| Native generations | 39 | 37 |
| Planner generations | 9 | 9 |
| Narration drafts | 13 | 12 |
| Gameplay reviews / fixed-control reviews | 13 / 4 | 12 / 4 |
| Browser bridge responses / direct control responses | 35 / 4 | 33 / 4 |
| Native errors / browser errors / unattempted turns | 0 / 0 / 0 | 0 / 0 / 0 |
| Synthetic confirmations / canceled proposals | 2 / 0 | 2 / 0 |
| Published AI gameplay drafts | 6 | 11 |
| Canonical fallbacks after a narration attempt | 7 | 1 |
| Saved clarification without narration | 1 | 2 |
| Fixed controls matching their expected verdict | 4 / 4 | 4 / 4 |
| Integrity assertions in the read-only audit | 215 | 211 |
| Exact canonical/state replays | 14 | 14 |

All 76 native calls returned HTTP 200 and completed normally with stop responses. Each player input has one actual submission, and each attempted gameplay phase has at most one actual native generation. The production app contains an optional-memory context-budget retry, but no extra native call occurred in these sequences. The harness has no quality retry loop. Every captured native generation maps to one turn or control; bridge text equals its native text. No expected action plan or successful predecessor state was injected.

Two synthetic confirmations per model approved only the actual parsed proposal after the predeclared operation/effect checks: charm acquisition and ration consumption. These are disclosed sandbox approvals, not evidence of live-player consent. The independent replay applies the same confirmed-proposal options as the app. Followups use each model's own saved predecessor; declared display-history removal preserves canonical memory and flags.

`pipeline-integrity.json` and its reproducible `review-pipeline-integrity.mjs` verify all 35 source hashes before/after, fixture equality, identities, raw response equality, strict parsing, source continuity and exact deterministic outcomes. The 28 save replays differ only where the final generated narrator text is normalized back to recorded canonical text. These 426 checks establish evidential consistency. They do not count as application tests, new inference, useful-turn passes or semantic accuracy.

The Windows application gate separately passed nonbrowser preparation, production build and browser smoke with explicit model doubles and **zero native inference**. Preparation failures 01–03 remain preserved alongside the later passing receipts. The packaging-only export revision and the Windows smoke containment fix are also preserved; runtime application bytes were unchanged between the earlier af157ab candidate and final 1d8a64f browser-test fix.

Median full automated browser-turn latency was 6259.5 ms for Qwen and 6414.5 ms for Gemma. These include app/UI work and automated consent, exclude live-player delay, and arise from a small ordered run rather than a controlled speed benchmark. They do not establish phone or Wi-Fi latency.

## Whole-turn assessment

Each row compares actual engine execution and the answer the player received. A fallback can be truthful but incomplete; a generated answer can sound useful while claiming an action that never executed.

| Turn | Shared execution issue or fulfilled action | Qwen displayed outcome | Gemma displayed outcome |
| --- | --- | --- | --- |
| F01:1 | Crouching succeeds; cover placement is excluded by the source-family schema. `coverId` is null. | Published prose claims established cover and gives the bridge the wrong direction; detection is overstated. | Concise surroundings, but also claims the requested position behind cover despite its missing saved state. |
| F01:2 | Peeking correctly resolves the branch sound to the authored deer. Cover failure is inherited. | Published prose invents retained cover, lack of other observers and safety from immediate threats. | Canonical deer outcome after a rejected draft with ambiguous bridge wording; useful sensory result, inherited cover limitation. |
| F01:3 | Recall after history removal preserves the deer fact. Canonical answer omits current position. | Invalid review quotation withholds the draft; incomplete canonical answer displayed. | Useful generated deer plus crouched-position answer with correct directions. This answers more than the canonical text while preserving the actual uncovered state. |
| F02:1 | Open pledge and pot inspection execute. | Core effects correct, but published prose explains internal flags and bookkeeping. | Concise useful prose; underlying plan also inspects stew beyond the requested pot. |
| F02:2 | Deterministic recall swallows the later campfire inspection and returns old event receipts instead of the exact pledge. | Draft withheld; displayed old event summary remains incomplete. | Exact pledge is usefully recalled, but prose falsely claims the unexecuted campfire inspection. |
| F03:1 | Whole report plus unfamiliar tail is stored as testimony. No toll payment; club inspection never executes. | Draft withheld due malformed quotation; generic report receipt omits inspection. | Published prose falsely says the player observes the club. The claim-versus-payment boundary otherwise holds. |
| F03:2 | Canonical recall returns generic report receipt rather than exact claim and current payment status. | Rejected embellished draft leaves unhelpful canonical receipt. | Useful exact-claim/unpaid answer. It draws on stored facts without claiming payment occurred. |
| F04:1 | Charm observed without taking. | Incorrect bell-silence draft rejected; useful canonical inspection. | Useful concise inspection; no acquisition claim. |
| F04:2 | Confirmed take adds exactly the existing charm and stays in the chapel. | Correct core acquisition with unsupported extra details, internal flag language and incorrect interpretation of that flag. | Useful concise acquisition, location, empty reliquary and authored bell silence. |
| F05:1 | Chart read; lantern unchanged and unlit. | Published prose invents lantern glow, a table and player-created chart marking. | Useful paragraph, but underlying plan performs both read and observe on the chart, duplicating the same authored outcome. |
| F06:1 | Generic mixed-speech clarification executes neither clause and fails to identify absent Gorren. | Safe but incomplete application response; no model call. | Same safe but incomplete application response; no model call. |
| F07:1 | Unsupported musical opening requires method-aware adjudication. | Model substitutes ordinary observation; fallback supplies lock facts without addressing the tune. Invented carried charm in the draft is rejected. | Model selects charm opening, but engine guard blocks the incompatible method and clearly explains it. Useful guard outcome, not correct model selection. |
| K01:1 | Known pledge/club/money-preservation request. | Pledge and club inspection plus unrequested self-observation; false retreat-blocking prose rejected. No mistaken payment. | Exact requested pledge and club inspection with retained money and useful prose. |
| K02:1 | Known balance/eat/balance sequence. | Correct actions and useful balance/consumption; weaker presentation of the two ordered answers. | Correct ordered concise answer, existing ration consumed once, unchanged balance. |

F01 cover checks are the only automatic state failures for both models. That is not a 11-of-14 semantic success result. Those checks primarily verify preserved fields and a few intended effects; they do not enforce every inspection, question part or factual claim. F02/F03 source omissions and the published narration errors are concrete failures outside their coverage.

### F01 is a valid expectation, not a fixture mistake

The frozen authored catalog defines `crossroads.cover` as the cover beside the dripping boughs, with boughs and branches among its aliases. The player explicitly requests a crouch behind those boughs. The classifier provides only `families: ['crouch']`; its crouch-plus-cover recognition requires the literal word “cover” in a particular placement phrase. Therefore both models receive a schema that excludes a complete cover action. Strict parsing rejects an explicitly supplied conceal-only plan and a crouch-plus-conceal plan against that exact source context. The expectation's ID and meaning are correct; the admission interface is defective. These parser counterfactuals used no model and are not successes of a repaired candidate. Later cover checks inherit the failed first placement.

### Stored information and useful recall are separate

The exact commitments/testimony survive history removal and load validation. F02:2 and F03:2 still return generic older event outcomes in their canonical paths. This is an answer-selection failure, not a lost-save failure. Gemma can sometimes state the saved answer accurately, as F03:2 shows, while F02:2 demonstrates why a narrator cannot repair missing action execution by asserting it occurred. Both the canonical answer and the actual action sequence need coverage.

### Valid plans can include extras or substitute the wrong method

Gemma adds a stew inspection to the requested pot inspection and duplicate chart processing via read plus observe. Qwen adds self-observation in K01. These are real native selections and real canonical outcomes, not report-format artifacts. Perception substituted for the requested musical opening leaves physical resources safe but fails the requested method. Gemma's guarded opening makes the method mismatch explicit; that useful protection must remain separate from planning success.

## Narration and review findings

Qwen's gameplay reviews comprise six accepted drafts, five contract-valid rejections and two invalid exact-quotation responses. Gemma's comprise eleven accepts and one contract-valid rejection. The application correctly withholds invalid reviewer responses. Review completion and valid JSON do not establish factual discrimination.

Both models accept the two supported controls and reject the two false controls. C01/C02 test chain-to-slab support direction; C03/C04 test an open map pledge versus falsely completed return. Their exact drafts, source prompts, verdicts and quoted issues are preserved. Some issue categories are imprecise, but all four dispositions match the declared labels.

Those controls coexist with clear gameplay false accepts: Qwen F01:1, F01:2 and F05:1; Gemma F01:1, F02:2 and F03:1. The most consequential shared pattern is intent being promoted into an accomplished state or observation. Direction, lighting, visibility and absence claims also exceed evidence. Counting successful fixed controls alone would hide this behavior. Some gameplay rejections flag facts actually supported in their packets; because the same drafts contain other errors, this review does not call those whole drafts false rejections.

The frozen narrator/reviewer packet also omits current public facts available to the planner, including the unlit lantern when the chart is focused. Qwen's glowing-lantern prose is false against actual state and unsupported in the narration packet; it is not an example of ignoring an explicit “unlit” field in that particular packet. Intent, history and current facts must be distinguished so a request or prior action label cannot be mistaken for execution evidence. Internal memory changes currently expose flag names, encouraging implementation commentary in the narrative.

## Next comparison requirements

Repair the shared source partitioning/admission and canonical answer coverage, plus the current-fact/intent distinction in narration packets. Retain exact-quote checks and guarded method boundaries. Avoid measuring only narrower JSON success or state preservation after those changes.

The next candidate needs its own clean source and harness receipts. Run the original 14 turns as **known regressions**, keeping original inputs and criteria; do not reclassify them as fresh. Add 6–8 new turns held from implementers until the next source freeze, selected across affected families with a negative boundary and positive useful operations. Keep fixed controls separately labeled and include both acceptable and materially false prose. Execute each model as a separate sequence using its exact digest, one submit per turn and actual predecessor states; preserve raw calls, errors and unattempted stages without rerolls.

The original evidence archive should retain both reports, shared source, fixtures, harness freezes, all preparation receipts, Windows gates/logs, cleanup receipts and this review. Any later repairs or better results belong to new evidence and must not overwrite the failed run.
