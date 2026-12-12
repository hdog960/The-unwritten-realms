// A previous credit and a requested subtotal constrain a new order. Neither
// authorizes a transfer by itself. Carrying the vessel credits nothing.
import {MAX_REQUEST} from './campaign.js';
import {reservesFunds} from './action-contracts.js';
import {itemOptions} from './item-options.js';
import {containerOrder,permittedWithdrawal,priorTransfers} from './meaning-balance.js';
import {recentMeaning} from './meaning-memory.js';
import {remaining} from './region-rules.js';
import {getSceneAffordances} from './world-affordances.js';

const words='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const amount='(one|two|three|[123]|both|a pair|coin|crown)(?: (?:old )?(coins?|crowns?))?';
const purse='(?:my|our) (?:coin |money )?(?:purse|pouch|wallet|pockets?)';
const player="(?:i|we)(?:'ve| have)? (?:already |just |previously )?";
const received='(?:pocketed|took|taken|collected|picked up|grabbed|stashed)';
const prior=new RegExp('^'+player+received+' '+amount+'(?: earlier| already| before)?$');
const myShare='(?:(?:the|that|those|these) )?'+amount+' (?:that )?'+player+received+'(?: earlier| already| before)?';
const held=new RegExp('^'+myShare+' (?:stays?|remains?|can stay|will stay|is still|are still) (?:in '+purse+'|with (?:me|us))$');
const retain=new RegExp('^(?:keep|leave|keeping|leaving) '+myShare+' (?:in '+purse+'|with (?:me|us))$');
const subtotal=new RegExp("^(?:make (?:it|that)|that(?:'s| makes| will make)|bringing (?:it|that) to|bring (?:it|that|the total) (?:up )?to) "+
  '(?:exactly )?'+amount+' (?:altogether|in all|in total|all told|overall)$');
const balance=new RegExp('^(?:leaving (?:me|us) with|that leaves (?:me|us) with|bringing (?:me|us) (?:up )?to) '+
  '([1-9][0-9]{0,3}|'+words.join('|')+')(?: (?:loose |spendable )?(crowns?|coins?))? in '+purse+'$');
const reserve=new RegExp('^(?:leave|leaving|keep|keeping) (?:the )?(?:rest|remainder|(?:last |other |remaining )?'+amount+') '+
  '(?:inside|in place|untouched|alone|where (?:it is|they are)|(?:in|inside) (?:it|there|the (?:bowl|dish|vessel))|(behind|there|in the reeds|where (?:i|we) found (?:it|them)))$');
const vessel='(?:(?:little|small|old|cracked|clay|ceramic|earthenware) ){0,3}(?:bowl|dish|vessel|container|crock|cup|pot)';
const inclusion='(?:(?:the|that|this) )?'+vessel+' (?:and all|included)';
const attached=new RegExp(', (?='+inclusion+'\\b)','g');
const mentionsInclusion=new RegExp('\\b'+inclusion+'\\b');
const included=new RegExp(' '+inclusion+'$');
const inVessel=new RegExp('^(?:in|inside|within) (?:(?:the|that|this)|(its|their) own) '+vessel+'$');
const bank=/^(?:(?:right )?(?:here|there) )?(?:in|among|by|beside) the (?:reeds|rushes|bulrushes|cattails)$|^(?:right )?(?:here|there)$/;
const pool='((?:(?:the|those|these) )?(?:rest|remainder|last|other|final|'+
  '(?:other |remaining |last |final )?(?:one|two|three|[123]|both|coins?|crowns?)(?: (?:old )?(?:coins?|crowns?|ones?))?))';
