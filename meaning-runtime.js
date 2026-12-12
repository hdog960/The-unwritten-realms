import {displayFocus} from './social-options.js';
import {itemOptions} from './item-options.js';
import {getSceneAffordances} from './world-affordances.js';
import {inventoryDefinition} from './inventory-catalog.js';
import {observingArrival} from './meaning-perception.js';
import {exploring,cargo,limitedSense,watchFromCover,activeText,takeCover,transport,standOrder,travelOrder,lookAround,followupOrder} from './meaning-language.js';
// An interpreter can suggest IDs only. Resolve each against the live scene,
// verify the authored operation and its effects, then rebuild one event using
// the player's words. No model text or canonical paraphrase enters the save.
import {observationDetail} from './sense-options.js';
import {BIBLE} from './world-bible.js';
import {applyAction,loadGame} from './game.js';
import {recordWorldEvent,materialSnapshot} from './world-memory.js';
import {meaningPlan,meaningOptions,normalize,addressedDialogue,affirmations,glimpse,hearing,contingent,inTransit,localPledge} from './meaning-options.js';
import {mayInterpret} from './meaning-task.js';
import {remaining} from './region-rules.js';

const explicitSense=/\b(?:listen\w*|hear\w*|ears?|audible)\b/;
const vision=/\b(?:see|watch|sight|eyes?|peek|peer|glance|look|check|spot|identify|turn|spin|view|scan|find|make out|examine|inspect|read|study|trace|gaze)\b/;
const motion=/\b(?:walk|follow(?:ing)?|travel|head (?:to|for|towards?|down(?:hill)?|up(?:hill)?|back|into|out|over|off)|hike|set off|go (?:to|toward|back|up|down)|set out|make my way|approach|enter|return to|cross the)\b/;
const actualTake=/\b(?:pick (?:it |them )?up|pocket|collect|grab|stow|retrieve|take (?:the|one|two|three|all|those|these|it|them|just|only|both))\b/;
const questionLead=/^(?:what|which|where|how|why|if|is|are|could|would|should|did|do|does|has|have|can|will|may)\b/;
const smell=/\b(?:smell\w*|sniff\w*|scent\w*|aroma|whiff|nose|inhale|nostrils?)\b/;
const limitSight=/\b(?:eyes (?:closed|shut)|without (?:turning|looking|seeing)|(?:not|don't|never|won't) (?:turn|look)|only (?:listen|hear)|by ear alone)\b/;
const scopeDeny=/^(?:please )?(?:i |we )?(?:don't|do not|never|won't|will not|cannot|can't|avoid|refuse to|no |not |imagine |suppose |maybe |if )/;
const poseCues={
  crouch:/\b(?:crouch\w*|kneel\w*|one knee|haunches|squat\w*|hunker\w*|duck down|lower myself|get (?:down |very )?low)\b/,
  hide:/\b(?:hide|take cover|conceal myself|slip behind|duck behind)\b/,
  stand:/\b(?:stand (?:up|back up|upright)|to my feet|back on my feet|rise to|straighten up)\b/,
  ready:/\b(?:raise my guard|brace myself|guard up|defensive stance|ready myself)\b/,
  lie_down:/\b(?:lie flat|lie down|go prone|on my belly|flat on)\b/
};
const costs=new Set(['take','talk','request','light','show','touch','probe','skim','search','move']);
const perceptual=new Set(['listen','smell','peek','look','read','search','wait']);

function covered(s,text,choices,catalog){
  if(catalog[0]?.sensoryOnly)return choices.length===1&&choices[0].sensoryOnly;
  if(observingArrival(s,text)||watchFromCover(s,text))return choices.length===1&&choices[0].id==='wait_watch';
  if(catalog[0]?.onDiscovery||catalog[0]?.additional)return choices.length===1&&choices[0]===catalog[0];
  if(catalog[0]?.kind==='fare')return choices.length===1&&choices[0]===catalog[0];
  if(catalog.some(o=>o.speech))return choices.length===catalog.length&&choices.every((o,i)=>o===catalog[i]);
  text=activeText(text);
  const positive=affirmations(text).join(' ');
  const has=kind=>choices.some(x=>x.kind===kind);
  const physical=choices.filter(x=>x.kind!=='query');
  if(!physical.length)return choices.every(x=>x.answer);
  if(choices.length===1&&(choices[0].cross||choices[0].story||addressedDialogue(s,text)?.includes(choices[0].id)))return true;
  // Do not silently drop an independent command in a two-part request.
  if(standOrder.test(positive)&&catalog.some(o=>o.id==='stand')&&!choices.some(o=>o.id==='stand'))return false;
  if(transport.test(positive)&&catalog.some(o=>o.kind==='take')&&catalog.some(o=>o.kind==='move')&&
     (!has('take')||!has('move')))return false;
  if(travelOrder(text)&&catalog.some(o=>o.kind==='move')&&!has('move'))return false;
  const ordered=/\b(?:and|then|next|afterwards|followed by|also|first)\b|[.!?;] /.test(text);
  if(ordered&&catalog.some(o=>o.kind==='light')&&catalog.some(o=>o.kind==='read')&&
     /\b(?:read|decode|decipher|translate|understand|make sense|interpret|study|learn|means?|says?|say)\b/.test(positive)&&
     (!has('read')||!has('light')))return false;
  if(ordered&&catalog.some(o=>o.kind==='talk')&&catalog.some(o=>o.kind==='smell')&&
     smell.test(positive)&&(!has('smell')||!has('talk')))return false;
  const renewed=!!limitedSense(text)||!!followupOrder(text)||/(?:[.!,;] | but )(?:(?:i'm|i am|we are) )?(?:all ears|ears? only|eyes? only|(?:my )?ears? (?:open|pricked)|[a-z]+ by ear)\b/.test(text)||/(?:[.!,;] | but )(?:(?:i|we) )?(?:just |only )?(?:look|listen|peek|watch|hear|study|observe|inspect|examine|glance|sniff|smell|check|read)\b/.test(text);
  const immediatePose=physical.every(c=>c.kind==='pose'&&c.anchor.test(positive.split(/\bif\b/)[0]))&&!/^if\b/.test(text);
  if(!positive||scopeDeny.test(text)&&!(renewed&&physical.every(c=>perceptual.has(c.kind)))||contingent(text)&&!immediatePose&&!(has('request')&&/\bask\b.*\bif\b/.test(text)))return false;
  if(/\b(?:show|give|hand|throw|bring|offer|pass|toss) (?:it|the |my |him|her|them|these|those)/.test(positive.replace(/\b(?:a|my|one|the|bare|open) hand\b/g,'palm'))&&
     !has('show')&&!has('request')&&!has('take')&&!/\b(?:(?:closer?|careful|quick|good|proper|thorough|detailed|long) (?:look|inspection|examination)|look at|once.over)\b/.test(positive))return false;
  if(has('move')&&/\b(?:and|then|next|while|also) (?:i |we )?(?:talk|call(?! (?:a )?(?:halt|stop))|take|pay|ask|greet|shout|tell|inspect|check|read|study|show|examine|search|pick|give|say|look|watch|listen|speak|use)\b/.test(text))return false;
  if(has('move')&&/\b(?:walk|enter|climb|travel|go|head|follow)\b.*\b(?:and|then|next) (?:i |we )?(?:walk|enter|climb|travel|go|head|follow)\b/.test(positive))return false;
  if(has('move')&&!has('take')&&(cargo(text.split(/\b(?:then|and|before)\b/)[0])&&/\b(?:then|and|before)\b/.test(text)||
    inTransit.test(text)&&cargo(positive)))return false;
  if(has('move')&&choices.at(-1).kind!=='move')return false;
  const costly=choices.filter(x=>costs.has(x.kind));
  // A final move may follow a separately requested local inspection
  // or pickup. A new scene cannot supply extra actions in this snapshot.
  if(has('move')&&choices.slice(0,-1).some(x=>!['pose','take','look','peek','read','listen','smell'].includes(x.kind)))return false;
  if(costly.length>1){
    if(costly.length!==2||costly[0].kind!=='take'||costly[1].kind!=='move')return false;
    const split=positive.search(inTransit.test(positive)?inTransit:exploring(text)?/\b(?:let's|let us|off to|time to)\b/:motion);
    if(!transport.test(positive)&&(split<0||!/\b(?:take|bring|pick|grab|carry|pack|pocket|stow|sling|snag|collect|lift|retrieve)\b/.test(positive.slice(0,split))))return false;
  }
  if(has('pose')&&choices[0].kind!=='pose')return false;
  const stances=choices.filter(x=>x.kind==='pose');
  if(stances.length>1&&(stances.length!==2||stances.filter(x=>['ready','relax'].includes(x.id)).length!==1||
      choices[1].kind!=='pose'))return false;
  if(catalog.some(o=>o.id==='glance_reeds')&&catalog.some(o=>o.id==='hear_water')&&
    /\b(?:peek|glance|glimpse)\b/.test(positive)&&hearing.test(positive)&&(!has('peek')||!has('listen')))return false;
  if(choices.length>1&&has('listen')&&(has('look')||has('peek'))&&!vision.test(positive))return false;
  if(choices.length>1&&!/\b(?:and|then|while|also|plus|with|as i|to|for|so|once)\b|[.?!,;]\s/.test(text))return false;
  // Explicit posture, hearing and visible searches remain independent
  // requirements even when the utterance describes a single purpose.
  for(const [id,cue] of Object.entries(poseCues)){
    if(cue.test(positive)&&!(id==='crouch'&&s.flags.posture==='crouched')&&!(id==='hide'&&s.flags.coverId)&&
       !(id==='stand'&&s.flags.posture==='standing')&&!(id==='lie_down'&&s.flags.posture==='prone')&&!choices.some(x=>x.id===id)&&!(id==='crouch'&&choices.some(x=>x.id==='hide'))&&
       !(id==='ready'&&s.flags.combatReady)&&!questionLead.test(text))return false;
  }
  if(positive.match(/\b(?:listen|strain my ears|cup my ear|cock an ear)\b/)&&!has('listen'))return false;
  if(smell.test(has('show')?displayFocus(positive):positive)&&!has('smell')&&!has('move')&&!has('query'))return false;
  if(!questionLead.test(text)&&actualTake.test(positive)&&
     !/\b(?:take (?:the |a |one |another )?(?:time|moment|path|road|left|right|trail|fork|look|peek|glance|sniff|step|closer)|take (?:it|them) in|pocket (?:is|has)|keep .* pocket)\b/.test(positive)&&
     !has('take')&&!has('request')&&!has('move'))return false;
  if(choices.some(x=>['take','request','light','move','probe','skim','search','talk'].includes(x.kind))&&
     /\b(?:unless|might|would i|would happen|just asking|later|not yet)\b/.test(text.replace(/^[^.;!?]*\bfirst, [a-z' -]+ later[.!;] /,''))&&
     !(has('request')&&/\bask\b.*\bif\b/.test(text)))return false;
  if(choices.some(x=>x.kind==='take')&&/\b(?:how many|count|look at|examine|inspect|study)\b/.test(positive)&&
     !choices.some(x=>x.kind==='query'||x.kind==='look'||x.ops.length===2))return false;
  if(choices.some(o=>o.kind==='show')&&choices.length>1&&
    !/\b(?:then|after|also|while)\b/.test(positive))return false;
  if(!has('move')&&catalog.some(o=>o.kind==='move')&&inTransit.test(positive)&&!questionLead.test(text))return false;
  if(!has('move')&&motion.test(positive.replace(/\b(?:(?:my|our|your|his|her|their) head|head (?:held|kept)) (?:down|up|back|low)\b/g,'').replace(/\b(?:step|walk|go|move) (?:right )?(?:over |up )?to (?:her|him|mara|gorren|the (?:woman|hunter|cook|artist|man|ogre))\b/g,''))&&!questionLead.test(text)&&
     !/\b(?:my eyes|with my gaze|listening|visually|follow (?:the )?(?:current|flow|line|water))\b/.test(positive))return false;
  if((has('look')||has('peek')||has('wait')||has('read'))&&limitSight.test(text))return false;
  if(choices.some(o=>o.id==='look_back'||o.id==='wait_watch')&&
     explicitSense.test(positive)&&!vision.test(positive))return false;
  if(choices.some(o=>o.id==='look_back')&&s.scene==='crossroads'&&
     !lookAround.test(positive)&&!/(?:behind me|glimpse)/.test(positive))return false;
  if(has('search')&&glimpse.test(positive)&&!/(?:part|spread|separate|push)/.test(positive))return false;
  if(has('listen')&&!hearing.test(positive)&&!/(?:silent|quiet|tune|strain|underneath|gulp|roar|gurgle)/.test(positive))return false;
  if(has('pose')&&physical.length===1&&catalog.some(o=>o.id==='look_back')&&lookAround.test(positive)&&
     /\b(?:then|while|after|and|first|also|before)\b/.test(positive)&&!limitSight.test(text))return false;
  if(has('pose')&&physical.length===1&&/\b(?:and|then|while|to) (?:i )?(?:look|listen|examine|read|inspect|peek|search|see|watch|study|glance)\b/.test(positive))return false;
  if(has('pose')&&physical.length===1&&!takeCover(positive)&&!choices.some(c=>poseCues[c.id]?.test(positive))&&
     /\b(?:head|ear|eyes?|hand|finger|look|peer|reach|see|listen|read|knees? deep|up the|down the)\b/.test(positive))return false;
  return true;
}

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

export function resolveMeaning(s,raw,acts){
  if(!Array.isArray(acts)||!acts.length||acts.length>3||new Set(acts).size!==acts.length)return null;
  const direct=applyAction(s,raw);
  if(!mayInterpret(s,raw,direct))return null;
  const {options:catalog,action,report}=meaningPlan(s,raw);
  const choices=acts.map(id=>catalog.find(c=>c.id===id));
  if(choices.some(c=>!c)||!covered(s,normalize(action),choices,catalog))return null;
  const {fare,story,cross,wait}=choices[0];
  if((fare||story)&&choices.length!==1)return null;
  // Nothing below writes to the caller's state. A refusal or a target
  // invalidated by an earlier step discards the entire preview.
  let state=loadGame(s),source='PC semantic interpretation';
  const steps=[],trail=[],lines=[];
  for(const choice of choices){
    const available=choice.speech?localPledge(state,action):meaningOptions(state,action).find(c=>c.id===choice.id);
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
    const detail=observationDetail(state,turn.state,available);
    const account=available.onDiscovery?turn.outcome.replace(/ You leave the money where it lies\.$/,''):turn.outcome;
    lines.push(detail?account+' '+detail:account);
    steps.push(...turn.steps.map(z=>({...z,source:raw})));
    trail.push(...(turn.event?.referenceTrail??[]));
    state=turn.state;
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
    lines.push('Halfway through your tale Gorren leans closer. At the end he laughs so hard the bridge trembles. “THAT ONE’S WORTH THE CROSSING.” He steps aside and leaves your purse alone.');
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
      if(state.inventory.some(item=>!inventoryDefinition(item)))return null;
      lines.push(state.inventory.length?'You carry '+state.inventory.join(', ')+'.':'Your pack is empty.');
    }
    if(report.balance)lines.push('You have '+state.gold+' spendable '+(state.gold===1?'crown':'crowns')+' in your purse.');
  }
  const outcome=lines.join('\n\n');
  if(!outcome||outcome.length>4096)return null;
  const origin=loadGame(s);
  state.memory=origin.memory;state.turn=s.turn+1;
  const targetIds=steps.flatMap(z=>[z.resolvedTarget||z.target,...(z.item?[z.item]:[])]);
  const intent={kind:steps.length?'region':'question',question:!steps.length,targetIds,normalized:normalize(raw)};
  if(choices[0].kind==='promise')Object.assign(intent,{kind:'promise',question:false,audience:choices[0].audience});
  const resolvedAction=fare||story||requested?steps.map(z=>z.capability+' '+(z.resolvedTarget||z.target)).join('; '):choices.flatMap(c=>{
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
