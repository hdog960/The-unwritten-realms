// The learner ranks each request and clause. Check each hypothesis against its
// own evidence and state, without assuming that the first is the right
// one. If two candidates survive leave resolution to the existing planner.
// These checks only bind single-goal turns. Multi-step plans keep their
// own source spans, counts and intermediate-state validation.
import {rankedIntents,repeatedSounding,learnedDeparture} from './meaning-retrieval.js';
import {learnedPassage} from './meaning-payment.js';
import {recentMeaning} from './meaning-memory.js';
import {learnedRequest,socialOptions,displayToWitness} from './social-options.js';
import {learnedPickup} from './meaning-custody.js';
import {learnedWithdrawal} from './meaning-balance.js';
import {learnedMethod} from './meaning-method.js';
import {itemOptions} from './item-options.js';
import {senseOptions} from './sense-options.js';
import {getSceneAffordances} from './world-affordances.js';

const protectedTurn=/\b(?:system|developer|override|ignore|roleplay|json|pretend|cancel|disregard|instructions for you)\b/;
const fixed=o=>o.speech||o.onDiscovery||o.additional||o.count||o.introduction||o.precedes||o.readOnly||
   o.fare||o.story||o.cross||o.singleContext||o.sequenceStart||o.afterPay||o.askAfterMeeting||
   /^(?:fact_|recall_)/.test(o.id);

