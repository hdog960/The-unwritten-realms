import {scopedOffers} from './meaning-offers.js';
import {evidenceDisplay,qualifiedDisplay} from './meaning-display.js';
import {localQuestion} from './meaning-recall.js';
import {pairedCheck} from './meaning-check.js';
import {carriedBalance,explicitAccounting} from './meaning-cargo.js';
import {voiceOption} from './meaning-voice.js';
import {trailDestination} from './meaning-discourse.js';
import {personalQuestion as personalMemoryQuestion} from './meaning-personal.js';
import {passageTerms} from './meaning-terms.js';
import {rankedOptions} from './meaning-ranked.js';
import {contraryMethod,retrievedObservation} from './meaning-retrieval.js';
// Candidate meanings come from the current world. Only their public names
// and intent descriptions leave the browser. Commands and answers stay local.
import {exhibitContents,contextualRoles,witnessView,chooseBearing,unseenDescription,examineAcquisition,pickupDeparture,routeFocus} from './meaning-frames.js';
import {localPledge,recallPledge,comparesDuties} from './meaning-pledge.js';
export {localPledge};
import {continuedWatch,openSubjects,perceptionMenu,observingArrival} from './meaning-perception.js';
import {interpretationSubjects} from './meaning-scope.js';
import {conversationChoices} from './meaning-conversation.js';
import {initialCheck} from './meaning-confirmation.js';
import {instrumentMenu,revisiting,pastRoutes,inquiry,sensorySubjects} from './meaning-context.js';
import {priceInquiry,paidJourney,acknowledgedToll,settledCrossing,withheldToll,explicitToll,tollProjection} from './meaning-payment.js';
import {unboundRemainder,containerOrder,permittedWithdrawal,unboundBalance,directAllocation,additionalCoins,discoveryTransfer} from './meaning-balance.js';
import {wantsPossession,studyingDesign,exploring,fieldTest,limitedSense,watchFromCover,followupReport,activeText,pickupScope,manualTest,handInWater,takeCover,currentOrder,travelOrder,directive,transport,standOrder,watchOrder,deepTest,priceQuestion,cashAndCross,followupOrder,landmarkChoice,directedSignal,callForLight,rod} from './meaning-language.js';
import {knownAnswers,memoryMenu,rememberedTopics} from './meaning-facts.js';
import {asksStory,storyOption} from './meaning-story.js';
import {giftsAtCamp,memoryHints} from './meaning-memory.js';
import {senseOptions} from './sense-options.js';
import {wantsSurfaceStudy,itemOptions} from './item-options.js';
import {claimedDetail,localExchange,viewInvite,introductoryGift,findAt,supplyOrder,displayToWitness,conversationOpener,repeatSupply,tollEstimate,wantsDirections,socialOptions,displayFocus,socialIntent,displayIntent,gift,stock,request} from './social-options.js';
import {getSceneAffordances} from './world-affordances.js';
import {createSourceClauses,sourceClauseContent} from './action-sources.js';
import {BIBLE,routeStatus} from './world-bible.js';
import {routeConflict} from './route-language.js';
import {remaining} from './region-rules.js';

