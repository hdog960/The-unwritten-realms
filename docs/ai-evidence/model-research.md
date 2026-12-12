# Free local Dungeon Master model research

Research date: December 10, 2026. This is a development note, not a device qualification report.

## Recommendation

Keep phone candidates experimental until real-output quality and physical iPhone/PWA checks pass; no tested model has earned broad DM qualification. The user-approved Windows PC route is the practical next free-inference path. Qwen3.5-9B has now run through real Ollama and the actual game bridge on Linux CPU, correctly answering the production chain inspection and recalling a saved commitment with chat history erased. A real retest verified the exact canonical target-ID fix and the corrected west/east placement, but narration still reversed the chain support and changed the usable stair. A model can interpret intentions and narrate results; saved game rules must retain final authority over consequences.

The real CPU comparison covered SmolLM2-360M, Qwen3-1.7B, LFM2.5-1.2B-Instruct, Qwen3.5-0.8B and Qwen3.5-4B on the same 12 cases. A bounded 4B sampling/output-budget follow-up and a 9B six-case critical trial followed. All exposed material grounding mistakes in those diagnostic configurations. Raw reports, hashes, settings and semantic reviews are in this directory. The later real Ollama exercise used production prompts and different settings, so its useful chain and memory answers do not erase the earlier failures or establish an isolated prompt improvement. Qwen3.5-2B is a verified WebLLM option but was not tested here.

## Pinned runtime evidence

Inspected `mlc-ai/web-llm` tag `v0.2.89`, `src/config.ts`, read directly from the tagged source below and retained in the scratch research workspace. It declares `modelVersion = "v0_2_87/base"` and the library prefix `https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/main/web-llm-models/`.

| Exact model ID | Catalog estimated VRAM MB | Catalog context | Important overrides |
|---|---:|---:|---|
| SmolLM2-360M-Instruct-q4f16_1-MLC | 376.06 | 4096 | shader-f16 required |
| SmolLM2-1.7B-Instruct-q4f16_1-MLC | 1774.19 | 4096 | shader-f16 required |
| Qwen3-0.6B-q4f16_1-MLC | 1403.34 | 4096 | Preserve complete catalog record |
| Qwen3-1.7B-q4f16_1-MLC | 2036.66 | 4096 | Preserve complete catalog record |
| Qwen3.5-0.8B-q4f16_1-MLC | 1629.49 | 4096 | max_history_size:1; stop_token_ids:[248046,248044] |
| Qwen3.5-2B-q4f16_1-MLC | 2245.44 | 4096 | Same recurrent-state and stop-token overrides |
| Qwen3.5-4B-q4f16_1-MLC | 3867.82 | 4096 | Same recurrent-state and stop-token overrides |
| Qwen3.5-9B-q4f16_1-MLC | 6433.01 | 4096 | Same recurrent-state and stop-token overrides |
| LFM2.5-1.2B-Instruct-q4f16_1-MLC | 1001.09 | 4096 | max_history_size:1; shader-f16 required |
| LFM2.5-350M-q4f16_1-MLC | 532.30 | 4096 | max_history_size:1; shader-f16 required |

These are upstream catalog estimates, not measured iPhone memory use or available browser memory. Parameter count alone does not predict working memory. Copying only a model ID/URL while losing its overrides can break loading, termination, or state handling. Compiled library filenames use the corresponding model basename without `-MLC`, followed by `_cs1k-webgpu.wasm`, in the declared version directory.

HTTP HEAD checks returned 200 for the exact compiled libraries for SmolLM2-360M, Qwen3-1.7B, Qwen3.5-0.8B, 2B, 4B and 9B, and LFM2.5-1.2B. This checks artifact availability only. Qwen3.5 has a 9B catalog entry, not an 8B entry; Qwen3-8B is a different family entry.

Primary sources:

- https://github.com/mlc-ai/web-llm/blob/v0.2.89/src/config.ts
- https://webllm.mlc.ai/models/
- https://webllm.mlc.ai/docs/user/advanced_usage.html
- https://github.com/mlc-ai/web-llm/releases/tag/v0.2.89

## Generation controls

WebLLM's official Qwen3 example uses `extra_body: { enable_thinking: false }` to disable thinking. Prefer this explicit setting in bounded mobile narration and intent trials; do not rely on a magic phrase appended to a player command. Qwen3.5 does not officially support Qwen3's soft `/think` switch. Its 0.8B and 2B cards say non-thinking is the default and specifically warn about loops in thinking mode.

The existing 64-output-token limit cannot deliver the bible's usual 120–220-word major-scene targets. A reasonable experimental profile is 4096 context, modest prefill chunks, and task-dependent output limits (short intent records, direct inspections, longer descriptions). Those are proposed starting settings, not device-certified settings. Measure tokenizer-aware input plus reserved output; do not trim away the target object, negation, inventory or confirmed consequence. Fail safely when required context will not fit.

