import {channelConflict} from './meaning-channel.js';
import {cargoConflict} from './meaning-cargo.js';
import {inventoryDefinition} from './inventory-catalog.js';
import {conflictingObject} from './meaning-ranked.js';
import {mismatchedTravelGoal} from './meaning-pair.js';
// Final source check shared by every proposal path. An action being
// offered (or even validated on a shorter clause) is not consent to act
// now. Run again before applying a selection, including programmatic IDs.
const report=/^(?:(?:well|so|actually|earlier|yesterday|last time|at first|just now),? )?(?:(?:he|she|they|somebody|someone|you|mara|gorren|the (?:hunter|ogre|travell?er|guard|cook|woman|man)) (?:said|wrote|asked|told|claims?|suggested|recommended|ordered|says?|wanted|wants)|(?:i|we) (?:was|were) (?:told|asked|ordered|advised|expected) to|(?:i|we) (?:heard|overheard) (?:him|her|them|someone|mara|gorren) (?:say|ask|tell|suggest)|(?:i|we) (?:said|wrote|was saying|read that))\b/;
const uncertainty=/^(?:(?:well|so|now|actually|first|and|then),? )*(?:(?:maybe|perhaps|suppose|imagine|what if|what about|should (?:i|we)|do (?:i|we)|would (?:i|we)|(?:i|we) (?:would|could|might|may|should|was thinking of|were thinking of|am considering|are considering|thought about|was told to|were told to)) )(?:(?:just|maybe|perhaps|possibly|go ahead and|want to|like to|rather|better) )?(?:take|grab|lift|pick up|pocket|collect|crouch|kneel|hide|stand|rise|move|go|head|travel|climb|walk|cross|light|send|flash|ignite|touch|probe|sound|part|search)\b/;
const postponed=/\b(?:tomorrow|tonight|someday|some day|eventually|in (?:the future|a dream|my dreams|the morning|the evening)|at (?:dawn|dusk|sunrise|sunset|midnight|noon|daybreak|nightfall)|next (?:day|night|morning|evening|month|week|year|season)|in (?:a|an|one|two|three|several|a few|[0-9]+) (?:days?|weeks?|hours?|months?|years?)|(?:only )?after (?:lunch|dinner|supper|breakfast|i leave|we leave|i return|we return)|when (?:i|we) (?:ask|say so|give the order|tell you|give the word|come back|return|am ready|are ready)|should (?:i|we) (?:give the order|ask)|when safe|provided|providing|assuming|as long as|under no circumstances|on no account|by no means|not for any reason|no matter what do not)\b/;
const discouraged=/\b(?:seems? (?:risky|dangerous|foolish|unwise|pointless)|(?:is|sounds like) (?:a bad idea|unsafe|dangerous|a mistake|a stupid idea)|is (?:not |never )?what (?:i|we) (?:want|meant|was thinking))\b/;
const detour=/\b(?:go|move|walk|head|run|travel|set off|proceed|lead me|take me|hike) (?:in (?:the )?(?:opposite|other) direction from|nowhere near|anywhere (?:but|except)|(?:in )?any direction but|(?:far |right |straight )?away from|around|in a circle|(?:north|south|east|west) of)\b/;
const questioned=/^(?:(?:please|now|so|well|and|then|first|next),? )*(?:read|take|pick up|collect|pocket|grab|lift|move|travel|light|go|stand|hide|crouch|ignite|cross|follow|head|walk|climb)\b[^?.!;]+\?$/;
const falseTrail=/\b(?:(?:my|our|your|animal|rabbit|deer|wolf) (?:own )?(?:tracks|footprints|hoofprints|bootprints|prints|marks)|(?:tracks|prints|footprints|bootprints) of (?:a|an|the|some|my|our) (?:rabbit|deer|animal|horse|wolf|stag|dog|bird|cat)|pawprints?|hoofprints?|blueprints?|fingerprints?)\b/;

