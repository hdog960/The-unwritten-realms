# F02 thinking diagnostic: no usable final action plan

The single authorized known-regression native diagnostic completed HTTP 200 after **189.430 seconds**, exhausted its **1,024-token** generation budget, and returned `done_reason: "length"`. Final message content was empty. The response retained 4,023 characters of model-generated thinking. The raw response and thinking are preserved separately and in the report.

The frozen engine did not apply the incomplete output. The copied prestate and resulting state are equal, with no material changes. There was no retry, warmup, reroll, extra generation, source edit, or live player-save change. This trial supplies no usable action plan for F02 and does not qualify the model or the production bridge.

## Exact comparison

The control used the final v0.8.4 F02 request for `Look at the dried food in my pack, not Mara's stew.` Its complete control response requested clarification. The candidate changed only `/think` from false to true and `/options/num_predict` from 512 to 1024. All other request fields, prompt content, JSON schema, sampling settings, model package, runtime, and copied application source were preserved. The original request representation is compact serialization of the parent report's parsed request object; the parent did not retain separate on-wire raw request bytes. The candidate's frozen bytes were sent exactly.

The parent twelve-case report finished after this diagnostic's immutable control capture. A later read-only comparison confirmed its F02 case and native control entry remained exactly equal to the capture.

## Native observations

| Measurement | Observed value |
| --- | --- |
| Model | qwen3.5:9b-official-text |
| Package digest | 10a121fb723f41ee43cba402ed84c95c2fbdc9255e1bfe282f794aa38b3da3ac |
| Runtime | Ollama 0.40.21 |
| HTTP status | 200 |
| Native calls | 1 |
| Normal stop | No: length |
| Prompt tokens | 1003 |
| Cached prompt tokens | 0 |
| Generated tokens | 1024 |
| Load duration | 16.706 seconds |
| Prompt evaluation duration | 27.518 seconds |
| Generation duration | 145.192 seconds |
| Native total duration | 189.427 seconds |
| Whole HTTP latency | 189.430 seconds |
| Final content | Empty |
| Strict parsed plan | None |
| Engine application | Not applied: incomplete model output |

The native response, including all thinking bytes, remains available for root and independent review. Model interpretation is not automatically scored. A completed HTTP request and the runner's successful evidence-recording exit do not imply a successful game interaction.

The wrapper terminated and waited for only its own server process; its receipt records server return code 0. A read-only TCP check afterward found port 11434 closed. A fresh server and zero cached prompt tokens do not establish a cold filesystem cache.

## Scope and evidence

This is one previously known regression with a changed native thinking/budget configuration. It is not an independent cohort, rescore of prior outputs, production-bridge pass, prose evaluation, or GPU/Windows performance result. The production host's output cap remains 768 tokens, below this diagnostic's 1024-token allowance.

All 50 frozen preparation/source files, including all 33 copied application source files, remained byte-identical. Eight synthetic harness scenarios and both no-GO guards passed before inference; these mock checks are preserved separately and supply no model quality evidence. An initial outer-freeze traversal omission was corrected before GO; its draft and mock evidence are preserved under preparation-drafts.

`runtime.sanitized.log` removes only the startup environment line from the private runtime log. The archive receipt records hashes of the original and sanitized logs plus the removed line number. The private environment-bearing log is intentionally excluded from the archive.
