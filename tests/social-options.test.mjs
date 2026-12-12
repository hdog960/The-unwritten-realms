import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {socialOptions} from '../social-options.js';

const play=(s,...commands)=>commands.reduce((previous,command)=>loadGame(JSON.stringify(applyAction(previous,command).state)),s);
const camp=play(newGame(),'Go to Thornwood','Go to camp');
const bridge=play(newGame(),'Go to the bridge');
const options=s=>socialOptions(s,getSceneAffordances(s).entities);
const option=(s,id)=>options(s).find(x=>x.id===id);

function execute(s,o){
  const before=structuredClone(s);
  const r=applyAction(s,o.command);
  assert.deepEqual(s,before);
  assert.ok(!r.recordedClarification&&!r.freeform&&r.steps.every(x=>x.succeeded));
  assert.deepEqual(r.steps.map(x=>x.capability+' '+(x.resolvedTarget||x.target)),o.ops);
  assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
  assert.equal(r.state.scene,s.scene);
  assert.equal(r.state.gold,s.gold);
  assert.equal(r.state.flags.ogre,s.flags.ogre);
  return r.state;
}

test('social choices distinguish introductions and material requests from equipment enquiries',()=>{
  const old=structuredClone(camp);
  const introduction=option(camp,'meet_mara');
  const copy=option(camp,'request_map');
  assert.equal(introduction.kind,'talk');
  assert.equal(copy.kind,'request');
  assert.ok(copy.anchor.test('Could you draw me a chart?'));
  for(const id of ['ask_map','ask_rope','greet_mara','ask_starwatch','ask_watch','ask_bells','rope_limit']){
    const o=option(camp,id);
    assert.ok(o.answer&&!o.command);
    assert.equal(o.kind,'query');
    assert.deepEqual(o.ops,[]);
  }
  assert.match(option(camp,'ask_map').answer,/keep.*chapel.*Tower/i);
  assert.match(option(camp,'ask_rope').answer,/hemp rope/i);
  assert.match(option(camp,'rope_limit').answer,/talk/i);
  assert.equal(option(camp,'request_rope'),undefined);
  assert.deepEqual(camp,old);
  for(const o of [introduction,copy]){
    const met=execute(camp,o);
    assert.deepEqual(met.inventory,[...camp.inventory,'Charcoal star map']);
    assert.ok(met.flags.campMet&&met.flags.hunterMap);
    assert.equal(option(met,'meet_mara'),undefined);
    assert.equal(option(met,'request_map'),undefined);
    assert.match(option(met,'map_status').answer,/already gave/i);
    assert.ok(option(met,'request_rope').anchor.test('Can she part with that coil?'));
    const equipped=execute(met,option(met,'request_rope'));
    assert.deepEqual(equipped.inventory,[...met.inventory,'Hemp rope']);
    assert.equal(option(equipped,'request_rope'),undefined);
    assert.match(option(equipped,'rope_limit').answer,/only coil/);
  }
});

test('read-only toll answers reflect settlements without treating a claim as payment',()=>{
  const claim=play(bridge,"I tell Gorren, 'I paid you.'");
  for(const s of [bridge,claim]){
    assert.ok(option(s,'ask_toll').anchor.test('Would that get us across?'));
    assert.match(option(s,'ask_toll').answer,/three crowns.*story/i);
    assert.match(option(s,'ask_story').answer,/keep your three crowns/i);
    assert.ok(options(s).every(o=>!o.command));
    assert.equal(s.gold,12);
  }
  const paid=play(bridge,'Pay the toll');
  assert.match(option(paid,'ask_toll').answer,/already paid three crowns/i);
  assert.equal(option(paid,'ask_story'),undefined);
  const told=play(bridge,'Tell the ogre a good story');
  assert.match(option(told,'ask_toll').answer,/story settled it/i);
  for(const state of ['dead','fled']){
    const empty=structuredClone(bridge);
    empty.flags.ogre=state;
    assert.deepEqual(options(empty),[]);
  }
  assert.deepEqual(socialOptions(camp,[]),[]);
});

test('only grounded promises can be recalled, in camp or elsewhere',()=>{
  const met=play(camp,'Talk to Mara');
  const report=play(met,'I tell Mara that I lit the signal.');
  assert.equal(option(report,'recall_signal'),undefined);
  const promise=play(met,'I promise Mara to light the signal lantern');
  const tower=play(promise,'Go to Thornwood','Go to the tower');
  assert.match(option(tower,'recall_signal').answer,/Mara.*signal.*still stands/);
  assert.equal(options(tower).length,1);
  const lit=play(tower,'Light the signal lantern');
  assert.match(option(lit,'recall_signal').answer,/kept your word/);
  const broken=play(promise,'Withdraw my promise to Mara');
  assert.match(option(broken,'recall_signal').answer,/broken/);
  assert.equal(option(broken,'request_rope'),undefined);
  const pledged=play(bridge,'I promise Gorren to pay the toll');
  assert.match(option(pledged,'recall_toll').answer,/Gorren.*three crowns.*still stands/);
  assert.match(option(play(pledged,'Pay the toll'),'recall_toll').answer,/kept your word/);
});

test('showing a carried object preserves ownership and binds the present witness',()=>{
  const dressed=play(newGame(),'Go to the valley','Inspect the reeds','Take the bowl','Go to the chapel',
    'Take the silver moon charm','Go back to the valley','Return to the road','Go to Thornwood','Go to camp','Talk to Mara');
  dressed.inventory.push('Dark moon shard');
  const crossing=play(dressed,'Return to the forest','Go to the road','Go to the bridge');
  assert.equal(crossing.scene,'bridge');
  for(const s of [dressed,crossing]){
    const menu=options(s);
    assert.equal(new Set(menu.map(o=>o.id)).size,menu.length);
    for(const o of menu){
      assert.match(o.id,/^[a-z_]{1,24}$/);
      assert.ok(o.label.length<=60&&o.anchor.ignoreCase);
      assert.ok(o.answer?!o.command:!!o.command);
    }
    assert.equal(menu.filter(x=>x.kind==='show').length,4);
    for(const o of menu.filter(x=>x.kind==='show')){
      const shown=execute(s,o);
      assert.deepEqual(shown.inventory,s.inventory);
      assert.equal(shown.flags.crownsTaken,s.flags.crownsTaken);
      if(o.id==='show_bowl')assert.ok(shown.flags[s.scene==='camp'?'maraSawBowl':'gorrenSawBowl']);
    }
  }
  assert.ok(!option(bridge,'show_bowl'));
  const trusted=structuredClone(crossing);
  trusted.flags.maraVouched=true;
  assert.equal(option(trusted,'show_map'),undefined);
});
