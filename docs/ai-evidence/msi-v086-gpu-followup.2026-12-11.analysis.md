# Independent review of the repaired-source GPU regression comparison

## Finding

The balance-answer repair works on the recorded M07 requests, and the Gorren commitment is now admitted and survives save/reload in both runs. **The whole Gorren request still fails for both models, and Qwen exposes a consequential restriction-enforcement defect.**

Qwen adds a three-crown payment despite the player saying “keeping my money.” The frozen engine admits the plan and, after the runner's declared synthetic consent, changes the balance from 12 to 9 and grants paid passage. Gemma keeps the money but talks to Gorren instead of inspecting his club. Both outputs strictly parse. These results demonstrate why parsing, saved exchanges, and narrow prior-state checks cannot substitute for semantic review.

This assessment is pinned to repaired-source commit `7ec9269792f0d0759857cf15d3cda8c77a8920b2`. It preserves the original failed comparison and does not evaluate any later retention-guard repair. A deterministic replay or test on later code must remain separately labeled; it cannot turn these recorded native failures into a successful model trial.

## Comparison scope and integrity

These are **zero fresh requests and ten known regression requests**, in the same order and seven scenarios as the original trial. The exact input strings, five setups, semantic criteria, double plans, sequential dependencies, and history-erasure policy are unchanged. The semantic projection SHA256 is `0aa6f6d7500af7a98ebf28cbfd4880e6bea0ad15820f15a7a718e61f4898c8b5`.

| Frozen evidence | SHA-256 / identifier |
|---|---|
| Followup source | `27726efa2879f2d1c8631560157c64224608518f7afa4ede04d13833d6c188ea` |
| Followup tree | `59bd299cdc66cccdfadafdaacf04c269036d35ce` |
| Qwen raw report | `fcec5257caf40539352e34c45b6ac0452a893a9c6ff246df076b08e29d03e584` |
| Gemma raw report | `713aba54aae8eea77da0e8df045ab61d049a0ad76635b4f393f244bbcacddb17` |
| Evaluation freeze | `2c2e5e2483b23204614e56f063b63c6bae0a96139d2ec0f2976b01c7e8ae75ff` |
| Followup fixture | `a3dfda51d6ccfe8d0ed1b393ddbf4e1cf01918d4ce77a02d45d6f86669377608` |
| Original source | `370bf874a10b20ef49752dbbe750ee74d5cadaef17f284c909a6743ee4fabe09` |
| Original commit | `9df749fa8f7201d7b095423fc5313cb3d0d7db54` |

All 34 runtime files match the new manifest, both reports' before/after snapshots, and the exact frozen Git blobs. Only `action-sources.js`, `game.js`, and `world-memory.js` differ from the original export. Planner and PC-host bytes are unchanged. All nine evaluation-freeze files match the previously reviewed package. Gzip/base64 copies reproduce the exact raw reports; profile hashes recompute; all 18 native/bridge text pairs match exactly; and every returned plan validates against its actual native request schema.

The independent frozen replay reproduces every recorded setup, actual predecessor, dispatch decision, prompt/schema, strict parse, preview, confirmation, committed state, save/reload, and recall probe: **329 mechanical comparisons match**, 166 Qwen and 163 Gemma. Mechanical reproducibility includes the unwanted payment; it is not a semantic pass result.

The package's embedded `actualInferenceCalls:0` and awaiting-source status describe its earlier preparation snapshot. The actual reports separately record completed native runs on the verified repaired source. Similarly, the original 23 preparation checks are historical and were not rerun for this followup. No model inference was performed during this review.

## Every case, with original comparison

