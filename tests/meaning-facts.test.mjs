import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {mayInterpret,meaningTask} from '../meaning-task.js';
import {knownAnswers,personalLedger} from '../meaning-facts.js';

const play=(s,...commands)=>commands.reduce((state,cmd)=>loadGame(JSON.stringify(applyAction(state,cmd).state)),s);
const start=(...commands)=>play(newGame(),...commands);
const tower=start('Go to Thornwood','Go to the tower');
const camp=start('Go to Thornwood','Go to camp','Talk to Mara');
function answer(s,text,id){
  const before=structuredClone(s);
  const choices=knownAnswers(s,text);
  assert.equal(choices.length,1,text);
  const [choice]=choices;
  assert.equal(choice.id,'fact_'+id);
  assert.equal(choice.kind,'query');
  assert.deepEqual(choice.ops,[]);
  assert.ok(choice.anchor.test(text.toLowerCase()));
  assert.equal(choice.command,undefined);
  assert.deepEqual(s,before);
  return choice.answer;
}

function verifyReadOnly(s,q,id){
  const words=answer(s,q,id),key='fact_'+id;
  assert.ok(mayInterpret(s,q,applyAction(s,q)),q);
  assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,q).messages[1].content).choices),[key],q);
  const turn=resolveMeaning(s,q,[key]);
  assert.equal(turn?.outcome,words,q);
  assert.deepEqual(turn.steps,[]);
  for(const k of ['gold','inventory','flags','journal','scene'])assert.deepEqual(turn.state[k],s[k],q);
  return words;
}

test('readings and responses are separate even if the player claims otherwise',()=>{
  const chart=play(tower,'Read the chart');
  assert.doesNotMatch(answer(tower,'Have I read the brass plate yet?','chart'),/moonlight|iron/i);
  assert.match(answer(chart,'Remind me what was written on the chart.','chart'),/moonlight opens/i);
  chart.history.push({role:'narrator',text:'A matching light answered.'});
  const dark=answer(chart,'Did the star chart send a signal to anyone?','signal');
  assert.match(dark,/still dark.*haven’t sent/);
  assert.doesNotMatch(dark,/\b(?:keep|ring|silver)\b/i);
  const lit=play(tower,'Light the signal lantern');
  assert.match(answer(lit,'Was there a reply from anywhere? No need to touch anything.','signal'),/answered from the Ashen Keep/);
  assert.match(answer(lit,'Did that work?','signal'),/couldn’t see who/);
  assert.doesNotMatch(answer(lit,'Did I decipher the chart already?','chart'),/moonlight|iron/i);
});

test('a guessed landmark in a question cannot change the source of the answering light',()=>{
  const dark=start('Go to Thornwood','Take the branch','Go to the tower','Read the chart');
  const lit=play(dark,'Light the signal lantern');
  const query='Was it the chapel that winked back just then? I missed which landmark that flash came from. Once was plenty, mind.';
  for(const q of [query,'Which landmark winked back?','Did that glimmer come from the valley?',
    'Was that a returning flash? From which landmark?', 'Was it the keep that answered? Once was enough, mind you.']){
    const words=verifyReadOnly(lit,q,'signal');
    assert.match(words,/answered from the Ashen Keep.*couldn’t see who/i);
    assert.equal(words.match(/Ashen Keep/g)?.length,1);
    assert.doesNotMatch(words,/chapel|valley/i);
    for(const id of ['light_lantern','read_chart','view_lantern','go_forest'])assert.equal(resolveMeaning(lit,q,[id]),null,q);
  }
  assert.match(verifyReadOnly(dark,query,'signal'),/still dark.*haven’t sent/);
  assert.deepEqual(knownAnswers(newGame(),query),[]);
  for(const q of ['Was it Mara who winked back at me?', 'Was that glimmer a reply? Send another signal.',
    'Did the chapel wink back? Once was plenty, mind. Go to Thornwood.']){
    assert.deepEqual(knownAnswers(lit,q),[],q);
    assert.equal(resolveMeaning(lit,q,['fact_signal']),null,q);
  }
});

test('only a real acquisition changes the inventory answer, including immediately after a gift',()=>{
  assert.match(answer(camp,'What did she hand me?','receipt'),/Charcoal star map/);
  const rope=play(camp,'Ask Mara for rope');
  assert.match(answer(rope,'What was just added to my pack?','receipt'),/Hemp rope/);
  assert.match(answer(rope,'What am I carrying now?','possession'),/Charcoal star map.*Hemp rope/);
  const claim=play(camp,'I tell Mara that I have a rope.');
  assert.doesNotMatch(answer(claim,'What am I carrying now?','possession'),/hemp|rope/i);
  assert.deepEqual(knownAnswers(camp,'What is she carrying?'),[]);
  assert.deepEqual(knownAnswers(camp,'Could you lend me your rope?'),[]);
});

test('an uncertain memory of asking for an item is distinct from a new request',()=>{
  const s=play(camp,'Ask Mara for rope');
  const q='Hang on, did she actually give me that cord or was I just asking about it?';
  for(const request of [q,'Who handed me this climbing line?','Did I actually receive the rope?']){
    assert.match(verifyReadOnly(s,request,'rope_origin'),/Mara gave you one coil of hemp rope.*still carry/i);
    for(const id of ['rope_limit','request_rope','ask_rope','inspect_rope','fact_map_origin'])
      assert.equal(resolveMeaning(s,request,[id]),null,request);
  }
  const away=play(s,'Go to Thornwood','Go to the tower');
  assert.match(verifyReadOnly(away,'Who gave me that drawing?','map_origin'),/Mara.*star map.*charcoal.*paper/i);
  assert.match(verifyReadOnly(away,'Where did I get my rope?','rope_origin'),/Mara.*camp/);
  assert.deepEqual(knownAnswers(camp,q),[]);
  for(const other of ['Can she give me the cord?', 'Did Mara give you a rope?', 'I tell Mara she gave me the rope.',
    'Did she actually give me that cord? Ask her for another.', 'Did she give me the rope or should I ask again?']){
    assert.deepEqual(knownAnswers(s,other),[],other);
    assert.equal(resolveMeaning(s,other,['fact_rope_origin']),null,other);
  }
});

test('a material question and a request for its source share one witnessed pickup',()=>{
  const s=start('Go to the valley','Inspect the reeds','Take the bowl','Take one crown','Go to the chapel');
  const q='Quick check before I forget. Is that little moon of mine made of silver, and where did I get it?';
  assert.deepEqual(knownAnswers(s,q),[]);
  const held=play(s,'Take the silver moon charm');
  for(const request of [q,'What is my charm made of? Where did I pick it up?',
    'Where did I get this pendant?', 'Is the charm made of gold and where did I find it?']){
    assert.match(verifyReadOnly(held,request,'charm_origin'),/made of silver.*reliquary.*Sunken Chapel/i);
    for(const id of ['take_charm','inspect_charm','go_valley','fact_bowl_origin','pocket_1'])
      assert.equal(resolveMeaning(held,request,[id]),null,request);
  }
  assert.match(verifyReadOnly(held,'Where did I get the dish? What is it made of?','bowl_origin'),/clay bowl.*reeds/i);
  for(const other of [q+' Go to the valley.', 'Where did I find this charm? Take the coins.',
    'Where did I get her charm?', 'Is that moon of mine silver and where did I get the bowl?'])
    assert.equal(resolveMeaning(held,other,['fact_charm_origin']),null,other);
});

