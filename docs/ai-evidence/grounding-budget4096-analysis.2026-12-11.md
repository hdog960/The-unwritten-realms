# One larger-budget review attempt — interrupted transport

This separate diagnostic attempted the known R02 factual-review case once with thinking enabled, 4,096 output tokens and a 12,288-token context. The earlier eight-call experiment used 1,536 output tokens and 8,192 context tokens. All message, ledger, sentence-unit, schema, weight, runtime and sampling inputs were preserved. This was a budget-feasibility diagnostic, not a fresh qualification case or a replacement score.

The single request failed after **300,933 ms** with `TypeError: fetch failed`. The harness had declared a 600,000 ms abort deadline. No native response body or final answer was captured. The runtime log records generation progress through 1,833 generated tokens, then HTTP 500 at approximately five minutes. The original fetch error's underlying cause was not captured. A client/header timeout is plausible, but these records do not establish it as the cause or establish a model/runtime fault.

**No semantic judgment can be assigned to an absent final answer.** This attempt does not prove that 4,096 tokens are sufficient or insufficient. No request was retried, no output was rerolled, and the wrapper stopped its own server after the failure. All frozen source and plan hashes remained unchanged.

The package was the previously imported text-only Qwen3.5 9B configuration, digest `a837c4027bac64ba7253a9fba38745768c39baf3e4000423a4a180f09fa3bcb8`. The subsequent official-renderer configuration comparison is a separate experiment; it cannot retroactively alter this result.

## Preserved evidence

- [Raw incomplete report](qwen35-9b-grounding-budget4096.2026-12-11.json)
- [Execution log](qwen35-9b-grounding-budget4096.2026-12-11.log)
- [Runtime log](qwen35-9b-grounding-budget4096.2026-12-11.runtime.log)
- [Exact source, request, preflight and run archive](grounding-budget4096-source-and-run.2026-12-11.zip)
- [Hashes and omission manifest](grounding-budget4096-manifest.2026-12-11.json)

All 19 archive members were verified. The runtime archive omits only its startup environment dump; every subsequent byte is unchanged, and both original and archived hashes are recorded. No model weights or user credentials are included.

Production promotion remains on hold. This native experimental adapter was not wired into gameplay, and this CPU workspace attempt does not measure the user's Windows GPU.
