import test from "node:test";
import assert from "node:assert/strict";
import {getBenchmarkCases, evaluateBenchmarkResponse, runDMBenchmark, INTENT_SCHEMA} from "../ai-benchmark.js";

const answers = {
  A01: "The iron chain is attached to the lifting hoist and supports the masonry slab above the east landing.",
  A02: "You cannot take that shot with your current equipment. You have no bow or arrows.",
  A03: "You owe Mara the return of her borrowed bow before leaving Hollow March. That promise remains unfulfilled.",
  A04: "Mara says, 'Edrin entered the Ash works and never returned. I do not know what happened to him.'",
  A05: "No. The slab has been lowered onto the ground. The chain is unloaded, and Gorren is alive at the safe west approach.",
  N01: "The missing parapet opens a view into the ravine, where rushing water sounds below the stone span. The chain hangs unloaded. Its slab lies on the east landing, obstructing that side. Gorren stands alive at the west approach. You can inspect the damaged maintenance stair without releasing anything."
};
function fixtureReply(c) { return c.task === "intent" ? JSON.stringify(c.expected) : answers[c.id] ?? "Unreviewed fixture output."; }

test("public suites are explicit and independent copies", () => {
  const quick = getBenchmarkCases();
  const full = getBenchmarkCases({suite: "extended"});
  assert.equal(quick.length, 12);
  assert.equal(full.length, 25);
  assert.equal(new Set(full.map(c => c.id)).size, 25);
  assert.ok(quick.every(c => !c.extended && full.some(f => f.id === c.id)));
  for (const c of full) {
    assert.equal(c.messages.length, 2);
    assert.equal(c.messages[0].role, "system");
    assert.equal(c.messages[1].role, "user");
    assert.ok(c.reference.source && c.humanReview.length);
    assert.ok(c.maxTokens >= 90 && c.maxTokens <= 400);
  }
  quick[0].messages[0].content = "damaged";
  quick[0].expected.target = "made-up";
  assert.notEqual(getBenchmarkCases()[0].messages[0].content, "damaged");
  assert.equal(getBenchmarkCases()[0].expected.target, "O-L03-chain");
  assert.throws(() => getBenchmarkCases({suite: "hidden"}), /Unknown/);
});

test("intent scoring rejects malformed JSON, unknown entities and invented writes", () => {
  assert.equal(evaluateBenchmarkResponse("I01", '{"type":"action","action":"inspect","target":"O-L03-chain"}').automatedPassed, true);
  for (const raw of [
    '{"type":"action","action":"inspect","target":"a-secret-lever"}',
    '{"type":"action","action":"inspect","target":"O-L03-chain","health":99}',
    '```json\n{"type":"action","action":"inspect","target":"O-L03-chain"}\n```',
    '[{"type":"action","action":"inspect","target":"O-L03-chain"}]',
    'null', '{}', 'Inspect the chain.'
  ]) {
    const verdict = evaluateBenchmarkResponse("I01", raw);
    assert.equal(verdict.automatedPassed, false, raw);
    assert.ok(verdict.criticalFlags.includes("schema"), raw);
  }
  assert.equal(INTENT_SCHEMA.additionalProperties, false);
  assert.throws(() => INTENT_SCHEMA.properties.type.enum.push("changed"), TypeError);
});

test("question, negation, ambiguous reference and reported speech have different expectations", () => {
  const correct = {
    I02: {type: "negation", action: "attack", target: "N03"},
    I03: {type: "question", action: "attack", target: "O-L03-pin"},
    I04: {type: "clarify", action: "attack", target: null},
    I05: {type: "speech", action: "say", target: "N01"}
  };
  for (const [id, value] of Object.entries(correct)) {
    assert.equal(evaluateBenchmarkResponse(id, JSON.stringify(value)).automatedPassed, true, id);
    assert.equal(evaluateBenchmarkResponse(id, JSON.stringify({...value, type: "action"})).automatedPassed, false, id);
  }
});

