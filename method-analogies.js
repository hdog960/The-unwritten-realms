// Explicit method demonstrations with a replaceable subject. Only the
// bracketed span may vary. Reuse across regions by binding it to one *visible*
// catalog identity. No learned score, free-text completion or substring match
// ever selects an object or authorizes an extra consequence.
import {describedObjects} from './scene-language.js';
import {directCommand} from './action-sources.js';

const patterns={
  observe:[
    'take a gander at [the mural]','give [the fresco] a good look','have a proper look at [the tiles]',
    'take a long look at [the desk]','go over [the fabric] with a fine tooth comb',
    'cast an eye over [the picture]','run my eyes over [the window]','look [the statue] up and down',
    'size [the sculpture] up','study [the sculpture] up close','take in the details of [the painting]',
    'give [the weaving] a closer look','give [the weaving] a thorough once-over',
    'train my eyes on [the mobile]','get a better view of [the mural]','get a closer look at [the tapestry]',
    'have a nose around [the display]','have a good nose around [the display]',
    'see what i can make of [the carvings]','look for clues on [the dais]','fix my gaze on [the display]',
    'take a hard look at [the sculpture]','check [the display] over','look [the carving] over',
    'bend down for a closer look at [the mosaic]','give [the canopy] my full attention',
    'turn around to look at [the noise]','turn to get a better view of [the rustling]'
  ],
  peek:[
    'shoot a glance at [the clock]','shoot a sidelong glance at [the door]',
    'catch a glimpse of [the glitter]','sneak a peek at [the screen]','steal a look at [the counter]',
    'steal a glance at [the screen]','steal a glimpse of [the counter]','sneak a glance at [the doorway]',
    'give [the rose] a cursory look','give [the wall] a passing glance','give [the screen] a quick glance',
    'flick my eyes toward [the curtain]','get a glimpse of [the panel]','glimpse [the portrait]',
    'peep at [the display]','risk a look at [the window]','cast a glance at [the carving]',
    'a brief look at [the canopy]','a glance at [the cabinet]','a quick squiz at [the booth]','peek over at [the column]',
    'take a quick look at [the window]','glance over at [the portrait]'
  ],
  listen:[
    'prick up my ears for [the chimes]','lend [the clatter] an ear','tune my ears to [the music]',
    'strain to catch [the rustling]','listen out for [the music]','cock an ear toward [the hiss]',
    'keep an ear out for [the hum]','listen in on [the conversation]','focus my hearing on [the ticking]',
    'turn my ear toward [the organ]','angle my ear toward [the hiss]','hear out [the song]',
    'try to pick out the sound of [the flute]','tilt my head to catch the sound of [the machinery]',
    'listen closely to [the song]','concentrate on the sound of [the clock]',
    'close my eyes and listen to [the song]','shut my eyes and listen for [the ticking]'
  ],
  read:[
    'make sense of the writing on [the plinth]',"make sense of what's written on [the stone]",
    'decipher the words on [the tablet]','read what it says on [the sign]',
    'see what [the tablet] says','make out the lettering on [the door]'
  ]
};
const templates=Object.entries(patterns).flatMap(([method,lines])=>lines.map(line=>{
  const [start,end]=line.split(/\[[^\]]+\]/);
  return {method,start,end};
}));
const prepositions=[
  ['crouch',/(?:hunker down|squat down|squat|crouch(?: down)?|get down low|duck down|get down on one knee|drop to one knee|kneel down|drop into a crouch|lower myself into a crouch)/],
  ['ready',/(?:get ready for trouble|put my guard up|prepare for trouble|brace myself|ready myself)/]
].map(([method,re])=>[method,new RegExp('^'+re.source+'(?:,? (?:then |and then |and |to |while )| (?=for ))(?:i )?')]);
function methodPhrase(text,pose){
  const brief=/\b(?:quick|brief|fleeting|momentary|sideways|passing|casual|cursory|furtive) (?:glance|glimpse|peek)\b/;
  const normalized=text.replace(brief,m=>m.split(' ')[1]);
  for(const {method,start,end} of templates){
    const phrase=method==='peek'?normalized:text;
    if(phrase.startsWith(start)&&phrase.endsWith(end)&&phrase.length>start.length+end.length)
      return {method,noun:phrase.slice(start.length,phrase.length-end.length)};
  }
  if(!pose)return null;
  text=text.replace(/^(?:take|have|get) (?:a |another )?(?:really |particularly |very )?(good|proper|careful|closer|better) look (at|between|through) /,'for a $1 look $2 ');
  const match=/^(?:for (?:a |another )?(?:good|closer|better|proper|careful) look (?:at|between|through)|(?:get|take) a closer look at|look (?:closely|carefully) (?:at|through|between)|examine|inspect|study|look at) (.+)$/.exec(text);
  if(match)return {method:'observe',noun:match[1]};
  const sound=/^listen (?:for|to) (.+)$/.exec(text);
  return sound?{method:'listen',noun:sound[1]}:null;
}

