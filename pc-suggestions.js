// A guide can notice overlooked interactions, but can't take a turn. Derive
// candidates exclusively from public objects and possessions the player knows.
import {applyAction,prompts,needsActionInterpretation} from './game.js';
import {getSceneAffordances} from './world-affordances.js';
import {BIBLE} from './world-bible.js';

export function opportunities(state){
  const {entities}=getSceneAffordances(state);
  const visible=entities.filter(e=>e.visible);
  const actors=visible.filter(e=>e.kind==='actor');
  const items=visible.filter(e=>e.owner==='self'&&Object.hasOwn(BIBLE.equipment,e.id));
  const recent=state.history.filter(h=>h.role==='player').slice(-5).map(h=>h.text.toLowerCase());
  const offered=new Set([...prompts(state).map(t=>t.toLowerCase()),...recent]);
  const choices=[];
  function offer(command,capability,target,item){
    if(!offered.has(command.toLowerCase())&&command.length<=55){
      choices.push({command,capability,target,...(item?{item}:{})});
      offered.add(command.toLowerCase());
    }
  }
  for(const actor of actors)for(const item of items){
    if(!['inventory.clay_bowl','inventory.silver_moon_charm','inventory.charcoal_star_map','inventory.dark_moon_shard'].includes(item.id))continue;
    const name=actor.id==='camp.mara'?'Mara':actor.id==='bridge.ogre'?'Gorren':null;
    if(name)offer('Show '+name+' my '+item.label.toLowerCase(),'show',actor.id,item.id);
  }
  for(const e of visible){
    if(!['object','item','sound'].includes(e.kind)||e.owner==='self'||e.id===state.flags.focusId)continue;
    const noun=e.id.split('.').at(-1).replaceAll('_',' ');
    if(e.id==='crossroads.noise'&&state.flags.noiseInvestigated)continue;
    if(e.id==='valley.reeds'&&state.flags.reedsInspected)continue;
    if(!e.aliases?.includes(noun)||!e.capabilities.includes('observe'))continue;
    if(e.kind==='sound')offer('Listen to the '+noun,'listen',e.id);
    else offer('Examine the '+noun,'observe',e.id);
  }
  return choices.slice(0,8);
}

// No model-provided command is ever executed. A candidate still needs an
// unambiguous, successful one-step preview on this exact state. No preview
// text or unrevealed result is sent to the model.
export function playableLead(state,selection){
  if(!selection)return null;
  const choice=opportunities(state).find(c=>c.command===selection);
  if(!choice)return null;
  const result=applyAction(state,choice.command),step=result?.steps?.[0];
  if(!step?.succeeded||result.steps.length!==1||result.recordedClarification||result.freeform||
     needsActionInterpretation(result,{pcConnected:true})||step.capability!==choice.capability||
     (step.resolvedTarget||step.target)!==choice.target||step.item!==choice.item||
     result.state.scene!==state.scene||result.state.hp!==state.hp||result.state.gold!==state.gold||
     JSON.stringify(result.state.inventory)!==JSON.stringify(state.inventory))return null;
  return choice.command;
}
