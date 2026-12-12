// An invitation or a directed gesture can exhibit one carried object.
// Check the witness, object and all qualifications independently of the
// proposed ID. A recent gift cannot fill an unresolved reference.
import {MAX_REQUEST} from './campaign.js';
import {remaining} from './region-rules.js';
import {findAt,socialOptions} from './social-options.js';
import {getSceneAffordances} from './world-affordances.js';
import {BIBLE} from './world-bible.js';

const artist='(?:(?:the|its) (?:artist|mapmaker|cartographer|illustrator|creator)|(?:the (?:one|woman|person) who|whoever) (?:drew|sketched|made) it)';
const witness='(?:mara|the (?:hunter|huntress|cook|woman|lady)|(?:the|my|our) host|'+artist+')';
const listener='(?:'+witness+'|her)';
const subject='(?:'+witness+'|she)';
const author=new RegExp('^'+artist+'$');
const glimpse='a (?:(?:quick|closer|good|proper|better|clear|brief) )?(?:look|peek|glimpse|view|gander)';
const inspect='(?:look at|check out|see|view|admire|examine|inspect|study|(?:take|get|have) '+glimpse+' (?:at|of))';
const call=new RegExp('^(?:hey,? )?('+witness+'|hunter|cook|lady|miss)[,:!]+ +(?:please )?'+inspect+' (.+)$');
const lead=/^(?:please )?(?:(?:i|we)(?:'ll| will)? |let's |let me )?(?:carefully |gently |just |now )?/;
const offer=new RegExp('^(?:show ('+listener+') |give ('+listener+') '+glimpse+' (?:of|at) |let ('+listener+') '+inspect+' )(.+)$');
const gesture=/^(?:turn|tilt|angle|rotate|orient|hold|raise|lift|spread|unfold|unroll|display|show|position|face|tip)(?: up| out)? /;
const purpose=new RegExp(' (?:so(?: that)?|where) ('+subject+') (?:'+
  '(?:can|may) (?:also |clearly |better )?'+inspect+'|(?:gets?|takes?|has) '+glimpse+'(?: at| of)?)'+
  '(?: it| this| that)?(?: too| as well| clearly| better| again)?$');
const direction=new RegExp(' (?:for ('+listener+') to '+inspect+'(?: it)?|(?:towards?|facing|in front of|to) ('+listener+'))$');
function presentation(part){
  const order=part.replace(lead,'');
  if(/^show her (?!my |our |the |this |that |what )/.test(order))return;
  const offered=offer.exec(order);
  if(offered)return {viewer:offered[1]||offered[2]||offered[3],object:offered[4]};
  const motion=gesture.exec(order);
  if(!motion)return;
  const aim=purpose.exec(order)||direction.exec(order);
  if(!aim)return;
  const object=order.slice(motion[0].length,aim.index).replace(/ (?:around|round|over|up|out|open|flat)$/,'');
  return {viewer:aim[1]||aim[2],object};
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
const origin=/ (?:from|out of|in|among|amongst|by|at|near) (?:(?:the|those|these|that|this) )?([a-z ]+)$/;
function reference(s,object,options){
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
  if(!source||!find.test(name))options=options.filter(o=>names[o.id]?.test(name));
  return options.length===1?options[0]:null;
}

// A grip can confirm custody, but cannot name the exhibit by itself.
// The surface being gripped and every stated quantity must fit it.
const grip=/^(?:keep(?:ing)?|hold(?:ing)?|retain(?:ing)?|maintain(?:ing)?) (?:(?:a|my|our) (?:firm |tight |secure )?(?:hold|grip) (?:of|on) |on to |onto )?it(?: (?:steady|firmly|tight|still|close|in (?:my|our) hands?)(?: for (?:her|mara|you|the cook|the hunter))?)?$/;
const contact=/^(?:(?:keep|keeping|hold|holding|with) )?(?:my|our|both|one) (?:hands?|thumbs?|fingers?) (?:stay |remain |still |firmly )?(?:on|over|around|at|under) (?:the|its|both) (corners?|edges?|rim|ends?)$/;
const surfaces={corner:'show_map',edge:'show_map',rim:'show_bowl',end:'show_rope'};
const retained=/^(?:it (?:stays|remains) (?:mine|ours|with (?:me|us))|nothing changes hands|no handover|without (?:letting go|handing it over)|just a look)$/;
const contents=/^(?:with )?(?:its |the |all )?(?:(one|two|both|three|[0-9]+) )?(?:old )?(coins?|crowns?|money|contents) (?:still )?(?:included|inside|intact|in place|in it)$/;
function custody(s,part,id,entities,addressed){
  const action=part.replace(/^(?:i'm|we're|i am|we are) /,'').replace(lead,'');
  // In a spoken invitation "keep it" would authorize the listener.
  if(addressed&&/^(?:keep|hold|retain|maintain)\b/.test(action)&&!/^(?:i|we)\b/.test(part))return false;
  if(grip.test(action)||retained.test(part))return true;
  const touch=contact.exec(action);
  if(touch)return surfaces[touch[1].replace(/s$/,'')]===id;
  const cash=contents.exec(part);
  if(!cash||id!=='show_bowl'||!s.flags.bowlTaken||!entities.some(e=>e.id==='valley.coins'&&e.visible))return false;
  const count=remaining(s.flags);
  if(cash[1]&&count!==({one:1,two:2,both:2,three:3}[cash[1]]??Number(cash[1])))return false;
  if(/^(?:coin|crown)$/.test(cash[2]))return count===1;
  return count>(/^(?:coins|crowns)$/.test(cash[2])?1:0);
}

export function evidenceDisplay(s,raw,id){
  if(s?.scene!=='camp'||!s.flags||s.flags.ending||!Array.isArray(s.inventory)||!Array.isArray(s.memory?.events)||
     typeof id!=='string'||!Object.hasOwn(names,id)||typeof raw!=='string'||!raw||raw.length>MAX_REQUEST)return null;
  const text=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim().replace(/[.!]+$/,'');
  // Bind the addressee before splitting on punctuation or conjunctions.
  const invited=call.exec(text);
  const parts=(invited?.[2]??text).split(/(?:[.,;!—–]+ *(?:(?:and|but|while) )?| (?:and|but|while) )/);
  // A future packing gesture explicitly names the present exhibit.
  // No item comes from recency or the person who lent it.
  const defer=!invited&&/^before (?:i|we) (?:roll|fold|wrap|put|tuck|pack|stow) (.+?) (?:back )?(?:up|away|in (?:my|our) pack)$/.exec(parts[0]);
  if(defer)parts.shift();
  if(!parts.length)return null;
  const primary=parts.shift();
  const display=invited?{viewer:invited[1],object:primary,addressed:true}:presentation(primary);
  if(!display)return null;
  const {entities}=getSceneAffordances(s);
  const options=socialOptions(s,entities,id==='show_cloak'?'cloak':'').filter(o=>o.kind==='show'&&o.ops[0]==='show camp.mara');
  if(defer&&(display.object!=='it'||/^(?:her|mara's) /.test(defer[1])&&
       (id!=='show_map'||!s.flags.hunterMap)))return null;
  const item=reference(s,defer?defer[1].replace(/^(?:her|mara's) /,''):display.object,options);
  if(item?.id!==id||id==='show_bowl'&&!s.flags.bowlTaken)return null;
  if(author.test(display.viewer)&&BIBLE.equipment[item.item]?.provenance!=='camp.mara')return null;
  return parts.every(part=>custody(s,part,id,entities,display.addressed)||
    id==='show_cloak'&&/^(?:still |while )?wearing it$/.test(part))?id:null;
}
