import test from "node:test";
import assert from "node:assert/strict";
import {newGame,applyAction,promptFor} from "../game.js";
import {readFileSync} from "node:fs";
test("sole narrator receives canonical consequences",()=>{
 const prompt=promptFor(applyAction(newGame(),"I walk to the bridge"));
 assert.match(prompt[0].content,/Never change health/);
 assert.match(prompt[1].content,/Confirmed outcome:/);
});
test("ordinary adventure keeps 360M and retired inference modes stay absent",()=>{
 const worker=readFileSync(new URL("../ai-worker.js",import.meta.url),"utf8");
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 assert.match(worker,/SmolLM2-360M-Instruct-q4f16_1-MLC/);
 assert.doesNotMatch(worker,/135M|transformers|createCpu360Pipeline/);
 assert.match(app,/worker.postMessage\(\{type:"init"\}\)/);
 assert.doesNotMatch(app,/profileId:\s*['"]qwen/);
});
