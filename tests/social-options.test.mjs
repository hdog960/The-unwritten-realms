import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {mayInterpret,meaningTask} from '../meaning-task.js';
import {socialOptions,socialIntent,displayIntent,displayFocus,displayToWitness,viewInvite,wantsDirections,conversationOpener,introductoryGift,supplyOrder,repeatSupply,tollEstimate,request,gift,stock,localExchange} from '../social-options.js';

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

test('a toll quote distinguishes spendable crowns from a full payment or shortfall',()=>{
  for(const [gold,preview] of [
    [0,'3 crowns short'],[1,'2 crowns short'],[2,'1 crown short'],
    [3,'would leave you with 0 crowns'],[4,'would leave you with 1 crown'],
    [12,'would leave you with 9 crowns'],[15,'would leave you with 12 crowns']
  ]){
    const s={...bridge,gold},before=structuredClone(s);
    const quote=option(s,'ask_toll');
    assert.equal(quote.kind,'query');
    assert.deepEqual(quote.ops,[]);
    assert.equal(quote.command,undefined);
    assert.ok(quote.answer.includes('You have '+gold+(gold===1?' crown':' crowns')+' to spend.'));
    assert.ok(quote.answer.includes(preview+'.'),quote.answer);
    if(gold<3){
      assert.doesNotMatch(quote.answer,/would leave|-\d/);
      assert.doesNotMatch(option(s,'ask_story').answer,/your three crowns/i);
    }
    assert.deepEqual(s,before);
  }
  const packed=play(newGame(),'Go to the valley','Inspect the reeds','Take the bowl','Return to the road','Go to the bridge');
  assert.ok(packed.flags.bowlTaken&&packed.flags.crownsTaken===0);
  assert.match(option(packed,'ask_toll').answer,/12 crowns to spend.*9 crowns/);
  const richer=play(packed,'Take two coins from the bowl');
  assert.match(option(richer,'ask_toll').answer,/14 crowns to spend.*11 crowns/);
});

test('toll enquiries distinguish purse, carried coins and total without paying or withdrawing',()=>{
  const s=play(newGame(),'Go to the valley','Inspect the reeds','Take the bowl',
    'Go to the road','Go to the bridge','Take two crowns from the bowl');
  const before=structuredClone(s);
  for(const raw of [
    'How many loose crowns have I got and how much does Gorren want?',
    'What does Gorren charge? How many coins are still in the dish?',
    'How many crowns do I have? What is his toll?',
    'How many crowns are in my bowl? What does my purse hold? What is the toll?',
    'What is the fee? How much is in my dish? No crossing yet.'
  ]){
    assert.ok(tollEstimate(raw),raw);
    const answer=resolveMeaning(s,raw,['ask_toll']);
    assert.ok(answer,raw);
    assert.match(answer.outcome,/three crowns.*14 crowns to spend from your purse.*bowl holds 1 crown,.*15 crowns.*11 crowns in your purse/i);
    assert.deepEqual(answer.steps,[]);
    assert.equal(answer.state.gold,s.gold);
    assert.equal(answer.state.scene,s.scene);
    assert.deepEqual(answer.state.inventory,s.inventory);
    assert.deepEqual(answer.state.flags,s.flags);
    assert.deepEqual(s,before);
  }
  for(const raw of ['What is the fee? Take a coin from my bowl.',
    'What is the toll? How much is in the bowl? Pay him.',
    'What is the bowl made of? What does Gorren charge?',
    'What does Gorren charge? How much is in his purse?',
    'How much is in my purse? What is the toll? What does the guard look like?'])
    assert.equal(tollEstimate(raw),false,raw);
});

test('toll accounting follows withdrawals, actual settlements and possession of the bowl',()=>{
  const full=play(newGame(),'Go to the valley','Inspect the reeds','Take the bowl','Go to the road','Go to the bridge');
  const partial=play(full,'Take one crown from the bowl');
  const paid=play(partial,'Pay the toll');
  const empty=play(paid,'Take two crowns from the bowl');
  assert.match(option(full,'ask_toll').answer,/12 crowns to spend.*bowl holds 3 crowns.*15 crowns.*9 crowns in your purse/);
  assert.match(option(partial,'ask_toll').answer,/13 crowns to spend.*bowl holds 2 crowns.*15 crowns.*10 crowns in your purse/);
  assert.match(option(paid,'ask_toll').answer,/already paid.*10 crowns to spend.*bowl holds 2 crowns.*12 crowns/i);
  assert.doesNotMatch(option(paid,'ask_toll').answer,/would leave/);
  assert.match(option(empty,'ask_toll').answer,/12 crowns to spend.*bowl is empty/);
  assert.match(option({...full,gold:1},'ask_toll').answer,/1 crown to spend.*bowl holds 3 crowns.*4 crowns.*2 crowns short/);
  const without=play(newGame(),'Go to the valley','Inspect the reeds','Take one crown','Go to the road','Go to the bridge');
  assert.doesNotMatch(option(without,'ask_toll').answer,/bowl|15 crowns/);
  const quote=socialOptions(without,getSceneAffordances(without).entities,'Can my dish money cover the fare?').find(o=>o.id==='ask_toll');
  assert.match(quote.answer,/13 crowns to spend.*aren’t carrying a bowl/);
});

test('partial offers and promises leave the full price and story alternative available',()=>{
  const promised=play(bridge,'I promise Gorren to pay the toll');
  const offered=play(promised,'I offer Gorren two crowns');
  const quote=option(offered,'ask_toll');
  for(const question of ['Can I afford it?','What are my alternatives?','Would two be enough?',
    'Could we do installments?','Would you take less?','What would my balance be?','What would that leave me with?']){
    assert.ok(quote.anchor.test(question),question);
    assert.ok(!option(offered,'ask_duty').anchor.test(question),question);
  }
  assert.match(quote.answer,/not a coin yet.*three crowns or a good story.*full toll.*one or two crowns.*12 crowns.*9 crowns/i);
  assert.equal(offered.flags.ogre,'guarding');
  assert.match(option(offered,'recall_toll').answer,/still stands/);
});