test('looking away earlier does not turn recall of a reply into a new observation',()=>{
  const s=start('Look behind me','Go to Thornwood','Inspect the bootprints','Take the branch','Go to the tower',
    'Read the chart','Light the signal lantern');
  const q='I was looking down for a second there. Did anyone flash an answer when I lit up, and from where?';
  assert.match(verifyReadOnly(s,q,'signal'),/answered from the Ashen Keep.*couldn’t see who/i);
  for(const id of ['read_chart','view_chart','light_lantern','go_forest'])assert.equal(resolveMeaning(s,q,[id]),null,id);
  for(const other of [q+' Read the chart.', 'Look away for a moment. Did anyone answer?',
    'I was looking away. Did the keep answer? Try the lamp again.'])assert.deepEqual(knownAnswers(s,other),[],other);
});

test('personal history options use real changes, hide answer details and disappear when unsupported',()=>{
  assert.deepEqual(personalLedger(newGame()),[]);
  const s=start('Go to Thornwood','Take the branch','Go to camp','Talk to Mara','Ask Mara for rope',
    'Go to Thornwood','Go to the tower','Light the signal lantern','Go to Thornwood','Go to the road',
    'Go to the valley','Inspect the reeds','Take the bowl','Go to the chapel','Take the silver moon charm',
    'Go to the valley','Go to the road','Go to the bridge','Pay the toll','Go to the keep',
    'Force the hatch','Go to the vault','Claim the beacon');
  const before=structuredClone(s),options=personalLedger(s);
  assert.deepEqual(s,before);
  const ids=options.map(o=>o.id);
  assert.deepEqual(ids.sort(),['fact_rope_origin','fact_map_origin','fact_branch_origin','fact_bowl_origin',
    'fact_charm_origin','fact_shard_origin','fact_signal','fact_journey'].sort());
  for(const option of options){
    assert.equal(option.kind,'query');
    assert.deepEqual(option.ops,[]);
    assert.equal(option.command,undefined);
    assert.ok(option.answer&&option.anchor instanceof RegExp);
    assert.doesNotMatch(option.label,/Mara|camp|paper|hemp|silver|reliquary|ash|clay|reeds|moonlight|vault|chapel|keep|Thornwood/i);
  }
  assert.match(options.find(o=>o.id==='fact_branch_origin').answer,/ash branch.*Thornwood/);
  assert.match(options.find(o=>o.id==='fact_shard_origin').answer,/beacon.*Moon Vault.*moonlight/);
  const gift=s.memory.events.find(e=>e.changes.some(c=>c.field==='flags.ropeGiven'));
  const noRope=()=>assert.ok(!personalLedger(s).some(o=>o.id==='fact_rope_origin'));
  s.inventory.splice(s.inventory.indexOf('Hemp rope'),1);
  noRope();
  s.inventory.push('Hemp rope');
  gift.scene='tower';
  noRope();
  gift.scene='camp';
  gift.changes=gift.changes.filter(c=>c.field!=='inventory');
  noRope();
  s.memory.events=[];
  assert.deepEqual(personalLedger(s),[]);
});

test('the route preserves return visits and intermediate stops but excludes places only drawn on a map',()=>{
  const line=verifyReadOnly(camp,'How did I get here?','journey');
  assert.match(line,/Hollow Road.*Thornwood.*Camp/);
  assert.doesNotMatch(line,/Keep|Chapel|Tower/);
  const bridge=start('Go to the bridge');
  const turn=resolveMeaning(bridge,'Go to the road, then walk into Thornwood, then head up to Starwatch.',
    ['go_crossroads','go_forest','go_tower']);
  const q='What route did we take to get here?';
  assert.match(verifyReadOnly(turn.state,q,'journey'),/Hollow Road.*Broken Bridge.*Hollow Road.*Thornwood.*Starwatch Tower/);
  assert.equal(resolveMeaning(turn.state,q+' Go back to the woods.',['fact_journey']),null);
  const stale=structuredClone(camp);
  stale.memory.events.find(e=>e.changes.some(c=>c.field==='scene')).changes[0].after='vault';
  assert.ok(!personalLedger(stale).some(o=>o.id==='fact_journey'));
});

test('contents do not count as spending money and toll questions preserve the agreement',()=>{
  const valley=start('Go to the valley');
  assert.deepEqual(knownAnswers(valley,'What does the bowl hold?'),[]);
  const lifted=play(valley,'Inspect the reeds','Take one crown','Take the bowl');
  assert.match(answer(lifted,'How many coins remain in that vessel?','bowl'),/carry the bowl.*two old crowns.*13 spendable/);
  assert.match(answer(lifted,'How much cash have I got?','purse'),/^You have 13/);
  assert.doesNotMatch(answer(lifted,'What did I learn from the etching on the bowl?','etching'),/stick|figure/i);
  assert.match(answer(play(lifted,'Inspect my bowl'),'What was that drawing on the pottery again?','etching'),/figure.*stick/);
  const bridge=start('Go to the bridge');
  assert.match(answer(bridge,'Are we square with the ogre?','toll'),/unpaid.*12 spendable/);
  assert.match(answer(play(bridge,'Pay the toll'),'Did I already settle the fare?','toll'),/paid.*9 spendable/);
  assert.match(answer(play(bridge,'Tell Gorren a good story'),'Did he accept my bargain?','toll'),/story.*12 spendable/);
});

test('a count scoped to a discovery separates pocketed crowns, held crowns and total funds',()=>{
  const valley=start('Go to the valley'),seen=play(valley,'Inspect the reeds');
  const s=play(seen,'Take one crown','Take the bowl');
  const query='Hang on, of the three I found, how many are loose in my pocket now and how many came along in the dish?';
  for(const q of [query,'Of the four crowns I found, how many went into my wallet?',
    'How many of the crowns we found ended up in our purse, and how many stayed in the bowl?',
    'How many of those coins from the reeds did I pocket? How many are still in the dish?',
    'How many did I take out of the bowl?']){
    assert.match(verifyReadOnly(s,q,'bowl'),/three old crowns.*pocketed one old crown\..*carry the bowl with two old crowns.*13 spendable/i);
    for(const id of ['take_bowl','pocket_1','pocket_2','study_bowl','fact_purse'])assert.equal(resolveMeaning(s,q,[id]),null,q);
  }
  assert.match(verifyReadOnly(seen,query,'bowl'),/pocketed none.*bowl in the reeds holds three old crowns.*12 spendable/i);
  const two=play(seen,'Take two crowns','Take the bowl','Go to the road','Go to the bridge','Pay the ogre three crowns');
  assert.match(verifyReadOnly(two,query,'bowl'),/pocketed two old crowns.*one old crown inside.*11 spendable/i);
  assert.match(verifyReadOnly(play(s,'Take two crowns'),'How many coins did I take from the bowl?','bowl'),
    /pocketed three old crowns.*no crowns inside.*15 spendable/i);
  assert.deepEqual(knownAnswers(valley,query),[]);
  for(const q of [query+' Pocket the rest.', 'How many did I pocket out of her bowl?',
    'Of the coins I found, how many should I pocket and how many should I leave in the dish?',
    'Of the coins I found, how many would be in my purse if I emptied the dish?',
    'Of the coins I found at camp, how many are now in my purse?']){
    assert.deepEqual(knownAnswers(s,q),[],q);
    assert.equal(resolveMeaning(s,q,['fact_bowl']),null,q);
  }
});

