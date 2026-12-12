import {applyAction,loadGame} from './game.js';
import {meaningOptions,normalize} from './meaning-options.js';
import {covered} from './meaning-constraints.js';
import {getSceneAffordances} from './world-affordances.js';
import {describedObjects,landmarkReading} from './scene-language.js';
import {localRoute} from './route-language.js';
import {remaining} from './region-rules.js';
import {MAX_REQUEST} from './campaign.js';

// Each side must be an imperative or a first-person instruction. Match
// the entire object phrase, so an incidental noun cannot authorize an act.
const boundary=/(?:[,;.!]? (?:and then|and|then|next|after that|afterwards|from there),? |[,;.!] )/;
const prefix=/^(?:please |now |i |we |i'll |we'll |i will |we will |let's |let me |carefully |slowly |quickly |gently |quietly )*/;
const pose=/^(?:crouch(?: down)?|kneel(?: down)?|squat(?: down)?|hunker down|drop to (?:one knee|my knees)|get low|lie (?:flat|down)|go prone|stand(?: back)? up|rise to my feet|hide|take cover|raise my guard|lower my guard|brace myself|relax)$/;
const movement=/^(?:(?:go|head|walk|travel|return|move|hike|step) (?:back )?(?:to|into|towards?|for|up|down)|enter|climb|follow(?= (?:(?:the|these|those|that) (?:[a-z-]+ ){0,2})?[a-z-]+(?: (?:up|down)(?:hill)?)?$)) /;
const reference=/^(?:it|them|that|this|those|these|there)(?: (?:up|down)(?:hill)?)?$/;
const commands=[
  ['peek',/^(?:peek|glance|take a (?:quick )?(?:peek|glance)) (?:at |into |inside |through )?/],
  ['look',/^(?:inspect|examine|study|watch|observe|check|survey|look(?: at| over| into| inside)?|take a (?:closer )?look at) /],
  ['listen',/^listen (?:to |for )?/],
  ['smell',/^(?:sniff|smell|inhale) /],
  ['read',/^(?:read|decipher|decode|translate) /],
  ['search',/^(?:search|comb|part|spread|push aside|separate) /],
  ['take',/^(?:take|pick up|grab|collect|retrieve|pocket|lift|stow|snag) /],
  ['move',movement]
];
const tool='(?:my |the |this )?(?:sturdy |wooden |walking |ash )?(?:branch|stick|staff|pole|rod|limb|cane|bough)';
const site='(?:the |these |those )?(water|stream|pool|shallows|current|reeds|rushes|stalks)';
const tests=[
  ['probe',new RegExp('^(?:probe|sound|plumb|test the depth of|measure the depth of) '+site+' (?:with|using) '+tool+'$')],
  ['probe',new RegExp('^use '+tool+' to (?:probe|sound|plumb|test the depth of|measure the depth of) '+site+'$')],
  ['skim',new RegExp('^skim '+site+' with '+tool+'$')],
  ['skim',new RegExp('^dip '+tool+' (?:into|in) '+site+'$')],
  ['touch',new RegExp('^(?:dip|put|plunge|immerse|trail) my (?:bare )?(?:hand|fingers|fingertips|palm) (?:in|into|through) '+site+'$')]
];

function evidence(clause){
  const body=clause.replace(prefix,'');
  if(pose.test(body))return {kind:'pose',subject:body};
  for(const [kind,pattern] of tests){
    const match=pattern.exec(body);
    if(match)return {kind,subject:match[1],site:/^(?:reeds|rushes|stalks)$/.test(match[1])?'reeds':'water'};
  }
  for(const [kind,verb] of commands){
    if(!verb.test(body))continue;
    const subject=body.replace(verb,'').replace(/^(?:the|a|my|this|that|these|those) /,'');
    if(!/^[a-z-]+(?: [a-z-]+){0,5}$/.test(subject)||reference.test(subject))return;
    return {kind,subject};
  }
}

// An anchor retrieves possibilities. Only a whole name, authored description
// or synonym for that particular entity can identify the requested object.
const synonyms={
  'tower.chart':/^(?:(?:brass|star) )?(?:diagram|map|astrolabe)$/,
  'tower.lantern':/^(?:signal )?beacon$/,
  'forest.tracks':/^(?:boot tracks|sole marks|footsteps)$/,
  'forest.smoke':/^(?:woodsmoke|cookfire|camp fire|campfire smoke|smoky slope)$/,
  'forest.branch':/^(?:wooden |walking )?(?:stick|pole|staff|branch)$/,
  'inventory.sturdy_branch':/^(?:ash |wooden |walking )?(?:stick|pole|staff|branch|limb|bough)$/,
  'route.forest':/^(?:wood|trees|(?:black )?pines|pine trees)$/,
  'route.camp':/^campsite$/,
  'route.tower':/^stone tower$/
};
const literal=(entity,subject)=>entity.aliases.includes(subject)||normalize(entity.label)===subject;
const names=(entity,subject)=>literal(entity,subject)||describedObjects([entity],subject).length>0||synonyms[entity.id]?.test(subject);

function travelGoal(state,body,entities){
  const route=localRoute(state,body,entities);
  if(route)return route.target;
  // An ascent, an entrance and a journey toward a visible cue are distinct.
  if(/^(?:enter|climb) /.test(body))return;
  const text=body.replace(/^(?:hike|travel|return|step) /,'go ').replace(/^(\w+) back /,'$1 ')
    .replace(/ (up|down)(?: the slope)?(?= |$)/g,' $1hill');
  const clue=landmarkReading(text,entities);
  if(clue)return clue.target;
  const trip=/^(?:go|head|walk|move|follow) (?:(uphill|downhill) )?(?:(?:to|for|towards?) )?(?:the |that |these |those |this )?(.+?)(?: (uphill|downhill))?$/.exec(text);
  if(!trip)return;
  const [,first,noun,last]=trip;
  const targets=new Set();
  for(const e of entities){
    if(!e.visible||!names(e,noun))continue;
    if(e.kind==='route'&&!first&&!last&&!text.startsWith('follow '))targets.add(e.id);
    if(!e.routeTarget)continue;
    const cue=e.id.split('.')[1];
    const matched=landmarkReading(['follow',first,cue,last].filter(Boolean).join(' '),entities);
    if(matched?.target===e.routeTarget)targets.add(e.routeTarget);
  }
  if(targets.size===1)return [...targets][0];
}

// Other planners may also propose a trip or just one half of a pair. Check
// explicit goals against the same scene before either proposal can commit.
export function mismatchedTravelGoal(state,raw,target){
  if(typeof raw!=='string'||raw.length>MAX_REQUEST)return false;
  const text=normalize(raw).replace(/^first,? /,'').replace(/[.!]+$/,'')
    .replace(/\b(?:the other way|the opposite way|the other direction), (?=(?:up |down |over |back )?(?:to|towards?|for|into) )/,'');
  for(const clause of text.split(boundary)){
    const body=clause.replace(prefix,'').replace(/ (?:instead of|rather than) .+$/,'');
    if(/^(?:go|head|walk|travel|move|hike|step) (?:away|around|past|north|south|east|west|anywhere|nowhere|no closer|in (?:a circle|any direction|the opposite direction))\b/.test(body))return true;
    if(!movement.test(body)||reference.test(body.replace(movement,'')))continue;
    // Relative clauses such as "where the tracks lead" are resolved by the
    // discourse planner. Here we only veto an explicit nominal destination.
    if(/^(?:climb (?:in|along|after) |(?:go|head|walk|travel|return|move|hike|step) (?:back )?(?:(?:up|down) )?(?:(?:to|for|towards?) )?(?:where(?:ver)?|whoever|whichever) )/.test(body))continue;
    const entities=getSceneAffordances(state).entities;
    const goal=travelGoal(state,body,entities);
    // Walking up to a present speaker can introduce a conversation in place.
    const approach=/^(?:walk|step) up to (?:the )?(.+)$/.exec(body);
    if(!target&&approach&&entities.some(e=>e.visible&&e.kind==='actor'&&names(e,approach[1])))continue;
    if(!goal||target&&target!==goal)return true;
  }
  return false;
}

function resolveClause(state,clause,{kind,subject,site}){
  const menu=meaningOptions(state,clause);
  const entities=getSceneAffordances(state).entities;
  const goal=kind==='move'&&travelGoal(state,clause.replace(prefix,''),entities);
  const exact=new Set();
  const candidates=menu.filter(o=>{
    if(o.kind!==kind||o.ops.length!==1||!o.command||o.answer||o.count||o.speech||o.openSubject||
       o.fare||o.cross||o.story||o.onDiscovery||o.askAfterMeeting||!covered(state,clause,[o],menu))return false;
    const id=o.ops[0].split(' ')[1];
    if(site)return id===state.scene+'.'+(site==='water'&&state.scene==='vault'?'pool':site);
    if(!o.anchor?.test(subject))return false;
    if(kind==='pose')return true;
    if(kind==='take'&&id==='valley.bowl'&&remaining(state.flags))return false;
    const entity=entities.find(e=>e.visible&&e.id===id);
    if(!entity||kind==='take'&&entity.owner||/\bmy\b/.test(clause)&&entity.owner!=='self')return false;
    if(kind==='move')return id===goal;
    if(kind==='search')return /^(?:reeds?|rushes|stalks?|stems?|reed ?bed|marsh grass|bulrushes|cattails)$/.test(subject);
    if(kind==='take')return ({
      take_branch:/^(?:(?:fallen|old|sturdy|wooden|ash|walking) )*(?:branch|stick|bough|limb|pole)$/,
      take_charm:/^(?:(?:silver|moon|little) )*(?:charm|pendant|amulet|relic)$/,
      take_bowl:/^(?:(?:cracked|clay|old) )*(?:bowl|dish)$/
    })[o.id]?.test(subject);
    if(literal(entity,subject)){
      exact.add(o);
      return true;
    }
    return names(entity,subject)||kind==='smell'&&subject==='air';
  });
  const matches=exact.size?[...exact]:candidates;
  if(matches.length!==1)return;
  const [choice]=matches;
  const result=applyAction(state,choice.command);
  const after=result.state,step=result.steps?.[0];
  if(site&&(step?.method!==({probe:'sound',skim:'dip',touch:'hand'})[kind]||
     (kind==='touch'?step.item:step.item!=='inventory.sturdy_branch')))return;
  if(!after||result.freeform||result.planRejected||result.recordedClarification||result.pendingQuestions?.length||
     result.steps?.length!==1||!step.succeeded||step.capability+' '+(step.resolvedTarget||step.target)!==choice.ops[0]||
     after.turn!==state.turn+1||after.scene!==(kind==='move'?choice.ops[0].split('route.')[1]:state.scene)||
     after.gold!==state.gold||after.hp!==state.hp||remaining(after.flags)!==remaining(state.flags)||
     ['ogre','ending','vaultOpen','towerSignal'].some(k=>after.flags[k]!==state.flags[k])||
     after.inventory.length!==state.inventory.length+(kind==='take'?1:0)||state.inventory.some((x,i)=>after.inventory[i]!==x))return;
  // Single-sense menus cap the model at one selection. This pair has
  // already checked each local menu and needs both selections in order.
  const {sensoryOnly,...option}=choice;
  return {state:after,option:{...option,clause}};
}

export function orderedIntent(s,raw){
  if(typeof raw!=='string'||raw.length>MAX_REQUEST||/\b(?:crowns?|coins?|gold|money|purse|cash)\b/i.test(raw))return;
  const parts=normalize(raw).replace(/^first,? /,'').replace(/[.!]$/,'').split(boundary);
  if(parts.length!==2)return;
  const [a,b]=parts.map(evidence);
  if(!a||!b||a.kind==='move'&&b.kind==='move')return;
  const first=resolveClause(loadGame(s),parts[0],a);
  if(!first)return;
  const second=resolveClause(first.state,parts[1],b);
  if(!second||first.option.id===second.option.id)return;
  return {action:raw,report:null,options:[{...first.option,sequenceStart:true},second.option]};
}
