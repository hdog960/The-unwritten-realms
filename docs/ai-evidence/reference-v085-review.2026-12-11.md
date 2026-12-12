# Independent typed-reference review — v3 passes

**The independent bounded review gate passes.** All twenty final checks pass against the exact twelve-file v3 receipt, and all reviewed hashes remain unchanged. Root integration, the full test suite, browser validation and actual model/prose qualification remain separate gates.

## Findings resolved

The first candidate allowed a modifier pronoun to displace an explicit affected object. A correct plan to examine the campfire while beside Mara became an examination of Mara; a correct chain inspection near Gorren became an examination of Gorren. Baseline 09d3 kept those named targets. The corrected resolver identifies a clear operative command after a leading modifier and preserves explicit nouns conservatively when operative wording is unfamiliar or interrogative. It also distinguishes personal `her` before a location modifier from possessive `her` before a noun phrase. Checks cover both directions: a person used only as context does not become the target, while the actual personal target remains the target despite a trailing place noun.

The first candidate also reconstructed chronology by reversing a deduplicated event entity set. Pot → charts → pot → Mara consequently made a later neutral reference select the charts. The final candidate stores an explicit ordered `referenceTrail`, including repeats. It reads that trail newest first without treating legacy entity-set order as evidence. Missing legacy order remains honest ambiguity.

A second review exposed a scene-boundary issue: traveling to camp and then inspecting charts and Mara recorded the correct post-arrival trail, but the history reader stopped before consuming it. V3 consumes that post-arrival trail before excluding the previous visit. The final save/reload/history-erasure check correctly recovers the charts.

## Verification

Twenty focused deterministic checks passed. They include the observed failures and nearby controls: leading and trailing locative qualifiers, explicit possessions, a legitimate visible carried-instrument antecedent, instrument-first affected-target scope, original physical-method preservation, an unfamiliar operative verb, a qualified information question, repeated-reference order, post-arrival order, legacy saves, and six malformed trail shapes/values. No native inference or browser action occurred.

The optional trail is validated as a bounded array of safe string IDs belonging to its event. Old saves without the optional field still load. Tests with a string, oversized array, unsafe ID, unrecorded ID, non-string entry and nested entry all reject the save. Actual engine-authored trails reload successfully.

The changed historical tests now establish a real antecedent before using a pronoun; their original material-preservation assertions remain. This strengthens the intended setup instead of allowing a supplied arbitrary target to manufacture identity.

## Limits and evidence

These checks validate the shared resolver, execution integration and persistence behavior. They do not establish that a model will infer the right plan or narrate it accurately. Tool-pronoun method interpretation and new physical mechanics are not added by this patch. No repository source was changed by the reviewer.

The full review history is preserved in this directory. Two invalid exploratory/preparation instrument setups were detected by validation and excluded from findings; the completed rechecks explicitly select the visible inventory charm and verify its focus before the tested interaction. Earlier failing reports and scripts are unchanged.

Final report: `recheck-v3.json`

Final report SHA-256: `b955b3a998b9da096a3e06313e7bac9dfb0469c2fe8b93d9430ad02027060dac`

Reviewed receipt: `reviewed-receipt-v3.json`

Source base: `09d3f6142fb44649f876719f3645bcb72083e0be`