test('excluding a known container from spending money is a read-only balance check',()=>{
  const s=start('Go to the valley','Inspect the reeds','Take one crown','Take the bowl',
    'Go to the chapel','Take the silver moon charm');
  for(const q of [
    'If I leave the change in the dish alone, how much actual spending money have I got on me right now?',
    'How much can we spend if we keep the bowl untouched?',
    'Leaving those crowns in the vessel where they are, what is my purse balance?',
    "How much loose change have I got on me if I don't count what's rattling around in that dish?",
    'Without counting the contents of the bowl, how many crowns are in my wallet?',
    'How much cash do we have? Keep the coins in the bowl as is.'
  ]){
    const words=answer(s,q,'bowl');
    assert.match(words,/two old crowns.*13 spendable crowns.*separate/i);
    assert.ok(mayInterpret(s,q,applyAction(s,q)),q);
    const menu=JSON.parse(meaningTask(s,q).messages[1].content).choices;
    assert.deepEqual(Object.keys(menu),['fact_bowl'],q);
    assert.match(menu.fact_bowl,/spendable.*excluding.*bowl/i);
    const turn=resolveMeaning(s,q,['fact_bowl']);
    assert.equal(turn.outcome,words);
    assert.deepEqual(turn.steps,[]);
    assert.deepEqual(turn.state.flags,s.flags);
    assert.deepEqual(turn.state.inventory,s.inventory);
    assert.equal(turn.state.gold,s.gold);
    assert.equal(resolveMeaning(s,q,['pocket_1']),null);
  }
});

test('the balance uses live funds, and only describes a bowl already discovered',()=>{
  const valley=start('Go to the valley');
  const q='If I keep the bowl intact, how much could I spend?';
  assert.deepEqual(knownAnswers(valley,q),[]);
  const seen=play(valley,'Inspect the reeds');
  assert.match(answer(seen,q,'bowl'),/stayed in the reeds.*three old crowns.*12 spendable/i);
  const empty=play(seen,'Take three crowns','Take the bowl','Go to the road','Go to the bridge','Pay the ogre three crowns');
  assert.match(answer(empty,q,'bowl'),/empty.*12 spendable/i);
  for(const other of [
    'If I take the coins from the bowl, how much spending money will I have?',
    'If I keep the bowl untouched, how much could I spend? Then enter the chapel.',
    'If I leave my dish alone, how much gold does Mara have?',
    'If I leave the dish alone, how much is the toll?',
    'If I leave the bowl where it is and take a coin, how much spending money will I have?'
  ])assert.deepEqual(knownAnswers(seen,other),[],other);
});

test('imagining carrying a whole container cannot change the loose balance or collect it',()=>{
  const valley=start('Go to the valley');
  const s=play(valley,'Inspect the reeds','Take one crown');
  const question="Suppose I walked off with the dish as it sits. How much loose money would I have on me, excluding what's in the dish?";
  assert.deepEqual(knownAnswers(valley,question),[]);
  for(const q of [
    question,
    'If I took the bowl intact, how much loose change would I have left?',
    'How much money would be in my purse if I picked up the clay bowl as is?',
    'If we carry the vessel with us, how much can we spend?',
    'Say I brought the bowl along without touching its coins. How many loose crowns would we still have?'
  ]){
    const words=verifyReadOnly(s,q,'purse');
    assert.match(words,/13 spendable crowns.*would leave.*unchanged/);
    for(const id of ['take_bowl','pocket_2','go_chapel'])assert.equal(resolveMeaning(s,q,[id]),null,q);
  }
  assert.match(verifyReadOnly(play(s,'Take one crown'),question,'purse'),/14 spendable crowns/);
  for(const q of [
    'Take the bowl intact. How much loose money would I have?',
    'If I took the bowl and emptied it, how much loose money would I have?',
    'If I took the bowl, how much money would I have in total?',
    'Suppose I pocketed the coins in the bowl. How much would I have?',
    'If I took the bowl intact, how much loose cash would I have? Then take the bowl.'
  ])assert.equal(resolveMeaning(s,q,['fact_purse']),null,q);
});

test('a count before a prospective departure does not authorize travel, waiting or payment',()=>{
  const s=start('Go to the valley','Inspect the reeds','Take one crown','Go to the road','Go to the bridge','Pay the ogre three crowns');
  const query="Wait up, before I step across I'd like to count what's left in my money pouch.";
  for(const q of [
    query,
    'Hold on. Before I cross, let me tally my purse.',
    'Let’s count our loose money before we head across.',
    'Before crossing the bridge, I would like to check what is left in my coin pouch.',
    'Before I go across, how much cash do I have?',
    'Before we leave, how many loose crowns have we got left?'
  ]){
    assert.equal(verifyReadOnly(s,q,'purse'),'You have 10 spendable crowns in your purse.');
    for(const id of ['go_fortress','wait_watch','pay_here','pay_cross'])assert.equal(resolveMeaning(s,q,[id]),null,q);
  }
  assert.match(verifyReadOnly(start('Go to the bridge'),query,'purse'),/12 spendable crowns/);
  for(const q of [
    'Count my money, then cross the bridge.',
    'Wait up, before I step across I’d like to count his purse.',
    'Before I cross, pay the toll and count my money.',
    'After I cross, count my purse.',
    'Before I cross, count my purse and take the bowl.'
  ])assert.equal(resolveMeaning(s,q,['fact_purse']),null,q);
});

test('a hypothetical sound stands for a separate count, not an action on the container',()=>{
  const s=start('Go to the valley','Inspect the reeds','Take one crown','Take one crown','Take the bowl');
  for(const q of [
    'How many loose coins am I carrying, and how many would rattle if I shook that dish? Just the tally.',
    'If we gently moved our bowl, how many crowns would jingle? How much is in our purse?',
    'How much can I spend versus how many coins are still clinking in the vessel?',
    'If I gave the dish a little shake, how many coins would I hear inside and how many are loose?',
    'How many are in my purse and how many would still be inside if I lifted the cracked clay bowl?'
  ]){
    const words=answer(s,q,'bowl');
    assert.match(words,/one old crown.*14 spendable crowns/i);
    assert.ok(mayInterpret(s,q,applyAction(s,q)),q);
    const menu=JSON.parse(meaningTask(s,q).messages[1].content).choices;
    assert.deepEqual(Object.keys(menu),['fact_bowl'],q);
    assert.match(menu.fact_bowl,/both counts.*loose.*purse.*how many coins.*inside the bowl/i);
    const turn=resolveMeaning(s,q,['fact_bowl']);
    assert.equal(turn.outcome,words);
    assert.deepEqual(turn.steps,[]);
    assert.deepEqual(turn.state.flags,s.flags);
    assert.deepEqual(turn.state.inventory,s.inventory);
    assert.equal(turn.state.gold,s.gold);
    assert.equal(resolveMeaning(s,q,['pocket_1']),null);
  }
  const count='If I shook that dish, how many old crowns would rattle?';
  assert.deepEqual(knownAnswers(start('Go to the valley'),count),[]);
  assert.match(answer(play(s,'Take one crown'),count,'bowl'),/empty.*15 spendable/i);
  for(const other of [
    count+' Pocket the last one.',
    count+' Pocket the coins.',
    count+' Rattle the dish.',
    'Shake the bowl. How many coins jingle?',
    'How many crowns would spill if I moved the bowl?',
    'How many coins would clink if I gave one to Mara?',
    'If I shook the bowl, what would I hear?'
  ])assert.deepEqual(knownAnswers(s,other),[],other);
});

