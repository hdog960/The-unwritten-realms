// Optional developer experiment. This script is not included in the game bundle.
// It starts only a loopback llama.cpp process. It never calls a hosted AI API.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {runDMBenchmark, getBenchmarkCases, evaluateBenchmarkResponse, DM_BENCHMARK_VERSION, INTENT_SCHEMA} from '../../ai-benchmark.js';

const args = new Map(process.argv.slice(2).map(arg => {
  const i = arg.indexOf('=');
  if (!arg.startsWith('--') || i < 3) throw new Error('Arguments must use --name=value');
  return [arg.slice(2, i), arg.slice(i + 1)];
}));
const serverPath = args.get('server');
const modelPath = args.get('model');
const modelId = args.get('label');
if (!serverPath || !modelPath || !modelId) {
  throw new Error('Required: --server=/path/to/llama-server --model=/path/to/model.gguf --label=ModelName. Optional: --output=/path/report.json --cases=I01,A04 --prose-tokens=512 --temperature=0 --qwen-sampling=true');
}
const temperature = Number(args.get('temperature') ?? 0);
const proseTokens = args.has('prose-tokens') ? Number(args.get('prose-tokens')) : null;
const batchSize = args.has('batch') ? Number(args.get('batch')) : 2048;
const microBatchSize = args.has('micro-batch') ? Number(args.get('micro-batch')) : 512;
if (!Number.isFinite(temperature) || temperature < 0 || temperature > 2 || (proseTokens !== null && (!Number.isInteger(proseTokens) || proseTokens < 1 || proseTokens > 2048))) throw new Error('Invalid generation settings');
if (![batchSize, microBatchSize].every(n => Number.isInteger(n) && n >= 32 && n <= 2048) || microBatchSize > batchSize) throw new Error('Invalid CPU batch size');
const output = path.resolve(args.get('output') ?? `${modelId}.cpu-report.json`);
fs.mkdirSync(path.dirname(output), {recursive: true});
const logFd = fs.openSync(`${output}.server.log`, 'w');
const runtimeArgs = ['-m', path.resolve(modelPath), '--host', '127.0.0.1', '--port', '8791', '-c', '4096', '-t', '4', '-tb', '4', '-b', String(batchSize), '-ub', String(microBatchSize), '-ngl', '0', '--parallel', '1', '--no-webui', '--reasoning', 'off', '--chat-template-kwargs', '{"enable_thinking":false}'];
const server = spawn(path.resolve(serverPath), runtimeArgs, {stdio: ['ignore', logFd, logFd]});
let exited = false;
server.on('exit', () => { exited = true; });
server.on('error', error => { console.error(error.message); exited = true; });
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const wire = [];
const metadata = {execution: 'real-local-cpu-inference', modelId, runtime: 'llama.cpp llama-server', runtimeVersion: 'Record --version before running; no version inferred from filename',
  device: {os: os.platform(), arch: os.arch(), cpuModel: os.cpus()[0]?.model, visibleCpuCount: os.cpus().length, totalMemoryBytes: os.totalmem()},
  modelPath: path.resolve(modelPath), contextTokens: 4096, inferenceThreads: 4, batchThreads: 4, batchSize, microBatchSize, gpuLayers: 0, phoneQualified: false,
  seed: 73, enableThinking: false, cachePrompt: false, requestedTemperature: temperature, proseTokenOverride: proseTokens,
  qwenSampling: args.get('qwen-sampling') === 'true',
  limitations: 'CPU GGUF test, not a WebLLM/MLC or iPhone qualification. A small public corpus cannot establish general accuracy. Review every raw response.'};
