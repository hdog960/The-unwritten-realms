// The model selects a currently available action, never a quantity, a
// destination inventory, a tool, or an award of its own. All material changes
// still go through the world's handlers when the chosen command is replayed.
import {handInWater,immersion} from './meaning-language.js';
import {letObserve} from './social-options.js';
import {remaining,crowns} from './region-rules.js';

const bowl=/\b(?:bowl|dish|vessel|container|crock|cup|pottery|clay|crockery|earthenware|crockpot|ceramic|pot|thing)\b/i;
const art=/\b(?:etch(?:ing|ings|ed)?|rim|lip|pictures?|drawings?|image|designs?|engrav(?:ed|ings?)|markings?|patterns?|carv(?:ed|ings?)|sketch|motif|illustration|grime|silt|decoration|inscriptions?|relief|figures?|workmanship)\b/i;
const coins=/\b(?:coins?|crowns?|money|pouch|wallet|loot|metal|mates?|twins?|remainder|cash|change|contents|treasure|currency|pieces?|purse|pocket|pair|couple|both|those|them|these|others?|rest|last|remaining|additional)\b/i;
const charm=/\b(?:charm|silver|moon|jewel\w*|locket|bauble|ornament|token|accessory|medallion|crescent|bauble|jewellery|jewelry|keepsake|trinket|talisman|relic|pendant|amulet|treasure|keepsake|necklace)\b/i;
const branch=/\b(?:branch|ash|stick|wood|deadwood|deadfall|firewood|bough|limb|pole|rod|staff|wooden|walking aid|walking stick|sapling|baton|twig|cane|timber)\b/i;
const lantern=/\b(?:lantern|lamp|wick|blaze|signal(?:ing|ling)?|flame|beacon|light|flash|flame|torch|wick|lighthouse|fire)\b/i;
const map=/\b(?:map|copy|paper|parchment|sketch|landmarks?|places|locations|charcoal|drawing|unfold|unroll|directions)\b/i;
const surface=/\b(?:water|pool|pond|current|flow|stream|shallows|flood(?:waters?)?|flooded steps|surface|ripples?|foam)\b/i;
const reeds=/\b(?:reeds?|rushes|stems?|stalks?|reed ?bed|marsh grass|bulrushes|cattails)\b/i;
const study=/\b(?:examine|study|investigate|look|see|check|scrutinize|scrutinise|identify|peer|closer|read|wipe|clean|rub|inspect(?:ion)?|examination)\b/i;
const pronoun=/\b(?:it|its|that|this)\b/i;
const plural=/\b(?:those|these|them|rest|others|remaining|both)\b/i;
const either=(a,b)=>new RegExp(a.source+'|'+b.source,'i');
const water=either(surface,/\b(?:depth|deep|bottom|riverbed|altar|pews?|steps?)\b/i);

