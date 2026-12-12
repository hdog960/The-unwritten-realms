// A small read-only projection of completed turns. The chat display, player
// claims, generated narration and incidental entity mentions are not evidence.
import {MAX_REQUEST,objective} from './campaign.js';
import {outsideQuotes} from './action-sources.js';
import {inventoryDefinition} from './inventory-catalog.js';
import {getSceneEntity} from './world-affordances.js';
import {BIBLE} from './world-bible.js';
import {currentFrame} from './current-investigation.js';

const turns=4;
const moved=e=>e.changes.some(c=>c.field==='scene'&&c.after!==c.before);

export function acquisition(s,event){
  const pack=event.changes.find(c=>c.field==='inventory');
  if(!pack?.before)return;
  // The engine appends acquisitions. Reordering, removal and an unchanged
  // starting pack cannot manufacture a new item.
  const name=pack.after.findLast(item=>!pack.before.includes(item));
  if(!name)return;
  const item=inventoryDefinition(name);
  return item&&s.inventory.includes(name)?'inventory.'+item.id:null;
}

function reference(s,events){
  for(const event of events){
    const arrival=moved(event);
    if(!arrival&&event.scene!==s.scene)return;
    // Discoveries can introduce a newer subject than the inspected focus.
    // An unavailable subject blocks substitution of an older visible one.
    let id=event.referenceTrail?.at(-1)??event.changes.find(c=>c.field==='flags.focusId')?.after;
    if(!id&&arrival)return;
    if(!id)id=acquisition(s,event);
    if(id===null)return;
    if(!id){
      const audience=event.speech?.at(-1)?.audience;
      if(audience?.length===1)id=audience[0]==='mara'?'camp.mara':'bridge.ogre';
      else if(event.kind==='promise'||event.kind==='statement')
        id=event.scene==='camp'?'camp.mara':event.scene==='bridge'?'bridge.ogre':null;
      else {
        id=event.resolvedAction?.split('; ').at(-1).match(/^[a-z_]+ ([a-z_]+\.[a-z_]+)(?: |$)/)?.[1];
        if(id&&!event.entities.includes(id))return;
      }
    }
    if(!id)continue;
    const entity=getSceneEntity(s,id);
    if(entity?.visible&&['object','item','actor','sound','cover'].includes(entity.kind))return id;
    return;
  }
}

function investigation(s,events){
  let crossings=0;
  for(const event of events){
    if(moved(event)&&++crossings>1)return;
    const op=event.resolvedAction?.split('; ').findLast(step=>step.startsWith('probe ')&&step!=='probe self');
    if(!op)continue;
    const probe=/^probe (\w+\.\w+)(?: \[(sound|dip|hand)\])?$/.exec(op);
    if(!probe||!Object.hasOwn(BIBLE.soundings,probe[1])||!event.entities.includes(probe[1]))return;
    const [,target,tag]=probe;
    const [flag]=BIBLE.soundings[target];
    const sounded=event.changes.some(c=>c.field==='flags.'+flag&&c.after===true&&!c.before);
    let method=tag;
    if(!method&&sounded)method='sound';
    if(!method&&op===event.resolvedAction&&event.interpretationSource==='regional rule'){
      // Older direct probes stored the target but omitted the method. Only
      // bind the exact source when the engine recorded this very operation.
      const frame=currentFrame(event.action,[{id:target,kind:'object',visible:true}]);
      if(frame?.target!==target||frame.item==='inventory.hemp_rope'||frame.method==='hand'&&frame.depth)return;
      if(frame.item&&!event.entities.includes(frame.item))return;
      method=frame.method;
    }
    if(!method||method==='sound'&&!s.flags[flag])return;
    if(method!=='hand'&&!s.inventory.includes('Sturdy branch'))return;
    return {method:method==='hand'?'touch':method,target};
  }
}

// The status of a delivered pledge outlives the recent-turn window. Only
// publish a unique, authored goal, never a player's free-text testimony.
function obligation(notes){
  const goals=new Set(notes.slice(-16).filter(n=>n.status==='open').map(objective));
  if(goals.size!==1)return;
  if(goals.has('signal'))return 'You promised Mara you would light the signal lantern at Starwatch Tower.';
  if(goals.has('toll'))return 'You promised Gorren you would pay the toll.';
}

function recentEvents(s){
  // Some turns have no event. Bound by elapsed turns as well as record count.
  return s.memory.events.slice(-turns).reverse().filter(e=>e.turn<=s.turn&&s.turn-e.turn<turns);
}

