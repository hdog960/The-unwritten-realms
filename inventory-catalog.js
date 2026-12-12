// Authored facts about carried objects. Possession comes from the save, never
// from a discovery flag or a generated description. Unknown legacy labels keep
// their identity without acquiring invented contents, uses, or statistics.
const definitions = {
  'Rusty sword': {
    id:'rusty_sword', aliases:['sword','blade','rusty blade'], readyWeapon:true,
    description:'Rust marks the blade. It serves as your carried cutting and striking tool.'
  },
  'Hemp rope': {
    id:'hemp_rope',aliases:['rope','control rope','hemp line'],
    description:'A coil of braided hemp from Mara’s camp. It can control the hoist brake.'
  },
  'Travel cloak': {
    id:'travel_cloak', aliases:['cloak','travel cloak'],
    description:'A travel-worn cloak of sturdy cloth.'
  },
  'Dried rations': {
    id:'dried_rations', aliases:['rations','ration','food'],
    description:'A dry trail meal. Eating it uses the carried rations and restores up to five health.'
  },
  'Sturdy branch': {
    id:'sturdy_branch', aliases:['branch','stick','wood'],
    description:'A straight ash branch, suitable for carving with a cutting tool.'
  },
  'Ash-wood spear': {
    id:'ash_wood_spear', aliases:['spear'], readyWeapon:true,
    description:'An ash branch sharpened into a spear.'
  },
  'Cracked clay bowl': {
    id:'clay_bowl', aliases:['bowl','clay bowl','cracked bowl','container'],
    description:'Dried silt clings to the foot of the bowl.'
  },
  'Silver moon charm': {
    id:'silver_moon_charm', aliases:['charm','silver charm','relic','amulet'],
    description:'A silver moon charm, cold to the touch.'
  },
  'Charcoal star map': {
    id:'charcoal_star_map', aliases:['map','star map','charcoal map'],
    description:'A carried charcoal map showing the Ashen Keep, the Sunken Chapel and the Starwatch Tower.',
    reading:'You spread out your charcoal map. It marks the Ashen Keep beyond the broken bridge, the Sunken Chapel in the misty valley, and the Starwatch Tower above the Thornwood. These landmarks help you choose where to explore.'
  },
  'Dark moon shard': {
    id:'dark_moon_shard', aliases:['shard','moon shard'],
    description:'A dark fragment from the moon beacon’s heart.'
  }
};

for(const definition of Object.values(definitions)) {
  Object.freeze(definition.aliases);
  Object.freeze(definition);
}
Object.freeze(definitions);

export function inventoryDefinition(name) {
  return Object.hasOwn(definitions,name) ? definitions[name] : null;
}