// Keep the question together with its subject. An adjective describing
// the pickup (e.g. “the engraved bowl”) asks for no extra observation.
function studyClauses(raw){
  if(!raw||/["“”`]/.test(raw))return [];
  return raw.split(/(?:[.!?;]+\s*|\s+(?:and|then)\s+)/i).filter(clause=>
    !/\b(?:not|no|never|don['’]t|won['’]t|without|avoid|skip|later|eventually|instead|might|maybe|someone|else|coins?|crowns?|chart|map|tracks?|wall|reeds?|altar|bell)\b/i.test(clause));
}
// A follow-up like “Any marks on the rim?” needs no inspection verb.
const surfaceStudy=clause=>(art.test(clause)||/\bmarks?\b/i.test(clause))&&
  (study.test(clause)||/\b(?:make out|decipher|trace|discern|spot|search for|find out|squint|is there|are there|does it have|what['’]s|what is|what are)\b/i.test(clause)||
    /^\s*(?:any|anything|what|which)\b/i.test(clause));
export const wantsSurfaceStudy=raw=>studyClauses(raw).some(surfaceStudy);

const personal=[
  ['travel_cloak','cloak',/\b(?:cloak|cape|garment|clothing|cloth)\b/i],
  ['dried_rations','rations',/\b(?:rations?|trail food|provisions|dry food|supplies|packed meal)\b/i],
  ['sturdy_branch','branch',branch],
  ['hemp_rope','rope',/\b(?:rope|line|coil|hemp|cord)\b/i],
  ['silver_moon_charm','charm',charm],
  ['dark_moon_shard','shard',/\b(?:shard|fragment|splinter|crystal)\b/i]
];
const waterSites=[
  ['valley.water','in the stream','streambed'],
  ['valley.reeds','between the reeds',null],
  ['chapel.water','beside the pews','chapel floor'],
  ['vault.pool','in the pool','pool bottom']
];

export function itemOptions(s,entities,raw,hints={}){
  // The observer is the other person. An unavailable display must not
  // turn into the player's inspection of the same item.
  if((s.scene==='camp'||s.scene==='bridge')&&letObserve.test(raw)&&
    !/\b(?:i|we|let me|let us) (?:also |then )?(?:inspect|study|admire|look at|examine|read)\b/i.test(raw))return [];
  const options=[];
  const visible=new Map(entities.filter(e=>e.visible).map(e=>[e.id,e]));
  const can=(key,method)=>visible.get(key)?.capabilities.includes(method);
  const carried=id=>visible.get(id)?.owner==='self'&&s.inventory.includes(visible.get(id).label);
  const last=s.memory.events.at(-1);
  const local=last?.turn===s.turn&&last.scene===s.scene?last.referenceTrail:[];
  const anchor=(id,re,pronouns=pronoun)=>hints.received===id?either(re,/\b(?:handed|gift|gave|got|received|new|it|this|that|what)\b/i):
    hints.reference===id||s.flags.focusId===id||local?.includes(id)?either(re,pronouns):re;
  const relevant=re=>!raw||re.test(raw);
  function add(id,label,kind,command,ops,anchor,extra){
    options.push({id,label,kind,command,ops,anchor,...extra});
  }

  function pickup(key,name,noun,inventory,allowsStudy){
    if(!can(key,'take')||visible.get(key).owner||carried(inventory))return false;
    const match=anchor(key,noun);
    const full=name==='bowl'&&remaining(s.flags);
    const label=full?'lift bowl with coins still inside':
      name==='branch'?'pick up the fallen ash branch (solid piece of deadwood)':'pick up '+name;
    add('take_'+name,label,'take','Take the '+name,['take '+key],match);
    // The second step is validated against the identity after pickup.
    if(allowsStudy&&relevant(match)&&(!raw||studyClauses(raw).some(c=>study.test(c)||surfaceStudy(c))))
      add('take_study_'+name,full?'lift bowl with coins inside, then inspect its surface':
        'pick up '+name+' then inspect its surface','take',
        'Take the '+name+' and examine it',['take '+key,'observe '+inventory],match);
    return true;
  }

  const floorBowl=s.flags.reedsInspected&&pickup('valley.bowl','bowl',bowl,'inventory.clay_bowl',true);
  const packedBowl=carried('inventory.clay_bowl');
  if(floorBowl||packedBowl){
    const n=remaining(s.flags);
    const id=packedBowl?'inventory.clay_bowl':'valley.bowl';
    if(packedBowl)add('study_bowl','study carried bowl for surface details','look','Inspect my bowl',
      ['observe '+id],anchor(id,either(bowl,art)));
    const money=anchor('valley.coins',coins,plural);
    options.push({id:'bowl_contents',kind:'query',label:'count coins in bowl vs purse',ops:[],
      anchor:either(anchor(id,bowl),money),
      answer:(n?'The bowl holds '+crowns(n)+'.':'The bowl is empty.')+
        ' You have '+s.gold+' spendable '+(s.gold===1?'crown':'crowns')+' in your purse.'});
    if(can('valley.coins','take')&&!visible.get('valley.coins').owner){
      for(let count=1;count<=n&&s.gold+count<=9999;count++){
        const noun=count===1?'coin':'coins';
        const spare=n-count;
        add('pocket_'+count,'pocket '+count+' '+noun+', leave '+spare+' in bowl','take',
          'Take '+['','one','two','three'][count]+' '+noun,['take valley.coins'],money,{count});
      }
    }
  }

  pickup('forest.branch','branch',branch,'inventory.sturdy_branch',false);
  // A definite reference to a visible container can identify its
  // sole accessible occupant. Do not turn the container itself into
  // something portable, or carry this relation to other locations.
  const receptacle=/\b(?:reliquary|relic case|silver case|open case|case|shrine box)\b/i;
  const occupant=/\b(?:what(?:'s| is|ever is|ever's)|the (?:thing|object|item|piece|trinket|contents?)|something|whatever) (?:sitting |lying |resting |tucked |stored |left )?(?:in|inside|within|held in)\b|\b(?:its|the|s) contents?\b/i;
  const inCase=visible.has('chapel.reliquary')&&raw&&occupant.test(raw)&&
    (receptacle.test(raw)||s.flags.focusId==='chapel.reliquary')&&
    !/\b(?:bowl|dish|cup|pot|jar|vessel|bag|backpack|box of|key|note|cloak|rope|altar|pouch|other box|coin|coins?|crowns?|wallet|purse|money|whatever else|no matter|the rest|another|also|two|both|behind|under)\b/i.test(raw);
  pickup('chapel.charm','charm',inCase?either(charm,occupant):charm,'inventory.silver_moon_charm',true);
  if(can('tower.lantern','light')&&!s.flags.towerSignal)
    add('light_lantern','ignite the signal lantern','light','Light the signal lantern',['light tower.lantern'],anchor('tower.lantern',lantern));
  if(carried('inventory.charcoal_star_map')&&can('inventory.charcoal_star_map','read'))
    add('read_map','read landmarks on carried map','read','Read my map',['read inventory.charcoal_star_map'],anchor('inventory.charcoal_star_map',map));

  const hasBranch=carried('inventory.sturdy_branch');
  // An explicit site takes precedence over a pronoun from the previous turn.
  const namedSite=raw&&(reeds.test(raw)?'reeds':surface.test(raw)?'water':null);
  for(const [target,site,bed] of waterSites){
    if(!visible.has(target))continue;
    const among=target==='valley.reeds';
    const noun=among?'reeds':'water';
    const impliedSurface=/\b(?:dip|dipping|trail|wet|submerge|immerse|dangle)\b.*\b(?:finger\w*|hands?|palm)\b|\b(?:fingers?|fingertips?|hands?|palm)\b.*\b(?:wet|in|through|under|across)\b/i;
    const touch=among?anchor(target,reeds,/\b(?:it|them|these|those|this|that)\b/i):anchor(target,either(surface,impliedSurface));
    const repeatHand=hints.method==='touch'&&(!among||namedSite==='reeds');
    const manual=raw&&handInWater.test(raw.toLowerCase())&&immersion.test(raw.toLowerCase())&&
      /\b(?:dip\w*|plunge|dunk|immerse|submerge|trail|sweep|dangle)\b[^.!?;]*\b(?:in|into|through|under|across|wet|current)\b/i.test(raw)&&
      !/\b(?:mud|dirt|sand|stew|pot|bowl|bag|pocket|blood|pack)\b/i.test(raw);
    if((relevant(touch)||repeatHand||manual&&!among)&&(!namedSite||namedSite===noun))
      add('touch_'+noun,'feel the water with bare fingers '+site,'touch',
        'Dip my fingers in the water'+(among?' among the reeds':''),['probe '+target],manual?either(touch,handInWater):touch,{method:'hand'});
    if(hasBranch&&(!among||relevant(reeds))){
      const match=among?reeds:either(water,branch);
      // A sounding is an attempt to find the bed. It need not reach
      // it, and a probe among the stems tests the reeds instead.
      const depth=among?'push my wooden branch down between the reed stems':
        'test depth with my wooden branch, feel for the '+bed;
      add('sound_'+noun,depth,'probe','Sound the '+noun+' with my branch',['probe '+target],match);
      add('skim_'+noun,'skim only the surface '+site+' with my branch tip','skim','Skim the '+noun+' with my branch',['probe '+target],match);
    }
  }
  // “That faint noise” points to a sound. Keep independent references
  // to possessions intact when matching the pronoun of a recent item.
  const itemText=raw?.replace(/\b(?:that|this)(?=\s+(?:[a-z-]+\s+){0,3}(?:noise|sound)\b)/gi,' ');
  for(const [key,noun,re] of personal){
    const id='inventory.'+key;
    if(!carried(id)||!can(id,'observe'))continue;
    const match=anchor(id,re);
    if(!raw||match.test(itemText))add('inspect_'+noun,'inspect my '+noun,'look','Inspect my '+noun,['observe '+id],match);
  }
  return options;
}
