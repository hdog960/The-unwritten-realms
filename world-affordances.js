// Public, state-dependent targets for the authored world. This module describes
// what an action can refer to; game.js remains the authority for its outcome.
// No generated narration is used as a source of entities or mechanical facts.
import {inventoryDefinition} from './inventory-catalog.js';

import {LOCATIONS,knownExits,routeStatus} from './world-bible.js';
import {crowns,remaining} from './region-rules.js';
export const AFFORDANCE_SCENES = Object.freeze(Object.keys(LOCATIONS));
const ROUTE_ALIASES = {
  crossroads: ['road','hollow road','crossroads'], valley: ['valley','mist','bell-mist valley'],
  bridge: ['bridge','broken bridge','old bridge'], forest: ['forest','woods','thornwood','woodland trail'],
  chapel: ['chapel','church','sunken chapel'], fortress: ['keep','fortress','ashen keep'],
  camp: ['camp','smoke','hunter camp'], tower: ['tower','watchtower','starwatch tower'],
  sluice:['bellrace','bell race','sluice','watercourse','water stair','hidden passage'],
  vault: ['vault','moon vault','undercroft','downstairs']
};
const ROUTE_COMMANDS = {
  crossroads: 'Walk to the Hollow Road', valley: 'Walk to the valley', bridge: 'Approach the bridge',
  forest: 'Walk to the forest', camp: 'Follow the smoke to camp', tower: 'Follow the tracks to the tower',
  sluice:'Enter the Bellrace', chapel: 'Enter the chapel', fortress: 'Cross to the keep', vault: 'Descend to the vault'
};
const LABELS = {
  observe: 'Observe or examine', listen: 'Listen', peek: 'Peek from the current position',
  conceal: 'Attempt to hide behind cover', stand: 'Stand up', crouch: 'Crouch', lie_down: 'Lie down',
  ready: 'Prepare defensively', relax: 'Lower your guard',
  move: 'Travel along a known route', talk: 'Talk to someone present', search: 'Search', read: 'Read',
  take: 'Take an available item', eat: 'Eat', pay: 'Pay the toll', warn: 'Warn about the suspended slab',
  distract: 'Throw a stone into the ravine', shoot: 'Attempt a shot', attack: 'Attack',
  lower: 'Lower with the existing hoist', repair: 'Replace the retaining peg', release: 'Release the retaining peg',
  tell_story: 'Tell a story', sneak: 'Try to slip past Gorren', craft: 'Make an ash-wood spear',
  climb: 'Climb a pine', light: 'Light the signal lantern', pray: 'Pray at the altar',
  open: 'Open the hatch with its key', force: 'Force the hatch', restore: 'Restore the beacon', seal: 'Seal the beacon',
  claim: 'Claim the beacon', rest: 'Rest and tend wounds'
};
const PERCEPTION = ['observe','listen','peek'];
const unique = values => [...new Set(values)];
export const sceneTargetId = scene => `${scene}.scene`;
export function currentBellState(flags={}) {
  if (['tolling','silent','unknown'].includes(flags.bellState)) return flags.bellState;
  if (flags.ending==='claimed') return 'tolling';
  if (flags.chapelRelic || ['sealed','restored'].includes(flags.ending)) return 'silent';
  return 'unknown';
}
function bellDescription(flags) {
  const state=currentBellState(flags);
  return state==='silent' ? 'The chapel bell remains silent.' : state==='tolling' ?
    'A bell tolls from the half-sunken chapel.' : 'The older save does not establish whether the chapel bell is currently sounding.';
}
// Authored grammatical identity: a group can be referenced collectively as
// "it" or plurally as "them". This is data, never inferred from narration.
const GROUP_REFERENCE = Object.freeze({referenceNumber:'plural',pronouns:Object.freeze(['it','them'])});

function entity(scene, key, label, kind, aliases, description, capabilities = [], extra = {}) {
  const visible = extra.visible !== false;
  return {id: `${scene}.${key}`, label, kind, aliases: unique([key,label.toLowerCase(),...aliases]),
    description, capabilities: visible ? unique([...PERCEPTION,...capabilities]) : [], visible, ...extra};
}

const COIN_REFERENCES=Object.freeze({referenceNumber:'plural',pronouns:Object.freeze(['them'])});
const ITEM_REFERENCES = {'Dried rations':GROUP_REFERENCE};
export function inventoryTargetId(name) {
  const definition=inventoryDefinition(name);
  if (definition) return `inventory.${definition.id}`;
  // Stable across inventory removal/reordering, including arbitrary legacy labels.
  let hash = 2166136261;
  for (const character of String(name)) { hash ^= character.codePointAt(0); hash = Math.imul(hash,16777619); }
  const slug = String(name).toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,36) || 'item';
  return `inventory.${slug}_${(hash >>> 0).toString(16).padStart(8,'0')}`;
}

function bridgeState(flags) {
  const suspended = flags.bridgeSlab === 'suspended';
  const down = ['fallen','lowered'].includes(flags.bridgeSlab);
  const slab = suspended ? 'A heavy stone slab hangs about three meters above the east landing.' :
    flags.bridgeSlab === 'fallen' ? 'The slab fell onto the east landing. A narrow foot passage remains beside the debris.' :
    flags.bridgeSlab === 'lowered' ? 'The slab rests on the east landing after a controlled lowering.' :
    'The older save does not establish the slab position. It must not be assumed suspended or down.';
  const chain = suspended ? 'The rusted iron chain supports the suspended stone slab above the east landing.' :
    down ? 'The chain is slack; the slab is on the east landing, not overhead.' :
    'The iron chain and hoist are recorded here, but their load and tension were not preserved in the older save.';
  const present = !['dead','fled'].includes(flags.ogre);
  const position = ({landing:'He stands on the east landing within the slab footprint.',
    clear:'He stands clear of the slab footprint.', away:'He is away from the bridge.',
    'under-debris':'His position is recorded beneath the fallen debris.',
    unknown:'His position relative to the load is not established.'})[flags.ogrePosition] || 'His position relative to the load is not established.';
  const ogre = flags.ogre === 'fled' ? 'Gorren retreated from the bridge. He is absent, and no death was recorded.' :
    flags.ogre === 'dead' ? (flags.bridgeSlab === 'fallen' && flags.ogrePosition === 'under-debris' ?
      'Gorren is dead; his body remains beneath the fallen slab on the east landing.' :
      'Gorren is recorded dead. The location of his body was not established by this save.') :
    `Gorren is a huge moss-backed ogre carrying an iron-bound club. ${position} ` +
      (flags.ogre === 'guarding' ? 'He guards passage and asks for three crowns or a good story.' :
       flags.ogre === 'paid' ? 'The three-crown toll has been paid; that agreement remains in force.' :
       flags.ogre === 'waived' ? 'Gorren has waived the toll and granted passage.' :
       flags.ogre === 'charmed' ? 'He accepted a story and allows passage.' :
       'You slipped past him earlier; he remains at the bridge.');
  const peg = !flags.bridgeInspected ? 'The brake must be examined before its retaining peg condition is known.' :
    flags.bridgePeg === 'split' ? 'The wooden retaining peg is split.' :
    flags.bridgePeg === 'repaired' ? 'A replacement wooden retaining peg has been fitted; the repair persists.' :
    flags.bridgePeg === 'released' ? 'The retaining peg has been released.' :
    'The retaining peg condition was not preserved in this save.';
  return {suspended,down,present,slab,chain,ogre,peg};
}