test('earned alternatives are conditional and an open crossing never quotes another deduction',()=>{
  const marked=play(camp,'Talk to Mara','I promise Mara to light the signal lantern','Return to the forest',
    'Go to the tower','Light the signal lantern','Return to the forest','Go to camp','Show Mara my map',
    'Return to the forest','Return to the road','Go to the bridge');
  assert.match(option(marked,'ask_toll').answer,/Mara’s mark/);
  assert.ok(option(marked,'ask_toll').anchor.test('Would Mara’s mark work?'));
  const noMap=getSceneAffordances(marked).entities.filter(e=>e.id!=='inventory.charcoal_star_map');
  assert.doesNotMatch(socialOptions(marked,noMap).find(o=>o.id==='ask_toll').answer,/Mara’s mark/);
  const warned=play(newGame(),'Go to Thornwood','Collect a sturdy branch','Go to camp','Talk to Mara',
    'Ask Mara for rope','Return to the forest','Return to the road','Go to the bridge','Warn Gorren about the slab');
  assert.doesNotMatch(option(warned,'ask_toll').answer,/mark|repair/i);
  const fixed=play(warned,'Examine the chain and hoist','Lower the slab with the hoist','Repair the peg');
  assert.match(option(fixed,'ask_toll').answer,/ask Gorren to waive.*repair/);
  for(const [s,status] of [
    [play(bridge,'Pay the toll'),/already paid.*9 crowns to spend/i],
    [play(bridge,'Tell the ogre a good story'),/story settled.*12 crowns to spend/i],
    [play(marked,'Show Gorren my map'),/waived.*12 crowns to spend/i],
    [play(fixed,'Ask Gorren to waive the toll'),/waived.*12 crowns to spend/i],
    [play(bridge,'Throw a stone into the ravine','Sneak past the ogre'),/without paying.*12 crowns to spend/i]
  ]){
    const reply=option(s,'ask_toll').answer;
    assert.match(reply,status);
    assert.doesNotMatch(reply,/would leave|short|due at once|could ask|could also/i);
  }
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

test('the first meeting can follow a sensory request, and a job can stand in for a name',()=>{
  const meet=option(camp,'meet_mara');
  for(const input of ['I sniff the air, then greet the cook.','I step over to exchange pleasantries with the cartographer.',
    'Good afternoon, chef!','Time to make her acquaintance.']){
    assert.ok(meet.anchor.test(input)&&socialIntent.test(input),input);
  }
  assert.ok(!socialIntent.test('I watch the woman at the fire from here.'));
  assert.ok(!socialIntent.test('Hey, do you have a map?'));
  assert.ok(option(bridge,'greet_gorren').anchor.test('A nod to the toll collector.'));
  const greeted=execute(camp,meet);
  assert.equal(greeted.flags.hunterMap,true);
  assert.equal(option(greeted,'meet_mara'),undefined);
});

test('casual borrowing requests and checks on remaining stock have separate cues',()=>{
  const met=play(camp,'Talk to Mara');
  const ask=option(met,'request_rope');
  for(const input of ['Any chance you could spot me some cord?','Think the hunter could part with a hank of hemp?',
    'Might we take a coil with us?','I ask her for a length of twine.']){
    assert.ok(ask.anchor.test(input)&&request.test(input)&&gift.test(input)&&!stock.test(input),input);
  }
  for(const input of ['Have you got any line?', 'Has she still got any twine?', 'Just curious, is that spare rope?',
    'I ask the cook if she has a length of cord.']){
    assert.ok(stock.test(input)&&option(met,'ask_rope').anchor.test(input),input);
  }
});

test('an item can be tilted toward its maker without changing hands',()=>{
  const s=play(camp,'Talk to Mara','Ask Mara for rope');
  const list=raw=>socialOptions(s,getSceneAffordances(s).entities,raw);
  for(const raw of ['I unfold the drawing for the mapmaker to study.',
    'I lay out my parchment where the artist can read it.', 'I place the diagram in front of her.']){
    const seen=list(raw).find(o=>o.id==='show_map');
    assert.ok(seen.anchor.test(raw)&&displayIntent.test(raw),raw);
    assert.deepEqual(execute(s,seen).inventory,s.inventory);
  }
  for(const raw of ['I turn my sketch toward Gorren.', 'Show me your charcoal drawing.',
    'I let him see my parchment.','I ask Mara to show us the chart.']){
    assert.ok(!list(raw).some(o=>o.kind==='show'),raw);
  }
  for(const raw of ['I unfold my copy for a closer look.','I raise the drawing. Can she see the path?'])
    assert.ok(!displayIntent.test(raw),raw);
});

test('a find can be selected by its recorded origin even after two other acquisitions',()=>{
  const s=play(newGame(),'Go to the valley','Inspect the reeds','Take the bowl','Go to the chapel',
    'Take the silver moon charm','Go back to the valley','Go to the road',
    'Go to Thornwood','Take the branch','Go to camp','Talk to Mara','Ask Mara for rope');
  const shows=raw=>socialOptions(s,getSceneAffordances(s).entities,raw).filter(o=>o.kind==='show');
  for(const [raw,id] of [
    ["I'd like the cook to inspect my find from Thornwood.",'branch'],
    ['I invite her to examine what I took from the reeds.','bowl'],
    ['I show her the souvenir I pulled out of the reliquary.','charm'],
    ['I let her have a peek at what I brought back from the pines.','branch'],
    ['I show her the cord I got at camp.','rope']
  ]){
    const menu=shows(raw);
    assert.deepEqual(menu.map(o=>o.id),['show_'+id],raw);
    assert.ok(displayIntent.test(raw)&&menu[0].anchor.test(raw),raw);
    assert.deepEqual(execute(s,menu[0]).inventory,s.inventory);
  }
  for(const raw of ['I show the cook my find from camp.','I show the cook the bowl I found in the forest.',
    'I show the cook what I got from the vault.', 'I want the toll collector to see my hiking staff.',
    'I want Mara to show me the rope.', 'I invite her to inspect her own map.'])
    assert.deepEqual(shows(raw),[],raw);
  const noBranch=getSceneAffordances(s).entities.filter(e=>e.id!=='inventory.sturdy_branch');
  assert.ok(!socialOptions(s,noBranch,'Show the cook my find from the forest.').some(o=>o.kind==='show'));
});

test('a reported find cannot substitute for a recorded acquisition',()=>{
  const met=play(camp,'Talk to Mara','Ask Mara for rope','I tell Mara I found a rope in the valley.');
  const raw='I bring out my find from the valley so she gets a closer look.';
  assert.ok(displayIntent.test(raw));
  assert.ok(!socialOptions(met,getSceneAffordances(met).entities,raw).some(o=>o.kind==='show'));
});

test('preparing a carried item and offering a look bind one object and the local observer',()=>{
  const met=play(newGame(),'Go to the valley','Inspect the reeds','Take one crown','Take the bowl',
    'Return to the road','Go to Thornwood','Take the branch','Go to camp','Talk to Mara','Ask Mara for rope');
  const crossing=play(met,'Return to the forest','Go to the road','Go to the bridge');
  for(const [s,text,id] of [
    [met,'I dig out my clay dish from the reeds, then let the cook examine it. Nothing changes hands.','show_bowl'],
    [met,'I produce the old stick from Thornwood and give our host a better view of it. Only a peek.','show_branch'],
    [met,'I pull out my coil from my satchel. I show the hunter this, then tuck it away.','show_rope'],
    [met,'I unfold my charcoal star map so she can read it.','show_map'],
    [crossing,'I take out the little container and let the guard have a quick look at it.','show_bowl'],
    [crossing,'Give him a glimpse of the souvenir from the pines.','show_branch'],
    [crossing,'I hold my hemp rope up for Gorren to inspect.','show_rope']
  ]){
    const before=structuredClone(s);
    assert.deepEqual(displayToWitness(s,text),[id],text);
    assert.deepEqual(s,before);
    const shown=execute(s,option(s,id));
    assert.deepEqual(shown.inventory,s.inventory);
    assert.equal(shown.flags.crownsTaken,s.flags.crownsTaken);
    if(id==='show_bowl')assert.ok(shown.flags[s.scene==='camp'?'maraSawBowl':'gorrenSawBowl']);
  }
});

test('a call for attention and a directed gesture show the carried object without surrendering it',()=>{
  const met=play(newGame(),'Go to Thornwood','Take the branch','Go to camp','Talk to Mara','Ask Mara for rope');
  const crossing=play(met,'Return to the forest','Go to the road','Go to the bridge');
  for(const [s,text,id] of [
    [met,'Hunter, check out this find! I turn my hiking staff in her direction for a better view, maintaining my grip.','show_branch'],
    [met,'Mara, take a look. I tilt my sketch your way, keeping a secure hold on it.','show_map'],
    [crossing,'Hey, guard! I hold my cord up toward him for a peek.','show_rope'],
    [crossing,"I lift my stick in Gorren’s direction, still keeping a tight grip.",'show_branch']
  ]){
    assert.deepEqual(displayToWitness(s,text),[id],text);
    assert.deepEqual(execute(s,option(s,id)).inventory,s.inventory);
  }
  for(const text of [
    'I turn my sketch my way for a better view.', 'I angle my rope his way.',
    'Mara, I tilt the bowl toward her for a better view.', 'Mara, look! I turn your stick her way.',
    'Mara, I angle my staff her way and give it to her.', 'Mara, inspect my map. I hold my rope her way.',
    'Mara, show her my rope.', 'Gorren, I hold my sketch your way.', 'If she asks, I turn my stick her way.'
  ])assert.equal(displayToWitness(met,text),null,text);
  for(const text of ['I tilt my rope his way.', 'Gorren, I hold my sketch your way.',
    'Hunter, please show her my rope.', 'I lift my rope your way, letting go of it.'])
    assert.ok(!socialOptions(met,getSceneAffordances(met).entities,text).some(o=>o.kind==='show'),text);
});

test('an invitation to look names a local observer and one carried object',()=>{
  const met=play(newGame(),'Go to Thornwood','Take the branch','Go to camp','Talk to Mara');
  const crossing=play(met,'Return to the forest','Go to the road','Go to the bridge');
  for(const [s,text] of [
    [met,'Hunter, take a good look at this bit of timber. I hold onto my end.'],
    [met,'Mara, please have a close look at my branch.'],
    [met,'Here, cook, have a gander at this length of wood I picked up. I keep hold of it.'],
    [crossing,'Guard, check out my walking stick from Thornwood! I keep hold of my end.']
  ]){
    assert.ok(viewInvite.test(text)&&displayIntent.test(text),text);
    assert.deepEqual(displayToWitness(s,text),['show_branch'],text);
    assert.ok(mayInterpret(s,text,applyAction(s,text)),text);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,text).messages[1].content).choices),['show_branch']);
    const r=resolveMeaning(s,text,['show_branch']);
    assert.equal(r?.resolvedAction,'show '+(s===met?'camp.mara':'bridge.ogre'),text);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.equal(resolveMeaning(s,text,['inspect_branch']),null);
    assert.equal(resolveMeaning(s,text,['request_rope']),null);
  }
  for(const text of [
    'Gorren, take a look at my branch.', 'Mara, get a look at this stick from the reeds!',
    'Mara, have a look at this branch and the map.', 'Mara, take a peek at your stick.',
    'Mara, have a look at my branch. I let go of it.', 'Mara, have a look at this rope I picked up.'
  ]){
    assert.equal(displayToWitness(met,text),null,text);
    assert.equal(resolveMeaning(met,text,['show_branch']),null,text);
    assert.equal(resolveMeaning(met,text,['inspect_branch']),null,text);
    assert.equal(resolveMeaning(met,text,['request_rope']),null,text);
  }
  for(const text of [
    'I have a gander at my branch.', 'Mara, I take a look at my stick.',
    'Take a look at my branch.', 'I ask Mara, take a look at this stick.'
  ])assert.equal(viewInvite.test(text),false,text);
  assert.ok(resolveMeaning(met,'I have a gander at my branch.',['inspect_branch']));
  assert.ok(resolveMeaning(met,'Mara, I take a look at my stick.',['inspect_branch']));
});

