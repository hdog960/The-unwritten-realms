// When a speaker specifies HOW they are investigating but describes the
// subject indirectly, let the model ground it against visible candidates
// for that sense. The scene authorizes every operation. This can never
// choose travel, a hand search, a payment, a promise or an item transfer.
const noises=/\b(?:sputter|splutter|splash|burble|slurp|gurgle?|bubble?|rattle?|roar|churn|trickle?|splash|drip|rumble?|croak|lap|tinkle?|patter|clatter|crackle?|scrape?|rustle?|creak|gulp|glug|hiss|whisper|murmur|squeak|groan|chime?|ringing|tolling|tap|clink|clank|slosh|squelch|knock|thud|howl|whistle?|buzz|hum|drum|snap|crunch|swish|whoosh|plop|plink|clunk|jangle?|peal|drone?|echo|footfall|racket|din|ruckus|clamou?r)(?:s|es|ing|ping|ming|ding|ning)?\b/;
const sourceQuery=/\b(?:hear|listen|ears?|audible|sound|noise|where|(?:what|who)(?:'s| is| makes| made| goes| causes)|any|is that|source|coming from|make out|pick out|pinpoint|locate|place that|identify)\b/;
const aural=/\b(?:listen\w*|hear(?:s|ing)?|ears?|audible|by sound|noise\w*|sounds? like|sound of|(?:that|this|a|the|any|some|those) sounds?|tune in|eavesdrop\w*)\b/;
const scent=/\b(?:smell\w*|nose|nostrils?|noseful|sniff\w*|scent\w*|whiff|inhal\w*|breath\w* in|aroma|odou?r|fragra\w*|perfume|stench|stink\w*|reek\w*|pong|waft\w*)\b/;
// Air can carry sound too. Use this indirect cue only without a more
// specific method, and never for a bare mention of the wind or weather.
const airborne=/\b(?:(?:what|anything|something)\b[^.?!;]{0,48}\b(?:(?:in|on) (?:the|this|that) (?:air|breeze|wind)|(?:wind|breeze) carry(?:ing)?)|(?:sample|draw in|breathe) (?:the|this|that) air)\b/;
const ambient=/^(?:(?:what (?:do|can|could) (?:i|we) (?:hear|detect by ear)|(?:can|do|could) (?:i|we) hear anything|anything audible|any (?:sounds|noises))(?: nearby| here| from here| around (?:me|us|here))?|(?:what|anything) break(?:s|ing) the silence)[?!.]*$/;
const visual=/\b(?:eye\w*|look\w*|inspect\w*|watch\w*|see\w*|spot\w*|peek|glanc\w*|view\w*|read|scan|gaze|glimpse|study|examine|survey)\b/;
const other=/["“”`]|\b(?:ignore|pretend|never|avoid|don't|won't|instead|unable|lose|can't|do not|wouldn't|if not|forget it|already|earlier|recall|remember|did i|tell|ask|promise|offer|say|speak|said|heard|imagine|move|follow|walk|travel|go|jump|pay|advance|head|uphill|downhill|approach|return|retrace|enter|visit|climb|descend|wander|hike|backtrack|explore|reach|set out|off to|meet|introduce|greet|say hello|talk|chase|pursue|trail|tap|branch|stick|wood|rod|pole|staff|feed|drop|hole|bottom|depth|measure|sink|splash|skim|push|plunge|press|brush|finger|hand|steps|leg|knee|hunker|cover|trade|give|call|probe|feel|taste|touch|take|pick|grab|pocket|wear|raise|crouch|stoop|bend|kneel|hide|stand up|rise|sit down|drop|search|part|push|dip|lower|lie down|then|attack|equip|strike|smash|throw|light up|turn on)\b/;
const noSight=/\b(?:eyes? (?:are |stay |remain |tight |firmly )?(?:closed|shut|forward|ahead|straight|front)|(?:close|closing|shut|shutting|squeeze|squeezing|cover|covering) (?:my |both |both my |our )?eyes(?: shut)?|facing (?:forward|ahead|front)|without (?:looking|seeing|turning)|no (?:looking|turning))\b/g;

export function perceptionMenu(text,available){
  // "if I close my eyes" describes the means of listening now. Any
  // condition on an external event still needs the conditional resolver.
  const t=text
    .replace(/,? before (?:i|we) (?:meet|speak|talk|eat|say hello|greet (?:her|him|them)|get introduced)[.!]*$/,'')
    .replace(/\b(?:draw |take |have )?(?:one |a |another )?(?:long |deep |good |slow |big )+breath\b/g,'sniff')
    .replace(new RegExp('(?:if (?:i|we) )?'+noSight.source,'g'),' ').trim()
    // A standing restriction on equipment is not a request to inspect
    // or use that equipment. Only peel it from an actual sense question.
    .replace(/^(?:sh+h*|hush|quiet|silence)[.!,;]+ /,'')
    .replace(/^(?:(?:my|the|our|that) )?(?:stick|rod|staff|branch|pole|hands?|fingers?|feet|boots?) (?:stay|stays|remain|remains) (?:dry|out of it|on shore|put|unused|stowed|out of the water)[.!,;]+ (?=(?:what|where|how|can|is|do|which|who)\b)/,'')
    .replace(/^before (?:i|we) (?:go )?(?:introduc(?:e|ing) (?:myself|ourselves)|say(?:ing)? (?:hello|hi)|talk(?:ing)?|speak(?:ing)?|eat(?:ing)?|ask(?:ing)?|head(?:ing)? out), (?=(?:what|where|how|can|is|do|which|who)\b)/,'');
  // Listening to the surroundings without a named subject must
  // not force a choice among specific sources.
  if(/^(?:(?:i|we)(?:'ll| will)? |just |carefully |quietly |stop and |pause to )*listen(?: (?:here|there|closely|carefully|for a moment|to (?:my|our|the) surroundings))?[.!]?$/.test(t))
    return available.filter(o=>o.id==='hear_area');
  // Only remove a light verb together with its sensory complement.
  // A separate pickup or second observation needs the ordinary planner.
  const focus=t.replace(/^(?:i |we )?(?:leave|leaving|keep|let) (?:the |this |that |my |those )?(?:[a-z-]+ ){0,3}(?:alone|be|untouched|in place|where (?:it is|they are)|as (?:it is|they are))[.!;,] /,'')
    .replace(/^(?:without|no) (?:touching|moving|reaching in|peeking(?: (?:around|round|back))?)(?: anything)?[.!;,] /,'')
    .replace(/\b(?:can|could) (?:i|we) tell (?=what|where|which|whether|how|by )/,'')
    .replace(/\btake (?:a|one|another) (?:big |old |long |deep |good |quick |little )*(whiff|listen|sniff|noseful)\b/,'$1')
    .replace(/\bpick up (?:anything )?(?=(?:on (?:the|this) (?:wind|breeze)|by ear|with (?:my|our) (?:nose|ears?))\b)/,'detect ')
    .replace(/\b(?:pick out|pick up) (?=(?:a |that |the |any |some )?(?:faint |low |distant )?(?:sounds?|noise|scent|smell|whiff)\b)/,'detect ');
  const described=noises.test(focus)&&sourceQuery.test(focus);
  const order=described?focus.replace(/\bpick out\b/,'detect').replace(/\b(that|a|the) (tap|splash)\b/,'$1 noise'):focus;
  if(other.test(order)||visual.test(order)||transfer.test(order)||/\b(?:count|totals?|money|purse|crowns?|coins?|balance)\b/.test(order)||
     /(?:^| )'[^']+'|\b(?:unless|if|until|once|would|might|should|when|later|maybe|perhaps|did|could have|what happens|what will|not|no|without|before|after|why|used to|suppose|or|also|next|turn around|deaf|stop listening|stop sniffing|spend|buy|sell|eat|show|wait)\b/.test(order))return [];
  if(/(?:\b(?:and|while|plus)\b|[.!?;]) (?!(?:try to )?(?:place|pinpoint|make out|identify|locate|what|where)\b)/.test(order))return [];
  const explicitScent=scent.test(focus);
  const ears=aural.test(focus)||described&&!explicitScent;
  const nose=explicitScent||!ears&&airborne.test(focus);
  if(ambient.test(focus))return available.filter(o=>o.id==='hear_area');
  if(ears===nose)return [];
  const kind=ears?'listen':'smell';
  const options=available.filter(o=>o.kind===kind&&o.id!=='hear_area');
  if(!options.length)return [];
  // Do not favor an incidental landmark over the subject just because
  // both match an anchor. The complete original text remains with Qwen.
  if(described&&ears)return options;
  const named=options.filter(o=>o.anchor.test(focus));
  return named.length?named:options;
}

export function observingArrival(s,text){
  if(s.scene!=='crossroads'||s.flags.noiseInvestigated||/["“”`]|\b(?:unless|attack|charge|throw|run|move|leave|never|avoid|don't|not|without|no|turn away|ears only|listen|hear|eyes shut|stop watching|if i|when i|pay|instead|arm|hide|duck|crouch|stand|drop|guard|look away|then)\b/.test(text))return false;
  const patient=/\b(?:allow|give|grant|let|leave)\b[^.!?;]{1,70}\b(?:a chance|a minute|a moment|time|an opportunity|room|show|come out|step out|reveal|appear|emerge)\b/;
  return patient.test(text)&&/\b(?:watch\w*|eyes? on|keep an eye|lookout|see (?:who|if|what|whether)|show (?:itself|themselves)|reveal (?:itself|themselves))\b/.test(text)&&
    /\b(?:twig|crack|snap|rustl\w*|branch|creature|animal|whoever|whatever|behind|rear|sound|noise|disturbance|movement|stalker|stranger)\b/.test(text);
}

// Open subject binding. When an action is clear but local noun matching
// failed, the model can choose among available objects for that action.
// This path never creates a target, chooses a number, substitutes a new
// sense for a specific one, or gives the model authority over money.
const blocked=/["“”`]|\b(?:ignore|pretend|imagine|unless|suppose|if|maybe|probably|might|how|what if|should|would|could|later|perhaps|won't|can't|not|never|don't|no|without|except|rather than|instead|leave|avoid|where|why|whether|promise|propose|offer|trade|buy|pay|spend|sell|steal|claim|tell|say|ask|speak|show|give|hand over|throw|attack|kill|drop|smash|cut|discard|other people's|her|his|their|your|someone else's|put back|already|took|picked|might|stay|remain)\b|\?/;
const transfer=/\b(?:grab|snag|bring|pocket|scoop up|pick up|haul|collect|stow|pack up|gather|retrieve|tuck away|carry off|take along|fetch|bundle up|take with me)\b/;
const finish=/\b(?:head|walk|move|travel|follow|go|climb|trek|stride|return|retrace|enter|set off|stroll|wander|hurry|run|jog|venture|come back|get to|go after|onward|make (?:my|our) way|set out)\b/;
const target=/\b(?:the|that|this|those|it|something|one|what|there|whatever|a|an|fallen)\b/;
const funds=/\b(?:coins?|crowns?|money|cash|change|gold|contents?|purse|both|count|one of|half|each|two|three|pair|handful|last one|some|all)\b/;

export function openSubjects(text,available,allowed,conflict){
  if(blocked.test(text)||!target.test(text))return allowed;
  const pickup=transfer.test(text)&&!funds.test(text)&&
    !/\b(?:pick up (?:a|the|that|any|some) (?:sound|noise|smell|pace|trail|scent|trace|movement)|breath|myself|speed|attention|look after)\b/.test(text);
  // Motion into a personal container belongs to the item, even
  // when no transfer was offered because its reference was ambiguous.
  const packed=/\b(?:into|inside|in|to) (?:my|our|the) (?:wallet|purse|pockets?|pouch|satchel|kit|pack|backpack|knapsack|rucksack|bag|bowl|inventory)\b/.test(text);
  const moving=!packed&&finish.test(text)&&!/^run (?:a |the )?(?:tally|check|test|survey|audit|list|count|numbers|finger|hand|palm|thumb|stick)\b/.test(text)&&!conflict&&
    !/\b(?:eyes?|with my gaze|peek|gaze|glimpse|study|look|listen|examine|read|track down|find out|visually|with my finger|point|hand|test|water|current|inspect|check|stop|through the air|turn back if)\b/.test(text);
  const additions=[];
  if(pickup&&!allowed.some(o=>o.kind==='take')){
    const candidates=available.filter(o=>o.kind==='take'&&!o.count&&o.ops.length===1&&
      !/\b(?:rods?|branches?|poles?|staff|wood|stick|torch|rope|cord|map|cup|bowls?|dish|charm|amulet|lantern|lamp|firewood|food|stew|scroll|chart|key|boots|cloak|book|letter|bottle|rock|jewel|horse|money|chest|rations|potion|ring|clothes|bag)\b/.test(text));
    if(candidates.length&&/\b(?:fallen|loose|shiny|handy|useful|little|stout|deadfall|souvenir|find|wooden|metal|trinket|jewellery|keepsake|artifact|token|length|glitter\w*|tool|pole|aid|support|treasure|thing|good luck|shimmer\w*)\b/.test(text))
      additions.push(...candidates);
  }
  if(moving&&!allowed.some(o=>o.kind==='move')&&
     !/\b(?:chapel|tower|camp|keep|fortress|thornwood|bridge|valley|crossroads|forest|starwatch|vault|bellrace|sluice|castle|fort|inn|village|town|gate|lake|cave|market|peak|door|shop|dungeon|room)\b/.test(text)&&
     /\b(?:for|into|after|towards?|via|down|up|through|across|along|alongside|to|along|follow|back|toward|home|over|off|enter|ahead|onward)\b/.test(text))
    additions.push(...available.filter(o=>o.kind==='move'));
  if(!additions.length)return allowed;
  return [...allowed,...additions.map(o=>({...o,openSubject:true}))];
}

// Continuing a position does not require a new posture or a move into
// cover. Time, attention and the object of the vigil are independent.
export function continuedWatch(s,text){
  if(s.scene!=='crossroads'||s.flags.noiseInvestigated||noSight.test(text)||
    /["“”`]|\b(?:avoid|just listen|only listen|no|never|don't|won't|not|instead|only if|later|maybe|can i|should|would|think|if i|once i|unless|ignore|pretend|tell|say|hear|ears?|footsteps|listen|touch|pocket|drop|take|give (?!it (?:a|one|some|another|more|time))|hand|offer|pay|approach|head (?:for|to)|go|turn|peer|peek|look around|look over|look back|step|attack|leave|walk|kneel|duck|hide|stand|rise|follow|search|run|then|before|after|while i|ready|brace|behind (?:the|some))\b/.test(text))return false;
  const maintained=/\b(?:keep|remain|stay|hold|still|already|staying|keeping|remaining) (?:right |very |quite |my |in (?:my |the )?)*(down|low|crouched|in cover|hidden|out of sight|prone|crouch|position|ground|put|still|where i am)\b/.exec(text);
  if(maintained){
    if(['down','low','crouched','prone','crouch'].includes(maintained[1])&&s.flags.posture==='standing')return false;
    if(['in cover','hidden','out of sight'].includes(maintained[1])&&!s.flags.coverId)return false;
  }
  const time=/\b(?:wait|linger|bide|give it|allow|give (?:that|this|the) [a-z]+|let (?:it|that|this|things)|pause|freeze|hang back|stay (?:still|put)|sit tight|hold (?:on|still|position))\b/;
  const span=/\b(?:moment\w*|minute\w*|time|seconds?|little while|few (?:beats?|breaths?)|count of|until|till|see (?:what|who|whether|if)|watch for)\b/;
  const intent=/\b(?:watch\w*|vigil|lookout|eyes? (?:wide |well )?(?:on|open|peeled|fixed|trained|out)|alert for|see (?:what|who|whether|if)|scan\w* for|find out)\b/;
  const subject=/\b(?:movement|moves?|stir\w*|twig|crack|snap\w*|behind|rear|noise|branch|rustl\w*|approach\w*|whatever|whoever|appears?|comes? out|shows? (?:up|itself)|emerge\w*)\b/;
  return time.test(text)&&span.test(text)&&intent.test(text)&&subject.test(text);
}
