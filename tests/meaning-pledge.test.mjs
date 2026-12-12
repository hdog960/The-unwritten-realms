import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {mayInterpret,meaningTask} from '../meaning-task.js';
import {objective,pledged} from '../campaign.js';
import {localPledge,pledgeFirst,recallPledge} from '../meaning-pledge.js';

const play=(s,...moves)=>moves.reduce((s,move)=>loadGame(JSON.stringify(applyAction(s,move).state)),s);
const camp=play(newGame(),'Enter the forest','Follow the smoke','Talk to Mara');
const assigned=play(camp,'I promise Mara to light the signal lantern','Ask Mara for rope');

test('an oath can bind the emphatic future action in the next sentence',()=>{
  const before=play(camp,'Ask Mara for rope');
  for(const raw of [
    'I give my word to the cook. Come rain or shine, I’ll kindle the tower light for her.',
    'We give the hunter our word. No matter what happens, we shall fire up Starwatch’s beacon.',
    'I swear to Mara. Come what may, I will personally ensure the lantern shines.',
    'You have my word. I will, without fail, send the signal.',
    '“You have our word, Mara. We’ll raise the signal, whatever happens.”',
    'I pledge to the hunter. I’ll definitely get the beacon lit.'
  ]){
    const vow=localPledge(before,raw);
    assert.equal(vow?.speech.text,raw,raw);
    assert.equal(vow.prefix,'');
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(before,raw).messages[1].content).choices),['pledge_signal'],raw);
    const result=resolveMeaning(before,raw,['pledge_signal']);
    assert.ok(result,raw);
    assert.deepEqual(result.steps,[]);
    const saved=loadGame(JSON.stringify(result.state));
    assert.deepEqual(saved.flags,before.flags);
    assert.deepEqual(saved.inventory,before.inventory);
    assert.equal(saved.memory.commitments.length,1);
    const [note]=saved.memory.commitments;
    assert.deepEqual(note.audience,['mara']);
    assert.equal(note.text,raw);
    assert.equal(objective(note),'signal');
    assert.ok(pledged(saved,'signal'));
    assert.equal(localPledge(saved,raw),null);
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
});

test('emphasis supplies neither a pledge nor permission to skip parts of its objective',()=>{
  for(const raw of [
    'Whatever happens, I will send the signal.',
    'I gave my word to Mara. Rain or shine, I shall light the lamp.',
    'I give the guard my word. Without fail, I will light the lamp.',
    'I give the hunter my word. Come what may, she will light the beacon.',
    'She gives me her word. I’ll definitely kindle the lantern.',
    'You have my word. No matter what happens, I might light the beacon.',
    'You have my word. Rain or shine, I will not light the beacon.',
    'You have my word. If it rains, I’ll definitely light the lantern.',
    'I promise Mara. Come what may, I’ll light the signal unless she leaves.',
    'I swear to the hunter. I will, without fail, ignite the beacon if you lend me a rope.',
    'I give her my word. No matter what she says, I will take the lamp.',
    'I give her my word. Whatever happens, I will fire up the stove.',
    'I give my word. I will light the lantern and pay the toll, whatever happens.',
    'I give my word. The rain has stopped. I’ll definitely light the lantern.',
    'I give my word. Come rain or shine, I’ll light the lamp. Give me the map.'
  ]){
    assert.equal(localPledge(camp,raw),null,raw);
    assert.equal(objective({text:raw,audience:['mara']}),null,raw);
    assert.equal(resolveMeaning(camp,raw,['pledge_signal']),null,raw);
  }
});

test('taking responsibility for a signal names both the player and a specific result',()=>{
  for(const raw of [
    '“Rely on us for the light up at the tower,” we say to Mara.',
    'I tell the cook, "You can count on me for Starwatch’s beacon."',
    '‘You can rely on me for the signal,’ I tell her.',
    'Count on us for the tower light.',
    '“I pledge to light the lantern,” I tell the hunter.'
  ]){
    const vow=localPledge(camp,raw);
    assert.equal(vow?.speech.text,raw,raw);
    assert.equal(objective(vow.speech),'signal');
    assert.equal(objective({...vow.speech,audience:['ogre']}),null);
  }
  for(const raw of [
    'Count on me for the light.', 'Rely on us for a lamp.', 'Count on me for Starwatch.',
    'You can count on the hunter for the signal.', 'Can you count on me for the signal?',
    '“Count on us for the tower light,” she tells Mara.',
    '“Count on me for the tower light,” I told the hunter.',
    '“Count on me for the tower light,” I tell the guard.',
    'I tell the hunter, “Gorren, count on me for the tower light.”',
    '“I will light the lamp,” I say to the cook.',
    '“Count on me for the signal if you lend me a rope,” I tell the cook.',
    '“Count on me for the signal and the toll,” I tell Mara.'
  ])assert.equal(localPledge(camp,raw),null,raw);
});

test('a separate present request leaves the exact pledge and its speaker tag intact',()=>{
  for(const [pledgeClause,join,request,requestClause] of [
    ['‘Rely on us for the light up at Starwatch,’ we tell the cook.',' ',
      '‘Could you spare some cordage for our climb?’','Could you spare some cordage for our climb?'],
    ['I say to Mara, “Count on me for the tower signal.”',' ',
      '“Any chance I could borrow your rope?”','Any chance I could borrow your rope?'],
    ['"I swear to light the lamp," I tell the hunter.',' Then ',
      '"Can you lend me a coil?"','Can you lend me a coil?'],
    ['I promise Mara to send the signal','; then ','ask her for rope','ask her for rope']
  ]){
    const raw=pledgeClause+join+request;
    assert.deepEqual(pledgeFirst(camp,raw),{pledgeClause,requestClause},raw);
    assert.equal(localPledge(camp,raw),null);
    const ids=['pledge_signal','request_rope'];
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(camp,raw).messages[1].content).choices),ids,raw);
    for(const partial of [[ids[0]],[ids[1]],[ids[1],ids[0]]])
      assert.equal(resolveMeaning(camp,raw,partial),null,raw);
    const result=resolveMeaning(camp,raw,ids);
    assert.ok(result,raw);
    assert.deepEqual(result.steps.map(step=>step.capability),['request']);
    const saved=loadGame(JSON.stringify(result.state));
    assert.equal(saved.turn,camp.turn+1);
    assert.deepEqual(saved.inventory,[...camp.inventory,'Hemp rope']);
    assert.deepEqual(saved.flags,{...camp.flags,ropeGiven:true});
    assert.equal(saved.memory.commitments.length,1);
    assert.equal(saved.memory.commitments[0].text,pledgeClause);
    const [speech]=saved.memory.events.at(-1).speech;
    assert.equal(raw.slice(speech.start,speech.end),pledgeClause);
    assert.equal(objective(speech),'signal');
    assert.ok(pledged(saved,'signal'));
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
});

test('both the pledge and a separate request for available rope must be supported',()=>{
  const vow='“You can rely on me for the signal,” I tell the hunter.';
  const request='“Could I borrow a rope?”';
  for(const raw of [
    vow,request,'Mara said '+vow+' '+request,
    '“I will light the lantern,” I tell her. '+request,
    '“I swear to light the lamp. Could I borrow a rope?” I tell her.',
    '“I swear to light the lamp,” I told Mara. '+request,
    'I promise to light the beacon and borrow a rope.',
    'Ask her for rope. '+vow+' '+request,
    vow+' “Do you have any spare rope?”',
    vow+' “Gorren, can you spare some rope?”',
    vow+' “Could you give me a map?”',
    vow+' “Do not give me rope.”',
    vow+' She asks, '+request,vow+' '+request+' Mara asks.',
    vow+' “Could I borrow a rope if I return?”',
    vow+' “Could I borrow a rope?’',vow+' '+request+' Go to the tower.',
    vow+' I plan to borrow a rope later.'
  ])assert.equal(pledgeFirst(camp,raw),null,raw);
  const pledgedAlready=play(camp,'I promise Mara to light the signal lantern');
  for(const state of [newGame(),play(newGame(),'Enter the forest','Follow the smoke'),pledgedAlready,
    play(pledgedAlready,'Withdraw my promise to Mara'),play(camp,'Ask Mara for rope')])
    assert.equal(pledgeFirst(state,vow+' '+request),null);
});

test('a whole first-person assurance can precede or follow its measurable goal',()=>{
  for(const raw of ["You can rely on me, I'll ensure the signal lamp gets lit.",
    "I’ll make sure the tower beacon shines. I promise!",
    "Hunter, trust me. I will send the signal from Starwatch.",
    "Mara, I vow to ignite the tower lantern.",
    "We'll see to it that Starwatch flashes a signal, you have our word."]){
    const p=localPledge(camp,raw);
    assert.equal(p?.id,'pledge_signal',raw);
    assert.equal(p.speech.text,raw);
    assert.equal(p.speech.text,raw.slice(p.speech.start,p.speech.end));
    assert.equal(objective(p.speech),'signal');
    assert.equal(objective({...p.speech,audience:['ogre']}),null);
    assert.equal(localPledge(assigned,raw),null);
    assert.equal(localPledge(newGame(),raw),null);
  }
});