test('a display pronoun can refer to a unique find even after later gifts and a promise',()=>{
  const met=play(newGame(),'Go to the valley','Inspect the reeds','Take the bowl','Go to the road',
    'Go to Thornwood','Go to camp','Talk to Mara','Ask Mara for rope','I promise Mara I will light the signal at the tower.');
  assert.ok(met.memory.commitments.length);
  for(const text of [
    'Here, hunter, see what we hauled out of the reeds! We tilt it her way, our fingers curled around the rim.',
    'Mara, see what I pulled from the rushes! I raise it for her to inspect.',
    '“Look what I retrieved from the valley!” I show her it.'
  ]){
    assert.deepEqual(displayToWitness(met,text),['show_bowl'],text);
    assert.ok(mayInterpret(met,text,applyAction(met,text)),text);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(met,text).messages[1].content).choices),['show_bowl']);
    const r=resolveMeaning(met,text,['show_bowl']);
    assert.equal(r?.resolvedAction,'show camp.mara',text);
    assert.ok(r.state.flags.maraSawBowl);
    assert.equal(r.state.flags.bowlStudied,met.flags.bowlStudied);
    assert.deepEqual(r.state.inventory,met.inventory);
    assert.equal(r.state.flags.crownsTaken,0);
    assert.equal(r.state.gold,met.gold);
    assert.deepEqual(r.state.memory.commitments,met.memory.commitments);
    assert.equal(resolveMeaning(met,text,['study_bowl']),null);
  }
  for(const text of [
    'Gorren, see what I hauled out of the reeds! I hold it out for her to look at.',
    'Mara, see what I fished out of the reeds! I hold it out for him to see.',
    'Mara, see what I found in Thornwood! I hold it out for her to see, my thumbs hooked over the rim.',
    'Mara, see what I brought back from the reeds. I hold my rope up for her to see.',
    'Here, Mara, look what I found at camp! I hold it out for her to inspect.',
    'I hold it up for her to see, my fingers hooked over the rim.',
    'Mara, see what I brought back from the reeds! I hold it out for her to examine, then give it to her.'
  ]){
    assert.equal(displayToWitness(met,text),null,text);
    for(const id of ['show_bowl','show_rope','show_map','study_bowl'])assert.equal(resolveMeaning(met,text,[id]),null,text);
  }
});

test('a spoken invitation can frame a display while the player keeps the find and its contents',()=>{
  const met=play(newGame(),'Go to the valley','Inspect the reeds','Take the bowl','Go to the road',
    'Go to Thornwood','Take the branch','Go to camp','Talk to Mara');
  const crossing=play(met,'Return to the forest','Go to the road','Go to the bridge');
  for(const [s,text,id] of [
    [met,'“Take a peek, Mara!” I turn the clay dish her way and let her look inside. It stays mine, with the coins intact.','show_bowl'],
    [met,"'See what I picked up in the forest!' I lift the staff toward the cook, then let her examine it.",'show_branch'],
    [met,'I’m keeping it. "Hunter, have a look!" I hold up my drawing for her to examine.','show_map'],
    [crossing,'“Guess what I found by the reeds!” I tilt my vessel toward the guard and let him peek in. Nothing changes hands.','show_bowl'],
    [crossing,'“Check this out!” I show Gorren my staff.','show_branch']
  ]){
    assert.deepEqual(displayToWitness(s,text),[id],text);
    const shown=execute(s,option(s,id));
    assert.deepEqual(shown.inventory,s.inventory);
    assert.equal(shown.flags.crownsTaken,s.flags.crownsTaken);
    if(id==='show_bowl')assert.ok(shown.flags[s.scene==='camp'?'maraSawBowl':'gorrenSawBowl']);
  }
  for(const text of [
    '“Take a peek, Gorren!” I tilt the bowl her way.',
    '“Look what I found in Thornwood!” I show the cook my bowl.',
    'I read “Take a look!” I show the cook my dish.', '“I show the cook my bowl.”',
    '“Take the coins!” I show the cook my bowl.', '“Look!” I angle my bowl toward the cook and peer inside.',
    '“Take a peek!” I turn my staff her way and let her look inside.',
    '“Look!” I show the cook my bowl. I keep it and give her the crowns.',
    '“Look!” I tilt my dish her way, then let her take it.',
    '“Look!” I tilt my dish her way and let him inspect it.'
  ])assert.equal(displayToWitness(met,text),null,text);
});

test('uncertainty about recognition leaves a definite invitation to inspect a find intact',()=>{
  const met=play(newGame(),'Go to the valley','Inspect the reeds','Take the bowl','Go to the road',
    'Go to Thornwood','Take the branch','Go to camp','Talk to Mara');
  for(const [text,id] of [
    ['Perhaps the cook knows what it is. I show her the clay vessel that I recovered from the reeds, with its coins intact. I want it back afterwards.','show_bowl'],
    ['Mara might recognize that. I let her see the staff I carried back from the trees. I need it back in my hands.','show_branch']
  ]){
    assert.deepEqual(displayToWitness(met,text),[id],text);
    const result=resolveMeaning(met,text,[id]);
    assert.ok(result,text);
    assert.deepEqual(result.state.inventory,met.inventory);
    assert.equal(result.state.flags.crownsTaken,0);
    assert.equal(result.state.gold,met.gold);
    if(id==='show_bowl')assert.ok(result.state.flags.maraSawBowl);
  }
  for(const text of [
    'Maybe I show her my bowl.', 'Perhaps he knows it. I show her my dish.',
    'She might recognize it. I show her the dish I found in the pines.',
    'I show the cook my staff with the coins inside.',
    'I let her see the vessel from the reeds. I want the coins in my purse.',
    'I let her see the bowl and hand it to her. I want it back later.'
  ])assert.equal(displayToWitness(met,text),null,text);
  const empty=play(met,'Take two coins from the bowl','Take one coin from the bowl');
  assert.equal(empty.flags.crownsTaken,3);
  assert.equal(displayToWitness(empty,'Let her see the bowl with its coins inside.'),null);
});

test('direct display requires a single supported possession and complete invitation to the present witness',()=>{
  const met=play(camp,'Talk to Mara','Ask Mara for rope');
  for(const text of [
    'Let her inspect the bowl.', 'I give the cook a closer look at the rope from the woods.',
    'I bring out my find from camp and show her it.', 'I pull out my rope and give him a closer look at it.',
    'I show her the map and my rope.','I draw out my copy and give Mara a look.',
    'I let her see it.', 'I give her my map for a look.', 'I let her take my map.',
    'I give Mara a look at her drawing.', 'I get out my rope and take a look at it.',
    'I give the cook a peek at my coil, then trade it.', 'I show her my rope and ask for the way.',
    'I pull out my map and let her look at it before I study it.',
    'If she asks I let her see the sketch.', 'I never give her a look at the sketch.',
    'I promised to show her my map.', 'Did I let her see the map?', 'I say “Show her my map.”'
  ])assert.equal(displayToWitness(met,text),null,text);
  const away=play(met,'Return to the forest');
  assert.equal(displayToWitness(away,'I show Mara my rope.'),null);
  const missing=play(away,'Go to the road','Go to the bridge');
  missing.flags.ogre='fled';
  assert.equal(displayToWitness(missing,'I give the ogre a peek at my rope.'),null);
});

test('casual witness invitations and practical requests use different cues',()=>{
  for(const text of ['I ask Mara to take this rope off my hands.', 'Could you hook me up with some cord?',
    "Will you let me borrow a line?",'I sit down and examine my own map.'])
    assert.ok(!displayIntent.test(text),text);
  for(const text of ['Could she lend that to me?', 'Can the cook set me up with a length of rope?',
    'Could you let me take some cord?'])
    assert.ok(request.test(text)&&gift.test(text)&&!stock.test(text),text);
  for(const text of ['I want the artist to see my medallion.', 'I hold this rod so the hunter gets a clear view.',
    'I invite the toll collector to inspect my earthenware.', 'I give her a closer look at the clay dish.'])
    assert.ok(displayIntent.test(text),text);
});