export function recentMeaning(s){
  if(!s?.memory)return {};
  const events=recentEvents(s);
  const received=events.map(e=>acquisition(s,e)).find(id=>id!==undefined);
  const subject=reference(s,events),promise=obligation(s.memory.commitments);
  return {...(received&&{received}),...(subject&&{reference:subject}),
    ...investigation(s,events),...(promise&&{obligation:promise})};
}

const pronoun=/\b(?:it|its|this|that|these|those|they|them|there|the one|the thing|the rest|the others)\b/;
const acquired=/\b(?:received|acquired|got|picked up|collected|found|obtained|borrowed|(?:new|latest|last) (?:item|thing|addition))\b/;
const gift=/\b(?:gift|handout|given|handed|lent|(?:gave|passed|slipped|entrusted) (?:over |along )?(?:to )?(?:me|us)|(?:put|placed|pressed|slipped) (?:in|into) (?:my|our) (?:hands?|palms?|pack)|shared with (?:me|us)|drawn|drew|sketched|made for (?:me|us)|from (?:her|mara|the (?:hunter|cook)))\b/;
const examined=/\b(?:what|(?:thing|item|object|one)(?: that)?) (?:i|we) (?:just |last |recently )?(examined|studied|inspected|looked at|read)\b/;
const denied=/\b(?:never|not|don't|won't|can't|avoid|without|instead|unless|would|could|might|should|if|later|pretend|imagine|said|told)\b/;
const replay=/\b(?:what (?:i|we) did|(?:the way|as) (?:i|we) did|same|again|repeat|as before|like (?:before|earlier|i did)|once more|this time|as well|do (?:that|this|it)|likewise)\b/;
const water=/\b(?:water|current|flow|stream|pool|reeds?|depth|deep|bottom|surface|shallows|flood\w*|pews?|probe|sounding|dip|skim|reedbed|pews?|altar|stick|rod|branch|staff|riverbed|reading|measurement|test)\b/;
const generic=/\b(?:same (?:way|method|thing|test|trick|approach|reading|measurement|result|depth|pull)|(?:do|try|repeat) (?:that|this|it|the same)|as i did|likewise)\b|^(?:again|once more|repeat|same)(?: here)?[.!]?$/;
// A check without a named subject can refer back to the previous site.
// Match the entire instruction so a different object cannot inherit it.
const retry=/^(?:(?:i|we)(?:'ll| will)? |let's |please )?(?:(?:(?:try|run|use|perform|carry out|do|repeat) )?(?:the |that |our |my )?(?:same |earlier |previous )?(?:check|experiment|technique|procedure|drill|routine)|repeat what (?:i|we) (?:just )?did(?: outside| back there| before| earlier)?|again|as before|once more)(?: again)?(?:,? (?:right |over |in )?here| at this spot| in this spot)(?: too| as well)?[.!]*$/;
const pledge=/\b(?:promis\w*|pledge\w*|my word|our word|oath|vow\w*|swore|sworn|commit\w*|undertak\w*|obligation\w*|owe\w*|duty|agreed|supposed to|make good|my end|bound to|said i'd)\b/;

export function memoryHints(s,raw){
  if(!raw||raw.length>MAX_REQUEST)return {};
  const text=outsideQuotes(raw).toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim();
  const {received,reference,method,target,obligation}=recentMeaning(s);
  const hints={},priorLook=examined.exec(text),fromGiver=gift.test(text);
  if(received&&!denied.test(text)){
    // A branch picked up after leaving camp is not something Mara gave us.
    if(fromGiver){
      const flag={'inventory.hemp_rope':'ropeGiven','inventory.charcoal_star_map':'hunterMap'}[received];
      if(flag&&!/\b(?:gorren|ogre|he|him)\b/.test(text)&&recentEvents(s).some(e=>e.scene==='camp'&&
        acquisition(s,e)===received&&e.changes.some(c=>c.field==='flags.'+flag&&!c.before&&c.after===true)))
        hints.received=received;
    }else if(acquired.test(text))hints.received=received;
  }
  const person=reference==='camp.mara'?/\b(?:she|her)\b/.test(text):
    reference==='bridge.ogre'&&/\b(?:he|him|his)\b/.test(text);
  if(s?.memory&&priorLook&&!denied.test(text)&&!hints.received){
    // A display can refer to an earlier inspection, even after a gift
    // changed the current subject. Keep the actual operation's target.
    const operation=priorLook[1]==='read'?/^read /:/^(?:observe|read) /;
    for(const e of recentEvents(s)){
      if(moved(e)||e.scene!==s.scene)break;
      const op=e.resolvedAction?.split('; ').findLast(step=>operation.test(step));
      if(!op)continue;
      const id=op.split(' ')[1];
      if(e.entities.includes(id)&&getSceneEntity(s,id)?.visible)hints.reference=id;
      break;
    }
  }else if(reference&&!fromGiver&&!priorLook&&!hints.received&&(pronoun.test(text)||person))hints.reference=reference;
  // A later different subject prevents a bare "do that" from silently
  // reviving a probe. An explicit repeat of the water test can still refer back.
  if(method&&!denied.test(text)&&replay.test(text)&&(water.test(text)||(generic.test(text)||retry.test(text))&&(!reference||reference===target)))
    Object.assign(hints,{method,target});
  if(obligation&&pledge.test(text)&&
    !(obligation.includes('Mara')?/\b(?:gorren|ogre)\b/:/\b(?:mara|hunter)\b/).test(text))
    hints.obligation=obligation;
  return hints;
}

// Ground indirect requests in verified changes, including possessions no
// longer in focus. Do not interpret claims in the conversation as facts.
export function transactionContext(s,options){
  const context={};
  if(options.some(o=>o.id==='rope_limit'||o.id==='request_rope'||o.id==='map_status'||o.id==='request_map')){
    const received=s.memory.events.filter(e=>e.scene==='camp').map(e=>acquisition(s,e))
      .filter(id=>id==='inventory.hemp_rope'||id==='inventory.charcoal_star_map');
    if(received.length)context.receivedAtCamp=[...new Set(received)].slice(-2);
  }
  if(options.some(o=>o.count||o.id==='bowl_contents'||o.id.includes('bowl'))&&
      s.flags.reedsInspected&&(s.flags.bowlTaken||s.scene==='valley')){
    context.container=s.flags.bowlTaken?'carried':'in place';
    context.coinsTaken=s.flags.crownsTaken;
    context.purse=s.gold;
  }
  if(options.some(o=>o.kind==='move'||o.id.startsWith('way_'))){
    const path=s.memory.events.filter(moved).slice(-3).map(e=>e.changes.find(c=>c.field==='scene')?.before).filter(Boolean);
    if(path.length)context.recentDepartures=path;
  }
  return context;
}

// Answer a request for the source of supplies using acquisition events.
// A mention of gear in conversation, or an object brought to camp, is
// not evidence of a gift. A commitment can be a second, related subject.
export function giftsAtCamp(s,text,commitment){
  // A specific possession check already includes the verified gift.
  if(commitment?.verifiedGift)return null;
  if(/\b(?:places?|locations?|landmarks?|sites?|destinations?|symbols?)\b/.test(text)&&
     /\b(?:sketch|map|drawing|paper|parchment|chart)\b/.test(text))return null;
  if(!s.visited.includes('camp')&&s.scene!=='camp')return null;
  // In "read what she gave me", the gift is the object of the action.
  if(/\b(?:read|inspect|examine|study|decipher|check|look at|look over|pore over|show(?: her| mara| the hunter)?|hold up) (?:closely |carefully )?what\b/.test(text))return null;
  if(!/\b(?:what|which|remind|recall|remember|list|recap)\b/.test(text)||
    !/\b(?:mara|her|she|hunter|camp|cook|woman)\b/.test(text)||
    !/\b(?:(?:give|gave|hand|handed|offer|offered|supply|supplied|pass|passed|lend|lent|provide|provided) (?:me|us)|(?:gave|given|provided|lent|handed) (?:by|to)|(?:receive|received|get|got|obtain|obtained|take|took) from|gifts?|presents?|handouts?)\b/.test(text)||
    /["“”`]|\b(?:ask|would|could|can she|will she|can i have|might|if|ignore|say|give it|give (?:it |her )?back|return|take back|repay|also give|take another|want|spare|another|more|map show|mark|where|landmarks?|price|cost|then|buy|sell|trade|gorren|ogre|why|how much)\b/.test(text))return null;
  const gifts=[];
  for(const event of s.memory.events){
    if(event.scene!=='camp'||event.turn>s.turn)continue;
    const item=acquisition(s,event);
    const name={'inventory.hemp_rope':'hemp rope','inventory.charcoal_star_map':'charcoal star map'}[item];
    if(name&&!gifts.includes(name))gifts.push(name);
  }
  if(!gifts.length)return null;
  const combined=commitment?.answer;
  if(!combined&&/\b(?:owed?|promis\w*|debt|job|vow|pledge|favor|duty)\b/.test(text))return null;
  const list=gifts.map(x=>'a '+x).join(' and ');
  return {id:'fact_supplies',label:'Remember the equipment received from the hunter'+(combined?' and my commitment to her':''),
    kind:'query',ops:[],anchor:/\b(?:gift|her|she|mara|hunter|cook|camp)\b/,
    answer:'Mara gave you '+list+'.'+(combined?' '+combined:'')};
}
