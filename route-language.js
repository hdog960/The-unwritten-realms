// Resolve one complete travel instruction against local, public exits. This
// binds a destination only. Gates, tolls and movement still use the ordinary
// action contract. A named sound, track or smoke cue has its own resolver.
import {describedObjects,landmarkReading} from './scene-language.js';
import {knownExits,LOCATIONS} from './world-bible.js';
import {getActionBinding} from './world-affordances.js';

// Directed slopes established by the geography. Never infer a slope from a
// word in the player's command. Unknown grades allow unqualified travel only.
const downhill=new Set([
  'crossroads.valley','forest.camp','tower.forest','fortress.vault',
  'chapel.sluice','fortress.sluice'
]);
function grade(from,to){
  if(downhill.has(from+'.'+to))return 'down';
  if(downhill.has(to+'.'+from))return 'up';
  return null;
}

function name(text){
  return text.toLowerCase().replace(/[’‘]/g,"'").replace(/[-‐‑]/g,' ').replace(/^the /,'').trim();
}
const interiors=new Set(['valley','chapel','sluice','fortress','vault']);
const extra={
  crossroads:['road fork','fork in the road','fork','junction'],camp:["hunter's camp","mara's camp"],
  forest:['thorn wood','woodland','woodland path'],tower:['starwatch','stone watchtower'],valley:['misty valley','mist shrouded valley','foggy valley'],
  fortress:['ruined fortress'],chapel:['half sunken chapel','flooded chapel']
};

// A way through a feature only describes travel on this particular edge.
// In particular, a stair at the bridge does not lead into the keep.
const ways={
  'crossroads.forest':/^(?:black )?(?:pines|pine trees|trees)$/,
  'forest.camp':/^(?:black )?(?:pines|pine trees|trees|woods|forest)$/,
  'valley.chapel':/^(?:broken )?doorway$/,
  'chapel.sluice':/^(?:hidden )?(?:passage|water stair|waterway|channel)$/,
  'sluice.fortress':/^(?:(?:open |raised )?(?:iron )?grate|water stair|arch)$/,
  'fortress.vault':/^(?:hatch|(?:spiral )?(?:stairs?|staircase|steps))$/
};
const forks={left:'valley',right:'bridge',ahead:'forest',straight:'forest','straight ahead':'forest'};
const cues=new Set(['smoke','mist','tracks','bell','bells','there']);
function named(route,place){
  return !cues.has(place)&&[route.label,...route.aliases||[],...extra[route.destination]||[]]
    .some(alias=>name(alias)===place);
}

// Public place names are useful for rejecting a distant destination, never
// for discovering an exit. In particular a matching fork cannot substitute
// its own destination when the requested destination is elsewhere.
const placeNames=new Set(Object.entries(LOCATIONS).flatMap(([id,label])=>
  [id,name(label),name(label).split(' ').at(-1),...extra[id]||[]]));

