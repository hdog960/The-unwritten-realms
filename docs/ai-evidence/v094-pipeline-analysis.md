# v0.9.4: carried items, reading and consumption — December 11, 2026

## Current status

The corrected frozen source, `a56b9378640aa0ec38a1a14e184d58fe6d7d8dd8`, is installed and verified for the next private MSI playtest. It passes **834 of 834 application tests** and the three Windows application gates. Independent review rates **11 of 12 known-regression responses complete** in a real Qwen run containing sixteen calls and no runtime errors. The remaining response reads the requested map, then unnecessarily observes the same map and repeats its description. That low-severity defect is accepted for this private milestone and remains recorded against the unchanged criterion.

The original twelve-request evaluation remains **seven complete responses, four definite action/intent failures, and one safe but uninformative refusal**. Its nineteen native calls, failed outputs, original frozen source, and independent review are retained separately. The correction and subsequent known-case run do not replace that result or create new fresh language coverage.

The user has explicitly approved ongoing Unwritten Realms work, including public development-branch and PR publication. Publication is complete and PR #11 is updated, with exact tree mappings in the [publication receipt](v094-github-publication.json). Current GitHub validation is recorded in PR #11 checks; no CI result is claimed in this static record. The earlier automatic approval rejection is preserved below as history. Main and the public Pages release remain under the production quality hold.

## What changed

### Carried objects have authored facts and document content

`inventory-catalog.js` supplies descriptions for established inventory items and readable content for the carried charcoal map. The inventory itself remains the authority for possession: a prior discovery flag cannot recreate a missing item. Reading the carried map describes its authored landmarks without traveling, acquiring another document, or learning the tower chart's separate alignment. Inspection and read-only questions use the same carried-object facts.

`world-affordances.js`, `action-references.js`, and `action-runtime.js` distinguish a carried possession from a similarly named local object. The player's map, Mara's charts, and the tower's brass chart retain separate identities. Explicit ownership and named perception targets are resolved before capability availability, so an unavailable action cannot select a more convenient object instead. Compact planner descriptions retain the available facts and source-accounting rules within the existing prompt budget.

### Restrictions use the same ownership information

The corrective source shares bounded named-object ownership resolution between action targeting and restriction compilation. An exclusion such as Mara's charts or Mara's pot now binds the actual owned object. Missing or conflicting ownership remains unresolved; it does not become a broad prohibition on another person's object or disappear from the turn. Mara's pot has the ownership metadata needed by that shared resolution.

This matters for both the decoder's allowed choices and execution. In the original run, correctly preserving the pot could prevent eating the player's separate rations because the restriction compiler did not understand the owner. A separate native plan also tried to inspect the explicitly excluded charts. The corrected boundary must both permit the requested action and exclude the wrong target.

### Consumption validates the proposed meaning without requiring one opening verb

Direct consumption remains a bounded shortcut. A supplied contextual plan may interpret an unfamiliar operative expression, while the engine independently checks the complete object, owner, amount, method, and negative restrictions. Descriptors must be grounded in the authored item name: dried food can identify dried rations, while an unestablished condition cannot acquire the same effect. Ordinary carried ownership, including an item from the player's own pack, remains explicit.

Known taking, storage, sharing, and transfer methods cannot become eating. Water, other unavailable foods, nonfood objects, another owner's possessions, already consumed items, samples, fractional or multiple portions, and prohibited ingestion remain nonmutating. Unresolved additional actions cannot be dropped to execute only a meal. Food proposals retain the existing consequential confirmation.

After agreement with the original source, execution uses the established target's canonical binding. This avoids rejecting a correct interpretation a second time through the direct command grammar while retaining shared action housekeeping, aggregate events, and one turn per submission. The finite effects remain the existing ration and stew operations. No drinking, hydration, new inventory, or new healing system was added.

### Unsupported operations retain a useful explanation

An explicit request to give or lend an established item is recognized as a transfer request. When the world has no corresponding operation, it explains that limitation and keeps the item. It cannot silently begin a general conversation instead. Speech idioms, reports of past gifts, questions about giving, and the existing monetary payment contract retain their distinct meanings.

