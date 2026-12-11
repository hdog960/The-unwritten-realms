# v0.9.3: useful questions and private MSI playtest

## Outcome

The final frozen PC build at `e82a141138e1e1ed6e27553ccc07ac4612dc5b01` is ready for a private playtest of the existing nine-scene authored world. Independent action/answer and narration review found **28 of 28 known regression requests complete against their unchanged criteria**. The build is installed on the MSI, its private host is running, and a separate fresh browser session successfully paired and obtained a real Qwen answer from the installed copy.

This is a bounded result, not unrestricted Dungeon Master or complete World Bible qualification. The public production branch remains held for the established quality and physical-device gates. No physical iPhone/Safari acceptance is inferred from desktop Edge at mobile dimensions.

## Architecture changed

The previous fixed question grammar missed unfamiliar phrasing even when the game held the needed information. v0.9.3 adds one batched read-only AI question interpretation stage before saving a turn. The model selects whole authored fact IDs for unresolved questions, using each question's exact source and intermediate state. It can distinguish inventory before and after a pickup, public chart descriptions from learned chart content, and current object state from the record of completed actions.

Selections cannot write arbitrary prose, change the world, or perform an action mentioned in a question. The engine validates all answer slots atomically and preserves existing physical results and deterministic answers. Invalid selections retain an honest unanswered question. Cancellation before commit and failed saving preserve the prior world. The later narration stage preserves the entire canonical result and adds only selected whole public detail cards.

## Original capture and narrow correction

The original native capture used `1ebe895e4a9deb4885bdab9445ea9cff120fef73`. All 28 turns and 51 actual native calls completed without runtime errors. Manual review found **27 complete turns and one partial answer**, K02:2. All four independently prepared fresh turns were complete. The incomplete answer correctly recalled chart knowledge and said that no lighting action was recorded, but it did not explicitly state the lantern's current unlit condition required by the frozen criterion.

The correction adds the visible lantern's current description to its authored completion-history fact. It keeps the history qualification and captures the visible state at the question's own position in the turn. Offsite historical facts do not acquire an invented current observation. Two additional engine cases check unlit-before/lit-after answers, exact replacement, save/reload and undo.

The final retest repeats the same 28 requests and acceptance criteria. Every case is labeled a known regression; it has zero fresh cases. The original result remains 27/28, and its evidence is preserved separately. Across the original and retest there are 56 turn executions but only 28 unique requests.

## Final observed results

| Check | Result | Boundary |
| --- | --- | --- |
| Integrated application | 787 tests pass; 88 watched files unchanged | Engine, persistence, transport and UI contracts |
| Frozen Windows gate | Preparation, build and mobile-sized Edge browser pass | Explicit model doubles, zero native calls |
| GitHub quality run 66 | Success on `e82a141` | Application CI, not a semantic model score |
| Actual Qwen gameplay | 28/28 known requests complete | Independent agent review of full actions and answers |
| Native calls | 51 normal completions, zero runtime errors | 16 initial plans, one repair, six question batches, 28 compositions |
| Answer fidelity | 280/280 checks pass | Canonical preservation, licensed cards and saved/displayed agreement |
| Pipeline integrity | 1,458 segment checks plus four aggregate checks pass | Exact source, intermediates, requests and responses |
| Installed-copy check | Successful pairing and real location answer; two native calls; zero page errors | Separate operational check, not another fresh qualification cohort |
| Private LAN endpoint | HTTP 200 with v0.9.3 | Tested from the MSI; physical phone access remains a player check |

The final source aggregate is `e2acfb6f12ee329926ca1095e85a99af2f1a6980b8ef3dd0ddc1ffb5421fef0f` across 40 source files. All source and evaluation files remained unchanged during native execution. Qwen `qwen3.5:9b`, digest `56671c2ab9385f9cfcb404638e32cd62d88e3501d44822208363c010179a3c90`, ran in Ollama 0.40.21 on the MSI's RTX 3080 Laptop GPU. No further Gemma run was attempted.

Twenty-five final canonical/displayed answers are identical to the original capture. K02:2 now explicitly states the unlit condition. L02:1 and L02:2 select additional truthful public chart/light facts while still explicitly denying learned chart content. All action plans and material world states remain unchanged. N01:1 remains repair-assisted; it is not a first-pass success. Six question batches resolve ten pending questions using their actual intermediate facts and exact answer slots.

Seventeen compositions add selected public detail; eleven valid empty selections retain the complete result without claiming extra detail. Eight unique deterministic composition controls were executed twice per evaluation. These control repetitions are not native model samples. The final observed whole-turn median was 2,952 ms, with a 684–10,437 ms range, including evaluation instrumentation and confirmation handling. Cold model loading can take longer than later turns.

## Application failure preserved

The first `0e78064` Windows/CI browser gate failed because the test tried to click Undo while its journal panel was hidden. Two test-only panel clicks corrected that harness interaction in `1ebe895`; no runtime change occurred between those sources. The first failed logs, later successful gates, original raw outputs, fixture lineage, exact source exports, transfer receipts and both independent reviews are preserved. No failed attempt was silently rerolled or rescored.

## Private playtest and remaining limits

The exact reviewed files were copied to `Documents/UnwrittenRealms/Playtest-v0.9.3`, with desktop start/play shortcuts and a separate host on port 8793. Installation verified all 40 source files. The host serves the phone over private Wi-Fi and calls Ollama only on loopback. Pairing credentials are supplied privately and excluded from this evidence. The installed-copy browser check used a new browser context and did not modify the user's existing adventure storage.

A new address has separate browser saves. Existing adventures can be exported from their previous address and restored into this build. The computer must remain on and reachable; restarting the host creates a new pairing code. The development branch and public Pages build remain distinct.

Some truthful repetition remains, particularly repeated crown balances and lantern descriptions. The existing beacon restoration prose says the bell stops even when the saved bell is already silent, a minor authored continuity issue. Those limitations remain recorded rather than being described as polished unrestricted narration. The authored interaction catalog, complete World Bible, arbitrary unseen phrasing, long sessions, sustained thermal behavior, physical Safari and Home Screen behavior remain outside this qualification.

## Preserved evidence

- [Complete original and final source/evaluation/evidence archive](v093-full-pipeline-evidence.zip)
- [Archive member hashes](v093-full-pipeline-evidence.manifest.json)
- [Archive verification receipt](v093-full-pipeline-evidence.receipt.json)
- [Final 787-test source receipt](v093-status-node-verification.json) and [full log](v093-status-node-verification.log)
- [Successful exact-source GitHub quality run](https://github.com/hdog960/The-unwritten-realms/actions/runs/48860153391)
- [Development pull request](https://github.com/hdog960/The-unwritten-realms/pull/11)

The archive keeps original and followup directories separate. Its final reviews include complete per-turn assessments, exact comparisons, the original current-state omission, the corrected answer, the installed-copy operational receipt and the limits above. Later documentation publication does not change the frozen runtime or create new inference evidence.
