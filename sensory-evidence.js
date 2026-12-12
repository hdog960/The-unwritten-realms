import {currentBellState} from './world-affordances.js';
import {waterSense} from './current-investigation.js';
// These are physical observations. The conclusions a player can draw from
// them have their own answers. None of them opens a route, takes an object,
// or identifies a creature before it has appeared.
import {directCommand} from './action-sources.js';
import {methodAnalogy} from './method-analogies.js';

function evidence(target,canonical,first,second){
  return {target,canonical,facts:[first,second]};
}
const scenes={
  road:evidence('crossroads.road',
    'The smell of wet earth rises from the road. A sharper scent of pine resin drifts from the trees.',
    ['the scent of wet earth|the smell of damp earth|the smell of wet soil','rises|drifts up','from the road|from the path'],
    ['a sharp scent of pine resin|a sharper smell of pine resin|a sharp tang of resin','drifts|wafts','from the pines|from the trees']),
  hoof:evidence('crossroads.road',
    'Split hoofprints lead toward the black pines. Rainwater is collecting in their pointed tips.',
    ['split hoofprints|cloven hoofprints|the split hoofprints','lead|run|trail','toward the black pines|towards the black pines|to the black pines'],
    ['water|rainwater|rain','pools|gathers|collects','in the pointed tips|in the tips of the prints|in the pointed ends']),
  tracks:evidence('forest.tracks',
    'Bootprints climb toward the watchtower. Only the deep heel marks hold any rainwater.',
    ['boot prints|bootprints|the bootprints','climb|lead uphill|run uphill','toward the watchtower|to the tower|towards the tower'],
    ['rainwater|rain|water','pools|collects|gathers','only in the deep heel marks|only in the deep heels|in the deep heel marks alone']),
  smoke:evidence('forest.smoke',
    'Woodsmoke rises from the camp downhill. The smell of pine pitch lingers in the smoke.',
    ['woodsmoke|wood smoke','rises|curls up|drifts up','from the camp below|from the downhill camp|from the camp downhill'],
    ['the smell of pine pitch|the scent of pine resin|a tang of pine pitch','hangs|lingers','in the smoke|in the woodsmoke']),
  current:evidence('valley.water',
    'The reeds bend toward the chapel. Threads of foam drift the same way across the shallows.',
    ['the reeds|the reed stalks|reeds','lean|bend|bow','toward the chapel|towards the chapel'],
    ['threads of foam|thin lines of foam|streaks of foam','drift|slide|float','toward the chapel|towards the chapel']),
  echo:evidence('chapel.water',
    'Water pats against the pews. A hollow gulp comes from underneath the altar.',
    ['water|the water|cold water','laps|slaps|splashes','against the pews|against the wooden pews'],
    ['a hollow gulp|a hollow gurgle|a low gurgle','sounds|echoes|rises|comes','from beneath the altar|from under the altar|beneath the altar']),
  ravine:evidence('bridge.ravine',
    'The river roars below the bridge. A finer hiss of spray rises along the stonework.',
    ['water|the river|the water','roars|thunders|crashes','beneath the bridge|below the bridge|under the bridge'],
    ['the hiss of spray|a thin hiss of spray|a fine hiss of spray','rises|climbs','along the stonework|along the stones|up the stonework']),
  supper:evidence('camp.pot',
    'The smell of fried onions rises from the stew pot. Woodsmoke catches in the back of your throat.',
    ['the scent of fried onions|the smell of fried onions|the aroma of fried onions','rises|drifts|wafts','from the stew pot|from the pot'],
    ['woodsmoke|wood smoke|smoke','catches|lingers','in your throat|at the back of your throat']),
  embers:evidence('camp.fire',
    'A scent of burnt pine hangs over the embers. The last smell of onions clings to the empty pot.',
    ['the smell of burnt pine|a scent of burnt pine|a tang of burnt pine','hangs|lingers','above the embers|over the embers'],
    ['a faint smell of onions|a trace of onion|a faint scent of onion','clings|sticks','to the empty pot|to the empty stew pot'])
};
const index=new Map(Object.values(scenes).map(scene=>[scene.canonical,scene]));
export function factsFor(canonical){return index.get(canonical)?.facts.map(row=>row.map(group=>group.split('|')))||null;}

