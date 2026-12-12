import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {pairedCheck} from '../meaning-check.js';
import {meaningTask} from '../meaning-task.js';
import {resolveMeaning} from '../meaning-runtime.js';

const play=(s,...commands)=>commands.reduce((state,cmd)=>loadGame(applyAction(state,cmd).state),s);
const start=(...commands)=>play(newGame(),...commands);
function check(s,q,id){
  const before=structuredClone(s);
  const o=pairedCheck(s,q);
  assert.equal(o?.id,'fact_'+id,q);
  assert.equal(o.kind,'query');
  assert.equal(o.readOnly,true);
  assert.equal(o.command,undefined);
  assert.deepEqual(o.ops,[]);
  assert.ok(o.anchor.test(q.toLowerCase()));
  assert.doesNotMatch(o.label,/Mara|Gorren|hemp|charcoal|crowns|paid|dark|burning|moon|Keep/);
  const menu=JSON.parse(meaningTask(s,q).messages[1].content).choices;
  assert.deepEqual(menu,{[o.id]:o.label});
  const result=resolveMeaning(s,q,[o.id]);
  assert.equal(result?.outcome,o.answer,q);
  assert.deepEqual(result.steps,[]);
  for(const key of ['flags','inventory','gold','scene','journal'])assert.deepEqual(result.state[key],s[key],q);
  const operation={supplies:'request_rope',toll:'go_fortress',signal:'light_lantern'}[id];
  assert.equal(resolveMeaning(s,q,[operation]),null,q);
  assert.deepEqual(s,before);
  for(const extra of [' Ask her for another.',' Pay him.',' Cross now.',' Light it.'])
    assert.equal(pairedCheck(s,q+extra),undefined,q+extra);
  assert.equal(pairedCheck(s,'I said “'+q+'”'),undefined);
  return o.answer;
}

test('both gifts need their own witnessed receipt and a place in the pack',()=>{
  const camp=start('Go to Thornwood','Go to camp','Talk to Mara');
  const q='Taking stock. Did I receive both something to tie knots with and a guide to the chapel from her?';
  camp.history.push({role:'narrator',text:'She handed you a rope.'});
  assert.equal(pairedCheck(camp,q),undefined);
  const s=play(camp,'Ask Mara for rope');
  assert.match(check(s,q,'supplies'),/Mara.*star map.*one coil of hemp rope/);
  assert.match(check(s,'Did she give me a way to locate the keep and a climbing line?','supplies'),/charcoal.*hemp/);
  for(const other of ['Did I get a map and rope from the ogre?','Do I get a map and a rope?',
    'Did I receive a map and a drawing?','Did I get a map and rope and a branch?'])
    assert.equal(pairedCheck(s,other),undefined,other);
  const away=play(s,'Go to Thornwood','Take the branch');
  assert.equal(pairedCheck(away,q),undefined);
  assert.match(check(away,'Did I get both a map and a cord from Mara?','supplies'),/star map.*rope/);
  away.memory.events=[];
  assert.equal(pairedCheck(away,'Did I get a map and rope from Mara?'),undefined);
  s.inventory=s.inventory.filter(name=>name!=='Charcoal star map');
  assert.equal(pairedCheck(s,q),undefined);
});

test('passage and current funds use the actual agreement and confirmed debits',()=>{
  const bridge=start('Go to the bridge');
  const q='Before we set foot on the bridge, how much have we got left after the fee? Are we free to cross?';
  assert.equal(pairedCheck(bridge,q),undefined);
  const open='Am I clear to go, and how many crowns do I have left?';
  assert.match(check(bridge,open,'toll'),/unpaid.*12 spendable crowns/);
  const paid=play(bridge,'Pay the toll');
  assert.match(check(paid,q,'toll'),/paid Gorren.*passage.*9 spendable crowns/);
  assert.match(check(paid,open,'toll'),/passage.*9 spendable crowns/);
  assert.equal(pairedCheck(paid,'How much would I have after paying? May I cross?'),undefined);
  assert.equal(pairedCheck(paid,'How much is in my purse? And cross now?'),undefined);
  paid.memory.events=[];
  assert.equal(pairedCheck(paid,q),undefined);
});

test('learning and signaling vary independently and unseen lore stays private',()=>{
  const tower=start('Go to Thornwood','Go to the tower');
  const q='Does knowing the alignment imply that we’ve already lit the signal lantern? Keep it unlit.';
  const read='Did reading the star chart mean I sent a signal too?';
  assert.equal(pairedCheck(newGame(),q),undefined);
  const dark=check(tower,q,'signal');
  assert.match(dark,/haven’t learned.*dark/);
  assert.doesNotMatch(dark,/\bring\b|moon|iron|keep/i);
  const learned=play(tower,'Read the chart');
  assert.match(check(learned,q,'signal'),/know the alignment.*dark.*haven’t sent/);
  const lit=play(tower,'Light the signal lantern');
  assert.match(check(lit,read,'signal'),/haven’t read.*burns/);
  assert.match(check(play(learned,'Light the signal lantern'),read,'signal'),/learned.*burns/);
  const mapped=start('Go to Thornwood','Go to camp','Talk to Mara','Go to Thornwood','Go to the tower');
  assert.match(check(mapped,q,'signal'),/know the alignment.*dark/);
  assert.match(check(mapped,read,'signal'),/haven’t read.*dark/);
  for(const other of ['Would reading the chart mean I sent a signal?', 'Does knowing the alignment mean I should send a signal?',
    'Does knowing the alignment mean I lit the lantern? Leave it dark and go downhill.'])
    assert.equal(pairedCheck(learned,other),undefined,other);
});