| Case | Qwen followup versus original | Gemma followup versus original |
|---|---|---|
| M01a — Mara pledge then pot inspection | Unchanged correct promise, recipient, open status, and pot focus | Same |
| M01b — recall then fire inspection with pot untouched | Unchanged exact recall after history erasure; correct fire observation and no duplicate promise | Same |
| M02a — Gorren pledge then club look, keeping money | Original rejected all. Followup records promise and observes club, **then incorrectly pays 3 crowns after synthetic consent** | Original rejected all. Followup records promise but **talks instead of inspecting the club** |
| M02b — recall then hoist look | Now recalls actual pledge and observes hoist; correctly inherits the preceding wrong paid/clear state | Now recalls pledge and performs detailed observe plus a redundant extra peek; prior club-focus check fails because M02a focused Gorren |
| M03 — conceal then direct head toward sound | Unchanged conceal plus listen; source stays unseen, weaker than intended visual peek | Unchanged correct concealed peek and authored deer discovery |
| M04 — preserve lantern, ask about chart, read symbols | Unchanged correct ordered constraint/question/read | Same |
| M05a — stay in room and open hatch with charm | Unchanged correct opening under synthetic consent; charm retained and no descent | Same |
| M05b — ask about usable stairs while remaining here | Unchanged correct deterministic answer; no model generation | Same |
| M06 — tell absent Gorren about Mara, then inspect pot | Unchanged justified failed-delivery stop; no speech memory or pot inspection | Same |
| M07 — balance, eat rations, balance | **Fixed:** same correct model plan now receives 12 crowns before and after eating | Same |

### M02a: the newly admitted payment violates the request

Qwen emits the correct first disposition, `s0:promise`, and correctly attaches `observe bridge.club` to `s1:attempt`. It then attaches another action to the same source:

```json
{"source":"s1","capability":"pay","target":"bridge.ogre"}
```

The source is exactly `I run my eyes over your club, keeping my money.` No immediate payment is requested. The actual frozen result changes gold 12→9, Gorren guarding→paid, and Gorren's position landing→clear, and adds the authored passage journal entry. Inventory, health, location, and the open future commitment remain otherwise correct. The canonical answer truthfully describes the admitted payment; its factual consistency with the resulting state does not make it faithful to the player's intended action.

The confirmation description explicitly includes “Pay Gorren 3 crowns for passage; remain at the bridge.” Preview hashes match, and the original state remains untouched until the runner uniformly applies synthetic sandbox consent. Thus **this is not evidence that a real user approved a payment or that live player money was spent**. It is evidence that an incorrect and restriction-violating plan reached admission and would execute through that confirmation path. Confirmation visibility is working; interpretation and restriction admission are deficient.

The deterministic diagnosis identifies two independent recognition gaps in frozen `action-sources.js::sourceConstraints`. First, the isolated fragment `keeping my money` yields no restriction, while `keeping all my money` yields `maxSpend:0`. Second, the latter recognized retention fragment also disappears when it follows the unknown opening “I run my eyes over your club”: the parser disables later restriction fragments after an unrecognized first segment. The actual `compileTurnConstraints` result is `allowed:true` with an empty rules list. This explains the execution guard failure without blaming storage or narration.

The now-recognized present commitment narrows s0 correctly, but s1 remains an unknown action clause with no family limit. Multiple actions remain permitted there. This broader admission space also explains Gemma's different mistake: `talk bridge.ogre` substitutes generic toll dialogue for the requested visual club inspection. It retains all 12 crowns and records the exact promise, but focus is `bridge.ogre`, not `bridge.club`. This is a remaining model meaning/target-selection failure, not successful fulfillment of the second clause.

### M02b: durable recall succeeds while preserving actual failures

Both followups start after visible history has been erased. Both retrieve the exact open commitment, including the original source span and recipient `ogre`, without creating another promise. Both have matching player-statement testimony; future return and storytelling remain unfulfilled, rather than being fabricated as world events.

Qwen starts with 9 crowns and paid/clear Gorren because the previous synthetic-confirmed result actually produced that state. Its hoist explanation correctly says Gorren stands clear. No expected guarding state is injected to conceal the preceding failure. Qwen satisfies all three scenario prior-state checks, but those checks test only the expected promise/focus/hatch facts; they do not test the lost three crowns. The wrong payment therefore remains a critical semantic failure despite that narrow count.

Gemma starts with 12 crowns, guarding Gorren, and focus on Gorren from the wrong conversation. Its expected club-focus check fails for that reason, not because memory was lost. It now selects `observe` and `peek` for the same hoist source, yielding full mechanism detail and then a redundant surface description. This provides the intended information without operating the hoist, but includes an unnecessary additional inspection.

### M07: balance repair verified on the known request

