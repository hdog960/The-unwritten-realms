// Local perception choices expose intents, never the results of unmade
// observations. Each command uses the ordinary resolver. The anchor only
// checks for a plausible referent after interpretation, never authorizes it.
const bell=/\b(?:bells?|chimes?|tolls?|ring(?:s|ing)?|chiming|tolling|peal|notes?|echo|clang|bong|ding|sound)\b/i;
const behind=/\b(?:back|behind|rear|shoulder|turn|spin|wheel|pivot|round|around|six|twig|branch|sticks?|crack(?:ed|ing)?|snap(?:ped|ping)?|noises?|sounds?|rustl\w*|racket|disturbance|commotion|source|footsteps?|steps?|approach\w*|follow\w*|pursu\w*|mov\w*|stalk\w*|creep\w*|sneak\w*|movement|ferns?|deer|animal|creature|whoever|whatever)\b/i;
const tracks=/\b(?:\w*prints?|tracks?|boots?|heels?|toes?|hooves?|hoof\w*|marks?|traces?|impressions?|signs?|trail|earth|dirt|mud|ground|soil|fresh\w*|ages?|old|recent\w*)\b/i;
const water=/\b(?:water\w*|current|flow\w*|foam|bubbles?|stream|ripples?|waves?|shallows?|surface|flood\w*|river|pool|edd(?:y|ies)|bank|drift\w*|undertow|liquid)\b/i;
// A player can imitate a sound without naming its source. Keep these
// cues on the listening choices only. They imply no visual discovery.
const liquidSound=/\b(?:(?:gulp|slurp)(?:s|ing)?|glug(?:s|ging)?|(?:gurg|trick|bubb)l(?:e|es|ing)|(?:slosh|splash)(?:es|ing)?|(?:lap|drip)(?:s|ping)?)\b/i;
const bellSound=/\b(?:peal|clang|ding|bong)(?:s|ing)?\b/i;
const leafSound=/\b(?:swish(?:es|ing)?|rustl(?:e|es|ing))\b/i;
const reeds=/\b(?:reeds?|reedbed|rushes|stalks?|stems?|grass\w*|gaps?|plants?|growth|vegetation|roots?|rustl\w*|movement|mov\w*|stirr?\w*|shak\w*|sway\w*|bulrushes|canes|fronds?|tufts?|blades?|thicket|shimmer\w*|glint\w*|waterline|creature|animal|lurking|hiding)\b/i;
const smell=/\b(?:smell\w*|whiff|nostrils?|breathe?|inhale|air|wind|perfume|inhal\w*|bouquet|pong|scent\w*|aroma|fragrance|odou?r|sniff\w*|nose|waft\w*|breeze|reek\w*)\b/i;
const caseOrContents=/\b(?:reliquary|case|chest|box|coffer|container|silver|relic|trinket|jewel\w*|locket|charm|amulet|pendant|talisman|treasure|inside|contents?)\b/i;
const chart=/\b(?:chart\w*|diagram\w*|stars?|maps?|astrolabe|brass|gears?|instrument|device|machine|align\w*|rings?|sk(?:y|ies)|heavens|constellations?|moon\w*|disc|disk|mark\w*|symbols?|line|settings?|writing)\b/i;
const below=/\b(?:below|ravine|drop|fall|down|under\w*|beneath|gap|edge|side|wall|railing|rail|break|parapet|chasm|gorge|abyss|water|river|spray|rapids|depths?)\b/i;
const stairs=/\b(?:stair\w*|steps?|abutment|landing|stairwell|stairway|staircase)\b/i;
const writing=/\b(?:\w*script\w*|engraving\w*|letters?|writing|words?|text|symbols?|message|marks?|runes?|carv\w*|written|read\w*|etch\w*)\b/i;
const anyOf=(...anchors)=>new RegExp(anchors.map(a=>a.source).join('|'),'i');
const method={look:'observe',peek:'peek',search:'search',listen:'listen',smell:'observe',read:'read',wait:'wait'};

