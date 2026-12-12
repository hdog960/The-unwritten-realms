import {pledgeFirst,localPledge} from './meaning-pledge.js';
import {localExchange} from './social-options.js';
import {meaningOptions,normalize} from './meaning-options.js';
import {covered} from './meaning-constraints.js';
import {applyAction,loadGame} from './game.js';

// Each clause must resolve independently before the pair is offered.
// The model sees the original sentence. The game verifies both local
// choices again during execution in case the first changes the second.
function solo(s,clause,kinds){
  const options=meaningOptions(s,clause);
  const eligible=options.filter(o=>kinds.has(o.kind)&&o.ops.length===1&&
    !o.count&&!o.onDiscovery&&!o.speech&&!o.fare&&!o.story&&!o.openSubject&&!o.askAfterMeeting&&
    covered(s,normalize(clause),[o],options));
  if(eligible.length===1)return {...eligible[0],clause};
}

function exchange(s,raw){
  const pair=pledgeFirst(s,raw);
  if(pair){
    const {pledgeClause,requestClause}=pair;
    const vow=localPledge(s,pledgeClause);
    const gift=solo(s,requestClause,new Set(['request']));
    if(vow&&gift?.id==='request_rope'&&vow.speech.text===raw.slice(0,pledgeClause.length))
      return {action:raw,report:null,options:[{...vow,pledgeClause,sequenceStart:true},gift]};
  }
  // A quoted request can end before an unquoted inventory check.
  const split=raw.match(/^([“"‘][^"“”‘’]{2,180}[”"’])\s+(?:(?:either way|then|after that|next),? )?(?:(?:let's|let me|i|we|please) )?(?:check|count|see|tell me|show me|review|list) (?:what|how many|all|the|my) ([a-z '’]{1,72})[.?!]*$/i);
  if(!split||!/(?:pack|inventory|gear|possessions|carrying|bag|equipment|supplies)\b/i.test(split[2])||
     /\b(?:buy|sell|give|price|worth|pay|and|or|not|don't|if|later|his|her|their|money|gold|crowns?|purse|take|show|ask|keep|leave)\b/i.test(split[2]))return;
  const id=localExchange(s,split[1]);
  if(!['rope_limit','request_rope','meet_mara'].includes(id))return;
  const options=meaningOptions(s,split[1]).filter(o=>o.id===id);
  if(options.length===1)return {action:split[1],options,report:{pack:true,label:'then report the resulting inventory'}};
}

const firstKinds=new Set(['probe','skim','touch','read','listen','look','peek','smell']);
const nextKinds=new Set(['light','move','read','look','listen','smell','peek']);
const ordered=/(?:[,;.!]?\s+(?:and then|then|after that|next|afterwards)[, ]+|[.!;]\s+(?=once (?:i|we)\b))/;
const denial=/[?"“”`]|\b(?:don't|can't|would|could|if (?!a (?:light|signal))|unless|until|might|maybe|wish|never|before|not|no|neither|ignore|pretend|claimed|told|tell|said|she|he|they|later|plan|hope|stop|avoid|without|cancel|hold off|consider|perhaps|or|only|instead|imagine|forget|pay|ask|trade|tak(?:e|ing)|pick(?:ing)? up|collect\w*|bring\w*|grab\w*|giv(?:e|ing)|drop|offer|attack|hit|promise|also|while|tomorrow|first time)\b/;
export function localSequence(s,raw){
  if(s.scene==='camp'){
    const social=exchange(s,raw);
    if(social)return social;
  }
  const text=normalize(raw);
  if(!ordered.test(text)||denial.test(text))return;
  const parts=text.split(ordered);
  if(parts.length!==2||parts.some(p=>!p||/[;.!] |\band\b/.test(p)))return;
  const first=solo(s,parts[0],firstKinds);
  if(!first)return;
  const turn=applyAction(loadGame(s),first.command);
  if(turn.freeform||turn.steps?.length!==1||!turn.steps[0].succeeded||
     turn.state.scene!==s.scene||turn.state.gold!==s.gold||turn.state.hp!==s.hp||
     turn.state.inventory.join()!==s.inventory.join())return;
  const second=solo(turn.state,parts[1],nextKinds);
  if(!second||first.id===second.id)return;
  // The second instruction must stand on its own. Looking at the
  // consequence of the first act is not a separate request.
  if(second.kind==='light'&&first.kind!=='read')return;
  if(first.kind==='look'&&!/\b(?:inspect|look|study|see|examine|watch|observe|check)\b/.test(parts[0]))return;
  if(!first.anchor.test(parts[0])&&!first.instrument)return;
  if(!second.anchor.test(parts[1]))return;
  return {action:raw,report:null,options:[{...first,sequenceStart:true},second]};
}