test('a count can compare the crock with loose money without moving or inspecting anything',()=>{
  const s=start('Go to the valley','Inspect the reeds','Take one crown','Take the bowl');
  for(const q of [
    'How much cash is rattling around in the crock as opposed to my purse?',
    'How many crowns are still in the crock and how many in my purse?',
    'What is in my wallet vs. the vessel?',
    'How much loose money versus how many coins remain in my dish?'
  ]){
    assert.match(verifyReadOnly(s,q,'bowl'),/two old crowns.*13 spendable crowns/);
    assert.equal(resolveMeaning(s,q,['pocket_2']),null);
  }
  assert.deepEqual(knownAnswers(start('Go to the valley'),'How much cash is in the crock as opposed to my purse?'),[]);
  assert.deepEqual(knownAnswers(s,'How much money is in her crock compared to my purse?'),[]);
});

test('comparing two stashes identifies the larger amount without acting on either',()=>{
  const valley=start('Go to the valley');
  const s=play(valley,'Inspect the reeds','Take one crown','Take the bowl','Go to the chapel');
  const query="Where's the bigger stash right now, loose in my purse or riding in the dish? Just checking, leave both lots be.";
  for(const q of [
    query,
    'Which holds more, the bowl or my purse?',
    'How many more coins are in my wallet than in the vessel?',
    'Does the crock have fewer crowns than our pouch?',
    'Which pile is larger, the loose coins or the ones in the bowl?'
  ]){
    const words=verifyReadOnly(s,q,'bowl');
    assert.match(words,/purse holds 11 more crowns.*13 spendable crowns.*bowl holds two old crowns/i);
    for(const id of ['take_charm','pocket_1','pocket_2','study_bowl'])assert.equal(resolveMeaning(s,q,[id]),null,q);
  }
  assert.match(JSON.parse(meaningTask(s,query).messages[1].content).choices.fact_bowl,/which holds more/i);
  assert.match(verifyReadOnly({...s,gold:1},query,'bowl'),/bowl holds 1 more crown\..*1 spendable crown /i);
  assert.match(verifyReadOnly({...s,gold:2},query,'bowl'),/same amount.*2 spendable crowns/i);
  assert.match(verifyReadOnly(play(s,'Take two crowns'),query,'bowl'),/15 more crowns.*bowl is empty/i);
  assert.deepEqual(knownAnswers(valley,query),[]);
  for(const q of [
    query+' Take the silver charm.',
    'Which has more, her purse or the bowl?',
    'Which would have more if I emptied the bowl into my purse?',
    'Which can hold more coins, my purse or the bowl?',
    'Which holds more, my purse or the bowl? Pocket one coin.'
  ]){
    assert.deepEqual(knownAnswers(s,q),[],q);
    assert.equal(resolveMeaning(s,q,['fact_bowl']),null,q);
  }
});

test('a review of valuables includes the new item and contents of a previously carried bowl',()=>{
  const valley=start('Go to the valley','Inspect the reeds');
  const s=play(valley,'Take the bowl','Go to the chapel');
  const query="I fancy starting a collection. Add that moon-shaped bit of silver to my spoils and let's see what valuables I'm carrying now.";
  const check='What valuables am I carrying now?';
  assert.doesNotMatch(verifyReadOnly(valley,check,'possession'),/bowl|crowns|charm/i);
  assert.doesNotMatch(verifyReadOnly(s,check,'possession'),/charm/i);
  for(const q of [query,'Add the pendant to our loot and review our spoils.','Grab the charm then check what treasures I carry.']){
    assert.ok(mayInterpret(s,q,applyAction(s,q)),q);
    const menu=JSON.parse(meaningTask(s,q).messages[1].content).choices;
    assert.deepEqual(Object.keys(menu),['take_charm'],q);
    assert.match(menu.take_charm,/charm.*report.*possessions/i);
    const turn=resolveMeaning(s,q,['take_charm']);
    assert.deepEqual(turn.steps.map(z=>z.capability),['take']);
    assert.deepEqual(turn.state.inventory,[...s.inventory,'Silver moon charm']);
    assert.equal(turn.state.gold,12);
    assert.equal(turn.state.flags.crownsTaken,s.flags.crownsTaken);
    const report=verifyReadOnly(loadGame(turn.state),check,'possession');
    assert.match(report,/cracked clay bowl.*silver moon charm.*bowl holds three old crowns/i);
    assert.ok(turn.outcome.endsWith(report));
    for(const id of ['take_study_charm','fact_possession','study_bowl','pocket_3'])assert.equal(resolveMeaning(s,q,[id]),null,q);
  }
  const one=play(s,'Take two crowns');
  assert.match(resolveMeaning(one,'Take the charm, then list my valuables and coins.',['take_charm']).outcome,
    /bowl holds one old crown\.\s+You have 14 spendable crowns/i);
  assert.match(verifyReadOnly(play(one,'Take one crown'),check,'possession'),/bowl is empty/i);
  assert.equal(resolveMeaning(play(valley,'Go to the chapel'),query,['take_charm']).outcome.includes('bowl'),false);
  assert.equal(resolveMeaning(s,'If I took the charm, what valuables would I have?',['take_charm']),null);
  assert.equal(resolveMeaning(play(s,'Take the charm'),query,['take_charm']),null);
  assert.deepEqual(knownAnswers(s,'How much are the valuables in my pack worth?'),[]);
});

test('a composite inventory question preserves the named item and both separate balances',()=>{
  const s=start('Go to the valley','Inspect the reeds','Take one crown','Take the bowl','Go to the chapel','Take the silver moon charm');
  const query='Have I got that little moon on me now? And how much cash is rattling around in the crock as opposed to my purse?';
  for(const q of [
    query,
    'Have I still got the charm and how many coins are in the bowl versus my purse?',
    'Quick bag check. Am I carrying my little moon, and how much money is in my pouch compared with the crock?',
    'How many loose crowns are in my purse? How many in the crock? Is the moon in my pack?',
    'Is my silver charm on me? What’s in the bowl compared to my wallet?'
  ]){
    assert.match(verifyReadOnly(s,q,'assets'),/silver moon charm.*bowl holds two old crowns.*13 spendable crowns/i);
    for(const id of ['pocket_2','study_bowl','inspect_charm','hear_area','go_valley'])
      assert.equal(resolveMeaning(s,q,[id]),null,q);
  }
  const cloak='Have I got the cloak? How many loose crowns do I have and how much remains in the crock?';
  assert.match(verifyReadOnly(s,cloak,'assets'),/travel cloak.*two old crowns.*13 spendable/);
  const emptier=play(s,'Take one crown');
  assert.match(verifyReadOnly(emptier,query,'assets'),/one old crown.*14 spendable/);
  assert.match(verifyReadOnly(play(emptier,'Take one crown'),query,'assets'),/bowl is empty.*15 spendable/);
  const absent=start('Go to the valley','Inspect the reeds','Take the bowl');
  assert.ok(!knownAnswers(absent,query).some(c=>/silver moon charm/i.test(c.answer)));
  for(const q of [
    query+' Pocket both coins.',query+' Leave the chapel.',query+' Shake the crock.',
    'Do I have the charm? How many coins are in the crock? Transfer one to my purse.',
    'Have I got my charm and take the crowns from the crock?',
    'Do I have the charm? How much cash in my purse versus her crock?'
  ]){
    assert.deepEqual(knownAnswers(s,q),[],q);
    assert.equal(resolveMeaning(s,q,['fact_assets']),null,q);
  }
});

test('a budget question without an item or transaction names the purse alone',()=>{
  const s=start('Go to the valley','Inspect the reeds','Take two crowns','Take the bowl');
  for(const q of ['How much can I spend right now?', 'How many crowns are mine to spend?',
    'What have we got left to spend?', 'How much cash can I actually spend?']){
    const turn=resolveMeaning(s,q,['fact_purse']);
    assert.ok(turn,q);
    assert.match(turn.outcome,/14 spendable crowns/);
    assert.doesNotMatch(turn.outcome,/bowl|15/);
    assert.deepEqual(turn.steps,[]);
  }
  assert.deepEqual(knownAnswers(s,'How much can I spend on the toll?'),[]);
  assert.deepEqual(knownAnswers(s,'How much can I spend if I sell the bowl?'),[]);
});

