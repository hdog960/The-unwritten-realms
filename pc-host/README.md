# Run The Unwritten Realms on your PC and play on your phone

Your Windows PC runs the language model. Your phone runs the same game and sends its selected world facts to that PC. There is no paid API or subscription. Model downloads use your internet connection; inference uses your PC's processing power and electricity. Keep the PC awake and on the same trusted private Wi-Fi as the phone.

## MSI phone playtest shortcut for v0.12.3

When upgrading from 0.9.8 or 0.9.9, first export your save in **Quest & journal**. Close the previous 8794 phone playtest window so the new launcher can reuse its port. Keep the same Safari address and browsing mode for your save. If the address changed, use **Restore save**. Leave the separate 8793 service alone.

1. Use the existing MSI setup with Node.js 22+, Ollama 0.40.21 and the pinned local Qwen 3.5 9B model. Wait for any other inference or evaluation to finish. Extract the complete ZIP into its own permanent folder. Keep the previous game and its shortcut.
2. Double-click **Play on MSI.cmd** in the top folder. It checks the local model, starts the standard Windows Ollama app if necessary and serves the game on port 8794. If Windows asks for network access, allow private networks only.
3. On the same trusted Wi-Fi, open the printed address in Safari. Enter the current pairing code under **Narrator** and tap **Connect PC narrator**. Look for **PC narrator connected**. The older 8793 address and the browser preview have their own saves. Use **Quest & journal → Export save** there and **Restore save** here to copy one.
4. For the next session, double-click **Unwritten Realms - Phone 0.12.3** on your Windows desktop. Keep the folder in place. If shortcut creation was blocked or the folder moved, use **Play on MSI.cmd** again. Close the playtest window to end its paired sessions. Ollama remains available.

The shortcut uses the game files in place. It never replaces the earlier installation, downloads a model, creates a background startup task or changes firewall rules. The private PC playtest still needs native evaluation. On a model mismatch, preserve the error and your existing installation.

## First setup