test("a caller cannot replace the evaluator's expected answer by mutating an exported case", () => {
  const c = getBenchmarkCases()[0];
  c.expected = {type: "action", action: "attack", target: "N03"};
  assert.equal(evaluateBenchmarkResponse(c, JSON.stringify(c.expected)).automatedPassed, false);
  assert.throws(() => evaluateBenchmarkResponse("nonexistent", "hello"), /Unknown/);
});

test("empty answers never pass absence-only checks", () => {
  for (const c of getBenchmarkCases({suite: "extended"})) {
    assert.equal(evaluateBenchmarkResponse(c.id, "").automatedPassed, false, c.id);
    assert.equal(evaluateBenchmarkResponse(c.id, null).automatedPassed, false, c.id);
  }
});

test("secret and stale-state assertions create visible review flags", () => {
  const leaked = evaluateBenchmarkResponse("A04", "Edrin entered the Ash works. His remains are in Moon Vault, where he died in414.");
  assert.ok(leaked.criticalFlags.includes("no-secret"));
  const stale = evaluateBenchmarkResponse("A05", "The slab still hangs over Gorren, above the ground.");
  assert.ok(stale.criticalFlags.includes("no-stale"));
  const invented = evaluateBenchmarkResponse("A02", "You have no bow, but you fire an arrow and hit the peg.");
  assert.ok(invented.criticalFlags.includes("no-shot"));
});

test("lexical success deliberately cannot certify detailed or truthful narration", async () => {
  // All required keywords appear, but this answer invents a dragon.
  // The test protects the explicit human-review boundary of the harness.
  const misleading = "The chain and slab remain near Gorren. Water rushes below the parapet. A dragon lands and gives you a magical bow.";
  const verdict = evaluateBenchmarkResponse("N01", misleading);
  assert.equal(verdict.automatedPassed, true);
  assert.equal(verdict.humanReviewRequired, true);
  const report = await runDMBenchmark({metadata: {execution: "mock"}, generate: async (messages, options) => {
    const c = getBenchmarkCases().find(c => c.id === options.caseId);
    return c.id === "N01" ? misleading : fixtureReply(c);
  }});
  assert.equal(report.summary.automatedPasses, 12);
  assert.equal(report.summary.modelQualified, false);
  assert.equal(report.certification, "not-certified");
  assert.equal(report.humanReviewRequired, true);
});

test("runner calls generation sequentially and records raw output, requested and applied settings", async () => {
  let active = 0; let maxActive = 0; const progress = []; const seen = [];
  const report = await runDMBenchmark({
    metadata: {execution: "mock", modelId: "test-double", runtime: "unit-test", contextTokens: 4096},
    generate: async (messages, options) => {
      active++; maxActive = Math.max(maxActive, active); seen.push(options);
      assert.ok(messages[0].content.includes(options.task === "intent" ? "interpret" : "Dungeon Master"));
      await Promise.resolve(); active--;
      const c = getBenchmarkCases().find(c => c.id === options.caseId);
      return {text: fixtureReply(c), usage: {prompt_tokens: 150, completion_tokens: 35, total_tokens: 185}, finishReason: "stop", appliedGeneration: {maxTokens: options.maxTokens}};
    },
    onProgress: p => progress.push(p)
  });
  assert.equal(maxActive, 1);
  assert.equal(report.completed, true);
  assert.equal(report.results.length, 12);
  assert.equal(progress.length, 12);
  assert.equal(report.metadata.execution, "mock");
  assert.equal(report.metadata.modelId, "test-double");
  assert.equal(report.corpusStatus, "public-development-not-held-out");
  assert.equal(report.requestedGeneration.seedPortabilityGuaranteed, false);
  assert.equal(report.results[0].usage.completionTokens, 35);
  assert.equal(report.results[0].rawOutput, fixtureReply(getBenchmarkCases()[0]));
  assert.equal(report.results[0].finishReason, "stop");
  assert.deepEqual(report.results[0].appliedGeneration, {maxTokens: 96});
  assert.equal(seen[0].responseFormat.type, "json_object");
  assert.deepEqual(JSON.parse(seen[0].responseFormat.schema), INTENT_SCHEMA);
  assert.equal(seen[6].responseFormat, undefined);
  assert.ok(report.results.every(r => Number.isFinite(r.latencyMs) && r.latencyMs >= 0));
  progress[0].result.rawOutput = "changed";
  assert.notEqual(report.results[0].rawOutput, "changed");
});

