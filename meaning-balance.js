// Resolve a *further* withdrawal from the three-crown find. A remembered
// transfer requires both sides of the transaction in the same world event.
// Neither a reported quantity nor a change in the purse alone is evidence.
import {MAX_REQUEST} from './campaign.js';
import {reservesFunds} from './action-contracts.js';
import {remaining} from './region-rules.js';
import {recentMeaning} from './meaning-memory.js';
import {getSceneAffordances,getSceneEntity} from './world-affordances.js';

export function priorTransfers(s){
  const f=s?.flags;
  if(!f?.reedsInspected||!Number.isInteger(f.crownsTaken)||f.crownsTaken<1||remaining(f)<1||
     f.bowlTaken!==s.inventory.includes('Cracked clay bowl')||(!f.bowlTaken&&s.scene!=='valley'))return null;
  let taken=0;
  for(const event of s.memory?.events??[]){
    const pile=event.changes.find(c=>c.field==='flags.crownsTaken');
    if(!pile)continue;
    const purse=event.changes.find(c=>c.field==='gold');
    if(event.turn>s.turn||!event.entities.includes('valley.coins')||
       !event.resolvedAction?.split('; ').includes('take valley.coins')||
       pile.before!==taken||pile.after<=taken||!purse||purse.after-purse.before!==pile.after-taken)return null;
    taken=pile.after;
  }
  return taken&&taken===f.crownsTaken?taken:null;
}

