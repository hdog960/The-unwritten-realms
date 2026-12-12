// A toll can only be proposed from an affirmative, complete handover.
// The actual payment and any separately requested crossing run in the
// existing game handlers. No amount or counterparty comes from the model.
import {BIBLE,routeStatus} from './world-bible.js';
import {MAX_REQUEST} from './campaign.js';
import {remaining} from './region-rules.js';
import {recentMeaning} from './meaning-memory.js';

const named='(?:gorren|the (?:bridge |toll |big |mossy |moss-backed )?(?:ogre|guard|keeper|tollkeeper|collector|fellow|guy))';
const collector='(?:him|'+named+')';
const price=BIBLE.rules.toll;
const numeral=price===3?'(?:three|3)':String(price);
const fare="(?:(?:the|his|my|our|your|"+named+"'s) )?(?:(?:exact|full|whole|required|entire|agreed|usual) )?(?:bridge |crossing )?(?:toll|fee|fare)";
// Gorren asks for shiny crowns. Accept references to their appearance
// only as a complete, correctly numbered description of the currency.
const coins='(?:coins|crowns|shinies|(?:shiny|gleaming|glinting|shining|bright|golden|jingling|clinking)(?: little)? (?:ones|coins|crowns|pieces))';
const exactCoins=numeral+' '+coins;
const quotedAmount=numeral+'(?: '+coins+')?';
const cash='(?:the |his |my |our |your )?(?:full |exact |required |agreed )?'+exactCoins+'(?: (?:as|for|to cover) (?:'+fare+'|passage|the crossing))?';
const amount='(?:'+fare+'|'+cash+')';
const personalSource=' (?:only )?(?:my|our) (?:own )?';
const loose='(?:loose |spendable |ready |pocket )?(?:coins|crowns|money|cash|change|funds)';
const source=' (?:(?:from|out of)'+personalSource+'(?:coin |money )?(?:purse|pouch|pockets?|wallet|bag)'+
  '|(?:from|out of|with|using)'+personalSource+loose+')(?: only)?';
const purse='(?:'+source+')?';
// In a handover to the collector, "his three" or "the three" names the
// quoted sum. A bare numeral still needs an explicit monetary source.
const quotedSum='(?:the|his|my|our) (?:full |required |agreed )?'+numeral;
const due='(?:'+amount+'|'+quotedSum+')';
const funds='(?:'+due+purse+'|'+numeral+source+')';
const hand='(?:hand|give|send|pass|slide|toss|flip|pay|tender)';
const receiver='(?:to|over to|into the hands of) '+collector;
const palm="(?:his|"+named+"'s) (?:open |outstretched |waiting )?(?:palm|hands?)";
// Direction matters when counting. Counting coins already in someone's
// hand is not a transfer. Counting them into that hand is.
const deposit='(?:(?:put|drop|place|lay|set|press|slip|slide|deposit|tip|hand|pay) '+funds+' (?:in|on|into|onto) '+
  '|count(?: out)? '+funds+' (?:into|onto) )'+palm;
// "For me" specifies whose business this is. It cannot supply either
// the source of the money or a missing recipient. First bind the whole
// transfer, including which way the money moves.
const beneficiary=new RegExp(' (?:for (?:me|us)|on (?:my|our) behalf)(?=$| (?:'+receiver+'|(?:in|on|into|onto) '+palm+')$)');
const purpose='(?: now| in (?:cash|coins|crowns)| for (?:passage|the crossing))?$';
const directed=new RegExp('^(?:'+hand+' '+collector+' '+funds+
  '|'+hand+' (?:over )?'+funds+' '+receiver+
  '|'+hand+' (?:over )?'+due+' '+receiver+source+
  '|count out '+funds+' '+receiver+
  '|'+deposit+')'+purpose);
function directTransfer(text){
  const order=text.replace(beneficiary,'');
  if(order!==text&&/\byour\b/.test(order))return false;
  return directed.test(order);
}
const payment=new RegExp('^(?:'+
  // Paying the toll names a unique recipient. Other transfers require
  // an identified collector as well as the complete currency or fee.
  'pay(?: up)? '+fare+purse+
  '|(?:settle|cover) '+fare+purse+
  // Without an amount, settling with someone needs both the collector
  // and an explicit source of spendable money.
  '|settle(?: up)? with '+collector+source+
  '|(?:pay|cover|settle) (?:the |his )?(?:bridge |crossing )?(?:toll|fee|fare) in full'+
  ')'+purpose);
// Bare counting is insufficient. A count "for" someone needs additional
// evidence of settlement, unlike a direct transfer "to" the collector.
const countFor=new RegExp('^count out '+amount+purse+' for '+collector+'$');
const countFare=new RegExp('^count out '+fare+source+'$');
// A time clause can refer back to the same payment, never a different
// amount, beneficiary or condition on the collector's behaviour.
const subject='(?:he|'+named+')';
const received=subject+"(?: has| gets| receives|(?:'s| has) (?:got|received|taken|pocketed)) "+
  '(?:'+due+'|(?:his|the) (?:payment|money))(?: in hand)?';
const settlement="(?:once|after|when|as soon as) (?:(?:we're|we are) (?:all )?(?:square|even|settled)|"+
  "(?:"+subject+"|the toll)(?:'s| is) (?:been )?(?:fully )?paid|(?:i|we)(?:'ve| have) (?:paid|settled up)|"+received+')';
const settled=new RegExp(' '+settlement+'$');
const receipt=new RegExp('^'+settlement+'$');
const afterReceipt=new RegExp('^'+settlement+' ');

// A carried container is independent of the purse. Recognize a whole
// sentence preserving it, never a fragment of a second action.
const keepsake=/(?:my|our) (?:souvenir|keepsake|memento|find)/;
const container='(?:(?:the|this|that|my|our) (?:cracked |clay |cracked clay )?(?:bowl|dish|vessel|cup|pot|crock)|'+keepsake.source+')';
const contents="(?:its contents|(?:the )?(?:coins|crowns|money|everything|anything|what's) (?:in it|inside(?: it)?))";
const cardinal='(?:one|1|two|2|both|three|3)';
const reserved=new RegExp('\\b(?:all )?(?:(?:the|that|those|my|our|these) )?(?:(?:last|only|remaining|final) )?'+
  '(?:(?:('+cardinal+'|lone|single) )?(?:remaining |last )?(?:old )?(coins?|crowns?)|('+cardinal+')) '+
  '(?:still )?(?:in|inside|within) '+container+'\\b');
