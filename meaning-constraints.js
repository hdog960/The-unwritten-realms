import {displayFocus} from './social-options.js';
import {continuedWatch,observingArrival} from './meaning-perception.js';
import {callForLight,exploring,cargo,limitedSense,watchFromCover,activeText,takeCover,transport,standOrder,travelOrder,lookAround,followupOrder} from './meaning-language.js';
import {normalize,addressedDialogue,affirmations,glimpse,hearing,contingent,inTransit} from './meaning-options.js';

const explicitSense=/\b(?:listen\w*|hear\w*|ears?|audible)\b/;
const vision=/\b(?:see|watch|sight|eyes?|peek|peer|glance|look|check|spot|identify|turn|spin|view|scan|find|make out|examine|inspect|read|study|trace|gaze)\b/;
const motion=/\b(?:walk|follow(?:ing)?|travel|head (?:to|for|towards?|down(?:hill)?|up(?:hill)?|back|into|out|over|off)|hike|set off|go (?:to|toward|back|up|down)|set out|make my way|approach|enter|return to|cross the)\b/;
const actualTake=/\b(?:pick (?:it |them )?up|pocket|collect|grab|stow|retrieve|take (?:the|one|two|three|all|those|these|it|them|just|only|both))\b/;
const questionLead=/^(?:what|which|where|how|why|if|is|are|could|would|should|did|do|does|has|have|can|will|may)\b/;
const smell=/\b(?:smell\w*|sniff\w*|scent\w*|aroma|whiff|nose|inhale|nostrils?)\b/;
const limitSight=/\b(?:eyes (?:closed|shut)|without (?:turning|looking|seeing)|(?:not|don't|never|won't) (?:turn|look)|only (?:listen|hear)|by ear alone)\b/;
const scopeDeny=/^(?:please )?(?:i |we )?(?:don't|do not|never|won't|will not|cannot|can't|avoid|refuse to|no |not |imagine |suppose |maybe |if )/;
const poseCues={
  crouch:/\b(?:crouch\w*|kneel\w*|one knee|haunches|squat\w*|hunker\w*|duck down|lower myself|get (?:down |very )?low)\b/,
  hide:/\b(?:hide|take cover|conceal myself|slip behind|duck behind)\b/,
  stand:/\b(?:stand (?:up|back up|upright)|to my feet|back on my feet|rise to|straighten up)\b/,
  ready:/\b(?:raise my guard|brace myself|guard up|defensive stance|ready myself)\b/,
  lie_down:/\b(?:lie flat|lie down|go prone|on my belly|flat on)\b/
};
const costs=new Set(['take','talk','request','light','show','touch','probe','skim','search','move']);
export const perceptual=new Set(['listen','smell','peek','look','read','search','wait']);

// The usefulness of a named item may be uncertain while the following
// acquisition order is definite. Preserve every modal in the order itself.
const appraisal=/^(?:that|this|the) ((?:(?:stout|solid|strong|old|long|sturdy|straight|fallen|silver|little|shiny|wooden|ash|moon) )*(?:branch|stick|limb|bough|charm|pendant|(?:bit|piece) of (?:fallen )?wood)) might (?:come in handy|be useful|prove useful|be handy|help|be worth keeping)(?: (?:on|in|for|during) (?:a |the |that |this )?(?:slope|climb|journey|trip|road|trail|descent|walk|long run))?[.;!] (?=(?:(?:i|we)(?:'ll| will)? |please )?(?:bring|take|pick|pack|grab|stow|carry|retrieve|pocket) (?:it|that|this)\b)/;
function prospective(text,choices){
  const match=appraisal.exec(text);
  if(!match)return text;
  const id=/\b(?:pendant|charm)$/.test(match[1])?'take_charm':'take_branch';
  if(choices[0]?.id!==id||choices.slice(1).some(o=>o.kind!=='move'))return text;
  return text.slice(match[0].length);
}

// Extra observations must have their own perceptual evidence. A person
// addressed in conversation, a tool being used, or a hoped-for reply is
// not automatically a second object of study. Explicit sequences already
// checked against their individual states are handled before this test.
function independentActs(text,choices){
  const visuals=choices.filter(o=>['look','read','peek'].includes(o.kind));
  const social=choices.some(o=>o.kind==='talk'||o.id.startsWith('ask_')||o.id.startsWith('greet_'));
  if(social&&choices.some(o=>o.id.startsWith('greet_'))&&
     !/\b(?:greet|hello|hi|hail|good (?:day|morning|evening)|howdy|hey|excuse me|pardon me|introduce|meet|call out|speak to|talk (?:to|with|the (?:hunter|ogre|guard) into)|get (?:her|his|their) attention)\b/.test(text))return false;
  const light=choices.findIndex(o=>o.id==='light_lantern');
  const reading=choices.findIndex(o=>o.id==='read_chart');
  if(light!==-1&&reading!==-1){
    const chart=/\b(?:brass|pla(?:te|que)|diagram|chart|directions?|instructions?|markings?|engraving|inscription|etchings?|alignment|read|decode|decipher)\b/;
    if(!chart.test(text))return false;
    const parts=text.split(/\b(?:then|next|afterwards|followed by)\b/);
    if(parts.length===2){
      const [before,after]=parts.map(p=>chart.test(p));
      if(before!==after&&before!==(reading<light))return false;
    }
  }
  if(!visuals.length)return true;
  const cues=text.match(/\b(?:look|watch|see|eyes?|glance|spot|study|check|inspect|examine|survey|observe|peer|peek|read|decipher|scan|view|make out|find out|what (?:is|are|does)|how (?:deep|far|old|fresh))\b/g)||[];
  if(social&&!cues.length)return false;
  if(visuals.length>1&&cues.length<visuals.length){
    // A shared verb can apply to two explicitly conjoined objects.
    if(!cues.length||!/(?:\band\b|\bboth\b| as well as )/.test(text)||
       !visuals.every(o=>o.anchor?.test(text)))return false;
  }
  return true;
}

export function covered(s,text,choices,catalog){
  // A single-goal validator has already checked the bounded source
  // including any deferments. Generic word-level tests can mistake a
  // postponed journey for a second command. The learned ID alone never
  // sets this flag. It is revalidated in the live menu before the action.
  if(catalog[0]?.scopedOffer&&!catalog[0].sequenceStart&&catalog.every(c=>c.scopedOffer))return choices.length===1&&catalog.includes(choices[0]);
  if(catalog.length===1&&catalog[0]?.validatedRequest)return choices.length===1&&choices[0]===catalog[0];
  if(catalog[0]?.precedes)return choices.length===2&&choices[0]===catalog[0]&&choices[1].clause!==choices[0].clause;
  if(catalog[0]?.singleContext)return choices.length===1&&choices[0].singleContext;
  if(catalog[0]?.introduction)return choices.length===1&&choices[0]===catalog[0];
  // Ordered travel and observation are validated separately in their
  // respective scenes. Omitting or reversing either invalidates the turn.
  if(catalog[0]?.sequenceStart)return choices.length===catalog.length&&choices.every((c,i)=>c===catalog[i]);
  if(catalog[0]?.sensoryOnly)return choices.length===1&&choices[0].sensoryOnly;
  if(continuedWatch(s,text)||observingArrival(s,text)||watchFromCover(s,text))return choices.length===1&&choices[0].id==='wait_watch';
  if(catalog[0]?.onDiscovery||catalog[0]?.additional)return choices.length===1&&choices[0]===catalog[0];
  if(catalog[0]?.kind==='fare')return choices.length===1&&choices[0]===catalog[0];
  if(catalog.some(o=>o.speech))return choices.length===catalog.length&&choices.every((o,i)=>o===catalog[i]);
  text=activeText(text);
  const positive=affirmations(text).join(' ');
  if(choices.length>1&&!independentActs(positive,choices))return false;
  const has=kind=>choices.some(x=>x.kind===kind);
  const physical=choices.filter(x=>x.kind!=='query');
  if(physical.some(o=>o.openSubject)&&choices.length>1&&
     !((has('take')||has('pose'))&&has('move')||has('pose')&&has('take')))return false;
  if(!physical.length){
    if(!choices.every(x=>x.answer))return false;
    const ordered=positive.split(/(?:[.?!;] |, | and | then )/).length>1||/\b(?:and|then|next|also|first)\b/.test(text);
    const wantsStep=standOrder.test(positive)&&catalog.some(o=>o.id==='stand')||
      travelOrder(text)&&catalog.some(o=>o.kind==='move')||
      actualTake.test(positive)&&catalog.some(o=>o.kind==='take')&&!questionLead.test(text);
    return !ordered||!wantsStep;
  }
  if(choices.length===1&&(choices[0].cross||choices[0].story||addressedDialogue(s,text)?.includes(choices[0].id)))return true;
  // Do not silently drop an independent command in a two-part request.
  if(has('pose')&&catalog.some(o=>o.id==='look_back')&&!choices.some(o=>o.id==='look_back'||o.id==='wait_watch')&&
     /\b(?:look|turn|spin|glance|stare|peek|peer|watch|find out|see|check|scan|identify)\b[^.!?;]{0,64}\b(?:behind|back there|over my shoulder|rear|snap|racket|noise|commotion|disturbance|crack|whatever|whoever)\b/.test(positive)&&
     !limitSight.test(text))return false;
  if(standOrder.test(positive)&&catalog.some(o=>o.id==='stand')&&!choices.some(o=>o.id==='stand'))return false;
  if(transport.test(positive)&&catalog.some(o=>o.kind==='take')&&catalog.some(o=>o.kind==='move')&&
     (!has('take')||!has('move')))return false;
  if(travelOrder(text)&&catalog.some(o=>o.kind==='move')&&!has('move'))return false;
  const ordered=/\b(?:and|then|next|afterwards|followed by|also|first)\b|[.!?;] /.test(text);
  // A separate goal of dating or checking a trail is not answered
  // by picking up the item lying beside it, or by giving directions.
  if(ordered&&has('take')&&catalog.some(o=>o.id==='age_tracks')&&
    /\b(?:judge|assess|tell|decide|see|determine|check|work out|find out|examine|study|learn)\b/.test(positive)&&
    /\b(?:prints?|boot\w*|foot\w*|tracks?|marks?|impressions?|shoes?)\b/.test(positive)&&
    /\b(?:age|old|recent|fresh|long ago|how long|new|today)\b/.test(positive)&&
    !choices.some(o=>o.id==='age_tracks'))return false;
  if(ordered&&catalog.some(o=>o.kind==='light')&&catalog.some(o=>o.kind==='read')&&
     /\b(?:read|decode|decipher|translate|understand|make sense|interpret|study|learn|means?|says?|say)\b/.test(positive)&&
     (!has('read')||!has('light')))return false;
  if(ordered&&catalog.some(o=>o.kind==='talk')&&catalog.some(o=>o.kind==='smell')&&
     smell.test(positive)&&(!has('smell')||!has('talk')))return false;
  const renewed=!!limitedSense(text)||!!followupOrder(text)||/(?:[.!,;] | but )(?:(?:i'm|i am|we are) )?(?:all ears|ears? only|eyes? only|(?:my )?ears? (?:open|pricked)|[a-z]+ by ear)\b/.test(text)||/(?:[.!,;] | but )(?:(?:i|we) )?(?:just |only )?(?:look|listen|peek|watch|hear|study|observe|inspect|examine|glance|sniff|smell|check|read)\b/.test(text);
  const immediatePose=physical.every(c=>c.kind==='pose'&&c.anchor.test(positive.split(/\bif\b/)[0]))&&!/^if\b/.test(text);
  if(!positive||scopeDeny.test(text)&&!(renewed&&physical.every(c=>perceptual.has(c.kind)))||contingent(text)&&!immediatePose&&!(has('request')&&/\bask\b.*\bif\b/.test(text)))return false;
  // Giving a place the same test refers to the proven prior method.
  // It is not an offer of property. No other transfer gains this exception.
  const repeatProbe=choices.length===1&&choices[0].kind==='probe'&&choices[0].repeatedTest&&
    choices[0].retrieved&&/\bgive (?:the|this|that) [a-z -]{1,45} (?:the |that )?same (?:test|treatment|check|probe|going over|once over|attention|measurement|sounding|workout)\b/.test(positive);
  if(!repeatProbe&&/\b(?:show|give|hand|throw|bring|offer|pass|toss) (?:it|the |my |him|her|them|these|those)/.test(positive.replace(/\b(?:a|my|one|the|bare|open) hand\b/g,'palm'))&&
     !(has('light')&&callForLight(s,text))&&!has('show')&&!has('request')&&!has('take')&&!/\b(?:(?:closer?|careful|quick|good|proper|thorough|detailed|long) (?:look|inspection|examination)|look at|once.over)\b/.test(positive))return false;
  if(has('move')&&/\b(?:and|then|next|while|also) (?:i |we )?(?:talk|call(?! (?:a )?(?:halt|stop))|take(?! (?:the |that |this |a |my )?(?:[a-z-]+ ){0,2}(?:trail|route|path|way|fork|road|track|passage|pass|lane|turn|exit|turning|stairs?|crossing|bridge|span|steps?)\b)|pay|ask|greet|shout|tell|inspect|check|read|study|show|examine|search|pick|give|say|look|watch|listen|speak|use)\b/.test(text))return false;
  // Keep conjunctions between affirmative clauses for this test.
  // Flattening them made two destinations look like a single trip.
  if(has('move')&&/\b(?:walk|enter|climb|travel|go|head|follow)\b.*\b(?:and|then|next) (?:i |we )?(?:walk|enter|climb|travel|go|head|follow)\b/.test(affirmations(text).join(' then ')))return false;
  if(has('move')&&!has('take')&&(cargo(text.split(/\b(?:then|and|before)\b/)[0])&&/\b(?:then|and|before)\b/.test(text)||
    inTransit.test(text)&&cargo(positive)))return false;
  if(has('move')&&choices.at(-1).kind!=='move')return false;
  const costly=choices.filter(x=>costs.has(x.kind));
  // A final move may follow a separately requested local inspection
  // or pickup. A new scene cannot supply extra actions in this snapshot.
  if(has('move')&&choices.slice(0,-1).some(x=>!['pose','take','look','peek','read','listen','smell'].includes(x.kind)))return false;
  if(costly.length>1){
    if(costly.length!==2||costly[0].kind!=='take'||costly[1].kind!=='move')return false;
    const departure=/\b(?:off|away|onward) (?:we|i) (?:go|walk|march|run|head|ride|jog|stroll)\b/;
    const split=positive.search(departure.test(positive)?departure:inTransit.test(positive)?inTransit:exploring(text)?/\b(?:let's|let us|off to|time to)\b/:motion);
    if(!transport.test(positive)&&(split<0||!/\b(?:take|bring|pick|grab|carry|pack|pocket|stow|sling|snag|collect|lift|retrieve)\b/.test(positive.slice(0,split))))return false;
  }
  if(has('pose')&&choices[0].kind!=='pose')return false;
  const stances=choices.filter(x=>x.kind==='pose');
  if(stances.length>1&&(stances.length!==2||stances.filter(x=>['ready','relax'].includes(x.id)).length!==1||
      choices[1].kind!=='pose'))return false;
  if(catalog.some(o=>o.id==='glance_reeds')&&catalog.some(o=>o.id==='hear_water')&&
    /\b(?:peek|glance|glimpse)\b/.test(positive)&&hearing.test(positive)&&(!has('peek')||!has('listen')))return false;
  if(choices.length>1&&has('listen')&&(has('look')||has('peek'))&&!vision.test(positive))return false;
  if(choices.length>1&&!/\b(?:and|then|while|also|plus|with|as i|to|for|so|once)\b|[.?!,;]\s/.test(text))return false;
  // Explicit posture, hearing and visible searches remain independent
  // requirements even when the utterance describes a single purpose.
  for(const [id,cue] of Object.entries(poseCues)){
    if(cue.test(positive)&&!(id==='crouch'&&s.flags.posture==='crouched')&&!(id==='hide'&&s.flags.coverId)&&
       !(id==='stand'&&s.flags.posture==='standing')&&!(id==='lie_down'&&s.flags.posture==='prone')&&!choices.some(x=>x.id===id)&&!(id==='crouch'&&choices.some(x=>x.id==='hide'))&&
       !(id==='ready'&&s.flags.combatReady)&&!questionLead.test(text))return false;
  }
  if(positive.match(/\b(?:listen|strain my ears|cup my ear|cock an ear)\b/)&&!has('listen'))return false;
  if(smell.test(has('show')?displayFocus(positive):positive)&&!has('smell')&&!has('move')&&!has('query'))return false;
  if(!questionLead.test(text)&&actualTake.test(positive.replace(/\b(?:in|inside|from|out of) (?:my |our |the )?(?:own )?pocket\b/g,'in pouch'))&&
     !/\b(?:take (?:the |a |one |another )?(?:time|moment|path|road|left|right|trail|fork|look|peek|glance|sniff|step|closer)|take (?:it|them) in|pocket (?:is|has)|keep .* pocket)\b/.test(positive)&&
     !has('take')&&!has('request')&&!has('move'))return false;
  if(choices.some(x=>['take','request','light','move','probe','skim','search','talk'].includes(x.kind))&&
     /\b(?:unless|might|would i|would happen|just asking|later|not yet)\b/.test(prospective(text,choices).replace(/^[^.;!?]*\bfirst, [a-z' -]+ later[.!;] /,''))&&
     !(has('request')&&/\bask\b.*\bif\b/.test(text)))return false;
  if(choices.some(x=>x.kind==='take')&&/\b(?:how many|count|look at|examine|inspect|study)\b/.test(positive)&&
     !choices.some(x=>x.kind==='query'||x.kind==='look'||x.ops.length===2))return false;
  if(choices.some(o=>o.kind==='show')&&choices.length>1&&
    !/\b(?:then|after|also|while)\b/.test(positive))return false;
  if(!has('move')&&catalog.some(o=>o.kind==='move')&&inTransit.test(positive)&&!questionLead.test(text))return false;
  if(!has('move')&&motion.test(positive.replace(/\bfollow (?:my|our) nose\b/g,'sniff').replace(/\b(?:(?:my|our|your|his|her|their) head|head (?:held|kept)) (?:down|up|back|low)\b/g,'').replace(/\b(?:step|walk|go|move) (?:right )?(?:over |up )?to (?:her|him|mara|gorren|the (?:woman|hunter|cook|artist|man|ogre))\b/g,''))&&!questionLead.test(text)&&
     !/\b(?:my eyes|with my gaze|listening|visually|follow (?:the )?(?:current|flow|line|water))\b/.test(positive))return false;
  if((has('look')||has('peek')||has('wait')||has('read'))&&limitSight.test(text))return false;
  if(choices.some(o=>o.id==='look_back'||o.id==='wait_watch')&&
     explicitSense.test(positive)&&!vision.test(positive))return false;
  if(choices.some(o=>o.id==='look_back')&&s.scene==='crossroads'&&
     !lookAround.test(positive)&&!/(?:behind me|glimpse)/.test(positive))return false;
  if(has('search')&&glimpse.test(positive)&&!/(?:part|spread|separate|push)/.test(positive))return false;
  if(has('listen')&&!hearing.test(positive)&&!/(?:silent|quiet|tune|strain|underneath|gulp|roar|gurgle)/.test(positive))return false;
  if(has('pose')&&physical.length===1&&catalog.some(o=>o.id==='look_back')&&lookAround.test(positive)&&
     /\b(?:then|while|after|and|first|also|before)\b/.test(positive)&&!limitSight.test(text))return false;
  if(has('pose')&&physical.length===1&&/\b(?:and|then|while|to) (?:i )?(?:look|listen|examine|read|inspect|peek|search|see|watch|study|glance)\b/.test(positive))return false;
  if(has('pose')&&physical.length===1&&!takeCover(positive)&&!choices.some(c=>poseCues[c.id]?.test(positive))&&
     /\b(?:head|ear|eyes?|hand|finger|look|peer|reach|see|listen|read|knees? deep|up the|down the)\b/.test(positive))return false;
  return true;
}

// The model used to receive choices which could never pass validation.
// For short menus, project the same whole-request constraints onto each
// possible list of up to three distinct actions. This checks coherence,
// never simulates a turn and never uses an outcome as a selection hint.
export function viableMenu(s,raw,catalog){
  if(catalog[0]?.scopedOffer&&!catalog[0].sequenceStart&&catalog.every(c=>c.scopedOffer))return {options:catalog,maxActions:1};
  if(catalog[0]?.precedes)return {options:catalog,maxActions:2};
  if(catalog[0]?.singleContext)return {options:catalog,maxActions:1};
  if(catalog.length<2||catalog.length>8)return {options:catalog};
  const text=normalize(raw);
  const singles=catalog.filter(c=>covered(s,text,[c],catalog));
  const viable=new Set(singles);
  // Keep short legal sequences together. A flat list cannot convey
  // that walking must come last or that two observations are alternatives.
  const plans=singles.map(c=>[c.id]);
  const enumerate=catalog.length<=4;
  let minimum=singles.length?1:4;
  const combine=prefix=>{
    if(prefix.length>1&&covered(s,text,prefix,catalog)){
      for(const c of prefix)viable.add(c);
      minimum=Math.min(minimum,prefix.length);
      if(enumerate)plans.push(prefix.map(c=>c.id));
    }
    if(prefix.length===3||!enumerate&&viable.size===catalog.length&&minimum===1)return;
    for(const c of catalog)if(!prefix.includes(c))combine([...prefix,c]);
  };
  if(enumerate||viable.size!==catalog.length)combine([]);
  const options=catalog.filter(c=>viable.has(c));
  // If there is no supported combination, keep the original decline
  // path. Absence of a plan is never permission to change the world.
  const ordered=enumerate&&plans.length<=8&&plans.some(p=>p.length>1)&&
    (minimum>1||options.length>singles.length)?plans:null;
  // When alternatives are mutually exclusive, the response grammar
  // can rule out invalid combinations before the model generates them.
  const maxActions=enumerate&&plans.length?Math.max(...plans.map(p=>p.length)):3;
  return {options:options.length?options:catalog,ordered,maxActions,requiredTogether:options.length>1&&minimum===options.length};
}
