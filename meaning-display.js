// An invitation or a directed gesture can exhibit one carried object.
// Check the witness, object and all qualifications independently of the
// proposed ID. A recent gift cannot fill an unresolved reference.
import {MAX_REQUEST} from './campaign.js';
import {remaining} from './region-rules.js';
import {findAt,recentGift,socialOptions} from './social-options.js';
import {getSceneAffordances} from './world-affordances.js';
import {BIBLE} from './world-bible.js';

const artist='(?:(?:the|its) (?:artist|mapmaker|cartographer|illustrator|creator)|(?:the (?:one|woman|person) who|whoever) (?:drew|sketched|made) it)';
const witness='(?:mara|the (?:hunter|huntress|cook|woman|lady)|(?:the|my|our) host(?:ess)?|'+artist+')';
const listener='(?:'+witness+'|her)';
const subject='(?:'+witness+'|she)';
const author=new RegExp('^'+artist+'$');
const glimpse='a (?:(?:quick|closer|good|proper|better|clear|brief) )?(?:look|peek|glimpse|view|gander)';
const inspect='(?:look at|check out|see|view|admire|examine|inspect|study|(?:take|get|have) '+glimpse+' (?:at|of))';
const recognition='(?:recogni[sz]e|know|remember)';
const possible='(?:might|may|could|would) (?:'+recognition+'|identify|(?:like|love|want) (?:to '+inspect+'|'+glimpse+' (?:at|of)))';
const interest=new RegExp('^(?:(?:maybe|perhaps) ('+subject+') '+recognition+'s|('+subject+') '+possible+') (.+)$');
const reaction=new RegExp('\\b(?:'+recognition+'s|'+possible+')\\b');
const call=new RegExp('^(?:hey,? )?('+witness+'|hunter|cook|lady|miss)[,:!]+ +(?:please )?'+inspect+' (.+)$');
const lead=/^(?:please )?(?:(?:i|we)(?:'ll| will)? |let's |let me )?(?:carefully |gently |just |now )?/;
const offer=new RegExp('^(?:show ('+listener+') |give ('+listener+') '+glimpse+' (?:of|at) |let ('+listener+') '+inspect+' )(.+)$');
const gesture=/^(?:turn|tilt|angle|rotate|orient|hold|raise|lift|spread|unfold|unroll|display|show|position|face|tip)(?: up| out)? /;
const purpose=new RegExp(' (?:so(?: that)?|where) ('+subject+') (?:'+
  '(?:can|may) (?:also |clearly |better )?(?:'+inspect+'|look|peek|peer)|(?:gets?|takes?|has) '+glimpse+'(?: at| of)?)'+
  '(?: it| this| that| (inside)| (?:which|what) (?:one )?(?:i|we) mean)?(?: too| as well| clearly| better| again| properly)?$');
const direction=new RegExp(' (?:for ('+listener+') to '+inspect+'(?: it)?|(?:(?:towards?|facing|in front of|to) ('+
  listener+')|her way|in her direction)(?: for '+glimpse+')?)$');
function presentation(part){
  const order=part.replace(lead,'');
  if(/^show her (?!my |our |the |this |that |what )/.test(order))return;
  const aim=purpose.exec(order);
  const directed=order.slice(0,aim?.index);
  const observer=aim?.[1],inside=aim?.[2];
  const offered=offer.exec(directed);
  if(offered)return {viewer:offered[1]||offered[2]||offered[3],observer,inside,object:offered[4]};
  const motion=gesture.exec(order);
  if(!motion)return;
  const facing=direction.exec(directed);
  if(!aim&&!facing)return;
  const object=directed.slice(motion[0].length,facing?.index).replace(/ (?:around|round|over|up|out|open|flat)$/,'');
  return {viewer:facing?.[1]||facing?.[2],observer,inside,object};
}

const names={
  show_cloak:/^(?:travel |travelling |worn )?(?:cloak|cape|mantle)$/,
  show_map:/^(?:(?:charcoal|star|folded|hand-drawn) ){0,3}(?:map|drawing|sketch|diagram|parchment|paper|illustration)$/,
  show_bowl:/^(?:(?:clay|cracked|chipped|earthenware|ceramic) ){0,3}(?:bowl|dish|vessel|crock|container|basin)$/,
  show_branch:/^(?:(?:fallen|ash|sturdy|straight|walking|wooden) ){0,3}(?:branch|stick|limb|bough|staff|pole)$/,
  show_charm:/^(?:(?:silver|moon) ){0,2}(?:charm|amulet|pendant|trinket|medallion|talisman)$/,
  show_rope:/^(?:(?:braided|coiled|hemp) ){0,2}(?:rope|line|cord|coil|cordage|twine)$/,
  show_shard:/^(?:(?:dark|moon) ){0,2}(?:shard|fragment|splinter|sliver)$/
};
const find=/^(?:find|discovery|souvenir|prize|thing|object|item|treasure|what|one)$/;
const acquired=/ (?:that |which )?(?:i|we)(?:'ve| have)? (?:found|retrieved|recovered|picked up|fished|brought|took|pulled|collected|got)(?: back| up)?$/;
const handover=/ (?:that |which )?(?:she|mara|the hunter|the cook) (?:has )?just (?:gave|given|handed|lent|passed) (?:to )?(?:me|us)\b/;
const gift=new RegExp(handover.source+'$');
const origin=/ (?:from|out of|in|among|amongst|by|at|near) (?:(?:the|those|these|that|this) )?([a-z ]+)$/;
function reference(s,object,options){
  const justGiven=gift.test(object);
  if(justGiven){
    const {items}=recentGift(s);
    options=options.filter(o=>items.has(o.item.slice('inventory.'.length)));
    object=object.replace(gift,'');
  }
  const source=origin.exec(object);
  const subject=source?object.slice(0,source.index).replace(acquired,''):
    object.replace(/^(?:the |a )?(?:edge|hem|fold|corner) of (?=(?:my|our) (?:travel )?(?:cloak|cape|mantle)$)/,'');
  const name=subject.replace(/^(?:my|our|the|this|that) /,'').replace(/^(?:own|little|small) /,'');
  if(source){
    const history=findAt(s,source[1]);
    if(!history||history.place.exec(source[1])?.[0]!==source[1])return;
    if(find.test(name)&&history.items.size!==1)return;
    options=options.filter(o=>history.items.has(o.item.slice('inventory.'.length)));
  }
  // A deictic object still needs a unique, witnessed transfer. A
  // specified noun has to match that same item even after a fresh gift.
  const byGift=justGiven&&/^(?:what|thing|item|one|gift|present)$/.test(name);
  if(!byGift&&(!source||!find.test(name)))options=options.filter(o=>names[o.id]?.test(name));
  return options.length===1?options[0]:null;
}

// A grip can confirm custody, but cannot name the exhibit by itself.
// The surface being gripped and every stated quantity must fit it.
const grip=/^(?:keep(?:ing)?|hold(?:ing)?|retain(?:ing)?|maintain(?:ing)?) (?:(?:a|my|our) (?:firm |tight |secure )?(?:hold|grip) (?:of|on) |on to |onto )?it(?: (?:steady|firmly|tight|still|close|in (?:my|our) hands?)(?: for (?:her|mara|you|the cook|the hunter))?)?$/;
const contact=/^(?:(?:keep|keeping|hold|holding|with) )?(?:my|our|both|one) (?:hands?|thumbs?|fingers?) (?:stay |remain |still |firmly )?(?:on|over|around|at|under) (?:the|its|both) (corners?|edges?|rim|ends?)$/;
const surfaces={corner:'show_map',edge:'show_map',rim:'show_bowl',end:'show_rope'};
const retained=/^(?:it(?: stays| remains|(?:'s| is) staying) (?:mine|ours|with (?:me|us))|nothing changes hands|no handover|without (?:letting go|handing it over)|just a look)$/;
const money='(?:its |the |all )?(?:(one|two|both|three|[0-9]+) )?(?:remaining )?(?:old )?(coins?|crowns?|money|(?:loose )?change|contents)';
const contents=new RegExp('^(?:with )?'+money+' (?:still )?(?:included|inside|intact|in place|in it)$');
const steady=/^(?:steadying|holding down|without (?:spilling|dropping|losing)(?: any(?: of)?)?) /;
const secured=new RegExp(steady.source+money+'(?: with (?:my|our) (?:thumbs?|fingers?|hands?))?$');
function custody(s,part,id,entities,addressed){
  const action=part.replace(/^(?:i'm|we're|i am|we are) /,'').replace(lead,'');
  // In a spoken invitation "keep it" would authorize the listener.
  if(addressed&&/^(?:keep|hold|retain|maintain)\b/.test(action)&&!/^(?:i|we)\b/.test(part))return false;
  if(['show_map','show_rope'].includes(id)&&/^(?:keep|keeping|maintain|maintaining|hang|hanging) (?:hold of|on to|onto|a grip on) (?:my|our) (?:end|side|edge|corner|half)$/.test(action))return true;
  if(grip.test(action)||retained.test(part))return true;
  if(id==='show_rope'&&/^(?:hang(?:ing)? on ?to|hold(?:ing)? on ?to|keep(?:ing)? hold of) (?:both|the two) ends$/.test(action))return true;
  if(id==='show_rope'&&/^(?:my|our) (?:end|half) (?:stays|remains) in (?:my|our) (?:hand|grip|fist)$/.test(action))return true;
  const touch=contact.exec(action);
  if(touch)return surfaces[touch[1].replace(/s$/,'')]===id;
  const cash=contents.exec(part)||secured.exec(part);
  if(!cash||id!=='show_bowl'||!s.flags.bowlTaken||!entities.some(e=>e.id==='valley.coins'&&e.visible))return false;
  const count=remaining(s.flags);
  if(cash[1]&&count!==({one:1,two:2,both:2,three:3}[cash[1]]??Number(cash[1])))return false;
  if(/^(?:coin|crown)$/.test(cash[2]))return count===1;
  return count>(/^(?:coins|crowns)$/.test(cash[2])?1:0);
}

const normalize=raw=>raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim().replace(/[.!]+$/,'');
const divide=/(?:[.,;!—–]+ *(?:(?:and|but|while) )?| (?:and|but|while) | (?=without ))/;
// A generic display match must not bypass a failed qualification.
export function qualifiedDisplay(raw){
  if(typeof raw!=='string'||raw.length>MAX_REQUEST)return false;
  const text=normalize(raw);
  return reaction.test(text)||handover.test(text)||text.split(divide).some(part=>steady.test(part));
}

export function evidenceDisplay(s,raw,id){
  if(s?.scene!=='camp'||!s.flags||s.flags.ending||!Array.isArray(s.inventory)||!Array.isArray(s.memory?.events)||
     typeof id!=='string'||!Object.hasOwn(names,id)||typeof raw!=='string'||!raw||raw.length>MAX_REQUEST)return null;
  const text=normalize(raw);
  // Bind the addressee before splitting on punctuation or conjunctions.
  const invited=call.exec(text);
  const parts=(invited?.[2]??text).split(divide);
  // A possible reaction can motivate a gesture. It cannot perform it.
  const topic=!invited&&interest.exec(parts[0]);
  if(topic)parts.shift();
  // A future packing gesture explicitly names the present exhibit.
  // No item comes from recency or the person who lent it.
  const defer=!invited&&!topic&&/^before (?:i|we) (?:roll|fold|wrap|put|tuck|pack|stow) (.+?) (?:back )?(?:up|away|in (?:my|our) pack)$/.exec(parts[0]);
  if(defer)parts.shift();
  if(!parts.length)return null;
  const primary=parts.shift();
  const display=invited?{viewer:invited[1],object:primary,addressed:true}:presentation(primary);
  if(!display||display.inside&&id!=='show_bowl')return null;
  const {entities}=getSceneAffordances(s);
  const options=socialOptions(s,entities,id==='show_cloak'?'cloak':'').filter(o=>o.kind==='show'&&o.ops[0]==='show camp.mara');
  if(defer&&(display.object!=='it'||/^(?:her|mara's) /.test(defer[1])&&
       (id!=='show_map'||!s.flags.hunterMap)))return null;
  const named=defer?defer[1].replace(/^(?:her|mara's) /,''):display.object;
  const item=reference(s,topic&&named==='it'?topic[3]:named,options);
  if(item?.id!==id||id==='show_bowl'&&!s.flags.bowlTaken)return null;
  const source=BIBLE.equipment[item.item].provenance;
  if([display.viewer,display.observer,topic?.[1],topic?.[2]].some(v=>author.test(v))&&source!=='camp.mara')return null;
  if(topic&&named!=='it'){
    // An unlocated find needs both an explicit exhibit and a recorded pickup.
    if(/^(?:this|that|my|our|the) (?:find|discovery|souvenir|prize|treasure)$/.test(topic[3])){
      const site=source.split('.')[0];
      if(site==='camp'||!findAt(s,site)?.items.has(item.item.slice('inventory.'.length)))return null;
    }else if(!/^(?:this|that|it)$/.test(topic[3])&&reference(s,topic[3],options)?.id!==id)return null;
  }
  return parts.every(part=>custody(s,part,id,entities,display.addressed)||
    id==='show_cloak'&&/^(?:still |while )?wearing it$/.test(part))?id:null;
}

// The quotation may ask for an opinion, but cannot authorize a gesture.
// Consume both spans independently and bind their references to the same
// carried item. Never record a quoted assertion as an event or a promise.
const address='(?:mara|hunter|cook|huntress)';
const opening=new RegExp('^(?:hey,? )?'+address+'[,!:] ');
const closing=new RegExp(', '+address+'(?=\\?$)');
const attribution=/(?:i|we) (?:ask|say to) (?:mara|her|the (?:hunter|huntress|cook))/;
const tag=new RegExp('^'+attribution.source+'$');
const tagged=new RegExp('^'+attribution.source+'(?:, | as (?:i|we) )');
const quotes=/^(?:(.+?) )?(?:"([^"“”]+\?)"|“([^"“”]+\?)”|['‘]([^"“”‘]+\?)')(?: (.+))?$/;
function exchange(raw){
  const match=quotes.exec(normalize(raw));
  if(!match)return;
  const question=(match[2]||match[3]||match[4]).trim();
  const order=[];
  for(const phrase of [match[1],match[5]]){
    if(!phrase)continue;
    const words=phrase.replace(/[.,:;!]+$/,'');
    if(tag.test(words))continue;
    const action=words.replace(tagged,'');
    if(action!==words&&order.length)return;
    order.push(action);
  }
  if(order.length!==1||/["“”‘?]/.test(order[0]))return;
  const body=question.replace(opening,'').replace(closing,'');
  return {body,action:order[0]};
}

const strength=/^(?:(?:(?:do )?you )?(?:think|reckon|suppose) (.+?)(?:'ll| will| would| can) |(?:will|would|can) (.+?) )(?:hold(?: up)?|last|stand up to use|do the job)\?$/;
const sturdy=/^(?:is |(?:(?:do )?you )?(?:think|reckon|suppose) )(.+?)(?:'s| is)? (?:strong|sturdy|solid)(?: enough)?\?$/;
const material=/^what(?:'s| is) (.+?) made (?:of|from)\?$/;
const judgment=/^(?:what do you (?:think|make) of|how do you like) (.+?)\?$/;
const invitation=/^(?:(?:can|could|would) you (?:take a look at|look at|inspect|examine)) (.+?)\?$/;
const purposeOfDisplay=/ for (?:her|mara's|the (?:hunter|cook)'s) (?:inspection|appraisal|opinion|examination)$/;
const clamped=/^(?:with )?(?:(?:my|our|both) )?(?:fingers|hands?|fist) (?:still |firmly |tightly )*(?:clamped|closed|wrapped|locked) (?:around|round|on) it$/;
const placePrefix=/^((?:this|that|the|my|our) )(woodland|forest|thornwood|valley|marsh|chapel|camp) /;
function namedExhibit(s,phrase,options){
  const source=placePrefix.exec(phrase);
  const item=reference(s,phrase.replace(placePrefix,'$1'),options);
  if(!item)return;
  if(source&&!findAt(s,source[2])?.items.has(item.item.slice('inventory.'.length)))return;
  return item;
}

// These are opinions about visible gear, not a guarantee that a future
// task will succeed. Other appraisals need their own supported answer.
const acquiredFlags={show_branch:'branchFound',show_rope:'ropeGiven',show_bowl:'bowlTaken',
  show_charm:'chapelRelic',show_map:'hunterMap'};
const evaluations={
  show_branch:'Mara sights along the branch. “Straight ash. I’d trust it as a walking stick.”',
  show_rope:'Mara studies the coil in your hand. “Good hemp. Depends how much you hang from it.”'
};
export function witnessedExhibit(s,raw){
  if(s?.scene!=='camp'||!s.flags||s.flags.ending||!Array.isArray(s.inventory)||!Array.isArray(s.memory?.events)||
    typeof raw!=='string'||raw.length>MAX_REQUEST||!raw.includes('?'))return;
  const pair=exchange(raw);
  if(!pair)return;
  const {action,body}=pair;
  const load=strength.exec(body)||sturdy.exec(body),substance=material.exec(body);
  const topic=load||substance||judgment.exec(body)||invitation.exec(body);
  if(!topic)return;
  const [first,...rest]=action.split(divide);
  const motion=first.replace(lead,'');
  if(/^brandish /.test(motion)&&!purposeOfDisplay.test(motion))return;
  const gesture=motion.replace(/^brandish /,'hold up ').replace(/^holding /,'hold ')
    .replace(/^raising /,'raise ').replace(/^showing /,'show ').replace(/^lifting /,'lift ')
    .replace(purposeOfDisplay,' for her to inspect');
  const show=presentation(gesture);
  if(!show||show.inside||[show.viewer,show.observer].some(v=>author.test(v)))return;
  const {entities}=getSceneAffordances(s);
  const options=socialOptions(s,entities,'').filter(o=>o.kind==='show'&&o.ops[0]==='show camp.mara');
  const item=namedExhibit(s,show.object,options);
  if(!item||!rest.every(part=>clamped.test(part)||custody(s,part,item.id,entities,false)))return;
  const subject=topic[1]||topic[2];
  if(!/^(?:it|this|that|this one|that one)$/.test(subject)&&namedExhibit(s,subject,options)?.id!==item.id)return;
  const info=BIBLE.equipment[item.item];
  const site=info.provenance.split('.')[0];
  if(!findAt(s,site)?.items.has(item.item.slice('inventory.'.length)))return;
  if(!s.flags[acquiredFlags[item.id]])return;
  if(!load&&!substance&&invitation.test(body))return item;
  if(!Object.hasOwn(evaluations,item.id))return;
  const displayReply=substance?
    'Mara looks at your '+info.name.toLowerCase()+'. “That’s '+info.material+'.”':evaluations[item.id];
  return {...item,displayReply};
}
