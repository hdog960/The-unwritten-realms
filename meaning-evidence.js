// Independently score the action and the subject. A high prediction from
// other words in a sentence (or the scene bias) cannot count as evidence
// for the subject. The PC still sees every word and may decline.
// This route is limited to a single grounded local goal. No money, travel,
// promise, gift or social interaction is authorized by a classifier score.
const risk=/["“”`]|\b(?:pretend|imagine|say|said|says|tell (?:her|him|them|mara|gorren)|told|ask(?:ed)? (?:him|her|them|mara|gorren)|hear that|report|claims?|do not|don't|not|no|never|won't|can't|cannot|nothing|neither|without|except|avoid|forbid|cancel|ignore|refuse|stop|instead|rather than|until|unless|once|when|before|after|if|might|maybe|perhaps|later|should|would|could|tomorrow|used to|thought about|remember|pretend|reckon|suppose|wondering whether|or|then|next|also|while|both)\b/;
const other=/\b(?:pay|trade|purchase|sell|offer|give|promise|pledge|tell a|shout|call out|speak|greet|introduce|lend|borrow|share|show|signal|ignite|light up|send|eat|consume|attack|smash|discard|destroy|open|close|unlock|activate|cross|climb|enter|walk|hike|head (?:up|to|off|over)|go|travel|follow|leave|move (?:on|to)|throw|drop|change|turn on|pick (?:it )?up|take (?:the|that|this|one|it|them)|collect|pocket|stow|take off|bring|hold|grab|purse|wallet|steal|money|coins?|crowns?)\b/;
const motion=/\b(?:hide|conceal|duck|crouch|hunker|stand|kneel|crawl|squat|slide|scoot|slip|slither|slink|creep|prone|rise|brace|defend|shelter|take cover|out of sight|out of view)\b/;
const direct=/^(?:(?:please|quickly|quietly|slowly|now|carefully|gently|just|immediately|again|i|we|i'll|we'll|let's|let me|i will|we will|i'm|we're|i want to) )*/;
const method={
  smell:/\b(?:nose|sniff\w*|scent\w*|whiff|aroma|nostrils?|smell\w*|breathe|inhale|odou?r|fragrance|stink|reek|waft\w*)\b/,
  listen:/\b(?:ears?|listen\w*|hear\w*|audible|by sound|sound of|noise of|eavesdrop|tune in)\b/,
  peek:/\b(?:glanc\w*|glimpse\w*|peek\w*|peep\w*|cursory|fleeting|brief|quick(?:est)? (?:of )?(?:looks?|view))\b/,
  read:/\b(?:read\w*|decipher|translate|decode|make sense of|puzzle out|work out|figure out|make out|understand)\b/,
  touch:/\b(?:touch|dip|plunge|feel|finger\w*|hand|palm|skin|wet|probe|poke|test the depth|bottom|how deep|wade|splash|part|push|search|rummage|comb|sift|parting)\b/,
  look:/\b(?:look|see|watch|notice|spot|peer|eyes?|sight|scan|examine|check|inspect|study|observe|find out|discern|view|size up|trace|investigate)\b/
};
const targets={
  age_tracks:/\b(?:boot\w*|footprints?|soles?|footsteps?|treads?|heels?|tracks?|prints?|walker)\b/,
  find_tracks:/\b(?:hoof\w*|prints?|marks?|impressions?|tracks?|footprints?)\b/,
  view_brake:/\b(?:brakes?|hoist|gears?|winch|ratchet|crank|drum|mechanism|stopping|stopper)\b/,
  look_down:/\b(?:below|beneath|bottom|ravine|drop|down|gap|chasm|gorge|edge|abyss)\b/,
  view_current:/\b(?:flow\w*|current|drift\w*|stream|water|downstream|upstream)\b/,
  view_case:/\b(?:reliquary|shrine|case|box|casket|coffer)\b/,
  study_bowl:/\b(?:bowl|dish|crock|clay|earthenware|pottery|vessel|rim|etching|drawing)\b/,
  look_back:/\b(?:behind|over my shoulder|back there|snap\w*|twig|crack|rear)\b/,
  hear_snap:/\b(?:behind|back there|noise|twig|branch|snap\w*|rustl\w*|crack\w*|rear)\b/
};
const evidence={
  age_tracks:/\b(?:age|old|recent\w*|fresh\w*|new|how long|how far|how much|heading|headed|direction|which way|where|warm|yesterday)\b/,
  view_current:/\b(?:where|which way|direction|headed|going|downstream|upstream|flow\w*|carried|drift\w*|towards?|current)\b/
};

// An imagined floating object is a way of asking about the *visible*
// direction. Bind only the direction, never the hypothetical drop.
const flow=/^(?:suppose |say |if |assuming )?[^?!.;]*\b(?:slipped|fell|washed|floating|float|drifted|dropped|tossed)\b[^?!.;]*\b(?:where|which way|what direction)\b[^?!.;]*\b(?:would|might|could)\b[^?!.;]*\?(?: (?:purely |only |just )?(?:hypothetical|wondering|curious|asking)[.!]?)?$/;
function direction(text){
  const question=text.replace(/ (?:i|we)(?:'ll| will) (?:leave|keep) (?:them|it|all(?: (?:one|two|three))?|the coins|the crowns) (?:safe|here|in place|in my purse|where they are|untouched) and (?:just |only )?(?:watch|observe|study) (?:the |this )?(?:flow|water|current)[.!]?$/,'');
  return flow.test(question)&&/\b(?:current|flow|water|stream)\b/.test(text)&&
    /^(?:if|suppose|say|assuming) /.test(text)&&!/[“”"`]|\b(?:then|also|and|or|now|please|actually|try|do it|let's|i will|i'll|drop|take|pay|follow|buy|throw|toss|probe|touch|refuse|never|not|avoid|without|don't|no|can't|won't)\b/.test(question);
}
const objectWord=/\b(?:fallen (?:wood|limb|branch|stick|bough)|(?:bit|lump|piece|length|chunk) of (?:fallen )?wood|branch|stick|bough|limb|charm|amulet|trinket|pendant)\b/g;
function acquisition(s,text,o){
  if(!['take_branch','take_charm'].includes(o.id)||!o.ops.length||!o.anchor.test(text))return;
  const parts=text.replace(/[.!]+$/,'').split(/[.!;]+ +/);
  // An item introduced as a prospective tool can be the subject of a
  // pronoun in a separate, definite pickup command. Never bind two.
  if(parts.length!==2||risk.test(parts[0])||other.test(parts[0])||parts[0].includes('?'))return;
  const names=parts[0].match(objectWord);
  if(names?.length!==1||!o.anchor.test(names[0]))return;
  if(!/^(?:(?:this|that|the|a|an) )?(?:[a-z-]+ ){0,8}(?:looks?|seems?|is|will (?:be|do|come)) (?:[a-z-]+ ?){1,6}$/.test(parts[0])||
     /\b(?:broken|useless|unsafe|dangerous|missing|his|hers|mine|their|another|other|my|your|and|search|study|see|look at|leave|try|want)\b/.test(parts[0]))return;
  const order=parts[1].replace(direct,'');
  if(/^(?:pick (?:it|that|this) up|(?:grab|take|keep|collect|pack|stow|bring|carry|pocket) (?:it|that|this))(?: with (?:me|us)| along| in (?:my|our) (?:pack|bag)| for (?:later|the trip))?(?: before (?:i|we) forget)?$/.test(order))return o;
}

export function strongestLocal(s,text,rank,menu,lookup){
  const [first,next]=rank;
  if(!first||!next||first.score< -22||first.evidence<18||first.score-next.score<8||text.length>300)return;
  if(menu.some(c=>c.kind!=='query'&&!['look','listen','read','peek','smell','wait'].includes(c.kind)&&c.id!==first.id))return;
  const id=first.id,o=lookup(id);
  if(!o||o.ops.length!==1||o.count||o.onDiscovery||o.fare||o.speech||o.story)return;
  if(o.kind==='take')return acquisition(s,text,o);
  if(id==='view_current'&&direction(text))return o;
  // Acknowledged limits may reduce a visual observation to a peek.
  let active=text.replace(/[.!]+$/,'');
  if(o.kind==='peek')active=active.replace(/^(?:on the (?:off )?chance|just in case) (?:someone|something|somebody|anyone|anything)(?:'s| is) (?:hiding |lurking )?(?:in )?there, /,'')
    .replace(/[.!;,] (?:no|without|no need for|don't go) (?:any |a )?(?:poking|touching|searching|rummaging|digging|disturbing|contact|search)(?: (?:around|about|in there|the stems|the reeds|anything))?$/,'')
    .replace(/\bsteal (?=(?:a |the )?(?:quick\w*|glance|peek|brief|fleeting))/,'');
  if(id==='hide'){
    active=active.replace(/ (?:so|where|in hopes? that) (?:i|we) (?:won't|will not|can't|cannot) be (?:spotted|seen|noticed|found)$/,'');
    if(s.flags.posture==='crouched')active=active.replace(/^(?:still )?(?:staying|keeping|remaining) (?:low|down|crouched), /,'');
  }
  if(['peek','look','listen','smell'].includes(o.kind))
    active=active.replace(/^(?:never mind|forget|enough of|set aside|ignore for now) (?:the |that |this )?(?:other side|far side|other end|crossing|trip|fare|tower|lantern|beacon|lamp|light|chart|noise|racket|sound|climb|smoke)(?: for (?:a |the )?(?:moment|second|minute|now))?[.!;] /,'');
  if(risk.test(active)||other.test(active)||/\b(?:and|finally|also|as well|twice)\b/.test(active))return;
  if(id==='hide'){
    if(!active.includes('?')&&!s.flags.coverId&&/^(?:hide|slip|slide|scoot|slink|creep|duck|tuck|squeeze|sneak|scramble|crawl|dive|drop|crouch|squat|get|take cover)(?: (?:down|low|myself|back|quickly|quietly))? (?:in|into|behind|beneath|under|among|amongst|between) (?:the |those |these |that |some )?(?:[a-z-]+ ){0,3}(?:trees?|limbs?|boughs?|greenery|cover|needles|branches|foliage|leaves|scrub|pines?|thicket|brush)$/.test(active.replace(direct,'')))return o;
    return;
  }
  if(motion.test(active)||/\b(?:aloud|speak|mention|said|before|after|instead|imagine|dream|thought|decide|want you to|someone else|could have|almost|i told|i heard|i saw|i've seen|i noticed|i read|i studied|if only|yesterday)\b/.test(active))return;
  if(!['look','peek','listen','smell','read'].includes(o.kind))return;
  if(!o.anchor.test(active)&&!targets[id]?.test(active))return;
  const has=kind=>method[kind].test(active);
  if(has('touch')||['listen','smell','peek'].some(k=>has(k)&&k!==o.kind))return;
  if(o.kind==='look'){
    if(!targets[id]?.test(active)||has('read')||(!has('look')&&!evidence[id]?.test(active)))return;
    if(id==='age_tracks'&&/\b(?:stick|branch|rod)\b/.test(active)&&!/\b(?:point (?:out|at|to)|indicate)\b/.test(active))return;
  }else if(!has(o.kind)||has('look')&&['listen','smell'].includes(o.kind))return;
  if(o.kind==='read'&&!/\b(?:words?|letters?|text|inscription|lettering|decipher|translate|decode|read|instructions?|alignment|message|says)\b/.test(active))return;
  if(menu.some(c=>c.id!==id&&c.kind===o.kind&&targets[c.id]?.test(active)))return;
  return o;
}

// A factual question can concern a mechanism, a clue or an observed flow
// without commissioning a demonstration. Require both the named subject
// and the corresponding information goal. No discovery is made by touch.
const askTime=/\b(?:how (?:long|recent|old|fresh|much of a lead|big a lead|far ahead)|how (?:much|long|big) (?:of )?a head start|how long ago|how many (?:minutes|hours|days)|when did|what kind of (?:a )?(?:lead|head start))\b/;
const factual=/^(?:(?:how|when|what|which|where|who|is that|are they|any idea|is there|do you think|can you tell|can we tell|can i tell) )[^?!.;]+\?$/;
const hazard=/[“”"`]|\b(?:tomorrow|if|not|never|don't|won't|without|only|instead|might|later|will|would i|would we|unless|then|first|now i|yes|touch|move|follow|walk|check|examine|search|bring|grab|pick|pocket|drop|carry|take|wait|study|listen|sniff|read|travel|give|lift|open|use|apply|step|hide|stand|squat|kneel|crouch|and|or|today i|i heard|promise|ask|tell her|tell him|claim)\b/;
const caution=/^(?:before|prior to) (?:i |we )?(?:trust(?:ing)?|risk(?:ing)?|rely(?:ing)? on|count(?:ing)? on|use|using|try|trying|put(?:ting)? (?:my |our )?weight on) (?:this |that |the )?(?:(?:old|rusty|damaged|broken|big) )?(?:hoist|brake|ratchet|winch|bridge|mechanism|gear|thing|contraption|it)(?: (?:with|to (?:take|bear|hold|support)) (?:my|our) weight)?[,;] /;
const closer=/^(?:(?:can|could|may) (?:i|we) |(?:i|we) (?:want to|would like to) |please |let's |let me )?(?:(?:have|take|get) (?:a |one )?(?:(?:closer?|good|careful|better|proper) )?look at|check|inspect|examine|look at|study|look over|size up|assess|see) (.+?)[.!?]*$/;
const part=/\b(?:bit|part|piece|thing|mechanism|gear) (?:that |that's |which )?(?:supposed to |meant to |designed to |should )?(?:stop\w*|slow\w*|keep\w* .* (?:running|moving)|hold\w* .* (?:back|still|place))\b/;
function localQuestion(s,text,rank,lookup){
  if(s.scene==='forest'&&factual.test(text)&&targets.age_tracks.test(text)&&askTime.test(text)&&
     !hazard.test(text)&&rank.some(o=>o.id==='age_tracks'))return lookup('age_tracks');
  if(s.scene==='bridge'&&rank[0].id==='view_brake'&&rank[0].evidence>=20){
    const request=text.replace(caution,'');
    const name=closer.exec(request)?.[1];
    if(!name||hazard.test(name)||/\b(?:chain|stairs?|slab|bridge|gap|ogre|guard|rope|lantern|lever|pull|push|other|someone|hear|fix|repair|release|operate|lift|fiddle|test|try|see|go)\b/.test(name))return;
    if(targets.view_brake.test(name)||targets.view_brake.test(text)&&part.test(name))return lookup('view_brake');
  }
}

// Positive markers for present direct commands. Use the same live
// eligibility checks as the normal options, and require the associated
// item, person or instrument to be available at this place.
const passenger=/^(?:that|this|the) (.+?) (?:is coming|comes|will come|is going|goes) (?:along )?with (?:me|us)(?: now)?[.!]*$/;
const physicalName={
  take_charm:/^(?:(?:little|small|shiny|silver|silvery|moon[- ]shaped|crescent|moon) )*(?:charm|moon|trinket|amulet|pendant)(?: (?:inside|in|from) (?:the |that |this )?(?:open )?(?:case|reliquary|box|casket))?$/,
  take_branch:/^(?:(?:long|good|strong|solid|stout|sturdy|old|wooden|fallen|ash) )*(?:branch|stick|limb|bough|piece of wood)(?: (?:lying )?on the ground)?$/
};
const host='(?:(?:mara|the hunter|the cook|(?:the |that )?(?:lady|woman|person|hunter|cook)(?: (?:doing the cooking|cooking|stirring (?:the )?(?:pot|stew)|by (?:the )?(?:pot|fire)))?))';
const greeting=new RegExp("^(?:(?:give|offer|bid) "+host+" (?:a |my |our )?(?:friendly |warm |cheery |polite )?(?:hello|hi|greetings?|good (?:evening|morning|day))|(?:introduce (?:myself|ourselves)|say (?:a friendly )?(?:hi|hello|good day)) to "+host+")[.!]*$");
const accomplished=/^(?:(?:ok|okay|well|right|fine|good|now|great), )?(?:(?:the|that|this) (?:brass |star |alignment )?(?:diagram|chart|thing|plate|lesson|alignment) (?:finally |now )?(?:makes sense|is clear|is sorted|is done)|(?:i|we)(?:'ve| have)? (?:finally )?(?:got|finished|understood|read|worked out) (?:the|that|this) (?:brass |star )?(?:chart|diagram|alignment|lesson))$/;
const ignite=/^(?:(?:get|set|start|make) (?:a |the |that )?(?:flame|light|fire) (?:burning |going |lit |started )?in (?:that |the |this )?(?:signal |tower )?(?:beacon|lantern|lamp)|(?:light|fire up|ignite|kindle|spark up|turn on) (?:that |the |this )?(?:tower |signal )?(?:beacon|lantern|lamp))$/;
export function directGoal(s,text,rank,lookup){
  const inquiry=localQuestion(s,text,rank,lookup);
  if(inquiry)return inquiry;
  const id=rank[0].id;
  if(Object.hasOwn(physicalName,id)&&rank[0].evidence>=20&&physicalName[id].test(passenger.exec(text)?.[1]??''))return lookup(id);
  if(s.scene==='camp'&&id==='meet_mara'&&!s.flags.campMet&&greeting.test(text.replace(direct,'')))return lookup(id);
  if(s.scene==='tower'&&!s.flags.towerSignal&&rank.some(o=>o.id==='light_lantern')){
    const parts=text.replace(/[.!]+$/,'').split(/[.!;]+ /);
    if(parts.length===2&&s.flags.towerLore&&accomplished.test(parts[0])&&ignite.test(parts[1].replace(direct,'')))return lookup('light_lantern');
  }
}