test('physical presentation keeps a nearby witness distinct from a personal sensory check',()=>{
  const met=play(newGame(),'Go to Thornwood','Take the branch','Go to camp','Talk to Mara');
  const shows=raw=>socialOptions(met,getSceneAffordances(met).entities,raw).filter(o=>o.kind==='show');
  for(const raw of [
    'I spin my souvenir from the pines before her eyes for her to appraise, then put it away.',
    "I extend what I picked up in Thornwood beneath Mara’s nose, then stow it in my bag.",
    "I place what I recovered in the woods within the chef's field of vision while keeping a firm grip on it.",
    'I dangle the thing I got by the trees for her inspection, and slip it into my coat.'
  ]){
    const menu=shows(raw);
    assert.ok(displayIntent.test(raw),raw);
    assert.deepEqual(menu.map(o=>o.id),['show_branch'],raw);
    assert.doesNotMatch(displayFocus(raw),/nose|then|while|and slip/i);
    assert.deepEqual(execute(met,menu[0]).inventory,met.inventory);
  }
  for(const raw of ["I raise the stick in front of Gorren's face.",'I put the branch under his nose.',
    'I unfurl the map for the ogre’s inspection.'])
    assert.deepEqual(shows(raw),[],raw);
  assert.ok(!displayIntent.test('I spin the rod before my own eyes.'));
  assert.ok(!displayIntent.test('I lift my walking stick. Has she noticed?'));
  for(const extra of ['then I sniff the air.','then put it in her bag.','while holding it and listening to the fire.',
    'then put it away and ask for directions.','then put it under my nose.']){
    const raw='I show her the rod, '+extra;
    assert.ok(displayFocus(raw).endsWith(extra),raw);
  }
});

test('an addressed request for orientation can open a conversation without committing to a journey',()=>{
  for(const text of [
    'I consult the cartographer about the local sights.',
    'Ask her where these trails lead.',
    "I ask the cook how to get around here. I'll stay put.",
    'I ask the cook for help getting my bearings. Staying put for now.',
    'Excuse me, can you tell me what lies nearby?',
    'I chat with the stranger about the lay of the land.',
    'Mara, could you point me in the right direction?',
    'Please ask whoever is cooking to help me find my way back. We will travel later.',
    "I'd like to speak to the huntress about this place without spending any money."
  ])assert.equal(wantsDirections(text),true,text);
});

test('route thoughts, wrong audiences, refusals and separate orders cannot implicitly accept a map',()=>{
  for(const text of [
    'Where do these trails lead?', 'I wonder whether Mara can give me directions.',
    'I visit the cook later for directions.', 'Mara showed us the local landmarks.',
    'I ask the ogre for directions.', 'Ask him for directions.', 'I ask for directions from Gorren.',
    'I ask her for directions without getting a map.', 'Could you tell me what lies nearby? Keep your map.',
    'I ask the cook for directions and a coil of rope.', 'I ask the hunter about the area, then head to the tower.',
    'I walk to the tower and ask her for directions.', 'I ask her how the rope works.',
    'If she seems friendly I ask her for directions.', 'Ask the hunter to keep her map and give directions.',
    'I tell Mara I asked for directions.', 'Mara says “I need directions.”'
  ])assert.equal(wantsDirections(text),false,text);
});

test('turning a possession for its giver to see requires one recorded gift and the same observer',()=>{
  const mapped=play(camp,'Talk to Mara'),outfitted=play(mapped,'Ask Mara for rope');
  for(const [s,text,id] of [
    [mapped,'I rotate my drawing around so Mara can read the markings. I hold onto my corner.','show_map'],
    [mapped,'Flip this diagram he handed us over so he can see its face. It stays with us.','show_map'],
    [mapped,'I angle the map they gave me so they can see the back.','show_map'],
    [outfitted,'I lift the coil she lent me up so she can see it. I’m still holding on to my side.','show_rope']
  ]){
    assert.deepEqual(displayToWitness(s,text),[id],text);
    const task=meaningTask(s,text);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),[id],text);
    const result=resolveMeaning(s,text,[id]);
    assert.ok(result,text);
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.equal(result.steps[0].item,option(s,id).item);
    assert.deepEqual(result.state.memory.commitments,s.memory.commitments);
  }
  for(const text of [
    'I turn my sketch around so he can see the face.',
    'I turn my sketch she gave me around so he can see the face.',
    'I turn the map Gorren gave me so he can see the back.',
    'I flip the drawing he lent me over so Gorren can read the front.',
    'I tilt the paper for a closer look.', 'I rotate the chart so I can read the markings.',
    'I turn my drawing around so she can see the back and I give it to her.'
  ])assert.equal(displayToWitness(mapped,text),null,text);
  const absent='I flip the paper he handed me so he can see the back.';
  assert.equal(displayToWitness(camp,absent),null);
  assert.equal(displayToWitness(outfitted,absent),null);
});

test('a reference to a fresh handover requires a recorded gift and a visible possession',()=>{
  const mapped=play(camp,'Talk to Mara'),equipped=play(mapped,'Ask Mara for rope');
  const gesture='I present what you just handed me to the cook. You may look, but it stays with me.';
  for(const [s,text,id] of [
    [mapped,gesture,'show_map'],[equipped,gesture,'show_rope'],
    [mapped,'I hold the thing that the hunter just passed to me up for her to inspect.','show_map'],
    [equipped,'I show her what I just got from the cook.','show_rope'],
    [equipped,'I extend the item she just lent us toward Mara. She can have a look, but we keep it.','show_rope']
  ]){
    assert.deepEqual(displayToWitness(s,text),[id],text);
    const r=resolveMeaning(s,text,[id]);
    assert.ok(r,text);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.equal(r.steps.length,1);
    assert.equal(r.steps[0].item,option(s,id).item);
    assert.equal(resolveMeaning(s,text,[id==='show_rope'?'show_map':'show_rope']),null);
  }
  const later=play(equipped,'Inspect my map');
  const claimed=play(camp,'I tell Mara she just gave me a map.');
  const missing=structuredClone(equipped);
  missing.inventory=missing.inventory.filter(x=>x!=='Hemp rope');
  const unproven=structuredClone(equipped);
  unproven.memory.events.at(-1).changes=unproven.memory.events.at(-1).changes.filter(x=>x.field!=='flags.ropeGiven');
  for(const state of [camp,later,claimed,missing,unproven]){
    assert.equal(displayToWitness(state,gesture),null);
    assert.ok(!socialOptions(state,getSceneAffordances(state).entities,gesture).some(o=>o.kind==='show'));
  }
  for(const text of ['What has the cook just given me?', 'I show her what Gorren just gave me.',
    'I give her back what she just lent me.', 'I present what she just handed me to him.',
    'I show her what you just gave me and take another.'])
    assert.equal(displayToWitness(equipped,text),null,text);
});

test('a speech tag can introduce a simultaneous display, but only the gesture names the held item',()=>{
  const s=play(newGame(),'Go to the valley','Inspect the reeds','Take the bowl','Return to the road',
    'Go to Thornwood','Take the branch','Go to camp','Talk to Mara','Ask Mara for rope');
  for(const [text,id] of [
    ['“Look here!” I tell the cook, tilting the souvenir from the reeds her way. It remains with me.','show_bowl'],
    ["‘Here’s our latest discovery,’ I announce, showing Mara my find from the pines.",'show_branch'],
    ['"Take a peek," I say to Mara, lifting the item from the forest for her to examine.','show_branch']
  ]){
    assert.deepEqual(displayToWitness(s,text),[id],text);
    const r=resolveMeaning(s,text,[id]);
    assert.ok(r,text);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.equal(r.steps[0].item,option(s,id).item);
    assert.equal(r.state.flags.crownsTaken,0);
  }
  for(const text of [
    '“I give you the dish,” I say, showing Mara my find from the reeds.',
    '“Look!” she says, holding the dish toward me.',
    '“Look!” I read, showing the cook the bowl.',
    '“Look!” I say to Gorren, lifting the souvenir from the reeds toward her.',
    '“Look!” I say, showing Mara my find from camp.',
    '“Look!” I say, showing Mara the item from the vault.',
    '“Look!” I say, lifting the branch for her to admire and then trading it.'
  ])assert.equal(displayToWitness(s,text),null,text);
});

test('earlier gifts retain their identity when the witness is named first',()=>{
  const first=play(camp,'Talk to Mara'),s=play(first,'Ask Mara for rope');
  const shown=(at,text)=>socialOptions(at,getSceneAffordances(at).entities,text).filter(o=>o.kind==='show');
  for(const [text,id] of [
    ['The cook may take a closer look at the first gift.','show_map'],
    ['Mara is welcome to inspect the earlier present.','show_map'],
    ['She gets to examine the last item she handed over.','show_rope'],
    ['For her to see the second gift I hold it out in my hand.','show_rope']
  ]){
    const menu=shown(s,text);
    assert.ok(displayIntent.test(text),text);
    assert.deepEqual(menu.map(x=>x.id),[id],text);
    assert.deepEqual(execute(s,menu[0]).inventory,s.inventory);
  }
  assert.deepEqual(shown(first,'She can inspect the second gift.'),[]);
  assert.deepEqual(shown(s,'The guard may take a peek at my line.'),[]);
  assert.ok(!displayIntent.test('I wonder if the hunter noticed the cord.'));
});

