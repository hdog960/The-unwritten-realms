import {carriedForm,regionalObject} from './world-bible.js';

// Match the whole request. A question about an investigation can explain
// an instruction, but cannot supply a missing tool, target or physical act.
// Capitals below are internal noun classes introduced after lowercasing.
const branch=/\b(?:(?:the |one )?(?:(?:wide|fat|broad|thick|thin|narrow|pointed|blunt) )?(?:tip|end) of )?(?:(?:my|our|the|this|that|a|an|same|long|old|ash|sturdy|straight|fallen|wooden|walking|(?:bit|piece|length|chunk|lump) of) ){0,5}(?:stick|branch|staff|pole|bough|cane|wood|timber|(?:fallen|ash|wooden) limb|rod)\b/g;
const forestTool=/\b(?:TOOL from|(?:(?:my|our) (?:find|discovery|souvenir|prize)|(?:what|(?:the|that|this) (?:thing|item|object|one)|TOOL) (?:that )?(?:i|we) (?:found|gathered|took|got|collected|picked up|brought)) (?:back )?(?:in|from|at)) (?:the )?(?:forest|woods|woodland|thornwood|trees|pines)\b/g;
const stick=carriedForm('forest.branch');
const reeds=/\b(?:(?:the|these|those|that|this|thick|tall|dense|wet|long) ){0,3}(?:reeds|reed ?bed|reed clumps|rushes|bulrushes|cattails|stalks|stems|marsh grass)\b/g;
const water=/\b(?:(?:the|that|this|these|those|a|same|black|dark|chapel|valley) ){0,3}(?:waters?|current|flow|channel|stream|shallows|flood ?waters?|pool)\b/g;
const bed=/\b(?:the |that |this )?(?:bottom|depths?|solid ground|floor|(?:stream|river) ?bed|bed)\b/g;
const manner=/\b(?:nice and (?:easy|slow)|slowly|carefully|thoroughly|gently|cautiously|quietly|manually|right now|now|one by one|in (?:small |little )?(?:bunches|handfuls|groups|clumps))\b/g;
const actor=/^(?:please |let's |let me |let us |(?:i|we)(?:'ll| will|'m|'re| am| are)? (?:want to |try to |going to )?)?/;
const finished=/^(?:enough(?: of)?|no more|(?:i'm|we're|i am|we are) (?:done|finished)(?: with)?) (?:poking|prodding|probing|sounding|looking|listening|watching|testing|checking|searching)(?: (?:about|around|at|to|in|under|down|through|underwater|here|there|for now|WATER|BED|REEDS)){0,5}$/;

// A place can identify an unnamed tool only if there was one actual
// acquisition there. Check all gains, even within a single turn. A later
// loss cannot be undone by a stale flag or by testimony about the find.
function forestFind(s){
  if(!s.flags.branchFound||!s.visited?.includes('forest')||!Array.isArray(s.memory?.events))return false;
  let found=false;
  for(const event of s.memory.events){
    if(!(event.turn>0&&event.turn<=s.turn))continue;
    const pack=event.changes.find(c=>c.field==='inventory');
    if(!pack)continue;
    if(!Array.isArray(pack.before)||!Array.isArray(pack.after))return false;
    if(found&&(!pack.before.includes(stick.name)||!pack.after.includes(stick.name)))return false;
    if(event.scene!=='forest'&&!event.changes.some(c=>c.field==='scene'&&c.after==='forest'))continue;
    for(const gain of pack.after){
      if(pack.before.includes(gain))continue;
      if(found||gain!==stick.name||!event.changes.some(c=>c.field==='flags.branchFound'&&c.before===false&&c.after===true))return false;
      found=true;
    }
  }
  return found;
}

