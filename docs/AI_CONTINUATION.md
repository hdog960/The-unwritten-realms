# Unwritten Realms AI continuation — December 11, 2026

## Resume from this checkpoint

Use the latest `v071-narration-recovery` branch in [PR #11](https://github.com/hdog960/The-unwritten-realms/pull/11). The last runtime implementation is **v0.8.9, `b0c83c10100f8a8fa51aff46fb63cd27b339cd70`**. Subsequent evidence/documentation commits preserve those runtime bytes. Production `main` remains `2116f597b45cfefe7c7caa986e686dd9891cedb4`; promotion is authorized only after the quality gates pass.

The user wants the complete interaction system to work across unfamiliar requests, not another one-phrase peek patch. The game remains a free local-inference project. No additional payment or approval is needed to continue development.

## Completed and verified

- Broader instruction boundaries, nested quotations, source-scoped object restrictions, and cover established earlier in the same turn.
- Exact promise/statement recall, current pack answers in combined turns, and boundaries for historical or another person's inventory.
- Complete current public facts for narration; ordered confirmed outcomes remain authoritative over requested or imagined actions.
- Planner rule grouping preserves complete source scope within the existing request budget.
- **695 passing application tests**, with all 68 tested source/test files unchanged during the final run.
- Actual Windows Edge application preparation, build and mobile-sized browser smoke passed on the frozen v0.8.9 source. The 35 exported sources and 19 reused evaluation files remained unchanged. These browser checks use explicit model doubles.

The [application evidence](ai-evidence/README.md#v089-application-checkpoint), [release history](AI_RELEASE_STATUS.md) and [native-model evidence](ai-evidence/README.md#v088-complete-msi-pipeline-comparison) retain the actual findings and provenance.

## The current blocker

The latest complete **native** comparison evaluated v0.8.8, not the subsequent v0.8.9 repairs. Qwen and Gemma each completed 20 gameplay turns and eight fixed controls. All 114 native calls completed normally. Qwen published one of 16 narration drafts; Gemma withheld all 17 as uncertain. Correct passages were withheld alongside incorrect ones. Canonical fallback protects state but does not meet the requested useful, detailed AI experience.

The separate Gemma reasoning diagnostic is not integrated: five attempts yielded four responses and three correct valid verdicts; one response hit its output cap without a final verdict and one request timed out. Nine cases, including all six independent fresh controls, remain unattempted. Normal completed reviews took about 56–84 seconds. It changed three settings together and cannot establish a thinking-only improvement.

## Next implementation target

Improve grounded narration and its factual adjudication so supported answers can be delivered while material inventions are rejected. Preserve the known failed drafts and positive controls; establish useful acceptance as well as error rejection. Prefer a compositional interface with explicit current-state and causal facts over accumulating phrases for individual screenshots. Any strategy change needs fresh independent cases, then actual browser/host/model verification. Retain every response; do not qualify from transport success, canonical fallback, blanket abstention or repeated attempts at the same prompt.

Action selection also needs a new native evaluation after the current engine repairs. The 12 old-plan replays prove deterministic behavior only. A same-source preparatory crouch followed by conceal remains guarded; one conceal operation can establish crouched cover. Do not describe that atomic multi-step extension as completed.

## Operational boundaries

The PC default remains `qwen3.5:9b`; `gemma4:12b-official-text` is an explicit evaluation candidate. Production inference settings are unchanged. Preserve the live game host, model service and existing saves when running isolated tests. Keep new frozen source/configuration identities separate from earlier results.

Run `npm test`, `npm run build` and `node tests/browser-smoke.mjs` for the appropriate application gates. The browser runner accepts `UNWRITTEN_CHROMIUM_PATH` for installed Edge. Those commands do not certify AI quality. Physical iPhone/Safari qualification and a reliable real-model gameplay experience remain required before merge and deployment.
