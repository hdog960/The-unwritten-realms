// A follow-up can specify the purpose of a look or set a limit on it.
// Keep the parts separate until each has an interpretation for the same
// visible subject. Unmatched words go back to the full turn interpreter.
import {describedObjects} from './scene-language.js';

function subject(entities,phrase){
  if(!phrase||/[,.;!?]|\b(?:and|or|then|but|without|if|instead)\b/.test(phrase))return null;
  const owned=/^(?:my|our) /.test(phrase);
  const noun=phrase.replace(/^(?:my|our|the|a|an|that|this|these|those|some) /,'');
  const described=describedObjects(entities,noun);
  const found=entities.filter(e=>e.visible&&(!owned||e.owner==='self')&&
    !['self','body','cover','route','environment','scene','actor','sound'].includes(e.kind)&&
    (e.aliases?.includes(noun)||described.includes(e)));
  return found.length===1?found[0]:null;
}

// Canonical names for deliberately different actions on the same object.
const names={
  'inventory.charcoal_star_map':'my map','inventory.clay_bowl':'my bowl',
  'tower.chart':'the star chart','bridge.hoist':'the brake',
  'bridge.ravine':'the ravine','chapel.reliquary':'the reliquary'
};
function request(item,method,extra={}){
  if(!item?.capabilities.includes(method))return null;
  const name=names[item.id]||((item.owner==='self'?'my ':'the ')+item.aliases[0]);
  return {command:({read:'Read ',observe:'Inspect ',peek:'Peek at '})[method]+name,
    operations:[method+' '+item.id],visualOnly:method==='observe',...extra};
}

