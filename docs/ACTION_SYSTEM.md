# Natural actions — v0.9.5 direct PC execution

This checkpoint resolves bounded mixed speech, questions, promises, restrictions and physical actions in original source order. The deterministic path and model-plan execution share public identities, original per-step wording and current state. Present promises with embedded question words remain promises; recall uses durable memory. Each submitted request creates one saved turn, with exact individual delivered statements and open commitments attached to its aggregate event. Ambiguous reported content and unsupported actions remain explicit limits.

## Problem addressed

The first PC playthrough exposed a whole-pipeline problem. "Quickly hide" did not preserve posture or cover. "Peek my head out to see what it is" then lacked a usable referent and was treated as an unknown action. The old interpreter discarded the opening branch snap, accepted only a small inspect/move/talk schema, and treated the body-part word "head" as movement.

The repair replaces the interpretation boundary across all nine current locations. It is not a new alias for one sentence, and it is not the complete World Bible implementation.

## Shared world catalog

`world-affordances.js` derives public scene entities, current descriptions, sensory facts, visible routes, owned equipment and available action/target pairs from saved state. Every local object has a scoped identifier, such as `bridge.chain`, `camp.stew` or `crossroads.noise`. Routes and inventory have stable identifiers. An object that is absent, consumed or not yet discovered cannot become available because a model names it.

The catalog distinguishes possible attempts from successful outcomes. The route to the keep remains a known destination while Gorren blocks it; the engine responds with the actual obstacle. Likewise, naming a shot does not create a bow or an arrow. Dead and absent actors, a lowered slab, an empty reliquary and exhausted food retain their current state.

`here` is a narrowly scoped relative target for observe/listen/peek. It means the surroundings at the moment a step executes. If a model leaves a sensory target generic, the engine can bind an explicitly named public target or a standalone pronoun to established focus. An explicit survey of the surroundings takes precedence over focus, and a demonstrative such as "that ogre" cannot silently become the last inspected chain. Named objects keep their original identity; a chain in a previous location cannot become a different object after travel. The record includes the actual resolved target.

## Persistent interaction context

Schema-1 saves now record posture, local cover, current focus and whether the opening noise has been investigated. Hiding changes position and posture without guaranteeing invisibility or granting passage. Peeking can observe from that cover. Standing leaves it. Travel clears local cover and focus. The original noise remains an unidentified sound until observation reveals the existing authored deer; that deer does not respawn on later inspections.

New saves identify the opening sound as the initial focus. Existing saves gain neutral defaults for newly recorded posture and cover. Unrecorded decorative details, such as a generated ancient oak, are not imported into canon.

The interpreter receives current public facts, posture, cover, focus, and bounded recent canonical action/outcome pairs. Polished display narration never supplies entities, inventory, memories or resolved effects. Consequential memory remains available when the rolling chat history is gone. Scoped action targets are also retrievable through established short entity names, so a pronoun action affecting `bridge.peg` can later answer a question about the peg.

`action-references.js` resolves a person, object, plural group or place before checking whether that identity supports an operation. Authored pronoun and grammatical-number metadata distinguish Gorren from his club, Mara from the stew, and plural charts from a singular object. Explicit object names and possessive phrases retain their target; a contextual person in a leading modifier does not replace the affected object. An unavailable referent cannot become a convenient different target. A uniquely grounded harmless observation may correct a model-selected target; a consequential disagreement requires clarification.

The optional validated `event.referenceTrail` preserves actual ordered focus, including repeated attention such as pot → charts → pot. A travel step clears the old local trail; later observations in the same turn belong to the destination and remain available after reload. Existing saves without the field still load. Their older entity sets are treated as unordered when they lack chronology. Repeating a single inspection adds no extra reference-only event; compound attention involving distinct targets is retained even when final physical state and focus match the starting state. This records resolved interactions, never decorative narration or proposed but rejected targets.

An ambiguous neutral observation may explicitly survey the current surroundings. Its response states that no particular object was identified; it is not reported as fulfillment of the unresolved target. Tool pronouns still require the existing method checks and can need clarification. These are bounded language rules, not a general semantic proof.

## Interpretation and execution

Ordinary perception and posture have a deterministic fast path that uses the shared catalog. It handles observation, listening, peeking, concealment, crouching, lying down and standing, including safe short sequences and references to an earlier named object in the same submission.

In PC mode, other ordinary typed actions are interpreted before the legacy mechanics can commit a guessed or partial result. Exact authored suggestions and complete deterministic perception/posture plans can resolve directly. Questions, refusals, reports, promises and conditional intentions retain their non-executing boundaries.

The PC model receives engine-owned slices of the complete original request and returns only a bounded plan. For “I inspect the chain. I listen.”, the two source IDs identify those exact clauses:

