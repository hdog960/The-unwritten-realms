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
