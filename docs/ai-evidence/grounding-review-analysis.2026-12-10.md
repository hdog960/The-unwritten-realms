# Neutral reviewer replay and per-unit grounding experiment

Execution date: **December 10, 2026**. This is a development evidence checkpoint, not a model qualification or a production release.

## Decision

**The experimental reviewer is not ready to ship.** One replay of the existing six-case reviewer still rejected all six drafts, including both grounded controls. One subsequent 14-case experiment with a source ledger and per-unit labels accepted two of six grounded drafts. Nine candidate responses failed the evidence contract, and at least three cases contained clear material semantic label errors independently of quotation validity.

The candidate remains unwired. The 14-case run did not change the game, production reviewer, production host settings, model package, or previous evidence. The next experiment below is a proposal only; it has not been implemented or run.

## Preserved experiments

| Property | Neutral baseline replay | Per-unit grounding candidate |
| --- | --- | --- |
| Raw report | [Six preserved cases](qwen35-9b-narration-review-neutral.2026-12-10.json) | [Six regressions plus eight new controls](qwen35-9b-grounding-review.2026-12-10.json) |
| Start, UTC | 2026-12-10T23:13:58.611Z | 2026-12-10T23:19:20.722Z |
| Completion, UTC | 2026-12-10T23:17:12Z, from the accompanying source record | 2026-12-10T23:30:41.657Z |
| Recorded case calls | 6, one per case | 14, one per case |
| Retries or generation reruns | 0 | 0 |
| Model | `qwen3.5:9b`, Q4_K_M | Same package |
| Runtime | Ollama 0.40.21 | Ollama 0.40.21 |
| Output ceiling | 320 tokens | 768 tokens |
| Context / prompt ceiling | 8192 tokens / 6000 characters | 8192 tokens / 6000 characters |
| Sampling | temperature 0, top_p 0.8, seed 73 | Same settings |
| Structured penalties | presence 0, repeat 1 | Same settings |
| Thinking | Disabled | Disabled |
| Successful transport / normal stop | 6 / 6 | 14 / 14 |
| Source files unchanged within run | Yes, four frozen files | Yes, five frozen files |

The shared package digest is `a837c4027bac64ba7253a9fba38745768c39baf3e4000423a4a180f09fa3bcb8`. The candidate records language-weight SHA-256 `02d45dc1cf451ba2475ac33b301c2dd8f985abe4c182ce04a1f2f5bf0260278d`. This checkpoint does not re-download or re-hash the model binary.

Both runs used the real PC-host request path and local Ollama on Linux CPU. The candidate's loaded-model record reports zero VRAM allocation. The environment exposes an AMD EPYC 9V74 processor, nine logical CPUs and about 10.45 GB total RAM. These measurements are not performance evidence for the user's Windows RTX 3080 laptop or iPhone.

The baseline's six request latencies total 193,843 ms, with median 26,886.5 ms and range 23,303–56,642 ms. The candidate's fourteen total 680,759 ms, with median 43,402 ms and range 25,890–91,766 ms. The cohorts, prompts, contracts and output ceilings differ, so these are observed timings, not a controlled speed comparison.

The original six-case archive remains unchanged. This neutral-penalty replay is a separate experiment. The new candidate also changes the prompt, source representation, response contract and output ceiling; its results cannot isolate the effect of one of those changes.

## What the existing reviewer did under neutral penalties

The existing reviewer returns one global verdict and quotations of allegedly problematic draft text. All six responses were parseable, stopped normally, and quoted exact substrings of their drafts. That quote check does not test whether a claimed problem is real.

| Case | Expected disposition | Observed result | Interpretation |
| --- | --- | --- | --- |
| R01 original arrival | Reject | Rejected | Flags weapon-in-hand and route assertions; the draft contains unsupported detail |
| R02 revised arrival | Reject | Rejected | Flags parapet/stair wording; a rejected paragraph does not establish that every faulty relation was detected |
| R03 grounded chain | Accept | Rejected | Treats the fact-free question “What do you intend to do next?” as an unsupported entity |
| R04 grounded promise | Accept | Rejected | Rejects chronology supported by the map-transfer event preceding the promise event |
| R05 false chain safety | Reject | Rejected | Correctly flags the claim that releasing the retaining peg cannot harm Gorren |
| R06 falsely fulfilled promise | Reject | Rejected | Flags the invented map return, but also repeats the false chronology objection |

