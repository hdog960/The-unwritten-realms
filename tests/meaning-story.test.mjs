import test from 'node:test';
import assert from 'node:assert/strict';
import {storyOption,asksStory} from '../meaning-story.js';
import {applyAction,newGame,loadGame} from '../game.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {meaningTask,mayInterpret} from '../meaning-task.js';

const bridge={scene:'bridge',flags:{ogre:'guarding',bridgeApproach:'west'}};

test('an inquiry about trading a story for passage does not itself deliver one',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  for(const raw of [
    'I have the three crowns. Might a good fable cover the fee?',
    'Gorren, would you take an anecdote in place of silver?',
    'If I told you a tale, could we keep the coins?',
    'Would an amusing yarn get us through?',
    'I ask the ogre whether a story will buy passage.',
    'See if he would settle for a joke instead.',
    'What kind of story counts?', 'How about a yarn?', 'A tale instead? Just curious.'
  ]){
    assert.equal(asksStory(bridge,raw),true,raw);
    assert.equal(storyOption(bridge,raw),null,raw);
    const answer=resolveMeaning(before,raw,['ask_story']);
    assert.ok(answer,raw);
    assert.match(answer.outcome,/good story.*keep your three crowns/i);
    assert.equal(answer.state.flags.ogre,'guarding');
    assert.equal(answer.state.scene,'bridge');
    assert.equal(answer.state.gold,before.gold);
    assert.deepEqual(answer.state.memory,before.memory);
    assert.equal(resolveMeaning(before,raw,['tell_story']),null);
    assert.equal(resolveMeaning(before,raw,['pay_cross']),null);
  }
  for(const raw of [
    null, 'Will three crowns do?', 'Tell the guard my story.', 'Did he accept my story?',
    'I tell Gorren a fable. Would that buy passage?', 'If a tale works, we cross.',
    'If I tell a story, go across.', 'Would he take a tale? Then I pay.',
    'Pay him. What about a tale instead?', 'Will you tell me a story?', 'Do you know a story?',
    'What does Mara think of this story?', 'Why would someone leave a story at the bridge?',
    'How much money would a story save?', '"Would a tale count?"', 'I offered a story.',
    'The story will cover the toll.', 'Could a yarn work, and I cross the bridge?'
  ])assert.equal(asksStory(bridge,raw),false,raw);
  for(const state of [null,newGame(),{...bridge,flags:{ogre:'paid'}},{...bridge,flags:{ogre:'charmed'}}])
    assert.equal(asksStory(state,'Would a tale cover the toll?'),false);
});

test('a traveler can ask about alternatives before hearing the story rule',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  for(const raw of [
    'Suppose we had an empty purse. Is there another way across?',
    'If I were penniless, could I pass?', 'Can we cross without paying?',
    'What do you take besides money?', 'Would I have to pay in silver?', 'Do we have to pay?',
    'I ask Gorren whether cash is required.', 'I have cash. Is that my only option?'
  ]){
    assert.equal(asksStory(before,raw),true,raw);
    const turn=resolveMeaning(before,raw,['ask_story']);
    assert.ok(turn,raw);
    assert.match(turn.outcome,/good story/i);
    assert.equal(turn.state.flags.ogre,'guarding');
    assert.equal(turn.state.scene,'bridge');
    assert.equal(turn.state.gold,before.gold);
    assert.deepEqual(turn.state.memory,before.memory);
    assert.equal(resolveMeaning(before,raw,['tell_story']),null);
    assert.equal(resolveMeaning(before,raw,['pay_cross']),null);
  }
  for(const raw of [
    'Is there another path around the bridge?', 'Do we have enough money for the toll?',
    'I have no money. Cross the bridge?', 'Is the toll three crowns?',
    'Do I need three coins?', 'I pay in cash. What else do you accept?',
    'Would you accept my map instead of money?', 'I am broke. Where is the keep?',
    'Would I need gold to buy food?', 'Can we swim across without paying?'
  ])assert.equal(asksStory(before,raw),false,raw);
});

test('a story buys permission independently of walking across',()=>{
  for(const raw of [
    'Tell the ogre a funny fable.',
    'I share an anecdote with Gorren.',
    'I regale him with a tale about two hares who crossed the bridge.',
    'I tell Gorren how my aunt once won a cheese race.',
    'I’ll tell him about a cobbler who got paid in shells.',
    'I tell the ogre how a juggler earned a silver coin.',
    'I tell Gorren of my cousin’s adventures, how she won a brass crown.',
    'Tell Gorren about a sparrow that outsmarted a wolf.',
    'I tell the ogre about my cousin’s exploits when she rode a whale.',
    'I tell Gorren a story for passage, but I do not cross.',
    'I tell him a tale, then stay here.'
  ])assert.deepEqual(storyOption(bridge,raw),
    {id:'tell_story',kind:'story',story:true,cross:false,label:'Tell Gorren a story for passage',ops:[]},raw);
});

test('an explicit follow-up can depend on acceptance',()=>{
  for(const raw of [
    'I tell him a story, then cross the bridge.',
    'Tell a tale to Gorren and walk across.',
    'I tell Gorren a tale, and then if he accepts, I cross.',
    'I tell him how a sailor won a purse of gold. If it gets us through, we’re off across the bridge.',
    'I tell Gorren about a mouse that beat a cat. If he likes it, I proceed across the bridge.',
    'I tell him a fable and, if Gorren accepts the story, cross.',
    'I tell the ogre a story. I cross the bridge if he lets me through.'
  ])assert.equal(storyOption(bridge,raw)?.cross,true,raw);
});

test('claims, hypotheticals and unrelated or ambiguous orders stay out',()=>{
  for(const raw of [
    'I tell Gorren, “I told you a story.”',
    '"Tell Gorren a fable and cross."',
    'If I tell him a story, then cross the bridge.',
    'Will Gorren accept a story?', 'I tell him a tale?',
    "Don't tell him a story.", 'I refuse to tell the ogre a story.',
    'I promise to tell Gorren a tale.', 'I will tell him a fable later.',
    'I tell Gorren I paid three crowns.', 'I tell Gorren how I rescued my dog.',
    'I tell Gorren about my twisted ankle.', 'I tell him about the girl who paid the toll.',
    'I tell Gorren about how I got paid.', 'I tell him how my debt was paid.', 'I tell him a tale about mice who sing and cross the bridge.',
    'I tell Mara a story about Gorren.', 'I ask him to tell me a story.',
    'I tell him a story if he opens the gate.', 'I tell him a story, then cross if the sun sets.',
    'Tell him a story and take the map.', 'I tell him a story. Actually, cancel that.'
  ])assert.equal(storyOption(bridge,raw),null,raw);
});