export function senseOptions(s,entities){
  const {scene,flags}=s;
  const choices=[];
  function add(id,kind,subject,command,label,anchor){
    const target=subject.includes('.')?subject:scene+'.'+subject;
    const op=method[kind];
    if(!entities.some(e=>e.id===target&&e.visible&&e.capabilities.includes(op==='wait'?'observe':op)))return;
    choices.push({id,kind,command,label,anchor,ops:[op+' '+target]});
  }
  add('survey','look','scene','Look around','general visual survey of surroundings',/\b(?:around|area|about|surround\w*|nearby|vicinity|scene|room|landscape|here|everything|see|sight|view|scan|survey|options?|exits?|where)\b/i);
  add('wait_watch','wait',scene==='crossroads'?'noise':'environment','Wait and watch','wait in place and watch for developments',/\b(?:wait\w*|patient\w*|pause|still|freeze|unfold\w*|emerge\w*|appears?|happen\w*|watch\w*|linger|hold|bide|hunker|stay|remain|quiet\w*|motionless|moment|minutes?|beats?)\b/i);
  if(scene!=='crossroads')
    add('hear_area','listen','scene','Listen','listen to the surroundings in general',/\b(?:hear\w*|listen\w*|ears?|sound\w*|noises?|audible|silence|quiet|around|nearby)\b/i);
  switch(scene){
    case 'crossroads':
      add('hear_snap','listen','noise','Listen behind me','listen for a snap or rustle behind me without looking',anyOf(behind,leafSound,/\b(?:hear|listen|ears?|breath|silent|still|freeze|crunch(?:es|ing)?)\b/));
      add('look_back','look','noise','Look over my shoulder','look behind for what made the snap',behind);
      add('hear_bell','listen','bell','Listen for the bell','listen for distant bell chimes down the left path',anyOf(bell,bellSound));
      add('smell_road','smell','road','Smell the air','smell air at road fork',smell);
      add('study_fork','look','road','Inspect the road','inspect road and branches of path',/\b(?:road\w*|paths?|fork\w*|options?|routes?|turns?|trails?|directions?|ways?|junction|crossroads)\b/i);
      add('study_pines','look','pines','Inspect the trees','study woods ahead',/\b(?:pines?|trees?|forest|woods?|woodland|grove|trunks?|ahead|branches|woodline)\b/i);
      add('view_bridge','look','route.bridge','Look at the bridge from here','view distant bridge from here',/\b(?:bridge|crossing|span|right|stonework|parapet)\b/i);
      add('view_keep','look','road','Look at the keep from here','view distant keep from here',/\b(?:keep|fortress|castle|battlements?|stronghold|citadel|ruins?|beyond)\b/i);
      if(flags.noiseInvestigated)
        add('find_tracks','look','road','Inspect the hoofprints','inspect marks left by the departed animal',anyOf(tracks,/\b(?:deer|animal|stood|standing|left|leave|trail)\b/));
      break;
    case 'forest':
      add('study_tracks','look','tracks','Inspect the tracks. Are they fresh?','study footprints, age and direction of travel',tracks);
      add('age_tracks','look','tracks','Inspect the tracks. Are they fresh?','tell how recently someone walked here and which direction',anyOf(tracks,/\b(?:ago|minutes?|hours?|days?|time|long|far|warm|cold)\b/));
      add('study_smoke','look','smoke','Inspect the smoke','trace smoke visually to its source',/\b(?:smoke|smoky|plume|camp\w*|fire|haze|wisps?|downhill)\b/i);
      add('smell_forest','smell','smoke','Smell the air','smell air and smoke',anyOf(smell,/\b(?:smoke|smoky|plume|fire|campfire)\b/));
      add('study_trees','look','pines','Inspect the pines','study trees without climbing',/\b(?:pines?|trees?|trunks?|wood\w*|branches|canopy|climb\w*)\b/i);
      add('view_branch','look','branch','Inspect the branch','inspect fallen wood in place',/\b(?:branch|wood|stick|limb|bough|ash|pole|staff|fallen|log|timber|deadwood|deadfall|firewood)\b/i);
      break;
    case 'valley':
      add('hear_water','listen','water','Listen to the current','listen for water flowing or splashing beside the path',anyOf(water,liquidSound));
      add('hear_reeds','listen','reeds','Listen to the reeds','listen for rustling or movement among reed stems',anyOf(reeds,leafSound));
      add('glance_reeds','peek','reeds','Peek at the reeds','brief or distant glimpse of reeds',reeds);
      add('study_reeds','look','reeds','Inspect the reeds','look closely through reeds without contact',reeds);
      add('part_reeds','search','reeds','Part the reeds without taking anything','physically part or search reeds, take nothing',reeds);
      add('view_current','look','water','Watch the current','trace flow visually, no contact',anyOf(water,/\b(?:direction|bend\w*|lean\w*|way|drain\w*)\b/));
      add('view_water','look','water','Inspect the water','inspect shallows without touching',water);
      add('hear_bell','listen','bell','Listen for the bell','listen for the nearby chapel bell ringing',anyOf(bell,bellSound));
      add('view_chapel','look','chapel','Inspect the chapel','view chapel from outside',/\b(?:chapel|church|ruin\w*|building|temple|sunken|structure|sanctuary)\b/i);
      add('view_bowl','look','bowl','Inspect the bowl','inspect stationary bowl and contents',/\b(?:bowl|vessel|clay|pottery|dish|container|coins?|crowns?|money|treasure|contents?|inside)\b/i);
      break;
    case 'camp':
      add('smell_camp','smell',flags.stewUsed?'fire':'pot','Smell the air','identify food or cooking smells around the fire',anyOf(smell,/\b(?:stew|food|pot|cooking|meal|supper|cook\w*|soup|fire|smoke|dinner|broth|onion\w*)\b/));
      add('view_pot','look','pot','Inspect the pot','look at the pot and how much food remains',/\b(?:stew|pot|meal|supper|food|soup|dinner|cooking|broth|ration\w*|serving|cauldron)\b/i);
      add('view_charts','look','charts','Inspect the charts','view hunter’s own charts',chart);
      add('view_fire','look','fire','Inspect the fire','inspect campfire',/\b(?:flames?|embers?|fire|campfire|coals?|sparks?)\b/i);
      add('view_hunter','look','mara','Inspect the hunter','observe hunter silently',/\b(?:mara|hunt\w*|woman|lady|she|her)\b/i);
      break;
    case 'bridge':
      add('view_brake','look','hoist','Inspect the brake','inspect hoist or brake condition',/\b(?:brake\w*|hoist|gear\w*|mechanism|winch|machine\w*|crank|frame|purchase|tackle|rig\w*|apparatus|assembly|pulley\w*|levers?)\b/i);
      add('view_chain','look','chain','Inspect the chain','inspect load-bearing chain',/\b(?:chain\w*|links?|rust\w*|iron|overhead|above)\b/i);
      add('view_slab','look','slab','Inspect the slab','inspect stone slab and its position',/\b(?:slab|block|stone|load|masonry|weight|overhead|above)\b/i);
      add('view_peg','look','peg','Inspect the peg','inspect retaining peg',/\b(?:pegs?|pin|retainer|retaining|wedge)\b/i);
      add('look_down','look','ravine','Inspect the ravine','look down through gap over bridge edge',below);
      add('hear_river','listen','ravine','Listen to the water','listen for rushing water in the ravine below the bridge',anyOf(below,liquidSound,/\b(?:roar(?:s|ing)?|rumbl(?:e|es|ing)|rush(?:ing)?|thunder(?:s|ing)?)\b/));
      add('view_wall','look','cover','Inspect the parapet','inspect remaining parapet for cover',/\b(?:parapet|cover|wall|railing|rail|shelter)\b/i);
      add('view_stair','look','stair','Inspect the stair','inspect abutment stair',stairs);
      add('view_ogre','look','ogre','Inspect Gorren','observe Gorren without interacting',/\b(?:gorren|ogre|tollkeeper|giant|keeper|guard|him|he|fellow|collector)\b/i);
      break;
    case 'chapel': {
      const altar=/\b(?:altar|stone|pews?|rubble|collapse\w*|under\w*|beneath|below|ruins?)\b/i;
      add('hear_water','listen','water','Listen to the water','locate lapping or gurgling water by ear near the pews',anyOf(water,altar,liquidSound,/\bhollow\b/));
      add('view_altar','look','altar','Inspect the altar','inspect collapsed altar',altar);
      add('view_case','look','reliquary','Inspect the reliquary','look inside open reliquary, take nothing',caseOrContents);
      add('peek_case','peek','reliquary','Peek at the reliquary','brief peek inside reliquary',caseOrContents);
      add('view_charm','look','charm','Inspect the charm','look at the silver moon charm, leave it in the case',/\b(?:charm|relic|amulet|trinket|treasure|pendant|talisman|moon|silver)\b/i);
      add('view_bell','peek','bell','Peek at the bell','check bell and rope visually, no reading',anyOf(bell,/\brope\b/));
      add('read_bell','read','bell','Read the bell','read carving by bell',anyOf(bell,writing));
      add('view_water','look','water','Inspect the water','inspect chapel water visually',water);
      break;
    }
    case 'tower':
      add('view_chart','look','chart','Cast an eye over the brass chart','view chart surface without deciphering',chart);
      add('read_chart','read','chart','Read the star chart','understand markings and read the chart’s instructions',chart);
      add('view_lantern','look','lantern','Inspect the lantern','inspect lantern, status or purpose, no lighting',/\b(?:lantern|signal\w*|lamps?|beacon|light\w*|flame|wick|glow\w*|fire)\b/i);
      add('view_stair','look','stair','Inspect the stairs','view tower stair',stairs);
      break;
    case 'fortress':
      add('view_throne','peek','throne','Peek at the throne','view throne without reading',/\b(?:throne|seat|chair|armrest)\b/i);
      add('read_throne','read','throne','Read the throne','read carved throne message',anyOf(writing,/\b(?:throne|seat|chair|armrest)\b/));
      add('view_hatch','look','hatch','Inspect the hatch','inspect hatch or lock, no opening',/\b(?:hatch|lock\w*|door|trapdoor|crescent|keyhole|below|floor)\b/i);
      add('view_stair','look','stair','Inspect the stair','view spiral stair',stairs);
      add('view_banners','look','banners','Inspect the banners','inspect banners',/\b(?:banners?|flags?|cloth|fabric|tapestr\w*)\b/i);
      break;
    case 'sluice': {
      const marks=anyOf(writing,/\b(?:arrows?|spiral|masonry|direction|clockwise|wheel|way|glyph\w*)\b/);
      add('view_marks','look','marks','Take in the details of the marks','view cuts without deciphering',marks);
      add('read_marks','read','marks','Read the marks','interpret carvings to learn wheel direction',marks);
      add('view_wheel','look','wheel','Inspect the wheel','inspect wheel without operating',/\b(?:wheel|winch|handle|control|bronze|chain|hub|gears?)\b/i);
      add('view_grate','look','grate','Inspect the grate','inspect grate or gate',/\b(?:grate|gate|bars?|iron|portcullis|grill\w*|barrier)\b/i);
      break;
    }
    case 'vault': {
      const wall=anyOf(writing,/\b(?:wall|alignment|align\w*|instructions?|rings?|glyph\w*)\b/);
      add('view_beacon','look','beacon','Inspect the beacon','look at beacon without operating',/\b(?:beacon|mechanism|machine|device|power|core|lens|light|moon\w*)\b/i);
      add('view_rings','peek','rings','Peek at the rings','view rings without reading or touching',/\b(?:rings?|circles?|hoops?|stone|lens)\b/i);
      add('view_wall','look','inscriptions','Take in the details of the inscriptions','view wall without deciphering',wall);
      add('read_wall','read','inscriptions','Read the inscriptions','decipher wall inscriptions for alignment',wall);
      add('view_pool','look','pool','Inspect the pool','view pool without contact',water);
      break;
    }
  }
  return choices;
}

