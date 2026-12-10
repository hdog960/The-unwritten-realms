# Run The Unwritten Realms on your PC and play on your phone

Your Windows PC runs the language model. Your phone runs the same game and sends its selected world facts to that PC. There is no paid API or subscription. Model downloads use your internet connection; inference uses your PC's processing power and electricity. Keep the PC awake and on the same trusted private Wi-Fi as the phone.

## First setup

1. Install the current **Node.js LTS, version 22 or newer**, from [nodejs.org](https://nodejs.org/en/download).
2. Install **Ollama for Windows** from [ollama.com](https://ollama.com/download/windows), then open the Ollama app. Keep its normal local-only address, `127.0.0.1:11434`.
3. Keep the complete game folder together. Double-click **Start-PC.cmd** in this folder. It checks whether `qwen3.5:9b` is installed and downloads it if missing. The first download is substantial; progress appears in the window. Later launches reuse the downloaded weights.
4. Open the **PC network address** printed in that window on your phone. It looks like `http://192.168.1.23:8787`. Use the address beginning with your PC's private network IP, not `127.0.0.1` on the phone.
5. Enter the printed pairing code in the game. Leave the launcher window open while you play. **Ctrl+C** stops the host and invalidates all pairing tokens.

If Windows asks whether Node.js can accept connections, allow **Private networks** for your own Wi-Fi. The launcher does not change firewall settings or configure your router. A guest Wi-Fi network may prevent devices from reaching one another.

The PC host does not ask for an Ollama account or use cloud model tags. Its only inference destination is the PC's loopback Ollama service. `Start-PC.cmd` sets `OLLAMA_NO_CLOUD=1` for programs it starts; **that does not change an Ollama app that was already running**. For an additional Ollama-wide local-only setting, set the Windows user environment variable `OLLAMA_NO_CLOUD` to `1`, fully quit Ollama, and reopen it. See [Ollama's local-only FAQ](https://docs.ollama.com/faq). No environment changes are required for this host's exact local model tags.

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

## Browser/API contract

The browser stores the bearer token in `sessionStorage`, never in the save or a query string. Pairing tokens last until the host stops. The API exposes no model-install, shell, arbitrary file, tool-execution or configurable upstream endpoint.

| Request | Access | Response |
|---|---|---|
| `GET /api/host-info` | Public, same host/origin | Immediate host discovery, model choice and budget fields; availability is `null` until authenticated status is checked |
| `POST /api/pair` with `{ "code": "ABCD-1234" }` | Same-origin; limited attempts | `{ "token": "..." }` |
| `GET /api/dm/status` | `Authorization: Bearer ...` | Model availability and measured loading state |
| `POST /api/dm/generate` | Same-origin and bearer token | Text, model/digest, usage, finish reason and applied generation settings |

`ready` means Ollama is reachable and the selected weights are installed. `loaded` comes from Ollama's running-model list and is `null` if that check fails; it does not promise an already warmed model. Each generation sends **only the provided messages**. No previous server chat is appended.

Generation accepts `messages`, `maxTokens`, optional `responseFormat`, `temperature` and `seed`. Limits: 6,000 prompt characters, 8,192 context tokens, 768 output tokens, and 32 KiB request body. A conservative UTF-8 byte bound reserves room for the output and chat template. The host requests `truncate: false`, `shift: false` and `think: false`; an over-budget request fails without dropping world facts. Defaults are temperature 0.7, top-p 0.8 and presence penalty 1.5. Structured output supports JSON mode and bounded JSON schemas, including the game's intent-proposal schema. Model output still needs semantic review; correct formatting does not prove its claims true.

Requests time out after three minutes. Cancelling the browser request aborts the corresponding Ollama request. Only one generation runs at a time; another receives a busy error. Errors use `{ "error": "Explanation", "code": "STABLE_CODE" }` without internal stack traces. The game validates state changes and prose formatting; its formatting check does not establish the factual truth of generated prose.

The bridge follows Ollama's official [chat API](https://docs.ollama.com/api/chat), [installed-model API](https://docs.ollama.com/api/tags), [running-model API](https://docs.ollama.com/api/ps) and [model-pull API](https://docs.ollama.com/api/pull). Installed model tags can change when manually updated, so the game also records the observed digest and Ollama version for qualification runs.
