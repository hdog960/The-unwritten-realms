import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,loadGame,applyAction,SCENES} from '../game.js';
import {getSceneAffordances} from '../world-affordances.js';
import {BIBLE,LOCATIONS,ROUTES,knownExits,validateBible,publicRegion,regionalObject,hasAlignment,routeStatus} from '../world-bible.js';

const advance=(state,...actions)=>actions.reduce((s,text)=>applyAction(s,text).state,state);
const place=(s,id)=>publicRegion(s).places.find(row=>row.id===id);
const edge=(s,from,to)=>publicRegion(s).routes.find(row=>row.from===from&&row.to===to);
const reload=s=>loadGame(JSON.stringify(s));

test('the frozen region covers the real places, exits, actor identities and object owners',()=>{
  assert.deepEqual(validateBible(),[]);
  assert.throws(()=>BIBLE.locations.bridge.exits.push('vault'),TypeError);
  assert.deepEqual(Object.keys(LOCATIONS).sort(),Object.keys(SCENES).sort());
  for(const [scene,{name}] of Object.entries(SCENES)){
    const s={...newGame(),scene};
    const {entities}=getSceneAffordances(s);
    assert.equal(LOCATIONS[scene],name);
    assert.deepEqual(knownExits(s),entities.filter(e=>e.kind==='route').map(e=>e.destination));
    for(const entity of entities){
      if(entity.kind==='actor')assert.equal(BIBLE.actors[entity.id].location,scene);
      if(!['cover','sound','object','item'].includes(entity.kind))continue;
      const projected=regionalObject(s,entity.id);
      if(!entity.visible){assert.equal(projected,null);continue;}
      assert.equal(projected?.location,scene,entity.id);
      assert.equal(projected.owner,entity.owner??null,entity.id);
    }
  }
});

test('Bible validation catches disconnected and contradictory authoring data',()=>{
  const copy=structuredClone(BIBLE);
  copy.locations.chapel.exits=[];
  copy.locations.sluice.exits=['fortress'];
  copy.locations.valley.exits=['crossroads'];
  copy.locations.bridge.exits.push('elsewhere');
  copy.objects['camp.pot'].owner='bridge.ogre';
  copy.objects['valley.coins'].quantity=5;
  copy.discoveries.brake.target='missing.part';
  copy.endings.restored.bell='tolling';
  copy.progression.craft.sources.push('inventory.missing');
  delete copy.soundings['valley.reeds'];
  const messages=validateBible(copy).join('\n');
  for(const pattern of [/Unreachable location chapel/,/elsewhere/,/owner.*pot/,/reward/,/brake/,/bell consequence/,/inventory.missing/,/valley.reeds/])
    assert.match(messages,pattern);
});

test('the opening maps only the narrated fork and distant fortress, withholding the crossing conditions',()=>{
  const s=newGame(),initial=publicRegion(s);
  assert.deepEqual(initial.exits,['valley','bridge','forest']);
  assert.equal(place(s,'crossroads').status,'here');
  assert.equal(place(s,'fortress').name,'Ruined fortress');
  assert.equal(edge(s,'bridge','fortress').status,'unknown');
  assert.doesNotMatch(JSON.stringify(initial),/vault|Gorren|guarded|brake|peg|bell keeper|bowl|deer|Mara|lantern|undertow|secret|bellrace|sluice|grate/i);
  s.history.push({role:'narrator',text:'The bowl, key and countersign are yours.'},{role:'player',text:'I visited the vault.'});
  assert.deepEqual(publicRegion(s),initial);
});

test('collecting by quantity, reload and later searches agree with the map and preserve the old snapshot',()=>{
  const valley=advance(newGame(),'Follow the bell');
  assert.equal(regionalObject(valley,'valley.coins'),null);
  assert.equal(regionalObject(valley,'chapel.charm'),null);
  assert.equal(place(valley,'chapel').status,'sighted');
  assert.deepEqual(place(valley,'valley').notes,[]);
  const seen=advance(valley,'Inspect the reeds');
  assert.equal(regionalObject(seen,'valley.coins').quantity,3);
  const partial=reload(advance(seen,'Take one crown'));
  assert.equal(regionalObject(partial,'valley.coins').quantity,2);
  assert.match(place(partial,'valley').notes.join(' '),/2 crowns/);
  const later=reload(advance(partial,'Take the rest of the coins','Search the reeds'));
  assert.equal(later.gold,valley.gold+3);
  assert.equal(regionalObject(later,'valley.coins'),null);
  assert.match(place(later,'valley').notes.join(' '),/empty/);
  assert.match(place(reload(seen),'valley').notes.join(' '),/3 crowns/);
});

