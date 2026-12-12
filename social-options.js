// Local dialogue possibilities for the PC interpreter. The labels identify
// intents, while replies and executable commands stay on the game side.
import {answerConversation} from './conversation.js';
import {objective,pledged,relationship} from './campaign.js';
import {BIBLE} from './world-bible.js';

const rope=/\b(?:rope|cord(?:age)?|coil|line|hemp|twine|tether|length|lashings?)\b/i;
const map=/\b(?:maps?|copy|chart|sketch|drawing|charcoal|parchment|directions|route|paper|draw|drawn|landmarks?)\b/i;
const hunter=/\b(?:mara|hunt(?:er|ress)|woman|lady|stranger|her|she|you|chat|talk|speak|conversation|introduce|introductions|company|acquaintance|meet|hello|greet|hail|hi|name)\b/i;
const tower=/\b(?:signal|starwatch|tower|watchtower|keep|fortress|reply|answer|light(?:s|ing)?|lantern|flame|fire|flare|beacon|watch(?:ing)?|gaze|wait(?:ing)?|hill|higher|uphill|flash|saw|see)\b/i;
const ogre=/\b(?:gorren|ogre|tollkeeper|guard|keeper|giant|fellow|him|you|greet|hail|hello|talk|speak|chat|hey|hi)\b/i;
const toll=new RegExp('\\b(?:'+[
  /toll|payments?|pay(?:ing)?|price|charges?|costs?|give|ask(?:ing)?|wants?|fees?|fare|damage|terms|rate/,
  /coins?|gold|crowns?|money|purse|cash|balance|funds|afford|spend(?:able|ing)?|how much|have left|leave me with/,
  /enough|suffice|accept|take less|partial|install?ments?|discount|dues?|debt|square|settled?|owed?|paid/,
  /past|pass(?:age)?|bridge|let|through|cross(?:ing)?|across|story|stories|tale|yarn|bargain|deal|free|waive[ds]?/,
  /instead|another way|other ways?|else|alternatives?|other means|any way|besides|other options|Mara['’]s mark/
].map(re=>re.source).join('|')+')\\b','i');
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

const money=n=>n+' '+(n===1?'crown':'crowns');

function tollAnswer(s,carried,raw){
  const status=answerConversation(s,'Gorren, did I pay the toll?')?.outcome;
  if(!status)return null;
  const balance=' You have '+money(s.gold)+' to spend.';
  const f=s.flags;
  if(f.ogre!=='guarding')return status+balance;

  // Only the purse can cover the toll. A promise, offer or coin still
  // in the bowl gives no credit toward it.
  const left=s.gold-BIBLE.rules.toll;
  const preview=left<0?' You’re '+money(-left)+' short.':
    ' Paying in full would leave you with '+money(left)+'.';
  let terms=' The full toll is due at once. One or two crowns won’t buy passage.';
  if(f.maraVouched&&carried('charcoal_star_map'))terms+=' You could also show Gorren Mara’s mark on your map.';
  if(f.ogreWarned&&f.bridgePeg==='repaired')terms+=' You could ask Gorren to waive the toll for your repair.';
  const uses=paymentCount(raw);
  if(!uses)return status+terms+balance+preview;
  const total=uses*BIBLE.rules.toll,after=s.gold-total;
  const estimate=after>=0?'Yes. You would have '+money(after)+' left.':'No. You would be '+money(-after)+' short.';
  return estimate+' At '+money(BIBLE.rules.toll)+' each, '+uses+' payments would cost '+money(total)+'.'+balance+
    ' Gorren needs just one full toll or a good story to let you through.';
}

function paymentCount(raw){
  if(!raw||!/\b(?:afford|enough|cost|pay|toll|price|crossing|fee|trip|cover)\b/i.test(raw))return null;
  const m=/\b(?:(twice|thrice|double|triple)|(two|three|four|five|six|[2-9]) (?:times|crossings?|fees?|payments?|trips?|tolls?))\b/i.exec(raw);
  const key=(m?.[1]||m?.[2])?.toLowerCase();
  return key?({twice:2,double:2,two:2,thrice:3,triple:3,three:3,four:4,five:5,six:6}[key]||Number(key)):null;
}

function bridge(s,carried,raw){
  const price=tollAnswer(s,carried,raw);
  const options=[
    query('greet_gorren','Address or greet the keeper of the bridge',ogre,
      s.flags.ogre==='guarding'?'Gorren turns to face you. “THREE CROWNS OR A GOOD STORY.”':'Gorren looks over his shoulder. “I HEAR YOU.”')
  ];
  if(price)options.push(query('ask_toll','Ask Gorren about toll, alternatives, payment or balance',toll,price));
  if(s.flags.ogre==='guarding'){
    options.push(query('ask_story','Ask if a story would buy passage or what kind',/\b(?:story|stories|tale|yarn|joke|riddle|song|entertain|laugh|listen)\b/i,
      '“A GOOD STORY,” Gorren says. “MAKE ME FORGET I’M STANDING HERE AND '+
        (s.gold>=BIBLE.rules.toll?'YOU CAN KEEP YOUR THREE CROWNS.”':'YOU CAN CROSS FOR FREE.”')));
    options.push(query('ask_duty','Ask why Gorren guards the bridge or charges a toll',/\b(?:why|reason|duty|job|guard(?:s|ing)?)\b/i,
      '“I KEEP THIS CROSSING IN ORDER,” Gorren says. “THREE CROWNS FOR THE ROAD. OR A STORY FOR ME.”'));
  }
  return options;
}

export function socialOptions(s,entities,raw=''){
  const options=obligations(s);
  const atCamp=s.scene==='camp',actor=atCamp?'camp.mara':'bridge.ogre';
  if(!atCamp&&(s.scene!=='bridge'||['dead','fled'].includes(s.flags.ogre)))return options;
  if(!entities.some(e=>e.visible&&e.kind==='actor'&&e.id===actor))return options;
  const carried=item=>entities.some(e=>e.visible&&e.owner==='self'&&e.id==='inventory.'+item&&s.inventory.includes(e.label));
  const name=atCamp?'Mara':'Gorren';
  options.push(...(atCamp?camp(s,carried):bridge(s,carried,raw)));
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