test('quotes, plans, conditions, mixed tasks and wrong listeners are not new assurances',()=>{
  for(const raw of [
    "Mara, I'll ignite the beacon.",
    "Did I swear to ignite the tower beacon?",
    "I'll light it if I get there, I promise.",
    "I’ll set the lamp ablaze and bring you flowers. I promise!",
    "The cook said I promised to light the lantern.",
    "I promise Gorren to light the signal.",
    "I tell her ‘I’ll light the lantern, I swear!’",
    "Go to the tower and promise Mara to light the signal.",
    "You can rely on us. We might light the beacon.",
    "Mara, trust me. I will get the lamp.",
    "I'll ensure the beacon stays dark. I promise."
  ])assert.equal(localPledge(camp,raw),null,raw);
});

test('recalling a duty after another favor follows its actual status, also away from camp',()=>{
  const question="I said I’d do a favor for her. Remind me which one?";
  assert.equal(recallPledge(camp,question),null);
  const before=structuredClone(assigned);
  assert.match(recallPledge(assigned,question).answer,/Mara.*signal lantern.*still stands/);
  assert.deepEqual(assigned,before);
  const tower=play(assigned,'Return to forest','Go to tower','Read the chart');
  assert.ok(pledged(tower,'signal'));
  assert.equal(recallPledge(tower,"What had I agreed to do for Gorren?"),null);
  const lit=play(tower,'Light the lantern');
  assert.match(recallPledge(lit,"Was there a favor I was meant to do for the hunter?").answer,/kept your word/);
  const broken=play(assigned,'Withdraw my promise to Mara');
  assert.match(recallPledge(broken,question).answer,/broken/);
});

test('ambiguous obligations, testimony and a second action cannot be replaced with recall',()=>{
  const both=play(assigned,'Return to forest','Go to the road','Go to the bridge','I promise Gorren to pay the toll');
  assert.equal(recallPledge(both,'Which promises have I made?'),null);
  assert.equal(recallPledge(both,'Remind me what I promised the ogre.').id,'recall_toll');
  assert.equal(recallPledge(both,'What did I promise her?').id,'recall_signal');
  for(const raw of ['What did the hunter promise me?', 'What did she say about my map?',
    'What did I promise Mara? Then do it.', 'What if I promised to pay him?',
    'What did I promise to Mara and Gorren?', 'Do I still have the rope?'])
    assert.equal(recallPledge(assigned,raw),null,raw);
});

test('an assured future result can name either the station or its light',()=>{
  for(const raw of [
    "You’ve my word, hunter. We’ll send the signal.",
    "The signal lamp at Starwatch shall shine. On my honour.",
    "I swear the tower will light up.",
    "The tower beacon'll flash, that's a promise!",
    "I give you my word that I’ll ensure the lantern glows.",
    "We will make the tower shine. You’ve got our word."
  ]){
    const offer=localPledge(camp,raw);
    assert.equal(offer?.id,'pledge_signal',raw);
    assert.equal(objective(offer.speech),'signal');
    assert.equal(offer.speech.text,raw);
  }
  for(const raw of [
    "The tower shall shine.", "Mara, the lantern is burning. I swear.",
    "I swear I saw the signal from here.", "I swear the stars will shine.",
    "On my honor, I'll make sure the lamp stays dark.",
    "Trust me. The tower will burn.", "I swear the lantern might shine.",
    "I swear the tower will glow and I'll come back.",
    "Gorren, you've got my word I'll make sure the beacon shines."
  ])assert.equal(localPledge(camp,raw),null,raw);
});

test('the saved assurance is distinct from its eventual fulfillment',()=>{
  const raw="Starwatch shall glow. That's my promise.";
  const accepted=resolveMeaning(camp,raw,['pledge_signal']);
  const saved=loadGame(JSON.stringify(accepted.state));
  assert.equal(saved.memory.commitments.at(-1).text,raw);
  assert.equal(saved.scene,camp.scene);
  assert.deepEqual(saved.flags,camp.flags);
  assert.ok(pledged(saved,'signal'));
  const done=play(saved,'Return to forest','Go to tower','Light the lantern');
  assert.ok(pledged(done,'signal','fulfilled'));
});

test('past questions can use a base verb and a listener instead of naming an oath',()=>{
  for(const q of [
    'Remind me, what did we actually agree to back at camp?',
    'Hang on. What did I tell the hunter we would handle?',
    'Which task did I just sign up for?',
    'Did I say to Mara that I’d light something?',
    'Does she still expect me to do what I assured her I would?'
  ]){
    assert.equal(recallPledge(camp,q),null);
    const option=recallPledge(assigned,q);
    assert.equal(option?.id,'recall_signal',q);
    assert.match(option.answer,/Mara.*signal lantern.*still stands/);
  }
  const lit=play(assigned,'Return to forest','Go to tower','Light the lantern');
  const q='Have we done what we told her we’d do?';
  const result=resolveMeaning(lit,q,['recall_signal']);
  assert.match(result.outcome,/kept your word/);
  assert.deepEqual(result.state.memory,lit.memory);
  assert.deepEqual(result.state.flags,lit.flags);
});

test('statements, past events and obligations of another speaker do not become recall',()=>{
  for(const q of ['What did she agree to?', 'Who said I would go?',
    'Did I say I’d seen the beacon?', 'Can I agree to it now?',
    'Remind me what I told her about the trail.',
    'Did I tell him I’d pay the toll?', 'Did I volunteer? Then go to the tower.',
    'What did the cook just promise us?', 'Do I promise to return?',
    'If I agree to light the lamp, will she let me have a rope?'])
    assert.equal(recallPledge(assigned,q),null,q);
});

test('an instruction to convey an assurance preserves its exact listener and words',()=>{
  const prior=play(camp,'Ask Mara for rope');
  for(const raw of [
    'I tell the hunter that she has our word of honour the beacon will be blazing.',
    'Let Mara know she can rely on me, I shall send the signal.',
    'Say to her, you have my sworn word that the light at Starwatch will glow.',
    'Tell the cook she has my word, the signal light will be lit by the time we finish.'
  ]){
    const accepted=resolveMeaning(prior,raw,['pledge_signal']);
    assert.ok(accepted,raw);
    const after=loadGame(JSON.stringify(accepted.state));
    const note=after.memory.commitments.at(-1);
    assert.deepEqual(note.audience,['mara']);
    assert.equal(note.text,raw);
    assert.equal(after.scene,'camp');
    assert.deepEqual(after.inventory,prior.inventory);
    assert.deepEqual(after.flags,prior.flags);
    assert.ok(pledged(after,'signal'));
    const done=play(after,'Return to forest','Go to tower','Light the lantern');
    assert.ok(pledged(done,'signal','fulfilled'));
  }
});

test('hearsay, past assurances, another listener and predictions do not create a new pledge',()=>{
  for(const raw of [
    "I told the hunter she had my word I would light the signal.",
    "She has my word the beacon will glow.",
    "Tell the guard he has my word I'll send the signal.",
    "Tell Mara she gave me her word she would light the lantern.",
    "Tell the cook that I said I'd send the signal.",
    "Tell her I’m going to light the beacon.",
    "Tell her the tower lantern will be lit.",
    "Say to her she has my word the camp light will glow.",
    "Tell Mara she has my word the tower will be blazing.",
    "Tell Mara she has my word the lamp was lit.",
    "Tell Mara she can count on me, I'll light the lantern if she pays.",
    "Tell the hunter she has my word the beacon will glow before I go to the bridge."
  ])assert.equal(localPledge(camp,raw),null,raw);
});

