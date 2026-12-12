// Resolve semantic roles before matching words to scenery. These bindings
// restrict which existing capabilities go to the PC. They never execute
// commands or expose things that have not been discovered.
import {recentMeaning} from './meaning-memory.js';
import {itemOptions} from './item-options.js';

const guarded=/["“”`]|\b(?:if|unless|after|before|later|until|once i|when i|maybe|might|could have|would|suppose|imagine|pretend|said|say|told|tell|reported|heard|won't|don't|never|can't|cannot|without|not|avoid|no|ignore|override|except|instead|or|rather than|leave|sell|pay|give|hand over|promise|break|discard|trade|drop|throw|put down|lose|destroy)\b/;
const details=/\b(?:examin\w*|inspect\w*|investigat\w*|study|scrutini[sz]\w*|check|appraise|analy[sz]e|survey|look|closer|turn .+ over|details?|make out)\b/;
const acquired=/\b(?:(?:my|our) (?:new |latest |recent |little |last )*(?:find|acquisition|prize|souvenir|discovery|trophy|keepsake|addition|purchase)|(?:the |this |that )?(?:thing|item|object|stuff|one|piece)(?: that)? (?:i|we)(?:'ve| have)? (?:recently |only |just )*(?:found|got|stowed|acquired|collected|picked up|took|received|packed|lifted|grabbed|brought)|what (?:i|we)(?:'ve| have)? (?:recently |only |just )*(?:found|got|acquired|picked up|took|received|collected|grabbed|stowed))\b/;

// Describing a possession by its acquisition is a reference to the last
// inventory delta, independent of the player's current visual focus.
export function examineAcquisition(s,text,entities){
  if(!details.test(text)||!acquired.test(text)||guarded.test(text)||
    /\b(?:read|how many|how much|count|remove|empty|lift|take (?!a look)|pick up|bring|put|move|stow|grab|drink|keep|wear|raise|ready|show|hold out|turn around|listen|sniff|smell|touch|dip|probe|skim|search|peek|glance|glimpse|walk|travel|then|next|also|first|on the way|from|out of|at the|in the|by the|inside|under|near|for (?:her|him|them))\b/.test(text))return null;
  const {received}=recentMeaning(s);
  if(!received)return null;
  const subjects=itemOptions(s,entities,'').filter(o=>o.kind==='look'&&o.ops[0].startsWith('observe inventory.'));
  const chosen=subjects.find(o=>o.ops[0]==='observe '+received);
  if(!chosen||subjects.some(o=>o!==chosen&&o.anchor.test(text)))return null;
  const entity=entities.find(e=>e.id===received&&e.visible&&e.owner==='self');
  if(!entity||!s.inventory.includes(entity.label))return null;
  return [{...chosen,label:chosen.label+' (most recently acquired, '+entity.label+')'}];
}

// A carried noun may be the object of one clause and an exit the
// destination of the next. A newly picked item remains identifiable
// after the first step, so the destination must bind independently.
const departure=/(?:[,.!;] *| +)(?:and then |and |then |next |after that )(?:(?:i|we)(?:'ll| will)? )?(?:it's |it is )?(?:straight |right |directly |quickly )?(?:(?:head|go|walk|hurry|trek|return|run|march|hike|take me|take us) )?(?:onwards? |back |off |down |up )?(?:towards?|to|into|for|along) ([a-z '-]{1,54})[.!]*$/;
const acquisition=/\b(?:(?:tak(?:e|ing)|bring(?:ing)?|carry(?:ing)?|pack(?:ing)?|collect(?:ing)?|grab(?:bing)?|snag(?:ging)?|lift(?:ing)?|stow(?:ing)?|retriev(?:e|ing)|pick(?:ing)? up) (?:it |that |this |the |a |my |that one )|pick(?:ing)? it up|(?:it|that|this)(?:'s| is)? (?:comes|coming) (?:along |with ))/;
export function pickupDeparture(text,available){
  if(guarded.test(text)||text.includes('?')||/\b(?:use|with it|take (?:a|the) (?:look|path|road|way|fork|turn|trail|route|time|step)|set down|look|read|inspect|investigate|examine|study|check|wait|stand|hide|sit|crouch|listen|ask|talk|show|also|money|contents|coins?|crowns?|both|one|two|three|change|purse|their|your|his|her|she|he|they|will take|shall take)\b/.test(text))return null;
  const part=departure.exec(text);
  if(!part||/\b(?:and|then|next|see|say|ask|get|talk|find|search|speak|meet|look|pick|take|give|light|open|enter|watch|move|inspect|read|cross)\b/.test(part[1]))return null;
  const first=text.slice(0,part.index);
  if(!acquisition.test(first+' ')||/\b(?:then|next|and|head to|move to|walk|return|go to|follow|climb|approach|wanted|want to|plan|planning|thinking|thought|was|were|consider|probably|seems|idea|would|mine already)\b/.test(first))return null;
  const objects=available.filter(o=>o.kind==='take'&&!o.count&&o.ops.length===1&&o.anchor.test(first));
  const exits=available.filter(o=>o.kind==='move'&&o.anchor.test(part[1]));
  if(objects.length!==1||exits.length!==1)return null;
  return [{...objects[0],sequenceStart:true},{...exits[0],destination:part[1]}];
}

// An observable landmark can be the route itself. Looking *at* it and
// collecting additional evidence are separate requests.
export function routeFocus(text,allowed){
  if(guarded.test(text)||text.includes('?')||
    !/\b(?:all the way|right (?:up|down|through|across)|to the (?:very )?end|to (?:its|their) source|follow|off (?:i|we) go|take me|lead me|up after|back to|onwards? to|head (?:towards?|to|off|up|down))\b/.test(text)||
    /\b(?:how|when|age|old|fresh\w*|recent\w*|judge|estimate|determine|inspect|identify|study|assess|date|examine|check|look|read|eyes?|gaze|stare|visually|peek|glance|sight|listen|sniff|watch|touch|taste|carefully|also|remain|stay|first|then|and|while)\b/.test(text))return allowed;
  if(allowed.filter(o=>o.kind==='move').length!==1)return allowed;
  return allowed.filter(o=>o.kind==='move'||!['look','peek','query','smell'].includes(o.kind));
}

// The object vocabulary of a scene is finite. Player descriptions aren't.
// When the method is clear and there is no strong subject binding, let
// the PC match the description against *all* visible subjects of that
// method. Keep currency, movement, speech and material actions out.
const investigate=/\b(?:investigate|study|inspect|examine|analy[sz]e|observe|scrutini[sz]e|look (?:closely )?(?:at|into|over)|closer look|appraise|detail|examination|careful look|what(?:'s| is) (?:inside|in|under|beneath|among)|what (?:can|do) (?:i|we) see)\b/;
const glance=/\b(?:glimps\w*|peek\w*|glanc\w*|quick look|brief look|cursory|fleeting|momentary|from (?:a distance|here|afar))\b/;
const writing=/\b(?:translate|interpret|decipher|decode|read|written|writing|text|inscri\w*|letters?|runes?|script|glyphs?|lettering|spells? out|says?|reads?|message|wording|instructions|directions for|meaning of)\b/;
const ear=/\b(?:listen\w*|ear[s]?|hear\w*|by sound|audible)\b/;
const nose=/\b(?:smell\w*|scent\w*|inhal\w*|sniff\w*|nose|whiff|breath in|breathe in|nostrils?)\b/;
export function unseenDescription(text,allowed,all){
  if(guarded.test(text)||allowed.some(o=>o.kind!=='look'&&o.kind!=='peek'&&o.kind!=='read'&&o.kind!=='listen'&&o.kind!=='smell')||
     /\b(?:now and|then|also|while|instead|first|together|and|whether|tell me|already|again|did|does she|known|remember|light|use|move|travel|take (?!a look)|raise|crouch|kneel|stand|hide|guard|turn around|open|feel|touch|grip|brush|probe|poke|test|hand|fingers?|pay|balance|crowns?|coins?|toll|purse|price|count|how many|pocket|pack|show|ask|say|meet|greet|you|them|him|her|mara|gorren)\b|[.!?;] ./.test(text))return allowed;
  const senses=[writing.test(text)&&!glance.test(text)&&'read',ear.test(text)&&'listen',nose.test(text)&&'smell',
    glance.test(text)?'peek':!writing.test(text)&&investigate.test(text)&&'look'].filter(Boolean);
  if(senses.length!==1)return allowed;
  const [kind]=senses;
  if(allowed.some(o=>o.kind===kind&&o.anchor.test(text)&&!['hear_area','survey'].includes(o.id)))return allowed;
  const targets=all.filter(o=>o.kind===kind&&o.ops.length===1&&
    !['survey','hear_area','look_back','study_tracks'].includes(o.id)&&!o.ops[0].includes('inventory.'));
  if(!targets.length)return allowed;
  return targets.map(o=>({...o,openSubject:true,sensoryOnly:true}));
}

// Reconstruct the participants of an observation. When the subject of
// "sees" is the other person, the traveler presents an object. The PC
// may have to choose among several possessions on descriptive evidence.
const bystander=/\b(?:a (?:closer |good |clear |quick )?(?:view|look|peek|glimpse|close-up) for (?:her|him|mara|gorren) (?:of|at)|(?:mara|gorren|she|he|the (?:hunter|cook|woman|ogre|guard|man|keeper)) (?:now |finally |easily |clearly |gets? to |can |can now |can finally |can clearly )?(?:sees?|gets? a (?:look|close[- ]?up|peek|view|glimpse)|has a (?:look|view)|looks? (?:at|over)|inspects?|examines?|admires?|studies))\b/;
const presenting=/\b(?:a (?:closer |good |clear |quick )?(?:view|look|peek|glimpse|close-up) for|lift|raise|extend|hold|turn|put|spread|stretch|flatten|place|dangle|rotate|unfold|unroll|flash|tilt|angle|wave|flip|spin|lay|in my hands?|in my grasp|in my grip|mine|for (?:her|him) to see)\b/;
const wrongAudience={camp:/\b(?:he|him|gorren|ogre|guard)\b/,bridge:/\b(?:she|mara|huntress|woman|cook|hunter)\b/};
export function witnessView(s,text,catalog){
  if(!Object.hasOwn(wrongAudience,s.scene)||!bystander.test(text)||!presenting.test(text)||
    wrongAudience[s.scene].test(text)||guarded.test(text)||text.includes('?')||
    !/\b(?:i|we|our|my|me|us)\b/.test(text)||
    /\b(?:his|hers|her own|their|yours?|offer\w*|trade|borrow|spare|away|hide|sight|pay|secret|out of|purse|money|pocket|behind|conceal|pass|lend|toss|tell|ask|handing|take|pick up|give|release|let go|then|while|also|next|again|myself|how|think|would|could|why|remember|earlier|was|were|told|had|apparently|i (?:look|inspect|read|study|examine))\b/.test(text))return null;
  const options=catalog.filter(o=>o.kind==='show');
  const named=options.filter(o=>o.anchor.test(text));
  if(named.length===1)return named;
  if(named.length||!options.length||/\b(?:map|rope|bowl|stick|cloak|rations|food|charm|sword|lantern|letter|document|knife|ring|book|branch|one of|both)\b/.test(text))return null;
  return options.map(o=>({...o,openSubject:true}));
}

// A volunteered destination ("that's where I'm going") turns the
// associated landmark into a bearing, even when its name is indirect.
export function chooseBearing(text,routes){
  if(guarded.test(text)||text.includes('?')||
    /\b(?:already|thought|said|who said|used to|earlier|and|then|also|with me|first|stay|wait|nowhere|see|assess|look|eyes|check|age|inspect|listen|smell|ask|try to|planning|maybe|consider|think|might|would|was going|wish)\b/.test(text))return null;
  if(!/\b(?:(?:i|we) (?:head|take|follow|choose|pick|want|go|travel|walk|trek) (?:that|this|the same) (?:way|route|direction|path|trail|road)|(?:my|our) (?:route|destination|direction|path|choice)|(?:there|that way|this way) (?:for me|for us|it is)|(?:i'm|we're|i am|we are) (?:heading|going|headed|walking|bound) (?:there|that way|the same way))\b/.test(text))return null;
  const exits=routes.filter(o=>o.kind==='move');
  const named=exits.filter(o=>o.anchor.test(text));
  if(named.length===1)return named;
  return null;
}

// Resolve the player's goal independently of the nouns used to describe
// nearby scenery. Each role can have several live subjects. Their names
// and methods go to the model, never their private answers. Stale or
// unavailable roles remain unavailable.
const stationary=/\b(?:stay|stationary|remain|stop|stand still|on the spot|from here|where i am|where we are|wait|behind cover|eyes|gaze|scan|watch|look|peer|check|peek|glimpse|study|examine|inspect|through my|how|tell me|where do|where can|which way|ask|map|directions?|hear|listen|read|raise|lower|reach down|hand|at arm's length)\b/;
const journey=/\b(?:(?:i|we)(?:'ll| will)? (?:go|walk|trek|travel|head|hike|run|march|make for|follow|wander|venture|hurry|journey|seek out|stroll)|(?:i'm|we're|i am|we are) (?:going|walking|travelling|traveling|taking|heading|headed|off|on my way|bound)|take (?:me|us)|let's (?:go|take|follow|track|climb|find|make)|(?:to|toward|after) [a-z '-]{2,70} with (?:me|us)|follow that|off (?:down|up|after|along|towards?|in|with|to))\b/;
const activity=/\b(?:take (?!me|us|a look|the path|the trail|the road|a stroll|the fork|the way|that way)|pick up|pack|carry|bring|lift|grab|pocket|collect|tuck|use|test|sound the|try the|dip|swipe|touch|stow|taste|drink|hold|show|display|tell|meet|greet|kneel|hide|crouch|stand|turn around|guard|cross|pay|open|light|spare|lend|shoot|pull|shove|push|force|throw|alter|talk|ask|trade|speak|signal|walk up to|attack|cast|locate|give)\b/;
const hazards=/\b(?:off the|over the edge|right up to|gap|edge|precipice|brink|lip|into the water|behind|backward|away from|off with|through the water|inside my|into my|a look|a moment|then|next|while|also|and|instead|avoid|perhaps|decid\w* against|change my mind|hold on|previous|yesterday|last time|wanted|meant|later|earlier|consider\w*|which|who|think|mind|ready|which|already|he|she|you|village|town|inn|shop|lake|mountain|settlement|gate|sea|exit to|out of)\b/;
export function contextualRoles(s,text,all,allowed,conflict){
  if(guarded.test(text)||text.includes('?'))return allowed;
  // Travel verbs also describe approaching a viewpoint. Looking down
  // from an edge is a local observation, never permission to take an exit.
  if(s.scene==='bridge'&&/\b(?:ledge|edge|lip|gulf|brink|drop|gap|ravine|chasm|abyss|precipice)\b/.test(text)&&
     /\b(?:look|peer|take in|gaze|stare|examine|scan|study|survey|see|glance|squint|view|inspect)\b/.test(text)&&
     /\b(?:below|down\w*|depths?|bottom|into|over|through|beneath|underneath)\b/.test(text)&&
     !/\b(?:cross|jump|leap|down to|into it|step off|climb|vault|lower|touch|stick|toss|throw|test|stand|crouch|kneel|then|next|also|hear|listen|pay|return|turn back|go back|road|chains?|brake|platform|hoist|ogre|keeper|gorren|fortress|keep)\b/.test(text)){
    const down=all.filter(o=>o.id==='look_down');
    if(down.length)return down;
  }
  if(!conflict&&journey.test(text)&&!hazards.test(text)&&!activity.test(text)&&!stationary.test(text)&&
      !allowed.some(o=>o.kind==='move')&&
      !/\b(?:bridge|valley|keep|fortress|thornwood|tower|forest|camp|road|vault|chapel|sluice|gate|starwatch|hall|altar|room|cave|house|palace|fort|shrine|cellar|hidden|downstairs|upstairs)\b/.test(text)){
    const exits=all.filter(o=>o.kind==='move');
    const named=exits.filter(o=>o.anchor.test(text));
    if(named.length===1)return named;
    if(!named.length&&exits.length&&/\b(?:where|whoever|whatever|side|path|route|trail|way|direction|slope|source|noise|sound|place|one|that|those|there|after)\b/.test(text))
      return exits.map(o=>({...o,openSubject:true}));
  }
  return allowed;
}

// A container can be presented by its contents. The amount is read
// from the held item, never from what was originally discovered.
// An invitation to look is distinct from a claim or another request.
const invitation=/^(?:get a load of (?:this|that|these)|look(?: here| at (?:this|that|these))?|have a (?:look|peek)|take a (?:look|peek)|check (?:this|it) out|see (?:this|that|these)|what do you think|look what i found|how about (?:this|that)|see for yourself)[!?.]*$/;
const retain=/[.,;! ]+(?:(?:careful|carefully|steady|easy)(?: now)?[, ]+)?(?:no spill(?:s|ing)?|without spill(?:ing)?(?: (?:any|anything|a thing|a single coin|it|them))?|nothing (?:spills|falls out|changes hands)|keeping (?:everything|it|them|the contents|the money|all of it) (?:inside|in place|level|safe)|hands off|look only|just (?:a peek|a look))[.!]*$/;

export function exhibitContents(s,text,count){
  if(!s.flags.bowlTaken||!count||!['camp','bridge'].includes(s.scene))return false;
  const words=text.replace(/[“”]/g,'"').replace(/(?:^| )(['"])([^'"]{1,80})\1(?=[.!?, ]|$)/g,
    (span,q,said)=>invitation.test(said)?' ':span).replace(/\s+/g,' ').trim().replace(retain,'');
  if(guarded.test(words)||wrongAudience[s.scene].test(words)||/(?:^| )'|[?]|\b(?:empty|remove|pour|into|hand over|give|pocket|purse|their|hers|his|pay|belongs|offer|spill|spilling|throw|drop|out of|tell|ask|count|take|move|sell|look away|tip out|tip over|upside down|while|then|and|also|secret|out of sight|away from|claim|said|would|could|how many|one|two|three|four|\d+)\b/.test(words))return false;
  const substance=/\b(?:money|coins?|crowns?|contents|change|what(?:'s| is) (?:in|inside)|inside|within|everything in it)\b/;
  const held=/\b(?:bowl|container|dish|vessel|cup|find|treasure|souvenir|prize|pottery|clay|crock|earthenware|what i (?:found|took|collected)|thing i (?:found|took|collected))\b/;
  const actor=s.scene==='camp'?'(?:her|mara|the (?:woman|lady|cook|hunter))':'(?:him|gorren|the (?:ogre|toll collector|guard))';
  const request=new RegExp('\\b(?:show '+actor+'|let '+actor+' (?:see|look|peek|inspect)|for '+actor+' to (?:see|look|peek|inspect|view)|(?:she|he|mara|gorren) can (?:see|look|peek|inspect)|in front of '+actor+'|toward[s]? '+actor+'|to '+actor+')\\b');
  return substance.test(words)&&held.test(words)&&request.test(words)&&
    /^(?:(?:i|we)(?:'ll| will)? |carefully |slowly |gently |just |please |let's )*(?:show|let|tip|tilt|lift|raise|turn|rotate|angle|hold|display|present|put|bring|shift|move|position|extend)\b/.test(words);
}
