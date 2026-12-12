# Source-bound action protocol v2

This document describes an implementation candidate, not release qualification or a new actual-model evaluation result. The existing frozen evaluation and its diagnosed failures remain unchanged.

## Why this boundary changed

A valid capability/target pair does not prove that the player requested its method, target, or effects. The previous planner could correctly propose inspecting the hoist while the executor treated an unfamiliar refusal in the same message as another required positive action. Separately, the deterministic perception path could choose a familiar noun from an excluded clause while ignoring the intended object and an unexplained qualifier.

The revision addresses these as separate boundaries:

1. The fast path must account for the complete positive clause and its supported qualifiers. An unexplained remainder returns control to the PC interpreter before any action is committed.
2. The model assigns dispositions to engine-generated source IDs and cites an immediate source for every executable step. It cannot rewrite the source text.
3. The engine independently checks known command families, protected clauses, explicit tools, quantities, exclusions, target availability, and physical prerequisites. Those checks also apply to generic perception. A proposed observation cannot silently substitute for a physical test with fingers or a tool.

Gorren’s visible iron-bound club is an explicitly owned scene object, `bridge.club`, with `owner: "bridge.ogre"`. It supports perception and does not become a player inventory item or an available pickup. It is not presented as abandoned loot when its owner leaves.

## Context and response APIs

`actionContext(state)` continues to supply the legacy v1 context for authored adapters and frozen replays. `actionContext(state, originalInput)` supplies the production v2 context, including `sourceText` and `sourceClauses`.

Each source clause has an engine-generated ID, an exact `[start, end)` range, and its original text. Positions use JavaScript UTF-16 string indices, so `raw.slice(start, end)` always reproduces the stored slice even with Unicode. The ordered ranges cover the complete accepted input, including punctuation and whitespace. Quoted punctuation is masked during segmentation; quoted commands do not become independent executable clauses.

In v0.8.4, source forms no longer inherit a legacy keyword classifier's guess. Narrow outer forms distinguish present promises, reported speech, questions, refusals and deferred conditions. Exact visible-actor vocatives can be recognized without inventing a listener. A question word inside a promise or a speculative adjective inside an observation does not hard-lock the whole source to a question. Auxiliary-looking imperatives and immediate choices remain available; unfamiliar language stays model-interpreted. Completed quoted sentences followed by explicit independent commands are separated while quoted contents and promised future sequences remain protected.

The generation schema now carries only source/capability/target combinations compatible with those constraints and explicit target exclusions. Its nonexecuting mode choices also reflect the actual sources. One known command cannot generate extra steps, and more than four required commands cannot produce a partial executable branch. Strict parsing and execution still revalidate the proposal; decoder restrictions do not prove semantic understanding.

The prompt carries source pairs once, after current world facts and the selected whole canonical history records:

```json
{"source_clauses":[["s0","Forget paying him. "],["s1","I inspect the hoist."]]}
```

These are immutable input slices. The model returns IDs and dispositions, not regenerated quotations or paraphrased instructions:

```json
{
  "version": 2,
  "mode": "attempt",
  "clauses": {"s0": "cancel", "s1": "attempt"},
  "steps": [{"source": "s1", "capability": "observe", "target": "bridge.hoist"}]
}
```

Every source ID must be accounted for exactly once. A step can cite only a source classified as an immediate attempt. Steps preserve source order. A known single-command source permits exactly one corresponding step; a model cannot duplicate it or append another operation. Known positive commands cannot be relabeled as cancellations or reports. Hard refusals, quotations, questions, promises, and future conditions cannot be promoted into physical execution.

The accepted dispositions are `attempt`, `question`, `statement`, `promise`, `conditional`, `cancel`, `constraint`, and `clarify`. Only the engine can admit `constraint` for an explicitly recognized present restriction; a model cannot invent predicates or assign the disposition to arbitrary text. Complete active and inactive root schema variants retain the tested decoder pattern: active plans require one to four steps; inactive plans require an empty array. No common-parent `allOf` merge is required.

Source coverage does not establish unrestricted semantic equivalence. An unfamiliar clause may still be misclassified by a model. Unknown compound phrasing may supply more than one proposed step from the same source, subject to the four-step bound and all authoritative effect checks. This remains a model-quality risk to measure independently.

A v2 context rejects v1 replies. Legacy acceptance is available only when source clauses are absent. Additional model fields, rewritten source text, unknown IDs, omitted sources, invalid pairs, and state patches fail parsing.

## Execution and saved clarification

The original full input remains the player’s history entry. The executor takes each step’s constraint text directly from the corresponding engine source range. It evaluates that step against the state produced by preceding successful steps. For example, forcing a hatch and descending use separate source clauses; the descent is checked after the hatch is open.

Before any step executes, a later cancellation is also compared with earlier steps across the complete request. A matching command family and public target revokes the earlier proposal; an unrelated known refusal does not. A later cancellation whose scope cannot be resolved asks for clarification before effects. A leading refusal cannot revoke a fresh instruction that follows it. This remains bounded command/target analysis, not a claim to understand every possible correction.

