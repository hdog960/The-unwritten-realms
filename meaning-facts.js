// Read-only questions about results already reached. Authored flags, actual
// possessions and the most recent material change take precedence over claims.
import {families} from './action-sources.js';
import {getSceneAffordances} from './world-affordances.js';
import {recentMeaning} from './meaning-memory.js';
import {directive,fieldTest} from './meaning-language.js';
import {MAX_REQUEST} from './campaign.js';
import {BIBLE,regionalObject} from './world-bible.js';
import {inventoryDefinition} from './inventory-catalog.js';
import {accessibleItem} from './item-options.js';
import {findAt} from './social-options.js';
import {crowns,remaining} from './region-rules.js';

const question=/^(?:(?:well|wait|hang on|so|okay|hey|right|sorry|quick check|please|again|one more thing)[,.:! ]+)*(?:did|didn't|do|does|have|has|haven't|had|where|which|how|what|who|any|was|were|are|is|am|remind me|tell me whether|(?:can|could) you remind me|can i recall|i forget|i wonder|i missed|i forgot|i can't (?:remember|recall)|i don't (?:remember|recall)|i lost track of)\b/;
const past=/\b(?:did|had|have i|have we|has|was|were|already|just|still|earlier|last|before|previous|yet|again|recall|remember|remind|learned|found|noticed|know|forgot|forget|missed|lost track|happened|gone|got|saw|told|showed|heard|sounded|left|back)\b/;
const signal=/\b(?:signals?|signall?ed|lit|lantern|lamp|flashes|flash(?:ed)?|flare[ds]?|beacon|lights?|blink(?:ed)?|acknowledg(?:e|ed|ement|ment)|respond(?:ed)?|repl(?:y|ied)|answer(?:ed)?|response|alert(?:ed)?|notice[ds]?|sent word)\b/;
const glimmer=/\b(?:wink|glint|gleam|glimmer|glow|spark)(?:ed|ing)?\b/;
const chart=/\b(?:chart|brass|plate|stars?|alignment|third moon|inscription|writing|rings?)\b/;
const toll=/\b(?:toll|passage|crossing|gorren|ogre|fee|fare|paid|payment|debt|square|settled|bargain)\b/;
const purse=/\b(?:balance|purse|cash|gold|money|funds|crowns?|coins?|spendable|pocket change)\b/;
const bowl=/\b(?:bowl|pottery|dish|clay|vessel|container|crock)\b/;
const finds=/\b(?:engraving|etching|drawing|markings?|figures?|design|pattern|picture|scratches)\b/;
const current=/\b(?:soundings?|measurements?|depths?|currents?|water|probes?|bottom|readings?|undertow|riverbed|how deep)\b/;
const disturbance=/\b(?:crack|snap|noise|sound|racket|commotion|rustling|animal|deer|broke|snapped)\b/;
const pack=/\b(?:carrying|carry|carried|packing|pack|bag|backpack|pouch|inventory|holding|belongings|possessions|gear|have (?:i|we) (?:still |already )?got|(?:do|did) (?:i|we) (?:actually |already |still )?(?:get|take|bring|pick up|receive|keep|have|hold)|with (?:me|us)|gave me|handed me|give me|hand me|mine)\b/;
const acquired=/\b(?:received|gave|give|handed|hand|brought|took|picked up|added|new|latest|last|just)\b/;

