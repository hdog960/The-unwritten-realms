// Distinguish the thing being acted on from the condition that made it
// possible, an expected reaction, or a possession to leave alone. Each
// reading must account for the whole request and a live local option.
import {normalize,postureOptions} from './meaning-options.js';
import {getSceneAffordances} from './world-affordances.js';
import {itemOptions,wantsSurfaceStudy} from './item-options.js';
import {inventoryDefinition} from './inventory-catalog.js';
import {MAX_REQUEST} from './campaign.js';

const left=/^(?:now (?:that )?|since )?(?:(?:it|he|she)(?:'s| has)?|(?:the|that) (?:animal|creature|beast|deer)(?: has)?) (?:gone|left|run (?:off|away)|fled|moved on|is gone)(?:[,.!;] | )/;
const rise=/^(?:(?:now|please) )?(?:(?:i|we)(?:'ll| will| can)? |let's )?(?:stand (?:back )?up|straighten (?:myself |ourselves )?(?:back )?up|(?:get|rise) (?:back )?to (?:my|our) feet|get (?:back )?up(?: (?:off|from) (?:my|our) (?:knees|haunches|heels|belly))?)(?: (?:now|again|right here|here|in place|on the spot))?$/;
function riseHere(s,text){
  const cause=left.exec(text);
  const orders=text.slice(cause?.[0].length||0).replace(/[.!]$/,'').split(/[.!;] /);
  if(orders.length>2||!orders.every(x=>rise.test(x)))return;
  if(cause&&(!s.flags.noiseInvestigated||s.scene!=='crossroads'))return [];
  if(s.flags.posture==='standing')return;
  return postureOptions().filter(o=>o.id==='stand');
}

// The visible response is part of lighting the beacon. A separate order
// to wait, read, align or visit a location belongs to the sequence planner.
const greeting=/^(?:(?:it's |it is )?time for (?:starwatch|the tower|the beacon|the lantern) to (?:say hello|shine|greet (?:the )?keep|send (?:a |the )?signal))[.!;] /;
const ignition=/^(?:please |now )?(?:(?:i|we)(?:'ll| will)? |let's )?(?:fire up|light(?: up)?|ignite|kindle|switch on) (?:the|its|this|that|our) (?:(?:signal|tower|starwatch) )?(?:lamp|lantern|beacon|light|signal)$/;
const response=/^(?:and then |and |then )?(?:see|check|find out|let's see) (?:if|whether) (?:anyone|anybody|someone|the keep|they|we|i|there) (?:answers?|responds?|replies|reply|(?:blinks?|signals?|flashes?|winks?|calls?) back|get(?:s)? (?:an answer|a reply|a response)|is (?:a reply|an answer))$/;
function signal(s,text){
  if(s.scene!=='tower'||!s.flags.towerLore||s.flags.towerSignal)return;
  const parts=text.replace(greeting,'').replace(/[.!]$/,'').split(/[,;.!] | (?=(?:and|then) (?:see|check|find out|let's see) )/);
  if(parts.length>2||!ignition.test(parts[0])||parts.length===2&&!response.test(parts[1]))return;
  return itemOptions(s,getSceneAffordances(s).entities,text).filter(o=>o.id==='light_lantern');
}

const keep=/^(?:(?:i|we)(?:'ll| will)? )?(?:leave|keep) (?:my|our|the|that|this) (?:new |old )?([a-z -]+?) (?:alone|untouched|stowed|in (?:my|our) pack|out of it)(?: (?:for now|for a moment|a minute|for the moment))?$/;
const detail=/^(?:(?:are there|can (?:i|we) see|do (?:i|we) see) )?(?:any|what|which) (?:(?:tiny|small|old|faint|carved|engraved|painted|decorative|strange|other) ){0,2}(?:marks?|pictures?|drawings?|images?|designs?|symbols?|carvings?|engravings?|inscriptions?|patterns?|etchings?|markings?)(?: (?:are|can (?:i|we) see))?(?: (?:etched|engraved|carved|painted|scratched|drawn|visible))? (?:in|on|inside|around|along|underneath) (?:the |my |our |this |that )?(?:(?:inside|outside|bottom|rim|lip|surface|side|base) of (?:the |my |our |this |that )?)?(?:cracked |little |clay |old |ceramic ){0,3}(?:bowl|container|dish|crock|vessel|pottery)(?: (?:that )?(?:i|we) (?:picked up|took|found|brought(?: along)?|packed|carried))?$/;
const aliases={pendant:'silver_moon_charm',locket:'silver_moon_charm',sketch:'charcoal_star_map',coil:'hemp_rope',limb:'sturdy_branch'};
function surface(s,text){
  const parts=text.replace(/[?!.]$/,'').split(/[;.,!?] /);
  if(parts.length>2)return;
  const question=parts.find(p=>detail.test(p)&&wantsSurfaceStudy(p));
  if(!question)return;
  for(const part of parts){
    if(part===question)continue;
    const noun=keep.exec(part)?.[1];
    if(!noun)return;
    const held=s.inventory.map(inventoryDefinition).find(o=>o&&(o.aliases.includes(noun)||o.id===aliases[noun]));
    if(!held||held.id==='clay_bowl')return [];
  }
  if(!s.flags.bowlTaken)return;
  return itemOptions(s,getSceneAffordances(s).entities,question).filter(o=>o.id==='study_bowl');
}

export function purposeCandidates(s,raw){
  if(!s?.flags||s.flags.ending||typeof raw!=='string'||!raw||raw.length>MAX_REQUEST)return;
  const text=normalize(raw);
  return riseHere(s,text)??signal(s,text)??surface(s,text);
}
