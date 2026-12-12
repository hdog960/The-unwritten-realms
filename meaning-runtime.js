// An interpreter can suggest IDs only. Resolve each against the live scene,
// verify the authored operation and its effects, then rebuild one event using
// the player's words. No model text or canonical paraphrase enters the save.
import {applyAction,loadGame} from './game.js';
import {recordWorldEvent,materialSnapshot} from './world-memory.js';
import {meaningOptions,normalize,affirmations,glimpse,hearing} from './meaning-options.js';
import {mayInterpret} from './meaning-task.js';
import {remaining} from './region-rules.js';

const explicitSense=/\b(?:listen\w*|hear\w*|ears?|audible)\b/;
const vision=/\b(?:see|watch|sight|eyes?|peek|peer|glance|look|check|spot|identify|turn|spin|view|scan|find|make out|examine|inspect|read|study|trace|gaze)\b/;
const motion=/\b(?:walk|follow|travel|head (?:to|for|toward|down|up|back)|hike|set off|go (?:to|toward|back|up|down)|set out|make my way|approach|enter|return to|cross the)\b/;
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
const costs=new Set(['take','talk','request','light','show','probe','skim','search','move']);
const perceptual=new Set(['listen','smell','peek','look','read','search','wait']);

function covered(s,text,choices){
  const positive=affirmations(text).join(' ');
  const has=kind=>choices.some(x=>x.kind===kind);
  const physical=choices.filter(x=>x.kind!=='query');
  if(!physical.length)return choices.every(x=>x.answer);
  const renewed=/(?:[.!,;] | but )(?:(?:i|we) )?(?:just |only )?(?:look|listen|peek|watch|hear|study|observe|inspect|examine|glance|sniff|smell|check|read)\b/.test(text);
  if(!positive||scopeDeny.test(text)&&!(renewed&&physical.every(c=>perceptual.has(c.kind)))||/\b(?:unless|only if|when (?:he|she|it|they)|after (?:he|she|it|they)|or else)\b/.test(text))return false;
  if(/\b(?:show|give|hand|throw|bring|offer|pass|toss) (?:it|the |my |him|her|them|these|those)/.test(positive)&&
     !has('show')&&!has('request')&&!/\b(?:closer look|look at|once.over)\b/.test(positive))return false;
  if(has('move')&&/\b(?:and|then|next|while|also) (?:i |we )?(?:talk|call|take|pay|ask|greet|shout|tell|inspect|check|read|study|show|examine|search|pick|give|say|look|watch|listen|speak|use|enter|walk)\b/.test(text))return false;
  if(has('move')&&choices.at(-1).kind!=='move')return false;
  if(has('move')&&choices.some(x=>x.kind!=='pose'&&x.kind!=='move'))return false;
  if(choices.filter(x=>costs.has(x.kind)).length>1)return false;
  if(has('pose')&&choices[0].kind!=='pose')return false;
  if(choices.filter(x=>x.kind==='pose').length>1)return false;
  if(choices.length>1&&has('listen')&&(has('look')||has('peek'))&&!vision.test(positive))return false;
  if(choices.length>1&&!/\b(?:and|then|while|also|plus|with|as i|to|for|so|once)\b|[.?!,;]\s/.test(text))return false;
  // Explicit posture, hearing and visible searches remain independent
  // requirements even when the utterance describes a single purpose.
  for(const [id,cue] of Object.entries(poseCues)){
    if(cue.test(positive)&&!choices.some(x=>x.id===id)&&!(id==='crouch'&&choices.some(x=>x.id==='hide'))&&
       !(id==='ready'&&s.flags.combatReady)&&!questionLead.test(text))return false;
  }
  if(positive.match(/\b(?:listen|strain my ears|cup my ear|cock an ear)\b/)&&!has('listen'))return false;
  if(smell.test(positive)&&!has('smell')&&!has('move')&&!has('query'))return false;
  if(!questionLead.test(text)&&actualTake.test(positive)&&
     !/\b(?:take (?:the |a |one |another )?(?:time|moment|path|road|left|right|trail|fork|look|peek|glance|sniff|step|closer)|take (?:it|them) in|pocket (?:is|has)|keep .* pocket)\b/.test(positive)&&
     !has('take')&&!has('request')&&!has('move'))return false;
  if(choices.some(x=>['take','request','light','move','probe','skim','search','talk'].includes(x.kind))&&
     /\b(?:if|unless|might|would i|would happen|just asking|later|not yet)\b/.test(text)&&
     !(has('request')&&/\bask\b.*\bif\b/.test(text)))return false;
  if(choices.some(x=>x.kind==='take')&&/\b(?:how many|count|look at|examine|inspect|study)\b/.test(positive)&&
     !choices.some(x=>x.kind==='query'||x.kind==='look'||x.ops.length===2))return false;
  if(!has('move')&&motion.test(positive)&&!questionLead.test(text)&&
     !/\b(?:my eyes|with my gaze|listening|visually|follow (?:the )?(?:current|flow|line|water))\b/.test(positive))return false;
  if((has('look')||has('peek')||has('wait')||has('read'))&&limitSight.test(text))return false;
  if(choices.some(o=>o.id==='look_back'||o.id==='wait_watch')&&
     explicitSense.test(positive)&&!vision.test(positive))return false;
  if(choices.some(o=>o.id==='look_back')&&s.scene==='crossroads'&&
     !vision.test(positive)&&!/(?:over my shoulder|behind me|face|glimpse|catch|backward)/.test(positive))return false;
  if(has('search')&&glimpse.test(positive)&&!/(?:part|spread|separate|push)/.test(positive))return false;
  if(has('listen')&&!hearing.test(positive)&&!/(?:silent|quiet|tune|strain|underneath|gulp|roar|gurgle)/.test(positive))return false;
  if(has('pose')&&physical.length===1&&/\b(?:and|then|while|to) (?:i )?(?:look|listen|examine|read|inspect|peek|search|see|watch|study|glance)\b/.test(positive))return false;
  if(has('pose')&&physical.length===1&&!choices.some(c=>poseCues[c.id]?.test(positive))&&
     /\b(?:head|ear|eyes?|hand|finger|look|peer|reach|see|listen|read|knees? deep|up the|down the)\b/.test(positive))return false;
  return true;
}

