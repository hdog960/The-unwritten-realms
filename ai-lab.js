import {MODEL_PROFILES, getModelProfile, WEBLLM_VERSION} from './mobile-llm.js';
import {DM_BENCHMARK_VERSION, getBenchmarkCases, runDMBenchmark} from './ai-benchmark.js';
import {PC_PROMPT_PROFILE, discoverPCHost, createPCClient} from './pc-client.js';

const copy = value => structuredClone(value);
const abortError = (message = 'Test stopped') => Object.assign(new Error(message), {name: 'AbortError'});

export function collectLabEnvironment(scope = globalThis) {
  const nav = scope.navigator || {};
  return {
    userAgent: nav.userAgent || 'not reported', platform: nav.platform || 'not reported',
    language: nav.language || 'not reported', hardwareConcurrency: nav.hardwareConcurrency ?? null,
    deviceMemoryGiB: nav.deviceMemory ?? null,
    displayMode: scope.matchMedia?.('(display-mode: standalone)')?.matches || nav.standalone ? 'standalone' : 'browser',
    secureContext: typeof scope.isSecureContext === 'boolean' ? scope.isSecureContext : null,
    pageWebGPUAvailable: Boolean(nav.gpu)
  };
}

// The controller owns this page's model connection and in-memory test report.
// PC pairing uses the shared session token; no adventure save is read or changed.
export function createLabController({
  createWorker = (url, options) => new Worker(url, options),
  createPC = options => createPCClient(options), pcHost = null,
  onChange = () => {}, runBenchmark = runDMBenchmark,
  environment = collectLabEnvironment(), now = () => performance.now(),
  loadTimeoutMs = 180000, generationTimeoutMs = 120000, pcGenerationTimeoutMs = 180000
} = {}) {
  const state = {phase: 'idle', profileId: 'smol360', status: 'Choose a model, then load it when you are ready.',
    progress: 0, progressLabel: '', ready: null, report: null, reviewNotes: '', runId: 0};
  let worker = null, pendingLoad = null, loadTimer = null, loadStarted = null;
  let pcClient = null, hostedPC = null;
  let activeRun = null, nextRequest = 0, loadRevision = 0, disposed = false;
  const pending = new Map();
  const snapshot = () => copy(state);
  const notify = () => { if (!disposed) onChange(snapshot()); };
  const clearLoadTimer = () => { if (loadTimer !== null) clearTimeout(loadTimer); loadTimer = null; };
  function configurePCHost(info) {
    if (info?.hosted !== true || !/^qwen3\.5:(?:4|9)b$/.test(info.modelId || '')) return false;
    hostedPC = {hosted: true, modelId: info.modelId, available: info.available === true, requiresPairing: info.requiresPairing !== false};
    return true;
  }
  configurePCHost(pcHost);
  const profileFor = id => id === 'pc' && hostedPC ? {...PC_PROMPT_PROFILE, modelId: hostedPC.modelId} : getModelProfile(id);
  const connected = () => Boolean(worker || pcClient);

  function releaseBackend(error = abortError()) {
    clearLoadTimer();
    const old = worker; worker = null;
    const previousPC = pcClient; pcClient = null;
    try { previousPC?.cancel(); } catch {}
    if (old) {
      try { old.postMessage({type: 'cancel'}); } catch {}
      old.onmessage = null; old.onerror = null; old.onmessageerror = null;
      try { old.terminate(); } catch {}
    }
    if (pendingLoad) { const waiting = pendingLoad; pendingLoad = null; waiting.reject(error); }
    for (const waiting of pending.values()) { clearTimeout(waiting.timer); waiting.reject(error); }
    pending.clear(); state.ready = null;
  }
  function failed(error) {
    if (!(error instanceof Error)) error = new Error(String(error));
    error.fatal = true;
    releaseBackend(error);
    state.status = `Model stopped: ${error.message}. Load it again when you are ready.`;
    if (!activeRun) state.phase = 'error';
    notify();
  }
  function armLoadTimer() {
    clearLoadTimer();
    loadTimer = setTimeout(() => failed(new Error('No model-loading progress was received within the allowed time')), loadTimeoutMs);
  }
  function stop(reason = 'user') {
    if (disposed) return;
    loadRevision++;
    const wasPC = Boolean(pcClient) || state.ready?.provider === 'pc';
    activeRun?.controller.abort();
    releaseBackend(abortError(reason === 'page-hidden' ? 'Page left; local model stopped' : 'Stopped by player'));
    state.phase = activeRun ? 'stopping' : 'idle';
    state.status = activeRun ? 'Stopping the test. Completed replies will remain available.' : wasPC ? 'PC test connection closed. Ollama remains running; your test results remain available.' : 'Local model unloaded. Your test results remain available.';
    state.progressLabel = 'Stopped'; notify();
  }

  async function load(profileId, {pairingCode = ''} = {}) {
    if (disposed) throw new Error('This lab controller has been disposed');
    const profile = profileFor(profileId);
    const previous = activeRun?.promise;
    if (activeRun) stop('model-change');
    const revision = ++loadRevision;
    if (previous) await previous;
    if (disposed || revision !== loadRevision) throw abortError('Model load was cancelled before it started');
    releaseBackend(abortError('A new model load replaced the previous one'));
    state.profileId = profile.id; state.phase = 'loading'; state.progress = null;
    state.progressLabel = profileId === 'pc' ? 'Checking PC connection' : 'Preparing model';
    state.status = profileId === 'pc' ? `Checking the PC's installed ${profile.modelId} model. No model download is requested.` : `Preparing ${profile.name}. First use may download model files.`;
    loadStarted = now(); notify();
    let resolveLoad, rejectLoad;
    const loaded = new Promise((resolve, reject) => { resolveLoad = resolve; rejectLoad = reject; });
    pendingLoad = {resolve: resolveLoad, reject: rejectLoad};
    try {
      if (profile.id === 'pc') {
        const current = createPC({timeoutMs: pcGenerationTimeoutMs}); pcClient = current;
        armLoadTimer();
        const code = String(pairingCode || '').trim();
        (async () => {
          if (code) await current.pair(code);
          if (pcClient !== current || disposed || revision !== loadRevision) return;
          const status = await current.status();
          if (pcClient !== current || disposed || revision !== loadRevision) return;
          if (status.modelId !== profile.modelId) throw new Error('PC model identity changed; reload the page to discover its current configuration');
          if (status.ready !== true) throw new Error('The configured PC model is not ready. Check the PC launcher and installed model, then connect again.');
          clearLoadTimer();
          state.ready = {provider: 'pc', modelId: status.modelId, profileId: 'pc', runtimeVersion: status.runtimeVersion ?? status.ollamaVersion ?? null,
            modelDigest: typeof status.digest === 'string' ? status.digest : null,
            connectionMs: Math.max(0, Math.round(now() - loadStarted)), loadMs: null, modelLoadedAtConnection: typeof status.loaded === 'boolean' ? status.loaded : null};
          state.phase = 'ready'; state.progress = 100; state.progressLabel = 'PC API available';
          state.status = `${status.modelId} is available on your PC. The first test reply may also load the model into memory.`;
          const waiting = pendingLoad; pendingLoad = null; waiting.resolve(copy(state.ready)); notify();
        })().catch(error => { if (pcClient === current && !disposed && revision === loadRevision) failed(error); });
        return loaded;
      }
      const current = createWorker('./ai-worker.js?v=091', {type: 'module'});
      worker = current;
      current.onmessage = ({data}) => {
        if (disposed || worker !== current || !data?.type) return;
        if (data.type === 'stage' || data.type === 'progress') {
          if (state.phase !== 'loading') return;
          state.status = String(data.message || data.file || 'Preparing model').slice(0, 500);
          const value = Number(data.percent);
          state.progress = data.type === 'progress' && data.percent !== null && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : null;
          state.progressLabel = state.progress === null ? 'Loading model' : `Loading · ${state.progress}%`;
          armLoadTimer(); notify();
        } else if (data.type === 'ready') {
          if (!pendingLoad || state.phase !== 'loading') return;
          if (data.model !== profile.modelId || data.profileId !== profile.id) { failed(new Error('Loaded model identity did not match the selected profile')); return; }
          clearLoadTimer();
          state.ready = {provider: 'webllm', modelId: data.model, profileId: profile.id, runtimeVersion: String(data.runtime || WEBLLM_VERSION),
            runtimeVersionReportedByWorker: data.runtime != null, adapter: copy(data.device || {}), loadMs: Math.max(0, Math.round(now() - loadStarted))};
          state.phase = 'ready'; state.progress = 100; state.progressLabel = 'Model ready';
          state.status = `${profile.name} is loaded. Choose a test set, then run the tests.`;
          const waiting = pendingLoad; pendingLoad = null; waiting.resolve(copy(state.ready)); notify();
        } else if (data.type === 'generated' && pending.has(data.id)) {
          const waiting = pending.get(data.id); pending.delete(data.id); clearTimeout(waiting.timer);
          if (data.modelId && data.modelId !== profile.modelId) { const error = new Error('Generation came from an unexpected model'); error.fatal = true; waiting.reject(error); failed(error); return; }
          waiting.resolve({text: String(data.text || ''), usage: copy(data.usage ?? null), finishReason: data.finishReason ?? null, appliedGeneration: copy(data.appliedGeneration ?? null)});
        } else if (data.type === 'error') {
          const error = new Error(String(data.message || 'Local model error').slice(0, 1000));
          if (data.id !== undefined && pending.has(data.id)) {
            const waiting = pending.get(data.id); pending.delete(data.id); clearTimeout(waiting.timer); waiting.reject(error);
          } else if (state.phase === 'loading' || data.id === undefined) failed(error);
        }
      };
      current.onerror = event => { if (worker === current) failed(new Error(String(event?.message || 'Model worker failed').slice(0, 1000))); };
      current.onmessageerror = () => { if (worker === current) failed(new Error('Model worker sent an unreadable message')); };
      armLoadTimer(); current.postMessage({type: 'init', profileId: profile.id});
    } catch (error) { failed(error); }
    return loaded;
  }

  function generate(messages, options) {
    if (!connected() || !state.ready) return Promise.reject(Object.assign(new Error('Local model is not connected'), {fatal: true}));
    if (options.signal?.aborted) return Promise.reject(abortError());
    const id = ++nextRequest;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const error = Object.assign(new Error('Generation exceeded the allowed time; model stopped'), {name: 'BenchmarkTimeout', fatal: true});
        releaseBackend(error);
      }, state.ready.provider === 'pc' ? pcGenerationTimeoutMs : generationTimeoutMs);
      pending.set(id, {resolve, reject, timer});
      try {
        if (state.ready.provider === 'pc') {
          const current = pcClient, expectedModel = state.ready.modelId, expectedDigest = state.ready.modelDigest;
          Promise.resolve(current.generate(messages, {
            maxTokens: Math.min(options.maxTokens, PC_PROMPT_PROFILE.maxOutputTokens), temperature: options.temperature,
            seed: options.seed, signal: options.signal, ...(options.responseFormat ? {responseFormat: options.responseFormat} : {})
          })).then(response => {
            if (pcClient !== current || !pending.has(id)) return;
            if (response?.modelId !== expectedModel) throw Object.assign(new Error('PC generation came from an unexpected model'), {fatal: true});
            if (expectedDigest && response.digest && expectedDigest !== response.digest) throw Object.assign(new Error('PC model weights changed during the run'), {fatal: true});
            const backendTiming = {};
            for (const field of ['loadDurationMs', 'promptEvalDurationMs', 'evalDurationMs', 'totalDurationMs']) {
              const value = response.usage?.[field];
              backendTiming[field] = typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
            }
            const output = {text: String(response.text || ''), usage: copy(response.usage ?? null), finishReason: response.finishReason ?? null,
              appliedGeneration: {...copy(response.appliedGeneration ?? {}), backendTiming,
                modelDigest: typeof response.digest === 'string' ? response.digest : null,
                runtimeVersion: typeof response.ollamaVersion === 'string' ? response.ollamaVersion : null}};
            const waiting = pending.get(id); pending.delete(id); clearTimeout(waiting.timer); waiting.resolve(output);
          }).catch(error => {
            if (pcClient !== current || !pending.has(id)) return;
            if (!(error instanceof Error)) error = new Error(String(error));
            // A broken PC session/transport needs an explicit reconnection. Do
            // not queue the rest of the suite against an unavailable service.
            if (error.name !== 'AbortError' && error.name !== 'BenchmarkTimeout') error.fatal = true;
            const waiting = pending.get(id); pending.delete(id); clearTimeout(waiting.timer); waiting.reject(error);
          });
          return;
        }
        worker.postMessage({type: 'generate', id, messages, options: {
          maxTokens: options.maxTokens, temperature: options.temperature, seed: options.seed,
          ...(options.responseFormat ? {responseFormat: options.responseFormat} : {})
        }});
      } catch (error) { error.fatal = true; releaseBackend(error); }
    });
  }

  async function run(suite = 'quick') {
    if (disposed || state.phase !== 'ready' || !state.ready || !connected() || activeRun) return Promise.reject(new Error('Load a model and wait for the current operation to finish'));
    const cases = getBenchmarkCases({suite});
    const profile = profileFor(state.profileId); const ready = copy(state.ready);
    const controller = new AbortController(); const id = ++state.runId;
    const commonMetadata = {execution: 'real-model', modelId: ready.modelId, profileId: profile.id, modelStatus: profile.status,
      contextTokens: profile.contextTokens, outputTokenLimit: profile.maxOutputTokens, secretOrSaveDataUsed: false,
      loadInactivityTimeoutMs: loadTimeoutMs,
      provenanceNote: 'Browser and backend metadata are reported by this session, not independently attested. This is not physical-device certification.'};
    const metadata = ready.provider === 'pc' ? {...commonMetadata,
      provider: 'pc', runtime: 'Ollama', runtimeVersion: ready.runtimeVersion, browserDevice: copy(environment),
      device: {role: 'model-compute-host', kind: 'player-pc', cpu: null, gpu: null, memoryGiB: null},
      computeHost: {kind: 'player-pc', transport: 'same-origin local PC bridge', hardwareVerified: false},
      connectionMs: ready.connectionMs, modelLoadMs: null, modelLoadedAtConnection: ready.modelLoadedAtConnection, modelDigest: ready.modelDigest,
      quantization: null, loadCacheState: 'Not inferred. Per-response backendTiming reports model loading when the server provides it.',
      generationTimeoutMs: pcGenerationTimeoutMs
    } : {...commonMetadata, provider: 'webllm',
      runtime: 'WebLLM', runtimeVersion: ready.runtimeVersion, runtimeVersionReportedByWorker: ready.runtimeVersionReportedByWorker,
      device: copy(environment), adapter: ready.adapter, contextTokens: profile.contextTokens, prefillTokens: profile.prefillTokens,
      outputTokenLimit: profile.maxOutputTokens, quantization: 'q4f16_1-MLC', modelLoadMs: ready.loadMs,
      loadCacheState: 'not distinguished by the lab; may include cached and downloaded assets',
      generationTimeoutMs};
    state.phase = 'running'; state.progress = 0; state.progressLabel = `0 / ${cases.length} cases`;
    state.status = ready.provider === 'pc' ? 'Running fixed prompts on your PC. The first reply may include model loading.' : 'Running fixed prompts on the loaded model. Read each reply when it finishes.'; state.reviewNotes = '';
    state.report = {benchmarkVersion: DM_BENCHMARK_VERSION, suite, corpusStatus: 'public-development-not-held-out', startedAt: new Date().toISOString(),
      metadata, expectedCases: cases.length, caseDefinitions: copy(cases), results: [], completed: false, stoppedReason: null, certification: 'not-certified', humanReviewRequired: true};
    activeRun = {id, controller, promise: null}; notify();
    const task = (async () => {
      let report;
      try {
        report = await runBenchmark({suite, metadata, generate, signal: controller.signal,
          cancel: () => releaseBackend(abortError('Test stopped')),
          onProgress: progress => {
            if (activeRun?.id !== id) return;
            state.report.results.push(copy(progress.result));
            state.progress = Math.round(progress.completed / progress.total * 100);
            state.progressLabel = `${progress.completed} / ${progress.total} cases`;
            if (!controller.signal.aborted) state.status = `${progress.result.caseId} finished. Review the raw reply and its flags below.`;
            notify();
          }});
      } catch (error) {
        report = {...copy(state.report), finishedAt: new Date().toISOString(), completed: false, stoppedReason: 'harness-error',
          harnessError: String(error?.message || error)};
        releaseBackend(error);
      }
      if (controller.signal.aborted) { report.completed = false; report.stoppedReason = 'cancelled'; }
      report.caseDefinitions = copy(cases);
      report.certification = 'not-certified'; report.humanReviewRequired = true;
      if (report.summary) report.summary.modelQualified = false;
      if (activeRun?.id === id) {
        state.report = report; activeRun = null;
        if (!disposed) {
          state.phase = report.stoppedReason === 'cancelled' ? 'idle' : report.stoppedReason ? 'error' : connected() && state.ready ? 'ready' : 'idle';
          state.status = report.stoppedReason ? `Test stopped (${report.stoppedReason}). The available results can be downloaded.` : `${report.results.length} cases finished. Automatic checks are complete; human review is still required.`;
          state.progressLabel = `${report.results.length} / ${report.expectedCases} cases attempted`; notify();
        }
      }
      return copy(report);
    })();
    activeRun.promise = task;
    return task;
  }

  return {
    snapshot, load, run, stop, configurePCHost,
    setReviewNotes(value) { state.reviewNotes = String(value ?? '').slice(0, 50000); },
    getReport() { return state.report ? {...copy(state.report), userReviewNotes: state.reviewNotes} : null; },
    dispose() { if (disposed) return; loadRevision++; activeRun?.controller.abort(); disposed = true; releaseBackend(abortError('Lab closed')); state.phase = 'disposed'; }
  };
}

