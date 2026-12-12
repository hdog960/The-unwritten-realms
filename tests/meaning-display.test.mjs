import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {evidenceDisplay,witnessedExhibit} from '../meaning-display.js';
import {resolveMeaning} from '../meaning-runtime.js';
import {socialOptions} from '../social-options.js';
import {getSceneAffordances} from '../world-affordances.js';
import {MAX_REQUEST} from '../campaign.js';

const play=(s,...orders)=>orders.reduce((state,order)=>loadGame(applyAction(state,order).state),s);
const valley=play(newGame(),'Go to the valley','Inspect the reeds','Take the bowl');
const arrived=play(valley,'Go to the road','Go to Thornwood','Take the branch','Go to camp');
const met=play(arrived,'Talk to Mara');
const camp=play(met,'Ask Mara for rope');
const options=s=>socialOptions(s,getSceneAffordances(s).entities).filter(o=>o.kind==='show');
const matches=(s,text)=>options(camp).map(o=>evidenceDisplay(s,text,o.id)).filter(Boolean);

test('the directed gesture identifies its viewer and item independently of the latest gift',()=>{
  const before=structuredClone(camp);
  for(const [text,id] of [
    ['I rotate my charcoal drawing so the cartographer can see it clearly. My fingers stay on the edges.','show_map'],
    ['Tilt the parchment round where its creator gets a better view of it.','show_map'],
    ['We hold our map up for the woman who drew it to examine. Keep both hands on the corners.','show_map'],
    ['Hunter, have a closer look at what we pulled out of those reeds! I’ll hold it still, three crowns inside.','show_bowl'],
    ['Give the cook a peek at my discovery from the shallows. I keep my thumb on its rim.','show_bowl'],
    ['Mara, check out my souvenir from the pines. I’m keeping it.','show_branch'],
    ['Angle the coil towards the cook, keeping one hand on the end.','show_rope']
  ]){
    assert.deepEqual(matches(camp,text),[id],text);
    const choice=options(camp).find(o=>o.id===id);
    const shown=play(camp,choice.command);
    assert.deepEqual(shown.inventory,camp.inventory);
    assert.equal(shown.gold,camp.gold);
    assert.equal(shown.flags.crownsTaken,camp.flags.crownsTaken);
    if(id==='show_bowl')assert.equal(shown.flags.maraSawBowl,true);
  }
  assert.deepEqual(camp,before);
});

test('place, quantity and surfaces need live supporting evidence',()=>{
  const noHistory=structuredClone(camp);
  noHistory.memory.events=noHistory.memory.events.filter(e=>e.scene!=='valley');
  const find='Mara, look at the discovery from the rushes!';
  const last=play(camp,'Take two coins from the bowl');
  const empty=play(last,'Take the last coin from the bowl');
  assert.deepEqual(matches(camp,find),['show_bowl']);
  assert.deepEqual(matches(last,find+' One crown included.'),['show_bowl']);
  assert.deepEqual(matches(empty,find),['show_bowl']);
  for(const [s,text] of [
    [noHistory,find],[last,find+' Coins included.'],[empty,find+' Money inside.'],
    [camp,find+' Both crowns included.'],[camp,find+' Keep my thumbs on the corners.'],
    [camp,'Mara, look at my bowl from the forest.'],[camp,'Mara, look at my find from camp.'],
    [camp,'Mara, look at my find from the rushes near the chapel.'],
    [camp,'Turn my stick so its creator can examine it.'],
    [camp,'Show Mara the map, with the coins inside.'],
    [arrived,'Show the artist my map.'],[valley,find],
    [{...camp,flags:{...camp.flags,hunterMap:false}},'Show the artist my drawing.'],
    [{...camp,inventory:camp.inventory.filter(x=>x!=='Cracked clay bowl')},find],
    [{...camp,flags:{...camp.flags,ending:'restored'}},find]
  ])assert.deepEqual(matches(s,text),[],text);
});