test('deferring departure keeps just the spoken assurance at its original offsets',()=>{
  for(const [before,words,after] of [
    ['','Tell the hunter she can rely on me to send the signal.',' I’m not leaving camp right now.'],
    ['No need to set out yet.  ','I give Mara my word to light the lantern.',''],
    ['We’re staying here for now. ','Let the cook know she can trust us to ignite the beacon.',''],
    ['','I swear to light the lantern.',' We are not heading out just yet.'],
    ['','“You have my word. I’ll send the signal.”',' Our journey can wait.'],
    ['','“Count on me to send the signal. I’m staying here for now,” I tell Mara.','']
  ]){
    const raw=before+words+after;
    const vow=localPledge(camp,raw);
    assert.equal(vow?.speech.text,words,raw);
    assert.equal(vow.speech.start,before.length);
    assert.equal(vow.speech.end,before.length+words.length);
    const result=resolveMeaning(camp,raw,['pledge_signal']);
    assert.ok(result,raw);
    assert.deepEqual(result.steps,[]);
    const saved=loadGame(JSON.stringify(result.state));
    assert.deepEqual(saved.flags,camp.flags);
    assert.deepEqual(saved.inventory,camp.inventory);
    assert.equal(saved.scene,'camp');
    assert.equal(saved.memory.events.at(-1).action,raw);
    assert.equal(saved.memory.commitments[0].text,words);
    assert.ok(pledged(saved,'signal'));
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
  for(const raw of [
    'I told her she could rely on me to send the signal. I am staying here.',
    'Let Mara know I saw the beacon shining. No need to leave yet.',
    'Tell the cook I will light the lamp. I’m not setting off yet.',
    'Tell her she can rely on him to light the lamp. I’m staying here.',
    'I give Mara my word to light the lantern. I’m leaving camp right now.',
    'I swear to light the signal. I’m not going to keep my word.',
    'I swear to light the lantern. We are not setting off unless you lend us rope.',
    'I swear to light the signal. I’m not leaving yet. Give me the map.',
    'I’m staying here. I promise to light the lantern if it rains.',
    '“We shall light the lamp. We are staying here.”'
  ])assert.equal(localPledge(camp,raw),null,raw);
});

test('a list of possessions and a lapse of memory can introduce a specific duty question',()=>{
  const s=play(newGame(),'Go to the valley','Inspect the reeds','Take the bowl','Return to the road',
    'Enter the forest','Follow the smoke','Talk to Mara','I promise Mara to light the signal lantern','Ask Mara for rope');
  for(const raw of [
    'Cloak, rations and bowl… I’m drawing a blank. What task did I accept?',
    'My sketch, my cord and the clay bowl. I have forgotten something else. Which job did I volunteer for?',
    'Star map, rope... something else slipped my mind. What did I promise Mara?',
    'A coil, a bowl and a drawing. There is one more thing we are forgetting. Which duty did we just volunteer for?',
    'Map, rope and bowl. What was my last assignment?'
  ]){
    assert.equal(recallPledge(s,raw)?.focusedDuty,true,raw);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,raw).messages[1].content).choices),['recall_signal'],raw);
    const result=resolveMeaning(s,raw,['recall_signal']);
    assert.ok(result,raw);
    assert.match(result.outcome,/promised Mara.*signal lantern.*still stands/);
    assert.deepEqual(result.steps,[]);
    assert.deepEqual(result.state.flags,s.flags);
    assert.deepEqual(result.state.memory,s.memory);
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.equal(resolveMeaning(s,raw,['request_rope']),null);
  }
  const both=play(s,'Return to forest','Go to the road','Go to the bridge','I promise Gorren to pay the toll');
  assert.equal(recallPledge(both,'Map, cord. Which errand did I just volunteer for?')?.id,'recall_toll');
  assert.equal(recallPledge(both,'Map, cord. What was my task?'),null);
  for(const raw of [
    'Rations and cloak. Which errand did she volunteer for?',
    'Map, cord... I’m forgetting something. What did the cook agree to?',
    'Map, rope and bowl. My mind has gone blank. What else is in my pack?',
    'Map, rope and bowl. What was the second thing?',
    'Map, rope and bowl? What job did I agree to?',
    'Take the bowl and the rope. Remind me what errand I accepted.',
    'Map, rope... What was my duty? Then hand her the map.',
    'Bowl and rope... Which task should I volunteer for?',
    'Map, rope... I’m forgetting something. Which errand did I accept if she paid me?'
  ])assert.equal(recallPledge(s,raw),null,raw);
});

test('a reference to one part of a list answers only the selected part',()=>{
  const s=play(camp,'Ask Mara for rope','I promise Mara to light the signal lantern');
  for(const q of [
    'Supplies, a drawing, an assignment. What was the final thing again?',
    'A chore and a coil. Could you refresh my memory about the former?',
    'The map plus the errand. What was that latter one?',
    'Something to do, a chart and some gear. Remind me of the first part.'
  ]){
    const answer=resolveMeaning(s,q,['recall_signal']);
    assert.ok(answer,q);
    assert.match(answer.outcome,/promised Mara.*signal lantern/);
    assert.deepEqual(answer.state.memory,s.memory);
    assert.deepEqual(answer.state.inventory,s.inventory);
    assert.deepEqual(answer.state.flags,s.flags);
    assert.equal(answer.state.scene,s.scene);
  }
  for(const q of ['An errand and some rope. What was the last thing?',
    'A job plus a map. What was the third item?',
    'A task and some directions. Explain the second one?',
    'What was my task? Give me more rope.','What job would I have if I accepted?',
    'Does she have another job for us?', 'What was her duty?', "What is the cook's job?",
    'What was my job at the chapel?', 'What was my assignment for Gorren?'])
    assert.equal(recallPledge(s,q),null,q);
});

test('most recent duty uses the chronological ledger, not the menu order',()=>{
  const both=play(assigned,'Return to forest','Go to the road','Go to the bridge','I promise Gorren to pay the toll');
  assert.equal(recallPledge(both,'What was my assignment again?'),null);
  assert.equal(recallPledge(both,'Which was the latest job I accepted?').id,'recall_toll');
  assert.equal(recallPledge(both,'What was my last task for the cook?').id,'recall_signal');
  assert.equal(recallPledge(both,'What task was I doing for both the hunter and the ogre?'),null);
  const completed=play(both,'Pay the toll');
  assert.match(recallPledge(completed,'Did I finish my most recent task?').answer,/Gorren.*kept your word/);
  const other=play(assigned,'I promise Mara to bring her a basket of peaches.');
  assert.equal(recallPledge(other,'What was my latest errand?'),null);
  assert.equal(recallPledge(camp,'What job did I accept?'),null);
});

test('a witnessed transfer dates a remembered duty without repeating the gift',()=>{
  const s=loadGame(JSON.stringify({...assigned,history:[]}));
  for(const raw of [
    'Many thanks for the coil, hunter. Remind us which job we accepted before you handed us this?',
    'Cheers for the climbing line! Which duty did I take on prior to that loan?',
    'After I received the star chart, what did I swear to the cook?',
    'Before she gave us the rope, what did we promise?',
    'What was my duty before I received the rope?',
    'Thanks, Mara, for the map. What task did I sign up for after you gave me it?',
    'Which errand did we accept after receiving the charcoal map from Mara?',
    'What did I pledge before you lent me this?'
  ]){
    assert.equal(recallPledge(s,raw)?.dated,true,raw);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,raw).messages[1].content).choices),['recall_signal'],raw);
    const result=resolveMeaning(s,raw,['recall_signal']);
    assert.ok(result,raw);
    assert.match(result.outcome,/promised Mara.*signal lantern.*still stands/);
    assert.deepEqual(result.steps,[]);
    assert.deepEqual(result.state.memory,s.memory);
    assert.deepEqual(result.state.flags,s.flags);
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.equal(resolveMeaning(s,raw,['request_rope']),null);
  }
});

test('a date selects the right commitment and its status independently of the donor',()=>{
  const both=play(assigned,'Return to forest','Go to the road','Go to the bridge','I promise Gorren to pay the toll');
  assert.equal(recallPledge(both,'Which errand did I sign up for before I borrowed the rope?')?.id,'recall_signal');
  assert.equal(recallPledge(both,'After borrowing the line from Mara, what job did I take on?')?.id,'recall_toll');
  assert.equal(recallPledge(both,'What did I promise the hunter after I borrowed the rope?'),null);
  assert.equal(recallPledge(both,'What did I promise before Gorren gave me the rope?'),null);
  assert.equal(recallPledge(both,'What did I promise after the hunter handed me the map?'),null);
  const renewed=play(assigned,'Withdraw my promise to Mara','I promise Mara I will light the signal lantern.');
  assert.match(recallPledge(renewed,'What did I promise her before she gave me the coil?').answer,/broken/);
  assert.match(recallPledge(renewed,'What did I promise her after she gave me the coil?').answer,/still stands/);
});

test('a date requires distinct witnessed turns, a supported acquisition and the player’s own duty',()=>{
  const question='What did I promise Mara before she handed me the rope?';
  const claim=play(camp,'I promise Mara to light the signal lantern','I tell Mara that she lent me rope.');
  const reversed=play(camp,'Ask Mara for rope','I promise Mara to light the signal lantern');
  const together=resolveMeaning(camp,'I swear to light the lantern. Can I borrow your rope?',['pledge_signal','request_rope']).state;
  const unverified=structuredClone(assigned);
  unverified.memory.events.at(-1).changes=unverified.memory.events.at(-1).changes.filter(c=>c.field!=='inventory');
  for(const s of [claim,reversed,together,unverified])assert.equal(recallPledge(s,question),null);
  assert.equal(recallPledge(together,'What did I promise after she handed me the rope?'),null);
  for(const raw of [
    'What did I promise after she handed me the rope?',
    'Remind me what errand I accepted before I received the chart?',
    'What did I promise before she lent him the rope?',
    'Which duty did the cook accept before I borrowed the line?',
    'Which task did you sign up for before you lent me the rope?',
    'What did you promise about my job before you handed me the coil?',
    'Cheers for the lantern. What did I promise Mara before she lent me this?',
    'What did I promise before she gave me a branch?',
    'What did I promise before you lend me another rope?',
    'Thanks for the map. What did I promise before you lent me the rope?',
    'Which job did I accept before I got rope from the ogre?',
    'What did I promise before I got the rope? Then go to the tower.'
  ])assert.equal(recallPledge(assigned,raw),null,raw);
});

test('a directly spoken assurance keeps its quote and binding tag across a save',()=>{
  const before=play(camp,'Ask Mara for rope');
  for(const text of [
    "‘Thank you for your help. Rely on me to light the tower’s lamp.’",
    "'I'll ignite the beacon.' I intend this as my vow.",
    "‘Mara, I’ll send the signal from Starwatch.’ I give you my word.",
    "The tower lantern will glow. I mean it as our promise.",
    "'Mara, I swear I'll set the lantern alight.'"
  ]){
    const result=resolveMeaning(before,text,['pledge_signal']);
    assert.ok(result,text);
    const after=loadGame(JSON.stringify(result.state));
    assert.deepEqual(after.inventory,before.inventory);
    assert.deepEqual(after.flags,before.flags);
    assert.equal(after.scene,before.scene);
    const speech=after.memory.events.at(-1).speech;
    assert.equal(speech.length,1);
    assert.equal(speech[0].text,text);
    assert.equal(text.slice(speech[0].start,speech[0].end),text);
    assert.equal(after.memory.commitments.at(-1).text,text);
    assert.ok(pledged(after,'signal'));
    const lit=play(after,'Return to forest','Go to tower','Light the lantern');
    assert.ok(pledged(lit,'signal','fulfilled'));
  }
});