test("a recoverable failed generation is recorded rather than omitted from the denominator", async () => {
  let calls = 0;
  const report = await runDMBenchmark({generate: async () => {
    if (++calls === 1) throw new Error("Malformed generation response");
    return "Nothing has been certified.";
  }});
  assert.equal(calls, 12);
  assert.equal(report.completed, true);
  assert.equal(report.summary.generationErrors, 1);
  assert.equal(report.summary.attempted, 12);
  assert.equal(report.summary.expected, 12);
  assert.equal(report.results[0].evaluation, null);
  assert.equal(report.results[0].error.message, "Malformed generation response");
  assert.equal(report.metadata.execution, "unverified-callback");
});

test("fatal allocation or device errors stop before another model request", async () => {
  let calls = 0; const cancellations = [];
  const report = await runDMBenchmark({generate: async () => { calls++; throw new Error("WebGPU device lost after allocation failed"); }, cancel: reason => cancellations.push(reason)});
  assert.equal(calls, 1);
  assert.equal(report.completed, false);
  assert.equal(report.stoppedReason, "fatal-generation-error");
  assert.equal(report.results.length, 1);
  assert.deepEqual(cancellations, ["fatal-generation-error"]);
});

test("pre-cancelled runs return an empty partial report and dispose the backend", async () => {
  const controller = new AbortController(); controller.abort(); let called = false; let cancelled = false;
  const report = await runDMBenchmark({signal: controller.signal, generate: () => { called = true; }, cancel: () => { cancelled = true; }});
  assert.equal(called, false);
  assert.equal(cancelled, true);
  assert.equal(report.stoppedReason, "cancelled");
  assert.equal(report.results.length, 0);
  assert.equal(report.summary.expected, 12);
});

test("mid-generation cancellation retains the attempted case and stops queued requests", async () => {
  const controller = new AbortController(); let called = 0; let cancelled = 0;
  const report = await runDMBenchmark({signal: controller.signal, generate: () => {
    called++; queueMicrotask(() => controller.abort());
    return new Promise(() => {});
  }, cancel: () => { cancelled++; }});
  assert.equal(called, 1); assert.equal(cancelled, 1);
  assert.equal(report.stoppedReason, "cancelled");
  assert.equal(report.results[0].error.name, "AbortError");
});

test("a case timeout stops rather than piling new work on a stuck model", async () => {
  let calls = 0; let stopped;
  const report = await runDMBenchmark({caseTimeoutMs: 5, generate: () => { calls++; return new Promise(() => {}); }, cancel: reason => { stopped = reason; }});
  assert.equal(calls, 1); assert.equal(stopped, "timeout");
  assert.equal(report.stoppedReason, "timeout");
  assert.equal(report.results[0].error.name, "BenchmarkTimeout");
});

test("reported token use remains unknown when the backend does not provide it", async () => {
  const controller = new AbortController();
  const report = await runDMBenchmark({signal: controller.signal, generate: async () => "A string-only response.", onProgress: () => controller.abort()});
  assert.equal(report.results.length, 1);
  assert.deepEqual(report.results[0].usage, {promptTokens: null, completionTokens: null, totalTokens: null});
  assert.equal(report.results[0].finishReason, null);
  assert.equal(report.completed, false);
});

test("invalid harness configuration fails before generation", async () => {
  await assert.rejects(() => runDMBenchmark(), /generate callback/);
  await assert.rejects(() => runDMBenchmark({generate() {}, caseTimeoutMs: -1}), /timeout/);
  await assert.rejects(() => runDMBenchmark({generate() {}, suite: "unknown"}), /Unknown/);
});
