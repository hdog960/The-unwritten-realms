import test from 'node:test';
import assert from 'node:assert/strict';
import {initialCheck} from '../meaning-confirmation.js';

const purse={gold:9,inventory:[],flags:{bowlTaken:false,reedsInspected:false,crownsTaken:0}};
const carried={gold:13,inventory:['Cracked clay bowl'],flags:{bowlTaken:true,reedsInspected:true,crownsTaken:1}};

function check(s,clause,tail='',order=''){
  const snapshot=structuredClone(s);
  const result=initialCheck(s,clause+tail);
  assert.deepEqual(s,snapshot);
  assert.ok(result,clause+tail);
  const {option,rest}=result;
  assert.equal(rest,order);
  assert.equal(option.id,'confirm_balance');
  assert.equal(option.clause,clause);
  assert.equal(option.kind,'query');
  assert.deepEqual(option.ops,[]);
  assert.equal(option.command,undefined);
  assert.ok(option.anchor.test(clause));
  return option.answer;
}

test('a count precedes a separate order and preserves its exact words',()=>{
  const walk='across the bridge with everything I carry.';
  const count=check(carried,'Thirteen in my pouch and a pair in the dish, right?',' Right then, '+walk,walk);
  assert.match(count,/13 spendable crowns.*bowl you carry.*two old crowns/);
  const read='I’ll read  the writing on the stone.';
  const reply=check(purse,'Nine left, if I counted correctly?',' And while I’m here, '+read,read);
  assert.equal(reply,'You have 9 spendable crowns in your purse.');
});

test('only the current purse supplies the answer to an estimate or a mistaken count',()=>{
  for(const q of ['My balance is forty-seven, yes?', 'Do I still have a dozen crowns?',
    'So, two shy of a dozen left, assuming I counted right?', 'Still 99999 coins in my wallet?',
    'I have got more than twenty coins, correct?', 'At least a couple of crowns left?',
    'A single crown on me?', 'Have we got twenty-one crowns with us?']){
    assert.equal(check(purse,q),'You have 9 spendable crowns in your purse.');
  }
  assert.match(check({...purse,gold:1},'Two coins left?'),/1 spendable crown in/);
  assert.match(check({...purse,gold:0},'I’m down to a crown, right?'),/0 spendable crowns/);
});

test('the bowl and loose coins are counted independently, including an empty or distant bowl',()=>{
  for(const q of ['A pair in my purse and a couple in the crock, yes?',
    'My pocket holds twelve and the other one in the bowl?',
    'Two in the cracked clay bowl plus 100 loose?', 'Still ten in my purse and the rest in the vessel?',
    'Am I carrying fifteen coins?']){
    assert.match(check(carried,q),/13 spendable crowns.*bowl you carry.*two old crowns/);
  }
  const empty={...carried,flags:{...carried.flags,crownsTaken:3,reedsSearched:true}};
  const remote={...carried,inventory:[],flags:{...carried.flags,bowlTaken:false}};
  const q='Ten in my purse and one in the bowl?';
  assert.match(check(empty,q),/13 spendable crowns.*bowl you carry is empty/);
  assert.match(check(remote,q),/13 spendable crowns.*bowl in the reeds.*two old crowns/);
  assert.equal(initialCheck(purse,q),null);
  assert.equal(initialCheck({...carried,inventory:[]},q),null);
});

test('only a complete, present balance question can introduce an order',()=>{
  for(const raw of ['Ten in my purse.', 'Take ten coins?', 'Ten in her purse, correct?',
    'Two coins in the bowl?', 'Two in my purse and one on the throne?', 'Ten steps left?',
    'Three crowns?', 'Two left?', 'One with me?', 'Three coins, right?',
    'My health is ten, yes?', 'Ten crowns for passage, right?', 'I had ten coins before I paid?',
    'If I spend two, ten left?', 'Tell him I have nine coins?', 'Nine crowns left? What next?',
    '“Nine coins left?” Cross.', "Nine coins left? 'Go now.'", 'Nine coins left? Do not cross.',
    'Nine coins left? I won’t go.', 'Nine coins left? If so, read the stone.', 'Nine coins left? Read the stone later.',
    'Nine coins left? Pay the toll.', 'Nine coins left? Pocket the others.', null, 'x'.repeat(801)]){
    assert.equal(initialCheck(carried,raw),null,raw);
  }
});
