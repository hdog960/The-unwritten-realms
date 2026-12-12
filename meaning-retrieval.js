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