// Only complete, static clauses may be set aside. Packing, retrieving,
// spending, or using a second object would require a different plan.
const packed=/^(?:with )?(?:the |that |my |our )?(.+?) (?:is )?(?:already |still )?(?:safely )?(?:safe|secure|secured|stowed|tucked|packed|stored|put away|tucked away)(?: (?:in|inside) (?:a |the |my |our )?(?:pack|backpack|pocket|bag|pouch|satchel))?$/;
const deferred=/^(?:the|those|that|these|this) (?:other |remaining |rest of the )?(?:old )?(?:coins|crowns|money|cash) (?:can|will|may) (?:wait|stay put|remain untouched|stay in (?:the |that )?bowl|stay where (?:it is|they are))(?: for now)?$/;
function waterContext(s,part){
  if(/^(?:back )?(?:at|by|beside) WATER(?: now| again)?$/.test(part))return true;
  if(/^(?:never mind|forget|disregard) (?:the|those|these) (?:coins|crowns|money|cash|bowl|dish)$/.test(part))return s.flags.reedsInspected;
  if(deferred.test(part))return !!regionalObject(s,'valley.coins');
  const noun=packed.exec(part)?.[1];
  if(!noun)return false;
  if(/^(?:silver |little |small |moon |moon-shaped ){0,3}(?:charm|relic|trinket|pendant|amulet|talisman|locket|medallion)$/.test(noun))
    return s.flags.chapelRelic&&s.inventory.includes(carriedForm('chapel.charm').name);
  if(/^(?:cracked |clay |old ){0,3}(?:bowl|dish|crock)$/.test(noun))
    return s.flags.bowlTaken&&s.inventory.includes(carriedForm('valley.bowl').name);
  return false;
}

function previousObservation(phrase,search){
  if(!finished.test(phrase))return false;
  // Never discard a restriction on the very act being proposed.
  if(/\b(?:looking|listening|watching)\b/.test(phrase))return true;
  if(search)return !/\b(?:searching|REEDS)\b/.test(phrase);
  return /\bREEDS\b/.test(phrase);
}

const depth=/^(?:how deep (?:it|WATER) (?:is|are|goes|gets|runs)|how far down (?:it|BED) is)(?: (?:right )?here)?(?: underfoot| below us| beneath (?:me|us))?$/;
function waterGoal(q){
  return depth.test(q)||/^(?:can (?:i|we) )?(?:trace|track) WATER(?: (?:any |a little )?(?:further|farther))?$/.test(q)||
    /^(?:how deep|how far down|where|which way|what direction|which direction) (?:(?:does|is|are) )?(?:it|WATER)(?: (?:go|goes|get|run|runs|lead|leads|flow|flows|pull|pulls|is|are))?(?: here)?$/.test(q)||
    /^(?:does |do |are )?(?:it|WATER|they) (?:join up|connect|link up|connected)$/.test(q);
}

