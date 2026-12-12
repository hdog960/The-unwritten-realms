// A small set of productive constructions with explicit verb, participant,
// object and scope. Every match consumes the whole request. The controller
// checks the resulting operation list against the actual world handlers.
import {directCommand} from './action-sources.js';
import {describedObjects} from './scene-language.js';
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

export function phrasing(s,raw,entities){
  const text=directCommand(raw);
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
  const glimpse=/^(?:a )?(?:quick |brief |little )?(?:peek|glimpse|glance) (?:at|over|past|toward|towards) (?:the )?(.+?)(?: from (?:here|where i stand))?$/.exec(text);
  if(glimpse){
    const matches=entities.filter(e=>e.visible&&e.kind!=='cover'&&e.capabilities.includes('peek')&&e.aliases.includes(glimpse[1]));
    if(matches.length===1)return form('Peek at the '+glimpse[1],'peek '+matches[0].id);
  }
  if(s.scene==='valley'){
    if(/^(?:put|bring|raise|get) (?:my )?guard(?: up)?[,.]? (?:and |then |and then )?(?:i )?(?:study|examine|inspect|look closely at) (?:the )?(?:reeds|stalks|rushes)(?: up close| closely)?(?:,? (?:leaving (?:everything|it all) (?:in place|alone|where it is)|without (?:taking|touching) anything))?$/.test(text))
      return form('Brace for a fight and inspect the reeds','ready self','observe valley.reeds');
    if(visible('valley.bowl')&&/^(?:lift|take|pick up|retrieve|pull|fish) (?:the |that )?(?:cracked |clay |cracked clay )?(?:bowl|vessel|dish)(?: (?:up |free )?(?:from|out of) (?:the )?(?:water|reeds|shallows|mud))?(?:,? (?:coins and all|and its contents|with (?:the |its )?(?:coins|crowns)(?: still)? (?:inside|in it)|contents and all))?$/.test(text)&&
      (!/coins|crowns/.test(text)||visible('valley.coins')))return form('Take the bowl','take valley.bowl');
  }
  if(s.flags.bowlTaken||visible('valley.bowl')){
    const carried=s.flags.bowlTaken;
    const focus=carried?'inventory.clay_bowl':'valley.bowl';
    if(/^(?:(?:what is|what's) (?:that |this )?on (?:its|the bowl's) (?:rim|side|edge)\? )?(?:i )?(?:wipe|rub|clean) (?:the )?(?:mud|dirt) (?:off|away)(?: (?:the bowl|its rim|the rim))? (?:for (?:a )?(?:closer|better) look|to see (?:it|the markings) (?:clearly|better))$/.test(text)&&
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
  if(s.scene==='tower'&&/^(?:read|study|decipher|consult) (?:the )?(?:brass )?(?:star )?chart(?: (?:beside|by|next to) the (?:signal )?(?:lantern|light))?(?:[.,] (?:the )?(?:light|lantern|signal|lighting it) can wait)?$/.test(text))
    return form('Read the chart','read tower.chart');
  if(s.scene==='bridge'&&/^(?:lean in|bend down|lean closer) (?:for a (?:better|closer) look at|to (?:inspect|examine|study)) (?:the )?(?:brake|brake assembly|hoist)(?:,? (?:hands off|without (?:touching|moving|operating) (?:anything|it)))?$/.test(text))
    return form('Inspect the brake','observe bridge.hoist');
  if(s.scene==='camp'){
    if(/^(?:(?:mara|hunter),? )?(?:could|would|will|can) you (?:please )?(?:spare|give me|let me have) (?:a |your |that |some |the )?(?:coil of )?(?:hemp )?rope(?: for (?:the road|my journey|me))?\??$/.test(text)&&/^(?:mara|hunter),? /.test(text))
      return form('Ask Mara for rope','request camp.mara');
    if(/^(?:introduce myself to|greet|say (?:hello|hi) to) (?:mara|the hunt(?:er|ress))$/.test(text))return form('Talk to Mara','talk camp.mara');
    if(/^(?:look over|study|examine|inspect) (?:mara's|her) (?:night[- ]sky |star )?charts,? (?:and |then |and then )(?:unfold |spread out |open )?my (?:own )?(?:charcoal )?map and (?:read|study|examine) it$/.test(text)&&visible('inventory.charcoal_star_map'))
      return form('Inspect the charts then read my map','observe camp.charts','read inventory.charcoal_star_map');
  }
  return null;
}