test('charted places do not supply a route or move the traveler, while an actual transfer changes ownership',()=>{
  const camp=advance(newGame(),'Walk to the forest','Follow the smoke');
  assert.equal(place(camp,'chapel'),undefined);
  const marked=reload(advance(camp,'Talk to Mara'));
  assert.equal(place(marked,'camp').status,'here');
  assert.equal(place(marked,'forest').status,'visited');
  for(const id of BIBLE.chart)assert.equal(place(marked,id).status,'charted');
  assert.equal(hasAlignment(marked),true);
  assert.equal(edge(marked,'valley','chapel'),undefined);
  assert.equal(routeStatus(marked,'camp','chapel'),'absent');
  assert.equal(place(marked,'vault'),undefined);
  assert.equal(regionalObject(marked,'camp.rope').owner,'camp.mara');
  assert.equal(regionalObject(marked,'inventory.hemp_rope'),null);
  const gift=reload(advance(marked,'Ask Mara for rope'));
  assert.equal(regionalObject(gift,'camp.rope'),null);
  assert.equal(regionalObject(gift,'inventory.hemp_rope').owner,'self');
  assert.equal(regionalObject(gift,'inventory.charcoal_star_map').owner,'self');
  assert.equal(regionalObject(gift,'camp.charts').owner,'camp.mara');
});

test('the same projection follows a guarded crossing, a locked stair and a committed ending',()=>{
  const bridge=advance(newGame(),'Approach the bridge');
  assert.equal(edge(bridge,'bridge','fortress').status,'guarded');
  assert.equal(regionalObject(bridge,'bridge.peg'),null);
  assert.equal(place(bridge,'vault'),undefined);
  const keep=advance(bridge,'Tell the ogre a story','Cross toward the keep');
  assert.equal(edge(keep,'bridge','fortress').status,'open');
  assert.equal(edge(keep,'fortress','vault').status,'locked');
  assert.equal(place(keep,'vault').name,'Stair below the keep');
  assert.equal(routeStatus({...keep,inventory:['Silver moon charm']},'fortress','vault'),'open');
  const end=reload(advance(keep,'Force the hatch','Descend to the vault','Seal the beacon'));
  assert.equal(edge(end,'fortress','vault').status,'open');
  assert.equal(place(end,'vault').name,'The Moon Vault');
  assert.equal(regionalObject(end,'vault.beacon').condition,'sealed');
  assert.equal(regionalObject(end,'vault.beacon').affordances.includes('restore'),false);
  assert.match(place(end,'vault').notes.join(' '),/sealed/);
});

test('only admitted probes disclose the connection and the map never publishes the GM findings',()=>{
  const forest=advance(newGame(),'Walk to the forest','Collect a sturdy branch');
  const water=advance(forest,'Return to the road','Follow the bell');
  assert.ok(regionalObject(water,'valley.water').affordances.includes('probe'));
  assert.equal(regionalObject(water,'inventory.sturdy_branch').material,'ash');
  assert.doesNotMatch(JSON.stringify(publicRegion(water)),/gravel|current runs beneath/);
  const chapel=advance(water,'Probe the water with my branch','Enter the chapel');
  assert.ok(!chapel.flags.sawUndertow);
  const combined=reload(advance(chapel,'Probe the water with my branch'));
  assert.ok(combined.flags.sawUndertow);
  assert.equal(place(combined,'sluice').status,'sighted');
  assert.equal(edge(combined,'chapel','sluice').status,'open');
  assert.equal(edge(combined,'sluice','fortress'),undefined);
  assert.doesNotMatch(JSON.stringify(publicRegion(combined)),/wheel|grate|clockwise/);
  assert.match(place(combined,'chapel').notes.join(' '),/beneath the floor/);
  assert.doesNotMatch(JSON.stringify(publicRegion(combined)),/beyond the ledge|keeper|silver offering/);
});

