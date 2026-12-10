// Public, state-dependent targets for the authored world. This module describes
// what an action can refer to; game.js remains the authority for its outcome.
// No generated narration is used as a source of entities or mechanical facts.

const LOCATIONS = Object.freeze({
  crossroads: 'The Hollow Road', valley: 'The Bell-Mist Valley', bridge: 'The Broken Bridge',
  forest: 'The Thornwood', chapel: 'The Sunken Chapel', fortress: 'The Ashen Keep',
  camp: "The Hunter's Camp", tower: 'The Starwatch Tower', vault: 'The Moon Vault'
});
export const AFFORDANCE_SCENES = Object.freeze(Object.keys(LOCATIONS));
const ROUTES = Object.freeze({
  crossroads: ['valley','bridge','forest'], valley: ['crossroads','chapel'],
  bridge: ['crossroads','fortress'], forest: ['crossroads','camp','tower'],
  chapel: ['valley'], fortress: ['bridge','vault'], camp: ['forest'],
  tower: ['forest'], vault: ['fortress']
});
const ROUTE_ALIASES = {
  crossroads: ['road','hollow road','crossroads'], valley: ['valley','mist','bell-mist valley'],
  bridge: ['bridge','broken bridge','old bridge'], forest: ['forest','woods','thornwood','woodland trail'],
  chapel: ['chapel','church','sunken chapel'], fortress: ['keep','fortress','ashen keep'],
  camp: ['camp','smoke','hunter camp'], tower: ['tower','watchtower','starwatch tower'],
  vault: ['vault','moon vault','undercroft','downstairs']
};
const ROUTE_COMMANDS = {
  crossroads: 'Walk to the Hollow Road', valley: 'Walk to the valley', bridge: 'Approach the bridge',
  forest: 'Walk to the forest', camp: 'Follow the smoke to camp', tower: 'Follow the tracks to the tower',
  chapel: 'Enter the chapel', fortress: 'Cross to the keep', vault: 'Descend to the vault'
};
const LABELS = {
  observe: 'Observe or examine', listen: 'Listen', peek: 'Peek from the current position',
  conceal: 'Attempt to hide behind cover', stand: 'Stand up', crouch: 'Crouch', lie_down: 'Lie down',
  move: 'Travel along a known route', talk: 'Talk to someone present', search: 'Search', read: 'Read',
  take: 'Take an available item', eat: 'Eat', pay: 'Pay the toll', warn: 'Warn about the suspended slab',
  distract: 'Throw a stone into the ravine', shoot: 'Attempt a shot', attack: 'Attack',
  lower: 'Lower with the existing hoist', repair: 'Replace the retaining peg', release: 'Release the retaining peg',
  tell_story: 'Tell a story', sneak: 'Try to slip past Gorren', craft: 'Make an ash-wood spear',
  climb: 'Climb a pine', light: 'Light the signal lantern', pray: 'Pray at the altar',
  force: 'Force the hatch', restore: 'Restore the beacon', seal: 'Seal the beacon',
  claim: 'Claim the beacon', rest: 'Rest and tend wounds'
};
const PERCEPTION = ['observe','listen','peek'];
const unique = values => [...new Set(values)];
export const sceneTargetId = scene => `${scene}.scene`;

function entity(scene, key, label, kind, aliases, description, capabilities = [], extra = {}) {
  const visible = extra.visible !== false;
  return {id: `${scene}.${key}`, label, kind, aliases: unique([key,label.toLowerCase(),...aliases]),
    description, capabilities: visible ? unique([...PERCEPTION,...capabilities]) : [], visible, ...extra};
}