export function methodAnalogy(raw,entities){
  let text=directCommand(raw);
  if(!text||/[?!;"]|\b(?:if|unless|before|after|never|not|would|later|perhaps|instead|or|except|until)\b/.test(text))return null;
  let pose;
  for(const [id,marker] of prepositions){
    const hit=marker.exec(text);
    if(hit){pose=id;text=text.slice(hit[0].length);break;}
  }
  const distant=/^keep my distance and (?:just |only )?/.exec(text);
  if(distant)text=text.slice(distant[0].length);
  const restriction=/,? (?:taking care to |careful to )?leave (?:it|them|everything) (?:alone|untouched|in place)$/.exec(text);
  if(restriction)text=text.slice(0,-restriction[0].length);
  const act=methodPhrase(text.replace(/ from (?:here|where i stand)$/,''),pose);
  if(/ from (?:here|where i stand)$/.test(text)&&act?.method!=='peek')return null;
  if(!act||distant&&act.method!=='peek')return null;
  const method=act.method==='observe'&&/\bbriefly\b/i.test(raw)?'peek':act.method;
  let noun=act.noun;
  if(method==='listen')noun=noun.replace(/^(?:any more of |more of |another )/,'');
  if(!noun||/[,.;!?]|\b(?:with|using|and|then|without|but|while)\b/.test(noun))return null;
  const owned=/^(?:my|our) /.test(noun);
  const description=noun.replace(/^(?:my|our|a|an|the|that|this|those|these|some) /,'');
  const resolved=describedObjects(entities,description);
  const matches=entities.filter(e=>e.visible&&e.aliases&&
    !['self','scene','route','body','cover','actor','environment'].includes(e.kind)&&(!owned||e.owner==='self')&&
    (e.aliases.includes(description)||resolved.includes(e)));
  if(matches.length!==1||!matches[0].capabilities?.includes(method))return null;
  const [target]=matches;
  if(method==='listen'&&target.kind!=='sound'&&!target.aliases.includes('water')&&!target.aliases.includes('river'))return null;
  if(method==='observe'&&target.kind==='sound'&&restriction)return null;
  const verb={observe:'Inspect',listen:'Listen to',peek:'Peek at',read:'Read'}[method];
  const command=(pose==='crouch'?'Crouch and ':pose==='ready'?'Raise my guard and ':'')+verb+' '+
    (target.owner==='self'?'my ':'the ')+target.aliases[0];
  return {command,visualOnly:method==='observe',operations:[...pose?[pose+' self']:[],method+' '+target.id]};
}

// A second, intentionally incomplete pattern. A gesture and an exact visible
// subject restrict the *range* of interpretations. The PC must still decide
// whether the expression describes a look, a glimpse, hearing or none. This
// function never returns a command and never invokes a world handler.
export function gestureSubject(raw,entities){
  const text=directCommand(raw);
  if(!text||/[,?!;.]|\b(?:not|no|never|if|or|and|would|should|could|without|later|then|before|after|while|instead|unless|until|close|shut|block|hide|cover|blind|deaf|avert|divert|away|off|lower|turning|stop|avoid|pretend|imagine|remember|refuse|forget|might|don't|cannot|can't|won't)\b/.test(text))return null;
  // A body part can be the grammatical subject. Keep transitory
  // qualifiers for the independent scope check even after extracting nouns.
  const predicate=text.replace(/^my (eyes?|gaze|attention|focus) /,'let my $1 ')
    .replace(/^(let my (?:eye|gaze|attention|focus) )(flit|flick|dart|settle|linger|rest|fall|drift)s /,'$1$2 ')
    .replace(/^(keep (?:an?|my) ears?) out for /,'$1 for ')
    .replace(/ for (?:an instant|a moment|a second|a heartbeat|a split second)$/,'');
  const match=/^(?:(?:set|fix|turn|train|bend|feast|cast|sweep|rest|lay|run|throw|toss|direct|swing|shift|focus|keep|steal|sneak|give|chance|risk|take|have|catch|shoot) (?:my|an?|the) (?:(?:good|quick|curious|closer|careful|wary|passing|fleeting|momentary|brief|sidelong|practiced|practised|keen|sharp|attentive|lazy|cursory|long|critical|watchful|steady|casual|trained|expert) )?(eyes?|ears?|gaze|look|glance|glimpse|peek|attention|sight|hearing|focus)|let my (eyes?|gaze|attention|focus) (?:flit|flick|linger|rest|roam|drift|settle|run|wander|sweep|dart|fall|travel|play|pause)) (?:at|to|on|onto|across|over|towards?|upon|for) (?:the |that |these |those |this )?(.+)$/.exec(predicate);
  if(!match)return null;
  const signal=/^(?:rustle|rustling|sound|noise|murmur|splash|lapping) (?:of|from) (?:the |those |that )?(.+)$/.exec(match[3]);
  const noun=signal?signal[1]:match[3].replace(/^(?:all (?:the )?details|every detail) of (?:the |that )?/,'');
  const described=describedObjects(entities,noun);
  const subjects=entities.filter(e=>e.visible&&e.kind!=='cover'&&e.aliases&&(e.aliases.includes(noun)||described.includes(e)));
  if(subjects.length!==1||['actor','body','route','scene','cover','self','environment'].includes(subjects[0].kind))return null;
  const [subject]=subjects,gesture=match[1]||match[2];
  if(signal&&(!/^ears?$/.test(gesture)||!['valley.reeds','valley.water','chapel.water','bridge.ravine'].includes(subject.id)))return null;
  const methods=['observe','peek','listen'].filter(m=>subject.capabilities.includes(m));
  if(!methods.length)return null;
  // These exclusions apply independently of how the examples are ranked
  // and of the response. An incompatible choice cannot expand the request.
  const limited=/\b(?:glance|glimpse|peek|fleeting|quick|momentary|brief|passing|sidelong|cursory|flits?|flicks?|darts?|for (?:an instant|a moment|a second|a heartbeat|a split second))\b/.test(text);
  const hearing=/^(?:ears?|hearing)$/.test(gesture);
  const allows=method=>methods.includes(method)&&(hearing?method==='listen':
    gesture==='attention'||gesture==='focus'?(!limited||method!=='observe'):
    method!=='listen'&&(!limited||method==='peek'));
  return {target:subject.id,methods,allows};
}
