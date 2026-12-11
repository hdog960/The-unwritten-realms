# Unwritten Realms AI continuation — December 11, 2026

## Current work

Continue from the latest `v071-narration-recovery` branch in [PR #11](https://github.com/hdog960/The-unwritten-realms/pull/11). The active runtime candidate is **v0.9.0**, with 726 passing application tests. Its exact source freeze and real-model cohort are being prepared. Production `main` remains `2116f597b45cfefe7c7caa986e686dd9891cedb4`; promotion is authorized after the actual quality gates pass.

The user explicitly wants a functional AI across unfamiliar requests, not a one-phrase peek repair. The game remains free local inference. Continue implementation and evaluation without asking for another general permission to work.

## New architecture

`dm-composition.js` replaces the PC draft-plus-review loop with one ≤160-token typed selection. The AI selects relevant current public detail IDs; the renderer retains every complete canonical answer/action in order, adds whole authored detail text and optionally a fixed fact-free question. It writes no arbitrary prose. Empty selections are valid but do not establish useful added atmosphere. The public browser's existing 360M path and raw AI Lab remain separate. See [the full design and limits](AI_COMPOSITION.md).

`action-interpreter.js` permits one correction after a normally stopped parse/admission failure with no executed step, completed source, event or material change. It preserves the exact request, rejected reply, feedback and schema. Physical failures and partial/completed effects cannot trigger a retry. A failed correction retains the first specific engine explanation. Consequential actions still require confirmation.

The engine also reduces only an adjacent, same-source crouch-self plus conceal at explicitly named cover to the single authored conceal operation. The original proposal and normalization record remain available. Attached standing/no-crouch constraints remain enforced, including conceal's posture effect. This is a narrow equivalence, not general atomic multi-step rollback.

## Verification already complete

- **726 application tests pass**, with all 79 hashed source/test files unchanged during the integrated run.
- Composer, planner repair, root integration and final posture-scope changes received bounded independent review.
- The real PC host accepts the new composition schema; deployment and cache lists include both new modules.
- Composition respects the 4,096-character save limit, including actual round trips at and near the boundary.

The prior v0.8.9 application checkpoint and native v0.8.8 results remain preserved under their original source identities. No old native output is rescored as a v0.9.0 success.

## Immediate next work

Freeze the new 16-turn varied-scene cohort (known regressions separate from fresh wording), eight deterministic composition controls, and exact source/export/harness hashes. Run the production Windows browser application gate and then actual planner/repair/composition calls through the real PC bridge on the MSI. Maximum native budget is 48 calls per model. Preserve original and repair requests, actual predecessor saves, context/schema equality and every failure. No manual quality rerolls.

Measure useful original intent, missing or extra actions, first-pass versus repaired plans, accepted composition with useful detail versus answer-only/follow-up-only output, invalid selection fallback, material errors in displayed text and response latency. Renderer correctness does not fix an accepted wrong plan or inaccurate authored facts. The old same-model reviewer scores are historical and do not apply to the new output language.

After this cohort, repair concrete failures or qualify the supported proving-ground path from actual evidence. Physical iPhone/Safari play and sustained interaction remain outstanding. The full World Bible, expanded skills/combat/campaign and exploration map remain later content work.

## Operational boundaries

The PC default remains `qwen3.5:9b`; `gemma4:12b-official-text` is an installed explicit evaluation candidate. No paid service or model-setting change has been introduced. Preserve the existing live host, model service and saves; evaluation uses isolated hosts and browser contexts.

Run `npm test`, `npm run build` and `node tests/browser-smoke.mjs` for the application gates. The browser runner accepts `UNWRITTEN_CHROMIUM_PATH` for installed Edge. Exact runtime/source identities and results belong in [the evidence index](ai-evidence/README.md) and [release status](AI_RELEASE_STATUS.md).