const protectedItem='(?:'+container+'(?: and '+contents+')?|(?:the )?(?:money|contents|everything) (?:in|inside|of) '+container+'|'+reserved.source+')';
const preserve=new RegExp('^(?:'+protectedItem+' (?:(?:must |will )?(?:stays?|remains?)|is|are) (?:off[- ]limits|untouched|intact|unspent|off the table|out of bounds)'+
  '|(?:leave|keep) '+protectedItem+' (?:alone|intact|untouched|out of it|as is)'+
  "|(?:do not|don't|never) (?:touch|use|spend|dip into) "+protectedItem+')$');
// A player can explicitly keep the contents of a carried vessel separate
// from loose money. Check the entire named amount, including singulars.
const amounts={one:1,lone:1,single:1,two:2,both:2,three:3};
function heldBowl(s,part){
  // An indirect name must refer to the actual recent acquisition.
  return s.flags.bowlTaken&&s.inventory?.includes('Cracked clay bowl')&&
    (!keepsake.test(part)||recentMeaning(s).received==='inventory.clay_bowl');
}
function heldContents(s,part){
  const item=reserved.exec(part);
  if(!item||!heldBowl(s,part)||!Number.isInteger(s.flags.crownsTaken)||s.flags.crownsTaken<0)return false;
  // An amount can stand alone when the player omits "coins" or "crowns".
  const left=remaining(s.flags),number=item[1]??item[3];
  const count=number?(amounts[number]??Number(number)):left;
  return left>0&&count===left&&(!item[2]||item[2].endsWith('s')===(left>1));
}
function verifiedVessel(s,part){
  return reserved.test(part)?heldContents(s,part):heldBowl(s,part);
}
function preserved(s,part){
  return preserve.test(part)&&verifiedVessel(s,part);
}
// A player can earmark proceeds they actually pocketed. A reference to
// something they saw, or coins still sitting in the bowl, is insufficient.
const acquired='(?:i|we) (?:just |already |previously )?(?:found|picked up|collected|gathered|pocketed|took|retrieved|fished out)';
const origin='(?:from|out of|in|among|by|at) the (?:reeds|valley|(?:clay |cracked |cracked clay )?bowl|water|waterline)';
const pickup='(?:that |which )?'+acquired+'(?: earlier)?(?: '+origin+')?';
const proceeds='(?:the|those|my|our) (?:'+numeral+'(?: (?:old )?(?:coins|crowns))?|(?:old )?(?:coins|crowns)) '+
  '(?:'+pickup+'|'+origin+')';
const foundMoney=new RegExp('^(?:'+hand+' '+collector+' '+proceeds+'|'+
  hand+' (?:over )?'+proceeds+' '+receiver+'|(?:pay|cover|settle) '+fare+' (?:with|using) '+proceeds+
  ')(?: now| for (?:passage|the crossing|'+fare+'))?$');
const budget=new RegExp('^(?:(?:my|our|the|this|that) (?:find|haul|windfall|discovery|loot|new coins)|what '+acquired+') '+
  '(?:should|ought to|can|will|would) (?:cover|settle|match|pay for) (?:the|his|their|gorren\x27s) '+
  '(?:price|charge|fee|fare|toll|crossing)(?: exactly| nicely| in full| perfectly)?[.!] ');

function verifiedProceeds(s,found=price){
  const {baseline,events}=s.memory??{};
  let balance=baseline?.gold,taken=baseline?.flags?.crownsTaken;
  if(!Number.isSafeInteger(balance)||taken!==0||!Array.isArray(events))return false;
  for(const event of events){
    if(!Array.isArray(event?.changes))return false;
    const gain=event.changes.find(c=>c.field==='gold');
    const removal=event.changes.find(c=>c.field==='flags.crownsTaken');
    if(!gain&&!removal)continue;
    if(event.kind!=='world-change'||event.scene!=='valley'||!event.entities?.includes('valley.coins')||
       gain?.before!==balance||removal?.before!==taken||!Number.isSafeInteger(gain.after)||
       !Number.isSafeInteger(removal.after)||gain.after<=balance||gain.after-balance!==removal.after-taken)return false;
    balance=gain.after;
    taken=removal.after;
  }
  return taken===s.flags.crownsTaken&&taken<=BIBLE.rules.reedCrowns&&balance===s.gold&&
    taken>=found&&balance-taken>=price-found;
}

