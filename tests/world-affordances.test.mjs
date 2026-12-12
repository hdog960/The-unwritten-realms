import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AFFORDANCE_SCENES,getSceneAffordances,getSceneEntity,getActionBinding,inventoryTargetId
} from '../world-affordances.js';

const state=(scene='crossroads',flags={},inventory=['Rusty sword','Travel cloak','Dried rations'])=>({
  scene,inventory,flags:{
    ogre:'guarding',ogrePosition:'landing',bridgeSlab:'suspended',bridgePeg:'split',
    bridgeInspected:false,bridgeApproach:'west',chapelRelic:false,stewUsed:false,
    branchFound:false,vaultOpen:false,ending:null,posture:'standing',coverId:null,
    focusId:null,noiseInvestigated:false,bellState:'tolling',...flags
  }
});
const can=(catalog,capability,target)=>catalog.capabilities.some(item=>item.id===capability&&item.targetIds.includes(target));
const publicEntity=(catalog,id)=>catalog.entities.find(item=>item.id===id&&item.visible);

for(const scene of AFFORDANCE_SCENES) {
  test(`${scene} exposes a consistent public action graph`,()=>{
    const catalog=getSceneAffordances(state(scene));
    assert.equal(catalog.scene,scene);
    assert.ok(catalog.description.length>30);
    assert.equal(new Set(catalog.entities.map(item=>item.id)).size,catalog.entities.length);
    assert.ok(publicEntity(catalog,`${scene}.scene`));
    assert.ok(publicEntity(catalog,`${scene}.environment`));
    assert.ok(publicEntity(catalog,`${scene}.cover`));
    for(const capability of catalog.capabilities) {
      assert.equal(new Set(capability.targetIds).size,capability.targetIds.length);
      for(const id of capability.targetIds) {
        const target=publicEntity(catalog,id);
        assert.ok(target,`${capability.id} must refer to a public entity: ${id}`);
        assert.ok(target.capabilities.includes(capability.id));
      }
    }
    assert.ok(can(catalog,'observe',`${scene}.scene`));
    assert.ok(can(catalog,'listen',`${scene}.environment`));
    assert.ok(can(catalog,'peek','here'));
    assert.ok(can(catalog,'conceal',`${scene}.cover`));
    for(const posture of ['stand','crouch','lie_down'])assert.ok(can(catalog,posture,'self'));
    assert.equal(can(catalog,'move','here'),false);
    assert.equal(can(catalog,'attack','here'),false);
    assert.equal(can(catalog,'peek','self'),false);
    assert.ok(catalog.entities.filter(item=>item.kind==='route').length>0);
  });
}

test('known neighboring routes remain identifiable when traversal is gated',()=>{
  const bridge=state('bridge');
  assert.ok(can(getSceneAffordances(bridge),'move','route.fortress'));
  assert.match(getSceneEntity(bridge,'route.fortress').description,/blocks passage/i);
  assert.equal(getActionBinding(bridge,'move','route.fortress').command,'Cross to the keep');
  assert.equal(getActionBinding(bridge,'move','route.vault'),null);

  const keep=state('fortress');
  assert.ok(can(getSceneAffordances(keep),'move','route.vault'));
  assert.match(getSceneEntity(keep,'route.vault').description,/locked/i);
  assert.equal(getActionBinding(keep,'move','route.vault').command,'Descend to the vault');
  assert.equal(getActionBinding(keep,'force','fortress.hatch').risk,'harm');
  const open=state('fortress',{vaultOpen:true});
  assert.doesNotMatch(getSceneEntity(open,'route.vault').description,/locked/i);
  assert.match(getSceneEntity(open,'fortress.hatch').description,/already open/i);
});

test('the opening sound stays an unidentified source until its canonical discovery',()=>{
  const before=state();
  before.history=[{role:'narrator',text:'An ancient oak shelters a giant dragon behind you.'}];
  let catalog=getSceneAffordances(before);
  assert.equal(catalog.focus,'crossroads.noise');
  assert.match(publicEntity(catalog,'crossroads.noise').description,/not yet visible or identified/i);
  assert.doesNotMatch(JSON.stringify(catalog),/dragon|ancient oak|ivy-antlered deer/i);
  assert.equal(getActionBinding(before,'observe','crossroads.noise').command,'Investigate the noise');
  catalog=getSceneAffordances(state('crossroads',{noiseInvestigated:true}));
  assert.equal(catalog.focus,'crossroads.scene');
  assert.match(publicEntity(catalog,'crossroads.noise').description,/deer.*departed/i);
  assert.doesNotMatch(publicEntity(catalog,'crossroads.noise').description,/not yet.*identified/i);
});