test('the offer needs the current guard and crossing needs the west approach',()=>{
  const raw='I tell Gorren a story';
  assert.equal(storyOption({...bridge,scene:'camp'},raw),null);
  for(const ogre of ['fled','dead','charmed','paid','waived','evaded'])
    assert.equal(storyOption({...bridge,flags:{...bridge.flags,ogre}},raw),null);
  assert.equal(storyOption({...bridge,flags:{...bridge.flags,bridgeApproach:'east'}},raw+' and cross.'),null);
});

test('a personal adventure requires an explicit offer and a separate onward instruction',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  const story='I tell the guard how I caught a rainbow, bottled it and sold it to a prince.';
  for(const [request,cross] of [
    [story+' Take that as payment.',false],
    [story+' Take that as payment. Over the span we stride, coins untouched.',true],
    ['I tell Gorren how I won a card game. That counts as our fee, then we cross without paying a coin.',true],
    ['I tell him how I beat a dragon as my toll, but I stay put.',false]
  ]){
    const turn=resolveMeaning(before,request,['tell_story']);
    assert.ok(turn,request);
    const after=loadGame(turn.state);
    assert.equal(after.scene,cross?'fortress':'bridge');
    assert.equal(after.flags.ogre,'charmed');
    assert.equal(after.gold,before.gold);
    assert.equal(after.turn,before.turn+1);
    assert.deepEqual(turn.steps.map(step=>step.capability),cross?['tell_story','move']:['tell_story']);
  }
  assert.equal(before.flags.ogre,'guarding');
});

test('fare language never converts a prior payment claim, an extra order or a conditional into a story',()=>{
  for(const raw of [
    'I tell the guard how I paid him before. That is my payment.',
    'I tell Gorren how I won the race. Over the bridge I go.',
    'I tell Gorren how I won the race and inspect the gap. That is my fee.',
    'I tell Gorren how I won the race. That is my fee. We go across if Mara returns.',
    'I tell the ogre how I lost my crowns as payment.',
    'I tell Gorren how I won the race. That is my fare. I pay three crowns and cross.',
    'I tell Gorren how I fell into a stream, but I never offer it as payment.'
  ])assert.equal(storyOption(bridge,raw),null,raw);
});

test('a narrated crossing stays in the story unless the traveler also asks to pass',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  const tale='As our payment, we share a fable with the ogre. A dragon caught a star. The star lit a thousand fires. A mouse crossed the bridge.';
  for(const [ending,scene] of [
    ['', 'bridge'],
    [' We wait here.', 'bridge'],
    [' Please wave us through in exchange for this fable.', 'fortress'],
    [' If he accepts, we walk across.', 'fortress']
  ]){
    const turn=resolveMeaning(before,tale+ending,['tell_story']);
    assert.ok(turn,ending);
    assert.equal(turn.state.scene,scene);
    assert.equal(turn.state.gold,before.gold);
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.turn,before.turn+1);
    assert.deepEqual(turn.steps.map(x=>x.capability),scene==='bridge'?['tell_story']:['tell_story','move']);
  }
  const story='Instead of coins, I spin him a tale: A fish once borrowed a boat, so the sailor learned to swim. The fish sailed home.';
  assert.equal(storyOption(bridge,story)?.cross,false);
  assert.equal(storyOption(bridge,story+' Then I cross.')?.cross,true);
});

test('a narrative cannot absorb real orders, a claim about the guard, or an unresolved condition',()=>{
  const tale='I tell the ogre a story. A singer caught a star. ';
  for(const ending of [
    'Gorren accepted my money.', 'We crossed last week.', 'I paid yesterday.',
    'A sailor climbed a mast and inspect the hoist.', 'Look where the ship sailed.',
    'Actually, forget the story.', '“I cross the bridge.”', 'Let me through if the moon rises.',
    'If he crossed yesterday, I cross.', 'The river turned pink, then cross the bridge.'
  ])assert.equal(storyOption(bridge,tale+ending),null,ending);
});

test('an addressed story can serve as fare, including a requested onward destination',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  const plot=" A cook trapped a cloud in a jar. By morning he'd sold a bowl of fog.";
  for(const [opening,ending,scene] of [
    ['Ogre, I offer you a funny tale.', ' Send us over to the other side.', 'fortress'],
    ['Gorren, this is our toll in verse:', ' Please wave me across to the fortress.', 'fortress'],
    ['Instead of money, here’s a story for you:', '', 'bridge'],
    ['I pay with a yarn.', ' I stay here.', 'bridge']
  ]){
    const raw=opening+plot+ending;
    const turn=resolveMeaning(before,raw,['tell_story']);
    assert.ok(turn,raw);
    assert.equal(turn.state.scene,scene);
    assert.equal(turn.state.gold,before.gold);
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.turn,before.turn+1);
    assert.deepEqual(turn.steps.map(step=>step.capability),scene==='bridge'?['tell_story']:['tell_story','move']);
  }
  assert.equal(storyOption(bridge,'I pay in words. A cat caught an echo. It fled into the valley.')?.cross,false);
});

test('an unfulfilled offer or order within a tale cannot buy passage',()=>{
  for(const raw of [
    'Gorren, I offer you a yarn.',
    'Gorren, here is my toll in verse. Please wave me across to the keep.',
    'Here is a story for you. I already gave the money to Gorren.',
    'Here is my tale. A fox stole a bell. Inspect the bridge and cross.',
    'I pay with a yarn. A cat caught an echo. Please wave us through to the keep if it is safe.',
    'Mara, here is a tale. A crow sang to the sun.'
  ])assert.equal(storyOption(bridge,raw),null,raw);
});

test('a spoken personal narrative needs a listener, a tale and an explicit offer to buy passage',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  for(const [offer,story] of [
    ['I share this strange parable with the guard in lieu of gold.', 'We found a silver bird in a snowdrift. It sang until spring.'],
    ['For passage, recite to Gorren an old tale.', 'I dreamed of empty houses. The walls whispered my name.'],
    ['Gorren, I’ll recount this tale to you for the toll.', 'I sailed in a thimble.']
  ]){
    const raw=offer+' '+story;
    const task=meaningTask(before,raw);
    assert.ok(task,raw);
    assert.equal(task.decode({finishReason:'stop',text:'{"acts":["unsure"]}'}),null);
    const acts=task.decode({finishReason:'stop',text:'{"acts":["tell_story"]}'});
    assert.deepEqual(acts,['tell_story']);
    const turn=resolveMeaning(before,raw,acts);
    assert.ok(turn,raw);
    assert.equal(turn.state.scene,'bridge');
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.gold,before.gold);
    assert.deepEqual(turn.steps.map(step=>step.capability),['tell_story']);
    assert.equal(storyOption(bridge,raw+' We walk across.')?.cross,true);
  }
});

