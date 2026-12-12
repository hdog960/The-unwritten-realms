// Resolve one complete travel instruction against local, public exits. This
// binds a destination only. Gates, tolls and movement still use the ordinary
// action contract. A named sound, track or smoke cue has its own resolver.
import {knownExits} from './world-bible.js';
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
  crossroads:['road fork','fork in the road'],camp:["hunter's camp","mara's camp"],
  forest:['thorn wood'],tower:['starwatch'],valley:['misty valley','mist shrouded valley','foggy valley'],
  fortress:['ruined fortress'],chapel:['half sunken chapel','flooded chapel']
};
function destinationPhrase(text,scene){
  // Short destination calls still need an explicit place. No direction
  // alone, cue or free remainder after that place implies a destination.
  const call=/^(?:on|onwards?|off|back) (?:to|into|towards?) (.+)$/.exec(text);
  if(call)return {place:name(call[1])};
  const direct=/^(?:enter(?: into)?|approach|visit|return to|double back to|turn back to) (.+)$/.exec(text);
  if(direct)return {place:name(direct[1])};
  // A bare climb could just be movement on a pine or a slope. Admit a
  // destination-free return only from a chamber with one stair exit.
  if(/^climb (?:back )?up$/.test(text)&&scene==='vault')return {slope:'up'};
  const move=/^(go|head|walk|move|hike|travel|proceed|step|pass|come|return|climb|ascend|descend|make my way|make our way) (?:back )?(?:(up|down|uphill|downhill|through) )?(?:to|for|towards?|into|inside) (.+)$/.exec(text);
  if(!move)return null;
  const [,verb,direction,destination]=move;
  if(verb==='climb'&&(!direction||direction==='through'))return null;
  if(verb==='pass'&&direction!=='through')return null;
  if(direction==='through'&&!interiors.has(scene))return null;
  const implied=verb==='ascend'?'up':verb==='descend'?'down':null;
  const slope=direction&&direction!=='through'?direction.replace('hill',''):null;
  if(implied&&direction&&implied!==slope)return null;
  return {place:name(destination),slope:implied||slope,through:direction==='through'};
}

export function localRoute(state,raw,entities){
  if(typeof raw!=='string'||!Array.isArray(entities))return null;
  const text=raw.toLowerCase().trim().replace(/[’‘]/g,"'").replace(/\s+/g,' ').replace(/[.!]$/,'')
    .replace(/^please /,'').replace(/^(?:let's|let us|(?:i|we)(?:'ll| will| want to| try to| choose to| decide to| would like to)?) /,'');
  const parsed=destinationPhrase(text,state.scene);
  if(!parsed||['smoke','mist','tracks','bell','bells','there'].includes(parsed.place))return null;
  const exits=knownExits(state);
  const matches=entities.filter(e=>{
    if(!e.visible||e.kind!=='route'||!e.capabilities?.includes('move')||e.id!=='route.'+e.destination||
      !exits.includes(e.destination))return false;
    if(parsed.slope&&grade(state.scene,e.destination)!==parsed.slope)return false;
    if(parsed.through&&!interiors.has(e.destination))return false;
    if(parsed.place===undefined)return true;
    return [e.label,...e.aliases||[],...extra[e.destination]||[]].some(alias=>name(alias)===parsed.place);
  });
  if(matches.length!==1)return null;
  const target=matches[0].id;
  const binding=getActionBinding(state,'move',target);
  return binding?.command?{target,command:binding.command}:null;
}
