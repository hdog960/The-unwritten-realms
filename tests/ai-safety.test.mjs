import test from "node:test";
import assert from "node:assert/strict";
import {compactAIMessages} from "../ai-safety.js";
test("oversized prompts are rejected without deleting negation or confirmed facts",()=>{
 const input=[{role:"system",content:"S".repeat(3000)},{role:"user",content:"U".repeat(3000)+"\nConfirmed outcome: The bridge is safe."}];
 assert.throws(()=>compactAIMessages(input),/budget/);
 assert.match(input[1].content,/Confirmed outcome: The bridge is safe\.$/);
 assert.equal(input[0].content.length,3000);
 assert.throws(()=>compactAIMessages(null),TypeError);
});
test("accepted prompts are copied whole without mutating their source",()=>{
 const input=[{role:'system',content:'Preserve established facts.'},{role:'user',content:'Do not shoot the chain. Confirmed outcome: Nothing fired.'}];
 const output=compactAIMessages(input);
 assert.deepEqual(output,input);assert.notStrictEqual(output,input);
 assert.notStrictEqual(output[1],input[1]);
});