const nouns='(?:tracks|hoof ?prints|prints|foot ?prints|boot ?prints|boot marks|signs of passage|animal tracks)';
const trackSearch=new RegExp('^(?:(?:look|search|scan|check|examine|study|inspect|investigate)(?: at)?(?: (?:the )?(?:ground|mud|road|ground around me))?(?: for)? (?:any |the |some |fresh |those |these ){0,2}'+nouns+'(?: (?:on the ground|in the mud|around me|more closely))?)$');
const scent=/^(?:(?:sniff|smell|scent)(?: at)?(?: (?:the )?(?:air|air around me|breeze|wind))?|(?:take|draw) (?:a )?(?:deep )?(?:sniff|breath)(?: of the air)?|test the air for scents)$/;
const airQuestion=/^(?:what (?:can|do) i smell(?: here| nearby| in the air)?|what does (?:it|the air) smell like(?: here)?|(?:do|can) i smell anything(?: here)?)\??$/;
const age=new RegExp('^(?:(?:how (?:old|fresh|recent) are (?:the |these |those )?(?:they|'+nouns+')|(?:are|do) (?:the |these |those )?(?:they|'+nouns+') (?:look |seem )?(?:old|fresh|recent)|can i tell how (?:fresh|old) (?:the |those |these )?(?:they|'+nouns+') are))\\??$');
const trackAge='The heels have caught a little rain, but the toes are still sharp. The prints look recent. There’s no telling how far ahead the walker is.';
const crouch='You lower yourself beside the trail.';
const datedTracks='Bootprints climb toward the watchtower. '+trackAge;

// Keep the same evidence available for later questions when a change in
// posture or an immediate question made the original turn a compound one.
function observedText(event){
  if(event.interpretationSource==='sensory observation')return event.outcome;
  if(event.interpretationSource!=='field observation'||event.scene!=='forest')return null;
  const prefix=event.resolvedAction==='crouch self; observe forest.tracks'?crouch+' ':
    event.resolvedAction==='observe forest.tracks'?'':null;
  if(prefix!==null&&[scenes.tracks.canonical,datedTracks].some(text=>event.outcome===prefix+text))return scenes.tracks.canonical;
  return null;
}

// Bind the question to an actual inspection, never the other way around.
// A question alone cannot put the player on one knee or establish evidence.
export function studyTracks(s,raw,entities){
  if(s.scene!=='forest')return null;
  const head=directCommand(raw);
  const pair=/^(.+?)(?:[.,;!] | (?:and |to )(?:check|see|judge|work out) )(.+)$/.exec(head);
  const dating=pair&&!/\b(?:hoof|animal)/.test(pair[2])&&
    (age.test(pair[2])||/^how (?:old|recent|fresh) they (?:are|look|seem)\??$/.test(pair[2]));
  const action=dating?pair[1]:head;
  const plan=methodAnalogy(action,entities);
  const steps=plan?.operations??[];
  const low=steps.length===2&&steps[0]==='crouch self';
  if(!dating&&!low)return null;
  if(!((low||steps.length===1)&&steps.at(-1)==='observe forest.tracks')&&
     !(trackSearch.test(action)&&!/hoof|animal/.test(action)))return null;
  const can=(id,capability)=>entities.some(e=>e.visible&&e.id===id&&e.capabilities.includes(capability));
  if(!can('forest.tracks','observe')||low&&!can('self','crouch'))return null;
  const performed=[];
  if(low){
    s.flags.posture='crouched';
    performed.push({capability:'crouch',target:'self',source:raw,outcome:crouch,succeeded:true});
  }
  s.flags.focusId=scenes.tracks.target;
  performed.push({capability:'observe',target:scenes.tracks.target,source:raw,
    outcome:dating?datedTracks:scenes.tracks.canonical,succeeded:true});
  return {steps:performed,outcome:performed.map(step=>step.outcome).join(' ')};
}