function reedGoal(q){
  const subject=/^(?:(?:is there |is |there is |there's )?(?:anything|something)|what|who)(?:'s| is| might be)? (.+)$/.exec(q);
  if(!subject)return false;
  const rest=subject[1].replace(/^(?:tucked|stuck|caught|hidden|hiding|tangled|lodged|lying|lurking|snagged|trapped)(?: |$)/,'');
  return !rest||/^(?:lies )?(?:down )?(?:(?:in|among|between|under|inside|at) )?(?:there|here|inside|them|their roots|REEDS)$/.test(rest);
}

function reedSearch(order){
  const action=order
    .replace(/^(?:(?:i|we)(?:'ll| will)? )?take (?:my|our) time (?=[a-z]+ing )/,'')
    .replace(/ and (?:check|look|search)(?:ing)? (?:right )?(?:down )?(?:at|among|between) (?:their|the) (?:bases|roots|stems)$/,'')
    .replace(/ (?:without taking anything|taking nothing|leaving everything in place)$/,'')
    .replace(/^(?:with|using) (?:my |our )?(?:bare )?(?:hands?|fingers?) /,'')
    .replace(/ (?:by hand|with (?:my |our )?(?:bare )?(?:hands?|fingers?))$/,'')
    .replace(actor,'');
  return /^(?:part(?:ing)?|spread(?:ing)?|separat(?:e|ing)) REEDS(?: apart| aside)?$/.test(action)||
    /^(?:push(?:ing)?|pull(?:ing)?|mov(?:e|ing)|brush(?:ing)?|sweep(?:ing)?) (?:REEDS (?:aside|apart|back)|(?:aside|apart|back) REEDS)$/.test(action)||
    /^(?:search|comb)(?:ing)? REEDS$/.test(action)||
    /^(?:search(?:ing)?|comb(?:ing)?|rummag(?:e|ing)|sift(?:ing)?|rak(?:e|ing)|dig(?:ging)?)(?: around| about)? (?:through|in|among|between) REEDS$/.test(action);
}

function sounding(order){
  // A tool must actually modify the probe. An unrelated mention of
  // the branch, a different implement or a second site won't parse.
  const action=order.replace(actor,'')
    .replace(/ WATER (?:right )?here /,' WATER ')
    .replace(/ (?:right )?where WATER (?:goes|vanishes|disappears|drains|sinks|runs|flows|gulps)(?: away| down)?(?= |$)/,'')
    .replace(/ (?:down )?(?:under|beneath|by|beside|around|near|between|at) (?:the |that |this )?(?:(?:collapsed|stone|flooded) )?(?:pews?|altar(?: stone)?|steps)(?= |$)/,'')
    .replace(/ (?:right |all the way )?down\b/,' down');
  const probe=action.replace(/^(?:using|with) TOOL /,'').replace(/^use TOOL to /,'').replace(/ (?:with|using) TOOL$/,'');
  if(probe!==action){
    if(action.indexOf('TOOL')!==action.lastIndexOf('TOOL'))return false;
    const verb=probe.replace(actor,'');
    return /^(?:sound(?:ing)?|plumb(?:ing)?|prob(?:e|ing)) WATER$/.test(verb)||
      /^(?:prob(?:e|ing)|sound(?:ing)?|plumb(?:ing)?|test(?:ing)?|measur(?:e|ing)|check(?:ing)?|gaug(?:e|ing)|feel(?:ing)?|pok(?:e|ing)|fish(?:ing)?|reach(?:ing)?|find)(?: around| about)?(?: down)?(?: for| at| on| along| to)? BED(?: of WATER| in WATER)?$/.test(verb)||
      depth.test(/^(?:judge|check|measure|test|gauge|determine|find out|work out|figure out) (.+)$/.exec(verb)?.[1]);
  }
  return /^(?:lower|push|sink|press|plant|plunge|dip|slide|ease|jab|poke|put|down goes) TOOL(?: down)?(?: (?:in|into|through) WATER)? (?:to|to (?:feel for|reach|find|touch)|(?:until|till) (?:i|we|it|the tip) (?:hits?|reach(?:es)?|finds?|touch(?:es)?|feels?)) BED$/.test(action);
}

export function learnedMethod(s,raw,id){
  const search=id==='part_reeds';
  if(!s||!['part_reeds','sound_water'].includes(id)||typeof raw!=='string'||raw.length>400)return null;
  if(search&&s.scene!=='valley')return null;
  if(!search&&(!['valley','chapel','vault'].includes(s.scene)||!s.flags||s.flags.ending||s.flags.spearCrafted||
    s.flags.bridgePeg==='repaired'||!Array.isArray(s.inventory)||!s.inventory.includes(stick.name)))return null;
  const text=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
  if(!search&&(s.scene!=='valley'&&/\b(?:valley|stream|streambed|shallows)\b/.test(text)||
    s.scene!=='chapel'&&/\b(?:chapel|altar|pews?|steps|floor|flood\w*)\b/.test(text)||
    s.scene!=='vault'&&/\b(?:dark|black) pool\b/.test(text)))return null;

  const goal=search?reedGoal:waterGoal;
  const method=search?reedSearch:sounding;
  let nouns=text.replace(branch,'TOOL');
  if(!search)nouns=nouns.replace(forestTool,match=>forestFind(s)?'TOOL':match);
  const clauses=nouns.replace(reeds,'REEDS').replace(water,'WATER').replace(bed,'BED')
    .split(/(?<=[.!?;])\s*/).filter(Boolean);
  let acted=false,asked=false;
  for(const clause of clauses){
    const pieces=clause.replace(/[.!?;]$/,'').trim().split(/ *, */);
    const parts=search||clause.endsWith('?')?pieces:pieces.filter(part=>!waterContext(s,part));
    if(!parts.length)continue;
    const phrase=parts.join(' ').trim();
    const inquiry=/^(?:(?:i|we) (?:wonder|want to (?:know|see|find out))|(?:i'm|we're) wondering) (?:whether |if )?(.+)$/.exec(phrase);
    if(clause.endsWith('?')||inquiry&&!phrase.includes('TOOL')){
      if(asked||!goal(inquiry?.[1]||phrase))return null;
      asked=true;
      continue;
    }
    if(!acted&&previousObservation(phrase,search))continue;
    if(search&&acted&&/^(?:leave|keep) (?:it|them|everything|anything|whatever (?:i|we) find) (?:alone|in place|untouched|where (?:it is|they are))$/.test(phrase))continue;
    const order=phrase.replace(manner,' ').replace(/\s+/g,' ').trim();
    if(acted)return null;
    if(!method(order)){
      const purpose=/ (?:to|and) (?:see|check|learn|discover|find out) (?:if |whether )?(.+)$/.exec(order);
      if(!purpose||!goal(purpose[1])||!method(order.slice(0,purpose.index)))return null;
    }
    acted=true;
  }
  return acted?id:null;
}