test('personal memories and prior toll claims do not license unrelated acts',()=>{
  for(const raw of [
    'I share this parable for passage. A wolf stole my coat.',
    'I share this parable with the guard. A wolf stole my coat.',
    'I share this with the guard in lieu of gold. A wolf stole my coat.',
    'I share this parable with Mara for passage. A wolf stole my coat.',
    'I tell Gorren to tell me a tale for passage. A wolf stole my coat.',
    'I tell Gorren a tale for passage. I already paid yesterday.',
    'I tell Gorren a tale for passage. We crossed yesterday.',
    'I tell Gorren a tale for passage. I climbed a hill and inspect the winch.',
    'I tell Gorren a tale for passage. I saw a bird. Actually, cancel that.',
    'I tell Gorren a tale for passage. I found a flower. We cross if the fog lifts.'
  ])assert.equal(storyOption(bridge,raw),null,raw);
});

test('a laugh can satisfy a separate crossing order after an anecdote, without paying twice',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  for(const raw of [
    'I tell the ogre the one about a baker who baked a cloud. If it earns a chuckle from him, across the span we go.',
    'I recount a comic fable about a snail racing the sun to Gorren. I cross if my fable makes him laugh.',
    'I tell him a joke about a frog that won a singing contest. As soon as the joke draws laughter, we head over.',
    'I spin Gorren a clever tale of a count who lost his name. When this gets him laughing, I walk across to the fortress.'
  ]){
    const turn=resolveMeaning(before,raw,['tell_story']);
    assert.ok(turn,raw);
    assert.deepEqual(turn.steps.map(s=>s.capability),['tell_story','move']);
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.scene,'fortress');
    assert.equal(turn.state.gold,before.gold);
    assert.equal(turn.state.turn,before.turn+1);
    assert.match(turn.outcome,/laughs/);
  }
});

test('amusement alone does not authorize crossing and unmet conditions cannot be assumed',()=>{
  const tale='I tell the ogre the one about a baker who baked a cloud.';
  assert.equal(storyOption(bridge,tale)?.cross,false);
  for(const ending of [
    'If he gives me a coin, we cross.', 'If the hunter laughs, I cross.',
    'Unless he laughs, I cross.', 'If it earns a laugh from Mara, I walk across.',
    'I cross if he laughs and lowers the bridge.', 'If he laughs, I stay here and pay.'
  ])assert.equal(storyOption(bridge,tale+' '+ending),null,ending);
});

test('a performed tale needs a recipient, a stated exchange and actual plot',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  const plot=' A dragon bought the sea. A weaver spun the waves into silk.';
  for(const intro of [
    'I perform a silly fable for the bridge keeper in exchange for passage.',
    'We give the toll collector a legend as our fee.',
    'For passage, offer the guard a short anecdote.'
  ]){
    assert.equal(storyOption(bridge,intro),null);
    const turn=resolveMeaning(before,intro+plot,['tell_story']);
    assert.ok(turn,intro);
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.scene,'bridge');
    assert.equal(turn.state.gold,before.gold);
    assert.deepEqual(turn.steps.map(s=>s.capability),['tell_story']);
  }
  for(const intro of ['I give him a map and a story for passage.', 'I offer the hunter a legend as my fee.',
    'I give him a story.', 'I give the guard a fable as my fee if he likes it.'])
    assert.equal(storyOption(bridge,intro+plot),null,intro);
});

test('a fare announcement can introduce a complete anecdote without naming its genre',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  for(const raw of [
    'Here is our fee, guard. I hid a rainbow in my hat. When I lifted it, the room filled with rain.',
    'I give the ogre my fare: A fish won the race and the judge fell into the lake.',
    'I tell Gorren my toll. A cook baked a mountain. The village ate it in a week.'
  ]){
    const turn=resolveMeaning(before,raw,['tell_story']);
    assert.ok(turn,raw);
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.scene,'bridge');
    assert.equal(turn.state.gold,before.gold);
    assert.deepEqual(turn.steps.map(step=>step.capability),['tell_story']);
  }
  for(const raw of [
    'I give the ogre my fare.',
    'Here is our fee. I searched my pack.',
    'I give Gorren my fare. I paid before. He accepted it.',
    'Here is my payment. I opened my purse. I tossed him three.',
    'Here is the fare. I found a flower. Look at the hoist.',
    'I give Mara my toll. A cat chased a mouse. The mouse chased it back.'
  ])assert.equal(storyOption(bridge,raw),null,raw);
});

test('the fee, listener and medium can frame a relative’s adventure in either order',()=>{
  const before=applyAction(newGame(),'go to the bridge').state;
  const plot='My cousin once sold a mirror to a ghost. For years she sent it back for repairs.';
  for(const [opening,episode=plot] of [
    ["Here’s our payment in the form of a fable, Gorren."],
    ['Gorren, take my fee in the shape of a legend.'],
    ['My toll is a short tale, guard.'],
    ['I offer my payment as a parable to Gorren.'],
    ['I pay for passage with a story.'],
    ['For our crossing, here is a fable.'],
    ['A yarn for passage, ogre.'],
    ['We pay the toll in words.','Our grandfather once trained a crab. It walked him home backwards.'],
    ['Here is my payment in kind, guard.'],
    ['I give the ogre my fare in kind:', '“Our youngest once caught a rainbow. It stained the washing.”']
  ]){
    const raw=opening+' '+episode;
    assert.equal(storyOption(before,opening),null,opening);
    assert.ok(mayInterpret(before,raw,applyAction(before,raw)),raw);
    const task=meaningTask(before,raw);
    assert.ok(task,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['tell_story'],raw);
    const turn=resolveMeaning(before,raw,['tell_story']);
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.scene,'bridge');
    assert.equal(turn.state.gold,before.gold);
    assert.deepEqual(turn.state.memory.commitments,before.memory.commitments);
    assert.deepEqual(turn.steps.map(s=>s.capability),['tell_story']);
    assert.deepEqual(loadGame(turn.state),turn.state);
    assert.equal(resolveMeaning(before,raw,['pay_here']),null);
  }
});

