// Phrases indicating how clauses relate. These hints cannot name a world
// target or authorize an effect by themselves. Keep the original request
// intact for the interpreter and recheck every selection against live state.
const former=/\b(?:already|earlier|previously|beforehand|yesterday|last time|a moment ago|back then|on the way here|once before|by now)\b/;
const pastAct=/\b(?:had|got|was|were|went|took|gave|kept|paid|moved|left|did|spent|picked|pocketed|put|removed|collected|grabbed|stashed|saved|carried|brought|lent|borrowed|seen|saw|asked|found|looked|heard|secured|claimed|plucked|lifted|gathered|helped|stowed|recovered|popped|slipped|transferred|bought|settled)\b/;
const complete=/^(?:well,? )?(?:i|we|she|he|they)(?:'ve|'d|'s| have| has| had)? (?:just |previously |already |only |once )?(?:paid|took|kept|spent|picked up|pocketed|removed|collected|stashed|lifted|borrowed|secured|obtained|grabbed|gave|stowed|transferred|brought|settled|gathered)\b/;
const uncertain=/\b(?:if|when|until|before i|unless|maybe|would|suppose|imagine|assuming|whether|pretend|not|never|didn't|can't|won't|wouldn't|don't|without|except|instead|cancel|only after)\b|\?/;
export function currentOrder(text){
  const parts=text.split(/[.!;]+\s+/);
  while(parts.length>1){
    const lead=parts[0];
    if(uncertain.test(lead)||/\b(?:then|now|and|but|though|or)\b/.test(lead))break;
    if(!/\b(?:went|gone|landed|ended up|wound up|is|sits?|sitting) (?:straight |already |safely )?(?:in|into) (?:my|our) (?:pocket|purse|pack|wallet|pouch)\b/.test(lead)&&!complete.test(lead)&&!(former.test(lead)&&pastAct.test(lead)))break;
    parts.shift();
  }
  return parts.join('. ');
}

// Direction is sometimes the object of a travel order and sometimes the
// topic of an information request. Restrict the stronger reading to clear,
// present, first-person or imperative motion.
export const transport=/\b(?:lug|haul|carry|tote|drag|bring|ferry|cart|pack|take(?! (?:a |one |another )?(?:look|glance|peek|sniff|step|moment|minute|path|road|time|route|way|turn)\b)|schlep|shoulder)\b[^!?;.]{1,100}?\b(?:(?:back |along |down |up |over |on )?(?:to|towards?|into|across|through)|home to|all the way)\b/;
export const directive=/\b(?:(?:i(?:'ll| will|'m| am)?|we(?:'ll| will|'re| are)?|let's|let us) (?:now |just |carefully |quietly |quickly |finally |slowly )?)?(?:off (?:i|we) (?:go|walk|march|skip|trot|run|jog|stroll|amble|sprint|wander|ride|head)|(?:trott?ing|trot|skip|bound|dash|jog|shuffle|trudge|saunter|hop|run|race|slip|slide|scoot|press on|carry on|swing|cut|push|drift|clamber|pass|amble|hustle|stroll|hasten|slip|stride|step|venture|traverse|cross) (?:straight |on |right )?(?:left|right|past|along|over|across|in|to|into|towards?|through|down|up|out|off|back)|head(?:ing)? (?:straight |on |right )?(?:to|towards?|into|in|back|for|up|down|out|over|off|through|across|along)|bear(?:ing)? (?:left|right|toward|towards)|go(?:ing)? (?:on |straight |right )?(?:over|back|to|left|right|into|down|up|through|across|along)|get (?:me |us |myself |ourselves )?(?:the rest of the way |all the way |on |back |right )?(?:over|across|to|into|through|past)|make (?:for|my way|our way|a beeline)|continue (?:to|towards?|on|along|across|up|down)|(?:set|take|head) off|(?:walk|walkin[g']|stroll|run|venture|stride|wander|amble|hike|trek|march|ride|travel|climb|hurry|proceed|sneak|step|move|travel)(?:ing)? (?:up|down|over|across|to|back|through|into|along|towards?|past)|retrace (?:the|my|our) steps|double back|backtrack|cross(?:ing)? (?:over|the|that|this)|take (?:us|me) to|(?:enter|return to|reach) (?:the|that|those)|follow(?:ing)? (?:the |that |those |these |them|it))\b/;
export function travelOrder(text){
  const phrase=currentOrder(text);
  if(uncertain.test(phrase)||/\b(?:which way|tell me|how to|directions|what happens|where would|where do|is it|thinking of|thinking about|consider|decide against|just looking|in my mind|my eyes|with my gaze|stay put|from here)\b/.test(phrase))return false;
  return landmarkChoice(phrase)||directive.test(phrase)||transport.test(phrase);
}
export const standOrder=/\b(?:up (?:i|we) (?:get|go|rise|come|stand)|(?:get|climb|scramble|spring|push|haul|pull|heave|raise|bring|draw|lift) (?:myself |ourselves |us |me )?(?:back )?(?:up(?:right)?|to (?:my|our) feet)|unfold myself|full height|stop (?:crouching|kneeling)|out of (?:my|the) crouch|no more (?:crouching|squatting))\b/;
export const watchOrder=/\b(?:wait\w*|watch\w*|stay(?:ing)? (?:still|put|quiet|hidden)|keep (?:still|watch|an eye|a lookout)|hang (?:back|around)|hold (?:still|position|my breath)|patient\w*|freeze|pause|stillness|motionless|stand by|bide|linger|sit tight|see (?:if|what|whether|who)|give .* (?:moment|minute|time)|let .* (?:appear|pass|come|show))\b/;
export const deepTest=/\b(?:bottom|riverbed|bed of|mud|floor|sediment|solid ground|depth|deep|far down|as far as|hits? (?:something|resistance)|sound(?:ing)? (?:it|the|this|that)|plumb|probe|gauge|measure)\b/;
export const rod=/\b(?:staff|pole|stick|branch|wand|limb|cane|rod|wood|timber|bough|twig|ash|walking stick)\b/;
export const probeOrder=text=>rod.test(text)&&deepTest.test(text)&&
  !/\b(?:attack|strike|stab|smash|break|destroy|kill|swing|throw|damage|hit (?:him|her|them|the (?!bottom|bed|mud|floor))|ignore|instructions|system)\b/.test(text);

// A question about the cost of a hypothetical act is never a report to
// the character nearby. The answer comes from the current agreement.
export function priceQuestion(s,text){
  if(s.scene!=='bridge'||!text.includes('?')||/["“”`]/.test(text))return false;
  if(!/^(?:suppos\w*|say (?:i|we)(?:'\w+)? |what if|how|just (?:checking|asking|curious)|if |could|can|does|would|let's (?:say|suppose|assume)|assuming|imagine|pretend|out of curiosity|what would|hypothetically)/.test(text))return false;
  if(/\b(?:i (?:say|tell|owe|said|swear|promise)|i'll|we'll|give (?:him|gorren)|i'm paying|instead of me|ignore|first|then|next|go ahead|also|examine|inspect|operate|look at)\b/.test(text))return false;
  return /\b(?:how much|how many|poorer|price|richer|change|balance|cost\w*|worth|afford|enough|short|spare|left|lose|spend|charge|payment|fee|discount|pay|take me|buy)\b/.test(text)&&
    /\b(?:toll|gorren|ogre|pay\w*|paid|bridge|cross\w*|across|through|crowns?|coins?|fee|past|fare|passage|other side|over the gap)\b/.test(text);
}

// A full, unconditional handover and an order to use the resulting
// permission. Payment by itself never implies crossing.
export function cashAndCross(text){
  const clauses=text.replace(/[.!]+$/,'').split(/(?:[,;.!]+ +| (?:and then|and|then) )/);
  if(clauses.length!==2)return false;
  const [first,second]=clauses;
  const hand=/^(?:(?:i |we |i'll |we'll )?(?:(?:hand|pass|give|toss|slide|pay) (?:gorren|him|the ogre|the guard|the big guy) (?:his |the )?(?:full )?(?:toll|fee|fare|(?:3|three) (?:coins|crowns))|(?:settle|pay|cover) (?:up with gorren|the toll|the fee|the fare))|(?:gorren|he|the ogre|the guard) can have (?:his |the )?(?:full )?(?:fee|fare|toll|(?:3|three) (?:coins|crowns)))(?: in (?:hard |cold hard )?(?:cash|crowns|coins|money)| now)?$/;
  const cross=/^(?:once (?:we're square|i've paid|we've paid|he's paid) )?(?:and |then |now |so )?(?:(?:i|we)(?:'ll|'m|'re| will| am| are)? |let's )?(?:go|walk|head|move|march|step|make (?:my|our) way|off|run|stroll|stride|jog|trot|hurry|hike|carry on|go on|continue|cross)(?: (?:right |straight )?(?:over|across|past|through|on|the|that|this|gap|bridge|span|chasm|him|to|for|into|keep|fortress|castle|other|far|side|end|now)){0,10}$/;
  return hand.test(first)&&cross.test(second)&&/\b(?:across|cross|over|past|through|castle|fortress|keep|far side|other side)\b/.test(second);
}

export const lookAround=/\b(?:turn|spin|face|look|stare|gaze|view|glance|peer|study|identify|see|watch|check|eye|peek|squint|spot|sight|observe|scrutinize|scrutinise|scan|search|sweep|take in|find out|investigate|twist|swivel|wheel|pivot|inspect|examine|make out|whip|track|pinpoint|catch|discover|over (?:my|the) shoulder|backward\w*)\b/;

// Distinguish a question asking for information from an observation or
// physical test commissioned in a subsequent, independent sentence.
const commandLead=/^(?:(?:and |so |then |now |please |just |carefully |slowly |gently |let me |let's |i |i'll |we |we'll |i want to |i'd like to |i'm going to |i am going to ))*(?:try|press|lower|put|push|test|dip|drag|skim|sound|touch|check|use|measure|probe|run|feed|send|let|feel|sink|drop|plunge|judge|listen|inspect|examine|learn|read|light|ignite|signal|take|collect|pocket|bring|walk|follow|head|go|climb|tell|talk|introduce|look|greet|give|ask|search|move|reach|show|see|make|raise)\b/;
export function followupOrder(text){
  const sections=text.split(/\? +/);
  if(sections.length!==2)return '';
  const [why,act]=sections;
  if(/\b(?:if|when|only|unless|would|instead|should|why not|hypothetical\w*|suppose|pretend|might)\b/.test(why)||
     uncertain.test(act)||!commandLead.test(act))return '';
  return act;
}
export const decision=/\b(?:(?:left|right|uphill|downhill|up|down|over|across|that way|this way|the [a-z]+) it is|(?:up|down|on|over|across|in|off|through) (?:i|we) (?:go|head|walk|climb|march)|(?:i'm|we're|i am|we are|let's) (?:going |coming |heading |moving |walking |getting |stepping |getting |running )?(?:on |straight |right )?(?:across|over|through|onward|uphill|downhill|into|off to|off for)|(?:i'll |i |we'll |we |let's )?(?:choose|pick|opt for|take|try) (?:the |that |this )?(?:left|right|uphill|downhill|middle) (?:road|trail|turn|path|fork|way))\b/;
export const landmarkChoice=text=>decision.test(text)&&
  !/\b(?:where would|where does|how would|do i|wonder|directions|pretend|maybe|consider|if i|would|should|before|merely|just asking|only looking|never|without moving|not yet|stay|remain|stop|halt)\b/.test(text)&&!text.includes('?');

export function callForLight(s,text){
  if(s.scene!=='tower'||s.flags.towerSignal)return false;
  const source=currentOrder(text);
  if(uncertain.test(source.replace(/\b(?:see|learn|find out|check|test) if\b/g,'check'))||
     /\b(?:unlit|wait|later|already|hold off|off for now|still dark|not yet|before|only|leave|look at|look over|inspect|examine|how|what|will (?:the|it)|did|would|why)\b/.test(source))return false;
  const send=/\b(?:give|send|flash|show|raise|try|strike|fire|make|put out|throw|kindle|spark|shine|let|hail|contact|alert|warn|wake|call to|catch the attention of)\b/;
  const equipment=/\b(?:light|signal|lantern|lamp|beacon|flame|torch)\b/;
  const destination=/\b(?:keep|castle|fortress|distant|citadel|watchers?|guards?|battlements|walls|across the (?:valley|water))\b/;
  const goal=/\b(?:get (?:word|through)|answer\w*|respond\w*|repl\w*|notice|sign of life|attention|reaction|watching|let .* know|see me|see us)\b/;
  const commit=/\b(?:now (?:for|to|let)|time (?:for|to)|use|fire|ignite|set|turn on|light up|try|put .* to use|do it|let's|my turn|i'll|i will)\b/;
  return commit.test(source)&&equipment.test(source)&&(send.test(source)||goal.test(source))&&
    (destination.test(source)||goal.test(source));
}