test('reports, predictions, changes of speaker and multiple turns cannot masquerade as direct pledges',()=>{
  for(const raw of [
    "I repeat 'You can trust me to set the beacon ablaze.'",
    "She says ‘I promise to light the lantern.’", "'I will light the lantern.' Mara said.",
    "Mara wrote 'I promise I’ll send the signal.'", "'The beacon will shine.'",
    "‘I will light the lantern.’ I am thinking about making a pledge.",
    "‘I'll light the beacon if you let me in.’ I promise.",
    "'I vow to light the lantern.' Take the rope.",
    "'I promise to light the lantern.' 'I need rope.'",
    "‘I promise to light the lantern.'", "'I promise to light the lantern.",
    "‘Thank you. Gorren, I promise to light the lamp.’", "I’ll ignite the lantern. She swears it.",
    "'You can rely on me to light the torch in the vault.'"
  ])assert.equal(localPledge(camp,raw),null,raw);
});

test('a future duty is context when the player asks about a different subject',()=>{
  const before=structuredClone(assigned);
  for(const raw of [
    'I have an errand on hold. Which landmarks were on that paper?',
    'I gave her my word earlier. Where did she point me?',
    'The tower task comes later, but what did she draw?',
    'I made a promise. How much money do I have?',
    'What did she give me before I tackle that job?',
    'What did she give me after I promised?',
    'Which trail leads uphill? My promise is for later.',
    'How do I find her camp? I still have a job there.',
    'Remind me where we met. I have an obligation to her.'
  ])assert.equal(recallPledge(assigned,raw),null,raw);
  assert.deepEqual(assigned,before);
  for(const raw of [
    'I gave the hunter my word. What was it again?',
    'I have an errand. Have I completed it?',
    'What task did I agree to before I leave this camp?',
    'The trip can wait. Remind me what I promised her.'
  ])assert.equal(recallPledge(assigned,raw)?.id,'recall_signal',raw);
});