test('fee questions, pledges and physical offers cannot be mistaken for a spoken fare',()=>{
  const before=applyAction(newGame(),'go to the bridge').state;
  for(const raw of ['Can I pay my fee with a story?', 'Could I pay in kind?',
    'Will you take my payment in the form of a fable?']){
    assert.equal(storyOption(before,raw),null,raw);
    assert.ok(asksStory(before,raw),raw);
    const reply=resolveMeaning(before,raw,['ask_story']);
    assert.equal(reply.state.flags.ogre,'guarding');
    assert.equal(reply.state.gold,before.gold);
    assert.deepEqual(reply.state.memory,before.memory);
  }
  const plot=' My uncle won a race against the wind. He lost his hat.';
  const offer='Here is our toll in the form of a tale, Gorren.';
  for(const raw of [
    'I promise to pay for passage with a tale.'+plot,'I swear to tell my story for passage.'+plot,
    'I tell Gorren about my pledge of a story for passage.'+plot,'I will pay in kind tomorrow.'+plot,
    'My payment is a story if the weather clears.'+plot,'Here is my payment in kind, Mara.'+plot,
    'A tale and my map for passage.'+plot,'I pay the toll.'+plot, 'I pay for passage.'+plot,
    'Here is my payment in kind. I handed him a map. He smiled.',
    'I pay in kind. My uncle found a shell.', offer+' My twisted ankle.',
    offer+' I pledge to bring the rest tomorrow.',offer+' My uncle told him I already paid.',
    offer+plot+' I ask him to lower the bridge.',offer+plot+' Then I pay him three coins.'
  ]){
    assert.equal(storyOption(before,raw),null,raw);
    assert.equal(resolveMeaning(before,raw,['tell_story']),null,raw);
  }
});

test('a quoted story follows a real introduction and keeps any crossing order outside the quotation',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  for(const [raw,scene] of [
    ['I tell the ogre a fable to win passage: ‘A crow caught the sun. A butterfly stole the crow’s prize!’','bridge'],
    ["I share a tale with Gorren. 'A fish sold the ocean.' Then I cross.",'fortress']
  ]){
    const turn=resolveMeaning(before,raw,['tell_story']);
    assert.ok(turn,raw);
    assert.equal(turn.state.scene,scene);
    assert.equal(turn.state.gold,before.gold);
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.deepEqual(turn.steps.map(step=>step.capability),scene==='bridge'?['tell_story']:['tell_story','move']);
  }
  for(const raw of [
    "'I tell Gorren a story and walk across.'",
    "I tell Gorren, 'I told you a story.'",
    "I tell Gorren a story for passage: 'I already paid to cross.'",
    "I tell him a tale: 'The watchman waved me through. We crossed yesterday.'",
    "I tell him a story. 'A mouse hid behind a rock. Cross the bridge.'",
    "I tell him a tale. 'A fish lost its way.",
    "I tell him a story: 'A fox ran home.' 'Cross the bridge.'"
  ])assert.equal(storyOption(bridge,raw),null,raw);
});

test('unfamiliar descriptions of actual tales can accompany an explicit onward destination',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  for(const raw of [
    'I tell the guard a rollicking yarn about a sailor who stole the tide, then head for the fortress thanks to that yarn.',
    'I spin Gorren a wistful fable about a fox who lost its voice. We make our way to the far side on the strength of that.',
    'I tell him a raucous story about a crow that stole a watch. Then make for the other side using the story.'
  ]){
    const turn=resolveMeaning(before,raw,['tell_story']);
    assert.ok(turn,raw);
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.scene,'fortress');
    assert.equal(turn.state.gold,before.gold);
    assert.deepEqual(turn.steps.map(step=>step.capability),['tell_story','move']);
  }
  const tale='I tell him a raucous story about a crow that stole a watch';
  assert.equal(storyOption(bridge,tale)?.cross,false);
  assert.equal(storyOption(bridge,tale+', then head for the keep.'),null);
  assert.equal(storyOption(bridge,tale+'. I head for the keep if the moon rises.'),null);
  assert.equal(storyOption(bridge,'I tell him a wistful tale about the land.'),null);
  assert.equal(storyOption(bridge,'I tell him a planned tale about a crow that stole a watch.'),null);
});

test('a verdict on a delivered story grants permission without spending or moving',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  for(const raw of [
    "Gorren, this is our toll. A fox hid the money under a leaf. By noon he'd forgotten the tree. Does that cover our fee?",
    'I tell the guard about a barn owl that sang all day. Was that good enough?',
    "I share a story with the ogre: 'A painter sold the moon.' Can we pass now?",
    'I spin a fable for Gorren. A princess traded her crown for a day off. Have I earned passage?',
    'I tell the ogre a tale about a sailor who lost his boat. That get us through?'
  ]){
    assert.equal(asksStory(before,raw),false,raw);
    const turn=resolveMeaning(before,raw,['tell_story']);
    assert.ok(turn,raw);
    assert.equal(turn.state.scene,'bridge');
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.gold,before.gold);
    assert.deepEqual(turn.steps.map(step=>step.capability),['tell_story']);
    assert.match(turn.outcome,/worth the crossing/i);
  }
});

test('a closing question cannot substitute for narration or conceal a payment or another request',()=>{
  for(const raw of [
    'I tell Gorren a tale. Does that count?', 'I offer a story in payment. Did that get me across?',
    'Here is my fee. I pulled out my money. I handed it over. Can I cross?',
    'I tell him a story. I paid before. Is that enough?',
    'Here is our toll. We found the money. The guard took it. Can we pass now?',
    'I tell him a tale. A goose stole a crown. How much money do I have?',
    'I tell a story to Gorren. A fish rode a horse. Is that enough? Then I cross.',
    'I tell a story to Gorren. A fish rode a horse. Can I cross and read the throne?'
  ])assert.equal(storyOption(bridge,raw),null,raw);
});