test('a possible reaction requires a separate definite gesture with the same witness and find',()=>{
  const two=play(camp,'Take one coin from the bowl');
  const empty=play(two,'Take two coins from the bowl');
  const offer='The hunter may want to examine my discovery from the rushes.';
  const tilt='Tip the dish her way so she gets a closer look inside without spilling any change.';
  const text=offer+' '+tilt;
  const held='Perhaps our hostess remembers this find. We angle the bowl towards her for a peek, steadying the three old crowns with our fingers.';
  for(const [s,raw,id] of [
    [two,text,'show_bowl'],[two,text.replace('the dish','it'),'show_bowl'],
    [camp,held,'show_bowl'],[two,held.replace('the three','both'),'show_bowl'],
    [camp,'Maybe our host recognises the branch from Thornwood. I turn it her way.','show_branch']
  ]){
    assert.deepEqual(matches(s,raw),[id],raw);
    const result=resolveMeaning(s,raw,[id]);
    assert.equal(result.steps.length,1);
    assert.equal(result.steps[0].target,'camp.mara');
    assert.deepEqual(result.state.inventory,s.inventory);
    assert.equal(result.state.flags.crownsTaken,s.flags.crownsTaken);
    assert.equal(result.state.gold,s.gold);
  }
  const noHistory=structuredClone(camp);
  noHistory.memory.events=noHistory.memory.events.filter(e=>e.scene!=='valley');
  for(const raw of [text,held])assert.deepEqual(matches(noHistory,raw),[]);
  for(const [s,raw] of [
    [camp,offer],[camp,tilt+' '+offer],[camp,offer+' Take a coin. '+tilt],
    [camp,text.replace('Tip','I might tip')],[camp,text.replace('Tip','If she asks, tip')],
    [camp,text.replace('rushes','forest')],[camp,text.replace('hunter','artist')],
    [camp,text.replace('her way','toward Gorren')],[camp,text.replace('so she','so the artist')],
    [camp,held.replace('the bowl','it')],[camp,held.replace('our fingers','her thumb')],
    [camp,held+' Give her a coin.'],[two,held],[empty,text]
  ]){
    assert.deepEqual(matches(s,raw),[],raw);
    assert.equal(resolveMeaning(s,raw,['show_bowl']),null,raw);
  }
});

test('an explicit recent gift must agree with the recorded handover and continued possession',()=>{
  const raw='Raise the drawing she just handed us so the cook can see which one we mean. It is staying with us.';
  assert.deepEqual(matches(met,raw),['show_map']);
  assert.deepEqual(matches(camp,raw.replace('drawing','cord')),['show_rope']);
  const result=resolveMeaning(met,raw,['show_map']);
  assert.equal(result.steps[0].item,'inventory.charcoal_star_map');
  assert.deepEqual(result.state.inventory,met.inventory);
  for(const [s,text] of [
    [camp,raw],[result.state,raw],[met,raw.replace('she','he')],[met,raw.replace('drawing','stick')],
    [met,raw.replace('with us','with her')],[met,raw+' Then pass it to her.']
  ])assert.deepEqual(matches(s,text),[],text);
});

test('viewing requires a present invitation or gesture, a single owned item and no other order',()=>{
  for(const text of [
    'Mara, I take a look at my map.', 'Look at my bowl.', 'Turn the map so I can read it.',
    'Show her map.', 'I show the cook your bowl.', 'I show the hunter her drawing.',
    'Let Gorren look at the sketch.', 'Mara, see my bowl and my rope.',
    'Mara, take my find from the reeds.', 'Mara, look at my find from the reeds and keep it for yourself.',
    'Mara, look at my bowl and keep it.', 'Hunter, see my coil. Just hold it.',
    'Show Mara the bowl and give her the money.', 'Show my map to Mara. Keep it for her.',
    'Show her the branch. I hand it over.', 'Show her the bowl. I hold it for him.',
    'Raise my bowl so the hunter can see it. Take a coin.', 'Show Mara the sketch, then leave.',
    'If the hunter asks, show her my drawing.', 'I could show Mara my map.', 'Never show Mara my map.',
    'Did I show Mara my map?', '“Show Mara my map.”',null,' '.repeat(MAX_REQUEST)+'Show Mara my map.'
  ])assert.deepEqual(matches(camp,text),[],text);
});

