# The Unwritten Realms

**Your words. Your world. Your legend.**

A free text RPG, independent of Mythwrought.

[Play the public browser edition](https://hdog960.github.io/The-unwritten-realms/) · [Set up the PC development build](pc-host/README.md)

## v0.9.0 development — Grounded narration and action recovery

This development branch addresses the missing bridge-chain response, accidental keyword actions, lost conversational obligations, short narration, and the lack of real model-quality evidence. **Production promotion is on hold because action understanding and narration have not passed the full quality gate.** See [the release status and next qualification steps](docs/AI_RELEASE_STATUS.md). The complete World Bible has not been implemented and no tested model is a fully qualified Dungeon Master. The playable proving ground still contains nine locations and the existing moon-beacon quest.

The active v0.9.0 candidate changes PC narration to one structured composition call. The AI selects useful current scene details; the game retains every complete confirmed action and answer, adds only whole authored public details, and keeps the result within the save format's limit. The model's prose freedom is deliberately restricted. Action interpretation can make one correction after a wholly uncommitted invalid proposal, with the original request and all guards intact. Existing physical attempts and completed parts are never replayed. See [the composition design and acceptance boundary](docs/AI_COMPOSITION.md). Fresh native qualification for this candidate is pending.

### Two free inference paths

The public GitHub Pages edition keeps the previously requested SmolLM2 360M default, using pinned WebLLM 0.2.89. Its small mobile allocation remains 1,024 context tokens and 128-token prefill, while output can now reach 256 tokens. It starts automatically when Worker/WebGPU/shader-f16 are available. The retired 135M and writing-mode menus remain absent. A newer or larger model is never silently substituted.

The **Windows PC edition** serves the same game to the phone over private Wi-Fi and runs an allowlisted local model in Ollama. Its default candidate is `qwen3.5:9b`; `qwen3.5:4b` is an explicit operator choice for a smaller trial. Neither path requires a paid inference API, account or per-turn fee. Model downloads, local storage and sufficient computer resources are still needed. PC mode requires the computer to stay on and reachable.

[PC setup and launcher instructions](pc-host/README.md) explain installing the free prerequisites, launching the local game and pairing the phone. Ollama stays on loopback; only the constrained game host is shared on the private network. The public HTTPS site does not directly contact a private HTTP Ollama endpoint. Browser saves belong to each game address: export from the public site, then restore at the PC address to continue the same adventure.

### What the game now records

World events, explicit promises and witnessed player statements are saved separately from the rolling 60-entry chat display. Events preserve their source scene, affected entities, actual changes, original player wording and any confirmed model interpretation. Statements remain claims rather than objective truth. A loaded legacy save has an explicit historical boundary; missing events are not invented.

The bridge chain, peg, brake and slab retain their distinct state after negotiation, departure, reload, repair or release. Inspection describes their current state. Shots require owned equipment and ammunition; an ordinary arrow cannot sever sound iron links. Questions, negations, reported speech and conditional plans cannot directly commit embedded attacks or payments. Unsafe fictional actions remain possible when their specific danger has been disclosed and deliberately accepted.

The nine scenes now share a public entity and action catalog. Posture, cover, focus and the opening noise survive saving and reloading. Observation, listening and posture changes work across the current world. The PC interpreter can propose up to four ordered steps; the engine revalidates each one, retains successful earlier steps, and stops on physical obstacles or unavailable targets. Harmless interpreted actions can proceed immediately. Newly interpreted consequential plans show concrete commands for confirmation. Questions, quotations, imagined actions and refusals do not commit their embedded effects.

Authored operations now declare their actual method, tools, fixed quantities, movement, prerequisites and costs. A proposal cannot silently turn a one-crown offer into a three-crown payment, substitute a sword for a requested branch, or combine opening a hatch with descending. Conversations retain their subject, and nonexecuting model answers are saved as exchanges. These checks are bounded safeguards, not proof of arbitrary language understanding.

The PC planner now accounts for exact original source clauses and distinguishes immediate actions, questions, reports, promises, conditions and refusals. A later refusal can block an earlier action before any effects. The natural perception path defers unexplained wording to that interpreter, and Gorren’s visible club has its own owned-object identity. Deterministic clarification saves the request and its actual explanation in the existing bounded dialogue history; a present promise enters durable memory as still open. See [source protocol v2 and its limits](docs/ai-source-protocol-v2.md).

The v0.8.4 continuation removed the legacy keyword guesses from source constraints, kept the current request after world/history context, and restricted generation to source-compatible choices before parsing. It also closed the direct-entry bypass that could record a leading promise or answer a leading question while silently dropping a later action. Its initial separation requirement for mixed speech and action is superseded by the v0.8.6 ordered turn representation below. That historical integrated application passed 505 Node tests and the mobile Chromium build/host test with model doubles; actual-model quality remains a separate gate.

The v0.8.5 continuation shares typed reference resolution between the deterministic and model-plan paths. People, objects, plural groups and places retain their identity across ordered actions and save/reload; pronouns cannot redirect a consequential action toward a convenient different target. Canonical attention records preserve revisits and post-travel observations without treating generated prose as world facts. Existing saves remain compatible, and missing historical order is kept ambiguous instead of guessed. That checkpoint passed 538 Node tests and the mobile Chromium production-build/PC-host test with explicit model doubles. Independent review passed twenty bounded reference checks.

The v0.8.6 continuation can resolve a present promise, an inspection and an information question in their original order within one turn. Present restrictions are represented separately: keeping an object untouched does not prevent looking at it, and staying in the room does not invent a rest action. Actual intermediate state controls questions, spending and listener presence. Each delivered report and promise retains its own exact source, recipient and scene inside one aggregate event. An absent named character is not replaced by a present character mentioned in the topic. Confirmation and undo cover the complete turn.

The v0.8.7 continuation supplies those recognized restrictions before model generation and excludes only source/action/target combinations that demonstrably violate them. Observation, listening, peeking, reading, posture and travel have explicit meanings alongside authored physical operations. Unknown earlier actions, possible income and later equipment remain subject to the existing sequential execution checks. Contexts remain ordinary serializable data.

Narration now emphasizes complete ordered outcomes, current facts, historical events and unfulfilled promises without a minimum word quota. Gameplay accepts only normally completed drafts and reviews. Duplicate review fields and evidence quotations absent from the actual draft are rejected. These repairs strengthen the interface; real model interpretation and factual prose still require separate qualification.

The completed v0.8.7 evaluation exercised the actual Windows browser, PC host and native GPU models for fourteen turns each. Both models completed without transport errors and passed four short review controls. The complete gameplay record nevertheless exposed omitted follow-up instructions, excluded cover placement, duplicated observations and false narration accepted by the reviewer. A published paragraph is not automatically a correct one. The original outputs and source are preserved separately from subsequent repairs.

The v0.8.8 continuation addresses those shared failures. Exact pledge and statement recall survives display-history removal, distinguishes claims from actual payment, and answers current posture and cover from saved facts. The narration interface receives the current public entity catalog, including nonfocused object states, instead of relying on static arrival prose. Requests, confirmed outcomes and historical records have separate authority. Bell silence is persisted after the authored actions that establish it; older saves retain uncertainty when no canonical consequence establishes the current sound.

The v0.8.9 followup separates commands after nested quotations, carries explicit object restrictions through ordinary discourse prefixes, and preserves the actual cover established by an earlier part of the same turn. Current pack questions answer from the real inventory without treating another person's or an earlier inventory as yours now. Repeated planner rules share their complete source IDs within the existing prompt limit; required facts are retained. All 695 application tests pass, and the frozen build passed the actual Windows Edge application gate with explicit model doubles. These repairs have deterministic and application evidence; they do not rescore the preserved native model runs as successful. See the [current continuation handoff](docs/AI_CONTINUATION.md).

The separate twelve-request actual-model evaluation of v0.8.4 still found needless clarifications, an extra action and a wrong method. Its two Gemma 12B CPU attempts produced no answer, and a Qwen thinking-budget diagnostic exhausted its allowance without final content. Later real MSI GPU baselines completed twelve requests each with Qwen 9B and Gemma 12B. They exposed semantic and source/mode-consistency errors despite successful GPU execution. All failures remain preserved in the [GPU review](docs/ai-evidence/msi-v085-gpu-analysis.2026-12-11.md); later code tests do not rescore them or establish full DM quality.

See [the action architecture and its limits](docs/ACTION_SYSTEM.md). The engine still has a bounded set of authored interactions. The complete Bible combat, skills, geography and branching campaign are future implementation work.

### Narration and saves

The model receives its DM role, relevant current facts, the resolved outcome and selected whole memory records. Major arrivals request useful detail; direct questions request a proportionate answer. Required facts are never silently sliced to fit the context. WebLLM counts actual content tokens with a separate estimated template allowance; the PC host uses a conservative byte budget and explicit no-truncation settings.

Generated prose cannot mutate inventory, health, locations or event records. The authoritative outcome remains visible beneath rewritten prose. The readability check catches formatting/repetition problems; it is **not** a semantic truth validator. Fluent factual errors are still a qualification risk, documented in the actual model evidence.

PC narration now has a second, separate factual-review request before a draft can replace the authored text. The reviewer receives the exact facts used by the writer and a JSON-delimited draft. A rejection, uncertainty, incomplete response, malformed verdict, context overflow or connection failure keeps the authored result. There is one review attempt, without rewriting or rerolling until acceptance. The authored result appears immediately while drafting and review run. This is an additional rejection check, not proof: the same model can miss the same error twice. The browser 360M path does not claim an equivalent semantic check.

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
