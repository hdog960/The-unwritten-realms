import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root=join(dirname(fileURLToPath(import.meta.url)),"..");
const required=["index.html","app.js","game.js", "realm-map.js", "realm-map.css", "region-rules.js", "world-bible.js", "campaign.js", "narrative-weave.js","question-intents.js", "read-only-question-facts.js", "question-interpreter.js","narration.js","ai-safety.js",
 "ai-attempt.js","mobile-llm.js","ai-worker.js","action-runtime.js","action-references.js", "action-plan.js", "action-interpreter.js", "world-affordances.js", "inventory-catalog.js", "world-memory.js","dm-context.js","dm-review.js", "dm-composition.js","save-store.js","pc-client.js",
 "ai-benchmark.js","ai-lab.html","ai-lab.js","ai-lab.css","sw.js","manifest.webmanifest","icon.svg"];
test("published Pages artifact contains every required local module and exact source bytes",()=>{
 for(const file of required){
  const original=readFileSync(join(root,file));
  const built=readFileSync(join(root,"dist",file));
  assert.deepEqual(built,original,"Pages asset missing or modified: "+file);
 }
});
test("PC server code and research data are not shipped as public browser assets",()=>{
 assert.equal(existsSync(join(root,"dist","pc-host","server.mjs")),false);
 assert.equal(existsSync(join(root,"dist","docs","ai-evidence")),false);
 const worker=readFileSync(join(root,"sw.js"),"utf8");
 assert.match(worker,/pathname\.includes\('\/api\/'\)/);
});
test("GitHub Pages publishes the SAME artifact tested by mobile Chromium",()=>{
 const workflow=readFileSync(join(root,".github/workflows/pages.yml"),"utf8");
 const quality=readFileSync(join(root,".github/workflows/quality.yml"),"utf8");
 const smoke=readFileSync(join(root,"tests/browser-smoke.mjs"),"utf8");
 assert.match(workflow,/path: dist/);
 assert.match(workflow,/npm test/);
 assert.match(quality,/npm run build/);
 assert.match(smoke,/"dist"\s*\)/);
 assert.doesNotMatch(workflow,/cp index\.html app\.js game\.js/);
 assert.ok(existsSync(join(root,"dist","narration.js")));
 assert.ok(existsSync(join(root,"dist","ai-safety.js")));
});