const position=new RegExp('^'+pool+' (?:(?:can|will|should) )?(ride|sit|stay|remain|rest)s? (.+)$');
const save=new RegExp('^(?:save|saving|leave|leaving|keep|keeping) '+pool+' for later$');
const carry=/^(?:please )?(?:(?:i|we)(?:'ll| will)? |let me |let's )?(?:carefully |gently |now )?(?:take|pick up|scoop up|gather up|carry|bring|lift|hoist|grab|collect) /;
const toPurse=new RegExp(' (?:for|into|to) '+purse+'$');
const withContents=new RegExp('\\b'+vessel+' now with .+ (?:inside|within|in it|inside it)$');
const countedAfter=new RegExp("^(?:how much|how many(?: (?:coins|crowns))?) (?:is|are) (?:still )?(?:left |remaining )?(in there|inside|(?:in|inside) (?:the|this|that) "+vessel+") after (.+)$");
const earlierShare=new RegExp('^'+myShare+'$');
const statedAmount=new RegExp('^'+amount+'$');
const countInPlace=/^(?:count|tally|check) (?:it|them|the coins|the crowns) (?:in place|there|where (?:it|they) (?:is|are|sits?|lies?))$/;
const focused=s=>['valley.coins','valley.bowl','inventory.clay_bowl'].includes(recentMeaning(s).reference);

function quantity([,word,noun]){
  if(word==='coin'||word==='crown')return noun?NaN:1;
  const n=word==='both'||word==='a pair'?2:/^\d/.test(word)?Number(word):words.indexOf(word);
  return noun&&noun.endsWith('s')!==(n!==1)?NaN:n;
}

// A declaration about the rest constrains the pool at its destination.
// In particular, "both" describes the entire group there, never a subset.
export function matchesPool(subject,n,original){
  if(n<1||n===original&&/\b(?:other|rest|remainder)\b/.test(subject))return false;
  if(/^(?:the (?:rest|remainder|(?:whole )?lot)|everything|all of it)$/.test(subject))return true;
  if(/^(?:the )?(?:last|other|final)$/.test(subject))return n===1;
  const group=subject.replace(/^(?:those|these|the|all) /,'').replace(/^(?:other|remaining|last|final) /,'')
    .replace(/ one(s?)$/,' coin$1');
  if(/^(?:coins|crowns)$/.test(group))return n>1;
  const stated=statedAmount.exec(group);
  return !!stated&&quantity(stated)===n;
}

// After a debit the provenance of loose change cannot be established.
function intactCredit(s){
  let gold;
  for(const event of s.memory.events){
    if(gold===undefined&&!event.changes.some(c=>c.field==='flags.crownsTaken'))continue;
    for(const c of event.changes)if(c.field==='gold'){
      if(c.after<c.before||gold!==undefined&&gold!==c.before)return false;
      gold=c.after;
    }
  }
  return gold===s.gold;
}

const normalize=raw=>raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/[.!]+$/,'');
function clauses(text){
  return text.replace(/, (?=(?:(?:the|its) )?(?:contents|coins|crowns|change|money|cash) and all\b)/g,' ')
    .replace(/ (?:(?:the|its) )?(?:change|money|cash) and all\b/g,' contents and all')
    .replace(/, (?:please|thanks|thank you|just like that|as is)(?=$|[.!;])/g,'')
    .replace(attached,' ')
    .replace(/, (?=with )/g,' ')
    .replace(/ and (?=(?:into|to) (?:my|our) )/g,' ')
    .split(/(?:[,;.!—–]+ *(?:and |but )?| (?:and (?!all\b)|but ))/);
}

// Only a verified previous pickup supplies the subject of "after the
// one I took". A location pronoun also needs a current local referent.
function countRequest(text){
  if(!text.startsWith('how '))return;
  const parts=text.replace(/\?+$/,'').split(/[?!.;]+ */);
  const query=countedAfter.exec(parts[0]);
  if(!query||parts.length>2||parts.length===2&&!countInPlace.test(parts[1]))return;
  const credit=earlierShare.exec(query[2]);
  if(credit)return {count:quantity(credit),implicit:/^(?:in there|inside)$/.test(query[1])};
}
function cargoClaim(part){
  const still=position.exec(part);
  return mentionsInclusion.test(part)||carry.test(part)&&withContents.test(part)||save.test(part)||
    !!still&&(still[2]==='ride'||bank.test(still[3]));
}