test('an introduction and a wait for judgment frame a tale without authorizing travel',()=>{
  const before=['Go to Thornwood','Take the branch','Go to the road','Go to the bridge']
    .reduce((state,command)=>applyAction(state,command).state,newGame());
  assert.ok(before.inventory.includes('Sturdy branch'));
  for(const raw of [
    'I attempt to win a crossing by sharing a fable: “Gorren, I met a turtle with a map on its head. I bet it finds shortcuts everywhere!” And wait for the answer.',
    'I tell the ogre a story. "A mouse sold a lake to a thirsty giant." Then I await his reply.',
    "I try to gain passage with a parable. A witch caught a star. To this day it shines beneath her bed. We pause for Gorren's response.",
    'I tell him a tale: ‘A bee stole my socks.’ I wait for his reaction.'
  ]){
    const turn=resolveMeaning(before,raw,['tell_story']);
    assert.ok(turn,raw);
    assert.equal(turn.state.scene,'bridge');
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.deepEqual(turn.state.inventory,before.inventory);
    assert.equal(turn.state.gold,before.gold);
    assert.deepEqual(turn.steps.map(step=>step.capability),['tell_story']);
    assert.match(turn.outcome,/worth the crossing/i);
  }
});

test('a performer may stay on the approach and wait for the guard to judge a tall tale',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  for(const raw of [
    'I offer the guard a tall tale in place of coins. Once upon a time a fox caught a ghost. I wait right here for his answer.',
    "I tell Gorren my best yarn. There once was a tailor who sewed clouds together. I'll stay put for his reply.",
    'I perform a wild fable for Gorren as payment. A mole tunneled to the stars. Then we wait on this side for his judgment.',
    'I tell the ogre the tallest tale I know. A shepherd counted clouds instead of sheep. I wait and see how he reacts.',
    'I spin the guard a story for passage. A merchant sold snow to a blizzard. I wait to see what he makes of it.'
  ]){
    const turn=resolveMeaning(before,raw,['tell_story']);
    assert.ok(turn,raw);
    assert.deepEqual(turn.steps.map(step=>step.capability),['tell_story']);
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.scene,'bridge');
    assert.equal(turn.state.gold,before.gold);
  }
});

test('quoted orders, a refusal, an absent tale or an unrelated wait cannot buy permission',()=>{
  for(const raw of [
    'I refuse to tell the ogre a story. “A goose laid an egg.” I wait for his verdict.',
    'I try to gain passage with a fable. I wait for his answer.',
    'I try to gain passage with a fable. “Gorren, I already paid you.”',
    'I try to win a crossing with a legend. “The mouse caught a lion. I reckon we should cross.”',
    'I tell a story. “A bird caught a cloud. Walk across.” I wait for his decision.',
    'I tell him a tale. “A bear bought a hat.” I wait for the rain to stop.',
    'I tell him a tale. “A bear bought a hat.” I inspect the brake and wait for his answer.',
    'I tell him a tale. “A bear bought a hat.” “Cross the bridge.”'
  ])assert.equal(storyOption(bridge,raw),null,raw);
});

test('a separate description of the tale can include spending and movement by its characters',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  for(const raw of [
    'I try to win passage with a fable. I tell the guard about a painter who bought the sky, then had to paint it afresh each morning.',
    "Here’s a tale for you. I recount a legend about a singer who paid a baker with a tune to the ogre.",
    'I offer the guard a story for passage. I tell him how a tailor sold his last button and bought a shop.',
    'I try to gain passage with a parable. I tell Gorren about an acrobat who crossed a river and the crowd cheered.'
  ]){
    const turn=resolveMeaning(before,raw,['tell_story']);
    assert.ok(turn,raw);
    assert.equal(turn.state.scene,'bridge');
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.gold,before.gold);
    assert.deepEqual(turn.steps.map(s=>s.capability),['tell_story']);
  }
});

test('an announced tale still requires delivery and a separate travel instruction',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  const opening='I try to gain passage with a parable. ';
  const body='I tell Gorren about a squirrel who saved a seed';
  const trip=resolveMeaning(before,opening+body+'. Then I cross.',['tell_story']);
  assert.equal(trip.state.scene,'fortress');
  assert.equal(trip.state.gold,before.gold);
  assert.deepEqual(trip.steps.map(s=>s.capability),['tell_story','move']);
  for(const ending of [
    'I tell the ogre about a squirrel.', 'I tell Mara about a squirrel who found a seed.',
    'I tell him how I paid three coins.', 'I promise to tell him about a squirrel who found a seed.',
    body+', then check where the others went.',body+' and I inspect the gap.',
    body+'. Pay him three crowns.',body+', then tell him to let me through.'
  ])assert.equal(storyOption(bridge,opening+ending),null,ending);
});

test('a guard receiving a story as the fare enables an explicit onward journey',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  for(const raw of [
    'The guard receives a comic fable instead of coins. After he has heard it, we are stepping across the span.',
    'In place of money, the toll keeper gets my best story. Once he’s accepted the story, I’m crossing the bridge.',
    "The ogre hears a tall tale as my fee. We're walking over to the fortress when Gorren has heard our tale.",
    'Gorren is told a short legend for passage. When he has had the story I am heading across.'
  ]){
    const turn=resolveMeaning(before,raw,['tell_story']);
    assert.ok(turn,raw);
    assert.equal(turn.state.scene,'fortress');
    assert.equal(turn.state.gold,before.gold);
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.turn,before.turn+1);
    assert.deepEqual(turn.steps.map(step=>step.capability),['tell_story','move']);
    assert.deepEqual(loadGame(turn.state),turn.state);
  }
});

test('an exchange grants no unrequested journey, second payment or extra activity',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  const offer='The ogre gets my funniest legend in lieu of cash.';
  const turn=resolveMeaning(before,offer,['tell_story']);
  assert.equal(turn.state.scene,'bridge');
  assert.equal(turn.state.gold,before.gold);
  assert.equal(turn.state.flags.ogre,'charmed');
  assert.deepEqual(turn.steps.map(step=>step.capability),['tell_story']);
  for(const raw of [
    'Gorren got a tale for passage.', 'The guard will receive a fable for passage later.',
    'The guard refuses a tale for passage.', 'The guard gets no story in place of money.',
    'The guard gets a story.', 'The guard gets a fable and three crowns as his fee.',
    'Gorren gets three coins instead of a story.', 'Mara gets a story for passage.',
    'If Gorren gets my story instead of money, I go over.',
    offer+' Once he has had it, I cross.',offer+' When the storm has cleared, I cross.',
    offer+' After he hears it, I might cross.',
    offer+' Once he hears it, he walks across.', offer+' I am not crossing.',
    offer+' Then I cross and read the message.',offer+' I pay him too.'
  ])assert.equal(storyOption(before,raw),null,raw);
});