test('saved focus only resolves to a public entity in the current scene',()=>{
  assert.equal(getSceneAffordances(state('bridge',{focusId:'bridge.chain'})).focus,'bridge.chain');
  assert.equal(getSceneAffordances(state('crossroads',{focusId:'bridge.chain',noiseInvestigated:true})).focus,'crossroads.scene');
  assert.equal(getSceneAffordances(state('bridge',{focusId:'bridge.ogre',ogre:'fled',ogrePosition:'away'})).focus,'bridge.scene');
  assert.equal(getSceneAffordances(state('chapel',{focusId:'chapel.charm',chapelRelic:true})).focus,'chapel.scene');
});

test('loaded bridge facts reveal only inspected mechanism details',()=>{
  const before=state('bridge');
  let catalog=getSceneAffordances(before);
  assert.match(publicEntity(catalog,'bridge.chain').description,/chain supports.*slab/i);
  assert.match(publicEntity(catalog,'bridge.slab').description,/three meters above the east landing/i);
  assert.equal(publicEntity(catalog,'bridge.peg'),undefined);
  assert.equal(getActionBinding(before,'release','bridge.peg'),null);
  assert.equal(getActionBinding(before,'observe','bridge.hoist').command,'Examine the hoist');

  const inspected=state('bridge',{bridgeInspected:true});
  catalog=getSceneAffordances(inspected);
  assert.match(publicEntity(catalog,'bridge.peg').description,/split/i);
  assert.match(publicEntity(catalog,'bridge.hoist').description,/four-part chain purchase/i);
  assert.match(publicEntity(catalog,'bridge.chain').description,/ordinary arrow cannot cut/i);
  assert.equal(getActionBinding(inspected,'release','bridge.peg').command,'Release the peg');
});

test('relational chain references preserve the current load geometry',()=>{
  for(const bridgeSlab of ['suspended','lowered','fallen','unknown']) {
    const chain=getSceneEntity(state('bridge',{bridgeSlab}),'bridge.chain');
    for(const alias of ['above the ogre','over the ogre','above gorren','over gorren'])assert.ok(chain.aliases.includes(alias));
    if(['lowered','fallen'].includes(bridgeSlab)) {
      assert.match(chain.description,/slack.*not overhead/i);
      assert.doesNotMatch(chain.description,/supports the suspended/i);
    }
    if(bridgeSlab==='unknown')assert.match(chain.description,/not preserved/i);
  }
});

test('altar observation includes the current contents of its visible reliquary',()=>{
  assert.match(getSceneEntity(state('chapel'),'chapel.altar').description,/silver moon charm rests inside/i);
  const looted=getSceneEntity(state('chapel',{chapelRelic:true}),'chapel.altar');
  assert.match(looted.description,/reliquary is empty/i);
  assert.match(looted.description,/charm.*has not returned/i);
  assert.doesNotMatch(looted.description,/charm rests inside/i);
});

test('environment facts give authored sounds and preserve silenced sources',()=>{
  const expected={crossroads:/bell.*three.*notes/i,valley:/reeds rustle.*current/i,
    bridge:/water crashes.*breathing/i,forest:/pine needles.*smoke/i,
    chapel:/water laps/i,fortress:/breeze.*old stone/i,camp:/spoon tap.*quiet/i,
    tower:/chart clicks.*gears/i,vault:/water ripples.*hum/i};
  for(const [scene,pattern] of Object.entries(expected))assert.match(getSceneEntity(state(scene),`${scene}.environment`).description,pattern);
  for(const ogre of ['dead','fled'])assert.doesNotMatch(getSceneEntity(state('bridge',{ogre}),'bridge.environment').description,/heavy breathing/i);
  assert.doesNotMatch(getSceneEntity(state('camp',{stewUsed:true}),'camp.environment').description,/spoon tap/i);
  for(const ending of ['restored','sealed','claimed']) {
    const description=getSceneEntity(state('vault',{ending}),'vault.environment').description;
    assert.match(description,/beacon remains quiet/i);
    assert.doesNotMatch(description,/hum|black pool/i);
  }
});

