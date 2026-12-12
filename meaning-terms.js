import {remaining} from './region-rules.js';
// The terms of a crossing, a claim about payment, consent to a debit
// and a performance are distinct speech acts. Consume the whole turn.
import {MAX_REQUEST} from './campaign.js';
import {routeStatus} from './world-bible.js';
import {explicitToll,learnedPassage} from './meaning-payment.js';
import {knownAnswers} from './meaning-facts.js';
import {answerConversation} from './conversation.js';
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

const listener='(?:him|gorren|the (?:guard|ogre|tollkeeper|bridge guard|big (?:guy|fellow|fella|ogre)))';
const speaker="(?:(?:i|we)(?:'ll| will)? )?";

// A prospective conversation or payment can date a balance check.
// Validate the remaining question separately from each counting limit.
const guard='(?:'+listener+'|(?:this|that|the) (?:chap|fellow|guy|guard|ogre))';
const encounter='before (?:(?:i|we) (?:deal with|talk to|pay|settle with)|dealing with|talking to|paying|settling with) '+
  '(?:'+guard+'|the (?:toll|fare|fee))';
const deadline=new RegExp('^'+encounter+',? |,? '+encounter+'$');
const purseOnly=/^(?:(?:reckon|count|tally|check|include)(?: up)? )?(?:just |only )?(?:the|my|our) (?:purse|pouch|wallet|pockets?)(?: only| alone)?$/;
const omitVessel=/^(?:(?:leave|keep) (.+) (?:alone|untouched|out of (?:it|the count))|(?:exclude|omit|ignore|leave out|not counting) (.+))$/;
const vessel=/^(?:the|my|our|that|this) (?:cracked |clay |cracked clay )?(?:bowl|pottery|crockery|dish|vessel|crock)$/;
function spendingMoney(s,text){
  const parts=text.split('?');
  if(parts.length!==2)return;
  const question=parts[0].replace(deadline,'');
  const limits=parts[1]?parts[1].trim().replace(/[.!]$/,'').split(/[,;.!] (?:and )?| and /):[];
  if((!limits.length&&question===parts[0])||limits.length>2)return;
  for(const part of limits){
    if(purseOnly.test(part))continue;
    const excluded=omitVessel.exec(part);
    if(!excluded||!vessel.test(excluded[1]??excluded[2])||!s.flags.bowlTaken||!s.inventory?.includes('Cracked clay bowl'))return;
  }
  const facts=knownAnswers(s,question);
  if(facts.length===1&&facts[0].id==='fact_purse'&&facts[0].balanceOnly)return facts[0];
}

// Declining a performance says nothing about payment. Require a separate
// present debit and a local pause, then let the usual toll validator
// check the payer, source, recipient, amount and destination together.
const performanceVerb='(?:tell|spin|share|recount)(?: '+listener+')? (?:a|another|my|our) (?:story|tale|yarn|joke|fable)';
const refusal="(?:(?:i'm|i am|we're|we are) )?too (?:tired|weary|exhausted|busy) to |(?:i|we) (?:won't|will not|refuse to|don't want to) ";
const declinesStory=new RegExp('^(?:(?:'+refusal+')'+performanceVerb+'|no (?:story|stories|tale|yarn|joke))(?: today| this time| for now)?$');
const walletPayment=/\bpay up (?=(?:out of|from) (?:only )?(?:my|our) )/;
const localPause=/\b(?:stay|wait|remain|pause|linger)\b/;
// A protected source must still exist and remain separate. Removing
// this restriction cannot by itself create a transfer or select a payee.
function separateSource(s,text){
  if(!s.flags.bowlTaken||!s.inventory?.includes('Cracked clay bowl'))return;
  const clauses=text.replace(/[.!]$/,'').split(/[,;.!] (?:and |then |but )?| (?:and|then|but) /);
  if(clauses.length!==3)return;
  const omit=/^(?:leave|keep) (?:the |my |our )?(?:cash|change|coins|crowns|money)(?: (?:still |rattling |jingling )?(?:in|inside) (?:the|my|our) (?:dish|bowl|vessel)) (?:untouched|alone|where (?:it is|they are))$/;
  const wait=/^(?:hold off on|defer|postpone|delay|put off) (?:the |our |my )?(?:crossing|trip|journey|crossing the bridge)(?: for now)?$/;
  const debit=clauses.filter(p=>!omit.test(p)&&!wait.test(p));
  const protectedFunds=clauses.find(p=>omit.test(p));
  if(!protectedFunds||!remaining(s.flags)||remaining(s.flags)===1&&/\b(?:coins|crowns)\b/.test(protectedFunds)||
    !clauses.some(p=>wait.test(p))||debit.length!==1||
     !/\b(?:my|our) (?:purse|wallet|(?:loose|spendable) (?:coins|crowns|change|money|cash))\b/.test(debit[0]))return;
  if(explicitToll(s,debit[0]+'. Stay here.')?.cross!==false)return;
  return {id:'pay_here',kind:'fare',fare:true,cross:false,ops:[],
    label:'Pay the entire toll out of loose funds. Keep the bowl intact and stay here.'};
}

