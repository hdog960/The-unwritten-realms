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
    if(/^(?:i|we)(?:'ve| have| had) (?:been (?:through|to)|seen|visited|crossed|tried|taken|explored|come (?:from|through))\b/.test(lead)&&
       !uncertain.test(lead)&&!(/\b(?:and|but|then)\b/.test(lead))) {parts.shift();continue;}
    if(uncertain.test(lead)||/\b(?:then|now|and|but|though|or)\b/.test(lead))break;
    if(!/\b(?:went|gone|landed|ended up|wound up|is|sits?|sitting) (?:straight |already |safely )?(?:in|into) (?:my|our) (?:pocket|purse|pack|wallet|pouch)\b/.test(lead)&&!complete.test(lead)&&!(former.test(lead)&&pastAct.test(lead)))break;
    parts.shift();
  }
  return parts.join('. ');
}

// Direction is sometimes the object of a travel order and sometimes the
// topic of an information request. Restrict the stronger reading to clear,
// present, first-person or imperative motion.
export const transport=/\b(?:lug|haul|carry|tote|drag|bring|ferry|cart|pack|take(?! (?:a |one |another )?(?:look|glance|peek|sniff|step|moment|minute|path|road|time|route|way|turn)\b)|schlep|shoulder)\b[^!?;.]{1,100}?\b(?:(?:back |along |down |up |over |on )?(?:to(?! (?:see|find|read|judge|use|make|feel|check|ask|look|tell|get|carry|help|show|keep|bring|see|assess|learn|examine|inspect|study|gauge|work out|figure out|take|try|probe|detect|measure|test|listen|discover|determine|stand|sit|decide|look|talk|watch|prove|wait|compare|pick|light|hold|do|be)\b)|towards?|into|across|through)|home to|all the way)\b/;
export const directive=/\b(?:(?:i(?:'ll| will|'m| am)?|we(?:'ll| will|'re| are)?|let's|let us) (?:now |just |carefully |quietly |quickly |finally |slowly )?)?(?:off (?:i|we) (?:go|walk|march|skip|trot|run|jog|stroll|amble|sprint|wander|ride|head)|(?:trott?ing|trot|skip|bound|dash|jog|shuffle|trudge|saunter|hop|run|race|slip|slide|scoot|press on|carry on|swing|cut|push|drift|clamber|pass|amble|hustle|stroll|hasten|slip|stride|step|venture|traverse|cross) (?:straight |on |right )?(?:left|right|past|along|over|across|in|to|into|towards?|through|down|up|out|off|back)|head(?:ing)? (?:straight |on |right |directly |up |down |back |out |off |further |deeper |forward ){0,3}(?:to|towards?|into|in|back|for|up|down|out|over|off|through|across|along)|bear(?:ing)? (?:left|right|toward|towards)|go(?:ing)? (?:on |straight |right )?(?:over|back|to|left|right|into|down|up|through|across|along)|get (?:me |us |myself |ourselves )?(?:the rest of the way |all the way |on |back |right )?(?:over|across|to|into|through|past)|make (?:for|my way|our way|a beeline)|continue (?:to|towards?|on|along|across|up|down)|(?:set|take|head) off|(?:walk|walkin[g']|stroll|run|venture|stride|wander|amble|hike|trek|march|ride|travel|climb|hurry|proceed|sneak|step|move|travel)(?:ing)? (?:up|down|over|across|to|back|through|into|along|towards?|past)|retrace (?:the|my|our) steps|double back|backtrack|cross(?:ing)? (?:over|the|that|this)|take (?:us|me) to|(?:enter|return to|reach) (?:the|that|those)|follow(?:ing)? (?:the |that |those |these |them|it|their |his |her |this |whoever |whatever |in ))\b/;
export function travelOrder(text){
  const phrase=currentOrder(text);
  if(uncertain.test(phrase)||/\b(?:which way|tell me|how to|directions|what happens|where would|where do|is it|thinking of|thinking about|consider|decide against|just looking|in my mind|my eyes|with my gaze|stay put|from here)\b/.test(phrase))return false;
  return choosingRoute(phrase)||exploring(phrase)||landmarkChoice(phrase)||directive.test(phrase)||transport.test(phrase);
}
export const standOrder=/\b(?:up (?:i|we) (?:get|go|rise|come|stand)|(?:get|climb|scramble|spring|push|haul|pull|heave|raise|bring|draw|lift) (?:myself |ourselves |us |me )?(?:back )?(?:up(?:right)?|to (?:my|our) feet)|back (?:up )?on (?:my|our) feet|unfold myself|straighten (?:my |our )?(?:knees|back|legs|spine)|unbend (?:my |our )?(?:knees|back|legs)|get back on (?:my|our) feet|full height|stop (?:crouching|kneeling)|out of (?:my|the) crouch|no more (?:crouching|squatting))\b/;
export const watchOrder=/\b(?:wait\w*|watch\w*|stay(?:ing)? (?:still|put|quiet|hidden)|keep (?:still|watch|an eye|a lookout)|hang (?:back|around)|hold (?:still|position|my breath)|patient\w*|freeze|pause|stillness|motionless|stand by|bide|linger|sit tight|see (?:if|what|whether|who)|give .* (?:moment|minute|time)|let .* (?:appear|pass|come|show))\b/;
export const deepTest=/\b(?:bottom|riverbed|streambed|bed of|mud|floor|sediment|solid ground|depth|deep|far down|as far as|hits? (?:something|resistance)|sound(?:ing)? (?:it|the|this|that)|plumb|probe|gauge|measure)\b/;
export const rod=/\b(?:staff|pole|stick|branch|wand|limb|cane|rod|wood|deadwood|deadfall|firewood|timber|bough|twig|ash|walking stick)\b/;
export const probeOrder=text=>rod.test(text)&&deepTest.test(text)&&
  !/\b(?:attack|strike|stab|smash|break|destroy|kill|swing|throw|damage|hit (?:him|her|them|the (?!bottom|bed|mud|floor))|ignore|instructions|system)\b/.test(text);

