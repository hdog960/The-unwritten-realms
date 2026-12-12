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

export function authorizedNow(s,text,choices){
  if(!choices.length)return false;
  // A bounded reply about a fact, a quotation or a witnessed commitment
  // is handled by its own interpreter. It cannot perform the quoted act.
  if(choices.every(c=>c.kind==='query'&&c.answer&&!c.ops.length||c.speech||c.story))return true;
  if(choices.some(c=>conflictingObject((c.clause||text).toLowerCase().replace(/[’‘]/g,"'"),c.localId||c.id)))return false;
  if(report.test(text)||detour.test(text)||discouraged.test(text))return false;
  // An explicit transfer into the player's own purse may occur now while
  // an independently identified negotiation is expressly left for later.
  let instruction=choices.length===1&&choices[0].count>0
    ?text.replace(/[,.;] (?:i|we)(?:'ll| will) (?:negotiate|haggle|bargain|discuss (?:it|terms)) (?:tomorrow|tonight|in the morning)[.!]?$/,''):text;
  if(choices.length===1&&choices[0].id==='take_bowl')
    instruction=text.replace(/[.,;] (?:i|we)(?:'ll| will) count (?:them|it|the (?:coins|crowns)) (?:tomorrow|tonight|in the morning)[.!]?$/,'');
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