// A named container can be the direct object of a pickup. A quantity
// describing its load is evidence about the world, never a withdrawal.
const pickup='(?:take|pick up|scoop up|gather up|bring|lift|hoist|grab|collect|pack|haul|carry|retrieve)';
const object='(?:(?:the|that|this) )?(?:(?:whole|entire|full) )?'+vessel;
// A permission to bring the vessel is actionable only with an explicit
// intact load. Reuse the quantity and provenance checks for an imperative.
const accompany=new RegExp('^('+object+') (?:can|will|is going to) (?:come|ride|travel) (?:along|with (?:me|us))(?: too| as well)?(?:,? )(with .+)$');
const carrying=new RegExp('\\b'+pickup+" (?:(?:his|her|your|their|our|my|[a-z]+'s) )?"+object+'(?=[ ,;.!?—–]|$)');
const contentsCue=/\b(?:coins?|crowns?|money|change|cash|contents|cargo|load|freight|inside|within|included|including|and all|remaining)\b/;
const attachedLoad=/\b(?:cargo|freight|including|included|and all|riding|aboard|in tow|as a unit)\b/;
function loadClaim(text){
  const action=carrying.exec(text);
  if(!action)return false;
  const tail=text.slice(action.index+action[0].length);
  // Unquantified surface inspections and ordinary carriage already
  // have their own planners. Here we require a count or a load marker.
  if(!/\b(?:one|two|three|four|five|six|seven|eight|nine|[0-9]+|both|single|last|final|cargo|freight|including|included|as a unit)\b/.test(tail))return false;
  return attachedLoad.test(tail)||/^(?:,? (?:this time|now|along|away|with me|with us))?[, ]+with /.test(tail)&&contentsCue.test(tail);
}
export function cargoConflict(s,text,o){
  if(!s?.flags?.reedsInspected||typeof text!=='string'||!o||
     !(o.count>0||/^pocket_/.test(o.id)||o.ops?.includes('take valley.coins')))return false;
  // A separately bound earlier withdrawal may precede a second pickup.
  // Its own clause must still name an independent transfer.
  const source=normalize(typeof o.clause==='string'&&o.clause?o.clause:text);
  return carrying.test(source)&&(contentsCue.test(source)||attachedLoad.test(source));
}

const liftWithLoad=new RegExp("^(?:please )?(?:(?:i|we)(?:'ll| will)? |let's |let me )?(?:carefully |gently |now )?"+
  pickup+' '+object+'(?: along| away| with (?:me|us))?(?: now| this time)?(?: (.+))?$');
const cargoEnd=/ (?:and all|included(?: as (?:cargo|freight|part of the load))?|as (?:cargo|freight|a unit)|in tow|aboard|(?:still )?(?:(?:riding|resting|sitting|nestled|tucked|rattling|jingling)(?: around)? )?(?:inside|within|in it|inside it))$/;
const creditNote=new RegExp('^'+amount+' (?:down|already (?:taken|pocketed)|pocketed|taken)$');
const remainderNote=new RegExp('^'+amount+' (?:remaining|left|still inside)$');
function loadSpan(s,parts,index,left,original){
  const lift=liftWithLoad.exec(parts[index]);
  if(!lift||containerOrder(s,'take the bowl')?.id!=='take_bowl')return;
  const phrase=lift[1]||parts[index+1];
  if(!phrase||!cargoEnd.test(phrase)&&!/^including /.test(phrase))return;
  const name=phrase.replace(/^(?:including|with) /,'').replace(cargoEnd,'')
    .replace(/^(?:that |this |its )/,'the ').replace(/^(?:the )?(?:a single|single|lone|only) /,'one ')
    .replace(/^(?:the )?(one|two|three|[123]) remaining /,'$1 ');
  if(!/^(?:(?:the|all|all its|all the) )?(?:contents|cash|change|money)$/.test(name)&&
     !matchesPool(name,left,original))return;
  return lift[1]?1:2;
}

