# AI development status — December 12, 2026 UTC

## v0.12.7 development · Indirect requests

[Runtime 2e8c419](https://github.com/hdog960/The-unwritten-realms/commit/2e8c4198ec3ea299e464cecd019d22af738d9bc6) · [Set 52, first submissions, failures and offline comparisons](ai-evidence/v0127-meaning.zip)

**Both reviewers credited the same 11/24 on a fresh blind set.** Each found six wrong actions, with five in common. For example, the player asked to test the depth by the altar and the game inspected the stick. One scenario required 11 crowns after setup had left 10. The inscription was correctly read. Both reviewers marked this case blocked and kept it in the denominator. The rules-only comparison scored 0/24.

The game now checks recent gifts and actual supplies before interpreting certain requests to Mara, answers linked inventory questions and protects the contents of a carried vessel. With actions supplied, all seven missed cases from set 51 had executable alternatives. None of those examples is blind anymore. All 731 earlier display-credited selections had unchanged acceptance, including 13 existing rejections. On the new set, reusing recorded responses showed that all 22 semantic calls had identical prompts and previews on v0.12.6 and v0.12.7. Those changes did not reach this wording. Two other turns used a separate planner.

The original blind high remains 20/24. Across 21 subsequent sets on different builds, the best was 18/24 and both reviewers credited 317 of 504 turns. The only 24/24 was a familiar replay. **The blind goal remains open.**

A single Qwen3.5 9B Q4_K_M cloud CPU slot served mobile Chromium. All 108 reloads matched. There were 26 calls including one repair, with no provider errors. Median turn time was 15.4 seconds and the maximum was 147.3 seconds. All 1,827 automated tests and five browser checks passed. The 97 built files matched. The 392 rules-only steps retained prior outcomes, including failures. No MSI or physical iPhone test or deployment occurred.

Archive SHA-256 `4a605c075444b899c16b40c954c8f65597e5890da4a978d25199f76fbc64d85d`.

## v0.12.6 development · What the model gets to choose

[Runtime 641cf4c](https://github.com/hdog960/The-unwritten-realms/commit/641cf4c2009333a06138b38e196a66809ace2469) · [Set 51, failures, raw calls and separate diagnostics](ai-evidence/v0126-meaning.zip)

**Both reviewers credited 17/24 on the new blind set.** Four turns missed the request. Two committed a wrong action. One inspected an empty case when the player asked about two possessions. The display reviewer called that partial and the execution reviewer marked it wrong. It earned no credit. The rules-only comparison scored 0/24. All 24 submissions and failures are preserved. The wording screen checked 2,398 prior items plus peers before play. Four setup sequences were new.

Across the 20 fresh sets after the 20/24 checkpoint, the highest score was 18/24. Both reviewers credited 306 of 480 turns across different builds. At least one reviewer marked 50 turns wrong. The 24/24 on the earlier set was a known replay. **No blind set has reached 24/24.**

This version separates carrying, showing and inspecting an object, checks who receives a payment and keeps a greeting tied to arrival. With supplied actions it rejected all four wrong choices from set 50 and could execute the nine corrected alternatives. A separate open exercise went from 19/30 to 28/30 reachable proposals. These are development checks.

### Where the model still fails

All 17 credited turns used the semantic interpreter. Of the 21 turns using that path, 13 offered only one action and the option to decline. None of its four failed turns offered the full needed action. For example, the game only offered to pocket the last coin when the player asked to lift the bowl with the coin inside. Other routes recorded an unwanted statement, missed a bluff and rejected a story.

After grading, a separate experiment gave the same model 20–33 scene-based choices per turn on the known inputs. An independent reviewer judged 20 proposals compatible with the requests. Six of the seven earlier failures received plausible proposals, but three earlier successes lost a method, duplicated an action or missed concealment. Only 14 proposals could pass the existing game decoder and executor. See EXTENSION4.md inside the archive. These broader choices are experimental and cannot change a save.

### Verification and limits

One cloud CPU slot ran Qwen3.5 9B Q4_K_M with mobile Chromium. All 94 reloads matched, including setup. There were 21 semantic calls, two planning calls and two repairs, with no provider errors. Median turn time was 15.8 seconds. The slowest took 161.7 seconds. The repairs did not earn credit. No MSI or physical iPhone test was performed.

All 1,811 automated tests and five browser checks passed. The 500-example lesson check passed. The 95 built files matched the frozen source and 392 rules-only regression steps matched their previous results, including previous failures. The browser checks use model doubles where appropriate. Only the development branch changed. Public v0.7, the last reported private v0.9.5 installation and the full adventure release gate remain separate.

Archive SHA-256 `80863964df9a4b8943c8d5ce45764994535233052fdb8309fe3d0218a19cf2fb`.

## v0.12.4–5 development · Checking the whole action

[Runtime 4cac607](https://github.com/hdog960/The-unwritten-realms/commit/4cac607948186288d18788a914097a15ccb368c8) · [Six complete runs, first submissions, failures and audit scripts](ai-evidence/v0125-meaning.zip)

**The latest independent test scored 15/24. The blind 24/24 target remains open.** Both reviewers agreed on 15 complete, five missed and four wrong. The game heard the bell instead of standing up and traveling, studied a bowl when asked to show it, pocketed coins meant to stay in a dish and added an unrequested inspection to a pickup. The last action wrote an unwanted journal clue. A saved action is consequential even when the prose sounds reasonable.

| Set | 45 | 46 | 47 | 48 | 49 | 50 |
| --- | --- | --- | --- | --- | --- | --- |
| Complete out of 24, both reviews | 12 | 17 | 16 | 15 | 15 | 15 |
| Frozen build | fa7c024 | 7b0cdd3 | d4c5b50 | 0054aa9 | 0fffa14 | 4cac607 |
| Median seconds | 15.2 | 16.4 | 15.5 | 15.9 | 15.3 | 13.0 |
| Matched reloads, including setup | 121 | 115 | 111 | 110 | 123 | 117 |

The six sets produced 90 jointly complete turns across 144 first submissions. All 90 used the semantic interpreter. The rules-only comparison earned zero complete turns. Five attempts used a bounded repair, with no joint full credit after repair. In total there were 134 semantic calls, nine initial planning calls, five repairs and three composition calls. E16 took 234.8 seconds. Local development tests shared CPU time during part of set 49. These cloud timings do not measure the MSI.

Across all 19 fresh sets after the original 20/24 at set 31, the highest score was 18/24. The total was 289 of 456 submissions, with 47 marked wrong by at least one reviewer. Different sets ran on different builds. These totals describe the development history. The earlier 24/24 was a replay of known material. Only first attempts on a new set qualify for the blind goal.

### What changed

The interpreter checks a candidate against its subject, method, witness, source of money and time. It can validate two ordered clauses in their actual scenes and preserve the original words of a promise. Questions about receiving two gifts, passage after paying or learning the alignment versus sending the signal check recorded events. The game still restricts the choices before Qwen sees them. The classifier from set 43 and the Qwen weights stayed unchanged.

In set 50 Qwen3.5 9B Q4_K_M ran once on every turn. There were no provider errors, retries or fallback calls. The median time was 13.0 seconds and the slowest was 19.2 seconds. Eighteen of 24 turns offered just one action plus declining. The game resolves the selected action and supplies the prose. This evaluates whole-turn fulfillment. It does not qualify imaginative narration.

The open development exercise went from 31 to 48 executable plans out of 48 when given the proposed IDs. The new code rejected all 18 selected wrong proposals from the earlier challenge. See EXTENSION3.md in the archive. The contrast between previously studied failures and new failures is particularly instructive. Before seeing the content of set 49, we froze the build for set 50. It could execute supplied proposals for all 45 earlier misses in sets 44–48, and only one of nine misses in set 49. Those diagnostics award no new blind credit.

### Verification and installation

The last build passed 1,793 automated tests, the 500-example lesson check and five browser checks. The 392 rules-only comparison steps matched the earlier baseline including its failures. All 95 built files matched the frozen copy. Across the six sets, all 697 reloads matched. The model ran through llama.cpp and an Ollama adapter in mobile Chromium on one cloud CPU inference slot. Browser smoke tests include model doubles and stay separate from live results.

Development only. The public edition stays on v0.7. The MSI and physical iPhone were inaccessible. The expanded-adventure gate, physical Safari behavior and private installation are outstanding. The archive supplements the earlier three. SHA-256 is `79678fe23dad4babeb3c46ddde999e053b47fee5b79ad249af6abd928b96a02d`.

## v0.12.2–3 development · Learning from retired turns

[Runtime 3e927b3](https://github.com/hdog960/The-unwritten-realms/commit/3e927b3902021e8937b2bd7cb149c1cf0bf0b408) · [All five sets, including failures and audit scripts](ai-evidence/v0123-meaning.zip)

**The 24/24 blind target remains open.** Two independent reviewers credited 82 of 120 first submissions across these builds.

| Set | 40 | 41 | 42 | 43 | 44 |
| --- | --- | --- | --- | --- | --- |
| Complete out of 24 | 18 | 14 | 17 | 18 | 15 |
| Build | 9b35521 | 28e683d | 9f4f985 | ae899e4 | 3e927b3 |

The first three builds improved how an instruction refers to past observations, goals, balances and arrival actions. Set 43 introduced a small scene and word classifier trained on 659 retired examples through set 41. It suggests candidate IDs. The game checks what is currently possible, Qwen selects from the resulting options or declines, and the game verifies the effects. Qwen weights did not change. Reproduce the classifier with [learn.py](../scripts/ranker/learn.py). The training corpus stays out of the playable build.

The first version admitted no new choices through the learned path on set 43. Set 44 extended it to social requests, repeated methods and travel. That path supplied one choice that succeeded. In set 44 the game still offered only the map when the player meant to show Mara the bowl. Eight other requests went unfulfilled. All 24 turns used inference. Of 23 semantic calls, 15 offered only one action plus declining. Median time was 14.5 seconds. Neither the older planner nor its retry solved the remaining turn.

All 649 save checks matched across the five sets, with 126 calls to a single cloud CPU slot running Qwen3.5 9B Q4_K_M via llama.cpp and an Ollama test adapter. The last build passed 1,659 automated tests and five browser checks. All 392 previous rules-only comparisons matched, including old failures. The development work did not change the MSI or public Pages. Physical Safari and the expanded adventure gate remain unverified.

The archive supplements the two older archives below. SHA-256 is `78f9708fdbeacceb460eba51d9d26a3438208f208fbf9efa6efed02911f923a5`.

## v0.12.1 development · Following the whole request

[Runtime f8342a1](https://github.com/hdog960/The-unwritten-realms/commit/f8342a1c246451b444ce046aaaea4a4f5b54df97) · [First attempts, replay, grades and verification scripts](ai-evidence/v0121-meaning.zip)

**The replay of set 31 reached 24/24. The best new result across eight builds was 17/24.** The replay at [841aa56](https://github.com/hdog960/The-unwritten-realms/commit/841aa560b3c3691d629deb9f2aa22585b1e4a743) used the previously graded requests and one independent reviewer. It is a regression check. Two reviewers independently graded each new set, and only full credit from both counts below.

| Set | 32 | 33 | 34 | 35 | 36 | 37 | 38 | 39 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Whole turns completed out of 24 | 17 | 12 | 17 | 16 | 14 | 12 | 16 | 13 |

In all, the reviewers agreed on 117 of 192 first submissions across different builds. Scenarios used the same game mechanics with unfamiliar wording. Authors received the same isolated brief after each freeze. The similarity check screened each new set against earlier requests, teaching examples and the rest of the set. Ten of the setup sequences in set 39 were new. The latest run used the model on 23 turns and the direct game on one. The median was 14.7 seconds. One paid crossing took 140 seconds including a failed repair. Three turns recorded unwanted observations. The game still sometimes rules out a valid interpretation before the model sees it.

The game now checks connected routes at their intermediate locations. The player can ask about a particular find after spending some money, present a carried object to a witness, or follow a gift request with a promise. The changes affect the game, the available choices and the instructions sent to the model. No weights changed.

The paired mobile Chromium harness ran one Qwen3.5 9B Q4_K_M slot on cloud CPU through the Ollama protocol adapter. The 834 setup and scored reloads matched. The last build passed 1,568 automated tests, five browser checks and 392 comparisons with prior rules-only results, including the prior failures. This is a development checkpoint. No physical phone, MSI installation or public deployment was tested or changed. The expanded adventure gate remains separate.

The archive supplements the v0.12.0 evidence below. Its SHA-256 is `6241073ea8a83dd45db3a987967ca6bf36b642fb1560b1746c338b06128ad285`. The included commit map connects local freeze IDs to the GitHub commits with identical file trees.

## v0.12.0 development · Understanding unfamiliar language

[Runtime 60601c5](https://github.com/hdog960/The-unwritten-realms/commit/60601c52d49b3c0cf22a07689a370affffa40ebf) · [Requests, decisions, failures, grades and verification scripts](ai-evidence/v0120-meaning.zip)

**Two independent reviewers agreed on 20/24 complete turns in blind set 31.** Both marked the same three missed and one wrong. Every completion came on the first attempt. This is the first set to clear the milestone after both the stricter wording check and a review of executed actions. The previous four sets earned 19, 13, 16 and 14 on this measure. A single passing set after repeated development rounds does not establish a typical success rate.

### What the player experienced

The DM understood a request to get back on your feet and look behind you. It stood up first, then spotted the deer and its tracks. At camp, Mara examined a bowl without taking it or the money. After an earlier depth test in the valley, “Same trick here as down among the reeds, right under that altar. Find the floor with the stick.” led to a second sounding and the discovery of the Bellrace.

| Missed request | Actual outcome |
| --- | --- |
| J04 · Check spending money after two pickups and a toll | A direct answer described the hoist. The purse still held eleven crowns. |
| J10 · Give Mara your word to light the signal | Qwen picked a greeting. The game recorded no promise. |
| J15 · Identify the stew ingredient by smell before greeting anyone | The planner asked for clarification after one unsuccessful automatic repair. |
| J21 · Recall what you agreed to do for Mara | The planner added a listening action and the game listed inventory. The unwanted action persisted. |

### How set 31 was tested

An isolated author wrote the requests and criteria after the build was frozen. Seven draft entries were replaced before play following the similarity check against 1,336 previous examples and within the set. The highest remaining word sequence match was 0.538. Every scored request was new. The locations and game mechanics were familiar, and 23 of the 24 setup sequences had appeared before. The test covers new ways of asking for things in this adventure. It does not test 24 new game mechanics.

The harness submitted each request once through the paired game in mobile-sized Chromium. The 80 setup turns ran through the game engine. All 104 reloads matched, including the four failed requests. One reviewer used player-visible outcomes and saved state. The other also examined executed actions and model calls. Neither saw the other’s scores. The tower chart updates `towerLore` and the journal. The vault inscription separately updates `alignmentLearned`. Emptying the bowl sets `reedsSearched`, with no new search recorded.

A single cloud CPU inference slot ran Qwen3.5 9B Q4_K_M via llama.cpp, with a test adapter for the Ollama interface. The model ran on 23 of 24 turns. Of the 21 sent to the new interpreter, 14 had one action plus the option to decline and seven had multiple actions plus the option to decline. They completed 14 and six respectively. The other three turns used the older planner twice and a direct answer once. The 26 calls included 21 interpretations, two plans, one repair, one answer selection and one suggestion. Median whole-turn time was 13.2 seconds. The longest turn, J15, took 141.5 seconds. No browser or provider errors occurred. These results measure fulfilling actions and questions. They do not measure creative narration.

All 1,465 automated tests and five browser checks passed. The browser checks include simulated providers, a Bellrace journey, a second ending, rollback, Undo and disconnection. All 392 records in two earlier rules-only checks matched, including older failures. All 71 built files matched the frozen build. This development checkpoint leaves the public [v0.7 game](https://hdog960.github.io/The-unwritten-realms/) unchanged. No MSI installation or physical iPhone check was made. The expanded adventure release gate remains open.

### What changed

The paired DM can interpret a free-form request against visible objects, remembered events, promises and legal actions. Qwen picks up to three ordered actions or declines. The game checks the selection against the player’s limits and the current state, runs the actions on a copy and saves one turn with the original words. These actions use the game’s own prose. A narration call alone tells us nothing about intent recognition. We changed the interpretation process, examples supplied in context and validation. The model weights and 500-example lesson selector stayed fixed.

### First submissions

Each row used a fresh independent author after gameplay was frozen. The main counts are the first reviewer’s verdicts. The agreement column counts only turns completed according to both reviewers, available from set 27. All 24 requests count. Reviewers saw the prewritten criteria, setup, visible response and state changes. A missed clause, unwanted action or needless clarification loses the whole point. Separate reviewers scored the old v0.11.2 rules on matching inputs and initial states. That comparison omits the old PC pipeline. It cannot isolate the effect of changing the model or stand in for a paired version comparison.

| Set | Build | Complete | Partial | Missed | Wrong | Blocked | Qwen interpreter complete / tried | Old rules complete | Median turn | Agreement |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1a27b2b | 9 | 3 | 8 | 4 | 0 | 8/20 | 0 | 12.4 s | — |
| 2 | a02efd4 | 13 | 4 | 5 | 2 | 0 | 13/22 | 0 | 13.1 s | — |
| 3 | 0b2b616 | 18 | 1 | 5 | 0 | 0 | 18/23 | 0 | 11.5 s | — |
| 4 | 2ae3912 | 17 | 2 | 3 | 2 | 0 | 17/23 | 0 | 11.8 s | — |
| 5 | 337b61a | 16 | 1 | 4 | 3 | 0 | 15/20 | 1 | 12.7 s | — |
| 6 | 25f29d0 | 22 | 0 | 2 | 0 | 0 | 21/23 | 2 | 10.6 s | — |
| 7 | 25f29d0 | 9 | 4 | 9 | 2 | 0 | 9/23 | 0 | 12.5 s | — |
| 8 | f16891c | 13 | 2 | 8 | 1 | 0 | 10/18 | 1 | 13.3 s | — |
| 9 | c24f154 | 16 | 0 | 5 | 3 | 0 | 16/23 | 0 | 12.7 s | — |
| 10 | 92fc419 | 13 | 1 | 10 | 0 | 0 | 13/24 | 0 | 12.5 s | — |
| 11 | 2241d1e | 12 | 2 | 9 | 1 | 0 | 11/21 | 1 | 15.0 s | — |
| 12 | 6485658 | 10 | 2 | 11 | 1 | 0 | 9/18 | 0 | 17.2 s | — |
| 13 | 296d6e2 | 15 | 2 | 5 | 2 | 0 | 14/22 | 0 | 12.1 s | — |
| 14 | 62ed985 | 15 | 1 | 7 | 1 | 0 | 14/21 | 1 | 13.4 s | — |
| 15 | ce50295 | 11 | 2 | 9 | 2 | 0 | 11/21 | 0 | 12.7 s | — |
| 16 | 720408c | 13 | 0 | 8 | 3 | 0 | 12/18 | 0 | 14.4 s | — |
| 17 | 99de5ae | 13 | 2 | 9 | 0 | 0 | 12/19 | 0 | 12.8 s | — |
| 18 | 6c071c1 | 13 | 1 | 9 | 1 | 0 | 13/20 | 0 | 12.4 s | — |
| 19 | c2c6d8f | 15 | 2 | 6 | 1 | 0 | 15/22 | 0 | 13.1 s | — |
| 20 | f0ce172 | 14 | 0 | 9 | 1 | 0 | 13/23 | 0 | 13.5 s | — |
| 21 | 688b39c | 16 | 2 | 6 | 0 | 0 | 16/20 | 0 | 13.4 s | — |
| 22 | c7bb203 | 12 | 4 | 5 | 2 | 1 | 10/20 | 0 | 14.1 s | — |
| 23 | f956850 | 13 | 2 | 9 | 0 | 0 | 13/20 | 0 | 13.2 s | — |
| 24 | d099db8 | 19 | 0 | 5 | 0 | 0 | 18/23 | 1 | 14.1 s | — |
| 25 | f54f160 | 13 | 0 | 11 | 0 | 0 | 12/21 | 0 | 12.6 s | — |
| 26 | 5abd4d8 | 15 | 1 | 6 | 2 | 0 | 15/22 | 0 | 12.2 s | — |
| 27* | b686dc5 | 20 | 0 | 3 | 1 | 0 | 20/23 | 1 | 12.6 s | 19 |
| 28 | 91353f4 | 14 | 1 | 7 | 2 | 0 | 13/22 | 1 | 9.1 s | 13 |
| 29 | a023d13 | 18 | 1 | 4 | 1 | 0 | 17/22 | 0 | 12.4 s | 16 |
| 30 | fa9502a | 14 | 0 | 10 | 0 | 0 | 14/22 | 0 | 13.1 s | 14 |
| 31 | 60601c5 | 20 | 0 | 3 | 1 | 0 | 20/21 | 0 | 13.2 s | 20 |

\* Set 27 earned 20 on the visible outcomes. An independent audit of the underlying decisions found 19 complete, four wrong and one missed. The player wanted to show Mara a map. The DM explained the landmarks instead of recording the display. We used **19/24** for the milestone. In that set the old planner also moved three coins while answering a balance question. Starting with set 28, proposals to take those coins need a transfer instruction in the relevant clause. The earlier failure and both grades remain in the evidence.

Different sets vary in difficulty. Earlier results became development material only after grading. No case was resubmitted for credit. Set 2 had the only automatic repair in sets 1–6 and that request missed. The reviewers are agents and some decisions involve judgment. In set 3, the reviewer credited a visual search when the player asked to part the reeds. Requiring that exact method would drop the score by one.

### What was new

The first six sets excluded normalized duplicate requests. Set 6 passed the score threshold, but a follow-up check flagged 15 close verbal matches. That set also missed taking the silver charm and paying the toll while staying put. We kept that build unchanged and commissioned set 7 with a stricter check before play. It excluded strings sharing six consecutive normalized words or scoring at least 0.60 by word sequence similarity with previous language tests, the lesson bank or another request in the set. The independent author replaced four flagged cases before the first submission. The highest remaining match was 0.571. Seven setup sequences were new. All 64 game files matched set 6. These tests use the same adventure and its available mechanics. They assess new player language and combinations within that world.

On that stricter check, set 7 exposed an unnecessary posture change and a bowl inspection that revealed an unwanted clue. One request required a 151-second planning and repair attempt and failed. We then expanded status answers from observed results, distinguished current posture from instructions, carried methods across locations and bound separate requests and promises to their own effects. Every later set uses the same stricter preflight.

## v0.11.2 development · Original language checkpoint

[Runtime 9cdf109](https://github.com/hdog960/The-unwritten-realms/commit/9cdf109576fa0f9cd45339e074ae4343c4b7ed57) · [Inputs, grades, failures, timing and replays](ai-evidence/v0112-language.zip)

**The original 24 requests now pass. New wording remains unreliable.** This is a development build. The rule changes bind attention to its purpose and limits, distinguish depth from surface contact, resolve a recent landmark and answer an observation question from available evidence. Qwen and the learned lesson selector are unchanged.

| Rules-only check | Before | v0.11.2 |
| --- | ---: | ---: |
| Original standalone requests | 3/24 at a1088c5, 6/24 at 8e97bc4 | 24/24 |
| Linked journey | 12/12 at 8e97bc4 | 12/12 |
| Separate unseen requests | 3/24 at 8e97bc4 | 4/24 |

The original test file matched its saved SHA-256. Both controls matched the previous archives turn for turn, excluding timings. A reviewer who saw only the frozen criteria and the new log checked each visible answer, state and restriction. All 52 setup turns worked, and all 88 reloads matched. The review flagged three confusing field names. The alignment check accepts towerLore, reedsSearched records exhausted coins separately from a physical search, and inspecting the brake does not supply consent to operate it. No unintended outcome was identified. The 304 records from the earlier 150-request suite also matched including existing failures.

A separate reviewer wrote a new set before seeing the results and graded both builds with labels hidden and their order randomized per case. Only one additional request succeeded, following the inspected tracks uphill. One request was partial, 18 were missed and one setup already supplied the requested map. All 24 count. Even a small change such as “I take a long sniff. What’s cooking?” could still fail. These inputs are now known regressions.

### Connected play

A paired 390 × 844 Chromium session submitted all 24 original requests through the UI. After each turn the saved game matched the rules run outside display history. All 76 setup and action reloads matched. The display included the complete rules answer in 23 cases. In the other, a rewritten passage retained the onion scent and woodsmoke. Qwen handled optional narration on 18 turns. It composed 9 individual sentences and 1 sensory passage, selected details on 2 turns and contributed no text on 6. The same rain sentence appeared in three separate road scenarios, so optional narration still repeats. The rules resolved the requests. These scores cannot measure how often Qwen independently understands an action.

One Linux CPU inference slot ran Qwen3.5 9B Q4_K_M via llama.cpp and a test adapter. Median whole-turn latency was 14.1 seconds with inference and 87 ms without it. Median call size was 398.5 input and 41.5 generated tokens. All 1,156 automated tests and four browser checks passed. The browser checks used simulated providers where needed. There was no physical iPhone or MSI verification, private installation or public deployment.

## v0.11.1 development · Teaching unfamiliar language

[Runtime ccc1804](https://github.com/hdog960/The-unwritten-realms/commit/ccc1804caf6840facd1fc59d4b778ea86a02725e) · [Raw tests and scoring](ai-evidence/v0111-language.zip)

**Development only.** The runtime passed 1,135 Node tests and four mobile Chromium checks covering the reported phone sequence, PC play, two endings, offline use, rollback and Undo. Some browser checks simulate Ollama. No MSI installation, physical iPhone test or public deployment. The frozen MSI evaluations remain untouched.

### What was taught

A small classifier trained on 500 [authored examples](../teaching/) across 20 topics ranks lessons about intent and restraint. Up to three examples fit after the original request and required facts. Examples confer no world knowledge. Qwen’s weights and model choice are unchanged. `npm run check:lessons` reproduced the same 194,881 bytes.

| Selecting the right topic on 100 independent requests | First | Among first three |
| --- | ---: | ---: |
| Word overlap | 35 | 62 |
| Trained classifier alone | 65 | 88 |

With extra cues and prompt limits, v0.11.0 actually delivered the topic first 61 times and included it 75 times. After adjustment, the known replay reached 66 and 82. These measure retrieval only.

### Independent gameplay

Reviewers wrote separate rules-only challenges before seeing responses. Scores count completed requests, including blocked turns in the denominator.

| Challenge | Original | Known replay after fixes |
| --- | ---: | ---: |
| 60 requests and three 30-turn journeys | 11/150 on both v0.10.0 and v0.11.0 | 138/150 and all three goals |
| Fresh standalone language | 3/24 on both v0.11.0 and a1088c5 | 6/24 |
| Fresh linked journey | 0/12 then 2/12 | 12/12 |

All 392 final reload comparisons matched. The fresh standalone set still exposed ten unresolved compound requests. The expanded release gate remains open.

### Real model checks

One cloud CPU slot ran Unsloth Qwen3.5 9B Q4_K_M through llama.cpp b13171. On six new attention requests at a1088c5, Qwen selected all six methods first try. The game supplied one target, rejected two valid actions even after repairs and overinterpreted a chart. Four actions executed. Two controls avoided material changes but advanced time, and one hypothetical went unanswered. Eight calls had median input/output of 1,228/82 tokens and took 50.2 seconds per call at the median. At ccc1804 all six recorded proposals executed on replay. All three affected cases also passed new Qwen calls first try.

Eight paired mobile browser cases using a test adapter improved from 4/8 to 7/8 on replay through rule changes. Qwen added no prose on the replay. The original one-crown request took three. The bad proposal is now rejected and the ordinary request saves 13 crowns with two left in the bowl. Median turn time fell from 45.6 seconds to 175 ms because five turns skipped inference. MSI speed remains unmeasured.

## v0.10.0 development · field evidence

[Runtime dec88c6](https://github.com/hdog960/The-unwritten-realms/commit/dec88c685ef43bbe08d9893c46cf19b0ad03d0d3) · [Raw development runs, failures, timings and harnesses](ai-evidence/v0100-development.zip)

**Development only.** No MSI access, pinned Ollama comparison, physical Safari test, public release or installation. The frozen v0.9.7 baseline and v0.9.8 gate remain untouched. The Node suite passed 1,102 tests. Four mobile Chromium checks covered pairing, narration, rejected additions, rollback, Undo, offline use and two endings using explicit provider doubles where needed. An early smoke assertion expected an unnecessary model call on repeat inspection. The revised test checks the skip and tests each malformed output against a fresh inspection.

### What the model did

One free cloud CPU slot ran Unsloth Qwen3.5 9B Q4_K_M through llama.cpp b13171. The paired browser tests used the actual host and app with a test adapter translating the Ollama interface to llama.cpp. Neither the PC provider nor device speed was measured. Other application tests ran during parts of the long journey. Single measurements are directional.

- The original five phone turns, a contents question, reload and Undo worked at 645a107. Qwen contributed two optional sentences. In another paired run during development, the model interpreted two descriptive actions and wrote two verified sensory passages. One crown moved to the purse and Undo put it back.
- At fa3cbf3, a 390 × 844 touch browser played all 30 connected turns in order, restored the beacon and returned to the keep. Reload and Undo both matched. The rules handled the actions. Of 30 actual Qwen composition calls, six added sentences, three selected details and 21 added no prose. Four turns also displayed suggestions. The 30 turn snapshots matched the later 0fb698b replay on scene, inventory, flags, health, gold, journal and visits. Later wording and call optimizations were checked separately.
- For three single-subject planner inputs, compact selection kept the same validated outcomes. Model time fell from 49.3, 32.6 and 35.3 seconds to 7.4, 4.0 and 5.0 seconds respectively. A separate three-case probe at 645a107 handled bowl collection but answered a distant-ruins question with directions and a rope request with inventory. Both failures remain in the archive.
- The new passage mode accepts only a checked rendering of two licensed observations. Eight of nine drafts passed. A smoke description repeated a fact and added another clause, so the game retained the canonical result. Other turns still use bounded text and suggestions. The model cannot invent a new event here.
- Replaying the actual predecessors of 11 turns with no available prose at dec88c6 skipped two calls. Nine compact suggestion calls returned usable actions. Median model time on those nine fell from 10.9 to 6.1 seconds, with the same canonical outcomes. A suggestion needs a separate player tap.

### Independent checks

The two reviewers froze separate inputs before seeing gameplay. Each used the rules engine only. These are the original scores, including blocked turns.

| Build | Standalone completed | Journey completed | Journey blocked |
| --- | ---: | ---: | ---: |
| 645a107 | 1 of 24 | 10 of 30 | 17 |
| 335b085 | 4 of 16 | 1 of 8 | 5 |

Neither reviewer saw unintended material actions. Missed language blocked later travel. Later replays of these now-known inputs reached both intended destinations. Gorren still refuses installments and leaves the money with the player, so the first review's one-crown deposit criterion remains unmet. A surface skim also conveys less than a deep sounding. A fresh, independent end-to-end evaluation is still required.

The archive includes the exact synthetic prompts and responses, SHA-256 file list, source digests, original frozen rubrics, per-turn saves and check scripts. The paths in the recorded harnesses reflect the Linux workspace. To check the recorded transitions without inference, extract under a sibling `work/` directory beside a checkout named `realms/` and run `node work/dm100/cross-check.mjs` from their parent. The five isolated 0.9.9 composition examples are separate from paired journeys.

## v0.9.9 development · phone encounter

The five reported turns now have direct rules, including an immediate wait and a pickup followed by inspection. The PC can suggest a current interaction during the same narration call. Each suggestion is checked on a copy before display. The per-turn label separates rules, model contributions and fallback. The local model pin is unchanged.

1,048 application tests passed. Four mobile Chromium checks covered [the reported encounter](../tests/phone-encounter.mjs), [movement](../tests/direct-action-flow.mjs), [the Bellrace journey and two endings](../tests/bellrace-browser.mjs), and [the full browser smoke test](../tests/browser-smoke.mjs). A v0.9.8 turn-five save reproduced the original rejection and completed the pickup on turn six after loading in v0.9.9. Model calls used doubles. No MSI, physical iPhone, or native quality result is implied. Next, compare paired PC interpretations and contributions on unseen inputs against the rule-only result, one workload at a time. Earlier frozen evaluations remain unrun.

## v0.9.8 development · installation held

[49051b6](https://github.com/hdog960/The-unwritten-realms/commit/49051b6485d80df68d25b840214cdd829b162833) passed 1,021/1,021 application tests and three Chromium checks. [Records and scope](ai-evidence/v098-application.md) separate the 119 known rule-driven turns, the packaged waterway journey and model doubles. No native model has qualified this runtime. Neither the earlier 16 requests nor the expanded evaluation ran here.

The last MSI observation remains v0.9.5 at `http://192.168.1.64:8793/index.html`. The cloud workspace could not inspect the PC. [Public Pages](https://hdog960.github.io/The-unwritten-realms/) returned a v0.7 index matching main at 2116f59 byte for byte. Neither deployment changed.

## Previous v0.9.7 source — pending native evaluation and Business Codex handoff

The latest runtime is published as **`8624157d04e8c25446104a9ffd2b957a96709689`**. It strengthens complete intent/target coverage, contextual examples, owned-weapon readiness, and repeated-detail filtering. Its final unchanged-source gate passes **967/967 application tests**; the exact frozen export also passes Windows preparation/build/browser checks with explicit model doubles. Those checks are not a real-model quality result.

The prepared cohort has **10 known regression turns and 6 fresh turns, all unrun**. Check-only launcher validation passed; actual native dispatch did not occur before the user's request to transfer development to Business Codex. No v0.9.7 semantic clearance or installation is claimed. The [portable pre-native handoff](ai-evidence/v097-pre-native-handoff.md) preserves the frozen fixtures, source manifest, gates and reconstruction instructions so the successor can continue without this chat's scratch files.

The private PC host remains **v0.9.5** on its existing port and origin, confirmed by a read-only handoff check on December 11 at 6:34:59 PM CST. No v0.9.7 native outputs or installation directory existed at that check. The game still has nine authored scenes and bounded action/narration interfaces. Complete World Bible integration, general creative adjudication, generated DM prose, broad sustained-play quality and physical Safari qualification remain unfinished. Main and public Pages were not changed. The user authorizes continued development and is open to runtime model recommendations; the free local path remains available, and recurring paid usage requires a configured account and bounded budget.

See [continuation](AI_CONTINUATION.md) for the exact runtime hashes and standing authority. The historical v0.9.6 evidence below remains unchanged and must not be relabeled as a v0.9.7 result.

## Previous v0.9.6 candidate — installation held

**The requested smarter-play update is not ready to replace the private build.** The exact screenshot action now records defensive preparation and discovers the existing bowl and three crowns through inspection, without attacking or collecting them. The complete corrected native review nevertheless fulfills only **5/10 known requests**, with four partial results and one failure. Three requests execute surplus operations; one of them reads unrelated charts and unlocks tower lore. Another omits requested preparation. A compound preparation-and-investigation request still fails. The completed later search also retains optional empty-bowl and older-atmosphere repetition. The action defects independently block installation.

The initial candidate remains **2/10 complete: 2/4 known and 0/6 fresh**, across 17 actual generations. The corrected result is a separately frozen, one-time retest of those same ten now-known requests with **zero fresh coverage**, across 19 actual generations: nine initial planners, one production repair and nine compositions. The corrected discovery/collection/search thread succeeds through its actual predecessors and does not duplicate its reward. Neither run has native errors or approval panels. The screenshot sentence takes the deterministic action route and uses a native composition call; it does not establish a native planner success.

Corrected runtime `75eab67173f21d189b82e723983c8773ecf2dfd7` passes **934/934 application tests**, with 106 watched files unchanged, and the frozen Windows preparation/build/browser gate with explicit model doubles. The original 903/904 and corrected 932/933 application failures remain preserved alongside their later passing runs. Each native cohort separately passes sixteen executions of eight deterministic composition controls. Application and transport passes do not establish semantic completeness.

The corrected runtime is published for review as `fa9c25130ec69648e6f76241f58bbf61c1b571a6`, with identical Git tree `af40b20cd6acfe781f7f1c7117839df925f79da6` and runtime SHA-256 `6aac69f9e72d0943e57aa0a98aca5c86c7899e8659fc99df4a7adf3df91ffa11`. **No v0.9.6 installation occurred.** A read-only December 11, 5:17 PM CST continuity check confirms the existing v0.9.5 host PID 10784 on port 8793, HTTP 200 and all 42 installed hashes unchanged. The private address, existing pairing and user storage remain unchanged. Production main remains held.

The next structural priority is to bind every proposed operation to the player's requested act and target before committing it: prevent one directed observation from expanding into unrelated operations while preserving both preparation and inspection in a compound request. Read [the v0.9.6 analysis](ai-evidence/v096-pipeline-analysis.md), [archive](ai-evidence/v096-full-pipeline-evidence.zip), [manifest](ai-evidence/v096-full-pipeline-evidence.manifest.json), [receipt](ai-evidence/v096-full-pipeline-evidence.receipt.json) and [publication provenance](ai-evidence/v096-github-publication.json). The [continuation handoff](AI_CONTINUATION.md) remains authoritative for live-host and publication status. Do not reroll the completed cohort or claim unobserved remote CI success.

## Current v0.9.5 private playtest — installed and checked

The exact frozen runtime `48fa75422fe6ba85685920bd609243d2567d8b9a` is installed on the MSI with 42 byte-verified files at `Documents/UnwrittenRealms/Playtest-v0.9.5`. Source SHA-256 is `07099c5eefb233db7c1eb581a8080d248b2c9fdd52f0022dbb14d7118ece7244`. The private host was verified as PID 10784 on the unchanged port 8793 and existing browser origin. User browser storage was not touched. A newly paired Windows Edge context completed the exact reported bells action on the installed copy using two actual Qwen calls, with no approval panel or page errors.

Submitted PC actions now execute after the existing source and world-rule checks, with one save and complete-turn Undo. This removes the blanket second approval across supported actions. Context handling also improves descriptive premises, contracted intentions, elaboration, saved local references, complete payment answers and perceptual methods. The browser-only 360M adapter, save schema and prompt ceiling are unchanged. The model still selects bounded authored operations and licensed details.

Verification is **866/866 Node tests**, the frozen Windows preparation/build/browser gates, and **20/23 complete native interactions: 17/17 known cases plus 3/6 fresh contrasts**. The final cohort uses 42 actual generations with zero native errors or approval dialogs. Its eight distinct deterministic composition controls pass in three hosts, giving 24 executions. The installed-copy check's two calls are separate operational evidence, not additional fresh coverage.

Three fresh defects remain: visual-purpose orientation can become listening only (S02); hearing elaboration can repeat the operation and paragraph (S04); a same-object restriction can cause an unnecessary clarification instead of lantern inspection (S05). A proposed forbidden lantern activation in S05's one repair was rejected and did not execute. The separate “my gaze” possession-reference defect is preserved outside the native score. These limits preclude a 22/23 or 23/23 claim. The original 10/17 result, interrupted-run/tail lineage and first corrected 16/17 result remain separate.

This is a **bounded private playtest update**, not a finished unrestricted DM. Read [the v0.9.5 analysis](ai-evidence/v095-pipeline-analysis.md), [archive](ai-evidence/v095-full-pipeline-evidence.zip), [manifest](ai-evidence/v095-full-pipeline-evidence.manifest.json), [receipt](ai-evidence/v095-full-pipeline-evidence.receipt.json) and [publication provenance](ai-evidence/v095-github-publication.json). The [continuation handoff](AI_CONTINUATION.md) records the authoritative current branch-publication status and live-host details. Local/Windows checks do not imply any unobserved GitHub CI result.

## Release decision: hold production promotion

Standing user authorization covers ongoing development, testing, private deployment and development-branch/PR publication without repeated permission requests. Production promotion still requires its established game-quality and physical-device conditions. The user prioritizes a smart, detailed, free Dungeon Master; passing code tests alone does not establish that experience. The current development build must not be described as a finished unrestricted DM.

PR #11 contains the free local-inference path and the bounded nine-scene game. It remains open for development. The [preserved v0.9.2 evaluation](ai-evidence/v092-pipeline-analysis.md) completed all 24 Qwen turns and 39 native calls without a runtime error. Manual review found 22 complete answers; two fresh follow-up turns still omitted information despite correct underlying state. Its 762 Node tests, frozen Windows application gate and successful GitHub CI did not establish semantic completeness.

A preserved earlier checkpoint is **v0.9.3**. It adds one read-only AI fact-selection request for questions outside the deterministic grammar. Pending questions retain authored fact snapshots from their actual position in the turn. Strict selections can replace only their own answer slots; they cannot change material state or perform discussed actions. Invalid selections retain the honest fallback and any valid physical result. The final frozen runtime at `e82a141138e1e1ed6e27553ccc07ac4612dc5b01` passes **787 application tests**, its Windows preparation/build/browser gate, and GitHub quality run 66. Independent review finds **28/28 known-regression requests complete** across 51 successful native calls. The original 27/28 result and its narrow current-state correction remain separate. At that checkpoint, the exact reviewed build was installed as a private MSI playtest; fresh pairing and an actual Qwen answer from the installed copy passed. [The complete evidence and limits](ai-evidence/v093-pipeline-analysis.md) preserve this bounded result. Physical iPhone/Safari and broad DM quality remain unqualified. The [continuation handoff](AI_CONTINUATION.md) records the current work.

Qwen remains the installed local default. Gemma's v0.9.1 CUDA out-of-memory failure and unattempted cases remain preserved; no further Gemma trial is planned. Neither model is qualified for the complete intended Dungeon Master experience. Production `main` remains held for the established quality and physical-device gates.

Earlier version sections below preserve their original checkpoint evidence. Historical confirmation requirements are superseded by the current v0.9.5 direct PC action policy.

## Previous v0.9.4 private playtest

The previous corrected item-interaction build at `a56b9378640aa0ec38a1a14e184d58fe6d7d8dd8` was installed and ran privately on the MSI before v0.9.5 replaced its owned host. It improves carried-map reading, equipment facts, owner-aware restrictions, contextual consumption, and specific unsupported-action explanations. User saves keep the same origin and schema. The installed copy passed a newly paired Windows Edge check with an actual Qwen response; physical Safari has not been tested.

The application passes **834/834 tests** and the frozen Windows preparation/build/browser gate. Independent review of the separate twelve-case known-regression run finds **11 complete responses**, with one duplicate map-reading/observation response retained as a known low-severity defect. All sixteen native generations complete normally; no production planner repair is used. The original fresh discovery remains seven complete, four definite failures and one uninformative refusal across nineteen calls. Do not combine the two runs into an AI success score or describe the corrected rerun as fresh evidence. [The complete v0.9.4 analysis](ai-evidence/v094-pipeline-analysis.md) preserves both results and the installation receipts.

The user has now explicitly approved publication and standing authority for ongoing Unwritten Realms development, testing, private deployment, and GitHub development-branch/PR publication: **“Yes you may, you have approval for anything you need going forward.”** Continue that approved work without repeat permission requests. The earlier automatic review rejection of the development-branch push remains historical evidence; subsequent explicit approval resolves that permission blocker.

At the v0.9.4 checkpoint, development-branch publication completed and PR #11 was updated. The [publication receipt](ai-evidence/v094-github-publication.json) verifies all four recreated commit trees against their local originals, including tested runtime `a56b9378640aa0ec38a1a14e184d58fe6d7d8dd8` published as `3f2d8fb234180ec7bdc92cde59a8c7cd12a534d9`. Branch and PR publication were verified at checkpoint `4a7b474fa7e92d5ff7f62335653509f0ab23dfd8`. Current GitHub validation is recorded in [PR #11 checks](https://github.com/hdog960/The-unwritten-realms/pull/11/checks); no CI result is claimed in this static record. The local corrected runtime and private installation are complete. Production promotion remains held for the existing quality and physical-device gates. The nine-scene proving ground, constrained narration, 11/12 known result, remaining duplicate response, and broader DM limits remain explicit.

## Established in this development build

- The PC host serves the game to a phone over private Wi-Fi and calls local Ollama on loopback. Pairing, request validation, cancellation, explicit model selection and save transfer instructions are implemented. There is no paid inference API dependency.
- The public browser configuration retains its previously requested 360M default; PC mode selects the explicit `qwen3.5:9b` candidate. Neither is certified for narrative quality.
- Consequential world events, promises and witnessed statements survive independently of the displayed chat. Legacy saves retain an honest unknown-history boundary.
- The bridge chain, brake, retaining peg and slab have persistent states. Questions and inspections do not execute embedded attacks. Equipment and ammunition are checked. Payment, physical position, warning, lowering, falling and death are distinct.
- v0.8.1 adds a shared public entity/action catalog across all nine scenes, saved posture/cover/focus, canonical interaction context and bounded plans of up to four ordered steps. Complete schema variants constrain exact capability/target pairs, and each step revalidates current targets and physical gates. In v0.9.5, validated PC interpretations proceed directly; the earlier extra confirmation policy is superseded. Unsupported or malformed plans cannot patch state. See [the action system](ACTION_SYSTEM.md).
- Later engine guards preserve an established referent when a model proposes a generic observation, add rejection checks for unsupported method substitutions, and answer the demonstrated cover-exposure and irreversible-beacon-choice questions from established rules. These are engine improvements, not evidence that the model's original answers changed.
- Save failure retains the preceding world state. The complete authored result is visible while PC composition is pending. Invalid or incomplete detail selections leave that result intact; arbitrary generated text cannot replace its factual content.
- The AI Lab records raw candidate output separately from gameplay's restricted composition path and never certifies a model from a keyword score.

The earlier PC free-prose reviewer remains an unsuccessful quality-selection experiment. It is retained with the raw failures for research. v0.9.0 uses the separate restricted composition interface in gameplay.

## v0.9.0 composition and action-recovery candidate

PC narration now makes one structured selection of zero to two current public detail cards, with an optional fixed, fact-free follow-up. The renderer preserves the entire confirmed outcome verbatim and in order. It publishes whole licensed detail text only, within the existing 4,096-character save boundary. Its source is the current visible catalog; optional historical claims and private lore are not selectable facts. This deliberately limits prose freedom. Native testing must still assess useful detail choice, repetition, engine-fact correctness and the reading experience. Empty selections are recorded separately from added detail. See [the complete design](AI_COMPOSITION.md).

The planner may receive one correction after a normally completed invalid response or a wholly uncommitted engine rejection. Exact original source clauses, facts, constraints and schema remain unchanged; the rejected response and public feedback are carried as data. A valid clarification, failed physical attempt, completed speech or partial prefix cannot be rerolled. A failed correction preserves an existing specific engine explanation. Consequential plans retain in-game confirmation.

An adjacent same-source crouch followed by conceal at explicitly named cover can reduce to the single authored conceal operation, which already crouches. Original plans and reduction mappings remain distinct. No lone crouch is upgraded, no intervening action is discarded, and no general rollback is introduced. Source completion counts fully completed original clauses. Explicit attached posture-preservation and no-posture restrictions are recognized after unfamiliar action wording; conceal's crouched effect is checked too. Ordinary earlier cancellation remains distinct from a whole-turn prohibition.

The integrated candidate passes **726 tests, zero failures**, including the production build, real host request boundary with model doubles, composition save/reload limits and interpreter orchestration. The [source verification](ai-evidence/v090-node-verification.json) and [complete log](ai-evidence/v090-node-verification.log) are preserved. The subsequently frozen source at `c0c57a6cb47e9b99d66f617686e8526b8c7ccd5a` passed the actual Windows gates and completed the [separate native comparison](ai-evidence/v090-pipeline-analysis.md). Its action/answer and repetition failures remain preserved; later fixes do not change that result.

## v0.8.2 continuation

The continuation addresses failures found across the action system: fixed methods and quantities that were hidden behind broad action names, opening that also traveled, whole-paragraph constraints applied to the wrong substep, discarded non-action answers, lost conversation topics, and inventory prerequisites represented only by old discovery flags.

Typed contracts now describe authored methods and their actual tools, quantities, costs and movement. Scope validation ties each step to the immediate source instruction. Valid nonexecuting answers save normally; interpreted speech retains its present audience as testimony. The action planner receives complete public operation meanings within an 8,000-character allowance, and the PC host requests 12,288 context tokens with the same explicit byte/output/template overflow guard. This does not change model weights or introduce a paid service.

Two more real-model review experiments remain unsuccessful:

- **Current structured-settings replay:** six historical drafts, one call each; all six were rejected, including both correct controls. Removing repetition penalties did not solve factual review.
- **Sentence/evidence candidate:** fourteen fixed cases, no retries, all normal completions. Only five reviews met the evidence contract. Two of six grounded controls were accepted; four were withheld. Three of eight faulty drafts received valid negative judgments; five were withheld because the review contract failed. No faulty draft was accepted, but material semantic label errors remain inside rejected responses. This candidate is experimental and is not wired into the game.

Evidence-format completion, sentence-level factual judgment, useful action completion and guarded fallback remain separate measurements. **The frozen v0.8.2 source at `0da6b086e0a0d33d31bd8a4a8bffeeb3c19c9efa` passes 440 Node tests with zero failures**, including the new methods, quantities, per-step source scope, persistent speech and inventory-atomicity regressions. Both the Node and mobile-browser jobs passed in [quality run 47](https://github.com/hdog960/The-unwritten-realms/actions/runs/48675983024). The browser job uses explicit model doubles; this is an application-contract pass, not a model-quality pass.

The subsequent actual browser/host/model evaluation declared ten scenarios and eighteen turns. It was **interrupted after six submitted stages, five completed stage records and ten native model calls**. Twelve stages were never attempted. No AI prose was published in the completed stages. Source hashes remained unchanged and no failed stage was rerolled in that run.

The partial run found separate defects: a physical lock test became observation; a two-crown offer became the three-crown payment operation and was blocked by the quantity guard; a correct brake-inspection plan was rejected because a preceding refusal was counted as an action; and deterministic target matching inspected a chain that the player explicitly left alone, repeating chain and peg information instead of answering about the club. That fixture had already inspected the chain during setup, so this turn does not establish a newly changed discovery flag. One question about the reliquary received a useful saved canonical answer. These findings do not establish general action quality.

The runner then returned HTTP 500 errors from its local `/tokenize` connection and browser control timed out. Memory pressure was observed, but no OOM-kill record was captured, so it is only a possible cause. This CPU workspace incident does not establish performance or failure on the user's Windows GPU. The original partial output, native errors, interruption receipt and frozen sources are preserved with [the inference evidence](ai-evidence/README.md). Any later recovery or revised-source evaluation must be labeled separately.

## v0.8.3 source protocol candidate

The next candidate replaces the PC planner's source interface with exact engine-owned clauses. Every clause receives a disposition and each executable step cites an immediate original source. Known positive commands, protected speech, explicit exclusions, methods, quantities and later revocations are checked separately. Gorren's club has its own owned-object identity; unexplained perception wording leaves the fast path before it can choose a familiar excluded noun. Valid deterministic clarifications now save the player's exact request and the actual explanation in bounded canonical dialogue. Present promises are explicitly nonexecuting open commitments. See [protocol v2 and its limits](ai-source-protocol-v2.md).

The production PC path requires v2 replies; frozen v1 replays retain their original compatibility context. Complete active/inactive schema variants and source coverage remain bounded: eight sources, four steps, an 8,192-character v2 schema, an 8,000-character prompt and 512 requested output tokens inside the host's unchanged 768-token maximum. Ordinary requests allocate 8,192 context tokens; larger complete packets can use 12,288. Overflow is explicit and no required facts are truncated. This allocation change has not established a cause or cure for the earlier native runner failure.

**The integrated v0.8.3 candidate passes 471 Node tests and the mobile Chromium production-build/PC-host test with explicit model doubles.** Both jobs passed in [quality run 49](https://github.com/hdog960/The-unwritten-realms/actions/runs/48682234884). Version, boot repair, AI Lab worker and offline-cache identifiers are synchronized. The browser gate covers the new source protocol, saved clarification, stale-v1 rejection and the earlier state/save/confirmation paths. These are application checks.

The independently frozen eight-case actual-model planner/engine evaluation completed against `b921e2dbc55c4dab71faf314cd0ca5c71fd700fa`, with two known regressions and six new phrasings. All eight native calls stopped normally, with unchanged sources and no retries, warmups or native errors. Two requests were fulfilled; one received a useful method-limit explanation; five remained unanswered. Wrong excluded objects were blocked and saved as clarification, while three inconsistent plans saved no exchange. A present promise exposed an engine error: the source classifier made `promise` unavailable by falsely constraining it to `question`. No commitment was admitted, so the later empty memory probe is not a forgetting failure. See the [independent analysis and complete evidence](ai-evidence/action-source-v2-analysis.2026-12-11.md). This was not a browser/narration evaluation or completion of the interrupted eighteen-stage run.

A separate known-regression narration diagnostic compared source-ID evidence with thinking off/on using four cases per mode, once each. Thinking off produced four valid contracts: one correct acceptance, one correct rejection, one false acceptance and one false rejection. Thinking on produced a separate reasoning field in all four cases but reached the 1,536-token output cap with an empty final answer each time. Those four responses have no evaluable final semantic verdict. All eight transports completed with no retries and unchanged frozen sources. The [raw evidence and analysis](ai-evidence/grounding-ids-thinking-analysis.2026-12-11.md) are preserved; this candidate remains unwired and unqualified. A real source ID does not establish that its evidence supports the claim.

A subsequent single known-case attempt increased the thinking output/context budgets to 4,096/12,288. It failed at transport after roughly 301 seconds with no final response captured, despite a declared ten-minute abort deadline. Its underlying fetch error cause was not captured; a client/header timeout remains a possibility, not an established diagnosis. The [incomplete attempt and frozen request](ai-evidence/grounding-budget4096-analysis.2026-12-11.md) remain preserved without a semantic score or retry.

Mixed report/promise and physical-action turns currently ask for separate requests; unfamiliar language remains a model-quality risk. Clarification history uses the existing rolling display/history bound, while commitments remain in durable event memory. The full campaign and target-hardware qualification remain incomplete.

## v0.8.4 integrated application candidate

The next repair replaces inherited keyword guesses with narrow, quote-aware source forms, preserves present promises with embedded question words, and routes recall through durable memory. The complete input is checked before legacy speech handling so a leading report, promise or question cannot silently swallow a later instruction. Entry, planned execution and the UI now agree on the existing requirement to separate mixed speech/question and physical actions. Known source families, excluded targets, nonexecuting modes and step bounds constrain generation itself; the exact current request follows its contextual facts and history.

**The integrated candidate passes 505 Node tests and the mobile Chromium production-build/PC-host test with explicit model doubles.** The browser test now directly submits mixed promise/action and question/action messages and verifies saved clarification, unchanged physical state and memory, no partial speech, and no extra model calls. These application passes do not certify the AI.

A separate packaging audit found that the earlier text-only Qwen import used native Chat/Jinja rather than the official package's explicit renderer/parser path. A verified official-config text-only derivative preserved the official weight, config, template, parameter and license bytes. Actual rendered prompts were byte-identical for the checked request. Two frozen known requests still remained unfulfilled under the official configuration: one selected the excluded chain; the other unnecessarily clarified instead of inspecting the carried blade. [All configuration, render-only and generation evidence is preserved](ai-evidence/qwen35-official-config-analysis.2026-12-11.md). This does not prove a prompt-format fault or change the old scores.

The explicit development package `gemma4:12b-official-text` has been downloaded and registered with verified official language/template/parameter/license layers, omitting the image projector and draft. Its effective renderer follows the pinned runtime's official 12B resolution; draft generation is explicitly disabled in requests. [Registration evidence](ai-evidence/gemma12b-registration-analysis.2026-12-11.md) establishes provenance only. At this source checkpoint it has not generated a game answer, and neither model quality nor actual memory use is qualified. The application default remains unchanged. Browser and host share an exact allowlist so a candidate cannot be mislabeled as another model.

Both application jobs passed on the exact `09d3f6142fb44649f876719f3645bcb72083e0be` source in [quality run 50](https://github.com/hdog960/The-unwritten-realms/actions/runs/48688485915). The frozen cohort contains ten new player requests and two known regressions. Qwen attempted and completed all twelve. Gemma attempted the first request, completed none, and left eleven unattempted. The separate prose/review cohort is frozen but has not run.

### Actual v0.8.4 planner results

The first **Gemma 12B** call failed during initial CPU model/context loading after 19.182 seconds: the native runtime returned HTTP 500, `llama-server process has terminated: signal: killed`, and the bridge returned HTTP 502. There was no model answer or game effect; eleven requests remain unattempted. The log records approximately 7,024 MiB of model buffers on a 9.7 GiB CPU environment before context allocation failed. An OOM kill is plausible but unconfirmed because kernel/cgroup evidence is unavailable. This does not measure the user's Windows GPU or the model's semantic ability. The [failed attempt, exact source and resource evidence](ai-evidence/gemma12b-v084.2026-12-11.analysis.md) are preserved without retry.

The separate **official-config Qwen 9B** run completed all twelve requests once, with twelve normal native stops, twelve strict parses and twelve valid saved exchanges. Independent review found three clean interpretations, one useful result with an omitted but information-equivalent observation, one partial result with an extra rest action, one wrong-method substitution, and six needless clarifications. The hide → save/reload → contextual look sequence worked. Inspecting carried rations, reading a chart after canceling a different action, and a naturally phrased promise still failed. The [full review](ai-evidence/qwen9b-official-v084.2026-12-11.analysis.md) distinguishes model selection, useful canonical answers, effects and persistence; these are not an end-to-end pass rate.

That cohort deliberately forced the planner. Independent probes of the real app's dispatch show that the toll question and the explicit `I promise` regression already bypass the planner and receive correct engine results. The other ten inputs request planning. Four physical proposals would also require the player's confirmation before the app commits them. Clone effects in this component evaluation are not evidence of that confirmation, browser behavior, narration quality or a target-device playtest.

Thirteen separately labeled deterministic counterfactual plans establish that useful answers were available to the model for all six clarifications. They also expose two engine limitations. A present instruction to stay in the room has no faithful successful representation alongside opening the hatch: treating it as a statement, cancellation or missing action is rejected, while relabeling it conditional changes its meaning. Prying chain links has no authored operation, and the method guard admitted a wrong shooting substitute before the missing-bow prerequisite stopped its effects. These limitations require changes to request representation and adjudication, not additional synonyms for the original peek report. The [counterfactual and dispatch diagnostics](ai-evidence/qwen9b-official-v084.2026-12-11.counterfactuals.json) made no model calls and do not replace the actual outputs.

A final one-call native diagnostic changed only thinking from false to true and the F02 output budget from 512 to 1,024 tokens. It returned HTTP 200 after 189.430 seconds, exhausted that budget, and produced no final content. No plan was applied. The [complete response and frozen configuration](ai-evidence/qwen-v084-f02-thinking-analysis.2026-12-11.md) are preserved. This is not an unchanged production-host pass: the host's output ceiling remains 768 tokens. No broader model-quality claim follows from the reasoning text.

A separate one-call [Gemma memory-profile diagnostic](ai-evidence/gemma12b-v084-memory-profile-analysis.2026-12-11.md) retained the original first request and 8K context, added batch/microbatch 128, and enabled Flash Attention with Q8 KV storage in its owned runtime. Logs verify both completed cache allocations totaling 280.5 MiB and successful model/context startup. The call then failed with HTTP 500, `unexpected EOF`, after 72.004 seconds; the last progress record was 803 of 931 prompt tokens. There was still no generated answer or engine application. The cause remains unconfirmed. Lower memory settings passed the earlier loading failure point but did not complete inference, and Q8 is a numerical precision change requiring its own quality evaluation. No further model trial is represented as successful, and these CPU results do not qualify the Windows GPU.

Promotion remains on hold until actual interpretation, useful adjudication and factual narration meet the gameplay requirements. All source and evaluation hashes remained unchanged during the recorded calls; no failed answer was rerolled or replaced.

## v0.8.5 contextual-reference candidate

The new shared resolver separates people, objects, plural groups and places using authored public identity and actual canonical attention. Both ordinary deterministic actions and model-supplied plans use the same reference rules against each step's original wording and the state after prior steps. Harmless observations can correct a uniquely resolved target; consequential mismatches are stopped. Leading modifiers, explicit nouns, possessives, instruments and unavailable objects retain their distinct roles.

An optional validated ordered reference trail preserves repeated attention and destination observations within a travel turn. Save/reload does not invent chronology for legacy unordered entity sets. Repeated single-target inspections do not add extra reference-only events. Independent review identified and corrected modifier attachment and compound/travel history defects, with 33 dedicated regression cases. These changes add no new physical capabilities and do not solve mixed dialogue/action representation, present constraints, arbitrary methods or narration reliability.

The integrated candidate passes **538 Node tests with zero failures**, the static build, and the mobile Chromium production-build/PC-host check with explicit model doubles. The independent reference review passes twenty bounded checks. The release, boot repair, worker URLs and offline cache identify v0.8.5 consistently. [The reviewed source receipt and independent evidence](ai-evidence/README.md#v085-engine-reference-review) are preserved. No native-model result from v0.8.4 is relabeled as a v0.8.5 pass. The public release remains on hold.

## v0.8.6 ordered-turn continuation

The recovered unfinished compositor is now integrated with source restrictions and durable speech. A turn can contain questions, reports, open promises and up to four physical operations in exact original order. It resolves every clause against the actual intermediate state, stores one history pair and at most one aggregate event, and records each delivered speech act with its exact source range, recipient and scene. Questions see the state at their own point in the turn. Failed attempts or undelivered addressed speech stop later clauses while accurately preserving completed earlier parts.

Engine-recognized present restrictions can preserve location, cover, posture or minimum crowns; cap gross spending; and prohibit touching or interacting with a named object. Observation remains compatible with leaving an object untouched. Ordinary cancellations retain their order, while explicit whole-turn prohibitions apply across the request. Quoted and promised future contents cannot author current constraints. An explicit recipient is separated from characters mentioned in the topic, and promise recall filters by the actual recorded audience.

The two real MSI v0.8.5 baselines completed all twelve native requests per model. Qwen 9B and Gemma 12B ran with their final reported model allocations wholly in VRAM. The [independent review](ai-evidence/msi-v085-gpu-analysis.2026-12-11.md) preserves every output, the original source, semantic findings, GPU measurements and deterministic replays. Those known-cohort results are not a v0.8.6 or narration qualification.

That review found five Gemma outputs accepted by the requested JSON schema but rejected by strict source/mode checks. The new schema prevents those observed contradictions using complete coherent single-source nonexecuting variants, clarification for unperformed explicit commands, and tighter source/step counts. No parser rejection is relaxed and no response is silently relabeled. Larger unfamiliar multi-source combinations still need the authoritative cross-field parser; the compact schema does not claim complete semantic consistency.

The first frozen v0.8.6 candidate at `9df749fa8f7201d7b095423fc5313cb3d0d7db54` passed **616 Node tests with zero failures**, the static build, and the mobile Chromium production-build/PC-host test with explicit model doubles. Browser coverage includes mixed speech/question/inspection, complete promise/payment/travel confirmation, cancellation preserving the exact save, single-turn persistence and existing offline/recovery behavior. The pre-inference logs and file hashes are preserved with the continuation.

Both models then completed the same independently prepared ten-request cohort on the MSI GPU, using actual production dispatch: nine native planner requests and one deterministic request per model. The Mara promise/inspection/history-erased recall sequence, untouched lantern/chart sequence, location-preserving hatch opening and absent-listener stop worked in both runs. Both models produced inconsistent plans for a colloquial Gorren promise; strict parsing correctly prevented all effects. Both supplied the correct question/eat/question plan for a balance-and-rations request, but the engine answered the money questions with a scene description. This is an answer-selection defect, not a failure to store the balance. Sensory depth also differed, with some ambiguity in the requested wording. No native request failed or reached the output cap. All raw results and **324 exact frozen-source replay checks** are preserved in [the original comparison and evidence](ai-evidence/msi-v086-gpu-originals.2026-12-11.analysis.md). Later repairs do not replace these original failures.

These component trials used synthetic sandbox confirmation for two consequential requests per model. They did not run narration or a physical phone. No model was qualified and no overall semantic success percentage was assigned. Production remains held for the established action, narration and physical-device gates. The default model and live game have not been changed by diagnostic trials.

### Repairs after the frozen comparison

The shared source classifier and recipient binder now recognize bounded present word-giving forms, including “I give you my word,” named recipients, and “You have my word.” Past, quoted, negated and deferred declarations remain distinct; promised future actions cannot become an immediate story, payment or journey. Current-player money questions now read the canonical balance at their exact point in the turn, including before/after payment and after save/reload. Monetary questions about another person or an earlier balance no longer fall into the inventory keyword shortcut. These are bounded language repairs, not general natural-language qualification.

The repaired application passes **628 Node tests with zero failures**, the static production build, and the mobile Chromium production-build/PC-host smoke test with explicit model doubles. The [separate repaired-source verification receipt](ai-evidence/v086-repaired-application-checks.2026-12-11.json) preserves the logs and exact application/test hashes. Reusing the reviewed ten-request cohort on this source is a known-regression comparison, not another fresh holdout.

The subsequent [known-regression comparison](ai-evidence/msi-v086-gpu-followup.2026-12-11.analysis.md) is frozen at `7ec9269792f0d0759857cf15d3cda8c77a8920b2`. Both models correctly answer the money questions and record/recall the Gorren pledge. The full Gorren request still fails: Qwen adds a three-crown payment despite “keeping my money,” and Gemma talks to Gorren instead of inspecting his club. Synthetic confirmation exposes the actual incorrect payment and changed passage state; no live player approved or spent it. All eighteen native calls stop normally, and all nine plans per model strictly parse. **329 frozen-source replay comparisons** reproduce these results, including the failure. Parsing and replay counts are not semantic scores.

### Final retention-guard repair

The application now enforces complete and attached keep/keeping/retain/retaining money restrictions, including modifiers following unfamiliar action wording. The rule is zero gross spending, so earlier income cannot disguise a later forbidden cost. Quoted, reported, promised, deferred and questioned retention does not become a live restriction. Existing source-local, preceding-action and explicit whole-turn scope remain intact.

The exact recorded Qwen plan is now rejected before any promise, observation or payment, under both preview and synthetic confirmed execution. A separate hand-supplied plan containing only the intended promise and observation still executes and survives save/reload. The [final exact-output replay](ai-evidence/v086-final-retention-replay.2026-12-11.json) preserves this distinction. **No additional native inference was performed after this guard repair.** The original and followup model failures remain unchanged; neither model is qualified.

The final application passes **635 Node tests with zero failures**, the static build, and the mobile Chromium production-build/PC-host smoke test with explicit model doubles. The [final verification receipt](ai-evidence/v086-final-application-checks.2026-12-11.json) records exact runtime/test hashes and separate replay evidence. Further inference must use a separately declared evaluation; these checks do not close the model-semantic, narration or physical-iPhone release gates.

## v0.8.7 planning and narration continuation

The decoder now receives the engine's recognized source-scoped restrictions before generation. A shared pure derivation uses the original clauses, public entities and authored operation contracts to remove only provably conflicting candidate pairs. Money retention can therefore exclude an unwanted payment at generation as well as block it at execution. Contact, location, cover, posture and explicit refusal rules retain their existing scope. Possible earlier income, unavailable starting equipment, unresolved destination anchors and uncertain earlier clauses are not silently treated as impossible future actions.

The planner now explains observation, listening, peeking, reading, posture and ordinary travel alongside the authored physical methods. Its required facts, source ranges and existing 8,000-character prompt ceiling remain intact. No opaque context identity or new transport packet is needed; JSON and structured-clone copies remain usable. Capability-only schema callers retain compatibility when an optional entity catalog is absent. This improves the generation interface without expanding the authored action catalog or claiming arbitrary language understanding.

The writer now starts from the complete confirmed result, preserves the order of combined answers and actions, and distinguishes completed prefixes from failed attempts and unperformed later clauses. Current facts, historical events, reported speech and open promises have explicit separate meanings. Supported detail remains welcome; minimum word quotas and invitations to invent NPC dialogue are removed. The reviewer distinguishes a fact-free question from a question containing a factual premise, and historical chronology from a new current event.

Gameplay checks native completion before publishing a draft or accepting its review. A token-limited response cannot become complete merely because it contains an earlier finished sentence. Duplicate review keys cannot overwrite a rejection, and review issue quotations must occur in the actual bound draft. These are transport and evidence-contract checks, not semantic certification; the same model can still misunderstand a fact or reject a correct draft.

The integrated candidate passes **655 Node tests with zero failures**, including the static build. Independent comparison found no removed candidate pair among 5,073 plans permitted by the existing source and compiled-constraint checks, across 88 sampled contexts. A further 240 before/after prompt/schema comparisons found no new budget failure. These bounded checks establish compatibility and filtering behavior, not model understanding.

The separately frozen full browser/host/planner/narration/review evaluation completed on the MSI against commit `1d8a64f4f24a470e467c13d6e4f988d2a23810c4`, source SHA256 `69d75890f6f8d85c5c248c1b4145af4c86eb9d2ff759cb2c1f7d1240b04bf1c7`. Each model attempted twelve fresh-phrasing turns, two known regressions and four review controls, once each. Qwen made 39 native generations; Gemma made 37. Neither had a native transport error. Both sources remained unchanged. The production browser application gate also passed on actual Windows Edge with explicit model doubles, distinct from these real inference runs.

Both reviewers matched the four declared control verdicts, but both accepted material errors in gameplay. The shared source rules disallowed complete cover placement, and protected recall/report handling swallowed later instructions. Qwen also substituted observation for an unsupported opening method, added an unrequested self-observation, and published an illuminated lantern that the actual current catalog marked unlit. Gemma produced substantially less bloated prose, but accepted narration of inspections the engine never performed. Seven Qwen turns and one Gemma turn used canonical fallback; fallback is not successful generated narration. The original source, raw outputs, saved predecessor states, reviews and cleanup receipts remain preserved. Neither model is qualified by these results.

## v0.8.8 integrated repair candidate

This continuation repairs the concrete shared failures identified by the complete v0.8.7 run. The source pass uses public cover identity and distinguishes independent commands after protected speech or recall while retaining the scope of quotations, promises and conditional actions. Current position answers preserve saved posture and cover without inventing whether an observer noticed the player. Durable recall returns the exact pledge or recorded statement, scoped to its recipient, and continues to distinguish a claimed payment from a real transaction.

The PC narration packet now draws from the complete current public entity catalog. The request is separate from the confirmed result and current facts; historical records cannot silently authorize new actions. Redundant static arrival prose no longer supplies a competing current state. Required facts and complete results remain bounded without silent truncation. The factual reviewer remains advisory and requires fresh native evaluation after this interface change.

Bell sound now has an explicit persisted state. Taking the charm, praying at the altar, sealing the beacon and restoring it preserve their authored silence through travel and reload; claiming the beacon explicitly starts the bell again, matching that ending. Existing canonical consequences can establish the bell's state in an older save; missing history otherwise remains unknown. A generated description never supplies this state.

The integrated application passes **683 Node tests with zero failures**, with source and test bytes verified unchanged during the final run. This covers the new source boundaries, exact recall, complete current public facts, narration/review packet limits, save migration and all three bell endings. The actual Windows preparation/build/browser gate passed at `5a9f61be661f4781392e94990e019c2bc5cfb925`; both GitHub quality jobs also passed in [the exact-source quality run](https://github.com/hdog960/The-unwritten-realms/actions/runs/48816979401). The preceding obsolete-version assertion failure remains preserved; its correction changed only the browser test, not application runtime bytes.

### Actual v0.8.8 comparison

Both models completed all fourteen known-regression turns, six independently frozen fresh turns and eight fixed reviewer controls once. Qwen made 56 native generations and Gemma 58. All 114 stopped normally, with no native, browser or turn errors and unchanged frozen source. The 910 independent provenance assertions and 40 exact canonical/save replays passed; these are integrity checks, not new gameplay successes. The [independent comparison and raw evidence](ai-evidence/README.md#v088-complete-msi-pipeline-comparison) preserve every source, request, predecessor and response.

The original cover sequence, exact pledge recall, reported-payment distinction and later independent inspections now produce more complete canonical outcomes. Fresh requests still expose extra observations, a nested-quote boundary failure and a missing canonical pack answer. Qwen's incomplete fresh cover attempt remains its actual predecessor for the followup; it was not replaced with a successful save.

The narration results also prevent qualification. Qwen publishes one of sixteen gameplay drafts; fifteen fall back, comprising twelve valid reviewer rejections and three invalid exact-quote contracts. Its reviewer matches six of eight declared control labels but falsely objects to two explicitly supported controls. Gemma publishes none of seventeen drafts: every gameplay review returns a valid `uncertain`, including several correct, useful answers. It rejects all four false controls but abstains on all four supported controls. Those abstentions are not proof that the withheld drafts are false. Neither passing transport nor withholding almost every draft delivers the requested useful AI narration.

Production promotion and physical-iPhone qualification remain pending. Later repairs and inference diagnostics retain separate source/configuration identities and never rescore these original outputs.

## v0.8.9 integrated followup candidate

The followup addresses the newly demonstrated instruction and question boundaries. Current pack/bag questions return actual inventory in a combined recall turn, including an empty pack. The retained legacy inventory keyword shortcut has also been removed: questions about another person's backpack, a possible future item, or earlier contents do not silently become current-player inventory answers. Missing historical or other-owner knowledge remains unknown.

Nested closing quotation marks no longer swallow an independent following command. Bounded discourse prefixes feed both action-family and exclusion handling, closing the demonstrated untouched-lantern constraint bypass. Cover/posture requirements reach generation without assigning an arbitrary action count to unfamiliar compounds. A separate earlier conceal source can establish the actual cover used by a later preserved observation; missing cover, an intervening stand, whole-turn requirements and the same-source preparatory crouch limitation remain guarded.

Identical planner restrictions share all affected source IDs without changing per-source schema filtering or ordinary versus whole-turn scope. The concrete packet regression went from 8,853 characters to 7,995, within the unchanged 8,000 limit, with complete text, rules and public facts. The integrated candidate passes **695 Node tests with zero failures**; final source and test bytes remained unchanged during the run and through peer review. The [verification receipt](ai-evidence/v089-node-verification.json), [log](ai-evidence/v089-node-verification.log) and [deterministic replay of old proposals](ai-evidence/v089-old-plan-replay.json) are preserved. No new native action-selection result is claimed for these source changes.

The frozen candidate at `b0c83c10100f8a8fa51aff46fb63cd27b339cd70` also passed all three actual Windows application gates: API preparation, production build and mobile-sized Edge browser smoke. All 35 source files and 19 reused evaluation files matched their before/after hashes. The browser checked story, saved hide/peek context, save-failure rollback, offline behavior, startup, PC planning and confirmation, invalid-plan rejection, AI Lab/export and crash recovery. Its model computation uses explicit doubles; it made zero native inference calls. These application checks do not qualify model judgment or physical Safari. The [original gate and complete archive](ai-evidence/README.md#v089-application-checkpoint) are preserved.

A separate, predeclared reviewer component diagnostic used Gemma with thinking enabled, 4,096 output tokens and 12,288 context tokens. It planned eight exposed controls plus six independently frozen controls, balanced between supported and incorrect passages. **Five known cases were attempted and four responses captured before the declared 120-second client deadline stopped the fifth request.** The first response exhausted 4,096 output tokens without a final verdict; the next three produced correct, valid judgments. Nine controls, including all six fresh cases, remain unattempted. The two error records refer to the same fifth-request timeout, not two failed requests.

Those three normal-stop reviews took 55.606–84.251 seconds each. Actual reasoning fields were captured, but the experiment changes three inference settings together and uses the direct local API; it cannot isolate thinking alone or qualify the production bridge. Its partial improvement on one positive control does not solve calibration, completion or practical latency. The [independent diagnostic assessment and complete archive](ai-evidence/README.md#gemma-thinking-review-component-diagnostic) are preserved separately. No model default or production inference setting was changed, and the owned model cache was unloaded after the attempt.

## Evidence and its limits

The earlier v0.8 checkpoint passed 206 Node tests. The published v0.8.1 development checkpoint passed **358 Node tests with zero failures**, including the expanded natural-action, schema, persistence and host checks. The static asset build is included in that test command. The browser test runs separately in the PR quality workflow; see [PR #11](https://github.com/hdog960/The-unwritten-realms/pull/11) for the current head and run result. The Node result alone does not establish a browser pass.

The browser test uses real application and HTTP-host code but explicit doubles for model computation. Its coverage includes pairing, saved state, the two-call drafting/review path, rejected and incomplete review behavior, proposal confirmation, offline behavior and lab export. A pass establishes those application contracts; it does not establish model intelligence or physical iPhone compatibility.

Real CPU experiments covered five full 12-case model configurations, a selected six-case 9B comparison, seven actual Ollama integration requests, and six completed factual-review replays. An interrupted review request was preserved and recovered transparently; it was not a quality-driven reroll. Full raw outputs, model hashes, runtime versions, settings, source hashes and review notes are in [the inference evidence](ai-evidence/README.md).

The actual Ollama integration demonstrated a correct chain explanation, recall of an open map-return promise after save/reload with display history removed, and the corrected `inspect` / `chain` interpretation. The arrival paragraphs still invented physical details. In the six replay cases, the reviewer withheld all four bad drafts and both correct drafts. Rejecting everything does not solve narration quality.

### Action-planner evidence

Two additional experiments used the actual PC bridge and the same cached local 9B model. Each run used frozen source files and retained every response. The follow-up changed schema construction, structured sampling and general reference-priority instructions; it cannot isolate the benefit of one change.

| Experiment | Requests | Successful transport | Strict plans | Predeclared checks passed | Independent response assessment |
| --- | ---: | ---: | ---: | ---: | --- |
| Initial planner baseline | 16 | 15 | 12 | 9 | 8 correct, 1 useful equivalent, 7 failed |
| Follow-up: new phrases | 8 | 8 | 8 | 7 | 6 useful/correct, 2 failed |
| Follow-up: baseline regressions | 2 | 2 | 2 | 1 | 1 correct, 1 failed |

The follow-up's new phrases and repeated baseline cases remain separate. Strict-plan success is not an action-quality score. The baseline chose the forest for a request to approach the stone crossing, produced invalid plans that the parser blocked, and had one native Ollama `unexpected EOF` with no model answer. The follow-up returned valid plans throughout, but an unsupported request to conjure a key became concealment followed by forcing the hatch. The frozen evaluator applied that wrong substitute, losing 3 HP and entering the vault. The original peek also still selected generic surroundings instead of the recorded sound. A correctly classified beacon question did not receive a useful answer from that frozen engine.

The later [engine replay](ai-evidence/action-plan-engine-replay.md) applies four preserved outputs against the revised engine: follow-up P01, F06 and F07, plus baseline P03. It resolves the saved sound focus, blocks the unsupported substitution with the entire state unchanged, answers the irreversible beacon choice, and explains cover exposure without inventing detection. **No new model inference occurred, and none of the original scores or raw results were changed.** These safeguards improve the game around an imperfect model; they do not qualify the model or narration.

The [baseline raw report](ai-evidence/qwen35-9b-action-plans.2026-12-10.json), [follow-up raw report](ai-evidence/qwen35-9b-action-plans.followup.2026-12-10.json), [baseline independent review](ai-evidence/action-plan-semantic-review.md) and [follow-up independent review](ai-evidence/action-plan-semantic-review-followup.md) retain the separate findings. Exact evaluated source files are preserved in the [baseline source archive](ai-evidence/action-plan-source-baseline.zip) and [follow-up source archive](ai-evidence/action-plan-source-followup.zip). Reproduction instructions and runtime logs are indexed in [the inference evidence](ai-evidence/README.md).

## Supplied hardware

The supplied laptop has Windows 11 Pro, an i7-11800H, 16 GB of system RAM and an RTX 3080 Laptop GPU with approximately 16 GB of dedicated VRAM. The real MSI baselines completed with final runtime allocations of 5,862,210,928 bytes for Qwen 9B and 8,309,398,568 bytes for Gemma 12B, each reported entirely in VRAM. The host uses 8,192 context tokens for ordinary complete packets or 12,288 when its conservative bound requires more space. Median native times in those twelve-call runs were 1.989 seconds and 2.544 seconds respectively; calls with runtime loading/setup took longer. These small diagnostic runs do not measure sustained thermal or phone behavior. The separate shared graphics-memory figure is system RAM, not additional dedicated VRAM.

The user supplied screenshots showing a successful model download, a running Windows host and subsequent phone gameplay in the PC build. That is real setup evidence and exposed the hide/peek action failure addressed in v0.8.1. The later MSI baseline measures GPU allocation and Windows speed; sustained Safari stability and thermal behavior remain unmeasured. See [PC setup and hardware verification](../pc-host/README.md). CPU timings from the separate workspace must not be presented as laptop performance.

## Next development and acceptance work

1. **Address the recorded v0.9.5 language gaps and qualify useful answers.** Continue general visual-purpose interpretation, elaboration handling, restriction references and attention/body versus possession references. Preserve S02, S04, S05 and the separate gaze-reference defect. Do not reroll unchanged known cohorts or silently rescore earlier results. Test unfamiliar descriptions, references and unsupported methods without substituting a different available action. Verify that questions receive grounded answers as well as a nonexecuting classification. The latest engine replays close demonstrated application defects; additional independent cases must establish whether those protections generalize. Validated PC actions proceed from one submission; do not restore the superseded blanket confirmation gate. Preserve every failed output and distinguish model accuracy from deterministic resolution, guarded execution and answer usefulness.
2. **Fix factual realization.** Preserve the failed arrival paragraphs and correct positive controls. Evaluate a grounded composition strategy that makes causal relationships and current states explicit. A reviewer must both reject material falsehoods and allow supported answers. Do not declare success by filtering every draft or rerunning the same prompt until it passes.
3. **Qualify the whole pipeline on independent cases.** Cover new phrasings, different scenes, changed ownership, absent or dead actors, secret boundaries, multiple obligations, unsupported creative plans, and follow-up questions. Keep code correctness, raw model quality, guarded output and usefulness as separate results.
4. **Qualify sustained PC and phone play.** Local MSI installation, native GPU use and Windows application checks are established. Run consecutive turns, interrupted generation, reconnect, save/reload, memory recall and a changed-scene return from physical Safari. Record real response times and failures; Windows browser dimensions do not substitute for iPhone execution.
5. **Promote only after the quality gate passes.** Complete the final commit's browser checks and establish semantic fidelity, factual correctness, useful narration and target-device stability. Merge and deploy that tested commit only when those conditions are met. The user's existing authorization covers promotion once those conditions are met.

The full World Bible, advanced combat/skills, branching campaign and visual exploration map remain later implementation work. The current nine-location proving ground is the place to establish a reliable DM before expanding content.