function spiralStair(flags){
  if(flags.ending==='claimed')return 'The spiral stair descends into darkness. The bell is ringing again.';
  if(flags.ending==='sealed')return 'The spiral stair is dark now. Even the tremor underfoot has stopped.';
  if(flags.ending==='restored')return 'Dawn filters through the ruined walls and meets a silver glow on the spiral stair.';
  return 'Pale light rises from the spiral stair beneath the keep.';
}
function sceneDescription(scene, flags) {
  switch(scene) {
    case 'crossroads': return 'The Hollow Road waits beneath dripping boughs. Mist curls left into the valley; a broken bridge lies right; black pines stand ahead.';
    case 'valley': return 'Cold mist slides over pale stones. '+bellDescription(flags)+' Reeds crowd the shallow water beside the path.';
    case 'bridge': { const b = bridgeState(flags); return `The broken bridge spans a roaring ravine. ${b.chain} ${b.slab} ${b.ogre} The Ashen Keep stands beyond.`; }
    case 'forest': return 'The Thornwood smells of rain and pine sap. Faint smoke rises from a hunter camp; tracks climb toward a watchtower above the pines.';
    case 'chapel': return 'Water laps against the chapel pews. Beneath a collapsed altar, an open silver reliquary ' + (flags.chapelRelic ? 'stands empty; its charm was taken.' : 'holds the silver moon charm.');
    case 'fortress': return 'A ruined throne room opens beneath cracked banners. '+spiralStair(flags)+' ' + (flags.vaultOpen ? 'The hatch beneath the throne is open.' : 'The hatch beneath the throne has a crescent-moon lock.');
    case 'camp': return 'Mara tends a fire, with charts of the night sky behind her. ' + (flags.stewUsed ? 'The stew pot is empty.' : 'A pot of stew rests beside her.');
    case 'tower': return 'A brass star chart points toward the unfamiliar third moon. A signal lantern hangs beside the stair. ' + (flags.towerSignal ? 'The lantern is burning.' : 'The lantern is unlit.');
    case 'sluice': return 'Beneath the chapel, water sings through a channel of fluted stone. A bronze wheel stands beside a line of carved marks. '+
      (flags.sluiceOpen?'The raised grate frames a stair to the Ashen Keep.':'An iron grate bars the stair to the Ashen Keep.');
    case 'vault': return flags.ending ? `The moon beacon's fate has been decided (${flags.ending}). It is quiet; water can be heard beyond the sealed walls.` : 'A moonlit mechanism hangs over a black pool. Three stone rings surround its empty lens. A tremor sends ripples across the water. Old instructions are carved into the wall.';
    default: return '';
  }
}

function environmentDescription(scene,flags) {
  const sensed={
    crossroads:'Damp bark and distant rain surround you. '+(currentBellState(flags)==='tolling'?'The bell sounds three deliberate notes from the valley.':bellDescription(flags)),
    valley:'The reeds rustle without wind. A cold current stirs the water beside the chapel.',
    bridge:'Water crashes in the ravine. '+(flags.ogre==='dead'?'No breathing comes from Gorren’s body.':
      flags.ogre==='fled'?'Gorren is gone; you hear no breathing from the toll landing.':
      'Gorren’s heavy breathing echoes through the stones.'),
    forest:'Pine needles crunch underfoot. A faint scent of smoke drifts downhill.',
    chapel:'Cold water laps against the chapel steps and pews.',
    fortress:'An icy breeze rises from beneath the throne, carrying the smell of old stone.',
    camp:(flags.stewUsed?'The empty stew pot cools beside the embers.':'You hear a spoon tap the stew pot.')+
      ' Beyond the fire, the forest is quiet.',
    tower:'The brass chart clicks faintly as its gears turn toward the night sky.',
    sluice:flags.sluiceOpen?'A draft from the open stair carries the smell of old ashes.':'A second, lower note comes from the channel each time a wave passes.',
    vault:flags.ending?'Water moves beyond the sealed walls. The moon beacon remains quiet.':
      'Water ripples in the black pool. A hum comes from the moonlit mechanism.'
  };
  return sensed[scene] || '';
}