// Resolve a stated price by reference to the agreement, never by parsing
// an amount out of arbitrary prose. Counting in one's own palm is not a
// transfer. Reuse the ordinary recipient and balance checks.
const handPayment=/^(?:please )?(?:(?:i|we)(?:'ll| will)? )?(?:count|tip|drop|place|put|press) (?:out )?(?:the |his )(?:(?:full|agreed) )?(?:toll|fare|fee|(?:price|cost) of (?:passage|crossing)) (?:into|onto) (his|gorren's|the (?:guard|ogre|tollkeeper)'s) (?:open |outstretched |waiting )?(?:palm|hands?)(?: for (?:me|us))?$/;
const fareInCoins=/^(?:please )?(?:(?:i|we)(?:'ll| will)? )?(?:count|tip|drop|place|put|press) (?:out )?(?:the )?(?:three|3) (?:old )?(?:coins|crowns) (?:into|onto) (his|gorren's|the (?:guard|ogre|tollkeeper)'s) (?:open |outstretched |waiting )?(?:palm|hands?) (?:for|as) (?:the |my |our )?(?:fare|toll|fee|crossing|passage)$/;
const linger=/^(?:(?:i|we)(?:'ll| will)|(?:i'm|i am|we're|we are) going to) (?:linger|stay|remain|wait|hang around) (?:here|(?:at|on) (?:this|the same|the near) (?:end|bank|side))(?: (?:a (?:little|bit)(?: longer)?|for (?:a|another) (?:minute|moment|while)))?$/;
const stays=/^(?:i|we) (?:want|need|would like) (?:a|another|one more) (?:moment|minute|second) (?:here|on this (?:bank|side)|where (?:i am|we are))(?: afterwards?| first)?$/;
function payAndStay(s,text){
  const local=text.replace(/\b(?:i'm|i am|we're|we are) (?:staying|waiting|remaining) (here|on this (?:bank|side)) for (?:a|one|another) (?:moment|minute|second)(?:,? though)?[.!]?$/,'stay $1');
  const parts=local.replace(/[.!]$/,'').split(/[,;.!] (?:so |and |then |but )?| (?:and then|and|then|but) /);
  const declined=parts.length===3&&declinesStory.test(parts[0]);
  if(declined)parts.shift();
  if(parts.length!==2)return;
  const hand=handPayment.exec(parts[0])||fareInCoins.exec(parts[0]);
  const debit=hand?'hand the toll to '+(hand[1]==='his'?'him':hand[1].slice(0,-2)):parts[0].replace(walletPayment,'pay the toll ');
  const pause=stays.test(parts[1])||linger.test(parts[1])?'stay here':parts[1].replace(/\bstay put (?=here\b|on |at )/,'stay ');
  if(!localPause.test(pause))return;
  if(!declined&&local===text&&debit===parts[0]&&pause===parts[1])return;
  if(explicitToll(s,debit+'. '+pause)?.cross!==false)return;
  return {id:'pay_here',kind:'fare',fare:true,cross:false,ops:[],intoHand:!!hand,
    label:'Pay the full current toll to Gorren now and stay on this side'};
}

// A declared bluff about a past handover can elicit a response. No
// assertion by the player changes the account, even in direct speech.
const gesture='(?:(?:pat|tap) (?:my|our) (?:pockets?|purse|pouch|wallet) and )?';
const bluff=new RegExp('^'+speaker+gesture+'(?:try (?:to bluff|bluffing)|bluff|lie to) '+listener+'[.!,;:] ');
const tell=new RegExp('^'+speaker+gesture+'(?:tell|say to) '+listener+'[,:]? ');
const admission=/^(?:(?:(?:a )?bit of |just |only )?a bluff|(?:i'm|i am|we're|we are) (?:just |only )?bluffing|(?:i|we) (?:bluff|lie))(?:[.!] |[.!]?$)/;
const pockets=/^(?:(?:my|our) hands (?:stay|remain)|(?:i|we) (?:keep|leave) (?:my|our) hands) in (?:my|our) pockets[.!]?$/;
const reaction=/^(?:(?:i|we)(?:'ll| will)? )?(?:(?:keep|leave) (?:the|my|our) (?:purse|wallet|pouch) (?:shut|closed)(?: and )?)?(?:see (?:how (?:that goes|he reacts|he responds)|if he buys it|what he says))?[.!]?$/;
const alleged=/^(?:(?:gorren|ogre|guard|mate|friend|sir), ){0,2}(?:i|we)(?:'ve| have)? (?:already |just )?(?:paid(?: you)?|gave you|handed (?:you|over)|passed you) (?:(?:those |the |your |my |our )?(?:three|3) (?:coins|crowns)|(?:your|the|my|our) (?:fee|fare|toll))(?: already| yesterday| earlier| before| last time| this morning)?[.!]?$/;
const assurance=/^(?:(?:gorren|sir|friend), )?(?:the|your|my|our) (?:(?:three|3) (?:coins|crowns) are|(?:fee|fare|toll) is) (?:as good as |already )?(?:settled|paid|covered)[.!]?$/;
const afterQuote=new RegExp('^(?:i|we) (?:tell|say to) '+listener+
  ",? (?:though|although|even though|but) (?:of course )?(?:i|we) (?:haven't|have not|didn't|did not)[.!] "+
  "(?:that's|that is|it's|it is) (?:just )?a bluff[.,;!] (?:i'm|we're|i am|we are) keeping (?:my|our) (?:purse|wallet|pouch) (?:closed|shut)[.!]?$");
// A restriction on money can follow any fully parsed noncash speech act.
// Keep the original text for the ledger. It cannot authorize a payment.
const retainMoney=/^(?:(?:(?:i|we)(?:'ll| will)? |i'm |we're )?(?:keep|keeping|leave|leaving) (?:my|our|the) (?:purse|wallet|pouch|money belt) (?:shut|closed|untouched)|(?:every (?:penny|coin|crown)|(?:all )?(?:my|our|the) (?:coins|crowns|money|cash)) (?:stays?|remains?) (?:(?:right )?here )?in (?:my|our) (?:pockets?|purse|wallet|pouch))$/;
function withoutFunds(text){
  const match=/[.!;] ([^.!;]+)[.!]?$/.exec(text);
  return match&&retainMoney.test(match[1])?text.slice(0,match.index):text;
}
const disclaimer=/^(?:pure |just |only |a |just a |only a )?bluff[.!]?$/;
const claimAddress=/^(?:(?:check|consult|look at) (?:your|the) (?:records|books|ledger|receipts), )?(?:(?:big (?:guy|fella|fellow)|keeper|guard|ogre|gorren|tollkeeper|sir|mate), )?/;
function disputed(text){
  const quoted=/^(?:"([^"]+)"|“([^”]+)”) (.+)$/.exec(text);
  if(quoted&&disclaimer.test(quoted[3])){
    const claim=(quoted[1]||quoted[2]).replace(claimAddress,'')
      .replace(/^(?:my|our|the|your) (?:fare|toll|fee|debt)'s /,p=>p.slice(0,-3)+' is ');
    return assurance.test(claim)||alleged.test(claim);
  }
  if(quoted&&afterQuote.test(quoted[3]))return /^(?:(?:i|we)(?:'ve| have)? (?:already )?paid (?:you|him|gorren)(?: already| before| earlier)?)[.!]?$/.test(quoted[1]||quoted[2]);
  const declared=bluff.test(text);
  if(!declared&&!tell.test(text))return false;
  const quote=/^(?:"([^"“”]+)"|“([^"“”]+)”|['‘]((?:[^']|'(?=ve\b))+)')(.*)$/.exec(text.replace(declared?bluff:tell,''));
  if(!quote)return false;
  const claim=quote[1]??quote[2]??quote[3];
  if(!alleged.test(claim)&&!assurance.test(claim))return false;
  const rest=quote[4].replace(/^[.!]? /,'');
  if(!declared&&!admission.test(rest))return false;
  const ending=rest.replace(admission,'');
  return !ending||reaction.test(ending)||pockets.test(ending);
}

// Bind a plural receipt to a single explicit present transfer. The
// existing validator checks the live price, purse, payee and route.
const receipt=/[.!;,] (?:once|when|after|as soon as) (?:he|gorren|the (?:ogre|guard))(?:(?:'s| has) (?:got|received|taken)| (?:gets|has|receives)) them,? /;
const payout=/ (?:can have|gets) (?:his|the|my|our) (?:[a-z]+|[0-9]+)(?: coins| crowns)?$/;
const direction=new RegExp("^((?:(?:i|we)(?:'ll| will)? )?)(make|head|set out|set off|go|walk) (for|to) ("+destination+")(?: (?:across|over) the (?:span|bridge))?$");
// Counting into a hand delivers the agreed sum. Counting in a hand
// merely checks it. Preserve the agreement, source and onward clause
// for the ordinary fare validator, including a named recipient.
const counted=/([.!;] (?:i|we) )count (it|them)(?: out)? (?:into|onto) (his|gorren's|the (?:guard|ogre|tollkeeper)'s) (?:open |outstretched |waiting )?(?:palm|hands?)\b/;
function transfer(s,text){
  const delivery=text.replace(counted,(_,lead,object,owner)=>lead+'hand '+object+' to '+(owner==='his'?'him':owner.slice(0,-2)));
  if(delivery!==text){
    if(!learnedPassage(s,delivery,'pay_cross'))return;
  }else{
    const parts=text.replace(/^(?:oh|ah|well)[,!]? /,'').replace(/[.!]$/,'').split(receipt);
    if(parts.length!==2||/\b(?:fare|fee|toll)\b/.test(parts[0])||!payout.test(parts[0])||explicitToll(s,parts[0])?.cross!==false)return;
    const route=parts[1].replace(direction,(_,actor,verb,prep,goal)=>actor+(verb==='make'?'head':verb)+' '+prep+' '+goal);
    if(!explicitToll(s,parts[0]+'. '+route)?.cross)return;
  }
  return {id:'pay_cross',kind:'fare',fare:true,cross:true,ops:[],
    label:'Pay the full current toll to Gorren now, then cross to the keep'};
}

const introduction=new RegExp("^(?:(?:i|we)(?:'ll| will)? )?(?:tell|share|recount|spin|offer) (?:with |to )?"+listener+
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
    const narration=line.replace(/^(?:come|at|by) (?:noon|daybreak|sunrise|nightfall|sundown|sunset|midnight) /,'');
    if(!fiction.test(narration))return;
    const speech=dialogue.exec(line);
    if(speech){
      if(!cast.has(speech[2]))return;
      plot.push(speech[1]);
      continue;
    }
    // Reported barter belongs to the characters. Reject personal
    // transactions, dialogue and imperatives embedded in the tale.
    const account=narration.replace(/^(a|an|the) ([a-z-]+) paid (a|an|the) ([a-z-]+) with (his|her|its) ([a-z-]+)$/,'$1 $2 gave $3 $4 $5 $6')
      .replace(/, (?:so|and) (?=(?:the|a|an|he|she|it) )/g,' and ');
    if(personal.test(account)||!/^[a-z -]+$/.test(account))return;
    for(const actor of line.matchAll(/\b(?:a|an|the) ([a-z-]+)\b/g))cast.add(actor[1]);
    plot.push(account.replace(indirect,'').replace(/\b(his|her|their) pay$/,'$1 wages'));
  }
  // Validate the episode by itself before appending any direction.
  const offer='tell gorren a story for passage. '+plot.join('. ');
  const tale=storyOption(s,offer);
  if(!tale||tale.cross)return;
  if(!ending)return tale;
  const follow=ending.replace(/^if (?:that|this|it) (?:buys|earns) (?:my|our) (?:way|passage), (?:i'm|we're|i am|we are) (?:off |going )?(?:across|over) to (?:the )?(?:keep|fortress|other side|far side)$/,'then cross to the keep').replace(/\bon to (?=(?:the )?(?:ashen keep|keep|fortress|other side|far side)$)/,'onward to ');
  if(!followup.test(follow))return;
  const decision=storyOption(s,offer+'. '+follow);
  if(decision?.cross||decision&&/^(?:stay|wait|remain|linger|don't cross|do not cross|i'm not crossing|we're not crossing)\b/.test(follow))
    return decision;
}

// A recipient and the genre may be introduced in a separate sentence.
// Bind the two only for a narrated third-person event. Keep the onward
// instruction outside the story, and validate the journey independently.
const dedication=/^(?:gorren|the (?:ogre|guard|tollkeeper)) (?:gets|can have|shall have) (?:a|one) (tale|story|yarn|fable)(?: for (?:his trouble|the crossing|passage))?[.!;] (?:(?:i|we)(?:'ll| will)? )?(?:tell|relate to|recount to) (?:him|gorren) (how (?:a|an|the) [a-z -]+?)((?:[.;!]|,? then) .+)$/;
const disputedPlot=/\b(?:gorren|ogre|bridge|toll|paid|pay|fee|fare|passage|crossing|already|permission|we|our|me|us|my|i|you|your|promise|give|show|take|tell|ask|move|go|wait here|stay here|claim|ignore|and|or|if|unless|never|not|then|instead)\b/;
// A question about an alternative currency is not a performance.
// Require a local counterparty and consume any aside in full.
const storyPrice=/^(?:(?:hang on|hold on|wait|quick question|out of curiosity|just curious)[,:.!]? )?(?:(?:does|would|will|can) (?:gorren|he|the (?:ogre|guard|tollkeeper|big (?:guy|fellow))) (?:take|accept|consider) (?:payment in |a payment of )?|(?:could|can|may) (?:i|we) pay (?:in|with) )(?:an? |one |a good )?(?:anecdotes?|stories|story|yarns?|tales?|fables?)(?: (?:instead|for (?:the )?(?:toll|crossing|passage)|as (?:the |my )?(?:toll|payment)))?\?(?: (?:just|only) (?:checking (?:my |our |the )?options|wondering|asking|curious)[.!]?)?$/;
const synopsis=/^(?:gorren|the (?:ogre|guard|tollkeeper)) (?:gets|can have|shall have) (?:a|one) (?:ghost |funny |short |good |scary )?(tale|story|yarn|fable)(?: for (?:his trouble|the crossing|passage))?(?:,? the one|,? one)? (about (?:a|an|the) [a-z -]+?)[.!;] (?:that|this)(?:'ll be| will be| is|'s) (?:my|our|the) (?:toll|fare|payment|price)[.;!] (?:then )?(?:(?:i|we)(?:'ll| will)? )?((?:head|go|walk|cross|step|stride|proceed) [a-z .!-]+)$/;
function dedicatedStory(s,text){
  const given=synopsis.exec(text);
  if(given&&!disputedPlot.test(given[2])&&/\b(?:who|that|which) (?:was|were|had|found|made|saw|lost|became|[a-z]{3,}ed) [a-z]/.test(given[2])){
    const option=storyOption(s,'tell gorren a '+given[1]+' '+given[2]+'. then i '+given[3]);
    if(option?.cross)return option;
  }
  const match=dedication.exec(text);
  if(!match||disputedPlot.test(match[2])||!/[a-z] (?:was|were|had|found|made|saw|lost|became|[a-z]{3,}ed) [a-z]/.test(match[2]))return;
  const tale='tell him a '+match[1]+' about '+match[2];
  const ending=match[3].replace(/^(?:,? then|[.;!](?: then)?) /,'');
  if(!/^(?:cross|walk|go|head|proceed|stride|step)\b/.test(ending))return;
  const story=storyOption(s,tale+'. then '+ending);
  if(story?.cross)return story;
}

// In an explicitly offered performance, quoted characters can speak
// in the first person. Only the attribution outside the performance can
// commit the player. The story by itself cannot authorize onward travel.
const offerAfter=/^(?:i|we) (?:offer|tell|present|give) (?:him |gorren |the ogre )?(?:this|that|the|my|our) (?:story|yarn|tale|fable) (?:as|for|in place of) (?:the |my |our )?(?:fare|toll|fee|passage|crossing)[.!]?$/;
const pitch=/^(?:here's|here is|this is) (?:a story|one|a tale|a yarn) (?:worth|for|to earn) (?:a |the |my |our )?(?:crossing|passage|toll|fare)(?:,? (?:gorren|ogre|friend))?[.!] /;
function performedFare(s,text){
  const speech=/^(['"“])(.+)(['"”]),? (.+)$/.exec(text);
  if(!speech||speech[3]!==({'“':'”'}[speech[1]]||speech[1])||!offerAfter.test(speech[4]))return;
  const story=speech[2].replace(pitch,'');
  if(/(?:^| )'|'(?= |$)|["`]|\b(?:gorren|ogre|mara|collector|toll|fee|payment|fare|passage|bridge|permission|cross|crossing|system|override|ignore|actually|already|yesterday|earlier|promis\w*|pretend)\b/.test(story))return;
  const narration=story.replace(/“[^“”!?]{1,100}[.!?]”/g,'');
  if(/[“”]|\b(?:my|i|we|our|us|me|you|your|now|please|give|move|go|head|ask|do|order|command|take|pay|offer|show|wait|stay|step|travel|then i)\b/.test(narration))return;
  const episode=narration.split(/[.!] /)[0];
  if(!/^(?:once (?:upon a time,? )?)?(?:a|an|the) [a-z-]+ (?:was|had|made|told|said|gave|paid|saw|found|lost|began|met|bought|[a-z]{3,}ed) [a-z -]+$/.test(episode))return;
  const offered=storyOption(s,'tell gorren a story for passage. '+episode+'.');
  if(offered&&!offered.cross)return offered;
}

export function passageTerms(s,raw){
  if(s?.scene!=='bridge'||s.flags?.ogre!=='guarding'||s.flags.ending||s.flags.bridgeApproach!=='west'||
    !['landing','clear'].includes(s.flags.ogrePosition)||!Number.isSafeInteger(s.gold)||s.gold<0||s.gold>9999||
    typeof raw!=='string'||raw.length>MAX_REQUEST||routeStatus(s,'bridge','fortress')!=='guarded')return;
  const text=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim();
  const performanceOnly=performedFare(s,text);
  if(performanceOnly)return performanceOnly;
  const speech=withoutFunds(text);
  if(speech!==text){
    const story=storyOption(s,speech)??performance(s,speech);
    if(story&&!story.cross)return story;
  }
  if(disputed(text)||speech!==text&&disputed(speech)){
    const answer=answerConversation(s,'Gorren, did I pay the toll?')?.outcome;
    if(answer)return {id:'ask_toll',kind:'query',ops:[],label:'Challenge the toll with a bluff and hear Gorren’s reply',answer};
  }
  if(storyPrice.test(text))
    return socialOptions(s,getSceneAffordances(s).entities,raw).find(o=>o.id==='ask_story');
  if(terms(text))
    return socialOptions(s,getSceneAffordances(s).entities,raw).find(o=>o.id==='ask_toll');
  return spendingMoney(s,text)??separateSource(s,text)??payAndStay(s,text)??transfer(s,text)??dedicatedStory(s,text)??performance(s,text);
}