Source IDs do not bypass method checks. An observation with a specified physical instrument cannot be treated as successful manipulation. The sensory guard requires positive evidence of a physical command, contact-body instrument, or named object/instrument; an unfamiliar manner phrase such as curiosity is not physical evidence. Eyes and ears remain valid for sensory requests. Explicit excluded object IDs cannot become inspection targets. Monetary amounts cannot become the fixed toll merely because the capability is `pay`.

A deterministic v2 clarification is a saved, nonexecuting exchange: exact player input plus the engine’s actual explanation. It increments the dialogue turn and preserves history, with no physical state change or achievement event. This makes the explanation available to the next canonical context and to ordinary save/reload. The UI commits it rather than showing it only in transient status. It does not replace the explanation with generated narration.

Malformed or incomplete raw model output remains a retry/error path. It is never copied into canonical history. The normal bounded history policy still applies; this revision does not add an unlimited dialogue archive.

## Promises and reports

The v2 `promise` mode distinguishes a present commitment from a report about past events. The engine records the exact original words as an open commitment for the currently present, addressed audience. Saying the words does not fulfill the commitment, move the player, transfer an item, or establish the claimed events as world truth. An absent listener receives no testimony or commitment record.

As of v0.8.6, mixed report/promise/question and physical-action turns use an ordered source schedule. Each clause resolves against the actual intermediate state. A present promise can precede an inspection; an informational question does not consume food; a question after payment sees the resulting balance. The complete request is interpreted before any real save is changed. Known contradictory restrictions or unresolved source meaning reject the whole proposal before effects. During execution, a physical obstacle or undelivered addressed speech stops later clauses while preserving an honestly described completed prefix.

The aggregate event optionally stores bounded `speech` entries with exact source ID, UTF-16 range, original text, kind, actual listener IDs and source scene. Derived commitment and testimony records link to the same event and source. Legacy saves without this field still load. These records survive removal of display history; promises remain open and reports remain player claims. A named absent listener is never replaced with an actor mentioned in the topic. Confirmation describes speech and restrictions as well as physical effects; preview/cancel cannot record partial promises. One committed submission increments one turn and adds one history pair, and undo restores the whole preceding save.

## Bounded prompt, schema, output, and context allocation

| Boundary | Limit or rule |
|---|---|
| Legacy v1 schema | 4,096 serialized characters |
| V2 schema | 8,192 serialized characters |
| PC prompt | 8,000 characters; essential facts are never truncated |
| Browser-model prompt | 2,600 characters, unchanged |
| Executable steps | Four |
| Source clauses | Eight |
| V2 requested output | 512 tokens, inside the host’s unchanged 768-token hard cap |
| HTTP request body | 32 KiB, unchanged |
| Ordinary PC context allocation | 8,192 when prompt UTF-8 bytes + output allowance + 512 reserve fit |
| Larger PC context allocation | 12,288 when required; inputs that exceed the conservative maximum fail before inference |

The original v2 stress case used an inspected bridge, crouched posture, current cover/focus, ten carried items, eight unfamiliar source clauses, and a complete 400-character input. The v0.8.6 checks across all nine scenes measure maxima of 7,866 prompt characters, 6,599 schema characters and a 16,414-byte serialized request. A representative eight-clause/four-step response is 492 characters compact or 699 pretty printed. Character measurements are not a tokenizer guarantee; truncated or invalid responses remain rejected.

The larger schema ceiling is required by exact capability/target alternatives, source enums, and complete active/inactive variants. The prompt and context maxima were not raised for v2. Simple inventory ownership sentences avoid repeating the item label already present in the entity tuple; all other essential descriptors remain whole or explicitly reference their exact occurrence in the scene description. Optional recent canonical turns can be omitted only as whole records.

Arbitrarily long legacy inventory labels or additional essential context can exceed these measured cases. Such requests fail explicitly; there is no claim that every possible save fits the finite prompt budget.

Host metadata distinguishes the default and maximum context sizes, and each generation reports the actual applied size. An earlier native runner failure has an unproven cause. The adaptive allocation reduces ordinary-request allocation; it is not evidence that memory pressure caused that failure or that inference reliability is now established.

## Verification scope

Automated coverage includes the diagnosed refusal, club-target, physical-method, and payment cases; additional combinations of perception heads, qualifiers, methods, source dispositions, and explicit exclusions; later revocations versus unrelated refusals; immutable source coverage; v1/v2 separation; complete schema variants; promise memory through reload; saved clarification; all-scene budget checks; and host byte-boundary tests.

The mobile browser test double has been updated for v2, including saved clarifications and rejection of stale v1 responses. That is protocol/UI test code, not model evidence. A fresh actual-model evaluation and final browser checks must run after the candidate is independently reviewed and frozen.
