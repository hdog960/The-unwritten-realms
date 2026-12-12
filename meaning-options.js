// Candidate meanings come from the current world. Only their public names
// and intent descriptions leave the browser. Commands and answers stay local.
import {senseOptions} from './sense-options.js';
import {itemOptions} from './item-options.js';
import {socialOptions} from './social-options.js';
import {getSceneAffordances} from './world-affordances.js';
import {routeStatus} from './world-bible.js';
import {routeConflict} from './route-language.js';
import {remaining} from './region-rules.js';

const poses=[
  ['crouch','lower into a crouch or kneel','Crouch',/\b(?:kne\w*|haunches|bend|bent|low\w*|duck|squat\w*|crouch\w*|hunker\w*|stoop|sinking|sink|down|heel\w*|knees?)\b/],
  ['stand','stand up from a low posture','Stand up',/\b(?:feet|stand\w*|rise|upright|straighten|standing|up|height)\b/],
  ['lie_down','lie flat on the ground','Lie down',/\b(?:ground|lie|lay|prone|belly|stomach|flat|sprawl|down)\b/],
  ['ready','raise defensive guard, no equipment','Raise my guard',/\b(?:guard|brace|braced|ready|defen\w*|prepare|alert|vigilant|stance|trouble)\b/],
  ['relax','lower guard','Lower my guard',/\b(?:relax|guard|ease|lower|defen\w*|stand down)\b/]
];
const roads={
  forest:['forest',/\b(?:pines?|wooded|woods?|woodland|trees?|forest|timber|thorn ?wood|trail|straight ahead)\b/],
  crossroads:['road',/\b(?:fork|hollow|crossroads?|road|junction|back|return|split)\b/],
  valley:['valley',/\b(?:valley|mist\w*|fog\w*|bells?|chimes?|ringing|tolling|left|reeds?|marsh)\b/],
  bridge:['bridge',/\b(?:bridge|right|crossing|toll|span|ogre|gorren)\b/],
  fortress:['keep',/\b(?:keep|castle|fortress|citadel|ruins?|across|cross|other side|far side|stronghold)\b/],
  chapel:['chapel',/\b(?:ruins?|chapel|church|bell\w*|tolling|ringing|shrine|altar|sanctuary)\b/],
  camp:['camp',/\b(?:camp\w*|smok\w*|plumes?|fire|haze|wisp\w*|mara|hunter|downhill|down the slope)\b/],
  tower:['tower',/\b(?:tower|watchtower|starwatch|climb|boots?|prints?|\w*prints|tracks?|uphill|trail|up the slope)\b/],
  sluice:['Bellrace',/\b(?:bellrace|sluice|waterway|passage|tunnel|steps|hidden stair)\b/],
  vault:['vault',/\b(?:vault|underground|below|downstairs|hatch|spiral stair)\b/]
};
const via={
  'crossroads.valley':'left fork, bell in the mist','crossroads.bridge':'right fork',
  'crossroads.forest':'woodland trail into pines','forest.camp':'toward smoke downhill',
  'forest.tower':'along bootprints uphill','valley.chapel':'beside the water',
  'bridge.fortress':'across the toll bridge','fortress.vault':'down through hatch'
};
const travel=/\b(?:go|move|walk|follow|pursue|head|cross|reach|enter|climb|descend|ascend|take|travel|make|set|return|back|hike|trek|continue|carry on|through|towards?|off|stride|leave|bound|into|toward|downhill|uphill|race|over|lead|leads|end up|brings?|where|leaving|venture|step|check out|down|up|to|after|out|visit|approach|trail|try|rush|sprint|hurry|push|slip|creep|sneak|advance|wander|march|tracking|trace|track|find|way|path|route|runs?)\b/;
const negative=/\b(?:against|cancel|scrap|forget about|hold off on|decide not to|don't|do not|cannot|can't|shouldn't|wouldn't|won't|will not|not|never|no|without|avoid|before|instead of|rather than|except|unless|until|but not|refuse to|refrain from)\b/;
const question=/\b(?:where|whether|how|which|what|why|is there|could i|does|can i|would|if|might|should|can we|will|are there|is it|wonder|tell me)\b|\?/;
const reference=/\b(?:they|them|those|these|it|its|that one|that|there|the same|whatever|which one|this)\b/;

function localOptions(s,entities,text){
  const options=[];
  for(const [action,label,command,anchor] of poses){
    options.push({id:action,kind:'pose',label,command,anchor,ops:[action+' self']});
  }
  const cover=entities.find(e=>e.visible&&e.kind==='cover'&&e.capabilities.includes('conceal'));
  if(cover)options.push({id:'hide',kind:'pose',command:'Hide',ops:['conceal '+cover.id],
    label:'hide behind '+cover.label,anchor:/\b(?:cover|conceal\w*|hide|hiding|shelter|behind|hidden|out of sight|unseen|tuck|vanish|screen|shadows?|cower)\b/});
  if(!travel.test(text)&&!question.test(text))return options;
  for(const e of entities){
    if(!e.visible||e.kind!=='route'||!e.capabilities.includes('move'))continue;
    const dest=e.id.slice(6),road=roads[dest];
    if(!road)continue;
    const cue=entities.find(x=>x.id===s.flags.focusId&&x.routeTarget===e.id&&x.visible);
    const viaName=via[s.scene+'.'+dest];
    const viaText=viaName?' ('+viaName+')':'';
    const anchor=cue&&reference.test(text)?reference:road[1];
    const status=routeStatus(s,s.scene,dest);
    if(question.test(text)){
      const block=status==='guarded'?' Gorren still bars the crossing.':status==='locked'?' The way is still locked.':'';
      options.push({id:'way_'+dest,kind:'query',label:'where route leads: '+road[0]+viaText,
        anchor,ops:[],answer:'That path leads to '+e.label.replace(/^The /,'the ')+(viaName?' — '+viaName:'')+'.'+block});
    }
    if(!travel.test(text)||status!=='open'||dest==='vault'&&!s.flags.vaultOpen)continue;
    const command='Go to the '+road[0];
    options.push({id:'go_'+dest,kind:'move',label:'travel to '+road[0]+viaText,
      anchor,command,ops:['move '+e.id]});
  }
  return options;
}

// Keep the original sentence for interpretation. Extract the affirmative
// portion separately to check permission for a change in the world.
export const normalize=raw=>raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
export function affirmations(text){
  return text.split(/(?:[.?!;,]+\s+|\s+(?:and then|then|but|and|while)\s+)/)
    .map(x=>x.split(negative)[0].trim()).filter(Boolean);
}
// Direction words can apply to a gaze, not just to a journey. Constrain
// methods with a positive verb and reject contrary methods before sampling.
const depart=/\b(?:go|move|walk|strike out|make (?:for|my way|a beeline)|head (?:for|over|back|up|down|off|to|towards?|into)|cross|travel|wander|take (?:the |that )?(?:trail|path|fork|road|way)|step|enter|venture|descend|ascend|climb|leave|depart|continue|backtrack|turn (?:left|right)|approach|return|stride|hike|hurry|race|rush|sprint|trek|slip|advance|traipse|march|set (?:off|out)|proceed|press on|follow|trace|chase|pursue|going|toward the|off to)\b/;
const eye=/\b(?:gaze|eyes?|sight|look\w*|peer\w*|spot|peek\w*|glanc\w*|view|see|visually|squint|scan|watch|stare)\b/;
const earsOnly=/\b(?:listen\w*|ears?|hear\w*|audible)\b/;
export const takeVerb=/\b(?:take|pick|pocket|purse|stash|stow|scoop|gather|recover|bring|keep|carry|pack|bag|claim|grab|lift|retrieve|fish|put|slip|save|collect|extract|tuck|acquire|pluck|nab|remove|pull|snag|hoist|sweep|secure|squirrel|sling|raise|mine|hold on to|hang on to|help myself|come with|coming with|comes with|get|pry)\b/;
const study=/\b(?:learn|read\w*|stud\w*|work out|make (?:out|sense)|examin\w*|inspect\w*|align\w*|unfold|open|unroll|spread|figur\w*|meaning|means?|says?|mark\w*|letter\w*|write|writing|written|words?|tell|decode|deciph\w*|interpret|understand\w*|pore|translat\w*|trace|symbols?|script\w*|carv\w*|message|direct\w*|landmarks?|place\w*|locations?|consult|check|line up)\b/;
export const glimpse=/\b(?:glanc\w*|peek\w*|peep\w*|brief\w*|passing|glimpse|fleeting|cursory|quick (?:look|glance)|from (?:here|afar|a distance)|momentary|at a distance)\b/;
export const hearing=/\b(?:hear\w*|ear[s]?|sound\w*|listen\w*|audible|noise\w*|by ear|silence)\b/;
const branch=/\b(?:branch|staff|stick|bough|wood|pole|rod|cane|twig|limb)\b/;
const request=/\b(?:have|get|obtain|borrow|spare|give|giv\w*|pass|lend|loan|use|share|sell|trade|buy|let me|supply|part with|hand|draw|make|sketch|copy|need|want|ask\b.*\bfor|request|take along|for me|any chance|like|carry|offer|accept|can i|may i|could i)\b/;
export function coinCount(s,text){
  const n=remaining(s.flags);
  const numbers={one:1,two:2,three:3,single:1,both:2,pair:2,couple:2};
  const read=x=>numbers[x]||Number(x);
  if(/\b(?:zero|none|no coins?|no crowns?|four|five|six|seven|eight|nine|ten|dozen|half|some|few|couple more|a second|another|several|or more|at least|up to|[4-9]|\d{2,})\b/.test(text))return null;
  // A fronted description of the available pool is not the amount to
  // remove. Bind quantities within the pickup clause. Reject conflicts.
  const action=takeVerb.exec(text);
  if(action&&action.index>0){
    const lead=text.slice(0,action.index);
    if(/(?:^\s*(?:out )?(?:of|among|from)|\b(?:there are|holds|contains))\b/.test(lead)&&
       !/\b(?:leave|leaving|except|apart from|all but|only|just)\b/.test(lead))
      text=text.slice(action.index);
  }
  const leave=/\b(?:leave|leaving|keep(?:ing)?(?= [^,;.!]*\b(?:in (?:the |that )?(?:dish|bowl)|behind|there|untouched)\b)|except|apart from|all but) (?:the )?(?:other |last )?(one|two|three|[123]|a single)\b/.exec(text);
  const first=leave?text.slice(0,leave.index):text;
  const target=first.split(/\b(?:of|from|out of) (?:the |those |these |my )?(?:three|two|[23])\b/)[0];
  const amounts=target.match(/\b(?:one|two|three|[123]|both|single|pair|couple)\b/g)??[];
  if(amounts.length>1)return null;
  const amount=amounts[0];
  if(leave&&/\b(?:one|two|three|[123]|both|single|pair|couple)\b/.test(text.slice(leave.index+leave[0].length))){
    const later=text.slice(leave.index+leave[0].length);
    if(!takeVerb.test(later)||coinCount(s,later)!==n-read(leave[1].replace('a ','')))return null;
  }
  const count=amount?read(amount):leave?n-read(leave[1].replace('a ','')):
    /\b(?:a|an) (?:single |old )?(?:coin|crown)\b/.test(text)?1:
    /\b(?:all|every|rest|remaining|contents|coins|crowns|money|them)\b/.test(text)?n:null;
  return count>0&&count<=n&&(!leave||count+read(leave[1].replace('a ',''))===n)?count:null;
}

// Treat availability as a question even when "spare" describes an item.
const stock=/\b(?:how (?:much|many|long)|what (?:kind|sort|size|length)|(?:do you|does (?:she|mara|the hunter)) (?:still )?(?:have|own|carry|possess)|(?:if|whether) (?:you|she|mara|the hunter) (?:have|has|carries|carry|owns)|(?:got|have you) (?:a |any |some )?spare|is there|can i see)\b/;
const gift=/\b(?:spare (?:me|us|a |the |some |any )|(?:you|she|mara) (?:could |can |would )?spare|hand me|pass me|let me have|lend|give me|borrow|make me|draw me|could i have)\b/;

function permission(s,o,text,positive){
  const focused=o.ops[0]?.split(' ')[1]===s.flags.focusId;
  if(!o.anchor.test(text)&&!(focused&&reference.test(text)&&['look','peek','listen','read'].includes(o.kind)))return false;
  if(s.scene==='camp'&&gift.test(positive)&&
     /\b(?:maps?|copy|rope|hemp|coil|cord\w*)\b/.test(positive)&&
     ['view_hunter','view_charts','greet_mara','meet_mara'].includes(o.id))return false;
  if(o.kind==='query'){
    if((o.id==='ask_rope'||o.id==='ask_map')&&!stock.test(text)&&gift.test(positive))return false;
    return true;
  }
  const material=['move','take','light','request','talk','probe','skim','search','show'].includes(o.kind);
  const hypothetical=/\b(?:what if|what would|suppose|imagine|pretend|might|would i|should i|were i|if i|if we|only if|unless|when i|in case|planning to|plan to|thinking (?:about|of))\b/.test(text);
  if(material&&/\b(?:changed? my mind|think better of (?:it|that)|on second thought|decide(?:d)? against|cancel(?:led)?|back out|stop short|call (?:it|that) off)\b/.test(text))return false;
  if(material&&(hypothetical||!o.anchor.test(positive)))return false;
  if(hypothetical&&(o.kind!=='pose'||!o.anchor.test(positive.split(/\bif\b/)[0])))return false;
  if(material&&!['request','show'].includes(o.kind)&&
     /^(?:if|would|where|what|which|how|why|could|should|can|is|was|are|do|did|does|will|am|may)\b/.test(text))return false;
  if(o.kind==='pose'){
    if(o.id==='hide'&&!/\b(?:cover|shelter|slip behind|conceal\w*|hide|hiding|hidden|tuck|shadows?|out of sight|unseen|duck behind|screen|cower)\b/.test(positive))return false;
    if(o.id==='stand'&&/\b(?:up the|stand (?:still|guard|watch)|head up|up to|look up|it up|things up|pick up|light up|back up if)\b/.test(positive))return false;
    if((o.id==='crouch'||o.id==='lie_down')&&/\b(?:look|peer|head|gaze|go|way|right) down\b/.test(positive)&&!/\b(?:knee|lower myself|crouch|lie|squat|down low)\b/.test(positive))return false;
    return o.anchor.test(positive)&&!/^if\b/.test(text);
  }
  if(['look','peek','search','read','wait'].includes(o.kind)&&earsOnly.test(positive)&&
    !eye.test(positive.replace(/\b(?:my )?eyes (?:stay|remain|closed|shut|fixed|forward)\b/g,''))&&
    !/\b(?:study|examine|inspect|read|check|spin|turn|search|investigate|wait|watch)\b/.test(positive))return false;
  if(o.kind==='take'&&!o.count&&/\b(?:one|two|three|[123]|a|single) (?:old )?(?:coins?|crowns?)\b/.test(positive)&&
    !/\b(?:with|containing|holds|holding|inside|still in)\b/.test(positive))return false;
  if(o.kind==='take'){
    if(!takeVerb.test(positive)||/\b(?:leave|keep) (?:it|that|them|the \w+) (?:there|here|alone|in place|untouched)|\b(?:her|his|their|your) (?:pouch|pocket|pack|bag|purse)\b/.test(text))return false;
    if(o.count)return coinCount(s,text)===o.count&&/\b(?:coin\w*|crown\w*|money|contents|gold|change|them|both|pieces?)\b/.test(positive);
    return !/\b(?:take (?:a |another |one )?(?:\w+ )?look|take my time|take in|pick out|hold off|keep (?:my|an) (?:eye|ear))\b/.test(positive);
  }
  if(o.kind==='move')return depart.test(positive)&&
    (!question.test(text)||/\b(?:curious|wondering|want to know)\b.*\b(?:i|we) (?:go|follow|head|walk|set)\b/.test(text))&&
    (!eye.test(positive)||/\b(?:go|walk|head for|head to|travel|move|enter|climb|approach|run)\b/.test(positive))&&
    !/\b(?:(?:stay(?:ing)?|remain(?:ing)?) (?:here|put|at|by|on|in|behind|where|near)|stop (?:before|and|at|myself)|keep my distance|without (?:moving|leaving)|from (?:here|afar|a distance)|with my eyes|visually|in my mind)\b/.test(text);
  if(o.kind==='talk')return /\b(?:introduce|introductions|meet|talk|speak|chat|conversation|converse|acquainted)\b/.test(positive);
  if(o.kind==='request')return request.test(positive)&&!stock.test(text)&&
    (gift.test(positive)||!/\b(?:a|any|some|your|her|the) spare\b/.test(positive)||/\b(?:ask .* for|please|i (?:need|want)|for me)\b/.test(positive));
  if(o.kind==='show')return /\b(?:show|offer a look|present|display|flash|reveal|brandish|hold\b.*\b(?:up|out|towards?|for)|let\b.*\b(?:see|look|examine|inspect))\b/.test(positive)&&
    !/\b(?:sell|trade|give|hand over|pay|conceal\w*|hide|hid\w*|out of (?:\w+['s]* )?(?:sight|view)|away from|behind|unseen|secret|private|can't see|cannot see)\b/.test(text);
  if(o.kind==='light')return /\b(?:light(?:ing)? (?:it|that|this|the|a|up)|kindle|set .* (?:alight|ablaze)|fire (?:it |the \w+ )?up|ignite|burn|spark|put .*flame|send (?:the |a )?signal|signal (?:the |to )|shine|torch|illuminate|touch .* (?:flame|fire))\b/.test(positive)&&!/\b(?:unlit|lit yet|leave|later|alone|off|can wait)\b/.test(text);
  if(o.kind==='probe'||o.kind==='skim'){
    if(!branch.test(positive)||/\b(?:lost|missing|empty handed|without my|with my (?:hand|finger|foot|toe))\b/.test(text))return false;
    return o.kind==='skim'? !/\b(?:deep|bottom|as far|full depth)\b/.test(positive):
      !/\b(?:skim\w*|barely|surface|shallow|only the tip)\b/.test(text)&&/\b(?:depth|deep|bottom|feel|reach|sound|probe|sink|plunge|push|measure|gauge|test|down)\b/.test(positive);
  }
  if(o.kind==='read')return !glimpse.test(positive)&&study.test(positive)&&
    !/\b(?:don't|not|without|before|never|avoid) (?:read\w*|deciph\w*|stud\w*)\b/.test(text);
  if(o.kind==='search')return /\b(?:hands?|fingers?|push|part|separate|spread|comb|search|rummage|rake|pull|sift|feel|sweep|move|shift|dig|clear|brush|pry|wade)\b/.test(positive)&&
    !/\b(?:without (?:touch|disturb|mov)|hands off|leave .* alone)/.test(text);
  if(o.id==='study_reeds'||o.id==='study_bowl')return !glimpse.test(positive);
  if(o.kind==='wait')return !/\b(?:eyes (?:closed|shut)|don't turn|not looking|ears only)\b/.test(text);
  return true;
}

export function meaningOptions(s,raw){
  const text=normalize(raw),positive=affirmations(text).join(' ');
  const {entities}=getSceneAffordances(s);
  const conflict=routeConflict(s,raw,entities);
  const choices=[...localOptions(s,entities,text),...senseOptions(s,entities),...itemOptions(s,entities,raw),...socialOptions(s,entities)];
  return choices.filter(o=>(!conflict||o.kind!=='move')&&permission(s,o,text,positive));
}