const ITEM_IDS = {
  'Rusty sword': 'rusty_sword', 'Travel cloak': 'travel_cloak', 'Dried rations': 'dried_rations',
  'Sturdy branch': 'sturdy_branch', 'Ash-wood spear': 'ash_wood_spear', 'Silver moon charm': 'silver_moon_charm',
  'Charcoal star map': 'charcoal_star_map', 'Dark moon shard': 'dark_moon_shard'
};
const ITEM_ALIASES = {
  'Rusty sword': ['sword','blade'], 'Travel cloak': ['cloak','travel cloak'],
  'Dried rations': ['rations','ration','food'], 'Sturdy branch': ['branch','stick','wood'],
  'Ash-wood spear': ['spear'], 'Silver moon charm': ['charm','silver charm','relic','amulet'],
  'Charcoal star map': ['map','star map','charcoal map'], 'Dark moon shard': ['shard','moon shard']
};
export function inventoryTargetId(name) {
  if (Object.hasOwn(ITEM_IDS,name)) return `inventory.${ITEM_IDS[name]}`;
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
       flags.ogre === 'charmed' ? 'He accepted a story and allows passage.' :
       'You slipped past him earlier; he remains at the bridge.');
  const peg = !flags.bridgeInspected ? 'The brake must be examined before its retaining peg condition is known.' :
    flags.bridgePeg === 'split' ? 'The wooden retaining peg is split.' :
    flags.bridgePeg === 'repaired' ? 'A replacement wooden retaining peg has been fitted; the repair persists.' :
    flags.bridgePeg === 'released' ? 'The retaining peg has been released.' :
    'The retaining peg condition was not preserved in this save.';
  return {suspended,down,present,slab,chain,ogre,peg};
}

function sceneDescription(scene, flags) {
  switch(scene) {
    case 'crossroads': return 'The Hollow Road waits beneath dripping boughs. Mist curls left into the valley; a broken bridge lies right; black pines stand ahead.';
    case 'valley': return 'Cold mist slides over pale stones. A bell tolls from the half-sunken chapel. Reeds crowd the shallow water beside the path.';
    case 'bridge': { const b = bridgeState(flags); return `The broken bridge spans a roaring ravine. ${b.chain} ${b.slab} ${b.ogre} The Ashen Keep stands beyond.`; }
    case 'forest': return 'The Thornwood smells of rain and pine sap. Faint smoke rises from a hunter camp; tracks climb toward a watchtower above the pines.';
    case 'chapel': return 'Water laps against the chapel pews. Beneath a collapsed altar, an open silver reliquary ' + (flags.chapelRelic ? 'stands empty; its charm was taken.' : 'holds the silver moon charm.');
    case 'fortress': return 'A ruined throne room opens beneath cracked banners. Pale light leaks from a descending spiral stair. ' + (flags.vaultOpen ? 'The hatch beneath the throne is open.' : 'The hatch beneath the throne has a crescent-moon lock.');
    case 'camp': return 'Mara tends a fire, with charts of the night sky behind her. ' + (flags.stewUsed ? 'The stew pot is empty.' : 'A pot of stew rests beside her.');
    case 'tower': return 'A brass star chart points toward the unfamiliar third moon. A signal lantern hangs beside the stair. ' + (flags.towerSignal ? 'The lantern is burning.' : 'The lantern is unlit.');
    case 'vault': return flags.ending ? `The moon beacon's fate has been decided (${flags.ending}). It is quiet; water can be heard beyond the sealed walls.` : 'A moonlit mechanism hangs over a black pool. Three stone rings surround its empty lens. Old instructions are carved into the wall.';
    default: return '';
  }
}

function environmentDescription(scene,flags) {
  const sensed={
    crossroads:'Damp bark and distant rain surround you. The bell sounds three deliberate notes from the valley.',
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
    vault:flags.ending?'Water moves beyond the sealed walls. The moon beacon remains quiet.':
      'Water ripples in the black pool. A hum comes from the moonlit mechanism.'
  };
  return sensed[scene] || '';
}

