// Resolve a sequence of short questions as one read-only request. A subject
// can carry over to the next clause only inside the same question family.
// Inventory proves possession. Only witnessed changes can explain a location.
import {MAX_REQUEST,objective} from './campaign.js';
import {validateWorldMemory} from './world-memory.js';
import {inventoryDefinition} from './inventory-catalog.js';
import {BIBLE} from './world-bible.js';
import {remaining} from './region-rules.js';
import {socialOptions} from './social-options.js';
import {packContents} from './meaning-facts.js';

const header=/^(?:(?:a|one) )?(?:quick |brief |little )?(?:luggage|baggage|kit|gear|pack|bag|backpack|inventory|belongings|possessions) (?:check|audit|review|rundown)(?:,? please)?[.!:;—–]+ */;
const travelled=/^(?:did|has|have) (.+?) (?:actually |really |also |still )?(?:come|came|make it|made it|travel|travell?ed|tag|tagged)(?: along)? (?:with (?:me|us)|into (?:my|our) (?:pack|bag|kit))$/;
const carried=/^(?:is|are) (.+?) (?:actually |really |still |also )?(?:with (?:me|us)|on (?:me|us)|in (?:my|our) (?:pack|bag|backpack|inventory|kit))$/;
const holding=/^(?:have (?:i|we) (?:still |actually )?got|do (?:i|we) (?:still |actually )?(?:have|carry)|(?:am i|are we) (?:still |actually )?(?:carrying|holding)) (.+)$/;
const again=/^(?:and |also )?(?:what about|how about|what of|and) (.+?)(?: too| as well)?$/;
const alternatives={
  clay_bowl:/^(?:(?:cracked|clay|ceramic|earthenware) ){0,2}(?:dish|bowl|vessel|crock|pottery)$/,
  silver_moon_charm:/^(?:silver )?(?:moon |lunar )?(?:charm|amulet|pendant|trinket|talisman|relic)$/,
  sturdy_branch:/^(?:sturdy |ash |walking )?(?:stick|branch|limb|bough)$/,
  hemp_rope:/^(?:coiled |hemp )?(?:cord|rope|coil|line)$/,
  charcoal_star_map:/^(?:charcoal |star )?(?:drawing|sketch|map)$/,
  dark_moon_shard:/^(?:dark )?(?:moon )?(?:shard|fragment|splinter)$/
};
function itemFor(noun){
  const name=noun.replace(/^(?:my|our|that|this|the|those|these) /,'')
    .replace(/^(?:little|small|old) /,'').replace(/ (?:from earlier|from before|after all)$/,'');
  const candidates=Object.values(BIBLE.equipment).filter(o=>{
    const item=inventoryDefinition(o.name);
    return item&&(name===o.name.toLowerCase()||item.aliases.includes(name)||alternatives[item.id]?.test(name));
  });
  return candidates.length===1?{name,item:candidates[0]}:null;
}
function possession(s,{name,item}){
  if(s.inventory.includes(item.name))return 'You have the '+item.name.toLowerCase()+'.';
  // Without a record of discovery, deny possession in the player's words
  // without confirming an undiscovered item, its location or its contents.
  if(item.provenance==='valley.bowl'&&s.flags.reedsInspected&&!s.flags.bowlTaken&&s.visited.includes('valley')&&
    s.memory.events.some(e=>e.kind==='world-change'&&e.entities.includes('valley.bowl')&&
      e.changes.some(c=>c.field==='flags.reedsInspected'&&c.before===false&&c.after===true))){
    const n=remaining(s.flags);
    return 'The cracked clay bowl stayed in the valley reeds'+(n>1?', with the coins inside.':n===1?', with one coin inside.':', empty.');
  }
  return 'You aren’t carrying the '+name+'.';
}
function inventory(s,text){
  const heading=header.test(text);
  const parts=text.replace(header,'').replace(/[?!.]+$/,'').split(/[?!.;]+ +/);
  const first=travelled.test(parts[0]);
  const list=heading&&parts.length>1&&/^(?:my|our|that|those|the) [a-z -]+$/.test(parts[0])&&text.endsWith('?');
  // A single ordinary pack question or a list of names already has a
  // dedicated reader. Here we require a travel idiom or a fresh clause.
  if(!list&&!first&&!(parts.length>1&&(holding.test(parts[0])||carried.test(parts[0]))&&again.test(parts[1])))return;
  // A request for counts and balances belongs to the mixed accounting
  // reader. A possession answer alone would silently drop half of it.
  if(/\b(?:how much|how many|cash|funds|coins?|crowns?|money|balance|purse|wallet)\b/.test(text))return;
  if(parts.length>4||!packContents(s)||!validateWorldMemory(s.memory,{maxTurn:s.turn}))return [];
  const items=[];
  for(const [i,part] of parts.entries()){
    const noun=!i&&list?part:(travelled.exec(part)||carried.exec(part)||holding.exec(part)||(i&&again.exec(part)))?.[1];
    if(!noun)return [];
    for(const piece of noun.replace(/^both /,'').split(/,? (?:and|plus|&) |, /)){
      const entry=itemFor(piece);
      if(!entry&&!heading&&!i&&first&&!items.length)return;
      if(!entry||items.some(x=>x.item.id===entry.item.id))return [];
      items.push(entry);
    }
  }
  if(items.length>4)return [];
  return [{id:'fact_possession',kind:'query',ops:[],possessionsOnly:true,readOnly:true,
    label:'Confirm whether each named item is with me now, including anything left behind',
    answer:items.map(entry=>possession(s,entry)).join(' ')}];
}

