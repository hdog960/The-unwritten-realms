// Keep a single turn of direct speech intact. Identify both edges before
// normalizing contractions or punctuation, so a vow keeps its source range.
import {MAX_REQUEST} from './campaign.js';
import {localPledge} from './meaning-pledge.js';
import {learnedRequest,socialOptions} from './social-options.js';
import {getSceneAffordances} from './world-affordances.js';

const closing={'“':'”','‘':'’','"':'"',"'":"'"};
const normalize=text=>text.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
const listener=/(?:mara|her|the (?:hunter|huntress|cook|woman|lady|person|one|mapmaker|cartographer)(?: (?:who is |who's )?(?:stirring|tending|minding|watching|by|at|beside|over) the (?:pot|stew|kettle|fire|campfire|soup))?)/;
const tag=new RegExp('^(?:to |(?:i|we) (?:politely |quietly )?(?:ask |address |tell |assure |(?:say|speak|call(?: out)?) to ))'+listener.source+'$');
const closingRemark=/^(?:that(?:'s| is) all(?: (?:i|we) (?:came|wanted|needed|have) to (?:say|ask))?|(?:i|we) (?:say|ask) nothing (?:more|else))$/;
const welcome=/^(?:hi|hello|hey|greetings|well met|excuse me|(?:good )?(?:morning|afternoon|evening|day))(?: there)?(?:,? (?:mara|hunter|cook|miss|friend|stranger|ma'am))?$/;
const gratitude=/^(?:many thanks|thanks|thank you|much obliged)(?: again)?(?:,? mara)?(?: for ((?:the|that|your) (?:charcoal )?(?:star )?(?:map|sketch|drawing|chart)))?$/;
const single=/^(?:just )?one(?: (?:length|coil|piece))? (?:(?:will|would|should) (?:do(?: (?:me|us))?(?: (?:fine|nicely))?|suffice|be (?:plenty|enough|fine))|is (?:enough|plenty))$/;
const address=/^(?:mara|hunter|cook|miss|ma'am), |, (?:mara|hunter|cook|miss|ma'am)$/;
const appeal=/^(?:(?:can|could|will|would|might) you|(?:can|could|may|might) (?:i|we)) /;
const guidance=/^((?:can|could|will|would) you (?:please )?)(?:put|set) (?:me|us|a (?:lost |new |weary )?(?:travell?er|wanderer|visitor|newcomer|stranger)) (?:straight|right) (?:on|about) /;

function question(s,words,entities){
  const parts=words.split('?');
  if(parts.length!==2)return;
  const lead=parts[0].split(/[.!;]+ +/),tail=parts[1].trim().replace(/[.!]+$/,'');
  const request=lead.pop().replace(address,'').replace(/,? please$/,'')
    .replace(/^(?:is there )?any chance (?:that )?you (can|could|will|would) /,'$1 you ');
  if(!appeal.test(request)||/\b(?:she|her|mara|hunter|cook|woman|lady)\b/.test(request))return;
  if(welcome.test(lead[0]))lead.shift();
  if(lead.length>1||tail&&!single.test(tail)&&!gratitude.test(tail))return;
  const thanks=lead.length&&gratitude.exec(lead[0]);
  if(lead.length&&!thanks)return;
  if((thanks?.[1]||gratitude.exec(tail)?.[1])&&!s.flags.hunterMap)return;
  // A quantity comment belongs to a transfer, never to a conversation.
  // Ask the existing validators about the entire remaining question. The
  // speaker's stock and willingness determine the actual response.
  const ask=request.replace(guidance,'$1tell me about ').replace(/,? (?:too|as well)$/,'');
  const option=socialOptions(s,entities,ask).find(o=>
    (o.id==='request_rope'||o.id==='rope_limit'||o.id==='meet_mara'&&!single.test(tail))&&learnedRequest(s,ask,o.id));
  if(option)return {...option,singleContext:true};
}

export function voiceOption(s,raw){
  if(s?.scene!=='camp'||typeof raw!=='string'||raw.length>MAX_REQUEST||/\x60/.test(raw))return;
  const marks=[...raw.matchAll(/["“”‘]|(?<![a-z])['’]|['’](?![a-z])/gi)];
  if(marks.length!==2||closing[marks[0][0]]!==marks[1][0])return;
  const [open,close]=marks.map(m=>m.index);
  const before=normalize(raw.slice(0,open)).replace(/[, :—]+$/,'');
  const after=normalize(raw.slice(close+1)).replace(/^[.,! ]+|[.!]+$/g,'');
  const aside=closingRemark.test(after);
  if(before&&!tag.test(before)||after&&!aside&&(before||!tag.test(after)))return;
  const entities=getSceneAffordances(s).entities;
  if(!entities.some(e=>e.visible&&e.kind==='actor'&&e.id==='camp.mara'))return;
  const words=normalize(raw.slice(open+1,close));
  if(words.includes('?'))return question(s,words,entities);
  // Retain the attribution, excluding only a separate closing remark.
  const pledgeClause=(aside?raw.slice(0,close+1):raw).trim();
  const pledge=localPledge(s,pledgeClause);
  if(!pledge||pledge.prefix||pledge.speech.text!==pledgeClause)return;
  const start=raw.indexOf(pledgeClause);
  return {...pledge,pledgeClause,speech:{...pledge.speech,start,end:start+pledgeClause.length}};
}
