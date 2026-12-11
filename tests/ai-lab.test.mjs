import test from 'node:test';
import assert from 'node:assert/strict';
import {collectLabEnvironment, createLabController} from '../ai-lab.js';
import {getModelProfile, MODEL_PROFILES, WEBLLM_VERSION} from '../mobile-llm.js';
import {getBenchmarkCases} from '../ai-benchmark.js';

// Worker doubles validate the actual controller, cancellation and report plumbing.
// These tests never run an LLM, measure device performance or qualify a model.
const environment = {userAgent: 'unit-test worker double', platform: 'test', pageWebGPUAvailable: true};
const tick = () => new Promise(resolve => setImmediate(resolve));
class WorkerDouble {
  constructor(url, options, respond) {
    this.url = url; this.options = options; this.respond = respond;
    this.messages = []; this.terminated = false;
  }
  postMessage(data) {
    if (this.terminated) throw new Error('Posting to a terminated worker');
    this.messages.push(structuredClone(data));
    this.respond?.(this, data);
  }
  emit(data) { this.onmessage?.({data}); }
  terminate() { this.terminated = true; }
}
function setup(options = {}) {
  const workers = []; const changes = [];
  const {respond, ...controllerOptions} = options;
  const controller = createLabController({environment,
    createWorker: (url, settings) => { const worker = new WorkerDouble(url, settings, respond); workers.push(worker); return worker; },
    onChange: state => changes.push(state), ...controllerOptions});
  return {controller, workers, changes};
}
async function makeReady(fixture, profileId = 'smol360') {
  const pending = fixture.controller.load(profileId); const worker = fixture.workers.at(-1);
  const profile = getModelProfile(profileId);
  worker.emit({type: 'ready', model: profile.modelId, profileId, runtime: WEBLLM_VERSION,
    device: {vendor: 'test-adapter', maxStorageBufferBindingSize: 12345}});
  await pending; return worker;
}
function mockReply(worker, request, text = 'A mock reply for controller testing.') {
  const profileId = worker.messages.find(m => m.type === 'init').profileId;
  queueMicrotask(() => worker.emit({type: 'generated', id: request.id, text,
    modelId: getModelProfile(profileId).modelId, usage: {prompt_tokens: 90, completion_tokens: 17, total_tokens: 107},
    finishReason: 'stop', appliedGeneration: {maxTokens: Math.min(request.options.maxTokens, getModelProfile(profileId).maxOutputTokens)}}));
}

test('the lab is idle until explicit load and rejects unknown model identities', async () => {
  const f = setup();
  assert.equal(f.workers.length, 0);
  assert.equal(f.controller.getReport(), null);
  await assert.rejects(f.controller.run(), /Load a model/);
  await assert.rejects(f.controller.load('remote-paid-model'), /Unknown/);
  assert.equal(f.workers.length, 0);
  const loading = f.controller.load('smol360');
  const rejection = assert.rejects(loading, /identity did not match/);
  f.workers[0].emit({type: 'ready', model: 'wrong-model', profileId: 'smol360'});
  await rejection;
  assert.equal(f.workers[0].terminated, true);
  assert.equal(f.controller.snapshot().phase, 'error');
  await tick(); assert.equal(f.workers.length, 1, 'a failed load must not trigger a retry');
  f.controller.dispose();
});

test('replacing a pending load terminates it and ignores its late ready message', async () => {
  const f = setup();
  const first = f.controller.load('smol360');
  const rejected = assert.rejects(first, {name: 'AbortError'});
  const oldWorker = f.workers[0]; const oldHandler = oldWorker.onmessage;
  const candidateId = Object.keys(MODEL_PROFILES).at(-1);
  const next = f.controller.load(candidateId); const current = f.workers[1];
  assert.equal(oldWorker.terminated, true);
  oldHandler({data: {type: 'ready', model: getModelProfile().modelId, profileId: 'smol360'}});
  assert.equal(f.controller.snapshot().phase, 'loading');
  current.emit({type: 'progress', percent: 44, file: 'Downloading test weights'});
  assert.equal(f.controller.snapshot().progress, 44);
  current.emit({type: 'ready', model: getModelProfile(candidateId).modelId, profileId: candidateId, runtime: WEBLLM_VERSION});
  await Promise.all([rejected, next]);
  assert.equal(f.controller.snapshot().ready.profileId, candidateId);
  assert.equal(current.url, './ai-worker.js?v=090');
  assert.deepEqual(current.options, {type: 'module'});
  assert.deepEqual(current.messages[0], {type: 'init', profileId: candidateId});
  f.controller.dispose();
});

