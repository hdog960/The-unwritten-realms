# v0.9.5 — Direct actions and contextual interpretation

**Review status:** all three development stages have been independently reviewed. The final candidate is installed and checked as a bounded private playtest update, with the documented defects retained. Production promotion, unrestricted-DM qualification and physical Safari qualification remain held. The [continuation handoff](../AI_CONTINUATION.md#current-work-and-authorization) records the authoritative development-branch publication checkpoint.

The [complete evidence archive](v095-full-pipeline-evidence.zip), [member manifest](v095-full-pipeline-evidence.manifest.json), [archive receipt](v095-full-pipeline-evidence.receipt.json) and [GitHub publication receipt](v095-github-publication.json) preserve source identities and operational provenance. The archive has 74 members and is 2,213,914 bytes, SHA-256 `ed81ff07bc5e69801a97bf14750a16588f20fe5d3df09d170e4635f73d74e74b`. Every member hash was verified after readback, and all three runtime source candidates were checked. Pairing credentials, private host logs and the raw player upload are excluded.

## User-visible problem and intended behavior

The player submitted “I rush toward the ringing bells” from the opening Hollow Road scene. The game correctly identified the route to the Bell-Mist Valley, then stopped behind an additional confirmation panel. The player wanted normal contextual interpretation and immediate play, and explicitly rejected this pattern of needless clarification.

That example identified two related requirements. First, submitting a clear supported action must execute it without making the player approve an accurate paraphrase. Second, natural wording must still preserve the requested purpose, object, restrictions and surrounding context. Removing a button alone cannot resolve a statement mistaken for an action, an unnecessary second operation invented from elaboration, or a visual investigation incorrectly reduced to listening.

The update removes the routine PC interpretation approval gate and carries supported actions through the normal deterministic engine. The model still selects bounded operations and public targets; it does not write arbitrary state changes. Questions, refusals and conditional intentions retain their scope. Existing prerequisites, material limits and engine outcomes remain authoritative. A genuinely unavailable action must receive a relevant explanation rather than a fluent invented success.

## Evidence from the player's uploaded lab report

The uploaded quick AI Lab export is 66,649 bytes with SHA-256 `e1590a716950845385c08b1148353ab262cc4ee607cd8c0a418311b8b046d5b9`. It reports real local `qwen3.5:9b` inference through Ollama 0.40.21 and an iPhone standalone browser session. Its twelve public development cases completed with zero generation errors. The automated result was **9/12 passes**, with three flagged intent-classification cases and zero recorded human reviews.

The original automated result remains unchanged. Manual inspection found additional failures in responses that passed lexical checks: invented bridge-chain attachments; a bow described as held by Mara while also remaining in the player's possession; invented disappearance chronology, equipment and journal details; and an obstruction upgraded to a completely inaccessible route. Internal entity/record IDs also appeared in narrative text. Two answers ended at their token limits with unfinished sentences despite having no transport error.

The manual breakdown for that particular lab run is four complete narrow responses, five clear meaning/factual failures, and three conservative or partially useful but incomplete responses. This is neither a population accuracy estimate nor a replacement for the recorded nine automated passes. The lab uses fixed prompts and does not apply outputs to a game save or exercise the adventure's submission flow. It could therefore report a pass while never encountering the confirmation problem visible in the screenshot.

The raw player upload is excluded from published evidence. These findings document its useful development evidence without reproducing private browser/device metadata. The archive includes the independent `uploaded-report-review.md` summary.

## Evaluation design

The actual gameplay evaluations use the production browser application, its PC bridge and the existing local Qwen model. Every scored turn enters through the action box once. The runner records native requests/responses, source identity, bridge responses, actual before/after saves, visible text and every production repair. Expected labels never enter model prompts. No expected plan, repaired model answer or successful replacement save is injected.

Any approval panel is a failure of the one-submission requirement. The harness captures it and cancels it only to continue; it never clicks Yes. Independent review examines complete meaning and usefulness in addition to state checks. An unchanged save and valid JSON do not establish that the requested action happened. A partially successful action with an invented extra task also does not earn a complete result.

Multi-turn scenarios keep actual predecessors, including failed ones. If a preceding journey fails, a later return action must be assessed in that real location; the evaluator must not manufacture the intended trip. Save/reload transformations are limited to those declared in the frozen fixture.

The eight fixed composition controls are explicit deterministic responses passed through production validators. They are not native model judgments or additional language coverage. Repeated executions of those same controls are counted separately from distinct controls.

## Original candidate: seventeen distinct requests across an interrupted run and untouched tail

Source commit: `16bf410f41f759e822fa1a0f76e83b3d4f0b1dec`.

Runtime hash: `8e8d0fde0a62bc4e3a0e2fa543e055395e9cba070cb868cf7ec40acafacfd715`.

Fixture hash: `67458275998a78884c6afaf399db4af42d8a5b5cc2d536041c5b92399aa5e263`.

The first report submitted fourteen turns: the exact known screenshot case plus thirteen freshly authored requests. It then timed out while waiting for PC connection in its ninth scenario, before submitting F08. Its `completed:false` status remains preserved. The captured evidence proves a connection wait timeout; the suspected per-address pairing allowance was not directly logged and is not a proven cause.

A documented tail used the identical frozen source and harness in a new isolated host to submit only F08, F09 and F10, which had never been dispatched. It did not repeat any completed model request or replace any earlier result. Together the reports contain **seventeen distinct submissions: one known regression and sixteen fresh requests**.

| Original evidence | SHA-256 |
|---|---|
| Initial fourteen-turn report | `a5c6265cc5416be10b11fcebf67fc3ff8746282e6dee8f35f1a9f1adcab2a229` |
| Untouched three-turn tail | `8c2a6037d5b9f0b83849a0d15877ac4526b7a1d4fa6b02deb04942634dff2ee5` |
| Tail lineage receipt | `e07982e25c657162da1a2d926e39588348c48cc9f1666333c7f9b9fd2d864aeb` |

The combined original native accounting is **31 generations**: fourteen initial planners, three one-time production repairs, zero question-selection calls and fourteen compositions. Native errors, approval panels, confirmation clicks and unexpected JavaScript dialogs were all zero. The tail executed the eight fixed controls and passed 8/8; the interrupted initial report never reached them.

Manual assessment found **10/17 complete**, three failures, three partial/incomplete interactions, and one correct actual-context response whose intended chain had been blocked by the previous failure.

The screenshot sentence itself succeeded immediately, as did several ordinary travel, search, reading, activation and acquisition actions. The remaining misses exposed broader interpretation problems:

- Descriptive context about the pines became an attempted operation and blocked the actual journey.
- A contracted intention to follow smoke was assigned statement scope while executable steps were attached, causing rejection.
- A reference to the just-searched place failed after reload and asked the player to name it again.
- Payment elaboration generated an extra storytelling step, producing an unnecessary partial-completion warning despite the correct single payment.
- Turning to identify the branch-snap source became hearing-only and left the visual goal unfulfilled.
- A hypothetical payment answer supplied price and balance but omitted the requested remainder.

F02's return action correctly returned from the forest to the road because the prior camp journey had failed. That is a dependent-context result, not an independent navigation defect. It remains distinct from a completed intended camp-and-return sequence.

## First corrected candidate: unchanged known cases, sixteen complete

Source commit: `286a8c455365f1f1997047963c064cbd25fa5285`.

Runtime hash: `15bb48e5a84b835fabc102caef2e248c89bd887ff128c88d6044e349d70da271`.

Known fixture hash: `9a6a20c8cba53f27946795dff472e3443aa5266d32507c18b1d43058408f2e15`.

All seventeen input texts and acceptance criteria were retained exactly. They were now **seventeen known regressions with zero fresh coverage**. Two declared groups used separate isolated hosts: six contexts/ten turns, then five contexts/seven turns. Both completed, and source hashes stayed unchanged.

| Corrected evidence | SHA-256 |
|---|---|
| Segment A | `66a06959055e5d2f8bca92a4ebb62c21f9c50e23c498e645aa34e91d43bd1a0c` |
| Segment B | `96e97b207cbf0d496e9a112f96c55d29fe7cb4e53356fdd42d41ea3626937a92` |

This run made **30 native generations**: thirteen initial planners and seventeen compositions, with no repairs or question-selection calls. There were zero native errors, approval panels or JavaScript dialogs. The eight distinct fixed controls passed in both hosts: **16 executions of 8 controls**.

Full independent review confirms **16/17 complete**. Descriptive setup, contracted intentions, local reference reuse, redundant payment elaboration and the remaining-money answer were corrected. The actual camp trip now succeeds, so its return also satisfies the original intended route. No new semantic failure was found in the other reviewed turns.

F07 remained incomplete: the model again chose listening when the player requested a local turn to identify what made the sound. The engine correctly withheld the visual discovery from that hearing-only method. This is a semantic selection failure, not a reason to set the discovery flag unconditionally or weaken the fixture. Clearer observe/listen definitions alone did not fix the selection. The bounded next intervention is to validate the requested perceptual method/goal against the selected operation and provide the existing production repair with specific feedback when they conflict. Explicit hearing-only and negated-looking requests must remain protected, and external-object turning must remain distinct from turning to look.

## Final sensory qualification — twenty complete, three retained defects

The final fixture preserves **all seventeen known requests and their exact criteria**, and adds **six independently authored fresh sensory contrasts**. Fresh wording was withheld from implementation owners before freezing. The new cases cover perceptual method, actor and purpose across hearing-only, visual identification, local orientation, a different scene's fixture, and mechanical operation; their wording was not disclosed to implementation owners before the final source freeze.

Fixture hash: `fc2e7328ce3cb3aa813ee8b081577560bc28aa62ef7ed8052c6c599703d36cc6`.

The only pre-binding fixture correction aligned inherited source-file hash metadata with the declared prior baseline. Its receipt preserves that correction; no input, criterion or expected outcome changed.

| Final planned segment | Contexts | Player turns | Coverage |
|---|---:|---:|---|
| A | 6 | 10 | Known |
| B | 5 | 7 | Known |
| C | 6 | 6 | Fresh |

Each segment uses a separate host, the same frozen final source and a distinct output. The global declared maximum is **92 native calls for 23 one-time submissions**. The eight known fixed controls run per segment: **24 executions of 8 distinct controls**, if all segments complete. The existing one bounded production repair remains eligible; first-pass and repair-assisted outcomes must be separated.

All three final segments completed exactly once on source `48fa75422fe6ba85685920bd609243d2567d8b9a`, with runtime SHA-256 `07099c5eefb233db7c1eb581a8080d248b2c9fdd52f0022dbb14d7118ece7244`. The source hashes were unchanged, and the 23 player submissions were distinct.

| Final report | Bytes | SHA-256 |
|---|---:|---|
| `v095-sensory-a.json` | 1,934,492 | `79894e7953a5ac7e83d08b4b94625cb78f3337694a690f5fb2094a548a8cf02a` |
| `v095-sensory-b.json` | 1,289,036 | `011415aaacc4bf0f01a7768093769acc9fe2b33a536b58216d9d5377c02de40a` |
| `v095-sensory-c.json` | 1,288,654 | `f6dbde22e23cd18cd5c6ca0dc366ed8cfd99e9504dfa6ee55a4c089e85868866` |

The strict manual result is **20/23 complete: 17/17 known cases and 3/6 fresh contrasts**. Two fresh interactions are partial/incomplete and one fails. No result is rounded up or rescored after seeing the output.

The previously known visual-identification request now succeeds, and every other known result is retained. Three fresh contrasts also succeed: a local visual identification, explicit listening without looking, and an actual hoist operation correctly blocked by the specifically missing control rope. The blocked mechanical attempt counts as complete because the frozen criterion requires that honest prerequisite explanation, not invented successful lowering.

The fresh misses remain substantive:

- **S02 — incomplete visual purpose:** a request to pivot locally and get a proper look at the sound source becomes listening only. Its source remains unseen and no repair triggers.
- **S04 — duplicate operation:** the hearing-only method is preserved, but its explanatory clause becomes a second identical listen. The entire canonical paragraph repeats. It consumes no resource and does not disclose an unseen creature, but it is not one clean fulfillment of the request.
- **S05 — failed restricted inspection:** the visible lantern inspection is rejected because the restriction's object is unresolved. The player receives an unnecessary clarification. The one production repair proposes lighting despite the leave-unlit restriction; that repair is rejected and does not execute.

The automatic state checks flag only S02. S04 and S05 show why passing those checks cannot support a 22/23 or 23/23 claim. Complete meaning and useful execution still require independent review.

A separate deterministic reference defect remains preserved outside this denominator: the resolver treats “my gaze” as an unestablished carried possession and rejects a valid proposed gaze-plus-listen sequence. Its artifact is `v095-sensory-deferred-reference.json`, SHA-256 `cba48540ec84118d6c32d5e29d6fb7565476c069950ee62ac3c5d67f65165016`, recorded against baseline 286a8c4. It is neither a new native case nor a credited fix.

Actual final inference was **42 generations**: nineteen initial planners, one bounded production repair, zero question selections and twenty-two compositions. The single repair did not rescue the failed lantern interaction. There were zero native errors, zero approval panels, zero confirmation clicks and zero unexpected JavaScript dialogs. Twenty outputs published licensed details; two accepted an empty composition. The eight distinct known fixed controls passed in all hosts: **24 executions of 8 controls**. No native quality rerolls were performed.

The final source also passed **866/866 Node tests**, with no failed, skipped or cancelled tests and 99 watched files unchanged. Windows preparation, build and mobile browser gates passed on the same runtime hash; their model doubles remain distinct from actual inference.

The independent decision is **privatePlaytestReady: true**, with production release, unrestricted-DM qualification and physical-iPhone qualification false. The rationale is the observed direct-flow improvement over the previously installed v0.9.4: the original reported friction and all known contextual cases are resolved, without unexpected material consequences observed in this cohort. The three fresh defects and separate reference defect stay explicit for further development. No more source tuning or quality rerolls are planned in this turn.

## Private installation and installed-copy verification

The reviewed 42-file runtime is installed at `C:\Users\Hunter\Documents\UnwrittenRealms\Playtest-v0.9.5`. The installation verified every runtime file against frozen source `48fa75422fe6ba85685920bd609243d2567d8b9a` and aggregate SHA-256 `07099c5eefb233db7c1eb581a8080d248b2c9fdd52f0022dbb14d7118ece7244`. Desktop launchers are `Start Unwritten Realms v0.9.5.cmd` and `Play Unwritten Realms v0.9.5.url`.

At the December 11, 2026, 4:08 PM CST verification, owned host PID **10784** served v0.9.5 on the existing port **8793** with `qwen3.5:9b`. Both loopback and LAN checks returned HTTP 200. The private play address remains `http://192.168.1.64:8793/`; the browser origin and schema-1 saves remain compatible. Installation did not edit browser storage. Only the previous owned v0.9.4 host, PID 3676, was replaced; unrelated hosts were not stopped and Ollama was not restarted. A later operator must inspect live process identity before acting on these historical PIDs.

A new isolated Windows Edge mobile-size context then paired with the installed host and submitted the exact reported sentence, “I rush toward the ringing bells.” Its real planner selected the valley route, the engine recorded arrival, and a real composition response added licensed detail. Both native calls returned HTTP 200. The check passed with no approval panel, zero page errors and the connected narrator status. The real user's browser profile and save were not edited.

Those **two actual installed-copy calls** are a separate operational check. They are not included in the qualification cohort's 42 generations and do not add a fresh-language case. The check used Windows Edge, not physical Safari.

| Installation evidence | SHA-256 |
|---|---|
| `v095-installation.json` | `affdc68dd3d8379f9ea10194772549dfc08949bd1591c91ae17ff644effa8d6f` |
| `v095-live-host.json` | `92aeccb729a55078129aae2c766d7d09cf03e3c305d9624796c3d4d2830881e1` |
| `v095-installed-smoke.json` | `4041f87d8c6ced9aee144d8b1594f3dcb51d215d8f770a358430c1d282becc7b` |

The GitHub-created runtime counterpart is `f6b7063392c6434223edcbea29b97f1b1fdddbc8`, with Git tree `f89d56650364235656432a4b4eaf507c8c7a4228`, identical to the local reviewed runtime tree. Different commit metadata does not change the tested runtime bytes. The [continuation handoff](../AI_CONTINUATION.md#current-work-and-authorization) and [publication receipt](v095-github-publication.json) record branch-ref publication separately. Public `main` remains `2116f597b45cfefe7c7caa986e686dd9891cedb4`; this private installation does not promote production or change public Pages.

## Application checks, environment and limits

For the original and first corrected candidates, the recorded Windows gates passed preparation, site build and mobile browser smoke checks. Those gates explicitly use model doubles and report **zero native inference calls**. Their source hashes match the corresponding runtime exports before and after execution. They establish application integration; the separate native reports establish actual model behavior on the tested turns. Do not combine the two into an inflated language-coverage count.

The native browser reports identify Chromium/Edge 158.0.4370.61 in a 390×844 mobile/touch viewport on the Windows PC. That is a real browser/bridge/model test, but it is not physical Safari or iPhone PWA qualification. The player's original screenshot and uploaded lab metadata are real device observations, not evidence that the newly corrected build has already passed a physical-phone playtest.

Unwritten Realms remains an AI-assisted **nine-scene authored proving ground**, not a completed unrestricted Dungeon Master or complete World Bible implementation. The model can interpret ordinary language into existing public operations, and bounded composition can add licensed detail to recorded outcomes. This work does not supply general physics, arbitrary item transfer, unrestricted generated facts, every possible action, or universal language reliability. The existing save schema and canonical state authority remain important to continuity, but passing preserved-state checks alone never excuses a useless response.

Further development should address the preserved meaning-level gaps: visual-purpose interpretation, elaboration versus an additional act, restriction references to the requested object, and attention/body expressions wrongly treated as possessions. Preserve the original outputs and criteria before changing the implementation. Use bounded independent contrasts to qualify a concrete correction; do not repeatedly reroll known cases or expand prompt coaching until a preferred result appears. The user should be able to type an everyday supported action and see it happen, while the development record stays candid about what was actually tested.
