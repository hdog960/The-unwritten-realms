# Grounded PC composition and questions — v0.9.3

## Purpose

The completed v0.8.8 native comparison found factual inventions in free prose and unreliable same-model review. Gemma withheld every gameplay draft, including useful supported passages; Qwen falsely rejected supported controls and accepted an unsupported promise condition. Complete facts and successful transport were already present. The preserved [native evidence](ai-evidence/README.md#v088-complete-msi-pipeline-comparison) remains unchanged.

The v0.9.0 PC path changes the generated interface. The model interprets free-form actions and selects relevant narrative details. Authored engine text supplies the final wording. This limits narrative freedom while making the supported actions, answers and current scene available without a second model judgment of prose.

## One complete result and one bounded selection

`buildNarrationComposition(result, sceneKnowledge(result.state))` returns messages, generation options and replayable context. The complete confirmed outcome is mandatory. Its order, qualifications, exact quoted commitments and answers are retained verbatim.

Optional cards come exclusively from the current visible public catalog after the turn. Whole-card selection excludes hidden lore, raw historical testimony, private state and stale arrival descriptions. Target/focus, current atmosphere and actual arrivals determine eligibility. At most eight eligible cards reach the model; it may select zero to two, subject to the saved-text budget. Inventory bookkeeping and generic self/context cards are excluded from optional scenery. Exact duplicate and literal-contained cards are removed conservatively; this does not establish arbitrary paraphrase equivalence.

The model returns only:

```json
{"version":1,"detail_ids":["bridge.environment"],"follow_up":"none"}
```

The example ID is available only when offered for that turn. The schema has no generated-prose, world-effect, dialogue or replacement-answer field. `follow_up` can select the fixed fact-free question “What do you do next?” only when it fits. Empty selection is valid for a complete short answer and is measured separately from useful added detail.

`inspectNarrationCompositionResponse` requires a normal completion, exact fields, unique currently offered IDs and valid limits. The renderer starts with the complete outcome, then adds selected whole cards and the optional fixed question. Invalid or incomplete selections retain the saved game result. No reviewer call or composition reroll follows.

## Save and authority boundaries

The rendered response cannot exceed the existing 4,096-character saved-history limit. Whole optional cards are excluded when needed; the required outcome is never clipped. Near the boundary, the schema reduces the card count or disables the follow-up. A required outcome that exceeds the supported boundary fails explicitly.

Composition runs after the authoritative action is saved. It cannot grant a possession, move the player, fulfill a promise, reveal a secret, manipulate an object or revise a confirmed event. Its context is ordinary serializable data, so archived requests and renders can be independently replayed.

The browser-only 360M narration path retains its existing behavior. The AI Lab and legacy free-prose reviewer remain available for research. Their output is distinct from current PC gameplay composition.

## Read-only questions before saving

v0.9.3 adds a separate interface for information questions the deterministic resolver cannot answer. This runs after a physical plan receives any required confirmation, but before saving its complete result. Each pending question captures whole authored facts at its own position in the ordered turn. Later actions cannot change the facts supplied for an earlier question.

The response contains one selection per question:

```json
{"version":1,"answers":[{"question_id":"q0","fact_ids":["player.location"],"unknown":false}]}
```

Only IDs offered in that question's frame are valid. An unknown answer uses an empty list and `unknown:true`. The interface has no prose or action field. Identical fact sets can share a prompt record, but every question keeps its source identity and answer slot. A packet that exceeds its complete budget is refused without cropping required material.

The engine validates the entire selection before replacing exact unresolved slots. It updates canonical display and event text together while preserving all material state, action sentences and already answered questions. Duplicate fallback strings are patched by position, never by a global string replacement. The complete result must fit the existing save boundary; otherwise no answer is replaced.

Only one native question-selection batch is permitted, with no retry. When no eligible facts exist, the game can retain explicit unknown answers without a model call. A failed or unavailable selection keeps the honest fallback alongside any valid action result. Successful later composition does not clear an unresolved-question status. User cancellation before saving prevents late commit; failed saving retains the previous world.

This gives the model a broader way to interpret wording without allowing it to invent world facts. It still depends on correct captured facts and useful model selection. Actual semantic completeness must be assessed from the full question and displayed answer, separately from schema and state checks.

## One action-plan correction

`interpretPCAction` makes at most two planner calls. A normally stopped response that fails parsing or an eligible engine admission check may receive one correction request containing the complete rejected response and the public engine explanation. It uses the same original state, source clauses, capabilities, schema and output limits. Only whole optional history may be omitted to fit; oversized required repair context stops without another call.

An eligible rejected preview has no executed steps, completed source, event or saved change apart from the unsaved clarification's turn/history. A valid model clarification, partial completion, physical failure or incomplete transport cannot trigger a repair. If correction still cannot give a useful result, an existing specific engine explanation is preserved. Both attempts remain available in the interpreter's diagnostic result; native evaluations preserve their complete requests and responses.

Consequential proposals still require the player's concrete in-game confirmation before commit. One submission produces at most one committed turn.

## Relevance and presentation in v0.9.1

Completed physical step targets and nouns in their authored outcomes can nominate relevant current public cards. Raw player quotations, reported commands, unfulfilled promises and stale attention do not nominate cards. Authored outcome text is a relevance hint, not a source of new facts or entity binding. The public catalog still supplies every selectable word.

Pure information and memory exchanges have no scene padding or fixed follow-up. A completed observation or read does not append that target's generic catalog card as a second answer. This is a presentation policy, not arbitrary paraphrase equivalence. A whole card already present in the immediately preceding narrator entry is omitted, and the fixed question is unavailable directly after that same fixed question. Prior prose can suppress literal repetition but never supplies current facts. All omissions remain explicit in the optional context metadata.

The UI displays the complete canonical result once when it already begins the composed reply. Browser free-prose replies retain a separate recorded-result block when needed. A valid empty selection explicitly says no extra detail was added; it is never counted as added atmosphere.

## v0.9.3 measured checkpoint

The final source `e82a141138e1e1ed6e27553ccc07ac4612dc5b01` passes 787 application tests, the frozen Windows gate and all 28 known-regression action/answer criteria in independent native review. Six actual question batches resolve ten pending questions using their per-source intermediate facts. Seventeen compositions add whole public details; eleven valid empty compositions retain the complete answer. All 280 fidelity checks pass. The [full analysis](ai-evidence/v093-pipeline-analysis.md) preserves the original 27/28 run, the narrow visible-state fact correction and the separately labeled final retest.

The lighting completion card now retains its historical qualification and includes the current visible lantern description when the lantern is actually in the question's captured public catalog. This prevents a correct completion-history answer from omitting the requested current condition. It does not claim an offsite current observation. Minor truthful repetition and a small authored bell-continuity issue remain; the result supports the bounded private playtest, not unrestricted prose or physical-device qualification.

## What must still be measured

Application tests establish the bounded rendering, state, transport and persistence contracts. Native evaluation must separately assess original intent, unnecessary or missing actions, first-pass versus repaired plans, useful detail selection, empty selections, repetition, material errors in the actual displayed result, response time and continuity after reload.

An always-empty composer does not establish useful atmospheric selection. Accurate rendering cannot correct an inaccurate canonical outcome or an already accepted wrong action. The constrained style also needs a physical phone playtest. No application-test count alone qualifies the full Dungeon Master or the unimplemented World Bible.
