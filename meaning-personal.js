// A question may follow a topic or precede a reason for asking. Keep the
// subject separate from these clauses and require every clause to match.
// Only existing read-only options supply answers.
import {MAX_REQUEST} from './campaign.js';
import {inventoryDefinition} from './inventory-catalog.js';
import {knownAnswers} from './meaning-facts.js';
import {memoryHints} from './meaning-memory.js';
import {recallPledge} from './meaning-pledge.js';

const pause=/^(?:hang on|hold on|wait|well|right|okay|so), */;
const aside=/^(?:please|thanks|quick (?:question|check)|(?:(?:i'm|we're|i am|we are) )?(?:just|only) (?:checking|asking|curious))$/;
const orientation=/^(?:(?:let's see|let me see|i want to check|i'm checking|let's check) (?:if|whether) (?:i(?:'ve| have)|we(?:'ve| have)) (?:got|found|lost)|(?:just )?(?:getting|checking)|(?:let me|let's) (?:get|check)) (?:my|our) bearings$/;
// A possible later move or signal is background only when the speaker
// explicitly describes the decision as open.
const undecided=/^(?:i'm|we're|i am|we are) (?:still )?(?:deciding|considering|thinking about) whether to (?:(?:send|give|light|ignite|use) (?:the |a |that )?(?:signal |tower )?(?:signal|lantern|light|beacon|it)|leave|stay|turn back|move on|head back)$/;
const tally=/^(?:(?:do|run|give me|make) )?(?:a )?(?:quick |brief )?(?:count|tally|audit|accounting|balance check)(?: for (?:me|us))?$/;
const separate=/^(?:(?:keep|report|list|count) (?:them|those|both|the (?:amounts|counts|balances)) separate(?:ly)?|separately|no transfers?)$/;
const handsOff=/^(?:please )?(?:don't|do not|no need to) (?:put (?:it|that) back|return it|drop it|give it back|take it out|move it)$/;

function fact(s,text,id){
  const options=knownAnswers(s,text);
  if(options.length===1&&options[0].id===id)return options[0];
}

// Preserve the original timing and audience. The pledge ledger must
// independently verify both the handover and the order of events.
const pastDuty=/^((?:before|after|prior to|following) [a-z' ]+?) ((?:i|we)(?:'ve| had| have)? (?:gave (?:her |mara |the hunter )?(?:my|our) word|promised(?: her| mara| the hunter)?|made (?:her )?a (?:promise|pledge)|swore an oath)(?: (?:about |to do )?something)?)$/;
const backReference=/^(?:what (?:exactly )?(?:was|is) (?:it|that)|what did (?:i|we) promise(?: her| mara)?|remind (?:me|us) (?:of|about) (?:it|that))(?: again)?$/;
function duty(s,topic){
  const match=pastDuty.exec(topic);
  if(!match)return;
  const option=recallPledge(s,match[1]+', remind me what '+match[2]);
  if(option?.dated)return option;
}

const pickup=/^(?:the|that|this|my|our) ([a-z -]+?) (?:that )?(?:i|we) (?:just |recently |last )?(?:picked up|received|acquired|collected|found|obtained|got)$/;
const possession=/^(?:is (?:it|that) (?:still )?(?:(?:on|with) (?:me|us)|in (?:my|our) (?:pack|bag|inventory))|(?:do (?:i|we) (?:still )?(?:have|carry)|have (?:i|we) (?:still )?got|(?:am i|are we) (?:still )?carrying) (?:it|that))$/;
function receivedItem(s,topic,q){
  if(!possession.test(q))return;
  const noun=pickup.exec(topic)?.[1];
  if(!noun)return;
  const {received}=memoryHints(s,topic);
  if(!received)return;
  const name=s.inventory.find(name=>'inventory.'+inventoryDefinition(name)?.id===received);
  const item=inventoryDefinition(name);
  if(!item)return;
  const alias=noun.replace(/^(?:trinket|pendant|talisman)$/,'charm').replace(/^(?:dish|vessel)$/,'bowl')
    .replace(/^(?:sketch|drawing)$/,'map').replace(/^(?:cord|coil)$/,'rope');
  if(!/^(?:thing|item|object|find)$/.test(noun)&&alias!==name.toLowerCase()&&!item.aliases.includes(alias))return;
  // The capability lookup has a specific already-held reply. Discard
  // every other outcome, including availability, before checking the pack.
  return fact(s,'can i take the '+name.toLowerCase(),'fact_held_item')||fact(s,'what am i carrying','fact_possession');
}

const learning=/^what (?:did (?:i|we) (?:learn|discover|find out)|have (?:i|we) (?:learned|learnt|discovered)) from (.+)$/;
const lastReading=/^(?:what|(?:the|that|this) (?:thing|item|object|one)(?: that)?) (?:i|we) (?:just |last |recently )?read$/;
function reading(s,source){
  const reference=lastReading.test(source)?memoryHints(s,source).reference:undefined;
  if(s.flags.towerLore&&(reference==='tower.chart'||/^(?:the|that|this) (?:brass )?(?:star |tower )?chart$/.test(source)))
    return fact(s,'what did i learn from the tower chart','fact_chart');
  if(reference==='inventory.charcoal_star_map')return fact(s,'what places are shown on my map','fact_map');
}

const places=/^(?:which|what) (?:places|landmarks|sites|destinations|locations|spots) (?:did (?:she|mara|the hunter) (?:put|mark|draw|show|plot)|are(?: marked| shown| drawn| plotted)?) on (?:the|that|this|my|our) (?:charcoal )?(?:star )?(?:map|sketch|drawing|diagram)(?: (?:that )?(?:she|mara|the hunter) (?:gave|handed|passed) (?:me|us))?$/;
const amount=/^how (?:much(?: (?:cash|money|gold))?|many(?: (?:coins|crowns))?) (?:(?:is|are|do (?:i|we) have|have (?:i|we) got) )?(?:still )?(?:riding |sitting |stored |kept |left |loose )?(?:in|inside) (?:my|our|the|that|this) (.+)$/;
function balances(s,q){
  const parts=q.split(/ (?:and|versus|vs) /).map(p=>amount.exec(p)?.[1]);
  if(parts.length!==2||!parts.some(p=>/^(?:purse|wallet|pockets?|pouch)$/.test(p))||
    !parts.some(p=>/^(?:cracked )?(?:clay )?(?:bowl|dish|vessel|crock|container)$/.test(p)))return;
  return fact(s,'how many coins are left in the bowl','fact_bowl');
}

function resolve(s,before,q,limit){
  if(!limit&&before.length&&backReference.test(q))return duty(s,before.join(' '));
  if(before.length>1)return;
  const [topic='']=before;
  const source=learning.exec(q)?.[1];
  if(!topic&&source&&(!limit||undecided.test(limit)))return reading(s,source);
  if(!limit&&(!topic||orientation.test(topic))&&places.test(q))return fact(s,q,'fact_map');
  if((!topic||tally.test(topic))&&(!limit||separate.test(limit)))return balances(s,q);
  if(topic&&(!limit||handsOff.test(limit)))return receivedItem(s,topic,q);
}

export function personalQuestion(s,raw){
  if(!s?.turn||typeof raw!=='string'||raw.length>MAX_REQUEST||/["“”`]|\?.*\?/s.test(raw))return;
  const text=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(pause,'');
  const [head,tail='']=text.split('?');
  const parts=part=>part.split(/ *[,.!:;—–]+ */).map(x=>x.trim()).filter(x=>x&&!aside.test(x));
  const before=parts(head.replace(/, (?=(?:and|versus|vs) how (?:many|much) )/g,' ')),after=parts(tail);
  const q=before.pop();
  if(!q||before.length>2||after.length>1)return;
  const option=resolve(s,before,q,after[0]);
  if(option?.kind==='query'&&option.answer&&!option.ops.length)return option;
}