test('direct assurances can emphasize a commitment and place the result before or after its location',()=>{
  for(const raw of [
    '“Mara, I swear to get the light at the tower blazing.” I mean every word.',
    '"We’ll set the tower light alight." We pledge it.',
    "I promise to set Starwatch's light ablaze. I really mean it!",
    "'On my honour, I'll get the light shining at the tower.' I’m serious.",
    '“I give you my word the light at the tower will glow.”'
  ]){
    const turn=resolveMeaning(camp,raw,['pledge_signal']);
    assert.ok(turn,raw);
    const saved=loadGame(JSON.stringify(turn.state));
    const note=saved.memory.commitments.at(-1);
    assert.equal(note.text,raw);
    assert.deepEqual(note.audience,['mara']);
    assert.equal(objective(note),'signal');
    assert.deepEqual(saved.flags,camp.flags);
    assert.deepEqual(saved.inventory,camp.inventory);
    assert.ok(pledged(saved,'signal'));
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
});

test('emphasis alone cannot make a pledge or identify an unrelated light',()=>{
  for(const raw of [
    '“The tower will shine.” I mean every word.',
    '"I’ll light the beacon." I’m serious.',
    "I will set the lamp alight. We really mean it.",
    "'I promise to get the burning lantern.'",
    "I swear to get the light going.",
    "I promise to get the light in the vault glowing.",
    "I promise to set the tower ablaze.",
    "I promise to set a light in camp.",
    '“I pledge to light the lamp.” She means it.',
    '“I swear to light the lantern." I mean it.',
    '“I swear to light the beacon.” “I really mean it.”',
    'She tells me “I swear to light the lantern.”',
    '“I promise to light the signal if you agree.” I’m serious.'
  ])assert.equal(localPledge(camp,raw),null,raw);
});

test('a player can announce a commitment to a beneficiary after acknowledging earlier help',()=>{
  for(const raw of [
    'The hunter helped us out, so we’ll give our word to her that the beacon on the ridge will shine.',
    'We owe Mara one. I give her my word I shall ignite the hilltop beacon.',
    'Mara has been kind to me. I’ll promise her to get the beacon on the hilltop burning.',
    'In return for her help, I will tell her she can trust me to light the signal.',
    'I owe the hunter a favour. I give her my word I’ll get the beacon lit on the summit.',
    'I will give the cook my word to kindle the signal lamp.'
  ]){
    const promise=localPledge(camp,raw);
    assert.equal(promise?.speech.text,raw,raw);
    assert.equal(promise.prefix,'');
    const result=resolveMeaning(camp,raw,['pledge_signal']);
    assert.ok(result,raw);
    const saved=loadGame(JSON.stringify(result.state));
    assert.equal(saved.memory.commitments.at(-1).text,raw);
    assert.deepEqual(saved.flags,camp.flags);
    assert.deepEqual(saved.inventory,camp.inventory);
    assert.ok(pledged(saved,'signal'));
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
});

test('an aside does not authorize reported, prospective or ambiguous pledges',()=>{
  for(const raw of [
    'She helped us. She says I promised to light the beacon.',
    'I owe Mara one. I will get the signal burning.',
    'The hunter helped us. I will give her my word later that I will light the beacon.',
    'She has been kind to us. I might promise her to ignite the signal.',
    'I owe the cook a favour. I will promise Gorren to light the beacon.',
    'I will tell her I said I would light the lantern.',
    'I will give her my word that I will get the light on the hill burning.',
    'I will give her my word that I will get the beacon at the bridge going.',
    'I will give her my word to carry the beacon up to the summit.',
    'I’ll give her my word to light the signal if she agrees.',
    '“I will promise her to light the beacon.”',
    'She helped us. Go to the tower. I will give her my word to light the lantern.'
  ])assert.equal(localPledge(camp,raw),null,raw);
});

test('a reminder about the player’s part in an agreement can follow a possession statement',()=>{
  const before=structuredClone(assigned);
  for(const raw of [
    'I already have her chart. What was our part of the agreement?',
    'She gave me the map, but what was I to do in return?',
    'We’ve got the rope and we owe the hunter one. What exactly was it?',
    'We have the gear. What task did we agree to?',
    'Well, I received the star map and I owe the cook a favour. Remind me of my half of the deal.',
    'What do I have to do for her in exchange?'
  ]){
    assert.equal(recallPledge(camp,raw),null);
    const answer=resolveMeaning(assigned,raw,['recall_signal']);
    assert.ok(answer,raw);
    assert.match(answer.outcome,/promised Mara.*signal lantern.*still stands/);
    assert.deepEqual(answer.state.memory,assigned.memory);
    assert.deepEqual(answer.state.flags,assigned.flags);
    assert.deepEqual(answer.state.inventory,assigned.inventory);
  }
  assert.deepEqual(assigned,before);
  const complete=play(assigned,'Return to forest','Go to tower','Light the lantern');
  assert.match(recallPledge(complete,'Have I kept my side of our arrangement?').answer,/kept your word/);
});

test('an implied exchange does not infer payment, supply, another party’s task or an unsupported obligation',()=>{
  for(const raw of [
    'I received the chart. What was her side of the agreement?',
    'We got the map. What did we mark on it?',
    'We owe her one. Which paths does the map show?',
    'I still owe the hunter one.',
    'Do I owe her one coin?',
    'What is my share of the deal if I give her the bowl?',
    'How much does my half of this deal cost?',
    'I have the map. Take the branch. What was my side of our pact?',
    'Get the rope and remind me of my part of that bargain.',
    'I got the chart. What is my side of the deal? Then walk home.'
  ])assert.equal(recallPledge(assigned,raw),null,raw);
  const both=play(assigned,'Return to forest','Go to the road','Go to the bridge','I promise Gorren to pay the toll');
  assert.equal(recallPledge(both,'I have her chart. What was our part of the pact?'),null);
  assert.equal(recallPledge(both,'I have the map. What was my end of the deal with Gorren?')?.id,'recall_toll');
  const unknown=play(assigned,'I promise Mara to bring her a basket of peaches.');
  assert.equal(recallPledge(unknown,'What was my half of that arrangement with her?'),null);
});

test('a promised visible change can be described from the point of view of the witness',()=>{
  for(const raw of [
    "I swear you’ll see the beacon shining at the tower.",
    "‘Mara, you will watch the signal lamp glow.’ I pledge it.",
    "On our honour, the hunter shall see Starwatch light up.",
    "You have my word. I will make sure she sees the tower light blazing.",
    "I pledge that she’ll be able to see the lamp at Starwatch lit.",
    "Tell her she has my word she'll see the signal flash."
  ]){
    const result=resolveMeaning(camp,raw,['pledge_signal']);
    assert.ok(result,raw);
    const saved=loadGame(JSON.stringify(result.state));
    assert.deepEqual(saved.memory.commitments.at(-1).audience,['mara']);
    assert.equal(saved.memory.commitments.at(-1).text,raw);
    assert.equal(saved.scene,camp.scene);
    assert.deepEqual(saved.flags,camp.flags);
    assert.ok(pledged(saved,'signal'));
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
  for(const raw of [
    'The cook will see the beacon shine.',
    "I was told she'd see the signal lamp alight.",
    "I promise you she has seen that beacon burning.",
    "I swear the hunter sees the signal glow.",
    "I swear I'll see the lantern glow.",
    "I promise she will see the lamp.",
    "She says you have my word you will see Starwatch light up.",
    "I swear he will see the signal burn.",
    "I promise she'll see the tower blazing.",
    "I promise she'll see the beacon go dark.",
    "I swear she'll see the signal shine if I go there."
  ])assert.equal(localPledge(camp,raw),null,raw);
});

test('a past supplier identifies the listener only through a recorded transfer',()=>{
  const both=play(assigned,'Return to forest','Go to the road','Go to the bridge','I promise Gorren to pay the toll');
  assert.equal(recallPledge(both,'What did I promise to the woman who handed me the map?')?.id,'recall_signal');
  for(const raw of [
    'What service do we owe whoever lent us that coil of rope?',
    'Which task did I agree to for the one I borrowed the cord from?',
    'What was my half of the agreement with the person from whom I received the star chart?',
    'Remind me what favour we still owe the person who gave us the line.'
  ]){
    const answer=resolveMeaning(both,raw,['recall_signal']);
    assert.ok(answer,raw);
    assert.match(answer.outcome,/promised Mara.*signal lantern.*still stands/);
    assert.deepEqual(answer.state.flags,both.flags);
    assert.deepEqual(answer.state.memory,both.memory);
    assert.deepEqual(answer.state.inventory,both.inventory);
    assert.equal(answer.state.scene,both.scene);
    assert.equal(resolveMeaning(both,raw,['recall_toll']),null);
  }
  const unknown=play(camp,'I promise Mara to light the signal lantern');
  const onlyClaim=play(unknown,'I tell Mara that she gave me some rope');
  const q='What did I promise the person who gave me the rope?';
  assert.equal(recallPledge(unknown,q),null);
  assert.equal(recallPledge(onlyClaim,q),null);
  const noProof=structuredClone(assigned);
  noProof.memory.events=noProof.memory.events.filter(e=>!e.changes.some(c=>c.field==='flags.ropeGiven'));
  assert.equal(recallPledge(noProof,q),null);
  for(const raw of [
    'What did I promise the person who gave me the branch?',
    'What did I promise the ogre who gave me my chart?',
    'What did the person who gave me the rope promise me?',
    'What service do I owe the hunter who gave me a coin?',
    'What did I promise whoever gave me the rope? Now go back.',
    'Which task did I agree to for the woman who gave me a map and the ogre?'
  ])assert.equal(recallPledge(both,raw),null,raw);
  const mixed='Did I promise her coins or a favour? Pay the toll.';
  for(const choice of ['recall_signal','recall_toll','pay_here'])
    assert.equal(resolveMeaning(both,mixed,[choice]),null,choice);
});

test('a formal opening or closing can bind the player to bring about an ongoing result',()=>{
  for(const raw of [
    'This is our pledge, Mara. We’ll personally ensure the beacon is flashing.',
    "I'll take full responsibility for making sure the signal lamp glows. Here is my oath.",
    "‘We shall see to it ourselves that the tower is shining.’ You’ve got our word on this.",
    'I accept responsibility for ensuring that the beacon gets lit.',
    'Mara, here is my sworn promise: I will see that the tower is giving a signal.',
    'I solemnly swear I myself will make certain the signal lantern is burning.',
    'You have our pledge, hunter. The tower shall be flashing a signal. We give you our word.'
  ]){
    const result=resolveMeaning(camp,raw,['pledge_signal']);
    assert.ok(result,raw);
    const saved=loadGame(JSON.stringify(result.state));
    assert.equal(saved.memory.commitments.at(-1).text,raw);
    assert.equal(saved.memory.commitments.length,1);
    assert.deepEqual(saved.flags,camp.flags);
    assert.deepEqual(saved.inventory,camp.inventory);
    assert.ok(pledged(saved,'signal'));
    const done=play(saved,'Return to forest','Go to tower','Light the lantern');
    assert.ok(pledged(done,'signal','fulfilled'));
  }
});

test('asserting a current fact or accepting blame for the past cannot create a new task',()=>{
  for(const raw of [
    'I swear the tower is flashing a signal.',
    'My oath: the beacon was glowing.',
    'I take responsibility for ensuring the lantern was lit.',
    'She accepts responsibility for making sure the lamp shines.',
    'I assume responsibility for making sure the whole tower is on fire.',
    'I accept responsibility for ensuring the lamp stays dark.',
    'I will personally make certain the lamp is shining.',
    'Here is her promise. I will light the beacon.',
    'This is my pledge to Gorren. I will make sure the lamp shines.',
    'We heard her say we will personally make sure the tower glows. You have our word.',
    'I could personally ensure that Starwatch shines. You have my oath.',
    "I'll ensure the tower is glowing if you feed me. You have my word on it.",
    'Mara, I swear to ensure the tower shines. Then take the map.'
  ])assert.equal(localPledge(camp,raw),null,raw);
});

test('a follow-up about the map uses the promised destination and the verified gift',()=>{
  const both=play(assigned,'Return to forest','Go to the road','Go to the bridge','I promise Gorren to pay the toll');
  const before=structuredClone(both);
  for(const raw of [
    'What did I promise the hunter, and is the destination marked on my star chart?',
    'Which favour did I take on at the campsite? Does that sketch indicate the location?',
    'Remind me of my pledge to Mara. Was the tower shown on her map?',
    'What was my task beside the kettle and does the charcoal map include where I need to go?'
  ]){
    const result=resolveMeaning(both,raw,['recall_signal']);
    assert.ok(result,raw);
    assert.match(result.outcome,/promised Mara.*signal lantern.*still stands.*charcoal map.*Starwatch Tower/);
    assert.equal(result.steps.length,0);
    assert.deepEqual(result.state.memory,both.memory);
    assert.deepEqual(result.state.inventory,both.inventory);
    assert.deepEqual(result.state.flags,both.flags);
    assert.equal(result.state.scene,both.scene);
    assert.equal(resolveMeaning(both,raw,['recall_toll']),null);
  }
  assert.deepEqual(both,before);
  const lit=play(assigned,'Return to forest','Go to tower','Light the lantern');
  const answer=recallPledge(lit,'Did I keep my word to the cook? Is that place on the chart?');
  assert.match(answer.answer,/kept your word.*map.*Starwatch Tower/);
  const rope=resolveMeaning(assigned,'Remind me of my side of the deal. Do I still have the coil of rope?',['recall_signal']);
  assert.match(rope.outcome,/still stands.*hemp rope.*still carry/);
});

test('a review of my obligation can include a read-only check of a specific gift',()=>{
  const s=play(camp,'Ask Mara for rope','I promise Mara I will light the signal at the tower.');
  for(const [raw,item] of [
    ["Run me through my end of things with the hunter again, and check I've still got that coil she gave me.",'hemp rope'],
    ["Walk us through our part of the bargain with Mara. Confirm we're still carrying the hemp rope.",'hemp rope'],
    ['What was our part with the hunter? Do we still carry the coil she lent us?','hemp rope'],
    ['Take me through what I promised the cook and make sure I still have my map.','charcoal star map'],
    ['Remind me of my end of the deal with Mara, and verify that I still have the chart she gave me.','charcoal star map']
  ]){
    assert.ok(mayInterpret(s,raw,applyAction(s,raw)),raw);
    const menu=JSON.parse(meaningTask(s,raw).messages[1].content).choices;
    assert.deepEqual(Object.keys(menu),['recall_signal'],raw);
    assert.ok(menu.recall_signal.includes(item),raw);
    const result=resolveMeaning(s,raw,['recall_signal']);
    assert.match(result.outcome,/promised Mara.*signal lantern.*still stands/);
    assert.ok(result.outcome.endsWith('Mara gave you a '+item+'. You still carry it.'),raw);
    assert.equal(result.outcome.split('Mara gave you').length,2);
    assert.deepEqual(result.steps,[]);
    assert.deepEqual(result.state.memory,s.memory);
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.deepEqual(result.state.flags,s.flags);
    assert.equal(result.state.scene,s.scene);
    assert.equal(resolveMeaning(s,raw,['request_rope']),null);
  }
});

test('a review cannot substitute for a new act, another speaker or an unverified possession',()=>{
  const check='Walk me through my side of things with Mara and confirm I still have the rope.';
  const noGift=play(camp,'I promise Mara to light the signal lantern');
  const noProof=structuredClone(assigned);
  noProof.memory.events=noProof.memory.events.filter(e=>!e.changes.some(c=>c.field==='flags.ropeGiven'));
  const missing=structuredClone(assigned);
  missing.inventory=missing.inventory.filter(item=>item!=='Hemp rope');
  for(const state of [camp,noGift,noProof,missing])assert.equal(recallPledge(state,check),null);
  for(const raw of [
    'Walk me through her side of things with Mara and confirm I still have the rope.',
    'Remind me of my duty to the hunter. Confirm she has my coil.',
    'Run me through my end with the cook and check the knot in the rope.',
    'Run me through my end with her and check I have the rope Gorren gave me.',
    'Walk me through my part of the deal with the hunter and ask for a second length of rope.',
    check+' Light the lantern.'
  ])assert.equal(recallPledge(assigned,raw),null,raw);
});

test('ambiguous references, unverified gifts and unrelated questions do not receive a combined answer',()=>{
  const both=play(assigned,'Return to forest','Go to the road','Go to the bridge','I promise Gorren to pay the toll');
  const raw='What did I promise her? Does my chart show that place?';
  const noProof=structuredClone(assigned);
  noProof.memory.events=noProof.memory.events.filter(e=>!e.changes.some(c=>c.field==='flags.hunterMap'));
  const absent=structuredClone(assigned);
  absent.inventory=absent.inventory.filter(item=>item!=='Charcoal star map');
  for(const state of [camp,noProof,absent])assert.equal(recallPledge(state,raw),null);
  assert.equal(recallPledge(both,'Which task did I accept? Is the site on that sketch?'),null);
  const noRope=play(camp,'I promise Mara to light the signal lantern');
  assert.equal(recallPledge(noRope,'What was my task? Do I still have the rope?'),null);
  for(const q of [
    'What was my task for the ogre? Is the destination on my chart?',
    'What did I promise Mara? Does the map show a shortcut?',
    'What did I promise her? Which way should I go?',
    'What did I promise her? Is the spot on the map? Then go there.',
    'Which favor did I accept at camp? Does the chart show the vault?',
    'My errand can wait. Is the location shown on the drawing?',
    'I made a promise. Is the destination on my chart?'
  ])assert.equal(recallPledge(both,q),null,q);
});

test('a direct assurance may be framed by a present address and a personal appeal',()=>{
  for(const raw of [
    'I say to Mara, “On my honour as a ranger, I vow to kindle the beacon.”',
    'To the hunter: “Dear Mara, hand on heart, I’ll light the lantern. I swear.”',
    '“Hunter, on my word, I promise to light the tower lamp.”',
    'A traveller’s honour, hunter. ‘I promise to light the beacon.’',
    "Mara, 'I will light the signal. You have my word.'",
    "‘Wayfarer’s honour, dear hunter. I vow to set the tower’s lamp alight.’",
    "Dear Mara, you have my word: ‘I will send the signal.’",
    'Mark my words, good hunter. I pledge to make Starwatch shine.'
  ]){
    const menu=meaningTask(camp,raw);
    assert.ok(menu,raw);
    assert.deepEqual(Object.keys(JSON.parse(menu.messages[1].content).choices),['pledge_signal'],raw);
    const result=resolveMeaning(camp,raw,['pledge_signal']);
    assert.ok(result,raw);
    const saved=loadGame(JSON.stringify(result.state));
    assert.equal(saved.memory.commitments.length,1);
    assert.equal(saved.memory.commitments[0].text,raw);
    const note=saved.memory.events.at(-1).speech[0];
    assert.deepEqual(note.audience,['mara']);
    assert.equal(raw.slice(note.start,note.end),raw);
    assert.deepEqual(saved.inventory,camp.inventory);
    assert.deepEqual(saved.flags,camp.flags);
    assert.equal(saved.scene,camp.scene);
    assert.ok(pledged(saved,'signal'));
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
});

test('decorations never confer an undertaking on a plan, quote attribution or report',()=>{
  for(const raw of [
    '“Wayfarer’s honour, dear hunter. I might set the lamp alight.”',
    '“Hand on heart, Mara. I saw the signal flash.”',
    'To Mara: “I will light the lantern.”',
    'Mara: “I swear I will light the beacon.”',
    'Mara: I swear I will light the beacon.',
    'I said to the hunter, “I promise to light the lamp.”',
    'She tells Mara, “Hand on heart, I swear to kindle the lantern.”',
    'I say to Gorren, “Mara, I pledge to light the beacon.”',
    'I speak to Mara: “Gorren, I swear to send the signal.”',
    'I promise Mara, “I will send the signal.” She said that yesterday.',
    'Dear hunter, “I promise to light the lantern.” Give me rope.',
    'Mark my words, hunter. The tower will shine.',
    'I say to the hunter, “I vow to light the lamp if the rain stops.”'
  ])assert.equal(localPledge(camp,raw),null,raw);
});

test('a pledge may follow an acknowledgement of help and identify the player as the agent of the result',()=>{
  const prior=play(camp,'Ask Mara for rope');
  for(const raw of [
    'My hostess has supplied us generously. To thank her, we shall promise her to set the tower lamp alight.',
    'Mara has set me up well. In thanks I’ll give my host my word that the beacon will shine through my own efforts.',
    'The cook outfitted me. In return I promise to light the signal with my own hands.',
    'You’ve seen to our needs. We swear to Mara that the signal will be lit by our own hands.'
  ]){
    const choices=JSON.parse(meaningTask(prior,raw).messages[1].content).choices;
    assert.deepEqual(Object.keys(choices),['pledge_signal'],raw);
    const result=resolveMeaning(prior,raw,['pledge_signal']);
    assert.ok(result,raw);
    assert.equal(result.steps.length,0);
    const saved=loadGame(JSON.stringify(result.state));
    assert.deepEqual(saved.flags,prior.flags);
    assert.deepEqual(saved.inventory,prior.inventory);
    assert.equal(saved.scene,prior.scene);
    assert.equal(saved.memory.commitments.length,1);
    const note=saved.memory.commitments[0];
    assert.equal(note.text,raw);
    assert.deepEqual(note.audience,['mara']);
    assert.ok(pledged(saved,'signal'));
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
  for(const raw of [
    'If my hostess supplies me, I’ll promise her I’ll light the beacon.',
    'She outfitted us well. In thanks the lamp will burn through our efforts.',
    'My host has told me to promise I will send the signal.',
    'She has equipped me. In return I told her I will kindle the beacon.',
    'To repay her I’ll promise her the beacon will glow by his hand.',
    'In return for more supplies I promise to light the signal.',
    'She has equipped me. In return I swear to the guard the tower light will shine.'
  ])assert.equal(localPledge(prior,raw),null,raw);
});

test('completed supply remarks and an indirect listener leave the actual reminder read-only',()=>{
  const both=play(assigned,'Return to forest','Go to the road','Go to the bridge','I promise Gorren to pay the toll');
  for(const raw of [
    'The map is stowed. Anyway, what did we tell our hostess we would do?',
    'With the gear all packed, what task did I undertake for my host?',
    'Coil accounted for. Which duty did I agree to with my benefactor?',
    'The chart and gear are in my pack. What did I tell the camp cook I’d do?'
  ]){
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(both,raw).messages[1].content).choices),['recall_signal'],raw);
    const result=resolveMeaning(both,raw,['recall_signal']);
    assert.ok(result,raw);
    assert.match(result.outcome,/promised Mara.*signal lantern.*still stands/);
    assert.deepEqual(result.state.inventory,both.inventory);
    assert.deepEqual(result.state.memory,both.memory);
    assert.deepEqual(result.state.flags,both.flags);
    assert.equal(result.steps.length,0);
    assert.equal(resolveMeaning(both,raw,['recall_toll']),null);
  }
  for(const raw of [
    'The rope is ready. What did my host tell me she would do?',
    'Supplies all packed. What did I tell the mapmaker I’d bought?',
    'Is the gear packed? What task did I agree to with my host?',
    'Get my rope. What did I tell my hostess I would do?',
    'Map put away. What did I promise the hunter and the guard?',
    'The gear is ready. Did I promise the cook? Then go to the tower.'
  ])assert.equal(recallPledge(both,raw),null,raw);
  const mixed='Did I promise her coins or a favour? Pay the toll.';
  for(const choice of ['recall_signal','recall_toll','pay_here'])
    assert.equal(resolveMeaning(both,mixed,[choice]),null,choice);
});

test('an assurance can focus on the player responsible for a future result',()=>{
  for(const raw of [
    "Tell her she has my word. I'm the one who'll get Starwatch lit.",
    "I promise Mara that I will be the one to kindle the signal lantern.",
    "We’re the ones who will get the tower shining, you have our word.",
    "Let the cook know she has our word. We are the ones that'll send the signal."
  ]){
    assert.ok(mayInterpret(camp,raw,applyAction(camp,raw)),raw);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(camp,raw).messages[1].content).choices),['pledge_signal'],raw);
    const r=resolveMeaning(camp,raw,['pledge_signal']);
    assert.ok(r,raw);
    const state=loadGame(JSON.stringify(r.state));
    assert.deepEqual(r.steps,[]);
    assert.deepEqual(state.flags,camp.flags);
    assert.deepEqual(state.inventory,camp.inventory);
    assert.equal(state.memory.commitments.length,1);
    const [note]=state.memory.commitments;
    assert.equal(note.text,raw);
    assert.deepEqual(note.audience,['mara']);
    assert.equal(objective(note),'signal');
    assert.ok(pledged(state,'signal'));
    assert.ok(pledged(play(state,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
  for(const raw of [
    "I told her she has my word. I'm the one who'll get the beacon lit.",
    "Tell her he has my word. He's the one who'll get the beacon lit.",
    "Tell Mara she's the one who'll light the lantern.",
    "I promise I'm the one who lit the lamp.",
    "We are the ones who'll send the signal.",
    "You have my word. I'll be the one to get the tower burning.",
    "I swear I'm the one who'll get Starwatch lit if she lends me rope.",
    "I promise I am the one who will light the signal and pay Gorren."
  ])assert.equal(localPledge(camp,raw),null,raw);
});

test('informal reminders resolve the player’s undertaking to its beneficiary',()=>{
  const s=play(camp,'I promise Mara I will light the signal at the tower.');
  for(const raw of [
    "Got a head like a sieve. What have I just talked myself into doing for her?",
    'What did I sign myself up to do for the hunter again?',
    'Remind me, what have we gotten ourselves into with Mara?',
    'What exactly did we commit ourselves to doing for the cook?'
  ]){
    assert.ok(mayInterpret(s,raw,applyAction(s,raw)),raw);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,raw).messages[1].content).choices),['recall_signal'],raw);
    const r=resolveMeaning(s,raw,['recall_signal']);
    assert.ok(r,raw);
    assert.match(r.outcome,/promised Mara.*signal lantern.*still stands/);
    assert.deepEqual(r.steps,[]);
    assert.deepEqual(r.state.flags,s.flags);
    assert.deepEqual(r.state.memory,s.memory);
    assert.deepEqual(r.state.inventory,s.inventory);
    assert.equal(recallPledge(camp,raw),null);
  }
  for(const raw of [
    'What did the hunter talk herself into doing for me?',
    'What would I get myself into with Mara?',
    'What did I talk myself into doing for the ogre?',
    'What did I get myself into with the tower?',
    'What did I talk myself into doing for her? Then get the rope.',
    'What have we talked ourselves into doing for Mara? Go to the forest.',
    'I tell Mara I signed myself up for another shift.'
  ])assert.equal(recallPledge(s,raw),null,raw);
});