test('repeated supply requests require evidence and cannot borrow an unrelated gift',()=>{
  const mapped=play(camp,'Talk to Mara'),supplied=play(mapped,'Ask Mara for rope');
  for(const text of ['Might I borrow another hank of cord?', 'Could the cook spare a second coil?',
    'For the return trip, can I get an extra length of hemp?']){
    assert.equal(repeatSupply(supplied,text),'rope_limit',text);
    assert.equal(repeatSupply(mapped,text),null,text);
  }
  assert.equal(repeatSupply(mapped,'Can you spare another?'),'map_status');
  assert.equal(repeatSupply(supplied,'Can you spare another?'),'rope_limit');
  assert.equal(repeatSupply(supplied,'Could I have another copy of that map?'),'map_status');
  assert.equal(repeatSupply(bridge,'Can I get another coil?'),null);
  for(const text of ['Do I already have a second rope?','Can I have another map and another rope?',
    'Can I borrow another line, then go to the tower?', 'I show the hunter my spare cord again.'])
    assert.equal(repeatSupply(supplied,text),null,text);
});

test('colloquial crossing estimates quote the prospective cost without charging it',()=>{
  for(const text of ['A few coins would cover passage, right?', '3 gets us over the bridge?',
    'Two for the toll would be enough? Only checking.', 'My purse covers the fee, correct?']){
    assert.ok(tollEstimate(text),text);
    const ask=socialOptions(bridge,getSceneAffordances(bridge).entities,text).find(o=>o.id==='ask_toll');
    assert.ok(ask.anchor.test(text));
    assert.match(ask.answer,/12 crowns.*9 crowns/);
    assert.equal(ask.kind,'query');
    assert.equal(ask.command,undefined);
  }
  for(const text of ['Pay the guard three crowns.', 'Pay the fare, all right?', 'Give him the toll and cross?',
    'Three covers passage? Then I pay him.', 'Did I already pay three at the bridge?',
    'Where is the far bank?', 'Why would someone leave a story at the bridge?'])
    assert.equal(tollEstimate(text),false,text);
});

test('a compliment or a call for attention can accompany a first greeting',()=>{
  for(const text of [
    'Hey there, food smells lovely!', 'Good evening, cook! That bubbling stew looks tempting.',
    'Dinner smells quite nice. Hi, friend!', 'Is anybody there? We call out a friendly greeting.',
    '“Is anyone around?” I call out a greeting.', 'I shout a greeting. Is anybody home?'
  ]){
    assert.ok(conversationOpener(camp,text),text);
    assert.ok(mayInterpret(camp,text,applyAction(camp,text)),text);
    const menu=JSON.parse(meaningTask(camp,text).messages[1].content);
    assert.deepEqual(Object.keys(menu.choices),['meet_mara'],text);
    const r=resolveMeaning(camp,text,['meet_mara']);
    assert.equal(r?.resolvedAction,'talk camp.mara',text);
    assert.deepEqual(r.state.inventory,[...camp.inventory,'Charcoal star map']);
    assert.equal(r.state.flags.stewUsed,camp.flags.stewUsed);
    assert.equal(conversationOpener(r.state,text),false);
    assert.equal(conversationOpener(bridge,text),false);
    assert.equal(resolveMeaning(camp,text,['smell_camp','meet_mara']),null);
  }
  for(const text of [
    'Food smells great!', 'Anyone home?', 'I hear someone call out a greeting.',
    'Anyone there? I call out a greeting to Gorren.', 'Who lives here? I shout a greeting.',
    'Hello! The food smells great. I leave.', '“Hello, that smells great!” Mara says.'
  ]){
    assert.equal(conversationOpener(camp,text),false,text);
    assert.equal(resolveMeaning(camp,text,['meet_mara']),null,text);
  }
});

test('complimenting the cook starts a conversation with the person at the fire',()=>{
  for(const text of [
    'Our compliments to the chef! We step over to the woman at the kettle and tell her it smells like heaven.',
    'I tell the cook that her stew smells delicious.', 'I compliment whoever tends the pot on the soup.',
    'We step up to the woman by the fire and compliment her cooking.',
    'I tell Mara, “That food smells wonderful!”', '“The stew looks great,” I say to the woman by the fire.'
  ]){
    assert.ok(conversationOpener(camp,text),text);
    assert.ok(mayInterpret(camp,text,applyAction(camp,text)),text);
    const menu=JSON.parse(meaningTask(camp,text).messages[1].content);
    assert.deepEqual(Object.keys(menu.choices),['meet_mara'],text);
    const r=resolveMeaning(camp,text,['meet_mara']);
    assert.equal(r?.resolvedAction,'talk camp.mara',text);
    assert.deepEqual(r.state.inventory,[...camp.inventory,'Charcoal star map']);
    assert.deepEqual(r.state.memory.commitments,camp.memory.commitments);
    assert.equal(r.state.flags.stewUsed,camp.flags.stewUsed);
    assert.equal(conversationOpener(r.state,text),false);
    assert.equal(conversationOpener(bridge,text),false);
  }
  for(const text of [
    'The food smells like heaven!', '“That stew looks great!”', 'I tell Gorren the meal smells good.',
    'I tell the cook her stew smells divine and ask for a bowl.', 'I walk up to the pot and smell the food.',
    'I hear the hunter say “That smells wonderful.”', 'I might compliment the chef on her stew.',
    'My compliments to the cook! I head for the road.', 'We praise her cooking. I promise to help with the lantern.'
  ]){
    assert.equal(conversationOpener(camp,text),false,text);
    assert.equal(resolveMeaning(camp,text,['meet_mara']),null,text);
  }
});

test('a personal remark or a background sound can frame a first conversation',()=>{
  for(const text of [
    'That soup smells delicious to us. I begin a brief conversation with the hunter while the fire crackles.',
    'As the broth simmers, I strike up a friendly chat with the cook.',
    'The flames flicker. I have a word with the woman by the fire.'
  ]){
    assert.ok(conversationOpener(camp,text),text);
    const task=meaningTask(camp,text);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['meet_mara'],text);
    const result=resolveMeaning(camp,text,['meet_mara']);
    assert.ok(result,text);
    assert.deepEqual(result.state.inventory,[...camp.inventory,'Charcoal star map']);
    assert.deepEqual(result.steps.map(step=>step.capability),['talk']);
    assert.deepEqual(result.state.memory.commitments,camp.memory.commitments);
    assert.equal(conversationOpener(result.state,text),false);
  }
  for(const text of [
    'That stew smells good.', 'I sniff the broth. I have a word with the cook.',
    'I talk to the cook while I taste her stew.', 'I taste the soup and chat with the cook.',
    'It looks nice. Maybe I chat with her.', 'They say, “Start a conversation with the hunter.”',
    'That smells delicious. Start a chat with Gorren.', 'I chat with her and ask for a rope.'
  ])assert.equal(conversationOpener(camp,text),false,text);
});

test('a task can identify a listener without turning the pot into an observation target',()=>{
  const arrived=play(newGame(),'Go to Thornwood','Take the branch','Go to camp');
  for(const text of [
    'The broth smells inviting! With a friendly nod, I introduce myself to whoever is looking after the kettle and get talking.',
    'I smile and introduce myself to the person who’s minding this soup with a polite bow.',
    'I give her a small wave and start a chat with whoever tends the campfire.',
    'Looks tempting. I introduce myself to the one in charge of supper and exchange pleasantries.',
    'I begin a short conversation with whoever’s standing over that pot.'
  ]){
    assert.ok(conversationOpener(arrived,text),text);
    const task=meaningTask(arrived,text);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['meet_mara'],text);
    const result=resolveMeaning(arrived,text,['meet_mara']);
    assert.ok(result,text);
    assert.deepEqual(result.steps.map(step=>step.capability),['talk']);
    assert.deepEqual(result.state.inventory,[...arrived.inventory,'Charcoal star map']);
    assert.equal(result.state.scene,'camp');
    assert.equal(result.state.flags.stewUsed,arrived.flags.stewUsed);
    assert.deepEqual(result.state.memory.commitments,arrived.memory.commitments);
    assert.equal(resolveMeaning(arrived,text,['view_pot','meet_mara']),null);
    assert.equal(resolveMeaning(arrived,text,['smell_camp','meet_mara']),null);
    assert.equal(conversationOpener(result.state,text),false);
  }
  for(const text of [
    'I smell the soup, then introduce myself to whoever is at the pot.',
    'I look in the pot and speak to whoever is cooking supper.',
    'I offer my rope and start a conversation with the cook.',
    'With a smile, I ask the cook for her stew.',
    'That soup looks lovely. I introduce myself to whoever guards the bridge.',
    'A friendly wave. I might introduce myself to whoever is stirring the pot.',
    'I introduce myself to whoever tends the fire and promise to help.',
    'I introduce myself to whoever is making dinner and get some stew.',
    'I nod to whoever is preparing the meal.'
  ])assert.equal(conversationOpener(arrived,text),false,text);
});

