import test from 'node:test';
import assert from 'node:assert/strict';
import {createLabController} from '../ai-lab.js';
import {createPCClient, PC_PROMPT_PROFILE} from '../pc-client.js';

// These are connection/lifecycle tests using HTTP or client doubles. No PC LLM
// runs here and no test-generated report is saved as real-inference evidence.
const host = {hosted: true, modelId: 'qwen3.5:9b', available: true, requiresPairing: true};
const environment = {userAgent: 'phone browser test double', hardwareConcurrency: 2, pageWebGPUAvailable: false};
const response = (body, status = 200) => new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json'}});
const tick = () => new Promise(resolve => setImmediate(resolve));

test('PC mode requires discovery and never constructs a browser worker or warms a model on connect', async () => {
  let created = 0, statusCalls = 0, generated = 0, paired = 0;
  const controller = createLabController({environment,
    createWorker() { throw new Error('PC inference must not create a WebGPU worker'); },
    createPC: () => { created++; return {
      pair: async () => { paired++; }, status: async () => { statusCalls++; return {ready: true, loaded: false, modelId: host.modelId}; },
      generate: async () => { generated++; }, cancel() {}
    }; }});
  await assert.rejects(controller.load('pc'), /Unknown/);
  assert.equal(created, 0);
  assert.equal(controller.configurePCHost({hosted: true, modelId: 'https://paid.example/model'}), false);
  assert.equal(controller.configurePCHost(host), true);
  await controller.load('pc');
  assert.equal(statusCalls, 1);
  assert.equal(paired, 0, 'an existing session can be reused without entering a code');
  assert.equal(generated, 0, 'connect is not a model warmup or benchmark run');
  assert.equal(controller.snapshot().ready.loadMs, null);
  assert.equal(controller.snapshot().ready.modelLoadedAtConnection, false);
  assert.match(controller.snapshot().status, /first test reply may also load/i);
  controller.dispose();
});

test('actual PC-client plumbing retains host provenance and durations without exporting pairing secrets', async () => {
  const requests = []; const values = new Map(); const secret = 'test-session-token-do-not-export';
  const storage = {getItem: key => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key)};
  const fetchImpl = async (url, options) => {
    requests.push({url, options});
    if (url === './api/pair') {
      assert.deepEqual(JSON.parse(options.body), {code: 'unit-pair-code'});
      return response({token: secret});
    }
    assert.equal(options.headers.Authorization, 'Bearer ' + secret);
    if (url === './api/dm/status') return response({ready: true, loaded: false, modelId: host.modelId, digest: 'test-weights-digest', ollamaVersion: 'test-version'});
    assert.equal(url, './api/dm/generate');
    const body = JSON.parse(options.body);
    assert.ok(!Object.hasOwn(body, 'profileId'));
    assert.ok(!Object.hasOwn(body, 'modelId'), 'the server configuration selects the PC model');
    assert.ok(body.maxTokens <= PC_PROMPT_PROFILE.maxOutputTokens);
    return response({text: 'A controller test reply, not a qualified model response.', modelId: host.modelId, digest: 'test-weights-digest', ollamaVersion: 'test-version', finishReason: 'stop',
      usage: {prompt_tokens: 90, completion_tokens: 20, total_tokens: 110, loadDurationMs: 150, promptEvalDurationMs: 40, evalDurationMs: 1200, totalDurationMs: 1390},
      appliedGeneration: {maxTokens: body.maxTokens, enableThinking: false}});
  };
  const controller = createLabController({environment, pcHost: host, createPC: options => createPCClient({...options, fetchImpl, storage})});
  await controller.load('pc', {pairingCode: '  unit-pair-code  '});
  assert.equal(requests.filter(x => x.url.endsWith('/generate')).length, 0);
  const report = await controller.run();
  assert.equal(report.results.length, 12);
  assert.equal(report.metadata.runtime, 'Ollama');
  assert.equal(report.metadata.runtimeVersion, 'test-version');
  assert.equal(report.metadata.modelId, host.modelId);
  assert.equal(report.metadata.modelDigest, 'test-weights-digest');
  assert.equal(report.metadata.contextTokens, PC_PROMPT_PROFILE.contextTokens);
  assert.equal(report.metadata.browserDevice.userAgent, environment.userAgent);
  assert.equal(report.metadata.device.role, 'model-compute-host');
  assert.equal(report.metadata.device.gpu, null);
  assert.equal(report.metadata.quantization, null);
  assert.equal(report.metadata.adapter, undefined);
  assert.equal(report.metadata.modelLoadMs, null, 'connection time is not model loading time');
  assert.ok(Number.isFinite(report.metadata.connectionMs));
  assert.equal(report.results[0].usage.completionTokens, 20);
  assert.deepEqual(report.results[0].appliedGeneration.backendTiming, {loadDurationMs: 150, promptEvalDurationMs: 40, evalDurationMs: 1200, totalDurationMs: 1390});
  assert.equal(report.summary.modelQualified, false);
  const exported = JSON.stringify(controller.getReport());
  assert.ok(!exported.includes(secret));
  assert.ok(!exported.includes('unit-pair-code'));
  const tokenCount = values.size;
  controller.stop();
  assert.match(controller.snapshot().status, /Ollama remains running/);
  assert.equal(values.size, tokenCount, 'disconnecting tests keeps the shared session available to the game');
  controller.dispose();
});