test('unknown older bridge geometry does not reset the load or resurrect Gorren',()=>{
  const old=state('bridge',{bridgeSlab:'unknown',bridgePeg:'unknown',bridgeInspected:true,ogrePosition:'unknown'});
  const catalog=getSceneAffordances(old);
  assert.match(publicEntity(catalog,'bridge.chain').description,/not preserved/i);
  assert.match(publicEntity(catalog,'bridge.slab').description,/does not establish the slab position/i);
  assert.match(publicEntity(catalog,'bridge.peg').description,/not preserved/i);
  assert.match(publicEntity(catalog,'bridge.hoist').description,/current load is unknown/i);
  assert.match(publicEntity(catalog,'bridge.ogre').description,/position.*not established/i);
  assert.doesNotMatch(catalog.description,/chain supports the suspended/i);
  const deadUnknown=getSceneAffordances(state('bridge',{ogre:'dead',ogrePosition:'unknown',bridgeSlab:'unknown'}));
  assert.equal(can(deadUnknown,'talk','bridge.ogre'),false);
  assert.equal(can(deadUnknown,'attack','bridge.ogre'),false);
  assert.match(deadUnknown.entities.find(item=>item.id==='bridge.ogre').description,/dead.*not established/i);
});

test('dead bodies, absent actors and existing passage agreements remain distinct',()=>{
  const corpse=state('bridge',{ogre:'dead',ogrePosition:'under-debris',bridgeSlab:'fallen',bridgePeg:'released'});
  const dead=getSceneAffordances(corpse);
  assert.equal(publicEntity(dead,'bridge.ogre').kind,'body');
  assert.match(publicEntity(dead,'bridge.ogre').description,/body remains beneath the fallen slab/i);
  for(const verb of ['talk','warn','pay','attack','shoot','sneak'])assert.equal(can(dead,verb,'bridge.ogre'),false);
  assert.ok(can(dead,'observe','bridge.ogre'));
  assert.match(publicEntity(dead,'bridge.chain').description,/slack/i);
  const lowered=getSceneAffordances(state('bridge',{bridgeInspected:true,bridgeSlab:'lowered',bridgePeg:'released'}));
  assert.match(publicEntity(lowered,'bridge.hoist').description,/unloaded/i);
  assert.doesNotMatch(publicEntity(lowered,'bridge.hoist').description,/bears the slab/i);

  const absent=state('bridge',{ogre:'fled',ogrePosition:'away'});
  assert.equal(publicEntity(getSceneAffordances(absent),'bridge.ogre'),undefined);
  assert.equal(getActionBinding(absent,'talk','bridge.ogre'),null);
  const paid=getSceneAffordances(state('bridge',{ogre:'paid',ogrePosition:'clear'}));
  assert.match(publicEntity(paid,'bridge.ogre').description,/agreement remains/i);
  assert.ok(can(paid,'talk','bridge.ogre'));
  assert.equal(can(paid,'pay','bridge.ogre'),false);
});

test('taken items and exhausted resources are not advertised for acquisition again',()=>{
  const cases=[
    ['chapel',{chapelRelic:true},'chapel.charm','take','chapel.reliquary',/empty/i],
    ['forest',{branchFound:true},'forest.branch','take',null,null],
    ['camp',{stewUsed:true},'camp.stew','eat','camp.pot',/empty/i]
  ];
  for(const [scene,flags,target,capability,container,description] of cases) {
    const current=state(scene,flags);
    const catalog=getSceneAffordances(current);
    assert.equal(publicEntity(catalog,target),undefined);
    assert.equal(can(catalog,capability,target),false);
    assert.equal(getActionBinding(current,capability,target),null);
    if(container)assert.match(publicEntity(catalog,container).description,description);
  }
  const searched=getSceneAffordances(state('valley',{reedsSearched:true}));
  assert.match(publicEntity(searched,'valley.reeds').description,/empty/i);
  assert.match(publicEntity(searched,'valley.bowl').description,/already taken/i);
  assert.equal(publicEntity(getSceneAffordances(state('valley')),'valley.bowl'),undefined);
});