test('an introduction can precede or follow the first-person speech tag',()=>{
  const met=play(camp,'Talk to Mara');
  for(const words of [
    '"Good morning, I am just a visitor," I tell the cook.',
    'I call out to the person by the fire, “Hello there! I just arrived.”',
    '“That stew looks lovely. We are passing through,” we say to the hunter.',
    'To the woman tending the pot: "Well met, friend!"',
    "Greetings, Mara! My name is Juniper.",
    "“Hi there. It's my first day here!”"
  ]){
    assert.ok(conversationOpener(camp,words),words);
    const menu=socialOptions(camp,getSceneAffordances(camp).entities,words);
    const meeting=menu.find(o=>o.id==='meet_mara');
    const after=execute(camp,meeting);
    assert.deepEqual(after.inventory,[...camp.inventory,'Charcoal star map']);
    assert.equal(after.memory.testimony.length,0);
    assert.equal(after.memory.commitments.length,0);
    assert.equal(conversationOpener(met,words),false,words);
    assert.equal(conversationOpener(bridge,words),false,words);
  }
});

test('questions, testimony and additional acts are never reduced to one greeting',()=>{
  for(const words of [
    '“I am a traveler,” Mara says.', 'I said to the hunter, "Greetings, I just arrived."',
    'I read "I am new here."', '"I am a guest," I tell Gorren.', 'I tell Mara I already paid the toll.',
    '“I am new here. Can you spare some rope?” I say to her.',
    'I tell the cook, “I am a visitor and the signal is lit.”',
    '"I am passing through." I say to the cook and head to the road.',
    '"Hello there!"', 'I announce to Mara, "I am a visitor. Give me the map!"',
    'I claim “This is my first visit here.”', '“I am new here,” I tell her. “Light the lantern.”',
    'I tell Mara "I am passing through." Then I take the rope.', 'I promise to help the hunter.',
    'I introduce myself to the woman, "Hi." I will light the beacon.'
  ])assert.equal(conversationOpener(camp,words),false,words);
});

test('repeat supply choices distinguish asking again from inspecting available stock',()=>{
  const supplied=play(camp,'Talk to Mara','Ask Mara for rope');
  const retry=option(supplied,'rope_limit');
  assert.match(retry.label,/ask .*second.*rope/i);
  assert.match(retry.answer,/only coil/);
  assert.match(option(supplied,'map_status').label,/request another/i);
  assert.match(option(supplied,'ask_rope').label,/without requesting/i);
});

test('a tentative motive and an actual greeting can lead to one request for local guidance',()=>{
  const arrived=play(newGame(),'Go to the valley','Inspect the reeds','Take two coins','Return to the road',
    'Go to Thornwood','Go to camp');
  for(const text of [
    'I could use some guidance. I say good evening to the cook and ask her what lies nearby.',
    'With a friendly smile, I greet the person stirring the soup. Then I ask for directions.',
    'I say hi to whoever’s looking after that pot and ask what there is to see around here.',
    'I introduce myself to the hunter and ask for local information.',
    'Could find some local advice at camp. I hail the cartographer, then ask about the local paths.'
  ]){
    assert.ok(wantsDirections(text),text);
    const task=meaningTask(arrived,text);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['meet_mara'],text);
    const result=resolveMeaning(arrived,text,['meet_mara']);
    assert.ok(result,text);
    assert.match(result.outcome,/keep.*chapel.*tower/i);
    assert.deepEqual(result.steps.map(step=>step.capability),['talk']);
    assert.deepEqual(result.state.inventory,[...arrived.inventory,'Charcoal star map']);
    assert.equal(result.state.gold,arrived.gold);
    assert.equal(result.state.scene,'camp');
    assert.deepEqual(result.state.memory.commitments,arrived.memory.commitments);
    const again=resolveMeaning(result.state,text,['ask_map']);
    assert.ok(again,text);
    assert.deepEqual(again.steps,[]);
    assert.deepEqual(again.state.inventory,result.state.inventory);
  }
  for(const text of [
    'I could use some local information.', 'Maybe I say hello to the cook and ask for directions.',
    'I tell the cook I said hello and asked for directions.',
    'I say hello to the guard and ask about this area.', 'I greet the cook and ask him about the area.',
    'I say hi to her and ask for directions and a coat.', 'I hail Mara and ask for local advice and stew.',
    'I say howdy to the cook and ask for directions, then I head for the tower.',
    'I say hello to the cook and ask about the local paths. I promise to help.'
  ])assert.equal(wantsDirections(text),false,text);
});

test('the listener can be named in a greeting, a reason for asking or the question itself',()=>{
  for(const text of [
    'Morning, hunter! We could use a little local guidance. What’s nearby?',
    'Evening! We could use a bit of local information, cook. What lies around these parts?',
    'Mara, we could use some local advice. What is there to see in these parts?',
    'We could use some local advice. What lies nearby, Mara?'
  ]){
    assert.ok(wantsDirections(text),text);
    assert.ok(mayInterpret(camp,text,applyAction(camp,text)),text);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(camp,text).messages[1].content).choices),['meet_mara']);
    const r=resolveMeaning(camp,text,['meet_mara']);
    assert.equal(r?.resolvedAction,'talk camp.mara',text);
    assert.equal(r.state.scene,'camp');
    assert.deepEqual(r.state.memory.commitments,camp.memory.commitments);
    assert.deepEqual(r.state.inventory,[...camp.inventory,'Charcoal star map']);
    const repeat=resolveMeaning(r.state,text,['ask_map']);
    assert.deepEqual(repeat.steps,[]);
    assert.deepEqual(repeat.state.inventory,r.state.inventory);
  }
  for(const text of [
    'Hi! I could use some local knowledge. What’s around here?', 'I could use some local advice, Mara.',
    'Evening! I could use some local guidance, Gorren. What’s nearby?',
    'I could use some local advice, Mara. What’s around my neck?', 'Mara, what’s around my neck?',
    'Evening! I could use a little local advice, Mara. What’s around here? Then I leave.',
    'Morning, hunter! What’s around these parts? Keep your map.',
    'Hello, Mara! I could use some local knowledge. What’s nearby? Keep your map.'
  ]){
    assert.equal(wantsDirections(text),false,text);
    assert.equal(resolveMeaning(camp,text,['meet_mara']),null,text);
    assert.equal(resolveMeaning(camp,text,['request_map']),null,text);
  }
});

test('a greeting and prior interest are context for an addressed conversation',()=>{
  for(const raw of [
    'Good day, hunter! The stars make me curious. I start a conversation with her about the local landmarks.',
    'Morning. Those trees have me wondering. I’ll have a word with the cook about finding my way around.',
    'I begin a brief chat with Mara about the nearby roads.',
    'I am lost. Ask the woman about the lay of the land.'
  ])assert.equal(wantsDirections(raw),true,raw);
  for(const raw of [
    'They told me to talk to her about finding my way around.',
    'Hi! First I leave camp. I start a conversation with her about directions.',
    'I ask for a coil. I start a conversation with Mara about finding my way around.',
    'The valley makes me curious. I ask the ogre for directions.',
    'I greet the hunter. Never ask for directions.',
    'I was wondering where the old road goes.'
  ])assert.equal(wantsDirections(raw),false,raw);
});

test('a first greeting can include a request for a loan from the same speaker',()=>{
  const here=play(newGame(),'Go to Thornwood','Take the branch','Go to camp');
  const before=structuredClone(here);
  for(const text of [
    'I greet the cook and ask her for rope.',
    'I introduce myself to the woman by the fire, then ask if I may borrow some climbing line.',
    'We call a friendly hello to whoever is stirring the bubbling soup and ask whether they can lend us a cord.',
    'I hail Mara and ask whether she has any twine to spare.',
    'Hello, Mara! Could you spare me a length of rope?',
    'I shout greetings to whoever is making the hot broth and ask whether they have any cordage going spare.',
    'I say hi to the hunter and ask for some rope.',
    'I greet the woman and ask the cook for a rope.'
  ]){
    assert.ok(introductoryGift(here,text),text);
    const task=meaningTask(here,text);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['meet_and_request'],text);
    const result=resolveMeaning(here,text,['meet_and_request']);
    assert.ok(result,text);
    assert.deepEqual(result.steps.map(x=>x.capability),['talk','request']);
    assert.deepEqual(result.state.inventory,[...here.inventory,'Charcoal star map','Hemp rope']);
    assert.equal(result.state.scene,here.scene);
    assert.equal(result.state.gold,here.gold);
    assert.deepEqual(result.state.memory.commitments,here.memory.commitments);
    assert.equal(introductoryGift(result.state,text),false);
    assert.equal(introductoryGift(bridge,text),false);
  }
  assert.deepEqual(here,before);
});

test('a stock check, third party or unrelated instruction cannot award both supplies',()=>{
  const met=play(camp,'Talk to Mara');
  assert.equal(introductoryGift(met,'I greet the cook and ask for rope.'),false);
  for(const text of [
    'I greet the woman.', 'Ask her for a rope.', 'Hello Mara! Have you got any rope?',
    'I greet the cook and ask whether she has any spare rope.',
    'I greet Mara and ask whether she has a rope I can borrow.',
    'I greet Mara and ask the guard for some rope.', 'I greet the ogre and ask for some twine.',
    'I greet the cook and ask if she can lend him a rope.',
    'I say hello to the hunter and ask if she needs a rope.',
    'I greet the hunter and ask for another rope.', 'I greet the hunter and ask for a map and rope.',
    'I say hello to Mara and ask for rope and head to the bridge.',
    'I greet the cook and ask for rope. I promise to light the signal.',
    'I said hello to the cook and asked for a rope.', '“Greet the lady and ask her for some rope.”',
    'If I greet her, can she give me a rope?', 'I would greet the hunter and ask for a rope.',
    'I do not greet the cook and ask for some rope.'
  ])assert.equal(introductoryGift(camp,text),false,text);
});

