# The Unwritten Realms

**Your words. Your world. Your legend.**

A free text RPG, independent of Mythwrought.

[Play the public browser edition](https://hdog960.github.io/The-unwritten-realms/) · [Set up the PC development build](pc-host/README.md)

## v0.12.6 development · Keeping actions separate

The paired game can distinguish showing someone an object from studying it yourself, keep coins inside a carried bowl, and remember a promise when you put off discussing supplies. It still sometimes changes the wrong thing. [The latest test and full results](docs/AI_RELEASE_STATUS.md) cover **17/24** completed requests on new wording. This version is on the development branch.

## v0.12.3 development · Interpreting requests in context

The paired game can use the same tool at a new location, remember a promise made just before asking for a favor, and distinguish the price of a crossing from an instruction to pay. A small local classifier now suggests actions for the game to check. [Blind results and remaining errors](docs/AI_RELEASE_STATUS.md) track how often it actually helps.

## v0.12.1 development · Following the whole request

The paired game can follow two or three connected routes in one turn, check which objects are within reach, and distinguish money you picked up from the balance you can spend. [Blind playtest results and remaining problems](docs/AI_RELEASE_STATUS.md) cover the development branch.

## v0.12.0 development · Understanding unfamiliar language

The paired Dungeon Master can combine a change of posture with an observation, distinguish a passing glance from a search, and use earlier turns to interpret “same trick here.” Two independent reviewers agreed on **20 of 24** complete first attempts in a fresh blind test. See the [results, four failures and earlier sets](docs/AI_RELEASE_STATUS.md). This build remains on the development branch.

## v0.11.2 development · Reading the situation

Kneel beside the bootprints and ask how fresh they are. Then follow them uphill. At the river, skim the water with a stick or sink it all the way down. The DM now checks how you act and which earlier clue you mean. The [original challenge and a new blind test](docs/AI_RELEASE_STATUS.md) show where unfamiliar phrasing still fails.

## v0.11.1 development · Learning how you ask

Try “I let my eyes flit across the reeds” and “I hunker down for a closer look at the reeds.” The second action can uncover something you missed. Lift the bowl, inspect it and take just one crown. A small trained selector now finds relevant examples for the DM from [500 authored requests](teaching/). Run `npm run check:lessons` to reproduce the selector. See [how unfamiliar wording fared](docs/AI_RELEASE_STATUS.md) before using this development build.

## v0.10.0 development · Reading the signs

Look for tracks after the deer disappears. In the Thornwood, check the bootprints and ask how fresh they are. Crouch and study the reeds, carry the bowl to Mara, then ask her about it. Dip a finger in the current or bring a branch to reach the bottom. A quick peek reveals less than a close inspection.

On supported sensory turns, **Wrote scene prose** means the PC wrote a passage that preserved both observed facts. **Recorded answer** uses the saved facts directly. Other turns can use the action planner, an optional story detail, or the game rules alone. [Development test results and limitations](docs/AI_RELEASE_STATUS.md)

## v0.9.9 phone playtest

**[Start on the MSI](pc-host/README.md)** and pair in Safari. The line below the action buttons identifies the model that answered this turn, whether its words made it into the story, and whether it suggested a ✦ action. Suggestions wait for your tap. A connected PC can leave the game text unchanged. The PC runs a bounded interpreter and storyteller.

Try hiding while checking behind you. Wait for movement. At the reeds, try “I take the bowl and investigate it.” Examine the drawing, keep the coins inside or show the bowl to Mara. A v0.9.8 save at the failed pickup can continue with the same command.

## v0.9.8 development · The answering light

Ask Mara why she watches the tower. Keep your word and see what Gorren makes of her mark. Or carry a straight branch into the mist and follow the water. Both routes can change how the last page of this adventure reads.

Try **“I brace for a fight and inspect the reeds.”** You can find the bowl, take a single crown and come back for the others. The map follows your discoveries. Your journal records promises and their outcomes. The same browser save format and whole-turn Undo remain in use.

This is a ten-location first chapter. The PC narrator can weave a sentence from details grounded in what happened. New interactions still depend on the game's vocabulary and rules. The [application checks](docs/ai-evidence/v098-application.md) passed. Real-model and phone qualification remain open. Public Pages and the private PC installation run older editions.

[World Bible with spoilers](docs/WORLD_BIBLE.md) · [Design and next work](docs/REGION.md) · [Release status](docs/AI_RELEASE_STATUS.md)

## v0.9.7 checkpoint — Complete contextual instructions

The PC planner receives compact examples of independent actions, descriptive gestures, coordinated objects and restrictions alongside the current world and canonical history. The examples are complete and optional when the prompt is full; current scene facts and the original request are never truncated to make room. This teaches the interpreter through its context without changing the local model's weights.

A precommit coverage check binds each proposed operation to an intended act and target in the original instruction. It checks the entire proposal before world effects begin, retaining source order and exact original history. A directed look cannot authorize unrelated discoveries; a genuine compound retains its separate operations. Unknown or unsupported interactions still need an honest result instead of an invented effect.

Owned, authored weapons can be held ready defensively. The game records the particular weapon, preserves it through save/reload, and distinguishes it from raising your guard without equipment. Relaxing clears that readiness. Searching and collecting also share the current visit's narration history so unchanged discoveries and atmosphere are not added again as optional details.

Development tests, actual native-model qualification and private deployment are separate. Consult the [release status](docs/AI_RELEASE_STATUS.md) and [continuation handoff](docs/AI_CONTINUATION.md) for the current verified result and installed build. The existing nine-scene proving ground and free local Qwen model remain in use.

## v0.9.6 checkpoint — Preparation and useful investigation

Bracing, raising or lowering your guard are now saved self actions throughout the nine scenes. Preparation and an inspection remain two ordered parts of a request, so the interpreter cannot quietly drop the preparation. Readiness does not initiate an attack or equip a weapon.

Close inspection of the reeds can reveal the existing bowl and its three crowns, while passive peeking, listening and general looking preserve what is still hidden. Taking the visible coins and searching share one reward; the record separately tracks whether a physical search occurred. Inspection also gives practical authored findings for other local objects. Optional atmosphere is filtered against the current visit and explicit shared fact identities, preserving the complete action outcome without repeatedly appending the same water or wind detail.

The current [release status](docs/AI_RELEASE_STATUS.md), [continuation handoff](docs/AI_CONTINUATION.md), and [evaluation evidence](docs/ai-evidence/README.md) distinguish deterministic regressions, actual local-model results, private installation and unresolved quality limits. This is still a bounded nine-scene game; the complete World Bible and unrestricted generated Dungeon Master experience remain unfinished.

## v0.9.5 checkpoint — Direct contextual actions

The PC game now carries out a submitted action as soon as its interpretation passes the existing world and source checks. Ordinary travel and supported compound turns no longer stop at a second confirmation screen. Each turn still saves once and supports complete-turn Undo; original wording, questions, promises, costs and restrictions retain their meaning.

Contextual understanding now carries a described landmark into a following instruction, resolves local “there” and route references from established attention, and treats a payment amount as elaboration of one payment. Questions about the toll state the actual remaining balance without spending it. A shared sensory check distinguishes explicit looking or turning to identify a source from hearing alone, while preserving listening-only requests and mechanical operations.

This remains a free local-Qwen, nine-scene development build with bounded authored actions and grounded narration. The [release status](docs/AI_RELEASE_STATUS.md), [continuation handoff](docs/AI_CONTINUATION.md), and [evaluation evidence](docs/ai-evidence/README.md) record the actual tests, native-model results, private installation and remaining limitations. The browser-only 360M adapter retains its separate legacy flow. The complete World Bible and unrestricted generated Dungeon Master experience are not finished.

## v0.9.4 checkpoint — Carried objects and precise food actions

The current development slice makes ordinary object interactions respect the actual item and its owner. Carried equipment has authored inspection details, and the charcoal map can be read wherever it is carried. The map shows the keep, chapel and tower without revealing unread inscriptions or granting travel. Player possessions, Mara’s local charts and unavailable objects keep separate identities, including through follow-up references and save/reload.

Consumption now uses the same target, ownership and method checks for direct commands and AI plans. Contextual interpretations can understand unfamiliar eating language without being vetoed by a second rigid command parser. Asking for water, taking food, sharing food, or naming someone else’s food cannot silently consume a different meal or heal through the old resting shortcut. Ambiguous food requests retain the choice; completed earlier steps remain accurate when a later action cannot proceed.

Possessive restrictions distinguish your map from Mara’s charts and pot. Unsupported item transfers give a clear explanation instead of becoming unrelated conversations, and unavailable food or drink retains its specific reason. Giving a warning, description, or careful look remains available to the contextual interpreter.

This remains the free local-Qwen, nine-scene development build. The current deployment, tests, native-model results and remaining acceptance conditions are recorded in [the continuation handoff](docs/AI_CONTINUATION.md) and [release status](docs/AI_RELEASE_STATUS.md). The complete World Bible and unrestricted generated DM prose remain outside this checkpoint.

## v0.9.3 checkpoint — Read-only AI question interpretation

This development branch addresses the missing bridge-chain response, accidental keyword actions, lost conversational obligations, short narration, and the lack of real model-quality evidence. **The tested v0.9.3 PC build is ready for a private playtest of the nine-scene world. Production promotion remains held for the broader quality and physical-device gates.** See [the release status and next qualification steps](docs/AI_RELEASE_STATUS.md). The complete World Bible has not been implemented and no tested model is a fully qualified Dungeon Master. The playable proving ground still contains nine locations and the existing moon-beacon quest.

The active v0.9.3 followup adds one AI interpretation step for information questions the deterministic engine does not recognize. The model selects whole facts the game actually knows; it cannot write arbitrary answers or perform actions through this interface. Each question retains the facts from its position within the ordered turn, so a question before crafting sees the old inventory and a later question sees the new one. Existing typed questions remain immediate. A failed selection keeps an explicit unanswered question alongside any valid physical result.

The [v0.9.2 native evaluation](docs/ai-evidence/v092-pipeline-analysis.md) completed 24 Qwen turns with no native error; manual review found 22 complete answers and two fresh follow-ups that fixed wording patterns could not interpret. v0.9.3 changes that architecture. Its final frozen build passes 787 application tests, the Windows browser gate, and independent review of all 28 known-regression native gameplay requests. The original v0.9.3 capture remains 27/28; a separately recorded current-state correction completes the final retest. A private MSI installation and actual paired-browser Qwen check also pass. See [the complete v0.9.3 findings and limits](docs/ai-evidence/v093-pipeline-analysis.md). Qwen remains the local default. PC narration still selects useful public details and preserves the complete confirmed result; it does not publish unrestricted AI prose. See [the composition design](docs/AI_COMPOSITION.md) and [current continuation status](docs/AI_CONTINUATION.md).

### Two free inference paths

The public GitHub Pages edition keeps the previously requested SmolLM2 360M default, using pinned WebLLM 0.2.89. Its small mobile allocation remains 1,024 context tokens and 128-token prefill, while output can now reach 256 tokens. It starts automatically when Worker/WebGPU/shader-f16 are available. The retired 135M and writing-mode menus remain absent. A newer or larger model is never silently substituted.

The **Windows PC edition** serves the same game to the phone over private Wi-Fi and runs an allowlisted local model in Ollama. Its default candidate is `qwen3.5:9b`; `qwen3.5:4b` is an explicit operator choice for a smaller trial. Neither path requires a paid inference API, account or per-turn fee. Model downloads, local storage and sufficient computer resources are still needed. PC mode requires the computer to stay on and reachable.

[PC setup and launcher instructions](pc-host/README.md) explain installing the free prerequisites, launching the local game and pairing the phone. Ollama stays on loopback; only the constrained game host is shared on the private network. The public HTTPS site does not directly contact a private HTTP Ollama endpoint. Browser saves belong to each game address: export from the public site, then restore at the PC address to continue the same adventure.

### What the game now records

World events, explicit promises and witnessed player statements are saved separately from the rolling 60-entry chat display. Events preserve their source scene, affected entities, actual changes, original player wording and any confirmed model interpretation. Statements remain claims rather than objective truth. A loaded legacy save has an explicit historical boundary; missing events are not invented.

The bridge chain, peg, brake and slab retain their distinct state after negotiation, departure, reload, repair or release. Inspection describes their current state. Shots require owned equipment and ammunition; an ordinary arrow cannot sever sound iron links. Questions, negations, reported speech and conditional plans cannot directly commit embedded attacks or payments. Unsafe fictional actions remain possible when their specific danger has been disclosed and deliberately accepted.

The nine scenes now share a public entity and action catalog. Posture, cover, focus and the opening noise survive saving and reloading. Observation, listening and posture changes work across the current world. The PC interpreter can propose up to four ordered steps; the engine revalidates each one, retains successful earlier steps, and stops on physical obstacles or unavailable targets. Since v0.9.5, validated PC plans execute directly from the submitted request. Questions, quotations, imagined actions and refusals do not commit their embedded effects.

Authored operations now declare their actual method, tools, fixed quantities, movement, prerequisites and costs. A proposal cannot silently turn a one-crown offer into a three-crown payment, substitute a sword for a requested branch, or combine opening a hatch with descending. Conversations retain their subject, and nonexecuting model answers are saved as exchanges. These checks are bounded safeguards, not proof of arbitrary language understanding.

The PC planner now accounts for exact original source clauses and distinguishes immediate actions, questions, reports, promises, conditions and refusals. A later refusal can block an earlier action before any effects. The natural perception path defers unexplained wording to that interpreter, and Gorren’s visible club has its own owned-object identity. Deterministic clarification saves the request and its actual explanation in the existing bounded dialogue history; a present promise enters durable memory as still open. See [source protocol v2 and its limits](docs/ai-source-protocol-v2.md).

The v0.8.4 continuation removed the legacy keyword guesses from source constraints, kept the current request after world/history context, and restricted generation to source-compatible choices before parsing. It also closed the direct-entry bypass that could record a leading promise or answer a leading question while silently dropping a later action. Its initial separation requirement for mixed speech and action is superseded by the v0.8.6 ordered turn representation below. That historical integrated application passed 505 Node tests and the mobile Chromium build/host test with model doubles; actual-model quality remains a separate gate.

The v0.8.5 continuation shares typed reference resolution between the deterministic and model-plan paths. People, objects, plural groups and places retain their identity across ordered actions and save/reload; pronouns cannot redirect a consequential action toward a convenient different target. Canonical attention records preserve revisits and post-travel observations without treating generated prose as world facts. Existing saves remain compatible, and missing historical order is kept ambiguous instead of guessed. That checkpoint passed 538 Node tests and the mobile Chromium production-build/PC-host test with explicit model doubles. Independent review passed twenty bounded reference checks.

The v0.8.6 continuation can resolve a present promise, an inspection and an information question in their original order within one turn. Present restrictions are represented separately: keeping an object untouched does not prevent looking at it, and staying in the room does not invent a rest action. Actual intermediate state controls questions, spending and listener presence. Each delivered report and promise retains its own exact source, recipient and scene inside one aggregate event. An absent named character is not replaced by a present character mentioned in the topic. Confirmation and undo cover the complete turn.

The v0.8.7 continuation supplies those recognized restrictions before model generation and excludes only source/action/target combinations that demonstrably violate them. Observation, listening, peeking, reading, posture and travel have explicit meanings alongside authored physical operations. Unknown earlier actions, possible income and later equipment remain subject to the existing sequential execution checks. Contexts remain ordinary serializable data.

The v0.8.7 free-prose pipeline began emphasizing complete ordered outcomes, current facts, history and open promises without a minimum word quota. It required complete drafts and reviews and rejected duplicate review keys or issue quotations absent from the draft. Those interface checks did not establish factual reliability. The preserved experiments remain available for research; current PC gameplay uses the separate composition path described below.

The completed v0.8.7 evaluation exercised the actual Windows browser, PC host and native GPU models for fourteen turns each. Both models completed without transport errors and passed four short review controls. The complete gameplay record nevertheless exposed omitted follow-up instructions, excluded cover placement, duplicated observations and false narration accepted by the reviewer. A published paragraph is not automatically a correct one. The original outputs and source are preserved separately from subsequent repairs.

The v0.8.8 continuation addresses those shared failures. Exact pledge and statement recall survives display-history removal, distinguishes claims from actual payment, and answers current posture and cover from saved facts. The narration interface receives the current public entity catalog, including nonfocused object states, instead of relying on static arrival prose. Requests, confirmed outcomes and historical records have separate authority. Bell silence is persisted after the authored actions that establish it; older saves retain uncertainty when no canonical consequence establishes the current sound.

The v0.8.9 followup separates commands after nested quotations, carries explicit object restrictions through ordinary discourse prefixes, and preserves the actual cover established by an earlier part of the same turn. Current pack questions answer from the real inventory without treating another person's or an earlier inventory as yours now. Repeated planner rules share their complete source IDs within the existing prompt limit; required facts are retained. All 695 application tests pass, and the frozen build passed the actual Windows Edge application gate with explicit model doubles. These repairs have deterministic and application evidence; they do not rescore the preserved native model runs as successful. See the [current continuation handoff](docs/AI_CONTINUATION.md).

The separate twelve-request actual-model evaluation of v0.8.4 still found needless clarifications, an extra action and a wrong method. Its two Gemma 12B CPU attempts produced no answer, and a Qwen thinking-budget diagnostic exhausted its allowance without final content. Later real MSI GPU baselines completed twelve requests each with Qwen 9B and Gemma 12B. They exposed semantic and source/mode-consistency errors despite successful GPU execution. All failures remain preserved in the [GPU review](docs/ai-evidence/msi-v085-gpu-analysis.2026-12-11.md); later code tests do not rescore them or establish full DM quality.

See [the action architecture and its limits](docs/ACTION_SYSTEM.md). The engine still has a bounded set of authored interactions. The complete Bible combat, skills, geography and branching campaign are future implementation work.

### Narration and saves

PC gameplay sends the complete confirmed outcome and a bounded set of relevant, whole current public detail cards to one composition request. The model selects up to two cards and an optional fixed follow-up question. The renderer keeps every confirmed answer and action result unchanged and in order; it never publishes arbitrary model-written prose. An empty selection is valid. Invalid or incomplete selections leave the already saved result visible. Required outcomes and admitted cards are never cropped, and the complete rendered result must fit the save format.

The browser 360M path retains free-prose generation from the confirmed outcome, bounded scene facts and selected whole memory records. Its readability check catches presentation problems, not factual errors. The AI Lab also retains raw free-prose probes for research. The historical same-model reviewer and its failures are preserved separately; it no longer decides whether PC gameplay narration is published.

Neither generated text nor selected details can change inventory, health, locations or durable world events. Restricted composition still depends on correct engine outcomes, current public facts and useful detail selection. Actual model interpretation, selection relevance, latency and physical-phone play require independent evidence. The complete canonical result appears once in a composed reply; a rewritten browser reply also displays its separate recorded result when needed.

An action is published only after its authoritative save succeeds. Quota errors leave the previous world intact. Unreadable saves are preserved for recovery instead of being overwritten. Schema-1 saves, export/restore, undo, the manifest and the existing Home Screen identity remain compatible. The serialized save has a 4 MiB character limit; consequential memory is not pruned to fit it. Export backups before clearing browser data or changing addresses.

## Qualification and evidence

The lab explicitly loads a browser candidate or connects to the paired PC, then runs 12 quick or 25 extended fixed probes. It exports raw responses, prompts, model/runtime settings, timing and review notes, including partial failed runs. It does not read adventure saves, switch the main game model or certify quality from a keyword score.

- [Qualification method and boundaries](docs/AI_QUALIFICATION.md)
- [Actual local inference evidence, provenance and semantic review](docs/ai-evidence/README.md)
- [PC setup, hardware boundaries and troubleshooting](pc-host/README.md)

Real CPU/GPU inference, automated engine tests, mocked browser lifecycle tests and a physical iPhone playtest are different evidence. None is silently substituted for another. A complete target-device playtest remains necessary before claiming production AI quality.

## Development

Use Node.js 22 or newer. `npm test` builds the exact Pages artifact and runs the engine, memory, save, runtime, host and UI contract tests. `npm run build` packages only the static browser assets in `dist`; PC host code and research files are not deployed to Pages.

The PR quality workflow also runs mobile-sized Chromium interaction tests against `dist`. Its model Workers and Ollama responses are explicit test doubles used to verify UI and connection behavior; they do not measure physical iPhone inference or model intelligence.

Prior release history is preserved in Git history.
