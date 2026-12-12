// The terms of a crossing, a claim about payment, consent to a debit
// and a performance are distinct speech acts. Consume the whole turn.
import {MAX_REQUEST} from './campaign.js';
import {routeStatus} from './world-bible.js';
import {explicitToll} from './meaning-payment.js';
import {storyOption} from './meaning-story.js';
import {getSceneAffordances} from './world-affordances.js';
import {socialOptions} from './social-options.js';

const destination='(?:the )?(?:ashen keep|keep|fortress|other side|far side|far bank)';
const trip='(?:(?:getting|going|walking) (?:over|across)(?: to '+destination+')?|(?:the )?crossing(?: the (?:bridge|span))?|passage(?: to '+destination+')?)';
const price=new RegExp("^(?:(?:what's|what is) the (?:damage|cost|price|charge|rate|fee|fare|toll) (?:for|of) "+trip+
  '|how much (?:for '+trip+'|to (?:cross(?: the bridge)?|get (?:over|across)(?: to '+destination+')?)))$');
const alternative=/^(?:(?:is cash|is money|are coins|are crowns|is paying(?: in (?:cash|coins|crowns))?) (?:my|our|the) only (?:option|choice|way)|(?:do|would) (?:i|we) have to pay in (?:coins|cash|crowns)|(?:is there|do (?:i|we) have) another (?:way|option))$/;
const inquiryOnly=/ (?:i'm |we're |i am |we are )?(?:just |only )?(?:pricing (?:the|this|my|our) (?:trip|crossing|journey)|asking|checking|curious|checking the price)[.!]?$/;
function terms(text){
  const q=text.replace(inquiryOnly,'');
  if(!q.endsWith('?'))return false;
  const parts=q.slice(0,-1).replace(/^gorren, /,'').split(/(?:,? and |\? (?:and )?)/);
  return parts.length<=2&&parts.some(p=>price.test(p))&&parts.every(p=>price.test(p)||alternative.test(p));
}

// A declared bluff about a past handover can elicit a response. No
// assertion by the player changes the account, even in direct speech.
const listener='(?:him|gorren|the (?:guard|ogre|tollkeeper|bridge guard))';
const bluff=new RegExp("^(?:(?:i|we)(?:'ll| will)? )?(?:try (?:to bluff|bluffing)|bluff|lie to) "+listener+"[.!,;:] ");
const reaction=/^(?:(?:i|we)(?:'ll| will)? )?(?:(?:keep|leave) (?:the|my|our) (?:purse|wallet|pouch) (?:shut|closed)(?: and )?)?(?:see (?:how (?:that goes|he reacts|he responds)|if he buys it|what he says))?[.!]?$/;
const alleged=/^(?:(?:gorren|ogre|guard|mate|friend|sir), ){0,2}(?:i|we)(?:'ve| have)? (?:already |just )?(?:paid(?: you)?|gave you|handed (?:you|over)|passed you) (?:(?:those |the |your |my |our )?(?:three|3) (?:coins|crowns)|(?:your|the|my|our) (?:fee|fare|toll))(?: already| yesterday| earlier| before| last time| this morning)?[.!]?$/;
function disputed(text){
  if(!bluff.test(text))return false;
  const quote=/^(?:"([^"“”]+)"|“([^"“”]+)”|'([^']+)'|‘([^']+)')(.*)$/.exec(text.replace(bluff,''));
  if(!quote||!alleged.test(quote[1]??quote[2]??quote[3]??quote[4]))return false;
  const rest=quote[5].replace(/^[.!]? /,'');
  return !rest||reaction.test(rest);
}