test('Stop during PC pairing rejects the connection and a late pair reply cannot make it ready', async () => {
  let finishPair, cancellations = 0, statusCalls = 0;
  const controller = createLabController({pcHost: host, createPC: () => ({
    pair: () => new Promise(resolve => { finishPair = resolve; }),
    status: async () => { statusCalls++; return {ready: true, modelId: host.modelId}; }, cancel() { cancellations++; }
  })});
  const connecting = controller.load('pc', {pairingCode: 'test-code'});
  const rejected = assert.rejects(connecting, {name: 'AbortError'});
  controller.stop(); await rejected;
  finishPair({token: 'late-test-token'}); await tick();
  assert.equal(statusCalls, 0);
  assert.equal(cancellations, 1);
  assert.equal(controller.snapshot().phase, 'idle');
  assert.equal(controller.snapshot().ready, null);
  controller.dispose();
});

test('an unavailable PC model fails once and requires an explicit reconnect', async () => {
  let statusCalls = 0, cancellations = 0;
  const controller = createLabController({pcHost: host, createPC: () => ({
    status: async () => { statusCalls++; return {ready: false, modelId: host.modelId}; }, cancel() { cancellations++; }
  })});
  await assert.rejects(controller.load('pc'), /not ready/);
  await tick();
  assert.equal(statusCalls, 1); assert.equal(cancellations, 1);
  assert.equal(controller.snapshot().phase, 'error');
  await assert.rejects(controller.run(), /Load a model/);
  controller.dispose();
});

test('PC generation cancellation retains earlier output and aborts only this page client', async () => {
  let calls = 0, cancellations = 0, finishLate, pendingStarted;
  const pending = new Promise(resolve => { pendingStarted = resolve; });
  const controller = createLabController({pcHost: host, createPC: () => ({
    status: async () => ({ready: true, modelId: host.modelId}),
    generate: async () => {
      if (++calls === 1) return {text: 'Completed mock reply.', modelId: host.modelId};
      pendingStarted(); return new Promise(resolve => { finishLate = resolve; });
    }, cancel() { cancellations++; }, forget() { throw new Error('The lab must not forget the game session'); }
  })});
  await controller.load('pc');
  const running = controller.run(); await pending;
  assert.equal(controller.getReport().results.length, 1);
  controller.stop(); const report = await running;
  assert.equal(report.completed, false); assert.equal(report.stoppedReason, 'cancelled');
  assert.equal(report.results[0].rawOutput, 'Completed mock reply.');
  assert.equal(calls, 2); assert.equal(cancellations, 1);
  finishLate({text: 'Late mock answer.', modelId: host.modelId}); await tick();
  assert.deepEqual(controller.getReport().results, report.results);
  controller.dispose();
});

test('PC model identity, changed weights and transport failures stop before another request', async () => {
  for (const failure of ['model', 'digest', 'transport']) {
    let calls = 0, cancellations = 0;
    const controller = createLabController({pcHost: host, createPC: () => ({
      status: async () => ({ready: true, modelId: host.modelId, digest: 'original'}),
      generate: async () => {
        calls++;
        if (failure === 'transport') throw new TypeError('Failed to fetch the PC host');
        return {text: 'A mock reply.', modelId: failure === 'model' ? 'qwen3.5:4b' : host.modelId, digest: failure === 'digest' ? 'changed' : 'original'};
      }, cancel() { cancellations++; }
    })});
    await controller.load('pc'); const report = await controller.run();
    assert.equal(calls, 1, failure); assert.equal(cancellations, 1, failure);
    assert.equal(report.completed, false); assert.equal(report.stoppedReason, 'fatal-generation-error');
    assert.equal(report.results.length, 1); assert.ok(report.results[0].error);
    controller.dispose();
  }
});

test('the PC timeout is recorded separately and does not silently move to a browser model', async () => {
  let cancellations = 0, created = 0;
  const controller = createLabController({pcHost: host, pcGenerationTimeoutMs: 5,
    createWorker() { throw new Error('No automatic fallback model'); },
    createPC: () => { created++; return {status: async () => ({ready: true, modelId: host.modelId}), generate: () => new Promise(() => {}), cancel() { cancellations++; }}; }});
  await controller.load('pc'); const report = await controller.run();
  assert.equal(report.stoppedReason, 'timeout');
  assert.equal(report.metadata.generationTimeoutMs, 5);
  assert.equal(report.results[0].error.name, 'BenchmarkTimeout');
  assert.equal(cancellations, 1); assert.equal(created, 1);
  assert.equal(controller.snapshot().phase, 'error');
  controller.dispose();
});
