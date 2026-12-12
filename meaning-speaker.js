// Bind one quotation and all its framing words to the same local exchange.
// A courtesy can identify the listener. It never supplies a question, an
// introduction or a promise missing from the player's words.
import {MAX_REQUEST,pledged} from './campaign.js';
import {localPledge} from './meaning-pledge.js';
import {conversationOpener,learnedRequest,socialOptions} from './social-options.js';
import {getSceneAffordances} from './world-affordances.js';

const normalize=text=>text.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
const closing={'“':'”','‘':'’','"':'"',"'":"'"};
function quotation(raw){
  // An apostrophe inside a word belongs to that word, even in single quotes.
  const marks=[...raw.matchAll(/["“”‘]|(?<![a-z])['’]|['’](?![a-z])/gi)];
  if(marks.length!==2||closing[marks[0][0]]!==marks[1][0])return;
  const [start,end]=marks.map(m=>m.index);
  const before=normalize(raw.slice(0,start)).replace(/[,:.!—]+$/,'').trim();
  const after=normalize(raw.slice(end+1)).replace(/^[,.!—]+ *|[.!]+$/g,'');
  const words=normalize(raw.slice(start+1,end));
  if(words)return {before,words,after};
}

const gesture='a (?:(?:little|small|polite|courteous|friendly|slight|quick|respectful) )?(?:bow|nod|wave|smile)';
function attribution(who){
  return new RegExp('^(?:to '+who+'|(?:i|we) (?:politely |quietly |warmly )?(?:'+
    '(?:ask|address|tell|greet|say to|speak to|call(?: out)? to) '+who+'(?:,? with '+gesture+')?'+
    '|(?:(?:give|offer) '+who+' '+gesture+'|(?:bow|nod|smile|wave) (?:to|at) '+who+')(?: and (?:ask|say))?))$');
}
const camp=attribution("(?:mara|her|the (?:hunter|huntress|cook|woman|lady|cartographer|mapmaker|one|person)(?: (?:who's |who is )?(?:tending|stirring|watching|minding|beside|by|at|over|near) the (?:campfire|fire|stew|kettle|pot|soup))?)");
const bridge=attribution('(?:gorren|him|the (?:ogre|big guy|(?:bridge |toll[ -]?)?(?:keeper|guard|collector)))');
const titles={camp:/^(?:mara|hunter|cook|miss|ma'am|friend)$/,bridge:/^(?:gorren|ogre|big guy|sir|keeper|guard|friend)$/};
const greeting=/^(?:hello|hi|hey|well met|greetings|excuse me|(?:good )?(?:day|evening|morning|afternoon))(?: there)?$/;
const inquiry=/^(?:(?:i'm|i am|we're|we are) )?(?:only|just) (?:asking|checking|curious)$/;
const purse='(?:my|our) (?:coin )?(?:purse|wallet|pouch)';
const reserve=new RegExp('^(?:'+purse+' (?:stays|remains)|(?:i|we) (?:keep|leave) '+purse+') (?:firmly |tightly )?(?:shut|closed|buttoned|fastened|untouched)(?: for now)?$');
const stationary=/^(?:i stay|we stay|i'm staying|we're staying) (?:here|put)(?: for now)?$/;
function frame(scene,before,after){
  const parts=[before,after].filter(Boolean).flatMap(part=>part.split(/[.!;—]+ +/));
  let addressed=false,aside=false;
  for(const part of parts){
    if(!addressed&&(scene==='camp'?camp:bridge).test(part))addressed=true;
    else if(!aside&&(stationary.test(part)||scene==='bridge'&&(reserve.test(part)||inquiry.test(part))))aside=true;
    else return;
  }
  return {addressed};
}

// A fare can be asked per traveller or for the crossing as a whole.
// No goods, offers of payment, conditions or additional actions qualify.
const traveller='(?:me|us|(?:a|one) (?:pedestrian|walker|travell?er|passenger|visitor|person)|someone on foot)';
const crossing='(?:to (?:cross(?: (?:the|this) bridge)?|(?:get|walk) (?:across|over|past you))|for (?:passage|(?:the )?crossing|getting across))';
const amount='(?:what|how much|how many (?:coins|crowns))';
const charge=new RegExp('^'+amount+' (?:would|do|will) you charge(?: '+traveller+')?(?: '+crossing+')?$');
const price=new RegExp("^(?:(?:what's|what is|how much is) (?:your|the) (?:price|toll|fee|fare|charge|going rate)|how much|how many (?:coins|crowns))(?: for "+traveller+')?(?: '+crossing+')?$');
const cost=new RegExp('^'+amount+' (?:does|would|will) (?:it|passage|the crossing) cost(?: '+traveller+')?(?: '+crossing+')?$');
const current=/ (?:here|today|now|nowadays|these days|around here)$/;
const appeal=/^((?:can|could|would|will) you (?:please )?)(?:give|offer) (me|us) (?=the lay of the land|(?:some )?(?:directions|local (?:advice|knowledge|guidance|directions))\b)/;
const thirdPerson=/\b(?:he|him|she|they|them|gorren|ogre|guard)\b|\b(?:mara|the hunter|the cook)(?:'ll| (?:will|shall))\b/;

function topic(s,{words,before,after}){
  const tag=frame(s.scene,before,after);
  if(!tag)return;
  if(!words.includes('?')){
    if(tag.addressed&&s.scene==='camp'&&conversationOpener(s,'"'+words+'"'))return 'meet_mara';
    return;
  }
  const question=/^([^?]+)\?(?: (?:thanks|thank you|much obliged)[.!]?)?$/.exec(words);
  if(!question)return;
  const parts=question[1].split(/[,!;.—]+ +/);
  const title=titles[s.scene];
  if(greeting.test(parts[0]))parts.shift();
  if(title.test(parts[0])){parts.shift();tag.addressed=true;}
  if(parts.at(-1)==='please')parts.pop();
  if(title.test(parts.at(-1))){parts.pop();tag.addressed=true;}
  const request=parts.pop();
  if(!request||!tag.addressed&&!/\b(?:you|your)\b/.test(request))return;
  if(s.scene==='bridge'){
    if(parts.length||s.flags.ogre!=='guarding'||pledged(s,'toll'))return;
    const q=request.replace(current,'');
    if(charge.test(q)||price.test(q)||cost.test(q))return 'ask_toll';
    return;
  }
  // Only a genuine self-introduction may precede the orientation question.
  // Keep the entire object for the existing geography and availability checks.
  if(parts.length>1||parts.length&&(!/^(?:i|we)\b/.test(parts[0])||!conversationOpener(s,'"'+parts[0]+'"')))return;
  if(!/^(?:could|would|will|can) you /.test(request)||/\bher\b/.test(request))return;
  const ask=request.replace(appeal,'$1tell $2 about ');
  return learnedRequest(s,ask,'meet_mara');
}

export function speechCandidates(s,raw){
  if(!s?.flags||s.flags.ending||!['camp','bridge'].includes(s.scene)||typeof raw!=='string'||
     !raw||raw.length>MAX_REQUEST||/\x60/.test(raw))return;
  const line=quotation(raw);
  if(!line)return;
  const {entities}=getSceneAffordances(s);
  const actor=s.scene==='camp'?'camp.mara':'bridge.ogre';
  if(!entities.some(e=>e.visible&&e.kind==='actor'&&e.id===actor))return;
  if(s.scene==='camp'&&!raw.includes('?')&&!thirdPerson.test(line.words)){
    // Revalidate the original declaration on replay. An attributed oath can
    // be binding even when the words inside the quotes only name the result.
    const vow=localPledge(s,raw);
    if(vow&&!vow.prefix&&raw.slice(vow.speech.start,vow.speech.end)===vow.speech.text)return [vow];
  }
  const id=topic(s,line);
  if(!id)return;
  const option=socialOptions(s,entities,raw).find(o=>o.id===id);
  if(option)return [option];
}
