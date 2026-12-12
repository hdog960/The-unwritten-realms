// A previous credit and a requested subtotal constrain a new order. Neither
// authorizes a transfer by itself. Carrying the vessel credits nothing.
import {MAX_REQUEST} from './campaign.js';
import {reservesFunds} from './action-contracts.js';
import {itemOptions} from './item-options.js';
import {containerOrder,permittedWithdrawal,priorTransfers} from './meaning-balance.js';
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

function quantity([,word,noun]){
  if(word==='coin'||word==='crown')return noun?NaN:1;
  const n=word==='both'||word==='a pair'?2:/^\d/.test(word)?Number(word):words.indexOf(word);
  return noun&&noun.endsWith('s')!==(n!==1)?NaN:n;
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

function clauses(raw){
  const text=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/[.!]+$/,'');
  return text.replace(/, (?=(?:(?:the|its) )?(?:contents|coins|crowns|change|money|cash) and all\b)/g,' ')
    .replace(/ (?:(?:the|its) )?(?:change|money|cash) and all\b/g,' contents and all')
    .split(/(?:[,;.!—–]+ *(?:and |but )?| (?:and (?!all\b)|but ))/);
}

// A failed accounting check must not leave a bare quantity or vessel for
// the general pickup matcher. Keep unrelated history and questions out.
const shareClaim=new RegExp('^(?:(?:keep|leave|keeping|leaving) )?'+myShare+' (?:stays?|remains?|can stay|will stay|is still|are still|in|with)\\b');
const moneyOrVessel=/\b(?:coins?|crowns?|money|change|cash|pockets?|purse|wallet|pouch|bowl|dish|crock|vessel|container|another|more)\b/i;
export function explicitAccounting(s,raw){
  if(!s?.flags?.reedsInspected||typeof raw!=='string'||!raw||raw.length>MAX_REQUEST||raw.includes('?'))return false;
  if(!moneyOrVessel.test(raw))return false;
  const explicit=clauses(raw).some(part=>shareClaim.test(part)||subtotal.test(part)||balance.test(part)||
    prior.test(part)||reserve.test(part)&&/ where (?:i|we) found /.test(part));
  return explicit&&!containerOrder(s,raw)?.balance;
}

export function carriedBalance(s,raw){
  if(!s?.flags?.crownsTaken||s.flags.ending||!Array.isArray(s.inventory)||!Array.isArray(s.memory?.events)||
     typeof raw!=='string'||!raw||raw.length>MAX_REQUEST||/[?"“”`]/.test(raw)||
     !Number.isInteger(s.gold)||s.gold<0||s.gold>9999||s.memory.nextId!==s.memory.events.length+1)return;
  const parts=clauses(raw);
  if(parts.length===1&&!/ and all$/.test(parts[0]))return;
  const taken=priorTransfers(s);
  if(!taken||!intactCredit(s))return;
  const checks=[];
  let count;
  for(const part of parts){
    const credit=prior.exec(part)||held.exec(part)||retain.exec(part);
    if(credit){
      if(quantity(credit)!==taken)return;
      continue;
    }
    const total=subtotal.exec(part),cash=balance.exec(part),keep=reserve.exec(part);
    if(total)checks.push(n=>n>0&&taken+n===quantity(total));
    else if(cash)checks.push(n=>s.gold+n===quantity(cash));
    else if(keep)checks.push(n=>{
      const left=remaining(s.flags)-n;
      return left>0&&(!keep[3]||n>0&&!s.flags.bowlTaken)&&(!keep[1]||left===quantity(keep));
    });
    else{
      if(count!==undefined)return;
      const move=containerOrder(s,part);
      if(move?.id==='take_bowl'&&!move.balance)count=0;
      else{
        if(!/^(?:please )?(?:(?:i|we)(?:'ll| will)? |let's )?(?:now |just |only |also |carefully )?(?:take|fish|pull|dig|scoop|pluck|pocket|pick|grab|put|extract|slip|collect|retrieve|move|transfer|stash|tuck|pop|remove|lift) /.test(part))return;
        // A separated particle ("pull one out") belongs to the verb.
        const order=part.replace(/\bboth of (?:the|those|these) (?=remaining (?:coins|crowns)\b)/,'both ')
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