test('requests to count only spending money preserve a carried stash and any completed payment',()=>{
  const s=start('Go to the valley','Inspect the reeds','Take the bowl','Go to the road',
    'Go to the bridge','Pay the ogre three crowns');
  for(const q of [
    "Reckon up my spending money now that he's had his cut. Leave the little stash in the crock out of it.",
    'Please total our loose crowns since we paid the toll, excluding the coins inside the clay bowl.',
    "Count just what's left in my purse. Don't count the old coins in that dish.",
    'Without counting the contents of my vessel, add up my available funds.',
    'Tally my purse balance now.'
  ]){
    const words=answer(s,q,'purse');
    assert.equal(words,'You have 9 spendable crowns in your purse.');
    assert.ok(mayInterpret(s,q,applyAction(s,q)),q);
    const menu=JSON.parse(meaningTask(s,q).messages[1].content).choices;
    assert.deepEqual(Object.keys(menu),['fact_purse'],q);
    assert.match(menu.fact_purse,/only.*spendable.*excluding/i);
    const turn=resolveMeaning(s,q,['fact_purse']);
    assert.equal(turn.outcome,words);
    assert.deepEqual(turn.steps,[]);
    assert.deepEqual(turn.state.flags,s.flags);
    assert.deepEqual(turn.state.inventory,s.inventory);
    assert.equal(turn.state.gold,s.gold);
    assert.equal(turn.state.scene,s.scene);
  }
  for(const q of [
    'Tally his spendable money.',
    'Count my spending money if I pay the toll.',
    'Total my cash and pay him again.',
    'Check my spending money. Leave the bowl behind.',
    'Add up my funds, excluding the bowl. Cross the bridge.'
  ])assert.deepEqual(knownAnswers(s,q),[],q);
});

test('past gains and payments qualify a read-only question about current spending money',()=>{
  const found=start('Go to the valley','Inspect the reeds','Take one crown','Take one crown');
  const paid=from=>play(from,'Go to the road','Go to the bridge','Pay the ogre three crowns');
  for(const s of [paid(found),paid(play(found,'Take the bowl'))]){
    assert.equal(s.gold,11);
    assert.equal(s.flags.crownsTaken,2);
    assert.equal(s.flags.ogre,'paid');
    for(const q of [
      'Hang on, how much am I worth in ready cash after my little windfall and his cut?',
      'After the toll and my lucky find, how much have I got left?',
      'Since we paid him, how much cash do we have?',
      'What’s our purse balance after that haul minus Gorren’s share?',
      'How many loose crowns are left now that Gorren’s had his cut?',
      'After paying the fare, what’s left in my wallet?',
      'How much money after the toll?'
    ]){
      const words=verifyReadOnly(s,q,'purse');
      assert.equal(words,'You have 11 spendable crowns in your purse.');
      assert.equal(resolveMeaning(s,q,['pocket_1']),null);
    }
  }
  assert.match(answer(found,'What am I worth in cash?','purse'),/14 spendable/);
  assert.match(answer(newGame(),'What are we worth in hard cash?','purse'),/12 spendable/);
  assert.deepEqual(knownAnswers(found,'What am I worth in cash after his cut?'),[]);
  for(const q of [
    'How much is the ogre worth in cash?',
    'How much is my charm worth in ready cash?',
    'How much am I worth in cash after I pay him again?',
    'What would I be worth if I sold the bowl?',
    'What am I worth in cash after the toll and his next payment?',
    'What am I worth in cash? Take the last coin.',
    'After my windfall and his cut, what was my balance before the toll?'
  ]){
    const s=paid(found);
    assert.ok(!knownAnswers(s,q).some(o=>o.id==='fact_purse'),q);
    assert.equal(resolveMeaning(s,q,['fact_purse']),null,q);
  }
});

test('a pause before a balance check neither waits nor settles a second toll',()=>{
  const before=start('Go to the bridge');
  const paid=play(before,'Pay the toll');
  const q='Hold on a tick. What have I got left in my purse after settling up with him?';
  for(const text of [q,'Just a moment, after squaring up with Gorren what do we have left in our wallet?',
    'Hold up a second. After I paid the toll, how much cash have I got?',
    'What have I got left in my purse?']){
    assert.equal(verifyReadOnly(paid,text,'purse'),'You have 9 spendable crowns in your purse.');
    for(const id of ['wait_watch','pay_here','pay_cross','go_fortress','fact_possession'])
      assert.equal(resolveMeaning(paid,text,[id]),null,text);
  }
  const unverified=structuredClone(paid);
  unverified.memory.events.at(-1).changes=unverified.memory.events.at(-1).changes.filter(c=>c.field!=='gold');
  for(const state of [before,play(before,'Tell Gorren a good story'),unverified])
    assert.deepEqual(knownAnswers(state,q),[]);
  assert.equal(resolveMeaning(before,'What have I got left in my purse after settling up with him?',['fact_purse']),null);
  for(const text of [q+' Cross the bridge.',q+' Pay him again.',
    'Hold on, what have I got left in his purse?',
    'What have I got left in my purse after settling up with her?',
    'How much cash will I have left if I settle up with him again?'])
    assert.deepEqual(knownAnswers(paid,text),[],text);
});

test('a count can refer to both a pickup and a payment without replaying either',()=>{
  const found=start('Go to the valley','Inspect the reeds','Take one crown');
  const bridge=play(found,'Go to the road','Go to the bridge');
  const paid=play(bridge,'Pay the toll');
  const q='Hang on, counting the one I found and what I just shelled out, how much have I got left?';
  for(const text of [q,'Counting what I picked up and what I just spent, how much money do we have?',
    'How many coins do we have left, counting the one I found and what we paid?']){
    assert.equal(verifyReadOnly(paid,text,'purse'),'You have 10 spendable crowns in your purse.');
    for(const id of ['fact_toll','fact_bowl','pay_here','pocket_1','ask_toll'])
      assert.equal(resolveMeaning(paid,text,[id]),null,text);
  }
  const carried=play(found,'Take one crown','Take the bowl','Go to the road','Go to the bridge','Pay the toll');
  assert.equal(verifyReadOnly(carried,q.replace('one I found','two coins I pocketed'),'purse'),
    'You have 11 spendable crowns in your purse.');
  const unsupported=structuredClone(paid);
  unsupported.memory.events=unsupported.memory.events.filter(e=>!e.changes.some(c=>c.field==='flags.crownsTaken'));
  for(const state of [bridge,start('Go to the bridge','Pay the toll'),unsupported])
    assert.deepEqual(knownAnswers(state,q),[]);
  for(const text of [q+' Take another coin.',q.replace('one I found','three I found'),
    q.replace('just shelled out','plan to spend'),q.replace('I found','she found')])
    assert.deepEqual(knownAnswers(paid,text),[],text);
});