test('gratitude addressed around a past gift leaves only the explicit undertaking',()=>{
  const prior=play(camp,'Ask Mara for rope');
  for(const raw of [
    "Much obliged for the rope, Mara. In return I swear I'll kindle Starwatch's beacon.",
    'Thank you, Mara, for the charcoal star map. By way of thanks I promise to ignite the lamp.',
    'Mara, we’re grateful for your help. To return the favour, we’ll give you our word to send the signal.',
    '“Many thanks for that coil of rope, hunter! As thanks, you have my word the beacon will shine.”',
    'I appreciate the chart, cook. I vow to light the lantern.',
    'Thank you Mara. I promise to light the beacon.'
  ]){
    assert.ok(mayInterpret(prior,raw,applyAction(prior,raw)),raw);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(prior,raw).messages[1].content).choices),['pledge_signal'],raw);
    const r=resolveMeaning(prior,raw,['pledge_signal']);
    assert.ok(r,raw);
    assert.deepEqual(r.steps,[]);
    const saved=loadGame(JSON.stringify(r.state));
    assert.equal(saved.scene,prior.scene);
    assert.deepEqual(saved.flags,prior.flags);
    assert.deepEqual(saved.inventory,prior.inventory);
    assert.equal(saved.memory.commitments.length,1);
    const [note]=saved.memory.commitments;
    assert.equal(note.text,raw);
    assert.deepEqual(note.audience,['mara']);
    assert.ok(pledged(saved,'signal'));
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
  for(const raw of [
    'Much obliged for the rope, Gorren. In return I swear to light the beacon.',
    'Thanks, Mara. In return I promise the guard I will light the lamp.',
    'Mara: Thank you for your help. In return I swear to light the beacon.',
    'Thank you, hunter. To return the favor she promises to light the beacon.',
    'Grateful for the map, Mara. In return I said I would light the lamp.',
    'Much obliged for the rope, Mara. In return I will light the lantern.',
    'Thank you, Mara. In return for more rope I promise to light the beacon.',
    'Many thanks. I promise to light the lantern if you grant me a favor.',
    'Mara, thanks for the chart. Hand me the rope. I swear to light the lamp.',
    'I appreciate the chart. I vow to light the signal and pay Gorren.',
    '“Thanks for the map, Mara. I will give you my word to light the signal.”'
  ]){
    assert.equal(localPledge(prior,raw),null,raw);
    assert.equal(resolveMeaning(prior,raw,['pledge_signal']),null,raw);
  }
});

