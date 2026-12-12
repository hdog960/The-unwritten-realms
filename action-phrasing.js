// A small set of productive constructions with explicit verb, participant,
// object and scope. Every match consumes the whole request. The controller
// checks the resulting operation list against the actual world handlers.
import {directCommand} from './action-sources.js';
import {describedObjects} from './scene-language.js';
import {remaining} from './region-rules.js';
import {scopedInspection} from './scoped-inspection.js';
import {localRoute} from './route-language.js';

export function sightLine(s,raw){
  if(s.scene!=='crossroads')return null;
  const text=directCommand(raw).replace(/^(?:i'd like|i would like|i want) (?:a |another )?(?:closer|better|good) look at /,'look at ')
    .replace(/ (?:in the distance|from afar)(?:,? but (?:i am|i'm) staying (?:here|at the fork))?$/,' from here').replace(/^(look at (?:the )?)old bridge/,'$1bridge');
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
  const stay=/[.,] (?:the )?(?:others|rest|other coins|other crowns) (?:stay put|stay there|stay in the bowl|remain in place)$/;
  const remainder=spare.test(text)||stay.test(text);
  if(stay.test(text))text=text.replace(stay,'');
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

// Small, reusable verb frames for ordinary player language. These consume a
// whole request including its qualifying phrase. Object and audience must
// both be present. Effects are always resolved by the existing game action.
function presentItem(text,entities){
  const recipient='(mara|the hunter|her|gorren|the ogre|him)';
  const item="(?:my |the |that )?(?:(?:muddy|cracked|clay|dark|silver|moon|charcoal|star|marked|new) )*(bowl|shard|map|charm)";
  const tail="(?:,? (?:without (?:giving it away|letting go)|keeping (?:hold of )?it|but (?:the )?(?:coins|money)(?: inside| in it)? (?:are|is) off limits))?";
  const to=new RegExp('^(?:hold|hold up|offer a look at|show|present) '+item+' (?:out |up )?(?:to |for )'+recipient+'(?: to see)?'+tail+'$').exec(text);
  const front=new RegExp('^(?:let '+recipient+' (?:see|look at)|show '+recipient+') '+item+tail+'$').exec(text);
  if(!front&&!to)return null;
  const name=to?to[1]:front[3],who=to?to[2]:front[1]||front[2];
  const allowed={bowl:['muddy','cracked','clay'],shard:['dark','moon'],map:['charcoal','star','new'],charm:['silver','moon']};
  if((text.match(/\b(?:muddy|cracked|clay|dark|silver|moon|charcoal|star|marked|new)\b/g)||[]).some(word=>!allowed[name].includes(word)))return null;
  const object=({bowl:'clay_bowl',shard:'dark_moon_shard',map:'charcoal_star_map',charm:'silver_moon_charm'})[name];
  const listener=/^(?:mara|her|the hunter)$/.test(who)?'camp.mara':'bridge.ogre';
  if(![listener,'inventory.'+object].every(id=>entities.some(e=>e.id===id&&e.visible)))return null;
  return {command:'Show '+who+' my '+name,operations:['show '+listener]};
}

function gestures(s,text,entities,form){
  const display=presentItem(text.replace(/[.,] (?:it(?:'s| is) still mine|i(?:'m| am) keeping it)(?:,? mind you)?$/,''),entities);
  if(display)return display;
  if(s.scene==='crossroads'){
    // A source-of-sound inquiry with an actual turn is a visual check.
    const pose=/^(?:first )?(?:i )?(get my guard up|raise my guard|brace myself|drop into a crouch|squat down|crouch)(?:,? (?:and |then |and then |to ))(?:i )?/.exec(text);
    const look=text.slice(pose?.[0].length||0);
    if((pose||!/^(?:turn|turn around) to see /.test(look))&&/^(?:(?:turn|spin|wheel|pivot)(?: around| round| back| on my heel| on my heels)?|look (?:back|behind me|over my shoulder)) (?:to |and )(?:see|find out|check|identify|look for|investigate) (?:what made |who made |the source of )?(?:that |the )?(?:racket|noise|sound|snap|crack|snapping|branch snap)(?: behind me)?$/.test(look)){
      if(!pose)return form('Inspect the noise','observe crossroads.noise');
      const guard=/guard|brace/.test(pose[1]);
      return form((guard?'Raise my guard':'Crouch')+' and inspect the noise',guard?'ready self':'crouch self','observe crossroads.noise');
    }
    if(/^(?:stay facing (?:forward|ahead)|keep (?:looking (?:forward|ahead)|my eyes (?:forward|ahead|on the road))|face forward)(?:,? (?:and |while ))(?:i )?(?:strain my ears|listen|listen out) for (?:the |another |that )?(?:branch )?(?:snap|crack|noise|sound)$/.test(text))
      return form('Listen for the noise','listen crossroads.noise');
  }
  if(s.scene==='chapel'&&/^(?:look up at|study|examine|follow) (?:the )?(?:chapel )?bell(?: upwards? with my eyes)?,? (?:looking|searching|checking) for (?:a |the )?(?:bell |pull )?rope$/.test(text))
    return form('Peek at the bell','peek chapel.bell');
  if(s.scene==='forest'&&entities.some(e=>e.visible&&e.id==='forest.branch')){
    if(/^(?:the|that|this) (?:straight |fallen |sturdy )?(?:branch|stick|piece of wood) (?:looks|seems) (?:useful|handy)[.,] (?:i'll|i will|i) (?:take it|pick it up|bring it along|carry it)$/.test(text))
      return form('Take the branch','take forest.branch');
    if(/^(?:take|pick up|bring along|grab|gather|collect) (?:that |the )?(?:(?:straight|fallen|sturdy|ash|dry) )?(?:branch|stick|piece of wood)(?: (?:by|beside|along|next to) (?:the )?(?:trail|path|road)| for later| along with me)$/.test(text))
      return form('Take the branch','take forest.branch');
  }
  if(s.scene==='valley'&&s.flags.reedsInspected&&!s.flags.bowlTaken){
    // With an anaphor, both the container and its contents must have
    // appeared together in the immediately preceding local observation.
    const prior=s.memory.events.at(-1);
    const pair=prior?.turn===s.turn&&prior.scene===s.scene&&
      ['valley.bowl','valley.coins'].every(id=>prior.referenceTrail?.includes(id));
    if(pair&&remaining(s.flags)&&/^(?:lift|take|pick|pull|scoop) it(?: up| out)?,? (?:coins and all|with (?:the )?coins still (?:inside|in it))(?:[.,] (?:i'll|i will|i) (?:keep|leave) them (?:there|in there|inside|in it)(?: for now)?)?$/.test(text))
      return form('Take the bowl','take valley.bowl');
    const inside=/^(?:take|pick up|lift|grab) (?:the |that )?(?:cracked |clay )?bowl,? (?:keeping|leaving) (?:the )?(?:other |remaining )?(one|two|three|[123])(?: coins?| crowns?)?(?: right where they are)? (?:inside|in) (?:it|the bowl)$/.exec(text);
    if(inside&&remaining(s.flags)===(({one:1,two:2,three:3})[inside[1]]||Number(inside[1])))
      return form('Take the bowl','take valley.bowl');
    const rest=/^(?:now for|take|pocket|pick up) (?:the )?(?:other|remaining|last) (one|two|three|[123])(?: coins?| crowns?)?,? (?:but |and )?leave (?:the )?(?:dish|bowl|container) (?:behind|there|alone|in place)$/.exec(text);
    if(rest&&remaining(s.flags)>0&&remaining(s.flags)<3)return form('Take '+rest[1]+' coins','take valley.coins');
    const carry=/^(?:lift|take|pick up|retrieve|carry) (?:the |that )?(?:whole )?(?:thing|bowl|dish)(?: (?:out of|from) (?:the )?(?:reeds|shallows|water))?,? (?:coins and all|with (?:everything|the coins|its contents)(?: still)? (?:in it|inside))$/.test(text);
    if(carry&&(!text.includes('thing')||s.flags.focusId==='valley.bowl'||s.flags.focusId==='valley.reeds')&&(!text.includes('coins')||remaining(s.flags)))
      return form('Take the bowl','take valley.bowl');
  }
  if(s.flags.bowlTaken){
    if(s.flags.focusId==='inventory.clay_bowl'&&/^(?:(?:what's|what is) (?:under|beneath) (?:the )?(?:grime|mud|dirt)\? (?:i )?)?(?:wipe|rub|brush|clean) (?:the |its )?(?:rim|lip|edge) (?:clean|off)(?: for (?:a )?(?:better|closer|good) look)?$/.test(text))
      return form('Inspect the bowl','observe inventory.clay_bowl');
    const empty=/^(?:take|fish|lift|scoop|pull) (?:all )?(one|two|three|[123]) (?:old )?(?:coins|crowns) (?:out of|from) (?:the |my )?(?:clay )?bowl (?:and|then) (?:put|slip|tuck|drop) them (?:in|into) my (?:purse|pocket|pack)$/.exec(text);
    if(empty&&remaining(s.flags)===(({one:1,two:2,three:3})[empty[1]]||Number(empty[1])))
      return form('Take '+empty[1]+' coins','take valley.coins');
    const named=/(?:bowl|dish)/.test(text);
    if((named||s.flags.focusId==='inventory.clay_bowl')&&
      /^(?:clean|rub|wipe|buff|brush) (?:the )?(?:mud|dirt|muck|grime) (?:off|from) (?:its |the |the bowl's )?(?:lip|edge|rim|bowl)(?: with my (?:sleeve|thumb|hand))?(?: (?:so i can|to) (?:see|make out|examine|study) (?:the |that )?(?:little )?(?:pattern|scene|drawing|marks|design|picture))?$/.test(text))
      return {...form('Inspect the bowl','observe inventory.clay_bowl'),cloth:text.includes('with my sleeve')};
  }
  if(s.scene==='chapel'&&/^(?:have|take|get) (?:a )?(?:good |closer |proper )?look (?:in|inside|into) (?:the )?(?:silver )?reliquary,? (?:keeping my hands to myself|without touching (?:it|anything))$/.test(text))
    return form('Inspect the reliquary','observe chapel.reliquary');
  if(s.scene==='chapel'&&entities.some(e=>e.visible&&e.id==='chapel.charm')&&
     /^(?:slip|place|put|tuck|stash) (?:that |the )?(?:silver )?(?:moon )?charm (?:in|into) my (?:pack|bag|pocket)(?:,? (?:then|and|and then) (?:give it a closer look|inspect it|examine it))?$/.test(text)){
    if(/\bit\b/.test(text))return form('Take the charm and examine it','take chapel.charm','observe inventory.silver_moon_charm');
    return form('Take the silver moon charm','take chapel.charm');
  }
  if(s.scene==='sluice'&&/^(?:size up|take a look at|check out|examine|inspect) (?:the )?(?:iron )?(?:grate|bars|gate)$/.test(text))
    return form('Inspect the grate','observe sluice.grate');
  if(s.scene==='sluice'&&/^(?:read|study|check|inspect|examine|trace) (?:the )?(?:marks?|writing|carvings?|inscription)(?: (?:cut |carved )?(?:into|on|in) (?:the )?(?:stonework|masonry|wall|stone))?(?: (?:next to|beside|by) the (?:bronze )?wheel| to (?:learn|figure out|see) which way (?:to turn|the wheel goes)(?: the wheel)?)?$/.test(text))
    return form('Read the marks','read sluice.marks');
  if(s.scene==='tower'){
    if(/^(?:time to (?:keep my word|make good on my promise)\. (?:i )?)?(?:light|ignite|kindle) (?:the |that )?(?:signal )?lantern(?: and (?:watch|check) (?:the )?keep for (?:an? )?(?:answer|reply|response))?$/.test(text))
      return form('Light the signal lantern','light tower.lantern');
    if(/^(?:inspect|check out|check|study|examine) the (?:signal )?lantern before (?:i )?(?:try anything|touching it|doing anything|lighting it)$/.test(text))
      return form('Inspect the lantern','observe tower.lantern');
  }
  if(entities.some(e=>e.id==='inventory.charcoal_star_map'&&e.visible)&&
    /^(?:unfold|spread|spread out|open|check|inspect) my (?:new |own )?(?:copy|map)(?: out)? (?:for (?:a look|(?:her|mara's) mark)|to see (?:which|what) (?:places|landmarks) are marked)(?:[.,] leave (?:hers|mara's) alone)?$/.test(text))
    return form('Read my map','read inventory.charcoal_star_map');
  if(s.scene==='bridge'&&s.flags.maraVouched&&s.inventory.includes('Charcoal star map')&&
    /^(?:show|present) (?:him|gorren|the ogre) (?:mara's|her|the hunter's) (?:mark|hook|sign) on (?:the |my )?(?:charcoal )?map$/.test(text))
    return form('Show Gorren my map','show bridge.ogre');
  if(s.scene==='bridge'){
    if(/^(?:count out|count up) (?:the |my )?(?:three|3) (?:coins|crowns) for (?:gorren|the ogre) and (?:hand|pass|give) them (?:over|to him)(?:[.,] (?:i'll|i will|i) (?:wait|stay) here)?$/.test(text))
      return form('Pay the ogre three crowns','pay bridge.ogre');
    if(/^(?:(?:here you (?:go|are)|there you go),? (?:gorren|ogre)[.,!] (?:i )?)?pay (?:him|gorren|the ogre) (?:the )?(?:whole |full |entire )?(?:three|3) (?:coins|crowns)$/.test(text))
      return form('Pay the ogre three crowns','pay bridge.ogre');
    const brake='(?:the |that )?(?:bad |damaged |worn |broken )?(?:brake|hoist|brake assembly)';
    if(new RegExp('^(?:(?:check|see) how (?:sound|safe|stable) '+brake+' is|give '+brake+' (?:another|a second|a closer) (?:look|inspection)|have a closer look at '+brake+' without (?:moving|touching) (?:any of )?the machinery)$').test(text))
      return form('Inspect the brake','observe bridge.hoist');
    if(new RegExp('^warn (?:gorren|the ogre|him) about '+brake+'$').test(text))return form('Warn Gorren about the slab','warn bridge.ogre');
    if(/^(?:carefully )?lower (?:the |that )?slab (?:safely|under control|to make it safe|to the ground)$/.test(text))
      return form('Lower the slab using the hoist','lower bridge.slab');
    if(new RegExp('^(?:(?:put my supplies to use and|use my supplies to) )?(?:fix|repair|mend) '+brake+'$').test(text))
      return form('Repair the retaining peg','repair bridge.peg');
  }
  if(s.scene==='fortress'&&/^(?:take (?:a |another )?look at|check(?: out)?|inspect|examine) (?:the )?hatch,? (?:and |but )?leave it (?:shut|closed|alone)$/.test(text)&&!s.flags.vaultOpen)
    return form('Inspect the hatch','observe fortress.hatch');
  if(s.scene==='vault'){
    // Bind "it" to an expressly named power in the same immediate
    // declaration only. No claim is inferred from a wish by itself.
    if(/^(?:want|choose) (?:that|the|this) (?:beacon's |beacon )?power for (?:myself|me)[.,] (?:i )?(?:claim|take) it(?: for myself)?$/.test(text))
      return form('Claim the beacon','claim vault.beacon');
    if(s.inventory.includes('Dark moon shard')&&/^(?:inspect|examine|look over|study|look at) (?:the |my )?(?:dark )?(?:moon )?shard in my (?:pack|bag|inventory)$/.test(text))
      return form('Inspect my shard','observe inventory.dark_moon_shard');
    if(/^(?:study|read|decipher) (?:what )?(?:the )?(?:wall|inscriptions|writing|wall inscriptions)(?: says?)? (?:about (?:the )?rings|to (?:learn|see|discover) how (?:the )?rings (?:line up|align|fit together))$/.test(text))
      return form('Read the inscriptions','read vault.inscriptions');
    if(/^(?:use|fit) (?:my |the )?(?:silver )?(?:moon )?charm to restore (?:the )?(?:moon )?beacon$/.test(text)&&s.inventory.includes('Silver moon charm'))
      return form('Restore the beacon','restore vault.beacon');
  }
  return null;
}

export function phrasing(s,raw,entities){
  const text=directCommand(raw).replace(/^(?:(?:i'd|i would) like (?:to )?|i'll |we'll |let's )/,'');
  if(!text)return null;
  const visible=id=>entities.some(e=>e.id===id&&e.visible);
  const form=(command,...operations)=>({command,operations});
  // A deferral may exclude the other fork, never the route taken.
  let trip=raw;
  if(s.scene==='forest'){
    const defer=/^(?:i'll |i will )?(?:leave|save) (?:that |the )?(?:climb|tower|uphill path) for later[.,] ((?:i )?(?:follow|head|go|walk) .+)$/i.exec(raw);
    if(defer)trip=defer[1];
  }
  // Posture and travel are separate acts. Require an explicit named
  // destination, keeping the first step only inside a validated two-step turn.
  const rising=/^(?:stand(?: up)?|rise|(?:get|come) back (?:up )?(?:on|to) my feet)(?:,? (?:and then|and|then) |[.] (?:then )?)(?:i )?(.+)$/.exec(text);
  if(rising){
    const exit=localRoute(s,rising[1],entities);
    if(exit)return form('Stand up and '+exit.command,'stand self','move '+exit.target);
  }
  const travel=attention(s,raw.toLowerCase().replace(/’/g,"'").replace(/[.!]+$/,''),entities)||localRoute(s,trip,entities);
  if(travel&&(trip===raw||travel.target==='route.camp')&&travel.command.toLowerCase()!==raw.toLowerCase().replace(/[.!]$/,''))return form(travel.command,'move '+travel.target);

  const gesture=gestures(s,text,entities,form)??scopedInspection(s,text,entities);
  if(gesture)return gesture;
  // Admit specific material acts when the exact tool, item or goal is
  // unambiguous. They still go through the same ownership and ending checks.
  if(s.scene==='forest'&&visible('forest.branch')&&/^(?:take|pick up|gather|collect) (?:the |that )?(?:(?:straight|ash|fallen|sturdy) ){1,3}(?:branch|stick)$/.test(text))
    return form('Take the branch','take forest.branch');
  if(s.scene==='chapel'&&visible('chapel.charm')&&/^(?:take|pick up|pocket|lift|remove) (?:the |that )?(?:silver )?(?:moon )?charm (?:from|out of) (?:the )?(?:open )?(?:silver )?(?:reliquary|case)$/.test(text))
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
    if(/^(?:comb|search|rummage through|sift through) (?:the )?(?:reeds|stalks|rushes)(?: again)? for (?:any )?(?:money|loose change|coins|crowns)(?: (?:that )?i (?:might have )?missed)?$/.test(text))
      return form('Part the reeds without taking anything','search valley.reeds');
    if(/^(?:part|separate|search|push aside) (?:the |those )?(?:reeds|rushes|stalks)(?: and (?:peer|look|check)(?: right)? (?:down to|among|between) (?:their |the )?(?:roots|stems))?[.,] (?:no (?:souvenirs|taking anything)|leave (?:everything|the money) (?:alone|in place))$/.test(text))
      return form('Part the reeds without taking anything','search valley.reeds');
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
    return form('Peek at the bell','peek chapel.bell');
  if(s.scene==='sluice'&&/^(?:study|read|inspect|decipher|look at|examine) (?:the )?(?:carved )?(?:marks?|signs?|carvings?|arrows?|inscriptions?)(?: (?:on|in) (?:the )?(?:wall|stone|masonry|stonework))?$/.test(text))
    return form('Read the marks','read sluice.marks');
  if(s.scene==='fortress'){
    if(/^(?:go|walk|step|move) (?:up |over )?to (?:the )?(?:ruined )?throne and (?:read|study|decipher) (?:what's written|the writing|the letters|the inscription) on (?:it|its arm)$/.test(text))return form('Read the throne','read fortress.throne');
    const unlock=text.replace(/,? (?:but|and) (?:pause|stay|stop|wait) (?:at the top|upstairs|here)$/,'');
    if(/^(?:fit|put) (?:the |my )?(?:silver )?(?:moon )?charm (?:to|in|into) (?:the )?hatch and (?:open|unlock) it$/.test(unlock))
      return form('Open the hatch with the charm','open fortress.hatch');
    if(/^(?:bend down|lean in|stoop) to (?:read|study|decipher) (?:what's written|the writing|the inscription) on (?:the )?throne$/.test(text))return form('Read the throne','read fortress.throne');
    if(/^(?:read|decipher|study|examine) (?:the )?(?:message|writing|inscription|letters|words|carving) (?:carved )?(?:on|in|into) (?:the )?(?:arm of the )?throne(?: arm)?$/.test(text))
      return form('Read the throne','read fortress.throne');
    if(/^(?:use (?:my |the )?(?:silver )?(?:moon )?charm to (?:open|unlock) (?:the )?(?:moon[- ]locked )?hatch|(?:open|unlock) (?:the )?(?:moon[- ]locked )?hatch (?:using|with) (?:my |the )?(?:silver )?(?:moon )?charm)$/.test(unlock))
      return form('Open the hatch with the charm','open fortress.hatch');
  }
  if(s.scene==='tower'&&!(s.flags.towerSignal&&/dark|unlit/.test(text))&&/^(?:read|study|decipher|consult) (?:the writing on )?(?:the )?(?:brass )?(?:star )?chart(?: (?:beside|by|next to|near) the (?:signal )?(?:lantern|light))?(?:[.,] (?:(?:the )?(?:light|lantern|signal|lighting it) can wait|leave (?:the )?(?:lantern|light|signal|wick) (?:dark|unlit|alone|untouched)(?: for now)?))?$/.test(text))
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