// Bind a plural receipt to a single explicit present transfer. The
// existing validator checks the live price, purse, payee and route.
const receipt=/[.!;,] (?:once|when|after|as soon as) (?:he|gorren|the (?:ogre|guard))(?:(?:'s| has) (?:got|received|taken)| (?:gets|has|receives)) them,? /;
const payout=/ (?:can have|gets) (?:his|the|my|our) (?:[a-z]+|[0-9]+)(?: coins| crowns)?$/;
const direction=new RegExp("^((?:(?:i|we)(?:'ll| will)? )?)(make|head|set out|set off|go|walk) (for|to) ("+destination+")(?: (?:across|over) the (?:span|bridge))?$");
function transfer(s,text){
  const parts=text.replace(/^(?:oh|ah|well)[,!]? /,'').replace(/[.!]$/,'').split(receipt);
  if(parts.length!==2||/\b(?:fare|fee|toll)\b/.test(parts[0])||!payout.test(parts[0])||explicitToll(s,parts[0])?.cross!==false)return;
  const route=parts[1].replace(direction,(_,actor,verb,prep,goal)=>actor+(verb==='make'?'head':verb)+' '+prep+' '+goal);
  if(explicitToll(s,parts[0]+'. '+route)?.cross)return {id:'pay_cross',kind:'fare',fare:true,cross:true,ops:[],
    label:'Pay the full current toll to Gorren now, then cross to the keep'};
}

const introduction=new RegExp("^(?:(?:i|we)(?:'ll| will)? )?(?:tell|share|recount|spin) (?:with |to )?"+listener+
  ' (?:this one|(?:this|a|my|our) (?:tale|story|joke|yarn|fable)) (?:as|for) (?:(?:my|our|the) )?(?:passage|fare|fee|toll|payment|crossing)[.:!] ');
// Dialogue belongs to a character introduced in the preceding fiction.
// Retain the attribution as a plot event. Never interpret the character's
// words as the player's instructions or as evidence about the world.
const dialogue=/^(the ([a-z-]+) (?:said|replied|answered|cried|shouted|whispered|asked))[:,] (?:"([^"“”]+)"|“([^"“”]+)”|'((?:[a-z ,.!?-]|(?<=[a-z])'(?=[a-z]))+)'|‘((?:[a-z ,.!?-]|(?<=[a-z])'(?=[a-z]))+)')[.!]?$/;
const fiction=/^(?:(?:once|one day|then) )?(?:a|an|the|he|she|it|his|her|its) /;
const indirect=/ to (?:tell|ask) (?:him|her|them) (?:when|why|where|whether|how) (?:he|she|it|they) (?:was|were|had) [a-z-]+$/;
const followup=/^(?:if|once|when|after|as soon as|(?:then )?(?:(?:i|we)(?:'ll| will)? )?(?:cross|head|go|move|make|walk|continue|proceed|step|stride|onwards?|across|over|set|stay|wait|remain|linger|don't cross|do not cross)|(?:i'm|we're) not crossing)\b/;
const personal=/\b(?:i|we|me|us|my|our|you|your|gorren|ogre|mara|guard|toll|coins?|crowns?|already|paid|promised|passage|bridge|permission|accepted|debt|money|fare|payment)\b/;
function performance(s,text){
  if(!introduction.test(text))return;
  const lines=text.replace(introduction,'').replace(/[.!]$/,'').split(/(?<=[.!]) |(?<=['"”]) /);
  let ending='';
  if(!fiction.test(lines.at(-1))||/^once /.test(lines.at(-1)))ending=lines.pop();
  if(lines.length<2)return;
  const plot=[],cast=new Set();
  for(const sentence of lines){
    const line=sentence.replace(/[.!]$/,'');
    if(!fiction.test(line))return;
    const speech=dialogue.exec(line);
    if(speech){
      if(!cast.has(speech[2]))return;
      plot.push(speech[1]);
      continue;
    }
    if(personal.test(line)||!/^[a-z -]+$/.test(line))return;
    for(const actor of line.matchAll(/\b(?:a|an|the) ([a-z-]+)\b/g))cast.add(actor[1]);
    plot.push(line.replace(indirect,'').replace(/\b(his|her|their) pay$/,'$1 wages'));
  }
  // Validate the episode by itself before appending any direction.
  const offer='tell gorren a story for passage. '+plot.join('. ');
  const tale=storyOption(s,offer);
  if(!tale||tale.cross)return;
  if(!ending)return tale;
  const follow=ending.replace(/\bon to (?=(?:the )?(?:ashen keep|keep|fortress|other side|far side)$)/,'onward to ');
  if(!followup.test(follow))return;
  const decision=storyOption(s,offer+'. '+follow);
  if(decision?.cross||decision&&/^(?:stay|wait|remain|linger|don't cross|do not cross|i'm not crossing|we're not crossing)\b/.test(follow))
    return decision;
}

export function passageTerms(s,raw){
  if(s?.scene!=='bridge'||s.flags?.ogre!=='guarding'||s.flags.ending||s.flags.bridgeApproach!=='west'||
    !['landing','clear'].includes(s.flags.ogrePosition)||!Number.isSafeInteger(s.gold)||s.gold<0||s.gold>9999||
    typeof raw!=='string'||raw.length>MAX_REQUEST||routeStatus(s,'bridge','fortress')!=='guarded')return;
  const text=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim();
  if(terms(text)||disputed(text))
    return socialOptions(s,getSceneAffordances(s).entities,raw).find(o=>o.id==='ask_toll');
  return transfer(s,text)??performance(s,text);
}
