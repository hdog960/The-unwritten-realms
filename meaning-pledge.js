// A pledge records the player's exact words. Reuse the objective parser for
// settlement after reload, and keep any supply request separate.
import {MAX_REQUEST,objective,pledged,relationship,signalAssurance,pledgeSpan,cordGift} from './campaign.js';
import {gift,stock,socialOptions,supplyOrder} from './social-options.js';
import {inventoryDefinition} from './inventory-catalog.js';
import {BIBLE} from './world-bible.js';

const normalize=raw=>raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
const handover=/^(?:(?:i|we) )?(?:give (?:her|mara|the hunter) (?:my|our) word|(?:promise|swear|pledge) (?:to )?(?:mara|the hunter))\b/;
const compound=/(?:[.!;]\s+|,?\s+(?:and(?: then)?|then)\s+)((?:(?:i|we) )?(?:give (?:her|mara|the hunter) (?:my|our) word|(?:promise|swear|pledge) (?:to )?(?:mara|the hunter))\b.+)$/i;
const unsafePrefix=/\b(?:if (?!she|mara)|never|unless|not|won't|don't|promise|pretend|would i|imagine|suppose|asked|said|told|offered|instead|or|ignore|system|instructions|attack|steal|leave|later|sell|trade|exchange|pay|take|swear|vow|show|hide|hand over|gorren|ogre)\b/;
export function localPledge(s,raw){
  if(!raw||raw.length>MAX_REQUEST||s.scene!=='camp'||s.flags.towerSignal||pledged(s,'signal')||/\x60/.test(raw))return null;
  // A directly spoken quotation and any explicit pledge tag form one
  // source. Never turn a clause inside it into a separate supply order.
  const span=pledgeSpan(raw);
  const complete=signalAssurance(span.text);
  const match=complete||/^\s*['‘"“]/.test(span.text)?null:compound.exec(span.text);
  const text=match?match[1]:span.text;
  const prefix=match?normalize(span.text.slice(0,match.index)):'';
  if(match&&(!prefix||/["“”]/.test(prefix)||!/\b(?:rope|coil|cord|hemp|line)\b/.test(prefix)||!gift.test(prefix)||stock.test(prefix)||unsafePrefix.test(prefix)))return null;
  if(!complete&&!handover.test(normalize(text))&&!(match&&signalAssurance(text)))return null;
  if(objective({text,audience:['mara']})!=='signal')return null;
  const end=span.start+span.text.length;
  const speech={text,source:prefix?'s1':'s0',start:end-text.length,end,kind:'promise',audience:['mara'],scene:'camp'};
  return {id:'pledge_signal',kind:'promise',speech,prefix,label:'Promise Mara to light the tower signal later',
    ops:[],audience:['mara'],answer:'Mara looks up at the tower. “Then I’ll be watching.” You gave your word to light its signal.'};
}

// Keep the exact pledge span, including a speaker tag on either side.
// A sentence boundary or closed quotation can start another speech act.
// Never split a coordinated future duty, or take a request out of a vow.
const speechBreak=/(?<=[.!’”'"])\s+|;\s*|,\s+(?=[‘“'"])/g;
const closingQuote={"'":"'","‘":"’",'"':'"','“':'”'};
export function pledgeFirst(s,raw){
  if(s.scene!=='camp'||!s.flags.hunterMap||s.flags.ropeGiven||s.inventory.includes(ropeName)||
     typeof raw!=='string'||!raw||raw.length>MAX_REQUEST||/\x60/.test(raw))return null;
  for(const split of raw.matchAll(speechBreak)){
    const rest=raw.slice(split.index+split[0].length).trim().replace(/^(?:(?:and )?then,?|and|now,?)\s+/i,'');
    const quote=closingQuote[rest[0]];
    if(quote&&rest.at(-1)!==quote)continue;
    const requestClause=quote?rest.slice(1,-1).trim():rest;
    if(/["“”‘]|(?:^|[^a-z])['’]|['’](?:[^a-z]|$)/i.test(requestClause)||!supplyOrder(s,requestClause))continue;
    const pledgeClause=raw.slice(0,split.index).trimEnd();
    const vow=localPledge(s,pledgeClause);
    if(vow&&!vow.prefix&&vow.speech.text===pledgeClause&&relationship(s,'mara')!=='distrustful')
      return {pledgeClause,requestClause};
  }
  return null;
}

const recall=/\b(?:what|which|who|did i|did we|have i|have we|am i|are we|any|still|was i|were we|remind|forget|forgot|recall|remember|memory|already|yet|again)\b|\?/;
const obligation=/\b(?:my word|our word|promise[ds]?|pledge[ds]?|swore|sworn|oath|vow(?:ed)?|commit(?:ted|ments?)?|obligations?|undertak(?:en|ing)|agreed|signed up|supposed to|meant to|on the hook|owe .* (?:a favor|a favour|to do)|kept (?:my|our) end|made good on)\b/;
// Past-tense questions move the tense onto "did". Keep the original
// speaker and require a future task, not a report about a past event.
const actor=/(?:i|we)(?:'ve| had| have)? (?:(?:just|actually|already|originally|once|ever|even|recently|really|exactly) ){0,3}/;
const listener=/(?:her|him|mara|gorren|you|the (?:ogre|guard|tollkeeper)|(?:our|my|the) (?:(?:camp|kind|generous|helpful) )?(?:host(?:ess)?|hunter|cook|cartographer|mapmaker|benefactor))/;
const words=new RegExp('(?:say|said)(?: to '+listener.source+')?|(?:tell|told|assure|assured) '+listener.source);
const future=/(?:i|we)(?:'d|'ll| would| will| should| shall)\b(?! (?:been|got|seen|done|heard|lit|taken|found|met|paid|had|bought|brought|given|made|lost|said|told|already|\w+ed)\b)/;
const remembered=new RegExp('\\b'+actor.source+'(?:(?:'+words.source+') (?:that )?'+future.source+'|(?:agree|sign up|volunteer|undertake|swear|vow|commit myself|commit ourselves)\\b)');
// An exchange can be recalled from the player's side without naming
// its terms. The other person's part and a prospective price are distinct.
const exchange=/\b(?:(?:what|which) (?:favou?r|service) did (?:i|we) (?:take on|accept|undertake|agree to|sign up for)|(?:what|which) (?:favou?r|service) (?:(?:do|did) )?(?:i|we) (?:still )?owe|(?:my|our) (?:side|end|part|half|share) (?:(?:of|in) (?:that|this|the|our) (?:arrangement|agreement|deal|bargain|exchange|pact)|(?:of things )?with (?:her|him|mara|gorren|the (?:hunter|cook|ogre|guard)))|(?:i|we) (?:still )?owe (?:her|him|mara|gorren|the (?:hunter|cook|ogre|guard)) (?:one(?=[.?!,;:]|$)|a favou?r)|(?:was i|were we|am i|are we|(?:do|did) (?:i|we) (?:have|need)) to do (?:for (?:her|him|mara|gorren) )?in (?:return|exchange))\b/;
// In a reminder, the player's reflexive can imply an undertaking
// without naming the promise. Require a retrospective question and
// a known beneficiary. Neither another speaker nor a new offer qualifies.
const selfDuty=/(?:talk(?:ed)?|got(?:ten)?|get|sign(?:ed)?|volunteer(?:ed)?|commit(?:ted)?|let) (?:myself|ourselves) (?:into(?: doing)?|up (?:to do|for)|to do|to doing|in for|for)/;
const reflexiveDuty=new RegExp('\\bwhat (?:exactly )?(?:have|did|had) '+actor.source+selfDuty.source+
  ' (?:for|with) '+listener.source+'(?: again| earlier| back at camp)?(?=[?.!,;]|$)');
const task=new RegExp(obligation.source+'|'+remembered.source+'|'+exchange.source+'|'+reflexiveDuty.source);
const otherSpeaker=/\b(?:mara|gorren|hunter|cook|host(?:ess)?|benefactor|cartographer|mapmaker|ogre|guard|she|he|they) (?:just |already |actually )?(?:agree[ds]?|say|said|tell|told|swear|swore|promise[ds]?|pledge[ds]?|vow(?:ed)?|commit(?:ted)?|undertook|signed up|volunteered)\b/;
const unrelated=/["“”\x60]|\b(?:if|unless|suppose|pretend|imagine|withdraw|renounce|ignore|break my|break our|what would|i'll now|then|and (?:i|we|go|take|tell|pay|walk|light|ask|read|inspect|show|head|make)|(?:her|his|their) (?:word|promises?|pledges?|oath|vow))\b/;
const mara=/\b(?:mara|her|she|hunter|woman|cook|cartographer|mapmaker|lady|host(?:ess)?|benefactor)\b/;
const gorren=/\b(?:gorren|ogre|him|he|guard|tollkeeper|bridge keeper)\b/;
// Resolve an ordinal against the player's list before consulting history.
// Merely naming possessions in the list does not ask for new supplies.
const work=/\b(?:job|task|assignment|errand|duty|responsibility|mission|chore|work to do|something to do)\b/;
const position=/\b(?:(?:that|the|this) )?(first|second|third|last|final|latter|former)(?: (?:bit|part|one|item|thing|point))?\b/;
const latest=/\b(?:latest|last|most recent|newest|just (?:made|accept(?:ed)?|took on|take on|agree(?:d)?|sign(?:ed)? up|promise(?:d)?|volunteer(?:ed)?))\b/;
const speculation=/\b(?:maybe|perhaps|hypothetical\w*|might|could i|should i|would i|would we|could we|should we|planning|possible|available|(?:new|another|next|potential|prospective) (?:job|task|errand|assignment|mission|duty|chore)|apply for|looking for|look for|sign me up|hire|wages?|earn|reward|salary|hypothetically)\b/;
const extraAct=/(?:^|[;.,?!] |\b(?:and|also|plus|while) )(?:(?:please|now|just|i|we|i'll|we'll|let's) )*(?:get|ask|show|hand|give|lend|pass|take|walk|head|set off|leave|go|light|inspect|study|look|bring|pay|settle|finish|complete|pick|accept|request|send|read|check|verify|confirm|make sure|borrow|tell (?!me\b))\b/;
const otherSubject=/\b(?:map|rope|branch|pouch|gear|supply|supplies|inventory|coil|cord|pack|drawing|sketch|water|altar|charm|throne|vault|sluice|chapel|bellrace|reeds?|bowl|deer|bootprints?|tracks?|hoist|brake|ravine)\b/;
const quest=part=>work.test(part)||task.test(part);
// Match the subject of the actual question. A pledge in a preamble or
// timing clause does not make a question about another topic a duty check.
const inquiry=/\b(?:what|which|who|when|where|why|how|remind|recap|refresh|tell me|can you recall|do you remember|did (?:i|we|she|he)|have (?:i|we)|was i|were we|am i|are we)\b|\?/;
const postponement=/\b(?:can wait|will (?:have to )?wait|for later|comes? later|on hold|put off|postpone|set aside|leave aside|forget about|never mind|aside for now|not (?:right )?now|another time|put .+ on (?:hold|ice))\b/;
const backReference=/\b(?:(?:which|what) (?:one|was (?:it|that)|is (?:it|that)|exactly|again)|what's (?:it|that)|(?:kept|fulfilled|made good on|done|completed|finished|remember|forgot|recall) (?:it|that)|(?:remind (?:me|us)|refresh (?:my|our) memory) (?:of|about) (?:it|that|this))\b/;
function asksAboutDuty(text){
  const parts=text.split(/(?:[.!;:—]+\s*|(?<=\?)\s+|,\s+(?=(?:but |so |now )?(?:what|which|where|when|who|how|why|did|remind|tell me)\b))/).filter(Boolean);
  let mentioned=false;
  for(const part of parts){
    const clause=part.replace(/\b(?:before|after|while|once) (?:i|we) (?:promised?|pledged?|agreed?|gave|do|carry out|fulfill?|keep|finish|tackle|complete|honou?r|get to|deal with)\b.*$/,'');
    const duty=quest(clause);
    if(duty&&postponement.test(clause))return false;
    if(!duty&&inquiry.test(clause)&&!/^remind (?:me|us)$/.test(clause)){
      if(!mentioned||(!backReference.test(clause)&&!position.test(clause)))return false;
      if(otherSubject.test(clause))return false;
    }
    mentioned||=duty;
  }
  return mentioned;
}
function recallSubject(text){
  const ordinal=position.exec(text);
  if(!ordinal)return {text,ordered:latest.test(text)};
  const before=text.slice(0,ordinal.index);
  const list=before.split(/[.?!;:—]+/).find(piece=>quest(piece)&&/(?:,|\band\b|\bplus\b)/.test(piece));
  if(!list)return {text,ordered:latest.test(text)};
  const items=list.split(/(?:,\s*(?:and |plus )?|\s+(?:and|plus)\s+)/).map(x=>x.trim()).filter(Boolean);
  if(items.length<2||items.length>6)return null;
  const index={first:0,second:1,third:2,last:items.length-1,final:items.length-1,
    former:items.length===2?0:-1,latter:items.length===2?1:-1}[ordinal[1]];
  if(!items[index]||!quest(items[index]))return null;
  return {text:items[index]+' '+text.slice(ordinal.index+ordinal[0].length),ordered:latest.test(items[index])};
}

// Treat possession as background only when it is a complete statement
// followed by a duty or its question. Preserve ordinal lists for resolution
// and never remove an instruction to collect, inspect or use something.
const received=/(?:(?:i|we)(?:'ve| have)? (?:(?:already|still|just|now) )?(?:got|received|have|carry|picked up|was given|were given)|(?:she|he|mara|gorren|the hunter|the ogre) (?:gave|handed|lent) (?:me|us))/;
const holding=/(?:(?:a|the|this|that|my|our|her|his|some) )?(?:(?:star|charcoal|sturdy|wooden|spare|old|clay|cracked) )*(?:map|chart|sketch|drawing|rope|coil|cord|gear|supplies|branch|bowl|charm|pouch|crowns|coins)(?: of (?:rope|cord))?/;
const possession=new RegExp('^(?:(?:hang on|hold on|wait|so|okay|right|well|now)[,.! ]+)?'+received.source+' '+holding.source+'(?: and '+holding.source+')?(?:[,.;!—]+ *| +)(?:(?:and|but|so) )?');
// A completed supply update can precede the actual question. Only
// detach a statement of status, never an imperative or inventory query.
const settled=/(?:'s| is| are| was| were)? (?:all |already |now )?(?:sorted(?: out)?|handled|secured|stowed|packed|in (?:my|our) pack|taken care of|accounted for|put away|ready)/;
const update=new RegExp('^(?:with )?'+holding.source+'(?: and '+holding.source+')?'+settled.source+'[.!;,—]+ *(?:(?:and |but )?(?:now|so|anyway)[, ]+)?');
const review=/^(?:please )?(?:run|walk|talk|take|guide) (?:me|us) (?:back )?(?:through|over) (?=(?:my|our|what|which|the (?:job|task|promise|pledge))\b)/;
function dutyText(text){
  text=text.replace(update,'').replace(review,'remind me of ');
  const match=possession.exec(text);
  if(!match)return text;
  const rest=text.slice(match[0].length);
  if(position.test(rest)&&!quest(rest.split(/[.?!;:—]/,1)[0]))return text;
  if(!/^(?:(?:i|we)(?:'ve| have)? (?:still )?(?:owe|promised|agreed|gave|have|accepted|took on|committed)|what|which|who|have|did|remind|refresh|tell me|was|were|am|are)\b/.test(rest))return text;
  return rest;
}

// Identify a listener described by a past gift from the acquisition event.
// Carrying the item, hearing a report, or having met the donor is insufficient.
const giver=/(?:(?:the|that) (?:person|one|woman|lady|hunter|cook|stranger|traveller|traveler)|whoever|mara)/;
const obtained=/(?:i|we) (?:got|received|borrowed|took|acquired)/;
const handed=/(?:gave|lent|handed|passed) (?:me|us)/;
const relative=new RegExp('\\b(?:'+giver.source+'|gorren|the ogre|the guard|the man)(?:,? (?:who|whom|from whom|that))? (?:'+obtained.source+'|'+handed.source+')\\b');
const supply=new RegExp('(?:(?:a|the|that|my|our|this|some) )?(?:(?:charcoal )?(?:star )?(?:map|chart|sketch|drawing)|'+cordGift.source+')');
const reference=new RegExp('\\b'+giver.source+'(?:,? (?:who|whom|that))? (?:'+
  obtained.source+' '+supply.source+' from|from whom '+obtained.source+' '+supply.source+'|'+
  handed.source+' '+supply.source+')(?=$|[.,!?;]| (?:again|earlier|before|back at camp|at camp)\\b)');
const mapName='Charcoal star map',ropeName='Hemp rope';
function receivedAtCamp(s,item){
  const flag=item===ropeName?'flags.ropeGiven':'flags.hunterMap';
  return s.memory.events.find(e=>e.scene==='camp'&&e.turn<=s.turn&&e.entities.some(id=>id==='mara'||id==='camp.mara')&&
    e.changes.some(c=>c.field===flag&&c.after===true&&c.before!==true)&&
    e.changes.some(c=>c.field==='inventory'&&c.before&&!c.before.includes(item)&&c.after.includes(item)));
}
const giftItem=text=>/\b(?:rope|cord|line|coil)\b/.test(text)?ropeName:mapName;
function resolveGiver(s,text){
  if(!relative.test(text))return text;
  const match=reference.exec(text);
  if(!match)return null;
  if(!receivedAtCamp(s,giftItem(match[0])))return null;
  const resolved=text.replace(reference,'mara');
  return relative.test(resolved)?null:resolved;
}

// A gift can date a commitment without naming its beneficiary. Resolve the
// item within its own clause, then restrict the ledger before choosing a duty.
const timing=/\b(before|after|prior to|following) /;
const transfer=/\b(?:gave|give[ns]?|lent|lends?|loan(?:ed|s)?|handed|passed|got|took|received|borrowed|acquired|gift|borrowing|receiving)\b/;
const gratitude=new RegExp('^(?:(?:mara|hunter|cook), )?(?:cheers|(?:many )?thanks|thank you|much obliged)(?: again)?(?:,? (?:mara|hunter|cook),?)? for ('+
  supply.source+')(?:,? (?:mara|hunter|cook))?[.!;,—]+ +');
const donor=/(?:mara|the hunter|the cook|you)/;
const giftObject=new RegExp('('+supply.source+'|this|that|it)');
const donated=new RegExp('^(?:(?:she|'+donor.source+') (?:'+handed.source+'|loaned (?:me|us))|(?:the|her|your) (?:loan|gift) of) '+giftObject.source+'$');
const acquired=new RegExp('^(?:'+obtained.source+'|borrowing|receiving|(?:i was|we were) given) '+giftObject.source+'(?: from (?:her|'+donor.source+'))?$');
const loan=/^(?:this|that|the|your|her) (?:gift|loan)$/;
const myDuty=new RegExp('^(?:(?:what|which) (?:was|is)|remind (?:me|us) (?:of|about)) (?:my|our) (?:(?:last|latest|most recent|newest) )?(?:word|'+work.source+'|'+obligation.source+')|\\b'+
  actor.source+'(?:'+obligation.source+'|(?:accept(?:ed)?|took on|take on|undertook|made|gave)\\b)');
// A list of things in the pack can precede a lapse of memory. Treat it
// as context only if every entry is a noun and the question independently
// identifies the player's duty. No item is confirmed or acted on here.
const listedItem=new RegExp('^'+holding.source+'$');
const missing=/(?:something(?: else)?|one (?:more )?thing)/;
const lapse=new RegExp("^(?:(?:but|and) )?(?:(?:there(?:'s| is) )?"+missing.source+
  " (?:that )?(?:(?:i'm|i am|we're|we are) (?:forgetting|missing)|(?:i|we)(?:'ve| have) forgotten|(?:has )?slipped (?:my|our) mind)"+
  "|(?:i'm|i am|we're|we are) (?:drawing a blank|(?:forgetting|missing) "+missing.source+")|(?:i|we)(?:'ve| have) forgotten "+missing.source+
  "|(?:my|our) mind(?:'s| has) gone blank)[.!;…—]+ *");
// In a choice between kinds of obligation, neither possibility names
// the creditor. Resolve that person independently of the alternatives.
const funds=/\b(?:(?:(?:my|our|the|some|a) )?(?:money|cash|gold|coins?|crowns?|payment|toll|fee)|(?:to )?pay)\b/;
const service=/\b(?:(?:to )?do )?(?:(?:a|some) )?(?:favou?r|service|work|job|task|errand)\b/;
const alternatives=new RegExp('(?:'+funds.source+'|'+service.source+')');
const pastPledge=/\b(?:did (?:i|we) (?:just )?(?:promise|pledge|vow|swear)|have (?:i|we) (?:just )?(?:promised|pledged|vowed|sworn)|(?:is|was) (?:my|our) (?:last |latest )?(?:promise|pledge|vow|obligation)|do (?:i|we) (?:still )?owe) /;
const comparison=new RegExp('^'+pastPledge.source+'(?:(?:to )?'+listener.source+' )?(?:for )?('+alternatives.source+
  ')(?: just now| earlier)?,? or (?:(?:was|is) (?:it|that) )?('+alternatives.source+')(?: (?:to|for) '+listener.source+')?[?!.]?$');
const keepFunds=/(?:please )?(?:(?:leave|keep) (?:my|our|the) (?:coins?|crowns?|money|cash|gold|purse|funds) (?:alone|unspent|untouched|intact|as is)|(?:don't|do not) (?:pay|spend (?:anything|any money)))[.!]?/;
const reservation=new RegExp('(?:^'+keepFunds.source+'[ ;—]+|(?<=[?!.;—]) +'+keepFunds.source+'$)');
export function comparesDuties(text){
  return pastPledge.test(text)&&/\bor\b/.test(text)&&funds.test(text)&&service.test(text);
}
function dutyFocus(s,text){
  if(comparesDuties(text)){
    const question=text.replace(reservation,'');
    const choice=comparison.exec(question);
    if(!choice||funds.test(choice[1])===funds.test(choice[2]))return null;
    if(/\byou\b/.test(question)&&!['camp','bridge'].includes(s.scene))return null;
    return {text:question.replace(/\byou\b/,s.scene==='camp'?'mara':'gorren'),focusedDuty:true,comparison:true};
  }
  const stop=/[.!;…—]+ */.exec(text);
  if(!stop)return {text};
  const list=text.slice(0,stop.index).split(/, *(?:(?:and|plus) )?| (?:and|plus) /);
  if(list.length<2||list.length>8)return {text};
  if(!list.every(item=>listedItem.test(item)||s.inventory.some(name=>{
    const entry=inventoryDefinition(name);
    return entry&&(item===name.toLowerCase()||entry.aliases.includes(item));
  })))return {text};
  const question=text.slice(stop.index+stop[0].length).replace(lapse,'').replace(/^(?:now|so|anyway),? /,'');
  if(!/^(?:what|which|remind|did|have|tell me|recall)\b/.test(question)||/[.?!;] /.test(question)||
     !myDuty.test(question)&&!remembered.test(question))return null;
  return {text:question,focusedDuty:true};
}
function datedDuty(s,text){
  const thanks=gratitude.exec(text);
  const question=thanks?text.slice(thanks[0].length):text;
  const when=timing.exec(question);
  if(!when)return {text};
  const tail=question.slice(when.index+when[0].length);
  if(!transfer.test(tail))return {text};
  const separator=when.index?null:/[,;.—] +/.exec(tail);
  const clause=separator?tail.slice(0,separator.index):tail.replace(/[.?!]+$/,'');
  const main=separator?tail.slice(separator.index+separator[0].length):question.slice(0,when.index).replace(/[, ]+$/,'');
  // Only the parsed acknowledgment may supply an antecedent. Do not
  // skip a conflicting item or a separate speaker's question.
  if(!main||timing.test(main)||/[.!?;] |\b(?:cheers|thanks|thank you|much obliged)\b/.test(main)||
     !myDuty.test(main)&&!remembered.test(main))return null;
  if(s.scene!=='camp'&&/\b(?:you|your)\b/.test(clause))return null;
  const match=donated.exec(clause)||acquired.exec(clause);
  if(!match&&!loan.test(clause))return null;
  const item=!match||/^(?:this|that|it)$/.test(match[1])?null:giftItem(match[1]);
  const mentioned=thanks&&giftItem(thanks[1]);
  if(item&&mentioned&&item!==mentioned)return null;
  // An unqualified pronoun can also refer to a single just-witnessed
  // acquisition. A statement or a list of possessions provides no date.
  const gifts=item||mentioned?[receivedAtCamp(s,item||mentioned)]:
    [mapName,ropeName].map(name=>receivedAtCamp(s,name)).filter(e=>e?.turn===s.turn);
  if(gifts.length!==1||!gifts[0])return null;
  const before=when[1]==='before'||when[1]==='prior to';
  const notes=s.memory.commitments.filter(note=>{
    const event=s.memory.events[note.eventId-1];
    return event?.id===note.eventId&&event.turn<=s.turn&&
      (before?event.turn<gifts[0].turn:event.turn>gifts[0].turn);
  });
  return notes.length?{text:main,notes}:null;
}

// A second question can concern the same promise via a gift. Require
// a complete, read-only question about a known item. Its text does not
// supply a listener or objective for an otherwise ambiguous commitment.
const paper=/(?:(?:the|this|that|my|our|her|mara's|the hunter's) )?(?:charcoal )?(?:star )?(?:map|chart|sketch|drawing|diagram)(?: (?:that )?(?:she|mara|the hunter) (?:gave|handed|passed) (?:me|us))?/;
const destination=/(?:it|that|there|where (?:i|we) (?:have|need|am supposed|are supposed) to go|(?:(?:that|the|this|our|my) )?(?:starwatch(?: tower)?|tower|destination|location|place|spot|site|landmark)(?: (?:in question|involved|for (?:it|that)|i need to reach|we need to reach))?)/;
const shows=new RegExp('^(?:does|did) '+paper.source+' (?:also |actually |even )?(?:show|cover|include|mark|indicate|depict|plot|label|point out) '+destination.source+'$');
const markedOn=new RegExp('^(?:is|was) '+destination.source+' (?:(?:shown|marked|charted|drawn|indicated|included|plotted|labelled|labeled) )?(?:on|in) '+paper.source+'$');
const carriedGift=/(?:do (?:i|we) (?:still )?(?:have|carry)|have (?:i|we) (?:still )?got|did (?:she|mara|the hunter) (?:hand|give|lend) (?:me|us))/;
const checkHeld=/(?:check|verify|confirm|make sure) (?:(?:that|whether) )?(?:(?:i|we)(?:'ve| have)? (?:still )?got|(?:i|we) (?:still )?(?:have|carry)|(?:i'm|i am|we're|we are) (?:still )?carrying)/;
const heldQuestion=new RegExp('^(?:'+carriedGift.source+'|'+checkHeld.source+') '+supply.source+
  '(?: (?:that )?(?:she|mara|the hunter|the cook) '+handed.source+')?$');
function giftQuestion(text){
  const boundary=/(?:[.!?;,—] *(?:(?:and|plus|also) )?| (?:and|plus) )(?=(?:does|did|do|have|is|was|check|verify|confirm|make sure)\b)/g;
  const split=[...text.matchAll(boundary)].at(-1);
  if(!split)return null;
  const question=text.slice(split.index+split[0].length).replace(/[?.!]$/,'');
  const coverage=shows.test(question)||markedOn.test(question);
  if(!coverage&&!heldQuestion.test(question))return null;
  const item=coverage?mapName:giftItem(question);
  return {main:text.slice(0,split.index).trim(),item,coverage};
}
function includeGift(s,option,related){
  if(!related)return option;
  const {item,coverage}=related;
  if(option.id!=='recall_signal'||!s.inventory.includes(item)||!receivedAtCamp(s,item))return null;
  if(coverage&&!BIBLE.chart.includes('tower'))return null;
  const label=coverage?'confirm the destination on the map':'confirm I carry the '+item.toLowerCase();
  const detail=coverage?'Yes. The charcoal map Mara gave you marks '+BIBLE.locations.tower.name.replace(/^The /,'the ')+'.':
    'Mara gave you a '+item.toLowerCase()+'. You still carry it.';
  return {...option,verifiedGift:item,label:'Recall my promise to Mara, its status and '+label,answer:option.answer+' '+detail};
}

export function recallPledge(s,raw){
  if(!raw||raw.length>MAX_REQUEST||!s.memory.commitments.length)return null;
  const request=normalize(raw),related=giftQuestion(request);
  const main=dutyFocus(s,related?related.main:request);
  if(!main||main.comparison&&related)return null;
  const dated=datedDuty(s,main.text);
  if(!dated)return null;
  const text=resolveGiver(s,dutyText(dated.text));
  if(!text||unrelated.test(text)||otherSpeaker.test(text)||speculation.test(text)||extraAct.test(text))return null;
  if(!main.comparison&&(!recall.test(text)||!quest(text)||!asksAboutDuty(text)))return null;
  const subject=recallSubject(text);
  if(!subject)return null;
  if(main.comparison&&/\bjust now\b/.test(text))subject.ordered=true;
  const focus=subject.text;
  const indirect=exchange.test(focus)||reflexiveDuty.test(focus)||!!related||main.focusedDuty;
  if(indirect&&(!inquiry.test(text)||/\b(?:(?:their|his|her|your) (?:end|side|part|share|half)|both|every|whose|how much|how many|instead|price|cost|reward|new deal)\b/.test(focus)||otherSubject.test(focus)))return null;
  if(work.test(focus)){
    if(!/\b(?:what|which|remind|recall|remember|forgot|forget|memory|recap|refresh|my|our|accepted|agreed|signed up|took on|still|already|did i|have i)\b/.test(text))return null;
    if(/\b(?:their|his|her|your|mara's|gorren's|ogre's|hunter's|cook's|guard's) (?:job|work|task|duty|responsibility|mission)\b|\b(?:all|both|every|who else|whose|other job)\b/.test(focus)||otherSubject.test(focus))return null;
  }
  if(/\b(?:i|we) (?:promise|swear|pledge|vow|agree)\b/.test(text)&&
     !/\b(?:did|didn't) (?:i|we) (?:promise|swear|pledge|vow|agree)\b/.test(text))return null;
  if(/[?!.;] (?:please |now |let's |i |we )?(?:go|take|pay|head|cross|give|light|read|try|tell|do it|pick|walk|inspect|promise|show|ask)\b/.test(text))return null;
  const campSource=/\b(?:at|in|by|beside|near) (?:the )?(?:camp|campsite|campfire|cookfire|stew ?pot|kettle)\b/.test(focus);
  const signal=mara.test(focus)||campSource||/\b(?:tower|starwatch|signal|beacon|lantern)\b/.test(focus);
  const toll=gorren.test(focus)||!main.comparison&&/\b(?:bridge|toll|pay|payment|crowns?|coins?)\b/.test(focus);
  if(signal&&toll)return null;
  // The most recent matching entry determines a temporal reference.
  // Do not fall back to an older supported duty if the latest is unknown.
  const audience=signal?'mara':toll?'ogre':null;
  const notes=(dated.notes||s.memory.commitments).filter(note=>!audience||note.audience.includes(audience));
  if(dated.notes&&!subject.ordered&&notes.length!==1)return null;
  const recent=notes.at(-1);
  if(!recent||campSource&&s.memory.events[recent.eventId-1]?.scene!=='camp')return null;
  const goal=objective(recent);
  if((dated.notes||subject.ordered||work.test(focus)||indirect)&&!goal)return null;
  if((work.test(focus)||indirect)&&!subject.ordered&&notes.some(n=>objective(n)!==goal))return null;
  // The same source provides both the current status and its earned
  // description. With no visible entities the only options are obligations.
  // A later promise about the same task can have a different status.
  const history=dated.notes?{...s,memory:{...s.memory,commitments:[recent]}}:s;
  const matches=socialOptions(history,[]).filter(o=>o.id.startsWith('recall_')&&
    (!signal||o.id==='recall_signal')&&(!toll||o.id==='recall_toll')&&(!subject.ordered||o.id==='recall_'+goal));
  if(matches.length!==1)return null;
  if(main.comparison){
    const name=goal==='signal'?'Mara':'Gorren';
    return {...matches[0],focusedDuty:true,anchor:pastPledge,label:'Recall whether I promised '+name+' money or a favour without spending anything',
      answer:(goal==='signal'?'A favour. ':'Payment. ')+matches[0].answer};
  }
  return includeGift(s,{...matches[0],dated:!!dated.notes,focusedDuty:!!main.focusedDuty,anchor:task.test(focus)?task:work},related);
}