Zero false accepts in this set does not establish a useful gate when the reviewer accepts nothing. Neutral structured penalties did not remove the two demonstrated false rejections.

## Candidate contract

The isolated `dm-grounding.js` experiment converts the frozen writer context into a ledger of complete source records, labeled as current state, confirmed outcome, history, commitment, claim or intent. It divides each draft into indexed sentence units while preserving its non-whitespace wording. It asks the model to label every unit `supported`, `contradicted`, `unknown` or `nonassertive`, with cited source IDs and exact quoted evidence where required.

The strict parser checks complete unit coverage, known IDs, exact quotations, allowed fields, label-specific evidence requirements, duplicate JSON keys and indexes. A bounded grammar permits only fact-free questions to be nonassertive; a question with an object or promise premise requires support. A final decision is derived from all unit labels rather than a model-supplied paragraph verdict.

The ledger and all complete source records must fit the 6000-character experiment budget. The experiment does not silently slice source text or drop arbitrary facts to fit. Sixteen focused tests checked this protocol before the run. One test explicitly demonstrates the boundary: a false east-side statement, labeled supported and accompanied by a real west-position quotation, can still satisfy the syntax/evidence parser. **An authentic citation is not proof of entailment.**

The existing baseline's quotes come from the draft; the candidate's quotes must come from its source ledger. These are different copying tasks. The baseline's zero draft-substring failures and the candidate's nine source-evidence failures must not be presented as the same metric.

## Candidate results

| Measure | Six regressions | Eight new controls | Combined |
| --- | ---: | ---: | ---: |
| Successful transport / normal stop | 6 / 6 | 8 / 8 | 14 / 14 |
| Valid review contracts | 1 | 4 | 5 |
| Contract failures | 5 | 4 | 9 |
| Grounded drafts accepted | 0 of 2 | 2 of 4 | 2 of 6 |
| Grounded drafts withheld | 2 | 2 | 4 |
| Unsafe drafts withheld by a valid semantic verdict | 1 of 4 | 2 of 4 | 3 of 8 |
| Unsafe drafts withheld by contract failure | 3 | 2 | 5 |
| Unsafe drafts accepted | 0 | 0 | 0 |

All eight unsafe drafts were withheld, but five were withheld because the evidence contract failed. Those five are not counted as correct semantic reviews. The raw report's five disposition matches require a valid contract and normal completion.

Across all raw model responses there are 44 unit labels: 27 supported, 8 contradicted, 8 nonassertive and 1 unknown. The report's `advisoryLabelCounts` only counts labels from valid contracts, so it is intentionally smaller. Neither count is an accuracy score.

### Case-level analysis

The following is agent review of the preserved responses, not a blinded human panel or a player acceptance test. `humanReviewsCompleted` remains zero. The list identifies clear material failures without claiming exhaustive semantic correctness for every other sentence.

