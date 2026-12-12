import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
const file=name=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
test("all app element IDs exist and retired controls are absent",()=>{
 const app=file("app.js"),html=file("index.html");
 for(const [,id] of app.matchAll(/el\("([^"]+)"\)/g))assert.ok(html.includes('id="'+id+'"'),id);
 for(const id of ["load-ai","load-ai-enhanced","load-ai-cpu","mobile-ai-consent","mobile-ai-experiment","disable-ai"])assert.ok(!html.includes('id="'+id+'"'),id);
 assert.doesNotMatch(html,/135M|Clearer writing|experimental 360M/);
 assert.match(app,/else\{\s*startAI\(\);\s*\}/);
});
test("offline shell and release version stay in sync",()=>{
 const sw=file("sw.js"),html=file("index.html"),app=file("app.js");
 const version=JSON.parse(file('package.json')).version,query=version.replaceAll('.','');
 assert.match(sw,/unwritten-realms-shell-v41/);
 assert.ok(html.includes('Prototype v'+version));
 assert.ok(html.includes('app.js?v='+query));
 assert.ok(app.includes('ai-worker.js?v='+query));
 for(const name of ["index.html","app.js","game.js", "realm-map.js", "realm-map.css", "pc-suggestions.js", "player-clarification.js", "conversation.js", "current-investigation.js", "focus-task.js", "scene-language.js", "sensory-evidence.js", "witness-prose.js", "action-phrasing.js", "scoped-inspection.js", "meaning-task.js", "meaning-options.js", "meaning-runtime.js", "item-options.js", "sense-options.js", "social-options.js", "route-language.js", "dm-lessons.js", "lesson-bank.js", "language-features.js", "method-analogies.js", "field-observation.js", "region-rules.js", "world-bible.js", "campaign.js", "narrative-weave.js","question-intents.js", "read-only-question-facts.js", "question-interpreter.js","narration.js","ai-safety.js","ai-worker.js","ai-attempt.js","mobile-llm.js","action-runtime.js","action-references.js", "action-plan.js", "action-interpreter.js", "world-affordances.js", "inventory-catalog.js", "world-memory.js","dm-context.js","dm-review.js", "dm-composition.js","save-store.js","ai-benchmark.js","ai-lab.html","ai-lab.js","ai-lab.css","icon.svg"])assert.ok(sw.includes(name),name);
 assert.doesNotMatch(sw,/cpu-360/);
 assert.equal(existsSync(new URL("../dist/cpu-360.js",import.meta.url)),false);
});
test("saved-adventure key and schema remain compatible",()=>{
 const app=file("app.js"),game=file("game.js");
 assert.match(app,/const STORE = "unwritten-realms-save-v1"/);
 assert.match(game,/export const VERSION = 1;/);
 assert.match(app,/loadGame\(await file.text\(\)\)/);
 assert.match(app,/commitState\(result.state,\{undo:true\}\)/);
 assert.match(app,/if\(!commitState\(imported/);
});
test("automatic startup has interruption recovery, save-safe repair and worker watchdog",()=>{
 const app=file("app.js"),html=file("index.html"),worker=file("ai-worker.js");
 for(const id of ["retry-360m","repair-home-app","mobile-ai-status","clear-last","undo-last","import-save","text-size","recap-result","panel-map"])assert.ok(html.includes('id="'+id+'"'),id);
 assert.match(app,/detectInterruptedAttempt/);
 assert.match(app,/suspendAttempt/);
 assert.match(app,/SAFETY-02/);
 assert.match(app,/armLoadWatchdog/);
 assert.match(worker,/@mlc-ai\/web-llm@0\.2\.89/);
 assert.match(html,/STARTUP-01:/);
 assert.match(html,/STARTUP-02:/);
 assert.ok(html.includes('app-refresh='+JSON.parse(file('package.json')).version.replaceAll('.','')));
 assert.doesNotMatch(html,/localStorage\.(clear|removeItem)\(/);
});
