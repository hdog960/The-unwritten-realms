import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction} from '../game.js';
import * as world from '../world-affordances.js';
let validateActionRequest;
try{({validateActionRequest}=await import('../action-contracts.js'));}
catch(error){if(error.code!=='ERR_MODULE_NOT_FOUND')throw error;}
const validate=(...args)=>{
 assert.equal(typeof validateActionRequest,'function','Source-intent conflict validation must be implemented');
 return validateActionRequest(...args);
};
const proposal=(capability,target)=>({mode:'attempt',steps:[{capability,target}]});

const paths={crossroads:[],valley:['Follow the bell'],bridge:['Approach the bridge'],forest:['Enter the forest'],
 chapel:['Follow the bell','Enter the chapel'],camp:['Enter the forest','Follow the smoke'],
 tower:['Enter the forest','Follow the tracks to the tower'],
 fortress:['Approach the bridge','Pay the ogre three crowns','Cross toward the keep']};
const at=scene=>{
 if(scene==='vault'){
  let state=applyAction(at('fortress'),'Force the hatch').state;
  if(state.scene!=='vault')state=applyAction(state,'Descend to the vault').state;
  return state;
 }
 return paths[scene].reduce((s,input)=>applyAction(s,input).state,newGame());
};

test('force-hatch contract exposes the actual tool and injury while separating descent',()=>{
 const binding=world.getActionBinding(at('fortress'),'force','fortress.hatch');
 assert.ok(binding.contract,'The operation needs a typed method/effect contract');
 assert.deepEqual(binding.contract.method.toolIds,['inventory.rusty_sword']);
 assert.equal(binding.contract.movement.mode,'stay');
 assert.equal(binding.contract.movement.destination,null);
 assert.ok(binding.contract.effects.some(e=>e.type==='health'&&e.delta===-3&&e.floor===1));
 assert.match(binding.contract.confirmation,/sword.*hilt|hilt.*sword/i);
 assert.match(binding.contract.confirmation,/3.*health|3.*damage/i);
 assert.match(binding.contract.confirmation,/remain|stay/i);
 const route=world.getActionBinding(at('fortress'),'move','route.vault');
 assert.equal(route.contract.movement.destination,'vault');
});

test('the toll contract preserves amount and distinguishes passage from movement',()=>{
 const contract=world.getActionBinding(at('bridge'),'pay','bridge.ogre').contract;
 assert.ok(contract,'Payment must declare its amount');
 assert.deepEqual(contract.amount,{value:3,unit:'crowns'});
 assert.equal(contract.movement.mode,'stay');
 assert.ok(contract.effects.some(e=>e.type==='resource'&&e.key==='gold'&&e.delta===-3));
 assert.match(contract.confirmation,/3.*crowns/i);
});

test('the stone-distraction contract cannot imply that every distraction is interchangeable',()=>{
 const contract=world.getActionBinding(at('bridge'),'distract','bridge.ogre').contract;
 assert.ok(contract,'Distraction must name its concrete method');
 assert.equal(contract.method.id,'stone_throw');
 assert.match(contract.method.description,/throw.*stone.*ravine/i);
 assert.equal(contract.movement.mode,'stay');
});

test('every currently authored binding has a method, effects and prerequisites without mutating state',()=>{
 for(const scene of [...Object.keys(paths),'vault']){
  let state=at(scene);
  if(scene==='bridge')state=applyAction(state,'Examine the hoist').state;
  const before=structuredClone(state),catalog=world.getSceneAffordances(state);
  for(const capability of catalog.capabilities)for(const target of capability.targetIds){
   const binding=world.getActionBinding(state,capability.id,target);
   if(!binding)continue;
   const c=binding.contract;
   assert.ok(c,`${capability.id} ${target} needs a contract`);
   assert.ok(c.method.description.length>5);
   assert.ok(Array.isArray(c.method.toolIds));
   assert.ok(Array.isArray(c.effects));
   assert.ok(Array.isArray(c.prerequisites));
   assert.ok(['stay','travel','local'].includes(c.movement.mode));
   assert.ok(c.confirmation.length>5);
  }
  assert.deepEqual(state,before);
 }
});