const who='(?:mara|the hunter|the cook|gorren|the ogre|the guard|the tollkeeper)';
const owed=new RegExp("^("+who+")(?:'s| is| was) (?:still )?owed (?:something|a favou?r|one|a debt)(?: (?:besides|beyond|apart from) (?:my |our )?thanks)?$");
const owe=new RegExp("^(?:i|we) (?:still )?owe ("+who+") (?:something|a favou?r|one|a debt)$");
const withWhom=new RegExp(' (?:with|to|for) ('+who+')$');
const recall=/^(?:(?:could|would|can) you |please )?(?:refresh (?:my|our) memory (?:about|on|of)|remind (?:me|us) (?:of|about)|recap|go over|what(?:'s| was| is| were| are)(?: again)?|what became of) /;
const subject=/^(?:(?:the|our|my|that|this) )?(?:(?:end|side|part|half) of (?:our|the|that) )?(?:arrangement|agreement|deal|bargain|understanding|pact|commitment|obligation|pledge|promise|oath|undertaking)$/;
const recipient=name=>/^(?:mara|the hunter|the cook)$/.test(name)?'mara':'ogre';
function duty(s,text){
  const parts=text.replace(/[?!.]+$/,'').split(/[?!.;]+ +/);
  const topic=parts.length===2&&parts[0].replace(/,? (?:right|correct|yes|isn't that right)$/,'');
  const person=topic&&(owed.exec(topic)||owe.exec(topic))?.[1];
  const last=parts.at(-1);
  if(parts.length>1&&!person||!recall.test(last))return;
  const request=last.replace(recall,'').replace(/,? (?:please|again|once more)$/,'');
  const named=withWhom.exec(request)?.[1];
  if(!subject.test(request.replace(withWhom,'')))return;
  if(!named&&!person&&!/^(?:my|our) /.test(request))return;
  if(named&&person&&recipient(person)!==recipient(named))return [];
  const audience=named||person?recipient(named||person):null;
  if(!validateWorldMemory(s.memory,{maxTurn:s.turn}))return [];
  const notes=s.memory.commitments.filter(n=>!audience||n.audience.includes(audience));
  const goal=notes.length&&objective(notes.at(-1));
  if(!goal||notes.some(n=>objective(n)!==goal))return [];
  return socialOptions(s,[]).filter(o=>o.id==='recall_'+goal&&o.kind==='query'&&o.answer&&!o.ops.length)
    .map(o=>({...o,readOnly:true}));
}

export function ledgerChoices(s,raw){
  if(!s?.flags||s.flags.ending||!Array.isArray(s.inventory)||!Array.isArray(s.visited)||
      !Array.isArray(s.memory?.events)||!Array.isArray(s.memory?.commitments)||
      typeof raw!=='string'||!raw||raw.length>MAX_REQUEST||/["“”`]/.test(raw))return;
  const text=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
  if(!header.test(text)&&!/\b(?:with|into|about|what|how|refresh|remind|recap|go over|and)\b/.test(text))return;
  return inventory(s,text)??duty(s,text);
}