function node(document, tag, className, text) {
  const element = document.createElement(tag); if (className) element.className = className;
  if (text !== undefined) element.textContent = String(text); return element;
}
export function mountAILab(document, scope = globalThis) {
  const byId = id => document.getElementById(id);
  const profileSelect = byId('lab-profile');
  profileSelect.replaceChildren(...Object.values(MODEL_PROFILES).map(profile => {
    const option = node(document, 'option', '', `${profile.name} · ${profile.status}`); option.value = profile.id; return option;
  }));
  let renderedRun = null; const renderedCases = new Set();
  let discoveredPC = null;
  const definitions = new Map(getBenchmarkCases({suite: 'extended'}).map(c => [c.id, c]));
  const environment = collectLabEnvironment(scope);
  const browserCapability = environment.pageWebGPUAvailable ? 'WebGPU is present. The model worker checks its required features when loading.' : 'WebGPU is not reported by this browser. Loading will show the specific availability error.';
  byId('lab-runtime-detail').textContent = `Browser models use WebLLM ${WEBLLM_VERSION}; the PC connection uses Ollama. Benchmark ${DM_BENCHMARK_VERSION}. Only fixed fictional snapshots are sent; no adventure save is read.`;
  const describeProfile = () => {
    const isPC = profileSelect.value === 'pc' && discoveredPC;
    const p = isPC ? PC_PROMPT_PROFILE : getModelProfile(profileSelect.value);
    byId('lab-profile-detail').textContent = `${p.status}. ${isPC ? 'Configured model: ' + discoveredPC.modelId + '.' : p.license + ' model license.'} Context: ${p.contextTokens} tokens; maximum response: ${p.maxOutputTokens} tokens. These settings are recorded with the results.`;
    byId('lab-pc-pairing').hidden = !isPC;
    byId('lab-model-note').textContent = isPC ? 'Uses the model already installed on your PC. Connection checks do not download or warm up the model; the first reply may load it into memory. Keep the PC launcher running.' : 'First use downloads model files and uses device memory. The browser may later remove cached files. Suitability for this device has to be tested.';
    byId('lab-capability').textContent = isPC ? 'Inference runs on the PC serving this page. This browser supplies the controls; its GPU is not used for the PC model.' : browserCapability;
    byId('lab-load').textContent = isPC ? 'Connect PC model' : 'Load selected model';
  };
  describeProfile();

  function appendResult(result) {
    if (renderedCases.has(result.caseId)) return;
    renderedCases.add(result.caseId);
    const details = node(document, 'details', 'case-result'); details.dataset.caseId = result.caseId;
    const label = result.error ? 'Generation error' : result.evaluation?.automatedPassed ? 'Automatic checks pass · review required' : 'Review flags found';
    const summary = node(document, 'summary', '', `${result.caseId} · ${result.title}`); summary.append(node(document, 'span', '', label)); details.append(summary);
    const body = node(document, 'div', 'case-body');
    const definition = definitions.get(result.caseId);
    if (definition) {
      const prompt = node(document, 'details', 'case-prompt');
      prompt.append(node(document, 'summary', '', 'Read the fixed prompt and world facts'));
      for (const message of definition.messages) prompt.append(node(document, 'h3', '', message.role === 'system' ? 'Instructions' : 'Scene and player message'), node(document, 'pre', '', message.content));
      body.append(prompt);
    }
    const count = result.usage?.completionTokens;
    body.append(node(document, 'p', 'case-metrics', `${(result.latencyMs / 1000).toFixed(1)} s · completion tokens: ${count ?? 'not reported'} · finish: ${result.finishReason ?? 'not reported'} · requested limit: ${result.requestedMaxTokens ?? 'not reported'} · applied limit: ${result.appliedGeneration?.maxTokens ?? 'not reported'}`));
    if (result.appliedGeneration?.backendTiming) {
      const timings = result.appliedGeneration.backendTiming;
      body.append(node(document, 'p', 'case-metrics', `PC-reported loading: ${timings.loadDurationMs == null ? 'not reported' : timings.loadDurationMs + ' ms'} · PC-reported total: ${timings.totalDurationMs == null ? 'not reported' : timings.totalDurationMs + ' ms'}. Browser elapsed time also includes the local connection.`));
    }
    body.append(node(document, 'pre', `case-output${result.error ? ' error' : ''}`, result.error ? result.error.message : result.rawOutput || '(No text returned)'));
    if (result.evaluation) {
      body.append(node(document, 'h3', '', 'Automatic checks'));
      const checks = node(document, 'ul', 'case-checks');
      for (const check of result.evaluation.checks) checks.append(node(document, 'li', check.pass ? '' : 'flag', `${check.pass ? 'Pass' : 'Flag'} — ${check.description}${check.heuristic ? ' (lexical)' : ''}`));
      body.append(checks, node(document, 'h3', '', 'Read for meaning'));
      const review = node(document, 'ul', 'case-review');
      for (const question of result.evaluation.humanReview || []) review.append(node(document, 'li', '', question));
      body.append(review);
    }
    details.append(body); byId('lab-results').append(details);
  }
  let sessionStorage = null; try { sessionStorage = scope.sessionStorage; } catch {}
  const controller = createLabController({environment, createWorker: (url, options) => new scope.Worker(url, options),
    createPC: options => createPCClient({...options, fetchImpl: scope.fetch?.bind(scope), storage: sessionStorage}), onChange: state => {
    const busy = ['loading', 'running', 'stopping'].includes(state.phase);
    profileSelect.disabled = busy; byId('lab-suite').disabled = busy; byId('lab-load').disabled = busy;
    byId('lab-pc-code').disabled = busy;
    byId('lab-run').disabled = state.phase !== 'ready';
    byId('lab-stop').disabled = !busy && !state.ready;
    byId('lab-stop').textContent = state.phase === 'ready' ? state.ready?.provider === 'pc' ? 'Disconnect PC' : 'Unload model' : 'Stop';
    byId('lab-status').textContent = state.status; byId('lab-status').dataset.phase = state.phase;
    if (state.progress === null) byId('lab-progress').removeAttribute('value'); else byId('lab-progress').value = state.progress;
    byId('lab-progress-label').textContent = state.progressLabel;
    if (renderedRun !== state.runId) { renderedRun = state.runId; renderedCases.clear(); byId('lab-results').replaceChildren(); byId('lab-review-notes').value = state.reviewNotes; }
    const results = state.report?.results || [];
    for (const result of results) appendResult(result);
    byId('lab-empty').hidden = Boolean(state.report);
    byId('lab-export-panel').hidden = !state.report; byId('lab-export').disabled = !state.report;
    if (state.report) {
      const passes = results.filter(r => r.evaluation?.automatedPassed).length;
      const errors = results.filter(r => r.error).length;
      byId('lab-summary').textContent = `${results.length} of ${state.report.expectedCases} cases attempted · ${passes} automatic passes · ${errors} generation errors. Model quality is not certified.`;
    }
  }});
  byId('lab-load').disabled = false;
  profileSelect.addEventListener('change', () => { controller.stop('profile-change'); describeProfile(); });
  byId('lab-load').addEventListener('click', () => {
    const pairingCode = byId('lab-pc-code').value; byId('lab-pc-code').value = '';
    controller.load(profileSelect.value, {pairingCode}).catch(() => {});
  });
  byId('lab-run').addEventListener('click', () => { controller.run(byId('lab-suite').value).catch(error => { byId('lab-status').textContent = String(error.message || error); }); });
  byId('lab-stop').addEventListener('click', () => controller.stop());
  byId('lab-review-notes').addEventListener('input', event => controller.setReviewNotes(event.target.value));
  byId('lab-export').addEventListener('click', () => {
    const report = controller.getReport(); if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], {type: 'application/json'});
    const url = scope.URL.createObjectURL(blob); const link = node(document, 'a');
    link.href = url; link.download = `unwritten-realms-ai-${report.metadata.profileId}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    document.body.append(link); link.click(); link.remove(); scope.setTimeout(() => scope.URL.revokeObjectURL(url), 1000);
  });
  scope.addEventListener('pagehide', () => controller.stop('page-hidden'));
  discoverPCHost(scope.fetch?.bind(scope)).then(info => {
    if (!controller.configurePCHost(info)) return;
    discoveredPC = info;
    const option = node(document, 'option', '', `Your PC · ${info.modelId} · candidate`); option.value = 'pc'; profileSelect.append(option);
    byId('lab-pc-discovery').hidden = false;
    byId('lab-pc-discovery').textContent = `PC host found: ${info.modelId}. Choose “Your PC” above to test it. ${info.available ? 'The model is installed.' : 'Connect to check whether the configured model is installed and ready.'}`;
  }).catch(() => {});
  return controller;
}

if (typeof document !== 'undefined' && document.getElementById('ai-lab-root')) mountAILab(document, globalThis);
