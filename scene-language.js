// A public description may identify an object by what it looks like, where
// it is, or the cue that leads to it. Never index hidden rows, unverified
// testimony, general room prose or entities in a destination not reached yet.
// Columns: descriptive nouns, distinguishing qualities, location expressions.
const descriptions={
  'crossroads.noise':['crack|cracking|rustling|racket|branch snap|snapped branch|snapping branch|twig snap|snapping twig','sudden|sharp|loud','behind me|behind us|in the ferns'],
  'crossroads.pines':['woodline|treeline|evergreens|pine trees','black|dark','ahead|in front of me'],
  'crossroads.road':['junction|crossing|fork','ancient|old','under the boughs'],
  'valley.reeds':['vegetation|plants|reed bed|reedbed|rushes|marsh grass|reed stalks|reed stems|tall grass|grass|clump of reeds|clump of plants|patch of rushes|patch of reeds|patch of grass|clump of grass','tall|dense|wet|rustling',"at the water's edge|at the waterline|along the bank|in the shallows|beside the path|by the water|in the water"],
  'valley.water':['stream|current|shallows','cold|shallow','near the chapel|by the path'],
  'valley.chapel':['ruin|building|church','sunken|flooded|half-sunken','beyond the reeds'],
  'valley.bowl':['vessel|pottery|dish|container','small|little|cracked|clay|earthenware',"at the water's edge|in the shallows|in the reeds|at the waterline"],
  'inventory.clay_bowl':['vessel|pottery|dish|container','small|little|cracked|clay|earthenware','in my hands|in my pack'],
  'valley.coins':['money|pieces|coins','three|old','inside the bowl|in the bowl'],
  'bridge.ogre':['toll collector|bridge keeper|big fellow|tollkeeper','huge|moss-backed','on the bridge'],
  'bridge.hoist':['rig|apparatus|winch|lifting mechanism|tackle','old|wooden','above the landing|over the east landing'],
  'bridge.slab':['block|load|weight','heavy|stone','above the landing|over the east landing'],
  'bridge.ravine':['gorge|chasm|drop','steep','below the bridge|below me'],
  'forest.tracks':['boot prints|boot marks|bootprints|footprints|trail of footprints|trail of boot prints|prints','strange|uphill','on the slope|leading uphill'],
  'forest.branch':['bough|stick|limb|piece of wood','fallen|straight|ash|sturdy','on the ground|on the trail'],
  'forest.smoke':['plume|wisp|plume of smoke|wisp of smoke','faint|thin','below me|downhill'],
  'chapel.reliquary':['case|box|chest|relic box','open|silver','under the altar|beneath the altar|under the rubble'],
  'chapel.charm':['pendant|talisman|trinket','silver|moon','inside the case|in the reliquary|inside the reliquary'],
  'chapel.altar':['altar stone|stonework','collapsed|broken','above the case'],
  'tower.chart':['instrument|mechanism|contraption|disk|disc|star map|star wheel','brass|geared','in the tower'],
  'tower.lantern':['lamp|signal light','signal','next to the stairs|by the stairs|beside the stair'],
  'camp.mara':['huntress|hunter','wary','at the fire|by the fire'],
  'camp.charts':['drawings|star charts|night-sky charts|night sky charts|charts of the night sky|maps','celestial','behind mara|behind her'],
  'fortress.hatch':['trapdoor|trap door','iron|sealed','beneath the throne|under the throne'],
  'sluice.wheel':['control|mechanism|winch','bronze','beside the marks'],
  'sluice.marks':['writing|symbols|carvings','carved','near the wheel|beside the wheel'],
  'vault.rings':['circles|hoops','stone|three','around the lens'],
  'vault.pool':['water','black|dark','under the beacon|below the mechanism']
};
const words=value=>value.split('|');
const article=/^(?:a|an|the|that|this|these|those|some) /;
function fits(entity,phrase){
  const row=descriptions[entity.id];
  if(!row)return false;
  const [names,qualities,relations]=row.map(words);
  for(const relation of relations)if(phrase.endsWith(' '+relation))phrase=phrase.slice(0,-relation.length-1);
  const nouns=[...names,...entity.aliases];
  if(nouns.includes(phrase))return true;
  const seen=new Set();
  while(phrase.includes(' ')){
    const term=phrase.split(' ')[0];
    if(!qualities.includes(term)||seen.has(term))break;
    seen.add(term);phrase=phrase.slice(term.length+1);
    if(nouns.includes(phrase)||['thing','object'].includes(phrase))return true;
  }
  return false;
}
export function describedObjects(entities,object){
  const phrase=object.replace(article,'');
  const candidates=entities.filter(e=>e.visible&&e.aliases&&Object.hasOwn(descriptions,e.id)&&
    (e.id!=='valley.coins'||!/\bthree\b/.test(phrase)||e.label.toLowerCase().startsWith('three '))&&
    fits(e,phrase));
  return candidates;
}

