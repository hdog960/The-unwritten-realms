# Gemma 4 12B: verified language download and text-only registration

This is a development candidate, not a qualified game model. No Gemma model load, generation, structured-output trial, game action, narration review, or Windows/iPhone measurement has been performed.

## Installed package

| Field | Verified value |
| --- | --- |
| Local model name | `gemma4:12b-official-text` |
| Local package digest | `966fa243e633fabe67102ff3d00f78173f515840337e8282bef041bb571e5c63` |
| Official source tag | `gemma4:12b-it-q4_K_M` |
| Official manifest SHA256 | `6114515d63c17436a7c0417d82820ac65ad643e2806c5a3c89cb62846436ed0b` |
| Language file bytes | 7,381,383,680 |
| Language file SHA256 | `bb722270d54346adc198f213851dbe0207e87c3ecf2a0aff4d92262726215391` |
| Stored renderer / parser | `gemma4` / `gemma4` |
| Effective renderer / parser | `gemma4-large` / `gemma4` |
| Pinned runtime | Ollama 0.40.21 |
| Required runtime in official config | 0.30.9 |
| Native generations / model loads | 0 / 0 |

The entire language file was downloaded once and read in full for SHA256 verification. Its Ollama blob is a hard link to that same file, avoiding a second 7.38 GB copy. Both existing Qwen model packages retain their previous digests. The local server wrapper has stopped.

## Exact preservation and declared omissions

The language, template, parameters, and license layers exactly match the official manifest in both byte count and SHA256. The official template is the 13-byte `{{ .Prompt }}` placeholder; the pinned runtime supplies the renderer implementation. The Apache 2.0 license bytes are included unchanged.

The image projector and speculative draft weights were intentionally not downloaded or registered. The resulting configuration is byte-identical to the official configuration with only its `draft` architecture descriptor removed. It would be inaccurate to call the whole configuration byte-identical to the original bundle.

Official parameter bytes are preserved:

```json
{"draft_num_predict":3,"temperature":1,"top_k":64,"top_p":0.95}
```

Any later candidate trial must explicitly override `draft_num_predict` to `0`, because the draft model is absent. Record all other per-request settings, including `think`, context, output limit, sampling, and schema. No default application model has been changed by this work.

## Renderer resolution and the preserved verification failure

The initial registration script incorrectly expected the effective renderer reported by `/api/show` to equal the literal stored renderer `gemma4`. Creation succeeded, retained layer and configuration checks passed, and the script then stopped on that assertion. Its original source and log are retained as `register-12b-metadata.initial.py` and `registration.log`. The raw create response was not saved before the assertion; it is not reconstructed here.

A separate read-only inspection captured version, tags, show, and loaded-model responses. Pinned `server/renderer_resolution.go`, verified against its Git blob SHA1, explains the result: stored `gemma4` resolves to `gemma4-large` when the model name contains `12b`. Both the official source tag and this derivative have that name. The parser remains `gemma4`.

Thus the effective large renderer adds its empty thought block when `think:false` is requested. Thinking discovery reports supported values `false` and `true`, with the local endpoint default `true`. Future requests should always set `think` explicitly. The earlier inference that the literal stored `gemma4` field necessarily selected the small rendering behavior was incorrect; the captured resolution source corrects it.

No re-registration, model load, or generation was needed to resolve this verifier error. `verify-12b-existing.py` performs the completed verification from saved read-only metadata and content-addressed blobs. The corrected registration recipe is supplied for reproducibility, but was not rerun over the existing model.

## Capacity evidence and limits

Saved `/api/show` metadata confirms 11,907,350,576 parameters, 48 layers, 40 sliding-window layers with window 1,024 and 8 KV heads of width 256, and 8 global-attention layers with 1 KV head of width 512. Shared KV layers are zero. These fields agree with the separately captured Google model configuration.

Assuming FP16 keys and values and a bounded sliding-window cache, the direct KV calculation is approximately 448 MiB at 8K context or 512 MiB at 12K context. This is a calculation, not a runtime allocation measurement. It excludes graph, batch, allocator, process, and other workspace memory, and does not credit possible K/V sharing optimizations. Actual memory and native compatibility remain to be tested.

The full-file hash read has touched all weight pages. Although no model has been loaded, a future first-load result must not be described as a cold filesystem-cache measurement.

## Evidence

- `download-receipt.json`: source URL, exact bytes, full SHA256, omitted layer digests, and download duration.
- `registration-plan.json` and `create-request.json`: exact derivative recipe and declared differences.
- `registration-receipt.json`: completed verification, old package preservation, effective renderer, and the original assertion correction.
- `registered-manifest.json`, `registered-config.json`, `registered-show.json`: actual installed metadata.
- `inspected-*.json`: raw read-only metadata responses captured after the failed assertion.
- `renderer_resolution.go` and `renderer-resolution-receipt.json`: exact pinned resolution behavior and Git provenance.
- `registration.runtime.log` and `inspection.runtime.log`: runtime logs with only the private startup environment map removed; original and sanitized hashes are recorded separately.
- `evidence-manifest.json`: archive and individual-file hashes. Model weights are excluded from the archive.

## Primary sources

- [Official explicit Gemma 12B quantization](https://ollama.com/library/gemma4:12b-it-q4_K_M)
- [Official registry manifest](https://registry.ollama.ai/v2/library/gemma4/manifests/12b-it-q4_K_M)
- [Official language layer](https://registry.ollama.ai/v2/library/gemma4/blobs/sha256:bb722270d54346adc198f213851dbe0207e87c3ecf2a0aff4d92262726215391)
- [Pinned renderer resolution](https://github.com/ollama/ollama/blob/v0.40.21/server/renderer_resolution.go)
- [Pinned renderer implementation](https://github.com/ollama/ollama/blob/v0.40.21/model/renderers/gemma4.go)
- [Pinned parser implementation](https://github.com/ollama/ollama/blob/v0.40.21/model/parsers/gemma4.go)
- [Google 12B architecture configuration](https://huggingface.co/google/gemma-4-12B-it/raw/main/config.json)
