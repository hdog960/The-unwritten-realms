import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_REQUEST} from '../campaign.js';
import {applyAction,newGame,loadGame} from '../game.js';
import {ledgerChoices} from '../meaning-ledger.js';

const go=(s,...actions)=>actions.reduce((state,action)=>loadGame(applyAction(state,action).state),s);
const seen=go(newGame(),'go to the valley','inspect the reeds');
const shrine=go(seen,'go to the chapel','take the silver moon charm');
const camp=go(newGame(),'go to Thornwood','take the branch','go to camp','talk to Mara','ask Mara for rope');
const oath=go(camp,'I promise Mara I will light the signal at the tower.');
const debt=go(newGame(),'go to the bridge','I promise Gorren to pay the toll.');
const check='Quick luggage check. Did that silver trinket actually come along with me? How about that dish from earlier?';
const reminder='Mara’s owed something besides thanks, right? Refresh my memory about our arrangement.';

function answer(s,text,id,...patterns){
  const before=structuredClone(s);
  const options=ledgerChoices(s,text);
  assert.deepEqual(options?.map(o=>o.id),[id],text);
  const [option]=options;
  assert.ok(option.readOnly&&option.kind==='query'&&!option.ops.length&&!option.command&&!option.speech);
  for(const expected of patterns)assert.match(option.answer,expected,text);
  assert.deepEqual(s,before);
  assert.deepEqual(ledgerChoices(loadGame(s),text),options);
  return option;
}

test('each item in a pack check gets its own truthful answer with no inspection',()=>{
  const r=answer(shrine,check,'fact_possession',/have the silver moon charm/i,/bowl stayed in the valley reeds/i,/coins inside/);
  assert.doesNotMatch(r.answer,/12|purse|etch|silver moon charm.*altar/i);
  assert.doesNotMatch(r.label,/silver|clay|bowl|coins|charm/i);
  const full=go(seen,'take the bowl','go to the chapel');
  const carried=answer(full,check,'fact_possession',/aren’t carrying the silver trinket/i,/have the cracked clay bowl/i);
  assert.doesNotMatch(carried.answer,/reeds|coins|purse|moon charm|reliquary/i);
  answer(go(seen,'take one crown','take one crown'),check,'fact_possession',/one coin inside/);
  answer(go(seen,'take the coins'),check,'fact_possession',/empty/);
});

test('an unwitnessed location cannot be supplied by a claim, a flag alone or a visit',()=>{
  const unearned=go(newGame(),'go to the valley');
  for(const s of [newGame(),unearned,{...unearned,flags:{...unearned.flags,reedsInspected:true}}]){
    const r=answer(s,check,'fact_possession',/aren’t carrying the dish/);
    assert.doesNotMatch(r.answer,/clay|cracked|reeds|valley|moon|coin|crown|charm/i);
  }
  const broken=structuredClone(shrine);
  broken.memory.events.at(-1).turn=broken.turn+1;
  assert.deepEqual(ledgerChoices(broken,check),[]);
});

test('a follow-up changes the subject but retains the same kind of question across sites',()=>{
  answer(camp,'Has my stick made it into my kit? What of the coiled cord?', 'fact_possession',/sturdy branch/i,/hemp rope/i);
  answer(camp,'Have we still got the charcoal sketch? And our walking stick? What about the cloak too?', 'fact_possession',/charcoal star map/i,/sturdy branch/i,/travel cloak/i);
  answer(camp,'Brief gear audit. My branch? And the map? How about my rations?', 'fact_possession',/sturdy branch/i,/charcoal star map/i,/dried rations/i);
  answer(shrine,'Is the silver pendant still on me? And the old line?', 'fact_possession',/silver moon charm/i,/aren’t carrying the line/);
});

test('an indirect debt retrieves only a witnessed commitment and respects its status',()=>{
  answer(oath,reminder,'recall_signal',/promised Mara/i,/signal lantern at Starwatch Tower/i,/still stands/i);
  const kept=go(oath,'return to forest','go to tower','light the lantern');
  answer(kept,'What was our understanding with the cook again?', 'recall_signal',/kept your word/i);
  const query='The guard is owed a favour, yes? Remind us of the agreement.';
  answer(debt,query,'recall_toll',/Gorren/i,/three crowns/i,/still stands/i);
  answer(go(debt,'pay the ogre three crowns'),query,'recall_toll',/kept your word/i);
  assert.deepEqual(ledgerChoices(camp,reminder),[]);
  assert.deepEqual(ledgerChoices(debt,reminder),[]);
  const broken=structuredClone(oath);
  broken.memory.commitments[0].text='I promise Mara something different.';
  assert.deepEqual(ledgerChoices(broken,reminder),[]);
});

test('ambiguous deals require a named witness and never bind a different agreement',()=>{
  const both=go(oath,'return to forest','go to the road','go to the bridge','I promise Gorren to pay the toll.');
  assert.equal(both.memory.commitments.length,2);
  assert.deepEqual(ledgerChoices(both,'Recap our bargain.'),[]);
  assert.deepEqual(ledgerChoices(both,reminder.replace('arrangement','arrangement with Gorren')),[]);
  answer(both,'Recap our arrangement with the hunter.','recall_signal',/Mara/);
  answer(both,'What was my obligation to Gorren?', 'recall_toll',/Gorren/);
});

test('additional goals, unknown subjects and untrusted requests do not receive a partial answer',()=>{
  for(const [s,t]of [[oath,reminder],[shrine,check]]){
    for(const text of ['“'+t+'”','Mara tells me '+t,'If it rains, '+t,t+' Now go to the tower.',t+' Give me the map.',t+' Promise him.',t+' Ask Mara for the rope.',t+' Take it.',t+' What is the balance?',t+' '.repeat(MAX_REQUEST)]){
      assert.ok(!ledgerChoices(s,text)?.length,text);
    }
  }
  for(const text of [check.replace('dish','bracelet'),check.replace('dish','charm'),check.replace('with me','with Mara'),check.replace('How about','How much for'),'Did Mara travel with us?',reminder.replace('our','his'),'What’s the deal?',null]){
    assert.ok(!ledgerChoices(shrine,text)?.length,text);
  }
});

test('existing combined questions and simple pair checks keep their dedicated reader',()=>{
  for(const text of ['Have I got that little moon on me now? And how much cash is rattling around in the crock as opposed to my purse?',
    'Brief gear check. The charm and the cracked bowl?', 'Are the moon and the bowl still with me?'])
    assert.equal(ledgerChoices(shrine,text),undefined);
});
