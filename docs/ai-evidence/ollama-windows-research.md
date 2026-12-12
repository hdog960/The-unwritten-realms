# Windows local inference research

Verified against official Ollama documentation and registry on December 10, 2026. This is integration research, not a claim that the user's Windows hardware has been tested.

## A simple free inference route

The user has explicitly accepted using a Windows PC if setup is simple and inference is free. Ollama provides a native Windows installer, a background local runtime and the `ollama` command. The official Windows documentation lists Windows 10 22H2 or newer and says the normal installer does not require Administrator. GPU acceleration depends on the actual supported GPU and driver; CPU execution is possible but speed depends on hardware.

Official entry points:

- https://ollama.com/download/windows
- https://docs.ollama.com/windows
- https://docs.ollama.com/gpu

The verified model tag is **`qwen3.5:9b`**. The official model page gives `ollama run qwen3.5:9b`; a setup flow can use `ollama pull qwen3.5:9b` first and then report readiness. The current llama.cpp variant contains a 5,629,109,120-byte Q4_K_M language-model layer plus a 921,704,832-byte image projector and small packaging layers, about 6.6 GB in total. The game currently needs text only. The package downloaded by the user's Ollama version may differ by backend or future registry update; do not present the current byte count as a permanent size.

- https://ollama.com/library/qwen3.5:9b
- Captured exact manifest: `ollama-qwen35-9b-manifest.json`
- Captured model-layer digest and verification: `qwen35-9b-download-manifest.json`

The model page identifies Apache-2.0. Local generation uses the PC rather than a paid inference service. It still needs storage, electricity and adequate hardware. A model's on-disk size is not its complete working memory requirement.

## Endpoint, account and cloud behavior

Ollama's local API is **`http://127.0.0.1:11434`**. Official documentation says the local API does not require authentication; public local weights do not require a cloud account or API key. Cloud models are a separate feature and can also be requested through an installed local Ollama runtime. Therefore the game should explicitly allow only its intended local model names and should not expose an arbitrary remote endpoint/model setting as part of the simple setup.

Ollama documents `OLLAMA_NO_CLOUD=1` and the equivalent `disable_ollama_cloud` server configuration. A change requires restarting Ollama. This provides an explicit local-only setup option alongside the game's model allowlist.

- https://docs.ollama.com/api/authentication
- https://docs.ollama.com/faq

Keep Ollama on its default loopback listener. A constrained game bridge can serve the game page and forward only the intended game inference requests to loopback. The phone loads the game from that PC bridge on the private local network, so page and game API share an origin. There is no need to change `OLLAMA_HOST`, grant wildcard `OLLAMA_ORIGINS`, expose port 11434 directly, or use an internet tunnel. The bridge still needs its own access controls and bounded request handling; the Ollama API itself has no local authentication.

This same-origin deployment changes the browser origin, so saves stored under a previously hosted origin will not automatically appear. Export/import is the straightforward transfer path. A private-LAN HTTP page also does not establish a secure context for every browser feature; do not require WebGPU or service-worker installation to use PC inference there. These are integration consequences, not Ollama limitations.

## Exact request shapes

For Ollama's native API:

```json
{
  "model": "qwen3.5:9b",
  "messages": [
    {"role": "system", "content": "Use the supplied current game facts."},
    {"role": "user", "content": "The scene facts and the player's request."}
  ],
  "stream": false,
  "think": false,
  "options": {
    "num_ctx": 8192,
    "num_predict": 256,
    "temperature": 0.7,
    "top_p": 0.8,
    "presence_penalty": 1.5,
    "seed": 73
  },
  "keep_alive": "5m"
}
```

Send this to `POST /api/chat`. A strict intent JSON schema is an object in the top-level **`format`** property. After constrained decoding, the engine must still validate enum values, scene target, required equipment, authority and consequences. Syntactically valid JSON is not necessarily correct intent.