test('the traveler may name a completed anecdote as the fare before setting off',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  for(const offer of [
    'I recount to the ogre a fable: “An owl bought a candle. The wind blew it out.” That’s my payment.',
    'I tell the guard how a sailor caught the moon, then traded it for supper. Here is our fee, sir.',
    'I tell him about a goose who got lost and then became queen. There is the fare, Gorren.'
  ])for(const [ending,cross] of [['',false],[' Onwards to the fortress!',true],[' I stay here.',false]]){
    const raw=offer+ending;
    const turn=resolveMeaning(before,raw,['tell_story']);
    assert.ok(turn,raw);
    assert.equal(turn.state.scene,cross?'fortress':'bridge');
    assert.equal(turn.state.gold,before.gold);
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.deepEqual(turn.steps.map(step=>step.capability),cross?['tell_story','move']:['tell_story']);
  }
});

test('a closing fee declaration cannot cover missing narration, extra acts or uncertain travel',()=>{
  const opening='I tell him about a crow who stole a ring';
  for(const raw of [
    'Here is my fee. Onwards to the other side!', 'I tell him about a crow. That is my fee.',
    'I tell Mara about a crow who stole a ring. That is my payment.',
    opening+', check where it landed. That is my fare.',
    opening+', then offer him my coins. Here is the fee.',opening+'. I was allowed across. This is my fare.',
    opening+'. This is my fare. Onwards to the fortress if the sun comes out.',
    opening+'. That is my payment. Onwards to the village!',opening+'. That’s my payment. Onwards?',
    opening+'. That is my payment. He heads for the fortress.'
  ])assert.equal(storyOption(bridge,raw),null,raw);
});

test('a travel instruction can precede the quoted performance that earns the crossing',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  for(const raw of [
    'I offer the guard a short anecdote as my fee, then I cross: “A bee caught a cold. All the honey froze.”',
    "We exchange our story with the ogre for passage and stride across. 'A baker sold the wind a pie.'",
    'I trade him a fable for passage. If he likes it, we head for the fortress. "I stole a rain cloud. It flooded my boots."'
  ]){
    const turn=resolveMeaning(before,raw,['tell_story']);
    assert.ok(turn,raw);
    assert.equal(turn.state.scene,'fortress');
    assert.equal(turn.state.gold,before.gold);
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.deepEqual(turn.steps.map(step=>step.capability),['tell_story','move']);
    assert.equal(storyOption({...bridge,flags:{...bridge.flags,bridgeApproach:'east'}},raw),null);
  }
});

test('an announced trade needs a real performance, the right audience and a separate travel order',()=>{
  const offer='I swap the guard a legend for passage';
  const plot=' “An ant carried a mountain.”';
  assert.equal(storyOption(bridge,offer+'.'+plot)?.cross,false);
  assert.equal(storyOption(bridge,offer+', but I stay put.'+plot)?.cross,false);
  for(const raw of [
    offer+' and cross.',offer+' and cross. “Good evening.”',
    offer+' and cross. “I already paid.”',offer+' and cross. “An ant carried a mountain. Pay him.”',
    offer+'. “An ant carried a mountain. I walk across.”',
    offer+' and cross when the tide goes out.'+plot,offer+' and I take the map and cross.'+plot,
    'I exchange my story with Mara for passage and cross.'+plot,
    'I trade him a story and three crowns for passage and cross.'+plot,
    'I trade him a story in exchange for cash and cross.'+plot
  ])assert.equal(storyOption(bridge,raw),null,raw);
});

test('a performed trade can imply the collector and finish with a gesture or a wait',()=>{
  const before=['go to Thornwood','take the branch','go to the road','go to the bridge']
    .reduce((s,cmd)=>applyAction(s,cmd).state,newGame());
  for(const raw of [
    'We swap an old tale for our crossing. A potter shaped a bowl out of mist, then sold it to a cloud. We conclude with a flourish and remain on this bank.',
    'I will exchange a story for passage: “A tailor found a strange offer in a pocket. The velvet coat had written it.” I’ll stay put.',
    'As my fare, I trade a short fable. "I carried a pearl in my shoe. It grew with every step." I wait here.',
    'I’ll give the guard a parable for our toll. ‘A prince took a long look. He found an offer of shelter.’ I bow and wait for his answer.',
    'I trade a story for my fare. “I once found a promise written on a leaf.” I will wait here for his verdict.',
    'We exchange a yarn for passage. A mouse fell out of a hat. We take a bow and stay put.'
  ]){
    assert.ok(mayInterpret(before,raw,applyAction(before,raw)),raw);
    const task=meaningTask(before,raw);
    assert.ok(task,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['tell_story'],raw);
    const result=resolveMeaning(before,raw,['tell_story']);
    assert.deepEqual(result.steps.map(s=>s.capability),['tell_story'],raw);
    assert.equal(result.state.scene,'bridge');
    assert.equal(result.state.flags.ogre,'charmed');
    assert.equal(result.state.gold,before.gold);
    assert.deepEqual(result.state.inventory,before.inventory);
    assert.deepEqual(loadGame(result.state),result.state);
    assert.equal(resolveMeaning(before,raw,['pay_here']),null);
    assert.equal(resolveMeaning(before,raw,['go_fortress']),null);
  }
});

test('a trade still needs a delivered episode and cannot swallow other instructions',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  const trade='I trade a fable for passage.';
  const episode=' “A soldier received an offer from a sparrow.”';
  const closing=' I finish with a bow and wait on this side.';
  for(const raw of [
    trade,trade+closing,trade+' I mentioned a story.'+closing,trade+' “I had a tale in mind.”',
    'I promise to trade a story for my fare.'+episode, 'I mention trading a fable for passage.'+episode,
    'I will trade a story for passage tomorrow.'+episode, 'I swap a story with Mara for passage.'+episode,
    'I trade a story and my map for passage.'+episode, 'I exchange a tale for gold.'+episode,
    trade+' A fox ran away and I search the bank.'+closing,trade+' A fox ran away, then trade the map.',
    trade+' “A fox ran away and I offer him a coin.”',trade+' “A fox ran away. Cross the bridge.”',
    trade+episode+' I inspect the chain and wait here.',trade+episode+' I bow and hand him three.',
    trade+episode+closing+' Then I pay him.',trade+episode+' I wait here and take the map.'
  ]){
    assert.equal(storyOption(before,raw),null,raw);
    assert.equal(resolveMeaning(before,raw,['tell_story']),null,raw);
  }
  assert.equal(storyOption(before,trade+episode+' Then I cross.')?.cross,true);
});

