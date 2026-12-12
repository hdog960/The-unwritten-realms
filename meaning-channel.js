import {MAX_REQUEST} from './campaign.js';
import {currentFrame} from './current-investigation.js';
import {itemOptions} from './item-options.js';
import {handInWater,rod} from './meaning-language.js';
import {perceptionMenu} from './meaning-perception.js';
import {witnessedContext} from './meaning-scene.js';
import {senseOptions} from './sense-options.js';
import {getSceneAffordances} from './world-affordances.js';

const quoted=/["“”`]|(?:^| )'[^']+'(?: |$)/;
const normalize=raw=>raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
const closed=/\b(?:(?:clos(?:e|ing)|shut(?:ting)?|cover(?:ing)?|squeez(?:e|ing)) (?:both )?(?:my |our )?eyes(?: (?:tightly )?shut)?|(?:with |keep(?:ing)? |leave |leaving )?(?:both )?(?:my |our )?eyes (?:are |stay |remain |kept )?(?:tightly |firmly )?(?:shut|closed|covered)|without (?:looking|seeing|peeking|opening (?:my|our) eyes|using (?:my|our) eyes)|no (?:looking|peeking)|(?:don't|do not|won't|never) (?:look|peek|open (?:my|our) eyes))\b/;
const exclusive=/\b(?:by (?:ear|sound|nose|smell|scent) (?:alone|only)|(?:ears?|nose|hearing|listening|smell) only|(?:with |using |use )?(?:just|only) (?:my|our) (?:ears?|nose)|(?:with |using )?(?:my|our) (?:ears?|nose) alone)\b/;
const visual=/\b(?:look|looking|watch|peek|see|peer|glance|read|inspect|study|examine|survey|scan|stare)\b/;
const multiple=/[.!?;] .|\b(?:and|then|or|also|after|before|next|while|follow|walk|go to|kneel|stand|crouch|hide|duck|search|part|take|pick up|give|pay|talk|ask|move|wait)\b/;

// Keep an exclusion only when it frames the speaker's own request. A
// separate look before closing the eyes or after opening them is independent.
function restriction(text){
  const limit=closed.exec(text)||exclusive.exec(text);
  if(!limit||/\b(?:unless|if|might|maybe|would|say|said|asked|told|pretend|imagine|later|yesterday|reopen|open (?:my|our) eyes again)\b/.test(text))return;
  const before=text.slice(0,limit.index).replace(/^(?:please |now |(?:i|we)(?:'ll| will)? )+$/,'').trim();
  const after=text.slice(limit.index+limit[0].length).replace(/[.!?]+$/,'')
    .replace(/^(?: briefly| for (?:a|one|a few) (?:moments?|seconds?|beats?|minutes?|while))?[,.:;! ]*(?:(?:and then|and|then) )?/,'');
  if(before&&(after||/\b(?:not|don't|never|won't|without|could|should|would|her|his|their|your|its|then|next|later)$/.test(before)||
     /^(?:close|shut|cover|squeeze|use) /.test(limit[0])||/[.!?;] |\b(?:then|afterwards)\b/.test(before)))return;
  if(/\b(?:open(?:ing)? (?:(?:my|our) eyes|them)|eyes open|take off|instead)\b/.test(after)||
     /^(?:at|back|behind|away|over|towards?|down|up)\b/.test(after))return;
  const body=after||before.replace(/(?: (?:and|while))?[,.;! ]*$/,'');
  if(!body)return;
  const mode=exclusive.exec(text)?.[0];
  return {body,only:mode&&(/nose|smell|scent/.test(mode)?'smell':'listen')};
}

function bySense(s,{body,only}){
  if(multiple.test(body))return;
  const nose=/\b(?:smell|nose|sniff|whiff|scent)\b/.test(body);
  const ear=/\b(?:listen|hear|ears?|audible|noises?)\b/.test(body);
  if(visual.test(body)||only==='listen'&&nose||only==='smell'&&ear)return [];
  if(only&&!ear&&!nose&&!/^(?:what|which|where|who|any\w*|are|is|can|could|do|does|how|identify|locate|pinpoint)\b/.test(body))return;
  // Let the existing sound vocabulary distinguish a sound question from
  // an arbitrary question asked with closed eyes. Keep location words.
  const question=body.replace(/\bhear something$/,'hear anything')
    .replace(/^(?:what|who) snapped (?:that|the|a) (?:twig|branch)/,'what made that snap');
  const cue=only==='listen'?'by ear ':only==='smell'?'by smell ':'';
  const available=senseOptions(s,getSceneAffordances(s).entities);
  let choices=perceptionMenu(cue+question,available);
  if(!choices.length&&/^(?:anything|something|is|are|what|who|which|does)\b/.test(question))
    choices=perceptionMenu('any '+question,available);
  if(!choices.length){
    if(nose&&!available.some(o=>o.kind==='smell')||only&&!available.some(o=>o.kind===only))return [];
    return;
  }
  const subject=body.replace(/\b(?:hear|listen|ears?|sounds?|noises?|audible)\b/g,' ');
  return choices.filter(o=>(!only||o.kind===only)&&(o.id==='hear_area'||o.anchor.test(subject)));
}

// A comparison can qualify one measurement. Neither a remembered
// reading nor a topic announcement constitutes an order by itself.
const topic=/^(?:(?:back|return) to (?:taking |making )?|(?:time for |now for )?(?:one more |another ))(?:depth (?:readings?|checks?|tests?|measurements?)|soundings?)[,.;:!] /;
const compare=/[,.;!]? (?:(?:and then|and|then|to) )?compare(?: (?:it|that|this|the (?:result|reading|depth)))? (?:with|against|to) ((?:earlier|before|last time)|(?:(?:the|my|our|that) )?(?:previous|earlier|last|first|valley|chapel) (?:one|reading|measurement|sounding|result)|(?:the )?(?:valley|chapel))$/;
const tools=/\b(?:rope|line|cord|hemp)\b/;
function experiment(s,text){
  if(!rod.test(text)&&!handInWater.test(text)&&!tools.test(text)||text.includes('?'))return;
  const request=text.replace(/[.!]+$/,'');
  const order=request.replace(topic,'');
  const comparison=compare.exec(order);
  const action=comparison?order.slice(0,comparison.index):order;
  if(multiple.test(action))return;
  // "Clear down" modifies the reach. "Keep the stick clear" must
  // still exclude it. Retain ownership, destination and extent.
  const instruction=action.replace(/\bclear down\b/,'all the way down')
    .replace(/\b(?:(?:bit|piece|length|chunk) of )?(?:timber|wood)\b/,'wood')
    .replace(/\b(?:walking stick|staff|cane|rod|bough)\b/,'stick')
    .replace(/\b(?:poke|prod|plunge|ease)\b/,'lower')
    .replace(/\bdepth (?=(?:beside|by|beneath|under|near|between) )/,'depth of the water ');
  const {entities}=getSceneAffordances(s);
  const frame=currentFrame(instruction,entities);
  if(!frame||frame.method==='compare')return;
  return {frame,entities,instruction,comparison:comparison?.[1],needsSounding:action!==request};
}

function byContact(s,{frame,entities,instruction,comparison,needsSounding}){
  const {method,target,item}=frame;
  if(item&&item!=='inventory.sturdy_branch'||method==='hand'&&frame.depth||
     needsSounding&&method!=='sound'||s.flags.ending||item&&(s.flags.spearCrafted||s.flags.bridgePeg==='repaired'))return [];
  const kind={sound:'probe',dip:'skim',hand:'touch'}[method];
  const choices=itemOptions(s,entities,instruction).filter(o=>o.kind===kind&&o.ops[0]==='probe '+target);
  if(comparison){
    const last=witnessedContext(s,choices)?.lastTest;
    if(last?.method!=='sound'||last.target===target||
       !['valley.water','chapel.water'].includes(last.target)||!['valley.water','chapel.water'].includes(target)||
       /\b(?:valley|chapel)\b/.test(comparison)&&!comparison.includes(last.target.split('.')[0]))return [];
  }
  return choices;
}

export function channelCandidates(s,raw){
  if(!s||typeof raw!=='string'||!raw||raw.length>MAX_REQUEST)return;
  const text=normalize(raw);
  if(quoted.test(text))return;
  const limit=restriction(text);
  if(limit)return bySense(s,limit);
  const contact=experiment(s,text);
  if(contact)return byContact(s,contact);
}

export function channelConflict(s,raw,o){
  if(!['look','peek','read','wait','search'].includes(o.kind))return false;
  const text=normalize(raw);
  if(quoted.test(text))return false;
  const limit=restriction(text);
  if(limit&&(o.kind!=='search'||limit.only==='listen'))return true;
  const target=o.ops?.[0]?.split(' ')[1];
  return !!target?.startsWith('inventory.')&&experiment(s,text)?.frame.item===target;
}