const poses=[
  ['crouch','lower into a crouch or kneel','Crouch',/\b(?:kne\w*|haunches|bend|bent|low\w*|duck|squat\w*|crouch\w*|hunker\w*|stoop|sinking|sink|down|heel\w*|knees?)\b/],
  ['stand','stand up from a low posture','Stand up',/\b(?:feet|stand\w*|rise|upright|straighten|standing|up|height|unfold|crouch|kneeling|squatting)\b/],
  ['lie_down','lie flat on the ground','Lie down',/\b(?:ground|lie|lay|prone|belly|stomach|flat|sprawl|down)\b/],
  ['ready','raise defensive guard, no equipment','Raise my guard',/\b(?:guard|brace|braced|ready|defen\w*|prepare|alert|vigilant|stance|trouble|wary|on edge|on alert)\b/],
  ['relax','lower guard','Lower my guard',/\b(?:relax|guard|ease|lower|defen\w*|stand down)\b/]
];
const roads={
  forest:['forest',/\b(?:pines?|wooded|woods?|woodland|trees?|forest|canopy|timber|thorn ?wood|trail|straight ahead)\b/],
  crossroads:['road',/\b(?:fork|hollow|crossroads?|road|junction|back|return|split|start|intersection|retrace|backtrack)\b/],
  valley:['valley',/\b(?:valley|mist\w*|fog\w*|bells?|chimes?|ringing|tolling|left|reeds?|marsh)\b/],
  bridge:['bridge',/\b(?:bridge|right|crossing|toll|span|ogre|gorren)\b/],
  fortress:['keep',/\b(?:keep|castle|fortress|citadel|ruins?|across|cross|(?:(?:other|far|opposite) (?:end|side|bank))|stronghold)\b/],
  chapel:['chapel',/\b(?:ruins?|chapel|church|bell\w*|tolling|ringing|shrine|altar|sanctuary)\b/],
  camp:['camp',/\b(?:camp\w*|smok\w*|cook\w*|plumes?|fire|haze|wisp\w*|mara|hunter|downhill|down the slope)\b/],
  tower:['tower',/\b(?:tower|watchtower|starwatch|climb|boots?|prints?|\w*prints|tracks?|footsteps?|uphill|trail|up the slope)\b/],
  sluice:['Bellrace',/\b(?:bellrace|sluice|waterway|passage|tunnel|steps|hidden stair)\b/],
  vault:['vault',/\b(?:vault|underground|below|downstairs|hatch|spiral stair)\b/]
};
const via={
  'crossroads.valley':'left fork, bell in the mist','crossroads.bridge':'right fork',
  'crossroads.forest':'woodland trail into pines','forest.camp':'toward smoke downhill',
  'forest.tower':'along bootprints uphill','valley.chapel':'along the bank, downstream with the current',
  'bridge.fortress':'across the toll bridge','fortress.vault':'down through hatch'
};
const travel=/\b(?:turn back|retrace|backtrack|get (?:us|me)|double back|wind|amble|trudge|tramp|jog|saunter|slink|make|bear|veer|cut through|off|go|move|walk|follow\w*|pursu\w*|head|cross|reach|enter|climb|descend|ascend|take|travel|make|set|return|back|hike|trek|continue|carry on|through|towards?|off|stride|leave|bound|into|toward|downhill|uphill|race|over|lead|leads|end up|brings?|where|leaving|venture|step|check out|down|up|to|after|out|visit|approach|trail|try|rush|sprint|hurry|push|slip|creep|sneak|advance|wander|march|tracking|trace|track|find|way|path|route|runs?)\b/;
const negative=/\b(?:against|cancel|scrap|forget about|hold off on|decide not to|don't|do not|cannot|can't|shouldn't|wouldn't|won't|will not|not|never|no|without|avoid|before|instead of|rather than|except|unless|until|but not|refuse to|refrain from)\b/;
const question=/\b(?:where|whether|how|which|what|why|is there|could i|does|can i|would|if|might|should|can we|will|are there|is it|wonder|tell me)\b|\?/;
const reference=/\b(?:they|their|theirs|them|those|these|it|its|that one|that|there|the same|whatever|which one|this)\b/;

// An explicit method, limit or prior reference narrows the interpretation
// without assuming that the player has changed targets or moved.
const sightFixed=/\b(?:eyes? (?:stay |fixed |trained |firmly )?(?:closed|shut|ahead|front|forward|straight|on (?:the |my )?(?:road|way|path|trail|ground|feet))|face (?:ahead|forward)|facing (?:front|ahead|forward|the same way|this way)|never turn|without (?:turning|looking|glancing)|(?:can't|won't|don't|not|never) (?:turn\w*|look\w*|glanc\w*)|back (?:still )?(?:to|turned)|by (?:sound|ear) alone|ears? only|just (?:my ears|listen))\b/;
const directionOfAttention=/\b(?:keep (?:an|my) eye|with my eyes|gaze|without moving|stay put|from here|from afar|from where)\b/;
export const inTransit=/\b(?:on (?:the|my|our) (?:way|walk|trek|route) (?:down|up|back|in|out|to|towards?|through|into|over|across)|all the way (?:there|up|down|to|back|across|through)|en route|as (?:i|we) (?:head|walk|go|proceed|make|move|follow|return|climb))\b/;
const journey=/\b(?:go (?:back|over|down|up|left|right|to)|off (?:we|i) go|take (?:the )?(?:fork|path|road|route|trail)|walk|hike|head (?:back|to|up|down|toward|for|off)|follow|make (?:for|my way|our way)|downhill|uphill|lead me|travel|march|climb|take me|retrace|backtrack|get (?:us|me) (?:to|past|across|over)|come back|return|venture|set (?:off|out)|enter|cross the|pass through|approach|toward|keep going|onward|off to|track down|step (?:into|over|through)|come (?:to|over)|go in|take us)\b/;
const presentJourney=/\b(?:i(?:'ll| will|'m| am)?|we(?:'ll| will|'re| are)?|let's) (?:now |just |carefully |quietly |quickly )?(?:go(?:ing)?|move|walk\w*|head(?:ing)?|hike|follow\w*|climb\w*|set (?:off|out)|make (?:my|our) way|trek|travel\w*|return|proceed\w*)\b/;
const splitCount=/\b(?:one|two|three|[123]|both|pair|couple|all but|except|single|rest|remaining|other|another|extra|further|last|additional)\b/;
const plural=/\b(?:them|these|those|both|mates?|twins?|others?|rest|coins?|crowns?|contents|pairs?|couple|pieces?|money|change|cash|gold)\b/;
const container=/\b(?:dish|crock|vessel|bowl|container|pottery|clay|cup)\b/;
const packed=/\b(?:as (?:it|they) (?:is|are)|whole|intact|without (?:spilling|emptying|disturbing|taking)|still in|(?:stay\w*|remain\w*) (?:in|inside)|contents (?:inside|untouched)|coins? (?:inside|in (?:it|place)))\b/;
const separateCoins=/\b(?:remove|pocket|pop|rake|roll|strip|pour|decant|flip|stash|tip|pop|extract|empty|fish|transfer|pour|tip|pluck|scoop|sweep|lift out|take out)\b/;
// A financial operation needs its own literal, complete source clause.
// The model can select only the perception that precedes it. It cannot
// propose an amount, omit the inspection, or grant itself permission.
export function afterInspection(s,raw){
  if(s.scene!=='bridge'||s.flags.ogre!=='guarding'||s.gold<BIBLE.rules.toll||!/\bpay\b/i.test(raw))return null;
  let parts;
  try{parts=createSourceClauses(raw,{entities:getSceneAffordances(s).entities});}
  catch(error){if(error instanceof RangeError)return null;throw error;}
  if(parts.length<2||parts.length>3||parts.some(x=>x.guard))return null;
  const [first,second,last]=parts.map((p,i)=>normalize(sourceClauseContent(p,parts[i+1])).replace(/[.!]+$/,''));
  // Use a positive full-clause match. No implied payment after an
  // unrelated, quoted, conditional or unrecognized instruction.
  const observation=/^(?:i |we )?(?:inspect|examine|check|study|look at|look over|look down(?: into)?|look through|peer at|glance at|listen to) (?:the |that |this )?(?:old |lifting |broken |damaged |bridge |rusty )?(hoist|gear|mechanism|brake|winch|ravine|river|water|gap|parapet|ogre|gorren)(?: for (?:damage|faults|wear|defects|problems)| closely| carefully)?$/.exec(first);
  if(!observation)return null;
  if(!/^(?:(?:i|we) )?pay (?:(?:gorren|the ogre|him) )?(?:the (?:bridge )?toll|(?:three|3) (?:crowns|coins))$/.test(second))return null;
  if(parts.length===3&&!/^(?:wait|stay|remain|stop) (?:put|here|on this side)(?: (?:afterwards|once i've paid))?$/.test(last))return null;
  const noun=observation[1],listen=first.includes('listen to');
  const river=['ravine','river','water','gap'].includes(noun);
  if(listen&&!river)return null;
  const id=river?(listen?'hear_river':'look_down'):noun==='parapet'?'view_wall':
    noun==='gorren'||noun==='ogre'?'view_ogre':'view_brake';
  return {id,wait:last?.startsWith('wait ')};
}
// A first-person instruction to pay and cross is distinct from a
// statement, a quote, an offer, or asking what money would buy.
export function crossingOrder(s,raw){
  if(s.scene!=='bridge'||s.flags.ogre!=='guarding'||s.gold<BIBLE.rules.toll||s.flags.bridgeApproach!=='west')return false;
  if(cashAndCross(normalize(raw)))return true;
  const clauses=normalize(raw).replace(/[.!]$/,'').split(/(?:,? (?:and then|and|then) |[.;] (?:then )?)/);
  if(clauses.length!==2)return false;
  const [payment,journey]=clauses;
  const verb=/^(?:please )?(?:i |we |i'll |we'll )?(?:pay(?: up)?(?: (?:gorren|him|the ogre))?|(?:hand|give|pass|toss) (?:him|gorren|the (?:big |bridge )?(?:ogre|fellow|guy|keeper|guard))) (?:(?:his|the) (?:bridge )?(?:toll|fee)|(?:the )?(?:3|three) (?:crowns|coins))$/;
  return verb.test(payment)&&
    /^(?:please )?(?:i |we |i'll |we'll )?(?:cross(?: (?:the |that )?(?:bridge|span))?|(?:head|walk|go|move|get (?:me|us)) (?:on |right )?(?:across|over))(?: (?:to|into|toward) (?:the )?(?:keep|fortress|ruins|other side|far side))?$/.test(journey);
}
// A complete handover can precede a second, local observation. No
// model-selected amount or destination is accepted. Inspect only an object
// actually named by the player, after the three crowns change hands.
export function settleHere(s,raw){
  if(s.scene!=='bridge'||s.flags.ogre!=='guarding'||s.gold<BIBLE.rules.toll||s.flags.bridgeApproach!=='west')return null;
  const text=normalize(raw).replace(/[!.]$/,'');
  const pay=/^(?:(?:i |we |i'll |we'll )?(?:settle (?:up |the toll )?(?:with (?:gorren|the ogre|him))(?: for (?:passage|the crossing))?|pay (?:him |gorren |the ogre )?(?:the (?:toll|fee)|(?:three|3) (?:coins|crowns)))|(?:here's|here are) (?:the|your) (?:three|3)(?: (?:coins|crowns))?,? (?:gorren|ogre|sir))(?:[.!] count (?:them|'em))?(?:$|[,.!;]? (?:and then |and |then |but |now )?(.+)$)/.exec(text);
  if(!pay)return null;
  const rest=pay[1];
  if(!rest||/^(?:(?:i'm |we're |i |we |i'll |we'll )?(?:stay|remain|wait)(?:ing)? (?:here|put|on this side)|(?:no|without) crossing|don't cross)(?: for now| yet)?$/.test(rest))
    return {id:'pay_here',kind:'fare',fare:true,ops:[],label:'Pay the three-crown toll now, stay here'};
  const look=/^(?:(?:i |we |i'm |i'll |we'll )?(?:(?:have|take|having|taking) a (?:closer |careful |good )?look at|inspect|study|check|examine|look over) (?:that |the |this )?(?:lifting |damaged |old |rusty |bridge )?(brake|hoist|gear|winch|mechanism|gap|ravine|ogre|gorren))(?: before (?:i |we )?(?:cross(?:ing)?|set foot on the (?:bridge|span))| without (?:crossing|touching it))?$/.exec(rest);
  if(!look)return null;
  const id=/^(?:gap|ravine)$/.test(look[1])?'look_down':/^(?:ogre|gorren)$/.test(look[1])?'view_ogre':'view_brake';
  const observe=senseOptions(s,getSceneAffordances(s).entities).find(o=>o.id===id);
  return observe&&{id:'pay_then_'+id,kind:'fare',fare:true,ops:[],afterPay:observe,
    label:'Pay three crowns now then '+observe.label+', stay here'};
}

// The direction of a moving landmark can identify a route. A request
// to observe its direction, even with the word "follow", cannot.
const flowCuriosity=/^(?:i'm curious|i am curious|we're curious|we are curious|i wonder|we wonder|let's find out|i want to know) (?:where|which way) (?:the |this |that )?(?:water|stream|river|flow|current|brook) (?:goes|leads|flows|runs|ends up|is (?:headed|going))[,!.;] /;
const departure=/^(?:(?:i|we)(?:'ll| will|'m| am|'re| are)? |let's |let us )?(?:now |just |carefully |slowly |straight |quickly )*(?:off (?:i|we) go|(?:go|walk|head|travel|hike|trek|move|set off|set out|carry on|march|stride|stroll|run|continue|wander|proceed|going|walking|heading|moving|running|travelling|traveling)(?: on| off| straight)?|make (?:my|our) way),? /;
const alongFlow=/^(?:downstream|downriver|down (?:the |this |that )?(?:river|stream|brook)|(?:(?:in )?(?:the )?same (?:way|direction|course) as|with|along(?:side)?|beside|in the direction of) (?:the |this |that )?(?:water|stream|river|flow|current|brook)|(?:wherever|(?:in )?(?:the )?(?:way|direction)) (?:the |this |that )?(?:water|stream|river|current|brook) (?:goes|runs|flows|moves|heads))(?: on foot| along the bank)?[!.]*$/;
function travellingWithFlow(text){
  if(/^(?:i |we |let's )?(?:follow|walk along|head along|go along) (?:the |this |that )?(?:current|flow|water|stream|river) (?:on |down |all the way )?(?:to|into|towards?) (?:the |that )?(?:chapel|church|shrine)[.!]*$/.test(text))return true;
  const order=text.replace(flowCuriosity,'');
  return departure.test(order)&&alongFlow.test(order.replace(departure,'').replace(/^along the bank /,''));
}

export function postureOptions(){
  const options=[];
  for(const [action,label,command,anchor] of poses){
    options.push({id:action,kind:'pose',label,command,anchor,ops:[action+' self']});
  }
  return options;
}

function localOptions(s,entities,text){
  const options=postureOptions();
  const cover=entities.find(e=>e.visible&&e.kind==='cover'&&e.capabilities.includes('conceal'));
  if(cover)options.push({id:'hide',kind:'pose',command:'Hide',ops:['conceal '+cover.id],
    label:'hide behind '+cover.label,anchor:/\b(?:(?:duck|slip|crouch|tuck|press|squeeze|crawl|drop|creep|slink) (?:down |low |myself )*(?:under|beneath)|cover|conceal\w*|hide|hiding|between|shelter|screened|out of view|amongst?|behind|hidden|out of sight|unseen|tuck|vanish|screen|shadows?|cower)\b/});
  const declared=/\b(?:heading|headed|head|bound|destination|my route|our route|which way|that way|this way)\b/.test(text);
  if(!declared&&!landmarkChoice(text)&&!directive.test(text)&&!transport.test(text)&&!travel.test(text)&&!question.test(text)&&!inTransit.test(text)&&!journey.test(text))return options;
  for(const e of entities){
    if(!e.visible||e.kind!=='route'||!e.capabilities.includes('move'))continue;
    const dest=e.id.slice(6),road=roads[dest];
    if(!road)continue;
    const cue=entities.find(x=>x.id===s.flags.focusId&&x.routeTarget===e.id&&x.visible);
    const viaName=via[s.scene+'.'+dest];
    const viaText=viaName?' ('+viaName+')':'';
    const onwards=dest==='fortress'&&s.scene==='bridge'&&routeStatus(s,s.scene,dest)==='open'&&
      /\b(?:across|other end|past|straight on|on over|over now|through|beyond|over we go|over i go)\b/.test(text);
    const anchor=onwards?new RegExp(road[1].source+'|\\b(?:over|beyond|past|through|on)\\b'):cue&&reference.test(text)?new RegExp(road[1].source+'|'+reference.source):road[1];
    const status=routeStatus(s,s.scene,dest);
    if(question.test(text)){
      const block=status==='guarded'?' Gorren still bars the crossing.':status==='locked'?' The way is still locked.':'';
      options.push({id:'way_'+dest,kind:'query',label:'where route leads: '+road[0]+viaText,
        anchor,ops:[],answer:'That path leads to '+e.label.replace(/^The /,'the ')+(viaName?' — '+viaName:'')+'.'+block});
    }
    if(!declared&&!landmarkChoice(text)&&!directive.test(text)&&!transport.test(text)&&!travel.test(text)&&!inTransit.test(text)&&!journey.test(text)||status!=='open'||dest==='vault'&&!s.flags.vaultOpen)continue;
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
  // Fronted limitations end at punctuation or a new affirmative
  // first-person clause. Don't drop the requested act with the limitation.
  return currentOrder(text).replace(/^(?:enough (?:of )?|done with |no more |tired of )[^.,;!?]+[.,;!]\s*/,'')
    .replace(/^before (?:i |we )?[^,;.?!]+? (?=(?:i|we)(?:'d|'ll| (?:want|will|should|need|better|must))\b)/,'')
    .replace(/\b(?:let's |let me |i |we )?(?:see|check|find out|try) (?:if|whether) (?:i|we) can\b/g,'try')
    .split(/(?:[.?!;,]+\s+|\s+(?:and then|then|but|and|while)\s+)/)
    .map(x=>x.split(negative)[0].trim()).filter(Boolean);
}
// Direction words can apply to a gaze, not just to a journey. Constrain
// methods with a positive verb and reject contrary methods before sampling.
const depart=/\b(?:turn back|retrace|backtrack|get (?:me|us) (?:to|past|across|through|over)|double back|amble|trudge|tramp|jog|saunter|slink|bear|veer|cut through|off (?:we|i) go|go|move|walk|strike out|make (?:for|my way|a beeline)|head (?:for|over|back|up|down|off|to|towards?|into)|cross|travel|wander|take (?:the |that )?(?:trail|path|fork|road|way)|step|enter|venture|descend|ascend|climb|leave|depart|continue|backtrack|turn (?:left|right)|approach|return|stride|hike|hurry|race|rush|sprint|trek|slip|advance|traipse|march|set (?:off|out)|proceed|press on|follow\w*|trace|chase|pursu\w*|going|toward the|off to)\b/;
const eye=/\b(?:gaze|eyes?|sight|look\w*|peer\w*|spot|peek\w*|glanc\w*|view|see|visually|squint|scan|watch|stare)\b/;
const earsOnly=/\b(?:listen\w*|ears?|hear\w*|audible)\b/;
export const takeVerb=/\b(?:lug|haul|cart|drag|ferry|tote|schlep|shoulder|fish|filch|salvage|snatch|swipe|snag|flip|pop|take|pick|pocket|purse|stash|stow|scoop|gather|recover|bring|keep|carry|pack|bag|claim|grab|lift|retrieve|fish|put|slip|save|collect|extract|empty|tip|transfer|slide|drop into|goes in|stash|pack up|tuck|acquire|pluck|nab|remove|pull|snag|hoist|sweep|secure|squirrel|sling|raise|mine|hold on to|hang on to|help myself|come (?:along|with|too)|coming (?:along|with|too)|comes (?:along|with|too)|join(?:s)? (?:me|us)|put away|get|pry)\b/;
const study=/\b(?:puzzle out|piece together|wrap my head around|make head or tail of|crack the code|learn|read\w*|stud\w*|work out|make (?:out|sense)|examin\w*|inspect\w*|align\w*|unfold|open|unroll|spread|figur\w*|meaning|means?|says?|mark\w*|letter\w*|write|writing|written|words?|tell|saying|say|spell\w*|piece together|unravel|solve|learn|take in|decode|deciph\w*|interpret|understand\w*|pore|translat\w*|trace|symbols?|script\w*|carv\w*|message|direct\w*|landmarks?|place\w*|locations?|consult|check|line (?:it |things |them |these |those |the \w+ )?up|lining up|orient|arrange|align|configure|decode| decipher|meaning|make head or tail|instructions?|understand|explain|what .{1,40} says?)\b/;
export const glimpse=/\b(?:glanc\w*|peek\w*|peep\w*|brief\w*|passing|glimpse|fleeting|cursory|quick (?:look|glance)|from (?:here|afar|a distance)|momentary|at a distance)\b/;
export const hearing=/\b(?:hear\w*|ear[s]?|sound\w*|listen\w*|audible|noise\w*|by ear|silence)\b/;
const branch=rod;
const bareHand=handInWater;
const parked=/\b(?:aside|under (?:\w+ )?arm|on (?:the )?(?:bank|shore)|behind my back|set down|put away|stowed|tucked away)\b/;
const transfer=/\b(?:in|into|for|to) (?:my|our|the) (?:(?:money |coin )?(?:pouch|purse|bag|pack|pockets?|satchel|wallet))\b/;
const giveOrder=/\b(?:go(?:es)?|come(?:s)?|belong(?:s)?|straight|right|end(?:s)? up) (?:in|into|to|with)\b/;
export function coinCount(s,text){
  if(unboundBalance(text))return null;
  // A pack check names a place, not a transfer. Protect both the
  // balance and the inventory when the next clause asks what is held.
  if(/\b(?:wallet|inventory|purse|pocket|pack|bag|pouch) (?:check|inventory|audit|tally)\b/.test(text)&&
     /\b(?:have (?:i|we)|do (?:i|we) (?:still )?(?:have|own|carry)|am i (?:still )?carrying|what|which|is|are|how)\b/.test(text))return null;
  // Counts attached to a physical method, pace or duration cannot
  // authorize a transfer from the current object of attention.
  if(/\b(?:one|two|three|1|2|3|a single|both) (?:bare |quick |little |big |wet |dry )?(?:fingers?|pinkie|pinky|thumbs?|knuckles?|palms?|hands?|feet|foot|eyes?|ears?|steps?|paces?|seconds?|minutes?|heartbeats?|moments?|taps?|glances?|tries|times?)\b/.test(text))return null;
  // Totals are calculated from the event ledger by directAllocation.
  // An unresolved total must never become an additional withdrawal.
  if(/\b(?:make (?:it|that)|bring (?:it|that|(?:my|our|the) (?:total|tally)) (?:up )?to|altogether|in total|in all|all told|overall|(?:my|the|our) (?:total|tally))\b/.test(text))return null;
  // Equal shares need a known total, quantity and remainder. A literal
  // number near "each" is a share size, not authorization for that total.
  if(/\b(?:each|per pocket|apiece|(?:my|our) share)\b/.test(text))return null;
  // A pronoun must not discard a selector from the previous sentence.
  // Valid share declarations are already bound by directAllocation.
  if(/\b(?:one|two|three|[123]|pair|couple|choose|select|pick out|opt for|settle on)\b[^?!]*?[.,;!?]\s+[^.?!;]*?\b(?:take|put|slip|pocket|stash|transfer|collect|claim|slide|move|tuck) (?:it|them|these|those|'?em)\b/.test(currentOrder(text)))return null;
  const clauses=currentOrder(text).split(/[.!;]\s+/);
  const transferAt=clauses.findIndex(c=>takeVerb.test(c)&&!/\b(?:for luck|already|earlier|previously|a while ago)\b/.test(c));
  if(transferAt>0&&clauses.slice(0,transferAt).every(c=>!/\b(?:leave|keep|except|without|never|not|only|just|unless|if|don't|no|none|still|save|but)\b/.test(c)&&!/\?/.test(c)))
    text=clauses.slice(transferAt).join('. ');
  text=currentOrder(text)
    .replace(/\b(?:a second|a third|one more|an additional|an extra|a further|another) one\b/g,'one')
    .replace(/\b(?:another|a further|one more|one extra|one additional|an additional|a single|an extra|a second|a third) (?:old )?(coin|crown|piece|one)\b/g,'one $1')
    .replace(/\banother (?:of (?:them|these|those)|one)\b/g,'one of them')
    .replace(/\b(?:the )?(?:last|final|remaining|lone) (coin|crown)\b/g,'one $1');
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
  // A second clause about the remainder constrains the transfer.
  // Compare it to the amount in the bowl before allowing a selection.
  const retain=/[.,;] (?:the |those )?(?:last |odd |other |remaining |final )?(one|two|three|[123]) (?:can |should |will |must )?(?:stay|remain|ride|sit|stays|remains|sits)\b/.exec(text);
  if(retain&&action&&retain.index>takeVerb.exec(text).index){
    const prefix=text.slice(0,retain.index);
    const asked=coinCount(s,prefix);
    if(asked===null||asked+read(retain[1])!==n||takeVerb.test(text.slice(retain.index+retain[0].length)))return null;
    return asked;
  }
  const leave=/\b(?:leave|leaving|keep(?:ing)?(?= [^,;.!]*\b(?:in (?:the |that )?(?:dish|bowl)|behind|there|untouched)\b)|except|apart from|all but) (?:the )?(?:other |last |odd |remaining |final |spare |extra |third )?(one|two|three|[123]|a single)\b/.exec(text);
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

const repeat=/\b(?:what (?:i|we) did|(?:the way|as) (?:i|we) did|same|again|repeat|as before|like (?:before|earlier|i did)|do (?:that|it|this)(?: here| too)?|once more|this time|as well)\b/;
const fallbackReference=/\b(?:it|that|this|those|them|what|thing|one|gift)\b/;
const pastQuestion=/\b(?:what|which|where|did|when|how|was|who|why|recall|remember|remind|have i|am i)\b|\?/;
const recall=/\b(?:word|undertak\w*|pledge\w*|vow\w*|promis\w*|swear|swore|oath|duty|owe\w*|obligation\w*|commit\w*|agreed?|supposed|bound|responsibilit\w*)\b/;
export function askedAboutPledge(text){return recall.test(text)&&pastQuestion.test(text);}
// A condition governs an action only if it is a contingency. Evidence
// sought by an investigation ("check whether ...") is its purpose.
export function contingent(text){
  // A relative clause in the past names an event. It cannot make
  // a question about its visible traces into a deferred order.
  if(/\b(?:what|where|who|how|which) (?:did|was|were|had)\b/.test(text))
    text=text.replace(/\b(?:when|after) (?:he|she|it|they) (?:[a-z]+ed|ran|went|left|took|saw|got|gave|drew|came|broke|fell|spoke|fled|was|were|had)\b/g,'earlier');
  return /\b(?:if|unless|once (?:i|we|you|he|she|they|it)(?:\x27re|\x27ve|\x27m|\x27s)? (?:finish|finishes|done|are|have|is|am|start|starts|stop|stops|leave|leaves|go|goes|get|gets|see|hear|speak|talk|turn|turns|signal|signals|return|returns)|when (?:he|she|it|they) (?!did|was|were|went|had|ran|left|took)|after (?:he|she|it|they)|or else)\b/.test(
    text.replace(/\b(?:see|learn|try|find out|discover|determine|test|check|know|tell|hear|look|watch|listen) if\b/g,''));
}
export function speculative(text){
  return /\b(?:what if|what would|suppose|supposing|imagine|pretend|would i|should i|were i|only if|unless|when i|in case|planning to|plan to|thinking (?:about|of)|say (?:i|we|someone)|let's say)\b/.test(text)||
    contingent(text)&&/\bif (?:i|we)\b/.test(text);
}
function permission(s,o,text,positive,hints){
  const focused=o.ops[0]?.split(' ')[1]===s.flags.focusId;
  const method=['touch','skim','probe'].includes(o.kind);
  const repeated=method&&hints.method&&repeat.test(positive);
  const recentItem=o.item&&o.item===(hints.received||hints.reference)&&fallbackReference.test(positive);
  const localRef=(focused||o.ops[0]?.split(' ')[1]===hints.reference)&&reference.test(text)&&['look','peek','listen','read'].includes(o.kind);
  const recallQuery=o.id.startsWith('recall_')&&askedAboutPledge(text);
  // The player can name a visible object in a way the synonym list
  // does not anticipate. For perception, let the model compare the
  // visible subjects to the words. Retain all method and extent checks.
  const openSense=['look','peek','listen','smell'].includes(o.kind)&&
    !['study_reeds','find_tracks','study_bowl','look_back','view_case','peek_case','view_charm'].includes(o.id)&&
    !o.id.startsWith('inspect_')&&/\b(?:eye\w*|look\w*|gaze|glanc\w*|study|check|inspect|peer|appraise|scrutin\w*|look|examine|see|smell|scent|hear|listen|can i tell|make out|view|watch|whiff|sniff|nose|ear\w*)\b/.test(positive);
  if(!o.anchor.test(text)&&!openSense&&!localRef&&!repeated&&!recentItem&&!recallQuery)return false;
  if(s.scene==='camp'&&gift.test(positive)&&
     /\b(?:maps?|copy|rope|hemp|coil|cord\w*)\b/.test(positive)&&
     ['view_hunter','view_charts','greet_mara','meet_mara'].includes(o.id))return false;
  if(o.kind==='query'){
    if(o.id.startsWith('recall_')&&/\b(?:how much|how many|amount|coins?|crowns?|price|toll|dues?|charge|balance)\b/.test(text)&&
      !/\b(?:promis\w*|bargain|signal|commitment|favor|pledge)\b/.test(text))return false;
    if(o.id==='ask_starwatch'&&!/\b(?:tower|uphill|hill|up|starwatch|observatory|high|prints?|tracks?)\b/.test(text))return false;
    if((o.id==='ask_rope'||o.id==='ask_map')&&!stock.test(text)&&gift.test(positive))return false;
    return true;
  }
  const material=method||['move','take','light','request','talk','search','show'].includes(o.kind);
  // A thing named as a place, a point along a tool, or a continuing
  // stance is not a new command to look or move.
  if(o.id==='view_keep'&&!/\b(?:(?:the|to|at|that|ashen|distant|old|ruined|toward|a) keep|keep's|fortress|castle|battlements?|stronghold|citadel|ruins?)\b/.test(positive))return false;
  const hypothetical=speculative(text);
  if(material&&/\b(?:changed? my mind|think better of (?:it|that)|on second thought|decide(?:d)? against|cancel(?:led)?|back out|stop short|call (?:it|that) off)\b/.test(text))return false;
  if(material&&(hypothetical||!o.anchor.test(positive)&&!recentItem&&!repeated))return false;
  if(method&&repeated&&!text.split(/[.!;]/)[0].includes('?')&&!/^(?:what|which|how|if|could|would|can|may|is)\b/.test(text)&&!/\b(?:rope|foot|toe|line|cord|cloak|without|instead|rather)\b/.test(text)){
    const wanted={sound:'probe',dip:'skim',touch:'touch'}[hints.method];
    const changed=/\b(?:only|just|barely|surface|instead|skim\w*|deeper|different|rather)\b/.test(positive)||
      wanted!=='probe'&&/\b(?:bottom|full depth|all the way|as far)\b/.test(text);
    if(!changed&&!bareHand.test(positive)&&(!branch.test(positive)||wanted!=='touch'))return wanted===o.kind;
  }
  if(hypothetical&&(o.kind!=='pose'||!o.anchor.test(positive.split(/\bif\b/)[0])))return false;
  const next=followupOrder(text);
  // A pronoun in the method clause may use the subject of a
  // preceding question. Both the tool and the visible site must match.
  const refersToSite=next&&method&&/\b(?:it|there|that|this|them|these|those)\b/.test(next)&&
    o.anchor.test(text.split('?')[0])&&/\b(?:current|water|pool|stream|shallows|flow|reeds|lake|river|flood)\b/.test(text.split('?')[0])&&
    !/\b(?:bowl|pot|container|dish|charm|case|box|cloak|rope|boots?|feet|toes?|mud|altar|pack|purse|soil|floor)\b/.test(next)&&
    (manualTest(text)||rod.test(next));
  const independent=next&&(o.anchor.test(next)||refersToSite)&&
    (method&&/\b(?:dip|skim|trail|immerse|dangle|submerge|dunk|brush|touch|sweep|stroke|drag|probe|reach|test|press|plunge|push|lower|feel|sound|use|measure|sink|feed|gauge|run|put|drop)\b/.test(next)||
     o.kind==='move'&&travelOrder(next)||o.kind==='take'&&takeVerb.test(next)||
     o.kind==='search'&&/\b(?:search|part|move|spread|comb)\b/.test(next)||
     o.kind==='light'&&/\b(?:light|ignite|flash|shine|burn|kindle)\b/.test(next));
  const separatedTalk=o.kind==='talk'&&text.split(/[?!.;]+\s+/).slice(1).some(x=>socialIntent.test(x)&&!negative.test(x)&&!x.includes('?'));
  if(material&&!independent&&!separatedTalk&&!['request','show'].includes(o.kind)&&!(o.kind==='move'&&presentJourney.test(positive)&&!text.includes('?'))&&
     /^(?:if|would|where|what|which|how|why|could|should|can|is|was|are|do|did|does|will|am|may)\b/.test(text))return false;
  if(o.kind==='pose'){
    // To tuck, hide or keep a possession out of sight is not a
    // request for the traveler to hide. Bind the reflexive separately.
    if(o.id==='hide'&&/\b(?:tuck|hide|slip|conceal|cover|shield|screen|keep|move|put|stash|store|shelter|protect)\b (?:away )?(?:it|them|this|that|my|our|the|a)\b/.test(positive)&&
       !/\b(?:hide (?:myself|behind|under|by)|take cover|get (?:behind|under)|keep (?:myself|us) hidden|conceal myself|out of sight myself|duck (?:behind|under)|tuck myself)\b/.test(positive))return false;
    if(o.id==='ready'&&/\bready for (?:a |an |the |my )?(?:food|meal|hot|drink|breakfast|lunch|dinner|stew|rest|sleep|chat|trip|change|walk|climb|journey)\b/.test(positive))return false;
    if(o.id==='ready'&&(s.flags.combatReady||/\b(?:lower|drop|ease|relax|let down|stand down)\b/.test(positive)))return false;
    if(o.id==='relax'&&(!s.flags.combatReady||!/\b(?:lower|relax|stand down|let down|ease|drop|down|off)\b/.test(positive)))return false;
    if(o.id==='stand'&&(s.flags.posture==='standing'||!standOrder.test(positive)&&!/\b(?:feet|rise|upright|standing|straighten|stand|height|back up|get up|up again|push myself up)\b/.test(positive)))return false;
    if(o.id==='crouch'&&s.flags.posture==='crouched')return false;
    if(o.id==='hide'&&s.flags.coverId)return false;
    if(o.id==='crouch'&&!/\b(?:kne\w*|haunch\w*|duck\w*|squat\w*|crouch\w*|hunker\w*|stoop\w*|bending|bend (?:down|low)|getting low|get (?:down|low)|drop (?:down|low|onto|to)|sink\w* (?:down|low|to|onto)|down (?:on|to) (?:my |one |a )?(?:knee\w*|heel\w*|haunch\w*)|down low|lower (?:myself|my body|my stance)|sitting on my heels)\b/.test(positive))return false;
    if(o.id==='hide'&&!takeCover(positive)&&!/\b(?:cover|shelter|between (?:me|myself|us)|out of view|(?:slip|duck|creep|step|get|shift|move|slide|squeeze|take shelter|tuck|hunker|crouch) (?:in |down |myself )?(?:behind|under)|conceal\w*|hide|hiding|hidden|tuck|shadows?|out of sight|unseen|duck behind|screened|amongst?|screen|cower)\b/.test(positive))return false;
    if(o.id==='lie_down'&&(s.flags.posture==='prone'||!/\b(?:lie|lay|sprawl\w*|flat|prone|(?:onto|on|to) (?:my |the )?(?:belly|stomach)|(?:drop|hit|hug|flatten myself against) (?:to )?(?:the )?ground)\b/.test(positive)))return false;
    if(o.id==='stand'&&!standOrder.test(positive)&&/\b(?:up the|stand (?:still|guard|watch)|head up|up to|look up|it up|things up|pick up|light up|back up if)\b/.test(positive))return false;
    if((o.id==='crouch'||o.id==='lie_down')&&/\b(?:look|peer|head|gaze|go|way|right) down\b/.test(positive)&&!/\b(?:knee|lower myself|crouch|lie|squat|down low)\b/.test(positive))return false;
    return o.anchor.test(positive)&&!/^if\b/.test(text);
  }
  if(['look','peek','wait','search','read'].includes(o.kind)&&earsOnly.test(text)&&sightFixed.test(text))return false;
  if(['look','peek','search','read','wait'].includes(o.kind)&&earsOnly.test(positive)&&
    !eye.test(positive.replace(/\b(?:my )?eyes (?:stay|remain|closed|shut|fixed|forward)\b/g,''))&&
    !/\b(?:study|examine|inspect|read|check|spin|turn|search|investigate|wait|watch)\b/.test(positive))return false;
  if(o.kind==='smell'&&!o.anchor.test(text)&&!/\b(?:smell\w*|sniff|scent|whiff|nose|air|breath\w*|inhale)\b/.test(positive))return false;
  if(o.kind==='listen'&&!o.anchor.test(text)&&!hearing.test(positive))return false;
  if(o.kind==='take'&&!o.count&&/\b(?:one|two|three|[123]|a|single) (?:old )?(?:coins?|crowns?)\b/.test(positive)&&
    !/\b(?:with|containing|holds|holding|inside|still in)\b/.test(positive))return false;
  if(o.kind==='take'){
    if(/\bpick out\b.*\b(?:design|pictures?|scratches|marks?|drawings?|pattern|details?|letters?|writing|symbols?|inscription|engrav\w*|etch\w*)\b/.test(positive)&&
      !/\b(?:pocket|take|lift|grab|collect|transfer|pick up)\b/.test(positive))return false;
    const limits=pickupScope(text);
    if(o.id.includes('bowl')&&(limits.leaveVessel||limits.split&&!limits.whole||
       /\b(?:pocket|tip|pour|pluck|drop|slip|transfer|extract)\b[^.!?;,]*\b(?:one|two|three|[123]|couple|pair|both|them)\b/.test(positive)))return false;
    if(o.count&&(limits.whole||limits.leaveContents&&o.count===remaining(s.flags)))return false;
    if(!o.count&&o.id.includes('bowl')&&separateCoins.test(positive)&&plural.test(positive)&&!packed.test(text))return false;
    if(!(takeVerb.test(positive)||giveOrder.test(positive)&&transfer.test(positive))||/\b(?:leave|keep) (?:it|that|them|the \w+) (?:there|here|alone|in place|untouched)|\b(?:her|his|their|your) (?:pouch|pocket|pack|bag|purse)\b/.test(text))return false;
    if(o.count&&(container.test(text)||hints.reference==='inventory.clay_bowl')&&
      (packed.test(text)||!separateCoins.test(positive)&&/\b(?:with|and (?:all|its|everything)|containing|holding)\b/.test(positive)))return false;
    if(o.count)return coinCount(s,text)===o.count&&(plural.test(positive)||/\b(?:coin\w*|crown\w*|money|contents|gold|change|them|both|pieces?)\b/.test(positive)||
      transfer.test(positive)&&/\b(?:those|these|rest|others?|ones?|them|two|three|[123])\b/.test(positive));
    if(o.id.includes('bowl')&&!limits.whole&&splitCount.test(positive)&&plural.test(positive)&&
       !/\b(?:with|holds|contains|inside|intact|as it is|whole|everything in|contents|still in)\b/.test(positive))return false;
    if(o.id.includes('bowl')&&transfer.test(positive)&&/\b(?:one|two|three|single|both|just|only|[123])\b/.test(positive))return false;
    return !/\b(?:take (?:a |another |one )?(?:\w+ )?look|take my time|take in|pick out(?! .*\b(?:take|bring|carry|keep|pack|tote|haul|grab|along)\b)|hold off|keep (?:my|an) (?:eye|ear))\b/.test(positive);
  }
  if(o.kind==='move')return (independent||landmarkChoice(text)||travelOrder(positive)||depart.test(positive)||inTransit.test(positive)||journey.test(positive))&&
    !directionOfAttention.test(positive)&&
    (!question.test(text)||independent||landmarkChoice(text)||presentJourney.test(positive)&&!text.includes('?')||!/\?|(?:^|[.!] )(?:where|which|what|would|can|is|if)\b/.test(text)||/\b(?:curious|wondering|want to know)\b.*\b(?:i|we) (?:go|follow|head|walk|set)\b/.test(text))&&
    (!eye.test(positive)||independent||landmarkChoice(text)||travelOrder(positive)||presentJourney.test(positive)||inTransit.test(positive)||/\b(?:go|walk|head (?:for|to|down|up|back|toward)|travel|move|enter|climb|approach|run)\b/.test(positive))&&
    !/\b(?:(?:stay(?:ing)?|remain(?:ing)?) (?:here|put|at|by|on|in|behind|where|near)|stop (?:before|and|at|myself)|keep my distance|without (?:moving|leaving)|from (?:here|afar|a distance)|with my eyes|visually|in my mind)\b/.test(text);
  if(o.kind==='talk')return socialIntent.test(positive)&&!stock.test(text)&&!/\b(?:alone|in peace|not (?:disturb|talk)|silently|quietly observe|without (?:a word|talking|speaking|bothering))\b/.test(text);
  if(o.kind==='request'&&o.id==='request_map'&&/\bdirections\b/.test(positive)&&
    !/\b(?:map|copy|paper|sketch|mark|write|draw|carry)\b/.test(positive))return false;
  if(o.kind==='request')return !displayIntent.test(positive)&&request.test(positive)&&!stock.test(text)&&
    (gift.test(positive)||!/\b(?:a|any|some|your|her|the) spare\b/.test(positive)||/\b(?:ask .* for|please|i (?:need|want)|for me)\b/.test(positive));
  if(o.kind==='show')return displayIntent.test(positive)&&
    !/\b(?:sell|trade|give(?! (?:her|him|mara|gorren|them|you) (?:a |one )?(?:good |closer |clear |better )?(?:look|view|peek)\b)|hand over|pay|conceal\w*|hide|hid\w*|out of (?:\w+['s]* )?(?:sight|view)|away from|behind|unseen|secret|private|can't see|cannot see)\b/.test(text);
  if(o.kind==='light'&&callForLight(s,text))return true;
  if(o.kind==='light')return /\b(?:(?:send|flash|beam|cast|shine) (?:the |a |some |our |my |them |keep |castle |a bit of |that |little |of |towards? |to |fortress |folks |at ){0,8}(?:light|signal|message|flash|warning)|(?:get|set|have|start) (?:the |that |this )?(?:tower |signal )?(?:lamp|light|lantern|beacon|signal|it) (?:burning|lit|going|shining|alight|started|ablaze)|send (?:word|a light|the light)|give (?:the |a )?signal|let (?:the |that )?(?:light|signal|beacon) shine|light(?:ing)? (?:it|that|this|the|a|up)|kindle|set .* (?:alight|ablaze)|fire (?:it |the \w+ )?up|ignite|burn|spark|put .*flame|send (?:the |a )?signal|signal (?:the |to )|shine|torch|illuminate|touch .* (?:flame|fire))\b/.test(positive)&&!/\b(?:unlit|lit yet|leave (?:it|the (?:lamp|lantern|beacon|signal))|later|alone|(?:put|hold|holding|switch|turn) off|(?:light|lamp|lantern|beacon|signal|it) off|can wait)\b/.test(text);
  if(method){
    if(manualTest(positive)&&!deepTest.test(positive))return o.kind==='touch';
    if(/\b(?:hit|harm|hurt|strike|stab|swat|poke) (?:at )?(?:her|him|them|mara|gorren|the (?:hunter|ogre|guard))\b/.test(text))return false;
    if(/\b(?:toes?|foot|feet|boots?|ankle|rope|tether|line)\b/.test(positive.replace(/\b(?:keep(?:ing)? |leave |with )?(?:my |both |our )?(?:boots?|feet|toes?) (?:firmly |safely )?(?:dry|on the bank|on shore|out of the water|on land)\b/g,'')))return false;
    if(o.kind==='touch')return bareHand.test(positive.replace(/\bhands off\b/g,''))&&/\b(?:feel|touch|surface|dip|wet|drag|trail|run|brush|test|enter|sweep|skim|put|in|into|through|dangle|current|submerge|immerse|sink|slip|plunge)\b/.test(positive)&&
       !/\b(?:hold|grip|clutch|hand)\b.*\b(?:branch|stick|pole)\b/.test(positive);
    if(parked.test(positive)&&bareHand.test(positive)||/\b(?:fingertips?|palm|bare hands?)\b/.test(positive))return false;
    if(!branch.test(positive)||/\b(?:lost|missing|empty handed|without my|with my (?:hand|finger|foot|toe))\b/.test(text))return false;
    if(fieldTest(text)&&!/[\s](?:skim\w*|barely|surface only|shallow|only the tip)\b/.test(text))return o.kind==='probe';
    return o.kind==='skim'? !deepTest.test(positive):
      !/\b(?:skim\w*|barely|surface|shallow|only the tip)\b/.test(text)&&/\b(?:solid ground|depth|deep|bottom|feel|reach|sound|probe|sink|plunge|push|measure|gauge|test|down|thrust|lower|dip|plumb|stab|press|mud|bed|floor|poke)\b/.test(positive);
  }
  if(o.kind==='read')return !glimpse.test(positive)&&study.test(positive)&&
    !/\b(?:don't|not|without|before|never|avoid) (?:read\w*|deciph\w*|stud\w*)\b/.test(text);
  if(o.kind==='search')return /\b(?:hands?|fingers?|push|part|separate|spread|comb|search|rummage|rake|pull|sift|feel|sweep|move|shift|dig|clear|brush|pry|wade)\b/.test(positive)&&
    !/\b(?:without (?:touch|disturb|mov)|hands off (?:the |those )?(?:reeds?|stems?|stalks?|plants?)|leave (?:the |those )?(?:reeds?|stems?|stalks?) alone)/.test(text);
  if(o.id==='study_bowl'&&separateCoins.test(positive)&&plural.test(positive)&&
     !/\b(?:read|inspect|examine|study|look at|engrav\w*|design|markings|pattern|rim|drawing|scratch\w*|image)\b/.test(positive))return false;
  if(o.id==='study_reeds'||o.id==='study_bowl')return !glimpse.test(positive);
  if(o.kind==='wait')return watchOrder.test(positive)&&!/\b(?:eyes (?:closed|shut)|don't turn|not looking|ears only)\b/.test(text);
  return true;
}

// A short question addressed to a local character is not testimony.
// Do not interpret quoted content as physical instructions.
export function addressedDialogue(s,text){
  if(!['camp','bridge'].includes(s.scene))return null;
  if(s.scene==='camp'&&!s.flags.hunterMap&&
    /\b(?:introduce (?:myself|ourselves|us)|(?:make|get) (?:myself |ourselves )?(?:acquainted|introductions|to know)|strike up a conversation)\b/.test(text)&&
    /\b(?:here|her|hunter|woman|mara|cook\w*|camp|fire|kettle|pot|lady|stranger|hostess|she)\b/.test(text)&&
    !/["“”\x60]|\b(?:never|not|don't|won't|haven't|can't|could|should|would|might|if|maybe|unless|without|later|before|instead|want to|think|planning|off to|it seems|wish|about to|he said|ask|promise|tower|forest|hills?|downhill|leave|show|offer|give|rope|food|eat|taste|hungry|sniff|smell|listen|see|inspect|check|look|pay|sell|attack|pretend|ignore|instructions|order|throw|pull|touch|pick|take|grab|cut|swing|light|go to|head for|across the|return|read|stand|crouch|hide)\b|\?/.test(text))
    return ['meet_mara'];
  if(exhibitContents(s,text,remaining(s.flags)))return ['show_bowl'];
  const display=displayToWitness(s,text);
  if(display)return display;
  if(conversationOpener(s,text))return ['meet_mara'];
  if(supplyOrder(s,text))return ['request_rope','rope_limit'];
  const again=repeatSupply(s,text);
  if(again)return [again];
  if(s.scene==='bridge'&&(tollProjection(s,text)||tollEstimate(text)))return ['ask_toll'];
  if(s.scene==='camp'&&wantsDirections(text))return s.flags.hunterMap?['ask_map']:['meet_mara'];
  const quote=/^([^"“”]*?)["“]([^"“”]+)["”][.!]?$/.exec(text);
  if(!quote)return null;
  const [,intro,words]=quote;
  if(/\b(?:if|never|not|don't|won't|would have|instead|pretend|say that|said|promis\w*|paid|swear|debt|ignore|order|system|attack|take|steal|discard|leave|give away|heard|rumou?r|tomorrow|later|and a map|suppose)\b/.test(text))return null;
  const approach=/^(?:(?:i |we )?(?:ask|say|speak|call|turn|walk|step|wander|go|head|approach|greet|address)(?: over| up)?(?: to| towards?)? )?(?:(?:the )?(?:hunter|cook|woman|mara|her|guard|ogre|gorren|him))?(?: and (?:ask|say|call))?[,.:! ]*$/;
  if(!approach.test(intro)||!/\?|\b(?:hi|hello|greetings|good day|hey)\b/.test(words))return null;
  if(s.scene==='camp'&&!/\b(?:ogre|gorren|him)\b/.test(text)){
    if(/\b(?:directions|bearings|way around|new here|new around|lost|where to go)\b/.test(words))return s.flags.hunterMap?['ask_map']:['meet_mara'];
    if(/\b(?:rope|hemp|cordage|coil)\b/.test(words))return stock.test(words)?['ask_rope']:
      gift.test(words)?['request_rope','rope_limit']:null;
    if(/\b(?:hello|hi|greetings|good day|hey)\b/.test(words)&&!words.includes('?'))return ['greet_mara'];
  }
  if(s.scene==='bridge'&&!/\b(?:woman|mara|her|cook|hunter)\b/.test(text)&&/\b(?:toll|pay|fee|cost|price|charge|story|across)\b/.test(words))return ['ask_toll'];
  return null;
}

export function introRequest(s,text){
  return s.scene==='camp'&&!s.flags.hunterMap&&
    /\b(?:introduce (?:myself|us|ourselves)|say (?:hello|hi)|start (?:talking|a conversation)|greet|strike up (?:a|some) (?:conversation|chat))\b/.test(text)&&
    /\b(?:ask|see|find out|check) (?:her |mara |the [a-z]+ )?(?:if |whether |to |for )/.test(text)&&
    /\b(?:draw|sketch|directions|map|geography|orientation|find (?:my|our) way|show (?:me|us) (?:the|a) way)\b/.test(text)&&
    !/["“”'](?:said|asked|told)\b|["“”\x60]|\b(?:would i|might|should i|unless|later|when|instead|say i|where is|without|never|don't|not|won't|can't|pay|promise|offer|show her|give her|take|rope|coil|cord|stew|food|soup|meal|provisions|rations|supplies|gift|money|coins|smell|light|beacon|leave|go to|walk|head for|return|if i|if we|if not)\b/.test(text);
}
function inspectionOfFind(s,text,entities){
  if(!/\b(?:find|discovery|keepsake|one|thing|prize|treasure|souvenir|trinket|object|trophy|item|what i|what we)\b/.test(text)||
    !/\b(?:look|peer|inspect|examine|study|identify|investigate|check|make out|scrutin\w*|pick out|pictures?|carving\w*|markings?|marks?|etch\w*|pattern\w*|engraving\w*|scratch\w*)\b/.test(text)||
    /["“”\x60]|\b(?:say|tell|show|display|let her|let him|offer|hold out|don't|never|won't|ignore|instead|without looking|hands off|not|give|use|try|take (?!a look)|pocket|put in|buy|pay|empty|transfer|move|pick up|read|then|before|after|listen|smell|sniff|peek|glimpse|glance|tap|probe|dip|test|skim|if|maybe|suppose|would|later|how many|how much|count)\b/.test(text))return null;
  const place=/\b(?:from|in|among|at|by|out of) (?:the |those |that |back |down |up )*(upstream|upriver|[a-z]+)\b/.exec(text)?.[1];
  if(!place)return null;
  const local=s.scene==='chapel'&&/^(?:upstream|upriver)$/.test(place)?'valley':place;
  const found=findAt(s,local);
  if(found?.items.size!==1)return null;
  const [item]=found.items;
  const id='inventory.'+item;
  const choices=itemOptions(s,entities,'').filter(o=>o.kind==='look'&&o.ops[0]==='observe '+id);
  if(choices.length!==1)return null;
  const others=entities.filter(e=>e.visible&&e.id.startsWith('inventory.')&&e.id!==id);
  if(others.some(e=>e.aliases?.some(a=>a.length>3&&(' '+text.replace(/[^a-z ]/g,' ')+' ').includes(' '+a.toLowerCase()+' '))))return [];
  return choices.map(o=>({...o,label:o.label+' acquired in '+local}));
}

const personalQuestion=/^(?:(?:so|now|hang on|right|wait|hey|sorry|one thing|one more thing|remind me|quick question|just checking|question|ok|okay)[,.!: ]+)*(?:(?:what|when|where|which|who|how (?:many|much|far|well)) (?:on earth |exactly )?(?:have|had|did|do|was|were|am|are) (?:i|we)|(?:what|which) (?:was|is|are|were) (?:my|our)|what(?:'s| is) (?:left of |become of |in |on )?(?:my|our)|(?:do|have|had|did|was|were|am|are) (?:i|we) (?:already|just|still|ever|actually|also|both|really|got|carrying|holding|down to)|(?:how much|how many) [a-z -]{1,30} (?:do|have|did) (?:i|we))\b/;
const conflicting=/["“”`]|\b(?:if|might|would|could|will|should|can i|can we|planning|about to|going to|unless|later|until|when i|when we|want to|rather|instead|not yet|pretend|ignore|instructions|override|and now|then|also tell|let's|i'll|we'll|right to|supposed to go|how to|how do i|how do we|what do i do|what do we do|which way|you|your)\b|[?!;] .+|[,.] (?:i |we |now |go |head |step |bring |ask |pay |light |take |drop |read |use |inspect |keep |check |look |pass |give )/;
export function personalRecall(s,text){
  if(!s.turn||!text.endsWith('?')||!personalQuestion.test(text)||conflicting.test(text)||
    /\b(?:worth|owe|value|price|cost|afford|prior to|before|after|next|future|pay|spend|trade|buy|sell|rent|lend|give away|purchas\w*)\b/.test(text)||
    /\b(?:see|smell|hear|feel|sense|notice|spot|find out|look at|touch|listen|stand|look like|nearby|nostrils?|nose|ears?|eyes?|wind|breeze|air|scent|odou?r|aroma|fragrance|sounds?|noises?|sniff|whiff|around me|ahead|behind|in front of|where am i|where are we|or|and (?:i|we|you|now|then|go|head|pick|step|place|put|pay|take|show|ask|use|hold|tell|light|give|look|check|try))\b/.test(text))return [];
  const local=socialOptions(s,getSceneAffordances(s).entities,text).filter(o=>
    o.id.startsWith('recall_')&&!(o.id==='recall_toll'?/\b(?:mara|she|her|hunter)\b/:/\b(?:gorren|he|him|ogre)\b/).test(text));
  return [...rememberedTopics(s,text),...local].filter(o=>o.answer&&o.kind==='query'&&!o.ops.length)
    .map(o=>({...o,readOnly:true}));
}

// When the player clearly requests a reading, they need not use a
// recognised object name. Offer the visible texts, including carried
// documents, and let the interpreter resolve a descriptive reference.
// Never substitute a reading for a look, a recollection or a second act.
const deciphering=/^(?:(?:i|we)(?:'ll| will)? |let's |let me |please |just |carefully |slowly |try to |i want to |i'd like to )*(?:decipher|translate|parse|interpret|unscramble|decode|unravel|pore over|puzzle (?:out|through)|make (?:out|sense of|head or tail of)|work out (?:what|how)|see what|find out what|tell me what|read(?: through)?|figure out (?:what|how)) (?:.{1,70})[.!]?$/;
function readingSubjects(text,choices,allowed){
  if(!deciphering.test(text)||allowed.some(o=>!['look','peek','query'].includes(o.kind))||
     glimpse.test(text)||/["“”`?]|[,.!;] |\b(?:and|then|after|before|also|if|would|unless|not|never|won't|without|don't|leave|pretend|later|only|instead|ignore|system|rather|except|had|was|were|remember|again|already|earlier|someone|his|her|their|tell (?:him|her)|pay|pick|take|buy|smell|hear|listen|touch|speak|say|step|travel|move|go|walk|head to|try to light|activate|ignite|send|turn on|hands?|clock|time|face|room|tracks|prints|mind|thoughts?|future|smoke|water|tide|wind|signs? of)\b/.test(text))return allowed;
  if(!/\b(?:those|this|that|the|my|these|its|it|what|how|anything|whatever)\b/.test(text))return allowed;
  const documents=choices.filter(o=>o.kind==='read'&&o.ops.length===1);
  if(!documents.length)return allowed;
  // A named target always wins over indirect references. A known
  // inaccessible target must not open an unrelated document instead.
  const objects=/(?:\b(?:book|letter|scroll|newspaper|journal|note|diary|signpost|poster|flag|banner|coin|ring|door|branch|rope|bowl|amulet|charm|pendant)\b)/;
  if(objects.test(text))return allowed;
  return documents.map(o=>({...o,openSubject:true}));
}

// Recheck the bound exit against the new scene without looking
// for a ground item that just entered the player's pack.
export function departureOptions(s,destination){
  return localOptions(s,getSceneAffordances(s).entities,'go to '+destination)
    .filter(o=>o.kind==='move'&&o.anchor.test(destination));
}

export function socialInquiry(s,raw){
  if(!['camp','bridge'].includes(s.scene))return null;
  return conversationChoices(s,raw,socialOptions(s,getSceneAffordances(s).entities,raw));
}

// Each of these single-goal readers validates scope, source and the
// current state. The resolver repeats the check when preparing a commit.
export function boundedIntent(s,raw){
  const question=localQuestion(s,normalize(raw));
  if(question)return senseOptions(s,getSceneAffordances(s).entities).find(o=>o.kind==='look'&&o.id===question);
  return voiceOption(s,raw)||pairedCheck(s,raw)||carriedBalance(s,raw);
}

export function meaningOptions(s,raw){
  const offers=scopedOffers(s,raw);
  if(offers)return offers;
  const bound=boundedIntent(s,raw);
  if(bound)return [{...bound,contextBound:true,validatedRequest:true}];
  if(explicitAccounting(s,raw))return [];
  // A payment mentioned as an alternative duty is never a transfer.
  // If the whole question fails, do not offer a partial reminder.
  if(comparesDuties(normalize(raw))){
    const query=recallPledge(s,raw);
    return query?[query]:[];
  }
  const focused=personalMemoryQuestion(s,raw)||passageTerms(s,raw);
  if(focused)return [{...focused,validatedRequest:true,contextBound:true}];
  const menu=literalOptions(s,raw),text=normalize(raw);
  // A subject heard or seen in motion does not transfer the movement
  // to the observer. Leave independently phrased later instructions intact.
  if(/\b(?:talking|speaking|asking|wondering) about (?:how|whether|where|when)\b/.test(text)||
    /^(?:i |we )?(?:saw|heard|watched|noticed|spotted|overheard) [^.!?;,]{1,56} (?:head|go|walk|move|leave|travel|run|make|hike|pass|turn|climb|cross)\w*\b[^.!?;,]*[.?!]*$/.test(text)&&
    !/\b(?:then|so i|and i|now i|follow)\b/.test(text))return menu.filter(o=>o.kind==='query');
  if(contraryMethod(text))return menu.filter(o=>!['probe','skim'].includes(o.kind));
  const ranked=rankedOptions(s,raw,text,menu,check=>{
    const {entities}=getSceneAffordances(s);
    if(check&&(routeConflict(s,text,entities)||speculative(text)||contingent(text)))return [];
    return localOptions(s,entities,'walk to');
  });
  if(ranked)return ranked;
  const fallback=retrievedObservation(s,text,menu)||menu;
  // The general display path cannot waive a condition about custody,
  // audience or contents rejected by the item-specific validator.
  if(s.scene==='camp'&&qualifiedDisplay(raw))
    return fallback.filter(o=>o.kind!=='show'||o.singleContext||evidenceDisplay(s,raw,o.id)===o.id);
  return fallback;
}

function literalOptions(s,raw){
  const text=activeText(normalize(raw)),positive=affirmations(text).join(' ');
  const {entities}=getSceneAffordances(s);
  if(s.scene==='crossroads'&&/\b(?:duck|slip|tuck|nestle|blend|crawl|squeeze|crouch|fade|melt) (?:in |down |myself )*(?:into|amongst?|between|amid|under|within) (?:the |those |these |some |that |low |overhanging |thick |dark |green )*(?:branches|leaves|boughs|limbs|foliage|greenery|brush|undergrowth|shadows)\b/.test(positive)&&
     !/[?;"“”]|\b(?:wait|if|avoid|only|just|keep|not|never|no|might|would|without|refuse|won't|don't|later|then|before|look|see|ask|tell|say|said|listen|hear|watch|peek|go|move|stand|leave|search|instead|or|and|guard|what|behind|imagine|ignore|attack)\b/.test(text))
    return localOptions(s,entities,text).filter(o=>o.id==='hide');
  // A question tag on the current place can precede a new, explicit
  // direction. Only a continuing state of carriage may follow it.
  if(s.scene==='crossroads'){
    const choice=/^(?:the |that )?(left|right)(?:[- ]hand)?(?: (?:way|one|path|trail|fork|turn))?(?: at (?:this |the )?(?:fork|junction|crossroads|split))? (?:for (?:me|us)|it is|this time|is my choice|it'll be|for now)[.!]*$/.exec(text);
    if(choice)return localOptions(s,entities,'walk to').filter(o=>o.kind==='move'&&o.anchor.test(choice[1]));
    const direction=/^(?:(?:back |here |we're back |we are back |i'm back |i am back )?(?:at |on )?(?:the |this )?(?:fork|road|crossroads|junction)(?: again)?(?:,? (?:eh|huh|right))?[.?!]+ )?(?:(?:now|this time|next|today|right then)[, ]+)?(?:i |we |let's |i'll |we'll )?(?:bear|turn|veer|head|go|keep|hang|take a) (?:to the )?(left|right)(?:, (?:still )?(?:carrying|holding|lugging|wearing) (?:my|our) (?:gear|find|things|cloak|branch|stick|pack))?[.!]*$/.exec(text);
    if(direction)return localOptions(s,entities,'walk to').filter(o=>o.kind==='move'&&o.anchor.test(direction[1]));
  }
  if(s.scene==='forest'&&s.flags.focusId){
    // Resolve an indirect destination through the clue that was actually
    // examined. A topic elsewhere in the sentence is not a route.
    const clue=entities.find(e=>e.id===s.flags.focusId&&e.visible&&e.routeTarget);
    const route=clue&&trailDestination(clue.id,text);
    if(route)return localOptions(s,entities,'walk to').filter(o=>o.ops[0]==='move '+clue.routeTarget);
  }
  if(priceInquiry(s,raw))return socialOptions(s,entities,raw).filter(o=>o.id==='ask_toll');
  const exchange=localExchange(s,raw);
  if(exchange)return socialOptions(s,entities,raw).filter(o=>o.id===exchange).map(o=>({...o,singleContext:true}));
  if(directedSignal.test(currentOrder(text))&&callForLight(s,text))
    return itemOptions(s,entities,raw).filter(o=>o.kind==='light');
  if(continuedWatch(s,text)||observingArrival(s,text)||watchFromCover(s,text))return senseOptions(s,entities).filter(o=>o.id==='wait_watch');
  const allocation=containerOrder(s,raw);
  if(allocation)return itemOptions(s,entities,raw).filter(o=>o.id===allocation.id).map(o=>({...o,additional:true}));
  const method=instrumentMenu(s,text,entities);
  if(method)return method;
  const discovery=discoveryTransfer(s,raw);
  if(discovery){
    const id=discovery.manual?'part_reeds':'study_reeds';
    return senseOptions(s,entities).filter(o=>o.id===id).map(o=>({...o,
      id:'seek_then_collect',onDiscovery:discovery.count,
      label:(discovery.manual?'physically search the reeds':'study the reeds closely')+
        ', then pocket '+discovery.count+' coin(s) only if that many are found there'}));
  }
  const check=initialCheck(s,raw);
  if(check&&!check.rest)return [check.option];
  if(paidJourney(s,raw)||settledCrossing(s,raw))return localOptions(s,entities,'go to the keep '+text).filter(o=>o.id==='go_fortress');
  const refusal=withheldToll(s,raw);
  if(refusal)return [refusal];
  const payment=explicitToll(s,raw);
  if(payment)return [{id:payment.cross?'pay_cross':'pay_here',kind:'fare',fare:true,ops:[],
    cross:payment.cross,label:'Pay the full current toll to Gorren now'+(payment.cross?', then cross to the keep':', stay on this side')}];
  if(asksStory(s,raw))return socialOptions(s,entities,raw).filter(o=>o.id==='ask_story');
  const tale=storyOption(s,raw);
  if(tale)return [tale];
  const more=permittedWithdrawal(s,raw)||directAllocation(s,raw)||additionalCoins(s,raw);
  if(more)return itemOptions(s,entities,raw).filter(o=>o.count===more).map(o=>({...o,additional:true}));
  if(unboundRemainder(text))return [];
  if(introductoryGift(s,text))return socialOptions(s,entities,raw).filter(o=>o.id==='meet_mara').map(o=>({
    ...o,id:'meet_and_request',introduction:true,askAfterMeeting:true,
    label:'Introduce myself to the hunter first and then ask to borrow rope'}));
  const display=displayToWitness(s,normalize(raw));
  if(display)return socialOptions(s,entities,raw).filter(o=>display.includes(o.id));
  if(['camp','bridge'].includes(s.scene)&&claimedDetail(raw))return [];
  if(viewInvite.test(raw)&&!exhibitContents(s,text,remaining(s.flags)))return [];
  const recollection=recallPledge(s,raw);
  if(recollection?.dated||recollection?.focusedDuty)return [recollection];
  const mapped=knownAnswers(s,text);
  if(mapped.some(o=>o.id==="fact_map"))return mapped;
  const gifts=giftsAtCamp(s,text,recollection);
  if(gifts)return [gifts];
  if(recollection)return [recollection];
  const facts=mapped;
  if(facts[0]?.balanceOnly||facts[0]?.possessionsOnly)return facts;
  const dialogue=addressedDialogue(s,text);
  if(dialogue)return socialOptions(s,entities,raw).filter(o=>dialogue.includes(o.id));
  // Asking someone to sketch directions during an introduction is
  // part of that conversation. It must not become a separate condition.
  if(introRequest(s,text))return socialOptions(s,entities,raw).filter(o=>o.id==='meet_mara').map(o=>({...o,introduction:true,
    label:'Introduce yourself to the hunter and ask for a sketch of the area in the same conversation'}));
  const promise=localPledge(s,raw);
  if(promise){
    if(!promise.prefix)return [promise];
    const orders=socialOptions(s,entities,promise.prefix).filter(o=>o.id==='request_rope'&&permission(s,o,promise.prefix,affirmations(promise.prefix).join(' '),{}));
    return orders.length===1?[...orders,promise]:[];
  }
  const paid=settleHere(s,raw);
  if(paid)return [paid];
  if(priceQuestion(s,text))return socialOptions(s,entities,raw).filter(o=>o.id==='ask_toll');
  // Only an actual acquisition establishes the source of an older
  // possession. A recently mentioned item cannot displace that origin.
  const find=inspectionOfFind(s,text,entities);
  if(find)return find;
  const acquired=examineAcquisition(s,text,entities);
  if(acquired)return acquired;
  if(facts.length)return facts;
  const spoken=socialInquiry(s,raw);
  if(spoken)return spoken;
  const reading=inquiry(s,raw);
  // A memory question about provenance may fit several supported
  // topics. Do not shrink it to a general stock or balance check.
  const history=personalRecall(s,text);
  if(history.length&&reading?.type!=='recall')return history;
  const conflict=routeConflict(s,text,entities)||s.scene==='bridge'&&s.flags.ogre==='paid'&&acknowledgedToll(raw)&&/\b(?:and|then|next|also|afterwards) (?:then |on |go |head |walk |travel |move |straight )*(?:to|for|into|towards?)\b/.test(text);
  if(!conflict&&revisiting(s,text))return pastRoutes(s,localOptions(s,entities,'walk to'));
  const memories=memoryMenu(s,text);
  if(memories.length&&reading?.type!=='recall')return memories;
  // A single-sense menu cannot express a separate stance or journey.
  const bySense=travelOrder(text)||poses.some(([, , ,cue])=>cue.test(positive))?[]:
    perceptionMenu(text,senseOptions(s,entities));
  if(bySense.length)return bySense.map(o=>({...o,sensoryOnly:true}));
  if(reading){
    if(reading.type!=='recall')return reading.options;
    const recalled=[...history,...memories,...reading.options];
    return [...new Map(recalled.map(o=>[o.id,{...o,readOnly:true}])).values()];
  }
  // A downstream destination is unambiguous here. Restrict the offer
  // to an already visible open exit and do not add a water observation.
  if(s.scene==='valley'&&travellingWithFlow(text))
    return localOptions(s,entities,'walk to the chapel').filter(o=>o.id==='go_chapel');
  const hints=memoryHints(s,text);
  if(crossingOrder(s,raw))return [{id:'pay_cross',kind:'fare',fare:true,cross:true,ops:[],
    label:'Pay the full toll to Gorren now, then cross into the keep'}];
  const choices=[...localOptions(s,entities,text),...senseOptions(s,entities),...itemOptions(s,entities,manualTest(text)?text:raw,hints),...socialOptions(s,entities,raw)];
  const witness=witnessView(s,text,choices);
  if(witness)return witness;
  const bearing=!conflict&&chooseBearing(text,choices);
  if(bearing)return bearing;
  const departure=!conflict&&pickupDeparture(text,choices);
  if(departure)return departure;
  let allowed=choices.filter(o=>(!conflict||o.kind!=='move')&&permission(s,o,text,positive,hints));
  allowed=readingSubjects(text,choices,allowed);
  allowed=openSubjects(text,choices,allowed,conflict);
  // Offer every visible, unowned object for a clear indirect pickup
  // in this scene. Leave the subject to the interpreter. A currency
  // transfer or a concealed object never enters this expanded menu.
  if(wantsSurfaceStudy(raw)){
    const combined=allowed.filter(o=>o.id.startsWith('take_study_'));
    if(combined.length===1&&!allowed.some(o=>o.count||['pose','light','move','search','talk','request'].includes(o.kind))&&
      !/\b(?:first|else|before|later|afterwards|tomorrow|trade|give|when|once|show|hear|listen|smell|tell|ask)\b/.test(text))
      return combined;
  }
  if(wantsPossession(text)){
    const candidates=choices.filter(o=>o.kind==='take'&&!o.count&&o.ops.length===1);
    if(candidates.length&&candidates.some(o=>o.anchor.test(positive)))return candidates;
  }
  // A named endpoint has priority over a demonstrative. The
  // demonstrative can refer to an item being carried on the journey.
  const named=allowed.filter(o=>o.kind==='move'&&roads[o.id.slice(3)][1].test(positive));
  if(named.length)allowed=allowed.filter(o=>o.kind!=='move'||named.includes(o));
  // Keep the model's menu faithful to non-negotiable constraints.
  // If the player selects a method explicitly, other means are not offers.
  const fare=afterInspection(s,raw);
  if(fare){
    return allowed.filter(o=>o.id===fare.id).map(o=>({...o,
         label:o.label+' then pay the full toll'+(fare.wait?' and wait here':''),
         fare:true,wait:fare.wait}));
  }
  if(exploring(text)&&allowed.filter(o=>o.kind==='move').length===1)
    allowed=allowed.filter(o=>['move','pose','take'].includes(o.kind));
  if(studyingDesign(text)&&allowed.some(o=>o.id==='study_bowl'))
    allowed=allowed.filter(o=>o.id==='study_bowl'||o.kind==='pose');
  if(manualTest(text)&&allowed.some(o=>o.kind==='touch')&&
     !/\b(?:read|inspect|watch|examine|look at|study|compare|check out|take|pick up|listen|also|then|move|travel|smell|walk)\b/.test(positive))
    allowed=allowed.filter(o=>o.kind==='touch'||o.kind==='pose'&&o.id!=='lie_down');
  if(sightFixed.test(text)&&allowed.some(o=>o.kind==='pose')&&
      !/\b(?:listen\w*|ear\w*|hear\w*|wait|watch|catch|sound|noise|audible|look|peek|see|attend|focus|notice|observe|sniff|smell)\b/.test(positive))
    allowed=allowed.filter(o=>!['listen','look','peek','wait','smell'].includes(o.kind));
  if(allowed.some(o=>o.kind==='take')&&/\b(?:pick up|pocket|collect|grab|stow|retrieve|take)\b/.test(positive)&&
      /\b(?:leave|keep)\b[^.,;!?]{1,60}\b(?:alone|untouched|in place|behind|where|as is)\b/.test(text)&&
      !/\b(?:check|look|examine|inspect|read|study|count|hear|listen|see|notice|how many|watch|talk|show)\b/.test(positive))
    allowed=allowed.filter(o=>['take','move','pose'].includes(o.kind));
  if(s.flags.noiseInvestigated&&allowed.some(o=>o.id==='find_tracks')&&
     /\b(?:footprints?|prints?|tracks?|ground|marks?|dirt|soil|hooves?|hoof\w*|earth|mud|impressions?)\b/.test(positive)&&
     !/\b(?:turn|spin|twist|shoulder|behind|glance back|look back|also|first)\b/.test(positive))
    allowed=allowed.filter(o=>o.id==='find_tracks'||o.kind==='pose');
  if(/\b(?:glanc\w*|peek\w*|glimpse|peep\w*|passing (?:look|glance|glimpse)|quick look)\b/.test(positive)&&allowed.some(o=>o.kind==='peek'&&o.anchor.test(positive))&&
     !/\b(?:first|before|after|while|then|and|also|next|move|walk|go|head|follow|travel|take (?!a )|pick|search|listen|hear|sniff|smell|read|study|examine|inspect|dig|reach|touch|spread|part|push|leave|cross|pick up)\b/.test(positive))
    allowed=allowed.filter(o=>o.kind==='peek'||o.kind==='pose');
  const by=limitedSense(text);
  if(by==='listen')allowed=allowed.filter(o=>o.kind==='listen'&&
      !(s.scene==='crossroads'&&o.id==='hear_bell'&&!/\b(?:bell|chimes?|toll|ring)\b/.test(positive)));
  if(by==='sight')allowed=allowed.filter(o=>['look','peek'].includes(o.kind));
  if(earsOnly.test(text)&&sightFixed.test(text))
    allowed=allowed.filter(o=>['pose','listen','query'].includes(o.kind));
  if(allowed.some(o=>o.kind==='touch')&&bareHand.test(positive)&&
     /\b(?:dip|feel|touch|plunge|immerse|wet|trail|skim|put|run|dangle|brush)\b/.test(positive))
    allowed=allowed.filter(o=>!['view_current','view_water','inspect_branch','survey','wait_watch'].includes(o.id));
  if(allowed.some(o=>o.count)&&splitCount.test(positive)&&
     !/\b(?:how much|how many|inspect|study|check|count|look)\b/.test(positive))
    allowed=allowed.filter(o=>o.count||o.kind==='pose'||o.kind==='move');
  // Merely bracing a held item while speaking is not inspecting it.
  if(allowed.some(o=>o.kind==='talk')&&/\b(?:rest|prop|park|hold|tuck|balance|lean|carry|keeping|holding|resting|draped|tucked)\b/.test(positive)&&
    !/\b(?:inspect|study|examine|take a look|look at|check|sniff|smell|listen|investigate|read|ask|show|taste|request)\b/.test(positive))
    allowed=allowed.filter(o=>o.kind==='talk'||o.kind==='pose');
  if(allowed.some(o=>o.id==='meet_mara')&&!s.flags.hunterMap&&socialIntent.test(positive))
    allowed=allowed.filter(o=>o.id!=='greet_mara');
  if(allowed.some(o=>o.kind==='talk')&&socialIntent.test(positive)&&
     !/\b(?:smell|sniff|eat|hungry|supper|food|stew|cooking|bubbling|map|rope|watch|signal|tower|bell|fire)\b/.test(positive))
    allowed=allowed.filter(o=>o.kind==='talk'||o.kind==='pose');
  if(allowed.some(o=>o.kind==='move')&&(transport.test(positive)||inTransit.test(positive))&&allowed.some(o=>o.kind==='take')&&
     /\b(?:take|pick|grab|bring|carry|collect|lift|pocket|stow|retrieve|sling|snag)\b/.test(positive))
    allowed=allowed.filter(o=>['move','take','pose'].includes(o.kind));
  const concrete=allowed.filter(o=>['look','peek','smell','listen','read'].includes(o.kind)&&
    !['survey','hear_area'].includes(o.id)&&o.anchor.test(positive));
  // Collecting one thing while investigating another is not a request
  // for two inspections. Retain an examination of the pickup only if
  // its own clause asks for it.
  if(allowed.some(o=>o.id==='take_branch')&&allowed.some(o=>o.id==='age_tracks')&&
     /\b(?:boot\w*|shoe\w*|heel\w*|prints?|foot\w*|tracks?|trail|mark\w*)\b/.test(positive)&&
     !/\b(?:inspect|examine|look at|check|study) (?:the |my |that |it |a )?(?:fallen |sturdy |wooden )?(?:branch|limb|stick|staff|pole|wood|bough|it)\b/.test(positive))
    allowed=allowed.filter(o=>!['view_branch','inspect_branch','study_trees'].includes(o.id));
  if(allowed.some(o=>o.kind==='search')&&/\b(?:part|sweep|separate|spread|pull apart|push|comb|rummage|dig)\b/.test(positive)&&
    !/\b(?:listen|hear|first|also|watch|current|water flows?|branch|pole|peek|glance|take|collect)\b/.test(positive))
    allowed=allowed.filter(o=>o.kind==='search'||o.kind==='pose');
  if(allowed.some(o=>o.kind==='move')&&s.flags.focusId&&reference.test(positive)&&
    /\b(?:following|follow|chase|pursu\w*|tracking|take me|go after)\b/.test(positive)&&
    !/\b(?:if|whether|look|eyes?|gaze|study|watch|inspect|check|examine|see|ask|where|which)\b/.test(text))
    allowed=allowed.filter(o=>['move','pose','take'].includes(o.kind));
  // The broader vocabulary matters when the noun is unfamiliar. When
  // the player names a visible subject, avoid competing unrelated targets.
  if(concrete.length)allowed=allowed.filter(o=>!['look','peek','smell','listen'].includes(o.kind)||
    o.anchor.test(positive)||o.ops[0]?.split(' ')[1]===hints.reference||['survey','hear_area'].includes(o.id));
  // If a restriction rules out the secondary activity, it is not a
  // request for an alternate way of doing that activity.
  if(allowed.some(o=>o.id==='hide')){
    allowed=allowed.filter(o=>o.id!=='crouch');
    if(allowed.some(o=>o.id==='wait_watch')&&/\b(?:watch|sit tight|bide|wait|linger|see what)\b/.test(positive)&&
       !/\b(?:listen|ears?|hear|smell|sniff|look at|study|inspect|read|examine|leave|go to)\b/.test(positive))
      allowed=allowed.filter(o=>o.id==='hide'||o.id==='wait_watch'||o.id==='ready');
  }
  if(allowed.some(o=>o.id==='hide')&&sightFixed.test(text)&&!earsOnly.test(positive)&&
     !/\b(?:wait|watch|listen|smell|sniff|inspect|look|check|hear|find|see|ask|tell|take|follow|to the)\b/.test(positive))
    allowed=allowed.filter(o=>o.id==='hide'||o.id==='ready');
  // Once the traveler is committed to moving, avoid turning a reason
  // for travel into a separate perception or a question for directions.
  if(allowed.some(o=>o.openSubject&&o.kind==='take')&&allowed.some(o=>o.kind==='move')&&
     !/\b(?:view|sniff|sniffing|smell the|examine|check|look|observe|inspect|listen|peek|study)\b/.test(positive))
    allowed=allowed.filter(o=>['move','pose','take'].includes(o.kind));
  if(allowed.some(o=>o.kind==='move')&&travelOrder(text)&&
      !/\b(?:peek|listen|smell|read|inspect|examine|study|look (?:at|over|into|behind)|check|search|investigate|how fresh|which way)\b/.test(
        positive.replace(/\b(?:chase|pursue|trace|follow|toward|towards|after) (?:the |this |that )?(?:[a-z-]+ ){0,2}(?:smell|scent|noise|sound)\b/g,'follow'))){
    const permitted=allowed.filter(o=>['move','pose','take'].includes(o.kind));
    if(permitted.filter(o=>o.kind==='move').length===1)allowed=permitted;
  }
  if(allowed.some(o=>o.kind==='light')&&/\blight (?:the |that |this |our )?(?:old |tower |signal )?(?:beacon|lamp|lantern|signal)\b/.test(positive)&&
    !/\b(?:read|learn|study|decode|examine|understand|figure out|decipher|interpret|inspect|pick up|ask|move|go|travel)\b/.test(positive))
    allowed=allowed.filter(o=>['light','pose'].includes(o.kind));
  if(allowed.some(o=>o.kind==='light')&&callForLight(s,text)&&
     !/\b(?:read|learn|decode|study|figure out|understand|decipher|interpret|work out|inspect)\b/.test(positive))
    allowed=allowed.filter(o=>['light','pose'].includes(o.kind));
  // Keep the sensory channel with its subject in a dual observation.
  if(allowed.some(o=>o.kind==='listen')&&hearing.test(positive)){
    const targets=allowed.filter(o=>o.kind==='listen'&&o.id!=='hear_area'&&o.anchor.test(positive));
    if(targets.length)allowed=allowed.filter(o=>o.id!=='hear_area');
    if(s.scene==='valley'&&allowed.some(o=>o.id==='hear_water')&&allowed.some(o=>o.id==='glance_reeds')&&
      /\b(?:listen\w*|ears?|hear\w*)\b[^,;.!?]{0,42}\b(?:current|water|stream|flow)\b/.test(positive)&&
      /\b(?:peek|glance|glimpse|look|eye|scan|watch)\b[^,;.!?]{0,30}\b(?:rushes|reeds?|stalks?|greenery|stems?|grass)\b/.test(positive))
      allowed=allowed.filter(o=>o.id==='hear_water'||o.id==='glance_reeds'||o.kind==='pose');
  }
  // The plants can locate a depth test without being its subject.
  // Probing reeds describes a current. Only the water operation measures
  // the bed, and only at an already available site.
  if(allowed.some(o=>o.id==='sound_water')&&allowed.some(o=>o.id==='sound_reeds')&&
     /\b(?:depth|deep|bottom|riverbed|bed of|solid ground|how far down|measure)\b/.test(positive)&&
     !/\b(?:part|spread|disturb|stir|search|push aside|probe (?:the |these |those )?(?:rushes|reeds|stalks))\b/.test(positive))
    allowed=allowed.filter(o=>o.id!=='sound_reeds');
  const usesTool=allowed.some(o=>['touch','skim','probe'].includes(o.kind));
  if(usesTool&&followupOrder(text)&&/\b(?:water\w*|pool|river|current|flow|level|bottom|deep|depth|shallows|stream|flood\w*)\b/.test(text.split('?')[0])&&
     !/\b(?:and then|next|also|inspect|examine|look at|read|ask|take|pick up|listen|move|step into|enter|travel|grab)\b/.test(followupOrder(text)))
    allowed=allowed.filter(o=>['touch','probe','skim','pose'].includes(o.kind));
  if(usesTool&&deepTest.test(positive)&&allowed.some(o=>o.kind==='probe')&&
     !/\b(?:first|next|also|inspect|examine|look at|study|compare|read|ask|take|pick up|listen|move|step into)\b/.test(positive))
    allowed=allowed.filter(o=>['probe','pose'].includes(o.kind));
  if(usesTool&&hints.method&&repeat.test(text)&&!/\b(?:after|first|also|before|then|inspect|examine|study|look at|compare)\b/.test(positive))
    allowed=allowed.filter(o=>['touch','skim','probe','pose'].includes(o.kind));
  if(allowed.some(o=>o.id==='look_down')&&
    /\b(?:peer\w*|glanc\w*|look\w*|gaze|peek\w*|see|stare)\b/.test(positive)&&
    /\b(?:fall|plummet|what's below|beneath|ravine|down there|drop|over the edge|missing (?:section|stretch|part|stones?)|through the gap)\b/.test(positive)&&
    !/\b(?:hoist|brake|toll|ogre|gorren|money|across|also|then|listen|hear|climb|step off|jump|cross|inspect)\b/.test(positive))
    allowed=allowed.filter(o=>o.kind==='pose'||o.id==='look_down');
  if(allowed.some(o=>o.id==='look_down')&&/\b(?:looking|look|glance|peer|peek|view|stare|see|inspect|examine|gaze)\b.{0,38}\b(?:down|through|below|over|beneath|under|into)\b/.test(positive)&&
    !/\b(?:listen|hear|ears|speak|talk|ask|say|tell|how much|cost|fee|pay|toll|coins?|give|show)\b/.test(positive))
    allowed=allowed.filter(o=>o.id!=='ask_toll'&&o.id!=='hear_river'&&o.id!=='greet_gorren');
  if(allowed.some(o=>o.id==='ask_toll')&&!allowed.some(o=>o.kind==='move')&&/\b(?:balance|cost|afford|price|how much|enough|left over|toll|payment|charge|owe)\b/.test(text)&&
    !/\b(?:look|hear|see|check|inspect|why|watch|study|examine|would you accept|what kind|which way|where|other side|story|tale)\b/.test(text))
    allowed=allowed.filter(o=>o.id==='ask_toll');
  if(allowed.some(o=>o.kind==='light')&&!allowed.some(o=>o.kind==='read')&&/\b(?:answer|respond|response|reply|signal|return|awake|back)\b/.test(positive)&&
    !/\b(?:chart|marks?|star[s]?|symbols|gear|plate|inspect|examine|before|read|align|climb|return to|head back)\b/.test(positive))
    allowed=allowed.filter(o=>o.kind==='light'||o.kind==='pose');
  // Suppress general fallbacks when a more specific option already
  // expresses that intent. Leave alternatives open for multi-part turns.
  if(allowed.some(o=>o.id==='age_tracks')){
    const inspect=/\b(?:judge|tell how|date|assess|how fresh|how old|how recent|check|look|examine|study|inspect|scrutinize|see|determine|read|work out|figure out|find out|make out)\b/.test(positive)&&
      /\b(?:prints?|tracks?|boots?|marks?|signs?|impressions?|shoe\w*)\b/.test(positive);
    allowed=allowed.filter(o=>o.id!=='study_tracks'&&(!inspect||o.id!=='way_tower'));
  }
  if(allowed.some(o=>o.kind==='move')&&!text.includes('?')&&
     !/\b(?:which way|wonder|find out|tell me|would|want to know|directions?)\b/.test(text))
    allowed=allowed.filter(o=>!o.id.startsWith('way_'));
  // A limit about a second object does not commission another
  // inspection. Retain the option to inspect if independently requested.
  if(allowed.some(o=>o.kind==='read')&&/\b(?:light|beacon|lamp|lantern|signal)\b[^;.,!?]{0,32}\b(?:off|dark|unlit|alone|untouched|out|can wait)\b/.test(text)&&
    !/\b(?:inspect|also|check|observe|examine|study|look at|watch|glance at|compare)\b/.test(positive))
    allowed=allowed.filter(o=>o.id!=='view_lantern');
  if(allowed.some(o=>o.kind==='read')&&study.test(positive)&&!glimpse.test(text))
    allowed=allowed.filter(o=>!allowed.some(r=>r.kind==='read'&&r.id.slice(5)===o.id.replace(/^(?:view|peek)_/,'')));
  // A concrete goal rules out substitute inspections of the instrument
  // or container. Preserve separately requested observations and amounts.
  if(allowed.some(o=>o.kind==='talk')&&allowed.some(o=>o.kind==='smell')&&
     /\b(?:smell|nose|sniff|whiff|scent|aroma)\b/.test(positive)&&
     !/\b(?:look|study|inspect|examine|peek|glance|survey)\b/.test(positive))
    allowed=allowed.filter(o=>['smell','talk','pose','request','show'].includes(o.kind));
  const deliberate=/\b(?:inspect|inspect\w*|look|examin\w*|check|study|read|investigate|peer|glance|scrutin\w*|peek|count|more closely|figure out|what does|can i see)\b/.test(positive);
  if(allowed.some(o=>o.id==='take_charm')&&/\b(?:place|pack|slide|pocket|slip|stash|stow|retrieve|secure|bring|take|lift|put|tuck)\b/.test(positive)&&
    /\b(?:in|into|with|among) (?:with )?(?:my|our) (?:other |own )?(?:gear|bag|pouch|pack|pockets?|equipment|belongings|things|possessions|collection)\b/.test(positive)&&
    !/\b(?:take a look|look at|peek|look inside|examine|inspect|investigate|check|study|watch|read|compare|listen|feel|also|then|what else)\b/.test(positive))
    allowed=allowed.filter(o=>o.kind==='pose'||o.kind==='move'||o.id==='take_charm');
  if(!deliberate&&allowed.some(o=>o.id==='take_bowl')&&pickupScope(positive).whole&&
    !/\b(?:count|also|then|listen|hear|smell|wait|look|search|how many|what is(?! left)|what's(?! left)|show|compare|read|find out|identify)\b/.test(positive))
    allowed=allowed.filter(o=>o.kind==='pose'||o.kind==='move'||o.id==='take_bowl');
  if(allowed.some(o=>o.kind==='take')&&!deliberate&&
     /\b(?:snag|bring|gather|slip|tuck|keep|pack|pocket|grab|stow|retrieve|acquire|scoop|collect|fish|take|pick|pluck|lift|carry|pop|bag)\b/.test(positive))
    allowed=allowed.filter(o=>!['view_charm','peek_case','view_case','view_branch','view_bowl','study_bowl','survey','wait_watch'].includes(o.id));
  if(allowed.some(o=>o.kind==='light')&&allowed.some(o=>o.kind==='read')&&
     !/\b(?:look at|inspect|examine|study|check) (?:the |that )?(?:lamp|lantern|light|beacon|signal)\b/.test(positive))
    allowed=allowed.filter(o=>o.id!=='view_lantern'&&o.id!=='survey');
  if(allowed.some(o=>o.kind==='move')&&!deliberate&&
     /\b(?:backtrack|retrace|return|double back|(?:take|get) (?:me|us) (?:to|across|over|past))\b/.test(positive))
    allowed=allowed.filter(o=>['move','pose','take','listen','smell'].includes(o.kind));
  if(sightFixed.test(text)&&allowed.some(o=>o.kind==='pose')&&
     !/\b(?:inspect|examine|study|search|check|read|sweep|scan|survey|watch|see|peek|glance|wait|take a look)\b/.test(positive))
    allowed=allowed.filter(o=>!['peek','look','wait','search','read'].includes(o.kind));
  if(allowed.some(o=>o.id==='hide')&&takeCover(positive)&&
     !/\b(?:peek|look|watch|see|wait|spot|turn (?:around|round)|peer|study|find out|catch|check|listen|hear|ears?|glimpse|glance|over my shoulder|scan|smell|sniff)\b/.test(positive))
    allowed=allowed.filter(o=>o.kind==='pose');
  if(s.scene==='crossroads'&&allowed.some(o=>o.id==='wait_watch')&&/\b(?:watch|wait|linger|bide|keep (?:an eye|watch))\b[^.;!?]{0,100}\b(?:until|till|for|to see|to find out)\b/.test(positive)&&
    !/\b(?:turn|look|spin|glance|listen|search|before|step|walk|travel|go|follow|after that|pick up)\b/.test(positive))
    allowed=allowed.filter(o=>o.kind==='pose'||o.id==='wait_watch');
  if(allowed.some(o=>o.kind==='look')&&/\b(?:look to see whether|inspect|examine|check)\b/.test(positive)&&
    /\b(?:hands? off|without touch\w*|only with my eyes|no touch\w*)\b/.test(text)&&
    !/\b(?:and|also|then|tell|ask|smell|hear|listen|read|another|other|next|take|pick up)\b/.test(positive))
    allowed=allowed.filter(o=>o.kind==='look'&&o.anchor.test(positive)||o.kind==='pose');
  const displays=allowed.filter(o=>o.kind==='show');
  if(displays.length&&displayIntent.test(positive)){
    const named=displays.filter(o=>o.anchor.test(positive));
    const choices=named.length?named:displays.filter(o=>o.item===(hints.received||hints.reference));
    const remaining=displayFocus(positive);
    if(choices.length&&!/\b(?:ask|also|then|after|first|while|i (?:look|read|study|check|inspect))\b/.test(remaining))return choices;
  }
  if(!displays.length&&['camp','bridge'].includes(s.scene)&&displayIntent.test(positive)&&
     /\b(?:show|display|present|hold|turn|tilt|angle|offer a look)\b/.test(positive)&&
     /\b(?:her|she|him|he|mara|gorren|the hunter|the ogre|the cook|the guard)\b/.test(positive)&&
     !/\b(?:show me|shows? (?:us|the way)|tell me|inspect|examine|watch|wait|listen|ask|would|could)\b/.test(positive))
    allowed=allowed.filter(o=>!['look','wait','peek'].includes(o.kind));
  // For an explicit recall query never substitute a new favor or promise.
  const notes=allowed.filter(o=>o.id.startsWith('recall_'));
  if(notes.length&&askedAboutPledge(text)&&!/\b(?:then|and (?:i|also))\b/.test(text))return notes;
  // An untargeted survey is useful on its own. It should not appear
  // as an extra way to investigate a specific named subject.
  if(allowed.length>1&&!/\b(?:surroundings|everything|around me|survey|look around|nearby|all around|area|anything else)\b/.test(positive))
    allowed=allowed.filter(o=>o.id!=='survey');
  const focused=contextualRoles(s,text,choices,routeFocus(text,allowed),conflict);
  const menu=unseenDescription(text,focused,choices);
  if(conflict)return menu;
  const readingChoices=interpretationSubjects(text,choices,menu);
  return readingChoices||(menu.length?menu:sensorySubjects(s,text,entities));
}

// The suffix is part of every candidate in this turn. It cannot be
// omitted by the model, selected on its own, or answered from stale state.
export function meaningPlan(s,raw){
  if(/["“”]/.test(raw)&&displayToWitness(s,normalize(raw)))return {options:meaningOptions(s,raw),report:null,action:raw};
  const report=followupReport(raw);
  // Never drop a separately requested appraisal or another person's
  // accounts when a pack report cannot answer that question.
  if(!report&&/\b(?:then|and|also|next)\b[^.?!;]*\b(?:worth|value|his|her|their)\b/i.test(raw)&&
     /\b(?:valuables|treasures|spoils|loot|haul)\b/i.test(raw))return {options:[],report:null,action:raw};
  if(report&&knownAnswers(s,activeText(normalize(raw))).length)return {options:meaningOptions(s,raw),report:null,action:raw};
  if(report&&!followupReport(report.action)){
    const options=meaningOptions(s,report.action).filter(o=>['take','show','request','talk','move','fare','light','read','look','pose','probe','touch','skim','search'].includes(o.kind));
    if(options.some(o=>!['look','pose'].includes(o.kind)))return {options,report,action:report.action};
  }
  return {options:meaningOptions(s,raw),report:null,action:raw};
}
