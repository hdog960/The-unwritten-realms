import test from 'node:test';
import assert from 'node:assert/strict';
import {commitSave} from '../save-store.js';
import {MAX_SAVE_CHARACTERS} from '../world-memory.js';
const keys={key:'save',undoKey:'undo'};
test('quota failure preserves the last committed world and reports failure',()=>{
  const old={turn:12,memory:{promise:'Return the bow'}};
  const values=new Map([['save',JSON.stringify(old)]]);
  const storage={getItem:k=>values.get(k),setItem(){throw new Error('QuotaExceededError');}};
  const next={turn:13,memory:{promise:'Return the bow',event:'Used last arrow'}};
  const result=commitSave(storage,next,{...keys,previous:old});
  assert.equal(result.ok,false);
  assert.deepEqual(JSON.parse(values.get('save')),old);
  assert.equal(values.has('undo'),false);
  assert.equal(next.turn,13);
});
test('primary save is committed before optional undo and a failed undo cannot expose a stale snapshot',()=>{
  const values=new Map([['undo','{"turn":1}']]);const writes=[];
  const storage={setItem(k,v){writes.push(k);if(k==='undo')throw Error('quota');values.set(k,v);},removeItem:k=>values.delete(k)};
  const result=commitSave(storage,{turn:13},{...keys,previous:{turn:12}});
  assert.deepEqual(writes,['save','undo']);
  assert.deepEqual(result,{ok:true,undoSaved:false});
  assert.equal(JSON.parse(values.get('save')).turn,13);
  assert.equal(values.has('undo'),false);
});
test('narration-only save leaves the previous-turn undo snapshot intact',()=>{
  const values=new Map([['undo','{"turn":12}']]);
  const storage={setItem:(k,v)=>values.set(k,v)};
  assert.equal(commitSave(storage,{turn:13},{...keys}).ok,true);
  assert.equal(JSON.parse(values.get('undo')).turn,12);
  assert.equal(commitSave(null,{turn:14},keys).ok,false);
});
test('save size limit stops new writes before producing an adventure the loader cannot read',()=>{
 let writes=0;
 const result=commitSave({setItem(){writes++;}},{text:'x'.repeat(MAX_SAVE_CHARACTERS)},keys);
 assert.equal(result.ok,false);assert.equal(writes,0);assert.match(result.error,/size limit/);
});