Response fields include `message.content`, `done_reason`, `prompt_eval_count`, `eval_count`, and durations in nanoseconds. `GET /api/tags` lists installed model names, digests, artifact sizes and quantization details. `POST /api/show` reports the selected model's supported capabilities/settings; current chat documentation says thinking mode values/defaults must be checked against that endpoint. Setting `keep_alive: 0` unloads after the response.

- https://docs.ollama.com/api/chat
- https://docs.ollama.com/api/tags
- https://docs.ollama.com/capabilities/structured-outputs
- https://docs.ollama.com/faq

The sample settings above were used in the real production-context chain inspection; they are not a qualified optimum. The registry's captured model parameters are different and are retained in `ollama-qwen35-9b-packaging.json`. Record the actual settings in every quality result.

## Do not mix inference-provider parameter shapes

| Runtime/API | Thinking control | Structured output |
|---|---|---|
| WebLLM v0.2.89 `chat.completions.create` | `extra_body: {enable_thinking: false}` | `response_format: {type: "json_object", schema: "JSON schema string"}` |
| Ollama native `POST /api/chat` | Top-level `think: false` | Top-level `format: { /* JSON schema object */ }` |
| llama.cpp experiment's chat API | `chat_template_kwargs: {enable_thinking: false}` and server `--reasoning off` | `response_format: {type: "json_schema", json_schema: {name, strict, schema}}` |

Pinned WebLLM `engine.ts` reads `request.extra_body?.enable_thinking`. A top-level `enable_thinking` field does not implement the pinned chat API. The public type and Qwen3 example agree. This was verified from the actual v0.2.89 source, not inferred from an unrelated provider's API.

- https://github.com/mlc-ai/web-llm/blob/v0.2.89/src/engine.ts
- https://github.com/mlc-ai/web-llm/blob/v0.2.89/src/openai_api_protocols/chat_completion.ts
- https://github.com/mlc-ai/web-llm/blob/v0.2.89/examples/qwen3/src/qwen3_example.ts

## What was actually established

The standalone 9B experiment used the exact language-model GGUF blob from the official Ollama tag, verified against its SHA256 digest. It ran six selected critical cases in llama.cpp b13146 on Linux CPU. It still invented physical facts, contradicted a borrowed item's possession and leaked a private quest fact. The report preserves raw responses, token limits, latency, process memory high-water mark and semantic review. See `Qwen3.5-9B.critical.json`.

A separate integration exercise then ran the **actual official Ollama v0.40.21 Linux CPU runtime** and the **actual game bridge**, without mocked inference. The official archive hash was verified; only CPU runtime files were extracted. The already verified 9B text GGUF was imported with `ollama create` using a local `FROM` file. The image projector was omitted, and this imported package's digest therefore differs from a full registry installation. The language-model weight hash is recorded exactly. The source runtime archive and extracted-file list are in `ollama-runtime-manifest.json`.

The exercise made one native `/api/chat` call and four calls through the real authenticated game bridge. Production chain inspection and saved-promise recall were correct in these samples. Arrival narration still invented spatial facts. The structured JSON correctly recognized chain inspection, but the original canonical-target gate rejected its descriptive phrase instead of accepting it as the short `chain` key. This was a concrete interpretation-contract issue; it was not silently treated as a successful executed action. `ollama-pc-integration.json` retains the original response and rejection. No pairing codes or bearer tokens are recorded. A required two-call retest with explicit canonical target IDs successfully returned and validated `inspect/chain`. Explicit west/east geometry also fixed the earlier position error in that sample, while chain-support and usable-stair contradictions remained. The original and revised traces are preserved separately in `ollama-pc-integration.json` and `ollama-pc-integration-retest.json`.

These results prove local Ollama compatibility and successful real bridge generation on this Linux CPU environment. They do not prove installation or speed on the user's Windows PC, GPU acceleration, phone LAN connectivity, Safari compatibility, or broad narrative quality. All model qualification flags remain false. The Windows path uses the official installer and public local weights; setup on the user's hardware remains the next direct deployment check.

- https://github.com/ollama/ollama/releases/tag/v0.40.21
- https://docs.ollama.com/linux
- https://docs.ollama.com/import