test('a request to be equipped is local and cannot bypass camp supply limits',()=>{
  const met=play(camp,'Talk to Mara'),outfitted=play(met,'Ask Mara for rope');
  for(const raw of [
    'Since I accepted the assignment, ask the cook to fit us out with a length of rope.',
    'Now that we have signed up for the job, I’ll ask the hunter to supply me with some cord before we leave.',
    'Hi Mara! Can you help us with a coil of hemp?',
    'I’d like to borrow a rope from the cook.',
    'Please equip me with some climbing line. We will stay put.'
  ]){
    assert.ok(supplyOrder(met,raw),raw);
    assert.equal(supplyOrder(bridge,raw),false,raw);
  }
  const order='I ask Mara to set me up with some rope.';
  for(const state of [camp,met,outfitted])assert.ok(supplyOrder(state,order));
  assert.ok(option(camp,'rope_limit')&&option(met,'request_rope')&&option(outfitted,'rope_limit'));
  for(const raw of [
    'Does our guide have a rope?', 'I talk to Mara about rope.',
    'I ask Mara to fit me out with a rope and a map.', 'Could you give him a rope?',
    'She said “Give me that rope!”', 'I would ask the cook for a coil if I had the chance.',
    'Ask the guard to lend me a coil.', 'I ask her to hand me a rope and head uphill.',
    'I promise to light the beacon. Give me the rope.',
    'Give me a rope. I leave the clearing.', 'Never ask Mara for a rope.'
  ])assert.equal(supplyOrder(met,raw),false,raw);
});

test('polite requests can describe a climbing aid by its use without authorizing a climb',()=>{
  const met=play(camp,'Talk to Mara');
  for(const text of [
    'Would it be okay to trouble you for something we could climb with?',
    'Cook, any chance you can spare us a length of twine?',
    'Is there any chance we could get a length of line?',
    'Any chance you could spot me some cord?', 'Could you lend me something I can use for climbing?',
    'I ask the hunter for something to climb with.'
  ]){
    assert.ok(supplyOrder(met,text),text);
    assert.equal(supplyOrder(bridge,text),false);
    assert.ok(mayInterpret(met,text,applyAction(met,text)),text);
    const menu=JSON.parse(meaningTask(met,text).messages[1].content);
    assert.deepEqual(Object.keys(menu.choices),['request_rope'],text);
    const r=resolveMeaning(met,text,['request_rope']);
    assert.equal(r?.resolvedAction,'request camp.mara',text);
    assert.deepEqual(r.state.inventory,[...met.inventory,'Hemp rope']);
    assert.equal(r.state.scene,met.scene);
    assert.equal(r.state.gold,met.gold);
    const again=resolveMeaning(r.state,text,['rope_limit']);
    assert.match(again.outcome,/only coil/i);
    assert.deepEqual(again.state.inventory,r.state.inventory);
  }
  for(const text of [
    'Any chance you have a rope?', 'Mara, any chance I already have a length of cord?',
    'Any chance he can borrow a length of line?', 'Gorren, can I trouble you for a rope?',
    'What can I climb with?', 'I might ask the hunter for something I can climb with.',
    'Any chance I can have some rope and a map?', 'Any chance I could borrow your rope? Then I leave.'
  ]){
    assert.equal(supplyOrder(met,text),false,text);
    assert.equal(resolveMeaning(met,text,['request_rope']),null,text);
  }
  const stock=resolveMeaning(met,'Any chance you have a rope?',['ask_rope']);
  assert.deepEqual(stock.state.inventory,met.inventory);
});

test('packing what the speaker agrees to give keeps a quoted loan request subject to her limits',()=>{
  const met=play(camp,'Talk to Mara');
  for(const text of [
    "'Cook, could you spare a coil of hemp for my journey?' I'll pack it if she's willing.",
    '“Could you lend me a rope?” If she agrees, I’ll take it.',
    '‘May we have some twine?’ We’ll stow it if she says yes.',
    'I ask the hunter, “Could I borrow a rope?” If she gives it to me, I pack it.'
  ]){
    assert.ok(supplyOrder(met,text),text);
    assert.equal(supplyOrder(bridge,text),false,text);
    assert.ok(mayInterpret(met,text,applyAction(met,text)),text);
    const menu=JSON.parse(meaningTask(met,text).messages[1].content);
    assert.deepEqual(Object.keys(menu.choices),['request_rope'],text);
    const r=resolveMeaning(met,text,['request_rope']);
    assert.equal(r?.resolvedAction,'request camp.mara',text);
    assert.deepEqual(r.state.inventory,[...met.inventory,'Hemp rope']);
    assert.equal(r.state.scene,met.scene);
    assert.equal(r.state.gold,met.gold);
    assert.deepEqual(r.state.memory.commitments,met.memory.commitments);
    for(const state of [camp,r.state]){
      assert.equal(resolveMeaning(state,text,['request_rope']),null);
      const declined=resolveMeaning(state,text,['rope_limit']);
      assert.deepEqual(declined.state.inventory,state.inventory);
      assert.deepEqual(declined.steps,[]);
    }
  }
  for(const text of [
    '"Do you have any rope?" If she agrees, I take it.', '“Could I borrow a rope?” If she refuses, I pack it.',
    '“Mara, could you spare a rope?” I’ll take it if he agrees.',
    'I read “Could you spare me a rope?” I’ll pack it if she agrees.',
    '“Could you spare me a rope?” I’ll take it if I have enough gold.',
    '“Could I borrow a rope?” If she agrees, I take it and leave.',
    '“Could I have a rope and a map?” I’ll stow it if she agrees.',
    '“Gorren, could you spare some rope?” I will take it if she agrees.',
    '“Could I borrow a rope?” If she agrees, I take the map.'
  ]){
    assert.equal(supplyOrder(met,text),false,text);
    assert.equal(resolveMeaning(met,text,['request_rope']),null,text);
  }
});

test('a request made during conversation can name its purpose without ordering a purchase or trip',()=>{
  const met=play(camp,'Talk to Mara');
  const requests=[
    'As we talk, I check with Mara whether she could spare us some cord. That would save us money.',
    'This might come in handy on our climb. I ask the cook if I can borrow a rope.',
    'For my upcoming hike, I find out if the hunter will lend me a length of line.',
    'As we speak, I ask the hunter whether she could spare some climbing rope for us.',
    'While speaking to the cook I’ll see if she can help me with a coil of hemp. That could spare me from having to purchase one.'
  ];
  for(const text of requests){
    assert.ok(supplyOrder(met,text),text);
    const r=resolveMeaning(met,text,['request_rope']);
    assert.ok(r,text);
    assert.deepEqual(r.state.inventory,[...met.inventory,'Hemp rope']);
    assert.equal(r.state.scene,met.scene);
    assert.equal(r.state.gold,met.gold);
    assert.deepEqual(r.state.memory.commitments,met.memory.commitments);
    assert.deepEqual(r.steps.map(step=>step.capability),['request']);
    assert.equal(supplyOrder(bridge,text),false);
  }
  for(const statement of ['She could give me a rope.', 'I think the cook can spare some cordage.',
    'While we talk, Mara might hand me a coil.', 'I check whether she has some spare rope.'])
    assert.equal(resolveMeaning(met,statement,['request_rope']),null,statement);
  const equipped=play(met,'Ask Mara for rope');
  const again=resolveMeaning(equipped,requests[0],['rope_limit']);
  assert.match(again.outcome,/only coil/i);
  assert.deepEqual(again.state.inventory,equipped.inventory);
  for(const text of [
    'While chatting I wonder if she will lend us some rope.',
    'As we talk I ask whether she has a spare coil.', 'She could give me a rope.',
    'I’ll see whether Gorren could lend me a rope.', 'I ask the hunter whether she will lend him a line.',
    'While chatting I check whether she could spare me some cord. I buy one.',
    'I’ll see whether the cook will lend me a coil, then I leave.',
    'I might ask her to give me a coil.', 'She told me to see if the cook will offer me a coil.',
    'I ask Mara for a rope. I promise to light the signal.'
  ])assert.equal(supplyOrder(met,text),false,text);
});