// A purse remark can frame a subsequent payment. Check exact balances
// against live money and comparative claims against recorded gains.
const balances='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen'.split(' ');
function matchesBalance(s,quantity){
  const total=/^\d/.test(quantity)?Number(quantity):balances.indexOf(quantity);
  return total===s.gold;
}
const balanceLead=/^(.+?)[.;!,] (?:so )?(.+)$/;
const holding=/^(?:(?:i|we)(?:(?:'ve| have) (?:now )?got| (?:now )?(?:have|got|carry|hold))|(?:my|our) (?:purse|pouch|pocket) (?:now )?(?:holds|contains|has)) (.+?)(?: in (?:my|our) (?:purse|pouch|pocket))?(?: now)?$/;
const increased=/^(?:(?:a little|a bit(?: of)?|a few|some|slightly) )?(?:more|extra) (?:money|cash|coins|crowns|gold)$/;
const sufficient=new RegExp('^enough(?: (?:money|cash|coins|crowns|gold))? (?:for|to (?:cover|pay)) '+fare+'$');
function balanceOrder(s,text){
  const parts=balanceLead.exec(text);
  if(!parts)return null;
  const sum=holding.exec(parts[1])?.[1];
  if(!sum)return null;
  const exact=/^([a-z]+|\d{1,4}) (?:coins?|crowns?)$/.exec(sum);
  if(exact)return matchesBalance(s,exact[1])?parts[2]:null;
  if(sufficient.test(sum))return s.gold>=price?parts[2]:null;
  const gain=s.flags.crownsTaken;
  return increased.test(sum)&&gain>=(sum.startsWith('a few ')?2:1)&&verifiedProceeds(s,gain)?parts[2]:null;
}

// Bind both sums to their own sources before splitting on "and". Coins
// inside a carried bowl do not contribute to either spendable balance.
const share='(?:(?:loose|old) )?(?:(?:one|1)(?: (?:old |loose )?(?:coin|crown))?|(?:two|2)(?: (?:old |loose )?(?:coins|crowns))?|coin|crown)';
const collected='(?:(?:the|that|those|my|our) )?'+share+' '+pickup;
const personal='(?:'+share+'(?:'+source+'| of (?:mine|ours|(?:my|our) own(?: (?:coins?|crowns?))?))|(?:my|our) (?:own )?(?:one|1|two|2) (?:coins?|crowns?))';
const portion='(?:'+collected+'|'+personal+')';
const splitMoney=new RegExp(' ('+portion+') (?:plus|and|along with|together with|\\+) ('+portion+')(?=[ ,;.!]|$)');
const recovered=new RegExp('^'+collected+'$');
function fullAmount(s,pair){
  const [,first,second]=pair;
  const firstFound=recovered.test(first);
  if(firstFound===recovered.test(second))return false;
  const quantity=part=>/\b(?:two|2)\b/.test(part)?2:1;
  return quantity(first)+quantity(second)===price&&verifiedProceeds(s,quantity(firstFound?first:second));
}
// Accept a player's assent to the collector taking the fee. A bare account
// of what the guard gets is a description, not an instruction to pay.
const assent=/^(?:all right|alright|fine(?: by (?:me|us))?|(?:that )?(?:works for|sounds good to) (?:me|us)|okay|ok|fair enough|agreed|deal|so be it|very well|you win|sure|yes|(?:(?:let's )?call (?:it|that)|(?:you|we)(?:'ve got| have(?: got)?)|(?:it|that)(?:'s| is)) a deal)(?: then)?[,.!:]? /;
const consent=new RegExp('^(?:'+subject+' can have '+funds+'|let '+collector+' have '+funds+'|'+
  '(?:my|our) '+exactCoins+' go to '+collector+')(?: now)?$');
const agreed=new RegExp('^'+subject+' gets '+funds+'(?: now)?$');
function allowsCollection(action,accepted){
  return consent.test(action)||accepted&&agreed.test(action);
}
// Addressed payment can be a direct allocation from the player's purse
// or a present handover of the quoted amount. In both forms require the
// collector as addressee, not just a statement that the player has money.
const addressee='(?:gorren|ogre|bridge guard|tollkeeper|toll collector|big (?:guy|fella|fellow|man))';
const present="here(?:'s| is| are)";
const personalTender='(?:'+present+' )?(?:'+quotedAmount+source+'|'+exactCoins+') (?:for|to) you';
const yourShare='(?:(?:your|the) '+quotedAmount+'|'+exactCoins+')'+purse;
const handover='(?:'+present+'|take|you can have) '+yourShare;
const yours='(?:(?:the|my|our) '+quotedAmount+'|'+exactCoins+')'+purse+' are yours';
const tender='(?:'+personalTender+'|'+handover+'|'+yours+')';
function addressedToCollector(allocation){
  return new RegExp('^(?:'+addressee+'[,!:] '+allocation+'|'+allocation+',? '+addressee+')(?=$|[,;.!] | (?:and|but|then) )');
}
const addressedTender=addressedToCollector(tender);
const shortTender=addressedToCollector(numeral+' (?:for|to) you');
// An offer names the coins and their recipient but cannot spend them.
// A separate, affirmative transfer of those same coins can complete it.
const offeredCoins='(?:'+cash+'|'+quotedSum+')'+purse;
const offer=new RegExp('^offer (?:'+collector+' '+offeredCoins+'|'+offeredCoins+' '+receiver+')$');
const deliver=new RegExp('^(?:hand|give|pass|toss) them (?:over|'+receiver+')$');
const allocated=new RegExp('^'+subject+' gets '+amount+source+'(?: now)?$');
// A collector can be the grammatical subject of a payout. Require the
// named recipient, exact toll and player's own source in the same clause.
// A statement of his usual entitlement alone is not a current order.
const payout=new RegExp('^'+named+' (?:now )?(?:gets|receives|collects|is paid) '+amount+source+
  '(?: (?:right )?now| immediately)?$');
function currentPayout(request,cross){
  return (cross||/\b(?:now|immediately)\b/.test(request))&&!/\byour\b/.test(request)&&payout.test(request);
}
// Resolve an unnumbered price only when the player specifies a monetary
// tender. A story is also a valid way to satisfy Gorren, so the word
// "price" alone cannot decide what the player is giving him.
const currency=/ (?:in|with|using) (?:(?:cold )?hard cash|cash|ready money|hard currency|coins?|crowns)(?= |$)/;
const fromWallet=new RegExp(source+'$');
const quotation="(?:the|his|your|"+named+"'s) (?:full (?:asking )?price|(?:asking|quoted|stated|listed|posted|usual) price|"+
  '(?:going|usual|standard) rate|(?:full|whole|entire|required) (?:amount|sum|cost|rate))';
const collectorsPrice="(?:his|"+named+"'s) (?:price|(?:full )?(?:due|cut|share))";
const passage='the (?:price|cost|charge) (?:of|for) (?:passage|the crossing|crossing the bridge)';
const demand="(?:what|the (?:price|amount|sum)) (?:he|"+named+")(?:(?:'s| is) asking(?: for)?| asks(?: for)?| asked for| charges| quoted)";
const pricedInMoney=new RegExp(' (?:'+quotation+'|'+collectorsPrice+'|'+passage+'|'+demand+')(?= |$)');
// These verbs already specify paying money. An offer to negotiate, an
// intention to save up and a quoted demand convey no such instruction.
const cashVerb=/^(?:pony up|stump up|cough up|shell out|fork over|fork out|ante up) /;
const exactCash=new RegExp('^(?:the |his )?'+quotedAmount+' (?:for|to) (?:'+collector+'|'+fare+'|passage|the crossing)$');
function monetaryFare(clause){
  const order=clause.replace(lead,'');
  const monetary=cashVerb.test(order);
  if(monetary){
    const tender=order.replace(cashVerb,'');
    clause=exactCash.test(tender)?'pay the toll':'pay '+tender;
  }
  if(!pricedInMoney.test(clause))return clause;
  const transfer=clause.replace(currency,'');
  if((!monetary&&transfer===clause&&!fromWallet.test(clause))||currency.test(transfer))return clause;
  // Keep the surrounding verb, actor, recipient and any qualifiers.
  // They must all pass the same checks as a literal toll instruction.
  return transfer.replace(pricedInMoney,' the toll');
}
const local='(?:here(?: on this (?:side|bank))?|this (?:side|bank|end)|(?:on|at) (?:this|the near|the west|my|our) (?:bank|side|end)|at the landing)';
const duration='(?: (?:for )?a (?:little(?: while)?|bit|moment|minute|while)(?: longer| yet)?)?';
const remain=new RegExp("^(?:(?:i|we)(?: will|'ll|'m|'re| am| are)? |let (?:me|us) |let's )?"+
  '(?:(?:stay|remain|linger|pause|hang (?:around|about)|wait)|(?:be )?(?:staying|remaining|lingering|pausing|hanging (?:around|about)|waiting)) (?:right )?(?:put|'+local+')'+
  '(?: for now|'+duration+')(?: though)?$');
const lead=/^(?:please,? )?(?:(?:i|we)(?: will|'ll)? |let's )?(?:now |just |promptly |carefully )?/;
const stronghold='(?:ashen keep|keep|fortress|castle|ruins)';
const keep='(?:the )?'+stronghold;
const farBank='(?:the )?(?:far|other|opposite) (?:side|bank|end)';
const destination='(?:'+keep+'|'+farBank+')';
// The far landing and the keep describe one route. Only fold a
// continuation to that same destination, never a second command.
const sameRoute=new RegExp(' ('+farBank+'),? (?:and then|and|then) (?:straight )?(?:on|onwards?) (?:to|into|towards?) '+keep+'$');
const bridge='(?: (?:the |this |that )?(?:bridge|span|gap))?';
const course='(?:across|over)'+bridge;
// A reason for staying must be nonspecific, local and attached to a
// definite stay. A second instruction needs its own action.
const reason="(?:i|we)(?:(?:'ve| have) (?:still )?got | (?:still )?(?:have|got) )"+
  '(?:something|a few things|one (?:more )?thing|(?:some )?(?:work|business)|unfinished business)'+
  '(?: (?:left )?to (?:do|finish|check(?: out)?|see to|take care of))? (?:right )?'+local;
const unfinished=new RegExp('^'+reason+',? so ');
const trailingReason=new RegExp('^(?:because |since )?'+reason+'$');
const trip='(?:(?:the )?crossing'+bridge+'|(?:going|walking|heading|stepping) '+course+')';
const traverse='(?:cross'+bridge+'|(?:make|take) the crossing)';
const journey='(?:'+traverse+'|(?:go|walk|head|step) '+course+')';
const beforeJourney=new RegExp(' before (?:'+trip+'|(?:i|we) (?:'+journey+'|(?:tackle|attempt|begin|start) the (?:crossing|bridge|span)))$');
const delay=' (?:yet|just yet|for (?:now|later|a while|a bit|a moment)|until later|right now)';
const later=new RegExp("^(?:(?:i|we)(?:'ll| will)? )?(?:"+
  '(?:hold off(?: on)?|put off|delay|postpone|defer|skip|save) '+trip+'(?:'+delay+')?'+
  "|(?:don't|do not|won't|will not) (?:"+journey+'|step (?:onto|on) the (?:bridge|span))'+delay+
  "|(?:(?:i'm|i am|we're|we are) )?(?:not|no|without) "+trip+'(?:'+delay+')?'+
  '|(?:'+journey+'|be (?:along|over|across)|come (?:along|over|across)|follow) (?:later|another time|in (?:a (?:minute|bit|moment|while)|a few minutes)))$');
const catchingUp='(?:(?:get|got|find|found|regain|regained) (?:my|our) bearings|(?:catch|caught) (?:my|our) breath|(?:orient|collect) (?:myself|ourselves))';
const orientation=new RegExp(" (?:to |(?:till|until|while) (?:i|we)(?:'ve| have)? )"+catchingUp+"$| (?:till|until) (?:i'm|we're|i am|we are) ready$");
// Taking in the scenery can explain a pause. A named object to inspect
// or a different vantage point would be a separate request.
const scenery='(?:enjoy|admire|savou?r|take in|soak (?:in|up)|appreciate) (?:the |this |my |our )(?:view|scenery|surroundings|landscape|sights)';
const vantage='(?: (?:from (?:right )?(?:here|(?:this|the near|the west) (?:side|bank|end))|'+local+'))?';
// A brief pause on this bank can defer crossing. A request to heal,
// sleep, or perform another action requires its own resolution.
const pauseLead="^(?:(?:i|we)(?: will|'ll)? |let (?:me|us) |let's )?";
const breather=new RegExp(pauseLead+
  '(?:(?:take|have) a (?:brief |quick |short )?(?:breather|break|rest)|(?:catch|get back) (?:my|our) breath|rest|sit tight)'+
  '(?: (?:right )?'+local+duration+'|'+duration+'(?: (?:right )?'+local+')?)$');
const scenicPause=new RegExp(pauseLead+
  '(?:(?:pause|stop|linger|wait|stay)(?: '+local+')?'+duration+' to |take a (?:moment|minute) to )?'+
  scenery+vantage+duration+'$');
// A preference about where to wait applies only to the follow-up. A
// wish to give money, or to go somewhere, cannot authorize either act.
const preference=/^(?:i|we)(?: (?:want|prefer|intend) to|(?:'d| would) (?:(?:like|prefer) to|rather)) /;
function staying(s,part){
  const text=part.replace(/^(?:but |while )/,'').replace(unfinished,'');
  const pause=text.replace(preference,'').replace(beforeJourney,'');
  if(/\brest\b/.test(pause)&&s.hp!==s.maxHp)return false;
  return remain.test(pause.replace(orientation,''))||breather.test(pause)||later.test(text)||scenicPause.test(text);
}
const move='(?:walk|head|stride|step|make (?:my|our) way|go|hike|travel|move|continue|march|stroll|proceed|run|carry on|get(?: (?:me|us|myself|ourselves))?|take (?:me|us))';
const inverted='(?:straight |right )?'+course+' (?:i|we) (?:go|walk|head|stride|march|run|step)';
const onward=new RegExp('^(?:'+traverse+'|'+inverted+'|'+move+' (?:straight |right |on )?(?:'+course+'|past (?:him|gorren|the ogre)))(?: (?:to|into|towards?|for) '+destination+')?$');
const toKeep=new RegExp('^(?:'+move+'|set (?:off|out)|make tracks) (?:straight |right )?(?:to|into|towards?|for) '+destination+'$');
const departure=new RegExp("^(?:i'm|i am|we're|we are) (?:now )?(?:"+
  '(?:bound|making|setting out) for '+destination+
  '|(?:heading|headed|off|going|walking) (?:straight |right )?(?:(?:for|to|towards?) '+destination+'|'+course+'))$');
const intact='(?: (?:intact|untouched|undisturbed|unspent|safely))?';
const alongside=' with (?:me|us)';
const together=new RegExp('^(?:(?:let|have) '+reserved.source+' (?:travel|ride|go|come)'+intact+
  '(?: '+course+alongside+'|'+alongside+' '+course+')'+intact+
  '|(?:take|bring|carry) '+reserved.source+intact+' '+course+alongside+intact+
  '|'+journey+' with '+reserved.source+intact+
  '|(?:keep|leave) '+reserved.source+intact+' (?:while|as) (?:i|we) '+journey+')$');
function carryingAcross(s,part){
  return heldContents(s,part)&&together.test(part.replace(lead,''));
}
// An announcement that it is time to leave still needs an actual
// crossing verb or a direction to the far side.
const travelLead=/^(?:let us |(?:(?:it's|it is) (?:now )?|now(?:'s| is) the |now )?time (?:for (?:me|us) )?to )/;
// A desired arrival can explain why a player is crossing. Strip it
// only when it names this route and leads into a separate instruction.
const arrivalGoal=new RegExp('^(?:i|we) (?:want|need|hope|aim|plan) to '+
  '(?:be (?:in|inside|at|on)|reach|get (?:to|into|inside)|make it to) (?:that '+stronghold+'|'+destination+')'+
  '(?: (?:by|before) (?:dawn|daybreak|sunrise|noon|sunset|sundown|dusk|dark|nightfall|midnight))?,? so ');
function crossing(part){
  const current=part.replace(/ (?:now|right away|straight away|immediately|without stopping|in (?:one|a single) (?:go|trip)|while (?:we are|we\x27re) (?:even|square))$/,'');
  const text=current.replace(travelLead.test(current)?travelLead:lead,'');
  return onward.test(text)||toKeep.test(text)||departure.test(current);
}

// A settled bill can precede a direction with no verb. Check the
// actual payment and the route rather than trusting a claim of payment.
// This allows travel only. It cannot initiate a second transfer.
const pastFee=/(?:(?:my|our|the) (?:bridge )?(?:toll|fee|fare)(?:'s| is| has been| was) (?:already |just )?(?:settled|paid|covered)|(?:i|we)(?:'ve| have)? (?:just |already )?(?:paid|settled)(?: (?:up|him|gorren|the (?:ogre|toll|fee|fare)))?|(?:he|gorren|the ogre)(?:'s| has) (?:already |just )?been paid)/;
const collectedFee=subject+"(?:(?:'s| has) (?:already |just )?(?:had|got|received|taken|pocketed)| (?:just |already )?(?:had|got|received|took|pocketed)| has) "+
  '(?:his (?:cut|share|due|payment|money)|'+due+')';
const settledLead=new RegExp('^(?:(?:well|okay|all right)[,.!] )?(?:(?:now that|since) )?(?:'+pastFee.source+'|'+collectedFee+')[,.!;] (?:so |then |now )?');
const destinationChoice=new RegExp('^'+destination+'(?: for (?:me|us)| it is|,? please)$');
const noExtra=/[,.!;]? (?:and |but )?(?:no (?:tip|extra|more coins|more crowns)|without (?:a tip|tipping|paying again|paying twice))$/;
function afterPaymentClaim(raw){
  if(typeof raw!=='string'||raw.length>MAX_REQUEST)return null;
  const text=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim().replace(/[.!]$/,'');
  return settledLead.test(text)?text.replace(settledLead,''):null;
}
// This identifies a claim in the player's words only. Neither payment
// nor permission to travel follows from a claim.
export function acknowledgedToll(raw){
  return afterPaymentClaim(raw)!==null;
}
// A balance check may precede a journey without mentioning the prior
// payment. The route must already be paid and open. A carried amount is
// a constraint on that same move, never an instruction to transfer it.
const directCourse=new RegExp('^(?:(?:'+course+' )?(?:to|into|towards?) '+destination+
  '|(?:across|over) (?:the|this|that) (?:bridge|span))$');
const allCarried=new RegExp(' with (?:everything(?: (?:i|we) (?:carry|have|own))?|all (?:of )?(?:it|that|them)|'+
  'the (?:whole )?lot(?: of (?:it|them|that))?|(?:all )?(?:my|our) (?:gear|belongings|possessions|things))'+intact+'$');
const carriedVessel=new RegExp(' with '+protectedItem+intact+'$');
export function paidJourney(s,raw){
  if(s?.scene!=='bridge'||s.flags?.ogre!=='paid'||s.flags.bridgeApproach!=='west'||
    routeStatus(s,'bridge','fortress')!=='open'||typeof raw!=='string'||raw.length>MAX_REQUEST)return false;
  const text=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim().replace(/[.!]$/,'');
  const vessel=carriedVessel.exec(text);
  if(vessel&&!verifiedVessel(s,vessel[0]))return false;
  const route=vessel?text.slice(0,vessel.index):text.replace(allCarried,'');
  const direction=route.replace(sameRoute,' $1');
  return crossing(direction)||directCourse.test(direction)||destinationChoice.test(direction);
}
export function settledCrossing(s,raw){
  const rest=afterPaymentClaim(raw);
  if(!rest)return false;
  return paidJourney(s,rest.replace(noExtra,'').replace(/,? (?:thanks|thank you)$/,''));
}

function activeToll(s){
  return s?.scene==='bridge'&&s.flags?.ogre==='guarding'&&s.flags.bridgeApproach==='west'&&
    ['landing','clear'].includes(s.flags.ogrePosition)&&routeStatus(s,'bridge','fortress')==='guarded'&&
    Number.isSafeInteger(s.gold)&&s.gold>=0&&s.gold<=9999;
}

// A suggested passage must account for the whole turn. Keep the route
// separate from the fare so a direction can never imply consent to pay.
const settledAccount=new RegExp("^(?:now (?:that )?)?(?:(?:i'm|i am|we're|we are) )?(?:all )?"+
  '(?:square|even|paid up|settled up)(?: with '+collector+')?(?: now)?[.,;!] (?:so |then )?');
const onwardLead=new RegExp('^(?:now )?(?:on|off|onwards?) (?=(?:to|into|towards?) '+destination+'$)');
function crossingRoute(part){
  const route=part.replace(onwardLead,'');
  return directCourse.test(route)||crossing(route)?route:null;
}

// An agreed number must be the live price. A collector addressed in
// that agreement can supply the missing unit in a short reply. Otherwise
// require actual currency or explicit terms, and a known recipient.
const agreement=new RegExp('^(?:('+addressee+')[,!] )?'+numeral+'(?: ('+coins+'))?'+
  '(?: (?:for|as) ('+fare+'|passage|the crossing))? (?:it is|then|is fair|is fine)'+
  '(?:, ('+addressee+'))?[.!;] (.+)$');
const tenderDelivery=new RegExp('^(?:(i|we) )?(?:now |just )?(?:hand|pass|give|toss|slide) (?:it|them) (?:over|('+receiver+'))'+purse+'$');
const hangBack=new RegExp('^hang back (?:right )?'+local+'(?: for now|'+duration+')$');
function agreedDelivery(terms,action){
  const [,prefix,unit,fee,suffix]=terms;
  if(prefix&&suffix)return false;
  const addressed=prefix||suffix;
  if(!addressed&&!unit&&!fee)return false;
  // A bare imperative addressed to Gorren could ask him to surrender
  // something. Bind the payer or require a transfer to the collector.
  const delivery=tenderDelivery.exec(action);
  if(!delivery)return false;
  const [,payer,recipient]=delivery;
  return !!recipient||!!payer&&!!(addressed||fee);
}

// The number after "out of my" describes the whole balance. Validate
// it before checking the separate debit with the normal transfer rules.
// Two bare numbers need a currency unit or an identified quoted sum.
const balanceSource=new RegExp(' (?:out of|from|of)'+personalSource+
  '(?:balance of )?([a-z]+|[1-9]\\d{0,3})(?: (coins|crowns))?(?= |$)');
const debitObject=new RegExp(' '+due+'(?= |$)');
const bareDebit=new RegExp(' '+numeral+'(?= |$)');
function balanceDebit(s,action){
  const balance=balanceSource.exec(action);
  if(!balance||!matchesBalance(s,balance[1])||/\byour\b/.test(action))return false;
  const transfer=action.replace(balanceSource,' from my purse').replace(/^(?:please )?(?:(?:i|we) )?(?:now |just )?/,'');
  if(!debitObject.test(transfer)&&!(balance[2]&&bareDebit.test(transfer)))return false;
  return directTransfer(transfer)||payment.test(transfer);
}

// The delay applies only to a separate journey by the player. The
// payment itself must be an unconditional present transfer.
const deferredTrip=new RegExp("^(?:i|we)(?:'ll| will) (?:"+journey+"|do the crossing|get "+course+")"+
  '(?: (?:to|into) '+destination+')? (?:later|another time|in (?:my|our) own (?:good |sweet )?time|at (?:my|our) leisure|'+
  "when (?:i'm|i am|we're|we are) ready)$");
// An explicit refusal to move limits a present allocation to the guard.
// Only the second clause can qualify the delay. Never strip a time or
// condition from the handover itself.
const noMove=new RegExp("^(?:(?:i'm|i am|we're|we are) not (?:moving|going anywhere|leaving)"+
  "|(?:i|we) (?:won't|will not) (?:move|go anywhere|leave|"+journey+'))(?:'+delay+')?$');
function declinesTravel(next){
  const stay=next.replace(/ though$/,'').replace(/ for the (?:moment|time being)$/,' for now');
  return remain.test(stay)||later.test(stay)||noMove.test(stay);
}
function proposedPayment(s,text){
  const terms=agreement.exec(text);
  const instructions=terms?.at(-1)??text.replace(assent,'');
  const accepted=!terms&&instructions!==text;
  const clauses=instructions.replace(/, though$/,' though').split(/(?:[,;.!] (?:and then |and |but |then )?| (?:and then|and|then|but) )/);
  if(clauses.length>2||clauses.some(part=>!part))return null;
  const [action,next]=clauses;
  if(!terms&&next&&!/\byour\b/.test(action)&&allowsCollection(monetaryFare(action),accepted)&&declinesTravel(next))
    return 'pay_here';
  if(accepted)return null;
  const authorized=terms?agreedDelivery(terms,action):balanceDebit(s,action);
  if(!authorized)return null;
  if(!next||remain.test(next)||hangBack.test(next.replace(lead,''))||later.test(next)||deferredTrip.test(next))return 'pay_here';
  return crossingRoute(next)?'pay_cross':null;
}
export function learnedPassage(s,raw,id){
  if(s?.scene!=='bridge'||s.flags?.ending||typeof raw!=='string'||raw.length>MAX_REQUEST)return null;
  const text=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim().replace(/[.!]$/,'');
  if(id==='go_fortress'){
    const route=crossingRoute(text.replace(settledAccount,''));
    return route&&s.flags?.ogrePosition==='clear'&&paidJourney(s,route)?id:null;
  }
  if((id!=='pay_here'&&id!=='pay_cross')||!activeToll(s)||s.gold<price)return null;
  return proposedPayment(s,text)===id?id:null;
}

// A spoken question can ask about the monetary alternative, or dispute
// a charge on the strength of an alleged earlier payment. Neither form
// authorizes a transfer. Keep the quoted text local to this query.
const askCollector=new RegExp('^(?:(?:i|we) ask '+collector+'|to '+named+')[,:] ');
const listener=new RegExp('^'+addressee+'[,!.:] |, '+addressee+'(?=[?.!]?$)','g');
const courtesy=/^(?:(?:please |just )?(?:humou?r (?:me|us)|indulge (?:me|us)|tell (?:me|us)|curious|checking|out of curiosity|one question|quick question|hypothetically|suppose for a moment)|please)[.!,:]? /;
const closedPurse=/ (?:i|we)(?:'ll| will)? (?:keep|leave) (?:my|our) (?:purse|pouch|wallet) (?:firmly |tightly |securely )?(?:shut|closed)[.!]?$/;
const cashChoice='(?:cash|coins?|crowns|money|the (?:cash|money|coin) option)';
const hypothetical=new RegExp('(?:if|suppose|say) (?:i|we) (?:(?:go|went|opt|opted) (?:with|for) '+cashChoice+
  '|(?:choose|chose|use|used) '+cashChoice+'|(?:pay|paid) (?:(?:in|with) '+cashChoice+'|'+fare+'))');
const premise=new RegExp('^'+hypothetical.source+',? |,? '+hypothetical.source+'$');
const costOfIt=/(?:how much|what) (?:would|will|does) (?:that|this|it) (?:cost(?: (?:me|us))?|set (?:me|us) back|run (?:me|us))/;
const charge=/how (?:much|many (?:coins|crowns)) (?:would|will|do) (?:(?:i|we) (?:pay|owe|owe you|lose|spend|have left)|you charge(?: (?:me|us))?)/;
const difference=/how much (?:lighter|poorer) (?:would|will) (?:i|we|my purse|our purse) be/;
const impact=/(?:how (?:much of|big|large) a dent|what (?:sort of |kind of )?(?:a )?dent) (?:would|will|does) (?:that|this|it) (?:put|make|leave) in (?:my|our) (?:purse|pouch|wallet|funds)/;
const projectedCost=new RegExp('^(?:'+[costOfIt,charge,difference,impact].map(part=>part.source).join('|')+')$');
const directPrice=new RegExp("^(?:(?:how much|what) (?:is|would be) "+fare+"|what's "+fare+
  '|(?:how much|what) (?:does|would|will) (?:the crossing|passage|it) cost(?: (?:me|us))? (?:in|with) '+cashChoice+')$');
const challengedFee=new RegExp('^(?:'+amount+'(?: again| more)?|'+numeral+' again)\\? ');
const confidence=/^(?:(?:i'm|i am|we are|we're) )?(?:(?:pretty |quite |fairly )?(?:sure|certain)|(?:i|we) (?:think|thought|believe|could swear))(?: that)? /;
const priorPayment=new RegExp("^(?:i|we)(?:'ve| have| had)? (?:already |just )?(?:paid(?: you| him| gorren| "+fare+")?|settled(?: up(?: with (?:you|him|gorren))?| with (?:you|him|gorren)| "+fare+"))(?: already| earlier| before)?[.!?]?$");
export function priceInquiry(s,raw){
  if(!activeToll(s)||typeof raw!=='string'||raw.length>MAX_REQUEST||!raw.includes('?'))return false;
  let text=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim().replace(closedPurse,'');
  text=text.replace(askCollector,'');
  const speech=/^(?:"([^"“”]+)"|“([^"“”]+)”|['‘](.+)')[.!]?$/.exec(text);
  if(speech)text=speech[1]??speech[2]??speech[3];
  text=text.replace(listener,'').replace(courtesy,'').replace(listener,'');
  if(challengedFee.test(text))
    return priorPayment.test(text.replace(challengedFee,'').replace(confidence,''));
  if(!text.endsWith('?'))return false;
  const question=text.slice(0,-1);
  const cost=question.replace(premise,'');
  return directPrice.test(question)||cost!==question&&projectedCost.test(cost);
}

// The price and the question about the resulting balance can be in
// separate sentences. Neither a number nor a request to pay is required.
export function tollProjection(s,raw){
  if(!activeToll(s)||typeof raw!=='string'||raw.length>MAX_REQUEST||!raw.includes('?')||/["“”\x60]/.test(raw))return false;
  const text=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim();
  if(!/\b(?:toll|fee|fare|charge|costs?|price|passage|cross(?:ing)?|across|bridge|past (?:him|you|gorren|(?:this|that|the) (?:big )?(?:guy|fellow|guard|ogre|keeper)))\b/.test(text))return false;
  if(!/\b(?:toll|fee|fare|charge|costs?|price|pay(?:ing)?|paid|coins?|crowns?|money|cash|purse|pouch|pocket|balance|afford|poorer|three|3)\b/.test(text))return false;
  if(!/\b(?:how (?:many|much)|what(?:'s| would| do| will| does| am| is)?|would (?:i|we|that|it)|will (?:i|we|that|it)|can (?:i|we) afford)\b/.test(text)||
     !/\b(?:left(?:over)?|leav(?:e|es|ing) (?:me|us)|remain(?:s|ing)?|balance|change|poorer|spare|afford|in (?:my|our) (?:purse|pocket|pouch))\b/.test(text))return false;
  if(/\b(?:story|tale|already|yesterday|last time|mara|hunter|promise|owe|paid (?:him |you )?earlier|i say|i tell|i said)\b/.test(text))return false;
  return !/(?:^|[.,;!?] | (?:then|and|but) )(?:(?:i|we)(?:'ll| will)? )?(?:please )?(?:pay|hand|give|toss|pass|take|cross|move|go|walk|step|run|look|inspect|show|drop|let's)\b/.test(text);
}

// Having the fare does not grant permission to take it. A correction
// can refer to the money in a second clause without repeating its name.
const possession=new RegExp("^(?:(?:i|we) (?:just |only )?(?:said|told you)(?: that)? )?(?:i|we)(?:'ve got| have got| have| got| can afford| can pay) "+amount+'$');
const refusal=new RegExp("^(?:(?:i|we) )?(?:(?:(?:didn't|did not) (?:say|tell you)|never (?:said|told you))(?: that)? (?:you|he) (?:could|can|should) (?:take|have|get)|(?:won't|will not|refuse to) (?:pay|hand over|give (?:him|you))) (it|them|"+amount+")(?: now| yet| today)?$");
const interruption=new RegExp('^(?:(?:hang on|hold on|hold up|wait|easy|hey|no|slow down)[,!:.]? )?(?:(?:'+addressee+'|friend|sir)[,.!:] )?');
export function withheldToll(s,raw){
  if(!activeToll(s)||typeof raw!=='string'||raw.length>MAX_REQUEST)return null;
  const text=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim().replace(/[!.]$/,'');
  const parts=text.replace(interruption,'').split(/(?:[.;!,] (?:but )?| but )/);
  if(parts.length>2||parts.length===2&&!possession.test(parts[0]))return null;
  const object=refusal.exec(parts.at(-1))?.[1];
  if(!object||parts.length===1&&/^(?:it|them)$/.test(object))return null;
  return {id:'keep_toll',kind:'query',ops:[],label:'Withhold the bridge fee and keep the money',
    answer:'Gorren pulls back his hand. “YOUR COINS, YOUR CALL.” He still guards the crossing.'};
}

export function explicitToll(s,raw){
  if(!activeToll(s)||s.gold<price||
     typeof raw!=='string'||raw.length>MAX_REQUEST||/[?"“”\x60]/.test(raw))return null;
  const text=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim().replace(/[.!]$/,'');
  // Every clause must be consumed. Refusals, quotations, conditions,
  // hypothetical prices, extra operations and repeated payments fall out.
  const opening=text.replace(assent,'');
  const funded=balanceOrder(s,opening);
  const order=funded??opening.replace(budget,'');
  const forecast=!funded&&opening!==order;
  const pair=splitMoney.exec(order);
  if(pair&&(forecast||!fullAmount(s,pair)))return null;
  // A verified pair only supplies the amount. The ordinary payment
  // grammar must still authorize the verb, recipient and every clause.
  const priced=pair?order.replace(splitMoney,' '+price+' coins'):order;
  const sentences=priced.split(/[.;!] /);
  const acts=sentences.filter(line=>!preserved(s,line));
  const limited=acts.length!==sentences.length;
  if(limited&&(sentences.length-acts.length!==1||pair))return null;
  const instructions=(limited?acts.join('. '):priced).replace(sameRoute,' $1');
  const short=!pair&&shortTender.test(instructions);
  const addressed=pair?instructions:instructions.replace(short?shortTender:addressedTender,'pay the toll');
  const clauses=addressed.split(/(?:[,;.!] (?!so )(?:and then |and |then )?| (?:and then|and|then|but) | (?=without crossing\b))/);
  if(clauses.length===1){
    const consequence=addressed.split(/[,;.!]? so /);
    if(consequence.length===2&&payout.test(consequence[0]))clauses.splice(0,1,...consequence);
  }
  if(!pair&&clauses.length>=2&&offer.test(clauses[0].replace(lead,''))&&deliver.test(clauses[1].replace(lead,'')))
    clauses.splice(0,2,'pay the toll');
  if(clauses.length===3&&receipt.test(clauses[1]))clauses.splice(1,2,clauses[1]+' '+clauses[2]);
  if(clauses.length===3&&remain.test(clauses[1])&&scenicPause.test(clauses[2]))clauses.pop();
  if(clauses.length===3&&staying(s,clauses[1])&&trailingReason.test(clauses[2]))clauses.pop();
  if(clauses.length>2||clauses.some(clause=>!clause))return null;
  const [request,followup]=clauses;
  const first=monetaryFare(request);
  const second=followup?.replace(afterReceipt.test(followup)?afterReceipt:settled,'');
  const carry=!!second&&carryingAcross(s,second);
  if(carry&&pair)return null;
  const cross=carry||!!second&&crossing(second.replace(arrivalGoal,''));
  if(second&&!cross&&!staying(s,second))return null;
  // A numeral alone has no unit. Require a second clause that ties
  // this allocation to passage or explicitly acknowledges settlement.
  if(short&&!cross){
    const deferred=second&&(beforeJourney.test(second)||later.test(second)&&/\b(?:cross|crossing|across|bridge|span)\b/.test(second));
    if(!deferred&&second===followup)return null;
  }
  const transfer=first.replace(lead,'');
  if(!limited&&!carry&&!pair&&foundMoney.test(transfer))return verifiedProceeds(s)?{cross}:null;
  if(forecast)return null;
  if(!pair&&allowsCollection(first,opening!==text))return {cross};
  if(!pair&&currentPayout(request,cross))return {cross};
  // A present allocation from the player's own wallet followed by a
  // definite crossing is distinct from a bare account of what he gets.
  if(cross&&(carry||limited)&&!pair&&allocated.test(first))return {cross};
  // Count out a fee from an identified purse only when the player
  // explicitly proceeds or describes the next step after settlement.
  if(countFare.test(transfer)&&(cross||second!==followup))return {cross};
  if(!payment.test(transfer)&&!directTransfer(transfer)&&!(countFor.test(transfer)&&(cross||funded)))return null;
  return {cross};
}