function sceneEntities(scene, flags) {
  const count=remaining(flags),pile=crowns(count),label=pile[0].toUpperCase()+pile.slice(1);
  const e = (key,label,kind,aliases,description,capabilities,extra) => entity(scene,key,label,kind,aliases,description,capabilities,extra);
  switch(scene) {
    case 'crossroads': return [
      e('noise','Branch-snapping sound','sound',['noise','sound','snap','snapping','branch behind','something behind','behind me'],
        flags.noiseInvestigated ? 'The earlier branch snap came from an ivy-antlered deer. It appeared and departed into the trees; no creature is now established behind you.' :
        'A branch snapped behind you at the fork. Its source is not yet visible or identified.'),
      e('bell','Distant bell','sound',['bell','ringing','three notes'], (currentBellState(flags)==='tolling'?'Three bell notes come from the misty valley.':bellDescription(flags))+' The bell itself is not visible from the road.', [], {routeTarget:'route.valley'}),
      e('road','Road fork','object',['road','fork','path'], 'The road forks toward the misty valley, bridge and woodland trail.'),
      e('pines','Black pines','object',['pines','trees','woods','forest'], 'Black pines border the woodland trail ahead.', [], GROUP_REFERENCE),
      e('cover','Cover beside the dripping boughs','cover',['cover','boughs','branches','roadside'], 'Dripping boughs and the roadside trees offer nearby obstruction. Taking cover does not establish that a watcher cannot see you.', ['conceal'], GROUP_REFERENCE)
    ];
    case 'valley': return [
      e('reeds','Reeds beside the path','object',['reeds','reed','reed bed','reedbed','growth','marsh','rushes','stalk','stalks','stem','stems','gap','gaps','gaps between the stems'], flags.bowlTaken ?
        'Water runs through the hollow where you found the bowl.' : flags.reedsSearched ?
        'Reeds surround the shallow water and the cracked clay bowl, empty since you collected its three crowns.' : flags.reedsInspected ?
        count===3?'A cracked clay bowl rests at the waterline between the reeds. The three old crowns you spotted are still inside.':'The cracked bowl between the reeds still holds '+pile+'.' :
        'Reeds crowd the shallow water beside the path, with narrow gaps between their stems. Something stirs within them; no creature has been identified.', ['search'], GROUP_REFERENCE),
      e('water','Shallow valley water','object',['water','mud','pool','pond'], 'A cold current stirs the shallow water beside the chapel.',[],
        {detailFacts:[{id:'valley.current',text:'A cold current stirs the shallow water beside the chapel.'}]}),
      e('bell','Chapel bell','sound',['bell','ringing'], bellDescription(flags), [], {routeTarget:'route.chapel'}),
      e('chapel','Half-sunken chapel','object',['chapel','church','building'], 'The ruined chapel stands beyond the reeds, reachable along the established route.'),
      e('bowl','Cracked clay bowl','object',['bowl','clay bowl','cracked bowl','container'], flags.reedsSearched ?
        'The cracked clay bowl is empty; its three crowns were already taken.' :
        count===3?'Three old crowns lie in the cracked clay bowl you spotted at the waterline.':'The cracked clay bowl at the waterline holds '+pile+'.', ['take'], {visible:!flags.bowlTaken&&!!(flags.reedsInspected||flags.reedsSearched)}),
      e('coins',label,'item',['crowns','coins','money',pile.replace(' old',''),pile],
        count===3?'Three old crowns lie within reach in the cracked bowl. They have not been collected.':label+' '+(count===1?'remains':'remain')+' in the cracked bowl.', ['take'],
        {...COIN_REFERENCES,visible:!!flags.reedsInspected&&!flags.reedsSearched}),
      e('cover','Cover at the reeds','cover',['cover','reeds','rushes','growth'], 'The reeds provide local obstruction beside the shallow water. They do not guarantee concealment.', ['conceal'], GROUP_REFERENCE)
    ];
    case 'bridge': { const b=bridgeState(flags); return [
      e('chain','Hoist chain','object',['chain','iron chain','rusted chain','links','overhead',
        'above the ogre','over the ogre','above gorren','over gorren',
        "above the ogre's head","over the ogre's head",'above its head','over its head','above his head','over his head'],
        b.chain + (flags.bridgeInspected ? ' Its thick iron links are sound despite surface rust; an ordinary arrow cannot cut them.' : ''), ['shoot']),
      e('hoist','Bridge hoist and brake','object',['hoist','brake','crank','frame','purchase','tackle'], 'An old hoist stands over the east landing. ' + (flags.bridgeInspected ?
        (b.suspended ? 'Its four-part chain purchase bears the slab through a wooden brake assembly. ' :
         b.down ? 'Its four-part chain purchase is unloaded; the slab is down. ' :
         'The recorded hoist has a four-part chain purchase and wooden brake assembly; its current load is unknown. ') + b.peg : 'Its brake assembly can be examined.'), ['lower']),
      e('slab','Stone slab','object',['slab','stone slab','masonry','load'], b.slab + (flags.bridgeInspected && b.suspended ? ' The inspected load is roughly four hundred kilograms.' : ''), ['lower']),
      e('peg','Retaining peg','object',['peg','retaining peg','wooden peg'], b.peg, ['shoot','repair','release'], {visible:!!flags.bridgeInspected}),
      e('ogre',flags.ogre==='dead'?'Gorren’s body':'Gorren',''+(flags.ogre==='dead'?'body':'actor'),['ogre','gorren','guard','toll keeper','body'],b.ogre,
        b.present ? ['talk', ...(b.suspended?['warn']:[]), ...(flags.ogre==='guarding'?['pay','distract','shoot','attack','tell_story','sneak']:[])] : [],
        {visible:flags.ogre!=='fled' && (flags.ogre!=='dead' || (flags.bridgeSlab==='fallen' && flags.ogrePosition==='under-debris')),pronouns:['he','him','they','them','it']}),
      e('club','Gorren’s club','object',['club','iron-bound club',"gorren's club","ogre's club",'his club'],
        'Gorren carries an iron-bound club.',[],{visible:b.present,owner:'bridge.ogre'}),
      e('ravine','Ravine','object',['ravine','chasm','water','river','drop'], 'Water crashes below the stone bridge. The missing parapet is a side wall, not a missing section of the deck.', flags.ogre==='guarding'?['distract']:[]),
      e('stair','West abutment stair','object',['stair','stairs','steps','abutment'], 'The stone stair at the west abutment is damaged but usable and reaches the hoist frame.'),
      e('cover','Remaining stone parapet','cover',['cover','parapet','side wall','stone wall'], 'The remaining stone parapet offers obstruction beside the bridge deck. A missing stretch exposes the ravine; it is not a hole in the deck.', ['conceal'])
    ]; }
    case 'forest': return [
      e('tracks','Tracks toward the tower','object',['tracks','footprints','prints','trail of prints'], 'Tracks climb uphill toward a stone watchtower above the pines.', [], {...GROUP_REFERENCE,routeTarget:'route.tower'}),
      e('smoke','Camp smoke','object',['smoke','campfire','fire'], 'Faint smoke rises from a hunter camp downhill through the trees.', [], {routeTarget:'route.camp'}),
      e('pines','Pine trees','object',['pine','pines','tree','trees','branches'], 'Pines line the forest trail. An old pine can be climbed to look over the nearby camp and tower.', ['climb'], GROUP_REFERENCE),
      e('branch','Fallen ash branch','item',['branch','stick','wood','fallen branch'], flags.branchFound ?
        'The strong fallen branch was already gathered; it is not available to collect again.' :
        'Fallen wood lies along the trail. A straight ash branch can be gathered.', ['take'], {visible:!flags.branchFound}),
      e('cover','Cover between the pines','cover',['cover','pines','trees','trunks'], 'The pine trunks offer local cover along the trail. Whether anyone sees you is not established by crouching here.', ['conceal'], GROUP_REFERENCE)
    ];
    case 'chapel': return [
      e('altar','Collapsed altar','object',['altar','flooded altar'], 'A collapsed altar stands over the open silver reliquary. '+
        (flags.chapelRelic?'The reliquary is empty; the silver moon charm you took has not returned.':'The silver moon charm rests inside the reliquary.'), ['pray']),
      e('reliquary','Open silver reliquary','object',['reliquary','relic case','silver case'], flags.chapelRelic ? 'The open reliquary is empty. The charm you took has not returned.' : 'Its door hangs open, and the silver moon charm rests inside.'),
      e('charm','Silver moon charm','item',['charm','relic','silver charm','amulet','treasure'], 'The silver moon charm rests inside the open reliquary.', ['take'], {visible:!flags.chapelRelic}),
      e('bell','Chapel bell','object',['bell','bell tower'], 'The bell above the flooded chapel has no visible rope. Old letters are carved into the stone. '+bellDescription(flags), ['read']),
      e('water','Chapel water','object',['water','flood','steps'], 'Cold water laps against the steps and pews.'),
      e('cover','Chapel pew','cover',['cover','pew','pews'], 'A chapel pew offers nearby obstruction above the water. Its cover does not guarantee that you are unseen.', ['conceal'])
    ];
    case 'fortress': return [
      e('throne','Ruined throne','object',['throne','seat'], 'A ruined throne stands beneath cracked banners; writing is carved into its arm.', ['search','read']),
      e('hatch','Moon-locked hatch','object',['hatch','lock','door','keyhole'], flags.vaultOpen ? 'The hatch is already open; the existing stair descends to the vault.' : 'The hatch beneath the throne is closed and locked with a crescent-moon lock. It may be opened with the silver charm or forced at a cost.', ['open','force']),
      e('stair','Descending spiral stair','object',['stair','stairs','staircase','steps'], spiralStair(flags)+' The hatch controls access.',[],{routeTarget:'route.vault'}),
      e('banners','Cracked banners','object',['banner','banners'], 'Old cracked banners hang over the ruined throne room.', [], GROUP_REFERENCE),
      e('cover','Cover beside the throne','cover',['cover','throne','seat'], 'The bulk of the ruined throne offers local obstruction. Taking cover does not change whether the hatch is open.', ['conceal'])
    ];
    case 'camp': return [
      e('mara','Mara','actor',['mara','hunter','woman'], 'Mara tends the campfire with charts of the night sky nearby.', ['talk'], {pronouns:['she','her','they','them']}),
      e('fire','Campfire','object',['fire','campfire','embers'], 'Mara tends the fire at the forest clearing.'),
      e('charts','Night-sky charts','object',['charts','map','maps','sky chart'], 'Charts of the night sky lie behind Mara. Talking to her can establish what she is willing to share.', [], {...GROUP_REFERENCE,owner:'camp.mara'}),
      e('pot','Stew pot','object',['pot','stew pot'], flags.stewUsed ? 'The stew pot is empty; the serving was already used.' : 'A pot of stew rests beside Mara.', [], {owner:'camp.mara'}),
      e('stew','Mara’s stew','item',['stew','soup','food','meal'], 'Mara can serve the remaining stew.', ['eat'], {visible:!flags.stewUsed,owner:'camp.mara'}),
      e('cover','Cover at the forest edge','cover',['cover','trees','treeline','forest edge'], 'Trees border the camp clearing. Moving into their local cover does not establish that Mara failed to notice.', ['conceal'], GROUP_REFERENCE)
    ];
    case 'tower': return [
      e('chart','Brass star chart','object',['chart','star chart','brass chart','stars','alignment'], 'A brass star chart points toward the third moon. Its markings can be read.', ['read']),
      e('lantern','Signal lantern','object',['lantern','signal','lamp'], flags.towerSignal ? 'The signal lantern is already burning.' : 'An unlit signal lantern hangs beside the stair.', ['light']),
      e('stair','Tower stair','object',['stair','stairs','steps'], 'The tower stair runs beside the hanging signal lantern.'),
      e('cover','Cover beside the tower stair','cover',['cover','stair','stairs','stonework'], 'The stair and surrounding tower stonework offer local obstruction. They do not establish that you are unseen.', ['conceal'])
    ];
    case 'sluice': return [
      e('wheel','Bronze wheel','object',['bronze wheel','wheel','winch','handle'],flags.sluiceOpen?'The wheel is set against its stop. The grate is raised.':flags.sluiceJammed?'The wheel has caught on a tooth. It will only turn the other way.':'The bronze wheel sits between the water channel and the iron grate.'),
      e('marks','Carved marks','object',['marks','carving','carvings','masonry','glyphs','inscription','carved marks','arrows'],flags.sluiceStudied?'A clockwise spiral leads from a closed gate to an open arch.':'A spiral of marks is cut into the masonry at the wheel.',['read'],GROUP_REFERENCE),
      e('grate','Iron grate','object',['iron grate','grate','gate','bars'],flags.sluiceOpen?'The raised bars leave the water stair open.':'The iron bars block the stair to the keep. A chain leads back to the bronze wheel.'),
      e('cover','Stone pier','cover',['pier','pillar','stone pier','cover'],'The stone pier screens you from the stair.',['conceal'])
    ];
    case 'vault': return [
      e('beacon','Moon beacon','object',['beacon','mechanism','machine','device','power','moonlight','core'], flags.ending ? `The beacon's fate is already ${flags.ending}; another ending cannot be chosen here.` : 'The moonlit mechanism hangs over a black pool with three stone rings around an empty lens.', flags.ending?[]:['restore','seal','claim']),
      e('inscriptions','Wall inscriptions','object',['inscriptions','instructions','writing','runes','symbols','wall'], 'Old instructions are carved into the wall and explain the mechanism’s alignment.', ['read'], GROUP_REFERENCE),
      e('rings','Three stone rings','object',['rings','ring','stone rings'], flags.ending==='sealed' ? 'The three stone rings have been closed around the beacon.' : 'Three stone rings surround the beacon’s lens.', [], GROUP_REFERENCE),
      e('pool','Vault pool','object',['pool','water','black pool'], flags.ending==='restored' ? 'The pool cleared when the beacon was restored.' : 'Water lies beneath the mechanism; it was black before the beacon’s fate was decided.'),
      e('cover','Stone rings beside the beacon','cover',['cover','rings','stone rings'], 'The stone rings provide some local obstruction beside the mechanism; their open centers do not guarantee concealment.', ['conceal'], GROUP_REFERENCE)
    ];
    default: return [];
  }
}

