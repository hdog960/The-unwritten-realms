// Chapter I. The Bible contains private authors' notes. Pass only the relevant
// projection (publicRegion or regionalObject) across a player-facing boundary.
import {inventoryDefinition} from './inventory-catalog.js';

function freeze(value){
  if(value && typeof value==='object'){
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

const rules={toll:3,reedCrowns:3,rationHealing:5,stewHealing:8,hatchInjury:3,restHealing:5};
const locations={};
function site(id,name,exits,terrain,hazard,approaches,inhabitants=[],discoveries=[]){
  locations[id]={id,name,exits,terrain,hazard,approaches,inhabitants,discoveries,features:[]};
}
site('crossroads','The Hollow Road',['valley','bridge','forest'],'A fork beneath dripping boughs.',
  'A sudden sound behind the traveler.','Take the left descent, turn right for the bridge or go ahead through the pines.',
  ['ivy_deer'],['snap']);
site('valley','The Bell-Mist Valley',['crossroads','chapel'],'A cold stream cuts through a bed of reeds.',
  'Mist and stems obscure the waterline.','The path skirts the water. The stems part in narrow gaps.',[],['bowl']);
site('bridge','The Broken Bridge',['crossroads','fortress'],'A twelve-metre stone span above the ravine.',
  'A missing parapet and an old hoist over the east landing.','The west stair leads up to the frame. The deck is continuous.',
  ['bridge.ogre'],['brake']);
site('forest','The Thornwood',['crossroads','camp','tower'],'Black pines crowded on a slope.',
  'Trunks break the line of sight.','The smoke is downhill. Boot prints climb. A pine gives a higher view.');
site('chapel','The Sunken Chapel',['valley','sluice'],'Floodwater laps at the pews.',
  'Cold water covers the steps.','Use the broken doorway. The reliquary stands open beneath the altar.',[],['letters','undertow']);
site('fortress','The Ashen Keep',['bridge','vault','sluice'],'A hollow hall hung with cracked banners.',
  'The hatch bars descent.','The throne shelters the lock. Its arm bears writing.',[],['motto']);
site('camp',"The Hunter's Camp",['forest'],'Firelight in a pine clearing.',
  'Smoke marks the clearing from afar.','Approach the fire or keep to the tree line.',['camp.mara'],['countersign','supply']);
site('tower','The Starwatch Tower',['forest'],'A stone lookout above the pines.',
  'The light of a signal carries for miles.','The lantern hangs beside a stone stair. The sky chart is inside.',[],['sky','answer']);
site('vault','The Moon Vault',['fortress'],'Three stone rings over a pool.',
  'The fate of the beacon can be decided once.','Descend from the keep. Study the walls before choosing.',[],['rings']);

site('sluice','The Bellrace',['chapel','fortress'],'A stone watercourse between the chapel and the keep.',
  'An iron grate bars the way to the keep.','Shelter at the pier or examine the masonry by the bronze wheel.',[],['direction']);

export const LOCATIONS=freeze(Object.fromEntries(Object.values(locations).map(p=>[p.id,p.name])));
export const ROUTES=freeze(Object.fromEntries(Object.values(locations).map(p=>[p.id,p.exits])));

const objects={};
function feature(id,material,condition,actions='',extra={}){
  const location=id.split('.')[0];
  locations[location].features.push(id);
  objects[id]={id,location,material,condition,quantity:1,owner:null,provenance:location,
    affordances:['observe','listen','peek',...actions.split(' ').filter(Boolean)],...extra};
}
feature('crossroads.noise','sound','unidentified','',{provenance:'ivy_deer'});
feature('crossroads.bell','sound','distant','',{provenance:'chapel.bell'});
feature('crossroads.road','earth','forked');
feature('crossroads.pines','wood','standing');
feature('crossroads.cover','boughs','dripping','conceal');
feature('valley.reeds','stalks','dense','search probe');
feature('valley.water','water','shallow','probe');
feature('valley.bell','sound','nearby','',{provenance:'chapel.bell'});
feature('valley.chapel','stone','half submerged','',{provenance:'chapel'});
feature('valley.bowl','clay','cracked','take',{discovery:'bowl'});
feature('valley.coins','metal','old','take',{quantity:rules.reedCrowns,discovery:'bowl',provenance:'valley.bowl'});
feature('valley.cover','stalks','dense','conceal',{provenance:'valley.reeds'});
feature('bridge.chain','iron','surface rust');
feature('bridge.hoist','wood and iron','old','lower');
feature('bridge.slab','stone','suspended','lower');
feature('bridge.peg','wood','split','repair release',{discovery:'brake',provenance:'bridge.hoist'});
feature('bridge.club','wood and iron','bound','',{owner:'bridge.ogre'});
feature('bridge.ravine','rock','steep','distract');
feature('bridge.stair','stone','damaged but usable');
feature('bridge.cover','stone','partial parapet','conceal');
feature('forest.tracks','earth','boot prints');
feature('forest.smoke','smoke','faint','',{provenance:'camp.fire'});
feature('forest.pines','wood','standing','climb');
feature('forest.branch','ash','fallen','take');
feature('forest.cover','pine','standing','conceal',{provenance:'forest.pines'});
feature('chapel.altar','stone','collapsed','pray');
feature('chapel.reliquary','silver','open');
feature('chapel.charm','silver','cold','take',{provenance:'chapel.reliquary'});
feature('chapel.bell','bell metal','no visible rope','read');
feature('chapel.water','water','cold','probe');
feature('chapel.cover','pew','above water','conceal');
feature('fortress.throne','stone','ruined','read search');
feature('fortress.hatch','iron','locked','open force');
feature('fortress.stair','stone','spiral');
feature('fortress.banners','cloth','cracked');
feature('fortress.cover','stone','solid','conceal',{provenance:'fortress.throne'});
feature('camp.rope','hemp','coiled','',{owner:'camp.mara',discovery:'supply'});
feature('camp.fire','embers','burning');
feature('camp.charts','paper','marked','',{owner:'camp.mara'});
feature('camp.pot','metal','full','',{owner:'camp.mara'});
feature('camp.stew','food','one serving','eat',{owner:'camp.mara',provenance:'camp.pot'});
feature('camp.cover','wood','forest edge','conceal');
feature('tower.chart','brass','geared','read');
feature('tower.lantern','glass and metal','unlit','light');
feature('tower.stair','stone','standing');
feature('tower.cover','stone','solid','conceal',{provenance:'tower.stair'});
feature('vault.beacon','moonlight','undecided','restore seal claim');
feature('vault.inscriptions','stone','carved','read');
feature('vault.rings','stone','around the lens','',{quantity:3});
feature('vault.pool','water','black','probe');
feature('vault.cover','stone','open centres','conceal',{provenance:'vault.rings'});

feature('sluice.wheel','bronze','at rest','turn');
feature('sluice.marks','stone','carved','read');
feature('sluice.grate','iron','closed');
feature('sluice.cover','stone','solid pier','conceal');

// Carried forms of finds are projected only from actual inventory. Their
// provenance records a transfer or transformation, never a second copy.
const equipment={};
function item(name,material,condition,provenance,actions=[]){
  const id='inventory.'+inventoryDefinition(name).id;
  equipment[id]={id,name,location:'carried',owner:'self',material,condition,provenance,
    quantity:1,affordances:['observe','listen','peek','show',...actions]};
}
item('Rusty sword','metal','rusted','self',['ready']);
item('Travel cloak','cloth','worn','self');
item('Hemp rope','hemp','coiled','camp.rope');
item('Dried rations','food','dry','self',['eat']);
item('Cracked clay bowl','clay','cracked','valley.bowl');
item('Sturdy branch','ash','straight','forest.branch',['craft']);
item('Ash-wood spear','ash','finished','inventory.sturdy_branch',['ready']);
item('Silver moon charm','silver','cold','chapel.charm');
item('Charcoal star map','paper','marked','camp.mara',['read']);
item('Dark moon shard','moonlight','cold','vault.beacon');

const actors={
  'camp.mara':{id:'camp.mara',name:'Mara',location:'camp',faction:'hunters',speech:'Quiet questions, precise directions.',
    motive:'Learn whether the keep still answers Starwatch without leaving the clearing.',
    knowledge:['camp.rope','camp.charts','camp.stew','chapel.charm','tower.chart','tower.lantern','fortress'],
    beliefs:['The third moon is a lock.','The keep stood empty for a century.'],
    relationships:{'bridge.ogre':'Recognizes the agreement for safe passage.'},
    secret:'A kept promise earns her countersign.'},
  'bridge.ogre':{id:'bridge.ogre',name:'Gorren',location:'bridge',faction:'crossing',speech:'Short, emphatic bargains.',
    motive:'Keep his toll and the crossing in good order. He values a story as much as silver.',
    knowledge:['bridge.stair','bridge.hoist','bridge.slab','fortress'],
    beliefs:['A traveler who keeps a bargain can be trusted.'],
    relationships:{'camp.mara':'Honours her countersign with her map.'},
    secret:'A warning followed by a completed repair gives grounds to forgive the toll.'}
};
const discoveries={
  snap:{target:'crossroads.noise',action:'Identify the source by sight.',truth:'An ivy-antlered deer appears, then departs.'},
  bowl:{target:'valley.reeds',action:'Inspect closely or search.',truth:'A cracked bowl holds three old crowns at the waterline.'},
  brake:{target:'bridge.hoist',action:'Examine the hoist assembly.',truth:'The initial wooden retaining peg is split.'},
  letters:{target:'chapel.bell',action:'Read the carving.',truth:'When the third moon shines, the lost gate wakes.'},
  undertow:{target:'chapel.water',action:'Compare a sounding in the valley with one at the chapel.',truth:'The current reveals the entrance to the Bellrace.'},
  direction:{target:'sluice.marks',action:'Study the carved marks beside the wheel.',truth:'Turn the wheel clockwise to raise the grate.'},
  motto:{target:'fortress.throne',action:'Examine the writing.',truth:'The third moon remembers.'},
  supply:{target:'camp.mara',action:'Receive her map and ask for a rope.',truth:'Mara can spare one coil of hemp rope.'},
  countersign:{target:'camp.mara',action:'Keep a witnessed signal promise and return to her.',truth:'Her countersign can vouch for a map bearer.'},
  sky:{target:'tower.chart',action:'Read the chart.',truth:'Moonlight opens what iron cannot.'},
  answer:{target:'tower.lantern',action:'Light the lantern.',truth:'A matching light answers from the keep.'},
  rings:{target:'vault.inscriptions',action:'Read the wall.',truth:'The three rings face the third moon. The charm focuses its light.'}
};
// Only the matching adjudicated probe may release one of these findings.
const soundings={
  'valley.reeds':['probeReeds','The branch brushes the reeds apart. The water pulls hard toward the chapel, bending the stalks from below.'],
  'valley.water':['probeValley','A handspan down, the tip meets gravel. Water tugs it toward the chapel steps.'],
  'chapel.water':['probeChapel','The branch goes down two feet beside the pews. A draught draws its tip under the altar stone.'],
  'vault.pool':['probeVault','You reach the length of the branch without finding bottom. One more pace would put you beyond the ledge.']
};
const passage={from:'bridge',to:'fortress',guard:'bridge.ogre'};
const descent={from:'fortress',to:'vault',lock:'fortress.hatch',key:'inventory.silver_moon_charm'};
const bellrace={from:'sluice',to:'fortress',entrance:'chapel',lock:'sluice.grate',control:'sluice.wheel',clue:'sluice.marks'};
const chart=['fortress','chapel','tower'];

export const BIBLE=freeze({
  version:1,locations,objects,actors,equipment,rules,discoveries,passage,descent,bellrace,chart,soundings,
  history:{record:'The bell began to sound and the windows lit. Mara witnessed both. Their cause is unknown to her.',
    conflict:'The bridge keeper guards the main road. A forgotten waterway also leads to the keep. Both approaches end at the same locked stair.'},
  traditions:{
    hunters:{home:'camp',practice:'The hunters keep copies of their sky maps so no traveller needs to take the originals.'},
    crossing:{home:'bridge',practice:'At the span, a story can settle a debt as surely as coin.'},
    riverfolk:{home:'chapel',practice:'Families once answered the last bell with a silver offering.'},
    wardens:{home:'fortress',practice:'The old wardens watched the tower for a light above the trees.'}
  },
  rumors:[{source:'riverfolk',claim:'A drowned bell keeper still counts the offerings.',verified:false}],
  creatures:{ivy_deer:{location:'crossroads',behavior:'Appears once and withdraws into the trees.',discovery:'snap'}},
  progression:{
    wayfinding:{sources:['inventory.charcoal_star_map'],effect:'Chart the three marked landmarks.'},
    alignment:{sources:['tower.chart','inventory.charcoal_star_map','vault.inscriptions'],effect:'Understand the order of the rings.'},
    craft:{sources:['inventory.sturdy_branch','inventory.rusty_sword'],effect:'Spend the branch once, on equipment or a repair.'}
  },
  magic:{focus:'inventory.silver_moon_charm',limit:'The charm opens the hatch and focuses the aligned beacon. It grants no general spellcasting.'},
  stories:{
    beacon:{goal:'Decide the fate of the valley.',encounters:['fortress.hatch','vault.rings','vault.beacon']},
    undertow:{goal:'Trace the flow beneath the flooded chapel and open a second route to the keep.',encounters:['valley.water','chapel.water','sluice.marks','sluice.wheel','sluice.grate']},
    signal:{goal:'Carry proof of a kept signal promise to the bridge.',encounters:['camp.mara','tower.lantern','camp.mara','bridge.ogre']},
    repair:{goal:'Warn the keeper, mend the unloaded brake and ask for passage.',encounters:['bridge.ogre','camp.mara','bridge.hoist','bridge.peg','bridge.ogre']}
  },
  endings:{
    restored:{requires:['inventory.silver_moon_charm','alignment'],bell:'silent',effect:'The pool clears and dawn returns. The charm returns to the traveler.'},
    sealed:{requires:[],bell:'silent',effect:'The rings close and the tremor stops.'},
    claimed:{requires:[],bell:'tolling',effect:'The vault goes dark. The traveler carries a shard.'}
  }
});

export function hasAlignment(state){
  const f=state.flags;
  return Boolean(f.alignmentLearned||f.towerLore||f.hunterMap);
}
export function routeStatus(state,from,to){
  if(!Object.hasOwn(ROUTES,from)||!ROUTES[from].includes(to))return 'absent';
  const flags=state.flags||{};
  if(from===bellrace.from||to===bellrace.from){
    const entered=state.scene===bellrace.from||state.visited?.includes(bellrace.from);
    const other=from===bellrace.from?to:from;
    if(other===bellrace.entrance)return entered||flags.sawUndertow?'open':'absent';
    if(other===bellrace.to)return flags.sluiceOpen?'open':entered?'locked':'absent';
  }
  if(from===passage.from&&to===passage.to&&flags.ogre==='guarding')return 'guarded';
  if(from===descent.from&&to===descent.to&&!flags.vaultOpen&&
     !state.inventory?.includes(equipment[descent.key].name))return 'locked';
  return 'open';
}

// Blocked attempts remain visible. A destination known by another route
// does not reveal a hidden passage from the current room.
export function knownExits(state){
  const {scene}=state;
  if(!Object.hasOwn(ROUTES,scene))return [];
  return ROUTES[scene].filter(next=>routeStatus(state,scene,next)!=='absent');
}

function coinsLeft(flags){
  return flags.reedsSearched?0:rules.reedCrowns-(flags.crownsTaken??0);
}
// Preserve identity across pickup, without following a transformation (craft).
export function carriedForm(id){
  if(!Object.hasOwn(objects,id)||!objects[id].affordances.includes('take'))return null;
  return Object.values(equipment).find(item=>item.provenance===id)??null;
}
export function regionalObject(state,id){
  if(!Object.hasOwn(equipment,id)&&!Object.hasOwn(objects,id))return null;
  const carried=Object.hasOwn(equipment,id);
  const row=carried?equipment[id]:objects[id];
  const f=state.flags;
  if(carried?!state.inventory?.includes(row.name):row.location!==state.scene&&!(f.bowlTaken&&id==='valley.coins'))return null;
  if(id==='valley.bowl'&&f.bowlTaken)return null;
  if(row.discovery==='bowl'&&!f.reedsInspected&&!f.reedsSearched||
     row.discovery==='brake'&&!f.bridgeInspected||
     id==='camp.rope'&&(f.ropeGiven||!f.hunterMap||state.inventory?.includes('Hemp rope'))||
     id==='valley.coins'&&!coinsLeft(f)||id==='forest.branch'&&f.branchFound||
     id==='chapel.charm'&&f.chapelRelic||id==='camp.stew'&&f.stewUsed||
     id==='bridge.club'&&['dead','fled'].includes(f.ogre))return null;
  const conditions={
    'valley.bowl':coinsLeft(f)?'cracked':'empty and cracked',
    'crossroads.noise':f.noiseInvestigated?'source departed':'unidentified',
    'crossroads.bell':f.bellState,'valley.bell':f.bellState,'chapel.bell':f.bellState,
    'bridge.peg':f.bridgePeg,'bridge.slab':f.bridgeSlab,
    'chapel.reliquary':f.chapelRelic?'empty':'open','camp.pot':f.stewUsed?'empty':'full',
    'fortress.hatch':f.vaultOpen?'open':'locked','tower.lantern':f.towerSignal?'lit':'unlit',
    'sluice.wheel':f.sluiceOpen?'at its stop':f.sluiceJammed?'jammed':'at rest',
    'sluice.grate':f.sluiceOpen?'raised':'closed',
    'sluice.marks':f.sluiceStudied?'studied':'carved',
    'vault.beacon':f.ending,'vault.pool':f.ending==='restored'?'clear':'black',
    'vault.rings':f.ending==='sealed'?'closed':'around the lens'
  };
  return {id,location:state.scene,owner:row.owner,quantity:id==='valley.coins'?coinsLeft(f):row.quantity,
    material:row.material,condition:conditions[id]??row.condition,affordances:row.affordances.filter(action=>
      !(id==='vault.beacon'&&f.ending&&['restore','seal','claim'].includes(action))&&
      !(action==='craft'&&state.scene!=='forest')&&!(action==='distract'&&f.ogre!=='guarding'))};
}

// Always build from the saved campaign, including when loading or undoing.
// No text from player speech, generated narration or a prior map is trusted.
function fieldNotes(state,id){
  const f=state.flags,notes=[];
  if(id==='valley'&&!f.bowlTaken&&(f.reedsInspected||f.reedsSearched)){
    const n=coinsLeft(f);
    notes.push(n?'Bowl in the reeds · '+n+' crown'+(n===1?'':'s')+' left.':'The bowl in the reeds is empty.');
  }
  if(id==='chapel'&&f.sawUndertow)notes.push('The valley current runs beneath the floor.');
  if(id==='chapel'&&f.chapelRelic)notes.push('The reliquary is empty.');
  if(id==='bridge'){
    const passageNote={guarding:'Gorren bars the way to the keep.',paid:'Toll paid. Passage granted.',
      charmed:'Gorren accepted your story.',evaded:'You slipped past the guard.',
      waived:f.gorrenFavor==='repair'?'Toll waived for the repair.':'Toll waived on Mara’s word.',
      fled:'Gorren has fled.',dead:'Gorren died here.'}[f.ogre];
    if(passageNote)notes.push(passageNote);
    if(f.bridgeSlab==='fallen')notes.push('A footpath skirts the fallen stone.');
    if(f.bridgeSlab==='lowered')notes.push('The slab rests on the landing.');
    if(f.bridgeInspected&&f.bridgePeg==='repaired')notes.push('The brake has a new peg.');
  }
  if(id==='camp'&&f.maraVouched)notes.push('Mara gave you her countersign.');
  if(id==='tower'&&f.towerSignal)notes.push('The lantern burns.');
  if(id==='fortress')notes.push(f.vaultOpen?'The stair is open.':
    state.inventory?.includes(equipment[descent.key].name)?'You carry the key to the hatch.':'The hatch is locked.');
  if(id==='sluice'){
    notes.push(f.sluiceOpen?'The iron grate is raised.':'The iron grate bars the way to the keep.');
    if(f.sluiceJammed&&!f.sluiceOpen)notes.push('The wheel caught on a tooth.');
    if(f.sluiceStudied&&!f.sluiceOpen)notes.push(discoveries.direction.truth);
  }
  if(id==='vault'&&f.ending)notes.push('Beacon '+f.ending+'.');
  return notes;
}
export function publicRegion(state){
  const visited=new Set([...(state.visited||[]),state.scene].filter(id=>Object.hasOwn(locations,id)));
  const charted=new Set(state.inventory?.includes('Charcoal star map')||state.flags.hunterMap?chart:[]);
  const known=new Set([...visited,...charted]);
  const routes=[];
  for(const {id:from,exits} of Object.values(locations)){
    for(const to of exits){
      // The opening establishes a ruined fortress beyond the bridge, but
      // never identifies the guard or the inner stair at that distance.
      const distant=from===passage.from&&to===passage.to&&visited.has('crossroads');
      if(!visited.has(from)&&!visited.has(to)&&!distant)continue;
      const condition=routeStatus(state,from,to);
      if(condition==='absent')continue;
      // Keep the waterway edge oriented from the wheel to the keep,
      // even when the keep was visited first by the overland approach.
      if(from===bellrace.to&&to===bellrace.from)continue;
      known.add(from);
      known.add(to);
      // Each edge appears once. The catalogue lists the approach first.
      if(routes.some(edge=>edge.from===to&&edge.to===from))continue;
      const status=visited.has(from)||from===bellrace.from||to===bellrace.from?condition:'unknown';
      routes.push({from,to,status});
    }
  }
  const places=Object.values(locations).filter(({id})=>known.has(id)).map(({id,name})=>{
    const status=id===state.scene?'here':visited.has(id)?'visited':charted.has(id)?'charted':'sighted';
    // The stair itself can be marked before the room below is visited.
    if(id==='fortress'&&status==='sighted'&&!visited.has('bridge')&&!visited.has('sluice'))name='Ruined fortress';
    if(id==='vault'&&!visited.has(id))name='Stair below the keep';
    return {id,name,status,notes:visited.has(id)?fieldNotes(state,id):[]};
  });
  return {scene:state.scene,places,routes,exits:knownExits(state)};
}

// Collect independent authoring diagnostics so a single bad reference need
// not hide a disconnected landmark, mismatched owner or conflicting reward.
export function validateBible(bible=BIBLE){
  const errors=[];
  const {locations,objects,equipment,actors,creatures,discoveries,traditions,progression}=bible;
  const sites=Object.keys(locations);
  const refs=new Set(['self',...sites,...Object.keys(objects),...Object.keys(equipment),...Object.keys(actors),...Object.keys(creatures)]);
  const check=(test,message)=>{if(!test)errors.push(message);};
  const inTable=(id,table,context)=>check(Object.hasOwn(table,id),context+' references missing '+id);
  for(const [id,site] of Object.entries(locations)){
    check(id===site.id&&site.name&&site.approaches,'Invalid location '+id);
    check(new Set(site.exits).size===site.exits.length&&!site.exits.includes(id),'Duplicate or circular exit at '+id);
    for(const next of site.exits)check(locations[next]?.exits?.includes(id),'Broken return route '+id+' → '+next);
    for(const key of site.features)check(objects[key]?.location===id,'Misplaced feature '+key+' at '+id);
    for(const key of site.inhabitants)check((actors[key]||creatures[key])?.location===id,'Misplaced inhabitant '+key);
    for(const key of site.discoveries){
      const target=discoveries[key]?.target;
      check((actors[target]||objects[target])?.location===id,'Missing or misplaced discovery '+key);
    }
  }
  const reached=new Set(['crossroads']);
  for(const id of reached)for(const exit of locations[id]?.exits||[])reached.add(exit);
  for(const id of sites)check(reached.has(id),'Unreachable location '+id);
  for(const [id,row] of Object.entries(objects)){
    check(row.id===id&&locations[row.location]?.features.includes(id),'Missing location for '+id);
    check(row.owner===null||Object.hasOwn(actors,row.owner)&&actors[row.owner].location===row.location,'Invalid owner for '+id);
    if(row.affordances?.includes('probe'))inTable(id,bible.soundings,'probe');
    if(row.discovery)check(locations[row.location]?.discoveries.includes(row.discovery),'Unknown discovery for '+id);
  }
  for(const [id,entry] of Object.entries(bible.soundings)){
    check(objects[id]?.affordances.includes('probe')&&entry.length===2&&entry.every(Boolean),'Invalid sounding '+id);
  }
  for(const [id,row] of Object.entries(equipment)){
    check(row.id===id&&id==='inventory.'+inventoryDefinition(row.name)?.id,'Invalid carried form '+id);
    check(row.owner==='self'&&row.location==='carried','Invalid owner for '+id);
  }
  for(const row of [...Object.values(objects),...Object.values(equipment)]){
    check(refs.has(row.provenance),'Unknown provenance for '+row.id);
    check(Number.isSafeInteger(row.quantity)&&row.quantity>0&&row.material&&row.condition&&row.affordances?.length,'Invalid properties for '+row.id);
  }
  for(const [id,actor] of Object.entries(actors)){
    check(actor.id===id&&locations[actor.location]?.inhabitants.includes(id),'Actor missing from '+actor.location);
    inTable(actor.faction,traditions,id);
    for(const key of actor.knowledge)check(refs.has(key),'Unknown knowledge '+key);
    for(const key of Object.keys(actor.relationships))inTable(key,actors,id);
  }
  for(const [id,row] of Object.entries(discoveries)){
    const location=(objects[row.target]||actors[row.target])?.location;
    check(locations[location]?.discoveries.includes(id)&&row.action&&row.truth,'Invalid discovery '+id);
  }
  for(const [key,tradition] of Object.entries(traditions))inTable(tradition.home,locations,key);
  for(const rumor of bible.rumors)check(Object.hasOwn(traditions,rumor.source)&&rumor.verified===false,'Invalid rumor source or authority');
  for(const row of Object.values(bible.stories))for(const id of row.encounters)check(refs.has(id),'Unknown encounter '+id);
  for(const row of Object.values(progression))for(const key of row.sources)check(refs.has(key),'Unknown skill source '+key);
  for(const id of bible.chart)inTable(id,locations,'Charcoal map');
  const race=bible.bellrace;
  check(locations[race.from]?.exits.includes(race.entrance)&&!bible.chart.includes(race.from),'The hidden waterway must connect to the chapel and stay off the chart');
  for(const id of [race.lock,race.control,race.clue])check(objects[id]?.location===race.from,'Misplaced waterway mechanism '+id);
  for(const gate of [bible.passage,bible.descent,race])check(locations[gate.from]?.exits.includes(gate.to),'Missing gated route to '+gate.to);
  check(actors[bible.passage.guard]?.location===bible.passage.from,'Guard is not at the crossing');
  check(objects[bible.descent.lock]?.location===bible.descent.from&&equipment[bible.descent.key]&&bible.descent.key===bible.magic.focus,'Inconsistent hatch or charm');
  check(objects['valley.coins']?.quantity===bible.rules.reedCrowns,'Contradictory reward quantity');
  for(const [id,bell] of Object.entries({restored:'silent',sealed:'silent',claimed:'tolling'})){
    check(bible.endings[id]?.bell===bell,'Contradictory bell consequence for '+id);
    for(const key of bible.endings[id]?.requires||[])check(Object.hasOwn(equipment,key)||Object.hasOwn(progression,key),'Unknown ending prerequisite '+key);
  }
  return errors;
}