// A failed accounting check must not leave a bare quantity or vessel for
// the general pickup matcher. Keep unrelated history and questions out.
const shareClaim=new RegExp('^(?:(?:keep|leave|keeping|leaving) )?'+myShare+' (?:stays?|remains?|can stay|will stay|is still|are still|in|with)\\b');
const moneyOrVessel=/\b(?:coins?|crowns?|money|change|cash|pockets?|purse|wallet|pouch|bowl|dish|crock|vessel|container|cup|pot|another|more)\b/i;
export function explicitAccounting(s,raw){
  if(!s?.flags?.reedsInspected||typeof raw!=='string'||!raw||raw.length>MAX_REQUEST)return false;
  const text=normalize(raw);
  if(countRequest(text))return true;
  if(accompany.test(text))return true;
  if(loadClaim(text)&&!containerOrder(s,raw))return true;
  if(raw.includes('?'))return false;
  if(!moneyOrVessel.test(raw))return false;
  const explicit=clauses(text).some(part=>cargoClaim(part)||shareClaim.test(part)||subtotal.test(part)||balance.test(part)||
    prior.test(part)||reserve.test(part)&&/ where (?:i|we) found /.test(part));
  return explicit&&!containerOrder(s,raw)?.balance;
}

export function carriedBalance(s,raw){
  if(!s?.flags?.reedsInspected||s.flags.ending||!Array.isArray(s.inventory)||!Array.isArray(s.memory?.events)||
     typeof raw!=='string'||!raw||raw.length>MAX_REQUEST||/["“”`]/.test(raw)||
     !Number.isInteger(s.gold)||s.gold<0||s.gold>9999||s.memory.nextId!==s.memory.events.length+1)return;
  const text=normalize(raw),query=countRequest(text);
  if(!query&&raw.includes('?'))return;
  const together=accompany.exec(text);
  const parts=together?['bring '+together[1]+' '+together[2]]:clauses(text);
  const loaded=!!together||loadClaim(text);
  const cargo=loaded||parts.some(cargoClaim);
  if(!cargo&&!query&&parts.length===1&&!/ and all$/.test(parts[0]))return;
  const taken=s.flags.crownsTaken===0?0:priorTransfers(s);
  if(taken===0){
    if(!cargo||s.memory.events.some(e=>e.changes.some(c=>c.field==='flags.crownsTaken')))return;
  }else if(!taken||!intactCredit(s))return;
  if(query){
    if(query.count!==taken||query.implicit&&!focused(s))return;
    return itemOptions(s,getSceneAffordances(s).entities,raw).find(o=>o.id==='bowl_contents');
  }
  const left=remaining(s.flags),original=left+taken;
  if(left<=0)return;
  const checks=[];
  let count;
  for(let i=0;i<parts.length;i++){
    const part=parts[i];
    if(loaded){
      if(together&&!loadSpan(s,parts,i,left,original))return;
      // A tally can name both the prior credit and what is left.
      // Neither number is a new order. Reject a stale or false tally.
      const credited=creditNote.exec(part),unmoved=remainderNote.exec(part);
      if(credited||unmoved){
        if(!focused(s)||count!==undefined||quantity(credited||unmoved)!==(credited?taken:left))return;
        continue;
      }
      const span=loadSpan(s,parts,i,left,original);
      if(span){
        if(count!==undefined)return;
        count=0;
        i+=span-1;
        continue;
      }
    }
    // The inclusion attaches to its own clause. A vessel named with a
    // stationary remainder must stay on the bank, even after a transfer.
    const group=part.replace(included,'');
    const still=position.exec(group);
    if(still){
      const [,subject,verb,place]=still;
      const inside=inVessel.exec(place);
      if(part===group&&/^(?:where they are|where it is)$/.test(place)&&s.flags.bowlTaken){
        checks.push(n=>n>0&&matchesPool(subject,left-n,original)&&(place==='where it is')===(left-n===1));
      }else if(inside&&part===group){
        checks.push(n=>matchesPool(subject,left-n,original)&&(verb!=='ride'||n===0)&&
          (!inside[1]||(inside[1]==='its')===(left-n===1)));
      }else if(verb!=='ride'&&bank.test(place)){
        checks.push(n=>n>0&&!s.flags.bowlTaken&&s.scene==='valley'&&matchesPool(subject,left-n,original));
      }else return;
      continue;
    }
    if(part!==group){
      if(count!==undefined||!carry.test(group)||!matchesPool(group.replace(carry,''),left,original)||
         !/\b(?:coins?|crowns?)\b/.test(group)&&!focused(s)||
         !containerOrder(s,'take the bowl'))return;
      count=0;
      continue;
    }
    const saved=save.exec(part);
    if(saved){
      checks.push(n=>n>0&&matchesPool(saved[1],left-n,original));
      continue;
    }
    const credit=prior.exec(part)||held.exec(part)||retain.exec(part);
    if(credit){
      if(quantity(credit)!==taken)return;
      continue;
    }
    const total=subtotal.exec(part),cash=balance.exec(part),keep=reserve.exec(part);
    if(total)checks.push(n=>n>0&&taken+n===quantity(total));
    else if(cash)checks.push(n=>s.gold+n===quantity(cash));
    else if(keep)checks.push(n=>left>n&&(!keep[3]||n>0&&!s.flags.bowlTaken)&&(!keep[1]||left-n===quantity(keep)));
    else{
      if(count!==undefined)return;
      // A named source and destination can make an onomatopoeic count
      // unambiguous. The ordinary withdrawal still checks live funds.
      if(s.flags.bowlTaken&&/^(?:one|a single|1) (?:little |small )?(?:clink|coin|crown) from (?:the |my |our )?(?:bowl|dish) (?:to|into) (?:my |our |the )?(?:purse|wallet|pouch)$/.test(part)){
        count=permittedWithdrawal(s,'pocket one crown');
        if(count!==1||reservesFunds(raw))return;
        continue;
      }
      const move=containerOrder(s,part.replace(/ now with /,' with '));
      if(move?.id==='take_bowl'&&!move.balance)count=0;
      else{
        if(!(cargo&&toPurse.test(part))&&!/^(?:please )?(?:(?:i|we)(?:'ll| will)? |let's )?(?:now |just |only |also |carefully )?(?:take|fish|pull|dig|scoop|pluck|pocket|pick|grab|put|extract|slip|collect|retrieve|move|transfer|stash|tuck|pop|remove|lift) /.test(part))return;
        // A separated particle ("pull one out") belongs to the verb.
        const order=part.replace(/\bboth of (?:the|those|these) (?=remaining (?:coins|crowns)\b)/,'both ')
          .replace(/\b(a single|one|1) (?:shiny|bright|gleaming|golden) one\b/,'$1')
          .replace(/\b(two|three|both|[23]) (?:shiny|bright|gleaming|golden) ones\b/,'$1')
          .replace(/\b(fish|pull|scoop|dig|pluck|take) (.+?) out(?= (?:for|into|in|to) |$)/,'$1 $2');
        count=permittedWithdrawal(s,order);
        if(!count||reservesFunds(raw))return;
      }
    }
  }
  if(count===undefined||!checks.every(check=>check(count)))return;
  const {entities}=getSceneAffordances(s);
  return itemOptions(s,entities,raw).find(o=>o.id===(count?'pocket_'+count:'take_bowl'));
}
