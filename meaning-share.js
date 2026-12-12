// In a verbless allocation, only the amount directed into the player's
// purse moves. The other clause describes the resulting contents.
import {MAX_REQUEST} from './campaign.js';
import {reservesFunds} from './action-contracts.js';
import {permittedWithdrawal} from './meaning-balance.js';
import {explicitAccounting,matchesPool} from './meaning-cargo.js';
import {recentMeaning} from './meaning-memory.js';
import {validateWorldMemory} from './world-memory.js';
import {remaining} from './region-rules.js';
import {getSceneAffordances} from './world-affordances.js';
import {itemOptions} from './item-options.js';

const bag='(?:(?:money |coin )?(?:purse|pouch|wallet|pockets?)|(?:spending |loose |spendable )?(?:money|cash|funds|change))';
const direction='(?:for|to|into|in with)';
const destination=new RegExp(' (?:(go|goes) )?(?:right |straight )?'+direction+' (?:my|our) '+bag+'$');
const allocation=new RegExp('\\b'+direction+" (?:my|our|your|the|his|her|their|[a-z]+'s) "+bag+'\\b');
const dish='(?:(?:little|small|old|cracked|clay|ceramic|earthenware) ){0,3}(?:bowl|dish|vessel|container|crock|cup|pot)';
const from='(?:from|out of|from inside) (?:(?:the|this|that|my|our) '+dish+'|there|it)';
const leading=new RegExp('^('+from+'),? '),trailing=new RegExp(' ('+from+')$');
const location=new RegExp(' (?:right |exactly |precisely |just )?(?:(here|there|behind)(?: |$))?'+
  '(?:(?:in|inside|within) (?:(the|this|that|my|our|its|their)(?: own)? '+dish+'|it|there)|inside|within|untouched|in place|put|where (it is|they are))?$');