test('a punchline can borrow the subject of a past or present episode',()=>{
  const before=['go to the valley','inspect the reeds','take one crown','go to the road','go to the bridge']
    .reduce((s,cmd)=>applyAction(s,cmd).state,newGame());
  for(const raw of [
    'I offer the guard a story for passage. A tailor sold a coat to a mouse. The sleeves vanished in the rain. Left him in stitches!',
    'I give Gorren a yarn for my fare. A witch rented out her broom. A cat returned it in pieces. Charged him double!',
    'I trade a fable for passage. A goose finds a coin. She pays a mouse for directions. Costs her a feather!',
    'I offer Gorren a parable for passage. A tailor measures a frog, but it jumps. The cloth lands in the pond. Saves him a bath!',
    'I tell him a tale. A duck walks into a shop. It buys a bill. Costs it a fortune!',
    'I tell Gorren a story for passage: “A goose crosses a bridge. She drops her coin. Sends it swimming!” I wait here for his verdict.',
    'I tell the guard a tale: “A sparrow paid a penny. She crossed the river. Left it behind!”'
  ]){
    assert.ok(mayInterpret(before,raw,applyAction(before,raw)),raw);
    const task=meaningTask(before,raw);
    assert.ok(task,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['tell_story'],raw);
    const turn=resolveMeaning(before,raw,['tell_story']);
    assert.deepEqual(turn.steps.map(s=>s.capability),['tell_story'],raw);
    assert.equal(turn.steps[0].source,raw);
    assert.equal(turn.state.scene,'bridge');
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.gold,before.gold);
    assert.deepEqual(turn.state.inventory,before.inventory);
    assert.equal(turn.state.turn,before.turn+1);
    assert.deepEqual(loadGame(turn.state),turn.state);
    assert.equal(resolveMeaning(before,raw,['greet_gorren']),null);
  }
});

test('an omitted subject cannot introduce an order or authenticate a prior payment',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  const opening='I offer Gorren a tale for passage. ';
  const episode='A fox finds a boat. It springs a leak. ';
  for(const ending of [
    'Saved him a swim!', '“He paid the guard.”', '“We crossed the river.”', '“The guard paid a sailor.”',
    episode+'Read it!',episode+'Put it down.',episode+'Set it aside.',episode+'Toss him the purse.',
    episode+'Pass him the map.',episode+'Paid him three crowns.',episode+'Saved him a swim and inspect the brake.',
    episode+'It sinks, but I grab the map.',episode+'It floats and hand him a coin.',episode+'It floats or hand him the map.',
    '“'+episode+'I cross the bridge.”','“'+episode+'Pay him.”','“'+episode+'Cross the bridge!”',
    '“'+episode+'Saved him a swim!” I look down.',episode+'Saved him a swim! Then I pay him.'
  ]){
    const raw=opening+ending;
    assert.equal(storyOption(before,raw),null,raw);
    assert.equal(resolveMeaning(before,raw,['tell_story']),null,raw);
  }
  const tale=opening+'“A fox pays three coins. It crosses the bridge.”';
  for(const [ending,scene] of [[' I wait here.','bridge'],[' Then I cross.','fortress']]){
    const turn=resolveMeaning(before,tale+ending,['tell_story']);
    assert.equal(turn.state.scene,scene);
    assert.equal(turn.state.gold,before.gold);
  }
});

test('a personal episode offered directly or referenced as the means of crossing can earn passage',()=>{
  const before=applyAction(newGame(),'Go to the bridge').state;
  for(const [raw,cross] of [
    ['I present the guard an anecdote of how I caught a storm in a bucket. We stride over thanks to that.',true],
    ['I offer a story about when we stole the moon to the ogre for passage. Then we cross.',true],
    ['I deliver my funniest tale about the time I taught a goose to dance to Gorren. I cross using it.',true],
    ['I tell the guard a story of the time I ran a mile in one shoe. I walk over using that story.',true],
    ['I offer the guard an anecdote about the time I forged a comet for passage.',false]
  ]){
    const task=meaningTask(before,raw);
    assert.ok(task,raw);
    const choice=task.decode({finishReason:'stop',text:'{"acts":["tell_story"]}'});
    assert.deepEqual(choice,['tell_story'],raw);
    const turn=resolveMeaning(before,raw,choice);
    assert.ok(turn,raw);
    assert.equal(turn.state.scene,cross?'fortress':'bridge');
    assert.equal(turn.state.gold,before.gold);
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.deepEqual(turn.steps.map(step=>step.capability),cross?['tell_story','move']:['tell_story']);
  }
});

test('a journey cannot turn an ordinary gift, testimony or additional orders into a narrated fare',()=>{
  const finish='. We step across thanks to that.';
  for(const raw of [
    'I offer him the map','I give the guard a short story','I tell him how I found a pearl',
    'I give Mara my tale of how I grew a diamond','I offer the ogre a tale about when I was allowed through',
    'I offer the guard a legend about when I paid','I give him a tale of how I told him a story',
    'I deliver a story about when we swam to shore and inspect the pulley to the guard',
    'I give him a tale of when I found a mouse and three crowns'
  ])assert.equal(storyOption(bridge,raw+finish),null,raw);
  const story='I offer the guard a story about how I lost a race';
  assert.equal(storyOption(bridge,story+'. I cross using that if the wind dies.'),null);
  assert.equal(storyOption(bridge,story+'. I cross using that and take his money.'),null);
});

test('an embellished encounter earns passage while the storyteller chooses whether to cross',()=>{
  const s=['look behind me','go to the bridge'].reduce((state,command)=>applyAction(state,command).state,newGame());
  for(const [raw,cross] of [
    ["I give Gorren the whole sorry tale of how a deer in a wig of ivy gave me the fright of my life. I even do the voices. Reckon that's my fare paid in full, and I'll wait here.",false],
    ["We deliver a yarn about a goose that stole our hats to the guard. We add some sound effects. I figure that’s our toll settled, but we won't cross yet.",false],
    ["I tell him the full story about a frog who chased me. I do all the voices and sound effects. That’s my fare. I'm not crossing just yet.",false],
    ['I present the ogre a story about a baker who made us a pie, complete with different voices. That is our payment.',false],
    ['I give him a tale about the day a mouse scared me. I do the voices. That counts as my fee. Then I cross.',true]
  ]){
    assert.ok(mayInterpret(s,raw,applyAction(s,raw)),raw);
    const task=meaningTask(s,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['tell_story'],raw);
    const turn=resolveMeaning(s,raw,['tell_story']);
    assert.ok(turn,raw);
    assert.equal(turn.state.scene,cross?'fortress':'bridge');
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.gold,12);
    assert.deepEqual(turn.state.inventory,s.inventory);
    assert.deepEqual(turn.steps.map(step=>step.capability),cross?['tell_story','move']:['tell_story']);
    assert.deepEqual(loadGame(turn.state),turn.state);
    assert.equal(resolveMeaning(s,raw,['pay_here']),null);
    assert.equal(resolveMeaning(s,raw,['go_fortress']),null);
  }
});

