# The answering light · application check · December 12, 2026 UTC

[Runtime 49051b6](https://github.com/hdog960/The-unwritten-realms/commit/49051b6485d80df68d25b840214cdd829b162833) has tree `2338ceea31e183dc5722a27d49bfe77026a02ee4`, query 098 and shell-v34. This is a development build. There were zero native and zero hosted model calls in these checks.

## What was exercised

| Check | Result | Scope |
| --- | --- | --- |
| v0.9.7 reconstruction | 29 capsule members, 42 runtime files, binder check-only, 967/967 baseline tests | Pinned 8624157 in isolation. Its 10 known and 6 fresh native inputs remain unrun. |
| v0.9.8 build and unit suite | 1,021 passed, zero failed or skipped | Linux, Node 24.22.3. All 350 tracked files matched before and after testing. Separate manifest for 40 packaged files. |
| Known campaign play | 37 turns restored, 40 sealed, 42 claimed | Each turn starts at the preceding serialized result. Includes persistent relationships and a return after each ending. All 119 are development regressions. |
| Browser game | Passed | Chromium 156, touch emulation at 390 × 844, WebGPU disabled. The packaged app refused a long draft intact, revealed the waterway after investigation, blocked passage, recovered from a jam and restored the beacon. Undo, reload and a different ending worked. Width was checked at 320 as well. |
| Browser and PC integration | Both Chromium scripts passed | Explicit model doubles cover pairing, disconnection, delayed results, offline shell, invalid replies, ordered acts, save errors, reload and Undo. |
| Narrative reading | Development feedback incorporated | A separate reader saw the first waterway transcript. The hatch now appears on arrival, a tremor precedes the choice, the inscription gives the stakes and a silent bell stays silent. The final browser script checks those changes. |
| Real player experience | Pending | No native interpretation or narration verdict, real token or turn-latency measurements, sustained hardware test, private installation or physical iPhone Safari result. |

In the recorded 119-turn replay, the median engine call took 3.25 ms and the nearest-rank 95th percentile took 8.06 ms. These are single-run cloud CPU times for `applyAction` only. They exclude browser rendering, storage, PC communication and model inference. The authored text was displayed unchanged on all 119 turns.

[Application records](v098-application.zip) · SHA-256 `45b6e75176c7876021b206c39fffa13ccd9c715450a95b0e4251997114c468c0`. The development folder preserves the original failing integration runs (3/991, 2/1,009) and a later focused run (3/35) that lost the destination name on return from the vault. Its waterway transcripts predate the final wording. The 49051b6 folder contains the final logs, checksums, and a JSONL record of actual inputs, plans where applicable, steps, campaign changes, commitments and responses.

## Reproduction

Use a separate checkout of 49051b6. Run `npm test`, then install Playwright 1.56.1 with `npm install --no-save --no-package-lock playwright@1.56.1`. With Chromium installed, set `UNWRITTEN_CHROMIUM_PATH` to its executable. Use `node tests/direct-action-flow.mjs` and `node tests/browser-smoke.mjs`. Serve dist locally with `python3 -m http.server 3000 --bind 127.0.0.1 --directory dist` and run `node tests/bellrace-browser.mjs` in a second shell. The optional archived `record-journeys.mjs` accepts a new destination JSONL path from the checkout root and instruments the known test caller in memory.

## Held-out evaluation remains pending

[Independent evaluation package](v098-independent-gate.zip) · SHA-256 `b753449aede6d34651b61ea84171a0be6d66a501a6a0c85ac6ead6de116428e7`. An independent author prepared 96 standalone cases and three journeys of 40, 44 and 44 turns from the prior public game contract. The author included reloads, restarts, interrupted drafts and Undo. The implementation lead verified the archive and manifest hashes without reading the cases. The archive is unencrypted and belongs outside development prompts and the shipped game.

There are no scored results. An independent evaluator must verify setup, check overlap with teaching and known regressions, and separately cover newly authored content such as the Bellrace before claiming coverage. Freeze the runner and eligibility decisions before any real request. Use actual predecessors, record first attempts and repairs separately, keep errors and interruptions, and compare the displayed fiction against each request, ledger and state change. Keep installation on hold until the expanded bar is met.
