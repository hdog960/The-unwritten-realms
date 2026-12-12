// A proposed count can identify the question, never the answer. Keep its
// source separate so the next instruction cannot supply or change a balance.
import {MAX_REQUEST} from './campaign.js';
import {crowns,remaining} from './region-rules.js';
import {BIBLE} from './world-bible.js';

const opening=/^(?:well|so|hang on|wait|okay|quick check|just checking|by my count|if i counted right)[,: ]+/;
const tag=/(?:,? | ?[—–] ?)(?:yes|yeah|right|correct|eh|(?:is that|am i) (?:right|correct)|(?:have|did) i (?:get|got|count) (?:it|that) right|(?:assuming|if) (?:i|we) (?:counted|reckoned|remember|count) (?:that |it )?(?:right|correctly)|by my (?:count|reckoning))$/;
const holding=/^(?:(?:i|we)(?:'ve| have) (?:still )?got|(?:do )?(?:i|we) (?:still |now )?(?:have|carry|hold|got)|have (?:i|we) (?:still )?got|(?:am i|i'm|are we|we're) (?:still )?(?:carrying|holding|down to|left with)|(?:my|our) (?:current )?balance(?: is|'s)|is (?:my|our) balance|that leaves (?:me|us)|there(?:'s| are| is)|(?:are|is) there) /;
const purse='(?:my|our|the) (?:coin |money )?(?:purse|pouch|wallet|pockets?)';
const bowl='(?:the|this|that|my|our) (?:(?:cracked|clay|little|old|ceramic) ){0,3}(?:bowl|dish|vessel|pot|container|crock|cup)';
const container='(?:'+purse+'|'+bowl+')';
const before=new RegExp('^(?:'+container+' (?:still )?(?:holds|contains|has)|(?:in|inside) '+container+') ');
const after=new RegExp(' (?:still )?(?:(?:in|inside|within) '+container+'|(?:on|with) (?:me|us)|loose|spendable)$');
const vessel=new RegExp('\\b'+bowl+'\\b');
const anchor=/\b(?:purse|pouch|wallet|pockets?|balance|coins?|crowns?|spendable|loose|left|remain(?:s|ing)?|leaves|on me|with me|on us|with us)\b/i;

// Match a complete quantity, including estimates and a relative share.
// It need not equal the number of coins available, or even be affordable.
const units='(?:one|two|three|four|five|six|seven|eight|nine)';
const number='(?:[0-9]+|zero|'+units+'|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|'+
  '(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[ -]'+units+')?|half a dozen|a (?:single|dozen|pair|couple|few|hundred|thousand))';
const quantity=new RegExp('^(?:about |around |only |just |exactly |at least |at most |more than |less than |fewer than |over |under |the other )?'+
  '(?:'+number+'(?: (?:(?:short|shy) of|(?:more|less|fewer) than) '+number+'| more| extra| or so)?|both|the rest|the remainder|another|a (?:coin|crown))'+
  '(?: (?:of )?(?:old |loose |spendable )?(?:coins?|crowns?))?$');
const remainder=/ (?:left(?: over)?|remaining|remains?)$/;

function account(part){
  const text=part.replace(/ (?:right now|now|today)$/,'').replace(holding,'').replace(/^(?:still |now )/,'').replace(remainder,'');
  const place=before.exec(text)||after.exec(text);
  const amount=(place?text.replace(place[0],''):text).replace(remainder,'');
  if(!quantity.test(amount))return null;
  if(place)return vessel.test(place[0])?'bowl':'purse';
  return anchor.test(part)?'purse':null;
}

const incidental=/^(?:and|then|so|right then|all right then|okay then|now|while (?:i['’]m|we['’]re|i am|we are) here),?\s+/i;
const deferred=/\b(?:not|never|no|\w+n't|cannot|without|avoid|instead|rather|if|unless|until|later|tomorrow|someday|eventually|perhaps|maybe|might|could|would|should|before|when|once|plan|planning|imagine|pretend|say|said|told|tell|ask|quote|ignore|pay|spend|give|drop|pocket|transfer|pour|trade|sell|buy)\b/;
const normalized=raw=>raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim();

export function initialCheck(s,raw){
  if(!s?.flags||!Number.isInteger(s.gold)||s.gold<0||s.gold>9999||!Array.isArray(s.inventory)||
     typeof raw!=='string'||raw.length>MAX_REQUEST||/["“”‘\x60]|(?:^|\W)['’]|['’](?:\W|$)/.test(raw))return null;
  const end=raw.indexOf('?');
  if(end<1||raw.lastIndexOf('?')!==end)return null;
  const clause=raw.slice(0,end+1).trim();
  const words=normalized(clause.slice(0,-1));
  const question=words.replace(opening,'').replace(tag,'').replace(/ (?:right now|now|today)$/,'');
  const accounts=question.split(/,? (?:and|plus|&) |, |(?<!left) with (?!me\b|us\b)/).map(account);
  if(accounts.includes(null)||!accounts.includes('purse')||new Set(accounts).size!==accounts.length)return null;

  // A price alone does not establish ownership. A bare remainder needs
  // counting language or context from a payment, even if the guess fits.
  if(!/\b(?:purse|pouch|wallet|pockets?|balance|loose|spendable)\b/.test(question)){
    if(!holding.test(question)&&!remainder.test(question)&&!after.test(question))return null;
    if(!/\b(?:coins?|crowns?|count|counted|reckoned|reckoning)\b/.test(words)&&s.flags.ogre!=='paid')return null;
  }

  const f=s.flags,held=s.inventory.includes(BIBLE.equipment['inventory.clay_bowl'].name);
  const separate=accounts.includes('bowl')||held||f.bowlTaken;
  if(separate&&(!f.reedsInspected||held!==f.bowlTaken||!Number.isInteger(f.crownsTaken)||
     f.crownsTaken<0||f.crownsTaken>BIBLE.rules.reedCrowns))return null;
  let rest=raw.slice(end+1).trim();
  if(rest){
    while(incidental.test(rest))rest=rest.replace(incidental,'');
    if(!rest||deferred.test(normalized(rest)))return null;
  }
  let answer='You have '+s.gold+' spendable '+(s.gold===1?'crown':'crowns')+' in your purse.';
  if(separate){
    const n=remaining(f);
    answer+=(held?' The bowl you carry':' The bowl in the reeds')+(n?' still holds '+crowns(n)+'.':' is empty.');
  }
  const label='Check my current spendable balance'+(separate?' and the separate count in the bowl.':'.');
  return {option:{id:'confirm_balance',kind:'query',ops:[],answer,label,anchor,clause},rest};
}