// Only whole perceptual predicates. No fallback word-dropping, no suffix
// stripping and no inferring contact, possession or extraction from a look.
export function perceptionPhrase(head,entities){
  const view=/^(?:look (?:at|over|into)|get (?:a |another )?(?:closer|better|good) look at|examine|inspect|investigate|check(?: out)?|study|observe|watch|scrutinize|scrutinise|survey|scan|size up|make out|focus on|look closely at|take (?:a |another )?(?:closer |good )?look at|look more closely at|eye|peer at|peek at|listen (?:for|to)|tune in to|strain (?:my ears )?to hear|pore over|decipher|read) (.+)$/.exec(head);
  if(!view)return null;
  const matches=describedObjects(entities,view[1]);
  if(!matches.length)return null;
  const methods=/^(?:listen|tune|strain) /.test(head)?['listen']:
    /^(?:peer|peek) /.test(head)?['peek']:/^(?:decipher|read) /.test(head)?['read']:
    /^pore over /.test(head)?['read','observe']:['observe'];
  return {matches,methods,noun:view[1].replace(article,'')};
}

// Landmark directions need both a movement predicate and one usable exit.
// When a source is silent, chasing a currently audible cue is not grounded.
export function landmarkReading(head,entities){
  const trip=/^(?:ease|edge|make my way|make a beeline|set off|head|walk|go|move|creep|hurry|jog|rush|follow|trace|track) (?:(uphill|downhill) )?(?:(?:towards?|to|for|after) )?(?:where |the source of |the origin of )?(?:the |that |those )?(.+?)(?: (uphill|downhill))?(?: (?:is|are) coming from| to (?:its|their) source)?$/.exec(head);
  if(!trip)return null;
  const sound=/^(?:(?:ringing|tolling|chiming) )?(?:bells?|chimes?|ringing|tolling|chiming|sound of (?:the )?bells?|bell ?song|bell notes)$/.test(trip[2]);
  const clue=sound?'bell':/^(?:(?:thin |faint )?(?:wisp |plume )?of )?(?:smoke|campfire|whoever lit that fire)$/.test(trip[2])?'smoke':
    /^(?:tracks|(?:trail of )?(?:boot ?prints|footprints))$/.test(trip[2])?'tracks':null;
  if(!clue)return null;
  const cue=entities.find(e=>e.visible&&e.routeTarget&&e.id.endsWith('.'+clue));
  if(!cue)return null;
  const slope=cue.id==='valley.bell'?null:clue==='tracks'?'uphill':'downhill';
  if([trip[1],trip[3]].some(direction=>direction&&slope!==direction))
    return {reason:slope?'That trail leads '+slope+'. Which way do you want to go?':'The chapel is nearby. Do you mean to go inside?'};
  if(sound&&/silent|quiet|no longer|stopped|does not establish/i.test(cue.description)){
    if(/^(?:follow|trace|track) |ringing|chiming|chimes?|tolling|song|notes|origin|source|sound|where /.test(head))
      return {reason:'You can’t pick out a bell to follow. Do you want to head for '+(cue.id==='valley.bell'?'the chapel':'the valley')+' anyway?'};
    return null;
  }
  return entities.some(e=>e.visible&&e.id===cue.routeTarget&&e.capabilities.includes('move'))?{target:cue.routeTarget}:null;
}

export const landmark=(head,entities)=>landmarkReading(head,entities)?.target||null;

// Descriptions apply to a single exact command. Literal catalog names stay
// with the established ownership, coordination and pronoun rules.
export function sceneReading(head,entities){
  const sense=perceptionPhrase(head,entities);
  if(!sense)return null;
  const {matches,methods}=sense;
  const candidates=matches.filter(e=>methods.some(method=>e.capabilities.includes(method)));
  if(!candidates.length)return null;
  if(candidates.length>1)return {ambiguous:true,candidates};
  const [entity]=candidates;
  const literal=entity.aliases.includes(sense.noun);
  if(literal&&!/^(?:scrutinize|scrutinise|size up|make out|focus on|pore over|decipher|tune in to|eye|get |take |strain )/.test(head))return null;
  return {target:entity.id,methods:methods.filter(m=>entity.capabilities.includes(m))};
}