function travelText(raw){
  let text=raw.toLowerCase().trim().replace(/[’‘]/g,"'").replace(/[-‐‑]/g,' ').replace(/\s+/g,' ').replace(/[.!]+$/,'')
    .replace(/^(?:(?:okay|ok|alright|all right|well|so|now|then|please)[,.!]? ){1,3}/,'')
    .replace(/,? (?:please|now|then)$/,'').replace(/^from here,? |,? from here$/,'')
    .replace(/^(?:let's|let us|let me|(?:i|we)(?:'ll| will| want to| try to| choose to| decide to|(?: would|'d) like to)?) /,'');
  if(/^((?:head|walk|go|move) downhill (?:towards?|to) )whoever(?:'s| is) (?:making|causing) (?:the|that) smoke$/.test(text))
    text=text.replace(/whoever.+$/,'the smoke');
  const progressive=/^(?:i'm|we're|am|are) (going|heading|walking|bearing|veering|making|following|taking|returning|doubling|moving|travell?ing|climbing|stepping) /.exec(text);
  if(progressive){
    const base={making:'make',taking:'take',moving:'move',doubling:'double',travelling:'travel',stepping:'step'};
    text=(base[progressive[1]]||progressive[1].slice(0,-3))+' '+text.slice(progressive[0].length);
  }
  const inverted=/^(.+?),? (?:i|we) (go|head|walk|come|return|travel)( back)?$/.exec(text);
  if(inverted)text=inverted[2]+(inverted[3]||'')+' '+inverted[1];
  return text.replace(/^(?:just |please )/,'')
    .replace(/^(?:make|set (?:a |my )?course) for /,'head for ')
    .replace(/ as far as /,' to ')
    .replace(/^take (?:a|the) (left|right)\b/,'take $1')
    .replace(/^(go|head|turn|veer|bear) to (?:the |my |our )?(left|right)\b/,'$1 $2')
    .replace(/\b(road|path|trail|fork) (?:on|to) (?:the |my |our )?(left|right)\b/,'$1 $2');
}

function destinationPhrase(text,scene){
  if(/[;.!?]|\b(?:and|or|then|unless|if|while|but|without|before|after|until)\b/.test(text))return null;
  if(/^climb (?:back )?up$/.test(text)&&scene==='vault')return {place:'keep',via:'up'};
  // An unnamed return must have a witnessed arrival. A named return is an
  // ordinary request for that exit, even after visiting several other sites.
  if(/^(?:double back|(?:go|head|walk|come) back|(?:follow|take) (?:the )?(?:trail|path) back|retrace (?:my|our) steps)$/.test(text))
    return {retrace:true};
  const move=/^(go|head|walk|move|hike|travel|proceed|step|pass|come|return|climb|ascend|descend|make (?:my|our) way|set out|set off|continue|venture|wander|stroll|turn back|turn|bear|veer|double back|backtrack|retrace (?:my|our) steps|take|follow|cross|enter|approach|visit) (.+)$/.exec(text);
  const verb=move?.[1],rest=(move?.[2]||text).replace(/^from here /,'');
  const trip=/^(?:(.+?),? )?(?:to|for|towards?|into|inside) (.+)$/.exec(rest);
  if(!verb&&(!trip||!/^(?:on|onwards?|off|back|up|down|uphill|downhill|left|right|straight ahead|through|along)\b/.test(trip[1]||'')))return null;
  const implied=verb==='ascend'?'up':verb==='descend'?'down':null;
  if(!trip){
    if(/^(?:enter|approach|visit)$/.test(verb))return {place:name(rest),via:''};
    if(!/^(?:take|follow|go|walk|head|turn|bear|veer|continue|proceed|move|step|make (?:my|our) way)$/.test(verb))return null;
    // Only independently named paths and fork directions can stand alone.
    if(!/\b(?:path|road|trail|fork|descent|left|right|ahead|straight|pines)$/.test(rest))return null;
  }
  const via=(trip?trip[1]||'':rest)
    .replace(/^(?:onwards?|on|off)\b ?/,'').replace(/^back\b ?/,'').replace(/^(?:out|over)\b ?/,'')
    .replace(/ back(?= (?:up|down)(?:hill)?$|$)/,'')
    .replace(/ (?:descending|leading down)$/,' down').replace(/ (?:climbing|ascending|leading up)$/,' up');
  if(verb==='pass'&&!/^through\b/.test(via)||verb==='climb'&&!/^(?:up|down)(?:hill)?\b/.test(via))return null;
  if(verb==='cross'&&scene!=='bridge'||/^(?:take|follow|turn)$/.test(verb)&&!via)return null;
  return {place:trip?name(trip[2]):null,via,implied};
}

// All supplied details have to agree with the same local exit. Consume
// directions on either side of a path ("uphill along ...", "... uphill").
function agrees(scene,route,parsed,entities){
  const to=route.destination,slope=grade(scene,to);
  if(parsed.implied&&parsed.implied!==slope)return false;
  let via=parsed.via;
  const signs=/^(straight ahead|straight|ahead|left|right|uphill|downhill|up|down)\b(?: hand)? ?/;
  const first=signs.exec(via),last=/ (uphill|downhill|up|down|left|right|ahead)$/.exec(via);
  for(const sign of [first?.[1],last?.[1]]){
    if(!sign)continue;
    if(forks[sign]?scene!=='crossroads'||forks[sign]!==to:sign.replace('hill','')!==slope)return false;
  }
  via=via.replace(signs,'').replace(/ (uphill|downhill|up|down|left|right|ahead)$/,'');
  if(via==='across'&&scene==='bridge'&&to==='fortress')return true;
  if(!via)return !!parsed.place||!!forks[first?.[1]];
  if(via==='through')return interiors.has(scene)&&interiors.has(to);
  const way=name(via.replace(/^(?:those|these|that|this) /,'').replace(/^(?:along|through|via|on|across|between) /,''));
  if(ways[scene+'.'+to]?.test(way)||ways[to+'.'+scene]?.test(way))return true;
  if(/^through\b/.test(via))return false;
  if(scene==='bridge'&&to==='fortress'&&/^(?:broken |old )?(?:bridge|span)$/.test(way))return true;
  if(scene==='valley'&&to==='chapel'&&/^(?:water|water's edge|waterline|stream|bank)$/.test(way))
    return !/^across\b/.test(via);
  if(/^across\b/.test(via))return false;
  if(/^(?:path|trail|road|route|fork)$/.test(way))
    return !!parsed.place||!!forks[first?.[1]]||!!forks[last?.[1]]||named(route,way);
  const path=/^(.+?)(?: hand)? (fork|path|trail|road|descent|route)$/.exec(way);
  if(path){
    const sign=path[1];
    if(forks[sign])return scene==='crossroads'&&forks[sign]===to&&(path[2]!=='descent'||slope==='down');
    if(/^(?:up|down)hill$/.test(sign))return sign.replace('hill','')===slope;
    if(named(route,sign))return true;
  }
  if(named(route,way))return true;
  return !!parsed.place&&landmarkReading('follow the '+way,entities)?.target===route.id;
}

// Describing a landmark can give the next clause a subject. Accept a
// closed description, not arbitrary text after the noun. What the player
// infers about a fire or the age of prints never becomes a world fact.
function describedCue(statement,entities){
  const detail=/^(.+?) (?:looks?|seems?|appears?|sounds?|is|are) (?:very |rather |pretty )?(?:faint|distant|close|nearby|loud|fresh|recent|old|promising|interesting|worth following)$/.exec(statement);
  const inference=/^(.+?) (?:means?|suggests?|must be|looks? like) (?:that )?(?:(?:there(?:'s| is| must be)|(?:someone|somebody)(?:'s got| has| must have| lit| has lit)) )?(?:a )?(?:campfire|fire|camp)(?: going| burning| nearby)?$/.exec(statement);
  const subject=detail?.[1]||inference?.[1];
  if(!subject)return null;
  const noun=subject.replace(/^(?:the|those|these|that|this) /,'');
  const described=describedObjects(entities,subject);
  const cues=entities.filter(e=>e.visible&&e.routeTarget&&
    (described.includes(e)||e.aliases?.includes(noun)));
  if(cues.length!==1||inference&&!cues[0].id.endsWith('.smoke'))return null;
  return cues[0];
}

// A direction can constrain the trip but cannot supply the referent of
// "those". Require a unique in-turn cue or the last attended local cue,
// then check every slope against that same public route.
function contextualLandmark(state,text,entities){
  const lead=/^([^.,;!?]+)[.,;!] (.+)$/.exec(text);
  const direction=lead&&/^(up|down)(?:hill| the (?:slope|hill)) it is$/.exec(lead[1]);
  const action=lead?travelText(lead[2]):text;
  const moving=/^(?:head|go|walk|move|hike|climb|make (?:my|our) way|set off|proceed) (?:(up|down)(?:hill| the (?:slope|hill|trail|path))? )?(?:towards?|to|for|after) (it|that|this|those|these|them)$/.exec(action);
  const follow=/^(?:follow|trace|track) (it|that|this|those|these|them)(?: (?:all the way |straight )?(up|down)(?:hill| the (?:slope|hill|trail|path))?)?$/.exec(action);
  if(!moving&&!follow)return null;

  let cue;
  if(lead&&!direction){
    cue=describedCue(lead[1],entities);
  }else{
    const last=state.memory?.events?.at(-1);
    if(!last||last.turn!==state.turn||last.scene!==state.scene||last.referenceTrail?.at(-1)!==state.flags.focusId)return null;
    cue=entities.find(e=>e.visible&&e.routeTarget&&e.id===state.flags.focusId);
  }
  if(!cue)return null;
  const plural=/^(?:those|these|them)$/.test(moving?.[2]||follow[1]);
  if(plural!==(cue.referenceNumber==='plural'))return null;
  if(cue.kind==='sound'&&landmarkReading('follow the bell',entities)?.target!==cue.routeTarget)return null;
  const slope=grade(state.scene,cue.routeTarget.slice('route.'.length));
  if([direction?.[1],moving?.[1],follow?.[2]].some(sign=>sign&&sign!==slope))return {conflict:true};
  return {target:cue.routeTarget};
}

function reading(state,raw,entities){
  if(typeof raw!=='string'||!Array.isArray(entities))return null;
  const text=travelText(raw);
  const context=contextualLandmark(state,text,entities);
  if(context?.conflict)return {matches:[],conflict:true};
  const parsed=context?null:destinationPhrase(text,state.scene);
  // Bare landmark instructions have their own handler. Use the same live
  // evidence when a first-person or conversational lead has been removed.
  const wrapped=text!==raw.toLowerCase().trim().replace(/[.!]+$/,'');
  const landmark=context||wrapped&&/^follow /.test(text)&&landmarkReading(text,entities);
  if(!parsed&&!landmark?.target)return null;
  const exits=knownExits(state);
  const routes=entities.filter(e=>e.visible&&e.kind==='route'&&e.capabilities?.includes('move')&&
    e.id==='route.'+e.destination&&exits.includes(e.destination));
  if(!parsed)return {matches:routes.filter(e=>e.id===landmark.target)};
  if(parsed.retrace){
    const last=state.memory?.events?.findLast(e=>e.changes?.some(c=>c.field==='scene'));
    const arrival=last?.changes.find(c=>c.field==='scene');
    if(arrival?.after!==state.scene)return null;
    return {matches:routes.filter(e=>e.destination===arrival.before)};
  }
  const cue=parsed.via&&parsed.place&&landmarkReading('follow the '+parsed.place,entities);
  if(cues.has(parsed.place)&&!cue)return null;
  const candidates=routes.filter(e=>!parsed.place||named(e,parsed.place)||cue?.target===e.id);
  const matches=candidates.filter(e=>agrees(state.scene,e,parsed,entities));
  const specific=parsed.place?candidates.length>0||placeNames.has(parsed.place):
    /\b(?:left|right|straight|ahead|uphill|downhill)\b/.test(parsed.via);
  const conflict=specific&&!matches.length;
  return {matches,conflict:conflict&&!landmarkReading(text,entities)?.reason};
}

// Prevent a contradictory single trip from falling through to a looser
// keyword match. Unrecognized requests and compounds keep their own scope.
export function routeConflict(state,raw,entities){
  if(typeof raw!=='string')return null;
  const stationary=/^(.+?),? without (?:moving|leaving (?:here|(?:the |this )?(.+)))$/.exec(travelText(raw));
  if(stationary&&reading(state,stationary[1],entities)?.matches?.length){
    const room=name(LOCATIONS[state.scene]);
    if(!stationary[2]||room===stationary[2]||room.endsWith(' '+stationary[2])||state.scene===stationary[2])
      return 'That trip would take you away from here. Do you want to stay or travel?';
  }
  return reading(state,raw,entities)?.conflict?
    'That route doesn’t match the destination. Which way do you want to go?':null;
}

export function localRoute(state,raw,entities){
  const matches=reading(state,raw,entities)?.matches;
  if(matches?.length!==1)return null;
  const target=matches[0].id;
  const binding=getActionBinding(state,'move',target);
  return binding?.command?{target,command:binding.command}:null;
}