test('load failure and load inactivity release resources without an automatic retry', async () => {
  const f = setup();
  const loading = f.controller.load('smol360'); const rejected = assert.rejects(loading, /GPU-04/);
  f.workers[0].emit({type: 'error', message: 'GPU-04: shader-f16 unavailable'});
  await rejected;
  assert.equal(f.workers[0].terminated, true);
  assert.equal(f.controller.snapshot().ready, null);
  assert.match(f.controller.snapshot().status, /shader-f16/);
  f.controller.dispose();
  const timed = setup({loadTimeoutMs: 5});
  await assert.rejects(timed.controller.load('smol360'), /No model-loading progress/);
  assert.equal(timed.workers[0].terminated, true);
  await tick(); assert.equal(timed.workers.length, 1);
  timed.controller.dispose();
});

test('the complete mock suite preserves provenance, raw replies and actual generation settings', async () => {
  const f = setup({respond: (worker, request) => { if (request.type === 'generate') mockReply(worker, request); }});
  const profileId = Object.keys(MODEL_PROFILES).at(-1);
  const worker = await makeReady(f, profileId);
  const report = await f.controller.run('quick');
  assert.equal(report.completed, true);
  assert.equal(report.results.length, 12);
  assert.equal(report.caseDefinitions.length, 12);
  assert.deepEqual(report.caseDefinitions[0].messages, getBenchmarkCases()[0].messages);
  assert.equal(report.metadata.modelId, getModelProfile(profileId).modelId);
  assert.equal(report.metadata.runtimeVersion, WEBLLM_VERSION);
  assert.equal(report.metadata.contextTokens, getModelProfile(profileId).contextTokens);
  assert.equal(report.metadata.device.userAgent, environment.userAgent);
  assert.equal(report.metadata.adapter.vendor, 'test-adapter');
  assert.equal(report.metadata.secretOrSaveDataUsed, false);
  assert.match(report.metadata.provenanceNote, /not physical-device certification/);
  assert.equal(report.certification, 'not-certified');
  assert.equal(report.summary.modelQualified, false);
  assert.equal(report.humanReviewRequired, true);
  assert.equal(report.results[0].usage.completionTokens, 17);
  assert.equal(report.results[0].finishReason, 'stop');
  assert.equal(report.results[0].rawOutput, 'A mock reply for controller testing.');
  assert.equal(report.results[0].appliedGeneration.maxTokens, 96);
  const requests = worker.messages.filter(m => m.type === 'generate');
  assert.equal(requests.length, 12);
  assert.ok(!Object.hasOwn(requests[0].options, 'signal'), 'AbortSignal is not cloneable worker protocol data');
  assert.equal(requests[0].options.responseFormat.type, 'json_object');
  assert.equal(requests[6].options.responseFormat, undefined);
  assert.equal(requests[0].options.seed, 73);
  assert.equal(f.controller.snapshot().phase, 'ready');
  f.controller.setReviewNotes('Mock fixture only; no model was tested.');
  const exported = f.controller.getReport();
  assert.equal(exported.userReviewNotes, 'Mock fixture only; no model was tested.');
  exported.results[0].rawOutput = 'changed';
  assert.notEqual(f.controller.getReport().results[0].rawOutput, 'changed');
  f.controller.dispose();
});

test('stopping a pending reply keeps completed cases, records cancellation and ignores later output', async () => {
  let requests = 0; let stopPending;
  const waiting = new Promise(resolve => { stopPending = resolve; });
  const f = setup({respond: (worker, request) => {
    if (request.type !== 'generate') return;
    if (++requests === 1) mockReply(worker, request, 'Completed before cancellation.');
    else stopPending({worker, request, lateHandler: worker.onmessage});
  }});
  const worker = await makeReady(f);
  const running = f.controller.run();
  await assert.rejects(f.controller.run(), /current operation/);
  const late = await waiting;
  assert.equal(f.controller.getReport().results.length, 1, 'partial export exists before stopping');
  f.controller.stop();
  const report = await running;
  assert.equal(report.completed, false);
  assert.equal(report.stoppedReason, 'cancelled');
  assert.equal(report.results[0].rawOutput, 'Completed before cancellation.');
  assert.equal(report.results[1].error.name, 'AbortError');
  assert.equal(worker.terminated, true);
  assert.equal(requests, 2);
  late.lateHandler({data: {type: 'generated', id: late.request.id, text: 'Late answer must not become a success.'}});
  assert.deepEqual(f.controller.getReport().results, report.results);
  assert.equal(f.controller.snapshot().phase, 'idle');
  f.controller.dispose();
});

test('cancelling at the last progress callback cannot label a run completed', async () => {
  let controller;
  const f = setup({respond: (worker, request) => { if (request.type === 'generate') mockReply(worker, request); },
    onChange: state => { if (state.phase === 'running' && state.report?.results.length === 12) controller.stop(); }});
  controller = f.controller;
  await makeReady(f);
  const report = await controller.run();
  assert.equal(report.results.length, 12);
  assert.equal(report.completed, false);
  assert.equal(report.stoppedReason, 'cancelled');
  assert.equal(report.summary.modelQualified, false);
  controller.dispose();
});