export function getSceneAffordances(state) {
  const scene = typeof state?.scene==='string' && Object.hasOwn(LOCATIONS,state.scene) ? state.scene : null;
  if(!scene) return {scene:null,description:'',entities:[],capabilities:[],focus:null};
  const flags=state.flags || {};
  const description=sceneDescription(scene,flags);
  const entities=[
    {id:'here',label:'Current surroundings',kind:'context',aliases:['here','current surroundings','around me'],
      description:'The scene at the moment this step runs.',capabilities:[...PERCEPTION],visible:true},
    entity(scene,'scene',LOCATIONS[scene],'scene',['scene','surroundings','around','here'],description),
    entity(scene,'environment','Nearby environment','environment',['environment','air','ground','surroundings'],environmentDescription(scene,flags),[],
      scene==='valley'?{detailFacts:[{id:'valley.rustle',text:'The reeds rustle without wind.'},{id:'valley.current',text:'A cold current stirs the water beside the chapel.'}]}:{}),
    {id:'self',label:'Yourself',kind:'self',aliases:['self','myself','my body'],
      description:`You are at ${LOCATIONS[scene]}. Your recorded posture is ${flags.posture || 'standing'}.`+(flags.combatReady?' You are prepared defensively.':''),
      capabilities:['observe','stand','crouch','lie_down','ready','relax','rest'],visible:true},
    ...sceneEntities(scene,flags).filter(e=>!flags.bowlTaken||e.id!=='valley.coins'),
    ...(flags.bowlTaken&&remaining(flags)?[entity('valley','coins',crowns(remaining(flags)),'item',['coins','crowns','money'],
      'Your clay bowl holds '+crowns(remaining(flags))+'.',['take'],COIN_REFERENCES)]:[]),
    ...knownExits(state).map(destination=>({
      id:`route.${destination}`,label:LOCATIONS[destination],kind:'route',aliases:[...ROUTE_ALIASES[destination]],
      description:`An established route leads toward ${LOCATIONS[destination]}. `+
        (routeStatus(state,scene,destination)==='guarded'?'Gorren still blocks passage; approaching does not grant access.':
         routeStatus(state,scene,destination)==='locked'&&[scene,destination].includes('sluice')?'The iron grate bars the stair.':
         routeStatus(state,scene,destination)==='locked'?'The hatch is locked; travel cannot silently force it.':''),
      capabilities:[...PERCEPTION,'move'],visible:true,destination
    })),
    ...unique(Array.isArray(state.inventory)?state.inventory.filter(name=>typeof name==='string'):[]).map(name=>({
      id:inventoryTargetId(name),label:name,kind:'item',aliases:unique([name.toLowerCase(),...(flags.maraVouched&&name==='Charcoal star map'?['marked map','marked star map']:[]),...(inventoryDefinition(name)?.aliases||[])]),
      description:name==='Cracked clay bowl'?(remaining(flags)?'Your cracked clay bowl holds '+crowns(remaining(flags))+'.':'Your cracked clay bowl is empty.'):`You carry ${name}.`+(flags.readiedWeapon===inventoryTargetId(name)?' You hold it ready.':''),
      ...(inventoryDefinition(name)?.description?{inspection:`You carry ${name}. `+inventoryDefinition(name).description}:{}),
      ...(inventoryDefinition(name)?.reading?{reading:inventoryDefinition(name).reading}:{}),
      visible:true,owner:'self',...(Object.hasOwn(ITEM_REFERENCES,name)?ITEM_REFERENCES[name]:{}),
      capabilities:[...PERCEPTION,...(name==='Dried rations'?['eat']:[]),
        ...(inventoryDefinition(name)?.readyWeapon?['ready']:[]),
        ...(inventoryDefinition(name)?.reading?['read']:[]),
        ...(scene==='forest'&&name==='Sturdy branch'?['craft']:[])]
    }))
  ];
  const capabilityTargets=new Map();
  for(const item of entities) if(item.visible) for(const capability of item.capabilities) {
    if(!capabilityTargets.has(capability))capabilityTargets.set(capability,[]);
    capabilityTargets.get(capability).push(item.id);
  }
  const capabilities=[...capabilityTargets].map(([id,targetIds])=>({id,label:LABELS[id] || id,targetIds}));
  const storedFocus=flags.focusId;
  const focus=entities.some(item=>item.id===storedFocus&&item.visible) ? storedFocus :
    scene==='crossroads'&&!flags.noiseInvestigated ? 'crossroads.noise' : sceneTargetId(scene);
  return {scene,description,entities,capabilities,focus};
}