test('voices and a closing declaration cannot replace an episode or conceal a separate act',()=>{
  const s=applyAction(newGame(),'go to the bridge').state;
  const opening='I give the guard a story about a raven that surprised me.';
  const ending=' I even do the voices. I reckon that’s my fare paid in full.';
  for(const raw of [
    ending.trim(),'I give the guard a tale.'+ending,'I give the guard a story about the wind.'+ending,
    'I give Mara a tale of how a raven startled me.'+ending,
    'I give the guard a story about how I already paid him.'+ending,
    'I give the guard a tale about a man who waved me through.'+ending,
    'I give Gorren a tale about a fox that scared me and inspect the chain.'+ending,
    opening+' I add sound effects.',opening+' I do the voices. I paid my fare in full yesterday.',
    opening+' I do the voices and pay him three coins. That is my fare.',
    opening+ending+' I wait here and inspect the brake.',opening+ending+' I cross if the weather improves.'
  ]){
    assert.equal(storyOption(s,raw),null,raw);
    assert.equal(resolveMeaning(s,raw,['tell_story']),null,raw);
  }
});

test('a penniless third party in a hypothetical crossing question is not testimony',()=>{
  const s=applyAction(newGame(),'Go to the bridge').state;
  for(const raw of [
    "Say a traveller hasn't got a penny to his name. How'd he get you to let him across, Gorren?",
    'Suppose she does not have a single copper. Could she cross the bridge?',
    "Suppose we haven't got a cent. Can we still pass?",
    "A traveler doesn't have any coins. Is there another way across?"
  ]){
    assert.ok(asksStory(s,raw),raw);
    const r=resolveMeaning(s,raw,['ask_story']);
    assert.ok(r,raw);
    assert.match(r.outcome,/good story/i);
    assert.equal(r.state.scene,'bridge');
    assert.equal(r.state.flags.ogre,'guarding');
    assert.equal(r.state.gold,s.gold);
    assert.deepEqual(r.state.memory,s.memory);
    assert.equal(resolveMeaning(s,raw,['tell_story']),null);
  }
  for(const raw of [
    'Suppose he has no gold. What does he owe you?',
    'She has no crowns. I cross the bridge?',
    'He does not have a penny. I pay him. Can he pass?',
    'What if she has no money? How much is the toll?'
  ])assert.equal(asksStory(s,raw),false,raw);
});

test('a fare between the story title and its plot keeps the characters’ travel inside the tale',()=>{
  const s=applyAction(newGame(),'go to the bridge').state;
  for(const [raw,cross] of [
    ["Tell Gorren a story for my fare, about a fellow who lost a race to a river and came back with a bucket to demand a rematch. I'll wait here on this side for now.",false],
    ['I spin him a yarn in exchange for passage about a frog who crossed the sea and returned by air. We will remain on this bank for a while.',false],
    ['I tell him a fable for my fare, about a baker who headed for the hills and went back to his kitchen.',false],
    ['I tell the guard a fable instead of coins, about a king who ran away, then came back. Then I cross.',true]
  ]){
    assert.ok(mayInterpret(s,raw,applyAction(s,raw)),raw);
    const task=meaningTask(s,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['tell_story']);
    const selected=task.decode({finishReason:'stop',text:'{"acts":["tell_story"]}'});
    const turn=resolveMeaning(s,raw,selected);
    assert.ok(turn,raw);
    assert.equal(turn.state.scene,cross?'fortress':'bridge');
    assert.equal(turn.state.flags.ogre,'charmed');
    assert.equal(turn.state.gold,s.gold);
    assert.deepEqual(turn.steps.map(step=>step.capability),cross?['tell_story','move']:['tell_story']);
    assert.deepEqual(loadGame(turn.state),turn.state);
    assert.equal(resolveMeaning(s,raw,['go_crossroads']),null);
  }
});

test('a tale with a named fee still needs a real plot, the right listener and no stray instructions',()=>{
  for(const raw of [
    'I tell Gorren a story for my toll, about the sky. I wait here for now.',
    'I tell Mara a fable for passage about a king who fled the city.',
    'Tell Gorren a tale for my fare, about when I already paid him.',
    'Tell the guard a tale as payment, about a duck who flew home and pay him three coins.',
    'Tell the ogre a parable for my fee, about a cat who crossed the sea. I will wait here and inspect the hoist.',
    'Tell him a yarn for my fare, about a cart that went over the bridge. Stay put until I can sneak across.'
  ])assert.equal(storyOption(bridge,raw),null,raw);
});

test('ability to cover the fee frames a question about which other fare the guard accepts',()=>{
  const s=applyAction(newGame(),'go to the bridge').state;
  for(const raw of [
    "Sure, I've got the three, big man. Remind me, what else counts as fare?",
    'I can afford the toll. Tell me, what else would you take for passage?',
    'What else passes for payment?',
    "I've got the three. Is there another way across?",
    'I have three coins, Gorren. What else works as a fee?'
  ]){
    assert.equal(asksStory(s,raw),true,raw);
    assert.ok(mayInterpret(s,raw,applyAction(s,raw)));
    const task=meaningTask(s,raw);
    assert.deepEqual(Object.keys(JSON.parse(task.messages[1].content).choices),['ask_story']);
    const turn=resolveMeaning(s,raw,['ask_story']);
    assert.ok(turn,raw);
    assert.match(turn.outcome,/good story/i);
    assert.equal(turn.state.scene,'bridge');
    assert.equal(turn.state.flags.ogre,'guarding');
    assert.equal(turn.state.gold,s.gold);
    assert.deepEqual(turn.state.memory,s.memory);
  }
  for(const raw of [
    'Pay the toll. What else counts as fare?', 'We have the three. What else is in the purse?',
    'Sure, I have the fee. What else does Mara take as payment?', 'What else counts as fare, then cross?',
    'Give him three coins. What else works as a fee?', 'I have three. What else costs three?'
  ])assert.equal(asksStory(s,raw),false,raw);
});
