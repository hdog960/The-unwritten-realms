// These are physical observations. The conclusions a player can draw from
// them have their own answers. None of them opens a route, takes an object,
// or identifies a creature before it has appeared.
import {directCommand} from './action-sources.js';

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

const nouns='(?:tracks|hoof ?prints|prints|foot ?prints|boot ?prints|signs of passage|animal tracks)';
const trackSearch=new RegExp('^(?:(?:look|search|scan|check|examine|study|inspect|investigate)(?: at)?(?: (?:the )?(?:ground|mud|road|ground around me))?(?: for)? (?:any |the |some |fresh |those |these ){0,2}'+nouns+'(?: (?:on the ground|in the mud|around me|more closely))?)$');
const scent=/^(?:(?:sniff|smell|scent)(?: at)?(?: (?:the )?(?:air|air around me|breeze|wind))?|(?:take|draw) (?:a )?(?:deep )?(?:sniff|breath)(?: of the air)?|test the air for scents)$/;
const airQuestion=/^(?:what (?:can|do) i smell(?: here| nearby| in the air)?|what does (?:it|the air) smell like(?: here)?|(?:do|can) i smell anything(?: here)?)\??$/;
const age=new RegExp('^(?:(?:how (?:old|fresh|recent) are (?:the |these |those )?(?:they|'+nouns+')|(?:are|do) (?:the |these |those )?(?:they|'+nouns+') (?:look |seem )?(?:fresh|recent)|can i tell how (?:fresh|old) (?:the |those |these )?(?:they|'+nouns+') are))\\??$');

// Only earned, local evidence is eligible for the PC's read-only answer
// picker. Key by the authored outcome, never by wording in display history.
export function observedFacts(state,entities){
  const witnessed=new Set(state.memory.events.filter(event=>event.interpretationSource==='sensory observation'&&event.scene===state.scene).map(event=>event.outcome));
  return Object.entries(scenes).flatMap(([key,entry])=>{
    if(!witnessed.has(entry.canonical)||!entities.some(e=>e.visible&&e.id===entry.target))return [];
    if(key==='supper'&&state.flags.stewUsed||key==='embers'&&!state.flags.stewUsed||key==='hoof'&&!state.flags.noiseInvestigated)return [];
    return [{id:'witness.'+key,label:'What you observed here',text:entry.canonical}];
  });
}

function identify(s,head){
  const {scene,flags}=s;
  const sniff=scent.test(head)||airQuestion.test(head);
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
  const known=key=>s.memory.events.some(e=>e.scene===s.scene&&e.outcome===scenes[key].canonical&&e.interpretationSource==='sensory observation');
  const visible=id=>entities.some(e=>e.id===id&&e.visible);
  const key=identify(s,head);
  const trail=s.scene==='forest'?'tracks':s.scene==='crossroads'&&s.flags.noiseInvestigated?'hoof':null;
  if(!key&&trail&&age.test(head)&&known(trail)&&visible(scenes[trail].target)&&
    !((trail==='hoof'?/boot|foot/:/hoof|animal/).test(head))&&
    (!/\bthey\b/.test(head)||s.flags.focusId===scenes[trail].target&&s.memory.events.at(-1)?.outcome===scenes[trail].canonical)){
    return {question:true,target:scenes[trail].target,outcome:trail==='hoof'?
      'You saw the deer leave. Only the pointed ends of its prints have started to fill with rain.':
      'The heels have caught a little rain, but the toes are still sharp. The prints look recent. There’s no telling how far ahead the walker is.'};
  }
  if(!key||!visible(scenes[key].target))return null;
  const {target,canonical:outcome}=scenes[key];
  const question=airQuestion.test(head)||head.endsWith('?')||/^what does /.test(head);
  if(!question)s.flags.focusId=target;
  return {target,outcome,question,repeat:known(key)};
}