function sceneEntities(scene, flags) {
  const e = (key,label,kind,aliases,description,capabilities,extra) => entity(scene,key,label,kind,aliases,description,capabilities,extra);
  switch(scene) {
    case 'crossroads': return [
      e('noise','Branch-snapping sound','sound',['noise','sound','snap','snapping','branch behind','something behind','behind me'],
        flags.noiseInvestigated ? 'The earlier branch snap came from an ivy-antlered deer. It appeared and departed into the trees; no creature is now established behind you.' :
        'A branch snapped behind you at the fork. Its source is not yet visible or identified.'),
      e('bell','Distant bell','sound',['bell','ringing','three notes'], 'Three bell notes come from the misty valley. The bell itself is not visible from the road.'),
      e('road','Road fork','object',['road','fork','path'], 'The road forks toward the misty valley, bridge and woodland trail.'),
      e('pines','Black pines','object',['pines','trees','woods','forest'], 'Black pines border the woodland trail ahead.'),
      e('cover','Cover beside the dripping boughs','cover',['cover','boughs','branches','roadside'], 'Dripping boughs and the roadside trees offer nearby obstruction. Taking cover does not establish that a watcher cannot see you.', ['conceal'])
    ];
    case 'valley': return [
      e('reeds','Reeds beside the path','object',['reeds','growth','marsh','rushes'], flags.reedsSearched ?
        'Reeds surround the shallow water and an already-searched, empty cracked clay bowl.' :
        'Reeds crowd the shallow water beside the path. Something stirs within them; no creature has been identified.', ['search']),
      e('water','Shallow valley water','object',['water','mud','pool','pond'], 'A cold current stirs the shallow water beside the chapel.'),
      e('bell','Chapel bell','sound',['bell','ringing'], 'A bell tolls from the half-sunken chapel.'),
      e('chapel','Half-sunken chapel','object',['chapel','church','building'], 'The ruined chapel stands beyond the reeds, reachable along the established route.'),
      e('bowl','Cracked clay bowl','object',['bowl','clay bowl'], 'The cracked clay bowl is empty; its three crowns were already taken.', [], {visible:!!flags.reedsSearched}),
      e('cover','Cover at the reeds','cover',['cover','reeds','rushes','growth'], 'The reeds provide local obstruction beside the shallow water. They do not guarantee concealment.', ['conceal'])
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
        {visible:flags.ogre!=='fled' && (flags.ogre!=='dead' || (flags.bridgeSlab==='fallen' && flags.ogrePosition==='under-debris'))}),
      e('ravine','Ravine','object',['ravine','chasm','water','river','drop'], 'Water crashes below the stone bridge. The missing parapet is a side wall, not a missing section of the deck.', flags.ogre==='guarding'?['distract']:[]),
      e('stair','West abutment stair','object',['stair','stairs','steps','abutment'], 'The stone stair at the west abutment is damaged but usable and reaches the hoist frame.'),
      e('cover','Remaining stone parapet','cover',['cover','parapet','side wall','stone wall'], 'The remaining stone parapet offers obstruction beside the bridge deck. A missing stretch exposes the ravine; it is not a hole in the deck.', ['conceal'])
    ]; }
    case 'forest': return [
      e('tracks','Tracks toward the tower','object',['tracks','footprints','prints','trail of prints'], 'Tracks climb uphill toward a stone watchtower above the pines.'),
      e('smoke','Camp smoke','object',['smoke','campfire','fire'], 'Faint smoke rises from a hunter camp downhill through the trees.'),
      e('pines','Pine trees','object',['pine','pines','tree','trees','branches'], 'Pines line the forest trail. An old pine can be climbed to look over the nearby camp and tower.', ['climb']),
      e('branch','Fallen ash branch','item',['branch','stick','wood','fallen branch'], flags.branchFound ?
        'The strong fallen branch was already gathered; it is not available to collect again.' :
        'Fallen wood lies along the trail. A straight ash branch can be gathered.', ['take'], {visible:!flags.branchFound}),
      e('cover','Cover between the pines','cover',['cover','pines','trees','trunks'], 'The pine trunks offer local cover along the trail. Whether anyone sees you is not established by crouching here.', ['conceal'])
    ];
    case 'chapel': return [
      e('altar','Collapsed altar','object',['altar','flooded altar'], 'A collapsed altar stands over the open silver reliquary. '+
        (flags.chapelRelic?'The reliquary is empty; the silver moon charm you took has not returned.':'The silver moon charm rests inside the reliquary.'), ['pray']),
      e('reliquary','Open silver reliquary','object',['reliquary','relic case','silver case'], flags.chapelRelic ? 'The open reliquary is empty. The charm you took has not returned.' : 'Its door hangs open, and the silver moon charm rests inside.'),
      e('charm','Silver moon charm','item',['charm','relic','silver charm','amulet','treasure'], 'The silver moon charm rests inside the open reliquary.', ['take'], {visible:!flags.chapelRelic}),
      e('bell','Chapel bell','object',['bell','bell tower'], 'The bell above the flooded chapel has no visible rope. Old letters are carved into the stone.', ['read']),
      e('water','Chapel water','object',['water','flood','steps'], 'Cold water laps against the steps and pews.'),
      e('cover','Chapel pew','cover',['cover','pew','pews'], 'A chapel pew offers nearby obstruction above the water. Its cover does not guarantee that you are unseen.', ['conceal'])
    ];
    case 'fortress': return [
      e('throne','Ruined throne','object',['throne','seat'], 'A ruined throne stands beneath cracked banners; writing is carved into its arm.', ['search','read']),
      e('hatch','Moon-locked hatch','object',['hatch','lock','door','keyhole'], flags.vaultOpen ? 'The hatch is already open; the existing stair descends to the vault.' : 'A hatch beneath the throne has a crescent-moon lock. It may be opened with the silver charm or forced at a cost.', ['force']),
      e('stair','Descending spiral stair','object',['stair','stairs','staircase','steps'], 'Pale light rises from the spiral stair beneath the keep. The hatch controls access.'),
      e('banners','Cracked banners','object',['banner','banners'], 'Old cracked banners hang over the ruined throne room.'),
      e('cover','Cover beside the throne','cover',['cover','throne','seat'], 'The bulk of the ruined throne offers local obstruction. Taking cover does not change whether the hatch is open.', ['conceal'])
    ];
    case 'camp': return [
      e('mara','Mara','actor',['mara','hunter','woman'], 'Mara tends the campfire with charts of the night sky nearby.', ['talk']),
      e('fire','Campfire','object',['fire','campfire','embers'], 'Mara tends the fire at the forest clearing.'),
      e('charts','Night-sky charts','object',['charts','map','maps','sky chart'], 'Charts of the night sky lie behind Mara. Talking to her can establish what she is willing to share.'),
      e('pot','Stew pot','object',['pot','stew pot'], flags.stewUsed ? 'The stew pot is empty; the serving was already used.' : 'A pot of stew rests beside Mara.'),
      e('stew','Mara’s stew','item',['stew','soup','food','meal'], 'Mara can serve the remaining stew.', ['eat'], {visible:!flags.stewUsed}),
      e('cover','Cover at the forest edge','cover',['cover','trees','treeline','forest edge'], 'Trees border the camp clearing. Moving into their local cover does not establish that Mara failed to notice.', ['conceal'])
    ];
    case 'tower': return [
      e('chart','Brass star chart','object',['chart','star chart','brass chart','stars','alignment'], 'A brass star chart points toward the third moon. Its markings can be read.', ['read']),
      e('lantern','Signal lantern','object',['lantern','signal','lamp'], flags.towerSignal ? 'The signal lantern is already burning.' : 'An unlit signal lantern hangs beside the stair.', ['light']),
      e('stair','Tower stair','object',['stair','stairs','steps'], 'The tower stair runs beside the hanging signal lantern.'),
      e('cover','Cover beside the tower stair','cover',['cover','stair','stairs','stonework'], 'The stair and surrounding tower stonework offer local obstruction. They do not establish that you are unseen.', ['conceal'])
    ];
    case 'vault': return [
      e('beacon','Moon beacon','object',['beacon','mechanism','machine','device','power','moonlight','core'], flags.ending ? `The beacon's fate is already ${flags.ending}; another ending cannot be chosen here.` : 'The moonlit mechanism hangs over a black pool with three stone rings around an empty lens.', flags.ending?[]:['restore','seal','claim']),
      e('inscriptions','Wall inscriptions','object',['inscriptions','instructions','writing','runes','symbols','wall'], 'Old instructions are carved into the wall and explain the mechanism’s alignment.', ['read']),
      e('rings','Three stone rings','object',['rings','ring','stone rings'], flags.ending==='sealed' ? 'The three stone rings have been closed around the beacon.' : 'Three stone rings surround the beacon’s lens.'),
      e('pool','Vault pool','object',['pool','water','black pool'], flags.ending==='restored' ? 'The pool cleared when the beacon was restored.' : 'Water lies beneath the mechanism; it was black before the beacon’s fate was decided.'),
      e('cover','Stone rings beside the beacon','cover',['cover','rings','stone rings'], 'The stone rings provide some local obstruction beside the mechanism; their open centers do not guarantee concealment.', ['conceal'])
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
    entity(scene,'environment','Nearby environment','environment',['environment','air','ground','surroundings'],environmentDescription(scene,flags)),
    {id:'self',label:'Yourself',kind:'self',aliases:['self','myself','my body'],
      description:`You are at ${LOCATIONS[scene]}. Your recorded posture is ${flags.posture || 'standing'}.`,
      capabilities:['observe','stand','crouch','lie_down','rest'],visible:true},
    ...sceneEntities(scene,flags),
    ...ROUTES[scene].map(destination=>({
      id:`route.${destination}`,label:LOCATIONS[destination],kind:'route',aliases:[...ROUTE_ALIASES[destination]],
      description:`An established route leads toward ${LOCATIONS[destination]}. `+
        (scene==='bridge'&&destination==='fortress'&&flags.ogre==='guarding'?'Gorren still blocks passage; approaching does not grant access.':
         scene==='fortress'&&destination==='vault'&&!flags.vaultOpen&&!flags.chapelRelic?'The hatch is locked; travel cannot silently force it.':''),
      capabilities:[...PERCEPTION,'move'],visible:true,destination
    })),
    ...unique(Array.isArray(state.inventory)?state.inventory.filter(name=>typeof name==='string'):[]).map(name=>({
      id:inventoryTargetId(name),label:name,kind:'item',aliases:unique([name.toLowerCase(),...(Object.hasOwn(ITEM_ALIASES,name)?ITEM_ALIASES[name]:[])]),
      description:`You carry ${name}.`,visible:true,
      capabilities:[...PERCEPTION,...(name==='Dried rations'?['eat']:[]),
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

// These are constant authored commands, never model text. Presence in the
// catalog is a possible attempt, not permission to bypass inventory/quest gates.
export function getActionBinding(state,capability,target) {
  if(typeof capability!=='string'||typeof target!=='string')return null;
  const catalog=getSceneAffordances(state);
  if(!catalog.capabilities.some(item=>item.id===capability&&item.targetIds.includes(target)))return null;
  const scene=catalog.scene;
  let command=null,kind='action',risk='consequence';
  if(capability==='move'&&target.startsWith('route.')) {command=ROUTE_COMMANDS[target.slice(6)];kind='move';}
  if(capability==='talk') {command=target==='camp.mara'?'Speak to Mara':target==='bridge.ogre'?'Talk to the ogre':null;kind='talk';}
  const map={
    'search:valley.reeds':'Search the reeds', 'search:fortress.throne':'Search the throne',
    'read:fortress.throne':'Examine the throne', 'read:chapel.bell':'Study the bell',
    'read:tower.chart':'Read the star chart', 'read:vault.inscriptions':'Read the inscriptions',
    'take:forest.branch':'Collect a sturdy branch', 'take:chapel.charm':'Take the relic',
    'eat:camp.stew':'Eat some stew', 'eat:inventory.dried_rations':'Eat dried rations',
    'pay:bridge.ogre':'Pay the ogre three crowns', 'warn:bridge.ogre':'Warn Gorren about the slab',
    'distract:bridge.ogre':'Throw a stone into the ravine', 'distract:bridge.ravine':'Throw a stone into the ravine',
    'shoot:bridge.chain':'Shoot the chain', 'shoot:bridge.peg':'Shoot the peg', 'shoot:bridge.ogre':'Shoot the ogre',
    'attack:bridge.ogre':'Attack the ogre', 'tell_story:bridge.ogre':'Tell the ogre a story',
    'sneak:bridge.ogre':'Sneak past the ogre', 'lower:bridge.hoist':'Lower the slab using the hoist',
    'lower:bridge.slab':'Lower the slab using the hoist', 'repair:bridge.peg':'Repair the retaining peg',
    'release:bridge.peg':'Release the peg', 'craft:inventory.sturdy_branch':'Craft a spear',
    'climb:forest.pines':'Climb a pine', 'light:tower.lantern':'Light the signal lantern',
    'pray:chapel.altar':'Pray at the altar', 'force:fortress.hatch':'Force the hatch',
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
      'tower.chart':'Read the star chart', 'vault.inscriptions':'Read the inscriptions',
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
  return {command,kind,risk,capability,target};
}
