# Gemma12B memory-profile diagnostic: load succeeded, inference failed

The single authorized F01a native diagnostic returned **HTTP500 after 72.004 seconds**, with the exact error:

`an error was encountered while running the model: unexpected EOF`

The model/context loaded under the new settings, and the runtime began processing the prompt. The last recorded prompt progress was 803 of 931 tokens (86%). No generated final answer, thinking message, normal-stop envelope, or action plan was returned. The engine was not applied and the cloned state remained unchanged.

## What was observed

| Observation | Result |
| --- | --- |
| Native generation requests | 1 |
| Native runner launches | 1 |
| Warmups, retries, rerolls | 0, 0, 0 |
| Model | gemma4:12b-official-text |
| Package digest | 966fa243e633fabe67102ff3d00f78173f515840337e8282bef041bb571e5c63 |
| Runtime | Ollama 0.40.21 / observed llama.cpp build 59b716523 |
| Model/context startup | Completed; runtime reported 23.06 seconds |
| Context | 8192 |
| Actual batch / microbatch | 128 / 128 |
| Flash Attention constructor mode | enabled |
| Global KV allocation | 68.00 MiB, 8192 cells, 8 layers, K=q8_0, V=q8_0 |
| SWA KV allocation | 212.50 MiB, 1280 cells, 40 layers, K=q8_0, V=q8_0 |
| Combined allocated KV | 280.50 MiB |
| Logged CPU weight buffers | 2020.91 MiB CPU + 5003.44 MiB CPU_REPACK |
| Logged CPU compute buffer | 34.19 MiB |
| Last prompt progress | 803/931 tokens, 86% |
| Inference completion | Failed: unexpected EOF |
| Engine application | Not attempted |

The actual launched command included `-b 128 -ub 128`, `--flash-attn on`, and both q8_0 cache-type flags. Constructor and completed allocation records matched the requested profile. There was no repack or load-mode override; the observed default load mode remained none.

These observations establish that the profile was applied and passed the earlier load-failure point. They do not establish a successful inference path or a viable model for gameplay. The report separates `runtimeConfigurationObserved:true` from `nativeInferenceCompleted:false` and `actualRuntimeProfileConfirmed:false`.

The captured error does not identify why the underlying connection ended. There is no preserved kernel OOM event, native signal report, or assertion proving a cause. Memory pressure remains a possibility, not a verified diagnosis. Logged buffer sizes are individual allocations, not a measured peak resident set.

## Scope and integrity

The candidate changed only the original failed F01a request's added `options.num_batch:128` plus server environment `OLLAMA_FLASH_ATTENTION=true` and `OLLAMA_KV_CACHE_TYPE=q8_0`. Context 8192, output 512, think=false, draft_num_predict=0, messages, schema, sampling settings, package, and runtime remained preserved. Q8 KV is a numerical precision change; semantic equivalence to the default cache is not assumed.

All 69 frozen files remained byte-identical, including all 33 copied application files from commit 09d3f6142fb44649f876719f3645bcb72083e0be. The immutable source snapshot is independent of later changes on main. No live player save was changed.

The wrapper terminated and waited only for its own server process, recording return code 0; a later read-only TCP check confirmed port 11434 closed. There was no second generation call or retry. The inference slot was released immediately after the wrapper stopped.

This is one native configuration diagnostic of a known failed-load request, not a production-host pass, fresh semantic cohort, GPU/Windows result, or model qualification. No model interpretation or prose quality can be assessed because no answer was produced.

## Evidence

`results/report.json` preserves the exact candidate request, runtime metadata, raw native error response, timing, prestate, unchanged after-state, and profile observations. `results/F01a.native-response.raw` preserves the 76-byte HTTP response body. Final-content and thinking artifacts are absent because the HTTP500 envelope supplied no message; empty synthetic answer files were not substituted.

`runtime-profile.after-stop.json` records final log inspection. `runtime.sanitized.log` retains the runtime log except its startup environment line. The archive receipt records the private original hash, sanitized hash, and the removed line number. Exact pinned upstream implementation and source provenance, frozen inputs, wrapper, runner, limited mock checks, and the original failed control are included in the archive.