test('a transition introducing direct speech keeps the player and recipient in scope',()=>{
  const speech='to Mara, ‘Count on me to kindle Starwatch’s signal. That’s a promise.’';
  for(const raw of [
    speech,'Then, '+speech,
    'Then I say to Mara, "I swear to light the lamp."',
    'To the hunter I say, “I swear to light the signal.”',
    "I then tell her, 'We will ignite the beacon. I give you my word.'",
    'And then, to the cook, we declare: “We will send the signal. That is our vow.”'
  ]){
    const option=localPledge(camp,raw);
    assert.equal(option?.speech.text,raw,raw);
    assert.equal(option.prefix,'');
    assert.ok(mayInterpret(camp,raw,applyAction(camp,raw)),raw);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(camp,raw).messages[1].content).choices),['pledge_signal'],raw);
    const r=resolveMeaning(camp,raw,['pledge_signal']);
    assert.ok(r,raw);
    const saved=loadGame(JSON.stringify(r.state));
    assert.deepEqual(saved.flags,camp.flags);
    assert.deepEqual(saved.inventory,camp.inventory);
    assert.equal(saved.memory.commitments.length,1);
    assert.equal(saved.memory.commitments[0].text,raw);
    assert.deepEqual(saved.memory.commitments[0].audience,['mara']);
    assert.ok(pledged(saved,'signal'));
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
  for(const raw of [
    'Then, to the hunter, she says: “I promise to light the signal.”',
    'Then I said to Mara, “I swear to light the lamp.”',
    'Then, to him, “I shall send the signal. That is my vow.”',
    'Then, Mara: “I swear to light the lamp.”',
    'Then, to Mara, ‘I’ll light the signal.’',
    'Then, to Mara, ‘I swear to light the tower lamp if it rains.’',
    'Then I address the cook: “Gorren, you have my word I will light the beacon.”',
    'To her I say, “I promise to send the signal.” She added that herself.',
    'Then, to Mara, ‘I will light the signal. I swear.”',
    'If she agrees, then '+speech,
    'Hand me a rope. Then, '+speech,
    speech+' I take the map.'
  ])assert.equal(localPledge(camp,raw),null,raw);
});

test('a present pledge tag can identify a spoken oath without performing a camp activity',()=>{
  const s=play(camp,'Ask Mara for rope');
  for(const raw of [
    '‘Scout’s honor, Mara, I’ll personally fire up that signal lantern atop Starwatch.’ Just making a pledge over dinner.',
    '“I’ll give the signal at Starwatch.” I’m swearing an oath to her beside the fire.',
    'A traveler’s honour, hunter, we will kindle the beacon. We’re giving our word at camp.',
    '“I shall light the lantern.” Simply taking a solemn oath over supper.',
    '“Hand on heart, I’ll get the tower shining.” Giving the hunter my word of honour over a bowl of stew.'
  ]){
    assert.ok(mayInterpret(s,raw,applyAction(s,raw)),raw);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,raw).messages[1].content).choices),['pledge_signal'],raw);
    const result=resolveMeaning(s,raw,['pledge_signal']);
    assert.ok(result,raw);
    assert.deepEqual(result.steps,[]);
    const saved=loadGame(JSON.stringify(result.state));
    assert.deepEqual(saved.flags,s.flags);
    assert.deepEqual(saved.inventory,s.inventory);
    assert.equal(saved.scene,s.scene);
    assert.equal(saved.memory.commitments.length,1);
    const [note]=saved.memory.commitments;
    assert.equal(note.text,raw);
    assert.deepEqual(note.audience,['mara']);
    assert.ok(pledged(saved,'signal'));
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
  for(const raw of [
    '“I shall light the lantern.” She’s making a pledge over supper.',
    '“I shall light the lantern.” I was making a promise at camp.',
    '“I shall light the lantern.” Just considering making a promise.',
    '“I shall light the lantern.” I’m not giving my word.',
    '“I shall light the lantern.” Just making a pledge to the guard.',
    '“I shall light the lantern.” Giving her my word to Mara.',
    '“I might light the tower lantern.” I’m making a promise to her.',
    '“I’ll light the beacon if it rains.” Taking an oath over dinner.',
    '“I will light the lamp.” Making a promise and eating the stew.',
    '“I’ll ignite the beacon.” Just taking an oath at camp. Take the rope.',
    '“I’ll get the tower shining.” I’ll be giving my word later.'
  ]){
    assert.equal(localPledge(s,raw),null,raw);
    assert.equal(resolveMeaning(s,raw,['pledge_signal']),null,raw);
  }
});

test('passive assurances bind the promised result to the player without repeating a gift',()=>{
  const s=play(camp,'Ask Mara for rope');
  for(const raw of [
    "Grateful for the climbing line, I solemnly pledge to our camp cook that Starwatch's beacon shall be lit by yours truly.",
    'Thanks for the length of braided cord, Mara. I promise the lamp at Starwatch will be kindled by me personally.',
    'Tell the cook she has our word the tower signal shall be given by us.',
    'We give our host our word that the signal at the tower will be sent by us alone.',
    'I give my hostess my word I’ll ensure that the beacon gets fired up by me.',
    'Much obliged for that coil of climbing rope. You have my word Starwatch will be lit by yours truly.'
  ]){
    assert.ok(mayInterpret(s,raw,applyAction(s,raw)),raw);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,raw).messages[1].content).choices),['pledge_signal'],raw);
    const result=resolveMeaning(s,raw,['pledge_signal']);
    assert.ok(result,raw);
    assert.deepEqual(result.steps,[]);
    const saved=loadGame(JSON.stringify(result.state));
    assert.deepEqual(saved.flags,s.flags);
    assert.deepEqual(saved.inventory,s.inventory);
    assert.equal(saved.scene,s.scene);
    assert.equal(saved.memory.commitments.length,1);
    const [note]=saved.memory.commitments;
    assert.equal(note.text,raw);
    assert.deepEqual(note.audience,['mara']);
    assert.ok(pledged(saved,'signal'));
    const reminder='What did we promise the person who gave us the climbing line?';
    assert.equal(recallPledge(saved,reminder)?.id,'recall_signal');
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
  for(const raw of [
    'I promise the beacon will be lit by Mara.',
    'I swear the signal shall be given by the guard.',
    'Grateful for the climbing line, I swear to Gorren the lantern shall be lit by me.',
    'Grateful for the line, the hunter swears the lantern will be lit by me.',
    'Thanks for the climbing rope. The beacon shall be lit by yours truly.',
    'Tell the hunter I swore the signal would be sent by me.',
    'I promise the signal was sent by us.',
    'I swear the beacon is lit by me.',
    'I promise the lamp shall be sent by me.',
    'I give her my word Starwatch will be ignited by me.',
    'I swear the beacon will be lit by me if I get the rope.',
    'I promise the beacon will be lit by me and Mara.',
    'Thanks for the cord. I pledge the signal will be raised by us. Give me a map.'
  ]){
    assert.equal(localPledge(s,raw),null,raw);
    assert.equal(resolveMeaning(s,raw,['pledge_signal']),null,raw);
  }
});

