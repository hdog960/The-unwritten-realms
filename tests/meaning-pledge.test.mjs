import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,loadGame,newGame} from '../game.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {objective,pledged} from '../campaign.js';
import {localPledge,recallPledge} from '../meaning-pledge.js';

const play=(s,...moves)=>moves.reduce((s,move)=>loadGame(JSON.stringify(applyAction(s,move).state)),s);
const camp=play(newGame(),'Enter the forest','Follow the smoke','Talk to Mara');
const assigned=play(camp,'I promise Mara to light the signal lantern','Ask Mara for rope');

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