test('single-quoted greetings can invite a reply without reporting testimony',()=>{
  const met=play(camp,'Talk to Mara');
  for(const message of [
    "'Morning, hunter. I'm just passing through.' I'd like to hear what she says.",
    '‘Hello, cook! We’re new here.’ We’ll wait for her response.',
    "To the hunter, 'Hi there.' I'll hear her out.",
    '“Greetings, Mara.” I listen for her answer.',
    "'Hi! I'm new around here.' I'll let Mara reply."
  ]){
    assert.ok(conversationOpener(camp,message),message);
    assert.equal(conversationOpener(met,message),false,message);
    assert.equal(conversationOpener(bridge,message),false,message);
  }
  for(const message of [
    "'Good morning.' I'll see what he has to say.",
    "'I'm a traveler.' I listen for the bell.",
    "'Greetings! I found a map.' I wait for her reply.",
    "I heard 'Hi, cook.' I'll hear her out.",
    "'Hello.' I let her answer and take my leave.",
    "'I'm new here.' 'Listen to me.'",
    "‘Hi there. I’m lost.” I'll see how she reacts.",
    "'Morning.' Ask her to give me the rope."
  ])assert.equal(conversationOpener(camp,message),false,message);
});

test('a local introduction can include a greeting, an informal question or a remark about the meal',()=>{
  for(const text of [
    'We break the ice with the person cooking supper. “Morning! Smells like stew in there.”',
    'I start a friendly chat with whoever is making supper. “Hi, how are you?”',
    '“Evening! How goes it?” I greet the hunter.',
    'I introduce myself to the woman by the fire. “Hello, friend.”',
    "I’ll have a word with the cook. 'What’s cooking?'"
  ]){
    assert.equal(localExchange(camp,text),'meet_mara',text);
    const met=execute(camp,option(camp,'meet_mara'));
    assert.deepEqual(met.inventory,[...camp.inventory,'Charcoal star map']);
    assert.equal(met.memory.testimony.length,0);
    assert.equal(localExchange(met,text),null);
    assert.equal(localExchange(bridge,text),null);
  }
  for(const text of [
    '“Hey, how are you?” Mara says.', 'I break the ice with the ogre. “Good evening!”',
    'I might start a chat with Mara. “Hello!”', 'I tell the cook, “I heard a rumour about the chapel.”',
    'I break the ice with the cook. “My uncle said you left the tower.”',
    'I start a chat with Mara. “How are you? Can you lend me some rope?”',
    'I strike up a conversation with the woman by the fire. “Hi! I promise to help.”',
    'I greet the hunter. “Morning!” I leave for the road.', 'I read “Hello! Smells like stew.”'
  ])assert.equal(localExchange(camp,text),null,text);
});

test('a conversational request for a spare needs an actual ask and evidence of the earlier gift',()=>{
  const met=play(camp,'Talk to Mara'),supplied=play(met,'Ask Mara for rope');
  for(const text of [
    '“Um, suppose we needed an extra line, cook? Could you dig up a spare for us as well?”',
    '“Hey, Mara! Could you spare us a second length of cord?”',
    '“Could I get another coil, hunter?”', 'I ask the cook, “Could I have another one?”',
    '"Well, I could use one more rope. Would you rustle up a spare for me?"'
  ]){
    const id=localExchange(supplied,text);
    assert.equal(id,'rope_limit',text);
    const answer=socialOptions(supplied,getSceneAffordances(supplied).entities,text).find(o=>o.id===id);
    assert.deepEqual(answer.ops,[]);
    assert.match(answer.answer,/only coil/);
    assert.equal(localExchange(met,text),null);
    assert.equal(localExchange(bridge,text),null);
  }
  for(const text of [
    '“Suppose I wanted a second coil, Mara?”', '“If I asked, would you spare another coil?”',
    '“Mara, I heard you have another rope. Could you spare me a second coil?”',
    '“Mara, do you have another coil?”', '“Gorren, could you lend us an extra rope?”',
    '“Could you spare a second rope and a map?”', '“Suppose we needed another map? Could you spare us a second coil?”',
    '“Could you spare a second coil?” she asked.', '“Mara, would you lend me another rope tomorrow?”',
    '“Could you spare me another rope?” I take the map.'
  ])assert.equal(localExchange(supplied,text),null,text);
  const later=play(supplied,'Look around');
  assert.equal(localExchange(later,'“Could I have another one?”'),null);
  assert.equal(localExchange(later,'“Could I have another coil?”'),'rope_limit');
});

test('permission to look can forbid taking the item and still protect its contents',()=>{
  const met=play(newGame(),'Go to the valley','Inspect the reeds','Take the bowl','Go to the road',
    'Go to Thornwood','Go to camp','Talk to Mara');
  const empty=play(met,'Take two coins from the bowl','Take one coin from the bowl');
  for(const text of [
    '“Take a look, hunter!” I tilt the clay dish her way, gently so no crowns fall out. She may peek but she cannot take it.',
    "'Check it out, Mara!' I lift my bowl her way, slowly enough that none of its coins spill out. She may inspect it but she can't keep it.",
    '“Feast your eyes on this!” I tilt the bowl her way, carefully so none of the loose change spills. She can look but she can’t have it.'
  ]){
    const id=localExchange(met,text);
    assert.equal(id,'show_bowl',text);
    const after=execute(met,option(met,id));
    assert.ok(after.flags.maraSawBowl);
    assert.deepEqual(after.inventory,met.inventory);
    assert.equal(after.flags.crownsTaken,0);
    assert.equal(localExchange(empty,text),null);
    assert.equal(localExchange(camp,text),null);
  }
  for(const text of [
    '“Take a peek, Gorren!” I show the hunter my bowl. She can look but she can’t have it.',
    '“Have a look!” I tilt my bowl her way. She can look but he can’t take it.',
    '“Take a peek!” I raise my bowl her way, so the coins spill out.',
    '“Take a look!” I show the hunter my map, carefully so no coins fall out.',
    '“Look!” I show the hunter the bowl and hand over a coin.',
    '“Look!” I show the hunter my bowl. She can look and she can keep it.',
    '“Let me see it,” Mara says. I show her my bowl.'
  ])assert.equal(localExchange(met,text),null,text);
});

test('a need for additional length addresses Mara without moving a second item',()=>{
  const supplied=play(camp,'Talk to Mara','Ask Mara for rope');
  const again='This coil might be too short. Could you lend me another one, please?';
  const id=repeatSupply(supplied,again);
  assert.equal(id,'rope_limit');
  const request=option(supplied,id);
  assert.match(request.label,/ask Mara to spare/i);
  assert.deepEqual(request.ops,[]);
  assert.equal(supplied.inventory.filter(item=>item==='Hemp rope').length,1);
});

test('an admiring aside and a custody limit still invite only the named witness to look',()=>{
  const met=play(newGame(),'Go to Thornwood','Take the branch','Go to camp','Talk to Mara');
  const equipped=play(met,'Ask Mara for rope');
  const crossing=play(newGame(),'Go to Thornwood','Take the branch','Go to the road','Go to the bridge');
  for(const [s,text,id,actor] of [
    [met,'Nice bit of timber, eh? Let Mara admire my branch up close, still firmly in my grasp.','show_branch','camp.mara'],
    [equipped,"Quite a lovely drawing, isn't it? Let the cook study my map closely. It stays in my hands.",'show_map','camp.mara'],
    [equipped,'What a fine length of hemp! Let her admire my coil at close range, safely in my possession.','show_rope','camp.mara'],
    [crossing,'“Nice piece of wood, right?” I let the guard admire my walking stick in my hands.','show_branch','bridge.ogre']
  ]){
    assert.ok(displayIntent.test(text),text);
    assert.deepEqual(displayToWitness(s,text),[id],text);
    assert.ok(mayInterpret(s,text,applyAction(s,text)),text);
    const task=meaningTask(s,text);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),[id],text);
    const r=resolveMeaning(s,text,[id]);
    assert.ok(r,text);
    assert.deepEqual(r.steps.map(x=>[x.capability,x.target,x.item]),[['show',actor,option(s,id).item]]);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.equal(r.state.gold,s.gold);
    assert.equal(r.state.flags.ogre,s.flags.ogre);
    assert.deepEqual(loadGame(JSON.stringify(r.state)),r.state);
    assert.equal(resolveMeaning(s,text,['inspect_branch']),null);
  }
});

test('a question, different observer, handover or extra order prevents a single display',()=>{
  const met=play(newGame(),'Go to Thornwood','Take the branch','Go to camp','Talk to Mara','Ask Mara for rope');
  for(const text of [
    'Would I let Mara admire my branch?', "Don't let Mara admire my branch.",
    'If she asks, let Mara admire my branch.', 'Let the ogre admire my branch.',
    'Let Mara admire my branch in her hands.', 'Let Mara admire my branch, then lend it to her.',
    'Let Mara admire my branch and read the map.', 'Let Mara admire my branch and rope.',
    'Lovely map, eh? Let Mara admire my branch.', 'How much is the wood worth? Let Mara admire my branch.',
    '“Let Mara admire my branch,” I say.'
  ]){
    assert.equal(displayToWitness(met,text),null,text);
    assert.equal(resolveMeaning(met,text,['show_branch']),null,text);
    assert.equal(resolveMeaning(met,text,['inspect_branch']),null,text);
  }
  assert.equal(displayToWitness(camp,'Let the cook admire my branch up close.'),null);
});