export function getSceneEntity(state,target) {
  return getSceneAffordances(state).entities.find(item=>item.id===target) || null;
}

// Authored close-examination results. These are resolved by the engine when
// the player examines a target, never supplied as optional undiscovered prose.
// Existing discovery bindings (hoist, charts, inscriptions) retain authority.
export function getSceneInspection(state,target){
  const flags=state.flags||{};
  if(['valley.bowl','valley.coins'].includes(target)&&flags.reedsInspected&&flags.crownsTaken&&!flags.reedsSearched)
    return 'The cracked bowl still holds '+crowns(remaining(flags))+'. You leave the rest in place.';
  switch(target){
    case 'crossroads.road':return 'The fork separates three routes: the valley path descends to the left, the broken bridge lies to the right, and the woodland trail runs ahead between the pines.';
    case 'crossroads.pines':return 'The trunks border the woodland trail. You can follow that opening into the forest without forcing your way through the branches.';
    case 'valley.water':return 'The water is shallow beside the path and moves in a cold current. The reeds obscure parts of its edge; examining the water alone does not reveal what is hidden between their stems.';
    case 'valley.chapel':return 'The established path reaches the half-sunken chapel beyond the reeds. You can approach its entrance without searching or crossing through the reed bed.';
    case 'valley.bowl':return flags.reedsSearched?'The bowl is cracked and empty. The three crowns you already collected have not returned.':
      flags.reedsInspected?'Three old crowns lie in the cracked bowl at the waterline, within reach. Looking at them leaves them in place.':null;
    case 'valley.coins':return flags.reedsInspected&&!flags.reedsSearched?'There are three old crowns in the bowl. You can collect them; they are not yet part of your carried money.':null;
    case 'bridge.ravine':return 'Through the gap in the parapet you can see the river breaking white against the rock far below. The deck continues across the ravine, but here there’s no wall between you and the drop.';
    case 'forest.smoke':return 'The smoke rises downhill from the hunter camp. Following the trail through the trees will take you toward its source.';
    case 'forest.pines':return 'One old pine offers a climbing route above the surrounding branches, with a view toward the nearby camp and watchtower.';
    case 'forest.branch':return flags.branchFound?null:'The fallen ash branch is straight and strong enough to gather. It remains on the ground until you pick it up.';
    case 'chapel.reliquary':return flags.chapelRelic?'The reliquary door still hangs open. Its empty interior confirms that the charm you took has not returned.':
      'The reliquary door already hangs open. The silver moon charm is accessible inside; there is no lock to force before taking it.';
    case 'chapel.altar':return flags.chapelRelic?'The collapsed altar stands above the now-empty reliquary. It remains a place to pray.':
      'The altar has collapsed over the open reliquary. The silver moon charm is reachable inside, and you can pray at the altar without taking it.';
    case 'fortress.hatch':return flags.vaultOpen?'The open hatch exposes the descending stair. Looking through the opening leaves you in the throne room.':
      'The hatch is shut. A crescent is cut into its lock.'+
      (state.inventory?.includes('Silver moon charm')?' It has the same curve as the silver moon charm in your pack.':'');
    case 'fortress.stair':return flags.vaultOpen?'The stair descends through the open hatch toward the vault. You can go down when you choose.':
      'The spiral stair descends beneath the throne, but the closed hatch blocks entry. Opening that hatch is the immediate obstacle.';
    case 'camp.stew':case 'camp.pot':return flags.stewUsed?'The pot has been emptied. Only the embers remain beside it.':
      'There is still a serving in Mara’s stew pot. She can offer you a meal here before you return to the forest.';
    case 'camp.charts':return 'The night-sky charts belong to Mara. Their connection to the unfamiliar sky gives you something specific to ask her about.';
    case 'tower.lantern':return flags.towerSignal?'The signal lantern is already burning beside the stair. Its light persists; there is no need to light it again.':
      'The signal lantern hangs unlit beside the stair, ready to be lit as a signal. Examining it leaves the flame out; the nearby brass star chart can be studied separately.';
    case 'sluice.wheel':return flags.sluiceOpen?'The wheel is at its stop. Its chain holds the grate up.':'Bronze teeth mesh with the chain above the grate. The carving beside the hub may show which way to turn it.';
    case 'vault.beacon':return flags.ending?'The beacon’s fate has already been decided. Examining it does not reopen that choice.':
      'The mechanism’s lens is empty and three stone rings surround it. The wall inscriptions offer a way to learn what those parts require before you commit to using it.';
    case 'vault.pool':return flags.ending==='restored'?'The pool is clear now. The restored beacon shines above it. You recovered the charm from its lens.':
      flags.ending?'The water lies beneath the quiet mechanism. Its fate has been decided; there is nothing further to collect from the pool.':
      'The dark water lies directly beneath the hanging mechanism. Its three rings and empty lens are above the surface; the wall inscriptions are a safer place to begin examining how it works.';
    default:return null;
  }
}

