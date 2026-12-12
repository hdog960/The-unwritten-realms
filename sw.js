// Best-effort offline shell. Third-party model assets are not cached by this service worker.
const CACHE = "unwritten-realms-shell-v50";
const SHELL = ["./", "./index.html", "./app.js", "./app.js?v=0129", "./game.js", "./realm-map.js", "./realm-map.css", "./pc-suggestions.js", "./player-clarification.js", "./conversation.js", "./current-investigation.js", "./focus-task.js", "./scene-language.js", "./sensory-evidence.js", "./witness-prose.js", "./action-phrasing.js", "./scoped-inspection.js", "./meaning-task.js", "./meaning-options.js", "./meaning-memory.js", "./meaning-story.js", "./meaning-facts.js", "./meaning-balance.js", "./meaning-payment.js", "./meaning-perception.js", "./meaning-frames.js", "./meaning-confirmation.js", "./meaning-conversation.js", "./meaning-scene.js", "./meaning-scope.js", "./meaning-context.js", "./meaning-weights.js", "./meaning-retrieval.js", "./meaning-sequence.js", "./meaning-ranked.js","./meaning-cargo.js","./meaning-check.js","./meaning-voice.js","./meaning-recall.js","./meaning-ledger.js","./meaning-offers.js","./meaning-speaker.js","./meaning-inference.js","./meaning-share.js","./meaning-wayfinding.js","./meaning-channel.js","./meaning-purpose.js","./meaning-display.js","./meaning-roles.js","./meaning-evidence.js","./meaning-permission.js","./meaning-discourse.js","./meaning-personal.js","./meaning-terms.js","./meaning-pair.js", "./meaning-custody.js", "./meaning-method.js", "./meaning-constraints.js", "./meaning-language.js", "./meaning-pledge.js", "./meaning-runtime.js", "./item-options.js", "./sense-options.js", "./social-options.js", "./route-language.js", "./dm-lessons.js", "./lesson-bank.js", "./language-features.js", "./method-analogies.js", "./field-observation.js", "./region-rules.js", "./world-bible.js", "./campaign.js", "./narrative-weave.js", "./question-intents.js", "./read-only-question-facts.js", "./question-interpreter.js", "./narration.js", "./ai-safety.js", "./ai-attempt.js", "./mobile-llm.js", "./ai-worker.js", "./ai-worker.js?v=0129", "./action-runtime.js", "./action-references.js", "./action-plan.js", "./action-interpreter.js", "./action-contracts.js", "./action-sources.js", "./request-scope.js", "./world-affordances.js", "./inventory-catalog.js", "./world-memory.js", "./dm-context.js", "./dm-review.js", "./dm-composition.js", "./save-store.js", "./pc-client.js", "./ai-benchmark.js", "./ai-lab.html", "./ai-lab.js", "./ai-lab.css", "./manifest.webmanifest", "./icon.svg"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()).catch(() => {}));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("unwritten-realms-shell-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  // Host status and authenticated responses are live signals, never offline
  // app-shell cache entries. A restarted PC must be detected afresh.
  if(new URL(req.url).pathname.includes('/api/'))return;
  event.respondWith(fetch(req).then(response => {
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {}));
    }
    return response;
  }).catch(async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    if (req.mode === "navigate") {
      const fallback = await caches.match("./index.html");
      if (fallback) return fallback;
    }
    return Response.error();
  }));
});
