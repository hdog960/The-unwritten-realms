# Natural actions — v0.8.1 development checkpoint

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

## Interpretation and execution

Ordinary perception and posture have a deterministic fast path that uses the shared catalog. It handles observation, listening, peeking, concealment, crouching, lying down and standing, including safe short sequences and references to an earlier named object in the same submission.

In PC mode, other ordinary typed actions are interpreted before the legacy mechanics can commit a guessed or partial result. Exact authored suggestions and complete deterministic perception/posture plans can resolve directly. Questions, refusals, reports, promises and conditional intentions retain their non-executing boundaries.

The PC model returns only a bounded plan:

```json
{
  "mode": "attempt",
  "steps": [
    {"capability": "observe", "target": "bridge.chain"},
    {"capability": "listen", "target": "here"}
  ]
}
```

The output schema has complete, separate attempt and non-attempt variants. Each step is constrained to an exact group of compatible capabilities and targets; legal IDs cannot be combined into an unsupported pair. Structured decisions use neutral repetition settings, separately from narrative sampling. The contract allows one to four ordered steps. Other modes—question, statement, conditional, cancel and clarify—must contain no executable steps. Unknown modes, duplicate JSON keys, extra effects, state patches, unavailable targets and invalid capability/target pairs are rejected. A syntactically valid interpretation is still not proof of correct language understanding.

The engine checks each step against the state produced by the previous one. It stops when an attempt fails or a target becomes unavailable. Earlier successful steps remain accurately recorded; the outcome does not pretend that nothing happened. A submission creates one turn, one history pair and at most one aggregate material event. Repeated take/eat steps cannot duplicate a unique item or consumed food. Confirmed dangerous-release rules still require the player's explicit acceptance of the disclosed risk.

The source wording also constrains the method. Explicit requests for unimplemented supernatural abilities, such as conjuring a key or teleporting, cannot be replaced with forcing a hatch or ordinary travel. The current method check covers a bounded set of explicit ability verbs and common polite/first-person prefixes, checked against authored capabilities. It is not a general proof that every paraphrase preserves the requested method. Questions about exposing oneself from cover and reversing a beacon decision receive their actual current stakes without executing the hypothetical action.

Harmless PC interpretations can execute immediately. A newly interpreted consequential plan, including novel model-selected travel, is shown as concrete authored commands for confirmation before its effects are applied. Malformed, incomplete or failed PC interpretations leave the save unchanged and retain the user's message. This confirmation is an in-game intent check for consequences, not permission for development work.

The smaller browser 360M model retains its compact compatibility interpreter because the full catalog does not fit its 2,600-character prompt allowance. The deterministic action improvements are shared by both modes; the complete contextual model planner is the PC path.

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

## Evidence and remaining limits

The independent natural-action suite contains 102 cases spanning all nine scenes. It covers the reported sequence, saved context, ordinary action families, source-intent boundaries, sequencing, changed objects, physical gates and memory retrieval. It supplies plans directly when testing engine execution; that is deliberately separate from evaluating the model's ability to produce the right plan.

The browser interaction test exercises the production app and PC HTTP host with explicit model doubles. Actual Qwen3.5 9B planning is evaluated separately with frozen source, raw outputs and declared semantic expectations. See [evaluation cases and acceptance criteria](NATURAL_ACTION_EVALUATION.md), [inference evidence](ai-evidence/README.md), and [release status](AI_RELEASE_STATUS.md).

The frozen follow-up model run produced 10 valid plans from 10 requests; independent review still found only six of eight new cases useful and one of two repeated regressions correct. The model still missed the referent in the original peek sentence and substituted a physical method for conjuring. Later engine changes are verified by six deterministic replay tests using those recorded plans and by an independent [engine replay review](ai-evidence/action-plan-engine-replay.md). These replays establish the tested repairs without changing the frozen model results or claiming new inference success.

There is no claim that arbitrary possible RPG actions are implemented. New objects, advanced combat, social simulation, equipment systems and the full branching campaign still need authored state and rules. Plans may use current public targets plus `here`; they cannot predict an undiscovered entity or an unseen destination object. A future interaction that requires new knowledge must first acquire that knowledge. This checkpoint is the reusable action boundary for expanding those systems.

Factual narration remains a separate release blocker. The same-model reviewer has previously rejected correct drafts as well as bad ones. More fluent prose, green code tests, and a valid action schema do not establish a qualified Dungeon Master.