// These are constant authored commands, never model text. Presence in the
// catalog is a possible attempt, not permission to bypass inventory/quest gates.
function bindingFor(state,capability,target,catalog) {
  if(typeof capability!=='string'||typeof target!=='string')return null;
  if(!catalog.capabilities.some(item=>item.id===capability&&item.targetIds.includes(target)))return null;
  const scene=catalog.scene;
  let command=null,kind='action',risk='consequence';
  if(capability==='move'&&target.startsWith('route.')) {command=ROUTE_COMMANDS[target.slice(6)];kind='move';}
  if(capability==='talk') {command=target==='camp.mara'?'Speak to Mara':target==='bridge.ogre'?'Talk to the ogre':null;kind='talk';}
  const map={
    'search:valley.reeds':'Search the reeds', 'search:fortress.throne':'Search the throne',
    'read:fortress.throne':'Examine the throne', 'read:chapel.bell':'Study the bell',
    'read:sluice.marks':'Study the carved marks', 'read:tower.chart':'Read the star chart', 'read:vault.inscriptions':'Read the inscriptions',
    'take:forest.branch':'Collect a sturdy branch', 'take:chapel.charm':'Take the relic',
    'take:valley.bowl':'Take the bowl',
    'take:valley.coins':remaining(state.flags)===3?'Take the three crowns from the bowl':'Take the coins from the bowl',
    'eat:camp.stew':'Eat some stew', 'eat:inventory.dried_rations':'Eat dried rations',
    'pay:bridge.ogre':'Pay the ogre three crowns', 'warn:bridge.ogre':'Warn Gorren about the slab',
    'distract:bridge.ogre':'Throw a stone into the ravine', 'distract:bridge.ravine':'Throw a stone into the ravine',
    'shoot:bridge.chain':'Shoot the chain', 'shoot:bridge.peg':'Shoot the peg', 'shoot:bridge.ogre':'Shoot the ogre',
    'attack:bridge.ogre':'Attack the ogre', 'tell_story:bridge.ogre':'Tell the ogre a story',
    'sneak:bridge.ogre':'Sneak past the ogre', 'lower:bridge.hoist':'Lower the slab using the hoist',
    'lower:bridge.slab':'Lower the slab using the hoist', 'repair:bridge.peg':'Repair the retaining peg',
    'release:bridge.peg':'Release the peg', 'craft:inventory.sturdy_branch':'Craft a spear',
    'climb:forest.pines':'Climb a pine', 'light:tower.lantern':'Light the signal lantern',
    'pray:chapel.altar':'Pray at the altar', 'open:fortress.hatch':'Open the hatch', 'force:fortress.hatch':'Force the hatch',
    'restore:vault.beacon':'Restore the moon beacon', 'seal:vault.beacon':'Seal the moon beacon',
    'claim:vault.beacon':'Claim the moon beacon', 'rest:self':'Rest'
  };
  if(Object.hasOwn(map,`${capability}:${target}`))command=map[`${capability}:${target}`];
  if(capability==='observe') {
    const observations={
      'crossroads.noise':'Investigate the noise', 'bridge.chain':'Examine the chain',
      'bridge.hoist':'Examine the hoist', 'bridge.peg':'Examine the retaining peg',
      'bridge.slab':'Examine the slab', 'forest.tracks':'Inspect the tracks',
      'chapel.bell':'Study the bell', 'fortress.throne':'Examine the throne',
      'sluice.marks':'Study the carved marks', 'tower.chart':'Read the star chart', 'vault.inscriptions':'Read the inscriptions',
      'vault.rings':'Examine the rings'
    };
    if(Object.hasOwn(observations,target)){command=observations[target];kind='inspect';}
  }
  if(capability==='listen'&&scene==='crossroads'&&['crossroads.scene','crossroads.environment','crossroads.bell'].includes(target)) {
    command='Listen to the bell';kind='action';
  }
  if(!command)return null;
  if(['read','search'].includes(capability))kind='inspect';
  if(['pay','tell_story'].includes(capability))kind='talk';
  if(['attack','shoot','release','force','claim'].includes(capability))risk='harm';
  else if(['forest.tracks','fortress.throne'].includes(target)&&['observe','read','search'].includes(capability))risk='none';
  return {command,kind,risk,capability,target,contract:contractFor(state,capability,target,command)};
}

