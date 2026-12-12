// A small set of productive constructions with explicit verb, participant,
// object and scope. Every match consumes the whole request. The controller
// checks the resulting operation list against the actual world handlers.
import {directCommand} from './action-sources.js';
import {describedObjects} from './scene-language.js';
import {remaining} from './region-rules.js';
import {localRoute} from './route-language.js';

export function sightLine(s,raw){
  if(s.scene!=='crossroads')return null;
  const text=directCommand(raw);
  const match=/^(look (?:at|toward|towards|over at)|examine|study|inspect|watch|can i (?:see|make out)|what can i see (?:of|on|across)) (?:the |that )?(?:distant |broken |ruined )?(bridge|ruins|fortress|keep|ashen keep)(?: from (?:here|the road|where i'm standing|where i stand))?\??$/.exec(text);
  if(!match)return null;
  const bridge=match[2]==='bridge';
  return {target:bridge?'route.bridge':'crossroads.road',question:/^(?:can|what) /.test(text)||text.endsWith('?'),outcome:bridge?
    'The right fork runs to a stone bridge. A stretch of its side wall is missing. Beyond the span, the broken outline of the keep rises through the mist.':
    'Beyond the bridge you can pick out the broken crown of a fortress. The mist cuts it off just below the battlements. From the road you can’t see inside.'};
}

const pronoun=/^(?:(?:that’s|that's|that is) (?:my |our |the )?(?:way|route)(?: across| out| in)?[.,] )?(?:i'll |i will |i |we'll |we )?(?:go|head|walk|move|make my way) (?:over |back )?there(?: now)?$/;
function attention(s,text,entities){
  const event=s.memory.events.at(-1);
  if(!event||event.turn!==s.turn||event.scene!==s.scene||event.interpretationSource!=='sight line'||!pronoun.test(text))return null;
  const target=event.referenceTrail?.at(-1);
  if(target!=='route.bridge'||s.flags.focusId!==target||!entities.some(e=>e.id===target&&e.visible))return null;
  return {target,command:'Approach the bridge'};
}

// Bind visual method separately from posture, distance and prohibitions.
// Limit this to visible objects with an authorized perception binding. A
// restraint on contact cannot turn a look into a search or a pickup.
function inspection(text,entities){
  const pose=/^(crouch(?: down)?|kneel down|duck down|lower myself into a crouch|raise my guard|put my guard up|bring my guard up|brace for a fight)(?:,? (?:then|and then|and|to|while) |[.,] (?:then )?)(?:i )?/.exec(text);
  const guard=pose&&/guard|brace/.test(pose[1]);
  let rest=text.slice(pose?.[0].length||0);
  const movement=/[.?] (?:can|do) i see (?:anything|something) (?:move|moving)(?: in there)?\??$/;
  const question=movement.test(rest);
  const restriction=/,? (?:hands off|before (?:i )?touch(?:ing)? anything|without (?:touching|moving|taking|disturbing|handling) (?:anything|it|them)|leaving (?:everything|it all) (?:in place|alone|where it is))$/;
  const limited=restriction.test(rest);
  rest=rest.replace(movement,'').replace(restriction,'');
  const look=/^(?:(?:take |have |get |lean in for |bend down for |lean closer for )?(?:a )?(?:quick |brief |closer |better |good )?(peek|glimpse|glance|look) (at|over|past|through|toward|towards)|(?:inspect|study|examine|observe|look closely (?:at|through)|peer through)) (?:the |that |those |these )?(.+?)(?: (closely|up close|from here|from where i stand))?$/.exec(rest);
  if(!look)return null;
  const peek=/\b(?:quick|brief) look\b/.test(rest)||!!(look[1]&&look[1]!=='look'||look[4]?.startsWith('from '));
  if(!pose&&!limited&&!question&&!peek)return null;
  if(look[2]==='past'||look[2]==='over'&&!peek)return null;
  const method=peek?'peek':'observe';
  const candidates=entities.filter(e=>e.visible&&!['cover','route','actor','self','body','sound'].includes(e.kind)&&
    e.capabilities.includes(method)&&e.aliases.includes(look[3]));
  if(candidates.length!==1)return null;
  const [object]=candidates;
  if(question&&(!peek||object.id!=='valley.reeds'))return null;
  if(/\bthrough\b/.test(rest)&&object.id!=='valley.reeds')return null;
  if(limited&&!['bridge.hoist','valley.reeds','chapel.bell','forest.branch','bridge.chain','bridge.peg','bridge.slab','forest.tracks','valley.water'].includes(object.id))return null;
  const position=pose?(guard?'Brace for a fight and ':'Crouch and '):'';
  return {command:position+(peek?'Peek at the ':'Inspect the ')+look[3],
    operations:[...pose?[guard?'ready self':'crouch self']:[],method+' '+object.id]};
}

// Normalize only a complete transfer. The finite supply and the number the
// player asks to leave behind are both checked by the regional handler.
function transfer(text,flags){
  // Only an explicitly numbered share can leave an unspecified rest.
  const spare=/,? (?:and|but) (?:let the rest be|leave the rest (?:alone|untouched|in place|there|in the bowl))$/;
  const remainder=spare.test(text);
  text=text.replace(/^scoop up /,'pick up ').replace(/ of (the|those|these) little (coins|crowns)\b/,' of $1 $2').replace(spare,'');

  const match=/^(pocket|take|pick up|collect|slip|put|tuck|drop) (?:just |only )?(a|a single|one|two|three|[123])(?: of (?:the|these|those))? (?:old )?(?:coins?|crowns?)(?: (?:from|out of) (?:the )?bowl)?( into (?:my|our) (?:purse|pouch|pocket|pack))?(?:,? (?:and|but) (?:leave|leaving|keep) (?:the )?(?:other |remaining )?(one|two|three|[123])(?: coins?| crowns?)?(?: in (?:the )?bowl| there| behind)?)?$/.exec(text);
  if(!match||!match[3]&&!match[4]&&!remainder||remainder&&match[4]||!match[3]&&/^(?:slip|put|tuck|drop)$/.test(match[1]))return null;
  const amount=match[2].startsWith('a')?'one':match[2];
  if(remainder){
    const count=({one:1,two:2,three:3})[amount]||Number(amount);
    if(count>=remaining(flags))return null;
  }
  return {command:'Pocket '+amount+' coins'+(match[4]?' and leave '+match[4]:''),operations:['take valley.coins']};
}

export function phrasing(s,raw,entities){
  const text=directCommand(raw).replace(/^(?:i'd like |i would like |i'll |we'll |let's )/,'');
  if(!text)return null;
  const visible=id=>entities.some(e=>e.id===id&&e.visible);
  const form=(command,...operations)=>({command,operations});
  const travel=attention(s,raw.toLowerCase().replace(/’/g,"'").replace(/[.!]+$/,''),entities)||localRoute(s,raw,entities);
  if(travel&&travel.command.toLowerCase()!==raw.toLowerCase().replace(/[.!]$/,''))return form(travel.command,'move '+travel.target);

  // Admit specific material acts when the exact tool, item or goal is
  // unambiguous. They still go through the same ownership and ending checks.
  if(s.scene==='forest'&&visible('forest.branch')&&/^(?:take|pick up|gather|collect) (?:the |that )?(?:(?:straight|ash|fallen|sturdy) ){1,3}(?:branch|stick)$/.test(text))
    return form('Take the branch','take forest.branch');
  if(s.scene==='chapel'&&visible('chapel.charm')&&/^(?:take|pick up|lift|remove) (?:the |that )?(?:silver )?(?:moon )?charm (?:from|out of) (?:the )?(?:open )?(?:silver )?(?:reliquary|case)$/.test(text))
    return form('Take the silver moon charm','take chapel.charm');
  if(s.scene==='vault'&&visible('vault.beacon')&&/^restore (?:the )?(?:moon )?beacon$/.test(text))
    return form('Restore the beacon','restore vault.beacon');
  // Look closely, look briefly, or examine then acquire. A local named
  // object is required even for the second act's pronoun.
  const survey=/^give (?:the |that )?(.+?) a (?:quick |good )?(?:once[- ]over|close look)(?:,? (?:and|then|and then) (?:pick it up|take it|grab it))?$/.exec(text);
  if(survey){
    const descriptive=describedObjects(entities,survey[1]);
    const matches=entities.filter(e=>e.visible&&e.owner!=='self'&&e.capabilities.includes('observe')&&(e.aliases.includes(survey[1])||descriptive.includes(e)));
    if(matches.length===1){
      const [item]=matches;
      const take=/(?:pick it up|take it|grab it)$/.test(text);
      if(!take||item.capabilities.includes('take'))return form('Inspect the '+item.aliases[0]+(take?' then take it':''),'observe '+item.id,...take?['take '+item.id]:[]);
    }
  }
  const look=inspection(text,entities);
  if(look)return look;
  if(s.scene==='valley'){
    if(/^(?:part|separate|search|sift through) (?:the |those )?(?:reeds|rushes|stalks) for a (?:better|closer|good) look(?:,? (?:leaving (?:everything|the coins) (?:in place|where it is|where they are)|without taking anything))?$/.test(text))
      return form('Part the reeds without taking anything','search valley.reeds');
    if(visible('valley.bowl')&&/^(?:lift|take|pick up|retrieve|pull|fish) (?:the |that )?(?:cracked |clay |cracked clay )?(?:bowl|vessel|dish)(?: (?:up |free )?(?:from|out of) (?:the )?(?:water|reeds|shallows|mud))?(?:,? (?:coins and all|and its contents|with (?:the |its )?(?:coins|crowns)(?: still)? (?:inside|in it)|contents and all))?$/.test(text)&&
      (!/coins|crowns/.test(text)||visible('valley.coins')))return form('Take the bowl','take valley.bowl');
  }
  if(s.flags.bowlTaken||visible('valley.bowl')){
    const portion=transfer(text,s.flags);
    if(portion)return portion;
    const carried=s.flags.bowlTaken;
    const focus=carried?'inventory.clay_bowl':'valley.bowl';
    if(/\b(?:rim|bowl|look|markings)\b/.test(text)&&/^(?:(?:what is|what's) (?:that |this )?on (?:its|the bowl's) (?:rim|side|edge)\? )?(?:i )?(?:wipe|rub|clean) (?:the )?(?:mud|dirt) (?:off|away)(?: (?:the bowl|its rim|the rim))?(?: (?:for (?:a )?(?:closer|better) look|to see (?:it|the markings) (?:clearly|better)))?$/.test(text)&&
       (s.flags.focusId===focus||!text.includes('its')&&text.includes('the bowl')))return form('Inspect the bowl','observe '+focus);
    if(/^(?:tip|pour|empty|shake) (?:all )?(?:the )?(?:(?:coins|crowns) (?:from|out of) (?:the )?(?:clay )?bowl|(?:clay )?bowl(?:'s contents)?) into (?:my|our) (?:purse|coin purse|pocket|pouch)$/.test(text))
      return form('Pocket the coins','take valley.coins');
    const count=/^(?:i )?(?:pocket|take|pick up|collect) (?:just |only )?(?:(?:a |one |a single |one single )(?:old )?(?:crown|coin)|(two|three) (?:old )?(?:crowns|coins))(?: from the bowl)?[.,]? (?:and |then )?(?:how many|how much) (?:(?:coins|crowns) )?(?:are left|remain|are still|does that leave)(?: in (?:the )?bowl)?\??$/.exec(text);
    if(count)return form('Take '+(count[1]||'one')+' crown'+(count[1]?'s':''),'take valley.coins');
  }
  if(s.scene==='chapel'&&/^(?:look (?:up )?at|inspect|study|examine) (?:the )?(?:chapel )?bell[.,]? (?:and |then )?(?:can i see|is there|do i see) (?:a |any )?(?:bell )?rope(?: (?:hanging )?from it)?\??$/.test(text))
    return form('Examine the bell','observe chapel.bell');
  if(s.scene==='sluice'&&/^(?:study|read|inspect|decipher|look at|examine) (?:the )?(?:carved )?(?:marks?|signs?|carvings?|arrows?|inscriptions?)(?: (?:on|in) (?:the )?(?:wall|stone|masonry|stonework))?$/.test(text))
    return form('Read the marks','read sluice.marks');
  if(s.scene==='fortress'){
    if(/^(?:read|decipher|study|examine) (?:the )?(?:message|writing|inscription|letters|words|carving) (?:carved )?(?:on|in|into) (?:the )?(?:arm of the )?throne(?: arm)?$/.test(text))
      return form('Read the throne','read fortress.throne');
    if(/^(?:use (?:my |the )?(?:silver )?(?:moon )?charm to (?:open|unlock) (?:the )?(?:moon[- ]locked )?hatch|(?:open|unlock) (?:the )?(?:moon[- ]locked )?hatch (?:using|with) (?:my |the )?(?:silver )?(?:moon )?charm)$/.test(text))
      return form('Open the hatch with the charm','open fortress.hatch');
  }
  if(s.scene==='tower'&&!(s.flags.towerSignal&&/dark|unlit/.test(text))&&/^(?:read|study|decipher|consult) (?:the )?(?:brass )?(?:star )?chart(?: (?:beside|by|next to) the (?:signal )?(?:lantern|light))?(?:[.,] (?:(?:the )?(?:light|lantern|signal|lighting it) can wait|leave (?:the )?(?:lantern|light|signal) (?:dark|unlit|alone|untouched)(?: for now)?))?$/.test(text))
    return form('Read the chart','read tower.chart');
  if(s.scene==='bridge'&&/^(?:lean in|bend down|lean closer) (?:for a (?:better|closer) look at|to (?:inspect|examine|study)) (?:the )?(?:brake|brake assembly|hoist)(?:,? (?:hands off|without (?:touching|moving|operating) (?:anything|it)))?$/.test(text))
    return form('Inspect the brake','observe bridge.hoist');
  if(visible('inventory.charcoal_star_map')&&/^(?:unfold|open|spread out) my (?:own )?(?:charcoal |star |charcoal star )?map (?:and|to|then) (?:read|study|examine|trace|review) (?:the (?:marks|landmarks|routes) on )?it$/.test(text))
    return form('Read my map','read inventory.charcoal_star_map');
  if(s.flags.bowlTaken){
    const show=/^(?:show|present) (mara|gorren|the hunter|the ogre) (?:my |the )?(?:cracked )?(?:clay )?bowl[.,] (?:i'm keeping|i keep|i'll keep|without giving (?:him|her) any of) my (?:money|coins|crowns)$/.exec(text);
    if(show){
      const actor=/mara|hunter/.test(show[1])?'camp.mara':'bridge.ogre';
      if(visible(actor))return form('Show '+show[1]+' the bowl','show '+actor);
    }
  }
  if(s.scene==='camp'){
    if(/^(?:(?:mara|hunter),? )?(?:(?:could|would|will|can) you (?:please )?(?:spare|give me|let me have)|(?:could|may|can) i (?:please )?(?:have|get|take)) (?:a |your |that |some |the )?(?:coil of )?(?:hemp )?rope(?: for (?:the road|my journey|the trip|my trip|the journey|me))?\??$/.test(text)&&/^(?:mara|hunter),? /.test(text))
      return form('Ask Mara for rope','request camp.mara');
    if(/^(?:introduce myself to|greet|say (?:hello|hi) to) (?:mara|the hunt(?:er|ress))$/.test(text))return form('Talk to Mara','talk camp.mara');
    if(/^(?:look over|study|examine|inspect) (?:mara's|her) (?:night[- ]sky |star )?charts,? (?:and |then |and then )(?:unfold |spread out |open )?my (?:own )?(?:charcoal )?map and (?:read|study|examine) it$/.test(text)&&visible('inventory.charcoal_star_map'))
      return form('Inspect the charts then read my map','observe camp.charts','read inventory.charcoal_star_map');
  }
  return null;
}