// A place clause can point back to the animal that just departed. A bare
// pronoun still needs that referent in focus. A named animal needs a sighting.
const previousSpot=/(?:right )?where (it|the deer|that deer|the animal) (?:stood|was standing|stepped|had been)(?: (?:just now|earlier|a (?:second|moment|minute) ago))?/;
const spotFirst=new RegExp('^'+previousSpot.source+',? (.+)$');
const spotLast=new RegExp('^(.+) '+previousSpot.source+'$');
function hoofQuestion(head,flags){
  if(!flags.noiseInvestigated)return false;
  const text=head.replace(/\?$/,'');
  const first=spotFirst.exec(text),last=spotLast.exec(text);
  const subject=first?.[1]??last?.[2];
  if(subject==='it'&&flags.focusId!=='crossroads.noise')return false;
  const question=first?.[2]??last?.[1]??text;
  return /^(?:(?:can|do) (?:i|we) (?:see|spot|make out|find)|are there|is there any sign of) (?:the |any |some )?(?:tracks|prints|hoof ?prints|hoof marks)(?: (?:in|on) (?:the )?(?:dirt|mud|ground|road|earth))?$/.test(question);
}

function soundQuestion(head,scene){
  const query=head.replace(/^(?:i'm all ears|am all ears|all ears|listen(?: closely| carefully)?)[.,;!] /,'');
  const sound=/^(?:(?:(?:do|can) (?:i|we) hear|is there) (?:any |a )?(?:sound|noise|anything)|what (?:can|do) (?:i|we) hear)(?: coming)? (?:from )?(?:under|underneath|beneath|below) (?:the |that |this )?(.+?)\??$/.exec(query);
  if(scene==='chapel'&&sound&&/^(?:collapsed |ruined |broken |stone )?altar(?: stone)?$/.test(sound[1]))return 'echo';
  if(scene==='bridge'&&sound&&/^(?:broken |stone )?bridge$/.test(sound[1]))return 'ravine';
  return null;
}

function sniffMeal(head){
  const action=head.replace(/^(?:lean|bend|stoop) (?:in|closer|over|forward) (?:for |(?:and |to )(?:take |get )?)/,'')
    .replace(/^(?:take|get|have|catch) /,'');
  return /^(?:(?:a )?(?:quick |deep |good |long )?(?:sniff|whiff) (?:of|at)|sniff|smell) (?:(?:the |that |this |mara's )?(?:soup|stew|meal|food|supper|dinner|stew pot)|(?:what|whatever)(?:'s| is) (?:cooking|simmering|bubbling)(?: in (?:the |that )?pot)?)$/.test(action);
}

// Only earned, local evidence is eligible for the PC's read-only answer
// picker. Key by the authored outcome, never by wording in display history.
export function observedFacts(state,entities){
  const witnessed=new Set(state.memory.events.filter(event=>event.scene===state.scene).map(observedText));
  return Object.entries(scenes).flatMap(([key,entry])=>{
    if(!witnessed.has(entry.canonical)||!entities.some(e=>e.visible&&e.id===entry.target))return [];
    if(key==='supper'&&state.flags.stewUsed||key==='embers'&&!state.flags.stewUsed||key==='hoof'&&!state.flags.noiseInvestigated)return [];
    return [{id:'witness.'+key,label:'What you observed here',text:entry.canonical}];
  });
}

function identify(s,head){
  const {scene,flags}=s;
  if(scene==='camp'&&!flags.stewUsed&&sniffMeal(head))return 'supper';
  const sniff=scent.test(head)||airQuestion.test(head)||
    /^(?:sniff|smell) (?:the )?(?:air|breeze)[.?!] what (?:am i smelling|can i smell|do i smell)(?: here| on (?:this|the) (?:road|trail|path))?\??$/.test(head);
  if(scene==='camp'&&/^(?:lean (?:over|toward) (?:the )?(?:stew )?pot and )?(?:take (?:a )?(?:long |good |deep )?sniff(?: (?:of|at) (?:the )?(?:stew |empty )?pot)?|sniff (?:the )?(?:stew |empty )?pot)(?:[.?!] (?:anything left of (?:that |the )?smell|what (?:can|do) i smell)\??)?$/.test(head)&&(!/empty/.test(head)||flags.stewUsed))
    return flags.stewUsed?'embers':'supper';
  if(scene==='crossroads'){
    if(sniff)return 'road';
    if(flags.noiseInvestigated&&trackSearch.test(head)&&!/boot|foot/.test(head))return 'hoof';
  }
  if(scene==='forest'){
    if(sniff||/^(?:sniff|smell) (?:at )?(?:the )?(?:smoke|woodsmoke)$/.test(head))return 'smoke';
    if(trackSearch.test(head)&&!/hoof|animal/.test(head))return 'tracks';
  }
  if(scene==='camp'&&(sniff||/^(?:(?:sniff|smell) (?:at )?(?:the )?(?:stew|pot|campfire)|what does the stew smell like\??)$/.test(head))){
    if(flags.stewUsed&&/stew/.test(head))return null;
    return flags.stewUsed?'embers':'supper';
  }
  if(scene==='valley'&&/^(?:(?:watch|study|observe|trace|look at|follow with my eyes) (?:the )?(?:(?:direction|flow|movement) of (?:the )?)?(?:current|water flow|flow of water|ripples|water flowing|surface of the water)|(?:watch|see|check|look to see) (?:where|which way) (?:the )?(?:water|current) (?:flows|goes|runs|is flowing))$/.test(head))return 'current';
  if(/^(?:listen(?: (?:closely|carefully|hard))? (?:to|for) (?:the )?|strain (?:my ears )?to hear (?:the )?)(?:water|sound of (?:the )?water|flowing water|current|water below|water under the altar|river|river below|sound of the river)$/.test(head)){
    if(scene==='chapel'&&!/river|below/.test(head))return 'echo';
    if(scene==='bridge'&&!/altar|current/.test(head))return 'ravine';
  }
  return null;
}

export function resolveSensoryEvidence(s,raw,entities){
  const head=directCommand(raw);
  if(!head)return null;
  const known=key=>s.memory.events.some(e=>e.scene===s.scene&&observedText(e)===scenes[key].canonical);
  const visible=id=>entities.some(e=>e.id===id&&e.visible);
  const answer=(target,outcome)=>visible(target)?{question:true,target,outcome}:null;
  if(s.scene==='crossroads'&&hoofQuestion(head,s.flags))return answer(scenes.hoof.target,scenes.hoof.canonical);
  const sound=soundQuestion(head,s.scene);
  if(sound)return answer(scenes[sound].target,scenes[sound].canonical);
  if(s.scene==='sluice'&&/^(?:is (?:the )?(?:iron )?(?:grate|gate) (?:raised|open|up)|did (?:the )?(?:grate|gate) (?:open|rise|move))\??$/.test(head))
    return answer('sluice.grate',s.flags.sluiceOpen?'The iron bars are up. You can take the stair to the keep.':'The iron bars are still down. The stair beyond them is out of reach.');
  if(s.scene==='chapel'&&/^(?:check (?:whether|if) (?:the )?(?:chapel )?bell(?: here)? is|is (?:the )?(?:chapel )?bell(?: here)?) (?:still )?(?:sounding|ringing|tolling)\??$/.test(head)){
    const bell=currentBellState(s.flags);
    return answer('chapel.bell',bell==='silent'?'The bell hangs still. You can hear the water lapping at the pews.':bell==='tolling'?'The bell is still ringing. You feel each note through the stone.':'You can’t tell whether the bell is sounding.');
  }
  if(s.scene==='forest'&&/^(?:where|which way|in what direction) (?:do|are) (?:the |those |these )?(?:muddy |fresh |old )?(?:boot ?prints|boot tracks|tracks|footprints|prints) (?:go|lead|head|point|going|heading|leading)(?: to)?\??$/.test(head))
    return answer('forest.tracks','The bootprints lead uphill. Above the pines, you can make out the stone watchtower.');
  if(s.scene==='tower'&&s.flags.towerSignal&&/^(?:can (?:i|you|we) tell|is there (?:any |a )?way to tell|do (?:i|we) know) who (?:answered|sent|made) (?:that |the )?(?:flash|light|signal|reply)\??$/.test(head))
    return answer('tower.lantern','A flash came back from the keep. From this far away you couldn’t see a face behind the light.');
  if(s.scene==='tower'&&/^(?:read|decipher|study) (?:the )?(?:brass )?(?:star )?chart (?:by touch|with my fingers)(?: with my eyes (?:shut|closed))?$/.test(head))
    return answer('tower.chart','The brass chart is here, but you can’t make out its markings by touch. You haven’t read them.');
  if(s.scene==='crossroads'&&s.flags.noiseInvestigated&&/^(?:any sign of|can (?:i|we) see) (?:where (?:it|the deer) (?:stepped|put its feet|ran|went)|(?:its|the deer’s) (?:prints|tracks))\??$/.test(head))
    return answer('crossroads.noise','Split hoofprints point toward the black pines. Water is already gathering in the tips.');
  if(s.flags.reedsInspected&&/^(?:how many|what number) of (?:those|the|these) (?:old )?(?:coins|crowns) (?:are|did i put) (?:actually |already )?in my (?:purse|pocket|wallet)\??$/.test(head)){
    const n=s.flags.reedsSearched?3:s.flags.crownsTaken||0;
    return answer(s.scene+'.scene','You pocketed '+['none','one','two','all three'][n]+' of the bowl’s crowns. Your purse holds '+s.gold+' crowns in all.');
  }
  if(s.scene==='crossroads'){
    const path=/^(?:if (?:i|we) (?:took|went down|followed) (?:the )?(left|right|woodland) (?:fork|trail|path|road),? where would (?:that|it) (?:take|get|lead) (?:me|us)|where does (?:the )?(left|right|woodland) (?:fork|trail|path|road) (?:go|lead))\??$/.exec(head);
    if(path)return answer('crossroads.road',({left:'The left fork drops into Bell-Mist Valley.',right:'The right fork leads to the broken bridge. The keep stands on the far side.',woodland:'The narrow path between the pines enters the Thornwood.'})[path[1]||path[2]]);
  }
  const water=waterSense(raw,s.scene);
  const trace=s.scene==='forest'&&/^(?:take|have|get) a (?:good|closer|proper) look at (?:the |these |those )?(?:prints|footprints|tracks|boot ?prints) (?:on|along|beside) (?:the )?(?:uphill |muddy )?(?:path|trail|slope)$/.test(head);
  const key=trace?'tracks':water?.key??identify(s,head);
  const trail=s.scene==='forest'?'tracks':s.scene==='crossroads'&&s.flags.noiseInvestigated?'hoof':null;
  const estimate=/^can (?:you|i|we) tell (?:if|whether) (?:these|they)(?:'re| are) (?:minutes|hours|days) old or (?:hours|days|weeks) old\??$/.test(head);
  if(!key&&trail&&(age.test(head)||estimate&&s.flags.focusId===scenes[trail].target)&&known(trail)&&visible(scenes[trail].target)&&
    !((trail==='hoof'?/boot|foot/:/hoof|animal/).test(head))&&
    (!/\bthey\b/.test(head)||s.flags.focusId===scenes[trail].target&&observedText(s.memory.events.at(-1))===scenes[trail].canonical)){
    return {question:true,target:scenes[trail].target,outcome:trail==='hoof'?
      'You saw the deer leave. Only the pointed ends of its prints have started to fill with rain.':
      trackAge};
  }
  if(!key||!visible(scenes[key].target))return null;
  const {target,canonical:outcome}=scenes[key];
  const question=water?.question===true||airQuestion.test(head)||head.endsWith('?')||/^what does /.test(head);
  if(!question)s.flags.focusId=target;
  return {target,outcome,question,repeat:known(key)};
}