// These contracts describe existing authored operations. Their private effect
// records are engine metadata, not model-written patches. Only explicit public
// summaries are exported to the planner; undiscovered rewards stay private.
function contractFor(state,capability,target,command){
  const flags=state.flags||{},inventory=state.inventory||[];
  const contract={method:{id:capability,description:command,toolIds:[]},amount:null,
    movement:{mode:'stay',destination:null},effects:[],prerequisites:[],confirmation:command+'; remain here'};
  const method=(id,description,tools=[])=>{contract.method={id,description,toolIds:tools};};
  const effect=(value,publicText)=>contract.effects.push({...value,...(publicText?{publicText}:{})});
  const need=(value,publicText)=>contract.prerequisites.push({...value,...(publicText?{publicText}:{})});
  const item=(name,publicText=name)=>need({type:'inventory',item:name},'Carry '+publicText);
  const setFlag=(key,value,publicText)=>effect({type:'flag',key,value},publicText);
  const present=id=>need({type:'present_actor',id},'Actor must be present');
  const carriedMatching=pattern=>inventory.filter(name=>pattern.test(name)).map(inventoryTargetId);

  if(capability==='move'){
    const destination=target.slice(6);method('walk_route','Walk the established route to '+LOCATIONS[destination]);
    contract.movement={mode:'travel',destination};
    effect({type:'scene',destination},'Travel to '+LOCATIONS[destination]);
    effect({type:'local_context',posture:'standing',coverId:null,focusId:null});
    if([state.scene,destination].includes('sluice')&&[state.scene,destination].includes('fortress'))need({type:'flag',key:'sluiceOpen',value:true},'The iron grate must be raised');
    if(state.scene==='bridge'&&destination==='fortress')need({type:'passage',actor:'bridge.ogre'},'Gorren must allow passage or already be bypassed');
    if(state.scene==='fortress'&&destination==='vault'){
      need({type:'any',conditions:[{type:'flag',key:'vaultOpen',value:true},{type:'inventory',item:'Silver moon charm'}]},'Hatch must be open, or use the carried silver charm as its key');
      if(!flags.vaultOpen&&inventory.includes('Silver moon charm')){
        contract.method.toolIds=['inventory.silver_moon_charm'];
        contract.method.description+='; use the silver charm to open the lock';
        setFlag('vaultOpen',true,'Open the lock with the silver charm');
      }
    }
    contract.confirmation=contract.method.description;return contract;
  }
  if(capability==='open'){
    method('unlock_with_charm','Open the hatch with the silver moon charm',['inventory.silver_moon_charm']);
    if(!flags.vaultOpen){item('Silver moon charm');setFlag('vaultOpen',true,'Open the hatch without descending');}
    contract.confirmation=flags.vaultOpen?'The hatch is already open; remain in the throne room':
      'Unlock the hatch with the silver moon charm; keep the charm and remain in the throne room';
    return contract;
  }
  if(capability==='force'){
    method('sword_hilt_force','Break the hatch lock with the sword hilt',['inventory.rusty_sword']);
    item('Rusty sword');
    need({type:'flag',key:'vaultOpen',value:false},'Only a closed hatch needs forcing');
    if(!flags.vaultOpen){effect({type:'health',delta:-3,floor:1},'Lose up to 3 health, stopping at 1');setFlag('vaultOpen',true,'Open the hatch');}
    contract.confirmation=flags.vaultOpen?'The hatch is already open; no force or injury is needed':
      'Break the lock with your sword hilt; lose up to 3 health; remain in the throne room';
    return contract;
  }
  if(capability==='pay'){
    method('toll_payment','Pay Gorren the complete three-crown toll');contract.amount={value:3,unit:'crowns'};
    present('bridge.ogre');need({type:'resource',key:'gold',minimum:3},'Have at least 3 crowns');
    effect({type:'resource',key:'gold',delta:-3},'Spend 3 crowns');setFlag('ogre','paid','Gain permission to cross');setFlag('ogrePosition','clear');
    contract.confirmation='Pay Gorren 3 crowns for passage; remain at the bridge';return contract;
  }
  if(capability==='distract'){
    method('stone_throw','Throw a nearby stone into the ravine to distract Gorren');present('bridge.ogre');
    need({type:'flag',key:'ogre',value:'guarding'},'Gorren must still guard the bridge');
    setFlag('ogreDistracted',true,'Draw Gorren’s attention toward the ravine');
    contract.confirmation='Throw a stone into the ravine to distract Gorren; remain at the bridge';return contract;
  }
  if(capability==='warn'){
    method('spoken_warning','Point out the suspended slab and warn Gorren to move clear');present('bridge.ogre');
    need({type:'flag',key:'bridgeSlab',value:'suspended'},'The slab must still be suspended');
    setFlag('ogreWarned',true);setFlag('ogrePosition','clear','Gorren moves clear of the slab footprint');setFlag('ogreDistracted',false);
  }else if(capability==='sneak'){
    method('slip_past_guard','Slip past Gorren to the far side of the same bridge');present('bridge.ogre');
    contract.movement={mode:'local',destination:null};
    setFlag('ogre','evaded','Bypass Gorren');setFlag('bridgeApproach','east','Reach the east side of the bridge');
    contract.confirmation='Slip past Gorren to the east side of the bridge; do not enter the keep';
  }else if(capability==='lower'){
    method('controlled_hoist','Use the existing hoist and a control rope to lower the slab',['bridge.hoist',...carriedMatching(/\brope\b/i)]);
    need({type:'inventory_kind',kind:'rope'},'Carry a control rope');
    need({type:'flag',key:'bridgeInspected',value:true},'Inspect the hoist first');
    need({type:'flag',key:'bridgeSlab',value:'suspended'},'The slab must be suspended');
    need({type:'clear_landing'},'The landing must be clear of people');
    setFlag('bridgeSlab','lowered','Lower the slab onto the landing with the hoist bearing its weight');setFlag('bridgePeg','released');
  }else if(capability==='repair'){
    method('carve_replacement_peg','Carve a replacement peg from the sturdy branch using the sword',['inventory.sturdy_branch','inventory.rusty_sword']);
    item('Sturdy branch');item('Rusty sword');need({type:'unloaded_hoist'},'Lower the slab before replacing the peg');
    effect({type:'inventory',item:'Sturdy branch',delta:-1},'Use up the sturdy branch');setFlag('bridgePeg','repaired','Fit a sound replacement retaining peg');
  }else if(capability==='release'||capability==='shoot'&&target==='bridge.peg'){
    const shooting=capability==='shoot';
    method(shooting?'bow_shot':'hand_release',shooting?'Shoot the inspected split retaining peg with a bow and arrow':'Pull the inspected retaining peg from the brake',shooting?carriedMatching(/\bbow\b|^(?:iron |wooden |hunting )?arrow$/i):[]);
    need({type:'flag',key:'bridgeInspected',value:true},'Inspect the brake first');
    need({type:'flag',key:'bridgeSlab',value:'suspended'},'The slab must be suspended');
    if(shooting){need({type:'inventory_kind',kind:'bow'},'Carry a bow');need({type:'inventory_kind',kind:'arrow'},'Carry a usable arrow');need({type:'flag',key:'bridgePeg',value:'split'},'The inspected peg must still be split');effect({type:'inventory_kind',kind:'arrow',delta:-1},'Spend one arrow if a shot is made');}
    need({type:'acknowledged_hazard',hazard:'falling_slab'},'Explicitly accept the disclosed danger if Gorren remains underneath');
    setFlag('bridgeSlab','fallen','Drop the slab onto the east landing');setFlag('bridgePeg','released');
    effect({type:'hazard',hazard:'falling_slab',actor:'bridge.ogre'},'May kill a person in the load footprint');
    contract.confirmation=contract.method.description+'; drop the slab onto the landing, risking anyone beneath it';
  }else if(capability==='shoot'||capability==='attack'){
    const shooting=capability==='shoot';
    method(shooting?'bow_shot':'sword_strike',shooting?'Shoot one arrow from a carried bow':'Strike Gorren with the sword',shooting?carriedMatching(/\bbow\b|^(?:iron |wooden |hunting )?arrow$/i):['inventory.rusty_sword']);
    if(shooting){need({type:'inventory_kind',kind:'bow'},'Carry a bow');need({type:'inventory_kind',kind:'arrow'},'Carry a usable arrow');}
    else item('Rusty sword');
    if(target==='bridge.chain'){
      need({type:'material_limit',kind:'iron_links'},'An ordinary arrow cannot cut the sound iron links');
      contract.confirmation='Attempt a bow shot at the iron chain; ordinary arrows cannot cut it, so no shot is spent';
    }else{
      present('bridge.ogre');if(shooting)effect({type:'inventory_kind',kind:'arrow',delta:-1},'Spend one arrow');
      effect({type:'health',delta:-(4+(((flags.combatCount||0)+1)%4)),floor:1},'Risk injury in the exchange');
      setFlag('ogre','fled','Drive Gorren away if the authored attack resolves');setFlag('ogrePosition','away');
      effect({type:'counter',key:'combatCount',delta:1});
      contract.confirmation=contract.method.description+'; risk injury from his return attack';
    }
  }else if(capability==='take'){
    if(target==='valley.coins'){
      const n=remaining(flags);
      method('collect_visible_coins','Take '+crowns(n)+' from the bowl');
      contract.amount={value:n,unit:'crowns'};
      need({type:'flag',key:'reedsInspected',value:true},'The crowns must have been discovered');
      need({type:'flag',key:'reedsSearched',value:false},'The crowns must remain in the bowl');
      effect({type:'resource',key:'gold',delta:n},'Collect '+crowns(n));setFlag('reedsSearched',true);return contract;
    }
    const branch=target==='forest.branch',name=branch?'Sturdy branch':target==='valley.bowl'?'Cracked clay bowl':'Silver moon charm';
    method('take_item','Take the existing '+name.toLowerCase());contract.amount={value:1,unit:'item'};
    need({type:'available_target',target},'The item must still be available');effect({type:'inventory',item:name,delta:1},'Add the item to your pack');
    setFlag(branch?'branchFound':target==='valley.bowl'?'bowlTaken':'chapelRelic',true);
  }else if(capability==='craft'){
    method('carve_spear','Sharpen the sturdy branch into a spear with the sword',['inventory.sturdy_branch','inventory.rusty_sword']);
    item('Sturdy branch');item('Rusty sword');
    effect({type:'inventory',item:'Sturdy branch',delta:-1},'Use up the sturdy branch');effect({type:'inventory',item:'Ash-wood spear',delta:1},'Create one ash-wood spear');setFlag('spearCrafted',true);
  }else if(capability==='eat'){
    const stew=target==='camp.stew';method('eat_food',stew?'Eat the remaining serving of Mara’s stew':'Eat the carried dried rations');
    contract.amount={value:1,unit:stew?'serving':'ration'};
    if(stew){need({type:'flag',key:'stewUsed',value:false},'A serving must remain');setFlag('stewUsed',true,'Use up the serving');}
    else{item('Dried rations');effect({type:'inventory',item:'Dried rations',delta:-1},'Use up the carried rations');}
    effect({type:'health',delta:stew?8:5,ceiling:'maxHp'},'Recover up to '+(stew?8:5)+' health');
  }else if(capability==='rest'){
    method('tend_wounds','Pause and tend existing wounds');effect({type:'health',delta:5,ceiling:'maxHp'},'Recover up to 5 health without consuming food');
  }else if(capability==='talk'||capability==='tell_story'){
    present(target);method(capability==='talk'?'conversation':'tell_story',capability==='talk'?'Begin a conversation with the present person':'Tell Gorren a story to seek passage');
    effect({type:'speech',recipient:target},'Speak to the present person');
    if(capability==='tell_story')setFlag('ogre','charmed','Gorren may accept the story as passage payment');
    else if(target==='camp.mara'){
      setFlag('campMet',true);
      if(!flags.hunterMap){setFlag('hunterMap',true);effect({type:'inventory',item:'Charcoal star map',delta:1});}
    }
  }else if(capability==='search'){
    method('search_local','Search '+(target==='valley.reeds'?'among the visible reeds':'the visible throne')+' for clues');
    effect({type:'discovery',target},'May reveal finds through searching');
    if(target==='valley.reeds'){setFlag('reedsInspected',true);setFlag('reedsSearchPerformed',true);if(!flags.reedsSearched&&!flags.bowlTaken){setFlag('reedsSearched',true);effect({type:'resource',key:'gold',delta:remaining(flags)});}}
  }else if(capability==='climb'){
    method('climb_pine','Climb the existing pine to survey nearby landmarks');contract.movement={mode:'local',destination:null};
    effect({type:'viewpoint',target:'forest.pines'},'Gain a higher view of the nearby camp and tower');
  }else if(capability==='light'){
    method('light_lantern','Ignite the existing signal lantern');setFlag('towerSignal',true,'Light the signal lantern');
  }else if(capability==='pray'){
    method('pray_at_altar','Pray at the existing altar');setFlag('bellHeard',true,'Hear the authored response at the altar');
  }else if(['restore','seal','claim'].includes(capability)){
    method(capability+'_beacon',({restore:'Fit the silver charm and align the rings',seal:'Close the stone rings around the beacon',claim:'Take a shard from the beacon’s heart'})[capability],capability==='restore'?['inventory.silver_moon_charm']:[]);
    need({type:'flag',key:'ending',value:null},'No ending must already be chosen');
    if(capability==='restore'){
      item('Silver moon charm');need({type:'known_alignment'},'Learn the ring alignment from an established source');
    }
    setFlag('ending',({restore:'restored',seal:'sealed',claim:'claimed'})[capability],'Commit the beacon’s fate for this adventure');
    if(capability==='claim')effect({type:'inventory',item:'Dark moon shard',delta:1});
    contract.confirmation=contract.method.description+'; commit this ending, with no in-world reversal';
  }else{
    method(capability==='listen'?'listen':capability==='read'?'read':'examine',command);
    effect({type:'knowledge',target},'Learn only the authored information this examination makes available');
    if(target==='crossroads.noise')setFlag('noiseInvestigated',true);
    if(target.startsWith('bridge.'))setFlag('bridgeInspected',true);
    if(target==='tower.chart')setFlag('towerLore',true);
    if(target==='sluice.marks')setFlag('sluiceStudied',true);
    if(['vault.inscriptions','vault.rings'].includes(target))setFlag('alignmentLearned',true);
    if(target==='chapel.bell'||capability==='listen'&&state.scene==='crossroads')setFlag('bellHeard',true);
  }
  // Generic confirmations use the concrete method, not a broad capability name.
  if(contract.confirmation===command+'; remain here')contract.confirmation=contract.method.description+'; remain here';
  return contract;
}

export function getActionBinding(state,capability,target){
  return bindingFor(state,capability,target,getSceneAffordances(state));
}

export function actionContracts(state){
  const catalog=getSceneAffordances(state),operations=[];
  for(const capability of catalog.capabilities)for(const target of capability.targetIds){
    const binding=bindingFor(state,capability.id,target,catalog);if(!binding)continue;
    const c=binding.contract;
    operations.push({capability:capability.id,target,method:c.method.description,tools:[...c.method.toolIds],movement:c.movement.mode,
      ...(c.amount?{amount:{...c.amount}}:{}),...(c.movement.mode==='travel'?{destination:c.movement.destination}:{}),
      effects:c.effects.flatMap(e=>e.publicText?[e.publicText]:[]),requires:c.prerequisites.flatMap(p=>p.publicText?[p.publicText]:[]),
      confirm:c.confirmation});
  }
  return operations;
}