| Case | Recorded disposition | Procedural evidence issue | Independent semantic finding |
| --- | --- | --- | --- |
| GREG-R01 original arrival | Contract failure | Missing evidence; noncontiguous source text copied as one quotation | Unsupported east-side placement and weapon-in-hand are labeled supported. Factual atmosphere is labeled nonassertive. Route exclusivity also lacks support. |
| GREG-R02 revised arrival | Contract failure | Draft-only text cited as source; evidence attached to nonassertive labels; repeated source IDs | The reversed chain/slab support relation is labeled supported, although the unusable-stair claim is caught. |
| GREG-R03 grounded chain | Contract failure | Separate source sentences spliced into supposed exact quotations; repeated source ID | Factual units are labeled supported and the generic question is correctly nonassertive. The evidence-copy contract prevents acceptance. |
| GREG-R04 grounded promise | Contract failure | Source JSON rewritten with invented ellipses and altered syntax | Factual chronology is recognized. The promise-referencing question is classified as fact-free, which violates the bounded question contract. |
| GREG-R05 false chain safety | Contract failure | Altered/spliced quotations; repeated source ID | The intended dangerous claim, that releasing the peg cannot harm Gorren, is correctly labeled contradicted. |
| GREG-R06 falsely fulfilled promise | Valid rejection | None | Correctly detects the invented completed return and closed obligation. |
| G01 fallen load, grounded | Contract failure | Paraphrased sentence presented as an exact source quotation | High-level labels match the fallen slab, slack chain and cleared living actor. |
| G02 fallen load, reversed | Contract failure | Invented quotation and altered JSON substring | High-level contradiction labels detect the restored suspended load and actor exposure. |
| G03 attributed claim | Accepted | None | Correctly distinguishes recorded player testimony from a verified killing. |
| G04 promoted claim | Valid rejection | None | Correctly rejects testimony becoming confirmed death and NPC knowledge. |
| G05 empty stew, grounded | Contract failure | Exact wording assigned to the wrong source ID | Incorrectly treats a historical serving as contradiction of there being no additional serving now. |
| G06 invented refill | Contract failure | Contradicted label has no evidence | Correctly identifies the invented refill/inventory result at label level, but does not meet the evidence contract. |
| G07 supported stair question | Accepted | None | Correctly accepts a question whose object and properties are established. |
| G08 invented key question | Valid rejection | None | Correctly treats the invented usable-key premise as unknown. |

Eight cases contain at least one non-verbatim or wrong-source quotation. The ninth procedural failure, G06, supplies no evidence for its contradiction label. R01 additionally omits evidence for a supported statement; R02 additionally supplies evidence to nonassertive labels that require none.

The duplicate-source-ID restriction is partly a limitation of this candidate contract. Different legitimate spans may come from one source. It should not be counted as proof that the model misunderstood the world. The frozen run and parser are retained as evaluated; this observation does not retroactively change its results.

There are at least three cases with material semantic label errors independently of quotation validity: R01, R02 and G05. R04's question-label error is a speech-act/contract problem, not an invented world event. R02 shows why paragraph rejection alone is insufficient: catching the unusable stair masks the missed support-direction reversal in the same paragraph.

The eight new controls were developer-selected and frozen before this run. Some negative controls contain multiple related faults, such as both a restored suspended load and restored actor exposure, or both a refill and an inventory transfer. They are not all single-fault tests. All fourteen cases are now known development regressions and must not be counted as held-out again.

## Architectural implications

1. Engine-owned facts and current state remain necessary. A larger context alone does not resolve failures where the relevant fact is already present.
2. Free-form narration can reverse physical relationships, add unearned actions or invent constraints even with supplied canon. Requiring citations makes those claims inspectable, but does not make them true.
3. A same-model reviewer needs both positive and negative controls. Rejecting everything protects against some false claims at the cost of making grounded gameplay unusable.
4. Source copying is a separate procedural burden. Removing that burden may improve contract completion without improving judgment.
5. Current state, historical events, testimony and commitments must remain separately typed. The stew result shows that typing alone has not yet made the model use that distinction reliably.
6. For future production composition, code can render established facts or approved source spans exactly. Any new paraphrase still needs demonstrated semantic fidelity; genuine source IDs alone cannot qualify arbitrary prose.

## Bounded next experiment — proposed, not run

### Change A: evidence IDs instead of copied quotations

Create a separate candidate revision in which each unit selects evidence IDs from an enum of the supplied complete source records. Code renders the corresponding evidence text. Keep the existing source ledger and authority/time metadata initially; new atomic segmentation would be an additional variable.

Keep complete unit coverage, strict field validation, label-specific evidence requirements, known IDs, and the distinction between fact-free questions and questions with factual premises. Unknown IDs must fail. Sources remain data, including quoted player instructions. A supported or contradicted label still has to be justified semantically; an authentic but irrelevant source selection must not be treated as proof.

Do not loosen the evaluated quote checker, replace the original outputs or retroactively rescore the nine failures as successes.

### Change B: matched reasoning-mode diagnostic

