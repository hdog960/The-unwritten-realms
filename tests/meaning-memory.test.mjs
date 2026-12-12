import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {recentMeaning,memoryHints} from '../meaning-memory.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {mayInterpret} from '../meaning-task.js';

const play=(s,...actions)=>actions.reduce((state,action)=>applyAction(state,action).state,s);
const start=(...actions)=>play(newGame(),...actions);
const reload=s=>loadGame(JSON.stringify({...s,history:[]}));
const camp=()=>start('Enter the forest','Follow the smoke','Talk to Mara');
const stream=()=>start('Enter the forest','Collect a sturdy branch','Return to the road','Follow the bell');
function interpret(s,raw,id){
  assert.ok(mayInterpret(s,raw,applyAction(s,raw)),raw);
  const result=resolveMeaning(s,raw,[id]);
  assert.ok(result?.state,raw);
  assert.deepEqual(result.state.inventory,s.inventory);
  assert.equal(result.state.gold,s.gold);
  assert.equal(result.state.scene,s.scene);
  return result;
}

test('a gift can be read, examined or displayed without asking for a list of gifts',()=>{
  const s=camp();
  const map=interpret(s,'I read what she just gave us.','read_map');
  const rope=reload(play(map.state,'Ask Mara for rope'));
  const inspect='I examine what the cook pressed into my hands.';
  assert.equal(interpret(rope,inspect,'inspect_rope').steps[0].target,'inventory.hemp_rope');
  for(const [raw,chosen,wrong] of [
    ['I show her what she gave us.','show_rope','show_map'],
    ['I show Mara what I just read.','show_map','show_rope']
  ]){
    assert.equal(interpret(rope,raw,chosen).steps[0].capability,'show');
    assert.equal(resolveMeaning(rope,raw,[wrong]),null);
  }
  const recalled=interpret(rope,'What did she just give me?','fact_supplies');
  assert.equal(recalled.steps.length,0);
  for(const raw of ["I don't show her what she gave us.",'I show her what Gorren gave us.',
    'I might show her what the hunter handed us.'])
    assert.equal(resolveMeaning(rope,raw,['show_rope']),null,raw);
  assert.equal(memoryHints(stream(),'Examine what she gave us.').received,undefined);
});

test('indirect local checks retain the verified technique but use the new site',()=>{
  for(const [setup,raw,id,method] of [
    ['Sound the water with my branch','Run that check again at this spot.','sound_water','sound'],
    ['Skim the water with my branch','Repeat my earlier experiment here.','skim_water','dip'],
    ['Dip my fingers in the water','Use the same technique here too.','touch_water','hand']
  ]){
    const here=reload(play(stream(),setup,'Enter the chapel'));
    const r=interpret(here,raw,id);
    assert.equal(r.steps[0].target,'chapel.water');
    assert.equal(r.steps[0].method,method);
    assert.equal(!!r.state.flags.probeChapel,method==='sound');
    assert.equal(resolveMeaning(here,"Don't "+raw.toLowerCase(),[id]),null);
    assert.equal(resolveMeaning(here,'Use the same technique on the bell.',[id]),null);
    assert.equal(resolveMeaning(play(stream(),'Enter the chapel'),raw,[id]),null);
  }
});

test('only real, retained acquisitions enter short-term memory, independently of the current subject',()=>{
  assert.deepEqual(recentMeaning(newGame()),{});
  const map=camp();
  assert.equal(recentMeaning(map).received,'inventory.charcoal_star_map');
  const rope=reload(play(map,'Ask Mara for a rope','Inspect the fire'));
  const before=structuredClone(rope);
  assert.deepEqual(recentMeaning(rope),{received:'inventory.hemp_rope',reference:'camp.fire'});
  assert.deepEqual(memoryHints(rope,'Look at what she handed me.'),{received:'inventory.hemp_rope'});
  assert.deepEqual(memoryHints(rope,'Study it closely.'),{reference:'camp.fire'});
  assert.deepEqual(memoryHints(rope,'Crouch beside the fire.'),{});
  assert.deepEqual(memoryHints(rope,'I say “Inspect what she gave me.”'),{});
  assert.deepEqual(rope,before);
  rope.inventory=rope.inventory.filter(item=>item!=='Hemp rope');
  assert.equal(recentMeaning(rope).received,undefined);
});