```json
{
  "version": 2,
  "mode": "attempt",
  "clauses": {"s0": "attempt", "s1": "attempt"},
  "steps": [
    {"source": "s0", "capability": "observe", "target": "bridge.chain"},
    {"source": "s1", "capability": "listen", "target": "here"}
  ]
}
```

The output schema has complete, separate attempt and non-attempt variants. Each step is constrained to an exact group of compatible capabilities and targets; legal IDs cannot be combined into an unsupported pair. Structured decisions use neutral repetition settings, separately from narrative sampling. The contract allows one to four ordered physical steps and up to eight source clauses. Only clauses marked attempt own steps. Questions, statements, promises, conditions, cancellations and engine-recognized constraints may coexist with those actions without being converted into additional physical steps. Unknown modes, duplicate JSON keys, extra effects, state patches, unavailable targets and invalid capability/target pairs are rejected. Production source-aware contexts reject old v1 replies; the legacy context remains available for compatibility adapters and frozen replays. A syntactically valid interpretation is still not proof of correct language understanding. See [the complete v2 protocol](ai-source-protocol-v2.md).

The engine checks each step against the state produced by the previous one. It stops when an attempt fails or a target becomes unavailable. Earlier successful steps remain accurately recorded; the outcome does not pretend that nothing happened. A submission creates one turn, one history pair and at most one aggregate material event. Repeated take/eat steps cannot duplicate a unique item or consumed food. Confirmed dangerous-release rules still require the player's explicit acceptance of the disclosed risk.

The source wording also constrains the method. Explicit requests for unimplemented supernatural abilities, such as conjuring a key or teleporting, cannot be replaced with forcing a hatch or ordinary travel. The current method check covers a bounded set of explicit ability verbs and common polite/first-person prefixes, checked against authored capabilities. It is not a general proof that every paraphrase preserves the requested method. Questions about exposing oneself from cover and reversing a beacon decision receive their actual current stakes without executing the hypothetical action.

Submitting a PC action is the player's instruction to act. A complete source-bound interpretation runs immediately through the existing engine validation and single-save path, including movement, item interactions and ordered consequences. The app adopts the validated preview once; it does not interpret or execute it again. The prior blanket confirmation was removed after the player reported a clear first-turn movement being needlessly stopped. Undo restores the complete preceding turn. Invalid plans cannot apply effects, and save failure or a stale response still prevents a commit. The compatibility export `actionPlanNeedsConfirmation` returns false; it does not validate a plan or authorize bypassing any engine rule.

The smaller browser 360M model retains its compact compatibility interpreter and its separate proposal confirmation because the full catalog does not fit its 2,600-character prompt allowance. The deterministic action improvements are shared by both modes; the complete contextual model planner is the PC path.

## Legacy false effects removed

The broader regressions caught and now guard against:

- Imagined, quoted, reported and refused attacks being executed as combat.
- Walking or spitting near reeds silently awarding hidden coins.
- Merely naming Mara starting a conversation and granting her map.
- Hiding behind something being treated as discovering the branch-snap creature.
- Hiding an item being mistaken for hiding the character.
- An unknown cover target being silently replaced with a different object.
- An actor's nonexistent sword being replaced with the player's owned sword.
- Paying or eating as the first half of a longer sentence while the remainder was ignored.
- A harmless observation being escalated by a valid-looking model plan when its named target was unresolved.

## Methods, quantities and source scope

An allowed capability/target pair describes a possible operation, not every way of achieving the same goal. Each authored binding now declares its method, tool IDs, amount, movement, prerequisites, effects and confirmation. Only public method summaries reach the model; undiscovered rewards remain private.

`action-contracts.js` compares explicit requested or forbidden instruments, payment quantities and movement constraints with that concrete operation. A voice-only distraction cannot silently become a thrown stone. A partial offer cannot silently spend the full toll. A carried sword, bow, arrow, rope or charm must be the actual required object; historical discovery does not create current possession. Tool aliases come from carried inventory and declared visible fixtures. This is bounded explicit-conflict detection, not an unrestricted semantic parser.

Independent immediate clauses are bound to their ordered plan steps. Refused and future conditional clauses are excluded from executable source text. Known explicit action families also constrain proposed steps, so a refused attack cannot be selected as the interpretation of an immediate payment. Each step is checked against its own source clause and the state after earlier steps, rather than comparing every initial-state tool requirement with the entire paragraph. Unfamiliar wording still requires model interpretation; deterministic checks do not establish that the model understood it.

The source-aware path also checks later cancellations against earlier proposed actions before any effect. A matching or unresolved revocation asks for clarification; an unrelated known refusal does not cancel a different operation. Every source clause remains accounted for. These bounded checks do not prove that an unfamiliar model interpretation preserves every nuance.

