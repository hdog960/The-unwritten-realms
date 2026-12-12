// Local dialogue possibilities for the PC interpreter. The labels identify
// intents, while replies and executable commands stay on the game side.
import {answerConversation} from './conversation.js';
import {objective,pledged,relationship} from './campaign.js';

const rope=/\b(?:rope|cord(?:age)?|coil|line|hemp|twine|tether|length|lashings?)\b/i;
const map=/\b(?:maps?|copy|chart|sketch|drawing|charcoal|parchment|directions|route|paper|draw|drawn|landmarks?)\b/i;
const hunter=/\b(?:mara|hunt(?:er|ress)|woman|lady|stranger|her|she|you|chat|talk|speak|conversation|introduce|introductions|company|acquaintance|meet|hello|greet|hail|hi|name)\b/i;
const tower=/\b(?:signal|starwatch|tower|watchtower|keep|fortress|reply|answer|light(?:s|ing)?|lantern|flame|fire|flare|beacon|watch(?:ing)?|gaze|wait(?:ing)?|hill|higher|uphill|flash|saw|see)\b/i;
const ogre=/\b(?:gorren|ogre|tollkeeper|guard|keeper|giant|fellow|him|you|greet|hail|hello|talk|speak|chat|hey|hi)\b/i;
const toll=/\b(?:toll|payments?|pay(?:ing)?|price|charge|cost|give|ask(?:ing)?|want(?:s)?|fee|coins?|gold|crowns?|money|purse|cash|damage|terms|dues?|debt|square|settled?|rate|past|owe(?:d)?|paid|pass(?:age)?|bridge|let|through|cross(?:ing)?|across|story|stories|tale|yarn|bargain|deal|free|instead|another way|other way|else|alternative|other means|any way|besides)\b/i;
const display=[
  ['rope','hemp_rope',rope],
  ['branch','sturdy_branch',/\b(?:stick|branch|staff|wood|limb|pole)\b/i],
  ['bowl','clay_bowl',/\b(?:bowl|dish|vessel|cup|clay|pottery|rim|etching|picture|figures?)\b/i],
  ['charm','silver_moon_charm',/\b(?:charm|amulet|relic|pendant|silver|talisman|trinket)\b/i],
  ['shard','dark_moon_shard',/\b(?:shard|splinter|fragment|sliver)\b/i],
  ['map','charcoal_star_map',/\b(?:map|copy|hook|mark|stroke|sign|seal|countersign|vouch|charcoal|paper)\b/i]
];
const query=(id,label,anchor,answer)=>({id,label,anchor,answer,kind:'query',ops:[]});
const act=(id,label,anchor,kind,command,op)=>({id,label,anchor,kind,command,ops:[op]});

// A remembered obligation can be queried even away from its witness. The
// latest supported commitment determines the subject, never a quoted claim.
function obligations(s){
  const options=[];
  for(const [goal,name,duty] of [['signal','Mara','light the signal lantern at Starwatch Tower'],['toll','Gorren','pay the bridge toll of three crowns']]){
    const note=s.memory.commitments.findLast(entry=>objective(entry)===goal);
    if(!note||!pledged(s,goal,note.status))continue;
    const status={open:'Your promise still stands.',fulfilled:'You kept your word.',
      waived:'You were released from that promise.',broken:'That promise was broken.'}[note.status];
    if(status)options.push(query('recall_'+goal,'Recall promise to '+name+' and current status',
      /\b(?:promise[ds]?|pledge[ds]?|word|swore|oath|vow(?:ed)?|commit(?:ted|ments?)?|undertaking|owe|agreed|kept|keep|obligation|fulfilled|broken)\b/i,
      'You promised '+name+' to '+duty+'. '+status));
  }
  return options;
}