const leave=/^(?:leave|leaving|keep|keeping) (.+)$/;
const still=/^(?:let (.+) (?:stay|remain|sit|rest)|(.+?) (?:(?:can|will|should|must) (?:stay|remain|sit|rest)|(?:stay|remain|sit|rest)(s?))|(.+?)( is|'s| are) (?:staying|sitting|remaining|resting))$/;
const head=/^(?:please )?(?:(?:just|only|exactly) )?(?:[0-9]+|one|two|three|four|a|an|another|both|some|all|either|the rest)\b/;
const plain=part=>part.replace(/^(?:please )?(?:just |only |exactly )?/,'')
  .replace(/ (?:shiny|gleaming|glinting|bright|golden|little) (one|coin|crown)(s?)\b/,' coin$2');

// Prior transfers are reconciled by permittedWithdrawal. Also require
// the discovery, pickup and purse balance to agree with the same save.
function witnessed(s){
  if(!s?.flags?.reedsInspected||s.flags.ending||!Number.isSafeInteger(s.turn)||
     !Array.isArray(s.inventory)||s.inventory.filter(x=>x==='Cracked clay bowl').length!==Number(s.flags.bowlTaken)||
     !validateWorldMemory(s.memory,{maxTurn:s.turn}))return false;
  let seen=false,held=false,gold=s.memory.baseline.gold;
  for(const e of s.memory.events){
    for(const c of e.changes){
      if(c.field==='flags.reedsInspected'){
        if(seen||c.before!==false||!c.after||e.kind!=='world-change'||!e.entities.includes('valley.coins'))return false;
        seen=true;
      }
      if(c.field==='flags.bowlTaken'){
        const pack=e.changes.find(x=>x.field==='inventory');
        if(held||c.before!==false||!c.after||e.kind!=='world-change'||!e.resolvedAction?.split('; ').includes('take valley.bowl')||
           !pack?.before||pack.before.includes('Cracked clay bowl')||!pack.after.includes('Cracked clay bowl'))return false;
        held=true;
      }
      if(c.field==='gold'){
        if(c.before!==gold)return false;
        gold=c.after;
      }
      if(c.field==='flags.crownsTaken'&&(!s.flags.crownsTaken||e.kind!=='world-change'))return false;
    }
  }
  return seen&&held===s.flags.bowlTaken&&gold===s.gold;
}

function retained(part,n,left,held){
  // The locative may trail the container. Keep it as a constraint on
  // the vessel's position even when the coins are described as sitting.
  const atRest=/^(?:leave|leaving|keep|keeping) /.test(part);
  if(atRest)part=part.replace(/ (?:sitting|resting) (?=(?:in|inside|within) )/,' ');
  part=part.replace(/ (in(?:side)? (?:the|that|this) [a-z -]+) right (here|there)$/,' $2 $1');
  const site=location.exec(part);
  if(site?.[1]&&held||/^(?:my|our)$/.test(site?.[2])&&!held)return false;
  if(site?.[2]==='its'&&n!==1||site?.[2]==='their'&&n<2||
     site?.[3]&&(site[3]==='it is')!==(n===1))return false;
  const relation=part.replace(location,'');
  const hold=leave.exec(relation),stay=still.exec(relation);
  if(!hold&&!stay)return false;
  const subject=plain(hold?.[1]||stay[1]||stay[2]||stay[4])
    .replace(/^(?:the )?very (last|final)\b/,'the $1')
    .replace(/^(the (?:rest|remainder)) of (?:them|these|those|the (?:coins|crowns))$/,'$1')
    .replace(/^the others$/,'the remaining coins');
  // An instruction to keep the entire load cannot describe a partial
  // remainder. A bare "both" likewise points to the unsplit group.
  if(/\b(?:everything|lot|both|all)\b|^(?:(?:those|these|the) )?(?:coins|crowns|ones)$/.test(subject))return false;
  const singular=stay?.[3]!==undefined?!!stay[3]:stay?.[5]?stay[5]!==' are':null;
  if(singular!==null&&singular!==(n===1)&&!(singular&&/^the (?:rest|remainder)$/.test(subject)))return false;
  return matchesPool(subject,n,left);
}

export function shareCandidates(s,raw){
  if(typeof raw!=='string'||!raw||raw.length>MAX_REQUEST||!/(?:purse|pouch|wallet|pocket|funds|cash|money|change)/i.test(raw))return;
  const text=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/[.!]+$/,'');
  if(!allocation.test(text)||!/\b(?:leav(?:e|ing)|keep(?:ing)?|stay\w*|sit\w*|remain\w*|rest\w*)\b/.test(text))return;
  // Visitor claims, attached cargo and modal orders have their own
  // complete readers. Do not detach a number from any of those orders.
  if(/\b(?:whoever|the next|(?:some|any)(?:one|body) else|(?:should|can|will|shall) (?:go|move|be))\b/.test(text)||
     explicitAccounting(s,raw))return;
  const parts=text.replace(/,? (?:please|thanks|thank you)(?=$|[.!;])/g,'')
    .replace(/,? and (?=(?:right |straight )?(?:into|to|in with) )/g,' ')
    .replace(leading,'$1 ').split(/(?:[,;:.!—–]+ *(?:and |but )?| (?:and|but|while) )/);
  const i=parts.findIndex(p=>allocation.test(p)&&head.test(p.replace(leading,'')));
  if(i<0)return;
  if(parts.length!==2||/[?"“”`]/.test(raw)||reservesFunds(raw)||!witnessed(s))return [];
  const credit=parts[i],reserve=parts[1-i],held=s.flags.bowlTaken;
  const source=leading.exec(credit)||trailing.exec(credit)||trailing.exec(credit.replace(destination,''));
  const directed=source?credit.replace(source[0],''):credit;
  const move=destination.exec(directed);
  if(!move||source&&!held&&/\b(?:my|our)\b/.test(source[1]))return [];
  const amount=plain(directed.slice(0,move.index));
  // Never bind an earlier "from there" to a vessel first named later.
  const focused=['valley.coins','valley.bowl','inventory.clay_bowl'].includes(recentMeaning(s).reference);
  const named=source&&!/ (?:there|it)$/.test(source[1]);
  const priorSite=i===1&&location.exec(reserve)?.[2];
  if(!focused&&!named&&(!priorSite||/^(?:its|their)$/.test(priorSite)))return [];
  const order=move[1]?amount+' from the bowl '+move[1]+' into my purse':'pocket '+amount+' from the bowl';
  const count=permittedWithdrawal(s,order);
  const left=remaining(s.flags);
  if(!count||count>=left||move[1]&&(move[1]==='goes')!==(count===1)||!retained(reserve,left-count,left,held))return [];
  return itemOptions(s,getSceneAffordances(s).entities,raw).filter(o=>o.count===count);
}
