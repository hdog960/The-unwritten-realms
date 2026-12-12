// Give a disambiguating question or observation a chance when the
// short-list omitted the very thing the player's clause describes.
// Recover at most one supported local sense. Never add a physical act.
import {rankedIntents} from './meaning-retrieval.js';

const framing=/^(?:(?:i|we) (?:don't mind|am not afraid of|am used to|can handle|can deal with|have no problem with) (?:heights|water|the dark|the noise|the smell|the cold)|(?:the |that |this )?(?:money|gold|cash|loot|coins?|crowns?|treasure|noise|racket|smell)(?:'s| is| are) (?:just )?(?:a distraction|beside the point|irrelevant|unimportant)|(?:never mind|forget|enough of) (?:that|this|the (?:money|coins|noise|smell|weather|view)))[,.!;] /;
const order=/^(?:(?:please|i|we|now|just|only|let's|let me|carefully|quietly|gently) )*/;
const forbidden=/["“”`]|\b(?:once|when|as soon as|permission|only on|subject to|provided|providing|granted|assuming|unless|maybe|might|not|never|don't|can't|won't|instead|later|before|after|until|tomorrow|should|suppose|pretend|said|told|asked|would i|wish|ignore|refuse|avoid|except|rather|stop|or|and|then|also|put|drop|touch|place|throw|toss|hand|palm|skin|fingers?|hold|lift|go to|walk|head to|jump|pay|take|pocket|claim|plunge|poke|use|dip|stick|reach|pick|spend|send|borrow|give|swear|pledge|ask|talk|shout|test|hide|crouch)\b/;
const scope=/^(?:i |we )?(?:just |only )?(?:want to know|want to see|want to find out|wonder|am wondering|am curious|am curious about) (?:who|what|why|which|how|where)\b/;
// Bound the full nominal phrase and point of view as well as the
// method. An extra condition or a second object invalidates the match.
// More revealing methods (reading, handling, searching) stay on their
// ordinary authorization paths even when the ranker strongly prefers them.
const method=/^(?:peer|study|survey|check|examine|observe|inspect|trace|scan|watch|gaze|look)(?: (?:closely|carefully))? (?:at |into |over |down |through |out |past |down through |down over )?/;
const viewpoint=/ (?:from (?:here|above|this side|this bank|where (?:i|we) (?:am|are|stand))|without (?:touching (?:it|anything)|moving|going closer))$/;
const physical={
  look_down:/^(?:ravine|edge|gap|ledge|drop|parapet|abyss|chasm|gorge|broken stretch|missing stretch|hole|space between the (?:slabs|boards|stones))$/,
  view_current:/^(?:flow|current|drift|direction|movement) of (?:the )?(?:stream|water|river|foam|reeds)$|^(?:stream|current|flow|drifting foam)$/,
  view_brake:/^(?:(?:damaged|broken|lifting|hoist|stopping) )?(?:brake|mechanism|winch|hoist|gear|ratchet)$/,
  age_tracks:/^(?:(?:recent|fresh|old|muddy|boot|heel|human|deep) ){0,3}(?:tracks|footprints|treads?|bootprints?|prints|marks|soles)$/
};
const question={
  look_down:/\b(?:under|below|ravine|edge|gap|ledge|drop|parapet|abyss|chasm|gorge)\b/,
  view_current:/\b(?:flow|current|drift|direction|downstream|upstream)\b/,
  view_brake:/\b(?:brake|winch|hoist|gear|ratchet)\b/,
  age_tracks:/\b(?:tracks|footprints|treads?|bootprints?|boots|soles)\b/
};

function flowQuestion(s,request){
  if(s.scene!=='valley')return;
  // Speculation about where the flow leads never entails following it.
  const text=request.replace(/^(?:if (?:i|we) (?:let|used?) (?:the |this |that )?(?:stream|flow|current|water) (?:be |as )?(?:my|our|a) guide,? |if (?:i|we) (?:followed|went with) (?:the |this |that )?(?:current|water|stream|flow),? )/,'');
  if(text===request||!/^where (?:would|might|could) (?:(?:it|that|this) (?:lead|take|bring|carry) (?:me|us)|(?:i|we) (?:end up|wind up|land|arrive))\?$/.test(text))return;
  return 'view_current';
}

// A request for information may name a journey or a future transaction.
// Consume the whole question and any limit before offering only a look.
export function localQuestion(s,text){
  if(text.length>300||!text.includes('?'))return;
  if(s.scene==='valley')
    return flowQuestion(s,text.replace(/ (?:i'm |we're )?(?:just |only )?(?:getting (?:my|our) bearings|curious|asking|wondering|checking the direction)[.!]?$/,''));
  if(s.scene!=='bridge')return;
  const question=text.replace(/ (?:i|we)(?:'ll| will) (?:deal with|discuss|consider|think about) (?:the |his )?(?:toll|fare|price|fee) (?:after|once|when) (?:i|we) (?:know|understand|find out)[.!]?$/,'');
  const defect=/^(?:what(?:'s| is) (?:wrong|broken|damaged|the matter) (?:with|on)|what(?:'s| has) (?:gone wrong with|happened to)) (?:the|that|this) ([a-z -]+?)(?: here)?\?$/.exec(question);
  if(defect&&physical.view_brake.test(defect[1]))return 'view_brake';
}

export function recoverLocal(s,text,menu,senses){
  if(text.length>300||menu.some(o=>o.readOnly||o.validatedRequest||o.count||o.fare||o.speech||o.onDiscovery||
    !['look','peek','smell','listen','query','read'].includes(o.kind)))return;
  const focus=text.replace(framing,'').replace(/ (?:i'll |we'll )?(?:stay|remain|wait) (?:here|put|in place|on (?:this|the same) (?:bank|side))(?: (?:for now|while (?:i|we) (?:work|figure) (?:that|it) out))?[.!]?$/,'');
  if(forbidden.test(focus))return;
  const flow=flowQuestion(s,focus);
  if(flow)return senses.find(o=>o.id===flow);
  const parts=focus.replace(/[.!]$/,'').split(/[.!;] /);
  if(parts.length>2||parts.length===2&&!scope.test(parts[0]))return;
  const action=parts.at(-1).replace(order,'');
  if(!method.test(action))return;
  const noun=action.replace(method,'').replace(viewpoint,'').replace(/^(?:the|those|this|that|these) /,'');
  for(const phrase of new Set([action,focus,text])){
    const [top,next]=rankedIntents(s.scene,phrase);
    if(!next||top.score< -20||top.evidence<15||top.score-next.score<12)continue;
    const option=senses.find(o=>o.id===top.id&&o.kind==='look');
    if(!option||!option.anchor.test(action)||option.ops.length!==1||
       menu.some(o=>o.id===option.id)&&focus===text||!physical[option.id]?.test(noun))continue;
    if(parts.length===2&&!question[option.id].test(parts[0]))continue;
    return option;
  }
}
