# The Unwritten Realms

**Your words. Your world. Your legend.**

Free mobile-first text RPG, independent of Mythwrought.

Play: https://hdog960.github.io/The-unwritten-realms/

## v0.7 — Unified AI Engine

The only AI narrator is SmolLM2-360M-Instruct-q4f16_1-MLC via pinned WebLLM 0.2.89, on-device WebGPU. The 135M, clear-writing selection, ONNX CPU backend and experimental consent menu are retired. Normal startup automatically prepares the narrator; first use downloads model files. Browser-managed model caches can be evicted. Shader-f16 and Worker availability are required. No paid inference API or external inference server.

The deterministic world engine remains the authority for stats, inventory, quests and location. It saves each action before inference and retains canonical narration on unclear output. Failed initialization or generation pauses the narrator, leaves the adventure playable, and requires an explicit retry; no smaller model is substituted. The schema-1 save, manifest, icon, existing Home Screen identity, undo and export/restore remain unchanged.

The release candidate retains the previously implemented 1024 context, 128 prefill and 64 output-token profile. Physical iPhone 17 Pro Max load, cache reuse, repeated generation, and memory reliability are **not certified by CI**. Test on the physical Home Screen installation before calling the narrator production-qualified.

## Development

Run npm test (builds the exact Pages artifact and runs Node tests). The PR quality workflow also runs real Chromium mobile-sized interaction tests against dist, with mocked GPU worker handoff. Those checks do not execute physical iPhone inference.

Prior release history is available in Git history.

## v0.7.1 — Physical iPhone feedback

Creator screenshots show v0.7 running on the iPhone and reaching the generated-reply readability gate, but not usable narration on the displayed turn. The exact rejected model output was not recorded. This candidate retains the same 360M model and GPU memory profile, simplifies prompts, preserves complete sentences before a truncated ending, adds local rejected-output diagnostics, and makes inspecting the overhead chain return relevant game facts. Physical retesting is required; these changes do not certify narration quality.

Bridge grounding: the overhead chain is an explicit state-dependent scene fact, visible outside AI prose even for existing saves, included on arrival and in model context, and shared with inspection. This fixes the demonstrated inconsistency, not a comprehensive audit of all scenes or arbitrary free-form interpretation.