function posture(s,text){
  const pose=/^(?:(?:get |come |pull myself |push myself )?(?:back )?(?:on|to) my feet|stand(?: back)? up|rise(?: to my feet)?|straighten up)(?: now| again)?/.exec(text);
  if(!pose)return null;
  const rest=text.slice(pose[0].length);
  // Maintaining a stance presupposes it. This never equips an item or
  // raises a guard the character did not already have.
  if(rest&&(!s.flags.combatReady||
    !/^(?:,? (?:and |but |while )?|[.] )(?:(?:i'm |i am )?keeping my guard up|(?:i )?keep my guard up|(?:my |with my )?guard (?:still |stays )?up|without (?:dropping|lowering) my guard)$/.test(rest)))return null;
  if(!rest&&/^(?:stand|rise|get|come) /.test(text))return null;
  return {command:'Stand up',operations:['stand self']};
}

function reading(s,text,entities,limited){
  const unfold=/^(?:unfold|spread out|open(?: up)?|unroll|pull out|take out|consult|check|study|read) (.+?)(?:,? (?:and|to|so i can) |[.] (?:i )?)(?:(?:check|see|find out|work out|look at|identify|read|figure out) )?(?:(?:which|what) (?:places|landmarks|locations|sites) (?:are (?:shown|drawn|marked)(?: on it| there)?|are on (?:it|there)|it (?:marks|shows))|(?:the |its )?(?:places|landmarks|markings)|what(?:'s| is) (?:drawn |marked )?on it)\??$/.exec(text);
  if(unfold){
    const source=unfold[1].replace(/ (?:that )?(?:she|mara|the hunter) (?:gave|handed|made for) me$/,'');
    if(source!==unfold[1]&&!s.flags.hunterMap)return null;
    const copy=/^(?:my|our|the|that) (?:own |charcoal )?copy$/.test(source);
    const item=subject(entities,copy?'my charcoal map':source);
    if(item?.id==='inventory.charcoal_star_map'&&s.flags.hunterMap)return request(item,'read');
  }
  // A goal can license reading. A glance or a question about the
  // availability of a clue cannot.
  const study=/^(?:study|read|decipher|trace|examine|go over|pore over|make sense of) (.+?)(?: (?:to|and|so i can|in order to) (?:work out|find out|learn|understand|decode|see|check|figure out|determine|decipher) (?:the |that |its )?(alignment|correct alignment|way the rings (?:align|line up)|how (?:the |these )?(?:rings|stars) (?:align|line up|fit together)|which way (?:the wheel turns|to turn the wheel)))?$/.exec(text);
  if(!study)return null;
  const item=subject(entities,study[1]);
  if(!item)return null;
  if(study[2]){
    const allowed=study[2].includes('wheel')?['sluice.marks']:['tower.chart','vault.inscriptions'];
    if(!allowed.includes(item.id))return null;
  }else if(!limited||!/^(?:read|decipher|make sense of) /.test(text))return null;
  return request(item,'read');
}

function illustration(s,text,entities){
  const clean=/^(?:wipe|rub|brush|clean|buff) (?:the )?(?:(?:mud|grime|dirt|muck) (?:off|from) ((?:(?:my |the )?(?:clay )?bowl's |the |its )?(?:rim|edge|lip|bowl))|((?:(?:my |the )?(?:clay )?bowl's |the |its )?(?:rim|edge|lip|bowl)) (?:off|clean))(?: with my (thumb|hand|sleeve|finger))?(?:[?.!,] | (?:and |to |so i can ))(.+)$/.exec(text);
  if(!clean||!s.flags.bowlTaken)return null;
  const feature=clean[1]||clean[2];
  // The only portable surface bearing a drawing is the etched bowl.
  // A bare pronoun needs focus, even when just one bowl is carried.
  if(feature.startsWith('its ')&&s.flags.focusId!=='inventory.clay_bowl')return null;
  const art=/^(?:(?:can|could) i |i )?(?:tell|see|recognize|recognise|identify|inspect|study|make out|decipher|work out|figure out) (?:what )?(?:the |that |this |its )?(?:little |tiny |etched |faint )?(?:picture|scene|sketch|design|drawing|carving|etching|image|illustration|markings?|figures?|pattern)(?: is| depicts| shows| looks like| of)?\??$/.test(clean[4]);
  if(!art)return null;
  return request(subject(entities,'my clay bowl'),'observe',{visualOnly:false,cloth:clean[3]==='sleeve'});
}

function outlook(text,entities){
  const look=/^(?:peer|look|lean|glance|peek) (?:down )?(?:over|through|past|out (?:of|through)) (.+?)(?:[.?!,] | (?:and |to ))?(?:(?:see |check |find out )?what(?:'s| is| lies| i can see) (?:down there|below(?: me)?|underneath|beneath (?:me|the bridge))\??)?$/.exec(text);
  if(!look)return null;
  const edge=look[1].replace(/^(?:the |that |this )/,'');
  const opening=/^(?:(?:break|gap|hole|opening) in (?:the )?(?:bridge |stone )?(?:parapet|wall|side wall|railing)|(?:missing|broken|crumbling) (?:section of (?:the )?)?(?:parapet|wall|side wall|railing)|(?:part|bit|stretch|section|side|edge) of (?:the )?bridge where (?:the )?(?:wall|parapet|railing)(?:'s| is| has) (?:gone|missing|fallen away|collapsed)|(?:bridge's |bridge )?(?:edge|side|parapet)|edge of the bridge)$/.test(edge);
  return opening?request(subject(entities,'ravine'),'observe'):null;
}

// Restrictions are typed by their effect. A ban on searching is
// compatible with a glimpse but does not authorize a close inspection.
const limits=[
  ['hands',/,? (?:before (?:i (?:lay a finger on|touch|handle)|touching|handling)|without (?:touching|handling|disturbing|moving)) (?:it|them|anything|a thing)$/],
  ['glimpse',/(?:[.!] |,? (?:but |and )?)(?:i(?:'m| am) not (?:stopping to |going to )?|i (?:won't|do not|don't) |no )(?:search(?:ing)?|inspect(?:ing)?|investigat(?:e|ing)|touch(?:ing)?|disturb(?:ing)?)(?: it| them| anything| more closely)?$/],
  ['leave',/(?:[.!] |, (?:but |and )?| (?:but |and ))([^.,!?]+) (?:stay|stays|remain|remains) (?:here|there|put|untouched|where (?:it is|they are)|in place)$/],
  ['leave',/(?:[.!] |,? (?:but |and |while )?)(?:i |i'll )?(?:leave|leaving|keep|keeping) (.+?) (?:alone|there|untouched|where (?:it is|they are)|in place|inside)$/],
  ['later',/(?:[.!] |, (?:but |and )?| (?:but |and ))([^.,!?]+) (?:can wait|will have to wait|comes later|is for later)(?: for now)?$/]
];
function scope(text){
  for(const [type,re] of limits){
    const match=re.exec(text);
    if(match)return {type,object:match[1],head:text.slice(0,match.index)};
  }
  return {head:text};
}

function compatible(reading,limit,entities){
  if(!reading||!limit.type)return reading;
  const [method,id]=reading.operations[0].split(' ');
  if(limit.type==='glimpse')return method==='peek'?reading:null;
  if(limit.type==='hands')return method==='peek'||method==='observe'&&reading.visualOnly?reading:null;
  const noun=limit.object;
  if(limit.type==='leave'&&/^(?:it|them|everything|things|anything|it all)$/.test(noun))return reading;
  const other=subject(entities,noun);
  if(limit.type==='later')return other&&other.id!==id?reading:null;
  if(other?.id===id)return reading;
  // A request to leave contents alone is specific to the vessel.
  if(id==='chapel.reliquary'&&(other?.id==='chapel.charm'||/^(?:the |that )?silver$/.test(noun)))return reading;
  if(id==='valley.bowl'&&other?.id==='valley.coins')return reading;
  return null;
}

function view(text,entities,limited){
  const condition=/^(?:see|check|look at|assess|find out|inspect|examine|work out) (?:what (?:shape|condition|state) (.+?)(?:'s| is) in|(?:the )?(?:condition|state) of (.+)|how (?:sound|sturdy|stable|damaged|bad) (.+) is)$/.exec(text);
  if(condition){
    const item=subject(entities,condition[1]||condition[2]||condition[3]);
    return item?.kind==='object'?request(item,'observe'):null;
  }
  const brief=/^(?:(?:take|have|get|steal|sneak|cast|shoot|throw|give) )?(?:a |one )?(?:(?:passing|brief|casual|cursory|hasty|fleeting|quick|momentary|sidelong|short) (?:look|glance|glimpse|peek)|glance|peek|glimpse) (?:at|towards?|over at|over|of) (.+?)(?: from (?:here|where i stand))?$/.exec(text);
  if(brief&&limited)return request(subject(entities,brief[1]),'peek');
  const inspect=/^(?:(?:(?:take|have|get) (?:a |another )?(?:good |proper |careful |closer |better )?)?(?:look|peer) (at|in|inside|into)|inspect|examine|check|study|look over) (.+)$/.exec(text);
  if(!inspect||!limited)return null;
  const item=subject(entities,inspect[2]);
  if(!item||inspect[1]?.startsWith('in')&&!['chapel.reliquary','valley.bowl','camp.pot'].includes(item.id))return null;
  if(item.capabilities.includes('read')&&/^study /.test(text))return null;
  return request(item,'observe');
}

export function scopedInspection(s,text,entities){
  if(!text||/\b(?:unless|if|until|would|might|should|instead|pretend|imagine)\b/.test(text))return null;
  const position=posture(s,text);
  if(position)return position;
  const limit=scope(text);
  const {head}=limit;
  const limited=!!limit.type;
  const action=reading(s,head,entities,limited)??illustration(s,head,entities)??
    outlook(head,entities)??view(head,entities,limited);
  return compatible(action,limit,entities);
}
