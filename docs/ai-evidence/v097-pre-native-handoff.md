# v0.9.7 pre-native handoff

**Native qualification: NOT RUN.** The user redirected work to the Business Codex handoff before the planned Qwen run. All **10 known and 6 fresh submissions remain unrun**. This is a development checkpoint, not a completed full-pipeline evidence archive or an AI-quality result.

[Download the portable capsule](v097-pre-native-handoff.zip) · [File hashes and contents](v097-pre-native-handoff.manifest.json)

The capsule preserves the exact frozen evaluation, runtime manifest, full Node receipt/log, matching Windows preparation/build/browser evidence, and runtime-publication record. The Node suite passed **967/967**; the Windows gate passed using explicit model doubles and **zero native inference calls**. These checks establish application readiness for the planned evaluation, not model quality.

Runtime stays pinned to commit **8624157d04e8c25446104a9ffd2b957a96709689**, tree **e74ccc8680293b8b459a7e1978ca725491eb700c**, with 42-file aggregate SHA256 **1dcc7f2f0522268b8ee1f7d8f02a7f3476bd500de413a4e2da77e070b788afd1**. Runtime source is omitted because it is already in Git.

Extract into a new directory and follow its README. The included helper reconstructs the 42 files from the exact Git objects and verifies their hashes. The binder already supports relocation; no frozen paths or manifest bytes need editing. Reconstruction and the portable read-only binder check were verified without running the game, browser or model.

The independent evaluator has seen the fresh cases after the source freeze; implementation owners had not seen them before that freeze. Future changes after fixture exposure must treat them as known.

**ZIP:** 165,017 bytes; SHA256 **558ab7a45320e8a9532a1e14eb9052a7f8eabcf8db0b411223b294d7e22dc775**. No private codes, credentials, native stdout/stderr, dependencies or runtime source are included. Creating and publishing this capsule does not run native evaluation or install a new game build.
