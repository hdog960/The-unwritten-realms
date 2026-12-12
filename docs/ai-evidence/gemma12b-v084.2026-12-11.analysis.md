# Gemma 12B v0.8.4 planner attempt — runtime blocked

The frozen twelve-request run stopped at its first native request. No model answer or action plan was returned, so this attempt provides **no semantic, usefulness, memory, or prose qualification**. Eleven requests were not attempted. No retry, warmup, reroll, or prose call occurred.

## Outcome

| Check | Result |
|---|---|
| Source/harness integrity | All 33 application files match the exact commit and snapshot; all seven frozen evaluation files match. |
| Runtime/package | Ollama 0.40.21 and the declared exact local Gemma package digest matched. |
| PC bridge | Pairing and status passed with the exact candidate ID; the native request reached Ollama. |
| First model load | HTTP 500 after 19.182 seconds: `llama-server process has terminated: signal: killed`. |
| Bridge response | HTTP 502, `OLLAMA_ERROR`. |
| Completed samples / plans / saved exchanges | 0 / 0 / 0. The engine was not invoked for the failed request. |
| Remaining requests | Eleven unattempted, retained explicitly. |
| Preservation | Source, fixture, and harness unchanged; no repository writes. |
| Shutdown | Wrapper exit 2; no loaded models and port 11434 closed. |

The single native request retained context 8192, output budget 512, temperature 0, top-p 0.8, presence penalty 0, repeat penalty 1, draft prediction 0, thinking disabled, and the exact constrained schema. Parameters were not changed to rescue this attempt.

## Runtime facts and limits

The runtime reported CPU inference, total memory 9.7 GiB, free memory 8.4 GiB, and no swap. It logged CPU tensor buffers of 2020.91 MiB and 5003.44 MiB. Context construction used 8192 tokens and batch/microbatch 1024, followed by a 1 MiB output buffer, a 128 MiB non-SWA KV buffer, and the start of SWA KV allocation. The process-killed error arrived during initialization. These logged allocations are not measured peak memory.

No cgroup mount or memory-event counters are exposed, and kernel logs are inaccessible. **OOM is plausible but unconfirmed. The evidence establishes a killed process during initialization, not its exact cause.** Post-exit memory facts are recorded separately and are not first-load peak measurements. This CPU-only failure establishes neither compatibility nor failure on the user's Windows GPU.

## Provenance and retained evidence

- Commit: `09d3f6142fb44649f876719f3645bcb72083e0be`
- Tree: `333ee53707a435780edb8aedff96dda0f31d8ce1`
- Source SHA-256: `878569245317806218f081138c15c9850852da860de1719874b973594e869e5f`
- Fixture SHA-256: `f7cc2906cebcc8bd84046ce68967ee503c4f8389bbe4dc162e430cb44052a5f8`
- Runner SHA-256: `c14c00f3eff21ec77f120665879595cb531a619aef9975ceb5b1d8ea49a19ce9`
- Model: `gemma4:12b-official-text`
- Package digest: `966fa243e633fabe67102ff3d00f78173f515840337e8282bef041bb571e5c63`

The raw JSON embeds all twelve frozen fixtures/criteria, legitimate setup states, the full single native request/error, raw bridge response, failed case's original state/source context, eleven unattempted IDs, and before/after hashes. It contains no model answer, parsed plan, engine result, or save/reload result for the failed request.

The source ZIP preserves 33 application files, eight evaluation files, and an internal hash manifest. Raw report and stdout remain unchanged. The archived runtime log omits only its known first-line startup environment dump; original/archive hashes, omitted-line hash, and exact byte counts are in the receipt. The original runtime log is preserved unchanged outside the repository.