Present restrictions have their own engine-generated representation. They can retain a scene, cover, posture or minimum balance; cap gross crown spending; or exclude interaction with a named public target. A contact restriction such as leaving something untouched permits observation. Leaving a target alone excludes attention as well. Leading independent restrictions and explicit whole-turn restrictions apply across the request; a trailing restriction normally binds to its adjacent physical source. Quoted or promised future contents do not create current restrictions. Known contradictions are rejected before simulation; the actual intermediate state is checked again after every admitted step.

Opening, forcing and descending through the hatch are separate operations. Opening uses the carried silver charm; forcing uses the sword hilt and costs up to three health, with a floor of one. Either opening operation leaves the player upstairs. Descending uses the resulting open passage. A force instruction is not automatically replaced with a charm merely because the charm is carried.

Bow ammunition is spent only when its attack commits. Contract validation happens before expenditure, so spending the last arrow cannot make the same action fail a later inventory check. Restoration likewise requires the actual charm and known alignment. Confirmations expose the method, quantity and relevant cost before a consequential interpreted plan executes.

## Questions, dialogue and durable speech

A valid question, statement, refusal or conditional plan has zero executable steps. It still becomes a saved exchange; zero effects are not treated as an invalid response. A question about a named known object receives its current facts. A cause or history that is not established is identified as unknown rather than answered with invented lore.

NPC topic responses use speaker-scoped authored knowledge. Asking Mara about the bell, the keep, the charm, the alignment or the stew retains that subject instead of becoming the generic map-giving introduction. Asking about food does not eat it. Unsupported topics receive an honest knowledge limit. Model-interpreted statements resolve their present audience and enter durable testimony as claims, without promoting the claimed events to truth.

Mixed turns execute each clause against the state left by the previous clause. A question before payment sees the old balance; one after payment sees the new balance. Speech after travel reaches only an actually present addressed listener. A character mentioned inside a report, quoted sentence or promise is not automatically its recipient. A promise to Gorren about Mara is recalled as a promise to Gorren. Delivered statements and promises retain their exact original source ranges, audience and source scene; promises remain open. Save/reload and undo handle the aggregate turn, with no duplicated subturns. Failed physical attempts or undelivered addressed speech stop later clauses and accurately preserve any already completed prefix.

The PC planner retains its 8,000-character prompt allowance. The host chooses 8,192 context tokens when complete UTF-8 prompt bytes plus the requested output and 512 template reserve fit; otherwise it uses the existing 12,288 ceiling. Overflow still fails explicitly. The browser's small-model budget is unchanged. Optional recent context is admitted or omitted only as whole records. The v0.8.6 bounded stress checks across nine scenes, ten carried items and up to eight source clauses measure maxima of 7,866 prompt characters, 6,599 schema characters and a 16,414-byte HTTP body. These are measured sizes, not tokenizer or hardware guarantees. Actual MSI GPU allocation is separately recorded in the inference evidence.

## Evidence and remaining limits

The independent natural-action suite contains 102 cases spanning all nine scenes. It covers the reported sequence, saved context, ordinary action families, source-intent boundaries, sequencing, changed objects, physical gates and memory retrieval. It supplies plans directly when testing engine execution; that is deliberately separate from evaluating the model's ability to produce the right plan.

The browser interaction test exercises the production app and PC HTTP host with explicit model doubles. Actual Qwen3.5 9B planning is evaluated separately with frozen source, raw outputs and declared semantic expectations. See [evaluation cases and acceptance criteria](NATURAL_ACTION_EVALUATION.md), [inference evidence](ai-evidence/README.md), and [release status](AI_RELEASE_STATUS.md).

The v0.8.5 reference suite adds 33 cases covering typed identity, grammatical attachment, wrong-target proposals, tools, unavailable targets, compound focus, travel and save/reload. Independent review found and corrected modifier attachment and ordered-history defects before integration. This is deterministic engine evidence; the frozen actual-model results below belong to their recorded earlier source revisions.

The frozen follow-up model run produced 10 valid plans from 10 requests; independent review still found only six of eight new cases useful and one of two repeated regressions correct. The model still missed the referent in the original peek sentence and substituted a physical method for conjuring. Later engine changes are verified by six deterministic replay tests using those recorded plans and by an independent [engine replay review](ai-evidence/action-plan-engine-replay.md). These replays establish the tested repairs without changing the frozen model results or claiming new inference success.

There is no claim that arbitrary possible RPG actions are implemented. New objects, advanced combat, social simulation, equipment systems and the full branching campaign still need authored state and rules. Plans may use current public targets plus `here`; they cannot predict an undiscovered entity or an unseen destination object. A future interaction that requires new knowledge must first acquire that knowledge. This checkpoint is the reusable action boundary for expanding those systems.

Factual narration remains a separate release blocker. The same-model reviewer has previously rejected correct drafts as well as bad ones. More fluent prose, green code tests, and a valid action schema do not establish a qualified Dungeon Master.
