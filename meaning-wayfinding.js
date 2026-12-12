// Single journeys whose destination is expressed by a bearing. Parse an
// entire present instruction before consulting the exits. An observation,
// itinerary or an unrelated aside belongs to a different reader.
import {MAX_REQUEST} from './campaign.js';
import {departureOptions,normalize} from './meaning-options.js';
import {acknowledgedToll} from './meaning-payment.js';
import {landmarkReading} from './scene-language.js';
import {getSceneAffordances} from './world-affordances.js';
import {LOCATIONS,routeStatus} from './world-bible.js';

const company=/^(?:i|we) (?:could (?:really )?use|need|want|would like|could do with) (?:a little |some |a bit of )?(?:company|companionship|conversation|someone to talk to)$/;
const settled=/^(?:(?:since|now that) )?(?:(?:i|we)(?:'ve| have)? (?:already |just )?(?:squared|settled) up|(?:i'm|i am|we're|we are) (?:all )?(?:square|even|paid up))(?: with (?:him|gorren|the (?:big |bridge |toll )?(?:ogre|guard|keeper|guy|fellow)))?(?: now)?$/;
const paidBefore=/^(?:(?:right|okay|well|so),? )?(?:he|gorren|the (?:guard|ogre|tollkeeper))(?:'s| has) (?:already |just )?(?:had|got|received) (?:his|the|my|our) (?:money|payment|fee|toll|crowns|coins)[.!;] /;
const destinationWish=/^(?:i|we)(?:'d| would) like to be (?:over )?on (?:the )?(?:(ashen keep|keep|fortress|hollow road|road) )side of (?:this|the|that) (?:gap|bridge|span) now$/;
const lead=/^(?:(?:now|so|please),? )?(?:(?:i|we)(?:'ll| will)? |let's |let us |let me |(?:it's |it is )?time (?:for (?:me|us) )?to )?/;
const motion=/^(go|walk|head|move|stride|hike|march|trek|hurry|travel|stroll|proceed|continue|set off|set out|make (?:my|our) way|make a beeline|follow|cross|(?:get|take|lead) (?:me|us)|(?:get|put|plant) (?:my|our) (?:boots|feet)) (.+)$/;
const sense=/^(?:my|our) (nose|noses|ears) (.+)$/;
const direction=/^(?:(uphill|downhill|up the (?:hill|slope)|down the (?:hill|slope)|left|right) )?(?:(to|towards?|for|after) )?(.+?)(?: (uphill|downhill))?$/;

const smoke=/^(?:(?:faint |thin )?(?:smell|scent|whiff|wisp|plume|trail) of (?:the |that )?)?(?:wood ?smoke|smoke|burning (?:wood|logs)|(?:camp|cook)?fire(?: smoke)?)$/;
const firekeeper=/^(?:whoever(?:'s| is)|(?:the|those) (?:people|folks|person)(?: who (?:is|are))?) (?:burning (?:wood|logs|firewood)|(?:tending|building|lighting|feeding|stoking) (?:a|the|that) (?:camp|cook)?fire|making (?:the|that) smoke)$/;
const tracks=/^(?:(?:whoever (?:made|left)|(?:the )?(?:trail|line) of) (?:the |those |these )?)?(?:tracks|footprints|boot ?prints|boot marks|prints)$/;
const bell=/^(?:(?:distant|faint|ringing|tolling|chiming) )?(?:(?:sound|ringing|chiming|tolling) of (?:the |that )?)?(?:bells?|chimes?|ringing|chiming|tolling|(?:three )?(?:bell )?notes)$/;

function landmark(s,route,follow){
  const guided=follow&&sense.exec(route);
  const [,sign,prep,goal,last]=direction.exec((guided?.[2]||route).replace(/ (?:all the way )?to (?:its|their) source$/,''));
  // "Move the bell" targets an object. A bearing needs a direction.
  if(!follow&&!sign&&!prep)return;
  const noun=goal.replace(/^(?:where |(?:the )?(?:source|origin) of )/,'')
    .replace(/^(?:that|this|those|these|the) /,'').replace(/ (?:is|are) coming from$/,'');
  const cue=smoke.test(noun)||firekeeper.test(goal)?'smoke':tracks.test(noun)?'tracks':bell.test(noun)?'bell':null;
  if(!cue)return;
  if(guided&&cue!==(guided[1]==='ears'?'bell':'smoke'))return null;
  // The bell is a different bearing in the valley than at the fork.
  // Reuse the live cue's target, audibility and slope, including silence.
  if(sign==='right'||sign==='left'&&(s.scene!=='crossroads'||cue!=='bell'))return null;
  const slope=sign==='left'?'downhill':sign?.replace(/ the (?:slope|hill)/,'hill');
  const target=landmarkReading(['follow',slope,cue,last].filter(Boolean).join(' '),getSceneAffordances(s).entities)?.target;
  return target?target.slice('route.'.length):null;
}

// Only the documented stretch of water has a direction. The stair from
// the Bellrace to the keep is not a continuation of the current.
const water='(?:the |that |this )?(?:current|stream|water|river|brook|flow)';
const moving=water+"(?: (?:goes|flows|runs|moves|heads)|(?:'s| is) (?:going|flowing|running|moving|headed))";
const downstream=new RegExp('^(?:downstream|downriver|(?:with|in the direction of) '+water+
  '|(?:(?:in )?(?:the )?same (?:way|direction|course) as) '+water+
  '|(?:where(?:ver)?|(?:in )?(?:the )?(?:same )?(?:way|direction|course)(?: as)?) '+moving+')$');
const upstream=new RegExp('^(?:upstream|upriver|against '+water+')$');
const flowingWater=/^(?:the |this |that )?(?:current|flow)$/;
const along={valley:'chapel',chapel:'sluice'},against={chapel:'valley',sluice:'chapel'};
const farSide=/^(?:(?:to|for|towards?|on|onto) )?(?:the |that )?(?:far|other|opposite) (?:side|end|bank)(?: of (?:the|this|that) (?:broken |old )?(?:bridge|span))?$/;
const span=/^(?:the|this|that) (?:broken |old )?(?:bridge|span)$/;

function bearing(s,verb,phrase,paid){
  const route=phrase.replace(/^on foot | on foot$/g,'');
  const over=/^(?:over|across)(?: (.+))?$/.exec(route);
  if(verb==='cross'?span.test(route):farSide.test(route)||over&&(!over[1]||span.test(over[1]))){
    const {ogre,ogrePosition,bridgeApproach}=s.flags;
    if(s.scene!=='bridge'||verb==='follow'||ogre==='guarding')return null;
    if(paid&&(ogre!=='paid'||ogrePosition!=='clear'||bridgeApproach!=='west'))return null;
    return bridgeApproach==='west'?'fortress':bridgeApproach==='east'?'crossroads':null;
  }
  if(paid||verb==='cross'||/ (?:feet|boots)$/.test(verb))return;
  // "Follow the current" alone could mean watching it. Require a
  // departure verb, walking on foot or a course along the bank.
  const course=route.replace(/^along the (?:bank|riverbank|shore) | along the (?:bank|riverbank|shore)$/g,'');
  if(verb!=='follow'||course!==phrase){
    if(downstream.test(course)||verb==='follow'&&flowingWater.test(course))return along[s.scene]||null;
    if(upstream.test(course))return against[s.scene]||null;
  }
  return landmark(s,route,verb==='follow');
}

// Selecting a branch at the fork can be a complete instruction. The
// postponed issue must belong to that branch and never authorizes it.
const selection=/^(?:(?:i|we)(?:'ll| will) (?:choose|take)|let's take|(?:it's|it is))? ?(?:the )?(right|left|middle|central|straight)(?:-hand| hand)? (?:path|fork|branch|trail|road|way|turn)(?: for (?:me|us)| it is| please)$/;
const deferAcross=/^(?:i|we)(?:'ll| will) (?:think|worry|decide) about (?:getting across|the crossing|the toll|paying|the fare) (?:later|(?:once|when) (?:i'm|we're|i am|we are) there)$/;
function chooseFork(s,text){
  if(s.scene!=='crossroads')return;
  const parts=text.split(/[.!;] /);
  const dir=selection.exec(parts[0])?.[1];
  if(!dir||parts.length>2||parts.length===2&&(dir!=='right'||!deferAcross.test(parts[1])))return;
  const dest=dir==='right'?'bridge':dir==='left'?'valley':'forest';
  if(routeStatus(s,s.scene,dest)!=='open')return [];
  return departureOptions(s,normalize(LOCATIONS[dest])).filter(o=>o.id==='go_'+dest);
}

export function travelCandidates(s,raw){
  if(!s?.flags||s.flags.ending||typeof raw!=='string'||raw.length>MAX_REQUEST||/[?"“”`]/.test(raw))return;
  const request=normalize(raw).replace(/[.!]+$/,'').replace(/,? please$/,'');
  const chosen=chooseFork(s,request);
  if(chosen)return chosen;
  const receipt=paidBefore.exec(request);
  const wish=destinationWish.exec(request.slice(receipt?.[0].length||0));
  if(wish&&s.scene==='bridge'){
    const target=/road/.test(wish[1])?'crossroads':'fortress';
    if(bearing(s,'go','across',!!receipt)!==target||routeStatus(s,s.scene,target)!=='open')return [];
    return departureOptions(s,normalize(LOCATIONS[target])).filter(o=>o.id==='go_'+target);
  }
  const text=request.replace(/,? now$/,'');
  const aside=/^([^.,;!]+)[.,;!] (.+)$/.exec(text);
  const paid=aside&&(settled.test(aside[1])||acknowledgedToll(text));
  if(aside&&!paid&&!company.test(aside[1])&&!/^(?:now|so|please)$/.test(aside[1]))return;
  const order=(aside?.[2]||text).replace(lead,'');
  const trip=motion.exec(order);
  if(!trip||/[,.!;]|\b(?:and|or|then|if|but|until|unless|afterwards|before|later|tomorrow|without)\b/.test(order))return;
  // A second name constrains the same exit. Never resolve just the cue
  // from "follow the smoke to the tower".
  const via=/^(.+) (?:to|into|towards?) (.+)$/.exec(trip[2]);
  const direct=bearing(s,trip[1],trip[2],paid);
  const dest=direct===undefined&&via?bearing(s,trip[1],via[1],paid):direct;
  if(dest===undefined)return;
  if(!dest||routeStatus(s,s.scene,dest)!=='open')return [];
  if(direct===undefined&&bearing(s,'head','to '+via[2],paid)!==dest){
    const named=getSceneAffordances(s).entities.find(e=>e.visible&&e.id==='route.'+dest);
    const name=via[2].replace(/^the /,'');
    if(!named?.aliases.includes(name)&&normalize(named?.label||'').replace(/^the /,'')!==name)return [];
  }
  return departureOptions(s,normalize(LOCATIONS[dest])).filter(o=>o.id==='go_'+dest);
}