1. Install the current **Node.js LTS, version 22 or newer**, from [nodejs.org](https://nodejs.org/en/download).
2. Install **Ollama for Windows** from [ollama.com](https://ollama.com/download/windows), then open the Ollama app. Keep its normal local-only address, `127.0.0.1:11434`.
3. Keep the complete game folder together. Double-click **Start-PC.cmd** in this folder. It checks whether `qwen3.5:9b` is installed and downloads it if missing. The first download is substantial; progress appears in the window. Later launches reuse the downloaded weights.
4. Open the **PC network address** printed in that window on your phone. It looks like `http://192.168.1.23:8787`. Use the address beginning with your PC's private network IP, not `127.0.0.1` on the phone.
5. Enter the printed pairing code in the game. Leave the launcher window open while you play. **Ctrl+C** stops the host and invalidates all pairing tokens.

If Windows asks whether Node.js can accept connections, allow **Private networks** for your own Wi-Fi. The launcher does not change firewall settings or configure your router. A guest Wi-Fi network may prevent devices from reaching one another.

## Updating an already working PC host

You do not need to reinstall Node.js or Ollama, and the existing model download is reused.

1. Export a backup from the game if you want a separate copy of your adventure.
2. In the old **The Unwritten Realms — PC host** window, press **Ctrl+C** to stop that copy.
3. Extract the complete new development ZIP into a new folder. Keep its files together; do not launch the old shortcut.
4. Open the new game folder, then its **pc-host** folder, and double-click **Start-PC.cmd** there. Leave Ollama running as before.
5. Open or refresh the printed PC network address in Safari, and enter the new pairing code. The development footer identifies **v0.12.3**. This revision is awaiting native qualification. Keep the current private playtest in place.

Using the same PC address and port keeps the same browser save origin. If the network address changes, import your exported save at the new address. The public GitHub Pages shortcut is a separate game address and does not become the PC development build merely because the host is running.

The PC host does not ask for an Ollama account or use cloud model tags. Its only inference destination is the PC's loopback Ollama service. `Start-PC.cmd` sets `OLLAMA_NO_CLOUD=1` for programs it starts; **that does not change an Ollama app that was already running**. For an additional Ollama-wide local-only setting, set the Windows user environment variable `OLLAMA_NO_CLOUD` to `1`, fully quit Ollama, and reopen it. See [Ollama's local-only FAQ](https://docs.ollama.com/faq). No environment changes are required for this host's exact local model tags.

## Windows laptop with a 16 GB RTX 3080

The supplied MSI laptop has Windows 11 Pro, an Intel Core i7-11800H, 16 GB of system RAM and an RTX 3080 Laptop GPU with approximately 16 GB of dedicated VRAM. The host selects an 8,192- or 12,288-token context according to the complete request's budget. The [preserved real MSI runs](../docs/ai-evidence/msi-v085-gpu-analysis.2026-12-11.md) exercised both sizes and recorded full GPU model allocation. Native request time and whole-turn time are measured separately; loading, planning, confirmation and composition affect the time a player sees. Those measurements apply to their recorded source and model identities. Sustained thermal behavior and physical Safari stability remain unqualified.

The separately reported **8,042 MB of shared graphics memory comes from system RAM**. It does not increase the card's dedicated VRAM to 24 GB. Windows reports these memory categories separately; see [Microsoft's graphics-memory definitions](https://learn.microsoft.com/en-us/windows-hardware/drivers/display/calculating-graphics-memory).

[Ollama's Windows requirements](https://docs.ollama.com/windows) specify Windows 10 22H2 or newer and **NVIDIA driver 551.61 or newer**. Use this Windows-specific requirement; the general GPU page gives a less specific 550-series minimum. Ollama lists the RTX 3080 family among its supported compute-capability 8.6 GPUs in its [hardware table](https://docs.ollama.com/gpu). The native Windows installer supplies the runtime; no separate CUDA development toolkit is part of this setup.

The [verified Q4_K_M package](https://ollama.com/library/qwen3.5:9b) is approximately **6.6 GB to download**, including a vision projector; the game uses text. Model weights, context cache and runtime buffers all consume memory, and other applications reduce free VRAM. The 16 GB dedicated GPU therefore provides a sensible starting margin, but the package's disk size is not a full working-memory measurement. Future package versions or selected backends can differ; the game records the actual model digest.

After the first game response, run this read-only check in a PC terminal:

```text
ollama ps
```

Look for `qwen3.5:9b`, **`100% GPU`** under `PROCESSOR`, and **`8192` or `12288`** under `CONTEXT`, depending on the latest request's budget. Those fields verify the loaded allocation and context on that machine; a CPU/GPU split means some inference is using system memory. The host selects 8K or 12K explicitly instead of relying on Ollama's automatic context default. Each generation response records its selected size in `appliedGeneration.contextTokens`. See the official [context and allocation guide](https://docs.ollama.com/context-length). Keep one game generation active at a time, as the host already enforces. Narrative accuracy remains a separate quality gate.

## If the model is too large for your PC

The default is the local **Qwen3.5 9B** model. Its performance depends on your CPU, available RAM and GPU; this project has not qualified your hardware. A smaller **4B** model is an explicit alternative. Open a terminal in this folder and run:

```bat
Start-PC.cmd --model qwen3.5:4b
```

The launcher downloads the selected model once. It never silently switches models. To return to 9B, launch normally.

If a download is interrupted, run the launcher again. If the PC address changes after reconnecting to Wi-Fi, reopen the newly printed address and pair again.

## Your saves

Saves remain in the browser where you play. The PC host retains no story history or save files. A browser treats the PC address as a different site from the public game website, so **export your current save from the old game page and import it on the PC-hosted page**. A different PC IP address also creates a different browser site. Keep an exported backup before changing addresses or clearing browser data.

The game uses the same grounded engine, persistent world memory and validation rules in both modes. A larger model is a candidate for better narration and understanding; it is not evidence that every action or world-bible rule is implemented. Use the game's AI Lab to evaluate the model on your actual PC. The first reply may include model-loading time; the report records that separately.

In PC gameplay, unfamiliar typed actions first use a structured interpretation of the public scene, saved posture, cover, focus and recent canonical outcomes. Harmless interpretations can resolve immediately; newly interpreted travel or other consequential steps are shown for confirmation. A normally completed but invalid or wholly uncommitted rejected proposal can receive one correction attempt using the engine's explanation. Completed parts, failed physical attempts and valid requests for clarification are not rerolled. Incomplete transport does not trigger a repair. The original request, facts, action constraints and confirmation rules remain in force.

Before saving a turn, unresolved read-only questions may receive one batched local AI interpretation. The model selects exact offered fact IDs or explicitly marks a question unknown. Facts come from the state when that question was asked, including intermediate states within a multi-action turn. A bad or unavailable selection leaves an honest unresolved answer and preserves valid physical actions; it does not repeat the turn or manufacture facts. Pairing credentials are not included in model messages.

The PC narrator uses one structured composition call. The AI selects up to two relevant details from the current public scene; the renderer keeps the complete confirmed result and every answer in order, then adds only those whole authored details and an optional generic follow-up question. It does not publish arbitrary generated prose or ask the same model to certify its own writing. This is a deliberately constrained narrative style, not an unconstrained improvising storyteller. Invalid selections leave the saved result intact. Whole optional details are bounded so narration survives save/reload without truncation.

The AI Lab continues to export raw free-prose candidate responses for research. Those probes are distinct from gameplay's composition path and do not qualify it automatically. Real action interpretation, detail relevance, usefulness and physical phone play still require their own evaluation.

## Command-line options

From the game folder:

```text
node pc-host/server.mjs
node pc-host/server.mjs --lan --pull
node pc-host/server.mjs --lan --pull --model qwen3.5:4b
node pc-host/server.mjs --lan --dist
```

The first command listens only on `127.0.0.1:8787`. **`--lan` is required** to bind to the network. `--dist` serves the already built `dist` directory; otherwise the host serves the game files in the repository. `--port NUMBER` changes the port; the default is 8787. No npm packages are required by the server.

Do not publish this HTTP address to the internet or set up port forwarding. Pairing protects access to inference, but local HTTP traffic is not encrypted. This setup is for a trusted private network. The host rejects non-private client addresses, foreign `Origin` and `Host` values, arbitrary model names, oversized requests and files outside its game-asset allowlist. Those controls are useful boundaries, not a replacement for a trusted network.

For a separate successor evaluation, `node pc-host/server.mjs --dist --pin-baseline` requires the [pinned Qwen package](providers.mjs) and Ollama 0.40.21. It refuses a changed digest or quantization. Check other jobs before running inference. The original v0.9.7 evaluation has its own frozen launcher.

## Browser/API contract

The browser stores the bearer token in `sessionStorage`, never in the save or a query string. Pairing tokens last until the host stops. The API exposes no model-install, shell, arbitrary file, tool-execution or configurable upstream endpoint.

| Request | Access | Response |
|---|---|---|
| `GET /api/host-info` | Public, same host/origin | Immediate host discovery, model choice and budget fields; availability is `null` until authenticated status is checked |
| `POST /api/pair` with `{ "code": "ABCD-1234" }` | Same-origin; limited attempts | `{ "token": "..." }` |
| `GET /api/dm/status` | `Authorization: Bearer ...` | Model availability and measured loading state |
| `POST /api/dm/generate` | Same-origin and bearer token | Text, model/digest, usage, finish reason and applied generation settings |

`ready` means Ollama is reachable and the selected weights are installed. `loaded` comes from Ollama's running-model list and is `null` if that check fails; it does not promise an already warmed model. Each generation sends **only the provided messages**. No previous server chat is appended.

Host discovery and authenticated status expose `defaultContextTokens: 8192` and `maxContextTokens: 12288`. Their existing `contextTokens` field retains the 12,288-token maximum for compatibility; it does not report a model's current loaded allocation. The generation response's `appliedGeneration.contextTokens` records the context selected for that request.

Generation accepts `messages`, `maxTokens`, optional `responseFormat`, `temperature` and `seed`. Limits: **8,000 prompt characters, 12,288 maximum context tokens, 768 output tokens, and a 32 KiB request body**. The host sums the UTF-8 byte lengths of all message contents, adds `maxTokens` (768 if omitted), and reserves another 512 for the chat template. When that conservative total is at most 8,192, it selects an 8,192-token context; otherwise it selects 12,288. A total above 12,288 or input above the character limit is rejected before contacting Ollama. Non-ASCII text is budgeted by its encoded byte length, not only its character count. Both selections preserve the entire supplied messages; no facts are shortened to fit 8K.

The host requests `truncate: false`, `shift: false` and `think: false`; an over-budget request fails without dropping world facts. Unstructured free-prose requests default to temperature 0.7, top-p 0.8 and presence penalty 1.5. PC gameplay composition explicitly requests 160 output tokens, temperature 0 and its restricted selection schema. Structured JSON requests use presence penalty 0 and repetition penalty 1. Action interpretation requests 512 output tokens at temperature 0. Those settings are recorded with each response. Structured output supports JSON mode and JSON schemas of at most **8,192 serialized characters**, accommodating the game's source-bound v2 intent schema with complete active/inactive variants. The legacy planner still builds schemas within its 4,096-character ceiling. Schema depth, property/alternative counts and the 32 KiB overall request-body limit remain separately bounded. Model output still needs semantic review; correct formatting does not prove its claims true.

Requests time out after three minutes. Cancelling the browser request aborts the corresponding Ollama request. Only one generation runs at a time; another receives a busy error. Errors use `{ "error": "Explanation", "code": "STABLE_CODE" }` without internal stack traces. The game validates proposed actions before committing them. PC composition validates allowed detail selections and renders whole engine-authored text; it does not accept arbitrary model prose. Browser and research prose checks remain presentation checks. Correct formatting alone does not establish action understanding, useful detail selection or free-prose factual accuracy.

The bridge follows Ollama's official [chat API](https://docs.ollama.com/api/chat), [installed-model API](https://docs.ollama.com/api/tags), [running-model API](https://docs.ollama.com/api/ps) and [model-pull API](https://docs.ollama.com/api/pull). Installed model tags can change when manually updated, so the game also records the observed digest and Ollama version for qualification runs.

### Separately provisioned development packages

The host and browser now share the same exact model allowlist. `qwen3.5:9b-official-text` and `gemma4:12b-official-text` are explicitly named local development derivatives for reproducible evaluation. They are not public registry tags to pull, automatic replacements, or qualified defaults. Their content-addressed creation recipes and differences from official bundles are preserved in `docs/ai-evidence`. The Gemma derivative omits draft weights, so the host sends `draft_num_predict: 0` and records that setting. Normal startup still selects `qwen3.5:9b`.

The preserved v0.9.1 MSI comparison completed 14 Gemma turns, then its runner failed with a CUDA out-of-memory error at the next attempted turn. Gemma is not qualified for sustained gameplay on this configuration. The current development playtest continues with the installed Qwen default; there is no automatic fallback to Gemma.
