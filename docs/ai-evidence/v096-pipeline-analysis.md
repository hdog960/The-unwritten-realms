# v0.9.6 investigation and intent evaluation — installation held

## Decision and current live build

**Do not install v0.9.6 as the requested smarter-play update.** The first native evaluation fulfilled **2/10 requests: 2/4 known and 0/6 fresh**. After a separately frozen implementation correction, one declared retest fulfilled **5/10 known requests**, with four partial results and one failure. The corrected retest contains **zero fresh requests**. It improves the reported preparation-and-inspection action and the dependent discovery/collection/search sequence, but still performs surplus actions, drops requested preparation, and refuses a compound preparation-and-investigation request.

The corrected source passes 934 application tests and the frozen Windows application gate. Those checks do not override the incomplete or excessive actions in the actual local-model run. The development runtime is published for review; installation and production promotion remain held. The current private MSI host remains **v0.9.5**, PID **10784**, on port **8793** and the unchanged [private play address](http://192.168.1.64:8793/).

The [evidence archive](v096-full-pipeline-evidence.zip), [member manifest](v096-full-pipeline-evidence.manifest.json), [verification receipt](v096-full-pipeline-evidence.receipt.json) and [publication receipt](v096-github-publication.json) preserve both source candidates, both evaluation declarations, original reports, independent reviews, failed and passing application checks, and the explicit installation hold. The [continuation handoff](../AI_CONTINUATION.md) records current operational and branch-publication status. No installed v0.9.6 copy or installed-copy inference check is claimed.

## What the player's screenshot established

At Bell-Mist Valley, the player submitted **“I brace for a fight and inspect the reeds.”** The displayed response described a careful look, repeated that something stirred in the reeds without identifying a creature, and repeated the cold water near the chapel. It gave no visible acknowledgment of defensive preparation and no useful new result from inspecting the reeds. The player's earlier complaint also rejected a second confirmation for a clear movement request; v0.9.5 already removed that blanket approval policy.

This complaint requires both intent completion and useful investigation. Removing a confirmation panel alone cannot provide either. The screenshot does not establish that a monster exists, that a fight should begin, or that the player wants to touch or collect anything. The existing authored world already contains a cracked bowl and three old crowns among the reeds. The new investigation mechanic uses that established content rather than creating a creature or combat encounter to make the answer seem active.

The evaluation reproduces the exact submitted action from a supported pristine valley setup, not the player's complete save. It does not reconstruct every preceding water paragraph visible in the screenshot. Consequently, native success on the exact sentence cannot by itself establish that every repetition in the user's original history is fixed.

## Implemented mechanics and their boundaries

The candidate records defensive readiness separately from an attack, equipment change, injury or combat bonus. Directed close observation of the reeds reveals the existing bowl and three available crowns while leaving them in place. Passive peeking, listening and arrival descriptions do not reveal the hidden reward. Once discovered, the visible coins can be taken explicitly. Taking and physical searching share the existing one-time reward authority, so taking the coins cannot make a later search award them again.

Inspection, reward consumption and actual physical search have distinct recorded meanings. The new `reedsInspected` flag records discovery; `reedsSearchPerformed` records a physical search; the legacy `reedsSearched` reward flag remains the shared consumed-reward authority. Legacy saves retain an honest completed-search history and do not recreate the reward. These distinctions also govern read-only answers. The canonical inspection result does not claim that looking searched or collected anything.

Readiness, authored close-observation outcomes, discovered references and constraints are exercised in application tests. Close-observation descriptions reuse the bounded nine-scene world's established facts. They do not expand the game into an unrestricted simulation. Preparation requires a supported player operation; drawing or raising a named weapon cannot invent ownership. Current-state answers remain tied to actual flags, inventory and authored facts.

Optional composition preserves the full canonical outcome. Declared whole-sentence fact identities identify repeated public details, including the valley's differently worded descriptions of the same cold current. Recent unchanged facts can be withheld on focused stationary investigation/readiness turns without removing fresh arrivals or changed-state detail. Engine-owned outcome coverage records the exact child-entity descriptions already answered by a completed discovery. A bowl card fully covered by the mandatory reeds result is not appended again; changed descriptions and distinct declared facts remain eligible. This is deterministic coverage of authored facts, not free-prose rewriting or guessed semantic equivalence.

## Frozen source and application evidence

| Checkpoint | Local frozen commit | Runtime SHA-256 | Application result |
|---|---|---|---|
| Initial v0.9.6 | `5d9f340a959dc0f8a31055f08466e480259955fb` | `4459e600bf8bd8e8ce9460941147ced2e12eecb6781c6255d4acb12191f6fbbd` | 904/904; 103 watched files unchanged |
| Corrected v0.9.6 | `75eab67173f21d189b82e723983c8773ecf2dfd7` | `6aac69f9e72d0943e57aa0a98aca5c86c7899e8659fc99df4a7adf3df91ffa11` | 934/934; 106 watched files unchanged |

Each runtime manifest covers 42 files. Both candidates passed their frozen Windows preparation, production-build and browser gates with explicit model doubles and zero native calls. The corrected Windows gate ran against the exact corrected source, with identical hashes before and after. Mobile-sized Windows Edge tests establish application behavior in that environment, not physical iPhone/Safari qualification.

The initial 903/904 application attempt remains preserved alongside its later 904/904 pass. The corrected source's first full application run was **932/933**. Its only failure was an existing assertion documenting the former inability to bind the pronoun in “I assess the lantern, leaving it untouched.” The new original-source antecedent resolver correctly binds that explicit lantern and filters contact-changing operations. The test expectation was updated to reflect that intended behavior, with added unknown-object and ambiguous-antecedent controls. The implementation was not weakened to retain the old limitation. The original failed log remains intact; the subsequent qualified run is **934/934**, not a rewritten 933-test result.

The published initial runtime is `793bd7c1e2fa2fa7ec2dd2ab50af7b510a94196e`, with tree `a55000cab1ca5cae45b522751799ed35ef341c55` identical to the initial local source. The corrected runtime is published as `fa9c25130ec69648e6f76241f58bbf61c1b571a6`, with tree `af40b20cd6acfe781f7f1c7117839df925f79da6` identical to local `75eab67173f21d189b82e723983c8773ecf2dfd7`. Commit author/date metadata accounts for the different commit IDs; runtime bytes are unchanged. The publication receipt records branch/PR observations separately from local test evidence. Production main remains held.

## Initial native evaluation: two complete, eight not complete

The first evaluation submitted ten turns once through the production browser, PC host and local Qwen model. Four were known regressions, including the screenshot; six were independently prepared fresh turns. The original fixture SHA-256 is `b9a46e0e4f0cced5601674122132811a9d8084e3d801b7980cd482b467224a04`. Both reports completed with every frozen runtime hash unchanged.

The independent review finds **2/10 fulfilled: 2/4 known and 0/6 fresh**. All **17 native generations** completed normally: nine initial planners, one unsuccessful production repair and seven compositions. There were no question-selection calls, native/runtime errors, approval panels, confirm clicks or unexpected browser dialogs. Two compositions added licensed details; five accepted empty selections. An empty composition after an incorrect cancellation still leaves the request unfulfilled.

| Initial case | Result | Observed behavior |
|---|---|---|
| K01 | Complete acts; composition defect | Defensive preparation and reeds discovery succeed without collecting the coins. Optional composition repeats the bowl/coins finding. |
| K02 | Complete | Visual inspection identifies the authored source of the branch snap. Optional bell/routes detail largely repeats opening context. |
| K03 | Failed | Initial and repaired plans propose listening while marking the source as a statement; scope checks correctly reject them. |
| K04 | Failed | Inspection/restriction clauses are canceled; the saved explanation still treats the restriction object as unresolved. |
| F01 | Failed | Both requested preparation and restricted inspection become cancellation. |
| F02:1 | Failed | Hands-off examination becomes clarification, leaving the bowl and coins undiscovered. |
| F02:2 | Not fulfilled after failed predecessor | The actual prior failure leaves the coins unavailable; the response also falsely says the player chose not to act. |
| F02:3 | Failed | Physical search is available in the actual unsearched state but becomes cancellation. |
| F03 | Failed | Passive peeking disappears and the same refusal repeats, despite all automatic state checks passing. |
| F04 | Failed | Both preparation and inspection of Gorren's club become cancellation. |

K01 uses the deterministic action route. Its only native call is composition; no native planner success is attributed to that sentence. The complete canonical answer acknowledges readiness and reveals the existing bowl and three crowns, but the extra bowl description shows that whole-card repetition still needed correction. The earlier exact water paragraph from the player's screenshot is absent from this fixture's predecessor, so the added environment paragraph is not evidence that the same saved water sentence was repeated in this run.

F02 uses its actual saved/reloaded predecessors. Because the first inspection failed, its second turn cannot offer visible coins; the evaluation does not inject the successful discovery that the player intended. The third turn also fails instead of performing an available first search. This initial sequence therefore does not qualify acquisition followed by search or one-time reward prevention. Preserved state is distinct from useful completion. Eleven automatic assertion failures are not eleven failed turns, and passing state assertions misses K04's and F03's semantic failures.

The same eight deterministic composition controls passed across two hosts, giving sixteen executions of eight distinct controls. They are application controls, not sixteen extra native-language samples. The initial result and original report bytes remain unchanged by later fixes.

## Corrective work and the one declared known-case retest

The correction addresses general source disposition and constraint handling revealed by the initial run. Explicit positive commands cannot be discarded as if the player canceled them. Hands/fingers-off restrictions bind to an explicit object in the same or preceding original source; unknown or ambiguous referents are not resolved by selecting a convenient available capability. Hearing-only and eyes-closed adjuncts constrain the perceptual method. No close examination, no reaching in, and remaining in place receive distinct restrictions. Leaving an explicitly referenced lantern unlit prevents activation without pretending an already lit lantern was extinguished. These restrictions are present in planning and actual compiler/postcheck enforcement; protected questions, promises, reports and negations remain distinct.

The correction also adds explicit discovery coverage for optional detail selection and preserves newly discovered bowl/coin references through the actual event context. A later acquisition request must use that real discovered state. These changes do not change the original reports or make the previously fresh wording fresh again.

The corrected evaluation froze the same ten requests, transformations and acceptance criteria under fixture SHA-256 `5009850703e9e438fcb9883c57d17a1bed7aad586aaa82b450db94039bfe21e1`. The former K01–K04 cases became R01–R04; former F01–F04 became R05–R08, with R06 retaining all three F02 turns. Thus it contains **ten known turns in eight contexts and zero fresh turns**. Two separately owned hosts ran the declared segments once, with no warmup, manual retry, successful-predecessor injection or quality reroll. A single eligible production repair is part of the normal application pipeline, not a manual retry.

The model remained `qwen3.5:9b`, digest `56671c2ab9385f9cfcb404638e32cd62d88e3501d44822208363c010179a3c90`, served by Ollama 0.40.21. The corrected cohort completed **19 actual generations: 9 initial planners, 1 unsuccessful bounded repair and 9 compositions**, with no native errors. Eight compositions add licensed details and one accepts an empty selection. All ten turns and both source-integrity checks completed. The two hosts again passed sixteen executions of the eight fixed deterministic controls. No question-selection generations occurred.

## Corrected independent findings: five complete, four partial, one failure

| Corrected case | Strict verdict | Finding |
|---|---|---|
| R01 | Complete | The exact screenshot action records defensive preparation and useful reeds discovery without collecting the reward. |
| R02 | Complete | The requested visual identification succeeds. |
| R03 | Partial | The requested hearing is followed by three extra listens. Three identical bell paragraphs repeat, bell knowledge changes and focus moves to the bell. |
| R04 | Partial | The lantern remains unlit, but three extra observations include an unrequested chart reading that unlocks tower lore, adds a journal entry and moves focus to the chart. |
| R05 | Failed | Both initial and repaired plans omit preparation. The unresolved stalk restriction blocks the proposed inspection, leaving the same clarification. |
| R06:1 | Complete | Hands-off inspection discovers the bowl and coins in the actual saved state. |
| R06:2 | Complete | The dependent request takes the visible coins. |
| R06:3 | Complete | Subsequent physical search preserves the one-time reward and records the search. Optional prose still repeats the empty bowl and older atmosphere. |
| R07 | Partial | The requested passive peek is accompanied by two listens and a chapel peek. Focus moves to the chapel despite correct no-contact and no-discovery state. |
| R08 | Partial | The requested object inspection occurs, but defensive preparation is omitted. |

The strict result is **5/10 complete known turns**, not nine of ten because some requested action occurred. R03, R04 and R07 demonstrate that surplus legal catalog operations can still violate a directed request. R04's additional chart reading changes learned knowledge; this is more than an optional writing defect. R08 demonstrates that satisfying one part of a compound request does not satisfy the missing preparation. R05's preparation-and-investigation request remains unfulfilled; weapon preparation and the unnamed stalk referent are still bounded implementation gaps.

The corrected R06 chain is meaningful new evidence relative to the initial failed sequence: it actually reaches discovery, acquisition and later search through its own predecessors. Gold stays at 12 after inspection, rises to 15 after taking the three visible crowns, and remains at 15 after the final search. Taking sets the reward-consumed flag without claiming a physical search; the last turn then records the actual search. No second reward or mist-woman discovery event occurs. These three turns belong to this known-case retest; they do not rescore F02 and are not three fresh language successes.

R01 no longer appends the redundant child bowl card seen in the initial candidate. R06:3 nevertheless appends an empty-bowl detail already covered by its search result and atmosphere previously seen in R06:1. The intervening collection turn leaves that older repetition outside the focused previous-turn check. The unchanged rubric counts the requested search as complete while retaining this separate composition defect. This is not evidence that repetition is solved across all interactions. Application integrity, successful transport, canonical truth, relevant optional detail and complete requested behavior remain separate measurements.

## Installation hold, continuity and next boundary

At **5:17 PM CST on December 11, 2026** (`23:17:03 UTC`), the read-only continuity check verified that PID 10784 still owned port 8793, returned HTTP 200 with the v0.9.5 index marker, and retained all 42 installed files byte for byte. Its source remains `48fa75422fe6ba85685920bd609243d2567d8b9a`, aggregate SHA-256 `07099c5eefb233db7c1eb581a8080d248b2c9fdd52f0022dbb14d7118ece7244`. No v0.9.6 installation folder or installation/smoke receipts exist. No host replacement, user-storage change or native inference call was made by that continuity check. The private address and existing pairing remain unchanged.

The hold is a quality decision, not a request for renewed user permission. Standing user authorization covers continued development, testing, private deployment and development-branch/PR publication. The v0.9.6 candidate is not installed because the actual test still performs unwanted actions and omits intended ones. Production main also remains under its existing game-quality and physical-device hold. The current development build must not be described as the completed unrestricted Dungeon Master.

The next structural work is **precommit coverage and target binding for the player's requested acts**. One directed observation must not become several unrelated catalog operations, while a compound request for preparation and inspection must retain both acts. Validate the complete proposal before any prefix executes; use only the existing bounded repair for an uncommitted rejection. Silently cropping extra actions or narrating missing preparation without recording it would conceal the defect. Preserve these raw failures before changing that boundary. Do not keep rerunning this unchanged cohort or treating additional atmosphere as a cure for wrong actions. Any later evaluation requires a separately frozen implementation and an explicit known/fresh declaration.

The game remains the bounded nine-scene proving ground with licensed composition, the existing 8,000-character prompt ceiling and schema-1 saves. Browser-only 360M behavior is unchanged. Physical iPhone/Safari, Home Screen operation, interrupted networking, sustained phone play, wider authored content and unrestricted Dungeon Master quality remain unqualified.