Unambiguous but unavailable sip, taste, or bite requests also expose a specific consumption refusal. The clarification path can preserve that reason instead of describing a clear request as an unexplained combined action.

## Original evaluation: preserved failures

The original candidate was `a39b272f466caff8f08489bb9eb13aa70a0a6f8c`. Twelve independently prepared fresh turns ran in six scenarios through the production application, real PC host, and local Ollama. All twelve application turns completed without browser, transport, scenario, or turn errors. Independent review of complete displayed answers and actual predecessor states found the following five incomplete outcomes:

| Turn | Original finding | Why a clean resource check was insufficient |
| --- | --- | --- |
| M01:1 | The carried map was not read. The owner-qualified restriction was rejected, and both native plans also selected the excluded charts. | Preserving inventory and location did not deliver the requested map content or correct the model's extra target. |
| M03:1 | The water request received a safe but uninformative generic clarification. | No food was substituted, but the response did not identify the unavailable drinking interaction. |
| M03:2 | Both native plans correctly selected the carried rations, but the engine rejected the restriction on Mara's pot. | The ration remained present and health did not change. A further unchanged-source diagnostic also exposed the narrow dried-food/own-pack parser. |
| M04:2 | Both native plans correctly selected Mara's stew, but the engine required a leading consumption verb. | The serving was never used despite an explicit request to eat it. |
| M06:1 | A gift request became a general conversation with Mara. | Inventory was preserved, but focus and saved action history recorded an unwanted conversation instead of explaining the unsupported transfer. |

The other seven responses met their frozen criteria. They included the map's landmarks and current location, reading the carried map separately from the tower chart, reading the brass chart after reload, truthful questions about the actual food state, an honest limit on Mara's water knowledge, a missing-map safeguard, and the carried sword's authored description. The food follow-up correctly described the state after the failed consumption request; it did not assume that the intended action had happened.

The original three eligible production repair calls improved none of their affected outcomes. One repeated a wrong target, while two repeated correct food targets blocked by engine admission. Additional retries would not repair those engine boundaries.

## Corrected evaluation: known requests, separate evidence

The follow-up uses the same twelve player requests and acceptance criteria. Its separate fixture freeze and lineage label all twelve turns as known regressions and zero as fresh. Across the original and follow-up there are twenty-four turn executions and twelve unique requests. No original failure is rescored.

| Observation | Original fresh evaluation | Corrected known-case evaluation |
| --- | ---: | ---: |
| Attempted player turns | 12 | 12 |
| Fresh / known turns | 12 / 0 | 0 / 12 |
| Native calls | 19 | 16 |
| Initial planner calls | 6 | 4 |
| Eligible production planner repairs | 3 | 0 |
| Question-selection calls | 3 | 3 |
| Composition calls | 7 | 9 |
| Native errors | 0 | 0 |
| Automatic check failures | 2 | 0 |
| Synthetic sandbox confirmations | 0 | 2 |
| Compositions adding licensed public details | 2 | 4 |
| Valid empty composition selections | 5 | 5 |
| Independent complete-response verdict | 7 complete; 4 failures; 1 uninformative refusal | **11 complete; 1 partial response with a duplicate interaction** |

The corrected recorded outcomes repair all five original blockers: the owned map is read while the chart restriction is retained; unavailable water receives a specific response; only the carried rations are consumed when requested; the authored stew is consumed when requested; and the gift request receives an explicit unsupported-transfer response. The independent review checks the complete displayed answers, actual predecessor and successor saves, new events, all native plans and selections, and both confirmation records. The strict result remains 11/12 because the map turn also introduces the duplicate interaction described below.

### Remaining map duplication

M01:1 expresses a desire to understand the carried map and then explicitly asks to read it. The unchanged criterion treats those sentences as one interaction. The native plan instead proposes reading `inventory.charcoal_star_map`, followed by observing `camp.scene`. Production reference resolution correctly binds the second request to the carried map. The saved event therefore records `read inventory.charcoal_star_map; observe inventory.charcoal_star_map`.

The outcome delivers the map's three landmarks, then describes those landmarks again. It is a read followed by an observation of the same map, not two read operations or an actual observation of the camp. No excluded chart is examined, no hidden alignment is revealed, and no extra resource change or travel occurs. The duplication is present in the canonical engine result before composition; optional narration does not create or fix it.