test('references honor ordered discoveries, unavailable objects and the end of a visit',()=>{
  const seen=start('Follow the bell','Inspect the reeds');
  assert.equal(recentMeaning(reload(seen)).reference,'valley.coins');
  assert.deepEqual(memoryHints(play(seen,'Take the coins'),'Look at them'),{});
  assert.equal(recentMeaning(play(seen,'Enter the chapel','Leave the chapel')).reference,undefined);
  const held=play(seen,'Take the bowl','Enter the chapel');
  assert.equal(recentMeaning(held).received,'inventory.clay_bowl');
  assert.equal(recentMeaning(held).reference,undefined);
});

test('elapsed turns expire sparse evidence and display text cannot manufacture new evidence',()=>{
  const s=play(camp(),'Ask Mara for rope');
  s.turn+=4;
  s.history.push({role:'narrator',text:'You found a rope.',canonical:'You dip your fingers in the water.'});
  assert.deepEqual(recentMeaning(reload(s)),{});
  assert.deepEqual(recentMeaning(s),{});
  delete s.memory;
  assert.deepEqual(recentMeaning(loadGame(s)),{});
});

test('a physical investigation can be repeated across a journey without reusing its local subject',()=>{
  for(const [command,method,target] of [
    ['Sound the water with my branch','sound','valley.water'],
    ['Skim the reeds with my branch','dip','valley.reeds'],
    ['Dip my fingers into the water','touch','valley.water']
  ]){
    const s=reload(play(stream(),command,'Enter the chapel'));
    assert.deepEqual(memoryHints(s,'Try the same approach here.'),{method,target},command);
    assert.deepEqual(memoryHints(s,'Inspect my cloak again.'),{});
    assert.equal(recentMeaning(s).reference,undefined);
    assert.deepEqual(memoryHints(play(s,'Leave the chapel'),'Do that again.'),{});
  }
  const combined=play(stream(),'Probe the reeds with my stick and enter the chapel.');
  assert.deepEqual(memoryHints(combined,'Repeat that here.'),{method:'sound',target:'valley.reeds'});
});

test('only a completed investigation counts, and a more recent method supersedes depth evidence',()=>{
  const empty=start('Follow the bell');
  for(const action of ['Inspect the water','Probe the water with my branch','Probe the water with my fingers',
    'Compare my soundings','I might dip my hand into the water.']){
    assert.equal(recentMeaning(play(empty,action)).method,undefined,action);
  }
  const rope=play(camp(),'Ask Mara for a rope','Return to the forest','Return to the road','Follow the bell',
    'Dip my rope into the water');
  assert.equal(recentMeaning(rope).method,undefined);
  const second=play(stream(),'Sound the water with my branch','Touch the water in the reeds');
  assert.equal(recentMeaning(second).method,'touch');
  assert.equal(recentMeaning(second).target,'valley.reeds');
  const other=play(second,'Inspect the chapel');
  assert.equal(memoryHints(other,'Do that again.').method,undefined);
  assert.equal(memoryHints(other,'Repeat the water test.').method,'touch');
});

test('explicit operation tags preserve methods without interpreting semantic request text or prose',()=>{
  for(const [raw,id,method] of [
    ['I use my staff to judge how deep the shallows are.','sound_water','sound'],
    ['I use my staff to skim the surface of the shallows.','skim_water','dip'],
    ['I slide my fingertips through the cold shallows.','touch_water','touch']
  ]){
    const result=resolveMeaning(stream(),raw,[id]);
    assert.ok(result?.event,id);
    result.event.outcome='Unrelated words about a secret discovery.';
    assert.deepEqual(memoryHints(reload(result.state),'Repeat the same test.'),{method,target:'valley.water'});
  }
});

test('a unique open promise uses witnessed objectives and survives a long journey until settled',()=>{
  const a=play(camp(),'I promise Mara to light the lantern','Return to the forest','Follow the tracks to the tower');
  a.turn+=5;
  const s=reload(a);
  assert.match(memoryHints(s,'What did I pledge to do?').obligation,/Mara.*light.*lantern/);
  assert.deepEqual(memoryHints(s,'Read the chart'),{});
  assert.deepEqual(memoryHints(s,'What did I promise Gorren?'),{});
  assert.equal(recentMeaning(play(s,'Light the signal lantern')).obligation,undefined);
  const b=start('Approach the bridge','I promise Gorren to pay the toll');
  assert.match(recentMeaning(b).obligation,/Gorren.*pay.*toll/);
  assert.equal(recentMeaning(play(b,'Tell Gorren a story')).obligation,undefined);
  for(const action of ['I tell Mara I lit the lantern','I promise Mara to bring her a pearl.'])
    assert.equal(recentMeaning(play(camp(),action)).obligation,undefined);
});
