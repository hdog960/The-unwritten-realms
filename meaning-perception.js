// When a speaker specifies HOW they are investigating but describes the
// subject indirectly, let the model ground it against visible candidates
// for that sense. The scene authorizes every operation. This can never
// choose travel, a hand search, a payment, a promise or an item transfer.
const aural=/\b(?:listen\w*|hear\w*|ears?|audible|by sound|noise\w*|sounds? like|sound of|tune in|catch (?:a|the) sound|eavesdrop\w*|make out (?:a|the) sound)\b/;
const scent=/\b(?:smell\w*|nose|sniff\w*|scent\w*|whiff|inhale|breath\w* in|aroma|odou?r)\b/;
const visual=/\b(?:eye\w*|look\w*|inspect\w*|watch\w*|see\w*|spot\w*|peek|glanc\w*|view\w*|read|scan|gaze|glimpse|study|examine|survey)\b/;
const other=/["“”`]|\b(?:ignore|pretend|never|avoid|don't|won't|instead|unable|lose|can't|do not|wouldn't|if not|forget it|already|earlier|recall|remember|did i|tell|ask|promise|offer|say|speak|said|heard|imagine|move|follow|walk|travel|go|jump|pay|advance|head|uphill|downhill|approach|return|retrace|enter|visit|climb|descend|wander|hike|backtrack|explore|reach|set out|off to|towards?|meet|talk|chase|pursue|trail|tap|branch|stick|wood|rod|pole|staff|feed|drop|hole|bottom|depth|measure|sink|splash|skim|push|plunge|press|brush|finger|hand|steps|leg|knee|hunker|cover|trade|give|call|probe|feel|taste|touch|take|pick|grab|pocket|wear|raise|crouch|stoop|bend|kneel|hide|stand up|rise|sit down|drop|search|part|push|dip|lower|lie down|then|attack|equip|strike|smash|throw|light up|turn on)\b/;
const noSight=/\b(?:eyes? (?:are |stay |remain |tight |firmly )?(?:closed|shut|forward|ahead|straight|front)|(?:close|closing|shut|shutting|squeeze|squeezing|cover|covering) (?:my |both |both my |our )?eyes(?: shut)?|facing (?:forward|ahead|front)|without (?:looking|seeing|turning)|by ear alone|ears only|no (?:looking|turning))\b/g;

export function perceptionMenu(text,available){
  // "if I close my eyes" describes the means of listening now. Any
  // condition on an external event still needs the conditional resolver.
  const t=text.replace(new RegExp('(?:if (?:i|we) )?'+noSight.source,'g'),' ').trim();
  if(other.test(t)||/\b(?:unless|if|would|might|when|later|maybe|did|could have|what happens|what will|not|before|why|used to)\b/.test(t))return [];
  const ears=aural.test(t),nose=scent.test(t);
  if(ears===nose||visual.test(t))return [];
  const kind=ears?'listen':'smell';
  const options=available.filter(o=>o.kind===kind&&o.id!=='hear_area');
  if(!options.length)return [];
  // Do not favor an incidental landmark over the subject just because
  // both match an anchor. The complete original text remains with Qwen.
  const named=options.filter(o=>o.anchor.test(t));
  return named.length?named:options;
}

export function observingArrival(s,text){
  if(s.scene!=='crossroads'||s.flags.noiseInvestigated||/["“”`]|\b(?:unless|attack|charge|throw|run|move|leave|never|avoid|don't|not|without|no|turn away|ears only|listen|hear|eyes shut|stop watching|if i|when i|pay|instead|arm|hide|duck|crouch|stand|drop|guard|look away|then)\b/.test(text))return false;
  const patient=/\b(?:allow|give|grant|let|leave)\b[^.!?;]{1,70}\b(?:a chance|a minute|a moment|time|an opportunity|room|show|come out|step out|reveal|appear|emerge)\b/;
  return patient.test(text)&&/\b(?:watch\w*|eyes? on|keep an eye|lookout|see (?:who|if|what|whether)|show (?:itself|themselves)|reveal (?:itself|themselves))\b/.test(text)&&
    /\b(?:twig|crack|snap|rustl\w*|branch|creature|animal|whoever|whatever|behind|rear|sound|noise|disturbance|movement|stalker|stranger)\b/.test(text);
}