test('public operation descriptions omit undiscovered rewards and remain usable before inspection',()=>{
 assert.equal(typeof world.actionContracts,'function');
 const valley=world.actionContracts(at('valley'));
 const search=valley.find(x=>x.capability==='search'&&x.target==='valley.reeds');
 assert.ok(search);
 assert.match(search.method,/search/i);
 assert.doesNotMatch(JSON.stringify(search),/crowns|bowl|woman|reedsSearched/i);
 const bridge=world.actionContracts(at('bridge'));
 assert.ok(bridge.some(x=>x.capability==='pay'&&x.amount?.value===3));
 assert.ok(!bridge.some(x=>x.target==='bridge.peg'),'Undiscovered peg operations remain unavailable');
 assert.doesNotMatch(JSON.stringify(bridge),/peg.*split|split.*peg/i);
});

test('a fixed toll cannot replace the amount explicitly requested by the player',()=>{
 const state=at('bridge'),before=structuredClone(state),plan=proposal('pay','bridge.ogre');
 for(const input of ['I pay only one crown toward the toll.','I hand him 2 crowns.','I offer a coin.','I spend no more than two crowns.']){
  const result=validate(state,input,plan);
  assert.equal(result.allowed,false,input);
  assert.match(result.reason,/3|three/);
 }
 assert.deepEqual(state,before);
});

test('correct payment ignores quoted amounts and amounts the player keeps',()=>{
 const state=at('bridge'),plan=proposal('pay','bridge.ogre');
 for(const input of ['I pay three crowns.','I pay 3 crowns and keep nine crowns.',
  'He said "one crown"; I pay the full three crowns.',"Without offering two crowns, I pay three crowns."]){
  assert.equal(validate(state,input,plan).allowed,true,input);
 }
});

test('a fixed force method cannot silently replace a requested tool or a forbidden sword',()=>{
 const state=at('fortress'),before=structuredClone(state),plan=proposal('force','fortress.hatch');
 for(const input of ['I force the hatch with the sturdy branch.','I force it using my spear.',
  'I force the hatch with my bare hands.','I kick the hatch open.',
  'I force the hatch while keeping my sword sheathed.','I open the hatch without using my sword.']){
  const result=validate(state,input,plan);
  assert.equal(result.allowed,false,input);
  assert.match(result.reason,/sword.*hilt|hilt.*sword/i);
 }
 assert.deepEqual(state,before);
});

test('the exact force method remains possible without moving or treating quoted alternatives as commands',()=>{
 const state=at('fortress'),plan=proposal('force','fortress.hatch');
 for(const input of ['I force the hatch open with my sword hilt but stay in the throne room.',
  'I use the pommel to force the hatch.',
  'I think of the phrase "use a branch"; I force the hatch with the hilt.']){
  assert.equal(validate(state,input,plan).allowed,true,input);
 }
});

test('a stone-throw distraction rejects a conflicting source method or no-throw constraint',()=>{
 const state=at('bridge'),plan=proposal('distract','bridge.ogre');
 for(const input of ['I distract him by shouting, without throwing anything.',
  'I whistle to distract Gorren.','I distract the ogre but do not throw a stone.']){
  const result=validate(state,input,plan);
  assert.equal(result.allowed,false,input);assert.match(result.reason,/stone.*ravine/i);
 }
 for(const input of ['I throw a stone into the ravine.',
  'Without shouting, I throw a stone into the ravine.',
  'The phrase "do not throw" is on my mind; I throw a stone into the ravine.']){
  assert.equal(validate(state,input,plan).allowed,true,input);
 }
});

test('a movement proposal cannot override a source instruction to stay here',()=>{
 const state=at('fortress'),move=proposal('move','route.vault');
 for(const input of ['I open the hatch but stay in the throne room.',
  'I inspect the opening without moving.','I remain here and look down.']){
  const result=validate(state,input,move);
  assert.equal(result.allowed,false,input);assert.match(result.reason,/move|travel|remain|stay/i);
 }
 assert.equal(validate(state,'I descend into the vault, then stay there.',move).allowed,true);
 assert.equal(validate(state,'I recall the words "stay here" and descend into the vault.',move).allowed,true);
});

