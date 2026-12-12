// Read both sides of a question before looking up either result. Only the
// private answer can contain discoveries, balances or evidence of receipt.
import {MAX_REQUEST} from './campaign.js';
import {knownAnswers,personalLedger} from './meaning-facts.js';
import {hasAlignment} from './world-bible.js';

const stock=/^(?:inventory check|taking stock|(?:i'm|we're|i am|we are) (?:sorting|checking|counting|going through) (?:my|our) (?:things|pack|gear|belongings|supplies)(?: out)?)$/;
const receipt=/^(?:did (?:i|we) (?:actually |already )?(?:get|receive)|do (?:i|we) (?:already |still )?(?:have|carry)|have (?:i|we) (?:got|received|gotten)|did (?:mara|she|the hunter) (?:give|hand) (?:me|us)) (?:both )?(.+?)(?: from (?:mara|her|(?:the|this|that) (?:hunter|woman|cook)))?$/;
const guide=/^(?:(?:a|the|my|our|that) )?(?:(?:charcoal )?(?:star )?(?:map|sketch|drawing)|(?:(?:guide|directions) to|(?:way|something) to (?:find|locate|reach|get to|navigate to)) (?:the )?(?:tower|keep|chapel))$/;
const cord=/^(?:(?:a|the|my|our|that|one) )?(?:(?:coil of |length of )?(?:hemp |climbing )?(?:rope|cord|line)|something (?:to tie (?:a knot|knots) (?:in|with)|to climb with|for tying knots))$/;
function supplies(s,question){
  const match=receipt.exec(question);
  if(!match||s.scene!=='camp'&&/\b(?:this|she|her)\b/.test(question))return;
  const items=match[1].split(/ (?:and|plus|as well as) /);
  if(items.length!==2||!items.some(x=>guide.test(x))||!items.some(x=>cord.test(x)))return;
  // Each entry needs its own inventory change, camp visit and gift flag.
  const ledger=personalLedger(s);
  const map=ledger.find(o=>o.id==='fact_map_origin'),rope=ledger.find(o=>o.id==='fact_rope_origin');
  if(!map||!rope)return;
  return {id:'fact_supplies',label:'Check whether I received and still carry both a navigation aid and a cord.',
    anchor:/\b(?:did|have|do)\b/,answer:map.answer+' '+rope.answer};
}

const before=/^before (?:crossing(?: the bridge)?|(?:i|we) (?:cross(?: the bridge)?|go across|step (?:out|across|onto the bridge)|(?:put|set) (?:a )?foot (?:out there|on the bridge)))$/;
const count=/^(?:what|how|count|check)\b/;
const passage=/^(?:(?:am i|are we) (?:now |still )?(?:clear|free|allowed|good) to (?:go|proceed|cross|pass|go across)|(?:can|may) (?:i|we) (?:cross|pass|go across)|(?:do (?:i|we) have|have (?:i|we) got) passage)(?: now)?$/;
function crossing(s,parts){
  if(s.scene!=='bridge')return;
  const halves=parts.flatMap(p=>p.split(' and '));
  if(halves.length!==2||!halves.some(x=>passage.test(x)))return;
  const amount=halves.find(x=>!passage.test(x));
  if(!amount||!count.test(amount))return;
  // The balance parser checks the entire qualifier, including the matching
  // debit for "after paying". A quoted price never establishes payment.
  const [balance]=knownAnswers(s,amount);
  if(!balance?.balanceOnly||balance.id!=='fact_purse')return;
  const [toll]=knownAnswers(s,'was the toll paid');
  if(toll?.id==='fact_toll')return {...toll,anchor:/\b(?:what|how|count|check)\b/};
}

const dark=/^(?:(?:i'd|we'd|i would|we would) rather |please )?(?:leave|keep) (?:it|the (?:lamp|lantern|signal)) (?:dark|unlit|off|alone)(?: for now)?$/;
const knowledge=/^(?:knowing|learning|understanding|figuring out) (?:the (?:ring |lunar |moon )?alignment|how to (?:line (?:things|them|the rings) up|align the rings))$/;
const reading=/^(?:reading|deciphering|studying) (?:the|that|this) (?:brass )?(?:star |tower )?chart$/;
const completed=/^(?:(?:i|we)(?:'ve| have)? (?:also |already |actually )?(?:sent (?:the|a) (?:tower )?signal|lit the (?:signal )?(?:lantern|lamp))|the (?:signal )?(?:lamp|lantern) is (?:already )?(?:lit|burning)|the signal (?:was|has been) sent)(?: too| as well| already)?$/;
function signaling(s,q){
  const pair=/^(?:does|did) (.+?) (?:also )?(?:mean|imply) (?:that )?(.+)$/.exec(q);
  if(!pair||!completed.test(pair[2]))return;
  // The map and inscriptions can also teach alignment. Neither establishes
  // reading this particular chart, and no source proves a signal was sent.
  const chart=reading.test(pair[1]);
  if(!chart&&!knowledge.test(pair[1]))return;
  const [signal]=knownAnswers(s,'did i send the tower signal');
  if(signal?.id!=='fact_signal')return;
  const learned=chart&&!s.flags.towerLore?'You haven’t read the chart.':
    chart&&s.flags.towerSignal?'You learned the alignment from the chart.':
    hasAlignment(s)?'You know the alignment.':'You haven’t learned the alignment.';
  return {...signal,label:'Check what I learned and whether I also sent the tower signal.',
    anchor:/\b(?:signal|lantern|lamp)\b/,answer:learned+' '+signal.answer};
}

export function pairedCheck(s,raw){
  if(!s?.turn||typeof raw!=='string'||raw.length>MAX_REQUEST||!raw.includes('?'))return;
  const parts=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim()
    .split(/ *[?!.;,:—–]+ */).filter(Boolean).map((p,i)=>i?p.replace(/^and /,''):p);
  if(!parts.length||parts.length>3)return;
  const [first,second]=parts;
  let option;
  if(parts.length===1)option=supplies(s,first)||signaling(s,first);
  if(parts.length===2&&stock.test(first))option=supplies(s,second);
  if(parts.length===2&&dark.test(second))option=signaling(s,first);
  option??=crossing(s,before.test(first)?parts.slice(1):parts);
  if(option)return {...option,kind:'query',ops:[],readOnly:true};
}