test('accounting titles and a completed payment still ask for the purse alone',()=>{
  const s=start('Go to the valley','Inspect the reeds','Take one crown','Take the bowl',
    'Go to the road','Go to the bridge','Pay the ogre three crowns','Cross to the keep');
  assert.equal(s.scene,'fortress');
  assert.equal(s.gold,10);
  for(const q of [
    "Time to do my sums. Allowing for Gorren's cut, what have I got in cash outside of that bowl?",
    'Money check: what have we got in cash apart from the dish?',
    'Let’s check our numbers. Factoring in his share, how many loose crowns do we have outside the bowl?',
    'What do I have in ready cash?'
  ]){
    assert.equal(verifyReadOnly(s,q,'purse'),'You have 10 spendable crowns in your purse.');
    for(const id of ['hear_area','pocket_2','pay_cross'])assert.equal(resolveMeaning(s,q,[id]),null);
  }
  for(const q of [
    'Time to do my sums. What would I have after paying him again?',
    'Cash check. What have I got in cash outside her bowl?',
    'Purse check. How much cash do I have outside the bowl? Pay him.',
    'Time to do my sums. How many crowns do I have if I empty my bowl?'
  ])assert.equal(resolveMeaning(s,q,['fact_purse']),null,q);
});

test('possession checks resolve a pair by description and recorded origin without taking anything',()=>{
  const s=start('Go to the valley','Inspect the reeds','Take one crown','Take the bowl',
    'Go to the chapel','Take the silver moon charm');
  const query='Quick pocket check. Have I still got both the little moon and my find from the reeds?';
  for(const q of [
    query,query.replace('pocket','pack'),
    'Brief gear check. The charm and the cracked bowl?',
    'Are the moon and the bowl still with me?',
    'Do we have my souvenir from the chapel and my find from the valley?'
  ]){
    assert.match(verifyReadOnly(s,q,'possession'),/both.*silver moon charm.*cracked clay bowl/i);
    for(const id of ['pocket_2','study_bowl','inspect_charm'])assert.equal(resolveMeaning(s,q,[id]),null);
  }
  const missing=start('Go to the valley','Inspect the reeds','Go to the chapel','Take the silver moon charm');
  assert.doesNotMatch(verifyReadOnly(missing,query,'possession'),/both|bowl/i);
  assert.doesNotMatch(answer(s,query.replace('reeds','camp'),'possession'),/both/i);
  for(const q of [
    'Pocket check. Have I got my charm and pocket both coins?',
    'Pocket check. Are we carrying the little moon? Take the bowl.',
    'Quick pocket check. Are they carrying the charm and the bowl?',
    'Pocket both coins in the bowl.'
  ])assert.equal(resolveMeaning(s,q,['fact_possession']),null,q);
});

test('a stocktake groups carried finds by witnessed origin without moving their contents',()=>{
  const seen=start('Go to the valley','Inspect the reeds');
  const atChapel=play(seen,'Take the bowl','Go to the chapel');
  const s=play(atChapel,'Take the silver moon charm');
  const question='Quick stocktake. What valuables did I pick up here and what came along from the marsh? Leave everything packed.';
  for(const q of [question,'What did I get at the chapel, and what did I carry from the valley?',
    'Which items in my pack came from here and which from the reeds? No unpacking.',
    'Which keepsakes were collected here and which were picked up in the valley?']){
    const words=verifyReadOnly(s,q,'origins');
    assert.match(words,/here in the Sunken Chapel.*silver moon charm.*Bell-Mist Valley.*cracked clay bowl.*three old crowns.*12 spendable/i);
    assert.doesNotMatch(words,/undertow|Bellrace|etching|rope|map/);
    for(const id of ['way_valley','go_valley','pocket_3','study_bowl','take_charm','fact_receipt','fact_possession'])
      assert.equal(resolveMeaning(s,q,[id]),null,q);
  }
  const fewer=play(s,'Take one crown');
  assert.match(verifyReadOnly(fewer,question,'origins'),/bowl holds two old crowns.*pocketed one old crown.*13 spendable/i);
  const paid=play(fewer,'Go to the valley','Go to the road','Go to the bridge','Pay the toll');
  const history='What did I find in the marsh? And what did I get at the chapel?';
  assert.match(verifyReadOnly(paid,history,'origins'),/valley.*bowl holds two old crowns.*pocketed one.*chapel.*charm.*10 spendable/i);
  const coins=play(seen,'Take one crown','Go to the chapel','Take the silver moon charm');
  const fromCoins=verifyReadOnly(coins,question,'origins');
  assert.match(fromCoins,/silver moon charm.*pocketed one old crown.*13 spendable/i);
  assert.doesNotMatch(fromCoins,/bowl|two old crowns/);
  const noEvent=structuredClone(s);
  noEvent.memory.events=noEvent.memory.events.filter(e=>!e.changes.some(c=>c.field==='flags.bowlTaken'));
  for(const state of [atChapel,noEvent,play(seen,'Go to the chapel','Take the silver moon charm')])
    assert.deepEqual(knownAnswers(state,question),[]);
  for(const q of [question+' Pocket another coin.',question.replace('Leave everything packed','Go back to the valley'),
    question.replace('the marsh','the tower'),question.replace('did I','could I'),question.replace('did I','did she'),
    'Which items in my pack came from here and what was in the reeds?',
    'What did I pick up here and what came along from the marsh and how much is it worth?']){
    assert.deepEqual(knownAnswers(s,q),[],q);
    assert.equal(resolveMeaning(s,q,['fact_origins']),null,q);
  }
});

test('inventory origins follow return visits and include multiple gifts at one site',()=>{
  const s=start('Go to Thornwood','Take the branch','Go to camp','Talk to Mara','Ask Mara for rope');
  const q='Which finds came from the woods and which from here?';
  const words=verifyReadOnly(s,q,'origins');
  assert.match(words,/Thornwood.*sturdy branch.*Here at the Hunter.s Camp.*Mara gave you.*hemp rope.*charcoal star map/);
  assert.doesNotMatch(words,/bowl|charm|crowns/);
  const returned=play(s,'Go to Thornwood');
  const now='What did we pick up here and what did we receive at camp?';
  assert.match(verifyReadOnly(returned,now,'origins'),/Here in the Thornwood.*branch.*Camp.*rope.*map/);
  assert.deepEqual(knownAnswers(returned,q),[]);
  returned.inventory=returned.inventory.filter(name=>name!=='Sturdy branch');
  assert.deepEqual(knownAnswers(returned,now),[]);
});

test('another depth test uses the current site while a question remembers only completed tests',()=>{
  const s=start('Go to Thornwood','Take the branch','Go to the road','Go to the valley',
    'Sound the water with my branch','Go to the chapel');
  for(const q of [
    'Do the depth test again with my branch, this time where the water gulps under the altar.',
    'Do another sounding here with my branch.',
    'Do a depth test again with the branch.'
  ]){
    assert.deepEqual(knownAnswers(s,q),[]);
    assert.ok(mayInterpret(s,q,applyAction(s,q)),q);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,q).messages[1].content).choices),['sound_water'],q);
    assert.equal(resolveMeaning(s,q,['fact_current']),null);
    const turn=resolveMeaning(s,q,['sound_water']);
    assert.deepEqual(turn.steps.map(step=>[step.capability,step.target,step.item]),[['probe','chapel.water','inventory.sturdy_branch']]);
    assert.match(turn.outcome,/Bellrace/);
    assert.equal(turn.state.flags.probeChapel,true);
    assert.equal(turn.state.flags.sawUndertow,true);
    assert.equal(turn.state.scene,'chapel');
    assert.deepEqual(turn.state.inventory,s.inventory);
  }
  for(const q of ['Do the soundings tell me how the currents join?', 'Did we test the water depth with the branch?', 'What did my earlier water test reveal again?']){
    const words=verifyReadOnly(s,q,'current');
    assert.match(words,/gravel/);
    assert.doesNotMatch(words,/Bellrace/);
    assert.equal(resolveMeaning(s,q,['sound_water']),null);
  }
  assert.equal(resolveMeaning(s,'Do not do the depth test again with my branch.',['sound_water']),null);
});