This violates the frozen single-interaction criterion even though every automatic material-state check passes. `independent-review-followup.md` and `v094-review-clearance.json` retain the partial result and accept it for bounded private playtesting. They do not support a clean 12/12 claim or lifting the production hold.

The two food proposals were accepted through **synthetic sandbox confirmation**, after checking their requested method, target, quantity, and disclosed effects. These are evaluation decisions, not evidence that the human player used or accepted the confirmation UI. There was one submission per turn, no manual quality reroll, no expected plan injection, and no composition retry. The follow-up used no planner repair.

Both runs used `qwen3.5:9b`, digest `56671c2ab9385f9cfcb404638e32cd62d88e3501d44822208363c010179a3c90`, with Ollama 0.40.21 on the MSI. Production Chromium/Edge used a mobile viewport. This does not establish physical iPhone, Safari, or Home Screen behavior. All eight reused deterministic composition controls passed in each evaluation; sixteen executions represent eight unique controls, not sixteen native samples.

## Source identity and application checks

| Identity | Original | Corrected follow-up |
| --- | --- | --- |
| Commit | `a39b272f466caff8f08489bb9eb13aa70a0a6f8c` | `a56b9378640aa0ec38a1a14e184d58fe6d7d8dd8` |
| Exported source SHA-256 | `aaafde128038b7fb5a5e4b9f752154b4cc88f67122cc39a8fa72cf04e85cb3a6` | `bc0ceccd9b63d88a1857d5e77feae9d40c8563d754eda02ffbaf82b14f12b884` |
| Fixture SHA-256 | `3c4e4338124affa9a4e29adfdb4b4fe200f94e24f1c0fe8196db1f108db26624` | `916c2cf289de6d10d811816e684a2861cf9df2b6abaaf50b82a84611b6fef0ed` |
| Native report | `v094-qwen-pipeline.json` | `v094-followup-pipeline.json` |
| Native report SHA-256 | `b8eca5c90e7d7b19295e7cfa095991785ec8baad5d4a4c93980d525b5a04a216` | `5e1164865dc5a0e07a36c44e40a6bee382d69c9374caa62d49ce53adb6bc49b3` |

The final local `npm test` receipt reports 834 tests, 834 passes, zero failures, and all 94 watched application/test files unchanged during execution. This gate made zero native calls. The focused food and contract regressions cover actual intermediate inventory, restrictions and intent boundaries, confirmation, and the existing bridge distraction housekeeping after food recovery.

Both exact exported sources passed the Windows preparation, build, and production browser gates. The corrected gate is recorded in `application-gate-v094-a56b937.json`; its source hash is identical before and after all three checks. These application gates use explicit model doubles and make zero native calls. Their success is separate from the actual Qwen results above. Each native run also reports its 41 exported source files unchanged from start to finish.