Pinned `v0.2.89/src/types.ts` exposes `MLCEngineInterface.tokenize(input, modelId): Promise<Int32Array>` and `decodeTokens`. `tokenize` counts raw text without applying the chat template; it is also forwarded by WebWorkerMLCEngine. Conversation/template helpers are not exported by the package entry point. Summing content token counts therefore still needs a clearly labeled conservative allowance for wrappers and special tokens. Input budget validation must reserve output and must not silently remove the target, inventory, negation or committed state to fit.

Sources:

- https://github.com/mlc-ai/web-llm/blob/v0.2.89/examples/qwen3/src/qwen3_example.ts
- https://huggingface.co/Qwen/Qwen3-1.7B
- https://huggingface.co/Qwen/Qwen3.5-0.8B
- https://huggingface.co/Qwen/Qwen3.5-2B
- https://webllm.mlc.ai/docs/user/api_reference.html
- https://github.com/mlc-ai/web-llm/blob/v0.2.89/src/types.ts
- https://github.com/mlc-ai/web-llm/blob/v0.2.89/src/web_worker.ts

## Free means no paid inference dependency

Qwen3, Qwen3.5 and SmolLM2 candidate model cards identify Apache-2.0. Local inference uses downloaded weights and local compute rather than a metered inference endpoint. Redistribution still needs the applicable notices and license compliance. Downloads, storage, electricity and hosting are physical resources; do not market the absence of API bills as the absence of all resource costs.

LFM2.5 uses the LFM Open License v1.0, not Apache-2.0. Its text grants no-charge rights subject to a commercial-use limitation tied to a defined USD10million annual-revenue threshold. The exact terms should accompany a shipped choice. It is eligible for a development comparison here, but it is not the cleanest candidate for an unconditional royalty-free-at-any-business-scale promise.

- https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct
- https://huggingface.co/LiquidAI/LFM2.5-1.2B-Instruct
- https://huggingface.co/LiquidAI/LFM2.5-1.2B-Instruct/blob/main/LICENSE

## Device boundary

WebKit documents WebGPU shipping in Safari26 on iOS. This establishes API availability, not a particular model's sustained reliability. Apple's iPhone17ProMax specifications do not provide a browser-process memory allowance. Test the actual phone/browser/PWA, load and generation failure recovery, long sessions, background/foreground transitions, exports and cache recovery. Model and future 3D map memory must be tested together.

- https://webkit.org/blog/17333/webkit-features-in-safari-26-0/
- https://support.apple.com/en-us/125091

## Real inference experiment in this workspace

Public direct downloads work. The workspace has no installed torch, transformers, llama_cpp, or CUDA CLI. Its Chromium command is only a wrapper pointing to a missing binary; Playwright's bundled browser is also absent. Real CPU `llama.cpp` experiments use the official `ggml-org/llama.cpp` b13146 Linux x64 release, vendor-published GGUF weights for the first three models, and the llama.cpp maintainers' Qwen3.5 conversions. This measures actual model responses without paid inference. It is a different backend and quantization from WebLLM q4f16; latency and quality cannot be claimed identical to Safari.

Official GGUF sources found:

- https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct-GGUF (Q8_0)
- https://huggingface.co/Qwen/Qwen3-1.7B-GGUF (Q8_0)
- https://huggingface.co/LiquidAI/LFM2.5-1.2B-Instruct-GGUF (Q4_K_M)
- https://github.com/ggml-org/llama.cpp/releases/tag/b13146
- https://huggingface.co/ggml-org/Qwen3.5-0.8B-GGUF
- https://huggingface.co/ggml-org/Qwen3.5-4B-GGUF
- https://huggingface.co/Qwen/Qwen3.5-4B

Raw outputs, settings, artifact hashes and an explicit manual review must accompany any conclusions. A small set of cases is an exploratory smoke comparison, not proof of a universal intelligence percentage.

## Completed local integration evidence

See `README.md`, `summary.json` and `ollama-pc-integration.json` for the completed five-model comparison, selected 9B trial and actual Ollama-to-game-bridge calls. The latter used official Ollama v0.40.21 on Linux CPU with the exact official 9B Q4_K_M language-model blob, imported without its vision projector. A chain explanation and structured memory retrieval were substantively correct; arrival narration invented spatial facts, and a semantically correct chain target was safely rejected because it was not a canonical key. A subsequent real retest with scene-specific target enums correctly returned and validated `inspect/chain`; explicit position facts fixed the earlier east/west placement in that sample. The retest still invented material chain/stair relationships, so general narration remains unqualified. No broad quality, Windows or iPhone qualification is claimed.

- https://ollama.com/library/qwen3.5:9b
- https://github.com/ollama/ollama/releases/tag/v0.40.21
- https://docs.ollama.com/import
- https://docs.ollama.com/api/chat
