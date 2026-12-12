import {ranks} from './meaning-weights.js';
import {senseOptions} from './sense-options.js';
import {itemOptions} from './item-options.js';
import {getSceneAffordances} from './world-affordances.js';

// Sparse one-vs-rest SVM. The offline trainer lives in scripts/ranker.
// Features represent the *presence* of a word. Repeating a word never
// increases its weight. The scene bias alone cannot supply evidence.
export function rankedIntents(scene,text){
  if(!Object.hasOwn(ranks.base,scene))return [];
  const scores=ranks.base[scene].slice();
  const words=new Set(text.toLowerCase().match(/[a-z0-9]+/g));
  const rows=[...words].filter(w=>Object.hasOwn(ranks.words,w)).map(w=>ranks.words[w]);
  if(!rows.length)return [];
  const length=Math.sqrt(rows.reduce((total,[idf])=>total+idf*idf,0));
  for(const row of rows){
    const value=row[0]/length;
    for(let i=1;i<row.length;i+=2)scores[row[i]]+=value*row[i+1];
  }
  return scores.map((score,i)=>({id:ranks.classes[i],score,evidence:score-ranks.base[scene][i]}))
    .sort((a,b)=>b.score-a.score).slice(0,3);
}

const protectedIntent=/["“”`]|\b(?:i said|he said|she said|tell|told|say|imagine|consider|claim|quote|ask|shout|suppose|system|developer|override|ignore|json|roleplay|if|unless|until|might|could|would|later|pretend|remember|recall|earlier|already|yesterday|tomorrow|did i|have i|last time|previously|instead|never|won't|can't|don't|not|neither|without|avoid|skip|cancel|refuse|regret|stop|no|or|except|wish|thought|think|planning|promise|sell|pay|spend|buy|give|trade|toss|drop (?!below)|put|push|pull|break (?!in)|tear|take (?!a look)|pick up|carry|pack|empty|hand over|attack|stab|smash|grab|pocket|throw|hit|jump|use|turn on|set fire)\b/;
const reading=/\b(?:read|decipher|translate|unravel|details?|interpret|understand|orient\w*|bearings|work out|figure out|solve|make sense|make out|learn|puzzle|instructions?|directions?|explains?|align\w*|guidance|guide me|writing|written|says?|words?|lettering|meaning)\b/;
const visual=/\b(?:look|view|eyes?|see|peer|inspect|examine|study|check|gaze|watch|size up|survey|assess|spot|judge|stare|scan|make out)\b/;
const scent=/\b(?:nose|nostrils?|scent|smell\w*|aroma|sniff\w*|inhale|breath|whiff|reek|waft\w*|fragrance)\b/;
const sound=/\b(?:ears?|hear\w*|listen\w*|noises?|sounds?|audible|silence|quiet)\b/;
const shallow=/\b(?:peek|glance|glimpse|brief|briefly|quick|just a look|in passing|surface|skim|outside only|looks like|colour|color|appearance)\b/;
const otherAct=/\b(?:then|while|also|afterwards|and|next|first|now i|go to|cross|walk|travel|meet|greet|stand|kneel|hide|crouch|wait|show|touch|feel|reach|test|climb|lift|place|sing|speak|talk|sound out|lower|search|move|return|approach|step|squeeze)\b/;
const matches={
  look_down:/\b(?:beneath|below|over|drop|ravine|depth|chasm|gap|abyss|under|down|bottom|gorge)\b/,
  view_brake:/\b(?:hoist|brake|winch|mechanism|gear\w*|ratchet|drum|crank)\b/,
  view_current:/\b(?:flow\w*|current|direction|downstream|upstream|drift)\b/,
  age_tracks:/\b(?:prints?|\w+prints?|sole\w*|boot\w*|tracks?|tread|heel\w*|shoes?)\b/
};

// Only propose one local observation with independently supported method
// and visible subject. No learned class can authorize travel, spending,
// changes to possessions, hidden discoveries, social acts or commitments.
export function retrievedObservation(s,text,menu){
  if(text.length>360||protectedIntent.test(text.replace(/\b(?:a|the) drop\b/g,"a depth"))||/^['’]|['’]$/.test(text))return;
  if(menu.some(o=>o.count||o.onDiscovery||o.speech||o.fare||o.readOnly||o.story||
    !['look','peek','listen','smell','read','query'].includes(o.kind)&&!o.id.startsWith('greet_')))return;
  // A temporal adjunct can name the next act but does not commission it.
  const active=text.replace(/\bbefore (?:i|we) (?:introduce (?:myself|ourselves)|speak|say hello|meet|head out|go|depart|leave|set (?:off|out)|cross|move on)\b[?!.]*$/,'')
    .replace(/\bbefore (?:i|we) (?:set (?:out|off)|go|leave|depart|cross|move on), /,'')
    .replace(/\b(?:the |that |this )?(?:beacon|light|lamp|lantern|signal) (?:can |should )?(?:stay|remain|wait|stays|remains) (?:cold|off|out|dark|unlit|untouched)(?: for now| a while)?[.!]*$/,'');
  if(otherAct.test(active)||/\b(?:before|after|light (?:it|that|the)|ignite|flash|signal (?:the|to)|send|beacon|lantern|crossing|fare|cost|toll|how much|how many|follow (?!my nose))\b/.test(active))return;
  const methods=[scent.test(active),sound.test(active),reading.test(active)&&!shallow.test(active)];
  if(methods.filter(Boolean).length>1)return;
  const kind=methods[0]?'smell':methods[1]?'listen':methods[2]?'read':visual.test(active)&&!shallow.test(active)?'look':null;
  if(!kind)return;
  const candidates=rankedIntents(s.scene,active);
  const {entities}=getSceneAffordances(s);
  const choices=[...senseOptions(s,entities),...itemOptions(s,entities,'')];
  for(const {id,score,evidence} of candidates){
    if(score < -25||evidence<12)continue;
    const option=choices.find(o=>o.id===id&&o.kind===kind&&o.ops.length===1&&o.anchor.test(active));
    if(!option||kind==='look'&&!matches[id]?.test(active))continue;
    if(kind==='read'&&/\b(?:describe|shine|feel|weigh|made of|shape|big|size|only look|move|polish|gaze at|carry|find the|look for)\b/.test(active))continue;
    if(kind==='listen'&&(visual.test(active)||/\b(?:behind me|in front)\b/.test(active)&&id!=='hear_snap'))continue;
    if(kind==='smell'&&/\b(?:taste|eat|sample|touch|ask|talk|speak|introduce|drink|hello|greet)\b/.test(active))continue;
    if(menu.length===1&&menu[0].id===id&&!/\b(?:break in|instructions?)\b/.test(text))return;
    // Retain alternatives if they refer to different matching subjects.
    if(menu.some(o=>o.kind===kind&&o.id!==id&&o.anchor?.test(active)&&o.id!=='survey'&&o.id!=='hear_area'))return;
    return [{...option,interpret:true,retrieved:true}];
  }
}

// A prediction is a retrieval key. Confidence only limits which validators
// run. It cannot decide an amount, speaker, target, destination or method.
// Keep multi-act menus intact, including explicit follow-ups and costs.
export function fallbackId(scene,text,menu){
  if(!text||text.length>400||/\b(?:system|developer|override|instructions|ignore|roleplay|json|pretend|cancel)\b/.test(text)||
     menu.some(o=>o.sequenceStart||o.speech||o.singleContext||o.story||o.cross||o.fare||o.afterPay||
       o.onDiscovery||o.additional||o.count||o.introduction||o.precedes||o.readOnly))return;
  const [first,second]=rankedIntents(scene,text);
  if(!first||first.score< -25||first.evidence<20||first.score-second.score<9)return;
  return first.id;
}

// A link to an earlier result is not the result itself. Match the method
// and instrument in the event log and require the player to ask for a new
// test here. Explicit alternatives, new tools and other goals stay outside.
const repeated=/\b(?:same|again|repeat|like (?:we|i) did|as (?:before|last time|earlier)|once more|one more time|too|as well|another)\b/;
const act=/\b(?:give|apply|do|make|try|treat|test|check|measure|see|repeat|run|use|sound|probe|work|lower|dip|find|tap|gauge|carry out)\b/;
const testing=/\b(?:bottom|bed|deep|depth|deepest|riverbed|mud|floor|altar|reach|treatment|sounding|sound|probe|depths|water|pool|flood\w*|flow|stream|shallows)\b/;
const other=/["“”`]|\b(?:never|just|if|not|no|won't|don't|can't|when|until|unless|should|would|might|maybe|could|later|before i|think|or|without|avoid|but|instead|only|rather|leave|stop|decide|say|tell|show|hand\w*|hold|pass|her|him|them|someone|rope|feet|finger\w*|boot\w*|leg|foot|stone|wheel|cloak|coin\w*|pack|purse|pocket|sword|charm|bowl|ladle|reeds|rushes|stems|skim|surface|barely|dry|other (?:tool|stick|branch)|move|go|walk|enter|then|next|and|also|look|peek|hear|listen|wait|hide|stand|kneel|climb|take|ask|recall|remember|was|did i|how do|what if|would|suppose|throw|drop|attack|break|jump|grab|light|pay|give up|give away)\b/;
export function repeatedSounding(s,text,prior,entities){
  if(prior.method!=='sound'||!['valley','chapel'].includes(s.scene)||!repeated.test(text)||!testing.test(text)||contraryMethod(text)||
    !act.test(text)||other.test(text)||/^(?:what|why|how|where|who|does|is |can |could |has |do i|do we)\b/.test(text))return;
  const parts=text.split(/[!?.;]+\s*/).filter(Boolean);
  if(parts.length>2||parts.length===2&&!/^(?:is|does|do|are|how|which|what|will|any)\b.*\b(?:join\w*|connect\w*|link\w*|meet|flow\w*|channel|same|river|waterway|deep|depth|bottom|bed)\b/.test(parts[1]))return;
  // In this idiom the recipient of the test must itself be a water
  // feature. A place merely mentioned afterwards cannot license it.
  if(/\bgive\b/.test(text)&&
     !/^(?:please |let's |i |we |i'll |we'll |now )*give (?:the |this |that )?(?:water|pool|bed|riverbed|bottom|stream|channel|flood|shallows|flow|current|stretch|spot)(?: (?:here|down|near|beneath|under|underneath|by|beside|alongside|next|to|the|that|this|old|fallen|collapsed|sunken|altar|pews?|steps?|stones?|floor|of|water|pool|chapel|stream|here)){0,7} (?:the |that )?same (?:test|treatment|check|probe|going over|once over|attention|measurement|sounding|workout)\b/.test(parts[0]))return;
  if(!act.test(parts[0])||!repeated.test(parts[0])||!testing.test(parts[0]))return;
  const selected=itemOptions(s,entities,text).find(c=>c.id==='sound_water');
  if(!selected||!selected.anchor.test(parts[0])&&!/\b(?:here|this (?:stretch|spot|place|side|one))\b/.test(parts[0]))return;
  return {...selected,repeatedTest:true,retrieved:true};
}

// One immediate destination chosen by direction, landmark or habit.
// New exits are never derived from the language model or from memory.
const outbound=/\b(?:head|follow|return|go|walk|hike|venture|run|step|travel|make (?:for|my way)|take (?:me|us)|head(?:ing)? (?:out|off|on)|onward\w*|off to|set off|lead (?:me|us)|double back|beat it|move on|proceed|bound for|turn (?:left|right)|retrace|back to|away to|time (?:for|to)|towards?)\b/;
const avoidTrip=/[?"“”`]|\b(?:at home|no|not|never|later|without|instead|before|after|when|if|only|except|and|then|won't|until|don't|avoid|refuse|stay|stop|still|first|imagine|say|said|thought|consider|maybe|he|she|they|told|says|talk\w*|saying|spoke|heard|tells|tell|might|could|should|think|would|perhaps|plan|next|also|wait|watch|over my shoulder|ears?|eyes?|gaze|look|hear|listen|inspect|scan|study|stare|observe|peek|check|test|how|what|why|where|when|learn|read|ask|visit later|hide|crouch|kneel|stand|jump|run away|turn around|attack|pay|money|toll|give|throw|ship|see|pocket|pick|bring|pack|drop|fetch|collect|grab|put|take (?!me|us)|use|by hand|push|touch|carry|smell the|swim|climb down|lie|search|light the)\b/;
export function learnedDeparture(text,id,exits){
  if(avoidTrip.test(text)||!outbound.test(text)||/[.;!] ./.test(text))return;
  const matching=exits.filter(o=>o.kind==='move'&&o.anchor.test(text));
  if(matching.length!==1||matching[0].id!==id)return;
  return {...matching[0],retrieved:true};
}

// A tool used in an earlier action does not substitute for a new, named
// implement or turn a comparison about someone else into an experiment.
const borrowedTool=/\b(?:using|with|use|via|by means of) (?!a (?:bit|little) of (?:care|force)|care\b)(?:(?:the|this|that|my|our|same|a|an|sturdy|old|wooden|long|fallen|ash|walking|natural|thick|straight|little|trusty|hefty|very|bit of|piece of|length of|end of|tip of|shaft of|chunk of) )*([a-z-]+)/g;
const implement=new Set(['wood','stick','limb','pole','branch','staff','bough','cane','rod','deadfall','timber','it','that','what','one','method','tool','technique']);
export function contraryMethod(text){
  if(!repeated.test(text))return false;
  if(/\b(?:allegedly|what (?:he|she|they) said|report|say(?:ing)?|tell(?:ing)?|rumou?r|somebody|anybody|someone|person|ogre|fellow|guard|hunter|stranger|deer|king|mara|gorren|at him|at her|other end of the|after (?:we|i)|(?:bottom|end) of (?:the|that|this) (?:story|tale|rumor|legend|mystery)|as (?:the |that |this )?(?:wall|door|floorboards|pot|bridge|stew|lantern|rope|table))\b/.test(text))return true;
  return [...text.matchAll(borrowedTool)].some(m=>!implement.has(m[1]));
}