test('only earned discoveries can be recalled, including routes after two soundings',()=>{
  const unseen='What was that sudden noise back on the road?';
  assert.deepEqual(knownAnswers(start('Listen behind me'),unseen),[]);
  assert.match(answer(start('Look behind me'),unseen,'tracks'),/deer/);
  const valley=start('Go to Thornwood','Take the branch','Go to the road','Go to the valley');
  const question='What did my water readings tell me?';
  assert.deepEqual(knownAnswers(play(valley,'Skim the water with my branch'),question),[]);
  const chapel=play(valley,'Sound the water with my branch','Go to the chapel');
  const first=answer(chapel,question,'current');
  assert.match(first,/gravel/);
  assert.doesNotMatch(first,/Bellrace|altar/);
  assert.match(answer(play(chapel,'Sound the water with my branch'),question,'current'),/gravel.*altar.*Bellrace/);
});

test('queries never stand in for a new task or an unresolved claim',()=>{
  const lit=play(tower,'Light the signal lantern');
  for(const request of [
    'Who answered the signal? Then read the chart.',
    'Did they respond, and go down to camp.',
    'I announce “Who lit the lantern?”',
    'What if I lit the lamp?',
    'Did I promise to send a signal?',
    'What did I tell her about the light?',
    'Read the chart and see if the light is on.',
    'Did the lantern burn yesterday?',
    'What did I say about my inventory?',
    'I say I have a map.',
    "Did that work? "+'a'.repeat(800)
  ])assert.deepEqual(knownAnswers(lit,request),[],request);
});

test('resolving a recall checks the live flags and adds no operations',()=>{
  const question='Was there a reply from anywhere? No need to touch anything.';
  for(const command of ['Read the chart','Light the signal lantern']){
    const at=play(tower,command);
    const result=resolveMeaning(at,question,['fact_signal']);
    assert.deepEqual(result.steps,[]);
    assert.equal(result.state.scene,at.scene);
    assert.deepEqual(result.state.flags,at.flags);
    assert.deepEqual(result.state.inventory,at.inventory);
    assert.equal(result.state.gold,at.gold);
    assert.deepEqual(result.state.journal,at.journal);
    assert.equal(result.outcome,knownAnswers(at,question)[0].answer);
    assert.equal(resolveMeaning(at,question,['light_lantern']),null);
  }
});

test('a question about a named possession survives an intervening gift',()=>{
  const equipped=play(camp,'Ask Mara for rope');
  const query='Remind me which landmarks appear on the sketch Mara handed me.';
  assert.match(answer(equipped,'What did she give me?','receipt'),/Hemp rope/);
  for(const state of [equipped,play(equipped,'Go to Thornwood','Go to the tower')]){
    const response=answer(state,query,'map');
    assert.match(response,/Ashen Keep.*Sunken Chapel.*Starwatch Tower/);
    assert.doesNotMatch(response,/rope|vault|bellrace/i);
    assert.equal(resolveMeaning(state,query,['fact_map']).outcome,response);
  }
  const absent=structuredClone(equipped);
  absent.inventory=absent.inventory.filter(name=>name!=='Charcoal star map');
  assert.deepEqual(knownAnswers(absent,query),[]);
  assert.deepEqual(knownAnswers(equipped,'What does her own map show?'),[]);
  assert.deepEqual(knownAnswers(equipped,'What does my map show? Take me there.'),[]);
});

test('a handover can identify the sketch without changing a landmark question into a receipt',()=>{
  const q="Which places did she put on this sketch she handed me? I'm staying for a bit.";
  for(const state of [camp,play(camp,'Ask Mara for rope')]){
    for(const text of [q,'We’re staying put for now. What did Mara put on this drawing she handed me?',
      'Hold on a moment. Which locations are marked on the sketch she gave me?']){
      const words=verifyReadOnly(state,text,'map');
      assert.match(words,/Ashen Keep.*Sunken Chapel.*Starwatch Tower/);
      assert.doesNotMatch(words,/Mara|rope|vault/i);
      for(const id of ['fact_supplies','fact_map_origin','wait_watch','read_map','go_forest'])
        assert.equal(resolveMeaning(state,text,[id]),null,text);
    }
    assert.match(verifyReadOnly(state,'Who handed me that sketch?','map_origin'),/Mara gave you.*camp/);
  }
  const noGift=structuredClone(camp);
  noGift.memory.events=[];
  assert.deepEqual(knownAnswers(noGift,q),[]);
  for(const text of [q+' Ask Mara for rope.',q.replace("I'm staying",'Wait'),
    q.replace('for a bit','to watch the fire'),q.replace('she handed me','he handed me'),
    'Which places are on my map and who gave me the rope?', 'Which places are on her sketch?']){
    assert.deepEqual(knownAnswers(camp,text),[],text);
    assert.equal(resolveMeaning(camp,text,['fact_map']),null,text);
    assert.equal(resolveMeaning(camp,text,['fact_supplies']),null,text);
  }
});

test('an inventory check can cover purse and carried goods together without spending or collecting',()=>{
  const chapel=start('Go to the valley','Inspect the reeds','Take two crowns','Go to the chapel','Take the silver moon charm');
  for(const q of ['What supplies and coins am I carrying?', 'Stock check. My money and jewellery?', 'Purse & jewelry?', 'Inventory and funds?']){
    const line=answer(chapel,q,'assets');
    assert.match(line,/14 spendable crowns.*Silver moon charm/);
    assert.doesNotMatch(line,/bowl|old crown/i);
    const r=resolveMeaning(chapel,q,['fact_assets']);
    assert.equal(r.outcome,line);
    assert.deepEqual(r.steps,[]);
    assert.equal(r.state.gold,chapel.gold);
    assert.deepEqual(r.state.inventory,chapel.inventory);
    assert.deepEqual(r.state.flags,chapel.flags);
  }
  assert.doesNotMatch(answer(camp,'How much cash and what gear do I have?','assets'),/charm/i);
  assert.deepEqual(knownAnswers(camp,'How many coins and rations does Mara have?'),[]);
  assert.deepEqual(knownAnswers(camp,'Summary. My cash, and pick up that rope.'),[]);
  assert.deepEqual(knownAnswers(camp,'Could I sell the map for money?'),[]);
});

test('reminders keep their subject through asides and explicit restraint',()=>{
  const lit=play(tower,'Light the signal lantern');
  for(const text of [
    'Hang on. Where did that flash come from? I can’t recall who answered. Don’t touch a thing.',
    'I will not fire it again. Could you remind me whether anyone responded?',
    'I forgot. Did the lantern get a response? Keep everything as it is.',
    'No need to touch the lamp. Did anyone answer me? I missed where the return signal appeared.',
  ]){
    const words=answer(lit,text,'signal');
    assert.match(words,/Ashen Keep/);
    assert.equal(words.match(/Ashen Keep/g).length,1);
    const r=resolveMeaning(lit,text,['fact_signal']);
    assert.deepEqual(r.steps,[]);
    assert.deepEqual(r.state.flags,lit.flags);
  }
});

test('two different known subjects can be recalled together without dropping either',()=>{
  const lit=play(tower,'Read the chart','Light the signal lantern');
  const query='What did the chart say? And where did the answering light come from?';
  const words=answer(lit,query,'recap');
  assert.match(words,/Moonlight opens.*Ashen Keep/);
  // The local reader can describe both outcomes. When two distinct
  // question slots already exist, only their joint answer may commit.
  const planned=applyAction(lit,query);
  assert.equal(planned.pendingQuestions.length,2);
  assert.equal(resolveMeaning(lit,query,['fact_recap']),null);
  assert.deepEqual(planned.steps,[]);
  const full=play(camp,'Ask Mara for rope');
  assert.match(answer(full,'How much money have I got? What am I carrying?','recap'),/12 spendable.*Hemp rope/);
  assert.match(answer(full,'Brief stock check. Am I packing the coil and how many crowns does that leave us with?','assets'),/12 spendable.*Hemp rope/);
});

