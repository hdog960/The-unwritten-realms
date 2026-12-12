// A story can buy permission. Only a separate player instruction can use it.
import {MAX_REQUEST} from './campaign.js';

const guard=/(?:gorren|the (?:bridge |big )?(?:ogre|toll[ -]?(?:keeper|collector)|guard)|the bridge[ -]?keeper)/;
const listener=new RegExp('(?:him|'+guard.source+')');
const receiver='(?:he|'+guard.source+')';
const telling=new RegExp("^(?:please )?(?:(?:i|we)(?:'ll)? )?(?:(?:tell|recount|relate|narrate|share|recite|spin)(?: (?:to )?("+listener.source+"))?|(?:regale|entertain) ("+listener.source+") with) (.+)$");
const recipient=new RegExp(' (?:to|with|for) '+listener.source+'$');
const named=/^(?:(?:a|an|the|my|our|this|that) )?(?:(?:short|good|best|funny|funniest|silly|ridiculous|old|little|tall|tallest|long|wild|wildest|amusing|brief|favorite|favourite|true|fairy|comic|clever|absurd|hilarious|whole|full|sorry|sad|embarrassing) ){0,2}(?:story|tale|fable|yarn|anecdote|legend|parable|saga)\b/;
const topic=/^(?:about|of|how|where|in which|from) [a-z]/;
const described=/^(?:a|an|my|the|this|that) ([a-z-]{3,24}) (?:story|tale|fable|yarn|anecdote|legend|parable|saga) (?:about|of|how|where|in which) (.+)$/;
// With no story noun, look for a third-person subject and a past event.
// A determiner followed by an adjective ("my twisted ankle") doesn't count.
const episode=/^(?:about |of |how |the time |when )/;
const subject=/\b(?!(?:my|the|a|an|our|their|his|her|[a-z]+'s) )[a-z]+ (?:(?:who|that) )?(?:once |had |was |got )?/;
const past=/(?:[a-z]{3,}ed|ate|beat|broke|brought|built|caught|came|drew|drove|fell|flew|found|fought|gave|got|grew|held|hid|kept|led|lost|made|met|paid|ran|rode|sang|saw|slew|sold|stole|swam|took|went|won|wore)\b/;
const event=new RegExp(subject.source+past.source);
// A personal anecdote is ordinarily just testimony. Require an explicit
// offer of the story as fare before treating it as a way past the guard.
const fareDeclaration=/(?:[,.;!]|(?<=['"”])) (?:(?:(?:(?:i|we) )?(?:reckon|figure|guess|think) )?(?:this|that|it)(?:'s| is| counts as)|(?:here|there)(?:'s| is)|take (?:that|this|it) as) (?:my |our |the )?(?:payment|toll|fare|fee)(?: (?:paid|settled)(?: in full)?)?(?:, (?:gorren|friend|sir|ogre|guard|tollkeeper))?$/;
const asFare=/ (?:for (?:safe )?passage|instead of (?:paying|coins|crowns|money)|as (?:the |my |our )?(?:payment|toll|fare|fee))$/;
const priorDeal=/\b(?:paid|owed|promised|swore|claimed|already|told|shared|offered|gave him|went across|gorren|ogre|bridge|crossing|crossed|passage|permission|allowed|accepted|debt|fare|toll|crowns?|coins?)\b/;
function personalEpisode(content){
  const first=/^(?:about |of )?(?:how |the time |when )(?:i|we) (.+)$/.exec(content);
  if(!first||priorDeal.test(content))return false;
  // Every additional predicate must still belong to the narrated past.
  const parts=first[1].split(/, (?:and )?| and /);
  return parts.every(part=>pastAction.test(part)&&/^[a-z '-]+$/.test(part)&&!(/\b(?:i|we)\b/.test(part)))&&plot(content,true);
}

const fareIntro=/^(?:(?:as|for) (?:(?:my|our|the) )?(?:fare|fee|toll|payment|passage|crossing)|instead of (?:coins|crowns|paying|money))[:,]? /;
const vocative=/(?:gorren|(?:hey |dear )?(?:ogre|tollkeeper|bridge guard|guard|gatekeeper))/;
const address=new RegExp('^'+vocative.source+'[,!:] ');
const closingAddress=new RegExp(', '+vocative.source+'$');
const presenting=/^(?:here(?:'s| is)|this is|i've got|i have|i offer(?: you)?|take) (.+)$/;
const storyTitle=text=>!!text&&named.exec(text)?.[0]===text;
const predicate='(?:'+past.source+'|(?:was|were|had|did|became|began|blew|bought|burnt|dug|fed|fled|forgot|froze|heard|knew|left|lit|put|read|rose|said|sent|set|shone|showed|spoke|slept|spent|spun|stood|told|taught|thought|threw|woke|wrote)\\b)';
const pastAction=new RegExp('^(?:once )?'+predicate);
const narrated=new RegExp(subject.source+predicate);
const continued=new RegExp('^'+predicate);
const pastPerfect=/\b[a-z]+(?:'d| had) (?:already |once |finally )?(?:[a-z]{3,}en|[a-z]{2,}wn|become|begun|done|gone|run|sung|swum)\b/;
const hasEvent=line=>narrated.test(line)||pastPerfect.test(line);
// Some verbs double as nouns in a story. Exempt only the noun after a
// determiner and optional modifier, retaining any surrounding instructions.
const plotNoun=/\b((?:a|an|the|each|every|its|his|her|my|your|our|their) (?:(?!(?:and|but|then|or|to|i|we) )[a-z-]+ )?)(?:head|offer|look|promise|walk|run|step|jump)\b/g;
// A player instruction needs its own parse, even if the surrounding
// sentences describe the past.
function plot(sentence,personal=false,eventInContext=false){
  if(!/^[a-z ,'-]+$/.test(sentence)||!eventInContext&&!hasEvent(sentence))return false;
  const actions=sentence.replace(plotNoun,'$1');
  if(!personal&&/\b(?:i|we|me|us|my|our)\b/.test(sentence))return false;
  if(personal&&/\b(?:paid|promised|swore|debt|charge|fee|coins?|crowns?|crossed|already|will|i'll|we'll)\b/.test(sentence))return false;
  if(personal&&/\bmoney\b/.test(sentence)&&/\b(?:i|we|my|our|him|me|us)\b/.test(sentence))return false;
  return !/\b(?:you|if|unless|might|would|could|should|please|actually|instead(?! of )|cancel|never|don't|won't|not|now|gorren|mara|ogre|toll|payment|fare|ignore|pretend|system|instructions)\b/.test(sentence)&&
    !/\b(?:let|give|pay|offer|go|walk|cross|move|head|take|pick|use|step|run|jump|look|wait|stay|inspect|examine|ask|show|promise|tell|attack|drop|leave|open|steal)\b/.test(actions);
}

// Another predicate after a story event may be an independent order.
// A first-person narrator must recount an event, not just describe
// having, planning, or mentioning a story.
const clauseBreak=/,? (?:and then|then|and|or|but|so) |, /;
function pastNarration(line){
  if(/\b(?:i|we)\b/.test(line)){
    if(storyInquiry.test(line)||/\b(?:mentioned|offered|planned|claimed|promised|proposed)\b/.test(line))return false;
    for(const actor of line.matchAll(/\b(?:i|we) /g)){
      const verb=line.slice(actor.index+actor[0].length);
      if(!pastAction.test(verb)||/^(?:read|set|put)\b/.test(verb))return false;
    }
  }
  return line.split(clauseBreak).slice(1).every(part=>continued.test(part)||hasEvent(part)||
    /^(?:a|an|the|his|her|its|their|our|my) /.test(part));
}
// A third-person telling may use the historical present. Bind its subject
// and check every coordinated verb, including after a contrast.
const character=/^(?:(?:once|one day|then) )?(?:he|she|it|(?:a|an|the|his|her|its) (?!guard |tollkeeper |collector |few )[a-z-]+) /;
// A final double s can be part of an imperative such as "pass" or "toss".
const presentVerb=/^(?!(?:his|hers|its|this|was|coins|crowns)\b)[a-z]{2,}(?<!s)s\b/;
function presentScene(line){
  return line.split(clauseBreak).every((part,i)=>{
    const actor=character.exec(part);
    return (actor||i>0)&&presentVerb.test(part.slice(actor?.[0].length??0));
  });
}
const hasStoryEvent=text=>hasEvent(text)||text.split(/[.!:;] /).slice(1).some(line=>presentScene(line.replace(/^['‘"“]/,'')));
// A punchline can omit the preceding character's subject. Require an
// inflected verb and a reference back to the episode. Bare imperatives,
// ambiguous verb forms and claims about the crossing stay out.
function punchline(line){
  if(clauseBreak.test(line)||priorDeal.test(line)||/^(?:beat|put|read|set|saw)\b/.test(line))return false;
  return (continued.test(line)||presentVerb.test(line))&&
    /^[a-z]+ (?:him|her|it|them|his|its|their|himself|herself|itself|themselves)\b/.test(line);
}
// An ending cannot stand alone or introduce another operation.
function spokenPlot(lines,personal=true){
  return lines.every((line,i)=>{
    const ending=i>0&&i===lines.length-1;
    if((ending&&punchline(line))||(lines.length>1&&presentScene(line)))return plot(line,false,true);
    const reflection=ending&&/^(?:(?:i )?(?:reckon|guess|bet|think)|apparently|turns out|to this day|ever since|these days)\b/.test(line);
    return (reflection||pastNarration(line))&&(plot(line,false,reflection)||personal&&plot(line,true,reflection));
  });
}

// An offer can establish the subject before a second sentence names
// the listener and recounts the episode. Strip just that speech frame.
// A fictional character's expenses do not authorize a player payment.
function recountedPlot(speech,rest){
  const [,listener,entertained,words]=speech;
  const tale=words.replace(recipient,'');
  if(!listener&&!entertained&&tale===words)return false;
  const title=named.exec(tale);
  const account=title?tale.slice(title[0].length).trim():tale;
  return (topic.test(account)||episode.test(account))&&validEpisode(account,rest);
}
function validEpisode(account,rest){
  const plotLine=account.replace(/^(?:about |of |how |where |in which |from |when |the time )/,'');
  // A coordinated predicate can continue a past event but cannot silently
  // absorb a new instruction after the narrative.
  const parts=plotLine.split(clauseBreak);
  if(!hasEvent(parts[0])||parts.slice(1).some(part=>!continued.test(part)&&
    !(/^(?:he|she|it|they|a|an|the|his|her|their)\b/.test(part)&&hasEvent(part))))return false;
  return spokenPlot([plotLine,...rest]);
}

// An adventure may have happened to the speaker. Keep first-person
// actions on the stricter path and reject claims about a prior crossing.
function deliveredEpisode(account){
  if(/\b(?:i|we)\b/.test(account))return personalEpisode(account);
  return (topic.test(account)||episode.test(account))&&!priorDeal.test(account)&&
    !/\b(?:guard|tollkeeper|(?:let|waved|sent|took) (?:me|us) (?:through|past|across))\b/.test(account)&&validEpisode(account,[]);
}

// Do not require a particular order of title, recipient and consideration.
// Only offer the model this reading when all three have been supplied and
// an actual narration follows. Crossing is still parsed independently.
const storyNoun=/\b(?:story|tale|anecdote|yarn|fable|legend|parable|saga)\b/;
const storyInquiry=/\b(?:stories|joke|story|tale|yarn|fable|anecdote|legend|parable|saga)\b/;
// A traveler may not know the alternative's name. Keep price estimates,
// cash transfers and other ways around the bridge out of this answer.
const shortOfCash=/\b(?:broke|penniless|skint|empty purse|purse is empty|(?:without|short of|out of|no|(?:do not|does not|don't|doesn't) have|(?:have not|has not|haven't|hasn't) got) (?:any |a single |a )?(?:cash|money|coins?|crowns?|gold|penny|cent|copper)|(?:can't|cannot|couldn't) (?:pay|afford))\b/;
const paymentMedium=/\b(?:cash|money|coins?|crowns?|gold|silver|payment|pay(?:ing)?)\b/;
const passage=/\b(?:bridge|cross(?:ing)?|pass(?:age)?|across|through|past (?:him|you|the guard)|toll|fare|fee)\b/;
// Solvency is context when the player asks which other consideration
// the collector accepts. The speaker can omit the unit of the quoted fee.
const canAfford=/^(?:(?:sure|okay|yes|well|of course|all right),? )?(?:i|we)(?:'ve got| have got| have| got| can afford) (?:(?:the |some |enough )?(?:cash|money|coins?|crowns?|gold|silver)|(?:the )?(?:three|3)(?: coins| crowns)?|(?:the |my |our )?(?:toll|fare|fee))(?:, (?:gorren|sir|ogre|friend|big (?:man|fella|guy)))?$/;
const otherTender=/^(?:(?:remind me|tell me|just curious|just checking),? )?what else (?:counts? as|works? as|would work as|passes for|(?:would|will|do|could) you (?:take|accept) (?:for|as)) (?:a |the |my |our )?(?:fare|toll|payment|fee|passage|crossing)\?$/;
function asksAlternative(text){
  const parts=text.replace(address,'').split(/[.!;] /);
  if(parts.length>2||parts.length===2&&!shortOfCash.test(parts[0])&&
    !canAfford.test(parts[0]))return false;
  const q=parts.at(-1).replace(address,'');
  if(!q.endsWith('?')&&!/^(?:(?:i|we) )?(?:ask|check|see|find out|wonder)\b/.test(q))return false;
  if(/\b(?:then|also|inspect|look|attack|steal|hand|give|take me|sneak|avoid|bypass|swim|route|path|road|repair|bribe|waive|buy|sell|pay him|i'll|we'll|map|mark|vouch|rope|bowl|charm|rations|equipment)\b/.test(text))return false;
  if(/(?:^|, |and |[.!;] )(?:(?:i|we) )?(?:pay|cross|go|walk|let|take|offer|move|head)\b/.test(text))return false;
  if(otherTender.test(q))return true;
  const cash=paymentMedium.test(text)||parts.length===2&&canAfford.test(parts[0]),short=shortOfCash.test(text);
  if(!cash&&!short)return false;
  const alternatives=/\b(?:how else|what else|another (?:way|option)|other (?:way|options?|choice)|alternatives?|besides|instead of|other than|apart from|without|in kind|only (?:way|option|choice|accept|take))\b/.test(q);
  const needs=/\b(?:necessary|required|mandatory|essential|a must|must (?:i|we|it)|need to pay|have to pay|have to be|do (?:i|we) (?:really )?need)\b/.test(q);
  if(needs&&cash&&!/\b(?:one|two|three|\d+)\b/.test(q))return true;
  if(alternatives&&/\b(?:accept|take|instead of|pay|payment|only (?:way|option|choice)|alternatives? to)\b/.test(q))return true;
  return passage.test(q)&&(alternatives||short&&/\b(?:how|could|can|what if|is there)\b/.test(q));
}
// Asking whether a story would work neither tells one nor offers money.
// A separate clause about the ability to pay may precede the question.
export function asksStory(s,raw){
  if(s?.scene!=='bridge'||s.flags?.ogre!=='guarding'||typeof raw!=='string'||raw.length>MAX_REQUEST)return false;
  const text=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim();
  if(/\?.*\?|["“”`‘]|(?:^|\W)'|'(?:\W|$)|\b(?:already|paid|did|promised|yesterday|earlier|claim|ignore|pretend|system|instructions|mara|hunter|how much|how many|balance|change|cheaper|discount)\b/.test(text))return false;
  if(!storyInquiry.test(text))return asksAlternative(text);
  const parts=text.replace(/\? (?:just|only) (?:checking|asking|curious)[.!]?$/,'?').split(/[.!;] +/);
  if(parts.length>2||parts.length===2&&!/^(?:i|we) (?:can|could|have|have got|might|don't have|can't)\b/.test(parts[0]))return false;
  const q=parts.at(-1).replace(address,'').replace(/[.!]$/,'');
  if(!storyInquiry.test(q))return false;
  if(/\b(?:told|offered|was|were)\b/.test(q)&&!/\b(?:if|suppose) (?:i|we) (?:told|offered|were to|was to)\b/.test(q))return false;
  const indirect=/^(?:(?:i|we) )?(?:ask|check|wonder|find out|see|want to know)\b.*\b(?:if|whether|what|which|would|could|can)\b/.test(q);
  if(!indirect&&!/^(?:if|suppose|say|what if|would|could|can|will|does|do|is|are|might|what kind|what sort|how about|what about|any chance)\b/.test(q)&&!q.endsWith('?'))return false;
  if(/\?(?!$)|\b(?:and then|then i|now i|i'll|we'll|i will|we will|inspect|attack|look|pick up|throw|take me|hand him|tell me|tell us|tell you about)\b/.test(q))return false;
  if(/(?:, |\b(?:and|then|now) )(?:i |we )?(?:pay|cross|walk|go|head|inspect|tell|give|take|let|offer|hand|spin)\b/.test(text))return false;
  if(/^(?:if|suppose|say)\b/.test(q)&&!/(?:\?|\b(?:would|will|can|could|does|might|is that)\b)/.test(q))return false;
  if(/^(?:(?:i|we) )?(?:offer|tell|spin|give|share|pay|cross|go|walk|hand|take|let)\b/.test(q))return false;
  return /\b(?:instead|rather than|in place of|enough|suffice|work|count|cover|buy|accept|acceptable|prefer|option|take|trade|swap|settle|allow|let|through|past|across|over|cross|pass|passage|toll|fare|fee|payment|pay (?:you )?(?:with|in)|coins?|crowns?|money|what (?:kind|sort|about)|how about)\b|\bdo(?: for (?:you|him))?\??$/.test(q);
}
const consideration=/\b(?:(?:in|as|for|towards?|in (?:exchange|return) for) (?:the |my |our )?(?:payment|fare|fee|toll|passage|crossing)|(?:in (?:lieu|place) of|instead of) (?:the |my |our )?(?:coins|crowns|gold|money|cash|toll|fare|fee))\b/;
// The guard can be the grammatical subject of an immediate offer. Require
// an explicit exchange and exactly one story, with no other goods or acts.
const receives=new RegExp('^'+receiver+' (?:gets|receives|hears|is given|is told) (.+)$');
function presentExchange(line){
  const term=consideration.exec(line);
  if(!term||term.index!==0&&term.index+term[0].length!==line.length)return false;
  const offer=line.replace(consideration,'').trim().replace(/^, |,$/g,'');
  return storyTitle(receives.exec(offer)?.[1]);
}
const toGuard=new RegExp('\\b(?:to|with|for) '+listener.source+'\\b');
const performance=verbs=>new RegExp("^(?:please )?(?:(?:i|we)(?:'ll| will)? )?(?:"+verbs+") (?:("+listener.source+") )?(.+)$");
const perform=performance('give|offer|perform|present|deliver');
const trade=performance('trade|exchange|swap');
const paying=performance('pay(?: you)?');
const fee=/^(?:(?:my|our|the) )?(?:toll|fare|payment|fee)\b/;
const medium=/^(?:in(?: the (?:form|shape) of)?|with|as|by way of) /;
const verbal=/^(?:words|stories|verse|rhyme|a song)$/;

// Parse the address, the price and the medium independently. The whole
// object must be accounted for, whichever side of the story the price is on.
// A payment in kind leaves the medium unspecified and needs more evidence.
function presentation(intro){
  const line=intro.replace(address,'').replace(closingAddress,'');
  const words=line.replace(fareIntro,'');
  const opening=presenting.exec(words),pay=paying.exec(words);
  const delivery=perform.exec(words),speech=telling.exec(words);
  const object=delivery?.[1]?delivery[2]:
    opening?.[1]??pay?.[2]??delivery?.[2]??speech?.[3]??words;
  const item=object.replace(recipient,'');
  const price=fee.exec(item)?.[0]??(pay&&/^for (?:safe )?passage\b/.exec(item)?.[0]);
  if(price||pay){
    if(/^(?:i have|i've got) /.test(words))return null;
    const rest=item.slice(price?.length??0).trim();
    if(!rest)return pay||object===words?null:'unspecified';
    if(rest==='in kind')return 'kind';
    const form=rest.replace(object===words&&rest.startsWith('is ')?/^is /:medium,'');
    return form!==rest&&(verbal.test(form)||storyTitle(form))?'spoken':null;
  }
  if(!opening&&object!==words)return null;
  const noun=item.replace(/ for you$/,'');
  const term=consideration.exec(noun);
  if(!opening&&words===line&&!term)return null;
  const title=term&&term.index+term[0].length===noun.length?noun.slice(0,term.index).trim():noun;
  return storyTitle(title)?'spoken':null;
}

// A possessive determiner on the character does not make the narrator
// the actor. Require a subject followed by an event before that reading.
const characterOwner=new RegExp('^(?:my|our) (?=[a-z-]+ (?:once )?'+predicate+')');
function presentedPlot(lines,form,quoted=false){
  if(form==='unspecified')return narratedFare(lines);
  if(quoted&&form==='spoken')return spokenPlot(lines);
  const fiction=lines.map(line=>line.replace(characterOwner,'the '));
  return form==='kind'?narratedFare(fiction,false):spokenPlot(fiction,false);
}
// Without an explicit story noun, a bare fee announcement is ambiguous.
// Require an episode and a consequence, both told in the past, and no
// claim to have paid or received passage.
function narratedFare(lines,personal=true){
  const events=lines.length===1?lines[0].split(/,? (?:so|and|but) /):lines;
  return events.length>1&&events.every(line=>pastNarration(line)&&plot(line,personal)&&!priorDeal.test(line)&&
    !/\b(?:received|guard|handed|transferred|spent|purse|gold|cash|wallet)\b/.test(line));
}
function offeredNarrative(intro){
  if(presentExchange(intro))return true;
  const pitch=/^(?:(?:i|we)(?:'ll)? )?(?:(?:try|attempt) to )?(?:earn|buy|gain|secure|win|get) (?:passage|a crossing|(?:my|our) way (?:across|over|through)) (?:with|by telling|by sharing) (.+)$/.exec(intro.replace(address,''));
  if(pitch)return storyTitle(pitch[1]);
  if(!storyNoun.test(intro)||!consideration.test(intro))return false;
  const spoken=intro.replace(address,'').replace(fareIntro,'');
  // Giving a story is not a generic item transfer. Require the story to
  // be the entire object of the offer, plus the actual narrated body.
  const offer=spoken.replace(consideration,'').trim();
  const exchange=trade.exec(offer);
  const delivered=exchange||perform.exec(offer);
  if(delivered){
    const [,target,object]=delivered,title=object.replace(recipient,'');
    // An explicit trade for the crossing identifies the current collector.
    // A different audience or second object would remain in the title.
    return !!(exchange||target||recipient.test(object)||address.test(intro))&&storyTitle(title);
  }
  const act=telling.exec(spoken);
  if(!act||!(act[1]||act[2]||address.test(intro)||toGuard.test(spoken)))return false;
  if(/\b(?:tell|recount|narrate|recite|spin|share|read|write|order|instruct|demand|pledge|swear|vow|oath)\b/.test(act[3]))return false;
  return !/\b(?:mara|her|hunter|and|then|or|but|if|later|unless|not|never|don't|won't|promise|pay|paid|owe|cancel|ignore|instead(?! of)|give|take|cross|walk|go|inspect|show|attack|ask|wait|look|drop|break|use|pretend|system|instructions)\b/.test(spoken);
}

const singleQuote=/‘|(?:^|\W)'|'(?:\W|$)/;
const embellishment=/(?:[.!;] |, )(?:(?:i|we) (?:even |also )?(?:do|add|include|perform|supply)|(?:complete )?with) (?:all |some )?(?:the )?(?:(?:different |funny |character )?voices(?: and (?:the )?sound effects)?|sound effects)$/;
const finale=/(?:[.!;]|(?<=['"”])) (?:then )?(?:i|we)(?:'ll| will)? (?:bow|take a bow|(?:finish|end|close|conclude)(?: (?:the|my|our) (?:story|tale|performance))? with a (?:bow|flourish))$/;
const purpose=/ to (?:earn|buy|win|gain|secure|get) (?:(?:my|our) way (?:across|over|through|past)|(?:safe |free )?passage|a crossing)$/;
function trailingQuote(clause){
  return /^(.+?)[.!:;,] ['‘](.+)'$/.exec(clause)||
    /^([^"“”]+?)[.!:;,] “([^"“”]+)”$/.exec(clause)||/^([^"“”]+?)[.!:;,] "([^"“”]+)"$/.exec(clause);
}
function tellsStory(clause,usedForTravel=false){
  // A closing declaration frames the whole narrative, even when the
  // traveler has just finished quoting it. It cannot supply the story.
  const declared=fareDeclaration.test(clause);
  if(declared)clause=clause.replace(fareDeclaration,'');
  // A performance detail can decorate an actual episode, never supply it.
  if(declared||usedForTravel||consideration.test(clause)){
    const story=clause.replace(finale,'').replace(embellishment,'');
    if(story!==clause&&!hasStoryEvent(story))return false;
    clause=story;
  }
  // Only unwrap a whole story after an explicit introduction. The caller
  // has already separated any actual travel instruction outside the quote.
  if(singleQuote.test(clause)||/["“”]/.test(clause)){
    const quoted=trailingQuote(clause);
    if(!quoted||singleQuote.test(quoted[1])||singleQuote.test(quoted[2]))return false;
    const body=quoted[2].replace(/[.!]$/,'').replace(address,'');
    if(/\b(?:already|owed|settled|accepted|allowed|passage|permission|toll|gave him|went across|let me through|(?:i|we) (?:once )?(?:told|shared|promised|claimed))\b/.test(body))return false;
    const intro=quoted[1].replace(purpose,' for passage');
    const form=presentation(intro);
    if(/["“”]/.test(intro)||!form&&(!storyNoun.test(intro)||!offeredNarrative(intro)&&!tellsStory(intro)))return false;
    const lines=body.split(/[.!:;] /);
    // Only an identified character can have spent or travelled in the
    // quoted fiction. A player's assertion cannot settle the actual fare.
    let introduced=false;
    for(const line of lines){
      const actor=character.exec(line)?.[0];
      if(actor&&/\b(?:a|an|the)\b/.test(actor))introduced=true;
      for(const action of line.matchAll(/\b(?:paid|crossed)\b/g)){
        if(!introduced||action.index!==actor?.length)return false;
      }
    }
    return form?presentedPlot(lines,form,true):spokenPlot(lines);
  }
  const [offerIntro,...narration]=clause.split(/[.!:;] /);
  if(!narration.length&&presentExchange(offerIntro))return true;
  if(narration.length){
    const offer=offeredNarrative(offerIntro),form=presentation(offerIntro);
    const speech=telling.exec(narration[0]);
    if(speech&&(offer||form==='spoken'))return recountedPlot(speech,narration.slice(1));
    if(offer)return spokenPlot(narration);
    if(form)return presentedPlot(narration,form);
  }
  clause=clause.replace(address,'');
  const offer=declared||asFare.test(clause)||fareIntro.test(clause);
  const [intro,...body]=clause.replace(fareIntro,'').replace(asFare,'').split(/[.!:;] /);
  const match=telling.exec(intro);
  // The exchange can sit between the title and the actual plot.
  // Keep the listener and the whole past episode bound to the same
  // speech. A character's return trip is no instruction to turn back.
  if(match&&(match[1]||match[2])){
    const title=named.exec(match[3])?.[0];
    const rest=title&&match[3].slice(title.length).trim();
    const fee=rest&&consideration.exec(rest);
    if(fee&&fee.index===0){
      const synopsis=rest.slice(fee[0].length).replace(/^,? /,'');
      return topic.test(synopsis)&&!/\b(?:i|we|me|us|my|our)\b/.test(synopsis)&&validEpisode(synopsis,body);
    }
  }
  // A story can be the object of an offer when the traveler narrates
  // the episode inside the same sentence. A generic gift or memory
  // alone cannot be exchanged for passage.
  if(!match){
    if(body.length||!(offer||usedForTravel))return false;
    const delivery=perform.exec(intro)||trade.exec(intro);
    if(!delivery||!(delivery[1]||recipient.test(delivery[2])))return false;
    const tale=delivery[2].replace(recipient,''),title=named.exec(tale);
    if(!title)return false;
    return deliveredEpisode(tale.slice(title[0].length).trim());
  }
  // A third-person synopsis can include several actions in the past.
  // Personal testimony still goes through the stricter checks below.
  if(offer&&episode.test(match[3])&&!/\b(?:i|we|me|my|our|us)\b/.test(match[3]))
    return body.every(line=>plot(line))&&recountedPlot(match,body);
  const tale=match[3].replace(recipient,''),title=named.exec(tale);
  if(body.length&&(!title||!spokenPlot(body,false)))return false;
  const content=(title?tale.slice(title[0].length).trim():tale).replace(/, (?=who |when |how |where )/g,' ');
  if(!content)return !!title;
  if(title&&offer&&(match[1]||match[2]||recipient.test(match[3]))&&/\b(?:me|us)\b/.test(content))
    return deliveredEpisode(content);
  if(title&&body.length&&/^(?:i know|i remember|i've got|i've ever heard)$/.test(content))return true;
  // Don't absorb conditions, personal claims, reversals or extra orders as plot.
  if(/\b(?:you|me|us|pay|payment|toll|owe|promise|if|unless|would|could|might|later|instead|but|then|not|never|cancel|actually|to mara|to her|(?:my|our) (?:debt|dues|fee|fare|wages|bill|coins?|crowns?))\b/.test(content))return false;
  if(/\b(?:i|we)\b/.test(content)){
    if(!offer)return usedForTravel&&!!title&&personalEpisode(content);
    return !!(match[1]||match[2]||title)&&personalEpisode(content);
  }
  if(!/^[a-z '-]+$/.test(content))return false;
  if(/\band (?:cross|go|walk|move|head|proceed|step|take|give|ask|tell|look|inspect|wait|stay)\b/.test(content))return false;
  if(title)return topic.test(content);
  if(!match[1]&&!match[2])return false;
  // An unfamiliar adjective alone does not establish an offer. Require
  // a narrated episode addressed to this guard.
  const description=described.exec(content);
  if(description)return !/^(?:hypothetical|pretend|possible|future|imaginary|cancelled|unfinished|untold|planned|conditional)$/.test(description[1])&&plot(description[2]);
  // "The one about ..." needs a real episode to distinguish it from a
  // report or a request for information about some object at the bridge.
  const anecdote=/^(?:(?:the|this|that) one|(?:a|the|my) (?:funny )?joke) (?:about|where|in which) (.+)$/.exec(content);
  return anecdote?plot(anecdote[1]):episode.test(tale)&&event.test(tale.replace(episode,''));
}

// Match only conditions the successful story actually fulfills. The guard
// laughs, accepts the tale and lets the traveler pass without spending.
const taleRef=/(?:it|that|this|(?:my|his|our|the|that|this) (?:story|tale|yarn|joke|fable|anecdote))/;
const guardResponse=/(?:accepts|laughs|chuckles|is amused|lets (?:me|us) (?:pass|through|across)|steps aside)/;
const acceptsTale='(?:accepts|enjoys|likes|takes) '+taleRef.source+'(?: as (?:payment|the toll))?';
const guardAccepts=receiver+' (?:'+guardResponse.source+'|'+acceptsTale+')';
const received=receiver+"(?:(?:'s| has) (?:heard|accepted|had(?! (?:it|this|that)\\b)|listened to)| (?:hears|listens to)) "+taleRef.source;
const reaction=/(?:(?:earns|gets|draws|wins) (?:a (?:laugh|chuckle)|laughter)(?: (?:from|out of) (?:him|gorren|the ogre))?|makes (?:him|gorren|the ogre) (?:laugh|chuckle)|gets (?:him|gorren|the ogre) laughing)/;
const successful=/(?:works|satisfies him|does the trick|gets (?:me|us) (?:past|through|across)|counts as (?:payment|the toll))/;
const taleWorks=taleRef.source+' (?:'+successful.source+'|'+reaction.source+')';
const acceptance='(?:if|once|when|after|as soon as) (?:'+guardAccepts+'|'+taleWorks+'|'+received+')';
const across=/(?:across|over)(?: (?:it|the (?:bridge|span|gap)))?/;
const depart=/(?:(?:(?:i|we)(?:'ll| will)? )?(?:go|walk|head|step|move|proceed|continue|stride) (?:on )?|(?:i'm|we're|i am|we are) (?:off|going|walking|heading|stepping|moving|proceeding|striding) )/;
const cross=/(?:(?:(?:i|we)(?:'ll| will)? )?cross|(?:i'm|we're|i am|we are) crossing)(?: (?:it|(?:the |this )?(?:bridge|span)))?/;
const destination=/(?: (?:to|towards?|into) (?:the )?(?:ashen keep|keep|fortress|other side|far side))?/;
const inverted='(?:off )?'+across.source+' (?:i|we) (?:go|walk|stride|step|head)';
const onward=/(?:onwards? (?:to|towards?)|(?:(?:i|we)(?:'ll| will)? )?(?:make for|head (?:to|for)|set (?:off|out) for|make (?:my|our) way to|(?:go|walk|proceed|continue|stride) to)) (?:the )?(?:ashen keep|keep|fortress|other side|far side)/;
const usingTale=' (?:on the strength of|thanks to|by virtue of|using) '+taleRef.source;
const usesStory=new RegExp(usingTale+'$');
const actorUnclear=new RegExp('^'+onward.source+'$');
const move='(?:(?:'+cross.source+'|'+depart.source+across.source+'|'+inverted+')'+destination.source+'|'+onward.source+')(?:'+usingTale+')?';
const journey=new RegExp('^(?:'+acceptance+',? (?:then )?'+move+'|'+move+'(?: '+acceptance+')?)$');
const requestPassage=/^(?:please )?(?:let|send|wave|see) (?:me|us) (?:across|through|over|past)(?: (?:the |this )?(?:bridge|span))? (?:(?:on|for|in exchange for) (?:that|this|my|our)(?: one| (?:story|tale|yarn|fable))?|(?:to|into) (?:the )?(?:ashen keep|keep|fortress|far side|other side))$/;
// A closing question can ask for a verdict on the tale just delivered.
// It cannot grant consent to walk across, or replace the tale itself.
const verdict=/(?:gets? (?:me|us) (?:through|across|over|past)|(?:buy|earn) (?:me |us )?(?:passage|a crossing)|cover (?:my|our|the) (?:fee|fare|toll)|count(?: as (?:payment|the toll))?|do|work|suffice|settle it|worth (?:a crossing|the toll)|(?:good )?enough(?: for (?:passage|the toll))?)/;
const asksVerdict=new RegExp('^(?:(?:does|did|will|would|is|was) )?'+taleRef.source+' '+verdict.source+'$');
const asksPermission=/^(?:(?:may|can|could) (?:i|we) (?:pass|cross|go (?:on|through|across|over))|(?:will|would|do) you (?:accept|take) (?:that|it)|(?:have (?:i|we) earned|did (?:i|we) earn) (?:passage|a crossing)|(?:good )?enough)(?: now)?$/;
function toldBeforeQuestion(text){
  const parts=/^([^?]+?)(?:[.!;] |(?<=['"”]) )([^.!;?]+)\?$/.exec(text);
  if(!parts)return false;
  const [,offer,question]=parts;
  return (asksVerdict.test(question)||asksPermission.test(question))&&hasStoryEvent(offer)&&tellsStory(offer);
}
const stay=/^(?:but )?(?:(?:(?:i|we) )?(?:do not|don't|won't) cross(?: the bridge)?(?: (?:just )?yet)?|(?:(?:i|we)(?:'ll| will)? )?(?:stay|wait|remain|linger) (?:put|(?:right )?here(?: on this (?:side|bank))?|on this (?:side|bank)))(?: for now| for a (?:bit|moment|while))?$/;
const notCrossing=/^(?:but )?(?:i'm|we're|i am|we are) not crossing(?: the bridge)?(?: (?:just )?yet| for now)?$/;
const verdictOwner=/(?:his|the|gorren's|the ogre's|the guard's)/;
const pause=/(?:(?:wait|pause|stay|remain)(?: (?:right here|here|put|on this side))? for|await)/;
const waitForAnswer=pause.source+' '+verdictOwner.source+' (?:answer|response|reaction|decision|verdict|reply|judgment|judgement)';
const watchResponse=/(?:wait (?:here )?(?:to|and) )?see (?:what (?:he|gorren) (?:says|thinks|makes of it)|how (?:he|gorren) (?:reacts|responds)|if (?:he|gorren) accepts (?:that|it))/;
const awaitVerdict=new RegExp("[.,;!]? (?:(?:and then|then|and) )?(?:(?:i|we)(?:'ll| will)? )?(?:"+waitForAnswer+'|'+watchResponse.source+')$');
const noSpend=/(?:[,.;!] | )(?:(?:with )?(?:(?:my|our) )?(?:purse(?: ?strings)? (?:shut|closed|tight|tied)|(?:gold|crowns|coins|money) (?:safe|untouched|intact))|without (?:paying|spending)(?: (?:a (?:crown|coin)|anything|any (?:gold|coins|crowns)))?)$/;

export function storyOption(s,raw){
  if(s.scene!=='bridge'||s.flags.ogre!=='guarding'||typeof raw!=='string'||raw.length>MAX_REQUEST)return null;
  const text=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim().replace(/[.!]$/,'').replace(noSpend,'');
  if(/`/.test(text))return null;
  if(text.includes('?'))return toldBeforeQuestion(text)?option(false):null;
  const offer=text.replace(awaitVerdict,'');
  if(offer!==text)return hasStoryEvent(offer)&&tellsStory(offer)?option(false):null;
  // A player can announce both actions before speaking the story. Search
  // only the player's instructions for travel and keep the entire quoted
  // speech attached to the offer for validation.
  const frame=trailingQuote(text)?.[1]??text;
  const speech=text.slice(frame.length);
  const split=/(?:(?:[,.;!]|(?<=['"”])) (?:and then |and,? |then )?| (?:and then|and|then|afterwards?),? | (?=if |once |when |after |as soon as ))/g;
  for(const m of frame.matchAll(split)){
    const next=frame.slice(m.index+m[0].length);
    const crossing=journey.test(next)||requestPassage.test(next);
    const first=frame.slice(0,m.index);
    if(!crossing&&!stay.test(next)&&!(notCrossing.test(next)&&hasStoryEvent(first)))continue;
    // An unsupported condition must not become an extra sentence of the
    // tale when the scanner reaches the comma before the travel order.
    if(crossing&&!/[.!;]/.test(m[0])&&/[.!;,] (?:if|once|when|after|as soon as) [^.!;,]+$/.test(first))continue;
    // The subject of a closing gesture can also be the one waiting.
    const performerStays=!crossing&&finale.test(first);
    if(!performerStays&&/[.!:;] /.test(first)&&!/[.!;] /.test(m[0])&&!/^(?:(?:but )?(?:i|we)|if|once|when|after|as soon as)\b/.test(next))continue;
    // "A story about mice who sing and cross the bridge" describes mice.
    if(!performerStays&&m[0]===' and '&&/\b(?:about|of|how|who|that)\b/.test(first)&&!/^(?:i|we|if|when|once|after|as soon as)\b/.test(next))continue;
    if(actorUnclear.test(next)&&!/^(?:i|we)\b/.test(next)&&!/[.!;]/.test(m[0])&&/\b(?:who|that)\b/.test(first))continue;
    if(!tellsStory(first+speech,usesStory.test(next)))continue;
    if(crossing&&s.flags.bridgeApproach!=='west')return null;
    return option(crossing);
  }
  return tellsStory(text)?option(false):null;
}

function option(cross){
  return {id:'tell_story',kind:'story',story:true,cross,
    label:'Tell Gorren a story for passage'+(cross?', then cross the bridge':''),ops:[]};
}
