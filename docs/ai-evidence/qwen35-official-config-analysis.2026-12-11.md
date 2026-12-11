# Qwen 3.5 official-configuration comparison

This is a known-regression diagnostic. It must not replace, reroll or rescore earlier results, and it is not model qualification.

## Verified packaging difference

The previous imported text-only package is `qwen3.5:9b`, digest `a837c4027bac64ba7253a9fba38745768c39baf3e4000423a4a180f09fa3bcb8`. Its config declares the architecture and quantization but has no explicit renderer, parser or minimum-version fields. Recorded preflight returns `template_source: gguf_chat_template`. The pinned Ollama0.40.21 serving code therefore selects its llama.cpp native Chat/Jinja path.

The official registry package's config, verified against SHA256 `08f9698c1116d2ba3d2c1751f6e98919823e13bb28ff5eb7451c7bc9b40907c5`, explicitly declares `renderer: qwen3.5`, `parser: qwen3.5`, and `requires: 0.30.0`. The serving code selects Ollama-rendered Completion with its built-in Qwen35 parser and structured-output framing.

A separate text-only derivative, `qwen3.5:9b-official-text`, was registered without generation. Its digest is `10a121fb723f41ee43cba402ed84c95c2fbdc9255e1bfe282f794aa38b3da3ac`. Its **config bytes match the official config exactly**, and its language weight, template, parameters and license layer digests also match the official package. Only the image projector is omitted. The old imported tag and digest remain unchanged.

The new `/api/show` reports explicit renderer/parser `qwen3.5` and thinking values `[false,true]`, default `true`. Registration had zero loaded models before and after and zero generation calls. Full receipts and native show response are preserved.

## Actual prompt-byte check

Two `_debug_render_only: true` requests were issued for the frozen REG-H04 request, first under the old imported package and then the new official-config derivative. The sole request additions were the debug flag and, for the candidate, its model name. The pinned runtime implementation returns before completion/generation in both serving paths.

Both rendered prompts were byte-identical. Full prompt bytes, raw responses, loaded-model state and timings are in `render-comparison.json`, `render-*-response.json`, and `render-*-prompt.txt`. The responses report no generated tokens. The calls load/tokenize the model, so they are not latency warmups to be hidden from a later report. A new wrapper starts the future diagnostic with no loaded model, but filesystem cache can remain warm; do not describe latency as cold.

Source inspection predicts the same short-turn think=false suffix `<think>\n\n</think>\n\n`. The observed complete prompt identity confirms that this specific failure cannot be attributed to different prompt text. The native Chat/Jinja and built-in Completion/parser paths remain different; their decoding/grammar behavior is not proven equivalent by a render-only request.

## Frozen generation comparison

`protocol.json` selects exactly REG-H04 and NEW-02 from `../action-next-eval/action-source-v2-live-20261210.json`, source commit `b921e2dbc55c4dab71faf314cd0ca5c71fd700fa`. Original native requests and candidate requests are saved separately. Replacing only the candidate's model field reconstructs each original object exactly. Messages, schema, sampling parameters, context and output limits are unchanged.

There are at most two native generations, one per case, no warmups, retries or rerolls. Any native/transport error stops the run. Each call has a 240-second full HTTP deadline implemented with Node's HTTP client, avoiding implicit fetch header deadlines. Invalid model JSON is retained as a quality result; it does not silently cause a retry. The runner refuses to overwrite an existing results directory.

Run `node run-diagnostic.mjs` without flags to verify the freeze and print preparation status without any server calls. The inference owner must explicitly approve before `--go`. The runner checks runtime0.40.21, both package digests, official renderer/parser, thinking metadata and the absence of a loaded model before generating. It preserves all raw response bytes and final text and requires independent semantic review.

The owner independently verified the frozen requests and authorized the run. It completed with two HTTP200 normal-stop responses and unchanged frozen files. REG-H04 still selected the excluded chain (76.948seconds). NEW-02 returned an empty clarification instead of observing the named carried blade (57.539seconds). Requested-action fulfillment is therefore 0/2. No plans were applied to game state in this direct native experiment. `assessment.json` is a separate semantic assessment; raw native responses and the runner report remain unchanged. Registration and both render-only calls also remain preserved.

## Pinned source evidence

Captured source is under `../gemma-candidates/ollama-source/`, with Git blob receipts in `ollama-source-receipt.json` and `ollama-resolution-receipt.json`. Source hashes were checked against GitHub's blobs.

- `server/routes.go`: `parserNameForModel`, `chatModeForModel`, `usesOllamaRenderedChat`, `handleNativeChat`, and the rendered-chat completion branch.
- `server/model_thinking.go`: metadata is resolved from an explicit renderer; the GGUF-template-only route can have no thinking metadata while still supporting thinking behavior.
- `model/renderers/qwen35.go`: request-controlled thinking and the closed empty think block for false.
- `model/parsers/qwen35.go`: explicit thinking/content states, thinking close token and tool marker preservation.
- `server/create.go` and `api/types.go`: explicit create request fields prevent guessing the renderer/parser during GGUF import.

Primary URLs:

- https://registry.ollama.ai/v2/library/qwen3.5/blobs/sha256:08f9698c1116d2ba3d2c1751f6e98919823e13bb28ff5eb7451c7bc9b40907c5
- https://github.com/ollama/ollama/blob/v0.40.21/server/routes.go
- https://github.com/ollama/ollama/blob/v0.40.21/server/model_thinking.go
- https://github.com/ollama/ollama/blob/v0.40.21/model/renderers/qwen35.go
- https://github.com/ollama/ollama/blob/v0.40.21/model/parsers/qwen35.go

Qwen's model card supports disabling thinking with backend-specific API controls and explicitly says `/think` and `/nothink` soft switches are unsupported for Qwen3.5. Our native requests already use top-level Ollama `think:false`; no evidence here shows that this field was ignored. Original imported-package results remain valid records of that exact tested configuration, with the correct limitation that they were not the full official package serving path.