const number=word=>({one:1,two:2,1:1,2:2})[word];
const past=/^(?:i|we)(?:'ve| have)? (?:already |previously )?(?:took|taken|pocketed|collected|got|grabbed|stashed) (one|two|1|2)(?: (?:old )?(?:crowns?|coins?))?(?: earlier| already| before)?$/;
const shortfall=/^(?:my|our|the) (one|two|1|2) (?:loose |spare |old |collected )?(?:finds?|crowns?|coins?|pieces?) (?:(?:won't|will not|can't|cannot|don't|doesn't) (?:cover|satisfy|pay for) (?:that|it|him|the (?:fee|fare|toll|price|crossing))|(?:aren't|isn't|won't be|are not|will not be) enough)$/;
const order=/^(?:please )?(?:(?:i|we)(?:'ll| will)? |let's )?(?:(?:now|just|only|also|finally|quietly|carefully) )?(pocket|take(?: out)?|grab|pull|pick up|pick out|extract|retrieve|tuck|slip|slide|put|pop|move|transfer|pluck|fish|scoop|collect|stash|stow|snag|claim|remove|lift out|dig) (?:just |only |exactly )?(.+)$/;
const purse=/ (?:in|into|to) (?:my|our) (?:money |coin )?(?:pouch|wallet|purse|pocket|pockets|funds|spending money)$/;
const source=/ (?:from|out of|from inside) (the|that|this|my|our) (?:clay |cracked |little |small |old |ceramic |earthenware ){0,3}(bowl|dish|vessel|pottery|container|crock|cup|souvenir|keepsake|find)$/;
const indefinite=/^((?:one|1|two|2) (?:more|extra|additional|further)|another(?: (?:one|two|1|2))?|an (?:extra|additional)|a further)(?: (?:old )?(coin|crown|piece|coins|crowns|pieces)| of (?:them|these|those)(?: (?:little |old |shiny |gold |gleaming )?(?:coins|crowns|pieces|ones|things|beauties|finds))?)?$/;
const ordinal=/^(?:a |the |that |this )?(second|third|2nd|3rd|last|final|lone|remaining)(?: (?:old )?(?:coin|crown|piece|one))?$/;
const rest=/^(?:the (?:rest|remainder)(?: of (?:them|the (?:coins|crowns)))?|both of them|(?:both(?: remaining)?|(?:the )?(?:other|last|remaining|final) (?:two|2|pair))(?: (?:old )?(?:coins|crowns|ones|pieces))?|(?:the )?remaining (?:coins|crowns|pieces|ones))$/;
const leaveOne=/^(?:(?:someone|somebody|anyone) else|the next (?:travell?er|person|wanderer)) can have the (?:last|other|remaining|final) (?:one|coin|crown|piece)$|^(?:leave|leaving) (?:the )?(?:other |last |final |remaining )?(?:one|1|a (?:single )?(?:coin|crown))(?: (?:there|alone|behind|untouched|in (?:the |my )?(?:bowl|dish)|where it is))?$/;
const deferred=/^(?:i|we)(?:'ll| will) (?:haggle|bargain|negotiate|decide|talk|count|deal with (?:him|that|it)) (?:later|another time|afterwards|tomorrow)$/;

function furtherCount(relative){
  const count=/\b(?:two|2)\b/.test(relative[1])?2:1;
  return relative[2]&&relative[2].endsWith('s')!==(count>1)?null:count;
}

export function additionalCoins(s,raw){
  if(typeof raw!=='string'||!raw||raw.length>MAX_REQUEST||/[?"“”`]/.test(raw))return null;
  const taken=priorTransfers(s);
  if(!taken)return null;
  const text=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
  const parts=text.split(/(?:[.!;,]+ | and (?=leave |leaving ))/).map(x=>x.replace(/[.!]+$/,''));
  if(parts.at(-1)==='please')parts.pop();
  const total=/^(?:make (?:that|it)|bring (?:that|it|the total) (?:up )?to|that'll be) (a pair|two|three|2|3)(?: (?:coins|crowns))? (?:in|for|into) (?:my|our) (?:wallet|purse|pouch|pocket)(?: (?:from|out of) (?:the|that|this|my) (?:find|stash|bowl|haul|lot|dish))?$/.exec(parts[0]);
  if(total)parts.shift();
  const earlier=past.exec(parts[0])||shortfall.exec(parts[0]);
  if(earlier){
    if(number(earlier[1])!==taken)return null;
    parts.shift();
  }
  const command=order.exec((parts.shift()||'').replace(/^(.*?\b(?:fish|pull|dig|scoop|pluck)) out /,'$1 '));
  if(!command||parts.length>1)return null;
  const [,verb,object]=command;
  const personal=object.replace(/ for (?:me|myself|us|ourselves)$/,'')
    .replace(/ for (?=(?:my|our) (?:money |coin )?(?:pouch|purse|wallet|pockets?)$)/,' into ');
  const from=source.exec(personal.replace(purse,''));
  const to=purse.test(personal.replace(source,''));
  if(!to&&/^(?:put|slide|tuck|slip|pop|transfer|move)$/.test(verb))return null;
  const {reference,received}=recentMeaning(s);
  const focused=['valley.coins','inventory.clay_bowl','valley.bowl'].includes(reference);
  if(from){
    if(/^(?:my|our)$/.test(from[1])&&!s.flags.bowlTaken)return null;
    if(/^(?:souvenir|keepsake|find)$/.test(from[2])&&
       (!s.flags.bowlTaken||received!=='inventory.clay_bowl'||reference&&!focused))return null;
  }
  const amount=personal.replace(purse,'').replace(source,'').replace(purse,'');
  if(!from&&!focused&&!/\b(?:coins?|crowns?)\b/.test(amount))return null;
  const left=remaining(s.flags);
  const position=ordinal.exec(amount)?.[1],relative=indefinite.exec(amount);
  let count;
  if(position){
    // Ordinals refer to the original find, never a fraction of the pile.
    if((/^(?:second|2nd)$/.test(position)?taken!==1:left!==1)||/^(?:a third|a 3rd)$/.test(amount))return null;
    count=1;
  }else if(relative){
    count=furtherCount(relative);
    if(!count)return null;
  }else if(rest.test(amount)){
    if(/\b(?:both|two|2|pair)\b/.test(amount)&&left!==2)return null;
    count=left;
  }else return null;
  if(parts.length&&!deferred.test(parts[0])&&!((leaveOne.test(parts[0])||reservedCoin.test(parts[0]))&&left-count===1))return null;
  if(total&&taken+count!==(/^(?:3|three)$/.test(total[1])?3:2))return null;
  return count<=left&&s.gold+count<=9999?count:null;
}

// Extract only what the player asked for. Discovery, availability, and any
// actual transfer are resolved later against the result of the inspection.
const manualSearch=/^(?:part|spread|separate|search(?: through| among)?|push aside|pull apart|sift through|comb(?: through)?|rummage (?:in|through|among)|root (?:in|through|among)|run my (?:hands|fingers) through) /;
const closeLook=/^(?:inspect|study|examine|investigate|scrutini[sz]e|check(?: out)?|look (?:closely|carefully) (?:at|through|among|between)|peer (?:into|through|between|among)|take a (?:proper|close|closer|careful) look at) /;
const plants=/^(?:(?:the|those|these|that|this|a) )?(?:(?:nearby|thick|tall|dense|waterside|wet) )?(?:(?:edge|clump|stand|fringe|patch|tangle|thicket|mass|cluster|base) of )?(?:the )?(?:reeds|rushes|stalks|stems|reed ?bed|bulrushes|cattails|marsh grass)$/;
const currency=/(?:any |some )?(?:(?:old |loose )?(?:coins|crowns|change|money|cash))/;
const sought=new RegExp(' for '+currency.source+'$');
const found=new RegExp("^(?:if|when) (?:there(?:'s| is| are)|(?:i|we) (?:see|find|spot|uncover|discover|come across|turn up)) "+
  currency.source+'(?: (?:here|there|inside|in there|in them|among them|between them|in the reeds|at the waterline))?$');
const counted=/^(a single|a pair|a couple|a|one|two|three|four|five|six|seven|eight|nine|[1-9])(?: (of )?(?:(?:the |those |these |any )?(?:old |loose )?(coins?|crowns?)|(them|these|those|one)))?$/;
const cardinal={'a single':1,'a pair':2,'a couple':2,a:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9};

// In an allocation the amount for the player and the amount left behind
// constrain each other. Neither the purse balance nor a count of possessions
// describes how many coins to withdraw.
const vesselName='(?:(?:little|small|old|cracked|clay|ceramic|earthenware) ){0,3}(?:bowl|vessel|dish|container|crock|cup|pot)';
const vessel='(?:the|this|that|my|our) '+vesselName;
const personalVessel=new RegExp('\\b(?:my|our) '+vesselName+'\\b');
const namedVessel=new RegExp('\\b'+vessel+'\\b');
const fromVessel=new RegExp(' (?:from|out of|inside|in|of) '+vessel+'$');
const insideVessel=new RegExp(' (?:in|inside|within) '+vessel+'$');
const contents=new RegExp('^'+vessel+"(?:'s (?:contents|coins|crowns|money|change)| of (?:all )?(?:(?:the|its) )?(?:loose |old |remaining )?(?:coins|crowns|money|cash|change))?$");
const toSelf=/ (?:(?:go(?:es)? )?(?:straight |right )?(?:for|to|into|in) (?:my|our|the) (?:coin |money )?(?:purse|pouch|wallet|pockets?)|for (?:me|myself|us|ourselves))$/;
const assign=/ (?:can|will|shall|should) (?:go|move|be (?:put|tucked|slipped|dropped|moved|transferred)) (?=(?:straight |right )?(?:in|into|to) (?:my|our) )/;
const nested=new RegExp(' (?:(?:still |currently )?(?:left|remaining|sitting|lying|resting|rolling|rattling|jingling|clinking|bouncing|knocking)(?: around| about)? )?(?:(?:inside|within|in|from|out of) (?:it|there|'+vessel+')|inside|within)$');
// In a bound container, "of the ones" and "of them" name the same
// pool. The plural describes that pool, not the amount to withdraw.
const collectFromPool=part=>/^(?:pocket|take|collect) /.test(part)&&nested.test(part);
const describedPool=/ of (?:the|these|those) (?:little |old |loose |shiny |gleaming )?(?:ones|coins|crowns|pieces)$/;
const passing='(?:by|along|this way|through(?: here)?|past(?: here)?)';
const arrival='(?:(?:coming|going|passing|walking|wading|wandering)|(?:who |that )?(?:comes|goes|passes|walks|wades|wanders)|to (?:come|go|pass|walk|wade|wander)) '+passing;
const visitor='the next (?:lucky |passing |weary |poor )?(?:travell?er|person|visitor|wanderer|passerby|soul|finder|adventurer|stranger|pilgrim|fool|explorer)';
// Calling a remainder another person's good fortune reserves a single
// coin. There is no instruction to hand it over or drop the container.
const companion=new RegExp('^(?:leave|leaving) (?:its|the) (?:lone |lonely |last |only |remaining )?(?:companion|mate|partner) '+
  '(?:(?:sitting|resting|lying) )?(?:in|inside|within) '+vessel+'( right here| here)?$');
const reservedCoin=new RegExp("^(?:the|that) (?:last|other|final|remaining) (?:one|coin|crown|piece)(?:'s| is| will be| can be) "+
  "(?:(?:someone|somebody|anyone) else|"+visitor+")'s (?:luck|good luck|fortune|good fortune|windfall|lucky find|prize|share)$");
const futureVisitor='(?:(?:someone|somebody|anyone) else|whoever (?:(?:comes|passes) next|'+arrival+'(?: next)?)|'+visitor+'(?: '+arrival+')?)';
const nextVisitor=new RegExp(' for '+futureVisitor+'$');
const visitorMention=new RegExp('\\b'+futureVisitor+'\\b');
const unmoved=/ (?:(?:can |will )?(?:stay|remain)s?|staying|remaining) (?:put|in place|inside|in there|inside it|where (?:it is|they are))$/;
const stays=new RegExp(' (?:(?:can |will )?(?:stays?|remains?|sits?|staying|remaining|sitting) )?(?:there|behind|in place|untouched|where (?:it is|they are)|(?:in|inside|within) '+vessel+')$');
const setAside=new RegExp('^(?:'+vessel+' (?:stays|remains) (?:put|there|here|in place|where it is)|(?:leave|leaving) '+vessel+' (?:behind|alone|untouched|(?:(?:sitting|lying|resting) )?(?:there|here|in place|where it is|where i found it)))$');
const stillHeld=new RegExp('^(?:(?:keep|keeping|retain|retaining) (?:my|our|both|the) (?:souvenirs|keepsakes|trinkets|belongings|possessions)|'+vessel+' (?:stays|remains) with (?:me|us))$');
// A future use of a retained vessel is separate from the timing of
// the withdrawal. An explicit "empty" also constrains its final balance.
const holdVessel=new RegExp("^(?:(?:i'm|i am|we're|we are) )?(?:keep|keeping|retain|retaining|hold(?:ing)? on ?to|hang(?:ing)? on ?to) "+
  "(?:my|our|the|this|that) ((?:now )?(?:empty|emptied) )?"+vesselName+"(?: for (?:later|later use|another time|another day))?$");
const cashRemainder=/^the (?:rest|remainder|balance) of (?:the |that |this |these |those |its )?(?:old |loose |remaining )?(?:crowns|coins|change|cash|money)$/;
const here=/ (?:right )?here(?: (?:by|beside|next to|at|near) (?:the )?([a-z-]+(?: [a-z-]+){0,3}))?$/;
const accounting=/^(?:time for |a )?(?:quick |little |short |brief )?(?:bookkeeping|accounting|money management|inventory)(?: break| time| pause)?(?: here)?(?: (?:in|at|by) (?:the )?(?:camp|church|chapel|valley|bridge|water|road|tower|woods))?$/;
const allCash=/^(?:all(?: of)?(?: them| that| it)?|everything|(?:the )?(?:rest|remainder|contents)|(?:what(?:'s| is) (?:inside|left))|(?:all |all of )?(?:the |that |these |those |its )?(?:remaining |loose |old )?(?:coins|crowns|cash|change|money|contents)|every (?:last )?(?:coin|crown))$/;
function allocationCount(text,left){
  if(allCash.test(text))return left;
  if(/^both(?: of (?:them|those|these)|(?: remaining)? (?:coins|crowns))?$/.test(text))return left===2?2:null;
  const exact=counted.exec(text.replace(/^all /,''));
  if(!exact)return null;
  const [,quantity,subset,noun,pronoun]=exact;
  const n=cardinal[quantity]??Number(quantity);
  if(text.startsWith('all ')&&n!==left||quantity==='a'&&!noun||pronoun&&!subset||noun&&noun.endsWith('s')!==!!(subset||n>1))return null;
  return n;
}

const eachPocket=/ (?:(?:go(?:es)? )?(?:for|to|in|into) each (?:pocket|of my (?:own )?(?:(two|three|[23]) )?pockets)|per pocket|(?:each|apiece) (?:for|in|into) my (?:own )?pockets)$/;
const transferVerb=/^(?:(?:empty|pour|tip|dump|drain)(?: out)?|put|slip|slide|transfer|move|tuck|stash|drop|sweep|scoop|pocket|take|collect) /;
const focusedFind=s=>['valley.coins','valley.bowl','inventory.clay_bowl'].includes(recentMeaning(s).reference);
const poolSite=new RegExp(' (?:still )?(?:(?:in|inside|within) (?:it|there|'+vessel+')|inside|within)$');
const poolHolder=new RegExp('^(?:does )?(?:it|'+vessel+') (?:still )?(?:holds?|contains?|have|has) ');
// The player may check the size of the pool before giving an independent
// order. A stated subtotal must match the observed contents exactly. Never
// use the question's number as the quantity to move.
function checksContents(s,question,left){
  if(!namedVessel.test(question)&&!focusedFind(s))return false;
  const check=question.trim().replace(/,? (?:yes|yeah|right|correct|is that right|is that correct|isn't there|aren't there)$/,'');
  if(!poolSite.test(check)&&!poolHolder.test(check)&&!/\b(?:left|remain|remaining|remains)\b/.test(check))return false;
  const quantity=check.replace(poolHolder,'')
    .replace(/^(?:there (?:are|is)|there's|(?:there )?should (?:still )?be|(?:are|is) there|do (?:i|we) (?:still )?have) /,'')
    .replace(/^(?:still|exactly|just) /,'')
    .replace(poolSite,'').replace(/ (?:are |is )?(?:still )?(?:left|remaining|remain|remains)$/,'');
  if(/^how many(?: (?:old |loose )?(?:coins|crowns))?(?: are(?: there)?)?$/.test(quantity))return true;
  return counted.test(quantity)&&allocationCount(quantity,left)===left;
}

// A desired purse balance includes money from every source. An explicit
// order to make up the difference must name a reachable source as well.
// No withdrawal is implied by the desire or by a balance inquiry alone.
const balances='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const totalCash='(?:a round |an even |exactly |a total of )?([1-9][0-9]{0,3}|'+balances.join('|')+')(?: (?:spendable |loose )?(?:crowns|coins))?';
const ownPurse='(?:my|our) (?:money |coin )?(?:purse|pouch|wallet|pockets?)';
const inPurse=totalCash+' in '+ownPurse;
const targetPurse='(?:bring|get|raise|bump|top up) '+ownPurse+'(?: balance)? (?:up |back )?to '+totalCash;
const desiredPurse=new RegExp("^(?:(?:i|we)(?:'d like| would like| want| need| aim for)(?: to have| to end up with)?|make (?:it|that)) "+inPurse+'$');
const heldSource="(?: (?:that |which )?(?:(?:i(?:'m| am)|we(?:'re| are)) (?:lugging|holding|carrying|hauling)(?: around)?|(?:i|we) (?:carry|have with (?:me|us))))?";
const shortOrder="(?:so |then )?(?:please )?(?:(?:i|we)(?:'ll| will)? )?(?:take|pull|fish|scoop|dig|extract|transfer|withdraw|pocket|collect|pour|tip|move)(?: out)? "+
  "(?:(?:just |only )?(?:enough(?: (?:coins|crowns))?|what (?:i|we) need)|the (?:difference|shortfall|balance)) "+
  "(?:out of|from|from inside) "+vessel+'('+heldSource+')';
const makeUp=new RegExp('^'+shortOrder+"(?: to (?:(?:get|bring|take) (?:me|us) there|make up the difference|reach (?:that|the) (?:target|total)|top (?:it|me|us) up))?$");
const specifiedTotal=new RegExp('^'+shortOrder+' to (?:'+targetPurse+'|(?:leave (?:me|us)|end up) with '+inPurse+')$');
// Only the goal parser may turn a difference into a count. In its
// absence the fallback must never treat "crowns" as the whole pile.
const beyondPile=new RegExp('\\b(?:'+balances.slice(4).join('|')+'|[4-9]|[0-9]{2,}) (?:spendable |loose |old )?(?:crowns?|coins?|in '+ownPurse+')\\b');
// Likewise, a referenced pool with an unresolved owner or a relative
// selection may not fall back to the amount available in our own bowl.
const otherOwner=new RegExp("\\b(?:his|her|their|your|[a-z]+'s) "+vesselName+"\\b");
// A reserved "other one" is not the object of a pickup. Require a
// pickup verb for those ordinary descriptions of the retained count.
const memberCue=/\b(?:stragglers?|holdouts?|leftovers?|odd one out|(?:take|pocket|grab|pick up|collect|snag|stash|stow|retrieve|have) (?:the|that|this) (?:(?:other|last|lone|final|remaining) one|one left behind))\b/;
// Only after the precise orders have failed. A second, unresolved count
// must not make the fallback pick up the vessel instead of the contents.
export function unboundRemainder(text){
  if(!memberCue.test(text))return false;
  return /\b(?:one|two|three|[123]|both|pair|couple|a (?:single )?(?:coin|crown)|another|the other)\b/.test(text.replace(memberCue,''));
}
export function unboundBalance(text){
  // An unresolved allocation must not fall back to the first number.
  if(visitorMention.test(text))return true;
  // A second count in another clause cannot rescue a rejected group
  // reference or make a reported order into the player's own choice.
  if(memberCue.test(text)||
     /\b(?:rumou?r|word is|they say|i heard|i hear|mara says|gorren says)\b/.test(text))return true;
  // A rejected partitive contains two numbers. Do not let the legacy
  // count fallback ignore a destination, agreement or denominator.
  if(/\b(?:one|two|[12]|a pair) (?:out )?of (?:the |these |those )?(?:remaining )?(?:two|three|[23])\b/.test(text)&&
     /\b(?:goes|go|joins?)\b/.test(text))return true;
  return otherOwner.test(text)||/\bof (?:the|those|these) (?:little |old |loose |shiny |gleaming )?ones\b/.test(text)||
    beyondPile.test(text)||/\b(?:(?:is|are) all (?:i|we|she|he|they|you|mara|gorren) (?:want|intend|mean)s? to|enough|the (?:difference|shortfall|balance)|top up|what (?:i|we) need|purse balance|wallet balance)\b/.test(text);
}
// A remark about the purse can motivate a further withdrawal. Require a
// verified current balance and a new imperative, never a speculative price.
const aside=new RegExp('^(?:(?:un)?lucky (?:number )?'+totalCash+'|'+inPurse+')'+
  '[?!.,] (?:overrated|bad luck|not enough|too few|too little|hardly enough|a bad omen|an unlucky number|not my lucky number)[.!,] ');
function withdrawalText(s,raw){
  const text=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
  const lead=aside.exec(text);
  if(!lead)return text;
  const current=lead[1]||lead[2];
  const balance=/^[0-9]/.test(current)?Number(current):balances.indexOf(current);
  const act=text.slice(lead[0].length);
  return balance===s.gold&&order.test(act)&&!act.includes('?')?act:text;
}

function purseWithdrawal(s,parts){
  if(parts.length===1&&parts[0].includes(' so '))parts=parts[0].split(' so ');
  const desired=parts.length===2&&desiredPurse.exec(parts[0]);
  const transfer=desired?makeUp.exec(parts[1]):parts.length===1&&specifiedTotal.exec(parts[0]);
  if(!transfer||transfer[1]&&!s.flags.bowlTaken)return null;
  const amount=desired?desired[1]:transfer[2]||transfer[3];
  const goal=/^[0-9]/.test(amount)?Number(amount):balances.indexOf(amount);
  return goal-s.gold;
}

// A target for the proceeds of a find is distinct from both the amount
// to withdraw now and the balance of the entire purse. Only subtract
// witnessed transfers from this source, never other carried possessions.
const subtotalSource=new RegExp(' (?:from|out of) (?:'+vessel+'|(?:the|this|that|my|our) (?:find|haul|lot|stash|pile|cache))\\b');
const subtotalDestination=/ (?:in|for|into|to) (?:my|our) (?:money |coin )?(?:pouch|wallet|purse|pockets?)\b/;
const subtotalMarker=/ (?:altogether|in total|in all|all told|overall)\b/;
const subtotalOrder=/^(?:make (?:that|it|(?:my|our|the) (?:total|tally))|(?:bring|bump|raise|increase) (?:that|it|(?:my|our|the) (?:total|tally)) (?:up )?to) (?:a total of |exactly )?/;
function targetWithdrawal(s,part){
  const from=subtotalSource.exec(part)?.[0];
  if(!from||!namedVessel.test(from)&&!focusedFind(s))return null;
  const order=part.replace(subtotalSource,'').replace(subtotalDestination,'').replace(subtotalMarker,'');
  const action=subtotalOrder.exec(order);
  if(!action&&!(subtotalMarker.test(part)&&/^(?:pocket|collect|take) /.test(order)))return null;
  if(action&&!subtotalDestination.test(part)&&!/\b(?:total|tally)\b/.test(order))return null;
  const quantity=order.replace(action?subtotalOrder:/^(?:pocket|collect|take) /,'');
  if(!counted.test(quantity))return null;
  const taken=priorTransfers(s);
  if(!taken)return null;
  // A subsequent debit leaves the provenance of spendable coins unclear.
  const first=s.memory.events.findIndex(e=>e.changes.some(c=>c.field==='flags.crownsTaken'));
  if(s.memory.events.slice(first).some(e=>e.changes.some(c=>c.field==='gold'&&c.after<c.before)))return null;
  const goal=allocationCount(quantity,remaining(s.flags));
  return goal>taken?goal-taken:null;
}

// In a short allocation the source may frame the quantity or come after
// the destination. Move only a complete source next to an exact amount.
const onlySource=new RegExp('^(?:out of|from) '+vessel+'$');
const sourceFirst=new RegExp('^((?:out of|from) '+vessel+') ');
const sourceLast=new RegExp(' ((?:out of|from) '+vessel+')$');
function orderedShare(part){
  const from=sourceFirst.exec(part)||sourceLast.exec(part);
  if(!from)return part;
  const order=part.replace(from[0],'');
  const to=toSelf.exec(order)?.[0];
  if(!to||!/^ (?:for|to|into|in) (?:my|our) /.test(to))return part;
  const quantity=order.slice(0,-to.length);
  if(!counted.test(quantity)&&!/^both(?: (?:coins|crowns))?$/.test(quantity))return part;
  return quantity+' '+from[1]+to;
}

function pocketAmount(s,part,left,reserve,checked,vesselKept){
  // A landmark qualifies an order at the current site only. A nearby
  // route, a carried item or a future destination is not that landmark.
  const site=here.exec(part);
  if(site){
    part=part.slice(0,site.index);
    if(!toSelf.test(part)||site[1]&&!getSceneAffordances(s).entities.some(e=>e.visible&&e.id.startsWith(s.scene+'.')&&
       (e.kind==='object'||e.kind==='cover')&&e.aliases.includes(site[1])))return null;
  }
  if(!checked&&subtotalSource.test(part)&&(subtotalMarker.test(part)||/^(?:make|bring|bump|raise|increase) /.test(part)))
    return targetWithdrawal(s,part);
  if(checked){
    part=part.replace(/^(?:gently|carefully|just|only) /,'');
    if(!transferVerb.test(part)||!part.startsWith('pocket ')&&!purse.test(part))return null;
  }
  part=part.replace(assign,' ');
  const shares=eachPocket.exec(part);
  if(shares){
    // There is no assumed pocket count. A precise remainder fixes the
    // withdrawal, which must divide into at least two whole equal shares.
    if(!Number.isInteger(reserve))return null;
    const amount=part.replace(eachPocket,'').replace(/^(?:put|slip|slide|move|tuck|drop) /,'').replace(fromVessel,'');
    if(!counted.test(amount))return null;
    const perPocket=allocationCount(amount,left),credit=left-reserve;
    if(!perPocket||credit<2*perPocket||credit%perPocket)return null;
    if(shares[1]&&credit/perPocket!==(cardinal[shares[1]]??Number(shares[1])))return null;
    return credit;
  }
  if(!checked){
    const selected=directedShare(s,part,left);
    if(selected)return selected;
  }
  const destination=toSelf.exec(part)?.[0];
  if(!destination&&!part.startsWith('pocket ')&&!collectFromPool(part))return null;
  const transfer=part.replace(toSelf,'');
  const pouring=/^(?:empty|pour|tip|dump|drain)(?: out)? /.test(transfer);
  if(pouring&&!/^ (?:straight |right )?(?:into|in|to) /.test(destination))return null;
  const target=transfer.replace(transferVerb,'')
    .replace(/^(?:just |only |exactly )/,'');
  if(pouring&&contents.test(target))return checked?null:left;
  if(reserve===null&&target===transfer&&/^ for (?:me|myself|us|ourselves)$/.test(destination))return null;
  // A pronoun can refer to the vessel in the question or the last
  // observed find. Describing the contents does not request an inspection.
  const location=nested.exec(target)?.[0];
  if(location&&!namedVessel.test(location)&&!checked&&!focusedFind(s))return null;
  const selection=target.replace(location?nested:fromVessel,'');
  if(selection==='everything'&&selection===target)return null;
  if(cashRemainder.test(selection))
    return !checked&&priorTransfers(s)&&(vesselKept||namedVessel.test(target)||focusedFind(s))?left:null;
  const amount=location?selection.replace(describedPool,' of them'):selection;
  const described=amount.replace(/^(another|one more|one extra|an extra|a further) (?:shiny|gleaming|glinting|bright|golden) (one|coin|crown)$/,(_,n,item)=>n+(item==='one'?'':' '+item));
  if(described!==amount&&!namedVessel.test(target)&&!focusedFind(s))return null;
  const relative=indefinite.exec(described);
  if(relative)return (!pouring||/^(?:pour|tip) /.test(transfer))&&priorTransfers(s)?furtherCount(relative):null;
  if(checked&&!counted.test(amount))return null;
  const n=allocationCount(amount,left);
  return /^(?:empty|drain) /.test(transfer)&&n!==left?null:n;
}

// A later instruction can refer to an exact selection. A bare pronoun
// must agree with the count and cannot skip over a different subject.
const withFunds=/ (?:in with|with|to) (?:the rest of )?(?:my|our) (?:other |own |spending |loose )?(?:money|cash|coins|crowns|change|funds|gold)$/;
// In "one of the two", only the first count moves. The second
// identifies the accessible pool. Check both before applying any reserve.
const partitive=/^(one|two|[12]|a pair) (?:out )?of (?:the |those |these )?(?:remaining )?(two|three|[23])(?: (?:remaining |old )?(?:coins|crowns))?$/;
function directedShare(s,part,left){
  const order=part.replace(/ (join|joins) (?=(?:my|our) )/,(_,verb)=>verb==='joins'?' goes in with ':' go in with ');
  const move=order.replace(withFunds.test(order)?withFunds:purse,'');
  if(order===move)return null;
  const motion=/ (go|goes)(?: straight| right)?$/.exec(move);
  if(!motion)return null;
  const source=move.replace(motion[0],'');
  const split=partitive.exec(source.replace(fromVessel,''));
  if(!split||!namedVessel.test(source)&&!focusedFind(s))return null;
  const credit=cardinal[split[1]]??Number(split[1]);
  const pool=cardinal[split[2]]??Number(split[2]);
  if(pool!==left||credit>=pool||s.flags.crownsTaken&&!priorTransfers(s))return null;
  if(split[1]!=='a pair'&&(motion[1]==='goes')!==(credit===1))return null;
  return credit;
}

// The destination can come first. In either order an overt motion
// verb and matching pronoun are required to act on a previous selection.
const destination='(?:straight |right )?(?:in|into|to) (?:my|our) (?:coin |money )?(?:purse|wallet|pouch|pockets?)';
const directed=new RegExp('^(?:'+destination+' (it goes|they go)|(it goes|they go) '+destination+')$');
// A bare count and a destination can refer to a just-discovered find.
// Bind figurative descriptions only to the event that revealed the coins.
// Once any are carried, "all I want to keep" could refer to those instead.
const ownDestination=new RegExp('^(?:straight |right )?(?:into|to) '+ownPurse+'$');
const limitedClaim=/^(.+) (?:is|are) all (?:i|we) (?:want|intend|mean) to (?:take|keep|pocket|collect|claim|carry away)$/;
const keepsake=/ (?:for (?:good |extra )?luck|as a (?:keepsake|memento|good luck charm|lucky charm))$/;
function discoveryShare(s,parts,left){
  if(parts.length>2||!parts.length||s.flags.crownsTaken||s.flags.bowlTaken)return null;
  const claim=parts.length===1&&limitedClaim.exec(parts[0]);
  const motion=parts.length===2&&directed.test(parts[1]);
  if(!claim&&!motion&&!(parts.length===2&&ownDestination.test(parts[1])))return null;
  const event=s.memory?.events.at(-1);
  if(!event||event.turn!==s.turn||!event.entities.includes('valley.coins')||!event.changes.some(c=>c.field==='flags.reedsInspected'&&c.before===false&&c.after===true)||
     recentMeaning(s).reference!=='valley.coins')return null;
  const amount=(claim?claim[1]:parts[0]).replace(keepsake,'')
    .replace(/ (?:glint|gleam|sparkle|flash)(s?) of gold$/,' coin$1')
    .replace(/ (?:shiny|gleaming|glinting|golden) (coins?|crowns?)$/,' $1');
  if(!counted.test(amount)||claim&&!/\b(?:crowns?|coins?|of them|of those|of these)$/.test(amount))return null;
  const count=allocationCount(amount,left);
  return motion&&!claimsShare(parts[1],count)?null:count;
}

function claimsShare(part,nearbyCount){
  const order=part.replace(/^(?:then )?(?:i(?:'ll| will)? )?(?:just |only |simply )?/,'');
  const motion=directed.exec(order);
  if(motion)return (motion[1]||motion[2])==='it goes'?nearbyCount===1:nearbyCount>1;
  const move=order.replace(purse,'').replace(withFunds,'');
  const verb=move===order?/^(?:pocket|take|collect|claim|keep|stash|stow|pick up) /:
    /^(?:pocket|put|tuck|slide|slip|drop|pop|move|transfer|stash|stow|add|mix|place|tip|pour) /;
  if(!verb.test(move))return false;
  const object=move.replace(verb,'').replace(/^(?:just |only )/,'');
  if(/^(?:my (?:own )?(?:share|cut|portion|part)|mine)$/.test(object))return true;
  return nearbyCount===1?/^(?:it|this one|that one)$/.test(object):
    nearbyCount>1&&/^(?:them|'?em|these|those|these ones|those ones)$/.test(object);
}
// Adjectives like "lone" count the entire remainder, never one
// arbitrary coin out of several. A remark about where coins belong
// does not itself authorize moving them.
const companions=/ (?:belongs?|should be) with (?:its|their|the) (?:friends|fellows|mates|pals|companions|others)$/;
const singleton=/^(?:the|that|this) (?:last|lone|lonely|sole|only|remaining|final) (?:old )?(?:crown|coin|piece|one)$/;
function declaredAmount(s,part,left){
  const subject=part.replace(companions,'');
  if(nested.test(subject)&&!namedVessel.test(subject)&&!focusedFind(s))return null;
  const selected=subject.replace(nested,'');
  if(singleton.test(selected))return left===1&&priorTransfers(s)?'one':null;
  if(/^both(?: (?:remaining |old )?(?:crowns|coins))?$/.test(selected))return left===2&&priorTransfers(s)?'two':null;
  if(counted.test(selected))return selected;
  const before=/^(?:my (?:share|cut|portion|part)(?: is|'s| will be)|choose|select|pick out|settle on|opt for|go with) /;
  const after=/ (?:for (?:me|myself|my (?:share|cut|portion|part))|(?:is |are )?mine|go(?:es)? to me)$/;
  const enough=/(?:'ll| will| should| would)? (?:do(?: (?:me|us))?(?: (?:just )?(?:fine|nicely))?|suffice|be (?:plenty|enough))(?: for (?:me|us))?$| (?:is|are) (?:enough|plenty|all (?:i|we) need)$/;
  const amount=part.replace(before,'').replace(enough,'').replace(after,'')
    .replace(fromVessel,'').replace(/ of '?em$/,' of them');
  return counted.test(amount)?amount:null;
}

function availableCoins(s){
  const f=s?.flags;
  if(!f?.reedsInspected||!Number.isInteger(s.gold)||s.gold<0||s.gold>=9999||!Array.isArray(s.inventory)||
     !Number.isInteger(f.crownsTaken)||f.crownsTaken<0||!Array.isArray(s.memory?.events)||
     f.bowlTaken!==s.inventory.includes('Cracked clay bowl')||!f.bowlTaken&&s.scene!=='valley')return null;
  const left=remaining(f),coins=getSceneEntity(s,'valley.coins');
  return left>0&&coins?.visible&&coins.capabilities.includes('take')?left:null;
}

// A nickname for the remaining member(s) of a group needs a stronger
// anchor than a numbered coin order. The immediately preceding transfer
// establishes the group, and excluding its vessel disambiguates the target.
const asideVessel='(?:the|that|this) (?:'+vesselName+'|crockery|pottery)';
const declineVessel=new RegExp("^(?:(?:(?:i|we) have )?no (?:use|need) for |(?:(?:i|we) )?(?:don't|do not) (?:need|want|take|pick up) |not |leave )"+asideVessel+'$');
const decision=/^(?:(?:oh|well|alright|okay|fine|right|actually|what the (?:heck|hell)|on second thoughts?)[,.!]+ ){1,2}/;
const loneMember=/^(?:the|that|this) (?:(?:last |lone |remaining |final )?(?:straggler|holdout|leftover)|odd one out|(?:only |last )?one left(?: behind)?|other one)$/;
const groupMembers=/^(?:(?:the|those|these) (?:other|remaining|last|final) (?:ones|two|pair)|(?:(?:the|these|those) (?:two |other |remaining )?|both )(?:stragglers|holdouts|leftovers)|the others)$/;
function remainderPickup(s,text,left){
  if(!s.flags.crownsTaken||s.flags.bowlTaken)return null;
  const parts=text.replace(decision,'').replace(/[.!]+$/,'').split(/(?:[,;.!]+ (?:but |and )?| (?:but|and) )/);
  if(parts.length!==2)return null;
  const skip=parts.findIndex(clause=>{
    const constraint=clause.replace(/ though$/,'');
    return declineVessel.test(constraint)||setAside.test(constraint.replace(/ (?:crockery|pottery)\b/,' bowl'));
  });
  if(skip<0)return null;
  const action=parts[1-skip].replace(asWell,'').replace(/^(?:i|we)(?:'ll| will) have /,'take ');
  const command=order.exec(action);
  if(!command||!/^(?:take|pocket|grab|pick up|collect|snag|stash|stow|retrieve)$/.test(command[1]))return null;
  const target=command[2];
  const matches=left===1?loneMember.test(target)||singleton.test(target):groupMembers.test(target)||rest.test(target);
  if(!matches&&!/^(?:the (?:rest|remainder)(?: of them)?|what(?:'s| is) left(?: over)?)$/.test(target))return null;
  const last=s.memory.events.at(-1);
  return last?.turn===s.turn&&last.scene===s.scene&&last.changes.some(c=>c.field==='flags.crownsTaken')&&
    last.changes.some(c=>c.field==='gold'&&c.after===s.gold)&&
    recentMeaning(s).reference==='valley.coins'?left:null;
}

export function directAllocation(s,raw){
  if(typeof raw!=='string'||!raw||raw.length>MAX_REQUEST||/["“”\x60]/.test(raw))return null;
  const left=availableCoins(s);
  if(!left)return null;
  const f=s.flags;
  const text=withdrawalText(s,raw);
  if(!f.bowlTaken&&personalVessel.test(text))return null;
  const [lead,tail,...extra]=text.split('?');
  const checked=tail!==undefined;
  if(checked&&(!tail.trim()||extra.length||!checksContents(s,lead,left)))return null;
  const orderText=checked?tail.trim().replace(/^(?:then|now|so),? /,''):text;
  const clauses=orderText.split(/\s*(?:[,.!;:—–]+|\band\b)\s*/).filter(Boolean);
  if(accounting.test(clauses[0]))clauses.shift();
  if(!checked&&clauses.length>1&&onlySource.test(clauses[0])){
    const order=clauses[0]+' '+clauses[1];
    const share=orderedShare(order);
    if(share!==order)clauses.splice(0,2,share);
  }
  const creditGoal=checked?null:purseWithdrawal(s,clauses)??discoveryShare(s,clauses,left);
  if(creditGoal!==null)return creditGoal>0&&creditGoal<=left&&s.gold+creditGoal<=9999?creditGoal:null;
  let creditPart=null,reserve=null,container=false,adjacent=false,retained=null;
  for(const clause of clauses){
    if(clause==='please')continue;
    const part=orderedShare(clause.replace(/^(?:please |let me |let's |(?:i|we)(?:'ll| will)? )/,'').replace(/ (?:please|now)$/,''));
    const holding=f.bowlTaken&&holdVessel.exec(part);
    if(holding||(f.bowlTaken?stillHeld:setAside).test(part)){
      if(container)return null;
      container=true;
      retained=holding;
      adjacent=false;
      continue;
    }
    const partner=companion.exec(part);
    if(partner||reservedCoin.test(part)){
      if(reserve!==null||partner&&(left!==2||partner[1]&&f.bowlTaken))return null;
      reserve=1;
      adjacent=false;
      continue;
    }
    // A following transfer can take a location as its source. Explicit
    // instructions to leave the coins there never parse as a selection.
    const pointsBack=clauses.length===2&&!creditPart&&directed.test(clauses[1])&&nested.test(part);
    // A reason for leaving the remainder does not modify the withdrawal.
    // Remove only a terminal aside, and only for the reserve parser.
    const hold=part.replace(keepsake,'')
      .replace(/^let (?=.+ (?:stay|remain) )/,'')
      .replace(/ (?:right|exactly|just|precisely) (?=where (?:it is|they are)$|(?:in|inside|within) )/,' ');
    if(nextVisitor.test(hold)||!pointsBack&&!collectFromPool(part)&&stays.test(hold)||unmoved.test(hold)||/^(?:leave|leaving) /.test(hold)){
      // A future passerby can find coins left on the bank. This is never
      // a gift to another actor or a request to drop carried currency.
      const leaveInPlace=/^(?:leave|leaving) .+ (?:untouched|where (?:it is|they are))$/.test(hold);
      if(reserve!==null||f.bowlTaken&&!insideVessel.test(hold)&&!unmoved.test(hold)&&!leaveInPlace)return null;
      const kept=hold.replace(nextVisitor,'').replace(unmoved,'').replace(stays,'').replace(/(?:'s| is| are)$/,'')
        .replace(/^(?:leave |leaving )?(?:the )?/,'').replace(/^(?:other|last|final)$/,'one')
        .replace(/^(?:other|last|final|remaining) (coin|crown)$/,'one $1')
        .replace(/^(?:other|last|final|remaining) /,'');
      reserve=/^(?:rest|remainder|others)$/.test(kept)?'rest':allocationCount(kept,left);
      if(!reserve)return null;
      adjacent=false;
      continue;
    }
    if(creditPart!==null){
      const share=declaredAmount(s,creditPart,left);
      if(!share||!namedVessel.test(creditPart)&&!/\b(?:coins?|crowns?)\b/.test(creditPart)&&!focusedFind(s))return null;
      if(!claimsShare(part,adjacent?allocationCount(share,left):null))return null;
      creditPart='pocket '+share;
      continue;
    }
    creditPart=part;
    adjacent=true;
  }
  if(!creditPart)return null;
  const credit=pocketAmount(s,creditPart,left,reserve,checked,!!retained);
  if(!credit||credit>left||s.gold+credit>9999||retained?.[1]&&credit!==left)return null;
  if(reserve==='rest'&&credit===left||typeof reserve==='number'&&reserve+credit!==left)return null;
  if(!namedVessel.test(text)&&!/\b(?:coins?|crowns?|money|cash|change)\b/.test(text)&&!focusedFind(s))return null;
  return credit;
}

// Authorize one immediate, local withdrawal without previewing or
// changing state. A search with a contingent pickup is a different act.
// Exact imperatives can use the same destination and remainder checks
// as a pocket order. Do not project a verb across another clause.
const exactPickup=/^(?:(?:please|let me|let's) )?(?:(?:i|we)(?:'ll| will)? )?(?:just |only |now )?(?:take|grab|collect|pick up|pick out|retrieve|extract|claim|stash|stow|snag) (?!(?:out|up) )/;
const exceptCount=/^all (?:but|except) (?:the )?((?:one|two|1|2|a single|a)(?: (?:old )?(?:coins?|crowns?))?)$/;
export function permittedWithdrawal(s,raw){
  if(typeof raw!=='string'||!raw||raw.length>MAX_REQUEST||/["“”\x60]/.test(raw))return null;
  const left=availableCoins(s);
  if(!left||s.flags.crownsTaken&&!priorTransfers(s))return null;
  const f=s.flags;
  const text=withdrawalText(s,raw);
  if(otherOwner.test(text)||!f.bowlTaken&&personalVessel.test(text))return null;
  // An inventory statement, including a bare amount already in the
  // purse, cannot authorize collecting that amount a second time.
  if(/^(?:one|two|three|[123]|a|a single|a couple|a pair|both)(?: (?:old )?(?:coins?|crowns?))? in (?:my|our) (?:coin |money )?(?:purse|pouch|wallet|pockets?)[.!]*$/.test(text))return null;
  const act=text.replace(exactPickup,'pocket ');
  if(/^pocket (?:coins|crowns|change|money|cash|all|everything)[.!]*$/.test(act))return null;
  if(/^pocket (?:one|two|three|[123]|both|a pair|a couple|a single)[.!]*$/.test(act)&&recentMeaning(s).reference!=='valley.coins')return null;
  const explicit=directAllocation(s,text),extra=additionalCoins(s,text);
  if(explicit&&extra&&explicit!==extra)return null;
  let credit=explicit||extra||remainderPickup(s,text,left);
  if(!credit&&act.startsWith('pocket ')){
    const target=act.slice(7).replace(/[.!]+$/,'');
    const amount=target.replace(fromVessel,'');
    const except=exceptCount.exec(amount);
    if(except&&(namedVessel.test(target)||recentMeaning(s).reference==='valley.coins')){
      const reserved=allocationCount(except[1],left);
      if(reserved)credit=left-reserved;
    }else if(target==='them'&&recentMeaning(s).reference==='valley.coins')credit=left;
    else if(act!==text)credit=directAllocation(s,act);
  }
  return Number.isInteger(credit)&&credit>0&&credit<=left&&s.gold+credit<=9999?credit:null;
}

// A suggested pickup supplies no quantity. Bind the share left at the
// source and the share moved to the player independently, then reconcile
// the two against the accessible pool before comparing the proposed ID.
const keepSite=new RegExp(' (?:in|inside|within) (?:there|it|'+vessel+')$| (?:inside|within|in place|put|untouched)$');
const takeSite=new RegExp(' (?:from|out of|from inside) (?:it|there|'+vessel+')$');
const bankSite=/ (?:there|here|behind|at the waterline|(?:by|beside|among) the (?:reeds|rushes))$/;
const stillAt=/ (?:(?:can|will|should|must) (?:stay|remain|sit)|(?:stay|remain|sit)(s?))$/;
const shareDestination=new RegExp(' '+destination+'$');
const shareMove=/^(?:move|put|slip|slide|tip|pour|transfer|drop|tuck|sweep|scoop|place|pop) /;
const shareCollect=/^(?:pocket|take|pick up|collect|grab|stash|stow|withdraw|retrieve) /;
function splitRole(s,clause){
  const part=clause.replace(/^(?:please )?(?:(?:i|we)(?:'ll| will)? |let me |let's )?(?:just |only |carefully )?/,'');
  const toPurse=shareDestination.test(part);
  const moved=part.replace(shareDestination,'');
  const verb=shareCollect.exec(moved)||toPurse&&shareMove.exec(moved);
  if(verb)return {take:true,amount:moved.slice(verb[0].length).replace(takeSite,''),singular:null};
  if(toPurse){
    const motion=part===clause&&/ (go|goes)$/.exec(moved);
    return motion?{take:true,amount:moved.slice(0,motion.index).replace(takeSite,''),singular:motion[1]==='goes'}:null;
  }
  const held=part.replace(keepsake,'');
  if(s.flags.bowlTaken&&bankSite.test(held)&&!keepSite.test(held))return null;
  const onSite=held.replace(keepSite.test(held)?keepSite:bankSite,'');
  const stay=part===clause&&stillAt.exec(onSite);
  if(stay){
    const amount=onSite.slice(0,stay.index).replace(keepsake,'');
    return {take:false,amount,singular:stay[1]===undefined?null:!!stay[1]};
  }
  if(/^(?:leave|keep) /.test(onSite)&&held!==onSite)
    return {take:false,amount:onSite.replace(/^(?:leave|keep) /,'').replace(keepsake,''),singular:null};
  return null;
}
function shareNumber(amount,left){
  const share=partitive.exec(amount);
  if(share){
    const pool=cardinal[share[2]]??Number(share[2]);
    const count=cardinal[share[1]]??Number(share[1]);
    return pool===left&&count<pool?count:null;
  }
  if(!counted.test(amount))return null;
  const count=allocationCount(amount,left);
  return count<=left?count:null;
}
function bindShare(role,left){
  const {amount,take}=role;
  if(/^(?:the (?:rest|remainder)(?: of (?:them|the (?:coins|crowns)))?|what(?:'s| is) left)$/.test(amount))
    return {...role,remaining:true};
  if(/^the (?:others|remaining (?:ones|coins|crowns))$/.test(amount))
    return role.singular?null:{...role,remaining:true,singular:false};
  if(amount==='the remaining')return null;
  const other=/^the (?:other|remaining|last|final)(?: |$)/.test(amount);
  const except=take&&/^all (?:but|except) (?:the )?(.+)$/.exec(amount);
  const quantity=other?amount.replace(/^the (?:other|remaining|last|final) ?/,'').replace(/^(?:coin|crown)?$/,'one'):except?except[1]:amount;
  const count=shareNumber(quantity,left);
  return count?{...role,count:except?left-count:count,remaining:other}:null;
}
const shareBreak=/(?:[.!;,]+ (?:and |but |then )?| (?:and|then) |(?<!all) but )/g;
const visitorClaim=new RegExp('^'+futureVisitor+' (?:gets|can have|can keep|will get|will have|can take) ');
const withVessel=new RegExp('^'+vessel+' and | and '+vessel+'$');
const personalShare=new RegExp(' (?:for (?:me|myself|us|ourselves|'+ownPurse+')|(?:into|to) '+ownPurse+')$');

// A future finder can only claim what remains on site. A coordinated
// vessel belongs to that same clause and contributes nothing to the count.
function visitorRoles(s,text){
  if(s.flags.bowlTaken)return null;
  const breaks=[...text.matchAll(shareBreak)];
  if(breaks.length>2)return null;
  for(const boundary of breaks){
    const a=text.slice(0,boundary.index),b=text.slice(boundary.index+boundary[0].length);
    const [later,now]=visitorMention.test(a)?[a,b]:[b,a];
    if(now.search(shareBreak)!==-1)continue;
    let reserve;
    if(visitorClaim.test(later))reserve=later.replace(visitorClaim,'');
    else if(nextVisitor.test(later))reserve=later.replace(nextVisitor,'').replace(/^(?:leave|leaving) /,'');
    else continue;
    // Merely leaving a dish for someone cannot re-establish a stale
    // referent for a bare number in the player's share.
    if(!namedVessel.test(now)&&!focusedFind(s))continue;
    const explicit=splitRole(s,now);
    const take=explicit||personalShare.test(now)&&{
      take:true,amount:now.replace(personalShare,'').replace(takeSite,''),singular:null
    };
    if(!take?.take)continue;
    return [take,{take:false,amount:reserve.replace(withVessel,''),singular:null}];
  }
  return null;
}
function dividedPickup(s,text,left){
  const order=text.replace(/[.!]+$/,'');
  const roles=visitorMention.test(order)?visitorRoles(s,order):order.split(shareBreak).map(part=>splitRole(s,part));
  if(!roles||roles.length>2)return null;
  let take,keep;
  for(const role of roles){
    const share=role&&bindShare(role,left);
    if(!share||(share.take?take:keep))return null;
    if(share.take)take=share;
    else keep=share;
  }
  if(!take||!keep&&take.remaining&&(!s.flags.crownsTaken||take.count&&take.count!==left))return null;
  const count=take.count??(keep?left-keep.count:left);
  if(!Number.isInteger(count)||count<=0||count>left||take.singular!==null&&take.singular!==(count===1))return null;
  const reserve=left-count;
  if(keep&&(!reserve||keep.count&&keep.count!==reserve||keep.singular!==null&&keep.singular!==(reserve===1)))return null;
  return count;
}
export function learnedWithdrawal(s,raw,id){
  if(!['pocket_1','pocket_2','pocket_3'].includes(id)||typeof raw!=='string'||!raw||raw.length>MAX_REQUEST||
     /[?"“”\x60]/.test(raw)||s?.flags?.ending||reservesFunds(raw))return null;
  const left=availableCoins(s);
  if(!left||s.memory.nextId!==s.memory.events.length+1||s.flags.crownsTaken&&!priorTransfers(s))return null;
  const text=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
  const held=s.flags.bowlTaken;
  const source=getSceneEntity(s,held?'inventory.clay_bowl':'valley.bowl');
  if(!source?.visible||(held?source.owner!=='self':!source.capabilities.includes('take'))||
     otherOwner.test(text)||!held&&personalVessel.test(text))return null;
  // A later source cannot change what an earlier "in there" referred to.
  const named=namedVessel.exec(text);
  const pointer=/\b(?:in|inside|within|from|out of) (?:there|it)\b/.exec(text);
  if(!named||pointer&&pointer.index<named.index){
    const ref=recentMeaning(s).reference;
    if(ref!=='valley.coins'&&(!['valley.bowl','inventory.clay_bowl'].includes(ref)||
       !/\b(?:coins?|crowns?|inside|within|(?:in|from|out of) (?:there|it))\b/.test(text)))return null;
  }
  const count=dividedPickup(s,text,left);
  return count&&s.gold+count<=9999&&id==='pocket_'+count?id:null;
}

// Keep an earlier withdrawal, the vessel and the coins it still contains
// in separate roles. A current purse count can be requested after either
// operation, but only the emptying operation moves money.
const acquired=new RegExp("^(?:that |those |the |these )?(one|two|1|2|both)(?: (?:old )?(?:coins?|crowns?))? "+
  "(?:(?:can|will) (?:stay|remain|sit|jingle|rattle) |(?:is|are) (?:already |still )?(?:sitting |jingling |rattling )?)(?:around |about )?in "+ownPurse+'$');
const ledgers=/^(?:one |a )?(?:last |final |quick |little |brief )?(?:bit of )?(?:bookkeeping|accounting|money management|inventory)(?: first)?$/;
const laterTalk=/ before (?:i|we) (?:haggle|bargain|negotiate|talk|speak|chat) (?:with|to) (.+)$/;
function containerContext(s,lead){
  const future=laterTalk.exec(lead);
  if(ledgers.test(lead.replace(laterTalk,''))){
    if(!future)return true;
    if(s.scene==='bridge')return /^(?:gorren|him|(?:this|that|the) (?:chap|fellow|guy|ogre|guard))$/.test(future[1]);
    return s.scene==='camp'&&/^(?:mara|her|(?:this|that|the) (?:hunter|cook|woman))$/.test(future[1]);
  }
  const paidIn=past.exec(lead)||acquired.exec(lead);
  if(!paidIn||priorTransfers(s)!==(paidIn[1]==='both'?2:number(paidIn[1])))return false;
  const first=s.memory.events.findIndex(e=>e.changes.some(c=>c.field==='flags.crownsTaken'));
  return !s.memory.events.slice(first).some(e=>e.changes.some(c=>c.field==='gold'&&c.after<c.before));
}

const countedPour=/^(pour|tip|empty|drain|dump)(?: out)? (?:all )?(?:the )?(?:remaining )?(one|two|three|[123]) (?:remaining )?((?:old )?(?:coins?|crowns?)) (?=from |out of )/;
const afterBalance=/(?:[.!;,] |,? (?:and then|and|then) )(?:(?:tell me|show me|check|report|count|tally|give me|what's|what is) (?:my|our|the) (?:new |current |updated |resulting )?(?:purse |wallet )?(?:balance|total)|how (?:much|many (?:coins|crowns)) (?:do (?:i|we) have|have (?:i|we) got) in (?:my|our) (?:purse|wallet|pouch))(?: now| afterwards| after that)?[?.!]*$/;
const carryVessel=new RegExp('^(?:take|pick up|carry|bring|lift|hoist|pack|grab|collect) (?:the|this|that) (whole |empty )?'+vesselName+
  '(?: along| away| with me| with us)?(?: with (.+))?$');
function insideCount(phrase,left,taken){
  const group=phrase.replace(/ still (?=(?:inside|in|within)\b)/,' ').replace(nested,'');
  if(group===phrase){
    if(!/^(?:everything|(?:all )?its contents|(?:all )?the (?:coins|crowns))$/.test(group))return false;
  }else if(!/ (?:inside|within|(?:in|inside|within) (?:it|there))$/.test(phrase))return false;
  if(/\bother\b/.test(group)&&!taken)return false;
  if(singleton.test(group))return left===1;
  const amount=group.replace(/^(?:the|these|those|its) /,'').replace(/^(?:other|remaining|last|final) /,'')
    .replace(/^(one|two|three|[123]) remaining /,'$1 ');
  if(/^(?:coins|crowns)$/.test(amount)&&left<2)return false;
  return left>0&&allocationCount(amount,left)===left;
}

// "Have" expresses a new choice only with a first-person commitment.
// A decision to take the vessel too refers to the already recorded
// withdrawal. Preserving its contents cannot authorize a second transfer.
const stillInside=/,? (?:(?:its |the )?(?:contents|coins|crowns) and all|with everything (?:still )?inside(?: it)?)$/;
const keepFull=/[.!;,] (?:no (?:point|use) (?:in )?emptying it|no need to empty it|leave (?:its contents|the coins|the crowns) (?:inside|alone|untouched))$/;
const asWell=/,? (?:too|as well|also)$/;
function intactChoice(s,text,left){
  const request=text.replace(/^(?:actually|on second thoughts?|come to think of it),? /,'');
  const action=request.replace(keepFull,'').replace(stillInside,'');
  const clarified=action!==request;
  const additional=asWell.test(action);
  if(!clarified&&!additional)return false;
  if(!left||s.flags.bowlTaken||additional&&(!priorTransfers(s)||!focusedFind(s)))return false;
  if(left<2&&/\b(?:coins|crowns)\b/.test(text))return false;
  const order=action.replace(asWell,'').replace(/^(?:i|we)(?:'ll| will) have /,'take ')
    .replace(/^(?:i|we)(?:'ll| will)? /,'');
  const carry=carryVessel.exec(order);
  return !!carry&&carry[1]!=='empty '&&!carry[2];
}

export function containerOrder(s,raw){
  if(typeof raw!=='string'||!raw||raw.length>MAX_REQUEST||/["“”\x60]/.test(raw))return null;
  const f=s?.flags;
  if(!f?.reedsInspected||!Array.isArray(s.inventory)||!Number.isInteger(f.crownsTaken)||f.crownsTaken<0||
    f.bowlTaken!==s.inventory.includes('Cracked clay bowl')||!f.bowlTaken&&s.scene!=='valley')return null;
  const item=getSceneEntity(s,f.bowlTaken?'inventory.clay_bowl':'valley.bowl');
  if(!item?.visible||(f.bowlTaken?item.owner!=='self':!item.capabilities.includes('take')))return null;
  const left=remaining(f);
  if(left<0||remaining({...f,reedsSearched:false})!==left)return null;
  const text=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
  const balance=afterBalance.test(text);
  const instruction=text.replace(afterBalance,'').replace(/[.!]+$/,'');
  if(intactChoice(s,instruction,left))return {id:'take_bowl',balance};
  const parts=instruction.replace(/, with /,' with ').split(/[.!;:,] /);
  if(parts.length===2&&containerContext(s,parts[0]))parts.shift();
  if(parts.length!==1||parts[0].includes('?'))return null;
  const act=parts[0].replace(/^(?:please )?(?:(?:i|we)(?:'ll| will)? |let me |let's )?(?:carefully |gently )?/,'');
  const carry=carryVessel.exec(act);
  if(carry){
    if(f.bowlTaken||carry[1]==='empty '&&left!==0||carry[2]&&!insideCount(carry[2],left,f.crownsTaken))return null;
    return {id:'take_bowl',balance};
  }
  if(!left||!namedVessel.test(act)||!purse.test(act)||!/^(?:pour|empty|tip|dump|drain) /.test(act))return null;
  const n=permittedWithdrawal(s,act.replace(countedPour,'$1 $2 $3 '));
  return n===left?{id:'pocket_'+n,balance}:null;
}

export function discoveryTransfer(s,raw){
  if(s?.scene!=='valley'||s.flags.bowlTaken||typeof raw!=='string'||raw.length>MAX_REQUEST||/[?"“”`]/.test(raw))return null;
  const text=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/[.!]+$/,'').replace(/^(?:first|please), /,'');
  // A second description of the same search needn't be a second
  // action. Separate an unpunctuated discovery condition from its
  // transfer only when the entire first part describes finding money.
  const effort=/ and (?:go over|cover|check|search) (?:it|them|the (?:area|patch|spot|lot)) (?:inch by inch|carefully|thoroughly|from end to end)(?=[.!;,] | if )/;
  const clauses=text.replace(effort,'').split(/\s*(?:[.!;,]+|[—–]|\b(?:and|then)\b)\s*| (?=(?:if|when) )/).filter(Boolean);
  if(clauses.length===2){
    const last=clauses[1];
    const boundary=last.split(' ').map((w,i,a)=>a.slice(0,i).join(' ')).find(p=>found.test(p)&&order.test(last.slice(p.length+1)));
    if(boundary)clauses.splice(1,1,boundary,last.slice(boundary.length+1));
  }
  if(clauses.length<2||clauses.length>3)return null;
  const search=clauses.shift().replace(/^(?:first |please )?(?:(?:i|we)(?:'ll| will)? |let's )?/,'')
    .replace(/^(?:carefully|thoroughly|closely|gently) /,'').replace(/ (?:first|thoroughly|properly|closely|carefully|well)$/,'')
    .replace(/^(pull|push) (.+) (apart|aside)$/,'$1 $3 $2');
  const manual=manualSearch.test(search);
  if(!manual&&!closeLook.test(search))return null;
  const object=search.replace(manual?manualSearch:closeLook,'').replace(sought,'');
  if(!plants.test(object))return null;
  const site=getSceneEntity(s,'valley.reeds');
  if(!site?.visible||!site.capabilities.includes(manual?'search':'observe'))return null;

  // The only supported contingency is finding currency during this search.
  const conditional=clauses.length===2;
  if(conditional){
    const index=clauses.findIndex(clause=>found.test(clause));
    if(index<0)return null;
    clauses.splice(index,1);
  }
  const transfer=order.exec(clauses[0]);
  if(!transfer)return null;
  const [,verb,target]=transfer;
  if(!/^(?:pocket|take|grab|pick up|collect|stash|stow|snag|claim)$/.test(verb)&&!purse.test(target))return null;
  const amount=counted.exec(target.replace(purse,''));
  if(!amount)return null;
  const [,quantity,subset,noun,pronoun]=amount;
  if(!noun&&!conditional&&!sought.test(search))return null;
  const count=cardinal[quantity]??Number(quantity);
  if(noun&&(subset?!noun.endsWith('s'):noun.endsWith('s')!==(count>1)))return null;
  if(!noun&&quantity==='a')return null;
  if(pronoun&&(pronoun==='one'?quantity!=='a single':!subset))return null;
  return {count,manual};
}
