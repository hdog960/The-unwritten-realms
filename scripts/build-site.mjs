// Release parity: package and validate the EXACT static folder GitHub Pages deploys.
// A missing local JS import must fail CI rather than blank the installed iPhone game.
import { mkdir, rm, copyFile, readFile, writeFile, access } from "node:fs/promises";
import { dirname, join, posix } from "node:path";

const assets=[
  "index.html", "app.js", "game.js", "realm-map.js", "realm-map.css", "pc-suggestions.js", "player-clarification.js", "conversation.js", "current-investigation.js", "focus-task.js", "scene-language.js", "sensory-evidence.js", "witness-prose.js", "action-phrasing.js", "scoped-inspection.js", "meaning-task.js", "meaning-options.js", "meaning-memory.js", "meaning-story.js", "meaning-facts.js", "meaning-balance.js", "meaning-payment.js", "meaning-perception.js", "meaning-frames.js", "meaning-confirmation.js", "meaning-conversation.js", "meaning-scene.js", "meaning-scope.js", "meaning-context.js", "meaning-weights.js", "meaning-retrieval.js", "meaning-sequence.js", "meaning-ranked.js","meaning-cargo.js","meaning-check.js","meaning-voice.js","meaning-recall.js","meaning-ledger.js","meaning-offers.js","meaning-speaker.js","meaning-inference.js","meaning-share.js","meaning-wayfinding.js","meaning-channel.js","meaning-purpose.js","meaning-display.js","meaning-roles.js","meaning-evidence.js","meaning-permission.js","meaning-discourse.js","meaning-personal.js","meaning-terms.js","meaning-pair.js", "meaning-custody.js", "meaning-method.js", "meaning-constraints.js", "meaning-language.js", "meaning-pledge.js", "meaning-runtime.js", "item-options.js", "sense-options.js", "social-options.js", "route-language.js", "dm-lessons.js", "lesson-bank.js", "language-features.js", "method-analogies.js", "field-observation.js", "region-rules.js", "world-bible.js", "campaign.js", "narrative-weave.js", "question-intents.js", "read-only-question-facts.js", "question-interpreter.js", "narration.js", "ai-safety.js",
  "ai-attempt.js", "mobile-llm.js", "ai-worker.js", "action-runtime.js", "action-references.js", "action-plan.js", "action-interpreter.js", "action-contracts.js", "action-sources.js", "request-scope.js", "world-affordances.js", "inventory-catalog.js", "world-memory.js", "dm-context.js", "dm-review.js", "dm-composition.js", "save-store.js", "pc-client.js",
  "ai-benchmark.js", "ai-lab.html", "ai-lab.js", "ai-lab.css", "sw.js", "manifest.webmanifest", "icon.svg"
];
const required=new Set(assets);
const dist="dist";
function target(from,ref) {
  if (!ref.startsWith("./") && !ref.startsWith("../")) return null;
  const pathname=ref.split(/[?#]/,1)[0];
  const resolved=posix.normalize(posix.join(posix.dirname(from),pathname));
  if (resolved.startsWith("../")||resolved.startsWith("/")||resolved==="..") throw new Error("Outside app shell: "+from+" -> "+ref);
  return resolved==="."||resolved==="./"?"index.html":resolved;
}
function assertPackaged(file,ref) {
  const path=target(file,ref);
  if(path&&!required.has(path))throw new Error("Unpublished local dependency: "+file+" -> "+ref+" (expected "+path+")");
}
async function main(){
  // Validate from real source, not a browser-served repository root.
  for(const file of assets.filter(x=>x.endsWith(".js"))){
    const code=await readFile(file,"utf8");
    for(const match of code.matchAll(/\b(?:from\s+|import\s*\(\s*)["'](\.[^"']+)["']/g))assertPackaged(file,match[1]);
  }
  for(const file of assets.filter(x=>x.endsWith(".html"))){
    const html=await readFile(file,"utf8");
    for(const match of html.matchAll(/\b(?:src|href)=["'](\.[^"']+)["']/g))assertPackaged(file,match[1]);
  }
  const sw=await readFile("sw.js","utf8");
  const shellMatch=sw.match(/const SHELL = (\[[^;]+\]);/);
  if(!shellMatch)throw new Error("Service worker shell list missing");
  for(const ref of JSON.parse(shellMatch[1]))assertPackaged("sw.js",ref);
  const manifest=JSON.parse(await readFile("manifest.webmanifest","utf8"));
  for(const icon of manifest.icons||[])assertPackaged("manifest.webmanifest",icon.src);
  if(!assets.includes("narration.js")||!assets.includes("ai-safety.js"))throw new Error("Narration/safety dependency missing");
  await rm(dist,{recursive:true,force:true});
  await mkdir(dist,{recursive:true});
  for(const file of assets){
    await copyFile(file,join(dist,file));
    await access(join(dist,file));
  }
  await writeFile(join(dist,".nojekyll"),"");
  // Confirm deployed bytes equal repository bytes, including all ES module imports.
  for(const file of assets){
    const source=await readFile(file);
    const published=await readFile(join(dist,file));
    if(!source.equals(published))throw new Error("Published file differs from source: "+file);
  }
  console.log("GitHub Pages exact artifact verified: "+assets.join(", "));
}
await main();
