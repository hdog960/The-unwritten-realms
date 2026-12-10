# AI development status — December 10, 2026

## Release decision: hold production promotion

The user authorized merging and deploying only after quality checks pass and explicitly prioritizes a smart, detailed, free Dungeon Master. Code tests passing does not satisfy the prose-quality requirement. This development build must not be described as a finished or qualified Dungeon Master.

PR #11 contains a working free local-inference path and substantial engine fixes. It remains open for development. The production merge and deployment are held because factual narration remains unreliable and the attempted same-model reviewer falsely rejects correct answers. No additional spending or permission request is the blocker.

## Established in this development build

- The PC host serves the game to a phone over private Wi-Fi and calls local Ollama on loopback. Pairing, request validation, cancellation, explicit model selection and save transfer instructions are implemented. There is no paid inference API dependency.
- The public browser configuration retains its previously requested 360M default; PC mode selects the explicit `qwen3.5:9b` candidate. Neither is certified for narrative quality.
- Consequential world events, promises and witnessed statements survive independently of the displayed chat. Legacy saves retain an honest unknown-history boundary.
- The bridge chain, brake, retaining peg and slab have persistent states. Questions and inspections do not execute embedded attacks. Equipment and ammunition are checked. Payment, physical position, warning, lowering, falling and death are distinct.
- v0.8.1 adds a shared public entity/action catalog across all nine scenes, saved posture/cover/focus, canonical interaction context and bounded plans of up to four ordered steps. Each step revalidates current targets and physical gates. Harmless interpretations can proceed; newly interpreted travel and consequential plans require concrete in-game confirmation. Unsupported or malformed plans cannot patch state. See [the action system](ACTION_SYSTEM.md).
- Save failure retains the preceding world state. The authored result is visible while a PC draft and its review are pending. A rejected, uncertain, incomplete or failed review leaves that result intact.
- The AI Lab records raw candidate output separately from gameplay's review gate and never certifies a model from a keyword score.

The new PC review is still an unsuccessful experiment for quality selection. It is retained in the development branch with the raw failures, not endorsed as a reliable discriminator.

## Evidence and its limits

The earlier v0.8 checkpoint passed 206 Node tests. The v0.8.1 action work expands the suite to **352 Node tests**, including 102 independent natural-action cases; the final exact-head results are recorded with the PR checks. The exact static asset build passes. GitHub Actions checks the final PR head, including the mobile-sized Chromium interaction test; consult the current PR checks for that exact commit.

The browser test uses real application and HTTP-host code but explicit doubles for model computation. It verifies pairing, saved state, the two-call drafting/review path, rejected and incomplete review behavior, proposal confirmation, offline behavior and lab export. It does not establish model intelligence or physical iPhone compatibility.

Real CPU experiments covered five full 12-case model configurations, a selected six-case 9B comparison, seven actual Ollama integration requests, and six completed factual-review replays. An interrupted review request was preserved and recovered transparently; it was not a quality-driven reroll. Full raw outputs, model hashes, runtime versions, settings, source hashes and review notes are in [the inference evidence](ai-evidence/README.md).

The actual Ollama integration demonstrated a correct chain explanation, recall of an open map-return promise after save/reload with display history removed, and the corrected `inspect` / `chain` interpretation. The arrival paragraphs still invented physical details. In the six replay cases, the reviewer withheld all four bad drafts and both correct drafts. Rejecting everything does not solve narration quality.

## Supplied hardware

The supplied laptop has Windows 11 Pro, an i7-11800H, 16 GB of system RAM and an RTX 3080 Laptop GPU with approximately 16 GB of dedicated VRAM. This is a sensible capacity candidate for the 9B model at the host's 8,192-token context. The separate shared graphics-memory figure is system RAM, not additional dedicated VRAM.

The user supplied screenshots showing a successful model download, a running Windows host and subsequent phone gameplay in the PC build. That is real setup evidence and exposed the hide/peek action failure addressed in v0.8.1. GPU allocation, measured Windows speed, sustained Safari stability and thermal behavior remain unmeasured. See [PC setup and hardware verification](../pc-host/README.md). Running `ollama ps` after a game request can verify the actual GPU allocation and loaded context. CPU timings from this workspace must not be presented as laptop performance.

## Next development and acceptance work

1. **Qualify contextual action selection.** The initial frozen 16-case planner run completed 15 transport calls successfully, produced 12 strict plans and passed 9 predeclared semantic checks. Independent response review found 8 correct responses, 1 useful equivalent and 7 failures. Valid JSON and allowed targets are not semantic proof: one case selected the wrong available route. A separate follow-up tests complete schema variants, exact capability/target alternatives and neutral structured sampling on new phrases; the initial failures remain preserved. Novel model-selected travel therefore requires in-game confirmation. Preserve every failed output and distinguish raw model accuracy from the deterministic and guarded application paths.
2. **Fix factual realization.** Preserve the failed arrival paragraphs and correct positive controls. Evaluate a grounded composition strategy that makes causal relationships and current states explicit. A reviewer must both reject material falsehoods and allow supported answers. Do not declare success by filtering every draft or rerunning the same prompt until it passes.
3. **Qualify the whole pipeline on independent cases.** Cover new phrasings, different scenes, changed ownership, absent or dead actors, secret boundaries, multiple obligations, unsupported creative plans, and follow-up questions. Keep code correctness, raw model quality, guarded output and usefulness as separate results.
4. **Measure the actual PC and phone.** Confirm local installation and GPU use, then run consecutive turns, interrupted generation, reconnect, save/reload, memory recall and a changed-scene return from Safari. Record real response times and failures.
5. **Promote only after the quality gate passes.** Merge and deploy the tested commit once factual correctness, useful narration and target-device stability have supporting evidence. The user's existing authorization covers that action when its condition is met.

The full World Bible, advanced combat/skills, branching campaign and visual exploration map remain later implementation work. The current nine-location proving ground is the place to establish a reliable DM before expanding content.