test('non-executing plans do not become effectful through contract validation',()=>{
 const state=at('bridge'),before=structuredClone(state);
 for(const mode of ['question','statement','conditional','cancel','clarify']){
  const result=validate(state,'Could I pay only one crown?',{mode,steps:[]});
  assert.equal(result.allowed,true);
 }
 assert.deepEqual(state,before);
});

test('explicit melee instruments must match the declared sword operation even when the alternatives are owned',()=>{
 const state=at('bridge');state.inventory.push('Ash-wood spear','Sturdy branch');
 const plan=proposal('attack','bridge.ogre');
 for(const input of ['I attack using my bare hands.','I strike with my spear.','I attack with the sturdy branch.','I attack unarmed.']){
  const result=validate(state,input,plan);
  assert.equal(result.allowed,false,input);assert.match(result.reason,/sword/i);
 }
 for(const input of ['I strike using my rusty sword.','I attack with my blade.','I attack with care.'])assert.equal(validate(state,input,plan).allowed,true,input);
});

test('bow-shot instruments cannot become a sword or an arrow thrown by hand',()=>{
 const state=at('bridge');state.inventory.push('Hunting bow','Arrow');
 const plan=proposal('shoot','bridge.ogre');
 for(const input of ['I shoot him using my sword.','I throw the arrow by hand.']){
  const result=validate(state,input,plan);assert.equal(result.allowed,false,input);assert.match(result.reason,/bow/i);
 }
 for(const input of ['I fire an arrow using my bow.','I shoot with the hunting bow.'])assert.equal(validate(state,input,plan).allowed,true,input);
});

test('crafting preserves required and forbidden tools instead of silently supplying a blade',()=>{
 let state=at('forest');state=applyAction(state,'Collect a sturdy branch').state;
 const plan=proposal('craft','inventory.sturdy_branch');
 for(const input of ['I craft a spear without a blade.','I sharpen the branch using an unknown black prong.']){
  const result=validate(state,input,plan);assert.equal(result.allowed,false,input);assert.match(result.reason,/sword/i);
 }
 assert.equal(validate(state,'I sharpen the branch using my sword, without dropping it.',plan).allowed,true);
});

test('a new explicit unrecognized instrument is not treated as the declared tool',()=>{
 const state=at('fortress'),plan=proposal('force','fortress.hatch');
 const result=validate(state,'I force the hatch using a mysterious silver implement.',plan);
 assert.equal(result.allowed,false);assert.match(result.reason,/sword.*hilt/i);
});

test('locked-route key use follows current inventory rather than a stale discovery flag',()=>{
 const state=at('fortress');state.flags.chapelRelic=true;
 let c=world.getActionBinding(state,'move','route.vault').contract;
 assert.deepEqual(c.method.toolIds,[],'A historical discovery is not ownership');
 assert.match(world.getSceneEntity(state,'route.vault').description,/hatch is locked/i);
 state.flags.chapelRelic=false;state.inventory.push('Silver moon charm');
 c=world.getActionBinding(state,'move','route.vault').contract;
 assert.deepEqual(c.method.toolIds,['inventory.silver_moon_charm']);
});

test('a declared fixed fixture remains usable alongside its required carried gear',()=>{
 const state=at('bridge');state.inventory.push('Rope');
 const plan=proposal('lower','bridge.slab');
 const binding=world.getActionBinding(state,'lower','bridge.slab');
 assert.ok(binding.contract.method.toolIds.includes('bridge.hoist'));
 for(const input of ['I lower the slab with the hoist.','I lower the slab using my rope.',
  'I lower the slab with the hoist and my rope.'])assert.equal(validate(state,input,plan).allowed,true,input);
 assert.equal(validate(state,'I lower the slab using my sword.',plan).allowed,false);
 assert.equal(validate(state,'I lower the slab without the hoist.',plan).allowed,false);
});