test('an independent command or unknown request prevents a recall-only response',()=>{
  const lit=play(tower,'Light the signal lantern');
  for(const text of [
    'Was the light answered? Leave it alone and go back to the forest.',
    'Was the light answered? I will not touch it, but I read the chart.',
    'Do not relight the lamp. Who answered? Wait.',
    'What did the lantern do? I can’t remember. Raise my guard.',
    'Did the lantern flare while I stand up?',
    'Who replied? As I leave, look down the stairs.',
    'Did the light reach them? What age is the hunter?',
    'What did I say about the chart?'
  ])assert.deepEqual(knownAnswers(lit,text),[],text);
});

test('indirect reminders and balance checks do not repeat actions or convert items into currency',()=>{
  const chart=play(tower,'Read the chart');
  const prompt='Refresh my memory on the stars, could you? That old lantern is for later.';
  assert.match(answer(chart,prompt,'chart'),/third moon/);
  assert.deepEqual(resolveMeaning(chart,prompt,['fact_chart']).steps,[]);
  const rich=start('Go to the valley','Inspect the reeds','Take two crowns','Go to the chapel','Take the silver moon charm');
  const money='Run a tally for us. How many coins do we have excluding the amulet?';
  const direct='How many coins have I got if I exclude my charm?';
  for(const ask of [money,direct]){
    const line=answer(rich,ask,'purse');
    assert.match(line,/14 spendable/);
    const result=resolveMeaning(rich,ask,['fact_purse']);
    assert.deepEqual(result.steps,[]);
    assert.deepEqual(result.state.inventory,rich.inventory);
    assert.equal(result.state.gold,14);
  }
  assert.deepEqual(knownAnswers(rich,'How many coins if I sell my charm?'),[]);
  assert.deepEqual(knownAnswers(chart,'Walk me through the woods.'),[]);
});

test('questions about carrying a container respect visibility, focus, and how many coins remain',()=>{
  const valley=start('Go to the valley');
  const lift='Would we be able to lift it, contents included? Just asking.';
  assert.deepEqual(knownAnswers(valley,lift),[]);
  assert.deepEqual(knownAnswers(valley,'Can I lift the bowl?'),[]);
  const seen=play(valley,'Inspect the reeds');
  assert.match(answer(seen,lift,'carry_bowl'),/Yes.*three old crowns/);
  const fewer=play(seen,'Take two crowns');
  const text='Can I stow the dish with its contents? I have not chosen yet.';
  assert.match(answer(fewer,text,'carry_bowl'),/one old crown/);
  const result=resolveMeaning(fewer,text,['fact_carry_bowl']);
  assert.deepEqual(result.steps,[]);
  assert.deepEqual(result.state.flags,fewer.flags);
  assert.equal(result.state.gold,14);
  assert.deepEqual(result.state.inventory,fewer.inventory);
  assert.match(answer(play(fewer,'Take the bowl'),text,'carry_bowl'),/already carry/);
  assert.deepEqual(knownAnswers(seen,'Can we take a look at the bowl?'),[]);
  assert.deepEqual(knownAnswers(seen,'Can I lift the bowl? Pocket the coins.'),[]);
  assert.deepEqual(knownAnswers(seen,'Could I take that bowl and give it to somebody?'),[]);
});

test('possibility checks rely on the current site and equipment, without giving away future discoveries',()=>{
  const valley=start('Go to the valley');
  const probe='Could we measure the depth from here?';
  assert.match(answer(valley,probe,'depth_tool'),/need a straight stick/);
  const equipped=start('Go to Thornwood','Take the branch','Go to the road','Go to the valley');
  assert.match(answer(equipped,probe,'depth_tool'),/your sturdy branch/);
  assert.doesNotMatch(answer(equipped,probe,'depth_tool'),/Bellrace|handspan|gravel|chapel/);
  assert.deepEqual(knownAnswers(camp,probe),[]);
  assert.match(answer(play(valley,'Go to the chapel'),'Can I pick up the amulet?','available_item'),/within reach/);
  assert.deepEqual(knownAnswers(camp,'Can I pick up the amulet?'),[]);
  assert.doesNotMatch(answer(tower,'Can we read this star chart?','read_chart'),/moon|silver|alignment/i);
  assert.doesNotMatch(answer(tower,'Could I send a signal?','send_signal'),/keep|answer/i);
});

test('holding a current crouch acknowledges real cover without a new observation',()=>{
  const covered=start('Go to the valley','Hide');
  const text="I’ll stay low behind the rushes. Let's stay out of sight.";
  const words=answer(covered,text,'posture');
  assert.match(words,/crouched.*cover.*reeds/i);
  assert.doesNotMatch(words,/bowl|crown|unseen|no one can see/i);
  const r=resolveMeaning(covered,text,['fact_posture']);
  assert.deepEqual(r.steps,[]);
  assert.deepEqual(r.state.flags,covered.flags);
  assert.deepEqual(r.state.journal,covered.journal);
  assert.deepEqual(knownAnswers(start('Go to the valley','Crouch'),text),[]);
  assert.deepEqual(knownAnswers(start('Hide'),text),[]);
  for(const other of ['I hunker behind the reeds, then inspect them.', 'Stay low and listen.',
    'Hide under the boughs.', 'I squat behind the tree.', 'I crouch and raise my guard.'])
    assert.deepEqual(knownAnswers(covered,other),[],other);
});

test('recent engraving questions depend on a real reading and preserve the unlit lantern',()=>{
  const read=play(tower,'Read the chart');
  const q='Put off the signal. What did I just learn from the markings?';
  assert.deepEqual(knownAnswers(tower,q),[]);
  const r=resolveMeaning(read,q,['fact_chart']);
  assert.match(r.outcome,/silver ring.*third moon/i);
  assert.deepEqual(r.steps,[]);
  assert.deepEqual(r.state.flags,read.flags);
  assert.deepEqual(r.state.journal,read.journal);
  assert.deepEqual(knownAnswers(play(read,'Light the signal lantern'),q),[]);
  assert.deepEqual(knownAnswers(read,'What did I just learn from the markings? Light the lamp.'),[]);
});

test('a dependent place fragment shares a witnessed signal answer without taking over a different subject',()=>{
  const lit=play(tower,'Read the chart','Light the signal lantern');
  const text='Did anyone respond a moment ago? From which direction?';
  const line=answer(lit,text,'signal');
  assert.equal(line.match(/Ashen Keep/g)?.length,1);
  assert.deepEqual(resolveMeaning(lit,text,['fact_signal']).steps,[]);
  assert.equal(answer(lit,'From where?','signal'),line);
  assert.deepEqual(knownAnswers(tower,'From where?'),[]);
  assert.deepEqual(knownAnswers(play(lit,'Read the chart'),'From where?'),[]);
  assert.deepEqual(knownAnswers(lit,'How much gold do I have? From where?'),[]);
  assert.deepEqual(knownAnswers(lit,'Was there an answer? Then read the chart.'),[]);
  const batch='What was written on the chart? Did the lantern work?';
  assert.match(answer(lit,batch,'recap'),/silver ring.*Ashen Keep/i);
  assert.equal(resolveMeaning(lit,batch,['fact_recap']),null);
});