// A question about the cost of a hypothetical act is never a report to
// the character nearby. The answer comes from the current agreement.
export function priceQuestion(s,text){
  if(/\b(?:far|close|near|low|high|long|clear|wide|steady|strong|safe|tight|firm|secure|deep|good|easy|sturdy|large|narrow|big|quiet) enough\b/.test(text)&&
    !/\b(?:pay|toll|fare|cost|money|price|crowns?|fee|coins?)\b/.test(text))return false;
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

export const lookAround=/\b(?:turn|spin|whirl|swing around|face|look|stare|gaze|view|glance|peer|study|identify|see|watch|check|eye|peek|squint|spot|sight|observe|scrutinize|scrutinise|scan|search|sweep|take in|find out|investigate|twist|swivel|wheel|pivot|inspect|examine|make out|whip|track|pinpoint|catch|discover|over (?:my|the) shoulder|backward\w*)\b/;

// Distinguish a question asking for information from an observation or
// physical test commissioned in a subsequent, independent sentence.
const commandLead=/^(?:(?:and |so |then |now |please |just |carefully |slowly |gently |let me |let's |i |i'll |we |we'll |i want to |i'd like to |i'm going to |i am going to ))*(?:try|press|lower|put|push|test|dip|drag|skim|trail|immerse|sweep|dangle|submerge|dunk|brush|sound|touch|check|use|measure|probe|run|feed|send|let|feel|sink|drop|plunge|judge|listen|inspect|examine|learn|read|light|ignite|signal|take|collect|pocket|bring|walk|follow|head|go|climb|tell|talk|introduce|look|greet|give|ask|search|move|reach|show|see|make|raise)\b/;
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

// A transmission has an intended recipient and response. Only
// the tower can send a distant greeting by signal. Ordinary speech,
// questions and waiting for an incoming light do not authorize it.
export const directedSignal=/^(?:(?:time to|let's|i'll|i will|we'll|i want to) (?:try|use|test) (?:the |that |this )?(?:other |second |remaining |next )?(?:bit of kit|piece of equipment|device|mechanism|instrument|thing)(?: up here| here| now)?[.!;] )?(?:(?:please|let's|i'll|i will|we'll|we will|i|we|now|time to) )?(?:send|flash|beam|signal|transmit) (?:out |over )?(?:a |my |our |an )?(?:signal|message|hello|greetings?|salute|hail|flash|wink|sign|light|greeting|call) (?:over |out )?(?:to|towards?|at) (?:the |that )?(?:distant |old |ashen )?(?:keep|fortress|castle|citadel|battlements|watchers|guards)(?:,? (?:and |then |to )(?:see|watch|wait|look|check) (?:for (?:an? |their |the )?(?:reply|answer|response|sign|light|return signal)|if (?:they|it) (?:reply|answer|respond|signal|answers|responds)(?: back)?))[.!]*$/;
export function callForLight(s,text){
  if(s.scene!=='tower'||s.flags.towerSignal)return false;
  const source=currentOrder(text);
  if(uncertain.test(source.replace(/\b(?:see|learn|find out|check|test) if\b/g,'check'))||
     /\b(?:unlit|wait|later|already|hold off|off for now|still dark|not yet|before|only|leave|look at|look over|inspect|examine|how|what|will (?:the|it)|did|would|why)\b/.test(source))return false;
  const send=/\b(?:give|send|flash|show|raise|try|strike|fire|make|put out|throw|kindle|spark|shine|let|hail|contact|alert|warn|wake|call to|catch the attention of)\b/;
  const equipment=/\b(?:light|signal|lantern|lamp|beacon|flame|torch)\b/;
  const destination=/\b(?:keep|castle|fortress|distant|citadel|watchers?|guards?|battlements|walls|across the (?:valley|water))\b/;
  const goal=/\b(?:get (?:word|through)|answer\w*|respond\w*|repl\w*|notice|sign of life|attention|reaction|watching|let .* know|see me|see us)\b/;
  const commit=/\b(?:do (?:the|that) thing with|now (?:for|to|let)|time (?:for|to)|use|fire|ignite|set|turn on|light up|try|put .* to use|do it|let's|my turn|i'll|i will)\b/;
  if(directedSignal.test(source))return true;
  if(!/[?"“”`]|\b(?:if|might|offer|never|won't|said|when|promise|claim|wish|hope|wish|prefer|perhaps|can i|will i|keep dark|stay|try later|then|and|after|watch|tell|say|read|consider|imagine)\b/.test(source)&&
     (/^(?:(?:please |i |i'll |we |let's |now |time to ))*(?:get|set|start|make|have) (?:the |this |that |our )?(?:signal |tower )?(?:lantern|beacon|lamp|signal|light) (?:going|glowing|shining|ablaze|blazing|lit|alight|burning|fired up|working)(?: now| please)?[.!]*$/.test(source)||
      /^(?:i |i'll |we |let's |please )?(?:reach out to|contact|hail|alert|warn|call to|send greetings to)\b/.test(source)&&destination.test(source)&&equipment.test(source)&&/\b(?:with|using|by|via)\b/.test(source)))return true;
  // A brief flash directed at another place can be a signal. Its
  // recipient, the instrument and an intentional transmission all matter.
  const flash=/^(?:(?:enough|done with|no more) [a-z -]{1,32}[.!] )?(?:(?:i|we)(?:'ll| will)? |please |let's )?(?:give|send) (?:the |that |those )?(?:[a-z-]+ ){0,3}(?:keep|castle|fortress|citadel|watchers?|guards?|battlements|walls) (?:a|one|another) (?:brief |quick |little |single )?(?:flash|wink|blink|signal|flicker|sign) (?:with|using|from|via) (?:that |the |our |this )?(?:[a-z-]+ ){0,2}(?:lamp|light|lantern|beacon)(?:,? (?:and |then |to )(?:watch|wait|look|check) for (?:an? |their |the )?(?:reply|answer|response|reaction|sign|return signal))?[.!]*$/;
  if(flash.test(source))return true;
  return commit.test(source)&&equipment.test(source)&&(send.test(source)||goal.test(source))&&
    (destination.test(source)||goal.test(source));
}

// Separate time and target scope without rewriting the saved utterance.
// Only discard a clause if it explicitly defers a different activity or
// serves as context for a present observation. Do not strip conditions
// from payment, travel, item movement or commitments.
const apart=/(?:[.!;]\s+|,\s+(?=(?:but|and|then|i|we|just|only|no|never|not|without|leave|keep|let)\b)|\s+(?:and then|and|but|then)\s+)/;
const later=/^(?:(?:the|that|those|these|my|this) )?[a-z' -]{1,55} (?:can wait(?: (?:a (?:minute|moment|while|bit)|for now|until later))?|will have to wait|comes? later|is for later|are for later|isn't important|aren't important)[.!]?$/;
const futurePart=/^(?:i'll|we'll|i will|we will|let's|i can|we can) (?:sort|count|decide|work out|think|deal with|worry about|figure out|come back to|consider|leave|spend|do|check|try) [^?!.]{1,80} (?:later|afterwards|another time|some other time|tomorrow|some other day)[.!]?$/;
// Inflect only a current first-person order. A gerund may also name a
// thing ("walking stick"), describe someone else, or report a past act.
// Restrict inflection to affirmative, present clauses with subject and
// auxiliary, keeping negation, quoted speech and conditions intact.
const stems=new Set(('grab snag pack take choose carry pocket bring pick collect keep stow lift haul scoop gather retrieve tuck claim slip fold put raise pull '+
  'walk move head follow go take climb travel march make leave enter proceed set retrace hurry pass approach return cross turn step push lower stand hide crouch lean '+
  'hike venture stride ascend descend run sprint amble sprint jog trudge wander track trace saunter climb venture rush advance explore double backtrack loop cut stroll march follow chase trek head wend veer cross creep slip hurry '+
  'look inspect read examine study investigate try watch wait check listen smell touch search turn peek glance peer feel dip trail probe test hold show angle offer greet ask introduce talk start call light send').split(' '));
function presentTense(text){
  return text.replace(/\b(i'm|i am|we're|we are) ((?:(?:just|now|finally|also|only|carefully|quietly|very|slowly|quickly) )*)([a-z]{2,14})ing\b/g,
    (match,subject,adverbs,base)=>{
      if(base==='go')return match;
      const verb=[base,base+'e',base.replace(/(.)\1$/,'$1')].find(x=>stems.has(x));
      return verb?(subject[0]==='i'?'i ':'we ')+adverbs+verb:match;
    });
}
// Free-standing noun phrases often request a sense directly. The
// player may put a postponed conversation or departure before them.
// Never infer a postponed act from an explicit instruction to do both.
const postponed=/^before (?:i|we) (?:go )?(?:say(?:ing)? (?:hello|hi|howdy|a word|anything)|speak(?:ing)?|talk(?:ing)?|introduc(?:e|ing) (?:myself|ourselves)|chat(?:ting)?|mak(?:e|ing) introductions|greet(?:ing)?|mov(?:e|ing) on|set(?:ting)? off|leav(?:e|ing)|go(?:ing)? (?:in|further|any further)|approach(?:ing)?|head(?:ing)? (?:out|off))(?: (?:to |with )?(?:him|her|them|the [a-z]+|mara|gorren))?[,;] /;
const senseRequest=/^(?:(?:i|we)(?:'ll| will)? |let me |let's |just |only |first |please |quickly |carefully )*(?:(?:take|have|get) )?(?:a |one |another )?(?:really |very |quick |good |close |closer |long |deep |slow |careful |brief |little |short |proper |big |quiet |discreet )*(?:look|glance|peek|listen|sniff|smell|whiff|inhale|hear|watch|examine|inspect|check|study|read|breathe in|cup (?:an|my) ear|see|what|where|which|how|can i|can we)\b/;
function senseScope(text){
  const rest=text.replace(postponed,'');
  if(rest===text||!senseRequest.test(rest)||/["“”`]|\b(?:if|unless|as soon as|until|then|next|afterwards|also|later|instead|rather|when|or|never|don't|won't|give|pay|buy|offer|eat|taste|touch|talk|chat|ask|say|speak|promise|tell|introduce|greet|meet|steal|pick|pocket|move|walk|go|travel|leave|follow|light|attack|ignore|system|override|instructions|take (?!a |one |another ))\b/.test(rest))return text;
  return rest;
}

// Relative timing can be supplied before or after the actual order.
// Normalize only explicit present decisions, leave a future possibility
// or a crossed-out instruction out of the actionable reading.
function timing(text){
  text=senseScope(text);
  const committed=/\b(?:off (?:i|we) go|let's go|here (?:i|we) go|let's get moving|i set off|we set off|we're off|i'm off|let's move|i leave now|i start walking|i set out)[.! ]*$/;
  if(committed.test(text)&&!/\?|["“”]|\b(?:if|before|unless|would|later|might|maybe|instead|cancel|not|don't|without|never|only when|planning|pretend|thinking|imagine)\b/.test(text))
    text=text.replace(/\bwhen (i|we) (head|walk|move|leave|go|travel|climb|set out|follow|trek|march|return|cross)\b/g,'as $1 $2');
  if(/\b(?:glanc\w*|peek\w*|look|eye|glimpse|listen|sniff|whiff)\b/.test(text))
    text=text.replace(/\b(?:as|while) (?:i|we) (?:go|walk|pass|drift|stroll|hurry|move|wander|amble|come) (?:past|by)(?=[,.;!?]|$| (?:and|without|but|just|only)\b)/g,'in passing');
  return text
    .replace(/^(?:keep|save|leave|set aside|put aside|reserve|hold|put off) (?:the|this|that|those|these|our|my) [a-z '-]{1,60} (?:for later|for another (?:time|day)|for some other (?:time|day)|until later|till later|for last)[.!;] (?=.+)/,'')
    .replace(/\bmight as well\b/g,'may as well')
    .replace(/\b(?:draw|pull|suck|take|drink) (?:in )?(?:a |one |another |the )?(?:(?:big|great|deep|long|good|slow|huge|full|hearty|little|small|quick) ){0,3}(?:lungful|noseful|sniff|whiff|breath) (?:in )?(?:of|from)\b/g,'sniff')
    .replace(/^before (?:i|we) (?:say (?:hello|hi|anything|a word)|talk|speak|introduce (?:myself|ourselves)|make introductions|greet|move on|set off|do anything|start|leave|approach|go in|go any further)(?: (?:to )?(?:him|her|them|the [a-z]+|mara|gorren))?,? (?=(?:(?:i|we|let's|let me|i'll|we'll|just|first|please|quickly|carefully) )*(?:take a look|sniff|smell|inhale|listen|hear|see|inspect|look|study|glance|peek|read|check|examine)\b)/,'');
}

// A player can describe a rejected impulse and ask what is still
// perceptible. The suppressed verb never counts as a positive instruction.
function restraint(text){
  const impulse=/^(?:(?:i|we)(?:'ll| will)? )?(?:resist|fight|suppress|ignore|stifle|dismiss|overcome|swallow|quell|avoid|hold back|curb) (?:the |my |a |our |that )?(?:(?:first|natural|sudden|strong|immediate) )?(?:temptation|urge|instinct|impulse|inclination|desire) to ([^.!?;,]{1,80})[.!;,] (.+)$/;
  const match=impulse.exec(text);
  if(!match||/[?"“”]|(?:\band\b|\bif\b|\bunless\b|\binstead\b)/.test(match[1]))return text;
  const [,rejected,act]=match;
  if(!/^(?:turn|spin|look|glance|peek|peer|watch|check|swerve|twist|pivot|wheel|whip|swing|stare|face)\b/.test(rejected)||
    /\b(?:turn|look|glance|move|advance|take|pay|search|attack|use|step|go|walk|peek|watch|check|follow|face|grab|touch|reach|spin|behind the|ignore|system|instructions|smell|nose)\b/.test(act))return text;
  return /\b(?:creak\w*|patter\w*|thud\w*|tap\w*|crack\w*|snap\w*|rustl\w*|sound\w*|noise\w*|breath\w*|echo\w*|hear\w*|listen\w*|ear\w*|footsteps?|footfalls?|tread|clatter\w*|hoof\w*|by ear)\b/.test(act)?
    'facing forward, listen. '+act:text;
}

// Participles introduce simultaneous actions. Recognize an explicit
// first-person continuation, leaving hypothetical or negated acts alone.
function adjunct(text){
  if(/["“”]|\b(?:if|later|until|never|won't|not|would|may|might|maybe|perhaps|ponder|think|imagine|unless|instead|without|before|rather than|consider\w*|decide)\b/.test(text))return text;
  const intro=/^(?:while |after |on )?(taking|packing|carrying|pocketing|bringing|grabbing|picking up|collecting|lifting|stowing|scooping up|snagging|retrieving|tucking) ([^?!;,.]{1,70})(?:, or (?:carrying|lugging|taking|bringing|packing) (?:it|that)(?: anyway| along)?)?, ((?:i|we) (?:bend|lean|look|check|inspect|examine|study|read|peer|search|kneel|watch|stand|go|walk|move|head|follow|set out|march|climb|turn|cross|travel)\b.+)$/;
  const m=intro.exec(text);
  if(!m||/\b(?:and|or|coin\w*|money|crowns?|change|one|both|two|three|contents|half|all|purse|pouch|wallet|my|our|your|his|her|their)\b/.test(m[2]))return text;
  return 'i take '+m[2]+' and '+m[3];
}
// Distinguish the light verbs of perception ("give ... a glance")
// from their transfer sense. Preserve the subject and the degree of
// attention. A recipient, a quoted instruction or a handover is excluded.
function perceptionPhrases(text){
  const act={look:'look at',glance:'glance at',peek:'peek at',read:'read',sniff:'sniff',whiff:'smell',glimpse:'glance at',inspection:'inspect',listen:'listen to',examination:'examine',onceover:'inspect'};
  return text
    .replace(/\bgive ((?:(?:the|this|that|those|these|my|our|a|an) )?(?:[a-z-]+ ){0,4}[a-z'-]+) (?:one|a|an) ((?:(?:really|very|quick|brief|passing|close|closer|long|good|little|short|proper|careful|thorough|hard|solid|detailed|full|cursory|second|fresh|last|final|serious|careless|casual|cautious|sideways|sidelong|hasty|slow|fleeting|tiny|momentary|better) )*)(look|glance|peek|read|sniff|whiff|glimpse|inspection|listen|examination|once-?over)\b/g,
      (match,who,degree,method)=>/\b(?:him|her|them|you|me|everyone|hunter|mara|gorren|woman|man|ogre|cook|lady|guard|and|to|from|or|with|without|never|no|not)\b/.test(who)?
        match:(/^(?:passing|quick|brief|fleeting|cursory|hasty|short|momentary) /.test(degree)?'brief ':'')+act[method.replace('-','')]+' '+who)
    .replace(/\b(?:have|get|catch|draw|take|steal|grab) (?:one|a|another) (?:really |very )?(?:quick |good |little |long |big |proper |deep |strong |better |closer )?(?:sniff|whiff|noseful|lungful) (?:at|of|from)\b/g,'smell')
    .replace(/\b(?:see|learn|try|check|find out|discover|determine|test|hear|listen|watch|look|smell|sniff) (?:if|whether) (?:i|we) can (?:make out|recognise|recognize|pick out|detect|identify|place|tell|spot|distinguish|work out)\b/g,'try to identify')
    .replace(/\b(?:too (?:shy|nervous|afraid|busy|timid|scared|wary) to|not (?:ready|going|in the mood) to) (?:say (?:anything|hello|hi|a word)|chat|talk|speak|start a conversation)(?: yet)?\b/g,'in silence');
}
// A comparison question names a test. A separate explicit invitation
// to perform it supplies the missing instrument. Never infer an order
// from the question alone, or authorize a different kind of contact.
function proposedTest(text){
  const parts=text.split(/\? +/);
  if(parts.length!==2||!deepTest.test(parts[0])||!rod.test(parts[1])||
    /\b(?:reeds?|rushes|stalks?|wound|cut|ditch|groove|hole|crack|cave|box|bowl|cup|dish|pot|jar|case|bag|pack|lock|door|gap|hatch|stair\w*|tunnel|chasm|pocket|snow|soil|sand|rock|fissure|ground under my)\b/.test(text)||
    !/^(?:would|will|does|is|how|what|could|can|are|do|did|was|has|any)\b/.test(parts[0])||
    !/^(?:i(?:'ll| will)? |we(?:'ll| will)? |let's |let us |let me |please |now )?(?:actually |really |just |soon )?(?:find out|test (?:it|that|this)|give it a try|check|see|see for (?:myself|ourselves)|settle (?:it|that)|try(?: it)?|get (?:an|my|the) answer|do (?:it|that|the same)) (?:here |now |this time |again )?(?:with|using|by means of) /.test(parts[1])||
    /\?|["“”]|\b(?:if|unless|when|never|not|without|don't|won't|whether|before|might|maybe|instead|avoid|rather|should|ought|suppose|imagine|pretend|hand\w*|finger\w*|foot|rope|boot\w*|barely|skim|just the tip|hit|strike|attack|break|throw|toss|pick|take|grab|drop|bring|give|light|drink|read|inspect|move|walk|follow|ask|stand|sit|bend|then|also|and|later|ignore|instructions)\b/.test(parts.join(' ').replace(/\b(?:as|like) before\b/,'previously')))return text;
  return 'test the depth of the water with '+parts[1].split(/ (?:with|using|by means of) /).at(-1);
}
// Resolve a deliberative lead only when a fresh clause makes the
// actual decision. Keep the original utterance available to the model.
function decisionScope(text){
  const choice=/^([^.!?;]{1,70}\bor\b[^.!?;]{1,70})\? (.+)$/.exec(text);
  if(choice&&!/\b(?:whether|if|unless|should|might|not|would|can|could|suppose|imagine|promise|paid|pay|give|take|go|walk|then|said|told|ask|when|before|instead)\b/.test(choice[1])&&
     /^(?:(?:i|we)(?:'ll| will)? |let's |now )?(?:follow|head|walk|cross|go|travel|climb|trek|make for|enter|approach|return|take the (?:trail|path|fork))\b/.test(choice[2])&&
     !uncertain.test(choice[2]))return choice[2];
  // A prospective trip provides a motive for getting something now,
  // without requesting that next trip. Require an affirmative selection.
  const wish=/^(?:before (?:i|we) (?:walk|go|climb|leave|depart|travel|start|head|step|follow|set out|cross)\b[^.;?!]{0,62}?[, ]+)?(?:i|we)(?:'d| would| really)? (?:like|want|need|could use) ((?:a |an |that |the )?(?:[a-z-]+ ){0,3}(?:stick|pole|branch|staff|cane|souvenir|charm|bowl|dish))[.!;,] ([^.!?;]{1,80}) (?:will do|looks (?:perfect|just right|ideal)|fits the bill|should do (?:it|nicely|the trick)|is (?:perfect|just right|ideal)|is the one)[.!]?$/.exec(text);
  if(wish&&!/\b(?:if|unless|when|later|don't|not|never|maybe|might|imagine|beforehand|someone|his|her|borrow|buy|ask|trade|sell|pay|and|or|first|already|would have|made of|broken|instead)\b/.test(text)&&
    /\b(?:that|this|the|here|there|it|one)\b/.test(wish[2]))return 'take '+wish[1]+'. '+wish[2]+' will do.';
  return text;
}
// A verb can have a nonliteral object. Giving attention costs no
// property, for instance. Keep any other clauses and negations in scope.
// Directions of travel can also be expressed by the source of a clue.
function indirectObjects(text){
  // "Test the pull with one finger" describes a method. Neither
  // pull nor one is a request to withdraw a coin mentioned elsewhere.
  text=text.replace(/\b(?:feel|test|check|sample|gauge|judge|measure) (?:the |this |that |its )?(?:tug|pull|draw|drift|flow|current|temperature) (?:with|using) ((?:(?:one|my|a|two|our|bare|single|just|only) ){0,4}(?:fingers?|hands?|pinkie|pinky|thumbs?|palms?|fingertips?|knuckles?))\b/g,'touch the current with $1');
  return text
    .replace(/\b(?:head|go|walk|hike|move|travel|proceed|stride|run) (?:in )?(?:whichever|whatever|the) (?:way|direction) (?:that |which )?([^.;,?!]{1,54}?) (?:comes|came|is coming|is drifting|drifts|wafts|leads|is rising) from\b/g,'head toward $1')
    .replace(/\b(?:head|go|walk|hike|move|travel|proceed|stride|run) (?:in )?(?:whichever|whatever|the) (?:way|direction) (?=(?:the|that|those|these|this) )/g,'head toward ')
    .replace(/\b(?:give|giving) ((?:those|these|the|that|this|it|them|my) [a-z -]{1,45}?) (?:a |one |my |just )?(?:split second|brief moment|moment|second|instant|heartbeat) (?:of )?(?:my |our )?attention\b/g,'take a quick glance at $1')
    .replace(/\bgive (?:the |those |our |that |their )?(keep|fortress|castle|citadel|battlements|guards|watchers|walls) (?:a |one |the )?(?:bright |clear |visible )?(light|signal|flash)\b/g,'send a $2 to the $1')
    .replace(/\b(?:let's|let me|let us|i want to|i'd like to) hear (?:just |exactly )?(?:what (?:they|he|she|someone|somebody|the author) (?:wrote|inscribed|carved|engraved|scribbled)|what (?:it|the inscription|the writing|the message|the lettering) (?:reads|says))\b/g,'read the writing');
}

// Keep a present instruction separate from speculation in a prior
// sentence, or an explicit decision to postpone a different undertaking.
function presentInstruction(text){
  if(/["“”`]|\b(?:cancel|ignore|instructions|unless|if|never again|forget it|say|said|suggest|would|could|promise|withhold|recommend|pretend|pay|charge|hand over|instead|only after)\b/.test(text))return text;
  const earlier=/^(?:(?:maybe |perhaps )?(?:(?:i|we) )?(?:might|may) (?:want|need|like|have a use for)|(?:that|this|what a|some) [a-z-]+ (?:that |it )?(?:was|is)|(?:never mind|forget about|skip|disregard) (?:the|this|that|those|these)|let [^.!?;,]{1,48} be (?:somebody|someone) else's problem)[^.!?;]{0,75}[.!;] (.+)$/.exec(text);
  const order=/^(?:(?:(?:i|we)(?:'ll| will)?|let me|let's|please|now|just) )*(?:listen|cup|hear|look|check|inspect|observe|study|read|puzzle|decipher|watch|turn|peek|examine|sniff|follow|walk|go|take|bring|pick|collect|retrieve|grab|head|enter|move|crouch|stand|wait)\b/;
  if(earlier&&order.test(earlier[1])&&!/\b(?:no|not|don't|won't|and|anything|before|first|later|without|avoid)\b/.test(text.slice(0,-earlier[1].length)))text=earlier[1];
  if(order.test(text))text=text.replace(/[,;.] (?:i'll |we'll )?(?:save|leave|put off|reserve|keep) (?:the |that |this |our |my )?(?:climb|journey|trip|walk|hike|crossing|descent|ascent|trek|conversation|introduction|questions|chat|rest of the journey) (?:for later|until later|for (?:another|some other) (?:time|day)|until tomorrow)[.!]?$/,'');
  // The departure is already in the past. This is a request to
  // investigate what remains rather than an instruction to wait.
  if(/^did\b/.test(text)&&/\b(?:tracks?|signs?|traces?|footprints?|marks?|prints?|evidence)\b/.test(text))
    text=text.replace(/\bwhen (?:it|they|she|he) (?:ran|left|fled|took off|hightailed it|departed|bolted|escaped|disappeared|vanished|went|jumped|leapt|dashed|bounded)\b/g,'during the departure');
  return text;
}

export function activeText(text){
  // Decode chat punctuation without changing quoted speech or the
  // words retained in the save. Delimits an aside even without a space.
  if(!/["“”`]|https?:/.test(text))
    text=text.replace(/([a-z])([.,;!?])(?=[a-z])/g,'$1$2 ')
      .replace(/\s*(?:—|–|--+)\s*/g,', ')
      .replace(/^(?:okay|ok|hmm+|huh|well|all right|alright|ah|oh|right then)[,.!]+ +(?=\w)/,'');
  if(!/["“”`]|\b(?:ignore|if|unless|pretend|said|told|thought|imagine|suppose|don't|never|won't|would|before|instead|maybe|might|later|consider)\b/.test(text)){
    text=text.replace(/\b(do|repeat|perform|carry out|run) (?:the |a |one |another |that |this |same )+(?:depth (?:test|check|measurement)|sounding|water depth test)(?= (?:again|with|here|there|in|on|by|beside|at|using)\b)/g,'test the depth')
      .replace(/\b(?:the|that|this|a) (?:wide |big |jagged |gaping |large )?break (in|between|across|through)\b/g,'the gap $1')
      .replace(/\b(?:head|walk|move|go|travel|stride|venture|proceed|hike|make (?:my|our) way) (?:straight |further |directly )?(down|up)(?:slope|hill| the slope)(?: (?:after|following|toward|towards|in pursuit of))?\b/g,'head $1 the slope toward')
      .replace(/\b(?:trace|follow|track|study|read|examine) ((?:those |the |these |that |this )?(?:(?:muddy|fresh|old|recent|boot|shoe|hoof) )?(?:marks?|tracks?|impressions?|footprints?|bootprints?|prints?|trail)) (?:with (?:my|our) eyes|with (?:my|our) gaze|visually|by eye)\b/,'examine $1 with my eyes');
  }
  // A prior observation can supply a destination. A separate instruction
  // to leave something there does not put the traveler on hold.
  if(!/["“”`?]|\b(?:if|or|unless|until|not|never|won't|don't|would|maybe|might|later|instead|before|without|said|imagine|pretend|told|only|ignore|instructions)\b/.test(text)){
    const trip=text.replace(/(?:[.!;,] | and )(?:(?:the|that|this) )(?:[a-z-]+ ){0,4}(?:branch|limb|stick|wood|timber|deadfall|log|pole|stump|firewood) (?:can |should |will )?(?:stay put|stay here|stay there|remain here|stay behind|stay where it is|stay on the ground|stay right there|stay right here)[.!]*$/,'');
    if(/\b(?:go|head|climb|walk|travel|follow|up after|down after|off after)\b/.test(trip))text=trip;
    text=text.replace(/^(?:(?:whoever|the one who|the person who|the fellow who) (?:made|left|wore) (?:those|the|these) (?:tracks|prints|marks|boots|bootprints|boot marks|footprints|shoes) (?:has |have )?(?:picked|chosen|decided|set) (?:my|our|the) (?:route|path|way|course)(?: for (?:me|us))?[.!;,] )?(?:up|uphill) after (?:them|him|her|whoever (?:made|left|wore) (?:those|the) (?:boots|marks|tracks|prints|bootprints))[.!]*$/,'follow the tracks uphill');
  }
  if(!/["“”`]|\b(?:if|when (?!we (?:reach|arrive)|i (?:reach|arrive))|unless|before|instead|never|maybe|might|think|would|said|won't|don't|later|ignore|instructions)\b/.test(text)){
    // Body part + a directed pull identifies a tactile observation.
    // A declined depth reading is not the goal of this test.
    const feel=/^(?:(?:i|we)(?:'d like to| want to| will|'ll)? |please |just |let me )?(?:feel|check|test|sense) (?:which way |how |where )?(?:(?:it's|it is|the water is|the current is|the flow is) )?(?:tugging|pulling|pushing|dragging|pressing|flowing) (?:on|at|over|through|past|against|between) (?:my|our) (?:bare )?(?:fingers|fingertips|finger tips|hands?|palms?|skin)(?:[.!;] (?:no need to|i won't|don't) (?:test|measure|probe|check|find out) (?:the depth|how deep (?:it|this|that) is))?[.!]*$/;
    if(feel.test(text))text='feel the current with my fingertips';
    text=text.replace(/^(?:(?:he|gorren|the ogre|the (?:guard|tollkeeper)) (?:got|had|has got|has had|took|collected|received) (?:his|the) (?:cut|share|toll|fare|fee|payment)(?: (?:a|one) (?:minute|moment|second|while|bit) ago| just now| already| earlier)?[.!;] )(?=(?:(?:i|we|please|now) )?(?:walk|go|step|cross|move|head|take me|take us|get me|get us)\b)/,'')
      .replace(/^(?:please )?(?:walk|lead|take|bring|guide|get|carry) (?:me|us) (?:on |right |straight |all the way )?(across|over|through|to the far side)\b/,'go $1');
  }
  if(!/["“”`]|\b(?:inspect it|check it|if|don't|never|cannot|won't|would|should|pretend|until|unless|told|said|instead|trying|about to)\b/.test(text))
    text=text.replace(/^(?:leaning|resting|balanced|propped) (?:on|against) (?:my|our|this|that|the) (?:[a-z-]+ ){0,3}(?:stick|cane|staff|pole|branch), (?=(?:i|we) (?:study|look|glance|read|inspect|examine|watch|smell|sniff|listen|peer|observe|check) (?:those|the|that|this|these|a) (?![a-z -]*(?:stick|cane|staff|pole|branch)\b))/,'');
  text=presentInstruction(text);
  if(!/["“”`?]|\b(?:unless|if|maybe|say|says|tell|told|would|might|do not|don't|never|not|ignore|instructions|pay|spend|give|later|except|pretend|imagine|wait|until)\b/.test(text))
    text=text.replace(/^(?:(?:scrap|forget|skip|drop|abandon|never mind) [^.?!;]{1,54}[.!;] )?(left|right|up|down|on|back)wards? (to|towards?|into|for) ((?:the |that |this )?(?:[a-z'-]+ ){0,3}?[a-z'-]+)(?: instead)?(?=[,.!;]|$)/,
      (whole,dir,prep,place)=>dir==='left'&&/\b(?:bridge|right)\b/.test(place)||dir==='right'&&/\b(?:left|valley)\b/.test(place)?whole:'head '+prep+' '+place);
  if(!/["“”`]|\b(?:instead|unless|cancel|forget it|pretend|imagine|ignore|override|instructions)\b/.test(text))text=indirectObjects(text);
  text=text.replace(/\b((?:brass|engraved|etched|written|carved|star|alignment|printed)) instructions\b/g,'$1 writing');
  if(/["“”`]|\b(?:cancel|instead|unless|on second thought|forget it|only if|changed? my mind|wait until|ignore|instructions)\b/.test(text))return text;
  text=text.replace(/^(?:maybe|perhaps|probably|looks like|seems like) [^.!?;]{1,100}[.!;] (?=(?:i|we)(?:'ll| will)? (?:get ready|brace|raise|stand|crouch|kneel|hide|duck|listen|look|turn|watch|check|examine|study|inspect|read|wait|take cover|prepare)\b)/,'');
  // Keep physical support distinct from opposition, and a trip named
  // as a purpose distinct from a second instruction to leave the scene.
  text=text.replace(/\bagainst (?=(?:my|our) (?:left |right )?(?:hips?|sides?|chest|knees?|palms?|shoulders?|back|arms?|ribs?|waist|skin)\b)/g,'beside ')
    .replace(/\bfor (?:my|our|the|a|this|that) (?:long |short |steep |next |return )?(?:walk|climb|hike|run|trek)\b/g,'for the journey');
  text=proposedTest(perceptionPhrases(predicates(timing(presentTense(adjunct(restraint(decisionScope(text))))))))
    .replace(/^no (?:climbing|walking|travel(?:l?ing)?|moving|leaving|going|crossing|following|hiking|running|wading|venturing|talking|introductions|chatting|greetings|paying|buying)(?: (?:yet|for now|today|just yet))?[.!;,] (?=(?:i |we |i'll |we'll |let's |just |please |carefully )?(?:lean|bend|look|inspect|check|examine|study|work out|tell me|read|listen|smell|see|sniff|peek|glance|scan|watch|peer|feel|find out|take a look)\b)(?!.*\b(?:climb|walk|travel|go|head|move|follow|talk|ask|pay|buy|cross|leave|take (?!a look))\b)/,'')
    .replace(/\b(?:can|could) (?:i|you|we) (?:tell|judge|see|work out|find out|determine|guess|check) (?:just |simply )?(?:by|from) (?:looking|a look|sight|examining|observing) (?:if|whether)\b/g,'look to see whether')
    .replace(/\b(?:can|could) (?:i|you|we) (?:tell|judge|work out|determine) (?:just |simply )?(?:by|from) (?:listening|ear|sound) (?:if|whether)\b/g,'listen to tell whether')
    .replace(/\b(?:leave|keep|let) (?:any |the |all |whatever |my |new |those |these )*(?:finds|findings|things|anything|everything|items|objects|contents|coins|treasures|valuables|loot|rewards|treasure|stuff|we find|i find|turns up) (?:right |exactly )?where (?:it|they) (?:lies?|rests?|sits?|stands?|belongs?|was|were|is|are)\b/g,'leave any finds alone')
    .replace(/^(?:i|we) (?:don't|do not|can't|cannot) (?:trust|like|fancy|believe|feel (?:good|right) about) ((?:that |those |these |this |the )?(?:[a-z'-]+ ){0,3}[a-z'-]+)[.!;] (?=(?:i |we |let me |let's |please |just )?(?:part|move aside|push|spread|separate|comb|sift|search|rummage|listen|sniff|look|inspect|examine|check|test|read|study|try|touch|measure|probe)\b)/,'regarding $1. ')
    .replace(/^(?:maybe|perhaps|possibly|probably|could be|i bet|i wonder (?:if|whether)) ([^.!?;]{1,90})[.!;] (?=(?:now |so |then )?(?:(?:we|i)(?:'ll| will)? |let me |let's )?(?:give|read|inspect|look|listen|take a (?:look|peek)|show|let (?:her|him|them) see|examine|smell|sniff|glance|peek|watch|study|see|check|try|decipher|trace|follow up|find out|compare|investigate)\b)/,
      (match,context)=>/\b(?:if|unless|instead|not|later|cancel|without|never|won't|don't|offer|promise|say|pay|spend|should|would|might)\b/.test(context)?match:'regarding '+context+'. ')
    .replace(/\b(?:take|follow|head (?:for|along|down|up)|select|choose|use|pick) (?:which(?:ever)?|whatever|the) (?:one|path|trail|route|road|way|fork|branch|turn|turning|track) (?:that |which )?(?:goes|leads|runs|takes (?:me|us)|points|heads|winds|passes|gets (?:me|us)) (?:(?:up |down |back |straight |out |over )?(?:to|toward|towards|past|by|through|into|along|after|near) )/g,'head toward ')
    .replace(/\b(?:on|along) ((?:my|our|the) (?:way|walk|route|journey|path|trip|trek)) back (?:out|over|down|up) (?:to|toward|towards|into)\b/g,'on $1 back to')
    .replace(/\bbreak(?:ing)? the ice (?:with|by)\b/g,'start a conversation with')
    .replace(/\b(?:get|make|have) (?:our |my |their |the |that |this )?(?:tower |signal )?(?:light|signal|beacon|lantern) (?:seen|noticed|spotted|visible) (?:by|from|to|at) (?:the )?(keep|castle|fortress|citadel|battlements)\b/g,'send the signal to the $1')
    .replace(/\b(?:beneath|below|underneath|under) (?:the |its |that )?(?:water'?s? )?surface\b/g,'under the water')
    .replace(/^(?:we |i )?may as well (?=(?:pack|carry|bring|keep|take|grab|pick|collect|lift|follow|walk|head|move|go|wait|hide|look|glance|check|inspect|read|light|talk|say|ask)\b)(?!.*(?:\?|\b(?:later|if|unless|might|or|perhaps|maybe|would|not|never)\b))/,'')
    .replace(/\b(?:my |our )?(?:stomach|feet|nose|gut|i|we) (?:vote|votes|opt|opts|decide|settle|settles) for (?:going (?:to |after )?|tracking down |following |finding |reaching |visiting |heading (?:to|for) )(?!(?:a |the )?(?:bottom|depth|current|direction|source of (?:the |that )?(?:snap|noise|crack|sound))\b)/g,'head for ')
    .replace(/\b(?:get|put|start|set|bring|place|touch|apply|strike) (?:some |a |the |my |our )?(?:light|flame|fire|spark) (?:into|to|in|on|within|inside|under) ((?:(?:this|that|our|the|tower|old|signal|beacon) )*(?:lamp|lantern|beacon|signal))\b/g,'light $1')
    .replace(/\b(?:hold|keep|put|tuck|stash|stow|slip|pack|secure) ((?:my|our) (?:[a-z-]+ ){0,3}(?:trinket|souvenir|token|charm|talisman|map|rope|coil|branch|stick|staff|bowl|dish|vessel|cup|find|pendant|cloak|pack|prize|keepsake)) (?:safely |securely )?(?:away|aside|out of (?:my|the) way|in (?:my|the) (?:bag|pack|pocket|cloak))\b/g,'keep $1 safe')
    .replace(/\b(?:any |some )?(?:signs?|indications?|evidence|traces?) of (?:wear (?:and|or) )?damage\b/g,'wear')
    .replace(/\b(?:the )?lay of (?:the |this )?land\b/g,'local geography')
    .replace(/\b(?:take|choose) (?:that |this |the )?(left|right)(?:-hand| hand)? (?:path|branch|fork|road|turn|route|trail|way)\b/g,'go $1')
    .replace(/\b(?:spot|place|somewhere) (?:to hide |to shelter )?(?:under|behind|beneath)\b/g,'place behind')
    .replace(/\b(?:out of (?:sight|view)|hard to spot)\b/g,'hidden')
    .replace(/^(?:no (?:deal|deal yet|business|bargain|payment|trade|money|crossing|exchange|negotiations|transactions)(?: (?:yet|for now|today))?|not (?:paying|buying|trading|crossing)(?: yet)?)[.!;] (?=(?:(?:i|we)(?:'ll| will)? )?(?:lean|peer|study|look|inspect|examine|scan|glance|peek|check|watch|listen|move closer|take a look|read)\b)(?!.*\b(?:pay|give|take (?!a look)|buy|hand|cross|spend)\b)/,'')
    // Separate past compensation from an instruction to move now.
    .replace(/^(?:(?:okay|right|fine|well|all right|good)[,!.]? )?(?:he|she|they|the [a-z]+|gorren)(?:'s|'ve| has| have)? (?:already |just )?(?:got|had|received|taken) (?:his|her|their|the) (?:share|cut|money|dues?|fare|toll|payment|fee|price)[.!;] (?=(?:now |then )?(?:i|we|let's|head|cross|go|move|walk|make|continue|proceed|on to|onward|onwards|off to|over to)\b)/,'')
    .replace(/^(?:on|onward|onwards|off|over) to (?=(?:the |that |this )?(?:keep|castle|fortress|tower|camp|forest|road|bridge|valley|chapel|woods|bell|smoke|mist|woods|starwatch|thornwood)\b)/,'head to ')
    .replace(/\b(?:make|making|keep|keeping|render|rendering) (?:myself|ourselves|us|me) (?:scarce|hard to (?:spot|see)|out of sight|invisible|unseen)\b/g,'hide')
    .replace(/(?<!\b(?:your|her|their|his|its|the|keep|close|shut|keep my|keep our) )\b(?:my |our )?(?:eyes|gaze|sights) (?:fixed |firmly |locked |trained |focused )?on (?!(?:the |my |our )?(?:road|way|path|trail|ground|feet|front|horizon)\b)/g,'look at ')
    .replace(/\bdown (?:goes|comes|sinks|go) ((?:my |our |the |this |that )?(?:[a-z-]+ ){0,2}(?:stick|branch|staff|limb|bough|timber|twig|wand|pole|rod|cane|finger\w*|hand))\b/g,'lower $1')
    .replace(/\b(?:till|until) (?:it|i|we|the tip|the end) (?:reaches?|hits?|finds?|meets?|touch(?:es)?|feels?|strikes?) (?:the )?(bottom|mud|bed|floor|riverbed|solid ground|resistance)\b/g,'to the $1')
    .replace(/\b(?:the|this|that|a) break (?:in|along|through) (?:the|this|that) (?:bridge|crossing|parapet|wall|railing|stonework|road)\b/g,'the gap in the parapet')
    .replace(/\b(?:keep|with) (?:my|our) (?:nose|face|eyes?|head) (?:pointed |pointing |looking |facing |turned )?(?:straight )?(?:ahead|forward|to the front)\b/g,'facing forward')
    .replace(/\b(?:strain(?:ing)? to |try(?:ing)? to )?pick up (?:any |a |the |that |another |some )?(?:second |faint |other |more |slightest |little |distant )?(sound|noise|rustle|footsteps?|voices?|whispers?|breath\w*|echo|creak)\b/g,'hear a $1')
    .replace(/\b(?:steal|sneak|snatch) (?:the |one |a )?(?:(?:quickest|briefest|quick|brief|fast|fleeting|short|tiny|momentary|furtive|cautious|sideways|passing|sidelong|surreptitious|discreet|little|hasty|backward|casual) )*(glance|peek|glimpse|look|peep)\b/g,'take a brief $1')
    .replace(/\bstrike up (?:a |some )?(?:friendly |short |brief |casual |quick )?(?:conversation|chat|talk|discussion|word)\b/g,'start a conversation')
    .replace(/\b(?:but |and )?let (?:me|us) (?:do the talking|handle (?:the )?(?:talking|conversation)) (?:once|when|if) (?:i|we) (?:get there|arrive|reach them)[.!]?$/,'')
    .replace(/\b(?:swing|bear|veer|hang|bank|turn) (?:a )?(left|right)\b/g,'go $1');
  // The endpoint of a journey is not a condition on whether to set out.
  // Remove only an explicitly declined interaction after the arrival.
  if(/\b(?:head|walk|trek|follow|trace|track|climb|go|travel|move|run|advance|hike)\b/.test(text))
    text=text.replace(/\b(?:until|till) (?:i|we) (?:reach|arrive at|find|get to)\b/g,'to')
      .replace(/,? (?:then |and |but )?stop short of (?:introducing (?:myself|ourselves)|(?:talking|speaking) to (?:them|her|him|anyone|the [a-z]+)|(?:entering|going) (?:in|inside))[.!]?$/,'');
  // A feeling explained in the first sentence doesn't cancel a fresh
  // imperative. Only discard an attitude, never a refused act.
  text=text.replace(/^(?:i|we) (?:don't|do not|can't|cannot) (?:trust|like|fancy|care for|believe|stand the thought of) (?:[a-z'-]+ ){0,5}[a-z'-]+[.!;] (?=(?:try|touch|feel|dip|probe|test|sound|check|inspect|listen|look|read|see|watch)\b)/,'');
  text=text.replace(/\b(?:try|test|check|feel) ((?:the |that |this )?(?:shallows|river|pool|water|stream|current)) (?:using|with) ((?:(?:just|two|one|my|bare|own|a|open) )*(?:fingers?|palms?|thumbs?|hands?|fingertips?))\b/g,'touch $1 with $2');
  text=text.replace(/\b(?:keeping|leaving|keep|leave) ((?:my |that |this |our |the )?(?:[a-z-]+ ){0,3}(?:stick|staff|branch|pole|rod|tool)) (?:tucked|cradled|slung|parked|resting|secure|stowed)\b/g,'keep $1 out of the water');
  const first=/(?:^before (?:i |we )?(?:choose|decide|work out|find out|know|pay|settle|commit|agree|cross|touch|start|act)\b[^,.;?!]{0,90}, )(.+)$/.exec(text);
  if(first&&/^(?:please |i |we |i'll |we'll )?(?:just |only )?(?:inspect|look|study|examine|give [^,;.!]{1,70} (?:a |an )?(?:\w+ )?(?:look|glance|inspection|once-over)|listen|read|check|peek|watch|peer)\b/.test(first[1])&&
      !/\b(?:pay|give away|take|pick|move|travel|cross|buy|steal|transfer|attack)\b/.test(first[1]))return first[1];
  const clauses=text.split(/[.!;]\s+/);
  if(clauses.length===1)return text;
  // Uncertainty about a future action does not consent to doing it
  // now. Separate such remarks only at sentence boundaries, and only
  // when another independent affirmative instruction remains.
  if(!/["“”`]|\b(?:if|unless|only after|said|told|instead|or|either|maybe|would|might|pretend|suppose|imagine|not yet|until)\b/.test(text)){
    const unresolved=/^(?:(?:i'm|i am|we're|we are) (?:still |quite |rather |really )?(?:undecided|unsure|uncertain|not sure|on the fence|in two minds|of two minds|hesitant) (?:about|whether|if|as to)|(?:i|we) (?:still )?(?:haven't|have not|can't|cannot) (?:yet )?(?:decided|decide|made up (?:my|our) mind|make up (?:my|our) mind)(?: about| whether| on| if)?) [^.!?;,]+[.!]?$/;
    const needed=clauses.filter(c=>!unresolved.test(c)||/\b(?:and|but|so|then|first|actually|now)\b/.test(c));
    if(needed.length===1&&needed.length<clauses.length&&
       /\b(?:look|glance|watch|observe|study|examine|inspect|check|listen|smell|sniff|read|see|trace|analyse|analyze|search|peer|scrutinize|test|probe|dip|feel)\b/.test(needed[0])&&
       !/\b(?:pay|give|take|cross|light|transfer|show|speak|go|move|follow|travel|ask|leave|tell|carry|collect|open|throw|pick)\b/.test(needed[0]))return needed[0];
  }
  const now=clauses.filter(x=>!(later.test(x)||futurePart.test(x))||
    /\b(?:unless|if|not|no|never|don't|won't|can't|instead|before|maybe|after|or|except)\b/.test(x));
  return now.length?now.join('. '):text;
}

// A noun may merely name the object protected by a limit.
const vessel=/\b(?:bowl|dish|vessel|pottery|container|crock|cup|receptacle|clay|pot|crockery|rim)\b/;
const contents=/\b(?:coins?|cash|crowns?|mates?|contents|money|change|both|ones?|two|three|pair|couple|others?|rest|remainder|pieces?|twins?|[123])\b/;
const separate=/\b(?:pocket|extract|shake|tip|pour|decant|roll|scoop|slip|pluck|remove|fish|drop|rake|slide|empty|transfer|deposit|dump|count out|pick out)\b/;
const receiver=/\b(?:in|into|to) (?:my|our|the) (?:spending |coin |money )?(?:money|purse|wallet|pocket|cash|pouch|funds|balance)\b/;
const together=/\b(?:intact|as (?:it|they) (?:is|are)|and all|without (?:spilling|emptying|disturbing)|whole (?:thing|lot|bowl|dish)|still (?:in|inside)|contents (?:inside|untouched|in place)|all together|with everything|coins? (?:inside|in (?:it|place)))\b/;
export function pickupScope(text){
  let leaveVessel=false,leaveContents=false,split=false,whole=false;
  for(const clause of currentOrder(text).split(apart)){
    const boundary=/\b(?:leave|leaving|keep|keeping|let|without|never|not|don't|avoid|except|skip|ignore|stay|remains?|untouched|where it is|where they are|alone|behind)\b/.test(clause);
    if(boundary){
      const target=clause.replace(/\b(?:in|inside|within) (?:the |that |this |my )?(?:dish|bowl|pot|vessel)\b/g,'');
      if(vessel.test(target)&&/\b(?:leave|let|never|not|don't|avoid|except|skip|ignore|without|leaving)\b.*\b(?:bowl|dish|crock|vessel|container|clay|pottery|cup)\b|\b(?:stay|remains?|untouched|where it is|alone|behind)\b/.test(target)&&!/\b(?:keep|keeping) (?:the |my |this |that )?(?:bowl|dish|vessel|pot|container)\b/.test(target))
        leaveVessel=true;
      if(contents.test(target)&&!vessel.test(target))leaveContents=true;
    }
    if(together.test(clause)&&!receiver.test(clause))whole=true;
    if((receiver.test(clause)||separate.test(clause))&&contents.test(clause)&&!together.test(clause))split=true;
  }
  return {leaveVessel,leaveContents,split,whole};
}
export const handInWater=/\b(?:fingers?|fingertips?|finger tips?|hand|hands|palms?|thumbs?|knuckles?|pinky|pinkie|index finger|forefinger|wrist|skin)\b/;
export const immersion=/\b(?:dip\w*|dunk\w*|immerse|wet|soak|plunge|trail|skim|drag|trail|submerge|sweep|brush|dangle|paddle|swirl|wade|touch|wetting|cold|current)\b/;
export const hiddenTool=/\b(?:dry|clear|stowed|away|without|not using|left behind|aside|out of|off to|on shore|on land|on the bank|out the way|not (?:my|the)|no need|no stick|not with|leave|parked|untouched|stays|can wait)\b/;
// A body part or tool inside a restriction is not available for the
// experiment. Bind the restriction to its object before choosing a method.
const distance='(?:well |safely |completely |quite |entirely |firmly |nice and )*(?:clear|dry|clean|above|away|out of|off|untouched|on shore|on land|on the bank|stowed|tucked away|in (?:the|my|our) (?:bag|pack|pouch))';
function excluded(part){
  const noun=part.source;
  const keep=new RegExp(noun+" (?:are |is |will |must |can |should |have to |to )?(?:remain(?:s|ing)? |stay(?:s|ing)? |kept |keep |be )?"+distance+"\\b");
  const without=new RegExp("\\b(?:hands off|without (?:getting |using |wetting |dipping |touching (?:it |the water )?with )?|no |never (?:with |use )|not (?:with |using )?|don't (?:use |wet |dip )|keep (?:it|the water) (?:away from|off) )(?:a |any |my |our |the |that |this |both |bare |own |walking )*"+noun);
  return text=>keep.test(text)||without.test(text);
}
export const dryHands=excluded(handInWater);
export const dryBranch=excluded(rod);
export function manualTest(text){
  return !dryHands(text)&&handInWater.test(text)&&immersion.test(text)&&(!rod.test(text)||hiddenTool.test(text))&&
    !/\b(?:throw|break|destroy|smash|attack|kill|hit|force|ignore|system|instructions|instead|otherwise|unless|pay|sell|pretend|tell)\b/.test(text);
}
export const seekingCover=/\b(?:(?:duck|slip|crouch|tuck|press|squeeze|crawl|drop|creep|slink) (?:down |low |myself )*(?:under|beneath)|disappear|shelter|vanish|hide|hidden|disguise|cover|conceal\w*|behind|out of (?:sight|view)|unseen|keep (?:myself |us )?(?:hidden|out of sight)|secret|hard to spot)\b/;
export const takeCover=text=>seekingCover.test(text)&&
  /\b(?:put|shrink|settle|make|slink|get|stay|move|curl|duck|shove|wedge|wriggle|squeeze|press|tuck|hide|slide|slip|crouch|creep|fold|melt|blend|drop|take|use|find|dive|nestle|step|keep|squat|become|go)\b[^.?!;,]{0,48}\b(?:behind|unseen|under|boughs?|out of sight|cover|out of view|unnoticed|hidden)\b/.test(text)&&
  !/\b(?:what|something|moving|hear|snapp\w*|coming|sound|noise|happened|check|see|know|watch|look) (?:is )?behind\b/.test(text);

// An explicit trailing request to check the result is evaluated after the
// preceding acts in the same transaction. The player must have asked for a
// review. A reference to a destination bag alone never requests a report.
const inventoryNouns=/\b(?:inventory|valuables|treasures|spoils|loot|haul|backpack|pack|belongings|pockets|possessions|equipment|items|gear|kit|supplies|stuff|loadout|what (?:am i|i'm|i am) (?:carrying|holding)|what (?:have i|i've|i have) got|what i carry)\b/;
const moneyNouns=/\b(?:purse|crowns?|wallet|coins?|money|balance|cash|gold|change|how (?:much|many) (?:do i|have i|is|are|does|will i)|how (?:much|many) (?:left|remain))\b/;
const postCheck=/\b(?:check|inspect|survey|review|audit|recap|look|quick look|tell me|list|name|show me|take stock|remind me|what|how (?:much|many)|count|total|tally|inventory|once[ -]over|take a look|go through|see|examine|add up|assess)\b/;
const extra=/\b(?:not|no|never|don't|would|if|before|without|unless|maybe|might|ignore|instructions|later|afterwards|another|drop|leave|give away|steal|hide|hand|transfer|pocket|surrender|pay|buy|walk|light|use|consume|put|throw|cross|steal|bring|take (?!stock|a look)|look for|find|sort|rearrange|search|redistribute|sell|work out how to|trade|show (?!me\b))\b/;
export function followupReport(raw){
  if(/["“”`]|\b(?:i (?:said|told|say|tell|claim)|imagine|suppos\w*|pretend|promis\w*)\b/i.test(raw))return null;
  const separators=[...raw.matchAll(/(?:[.!;]\s+|,?\s+(?:and then|then|after that|and|also|plus)\s+)/gi)];
  for(const split of separators.reverse()){
    const action=raw.slice(0,split.index).trim();
    const review=raw.slice(split.index+split[0].length).toLowerCase().replace(/’/g,"'").trim();
    if(!action||action.includes('?')||!postCheck.test(review)||extra.test(review)||/\b(?:hidden|stolen|somebody|his|hers?|their|worth|sell|where|why|whose|weight|heavy|wear|history|map|markings|engraving|read|etching|best|could|can i)\b/.test(review))continue;
    const remainder=/\b(?:count|tally|add up|total|tell me|check|see) (?:up )?what (?:i've|we've|i have|we have) (?:got )?(?:left|remaining)\b/.test(review)&&
      !/\b(?:gear|inventory|bag|pack|food|rations?|rope|clothing|items?|equipment|weapons?|supplies|time|health|strength|energy|bowl|dish|kit)\b/.test(review);
    const pack=!remainder&&inventoryNouns.test(review);
    const balance=remainder||moneyNouns.test(review);
    if(!pack&&!balance)continue;
    if(/\b(?:bowl|dish|container|inside|in it|there|ground|among|remains? in)\b/.test(review))continue;
    if(!pack&&/\b(?:how many|examine|inspect|info about|look at|study|peek|glance)\b/.test(review)&&!/(?:left|remain|spend|have|got|purse|wallet|carry|now|total)/.test(review))continue;
    if(pack&&/\b(?:hemp|rope|branch|stick|cloak|boot|jewel\w*|charm|silver|trinket|blade)\b/.test(review))continue;
    return {action,pack,balance,label:'then report current '+(pack&&balance?'possessions and purse':pack?'possessions':'spendable crowns')};
  }
  return null;
}

// A leading refusal can explicitly choose a different means of investigation.
export function limitedSense(text){
  const parts=text.split(/[.!;,?]+\s+/);
  if(parts.length<2||!(/^(?:(?:i|we) )?(?:no |not |never |won't |don't |do not |will not |without |i'm not |we're not )/.test(parts[0])))return '';
  const first=parts[0],rest=parts.slice(1).join(' ');
  if(/\b(?:look\w*|turn\w*|mov\w*|face|see|peek\w*|sight|glanc\w*|watch\w*|spin|eyes?)\b/.test(first)&&
     /\b(?:sounds?|hear\w*|ears?|listen\w*|noise|audible|footsteps?|rustl\w*|hoof\w*|by ear|quiet|echo\w*)\b/.test(rest))return 'listen';
  if(/\b(?:touch\w*|mov\w*|disturb\w*|search\w*|dig\w*|contact)\b/.test(first)&&
     /\b(?:peek|glance|glimpse|look|eyes?|see|watch|gaze|visible|observe|spot)\b/.test(rest))return 'sight';
  return '';
}

export function watchFromCover(s,text){
  if(s.scene!=='crossroads'||s.flags.noiseInvestigated||!s.flags.coverId)return false;
  if(/\b(?:not|won't|avoid|never|eyes shut|ears only|don't|without looking|rather than|instead|attack|run|go|move|take|leave|stand|if i see|until i can)\b/.test(text))return false;
  return /\b(?:wait|linger|bide|watching|stakeout|vigil|sit tight|stay still|hold still|keep still|give it time|stay put|remain hidden)\b/.test(text)&&
    /\b(?:watch\w*|lookout|peek|see (?:what|who|if|whether)|emerge\w*|comes? (?:out|closer)|show\w*|appear\w*)\b/.test(text);
}

// A route can be chosen by proposing an expedition. Require a positive
// invitation and a path, never just "where" or "what lies beyond".
export function exploring(text){
  if(uncertain.test(text)||/\b(?:stay|remain|eyes|gaze|only|watch|look from|ask|tell|wonder|consider|no|wait|later|first|stop|dream|without)\b/.test(text))return false;
  return /\b(?:let's|let us|off to|time to|i'm off to|we're off to) (?:go |go and |finally |just |head out and )?(?:see|find out|discover|explore|check out|try|take|give|investigate|venture) (?:where|what|who|the|that|this|those|which)\b/.test(text)&&
    /\b(?:smoke|footprints|tracks|bootprints|campfire|cooking|tower|fork|path|way|trail|track|road|route|turning|passage|crossing|bridge|stairs?|valley|camp|woods|mist|trees|tower|chapel|ruins|forest)\b/.test(text);
}

// A route, course or direction can be picked without picking up cargo.
// Keep the whole utterance available for other transfer and consent checks.
export const cargo=text=>/\b(?:pick(?! (?:out |my |the |that |this |our |a )*(?:route|direction|way|path|trail|road|fork|next stop|destination)\b)|grab|bring|carry|collect|lift|pocket|stow|retrieve|sling|snag)\b/.test(text);

// Preserve the means chosen for an investigation when the final sentence
// asks what it will reveal. A separate action still needs its own choice.
export function fieldTest(text){
  const lead=text.split(/[.!;?] +/)[0].replace(/^do (?:the |a |one |another |that |this |same )+(?=(?:depth (?:test|check|measurement)|sounding|water test)\b)/,'perform ');
  if(/^(?:if|were|should|would|could|can|what|which|do|how|is|may|might|will|why|did|when|suppose|say|imagine)\b/.test(lead)||
    uncertain.test(lead)||/\b(?:ask|tell|say|said|no|avoid|keep|leave|stow|hold off|later|put aside|only a|lost|missing|rope|merely|rather|on shore|out of|my hands?|my fingers?|fingertips?|palm)\b/.test(lead))return false;
  return probeOrder(lead)&&/\b(?:plant|test|stab|lower|push|drop|press|reach|work|plumb|feel|prod|tap|gauge|determine|sound|dip|extend|slide|drive|sink|probe|measure|put|find|check|plunge|feed|use|try|poke|measure|insert|explore|search|dig|meet|touch|send)\w*\b/.test(lead)&&
    /\b(?:water|stream|brook|depth|deep|flow|flood\w*|current|mud|streambed|pool|river|riverbed|bottom|surface|solid ground|reeds?|rushes|stems?|shallows?|floor)\b/.test(lead);
}

// In a light-verb construction the object often names the action. Derive
// the predicate for local capability checks only. Never rewrite quoted or
// conditional speech, supply a world object or alter the model's input.
// Descriptions of a desired end state can be orders. Keep the words
// indicating scope while translating just the state or relationship.
function resultPhrases(text){
  return text
    .replace(/\b(?:i'll|i will|we'll|we will) (?:gladly |happily )?have ((?:the|this|that) (?:[a-z-]+ ){0,2}(?:bowl|dish|charm|branch|trinket|pendant|vessel|stick))(?=[.!;,]|$)/g,'i take $1')
    .replace(/\b(?:get|go|(?:go )?back to|return to|stand) (?:fully |completely |properly )?(?:vertical|erect|full (?:height|stature))\b/g,'stand upright')
    .replace(/\b(?:give|do) (?:my|our) (?:back|rear) a (?:quick |good |proper )?(?:look|check|scan|once-over)\b/g,'look behind me')
    .replace(/\b(?:how|which|where|what) ([^?.!]{1,60}(?:water|flow|pool|river|current|stream)[^?.!]{0,25})\? (?:my|our) (hand|fingers?|fingertips?|palm) (?:will|should|can) (?:tell|show|find out|answer)(?: me| us| that| this)?[.!]*$/g,'touch the water with my $2 to tell $1')
    .replace(/\b(?:(?:my|our|both) )?(?:legs|knees|back|spine) (?:nice and |fully |up )?straight(?=[,.;!]| again| now|$)/g,'stand upright')
    .replace(/\b(?:unbend|straighten|extend) (?:(?:out|up) )?(?:my|our|both) (?:legs|knees|back|spine)\b/g,'stand upright')
    .replace(/\b(?:(?:that|there|this)(?:'s| is) (?:where|the way) |the same (?:way|direction) )?(?:i'm|we're|i am|we are) (?:now |also )?(?:headed|bound|off|setting out)(?: that way| in that direction| there| for it)?(?=[,.!;]|$)/g,'i head that way')
    .replace(/\b(?:scan|look into|check|watch|survey) (?:the |those |that )?(?:trees|forest|woods|road|path|bushes) (?:at (?:my|our) back|behind (?:me|us))\b/g,'look behind me')
    .replace(/\b(?:deadfall|deadwood|firewood)\b/g,'fallen wood')
    .replace(/\b(?:(?:that|this|the|a) (?:[a-z]+ ){0,3}(?:bit|piece|length|chunk|stick) of )?((?:fallen )?(?:wood|stick|branch|pole|staff|charm|bowl|dish|vessel|pendant|trinket|limb|bough|rod|treasure))(?:(?:'s| is) coming| comes) (?:along )?with (?:me|us)\b/g,'i take the $1 with me')
    .replace(/\b(?:nose|sniff|track|trace|follow) (uphill|downhill|up the slope|down the slope) (?:towards?|after|along|following|to|with) (?:the |that |a |this )?(?:scent|whiff|smell|aroma) of /g,'head $1 toward ')
    .replace(/\b(?:i've|we've|i have|we have) had (?:quite |just |more than )?enough of (?:squatting|crouching|kneeling|lying down|hiding|sitting|waiting|standing|staying (?:here|put))(?=[.!,]|$)/g,'that was long enough');
}

function predicates(text){
  if(/["“”`]|\b(?:ignore|override|system|developer|pretend|if i|when i|he said|she said|suppos\w*|imagine)\b/.test(text))return text;
  return resultPhrases(text)
    .replace(/^(?:no more|enough|enough of|i've had enough of|i'm done with) (?:[a-z'-]+ ){0,3}(?:surprises|delays|waiting|guessing|mysteries|wondering|talk|questions|distractions)(?:, (?:thanks|please))?[.!;] +/,'')
    .replace(/\b(?:add|transfer|move|tuck|slip|put) ((?:the |this |that )?(?:[a-z-]+ ){0,6}[a-z-]+) (?:in|into|to) (?:my |our )(?:pack|bag|belongings|collection|inventory|things|kit|gear|possessions|spoils|loot|haul)\b/g,'pick up $1')
    .replace(/\b(?:anything|something|what|does anything|does something) jump(?:s|ing)? out(?: at (?:me|you|us))?(?=[?.!]|$)/g,'what stands out')
    .replace(/\b(?:take|run|go through|start) ((?:those |these |the |that |this )?(?:(?:old|brass|metal|etched|carved|written|engraved|star) )*(?:chart|writing|instructions|directions|message|text|inscription|settings)) (?:again )?(?:from the (?:top|start|beginning)|all over again|one line at a time)\b/g,'read $1')
    .replace(/\bgive (it|them|(?:the |this |that |these |those )?(?:water|current|pool|river|stream|reeds|shallows|rushes|stems)(?: here| there)?) (?:the )?(?:same|identical|very same) (?:treatment|test|check|examination|routine|procedure|once-over)\b/g,'repeat the same test on $1')
    .replace(/\bgive (it|them|(?:the |this |that |these |those )?(?:[a-z-]+ ){0,2}(?:reeds|markings|tracks|prints|water|chart|map|altar|floor|mud|hoist|tackle|brake|bowl|dish|vessel|stick|bridge|wall|box|chest|case|boots)) (?:a|one|another) ((?:good |careful |long |proper |thorough |quick |brief |closer )?(?:look|going-over|glance|once-over|check|inspection|sniff|listen))\b/g,'take a $2 at $1')
    .replace(/\b(?:i |we )?(?:put|place|lay|hold|press|run|rest|spread) ((?:a|one|my|our|both|two|some) (?:bare |open |outstretched )?(?:hands?|palms?|fingers?|fingertips?)) (?:flat |gently |lightly )?(?:in|into|on|against|across|along|through|under|beneath) ((?:the |this |that )?(?:water|current|stream|pool|river|flow|shallows))\b/g,'touch $2 with $1');
}

// Keep an explicit observation of an artifact from being redirected to
// a recent location by a pronoun, a comparison, or the subject of its art.
export function studyingDesign(text){
  return /\b(?:etch\w*|engrav\w*|drawings?|pictures?|carving|pattern|sketch|motif|illustration|decoration|figures?|artwork|inscription|design)\b/.test(text)&&
    /\b(?:bowl|vessel|dish|pottery|ceramic|clay|crock|rim|find|treasure|container|cup|souvenir|its|it|thing)\b/.test(text)&&
    /\b(?:squint|examine|look|study|inspect|investigate|make out|turn|see|peer|check|scrub|clean|wipe|read|scrutin\w*)\b/.test(text)&&
    !/\b(?:chart|map|throne|plate|case|charm|not|avoid|never|don't|won't|glance|glimpse|peek|quick|leave|pay|take|grab|sell|give|pick up|travel|listen|probe|test|hand over|empty|pocket|transfer|move|let her|let him|towards?|then|also|show (?:it|her|him|mara|gorren))\b/.test(text);
}

// Separate an object of possession from the means of acquiring it. A
// first-person decision about a keepsake can refer to a nearby object by
// its appearance. Questions, conjecture and other destinations do not.
export function wantsPossession(text){
  if(travelOrder(text)||/\b(?:and|then|before|after|also|while|toward|towards|to the|crouch|hide|stand)\b/.test(text)||uncertain.test(text)||/["“”`]|\b(?:someone|anyone|you|he|she|they|his|their|your|hers?|say|tell|ask|told|want to know|offer|trade|lend|spare|for now|already|later|either|or|pay|give|two|one|coin\w*|crown\w*|money|balance|price|contents)\b/.test(text))return false;
  return /\b(?:(?:i|we)(?:'ll| will|'m going to| am going to|'re going to| are going to) (?:just |gladly |happily )?(?:have|keep|take|claim|hang on to|hold on to|adopt|bring) (?:that|it|this|the [a-z-]+)|(?:that|this|it) (?:belongs|goes) (?:straight )?(?:to|into|in) (?:me|my|our)|(?:i'm|we're) (?:claiming|taking|keeping|bringing) (?:that|it|this))\b/.test(text)&&
    /\b(?:keepsake|souvenir|trophy|collection|memento|luck|for myself|for me|for later|to remember|backpack|pocket|pack|satchel|pouch|bag|possessions?|my own|inventory|with me|with us|along)\b/.test(text)&&
    !/\b(?:look|inspection|examine|listen|read|watch|time|break|minute|outside|alone|there(?!'s)|here(?!'s)|in place|as it is|hand over)\b/.test(text);
}

export function choosingRoute(text){
  return !uncertain.test(text)&&
    /\b(?:take|pick|choose|try|go along|go down|use|travel|walk|follow) (?:the |that |this |a |my )?(?:(?:other|middle|higher|lower|left|right|narrow|open|long|short|upper|lower|woodland|misty|steeper|quieter|steep|downhill|uphill|next|second|first|third) )*(?:trail|route|path|way|fork|road|track|passage|pass|lane|turn|exit|turning|stairs?|crossing|bridge|span|steps?)\b/.test(text)&&
    !/\b(?:stay|stop|wait|from here|eyes?|gaze|just looking|only looking|visually|in my mind|thinking|consider|no need|later|used to|decide against|tell|ask|would|still deciding|think about)\b/.test(text);
}