function verify(before,after,c,r){
  if(!r||r.freeform||r.planRejected||r.recordedClarification||r.pendingQuestions?.length||
     after.turn!==before.turn+1||after.hp!==before.hp)return false;
  const steps=r.steps||[];
  if(steps.length!==c.ops.length||steps.some((z,i)=>z.succeeded===false||z.capability+' '+(z.resolvedTarget||z.target)!==c.ops[i]))return false;
  if(c.kind==='move'?after.scene!==(c.ops[0].split('route.')[1]):after.scene!==before.scene)return false;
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
  const catalog=meaningOptions(s,raw);
  const choices=acts.map(id=>catalog.find(c=>c.id===id));
  if(choices.some(c=>!c)||!covered(s,normalize(raw),choices))return null;
  // Nothing below writes to the caller's state. A refusal or a target
  // invalidated by an earlier step discards the entire preview.
  let state=loadGame(s),source='PC semantic interpretation';
  const steps=[],trail=[],lines=[];
  for(const choice of choices){
    const available=meaningOptions(state,raw).find(c=>c.id===choice.id);
    if(!available||available.command!==choice.command||available.kind!==choice.kind)return null;
    if(available.answer){
      lines.push(available.answer);
      continue;
    }
    const turn=applyAction(state,available.command);
    if(!turn?.state||!verify(state,turn.state,available,turn))return null;
    if(choices.length===1&&['sensory observation','regional rule','field observation','sight line'].includes(turn.event?.interpretationSource))
      source=turn.event.interpretationSource;
    lines.push(turn.outcome);
    steps.push(...turn.steps.map(z=>({...z,source:raw})));
    trail.push(...(turn.event?.referenceTrail??[]));
    state=turn.state;
  }
  const outcome=lines.join('\n\n');
  if(!outcome||outcome.length>4096)return null;
  const origin=loadGame(s);
  state.memory=origin.memory;state.turn=s.turn+1;
  const targetIds=steps.map(z=>z.resolvedTarget||z.target);
  const intent={kind:steps.length?'region':'question',question:!steps.length,targetIds,normalized:normalize(raw)};
  const resolvedAction=choices.flatMap(c=>c.ops.length?c.ops:['ask '+c.id]).join('; ');
  const event=recordWorldEvent(state,materialSnapshot(s),intent,raw,outcome,
    {resolvedAction,referenceTrail:trail,steps,interpretationSource:source,observed:choices.some(c=>perceptual.has(c.kind))});
  state.history=[...origin.history,{role:'player',text:raw},{role:'narrator',text:outcome,canonical:outcome}].slice(-60);
  if(!loadGame(state))return null;
  return {state,action:raw,previousScene:s.scene,outcome,steps,executedSteps:steps.length,intent,freeform:false,
    event,resolvedAction,semanticChoices:[...acts]};
}
