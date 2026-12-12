import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,loadGame} from '../game.js';
import {evidenceDisplay} from '../meaning-display.js';
import {socialOptions} from '../social-options.js';
import {getSceneAffordances} from '../world-affordances.js';
import {MAX_REQUEST} from '../campaign.js';

const play=(s,...orders)=>orders.reduce((state,order)=>loadGame(applyAction(state,order).state),s);
const valley=play(newGame(),'Go to the valley','Inspect the reeds','Take the bowl');
const arrived=play(valley,'Go to the road','Go to Thornwood','Take the branch','Go to camp');
const camp=play(arrived,'Talk to Mara','Ask Mara for rope');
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
