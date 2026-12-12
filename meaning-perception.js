// When a speaker specifies HOW they are investigating but describes the
// subject indirectly, let the model ground it against visible candidates
// for that sense. The scene authorizes every operation. This can never
// choose travel, a hand search, a payment, a promise or an item transfer.
const noises=/\b(?:slurp|gurgle?|bubble?|rattle?|roar|churn|trickle?|splash|drip|rumbl|croak|lap|tinkle?|patter|clatter|crackle?|scrap|rustle?|creak|gulp|glug|hiss|whisper|murmur|squeak|groan|chime|ring|toll|tap|scrape|clink|clank|slosh|squelch|knock|thud|howl|whistle?|buzz|hum|drum)(?:s|ing|ping|ming|ding|ning)?\b/;
const sourceQuery=/\b(?:hear|listen|ears?|audible|by ear|sound|noise|tell where|where|what's making|what is making|who is making|what makes|making (?:all )?(?:that|the)|source|coming from|make out|pinpoint|locate|place that)\b/;
const aural=/\b(?:listen\w*|hear\w*|ears?|audible|by sound|noise\w*|sounds? like|sound of|tune in|catch (?:a|the) sound|eavesdrop\w*|make out (?:a|the) sound)\b/;
const scent=/\b(?:smell\w*|nose|sniff\w*|scent\w*|whiff|inhale|breath\w* in|aroma|odou?r)\b/;
const visual=/\b(?:eye\w*|look\w*|inspect\w*|watch\w*|see\w*|spot\w*|peek|glanc\w*|view\w*|read|scan|gaze|glimpse|study|examine|survey)\b/;
const other=/["“”`]|\b(?:ignore|pretend|never|avoid|don't|won't|instead|unable|lose|can't|do not|wouldn't|if not|forget it|already|earlier|recall|remember|did i|tell|ask|promise|offer|say|speak|said|heard|imagine|move|follow|walk|travel|go|jump|pay|advance|head|uphill|downhill|approach|return|retrace|enter|visit|climb|descend|wander|hike|backtrack|explore|reach|set out|off to|meet|introduce|greet|say hello|talk|chase|pursue|trail|tap|branch|stick|wood|rod|pole|staff|feed|drop|hole|bottom|depth|measure|sink|splash|skim|push|plunge|press|brush|finger|hand|steps|leg|knee|hunker|cover|trade|give|call|probe|feel|taste|touch|take|pick|grab|pocket|wear|raise|crouch|stoop|bend|kneel|hide|stand up|rise|sit down|drop|search|part|push|dip|lower|lie down|then|attack|equip|strike|smash|throw|light up|turn on)\b/;
const noSight=/\b(?:eyes? (?:are |stay |remain |tight |firmly )?(?:closed|shut|forward|ahead|straight|front)|(?:close|closing|shut|shutting|squeeze|squeezing|cover|covering) (?:my |both |both my |our )?eyes(?: shut)?|facing (?:forward|ahead|front)|without (?:looking|seeing|turning)|by ear alone|ears only|no (?:looking|turning))\b/g;

export function perceptionMenu(text,available){
  // "if I close my eyes" describes the means of listening now. Any
  // condition on an external event still needs the conditional resolver.
  const t=text.replace(new RegExp('(?:if (?:i|we) )?'+noSight.source,'g'),' ').trim()
    // A standing restriction on equipment is not a request to inspect
    // or use that equipment. Only peel it from an actual sense question.
    .replace(/^(?:sh+h*|hush|quiet|silence)[.!,;]+ /,'')
    .replace(/^(?:(?:my|the|our|that) )?(?:stick|rod|staff|branch|pole|hands?|fingers?|feet|boots?) (?:stay|stays|remain|remains) (?:dry|out of it|on shore|put|unused|stowed|out of the water)[.!,;]+ (?=(?:what|where|how|can|is|do|which|who)\b)/,'')
    .replace(/^before (?:i|we) (?:go )?(?:introduc(?:e|ing) (?:myself|ourselves)|say(?:ing)? (?:hello|hi)|talk(?:ing)?|speak(?:ing)?|eat(?:ing)?|ask(?:ing)?|head(?:ing)? out), (?=(?:what|where|how|can|is|do|which|who)\b)/,'');
  // Listening to the surroundings without a named subject must
  // not force a choice among specific sources.
  if(/^(?:(?:i|we)(?:'ll| will)? |just |carefully |quietly |stop and |pause to )*listen(?: (?:here|there|closely|carefully|for a moment|to (?:my|our|the) surroundings))?[.!]?$/.test(t))
    return available.filter(o=>o.id==='hear_area');
  // An auditory question can give only the character of the sound.
  // Do not make the item deliberately left alone into its target.
  if(noises.test(t)&&sourceQuery.test(t)&&!scent.test(t)){
    const focus=t.replace(/^(?:i |we )?(?:leave|leaving|keep|let) (?:the |this |that |my |those )?(?:[a-z-]+ ){0,3}(?:alone|be|untouched|in place|where (?:it is|they are)|as (?:it is|they are))[.!;,] /,'');
    if(!other.test(focus.replace(/\b(?:can|could) (?:i|we|you) tell\b/g,''))&&!visual.test(focus)&&!/\b(?:or|maybe|never|don't|not|would|could have|why|recall|remember|did|earlier|already|avoid|if i|without listening|turn around|deaf)\b/.test(focus)){
      const specific=available.filter(o=>o.kind==='listen'&&o.id!=='hear_area');
      if(specific.length)return specific;
    }
  }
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