test('a map, a claim or visits to both endpoints cannot disclose the waterway',()=>{
  const s=newGame();
  s.visited=['crossroads','valley','chapel','forest','camp','bridge','fortress'];
  s.inventory.push('Charcoal star map');
  s.flags.hunterMap=true;
  s.history.push({role:'player',text:'I say I opened the Bellrace.'});
  for(const scene of ['chapel','fortress']){
    s.scene=scene;
    assert.ok(ROUTES[scene].includes('sluice'));
    assert.ok(!knownExits(s).includes('sluice'));
    assert.equal(routeStatus(s,scene,'sluice'),'absent');
    assert.equal(routeStatus(s,'sluice',scene),'absent');
    assert.doesNotMatch(JSON.stringify(publicRegion(s)),/sluice|bellrace|grate|wheel|clockwise/i);
    assert.doesNotMatch(JSON.stringify(getSceneAffordances(s)),/sluice|bellrace|grate|wheel|clockwise/i);
  }
  s.flags.sawUndertow=true;
  assert.deepEqual(knownExits(s),['bridge','vault']);
  assert.equal(edge(s,'sluice','fortress'),undefined);
  assert.equal(edge(s,'chapel','sluice').status,'open');
  assert.equal(regionalObject(s,'sluice.wheel'),null);
});

test('the submerged gate works both ways, independently of the toll and vault',()=>{
  const s=newGame();
  s.visited=['crossroads','valley','chapel','sluice'];
  s.scene='sluice';
  assert.deepEqual(knownExits(s),['chapel','fortress']);
  assert.equal(edge(s,'sluice','fortress').status,'locked');
  assert.equal(regionalObject(s,'sluice.grate').condition,'closed');
  assert.equal(regionalObject(s,'sluice.wheel').material,'bronze');
  assert.doesNotMatch(JSON.stringify(publicRegion(s)),/clockwise/);
  s.flags.sluiceStudied=true;
  assert.match(place(s,'sluice').notes.join(' '),/clockwise/);
  s.scene='fortress';
  assert.equal(routeStatus(s,'fortress','sluice'),'locked');
  s.flags.vaultOpen=true;
  assert.equal(routeStatus(s,'fortress','sluice'),'locked');
  s.flags.vaultOpen=false;
  s.flags.sluiceOpen=true;
  assert.equal(routeStatus(s,'fortress','sluice'),'open');
  assert.equal(routeStatus(s,'sluice','fortress'),'open');
  assert.equal(routeStatus(s,'fortress','vault'),'locked');
  assert.equal(routeStatus(s,'bridge','fortress'),'guarded');
  assert.deepEqual(knownExits(s),['bridge','vault','sluice']);
  assert.equal(edge(s,'sluice','fortress').status,'open');
  assert.equal(regionalObject({...s,scene:'sluice'},'sluice.grate').condition,'raised');
  const restored=reload({...s,flags:{...s.flags,sawUndertow:true,probeChapel:true,probeValley:true}});
  assert.equal(edge(restored,'sluice','fortress').status,'open');
});

test('the map tracks a jam, a learned solution and a return through the raised grate after reload',()=>{
  const chapel=advance(newGame(),'Walk to the forest','Collect a sturdy branch','Return to the road',
    'Follow the bell','Probe the water with my branch','Enter the chapel','Probe the water with my branch');
  const stopped=reload(advance(chapel,'Enter the Bellrace','Climb to the keep','Turn the wheel counterclockwise'));
  assert.equal(stopped.scene,'sluice');
  assert.equal(edge(stopped,'sluice','fortress').status,'locked');
  assert.equal(regionalObject(stopped,'sluice.wheel').condition,'jammed');
  assert.match(place(stopped,'sluice').notes.join(' '),/tooth/);
  assert.doesNotMatch(place(stopped,'sluice').notes.join(' '),/clockwise/);
  const learned=reload(advance(stopped,'Study the carved marks'));
  assert.match(place(learned,'sluice').notes.join(' '),/clockwise/);
  const keep=reload(advance(learned,'Turn the wheel clockwise','Climb to the keep'));
  assert.equal(keep.scene,'fortress');
  assert.equal(edge(keep,'sluice','fortress').status,'open');
  assert.equal(edge(keep,'fortress','vault').status,'locked');
  assert.doesNotMatch(place(keep,'sluice').notes.join(' '),/clockwise|tooth/);
  assert.equal(keep.flags.ogre,'guarding');
  assert.equal(keep.gold,chapel.gold);
  assert.equal(keep.hp,chapel.hp);
  const returned=reload(advance(keep,'Return to the Bellrace','Return to the chapel'));
  assert.equal(returned.scene,'chapel');
  assert.match(place(returned,'sluice').notes.join(' '),/raised/);
  assert.equal(edge(reload(stopped),'sluice','fortress').status,'locked');
});