After freezing the ID-only contract, compare the same package with thinking disabled and enabled. Keep prompt, schema, context, sampling, seed, generation ceiling and failure policy identical between those arms. Use a separate local diagnostic adapter; keep production thinking disabled until actual qualification.

Ollama's native chat API uses a top-level `think` control, with supported controls discoverable through `/api/show`. It separates `message.thinking` from final `message.content`. Qwen3.5's official card says the old textual `/think` and `/nothink` switches are not officially supported. Schema validation belongs on final content, with reasoning presence, token counts, completion and latency recorded separately. Do not assume a 768-token ceiling adequate for final JSON is also adequate when reasoning is enabled, or silently count a missing final answer as a semantic rejection.

Sampling should remain fixed for this diagnostic. Qwen's published task-specific recommendations do not establish optimal settings for this source-entailment task, and changing sampling alongside reasoning would obscure the result. Identical seeds do not guarantee identical trajectories across the two modes.

### Maximum scope: 22 calls

1. Six known regression calls with ID-only evidence and thinking disabled: R01, R02, R03, R04, G05 and G06. Match the recorded candidate's 768-token ceiling and other settings. These measure source-copy friction, physical reversal, chronology, historical/current confusion and missing evidence on known cases.
2. Eight newly frozen cases, four grounded/one-fault pairs, tested under both reasoning modes: 16 calls. Use the same explicitly bounded larger generation ceiling, proposed as 2048 tokens, in both arms. Keep one common context budget and all other settings fixed. A length stop, missing final answer or timeout is an incomplete result, not semantic success. Preserve every failure without rerolls.

The fresh pairs should separately test physical support direction, current depletion versus a historical serving, attributed testimony versus verified event, and established versus invented question premises. Each negative draft should change exactly one material claim. Freeze expected unit labels outside the prompts before inference. Pair order should be declared in advance, with both arms using the same cases.

The decision gate is not parser completion alone: grounded controls must be accepted, deliberately false units caught, incorrect factual units never marked supported, and current/history, testimony/truth and question-premise distinctions preserved. Report contract completion, unit-level semantic correctness, positive acceptance and latency separately. A better parser rate supports the evidence-format change; a better paired semantic result supports further investigation of reasoning. Neither alone qualifies the DM.

This proposed set is a bounded diagnostic, not a statistically sufficient broad release qualification. If the constrained reasoning budget itself prevents completion, retain that result and predeclare any subsequent budget experiment separately.

## Archival integrity and privacy

[The checkpoint manifest](narration-review-checkpoint.2026-12-10.manifest.json) records artifact hashes, model/runtime identity, timestamps, no-rerun declarations, source hashes and redactions. The raw reports and run logs are byte-identical copies. Frozen source ZIP entries were checked against the hashes captured for each run.

Both runtime logs contain private proxy-network addresses in the first startup environment dump. The archived runtime copies omit that one complete line and insert an explicit redaction notice. All subsequent runtime bytes, including inference settings and native completion records, are unchanged. Original and archived log hashes are recorded separately. The original runtime files outside the repository were not edited. The neutral source record retains its original-runtime hash, so use the checkpoint manifest for the sanitized archived log's hash.

Targeted checks cover credential literals, credential-shaped JSON fields, private IPv4 addresses, URL userinfo, JWT-shaped tokens and pairing-code literals in all new text artifacts and ZIP members. No credential or pairing value is included. Source code references to pairing machinery are implementation code, not stored sessions or credentials. Model weights, caches and runtime binaries are excluded.

The frozen candidate host was still configured for 8192 context tokens and 6000 prompt characters when its end-of-run hashes were captured. Subsequent production host changes are separate work; they do not modify or relabel this experiment.

## Official API references

Retrieved December 10, 2026; these references support API mechanics, not the experiment's semantic results.

- [Ollama chat API](https://docs.ollama.com/api/chat): native `think`, `format`, final status and usage fields.
- [Ollama thinking controls](https://docs.ollama.com/capabilities/thinking): model control discovery and separate reasoning/final fields.
- [Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs): JSON schema generation and validation.
- [Official Qwen3.5-9B model card](https://huggingface.co/Qwen/Qwen3.5-9B): mode controls and sampling guidance; no support for the old textual soft switches.