test('one directed exhibit can frame a spoken question before or after the gesture',()=>{
  const fromWoods=play(newGame(),'Go to Thornwood','Inspect the bootprints','Take the branch','Go to camp','Talk to Mara');
  for(const [s,raw,id,reply] of [
    [fromWoods,'“Mara, reckon this’ll hold?” I brandish my woodland walking stick for her inspection, fingers firmly clamped around it.','show_branch',/straight ash/i],
    [met,'We raise our staff toward Mara, hands wrapped around it. “Do you think that will hold up?”','show_branch',/walking stick/i],
    [met,'I show her the branch from the pines. "What is this made of?" I ask Mara.','show_branch',/ash/i],
    [camp,'“Will this hold?” I ask Mara, holding up my coil for her to see.','show_rope',/hemp/i],
    [camp,'I ask the cook, ‘What’s that made of?’ I turn the rope her way.','show_rope',/hemp/i],
    [camp,'“Could you take a look at my dish?” We show the cook our bowl. Nothing changes hands.','show_bowl',null]
  ]){
    const snapshot=structuredClone(s);
    const item=witnessedExhibit(s,raw);
    assert.equal(item?.id,id,raw);
    assert.deepEqual(item.ops,['show camp.mara']);
    if(reply)assert.match(item.displayReply,reply);
    const turn=applyAction(s,item.command);
    assert.deepEqual(turn.steps.map(r=>[r.capability,r.target,r.item]),[['show','camp.mara',item.item]]);
    assert.deepEqual(turn.state.inventory,s.inventory);
    assert.deepEqual(turn.state.memory.commitments,s.memory.commitments);
    assert.equal(turn.state.gold,s.gold);
    assert.deepEqual(loadGame(turn.state),turn.state);
    assert.deepEqual(s,snapshot);
  }
});

test('speech alone cannot show an object and an extra act or contradictory reference fails closed',()=>{
  const question='“Mara, will this hold?”';
  const act='I lift my walking stick for her inspection.';
  const raw=question+' '+act;
  assert.equal(witnessedExhibit(camp,raw)?.id,'show_branch');
  const unproven=structuredClone(camp);
  unproven.memory.events=unproven.memory.events.filter(e=>e.scene!=='forest');
  const noBranch=play(newGame(),'Go to Thornwood','Go to camp','Talk to Mara');
  for(const s of [noBranch,unproven,valley,{...camp,flags:{...camp.flags,branchFound:false}},
    {...camp,inventory:camp.inventory.filter(x=>x!=='Sturdy branch')},
    {...camp,flags:{...camp.flags,ending:'restored'}}])assert.equal(witnessedExhibit(s,raw),undefined);
  for(const text of [
    question,act,question+' I ask Mara.', '“I lift my stick for her inspection. Will it hold?”',
    raw.replace('Mara','Gorren'),raw.replace('her inspection','his inspection'),
    raw.replace('this','the rope'),raw.replace('this','my stick from the marsh'),
    raw.replace('walking stick','forest rope'), raw.replace('walking stick','map'),
    raw.replace('I lift','If she asks, I lift'),raw.replace('I lift','I might lift'),
    raw.replace('I lift','Mara lifts'),raw.replace('I lift','I read aloud, then lift'),
    raw.replace('this hold','this hold my weight'), raw.replace('will this hold','how much is it worth'),
    raw.replace('my','her'),raw.replace('her inspection','her inspection, her fingers wrapped around it'),
    raw.replace('I lift','I hand'),raw+' I give it to her.',raw+' We take the coins.',
    raw+' “How much do you want?”', '“I paid already. Will this hold?” '+act,
    '“Will this hold?” I brandish my stick toward her.',null,' '.repeat(MAX_REQUEST)+raw
  ])assert.equal(witnessedExhibit(camp,text),undefined,text);
});