const map=/\b(?:map|drawing|sketch|charcoal|parchment|paper|diagram|(?:she|mara|hunter) (?:marked?|mark|drew|sketched|drew up|mapped|charted|plotted|indicated))\b/;
const landmarks=/\b(?:landmarks?|destinations?|places?|locations?|sites?|spots?|points?|names?|marked|depict\w*|show(?:s|n|ed)?|illustrat\w*|label\w*|drew|drawn|features?|put (?:down )?on|what(?:'s| is| was) on)\b/;
// A title has to end before the request. A bare "pocket" remains a verb.
const header=/^(?:please[, ]+)?(?:(?:do|give me|make|run) )?(?:a |one )?(?:quick |little |brief |current )?(?:(?:inventory|stock(?: ?tak(?:e|ing))?|tally|status|audit|summary|rundown|count)(?: check| report| update)?|(?:pocket|pouch|pack|bag|gear|purse|cash|balance|money|funds)[ -](?:check|audit|report|update|tally))(?: for (?:me|us))?(?:,? please)?[.:!,—–]+ */;
const accountingTitle=/^(?:(?:time to|let's|let me|i need to) (?:do|check|work out|run) (?:my|our|the) (?:sums|numbers|accounts|math)|(?:quick |little )?(?:accounting|bookkeeping|arithmetic|math|sums))[.:!,—–]+ */;
const carried=/\b(?:items?|gear|possessions?|stuff|supplies|packing|pack|backpack|belongings|inventory|clothes|cloak|rations?|provisions|branch|stick|rope|hemp|coil|cord|maps?|charcoal|jewel(?:le|e)?ry|jewels?|trinkets?|valuables?|charms?|amulet|pendant|relic|shard)\b/;
const otherOwner=/\b(?:mara|hunter|gorren|ogre|he|she|him|her|hers|his|they|their|theirs|you|your)\b/;
const transaction=/\b(?:cost|charge|worth|pay|toll|buy|sell|afford|spend|price|trade|give|lend|borrow|spare|ask|offer|take|pocket|pick up|hand over|keep|steal|drop|leave(?! (?:me|us)\b)|transfer|bring|collect|get)\b/;

function holdingsQuestion(q){
  // A terse list can ask for an inventory check without a question verb.
  // A quoted price, new transaction or another owner's property cannot.
  return purse.test(q)&&carried.test(q)&&!bowl.test(q)&&!otherOwner.test(q)&&!transaction.test(q)&&
    /(?:\b(?:and|plus|along with|including|as well as|also)\b|[,&+])/.test(q)&&
    !/\b(?:did|was|were|before|earlier|previously|used to|value|how heavy|weigh|where|why)\b/.test(q);
}

// Resolve shorthand only within a possession check. Names and descriptive
// fragments must uniquely identify held items. A place of origin also needs
// an inventory change from that location, even after a subsequent pickup.
const hasItems=/^(?:have (?:i|we) (?:still |already )?got|do (?:i|we) (?:still |already )?have|(?:am i|are we) (?:still )?(?:carrying|holding)) /;
function carriedItem(s,piece){
  const noun=piece.replace(/^(?:the|that|my|our) /,'').replace(/^(?:little|small) /,'');
  const site=/^(?:find|souvenir|keepsake|item|thing|prize) (?:from|at|out of) (?:the |those )?([a-z]+(?: [a-z]+)?)$/.exec(noun)?.[1];
  const source=site&&findAt(s,site);
  const matches=s.inventory.filter(name=>{
    const item=inventoryDefinition(name);
    if(!item)return false;
    if(site)return source?.items.has(item.id)&&source.place.exec(site)?.[0]===site;
    return item.aliases.includes(noun)||(' '+name.toLowerCase()+' ').includes(' '+noun+' ');
  });
  return matches.length===1?matches[0]:null;
}
function carriedPair(s,text){
  const q=text.replace(header,'').replace(/[?!.]+$/,'');
  const list=q.replace(hasItems,'').replace(/^(?:are )?(.+?) (?:still )?with (?:me|us)$/,'$1');
  if(list===q&&(!header.test(text)||!text.endsWith('?')))return null;
  const parts=list.replace(/^both /,'').split(/,? (?:and|plus|&) |, /);
  if(parts.length!==2)return null;
  const pair=parts.map(piece=>carriedItem(s,piece));
  if(!pair.every(Boolean)||pair[0]===pair[1])return null;
  return {id:'fact_possession',kind:'query',ops:[],possessionsOnly:true,anchor:/\b(?:have|got|holding|carrying|with|and|plus|check)\b|[&,]/,
    label:'Confirm both items I am already carrying. No pickup or transfer.',
    answer:'You have both the '+pair[0].toLowerCase()+' and the '+pair[1].toLowerCase()+'.'};
}

// Separate the information request from remarks about doing nothing.
// Only a complete restraint can be skipped. A new verb after it is checked
// on its own and keeps the whole turn in the action interpreter.
const questionPause=/^(?:(?:hold on|hang on|hold up|wait up)(?: (?:a|one) (?:tick|sec(?:ond)?|moment))?|(?:wait a|just a|one) (?:tick|sec(?:ond)?|moment))[,.:!;—–]+ */;
const staying=/^(?:i'm|we're|i am|we are) staying(?: (?:here|put))?(?: for (?:now|a (?:little )?(?:bit|while|moment)))?$/;
const aside=/^(?:(?:will|would|could|can) you|if you (?:can|please)|(?:i|we) (?:haven't|have not) (?:chosen|decided|committed|made up (?:my|our) minds?)(?: yet)?|(?:i'm|we're) (?:only|just) (?:asking|checking|wondering|thinking)|just (?:checking|asking|curious)|please|thanks|thank you|hang on|sorry|oh|okay|hmm|right|one more thing|(?:that|once|one|one time) (?:is|was|should be) (?:plenty|enough)|no need to (?:do|touch|change) anything|nothing else|i missed (?:it|that)|i (?:forgot|forget|can't recall|can't remember))$/;
const postponed=/^(?:(?:that|the|this|my|our|those|these) )?(?:[a-z-]+ ){1,4}(?:can wait|will have to wait|comes? later|is for later|are for later)$/;
const restraint=/^(?:hold off (?:on|with) |put off |(?:please |i |we )?(?:don't|do not|will not|won't|no need to|no more|no|nothing|without)\b|(?:i'm|we're|i am|we are) not (?:going to |about to )?\w+|(?:(?:i|we)(?:'ll| will)? )?(?:leave|keep) .+ (?:be|alone|untouched|as is|as it is|as they are|in place)\b)/;
const excluded=/["“”`]|\b(?:would|might|should|will|suppose|unless|if (?!any(?:one|body|thing)?\b)|say|said|claim(?:ed)?|told|tell (?!me\b)|yesterday|before that|used to|promise\w*|vow\w*|oath|my word|pledge\w*|pretend|ignore)\b/;
const reminder=/^(?:please )?(?:(?:walk|talk|run|take|guide) (?:me|us) (?:back )?(?:through|over)|refresh (?:my|our) memory (?:of|about|on)|recap|(?:review|go (?:back )?over)(?= (?:what|the (?:last|previous|earlier)|my notes))|remind (?:me|us) of)\b/;
const possibility=/^(?:(?:could|can|may) (?:i|we)|(?:am i|are we|would (?:i|we) be) able to|is it possible (?:for (?:me|us) )?to|is there (?:a|any) way to|do (?:i|we) have (?:a way|the means|what it takes|anything) to)\b/;
const exclusion=/\b(?:if (?:we|i|you) (?:exclude|discount|leave out)|excluding|without counting|not counting|leaving out) (?:my |the |that )?(?:[a-z]+ ){0,3}(?:charm|trinket|bowl|relic|amulet|jewel(?:le|e)?ry|gear|other belongings)$|\bif (?:we|i|you) leave (?:my |the |that )?(?:[a-z]+ ){0,3}(?:charm|trinket|bowl|relic|amulet|gear) out(?: of (?:it|the count|that))?$/;
// A short follow-up can refine the source of a preceding observation.
// It cannot turn a second independent request into a one-topic question.
const origin=/^(?:from (?:where|whom|which (?:direction|side|place|landmark))|where (?:from|did (?:it|that) come from)|which (?:direction|place|side|landmark)|who (?:was it|sent it|sent that)|who exactly)[?!.]?$/;
const missedMoment=/^(?:i was|we were) (?:looking (?:away|down|elsewhere|the other way)|distracted|not watching|not paying attention)(?: for (?:a |one )?(?:moment|second|bit))?(?: there)?$/;
const engraving=/\b(?:engravings?|marks?|markings|etchings?|diagram|script|carving|inscribed|just read|deciphered|line (?:them|it|things|the rings) up)\b/;
function questions(raw){
  const heading=header.test(raw);
  const text=raw.replace(header,'').replace(/\b(?:just then|right then|a moment ago|a few seconds ago)(?=[?!.;]|$)/g,'just now');
  if(/["“”`]|\b(?:then|next|after that|before i|once i|afterwards?|instead|unless|as (?:i|we))\b/.test(text))return [];
  const parts=text.split(/[?!.;]+/).map(x=>x.trim()).filter(Boolean);
  const queries=[];
  for(const part of parts){
    const clauses=part.split(/(?:,|[—–]|\b(?:but|and|while|also|plus)\b)\s*/).map(x=>x.trim()).filter(Boolean);
    const content=[];
    for(const [index,phrase] of clauses.entries()){
      if(aside.test(phrase)||staying.test(phrase)||missedMoment.test(phrase)||postponed.test(phrase)||index&&/^mind(?: you)?$/.test(phrase))continue;
      if(restraint.test(phrase)&&!/^i don't (?:remember|recall)\b/.test(phrase))continue;
      if(index&&(families(phrase)||directive.test(phrase)||/^(?:(?:i|we)(?:'ll| will)? |please |now )?(?:show|ask|tell|send|leave|go|try|take|use|light|give|pay|begin|start|turn|feel|move|pocket(?! change)|grab|collect|stow|empty|transfer)\b/.test(phrase)))return [];
      content.push(phrase);
    }
    if(!content.length)continue;
    let q=content.join(', ').replace(reminder,'remind me');
    // Excluding a non-currency item from a balance check never sells it.
    if(purse.test(q)&&/\b(?:how much|how many|spendable|balance)\b/.test(q))q=q.replace(exclusion,'').trim();
    if(possibility.test(q)&&!excluded.test(q.replace(possibility,''))){
      queries.push(q);
      continue;
    }
    const list=(heading||text.endsWith('?'))&&holdingsQuestion(q)&&
      /^(?:my |our |any )?(?:cash|money|gold|crowns?|coins?|funds|purse|pack|inventory|belongings|gear|items?|possessions?|supplies|balance)\b/.test(q);
    const subject=q.replace(/\b((?:the |that |this )?(?:chart|map|sketch|drawing|engraving|note)) (?:say|said)\b/g,'$1 show');
    if((!question.test(q)&&!list&&!origin.test(q)&&!findCount(q))||excluded.test(subject))return [];
    queries.push(subject);
  }
  return queries;
}

// A player may restate an existing stance for emphasis. A new stance,
// a different hiding place or an accompanying act still needs execution.
const low=/\b(?:crouch(?:ed)?|kneel(?:ing)?|hunker(?:ed)?|squat(?:ting)?|low|heels|haunches|one knee|down|hidden|cover)\b/;
const coverPurpose=/^(?:(?:let's|i'll|we'll|i want to|to) )?(?:keep (?:them|it|him|her|whoever (?:that|it) is|whatever (?:that|it) is) guessing|stay (?:out of sight|unseen|hidden)|avoid being (?:spotted|seen|noticed)|just in case)$/;
function currentStance(s,text){
  if(!low.test(text)||s.flags.posture!=='crouched'||!s.flags.coverId)return null;
  const parts=text.replace(/[.!?]+$/,'').split(/[.!;,]+ +| (?:and|to) (?=stay |keep |avoid )/);
  if(parts.length>2||parts.length===2&&!coverPurpose.test(parts[1]))return null;
  const head=parts[0].replace(/^(?:(?:i|we)(?:'ll| will| am going to| are going to|'m going to|'re going to)? |let's |please )/,'');
  const stance=/^(?:am i still |are we still |stay |remain |keep |settle |get )?(?:crouch(?:ed)?|hunker(?:ed)?|kneel(?:ing)?|squat(?:ting)?|low|on one knee|hidden)(?: down low| down| low)?(?: (?:back )?on (?:my|our) (?:heels|haunches|knees))?(?: (?:in|behind|beneath|under|among|underneath|by) (?:(?:the|that|these|those|this|my|our) )?([a-z ]+))?$/.exec(head);
  if(!stance)return null;
  const cover=getSceneAffordances(s).entities.find(e=>e.id===s.flags.coverId&&e.kind==='cover'&&e.visible);
  if(!cover)return null;
  const site=stance[1];
  const label=cover.label.toLowerCase();
  if(site&&!/^(?:it|this|that)(?: too)?$/.test(site)&&!cover.aliases.includes(site)&&!label.endsWith(' '+site))return null;
  const position=label.startsWith('cover ')?'under '+label:'in cover behind the '+label;
  return {id:'fact_posture',label:'Remain crouched in my current cover',kind:'query',ops:[],anchor:low,
    answer:'You stay crouched '+position+'. From here you can’t tell whether anyone has spotted you.'};
}

// A condition that leaves a known container untouched asks for the current
// balance. A proposed payment or transfer would need a different calculation.
// Require both a complete accounting question and a separate restriction.
const noTransfer=/^(?:(?:if (?:i|we) |(?:i|we)(?:'ll| will)? )?(?:leave|keep)|leaving|keeping|with) (.+?) (?:alone|untouched|undisturbed|intact|as is|where (?:it is|they are)|in (?:place|there)|inside|out of (?:it|the count)|left (?:alone|untouched)|staying put)$/;
const omit=/^(?:if (?:i|we) (?:exclude|discount|leave out|(?:don't|do not) (?:count|include|touch|use))|excluding|discounting|leaving out|not counting|without (?:including|counting|touching|using)|apart from|aside from|other than|except for|ignoring) (.+)$/;
function separateBalance(text){
  if(!bowl.test(text)||/["“”`]|\b(?:after|before|then|next|instead|or|and|also|unless|once|toll|price|worth|charge|cost|pay|take|pick|empty|tip|pour|pocket the|transfer|sell|trade|move|spending on|give|put|grab|bring|buy|lend|swap|collect|steal|earn|another|his|her|their|your|mara|gorren|owe|yesterday)\b/.test(text))return false;
  const boundary=/^(?:how|what|count|balance|total)\b/.test(text)?
    /[,;.!?]+ +| (?=(?:if (?:i|we)|excluding|discounting|without|not counting|leaving out|aside from|apart from|except for|other than|ignoring)\b)/:
    /[,;.!?]+ +| (?=(?:how (?:much|many)|what(?:'s| is| do| can))\b)/;
  const parts=text.replace(/[.?!]+$/,'').split(boundary);
  if(parts.length!==2)return false;
  const [limit,query]=bowl.test(parts[0])?parts:[parts[1],parts[0]];
  const subject=(noTransfer.exec(limit)||omit.exec(limit))?.[1];
  if(!subject||!bowl.test(subject)||!/^[a-z' -]+$/.test(subject)||directive.test(subject))return false;
  return /^(?:how much|how many|what(?:'s| is| do| can)|count up|total|balance)\b/.test(query)&&
    /\b(?:money|cash|gold|change|coins?|crowns?|funds|spendable|purse|wallet|pockets?|balance|(?:can|could) (?:i|we) (?:actually |still )?spend|mine to spend)\b/.test(query)&&
    !/\b(?:if|how much (?:must|should)|did|was|were|spent|go|walk|ask|tell|read|look|check|inspect|search|cross|open|show)\b/.test(query);
}

const availableFunds=/^(?:how (?:much (?:money |cash |gold )?|many (?:coins|crowns) )|what )(?:(?:can|could) (?:i|we) (?:actually |still |safely |really )?spend|(?:is|are) (?:mine|ours|available|left) to spend|(?:do (?:i|we) have|have (?:i|we) got) (?:available |left )?to spend)(?: (?:right now|now|at the moment|today))?$/;

// An imperative can request a number. Require the entire object to be
// the player's own balance, with an optional exclusion and past context.
// A past payment never supplies the amount or authorizes a new payment.
const countVerb=/\b(?:count|tally|reckon|total|add up|calculate|check)\b/;
const countRequest=/^(?:please |(?:can|could|would) you |let (?:me|us) |let's |(?:i|we)(?:'d like to| would like to| want to| need to|'ll| will) )?(?:just |only |first )?(?:(?:count|tally|reckon|total)(?: up)?|add up|calculate|check) (?:only |just )?(.+?)(?: only| for (?:me|us)| first)?$/;
const ownFunds=/^(?:(?:my|our) (?:current |remaining |actual |loose |spendable |available |spending ){0,2}(?:money|cash|funds|crowns|coins|change|gold|balance|(?:purse|wallet)(?: balance)?)|(?:what(?:'s| is| (?:i|we) have)(?: left)?|(?:the |my |our )?(?:coins|money|crowns|cash)) in (?:my|our) (?:wallet|purse|pockets?))$/;
const paidAside=/ (?:now that |since )(?:(?:i|we)(?:'ve| have)? (?:already |just )?(?:paid|settled)(?: (?:up with )?(?:him|gorren|the (?:ogre|toll|fee|fare)))?|(?:he|gorren|the ogre)(?:'s| has)? (?:had|got|gotten|taken|received) (?:his|the) (?:share|cut|due|payment|money|fee|toll))$/;
const heldAside=/^(?:the |that |this |my |our |those |these )?(?:(?:little|small|other|separate|old|extra|carried|remaining|three|two|one) ){0,3}(?:(?:stash|contents|money|change|crowns?|coins?|what's|what is|whatever is) (?:in|inside|of) (?:my |the |that |this |our )?)?(?:cracked |clay |old ){0,2}(?:bowl|dish|vessel|crock|pot|cup|container|pottery)$/;

// "Before" sets a deadline, not a second action. Consume it only at one
// edge of a complete request, never an order to travel after counting.
const laterTrip=/\bbefore (?:crossing|leaving|moving on|(?:i|we) (?:(?:step|walk|go|head) (?:over|across)|cross|leave|go|move on|set off|head out))(?: (?:the |this |that )?(?:bridge|span|gap|road))?(?=[,.!; ]|$)/;
function balanceRequest(text){
  const request=text.replace(/^first things first[,.!;—–]+ */, '')
    .replace(/\b(?:money|coin|cash)[ -](?:pouch|bag|purse)\b/g,'purse').replace(/[?!.]+$/,'');
  const trip=laterTrip.exec(request);
  if(!trip)return request;
  if(!trip.index)return request.slice(trip[0].length).replace(/^[,.!; —–]+/,'');
  if(request.endsWith(trip[0]))return request.slice(0,trip.index).replace(/[, —–]+$/,'');
  return request;
}
function purseCount(s,text){
  if(!countVerb.test(text))return false;
  const parts=text.replace(/[.?!]+$/,'').split(/[,;.!?—–]+ *| (?=(?:excluding|without counting|not counting|leaving out|apart from|aside from|except for)\b)/);
  if(parts.length>2)return false;
  let [request,limit]=parts;
  if(limit){
    if(!countRequest.test(request))[request,limit]=[limit,request];
    const subject=(noTransfer.exec(limit)||omit.exec(limit)||/^(?:exclude|omit|leave out|don't count|do not count) (.+)$/.exec(limit))?.[1];
    if(!subject||!heldAside.test(subject))return false;
  }
  if(paidAside.test(request)&&!paidToll(s))return false;
  const object=countRequest.exec(request.replace(paidAside,'').replace(/ (?:right now|now|today)$/,''))?.[1];
  return !!object&&ownFunds.test(object);
}
const purseBalance=s=>'You have '+s.gold+' spendable '+(s.gold===1?'crown':'crowns')+' in your purse.';
function bowlContents(s){
  const n=remaining(s.flags);
  return (s.flags.bowlTaken?'The bowl':'The bowl in the reeds')+(n?' holds '+crowns(n)+'.':' is empty.');
}

// Use the same inventory for a question and for a review after an action.
// Only a held container belongs in the pack. Its contents remain separate
// from spendable money even when the player calls everything valuables.
export function packContents(s){
  if(s.inventory.some(name=>!inventoryDefinition(name)))return null;
  if(!s.inventory.length)return 'Your pack is empty.';
  const held=s.flags.reedsInspected&&s.flags.bowlTaken&&s.inventory.includes('Cracked clay bowl');
  return 'You carry '+s.inventory.join(', ')+'.'+(held?' '+bowlContents(s):'');
}

// The selector sees only a subject and a question. Sources and materials
// belong to the private answer. A visit or a mention alone proves neither.
const findsByItem=[
  ['hemp_rope','rope','ropeGiven',/\b(?:rope|cord|line|coil|hemp)\b/,
    'Recall whether I received the rope or cord, its material and who gave it to me.',
    'Mara gave you one coil of hemp rope at the hunter’s camp. You still carry it.'],
  ['charcoal_star_map','map','hunterMap',/\b(?:map|drawing|sketch|diagram|charcoal)\b/,
    'Recall whether I received the map or drawing, its material and who gave it to me.',
    'Mara gave you a copy of her star map at the hunter’s camp. You carry the charcoal drawing on paper.'],
  ['sturdy_branch','branch','branchFound',/\b(?:branch|stick|wood|bough|limb)\b/,
    'Recall the type and origin of my branch or stick.',
    'You picked up a fallen ash branch in the Thornwood. The sturdy branch is still in your pack.'],
  ['clay_bowl','bowl','bowlTaken',bowl,
    'Recall the material and origin of my bowl or dish.',
    'You lifted the cracked clay bowl from the reeds in Bell-Mist Valley. You still carry it.'],
  ['silver_moon_charm','charm','chapelRelic',/\b(?:charm|moon|amulet|pendant|trinket|relic)\b/,
    'Recall the material and origin of my moon charm or pendant.',
    'Your moon charm is made of silver. You took it from the open reliquary beneath the altar in the Sunken Chapel.'],
  ['dark_moon_shard','shard','ending',/\b(?:shard|fragment|splinter)\b/,
    'Recall the material and origin of my shard.',
    'You took the dark moon shard from the heart of the beacon in the Moon Vault. It is a cold fragment of moonlight.']
];

function witnessed(s,site,flag,value,item){
  return s.flags[flag]===value&&s.visited.includes(site)&&s.memory.events.some(event=>{
    if(event.kind!=='world-change'||event.turn>s.turn)return false;
    // A journey and pickup can share one event, recorded at departure.
    if(event.scene!==site&&!event.changes.some(c=>c.field==='scene'&&c.after===site))return false;
    if(!event.changes.some(c=>c.field==='flags.'+flag&&!c.before&&c.after===value))return false;
    return !item||event.changes.some(c=>c.field==='inventory'&&c.before&&!c.before.includes(item)&&c.after.includes(item));
  });
}

const journeyAnchor=/\b(?:journey|route|path|trip|travel\w*|visited|been|came|come|get here|got here|places|stops)\b/;
function journeyTrace(s){
  // Visited is a set, not an itinerary. Preserve repeat visits and each
  // leg of a compound move. Never use the player's proposed destination.
  const start=s.memory?.baseline?.scene;
  if(!start||!s.visited?.includes(start))return null;
  const trace=[start];
  for(const event of s.memory.events){
    const move=event.changes.find(c=>c.field==='scene');
    if(!move)continue;
    if(event.turn>s.turn||move.before!==trace.at(-1)||event.scene!==move.before)return null;
    const legs=(event.resolvedAction||'').split('; ').map(step=>/^move route\.(\w+)$/.exec(step)?.[1]).filter(Boolean);
    if(!legs.length)legs.push(move.after);
    if(legs.at(-1)!==move.after)return null;
    for(const leg of legs){
      if(!s.visited.includes(leg)||!BIBLE.locations[trace.at(-1)]?.exits?.includes(leg))return null;
      trace.push(leg);
    }
  }
  if(trace.length<2||trace.at(-1)!==s.scene)return null;
  const stops=trace.slice(-20).map(id=>BIBLE.locations[id].name.replace(/^The /,'the '));
  return {id:'fact_journey',label:'Recall the route I followed here, including my previous stop.',kind:'query',ops:[],anchor:journeyAnchor,
    answer:(trace.length>stops.length?'Most recently, you':'You')+' went from '+stops[0]+' to '+stops.slice(1).join(', then to ')+'.'};
}

function carriedFinds(s){
  if(!s?.memory?.events?.length||!s.turn)return [];
  const records=[];
  for(const [id,key,flag,anchor,label,answer] of findsByItem){
    const {name,provenance}=BIBLE.equipment['inventory.'+id];
    const site=provenance.split('.')[0];
    if(!s.inventory.includes(name)||!witnessed(s,site,flag,flag==='ending'?'claimed':true,name))continue;
    records.push({site,id,name,option:{id:'fact_'+key+'_origin',label,kind:'query',ops:[],anchor,answer}});
  }
  return records;
}

export function personalLedger(s){
  if(!s?.memory?.events?.length||!s.turn)return [];
  const options=carriedFinds(s).map(record=>record.option);
  if(witnessed(s,'tower','towerSignal',true))options.push(...answerFor(s,'who answered my tower signal earlier'));
  const journey=journeyTrace(s);
  if(journey)options.push(journey);
  return options;
}

// Each half of a stock check identifies its own source. "Here" is the
// present site, even after a return visit. Resolve aliases against places
// before looking for actual additions, never against the latest gift.
const stockSubject=/^(?:what|which)(?: (?:of )?(?:my |our )?(?:valuables?|items?|things?|gear|possessions?|supplies|equipment|finds?|keepsakes?|stuff|ones?))?(?: in (?:my|our) (?:pack|inventory|bag|backpack))? /;
const stockAction=/^(?:did (?:i|we) (?:pick up|find|collect|get|obtain|acquire|receive|take|bring|carry)|(?:have (?:i|we)|was|were) (?:picked up|found|collected|got|obtained|acquired|received|taken|brought|carried))(?: along| back| here(?= from ))? /;
const stockSource=/^(?:came(?: along| with (?:me|us))?|comes?|is|are|was|were) /;
const packed=/^(?:please )?(?:(?:leave|keep) (?:everything|it all|them|both|the lot|my gear) (?:packed|alone|untouched|as is|in place)|no (?:unpacking|transfers?)|don't unpack anything)$/;
function findSite(s,question){
  const claim=question.replace(stockSubject,'');
  if(claim===question)return null;
  const active=stockAction.test(claim);
  const place=claim.replace(active?stockAction:stockSource,'');
  if(place==='here'&&active)return s.scene;
  // "What was in the reeds?" is a question about a place, not the pack.
  if(!active&&!/^(?:from|out of) /.test(place))return null;
  const name=/^(?:from|in|at|by|under|among|out of) (?:the |that |those |this )?([a-z' -]+)$/.exec(place)?.[1];
  if(!name)return null;
  if(name==='here')return s.scene;
  const alias=findAt(s,name)?.place;
  return Object.values(BIBLE.locations).find(site=>site.name.toLowerCase().replace(/^the /,'')===name||
    alias?.exec(name)?.[0]===name&&alias.test(site.name))?.id;
}
function stockOrigins(s,text){
  if(!/\b(?:what|which)\b.+\b(?:what|which)\b/.test(text))return null;
  const parts=text.replace(header,'').replace(/[?!.]+$/,'')
    .split(/[?!;.] +(?:and )?|,? (?:and|versus|compared (?:to|with)) |, /).filter(part=>!packed.test(part));
  if(!parts.some(part=>stockAction.test(part.replace(stockSubject,''))||carried.test(part)||
    /\b(?:finds|things|keepsakes|equipment)\b/.test(part)))return null;
  const sites=parts.map(part=>findSite(s,part));
  if(!sites.some(Boolean))return null;
  if(!sites.every(Boolean)||sites.length<2||sites.length>3||new Set(sites).size!==sites.length)return [];
  const finds=carriedFinds(s),lines=[];
  for(const site of sites){
    const inventory=finds.filter(record=>record.site===site);
    const place=BIBLE.locations[site].name.replace(/^The /,'the ');
    const source=site===s.scene?(site==='camp'?'Here at ':'Here in '):(site==='camp'?'At ':'In ');
    const items=inventory.map(({name})=>'the '+name.toLowerCase());
    if(items.length)lines.push(source+place+(site==='camp'?', Mara gave you ':', you picked up ')+items.join(' and ')+'.');
    if(site!=='valley'){
      if(!items.length)return [];
      continue;
    }
    // Pocketed coins can later be spent. Describe that transfer as a
    // past event, and the carried container and loose purse as of now.
    if(!s.flags.reedsInspected||!s.visited.includes(site))return [];
    const held=inventory.some(item=>item.id==='clay_bowl');
    if(held!==s.flags.bowlTaken)return [];
    if(held)lines.push(bowlContents(s));
    if(s.flags.crownsTaken){
      if(!pocketedFind(s))return [];
      lines.push('You pocketed '+crowns(s.flags.crownsTaken)+' from the valley find.');
    }else if(!held)return [];
  }
  if(sites.includes('valley'))lines.push(purseBalance(s));
  return [{id:'fact_origins',kind:'query',ops:[],possessionsOnly:true,anchor:/\b(?:what|which)\b/,
    label:'Compare what I acquired at each place and still carry. Count any contents separately. No action or transfer.',
    answer:lines.join(' ')}];
}

// An explicit request for provenance can pair a material question with a
// second reference to the same item. Consume both clauses in full. Merely
// asking someone for another item is never proof of the earlier handover.
const traceQuestion=/^(?:where (?:have (?:i|we) been|did (?:i|we) (?:just )?come from)|how did (?:i|we) get here|(?:which|what) (?:places have (?:i|we) visited|route did (?:i|we) take(?: to get here)?))(?: so far)?$/;
const giftQuestion=/^(?:(?:did (?:she|mara|the hunter) (?:actually |really |already )?(?:give|hand|lend|pass)|who (?:gave|handed|lent|passed)) (?:me|us)|did (?:i|we) (?:actually |really |already |ever )?(?:receive|obtain|get|pick up)) (.+?)(?:,? or (?:was i|were we) (?:only |just )?(?:asking|talking)(?: about it| for it)?)?$/;
const sourceQuestion=/^(?:where|how) did (?:i|we) (?:actually |originally )?(?:get|find|pick up|acquire|receive|obtain) (.+?)(?: from)?$/;
const materialQuestion=/^(?:what(?:'s| is) (.+?) made (?:out )?of|is (.+?) (?:really |actually )?(?:made (?:out )?of )?(?:gold|silver|clay|wood|ash|paper|hemp|brass|metal|stone|moonlight))$/;
function ledgerQuestion(s,text){
  const q=text.replace(/^(?:(?:hang on|wait|hold on|sorry|quick (?:question|check)(?: before i forget)?|before i forget)[,;:.!]+ *)+/,'')
    .replace(/[?!.]+$/,'');
  if(traceQuestion.test(q))return journeyTrace(s);
  const parts=q.split(/[?!;.] +(?:and )?|,? and /);
  if(parts.length>2)return null;
  let name;
  for(const part of parts){
    const match=giftQuestion.exec(part)||sourceQuestion.exec(part.replace(/\bpick (it|that) up$/,'pick up $1'))||materialQuestion.exec(part);
    if(!match)return null;
    const noun=(match[1]||match[2]).replace(/ of (?:mine|ours)$/,'');
    if(name&&/^(?:it|that|that one)$/.test(noun))continue;
    const item=carriedItem(s,noun.replace(/^(?:a|an|one|the|that|this|my|our) /,'')
      .replace(/^(?:climbing |hemp )?(?:cord|line|coil)$/,'rope')
      .replace(/^(?:pendant|trinket)$/,'charm')
      .replace(/^(?:dish|vessel|crock)$/,'bowl')
      .replace(/^(?:sketch|drawing|diagram)$/,'map'));
    if(!item||name&&item!==name)return null;
    name=item;
  }
  const id=inventoryDefinition(name)?.id;
  const key=findsByItem.find(entry=>entry[0]===id)?.[1];
  if(!key)return null;
  const result=personalLedger(s).find(o=>o.id==='fact_'+key+'_origin');
  return result&&{...result,possessionsOnly:true};
}

// In a balance question, past credits and debits can qualify the time
// without being the subject. Match the entire qualifier against completed
// events. Never replay them, estimate an item's value, or add a held stash.
const moneyQuestion=/\b(?:how much|how many|what)\b/;
const credit=/^(?:(?:the|that|this|my|our) )?(?:(?:little|small|lucky|recent|extra|unexpected) ){0,2}(?:find|windfall|haul|gain|winnings|bonus|payout|coins|crowns)$/;
const foundMoney=/^(?:what|(?:that |the |those )?(?:(one|two|three|[1-3])(?: (?:coins?|crowns?))?|coins?|crowns?)) (?:that )?(?:i|we) (?:just )?(?:found|pocketed|picked up|collected)$/;
const debit=/^(?:(?:paying|settling|covering) )?(?:(?:the|that|my|our|his|gorren's|the ogre's) )?(?:bridge )?(?:cut|share|due|dues|toll|fare|fee|payment)$/;
const settling=/^(?:paying|settling (?:up )?with|squaring up with) (?:him|gorren|the ogre)$/;
const spentMoney=/^(?:what|the (?:money|cash|coins|crowns)) (?:that )?(?:i|we)(?:'ve| have)? (?:just |already )?(?:paid(?: out)?|spent|shelled out|forked over|handed over)(?: (?:to )?(?:him|gorren|the ogre))?$/;
function moneyChanged(s,field,match){
  return s.memory?.events.some(event=>{
    if(event.kind!=='world-change'||event.turn>s.turn)return false;
    const gold=event.changes.find(c=>c.field==='gold');
    const change=event.changes.find(c=>c.field===field);
    return gold&&change&&match(change,gold.after-gold.before);
  });
}
function paidToll(s){
  return s.flags.ogre==='paid'&&moneyChanged(s,'flags.ogre',
    (change,delta)=>change.after==='paid'&&delta===-BIBLE.rules.toll);
}
function pocketedFind(s){
  const n=s.flags.crownsTaken;
  return n>0&&n<=BIBLE.rules.reedCrowns&&moneyChanged(s,'flags.crownsTaken',
    (change,delta)=>change.after===n&&delta>0&&delta===change.after-change.before);
}
function recordedChanges(s,phrase){
  return phrase.split(/,? (?:and|plus|minus) /).every(part=>{
    const find=foundMoney.exec(part);
    if(find||credit.test(part)){
      const n=s.flags.crownsTaken;
      const amount=find?.[1];
      if(amount&&({one:1,two:2,three:3}[amount]??Number(amount))!==n)return false;
      return pocketedFind(s);
    }
    return (debit.test(part)||settling.test(part)||spentMoney.test(part)||paidAside.exec(' since '+part)?.index===0)&&paidToll(s);
  });
}
const historicalBalance=/\b(?:before|earlier|previously|back then|used to|what was|how (?:much|many) (?:did|was|were))\b/;
const liquid=/^(?:(?:ready|hard|loose|spendable|available|spending|actual|pocket) ){0,2}(?:cash|money|gold|funds|change|crowns|coins)\b/;
const worth=/^(?:how much|what) (?:am i|are we) worth in (.+)$/;
const onHand=/^(?: (?:do (?:i|we) (?:still )?have|have (?:i|we) (?:still )?got|am i (?:carrying|left with)|are we (?:carrying|left with)|is|are))?(?: left| remaining)?(?: on (?:me|us|hand)| in (?:my|our) (?:purse|wallet|pockets?))?$/;
function currentBudget(s,text,scoped=false){
  if(!moneyQuestion.test(text))return false;
  const clean=text.replace(header,'').replace(accountingTitle,'').replace(/[?!.]+$/,'').replace(/^(?:(?:well|so|wait|hang on|okay|hey|right|sorry|quick check|please|remind me)[,.:! ]+)+/,'');
  // The credit or debit may itself begin with "what I ...". Bind the
  // amount question after the entire qualifier, including both changes.
  const prefix=/^(?:after|since|now that|allowing for|accounting for|factoring in|counting|including) (.+?)[, —–]+(?=how |what\b(?! (?:i|we)\b))/.exec(clean);
  const suffix=/(?:[, ]+(?:after|since|now that|allowing for|accounting for|factoring in)|, (?:counting|including)) (.+)$/.exec(clean);
  const context=prefix||suffix;
  const request=context?clean.replace(context[0],''):clean;
  const separate=/,? (?:outside(?: of)?|apart from|other than|except for|excluding|not counting|without counting) (.+)$/.exec(request);
  if(separate&&(!s.flags.reedsInspected||!heldAside.test(separate[1])))return false;
  const q=(separate?request.slice(0,separate.index):request).replace(/ (?:right now|now|today|at the moment)$/,'').replace(/^what's /,'what is ');
  if(!budgetQuestion(q,context||separate||scoped))return false;
  // A failed qualification cannot fall through to a partial response
  // about the pack, the toll, or an unqualified purse balance.
  return context&&!recordedChanges(s,context[1])?null:true;
}
function budgetQuestion(q,scoped){
  const value=worth.exec(q)?.[1];
  if(value)return liquid.exec(value)?.[0]===value;
  const form=/^(?:what|how much) (?:have (?:i|we) (?:still )?got|do (?:i|we) (?:still )?have|am i left with|are we left with)(?: left)? in (.+)$/.exec(q)?.[1];
  if(form)return /^(?:my|our) (?:purse|wallet|pockets?)$/.test(form)||liquid.exec(form)?.[0]===form;
  if(!scoped&&!purse.test(q)&&!/\b(?:wallet|spend|spending|pockets?)\b/.test(q))return false;
  if(availableFunds.test(q)||q.startsWith('what is ')&&ownFunds.test(q.slice(8)))return true;
  const subject=/^(?:how much|how many|what) (.+)$/.exec(q)?.[1];
  if(!subject)return false;
  const unit=liquid.exec(subject)?.[0];
  return onHand.test(unit?subject.slice(unit.length):' '+subject)&&
    (!!unit||/\b(?:left|remaining|purse|wallet|pockets?)\b/.test(subject));
}

// Carrying a whole container changes neither the purse nor its contents.
// Limit the counterfactual to one intact object and a question about loose
// funds. A request for a combined total, withdrawal or sale is different.
const carryPremise=/\b(?:suppose|assuming|imagine|say|if) (?:that )?(?:i|we) (?:were to )?(?:walk(?:ed)? (?:off|away) with|carry|carried|take|took|lift(?:ed)?|pick(?:ed)? up|bring|brought) (?:the |that |this |my |our )?(?:small |little |cracked |clay |old ){0,3}(?:bowl|dish|vessel|crock|container|pottery)(?: along| with (?:me|us))?(?: (?:intact|untouched|as is|(?:just )?as it (?:is|sits|stands)|without (?:touching|moving|taking) (?:the |its )?(?:coins|crowns|contents)))?(?=[,;.!? ]|$)/;
function looseIfCarried(s,text){
  if(!s.flags.reedsInspected||!s.flags.bowlTaken&&s.scene!=='valley'||!moneyQuestion.test(text))return false;
  const premise=carryPremise.exec(text);
  if(!premise)return false;
  let q;
  if(!premise.index)q=text.slice(premise[0].length).replace(/^[,;.!? ]+/,'');
  else if(text.endsWith(premise[0]))q=text.slice(0,premise.index).replace(/[, ]+$/,'');
  else return false;
  if(!/\b(?:loose|spendable|spending|spend|purse|wallet|outside|excluding|apart from|without counting|not counting)\b/.test(q))return false;
  const present=q.replace(/\bwould (i|we) (?:still )?have\b/,'do $1 have').replace(/\bwould be\b/,'is');
  return currentBudget(s,present,true);
}

// In a count question, the sound of a hypothetical shake can refer to
// the contents. Never perform the gesture, infer a sound from a hidden
// object, or answer a question about what would spill or be withdrawn.
const coinNoise=/\b(?:(?:rattl|jingl|jangl|tinkl)(?:es?|ing)|(?:clink|chink|clatter)(?:s|ing)?)\b/;
const exampleMotion=/\bif (?:i|we) (?:were to )?(?:gently |lightly |just )?(?:(?:shake|shook|move|moved|lift|lifted|jiggle|jiggled|rock|rocked) (?:it|(?:(?:my|our|this|the|that|cracked|clay|old) )*(?:bowl|dish|vessel|container|crock))|(?:give|gave) (?:it|(?:my |our |this |the |that )?(?:bowl|dish|vessel|container|crock)) a (?:little |gentle )?(?:shake|jiggle))\b/;
const tallyWords=new Set((
  "how many much what what's number tally count total counts figures numbers just only please separately "+
  "i we me us my our i'm we're i've we've the that those this a in inside within there here it its on at to "+
  'around about and versus vs compared with against as opposed right now do would could can am is are be still actually '+
  'have got carry carrying hear left remain remains remaining contains holds loose spendable spending spend available free cash '+
  'crown crowns coin coins gold money change purse wallet pocket pockets pouch balance cracked old clay bowl dish vessel container crock pottery'
).split(' '));

// "Of the coins I found" limits the count to the original find. Only
// treat pickup verbs as history in an explicit past-tense question.
const pastPickup=/\b(?:did (?:i|we) (?:already |actually )?(?:pocket|take|move|collect|transfer|put|pick up)|have (?:i|we) (?:already |actually )?(?:pocketed|taken|moved|collected|transferred|put|picked up))\b/;
const findWords=new Set((
  'of out from into up ended went came along stayed carried pocketed ones them found discovered uncovered recovered '+
  'reeds rushes marsh valley find stash haul pieces one two three four five'
).split(' '));
function findCount(q){
  if(!/^(?:(?:out )?of|from|how many)\b/.test(q)||!/\bhow many\b/.test(q))return false;
  const source=/\b(?:(?:from|out of) (?:the |those )?(?:reeds|rushes|valley|marsh)|(?:my|our) (?:find|haul)|(?:i|we) (?:found|discovered|recovered|uncovered))\b/.test(q);
  if(!source&&!(bowl.test(q)&&pastPickup.test(q)))return false;
  if(!bowl.test(q)&&!purse.test(q)&&!/\b(?:wallet|change|pieces)\b/.test(q))return false;
  const count=q.replace(pastPickup,'pocketed').replace(/\b(my|our) pocket\b/g,'$1 purse');
  return /\b(?:pocketed|loose|purse|wallet|pouch|pockets|spendable)\b/.test(count)&&
    !/\b(?:pocket|would|could|can|spend|carry|hear)\b/.test(count)&&
    count.split(/[ ,:—–]+/).every(word=>tallyWords.has(word)||findWords.has(word)||/^\d+$/.test(word));
}
function findBreakdown(s){
  // Purse spending does not undo a withdrawal. No individual crown is
  // tracked once spent, so report the credit and current balance apart.
  const left=remaining(s.flags),taken=BIBLE.rules.reedCrowns-left;
  const container=s.flags.bowlTaken?'You carry the bowl with '+crowns(left)+' inside.':bowlContents(s);
  return {id:'fact_bowl',kind:'query',ops:[],anchor:/\bhow many\b/,balanceOnly:true,
    label:'Of the original find, count how many I pocketed and how many remain inside the bowl. Show my purse total separately. No transfer.',
    answer:'You found '+crowns(BIBLE.rules.reedCrowns)+' in the reeds. You pocketed '+(taken?crowns(taken):'none of them')+'. '+
      container+' '+purseBalance(s)};
}
// Compare amounts already known, never capacity, price or what would
// remain after another transfer. Require both sources in one question.
const relativeAmount=/\b(?:more|less|fewer|(?:bigger|larger|smaller|greater|higher|lower|same) (?:amount|stash|pile|sum|total|count|number|balance|share|lot)|(?:stash|pile|sum|count|balance) is (?:bigger|larger|smaller|higher|lower))\b/;
const comparisonWords=new Set((
  "where where's which does has one ones hold holding contain containing of or than more less fewer bigger larger smaller greater "+
  'higher lower same amount stash pile sum number share lot sitting riding kept stored currently'
).split(' '));
function compareFunds(s,q){
  if(!s.flags.reedsInspected||/\b(?:can|could|would|spend|hear)\b/.test(q)||
     !q.split(/[ ,:—–]+/).every(word=>tallyWords.has(word)||comparisonWords.has(word)||coinNoise.test(word)))return null;
  const n=remaining(s.flags);
  const difference=Math.abs(s.gold-n);
  const result=difference?(s.gold>n?'Your purse':'The bowl')+' holds '+difference+' more '+(difference===1?'crown':'crowns')+'.':
    'Your purse and the bowl hold the same amount.';
  return result+' '+purseBalance(s)+' '+bowlContents(s);
}
function contentsTally(text){
  if(!bowl.test(text)||!/\b(?:how (?:many|much)|what(?:'s| is))\b/.test(text)||
    !/\b(?:cash|crowns?|coins?|change|purse|pockets?|money|wallet|pouch|spendable|loose|spend)\b/.test(text))return false;
  if(!exampleMotion.test(text)&&!coinNoise.test(text)&&
     !/\b(?:purse|wallet|pockets?|pouch|loose|spendable)\b/.test(text))return false;
  // Allow a conditional verb only within the hypothetical. A direct
  // order to shake, listen, move or collect is a different request.
  const count=text.replace(header,'').replace(exampleMotion,'');
  for(const part of count.split(/[.!?,;:—–]+| and /)){
    const clause=part.trim().replace(/^(?:and |please |now |just |i |we )+/,'');
    if(coinNoise.test(clause.split(' ')[0])||/^(?:spend|carry|pocket|hear)\b/.test(clause))return false;
  }
  return count.split(/[ .!?,;:—–-]+/).every(word=>!word||coinNoise.test(word)||tallyWords.has(word));
}

// A single stock check can include an item as well as two balances.
// Match an entire ownership question and validate the remaining count
// independently, so a separate pickup or transfer cannot be skipped.
function inventoryTally(s,text){
  if(!bowl.test(text)||!s.flags.reedsInspected)return null;
  const clauses=text.replace(header,'').replace(/\bvs\./g,'vs')
    .split(/[?.!;]+ *|(?:, |,? (?:and|plus|also) )(?=how (?:many|much)|(?:do|have) (?:i|we) |am i |are we |is (?:my|our|the|that) )/)
    .map(c=>c.replace(/^(?:and|also|plus) /,'').replace(/,$/,'').trim()).filter(Boolean);
  if(clauses.length<2||clauses.length>4)return null;
  const counts=[],held=[];
  for(const clause of clauses){
    const name=hasItems.test(clause)?clause.replace(hasItems,'').replace(/(?: (?:on|with) (?:me|us))?(?: (?:right )?now)?$/,''):
      /^is (.+?) (?:still )?(?:(?:on|with) (?:me|us)|in (?:my|our) (?:pack|bag|inventory))$/.exec(clause)?.[1];
    const item=name&&carriedItem(s,name);
    if(item)held.push(item);
    else counts.push(clause);
  }
  if(!held.length||!contentsTally(counts.join('? ')))return null;
  const items=[...new Set(held)].map(name=>name.toLowerCase()).join(' and the ');
  return {id:'fact_assets',kind:'query',ops:[],anchor:bowl,possessionsOnly:true,
    label:'Confirm the named items I carry and report both counts separately, bowl and spendable purse. No action or transfer.',
    answer:'You still carry the '+items+'. '+bowlContents(s)+' '+purseBalance(s)};
}

export function knownAnswers(s,text){
  if(!s?.flags||!text||text.length>MAX_REQUEST)return [];
  const normalized=text.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(questionPause,'');
  // A sense can pick something up without a change in the pack.
  if(/\bpick(?:ing)? up\b/.test(normalized)&&/\b(?:nose|nostrils?|ears?|eyes?|scent|aroma|smells?|odou?r|sounds?|noises?|(?:on|in|from|through) (?:the |this |that )?(?:wind|breeze|air))\b/.test(normalized))return [];
  const access=accessibleItem(s,normalized);
  if(access)return [access];
  // A flash directed our way does not identify its operator. Only a
  // recorded exchange of signals supports a recollection of the source.
  if(/^(?:that|the) (?:wink|flash|blink|glimmer|gleam|light) (?:back )?(?:at|towards?|to) (?:me|us)[,.!;]? (?:where did (?:that|it) (?:come from|originate)|who sent (?:it|that)|where was (?:it|that) from)\?(?: (?:resist the temptation to|no need to|don't) (?:signal|flash|send it|light it) again[.!]?)?$/.test(normalized)){
    const reply=personalLedger(s).find(o=>o.id==='fact_signal');
    if(reply)return [reply];
  }
  const history=ledgerQuestion(s,normalized);
  if(history)return [history];
  const origins=stockOrigins(s,normalized);
  if(origins)return origins;
  const pair=carriedPair(s,normalized);
  if(pair)return [pair];
  const assets=inventoryTally(s,normalized);
  if(assets)return [assets];
  const request=balanceRequest(normalized);
  const hypothetical=looseIfCarried(s,request);
  const budget=hypothetical||currentBudget(s,request,laterTrip.test(normalized));
  if(budget===null)return [];
  if(budget||purseCount(s,request))return [{id:'fact_purse',kind:'query',ops:[],anchor:budget?moneyQuestion:countVerb,balanceOnly:true,
    label:'Count only my current spendable money, excluding any coins held separately. No payment, movement or transfer.',
    answer:purseBalance(s)+(hypothetical?' Carrying the bowl intact would leave that amount unchanged.':'')}];
  if(s.flags.reedsInspected&&(separateBalance(normalized)||contentsTally(normalized)))
    return answerFor(s,'how many crowns are left in the bowl');
  const stance=currentStance(s,normalized);
  if(stance)return [stance];
  const prompts=questions(normalized);
  if(!prompts.length||prompts.length>3)return [];
  if(findCount(prompts.join(', ')))return s.flags.reedsInspected?[findBreakdown(s)]:[];
  const facts=[];
  for(const q of prompts){
    if(origin.test(q)&&facts.length){
      if(facts.at(-1).id==='fact_signal')continue;
      return [];
    }
    const fact=answerFor(s,q)[0];
    if(!fact)return [];
    facts.push(fact);
  }
  const unique=[...new Map(facts.map(x=>[x.id,x])).values()];
  if(unique.length===1)return unique;
  return [{id:'fact_recap',kind:'query',ops:[],anchor:unique[0].anchor,
    label:unique.map(x=>x.label).join(' and '),answer:unique.map(x=>x.answer).join(' ')}];
}

function answerFor(s,q){
  const f=s.flags,visited=site=>s.scene===site||s.visited.includes(site);
  const answer=(id,label,anchor,words)=>[{id:'fact_'+id,label,kind:'query',ops:[],anchor,answer:words}];
  const balance=purseBalance(s);
  const previous=s.memory?.events.at(-1);
  const change=field=>previous?.turn===s.turn&&previous.changes.find(c=>c.field===field);
  const pastQuestion=past.test(q);
  if(possibility.test(q))return capability(s,q,answer);
  const items=s.inventory.filter(name=>inventoryDefinition(name));
  const contents=packContents(s);

  // The named object can precede a more recent gift. Resolve the subject
  // before interpreting a relative clause such as “that she handed me”.
  if(map.test(q)&&landmarks.test(q)&&!bowl.test(q)){
    if(/\b(?:who|whose|your|his|their|he|him|gorren|ogre|her (?:own )?(?:map|sketch|drawing|diagram)|give me another|spare|borrow|lend|worth|cost)\b|, (?:what|which|where|how|did|do|does|can|could)\b/.test(q))return [];
    const held=items.find(name=>inventoryDefinition(name).id==='charcoal_star_map');
    if(!held)return [];
    if(/\b(?:mara|hunter|she|gave|handed|passed|received)\b/.test(q)&&!witnessed(s,'camp','hunterMap',true,held))return [];
    const names=BIBLE.chart.map(id=>BIBLE.locations[id].name.replace(/^The /,'the '));
    return answer('map','Recall landmarks shown on my carried map',map,
      'Your charcoal map shows '+names.slice(0,-1).join(', ')+' and '+names.at(-1)+'.');
  }
  if(holdingsQuestion(q)&&contents)
    return answer('assets','Check both spendable crowns and carried items',purse,balance+' '+contents);

  // Reading a chart and sending a signal are independent. Even after a
  // reply, only the site of the light is known, never who held it.
  const implicit=/\b(?:it|that|they|anyone|anybody) (?:work(?:ed)?|answer|see|notice|hear|reply|flash|signal|get through)\b/;
  // A guessed source is a question, never evidence of who answered.
  // A personal gesture needs a different interpretation.
  const distant=glimmer.test(q)&&/\b(?:back|return|answering|from|landmark|where)\b/.test(q)&&
    !chart.test(q)&&!otherOwner.test(q)&&!/\b(?:eyes?|person|man|woman|at me|at us)\b/.test(q);
  const reply=change('flags.towerSignal')?.after&&f.towerSignal&&previous.entities.includes('tower.lantern')&&
    (implicit.test(q)||origin.test(q));
  if(visited('tower')&&(s.scene==='tower'||/\b(?:tower|starwatch|signal|lantern|keep)\b/.test(q))&&
     (reply||distant&&pastQuestion||signal.test(q)&&(pastQuestion||/\b(?:who|any|burning|lit|alight|out|dark|unlit)\b/.test(q)))){
    return answer('signal','Recall the tower signal and where any answering light came from. No new signal.',signal.test(q)?signal:distant?glimmer:origin.test(q)?origin:implicit,
      f.towerSignal?'The lantern at Starwatch burns. A matching light answered from the Ashen Keep. You couldn’t see who sent it.':
      (f.towerLore?'You read the chart. ':'')+'The tower lantern is still dark. You haven’t sent a signal or seen an answering light.');
  }
  const recentChart=s.scene==='tower'&&f.towerLore&&engraving.test(q)&&!bowl.test(q)&&
    (change('flags.towerLore')?.after||recentMeaning(s).reference==='tower.chart');
  if(visited('tower')&&(chart.test(q)||recentChart)&&pastQuestion&&(s.scene==='tower'||/\b(?:starwatch|tower|chart)\b/.test(q)))
    return answer('chart','Recall the reading of the star chart',chart.test(q)?chart:engraving,f.towerLore?
      'You copied the alignment from the brass chart. A silver ring marks the third moon. The note reads “'+BIBLE.discoveries.sky.truth+'”':
      'You haven’t deciphered the star chart yet.');

  if(visited('bridge')&&toll.test(q)&&/\b(?:paid|waived|settled|still owe|square|already|accepted|did (?:i|we) pay|did (?:he|gorren) (?:take|accept))\b/.test(q)){
    const result={guarding:'Gorren still bars the bridge. The toll remains unpaid.',paid:'You paid Gorren three crowns. You have passage.',
      charmed:'Gorren accepted your story for passage. He took no coins.',waived:'Gorren waived the toll. You have passage.'}[f.ogre];
    if(result)return answer('toll','Recall the passage agreement and current balance',toll,result+' '+balance);
  }

  if(f.reedsInspected&&bowl.test(q)&&finds.test(q)&&pastQuestion)
    return answer('etching','Recall the marks on the clay bowl',finds,f.bowlStudied?
      'On the bowl a line joins the reeds to a low arch. A figure at each end dips a stick in the water.':
      'You haven’t studied the surface of the bowl yet.');
  if(bowl.test(q)&&relativeAmount.test(q)&&/\b(?:purse|pouch|wallet|pockets?|loose|spendable)\b/.test(q)){
    const comparison=compareFunds(s,q);
    return comparison?answer('bowl','Compare both counts and say which holds more money, my purse or the bowl. No transfer.',bowl,comparison):[];
  }
  if(bowl.test(q)&&/\b(?:many|left|remain\w*|inside|contents|hold\w*|coins?|crowns?|money|cash)\b/.test(q)){
    if(!f.reedsInspected||/\b(?:his|hers?|their|theirs|your|mara|gorren|ogre|hunter)\b/.test(q))return [];
    const n=remaining(f);
    return answer('bowl','Report both counts. Give my loose spendable purse balance excluding the bowl, and how many coins remain inside the bowl. No movement or transfer.',bowl,
      (f.bowlTaken?'You carry the bowl. ':'The bowl stayed in the reeds. ')+(n?'It holds '+crowns(n)+'. ':'It is empty. ')+balance+
      (n?' The bowl’s contents are separate.':''));
  }
  if(availableFunds.test(q))return answer('purse','Report the money I can spend right now',availableFunds,balance);
  if(purse.test(q)&&!historicalBalance.test(q)&&/\b(?:how many|how much|my balance|have left|still have|still got)\b/.test(q)&&
     !/\b(?:afford|worth|earn|hers?|his|their|you|your|mara|gorren|ogre|hunter|they|he|she|spend|pay|price|cost|charge|bowl|reeds|toll|spare|lend)\b/.test(q))
    return answer('purse','Count spendable crowns',purse,balance);
  if(pack.test(q)&&/\b(?:i|we|me|us|my|our|mine|inventory)\b/.test(q)&&!/\b(?:your|her|his|their|offer|lend|borrow|spare|another|more|cost|worth|enough|yesterday)\b/.test(q)){
    // Never use text supplied by an unrecognized inventory entry as an answer.
    const inventory=change('inventory');
    const added=inventory&&items.filter(name=>inventory.after.includes(name)&&!inventory.before.includes(name));
    if(added?.length&&acquired.test(q)&&/\b(?:what|which|where)\b/.test(q)&&
       !/\b(?:he|gorren|ogre|they|you)\b/.test(q)&&(!/\b(?:mara|she|hunter)\b/.test(q)||previous.scene==='camp'))
      return answer('receipt','Recall what just entered my pack',pack,'You just added '+added.join(', ')+' to your pack.');
    if(/\b(?:she|he|they|mara|gorren|gave|handed|ogre|hunter|you)\b/.test(q))return [];
    if(contents&&!/\b(?:did|before|earlier|previously|was|were)\b/.test(q))
      return answer('possession','Check what I carry now',pack,contents);
  }

  // "Again" in an instruction calls for a fresh observation. The previous
  // reading is still available to a genuine question about what it showed.
  if(current.test(q)&&(pastQuestion||/^do (?:the|my|our|those|these) (?:soundings|readings|measurements)\b/.test(q))&&!fieldTest(q)&&
     !/^do (?:a |the |another |that |this |one more |the same )?(?:(?:water|depth|current) )?(?:test|check|sounding|probe|measurement)(?:[,.!?]|$| (?:again|once|here|there|now|with|using|at|on|in|for)\b)/.test(q)&&
     /\b(?:readings?|measure\w*|probe\w*|soundings?|sounded|tested|depth|connect\w*|join\w*|again|compare|learn\w*|discover\w*)\b/.test(q)){
    const findings=Object.values(BIBLE.soundings).filter(([flag])=>f[flag]).map(([,words])=>words);
    if(f.sawUndertow)findings.push('The currents join under the chapel floor at the Bellrace.');
    if(findings.length)return answer('current','Recall completed water soundings',current,findings.join(' '));
  }
  if(f.noiseInvestigated&&disturbance.test(q)&&pastQuestion&&/\b(?:what|which|who|remember|remind)\b/.test(q)&&
     (s.scene==='crossroads'||/\b(?:fork|road|twig|branch|snap|deer)\b/.test(q)))
    return answer('tracks','Recall the source of the snap',disturbance,'An ivy-antlered deer broke the branch behind you and vanished into the trees.');
  return [];
}

// Capability questions are deliberately narrower than actions. Check what
// is present and usable now, without revealing the results of trying it.
const pick=/\b(?:take|pick up|lift|carry|bring|pack|grab|stow|haul|lug|tote|pocket|collect|keep|remove)\b/;
const probe=/\b(?:probe|sound(?:ing)? (?:the |this |that )?(?:water|pool|stream|current)|depth|deep|bottom|riverbed|bed of the stream)\b/;
const containerRef=/\b(?:it|that|this|the (?:whole|entire) (?:lot|thing)|everything|all of (?:it|that))\b/;
function capability(s,q,answer){
  if(/\b(?:trade|sell|buy|offer|give|hand over|pay|owe|ask|swap|throw|spill|break|drop|discard|hide|damage|force|other side|unlock|open|guarantee)\b/.test(q)||directive.test(q))return [];
  const {entities}=getSceneAffordances(s);
  const can=(id,act)=>entities.some(e=>e.id===id&&e.visible&&!e.owner&&e.capabilities.includes(act));
  const has=id=>entities.some(e=>e.id===id&&e.owner==='self'&&e.visible);
  const remembered=recentMeaning(s);
  const target=remembered.reference||s.flags.focusId;
  if(pick.test(q)){
    if(/\b(?:look|peek|glance|moment|time|picture|step|rest|sniff|whiff|closer|study|inspect|examine)\b/.test(q))return [];
    const indirect=containerRef.test(q)&&['valley.bowl','valley.coins','inventory.clay_bowl'].includes(target);
    if((bowl.test(q)||indirect)&&(can('valley.bowl','take')||has('inventory.clay_bowl'))){
      const n=remaining(s.flags);
      const held=has('inventory.clay_bowl');
      const contents=n?crowns(n)+' inside':'no coins inside';
      return answer('carry_bowl','Can I carry the bowl with its contents?',pick,
        (held?'You already carry the bowl with ':'Yes. You can lift the bowl with ')+contents+
        '. Only coins you move into your purse count as spending money.');
    }
    const items=[
      [/\b(?:branch|stick|limb|bough|staff)\b/,'forest.branch','inventory.sturdy_branch','sturdy branch'],
      [/\b(?:amulet|charm|talisman|trinket|pendant|relic)\b/,'chapel.charm','inventory.silver_moon_charm','silver moon charm']
    ];
    for(const [name,source,id,what] of items)if(name.test(q)&&!bowl.test(q)){
      if(has(id))return answer('held_item','Check if I already carry this item',name,'You already have the '+what+' in your pack.');
      if(can(source,'take'))return answer('available_item','Check whether this item can be taken',name,'Yes. The '+what+' is within reach. You can put it in your pack.');
    }
  }
  if(probe.test(q)&&!pick.test(q)&&!/\b(?:swim|dive|jump|wade|drink|cross|reach across)\b/.test(q)){
    const water=Object.keys(BIBLE.soundings).some(id=>regionalObject(s,id)?.affordances.includes('probe'));
    if(!water)return [];
    const branch=has('inventory.sturdy_branch');
    const reply=/\b(?:rope|cord|line|hands?|fingers?)\b/.test(q)?
      'That method only tests the surface. ':'';
    return answer('depth_tool','Check whether my gear can test the water depth',probe,reply+
      (branch?'You can probe the water with your sturdy branch.':'You need a straight stick to probe the depth. You have none in your pack.'));
  }
  if(/\b(?:read|decipher|study|consult)\b/.test(q)&&chart.test(q)&&can('tower.chart','read')&&!map.test(q))
    return answer('read_chart','Can I read the chart here?',chart,'Yes. The brass star chart is here, within reading distance.');
  if(signal.test(q)&&/\b(?:light|ignite|send|kindle|signal)\b/.test(q)&&can('tower.lantern','light'))
    return answer('send_signal','Can I send a signal here?',signal,s.flags.towerSignal?
      'The signal lantern is already burning.':'Yes. The signal lantern hangs beside the stair, still unlit.');
  return [];
}

// No subject matched the ordinary fact lookup. For a request to recall
// something, make the available topics selectable independently of the
// player's nouns. Use the same private fact builders as direct questions.
// Neither the keys used internally nor the answer text enters the prompt.
export function memoryMenu(s,text){
  if(!s.turn||!text||text.length>MAX_REQUEST||/["“”`]|\b(?:if|unless|would|could i|might|maybe|what happens|what next|say|ask|tell (?:him|her)|give|offer|spare|leave|pay|cross|take|grab|stow|pocket|carry|transfer|read again|reread|promise\w*|pledge\w*|oath|job|instructions|ignore|then|instead|aloud|burn|light the|go|head|walk|search|examine|touch|listen|wait|show her|show him|how to)\b/.test(text))return [];
  if(!/\b(?:recall|remind|refresh|remember|my notes|my memory|was that|was it|had we|have i already|did i already|i forget|i forgot|bring me up to speed|recap|go over|what did|what was|who was|where did)\b/.test(text))return [];
  return rememberedTopics(s,text);
}

// Some utterances tell us who and when without ever naming the thing.
// Let the interpreter ground such a question against known topics. These
// choices carry no executable command and cannot perform a new search.
export function rememberedTopics(s,text){
  if(currentBudget(s,balanceRequest(text.replace(questionPause,'')))===null)return [];
  const f=s.flags,records=[];
  function offer(known,key){
    if(!known)return;
    const result=answerFor(s,key)[0];
    if(result)records.push(result);
  }
  offer(f.noiseInvestigated,'what made the snap earlier');
  offer(f.towerSignal&&!glimmer.test(text),'who answered my tower signal earlier');
  offer(f.towerLore,'what did i learn from the tower chart');
  offer(f.bowlStudied,'what did i see in the bowl etching');
  offer(f.reedsInspected&&!(bowl.test(text)&&otherOwner.test(text)),'how many coins are left in the bowl');
  offer(f.ogre!=='guarding','was the toll paid');
  offer(true,'what did my water soundings reveal');
  offer(true,'what am i carrying');
  offer(!historicalBalance.test(text),'how much is in my purse');
  return records;
}
