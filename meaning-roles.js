// Resolve an ordered request one clause at a time. A flat ranking over the
// full turn can lose the first goal or use landmarks from the wrong scene.
import {applyAction,loadGame} from './game.js';
import {MAX_REQUEST} from './campaign.js';
import {remaining} from './region-rules.js';
import {covered} from './meaning-constraints.js';
import {learnedPickup} from './meaning-custody.js';
import {rankedIntents} from './meaning-retrieval.js';
import {departureOptions,meaningOptions,normalize} from './meaning-options.js';
import {itemOptions} from './item-options.js';
import {getSceneAffordances} from './world-affordances.js';

const separator=/[,;.!]? (?:and then|then|next|after that|afterwards|from there|on (?:my|our|the) way),? /;
const indirect=/[?"“”`]|\b(?:ignore|cancel|system|pretend|instead|rather|maybe|should|might|could|would|decide|tomorrow|later|before|unless|except|if|until|never|not|don't|won't|no|without|avoid|or|and|but|pay|sell|spend|give|swap|trade|drop|discard|leave|empty|save|keep back|speak|tell|said|claim|ask|attack|fight|damage|break|promise|swear)\b/;
const lead=/^(?:please |now |i |we |i'll |we'll |i will |we will |let's |let me |carefully |gently )*/;
const quantity=/^(?:pocket|collect|take|grab|pick up|stash) (?:just |exactly )?(a single(?: one)?|one|two|1|2|a pair) of (?:them|these|those)(?: (?:old )?(?:crowns|coins))?$/;
const contents=/ with (?:the )?(others|rest|remaining (?:coins|crowns)|other (?:one|two)|last (?:coin|crown))(?: still)?(?: (?:rattling|jingling|clinking)(?: around)?)? (?:inside|in it|inside it)$/;
const onward=/^(?:(?:(?:the|his|our|my) (?:cut|share|toll|fare|fee|due|debt)(?:'s| is| has been) (?:paid|settled|taken care of|covered)[.!] )?)(?:on |over |straight |right |go |walk |head |proceed )?(?:across|to the other side|over the bridge)(?: we go| now)?$/;
const methods={
  read:/^(?:read|decipher|make out|translate|find out what|see what|work out what|check what|figure out what) /,
  look:/^(?:inspect|study|check|examine|observe|look at|look over|take a look at) /,
  listen:/^(?:listen|lend an ear|keep an ear out) /,
  smell:/^(?:sniff|smell|inhale|take a whiff of) /,
  peek:/^(?:peek|glance|glimpse|take a peek) /,
  move:/^(?:go|head|walk|proceed|hike|climb|travel|move|follow|enter|return|uphill|downhill|up the|down the)\b/
};

function pocket(s,body){
  const match=quantity.exec(body);
  if(!match||s.scene!=='valley'||!s.flags.reedsInspected||s.flags.bowlTaken||
     !['valley.reeds','valley.bowl','valley.coins'].includes(s.flags.focusId))return;
  const n=/^(?:two|2|a pair)$/.test(match[1])?2:1;
  if(remaining(s.flags)<=n)return;
  return itemOptions(s,getSceneAffordances(s).entities,'').find(o=>o.count===n);
}

function pickup(s,clause,id){
  const cargo=contents.exec(clause);
  if(!cargo)return learnedPickup(s,clause,id);
  const n=remaining(s.flags);
  if(id!=='take_bowl'||!n||n===1&&/others|two/.test(cargo[1])||n!==1&&/last|one/.test(cargo[1]))return;
  return learnedPickup(s,clause.slice(0,cargo.index),id);
}

// A position change and a journey need separate instructions. The
// relative phrase after a landmark describes how the player knows it.
// Require a unique, open route. Names and left/right must agree.
const rise=/^(?:up (?:and )?out of (?:this|that|my|our|the) (?:crouch|squat|kneel|squatting position)|(?:back )?(?:up )?on (?:my|our) feet|stand (?:back )?up|rise to (?:my|our) feet)$/;
const heading=/^(?:off|head|set off|move|walk|go|make|stride|hurry|hasten) (?:towards?|to|for|into) (.+)$/;
const place=/^(?:(?:that|the|this|those|these) )?(?:(?:distant|ringing|tolling|chiming|misty|old|broken|wooden|ruined|smoky|dark|black|tall|high|sunken) ){0,3}(bells?|chimes?|mist|fog|bridge|keep|fortress|chapel|pines?|woods?|trees|forest|road|fork|crossroads|tower|camp|smoke|woodsmoke|valley)(?: (?:i|we) (heard|saw|noticed|spotted|smelled|smelt)(?: earlier| before)?)?(?: (?:over |off )?(?:on|to) (?:my|our|the) (left|right))?$/;
function departure(s,body){
  const goal=heading.exec(body)?.[1],name=goal&&place.exec(goal);
  if(!name||/^heard$/.test(name[2])&&!/^(?:bells?|chimes?)$/.test(name[1])||
     /^(?:smelled|smelt)$/.test(name[2])&&!/smoke$/.test(name[1]))return;
  const exits=departureOptions(s,name[1]);
  if(exits.length!==1||name[3]&&!exits[0].anchor.test(name[3]))return;
  return exits[0];
}

// Also used by the executor. Never reuse the speculative state or a model
// supplied amount. Counts and onward movement have independent proofs.
export function roleOptions(s,clause){
  const body=clause.replace(lead,'');
  if(rise.test(body)&&['crouched','prone'].includes(s.flags.posture))
    return meaningOptions(s,'stand up').filter(o=>o.id==='stand').map(o=>({...o,validatedRequest:true}));
  const move=departure(s,body);
  if(move)return [{...move,validatedRequest:true}];
  const transfer=pocket(s,body);
  if(transfer)return [{...transfer,validatedRequest:true}];
  if(onward.test(body)&&s.scene==='bridge'&&['paid','charmed'].includes(s.flags.ogre)&&
    (!body.includes('.')&&!body.includes('!')||s.flags.ogre==='paid'))
    return departureOptions(s,'the keep').filter(o=>o.id==='go_fortress').map(o=>({...o,validatedRequest:true}));
  return meaningOptions(s,clause);
}

function preview(s,clause){
  const menu=roleOptions(s,clause);
  const [best,other]=rankedIntents(s.scene,clause);
  if(!best)return;
  const body=clause.replace(lead,'');
  if(heading.test(body)&&place.test(heading.exec(body)[1])&&!departure(s,body))return;
  const choice=menu.find(o=>o.validatedRequest&&(o.count||o.id==='stand')||o.id===best.id);
  if(!choice||!choice.command||choice.ops.length!==1||choice.answer||choice.speech||choice.fare||
     choice.onDiscovery||choice.story||!covered(s,clause,[choice],menu))return;
  if(choice.id==='stand'){
    if(!choice.validatedRequest||!rise.test(body))return;
  }else if(choice.count){
    if(!choice.validatedRequest||!quantity.test(body))return;
  }else{
    if(best.score<0||best.evidence<15||best.score-other.score<12)return;
    if(choice.kind==='take'){
      if(!pickup(s,clause,choice.id))return;
    }else{
      if(!choice.anchor?.test(body)||!methods[choice.kind]?.test(body)&&!(choice.id==='go_fortress'&&onward.test(body))&&departure(s,body)?.id!==choice.id)return;
      if(choice.kind==='move'&&/\b(?:away|past|around|opposite|backward|nowhere|circle)\b/.test(body))return;
    }
  }
  const turn=applyAction(s,choice.command);
  if(!turn?.state||!verify(s,turn.state,choice,turn)||!turn.steps[0].succeeded)return;
  const {sensoryOnly,...option}=choice;
  return {state:turn.state,option:{...option,roleBound:true,clause}};
}

export function rolePair(s,raw){
  if(typeof raw!=='string'||raw.length>MAX_REQUEST)return;
  const text=normalize(raw).replace(/^first,? /,'').replace(/[.!]$/,'');
  const parts=text.split(separator);
  if(parts.length===1){
    const both=text.split(/,? and /);
    if(both.length!==2||!rise.test(both[0].replace(lead,''))||!departure(s,both[1].replace(lead,'')))return;
    parts.splice(0,1,...both);
  }
  if(parts.length!==2||parts.some(c=>!c||indirect.test(c)))return;
  const first=preview(loadGame(s),parts[0]);
  if(!first)return;
  const last=preview(first.state,parts[1]);
  if(!last||last.option.id===first.option.id||last.option.count)return;
  if(first.option.count&&(last.option.id!=='take_bowl'||!contents.test(parts[1])))return;
  if(first.option.kind==='move'&&last.option.kind==='move')return;
  if(/\bon (?:my|our|the) way\b/.test(text)&&last.option.kind!=='move')return;
  return {action:raw,report:null,options:[{...first.option,sequenceStart:true},last.option]};
}

// Check exactly the same effects during planning and execution.
export function verify(before,after,c,r){
  if(!r||r.freeform||r.planRejected||r.recordedClarification||r.pendingQuestions?.length||
     after.turn!==before.turn+1||after.hp!==before.hp)return false;
  const steps=r.steps||[];
  if(steps.length!==c.ops.length||steps.some((z,i)=>z.succeeded===false||z.capability+' '+(z.resolvedTarget||z.target)!==c.ops[i]))return false;
  if(c.kind==='move'?after.scene!==(c.ops[0].split('route.')[1]):after.scene!==before.scene)return false;
  if(c.kind==='show'&&steps[0].item!==c.item)return false;
  if(c.kind==='touch'&&(steps[0].item||steps[0].method!=='hand'))return false;
  if(c.kind==='probe'||c.kind==='skim'){
    if(steps[0].item!=='inventory.sturdy_branch'||steps[0].method!==(c.kind==='probe'?'sound':'dip'))return false;
  }
  if(after.gold!==before.gold+(c.count??0)||remaining(after.flags)!==remaining(before.flags)-(c.count??0))return false;
  if(before.flags.ogre!==after.flags.ogre||before.flags.ending!==after.flags.ending||before.flags.vaultOpen!==after.flags.vaultOpen)return false;
  if(!['take','talk','request'].includes(c.kind)&&JSON.stringify(before.inventory)!==JSON.stringify(after.inventory))return false;
  if(c.kind!=='light'&&!before.flags.towerSignal&&after.flags.towerSignal)return false;
  return true;
}