function camp(s,carried){
  const f=s.flags,options=[];
  if(!f.hunterMap&&!carried('charcoal_star_map')){
    options.push(act('request_map','Ask Mara to give me a map to carry',map,'request','Ask Mara for a map','talk camp.mara'));
    options.push(act('meet_mara','Meet Mara in conversation, accepting her introduction',hunter,'talk','Introduce myself to Mara','talk camp.mara'));
  }else{
    options.push(query('map_status','Ask for another copy of Mara’s map',map,
      'Mara shakes her head. “I already gave you a copy. Keep it out of the rain.”'));
  }
  // Having a coil, being willing to give it up, and actually giving it
  // to the player are distinct. A supply question never dispatches a gift.
  const hasRope=carried('hemp_rope')||f.ropeGiven;
  const ropeLimit=hasRope?'“You’ve already had my only coil,” Mara says.':
    relationship(s,'mara')==='distrustful'?'“I trusted you once,” Mara says. “The rope stays here.”':
    !f.hunterMap?'Mara rests a hand on the coil of hemp. “We’ve hardly met. Sit and talk with me first.”':null;
  options.push(ropeLimit?query('rope_limit','Ask Mara to lend me a length of rope',rope,ropeLimit):
    act('request_rope','Ask to borrow or receive rope from Mara',rope,'request','Ask Mara for rope','request camp.mara'));
  options.push(query('ask_rope','Ask if Mara has rope, without requesting it',rope,
    hasRope?ropeLimit:'“One coil of hemp rope,” Mara says, patting her pack.'));
  options.push(query('ask_map','Ask what Mara’s map shows, no copy requested',map,
    'Mara points to three charcoal marks. “The keep, the chapel and Starwatch Tower.”'));
  options.push(query('greet_mara','Brief greeting or ask who the hunter is',hunter,
    'The hunter raises a hand in greeting. “Mara. Come warm yourself by the fire.”'));
  for(const [id,label,anchor,prompt] of [
    ['ask_watch','Ask Mara why she watches or what signal she saw',tower,'Mara, why do you care about the tower?'],
    ['ask_starwatch','Ask Mara which way leads to the tower',tower,'Mara, which way to Starwatch?'],
    ['ask_bells','Ask Mara about the bell and the keep',/\b(?:bells?|ringing|tolling|chimes?|glow|lights?|windows?|keep|fortress)\b/i,'Mara, tell me about the bell.']
  ]){
    const reply=answerConversation(s,prompt);
    if(reply)options.push(query(id,label,anchor,reply.outcome));
  }
  return options;
}

function bridge(s){
  const price=answerConversation(s,'Gorren, did I pay the toll?')?.outcome;
  const options=[
    query('greet_gorren','Address or greet the keeper of the bridge',ogre,
      s.flags.ogre==='guarding'?'Gorren turns to face you. “THREE CROWNS OR A GOOD STORY.”':'Gorren looks over his shoulder. “I HEAR YOU.”')
  ];
  if(price)options.push(query('ask_toll','Ask Gorren for fee, alternatives, payment or balance',toll,
    s.flags.ogre==='guarding'?price+' The full toll is due at once.':price));
  if(s.flags.ogre==='guarding'){
    options.push(query('ask_story','Ask if a story would buy passage or what kind',/\b(?:story|stories|tale|yarn|entertain|laugh|listen|instead|without paying)\b/i,
      '“A GOOD STORY,” Gorren says. “MAKE ME FORGET I’M STANDING HERE AND YOU CAN KEEP YOUR THREE CROWNS.”'));
    options.push(query('ask_duty','Ask why Gorren guards the bridge or charges a toll',toll,
      '“I KEEP THIS CROSSING IN ORDER,” Gorren says. “THREE CROWNS FOR THE ROAD. OR A STORY FOR ME.”'));
  }
  return options;
}

export function socialOptions(s,entities){
  const options=obligations(s);
  const atCamp=s.scene==='camp',actor=atCamp?'camp.mara':'bridge.ogre';
  if(!atCamp&&(s.scene!=='bridge'||['dead','fled'].includes(s.flags.ogre)))return options;
  if(!entities.some(e=>e.visible&&e.kind==='actor'&&e.id===actor))return options;
  const carried=item=>entities.some(e=>e.visible&&e.owner==='self'&&e.id==='inventory.'+item&&s.inventory.includes(e.label));
  const name=atCamp?'Mara':'Gorren';
  options.push(...(atCamp?camp(s,carried):bridge(s)));
  for(const [noun,item,anchor] of display){
    if(!carried(item))continue;
    // The marked copy at the bridge can settle a toll. Leave that special
    // transaction to the existing explicit showing path.
    if(noun==='map'&&(!s.flags.hunterMap||!atCamp&&s.flags.maraVouched))continue;
    options.push({...act('show_'+noun,'Show my '+noun+' to '+name+' and keep it',anchor,'show',
      'Show '+name+' my '+noun,'show '+actor),item:'inventory.'+item});
  }
  return options;
}