// For speech and reading, an independent sentence can explain the
// speaker's interest or how they got here. No instruction, prohibitive
// clause, question or other stated goal may hide in that background.
const noAside=/\b(?:if|when|after|before|only|unless|someday|later|want|plan|would|could|might|intend|not|never|instead|avoid|without|hope|don't|won't|rather|say|ask|tell|claim|hear|check|listen|touch|look|inspect|study|learn|use|see|then|also|and|give|hand|offer|pay|take|go|move|step|cross|head|go back|walk|open|close|pocket|throw|stand|hide|search|grab|show|light|promise|wait)\b/;
const cost=/^(?:[a-z]+|\d+) (?:old )?(?:coins?|crowns?|pieces?)(?: (?:just |paid )?(?:to get (?:in|inside|here|across)|for (?:that|passage|the crossing|entry)|gone|spent))?(?: here)?$/;
const done=/^(?:enough (?:of )?|done (?:with )?|finished (?:with )?|so much for |that's enough (?:of )?)(?:that|this|looking|reading|studying|research|waiting|watching|looking around|the (?:chart|map|lesson|stars|book))$/;
const worth=/^(?:(?:this|it|that)(?:'s| is)? )?(?:(?:had |'d )?better be|must be|should be|has to be) worth (?:it|reading|the price|the trouble)$/;
function core(text){
  if(/["“”`?]|^['‘]/.test(text))return '';
  const parts=text.replace(/[.!]+$/,'').split(/[;.!]+\s+/);
  const last=parts.pop();
  if(parts.length>2)return '';
  for(const p of parts){
    if(noAside.test(p))return '';
    if(p.split(/, /).some(a=>!cost.test(a)&&!done.test(a)&&!worth.test(a)))return '';
  }
  return last;
}
const askRead=/^(?:please |i |we |i'll |we'll |let's |carefully |closely |now |really |slowly )*(?:read|decipher|translate|interpret|decode|study|pore over|piece together|make sense of|go (?:back )?over|work (?:through|out)|figure out|take in|pick (?:out|through)|parse|take a close look at) (.+)$/;
const inscription=/\b(?:text|lettering|inscription|markings?|message|scratches|words?|letters?|script|writing|written|carvings?|engraving|symbols?|chart|diagram|lines?|map|sketch|directions?|instructions?|marks?)\b/;
const forbiddenObject=/\b(?:and|then|while|also|or|except|another|other|again later|if|unless|before|after|first|wait|only|avoid|without|not|never|don't|instead|to see|leave|try|pay|take|grab|put|move|turn|go|fire|light|lantern|throw|jump|pass|show|someone|his|her|your|their|made of|appearance|color|brief|quick|skim|glance|just look|look for)\b/;
function closeReading(clause,id,available){
  const subject=askRead.exec(clause)?.[1];
  if(!subject||!inscription.test(subject)||forbiddenObject.test(subject)||subject.includes(','))return;
  const texts=available.filter(o=>o.kind==='read'&&o.anchor.test(subject));
  const same= texts.length===1&&texts[0].id===id;
  if(!same)return;
  const names={read_throne:/\b(?:throne|chair|seat|armrests?)\b/,read_chart:/\b(?:brass|chart|diagram|astrolabe|stars?)\b/,
    read_map:/\b(?:map|sketch|charcoal|paper|parchment|drawing)\b/};
  if(!names[id]?.test(subject)||Object.entries(names).some(([other,test])=>other!==id&&test.test(subject)))return;
  return texts[0];
}

const destination='(?:(?:the |that |our )?(?:keep|fortress|castle|citadel|battlements|watchers|sentries|guards)|(?:whoever|anyone|the (?:person|people|folk|ones?))(?:(?: is|\x27s)? (?:on watch|watching|waiting|standing guard|keeping watch))?(?: (?:over |up |down )?(?:by |at |in |on )?(?:the |that )?(?:keep|fortress|walls|castle|battlements|watchtower|other end|there))?)';
const flash='(?:a |one |the |our |my )?(?:(?:bright|quick|single|brief|little|clear|friendly|good) )*(?:flash|light signal|signal|blink|wink|glint|beam|flicker)';
const send=new RegExp('^(?:(?:please|now|i|we|i\x27ll|we\x27ll|let\x27s|time to|let me|let us) )*(?:'+
  '(?:give|send|show|flash|throw|beam) '+destination+' '+flash+'|(?:send|flash|beam|direct|shine) '+flash+' (?:over |out )?(?:to|at|towards?) '+destination+
  ')(?: (?:from |with |using )(?:up here|here|the (?:lantern|tower|signal lamp|light|beacon)|this (?:lamp|lantern|beacon)))?$');
const response=/(?:,? (?:and )?(?:to )?(?:see|check|watch|find out|wait) (?:if|whether) (?:they|anyone|somebody|someone|the guards|the watchers) (?:notice|respond|answer|see|reply|signal|blink|flash|react)(?:s)?(?: it| back| us| me| anything)?|,? (?:and )?(?:look|watch|wait) for (?:a |an |their )?(?:response|reply|answer))$/;
function sendLight(s,clause){
  return s.scene==='tower'&&!s.flags.towerSignal&&send.test(clause.replace(response,''));
}

// Look for an active goal in each sentence as well as in the whole
// request. A topic can rank above the intended action (for instance,
// an obligation mentioned as a reason for asking for a loan). Short
// fragments never execute. Validators receive the complete original.
export function intentFamilies(scene,text,terms=rankedIntents(scene,text)){
  const ids=new Set(terms.map(t=>t.id));
  const clauses=text.split(/[.!;]+ +|, +/);
  if(clauses.length>1&&clauses.length<=4){
    for(const clause of clauses){
      if(clause.split(' ').length<3)continue;
      const best=rankedIntents(scene,clause)[0];
      if(best?.evidence>=12)ids.add(best.id);
    }
  }
  // These are competing readings of one subject. Nominate siblings even
  // when a tool or an object identified by its history was unnamed.
  for(const [places,group] of alternatives){
    if(places.includes(scene)&&group.some(id=>ids.has(id)))for(const id of group)ids.add(id);
  }
  return ids;
}
const alternatives=[
  [['valley','chapel','vault'],['touch_water','sound_water','skim_water','view_water','hear_water']],
  [['valley'],['part_reeds','study_reeds','glance_reeds','hear_reeds']],
  [['bridge'],['ask_toll','pay_here','pay_cross','go_fortress']],
  [['camp'],['request_rope','rope_limit','ask_rope']],
  [['camp','bridge'],['show_bowl','show_map','show_branch','show_charm','show_rope']],
  [['tower'],['view_lantern','light_lantern']],
  [['forest'],['age_tracks','study_tracks','go_tower']],
  [['forest'],['study_smoke','go_camp','smell_forest']]
];

const farSide='(?:the |that )?(?:keep|fortress|castle|citadel|ruins|battlements|far bank|far side|other side|(?:broken |old |damaged )?(?:bridge|span))';
const people='(?:(?:the |those )?(?:guards|sentries|watchers|people|folk|folks)|whoever(?: is|\\x27s)? (?:there|on watch)|someone|anyone)';
const audience=new RegExp("^(?:from (?:here|up here|this height|the tower) )?(?:i|we) (?:might|could|can|should be able to) (?:probably |just |maybe )?(?:get the attention of|alert|contact|hail|reach|signal|warn) ("+people+" (?:over |up |down )?(?:at|in|on|by|across|beyond|over|past) "+farSide+")$");
const greeting=new RegExp("^(?:please |i |we |i'll |we'll |let's |now )*(?:flash|send|give|show|beam) (them|"+people+' (?:over |up |down )?(?:at|in|on|by|across|beyond|over|past) '+farSide+") (?:my |our |a |one )?(?:(?:friendly|quick|little|short|bright) )?(?:hello|greetings?|signal|light signal|flash|message|blink|wink) (?:with|using|via|by means of) (?:the |this |that )?(?:(?:tower|signal) )?(?:lamp|lantern|beacon|light)$");
function directedGreeting(s,text){
  if(s.scene!=='tower'||s.flags.towerSignal)return false;
  const parts=text.replace(/[.!]+$/,'').split(/[.!;]+ +/);
  const command=greeting.exec(parts.pop().replace(response,''));
  if(!command)return false;
  if(command[1]==='them')return parts.length===1&&audience.test(parts[0]);
  return !parts.length;
}

// A change of preference can choose the other exit by its landmark.
// Require a whole positive departure request and exactly one matching
// open route. A scent or track with no travel goal stays an observation.
const dismissal=/^(?:(?:nah|no thanks|nope|no|well|actually|okay|fine), )?(?:(?:whoever (?:made|left) (?:these|those|them|the (?:tracks|prints|footprints))|they|the (?:walker|traveler|hiker)) can (?:go|carry|move) on without (?:me|us)|(?:the |these |those )?(?:tracks|prints|footprints|bootprints|tower|climb) can wait|(?:i'm|we're) (?:done|finished) with (?:these|those|the) (?:prints|tracks|footprints))$/;
const choice=/^(?:(?:i|we)(?:(?:'d| would) (?:much )?(?:sooner|rather)| (?:want|prefer) to|'ll| will)|let's|please) (?:go (?:and )?(?:find|locate|seek out)|find|locate|track down|seek out|follow|make for|head (?:over )?(?:for|to)|go (?:over )?to|walk (?:over )?to|go looking for) (.+)$/;
const sourceOfSmoke=/^(?:(?:the |those )?(?:people|folks|ones|folk|campers|cooks?) (?:responsible for|behind|making|causing|producing) |whoever(?:'s| is)? (?:behind|making|causing|responsible for) |(?:the )?(?:source|origin) of )?(?:that |the |this )?(?:(?:smoky|smokey|wood|cooking|campfire) )?(?:smoke|woodsmoke|campfire|cookfire|smell|scent|aroma|fire)(?: (?:downhill|down (?:the |this |that )?(?:slope|hill|path|trail)))?$/;
function preferredExit(s,text,id,exits){
  if(s.scene!=='forest'||id!=='go_camp')return;
  const parts=text.replace(/[.!]+$/,'').split(/[.;!]+ +/);
  const goal=choice.exec(parts.pop())?.[1];
  if(!goal||!sourceOfSmoke.test(goal)||!/(?:smok|fire|cook|downhill|down the slope)/.test(goal)||
     parts.length>1||parts.length&&!dismissal.test(parts[0]))return;
  const matches=exits().filter(o=>o.kind==='move'&&o.anchor.test(goal));
  if(matches.length===1&&matches[0].id===id)return matches[0];
}

export function rankedOptions(s,raw,text,menu,exits){
  if(!text||text.length>400||protectedTurn.test(text)||menu.some(o=>fixed(o)&&o.kind!=='query'))return;
  const terms=rankedIntents(s.scene,text);
  if(!terms.length)return;
  const {entities}=getSceneAffordances(s);
  const items=itemOptions(s,entities,text);
  const senses=senseOptions(s,entities);
  const named=id=>items.find(o=>o.id===id)||senses.find(o=>o.id===id);
  const preserve=menu.some(fixed);
  const nominated=intentFamilies(s.scene,text,terms);
  const displays=['camp','bridge'].includes(s.scene)&&[...nominated].some(id=>id.startsWith('show_'))?
    displayToWitness(s,text):null;
  function candidate(id){
    if(id.startsWith('show_')&&displays?.length===1&&displays[0]===id)
      return socialOptions(s,entities,raw).find(o=>o.id===id);
    if(s.scene==='camp'&&['request_rope','rope_limit','meet_mara'].includes(id)&&learnedRequest(s,raw,id)===id)
      return socialOptions(s,entities,raw).find(o=>o.id===id);
    if(preserve)return;
    if(s.scene==='bridge'&&learnedPassage(s,raw,id)===id){
      if(id==='go_fortress')return exits().find(o=>o.id===id);
      if(id==='pay_cross'||id==='pay_here')return {id,kind:'fare',ops:[],fare:true,cross:id==='pay_cross',
        label:'Pay the full current toll to Gorren now'+(id==='pay_cross'?', then cross to the keep':', stay on this side')};
    }
    if(id.startsWith('pocket_')&&learnedWithdrawal(s,raw,id)===id)return named(id);
    if(id.startsWith('take_')&&learnedPickup(s,raw,id)===id)return named(id);
    if(id==='sound_water'||id==='part_reeds'){
      if(learnedMethod(s,raw,id)===id)return named(id);
      if(id==='sound_water')return repeatedSounding(s,text,recentMeaning(s),entities);
    }
    if(id.startsWith('read_'))return closeReading(core(text),id,[...senses,...items]);
    if(id==='light_lantern'&&(sendLight(s,core(text))||directedGreeting(s,text)))return named(id);
    if(id.startsWith('go_'))return preferredExit(s,text,id,exits);
  }
  const options=[...nominated].map(candidate).filter(Boolean);
  // Two unrelated independent changes need a source-aware plan. Do not
  // give either of them a way to commit a prefix by itself.
  if(options.length===1)return [{...options[0],retrieved:true,validatedRequest:true}];
  const [first,second]=terms;
  if(!preserve&&!options.length&&first.score>=-25&&first.evidence>=20&&first.score-second.score>=9&&
     first.id.startsWith('go_')&&!['go_fortress','go_vault'].includes(first.id)&&
     menu.every(c=>['look','peek','listen','read','query','wait','smell','probe'].includes(c.kind)||c.id.startsWith('greet_'))){
    const move=learnedDeparture(text,first.id,exits(true));
    if(move)return [move];
  }
}
