// A small projection for the selector. The source log also contains testimony,
// incidental mentions and narration. None of those fields are prompt data.
import {relationship} from './campaign.js';
import {BIBLE,LOCATIONS} from './world-bible.js';
import {getSceneEntity} from './world-affordances.js';

const finds={
  'Charcoal star map':['hunterMap','camp','Mara at camp'],
  'Hemp rope':['ropeGiven','camp','Mara at camp'],
  'Sturdy branch':['branchFound','forest','Thornwood'],
  'Cracked clay bowl':['bowlTaken','valley','valley reeds'],
  'Silver moon charm':['chapelRelic','chapel','chapel reliquary'],
  'Dark moon shard':['ending','vault','vault beacon']
};

const change=(event,field)=>event.changes.find(c=>c.field===field);
const at=(event,site)=>event.scene===site||change(event,'scene')?.after===site;
function gained(s,event,flag,value=true){
  const c=change(event,'flags.'+flag);
  return s.flags[flag]===value&&c?.after===value&&!c.before;
}

function acquisitions(s,events){
  const acquired=[];
  for(const event of events){
    const pack=change(event,'inventory');
    if(!pack?.before)continue;
    for(const item of pack.after){
      if(!Object.hasOwn(finds,item)||pack.before.includes(item)||!s.inventory.includes(item))continue;
      const [flag,site,from]=finds[item];
      // A journey and its arrival action can be recorded as one change.
      if(s.visited.includes(site)&&at(event,site)&&gained(s,event,flag,flag==='ending'?'claimed':true))
        acquired.push({item,from});
    }
  }
  return acquired.slice(-4);
}

// A new gift and the last thing read or examined can be different objects.
// Require the engine's own reference trail, as entity mentions include speech.
function lastInspection(s,events){
  for(const event of events.slice(-4).reverse()){
    if(event.scene!==s.scene||change(event,'scene')||s.turn-event.turn>=4)return;
    const op=event.resolvedAction?.split('; ').findLast(step=>/^(read|observe) /.test(step));
    if(!op)continue;
    const [action,id]=op.split(' ');
    if(!event.referenceTrail?.includes(id)||!Object.hasOwn(BIBLE.equipment,id))return;
    const item=BIBLE.equipment[id].name;
    if(s.inventory.includes(item))return {action,item};
    return;
  }
}

function lastTest(s,events){
  let crossings=0;
  for(const event of events.slice(-4).reverse()){
    if(s.turn-event.turn>=4||change(event,'scene')&&++crossings>1)return;
    const op=event.resolvedAction?.split('; ').findLast(step=>step.startsWith('probe '));
    if(!op)continue;
    const match=/^probe (\w+\.\w+)(?: \[(sound|dip|hand)\])?$/.exec(op);
    if(!match||!Object.hasOwn(BIBLE.soundings,match[1]))return;
    const [,target,tag]=match,site=target.split('.')[0];
    if(!s.visited.includes(site)||!at(event,site)||!event.entities.includes(target))return;
    // Older untagged probes only establish a method when a new sounding
    // was recorded. An ambiguous newer test blocks an older one.
    const [flag]=BIBLE.soundings[target];
    if(tag==='hand')return {target,with:'bare hand'};
    if(!event.entities.includes('inventory.sturdy_branch')||!s.inventory.includes('Sturdy branch'))return;
    if(tag==='dip')return {target,with:'Sturdy branch',method:'skim'};
    if(gained(s,event,flag)||tag==='sound'&&s.flags[flag]===true)
      return {target,with:'Sturdy branch',method:'sound'};
    return;
  }
}

function settlement(s,events){
  const status=s.flags.ogre;
  if(!s.visited.includes('bridge')||!['paid','charmed','waived'].includes(status))return;
  const event=events.findLast(e=>at(e,'bridge')&&change(e,'flags.ogre')?.after===status);
  if(!event||change(event,'flags.ogre').before!=='guarding')return;
  if(status==='paid'){
    const gold=change(event,'gold');
    if(gold&&gold.before-gold.after===BIBLE.rules.toll)return {paidCrowns:BIBLE.rules.toll};
  }else return status==='charmed'?'story accepted':'waived';
}

export function witnessedContext(s,options){
  if(!s?.memory?.events?.length||!options?.length)return;
  const events=s.memory.events.filter(e=>e.kind==='world-change'&&e.turn>0&&e.turn<=s.turn);
  if(!events.length)return;
  const context={};
  function add(field,value){
    if(value!==undefined&&JSON.stringify({...context,[field]:value}).length<=600)context[field]=value;
  }
  const travel=options.some(o=>o.kind==='move'||o.id?.startsWith('way_')||o.id==='fact_journey');
  const social=options.some(o=>['show','talk','request','promise','fare'].includes(o.kind)||
    /^(?:ask_|greet_|recall_|rope_limit|map_status|meet_mara)/.test(o.id));
  const crossing=options.some(o=>o.cross||o.fare||o.kind==='fare'||/^(?:ask|keep|fact|recall)_toll$/.test(o.id))||
    s.scene==='bridge'&&(travel||social);
  if(crossing)add('toll',settlement(s,events));
  if(social||crossing){
    const actor=s.scene==='camp'?'mara':s.scene==='bridge'&&!['dead','fled'].includes(s.flags.ogre)?'ogre':null;
    if(actor&&getSceneEntity(s,s.scene+'.'+actor)?.visible)
      add('nearby',{[actor==='mara'?'Mara':'Gorren']:relationship(s,actor)});
  }
  if(options.some(o=>['probe','skim','touch'].includes(o.kind)))add('lastTest',lastTest(s,events));
  if(options.some(o=>['show','request'].includes(o.kind)||o.ops?.some(op=>op.includes(' inventory.'))||
      /^(?:inspect_|read_map|map_status|rope_limit|ask_(?:map|rope)|fact_(?:supplies|receipt|possession|.+_origin))/.test(o.id))){
    const acquired=acquisitions(s,events);
    if(acquired.length)add('acquired',acquired);
    add('lastInspection',lastInspection(s,events));
  }
  if(travel){
    const visits=new Set();
    for(const event of events){
      const move=change(event,'scene');
      if(!move||move.before!==event.scene||move.before===move.after)continue;
      for(const site of [move.before,move.after]){
        if(!Object.hasOwn(LOCATIONS,site)||!s.visited.includes(site))continue;
        visits.delete(LOCATIONS[site]);
        visits.add(LOCATIONS[site]);
      }
    }
    if(visits.size)add('visited',[...visits].slice(-5));
  }
  if(Object.keys(context).length)return context;
}
