// Match the whole request. A question about an investigation can explain
// an instruction, but cannot supply a missing tool, target or physical act.
// Capitals below are internal noun classes introduced after lowercasing.
const branch=/\b(?:(?:the |one )?(?:tip|end) of )?(?:(?:my|our|the|this|that|a|an|same|long|old|ash|sturdy|straight|fallen|wooden|walking|bit of|piece of|length of|chunk of) ){0,5}(?:stick|branch|staff|pole|bough|cane|wood|timber|(?:fallen|ash|wooden) limb|rod)\b/g;
const reeds=/\b(?:(?:the|these|those|that|this|thick|tall|dense|wet|long) ){0,3}(?:reeds|reed ?bed|reed clumps|rushes|bulrushes|cattails|stalks|stems|marsh grass)\b/g;
const water=/\b(?:(?:the|that|this|these|those|a|same|black|dark|chapel|valley) ){0,3}(?:waters?|current|flow|channel|stream|shallows|flood ?waters?|pool)\b/g;
const bed=/\b(?:the |that |this )?(?:bottom|depths?|solid ground|floor|(?:stream|river) ?bed|bed)\b/g;
const manner=/\b(?:nice and (?:easy|slow)|slowly|carefully|thoroughly|gently|cautiously|quietly|manually|right now|now|one by one)\b/g;
const actor=/^(?:please |let's |let me |let us |(?:i|we)(?:'ll| will|'m|'re| am| are)? (?:want to |try to |going to )?)?/;
const finished=/^(?:enough(?: of)?|no more|(?:i'm|we're|i am|we are) (?:done|finished)(?: with)?) (?:poking|prodding|probing|sounding|looking|listening|watching|testing|checking|searching)(?: (?:about|around|at|to|in|under|down|through|underwater|here|there|for now|WATER|BED|REEDS)){0,5}$/;

function previousObservation(phrase,search){
  if(!finished.test(phrase))return false;
  // Never discard a restriction on the very act being proposed.
  if(/\b(?:looking|listening|watching)\b/.test(phrase))return true;
  if(search)return !/\b(?:searching|REEDS)\b/.test(phrase);
  return /\bREEDS\b/.test(phrase);
}

function waterGoal(q){
  return /^(?:can (?:i|we) )?(?:trace|track) WATER(?: (?:any |a little )?(?:further|farther))?$/.test(q)||
    /^(?:how deep|how far down|where|which way|what direction|which direction) (?:(?:does|is|are) )?(?:it|WATER)(?: (?:go|goes|get|run|runs|lead|leads|flow|flows|pull|pulls|is|are|here))?$/.test(q)||
    /^(?:does |do |are )?(?:it|WATER|they) (?:join up|connect|link up|connected)$/.test(q);
}

function reedGoal(q){
  return /^(?:(?:is there |is |there is |there's )?(?:anything|something)|what|who)(?:'s| is| might be)?(?: (?:stuck|caught|hidden|hiding|tangled|lodged|lying|lurking|here|lies|inside|snagged|trapped|in|among|between|under|down|at|them|there|their roots|REEDS)){1,6}$/.test(q);
}

function reedSearch(order){
  const action=order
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
    .replace(/ (?:right )?where WATER (?:goes|vanishes|disappears|drains|sinks|runs|flows|gulps)(?: away| down)?(?= |$)/,'')
    .replace(/ (?:down )?(?:under|beneath|by|beside|around|near|between|at) (?:the |that |this )?(?:(?:collapsed|stone|flooded) )?(?:pews?|altar(?: stone)?|steps)(?= |$)/,'')
    .replace(/ (?:right |all the way )?down\b/,' down');
  const probe=action.replace(/^(?:using|with) TOOL /,'').replace(/^use TOOL to /,'').replace(/ (?:with|using) TOOL$/,'');
  if(probe!==action){
    if(action.indexOf('TOOL')!==action.lastIndexOf('TOOL'))return false;
    const verb=probe.replace(actor,'');
    return /^(?:sound(?:ing)?|plumb(?:ing)?|prob(?:e|ing)) WATER$/.test(verb)||
      /^(?:prob(?:e|ing)|sound(?:ing)?|plumb(?:ing)?|test(?:ing)?|measur(?:e|ing)|check(?:ing)?|gaug(?:e|ing)|feel(?:ing)?|pok(?:e|ing)|fish(?:ing)?|reach(?:ing)?|find)(?: around| about)?(?: down)?(?: for| at| on| along| to)? BED(?: of WATER| in WATER)?$/.test(verb)||
      /^(?:judge|check|measure|test|gauge|find out) how deep WATER (?:is|are|goes)$/.test(verb);
  }
  return /^(?:lower|push|sink|press|plant|plunge|dip|slide|ease|jab|poke|put|down goes) TOOL(?: down)?(?: (?:in|into|through) WATER)? (?:to|to (?:feel for|reach|find|touch)|(?:until|till) (?:i|we|it|the tip) (?:hit|reach|find|touch|feel)s?) BED$/.test(action);
}

export function learnedMethod(s,raw,id){
  const search=id==='part_reeds';
  if(!s||!['part_reeds','sound_water'].includes(id)||typeof raw!=='string'||raw.length>400)return null;
  if(search&&s.scene!=='valley')return null;
  if(!search&&(!['valley','chapel','vault'].includes(s.scene)||!s.inventory?.includes('Sturdy branch')))return null;
  const text=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/[,\s]+/g,' ').trim();
  if(!search&&(s.scene!=='valley'&&/\b(?:valley|stream|streambed|shallows)\b/.test(text)||
    s.scene!=='chapel'&&/\b(?:chapel|altar|pews?|steps|floor|flood\w*)\b/.test(text)||
    s.scene!=='vault'&&/\b(?:dark|black) pool\b/.test(text)))return null;

  const goal=search?reedGoal:waterGoal;
  const method=search?reedSearch:sounding;
  const clauses=text.replace(branch,'TOOL').replace(reeds,'REEDS').replace(water,'WATER').replace(bed,'BED')
    .split(/(?<=[.!?;])\s*/).filter(Boolean);
  let acted=false,asked=false;
  for(const clause of clauses){
    const phrase=clause.replace(/[.!?;]$/,'').trim();
    if(clause.endsWith('?')){
      if(asked||!goal(phrase))return null;
      asked=true;
      continue;
    }
    if(!acted&&previousObservation(phrase,search))continue;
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
