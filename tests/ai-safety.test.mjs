import test from "node:test";
import assert from "node:assert/strict";
import {compactAIMessages} from "../ai-safety.js";
test("360M prompts remain bounded without mutating originals and retain confirmed outcomes",()=>{
 const input=[{role:"system",content:"S".repeat(3000)},{role:"user",content:"U".repeat(3000)+"\nConfirmed outcome: The bridge is safe."}];
 const out=compactAIMessages(input);
 assert.equal(out[0].content.length,900);
 assert.equal(out[1].content.length,1300);
 assert.match(out[1].content,/Confirmed outcome: The bridge is safe\.$/);
 assert.equal(input[0].content.length,3000);
 assert.throws(()=>compactAIMessages(null),TypeError);
});
