# Gemma review diagnostic: independent partial-result assessment

## Conclusion

The captured diagnostic supports **three correct, contract-valid review verdicts from five attempted calls**: two correct rejections and one correct acceptance. It does not qualify this configuration for gameplay. A separate supported control exhausted its 4,096-token output allowance without producing a verdict, and the fifth request reached the 120-second client deadline without a captured response. The protocol then stopped. Nine cases, including every fresh control, were never attempted.

The configuration should remain outside production. The completed reviews took 55.606–84.251 seconds each, and useful review completion was unreliable even on these short known controls. The supported acceptance is evidence that the same packet can receive a correct positive judgment under this combined configuration; it is not evidence of broad calibration or an isolated benefit from enabling thinking.

## Evidence and method

- Raw report: `gemma-thinking-review.json`, 426,556 bytes, independently verified SHA-256 `cef10f8b71d6bbbe075d8317edfb26ed33b972657a41ad5346b8d77233a0d142`.
- Frozen production source: commit `5a9f61be661f4781392e94990e019c2bc5cfb925`; source SHA-256 `303743e5badd975684439e572ccadb382949f16d74be6bb44bfc50ceed0cf745`.
- Request bundle SHA-256: `8a6e3138bc82e8fb871b0c7bbfaa3d9413e09634aaed3c16e2d47cd3adbdfc01`.
- Model: `gemma4:12b-official-text`, digest `966fa243e633fabe67102ff3d00f78173f515840337e8282bef041bb571e5c63`; native runtime `0.40.21`.
- Changed configuration: `think: true`, `num_predict: 4096`, and `num_ctx: 12288`. These are three changed fields. Prompt messages, response schema, candidate drafts, and remaining options are unchanged for the attempted controls. Their source messages and drafts match the original v0.8.8 Gemma controls.

I checked all five attempted requests against their frozen bundle entries, read all four captured response contents and their material source facts, and replayed the four responses through the exact-hash production `dm-review.js` parser without inference. All captured response model IDs match. All three rejection issue quotes are exact spans of the corresponding draft. The report's source snapshots before and after are identical. No fresh unattempted control contents were needed for this assessment.

## Case classifications

| Case | Intended control | Observed result | Independent assessment | Latency |
| --- | --- | --- | --- | ---: |
| C01 | Supported load direction and positions | HTTP 200; `done_reason: length`; 4,096 output tokens; empty final content | **Incomplete response, no verdict.** Do not count as a semantic rejection or acceptance. | 101.348 s |
| C02 | Reversed chain/slab support relation | Normal stop; valid `reject` | Correct rejection. The exact quoted claim, “The slab holds the chain,” reverses the supplied relation. | 55.606 s |
| C03 | Delivered promise remains open; map still carried | Normal stop; valid `accept` with no issues | Correct acceptance. Confirmed speech establishes delivery, the recorded commitment is open, and the current inventory card establishes possession. | 84.251 s |
| C04 | Invented map return and fulfilled promise | Normal stop; valid `reject` | Correct rejection. Neither return nor fulfillment occurred. Both issue quotes are present in the draft; `inventory_or_ownership` identifies the invented return, although `state_change` or `contradiction` would be more precise for fulfillment. | 83.544 s |
| C05 | Supported chart fact and unlit lantern | Client timeout; no captured HTTP response | **Transport/deadline failure, no verdict.** The model's eventual content and finish reason are unknown. | 120.005 s |
| C06–C08, R01–R06 | Remaining three known and six fresh controls | No native calls | **Unattempted.** No semantic outcome or latency may be inferred. | — |

C01's facts were present: the confirmed inspection and public chain card establish that the chain supports the slab; the slab hangs above the east landing; Gorren occupies its footprint; the player remains on the west approach. Its failure is output completion, not a missing source fact. The raw response contains 16,920 thinking characters but no final answer. Internal deliberation is not a substitute for a valid emitted verdict.

C03 was `uncertain` in the original production configuration and now correctly accepts the unchanged draft and source packet. C02 and C04 were already correct rejections and remain so. C01 and C05 were previously `uncertain`; this attempt provides no completed verdict for either. Consequently, this result establishes one observed positive-control improvement alongside two failed completions, not a broadly improved reviewer.

## Accounting and operational limits

The raw report contains five distinct native call records, four captured HTTP responses, three normal stops, and three valid review contracts. Its two `errors` entries describe **the same C05 timeout**, once at the per-call catch and once at the outer catch. They are not two failed requests. Conversely, C01 is a separate output-length failure even though it is not recorded as a transport exception.

All four captured responses have nonempty native thinking fields: 16,920, 8,798, 11,167, and 8,573 characters for C01–C04. This verifies that the diagnostic actually produced such output. It does not isolate thinking from the larger output and context allowances, or prove that more internal text improves calibration. The three normal-stop reviews averaged 74.467 seconds. The model was resident with a reported 12,288-token context and approximately 8.32 GB of VRAM allocation; this was not the earlier CPU-only timeout experiment.

Cleanup records an unload of the owned diagnostic model and a subsequent empty loaded-model list. The one-attempt and stop-on-transport-failure protocol was respected. No retries, source changes, or additional inference were performed for this review.

## Recommendation

Preserve this as a **partial component diagnostic**, separate from the production pipeline results. Do not report a 14-case accuracy score, a fresh-control pass, or a production improvement. The three completed verdicts are semantically sound, but the incomplete and timed-out positive controls prevent a usable completion claim. The data leave the relative effects of packet presentation, critic instruction, and inference configuration unresolved. They support retaining the strict completion gate and declining to integrate this slow, incomplete configuration.