// Add sensory detail only after a local observation has resolved. Keep the
// dedicated sensory outcomes intact so later questions can match them.
export function observationDetail(before,after,choice){
  if(before.scene!==after.scene)return '';
  const prior=before.flags,now=after.flags;
  if(before.scene==='crossroads'&&now.focusId==='crossroads.noise'&&
     !prior.noiseInvestigated&&now.noiseInvestigated&&
     (choice.id==='look_back'&&choice.kind==='look'||choice.id==='wait_watch'&&choice.kind==='wait'))
    return 'The deer leaves split hoofprints in the wet road.';
  // Surface contact can reveal the direction of the flow. Only the
  // sounding rules establish depth or connect this water to another site.
  if(before.scene==='chapel'&&now.focusId==='chapel.water'&&
     prior.probeChapel===now.probeChapel&&prior.sawUndertow===now.sawUndertow&&
     after.turn===before.turn+1&&after.history.at(-2)?.text===choice.command){
    if(choice.id==='touch_water'&&choice.kind==='touch')
      return 'Between waves, the current tugs at your fingertips and slips under the altar stone.';
    if(choice.id==='skim_water'&&choice.kind==='skim')
      return 'A thread of foam slips past the tip and under the altar stone.';
  }
  if(choice.kind!=='look')return '';
  switch(now.focusId){
    case 'chapel.charm':
      if(before.scene==='chapel'&&choice.id==='view_charm'&&!prior.chapelRelic&&!now.chapelRelic&&
        after.turn===before.turn+1&&after.history.at(-2)?.text===choice.command)
        return 'It lies loose and within reach. You leave it there.';
      break;
    case 'camp.pot':
      if(before.scene==='camp'&&choice.id==='view_pot'&&prior.stewUsed===now.stewUsed)
        return now.stewUsed?'The empty metal pot is cooling.':'The stew is thick and smells of fried onions.';
      break;
    case 'valley.water':
      if(before.scene==='valley'&&choice.id==='view_water')
        return 'Threads of foam drift across the shallows toward the chapel.';
      break;
    case 'tower.chart':
      if(before.scene==='tower'&&choice.id==='view_chart')
        return 'The chart’s gears turn toward the night sky.';
      break;
    case 'vault.pool':
      if(before.scene==='vault'&&choice.id==='view_pool'&&!prior.ending&&!now.ending)
        return 'A tremor sends ripples across the black pool.';
      break;
  }
  return '';
}
