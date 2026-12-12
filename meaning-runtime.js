import {authorizedNow} from './meaning-permission.js';
import {packContents} from './meaning-facts.js';
import {reservesFunds} from './action-contracts.js';
import {socialOptions} from './social-options.js';
import {itemOptions} from './item-options.js';
import {getSceneAffordances} from './world-affordances.js';
import {inventoryDefinition} from './inventory-catalog.js';
// An interpreter can suggest IDs only. Resolve each against the live scene,
// verify the authored operation and its effects, then rebuild one event using
// the player's words. No model text or canonical paraphrase enters the save.
import {observationDetail} from './sense-options.js';
import {BIBLE} from './world-bible.js';
import {applyAction,loadGame} from './game.js';
import {recordWorldEvent,materialSnapshot} from './world-memory.js';
import {departureOptions,meaningOptions,normalize,localPledge} from './meaning-options.js';
import {mayInterpret,planForTurn} from './meaning-task.js';
import {remaining} from './region-rules.js';

import {covered,perceptual} from './meaning-constraints.js';

function verify(before,after,c,r){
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

// Only called after the world accepts an actual story. React to a
// subject the speaker named. Never import dialogue as a witnessed fact,
// or echo arbitrary player text in the canonical result.
function reaction(raw){
  const characters=/\b(?:judge|king|queen|prince|princess|baron|knight|merchant|miser|giant|witch|wizard|dragon|crow|wolf|frog|fox|deer|stag|hare|rabbit|mouse|raven|magpie|bard|singer|ferryman|bear|badger|goat|donkey|troll|fisherman|baker|beggar|thief|monk|jester|farmer|shepherd|dog|cat|duck|snake|horse|rat|spider|owl|sailor|tax collector)\b/gi;
  const cast=[...new Set((raw.match(characters)||[]).map(c=>c.toUpperCase()))];
  let line='“YOU CAN TELL THAT ONE AGAIN ON THE WAY BACK.”';
  if(cast.length>1)line='“THE '+cast[0]+' AND THE '+cast[1]+'!” He tries to tell the best bit back to you and breaks down halfway through.';
  else if(cast.length)line='“THE '+cast[0]+'!” He wipes his eyes. “I’M TELLING THAT ONE AT SUPPER.”';
  else if(/\b(?:gold|treasure|fortune|pennies|penny|riches|wealth|profit)\b/i.test(raw))
    line='“MONEY’S FUNNIER WHEN IT’S SOMEBODY ELSE’S.”';
  return 'Gorren leans closer. At the end he laughs so hard the bridge trembles. '+line+' “THAT’S WORTH THE CROSSING.” He steps aside and leaves your purse alone.';
}

export function resolveMeaning(s,raw,acts){
  if(!Array.isArray(acts)||!acts.length||acts.length>3||new Set(acts).size!==acts.length)return null;
  const direct=applyAction(s,raw);
  if(!mayInterpret(s,raw,direct))return null;
  const {options:catalog,action,report}=planForTurn(s,raw);
  const choices=acts.map(id=>catalog.find(c=>c.id===id));
  if(choices.some(c=>!c)||!authorizedNow(s,normalize(raw),choices)||!covered(s,normalize(action),choices,catalog))return null;
  const {fare,story,cross,wait}=choices[0];
  if((fare||story)&&choices.length!==1)return null;
  // Nothing below writes to the caller's state. A refusal or a target
  // invalidated by an earlier step discards the entire preview.
  let state=loadGame(s),source='PC semantic interpretation';
  const steps=[],trail=[],lines=[];
  for(const choice of choices){
    const local=choice.speech?[]:choice.destination?departureOptions(state,choice.destination):meaningOptions(state,choice.clause||action);
    const available=choice.speech?localPledge(state,choice.pledgeClause||action):local.find(c=>c.id===(choice.localId||choice.id));
    if(choice.clause&&(!available||!covered(state,normalize(choice.clause),[available],local)))return null;
    if(!available||available.command!==choice.command||available.kind!==choice.kind)return null;
    if(available.kind==='fare'||available.story)continue;
    if(available.answer){
      lines.push(available.answer);
      continue;
    }
    const turn=applyAction(state,available.command);
    if(!turn?.state||!verify(state,turn.state,available,turn))return null;
    if(choices.length===1&&['sensory observation','regional rule','field observation','sight line'].includes(turn.event?.interpretationSource))
      source=turn.event.interpretationSource;
    // When a person answers about a pending errand, dialogue alone
    // may give no sign that the requested display actually happened.
    if(available.kind==='show'){
      const item=state.inventory.find(name=>'inventory.'+inventoryDefinition(name)?.id===available.item);
      if(!item)return null;
      const witness=turn.steps[0].target==='camp.mara'?'Mara':'Gorren';
      if(!turn.outcome.toLowerCase().includes(available.id.slice(5))||/^Mara points to the tower/.test(turn.outcome))
        lines.push('You hold up your '+item.toLowerCase()+' for '+witness+' to see.');
    }
    const detail=observationDetail(state,turn.state,available);
    const account=available.onDiscovery?turn.outcome.replace(/ You leave the money where it lies\.$/,''):turn.outcome;
    lines.push(detail?account+' '+detail:account);
    steps.push(...turn.steps.map(z=>({...z,source:raw})));
    trail.push(...(turn.event?.referenceTrail??[]));
    state=turn.state;
  }
  // A greeting may change the other person's willingness to help.
  // Look up the request only after the introduction, on the preview.
  if(choices[0].askAfterMeeting){
    if(!state.flags.campMet||!state.flags.hunterMap||choices.length!==1)return null;
    const gift=socialOptions(state,getSceneAffordances(state).entities,'Ask Mara for rope')
      .find(o=>o.id==='request_rope'||o.id==='rope_limit');
    if(!gift)return null;
    if(gift.answer)lines.push(gift.answer);
    else{
      const result=applyAction(state,gift.command);
      if(!verify(state,result.state,gift,result)||!result.state.flags.ropeGiven)return null;
      steps.push(...result.steps.map(z=>({...z,source:raw})));
      trail.push(...(result.event?.referenceTrail??[]));
      lines.push(result.outcome);
      state=result.state;
    }
  }
  const requested=choices[0].onDiscovery;
  if(requested){
    // Sample the follow-up capability from the new state only. Never tell
    // the model whether the search will succeed or how much could be there.
    const coin=itemOptions(state,getSceneAffordances(state).entities,'').find(o=>o.count===requested);
    if(!coin){
      lines.push('You cannot collect that many here. You leave the find as it is.');
    }else{
      const collected=applyAction(state,coin.command);
      if(!verify(state,collected.state,coin,collected))return null;
      lines.push(collected.outcome);
      steps.push(...collected.steps.map(z=>({...z,source:raw})));
      trail.push(...(collected.event?.referenceTrail??[]));
      state=collected.state;
    }
  }
  if(story){
    // The story buys permission only. A separate player instruction
    // may use it once the game actually records acceptance.
    const result=applyAction(state,'Tell Gorren a good story');
    if(result.freeform||result.state.flags.ogre!=='charmed'||result.state.gold!==s.gold||
       result.state.scene!==s.scene||result.state.hp!==s.hp||result.state.inventory.join()!==s.inventory.join())return null;
    lines.push(reaction(raw));
    steps.push({capability:'tell_story',target:'bridge.ogre',source:raw,succeeded:true});
    state=result.state;
    if(cross){
      const move=applyAction(state,'Go to the keep');
      if(!verify(state,move.state,{kind:'move',ops:['move route.fortress']},move))return null;
      steps.push({...move.steps[0],source:raw});
      lines.push(move.outcome);
      state=move.state;
    }
  }
  if(fare){
    const commands=['Pay the ogre three crowns',...(cross?['Go to the keep']:wait?['Wait and watch']:[])];
    for(const command of commands){
      const payment=command===commands[0],crossing=!payment&&cross;
      const r=applyAction(state,command),step=r.steps?.[0];
      if(r.freeform||r.recordedClarification||r.steps?.length!==1||!step.succeeded||
        r.state.scene!==(crossing?'fortress':s.scene)||r.state.hp!==s.hp||r.state.flags.ogre!=='paid'||
        r.state.gold!==s.gold-BIBLE.rules.toll||r.state.inventory.join()!==s.inventory.join()||
        (payment?step.capability!=='pay'||step.target!=='bridge.ogre':crossing?step.capability!=='move'||step.target!=='route.fortress':step.capability!=='wait'))return null;
      steps.push({...step,source:raw});
      lines.push(r.outcome);
      state=r.state;
    }
  }
  const extra=choices[0].afterPay;
  if(extra){
    const r=applyAction(state,extra.command);
    if(!verify(state,r.state,extra,r))return null;
    steps.push(...r.steps.map(z=>({...z,source:raw})));
    trail.push(...(r.event?.referenceTrail??[]));
    lines.push(r.outcome);
    state=r.state;
  }
  if(report){
    if(report.pack){
      const contents=packContents(state);
      if(!contents)return null;
      lines.push(contents);
    }
    if(report.balance)lines.push('You have '+state.gold+' spendable '+(state.gold===1?'crown':'crowns')+' in your purse.');
  }
  if(reservesFunds(raw)&&(state.gold!==s.gold||state.flags.crownsTaken!==s.flags.crownsTaken))return null;
  const outcome=lines.join('\n\n');
  if(!outcome||outcome.length>4096)return null;
  const origin=loadGame(s);
  state.memory=origin.memory;state.turn=s.turn+1;
  const targetIds=steps.flatMap(z=>[z.resolvedTarget||z.target,...(z.item?[z.item]:[])]);
  const intent={kind:steps.length?'region':'question',question:!steps.length,targetIds,normalized:normalize(raw)};
  if(choices[0].kind==='promise')Object.assign(intent,{kind:'promise',question:false,audience:choices[0].audience});
  const resolvedAction=fare||story||requested||choices[0].askAfterMeeting?steps.map(z=>z.capability+' '+(z.resolvedTarget||z.target)).join('; '):choices.flatMap(c=>{
    const method={probe:'sound',skim:'dip',touch:'hand'}[c.kind];
    if(method)return [c.ops[0]+' ['+method+']'];
    return c.ops.length?c.ops:[(c.kind==='promise'?'pledge ':'ask ')+c.id];
  }).join('; ');
  const pledge=choices.find(c=>c.speech);
  const event=recordWorldEvent(state,materialSnapshot(s),intent,raw,outcome,
    {resolvedAction,referenceTrail:trail,steps,...(pledge?{speech:[pledge.speech]}:{}),interpretationSource:source,observed:choices.some(c=>perceptual.has(c.kind)||['touch','probe','skim','show'].includes(c.kind))});
  state.history=[...origin.history,{role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome}].slice(-60);
  if(!loadGame(state))return null;
  return {state,action:raw,previousScene:s.scene,outcome,steps,executedSteps:steps.length,intent,freeform:false,
    event,resolvedAction,semanticChoices:[...acts]};
}