test('voluntary assurances about a visible effect can acknowledge a past favor',()=>{
  const s=play(camp,'Ask Mara for rope');
  for(const raw of [
    'That coil was mighty kind of you, Mara. In return I pledge to get Starwatch shining. You can hold me to that.',
    'That star chart was very generous of you, hunter. I will have the tower flashing. Hold me to it.',
    'Mara, it was thoughtful of you to lend us the rope. We will get Starwatch to gleam. You may hold us to our word.',
    '“I’ll make the tower light up.” Feel free to hold me to that.',
    'You can hold me to this, Mara. I will get Starwatch sending a signal.',
    'Thanks for the chart. I promise to have Starwatch glowing.'
  ]){
    assert.ok(mayInterpret(s,raw,applyAction(s,raw)),raw);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,raw).messages[1].content).choices),['pledge_signal'],raw);
    const result=resolveMeaning(s,raw,['pledge_signal']);
    assert.ok(result,raw);
    assert.deepEqual(result.steps,[]);
    const saved=loadGame(JSON.stringify(result.state));
    assert.deepEqual(saved.flags,s.flags);
    assert.deepEqual(saved.inventory,s.inventory);
    assert.equal(saved.scene,s.scene);
    assert.equal(saved.memory.commitments.length,1);
    const [note]=saved.memory.commitments;
    assert.equal(note.text,raw);
    assert.deepEqual(note.audience,['mara']);
    assert.ok(pledged(saved,'signal'));
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
  // Gratitude is speech, not proof of the earlier acquisition.
  const raw='The rope was kind of you, Mara. I promise to get Starwatch shining.';
  const result=resolveMeaning(camp,raw,['pledge_signal']);
  assert.ok(result);
  assert.deepEqual(result.state.flags,camp.flags);
  assert.deepEqual(result.state.inventory,camp.inventory);
  assert.equal(recallPledge(result.state,'What did I promise the person who gave me the rope?'),null);
  for(const raw of [
    'That chart was kind of you. I will make the tower shine.',
    'That coil was kind of Gorren. In return I promise to get Starwatch shining.',
    'It would be nice of you to give me the rope. In return I swear to light the lamp.',
    'I’ll make the tower shine. You can hold her to that.',
    'I will make the tower gleam. Do not hold me to that.',
    'I will make the tower gleam. Will you hold me to it?',
    'He will get Starwatch flashing. Hold me to it.',
    'I might get Starwatch flashing. Hold me to it.',
    'I will get Starwatch burning. Hold me to that.',
    'I will get the valley glowing. You may hold me to my word.',
    'I will see Starwatch from the road. Hold me to it.',
    'I’ll have the tower shining if you lend me rope. You can hold me to that.',
    'I will make the tower gleam. Hold me to it and lend me some rope.'
  ]){
    assert.equal(localPledge(s,raw),null,raw);
    assert.equal(resolveMeaning(s,raw,['pledge_signal']),null,raw);
  }
});

test('parallel assurances preserve one spoken source and leave the signal for later',()=>{
  const s=play(camp,'Ask Mara for rope');
  for(const [before,words,after] of [
    ['','Count on us for the signal duty, hunter.  We swear the tower light will shine.',' We’ll sit tight here for now.'],
    ['I’ll remain in place;  ','I give Mara my word Starwatch will shine. Rely on me for the beacon job.',''],
    ['','I pledge to send the signal, and I promise to light the tower lamp.',' I will stay right here.'],
    ['','“I swear to kindle the beacon. You have my word the tower will glow. I’ll sit tight here.”','']
  ]){
    const raw=before+words+after;
    const vow=localPledge(s,raw);
    assert.equal(vow?.speech.text,words,raw);
    assert.equal(vow.speech.start,before.length);
    assert.equal(vow.speech.end,before.length+words.length);
    assert.deepEqual(Object.keys(JSON.parse(meaningTask(s,raw).messages[1].content).choices),['pledge_signal']);
    const result=resolveMeaning(s,raw,['pledge_signal']);
    assert.ok(result,raw);
    assert.deepEqual(result.steps,[]);
    const saved=loadGame(JSON.stringify(result.state));
    assert.equal(saved.scene,s.scene);
    assert.deepEqual(saved.inventory,s.inventory);
    assert.deepEqual(saved.flags,s.flags);
    assert.equal(saved.gold,s.gold);
    assert.equal(saved.memory.commitments.length,1);
    const event=saved.memory.events.at(-1);
    assert.equal(event.action,raw);
    assert.equal(event.speech.length,1);
    assert.equal(event.speech[0].text,words);
    assert.equal(saved.memory.commitments[0].text,words);
    assert.ok(pledged(saved,'signal','open'));
    assert.ok(pledged(play(saved,'Return to forest','Go to tower','Light the lantern'),'signal','fulfilled'));
  }
});

test('repetition cannot erase a condition, extra duty, changed listener or requested action',()=>{
  for(const raw of [
    'Count on me for the beacon duty. I might light the lamp.',
    'Count on me for the signal duty. Rely on me for the beacon job.',
    'Count on me for the beacon duty, Gorren. I promise Mara to light the lantern.',
    'You can rely on me for the toll. I swear the tower will shine.',
    'I promise to light the beacon and I promise to pay the toll.',
    'I pledge to light the lantern. I swear to send the signal if she gives me rope.',
    'I pledge to light the lantern. She promises the beacon will shine.',
    'I swear the signal will be lit. Go to the tower. I promise to kindle the lantern.',
    'I promise to kindle the beacon. I give my word the tower will glow. I’ll sit tight and eat.'
  ]){
    assert.equal(localPledge(camp,raw),null,raw);
    assert.equal(objective({text:raw,audience:['mara']}),null,raw);
    assert.equal(resolveMeaning(camp,raw,['pledge_signal']),null,raw);
  }
});

test('payment and service are alternatives in a question about an existing duty',()=>{
  const both=play(assigned,'Return to forest','Go to the road','Go to the bridge','I promise Gorren to pay the toll');
  for(const [s,raw,id,answer] of [
    [assigned,'Did I pledge the cook money just now, or was it a favor? Leave my coins alone.','recall_signal',/A favour.*Mara.*signal lantern.*still stands/],
    [both,'Keep our gold untouched. Was our promise to Mara a service or payment?','recall_signal',/A favour.*Mara.*signal lantern.*still stands/],
    [both,'Do I owe the hunter a favor or money?','recall_signal',/A favour.*Mara.*signal lantern.*still stands/],
    [both,'Did I just promise to pay or to do a service?','recall_toll',/Payment.*Gorren.*three crowns.*still stands/],
    [both,'Have we promised him a favour or some coins?','recall_toll',/Payment.*Gorren.*three crowns.*still stands/],
    [play(assigned,'Return to forest','Go to tower','Light the lantern'),'Did I promise her cash or a service?','recall_signal',/A favour.*Mara.*kept your word/]
  ]){
    assert.equal(recallPledge(camp,raw),null);
    const menu=JSON.parse(meaningTask(s,raw).messages[1].content).choices;
    assert.deepEqual(Object.keys(menu),[id],raw);
    assert.match(menu[id],/whether.*money or a favour/);
    assert.doesNotMatch(menu[id],/signal|lantern|tower|toll|crowns|open|fulfilled/i);
    const query=resolveMeaning(s,raw,[id]);
    assert.ok(query,raw);
    assert.match(query.outcome,answer);
    assert.deepEqual(query.steps,[]);
    assert.equal(query.state.gold,s.gold);
    assert.deepEqual(query.state.memory,s.memory);
    assert.deepEqual(query.state.flags,s.flags);
    assert.deepEqual(query.state.inventory,s.inventory);
    assert.equal(resolveMeaning(s,raw,[id,'pay_here']),null);
  }
  for(const raw of [
    'Did I pledge money or a favour?',
    'Did I promise her coins or a favour for him?',
    'Did she promise me a payment or a favour?',
    'Should I pledge her money or a service?',
    'Did I pledge her a favour or cash? Pay now.',
    'Did we promise him a favour or gold? Leave our coins alone and follow the road.'
  ])assert.equal(recallPledge(both,raw),null,raw);
  const mixed='Did I promise her coins or a favour? Pay the toll.';
  for(const choice of ['recall_signal','recall_toll','pay_here'])
    assert.equal(resolveMeaning(both,mixed,[choice]),null,choice);
});