test('fatal device errors stop the suite; ordinary generation errors remain visible and allow later cases', async () => {
  let count = 0;
  const f = setup({respond: (worker, request) => {
    if (request.type !== 'generate') return;
    count++;
    queueMicrotask(() => worker.emit({type: 'error', id: request.id, message: 'WebGPU device lost after allocation failed'}));
  }});
  const worker = await makeReady(f);
  const report = await f.controller.run();
  assert.equal(count, 1);
  assert.equal(report.stoppedReason, 'fatal-generation-error');
  assert.equal(report.completed, false);
  assert.equal(report.results[0].error.message, 'WebGPU device lost after allocation failed');
  assert.equal(worker.terminated, true);
  assert.equal(f.controller.snapshot().phase, 'error');
  f.controller.dispose();

  count = 0;
  const recoverable = setup({respond: (current, request) => {
    if (request.type !== 'generate') return;
    if (++count === 1) queueMicrotask(() => current.emit({type: 'error', id: request.id, message: 'Required facts exceed the context budget; no facts were truncated.'}));
    else mockReply(current, request);
  }});
  await makeReady(recoverable);
  const completed = await recoverable.controller.run();
  assert.equal(completed.completed, true);
  assert.equal(completed.summary.generationErrors, 1);
  assert.equal(completed.results.length, 12);
  assert.match(completed.results[0].error.message, /context budget/);
  assert.equal(recoverable.workers[0].terminated, false);
  recoverable.controller.dispose();
});

test('a generation deadline terminates its worker and exports a partial timeout report', async () => {
  const f = setup({generationTimeoutMs: 5});
  const worker = await makeReady(f);
  const report = await f.controller.run();
  assert.equal(report.completed, false);
  assert.equal(report.stoppedReason, 'timeout');
  assert.equal(report.results.length, 1);
  assert.equal(report.results[0].error.name, 'BenchmarkTimeout');
  assert.equal(report.metadata.generationTimeoutMs, 5);
  assert.equal(worker.messages.filter(m => m.type === 'generate').length, 1);
  assert.equal(worker.terminated, true);
  f.controller.dispose();
});

test('a queued replacement load stays cancelled if Stop is clicked before the old run settles', async () => {
  const f = setup();
  await makeReady(f);
  const running = f.controller.run();
  await tick();
  const replacement = f.controller.load('qwen08');
  const rejected = assert.rejects(replacement, {name: 'AbortError'});
  f.controller.stop();
  await Promise.all([running, rejected]);
  assert.equal(f.workers.length, 1, 'Stop must not be followed by a surprise new download');
  assert.equal(f.controller.snapshot().phase, 'idle');
  f.controller.dispose();
});

test('leaving or disposing the page stops computation and keeps the latest partial export available', async () => {
  const f = setup();
  await makeReady(f);
  const running = f.controller.run();
  await tick();
  f.controller.stop('page-hidden');
  const partial = await running;
  assert.equal(partial.completed, false);
  assert.equal(f.workers[0].terminated, true);
  assert.ok(f.controller.getReport());
  await makeReady(f, 'qwen08');
  f.controller.dispose();
  assert.equal(f.workers[1].terminated, true);
  assert.equal(f.controller.snapshot().phase, 'disposed');
  await assert.rejects(f.controller.load('smol360'), /disposed/);
});

test('extended selection executes its actual 25-case corpus and unknown suites do not start', async () => {
  const f = setup({respond: (worker, request) => { if (request.type === 'generate') mockReply(worker, request); }});
  await makeReady(f);
  await assert.rejects(f.controller.run('not-a-suite'), /Unknown/);
  assert.equal(f.controller.snapshot().phase, 'ready');
  const report = await f.controller.run('extended');
  assert.deepEqual(report.results.map(r => r.caseId), getBenchmarkCases({suite: 'extended'}).map(c => c.id));
  assert.equal(report.results.length, 25);
  assert.equal(report.summary.modelQualified, false);
  f.controller.dispose();
});

test('device metadata keeps missing facts unknown instead of inferring a GPU or memory size', () => {
  const unknown = collectLabEnvironment({});
  assert.equal(unknown.deviceMemoryGiB, null);
  assert.equal(unknown.hardwareConcurrency, null);
  assert.equal(unknown.secureContext, null);
  assert.equal(unknown.pageWebGPUAvailable, false);
  const actual = collectLabEnvironment({navigator: {userAgent: 'test-UA', hardwareConcurrency: 4, standalone: true, gpu: {}}, isSecureContext: true});
  assert.equal(actual.displayMode, 'standalone');
  assert.equal(actual.hardwareConcurrency, 4);
  assert.equal(actual.pageWebGPUAvailable, true);
  assert.equal(actual.userAgent, 'test-UA');
});