// Identify items whose only role in this request is continued custody.
// This veto works on stable inventory IDs, not on model-generated names.
// A second, independent request to inspect the same item remains valid.
const held=/^(?:and |but |while |i |we |we'll |i'll |i will |we will |just |still )*(?:hold(?:ing)? (?:on to|onto)|hang(?:ing)? (?:on to|onto)|keep(?:ing)?(?: (?:hold|a grip) (?:of|on))?|retain(?:ing)?|leave|leaving) (?:my|our|the|this|that) (.+?)(?: (?:well |safely |firmly )?(?:untouched|alone|clear|dry|out of (?:it|the way|the water)|in (?:my|our|the) (?:hands?|pack|bag)|with (?:me|us)|stowed|at my side|as well|too))?$/;
const stationary=/^(?:and |but |while )?(?:my|our|the|this|that) (.+?) (?:remains?|stays?|is still|are still) (?:with (?:me|us)|safe|dry|in (?:my|our) (?:hand|pack|bag)|where (?:it is|they are)|put|untouched|out of (?:it|the water|the way))$/;
const inspect=/\b(?:take a look|look at|inspect|study|peek|listen|sniff|read|examine|check|appraise|investigate|search|observe|peer|see|measure|find out|test|tell|etching|writing|drawings?)\b/;
const stalled=/(?:^|[.!;,] )(?:(?:i|we)(?:'m|'re| am| are)? )?(?:haven't (?:set off|set out|departed|left|gone anywhere)|not (?:going|leaving|setting out|setting off|moving|departing)|staying (?:here|put)|holding (?:here|still|position))(?: anywhere)?(?: (?:yet|for now|just yet|right now|today))?[.!]*$/;

export function conflictsWithRole(s,text,o){
  if(channelConflict(s,text,o)||cargoConflict(s,text,o))return true;
  if(o.kind==='take'&&!o.clause&&/\b(?:on (?:the|my|our) way back|when (?:i|we) (?:return|come back|get back))(?=[.!?;]|$)/.test(text))return true;
  if(o.kind==='move'&&stalled.test(text))return true;
  if(!['look','peek','read','listen','smell'].includes(o.kind))return false;
  const target=o.ops[0]?.split(' ')[1];
  if(!target?.startsWith('inventory.'))return false;
  const item=s.inventory.map(inventoryDefinition).find(entry=>entry&&'inventory.'+entry.id===target);
  if(!item)return false;
  const clauses=text.replace(/[.!]+$/,'').split(/[,.;!] +| (?:and|but|while) /);
  const names=new Set(item.aliases);
  if(item.id==='clay_bowl')for(const name of ['dish','crock','vessel'])names.add(name);
  let protectedItem=false;
  for(const part of clauses){
    const name=(held.exec(part)||stationary.exec(part))?.[1];
    if(name&&(names.has(name)||names.has(name.replace(/^(?:cracked |clay |old |sturdy |ash |hemp |silver |travel |little |charcoal |star |moon )+/,'')))){
      protectedItem=true;
      continue;
    }
    if(inspect.test(part)&&(o.anchor?.test(part)||/\b(?:it|this|that|them)\b/.test(part)))return false;
  }
  return protectedItem;
}

export function authorizedNow(s,text,choices){
  if(!choices.length)return false;
  // A bounded reply about a fact, a quotation or a witnessed commitment
  // is handled by its own interpreter. It cannot perform the quoted act.
  if(choices.every(c=>c.kind==='query'&&c.answer&&!c.ops.length||c.speech||c.story))return true;
  if(choices.some(c=>conflictsWithRole(s,text,c)||conflictingObject((c.clause||text).toLowerCase().replace(/[’‘]/g,"'"),c.localId||c.id)))return false;
  if(report.test(text)||detour.test(text)||discouraged.test(text))return false;
  // An explicit transfer into the player's own purse may occur now while
  // an independently identified negotiation is expressly left for later.
  let instruction=choices.length===1&&choices[0].count>0
    ?text.replace(/[,.;] (?:i|we)(?:'ll| will) (?:negotiate|haggle|bargain|discuss (?:it|terms)) (?:tomorrow|tonight|in the morning)[.!]?$/,''):text;
  if(choices.length===1&&choices[0].id==='take_bowl')
    instruction=text.replace(/[.,;] (?:i|we)(?:'ll| will) count (?:them|it|the (?:coins|crowns)) (?:tomorrow|tonight|in the morning)[.!]?$/,'');
  // Duration modifies a watch, while a condition on starting it still
  // needs to hold. A reserve instruction applies to what remains.
  if(choices.length===1&&choices[0].id==='wait_watch')
    instruction=instruction.replace(/\bfor as long as it takes(?= (?:to|for) |[.,!;]|$)/,'patiently');
  if(choices.length===1&&choices[0].count>0)
    instruction=instruction.replace(/[.!;,] (?:leave|save|keep) (?:the )?(?:last|other|remaining) (?:one |coin |crown )?for later[.!]?$/,'');
  if(choices[0].precedes&&choices[0].kind==='query'&&choices[1]?.clause)
    instruction=choices[1].clause;
  for(const sentence of instruction.split(/[.!;] +|,? (?:and then|only then|then|after that|next) /)){
    if(uncertainty.test(sentence)||questioned.test(sentence))return false;
    if(postponed.test(sentence)&&!/^([^,]* )?(?:can wait|stays? (?:dark|unlit|off))\b/.test(sentence)&&
       !/^(?:then )?(?:leave|save|keep|skip|hold off on|put off) (?:the |that |this )?(?:light|signal|lamp|beacon|lantern|crossing|trip) (?:until|till|for) /.test(sentence))return false;
  }
  // A true itinerary is checked with its intermediate locations. Bind
  // a local instruction and any proposed partial action at its real origin.
  const moves=choices.filter(c=>c.kind==='move');
  if(['forest','crossroads'].includes(s.scene)&&moves.length<=1&&
      !choices.some(c=>c.id.startsWith('on_arrival_'))&&
      /\b(?:then|and|changed (?:my|our) mind|second thoughts|climb|go to|head to|walk to)\b/.test(text)&&
      mismatchedTravelGoal(s,text,moves[0]?.ops[0]?.split(' ')[1]))return false;
  if(s.scene==='forest'&&falseTrail.test(text)&&choices.some(c=>c.id==='age_tracks'||c.id==='study_tracks'||c.id==='go_tower'))return false;
  return true;
}