async function hashFile(file) {
  const hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
function memorySnapshot() {
  try {
    const status = fs.readFileSync(`/proc/${server.pid}/status`, 'utf8');
    return Object.fromEntries(['VmRSS', 'VmHWM', 'VmSize'].map(key => [key + 'KiB', Number(status.match(new RegExp(`^${key}:\\s+(\\d+)`, 'm'))?.[1] ?? 0)]));
  } catch { return null; }
}
async function generate(messages, options) {
  const maxTokens = options.task !== 'intent' && proseTokens !== null ? proseTokens : options.maxTokens;
  const payload = {model: modelId, messages, max_tokens: maxTokens, temperature, seed: 73, stream: false, cache_prompt: false, chat_template_kwargs: {enable_thinking: false}};
  if (args.get('qwen-sampling') === 'true') Object.assign(payload, {top_p: 0.8, top_k: 20, min_p: 0, presence_penalty: 1.5, repeat_penalty: 1.0});
  if (options.task === 'intent') payload.response_format = {type: 'json_schema', json_schema: {name: 'intent', strict: true, schema: INTENT_SCHEMA}};
  const started = performance.now();
  const response = await fetch('http://127.0.0.1:8791/v1/chat/completions', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload), signal: AbortSignal.timeout(180000)});
  const raw = await response.json();
  metadata.latestProcessMemory = memorySnapshot();
  wire.push({caseId: options.caseId, payload, response: raw, status: response.status, latencyMs: Math.round(performance.now() - started), processMemory: metadata.latestProcessMemory});
  fs.writeFileSync(`${output}.wire.json`, JSON.stringify(wire, null, 2));
  if (!response.ok) throw new Error(JSON.stringify(raw));
  return {text: raw.choices?.[0]?.message?.content ?? '', usage: raw.usage, finishReason: raw.choices?.[0]?.finish_reason ?? null,
    appliedGeneration: {temperature, seed: 73, maxTokens, enableThinking: false, cachePrompt: false, jsonGrammarConstrained: options.task === 'intent',
      topP: payload.top_p ?? null, topK: payload.top_k ?? null, minP: payload.min_p ?? null, presencePenalty: payload.presence_penalty ?? null, repeatPenalty: payload.repeat_penalty ?? null}};
}
try {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (exited) throw new Error('Server exited; see .server.log');
    try { if ((await fetch('http://127.0.0.1:8791/health')).ok) { ready = true; break; } } catch {}
    await wait(500);
  }
  if (!ready) throw new Error('Server did not become ready within 60 seconds');
  metadata.modelSHA256 = await hashFile(modelPath);
  let report;
  if (args.has('cases')) {
    const requested = args.get('cases').split(',');
    const cases = getBenchmarkCases({suite: 'extended'}).filter(c => requested.includes(c.id));
    if (cases.length !== new Set(requested).size) throw new Error('Unknown or duplicated case ID');
    report = {benchmarkVersion: DM_BENCHMARK_VERSION, suite: 'selected-follow-up', metadata, results: [], modelQualified: false, humanReviewRequired: true};
    for (const c of cases) {
      const started = performance.now();
      const r = await generate(c.messages, {caseId: c.id, task: c.task, maxTokens: c.maxTokens});
      report.results.push({caseId: c.id, title: c.title, task: c.task, rawOutput: r.text, usage: r.usage, finishReason: r.finishReason, appliedGeneration: r.appliedGeneration,
        latencyMs: Math.round(performance.now() - started), evaluation: evaluateBenchmarkResponse(c, r.text)});
      fs.writeFileSync(output, JSON.stringify(report, null, 2));
      console.log(`${modelId} ${c.id}: ${r.finishReason}`);
    }
  } else {
    report = await runDMBenchmark({generate, suite: 'quick', metadata, onProgress: ({completed, total, result}) => {
      fs.appendFileSync(`${output}.progress.jsonl`, JSON.stringify(result) + '\n');
      console.log(`${modelId} ${completed}/${total} ${result.caseId}: ${result.finishReason ?? result.error?.message}`);
    }});
  }
  fs.writeFileSync(output, JSON.stringify(report, null, 2));
} finally {
  server.kill('SIGTERM');
  for (let i = 0; i < 20 && !exited; i++) await wait(100);
  if (!exited) server.kill('SIGKILL');
  fs.closeSync(logFd);
}