Current GitHub validation is recorded in [PR #11 checks](https://github.com/hdog960/The-unwritten-realms/pull/11/checks); no CI result is claimed in this static record. The local and Windows evidence describes its own executed checks separately from remote validation.

## Publication and installation status

Automatic approval review initially rejected the attempted `git push origin HEAD:v071-narration-recovery`. The stated reason was that the push would publish the complete newly committed source tree and development changes to a public GitHub branch; the instruction to continue development did not explicitly authorize that irreversible external publication, and the repository was not a trusted private destination under the review policy. The action was not retried through another route before explicit user approval.

At the rejected attempt, the remote development branch remained at `c3b6fd6e0853ff272effa54e73eec149b901aaf4`; main remained unchanged. The user subsequently replied: **“Yes you may, you have approval for anything you need going forward.”** This provides standing authority for ongoing Unwritten Realms development, testing, private deployment, and GitHub development-branch/PR publication without repeat permission requests. The historical rejection no longer represents a current permission blocker.

After approval, the CLI could not publish because authenticated Git write credentials were unavailable. The authenticated GitHub connector then published four recreated commits through the Git Data API with a non-forced branch update and an expected prior-head check. The [publication receipt](v094-github-publication.json) verifies that every published Git tree is identical to its local original. API commit metadata changes account for the different commit IDs; the frozen native reports keep their original identities.

The corrected tested runtime `a56b9378640aa0ec38a1a14e184d58fe6d7d8dd8` maps to published commit `3f2d8fb234180ec7bdc92cde59a8c7cd12a534d9`, with the same source aggregate. Branch and PR publication were verified at checkpoint `4a7b474fa7e92d5ff7f62335653509f0ab23dfd8`, and PR #11 is updated. Current GitHub validation is recorded in its checks; publication alone supplies no CI result. The existing production quality and physical-device hold remains in effect.

The reviewed source is installed at `Documents/UnwrittenRealms/Playtest-v0.9.4`. `v094-installation.json` verifies all 41 runtime files against the corrected source aggregate. The private host uses the existing port 8793 and browser origin, preserving the existing address and its saves. The installation and live-check receipts both report that browser storage was not touched. Desktop start and play launchers were prepared for this installed copy.

`v094-live-check.json` records host PID 3676 and an HTTP 200 response identifying version 0.9.4 and `qwen3.5:9b` at [the private playtest address](http://192.168.1.64:8793/). This was checked from the MSI. Physical phone access remains untested, and pairing credentials are kept outside the public evidence.

The separate `v094-installed-smoke.json` connection check used the installed copy at `http://127.0.0.1:8793` in Windows Edge at a mobile viewport. It connected to the PC narrator and completed one actual Qwen call with HTTP 200 and zero page errors. The sword inspection preserved its authored appearance/tool response and displayed licensed environmental detail. This is an additional operational check, not another fresh gameplay case or a thirteenth member of the known suite.

| Finalization item | Verified status |
| --- | --- |
| Independent follow-up review of complete actions and answers | **11/12 complete; same-map duplicate retained** |
| Private playtest clearance | Accepted with the documented duplicate; production remains held |
| Final source installed in a private MSI playtest directory | Verified v0.9.4 installation |
| Installed-file identity verification | All 41 runtime files match the reviewed source |
| Separate installed-copy connection and real-model operational check | Passed; one actual Qwen call, zero page errors |
| Private endpoint check | HTTP 200 on the existing origin and port 8793 |
| Existing browser saves | Preserved; browser storage untouched |
| Public development-branch/PR publication | **COMPLETE — four identical commit trees verified; PR #11 updated** |
| Current GitHub validation | See PR #11 checks; no result claimed in this static record |
| Physical iPhone/Safari and Home Screen acceptance | **Not performed by these evaluations** |

## Evidence and remaining scope

- [Complete original and corrected evidence archive](v094-full-pipeline-evidence.zip)
- [Archive member hashes](v094-full-pipeline-evidence.manifest.json)
- [Archive verification receipt](v094-full-pipeline-evidence.receipt.json)
- [GitHub publication and exact-tree mapping receipt](v094-github-publication.json)
- [Existing development pull request](https://github.com/hdog960/The-unwritten-realms/pull/11)

**Archive assembly and receipt verification are complete:** 28 outer members and 108 nested frozen-candidate members were verified against their recorded hashes. The archive is 1,215,488 bytes, SHA256 `787aafbce0950d300b71f1241c1859f211c569957cc5ea6c43e6b1e7f434a998`. Both 41-file source manifests and the final 94-file Node snapshot match their recorded identities. No pairing credential is included. The accompanying evidence separates the original and follow-up source exports, independent fixture freezes and lineage, native requests/responses, original and corrected application gates, local verification receipts and logs, and both independent reviews. The four additional operational records are `v094-review-clearance.json`, `v094-installation.json`, `v094-installed-smoke.json`, and `v094-live-check.json`. Their installation and connection evidence does not change the original or follow-up gameplay scores.

This milestone improves ordinary interactions with the existing authored world. Giving items, drinking water, arbitrary new objects, unrestricted generated world changes, the complete World Bible, extended sessions, and physical-phone acceptance remain outside the demonstrated capability. Licensed composition preserves the canonical result and may add whole public details; a valid empty selection does not count as an extra narrative contribution. Some answers still include unnecessary but truthful inventory or scene information. The corrected run must therefore be described through its actual reviewed outcomes and recorded limits, without extrapolating to universal language or Dungeon Master qualification.