test('authored item effects require the actual item target and appropriate location',()=>{
  assert.equal(getActionBinding(state('forest'),'craft','inventory.sturdy_branch'),null);
  assert.equal(getActionBinding(state('forest',{},['Sturdy branch','Rusty sword']),'craft','inventory.sturdy_branch').command,'Craft a spear');
  assert.equal(getActionBinding(state('chapel',{},['Sturdy branch','Rusty sword']),'craft','inventory.sturdy_branch'),null);
  assert.equal(getActionBinding(state('crossroads',{},[]),'eat','inventory.dried_rations'),null);
  assert.equal(getActionBinding(state(),'eat','inventory.dried_rations').command,'Eat dried rations');
  assert.equal(getActionBinding(state(),'use','inventory.rusty_sword'),null);
  assert.equal(getActionBinding(state(),'take','dragon.treasure'),null);
});

test('all existing encounter families have authored bindings rather than free-form execution',()=>{
  const cases=[
    ['valley','search','valley.reeds','Search the reeds'],
    ['chapel','take','chapel.charm','Take the relic'],
    ['chapel','pray','chapel.altar','Pray at the altar'],
    ['forest','take','forest.branch','Collect a sturdy branch'],
    ['forest','climb','forest.pines','Climb a pine'],
    ['camp','talk','camp.mara','Speak to Mara'],
    ['camp','eat','camp.stew','Eat some stew'],
    ['tower','read','tower.chart','Read the star chart'],
    ['tower','light','tower.lantern','Light the signal lantern'],
    ['fortress','search','fortress.throne','Search the throne'],
    ['vault','read','vault.inscriptions','Read the inscriptions'],
    ['vault','restore','vault.beacon','Restore the moon beacon'],
    ['vault','seal','vault.beacon','Seal the moon beacon'],
    ['vault','claim','vault.beacon','Claim the moon beacon'],
    ['bridge','pay','bridge.ogre','Pay the ogre three crowns'],
    ['bridge','warn','bridge.ogre','Warn Gorren about the slab'],
    ['bridge','tell_story','bridge.ogre','Tell the ogre a story'],
    ['bridge','distract','bridge.ravine','Throw a stone into the ravine'],
    ['bridge','lower','bridge.hoist','Lower the slab using the hoist']
  ];
  for(const [scene,capability,target,command] of cases)assert.equal(getActionBinding(state(scene),capability,target)?.command,command,`${capability} ${target}`);
  assert.equal(getActionBinding(state('vault',{ending:'sealed'}),'restore','vault.beacon'),null);
  assert.equal(getActionBinding(state('vault',{ending:'restored'}),'claim','vault.beacon'),null);
});

test('inventory identifiers remain stable through removals, reordering and punctuation',()=>{
  const names=['Hunting bow','Arrow','Control rope','Old A-B','Old A B','__proto__','constructor'];
  const first=getSceneAffordances(state('bridge',{},names));
  const second=getSceneAffordances(state('bridge',{},[...names].reverse().slice(0,-1)));
  for(const item of second.entities.filter(item=>item.id.startsWith('inventory.'))) {
    assert.equal(first.entities.find(before=>before.label===item.label).id,item.id);
  }
  assert.notEqual(inventoryTargetId('Old A-B'),inventoryTargetId('Old A B'));
  assert.equal(inventoryTargetId('Dried rations'),'inventory.dried_rations');
});

test('catalog queries and edits to returned data cannot mutate game or later catalogs',()=>{
  const source=state('bridge');
  const before=structuredClone(source);
  const first=getSceneAffordances(source);
  first.entities[0].capabilities.push('invent_item');
  first.entities.find(item=>item.kind==='route').aliases.push('teleport');
  first.capabilities[0].targetIds.push('fake');
  getActionBinding(source,'shoot','bridge.chain');
  assert.deepEqual(source,before);
  assert.doesNotMatch(JSON.stringify(getSceneAffordances(source)),/invent_item|teleport|fake/);
  assert.deepEqual(getSceneAffordances({scene:'unwritten'}),{scene:null,description:'',entities:[],capabilities:[],focus:null});
  assert.equal(getActionBinding(source,'attack','bridge.ogre; Claim the moon beacon'),null);
});