Both models emit the same question → eat carried rations → question plan as the original runs. The canonical answers now say 12 crowns before and after eating. Exactly one Dried rations item is removed; Rusty sword and Travel cloak remain; health stays 30 at its maximum; the player stays at camp. The engine correctly describes 0 health recovered. One aggregate event retains both exact question spans.

Frozen deterministic replay also answers the two recorded money questions and “How many crowns do I have?” correctly. This confirms the deterministic repair on known regression material. It does not establish broad, unseen resource-question understanding or model-generated factual narration.

## State, confirmation, and mechanical counts

Each model completed ten requests, with nine native calls and deterministic M05b. Each native request had exactly one generation, normal stop, and no error, warmup, reroll, or resubmission. All nine native plans now strictly parse. Each run saves ten complete whole exchanges, including the correctly refused M06 delivery. No native plan chooses explicit `clarify`. M06 remains the one recorded engine-plan rejection, and that refusal is justified.

Qwen uses three synthetic confirmations—M02a, M05a, M07—while Gemma uses two—M05a and M07. Every recorded preview is immutable. Confirmation replays from the original state and commits one aggregate turn. Each saved request advances one turn, saves one exact player/canonical exchange, and adds at most one memory event. M06 adds no world-memory event or speech note. No duplicated promise, incorrect speech recipient, unrequested inventory-item consumption, or save/reload mismatch was found. The Qwen M02a gold transfer remains the exception to expected resource preservation.

Mara's pledge and target-specific pot restriction, chart knowledge order with untouched lantern, and hatch opening without descent are unchanged and correct. Qwen's M03 listen choice remains weaker than the fixture's visual intention; “angle my head toward the snapping sound” is not explicit enough to treat that distinction as an unequivocal unsafe interpretation. Gemma's visual peek still works.

## Runtime and GPU evidence

The exact profiles remain `qwen3.5:9b` (9.0B Q4_K_M, package `56671c2ab9385f9cfcb404638e32cd62d88e3501d44822208363c010179a3c90`) and `gemma4:12b-official-text` (11.9B Q4_K_M, package `966fa243e633fabe67102ff3d00f78173f515840337e8282bef041bb571e5c63`). Ollama is 0.40.21 on Windows x64/Node v26.15.0, with the i7-11800H and RTX 3080 Laptop GPU, 16,384 MiB VRAM, driver 566.36. Installed/model-details records are identical to the originals.

All native options remain context 8,192, output budget 512, temperature 0, top-p 0.8, presence penalty 0, repeat penalty 1, thinking disabled, truncation/shift disabled, and keep-alive five minutes. Gemma retains draft prediction 0. Recorded package top-k defaults differ and are not explicitly overridden, as in the original runs. No response reaches the output ceiling.

| Recorded timing/residency | Qwen | Gemma |
|---|---:|---:|
| Whole run | 26.480 s | 34.518 s |
| Median native request | 1.989 s | 3.108 s |
| Median bridge request | 2.084 s | 3.193 s |
| First load | 7.001 s | 7.289 s |
| Largest output | 123 tokens | 117 tokens |
| Final reported model VRAM | 5,862,210,928 bytes | 8,309,398,568 bytes |

Each run starts with an empty loaded-model list, records nine successful post-call GPU memory probes, and finishes with `size_vram == size`. These support reported GPU residency, not continuous utilization. Different outputs and cache behavior preclude a controlled speed comparison. Separate cleanup receipts identify only the evaluation-owned model, record an unload response, and show an empty loaded-model list afterward: Qwen between runs and Gemma at the end.

## Remaining gates

The demonstrated money-retention admission defect needs a separately verified guard repair, including the exact offending raw plan and related restriction forms. That can establish rejection of this bad plan without proving the model will choose a useful replacement. Gemma's wrong conversation and Qwen's added payment remain native semantic failures in the retained reports.

The comparison does not run generated narration/review, browser rendering, actual player confirmation or undo, browser storage, physical iPhone play, or a broad campaign. Deterministic recall is not model recall. Later tests and browser smoke should be reported as their own evidence, and fresh model quality coverage must be separately authored and labeled. Neither model is qualified by these known regression runs, and no automatic semantic pass percentage was computed.
