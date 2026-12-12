// Consequences are derived from typed changes, never from displayed text.
// Only promises with a complete, measurable objective can settle automatically.
export const MAX_REQUEST=800;
// Spoken assurances can put their binding words before or after the
// undertaking. Parse the entire sentence. A plan, report, conditional
// or incomplete pledge must never become a settleable commitment.
const vow=/^(?:i |we )?(?:hereby )?(?:(?:solemnly|personally) )?(?:pledge|promise|vow|swear)(?: (?:to )?(?:you|mara|the hunter|the cook|her)(?! (?:will|shall) ))?(?: that)?[,.! :]+/;
const assurance=/(?:you (?:can (?:count on|trust|rely on) (?:me|us)|have (?:got )?(?:my|our) word)|(?:count on|trust|rely on) (?:me|us)|(?:i |we )?give (?:her|you|mara|the hunter|the cook) (?:my|our) word|(?:on )?(?:my|our) (?:word|honou?r)(?: on it)?|that is (?:my |our |a )?(?:promise|pledge|vow))/;
// A formal declaration may frame either end of a pledge, including an
// assurance outside quoted speech. Keep the owner and listener explicit.
const ownWord=/(?:my|our) (?:(?:solemn|personal|sworn|sacred|binding) )?(?:oath|pledge|vow|promise|word(?: of honou?r)?)/;
const presentation=/(?:(?:here|this|that)(?:'s| is)|you(?:'ve| have)(?: got)?|take|(?:i|we) give (?:you|her|mara|the cook|the hunter))/;
const formal=new RegExp('(?:'+presentation.source+' )?'+ownWord.source+'(?: on (?:it|this|that))?');
// A voluntary invitation to enforce the player's own word may open
// or close the assurance. A demand about another person cannot.
const invitation=/(?:(?:you (?:can|may)|feel free to|please) )?hold (?:me|us) to (?:this|that|it|(?:my|our) (?:word|promise|pledge))/;
const binding=new RegExp('(?:'+formal.source+'|'+assurance.source+'|'+invitation.source+')');
const assent=new RegExp('^'+binding.source+'(?:, (?:mara|hunter|the hunter|the cook)(?! (?:will|shall) ))?(?: that)?[,.! :;—]+');
const ending=new RegExp('[,!.;: —]+(?:(?:i |we )?(?:promise|swear|vow)(?: it| to you)?|'+binding.source+')$');
const formalTag=new RegExp('^(?:'+formal.source+'|'+invitation.source+')[.!]?$');
// A generic "light" needs a signal or station to disambiguate it. A
// result may sit on either side of the location ("get ... lit at ..." or
// "get ... at ... lit"). Getting a lamp alone is not lighting it.
const station=/(?:the )?(?:tower|starwatch(?: tower)?)/;
const stationGoal=new RegExp('^'+station.source+'$');
// A beacon or signal can be located by its outlook above the woods.
// A generic light on a hill alone does not identify the tower.
const outlook=/(?:the )?(?:hill(?:top)?|ridge|summit|lookout|high ground)/;
const location=new RegExp(' (?:up )?(?:at|on|in|above|atop) (?:'+station.source+'|'+outlook.source+')$');
const lamp=/^(?:(?:the|that|this) )?(?:(?:hilltop|ridge|summit|lookout) (?=beacon|signal))?(?:(?:starwatch|tower|signal) )*(?:lantern|lamp|signal|beacon|light)$/;
function signalLamp(words){
  const object=words.replace(location,'');
  if(!lamp.test(object))return false;
  if(/\b(?:starwatch|tower|signal|beacon)\b/.test(words))return true;
  return words===object&&!/\blight\b/.test(object);
}
// A named station can stand for its visible signal. A promise to ignite
// the structure, visit it or see it in the distance is a different act.
const stationEffect=new RegExp('^(?:get|have) '+station.source+' (.+)$');
const stationAct=new RegExp('^(?:make '+station.source+'|get '+station.source+' to) (.+)$');
function lighting(words){
  const result=stationEffect.exec(words);
  if(result&&(result[1]==='lit'||ongoingSignal.test(result[1])))return true;
  const act=stationAct.exec(words);
  if(act&&lightEffect.test(act[1]))return true;
  const command=/^(light|ignite|kindle|fire up|set|get) (.+)$/.exec(words);
  if(!command)return false;
  const target=command[2].replace(/ (?:burning|lit|alight|going|shining|blazing|glowing|ablaze)(?=$| (?:up )?(?:at|in|on|above|atop) )/,'');
  if(/^(?:get|set)$/.test(command[1])&&target===command[2])return false;
  return signalLamp(target);
}
// The station can stand for the light it sends. In a future declaration
// the subject must be the station or its lamp, never an unrelated light.
const emitter=/^(.+?) ((?:will|shall|burns|blazes|is|gets|shines|glows|gleams|flashes|lights|sends|gives)\b.*)$/;
// Ongoing effects count under a future modal or a promise to bring
// them about. A plain account of the present still describes testimony.
const ongoingSignal=/^(?:shining|glowing|flashing|gleaming|lighting up|(?:sending|giving|flashing) (?:its|the|a) signal)$/;
const lightEffect=/^(?:shine|glow|flash|gleam|light up|be (?:alight|shining)|send (?:its|the|a) signal)$/;
// Keep the agent attached to the passive verb. An unnamed actor or
// the player can fulfill this assurance, never a specified third party.
const passiveResult=/^((?:will|shall) be|is|gets) (lit|lighted|ignited|kindled|fired up|set alight|sent|raised|flashed|given)(?: by (?:yours truly|(?:me|us|myself|ourselves)(?: personally| alone)?))?$/;
const signalOnly=/^(?:(?:the|that|this) )?(?:(?:tower|starwatch) )?signal$/;
// With an explicit pledge, the future result can be expressed from
// the recipient's perspective. Merely seeing an object is not proof that
// it is lit, and a burning building is not an illuminated signal.
const observer=/^(you|she|mara|the hunter|the cook) (?:(will|shall) (?:be able to )?)?(see|sees|watch|watches|witness|witnesses) (.+)$/;
const visibleEffect=/ (light up|lighting up|shine|shining|glow|glowing|flash|flashing|gleam|gleaming|lit|alight|burn|burning|blaze|blazing|ablaze)$/;
function observedSignal(words,expected){
  const match=observer.exec(words);
  if(!match||!match[2]&&!expected)return false;
  const [,who,tense,verb,result]=match;
  const thirdPerson=!tense&&who!=='you';
  if(thirdPerson!==/^(?:sees|watches|witnesses)$/.test(verb))return false;
  const stem=result.replace(location,'');
  const effect=visibleEffect.exec(stem);
  if(!effect)return false;
  const source=stem.slice(0,effect.index)+result.slice(stem.length);
  return signalLamp(source)||stationGoal.test(source)&&!/^(?:burn|blaz|ablaze)/.test(effect[1]);
}
function signalResult(words,expected){
  if(observedSignal(words,expected))return true;
  const result=emitter.exec(words);
  if(!result)return false;
  const [,subject,verb]=result;
  const hasLamp=signalLamp(subject);
  if(!hasLamp&&!stationGoal.test(subject))return false;
  const passive=passiveResult.exec(verb);
  if(passive){
    if(!expected&&!passive[1].endsWith(' be'))return false;
    if(/^(?:sent|raised|flashed|given)$/.test(passive[2]))return signalOnly.test(subject.replace(location,''));
    return hasLamp||/^(?:lit|lighted)$/.test(passive[2]);
  }
  if(/^(?:will|shall) /.test(verb)){
    const effect=verb.replace(/^(?:will|shall) /,'');
    if(lightEffect.test(effect)||effect.startsWith('be ')&&ongoingSignal.test(effect.slice(3)))return true;
    return hasLamp&&/^(?:burn|blaze|be (?:burning|blazing|ablaze))$/.test(effect);
  }
  if(!expected)return false;
  if(/^is /.test(verb)&&ongoingSignal.test(verb.slice(3)))return true;
  if(hasLamp&&/^(?:burns|blazes|is (?:burning|blazing|ablaze|alight))$/.test(verb))return true;
  return /^(?:shines|glows|gleams|flashes|lights up|(?:sends|gives|flashes) (?:its|the|a) signal)$/.test(verb);
}
// A present instruction to address the hunter can contain an assurance
// in indirect speech. Normalize the listener only inside that construction.
// Past testimony and an unadorned prediction are not promises.
const witness=/(?:mara|her|the hunter|the cook)/;
const address=new RegExp('^(?:(?:i|we) )?(?:(?:tell|assure|say to) '+witness.source+'|let '+witness.source+' know)(?: that)?[,: ]+');
// The player may announce a speech act with the same first-person
// future used for other immediate commands. Require an explicit listener
// and a self-contained pledge. This does not apply to words in quotes.
const delivery=new RegExp('^(i|we) (?:will|shall) (?=(?:(?:give (?:you|'+witness.source+') (?:my|our) word|give (?:my|our) word to '+witness.source+')|(?:promise|swear|pledge) (?:to )?'+witness.source+'|(?:tell|assure|say to) '+witness.source+'|let '+witness.source+' know)\\b)');
const recipientFirst=new RegExp('^((?:(?:i|we) )?give) (my|our) word to ('+witness.source+')\\b');
const deadline=/ (?:before (?:i'm|i am|we're|we are) (?:done|through|finished)|by the time (?:i|we) finish|for (?:you|her)|later|afterwards)$/;
// A direct quotation can be followed by the speaker explicitly declaring
// it a promise. A speaker attribution alone does not make a promise.
const marked=/^(?:(?:i|we) (?:mean|intend|offer|give|make) (?:it|this|that|these words|those words) as (?:a|my|our) (?:solemn )?(?:vow|promise|pledge)|(?:that(?:'s| is)|this is) (?:a|my|our) (?:solemn )?(?:vow|promise|pledge)|(?:i|we) (?:promise|pledge|swear)(?: it)?|(?:i|we) give (?:you|mara|her|the hunter) (?:my|our) word)[.!]?$/;
// A player may describe what their words are doing as they speak.
// Allow an incidental camp setting, never a second action or a future
// condition. Keep the subject in the present and any listener local.
const localListener=new RegExp('(?:you|'+witness.source+')');
const vowMaking=/(?:(?:making|giving|swearing) (?:a|my|our) (?:solemn )?(?:promise|pledge|vow)|(?:taking|making|swearing) (?:an oath|a solemn oath|(?:my|our) (?:solemn )?oath))/;
const pledgedWord=/(?:my|our) word(?: of honou?r)?/;
const presentAct=new RegExp('(?:(?:'+vowMaking.source+'|giving '+pledgedWord.source+')(?: to '+localListener.source+')?|giving '+localListener.source+' '+pledgedWord.source+')');
const setting=/(?:(?:over|at|during) (?:dinner|supper|lunch|breakfast|(?:our|the|a) meal)|over (?:a bowl of )?stew|(?:by|beside|around|at) the (?:campfire|fire|cookfire)|(?:here )?at camp)/;
const presentTag=new RegExp("^(?:(?:i(?:'m| am)|we(?:'re| are)) )?(?:(?:just|only|simply) )?"+presentAct.source+'(?: '+setting.source+')?[.!]?$');
const bindingTag=text=>marked.test(text)||formalTag.test(text)||presentTag.test(text);
// Emphasis confirms a pledge already expressed in the speech, but does
// not give a prediction or a plan the force of a promise.
const emphasis=/^(?:(?:i|we) (?:really |truly )?mean (?:it|that|every word(?: of it)?)|i(?:'m| am) (?:quite |dead )?serious|we(?:'re| are) serious)[.!]?$/;
// Gratitude can explain the decision. Only a complete acknowledgement
// may be detached, never a claim about what someone said or did next.
const benefactor=/(?:she|mara|the cook|the hunter|you)/;
const kindness=/(?:(?:did|done) (?:me|us) a (?:good turn|(?:real |big |great )?favou?r)|helped (?:me|us)(?: out)?|been (?:very |so |really )?(?:kind|generous|helpful)(?: to (?:me|us))?)/;
// An acknowledgement describes the player's reason for speaking. It
// must be past or completed, with no request, condition or future trade.
const provision=/(?:(?:equipped|supplied|provisioned|outfitted|helped|prepared) (?:me|us)|(?:set|fixed|kitted|fitted|decked) (?:me|us) (?:up|out)|seen to (?:my|our) needs)(?: (?:very |really |quite )?(?:well|nicely|generously|properly))?/;
const gratitude=new RegExp('^(?:'+benefactor.source+"(?:'s|'ve| has| have)? (?:"+kindness.source+'|'+provision.source+')|(?:i|we) owe (?:you|her|mara|the hunter) (?:one|a favou?r))[.,!;:—]+ *(?:(?:and )?so |and )?');
const reciprocity=/^(?:in (?:return|thanks|gratitude)|(?:as|by way of) thanks|to return the favou?r|to (?:repay|thank) (?:her|you|mara|the hunter))(?: for (?:her|your|the) (?:help|kindness|generosity|hospitality))?[,.:;— ]+(?=(?:i|we|you|my|our|mara)\b)/;
const campHost=/\b(?:the|my|our) (?:(?:camp|kind|generous|helpful) )?(?:host(?:ess)?|benefactor|cook|hunter|mapmaker|cartographer)\b/g;
// A vocative or a present-tense speech instruction may introduce direct
// words. A speaker attribution ("Mara:"), a past report and an embedded
// quotation are different constructions and cannot bind the player.
const vocative=/(?:(?:dear|good|kind) )?(?:mara|hunter|cook|the hunter|the cook)/;
const addressed=new RegExp('^'+vocative.source+'[,!.—]+ *');
// A salutation can precede the thanks, follow them or separate them
// from a past gift. The gift is context, never a new supply request.
export const cordGift=/(?:(?:coil|length|hank) of )?(?:(?:sturdy|spare|climbing|braided|hemp) ){0,2}(?:rope|cord|line)|coil/;
const favour=new RegExp('(?:it|this|that|everything|(?:your|her|the) (?:help|kindness|generosity|hospitality)|(?:the|that|this|your|her) (?:'+cordGift.source+'|(?:charcoal )?(?:star )?(?:map|chart)))');
const thanks=/(?:(?:many )?thanks|thank you|(?:(?:i(?:'m| am)|we(?:'re| are)) )?(?:much obliged|(?:very |so )?grateful))/;
// A completed favor may itself be the subject of the acknowledgement.
// Never infer that an item changed hands from this remark alone.
const recognition=new RegExp(favour.source+' was (?:(?:very|so|really|mighty|awfully|most|quite) )?(?:kind|nice|generous|thoughtful|good|decent) of '+localListener.source+
  '(?: to (?:lend|give|hand|pass) (?:me|us) '+favour.source+')?');
const greeting=new RegExp('^(?:'+thanks.source+'(?:,? '+vocative.source+'(?:,(?= for ))?)?(?: for '+favour.source+')?|(?:i|we) appreciate '+favour.source+'|'+recognition.source+')[.,!;—]+ *(?:(?:and )?so |and )?');
// A sequence marker can introduce this speech act. Match only a local
// addressee and an optional present player voice, in either order.
const speaker=/(?:i|we) (?:then )?/;
const utterance=new RegExp(speaker.source+'(?:say|speak|declare)');
const speaking=new RegExp('^(?:(?:and )?then,? )?(?:(?:'+utterance.source+' )?to '+witness.source+
  '|to '+witness.source+',? '+utterance.source+'|'+speaker.source+'(?:tell|address) '+witness.source+')[,:—]+ *(?=["“\'‘])');
const attributed=new RegExp('^(?:'+utterance.source+' to |'+speaker.source+'(?:tell|address|assure) )'+witness.source+'[.!]?$');
// Distinguish a decision to stay here from a qualification of the
// undertaking. Only a whole, separate aside may be left out of the speech.
const depart=/(?:leave(?: camp)?|depart|set (?:off|out)|head (?:off|out)|move on|go anywhere)/;
const departing=/(?:leaving(?: camp)?|departing|setting (?:off|out)|heading (?:off|out)|moving on|going anywhere)/;
const firstPerson=/(?:i(?:'m| am)|we(?:'re| are))/;
const staying=new RegExp('^(?:(?:'+firstPerson.source+" not|we aren't|not) "+departing.source+
  "|(?:(?:i|we) (?:won't|will not)|(?:please )?(?:do not|don't)|let's not|no (?:need|rush) to) "+depart.source+
  "|(?:"+firstPerson.source+" staying|(?:i|we)(?:'ll| will) stay) (?:here|put|at camp)|(?:the |our |my )?(?:departure|journey|trip) can wait)"+
  '(?: (?:just yet|yet|right now|now|for now|for the moment))?[.!]*$');
const linger=/(?:stay(?: put)?|remain|sit tight|stick around|hang around|linger)(?: (?:right )?here| in place| at camp| by the fire)?/;
const duration=/(?:for (?:now|a (?:bit|while|moment)|breakfast|lunch|dinner|supper|the night)|a little longer)/;
const atCamp=new RegExp("^(?:i|we)(?:'ll| will| can| shall) "+linger.source+'(?: '+duration.source+')?[.!]*$');
export function pledgeSpan(raw){
  const held=part=>{
    const text=part.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
    return staying.test(text)||atCamp.test(text);
  };
  for(const boundary of raw.matchAll(/(?<=[.!’”'"])\s+|[;—]\s*/g)){
    const start=boundary.index+boundary[0].length;
    const first=raw.slice(0,boundary.index).trimEnd(),last=raw.slice(start);
    if(held(first))return {text:last,start};
    if(held(last))return {text:first,start:0};
  }
  return {text:raw,start:0};
}
// A possessive oath or an emphatic appeal can decorate a commitment.
// It supplies neither a verifiable act nor a listener. Keep requiring
// the pledge itself in the words that follow.
const flourish=/(?:(?:on|by|upon) )?(?:(?!(?:mara|gorren|ogre|guard)\b)(?:(?:a|an|this) )?[a-z]+['’]s honou?r|(?:my|our) (?:honou?r|word) as (?:a|an) [a-z]+|hand on (?:my |our )?heart|from the bottom of (?:my|our) heart|mark (?:my|our) words)/;
const opening=new RegExp('^'+flourish.source+'(?:, '+vocative.source+')?[,!:.;—]+ *');
function directOpening(text){
  return text.replace(addressed,'').replace(opening,'').replace(addressed,'');
}
// Eye contact may qualify a present, addressed oath on either side of a
// quotation. Never detach it from an arbitrary report or from the duty.
const oathToWitness=new RegExp('(?:i give '+witness.source+' my word|we give '+witness.source+' our word|(?:i|we) (?:promise|pledge|swear) (?:to )?'+witness.source+')');
const eyeContact=new RegExp('(?:looking '+witness.source+' (?:straight |right )?in the eyes?|meeting (?:her|mara[’\']s) (?:eyes|gaze))');
const accompanied=oathToWitness.source+', '+eyeContact.source;
const beforeWords=new RegExp('^'+accompanied+'[,.:!—]+ *(?=["“\'‘])');
const afterWords=new RegExp('^'+accompanied+'[.!]?$');
const otherParty=/\b(?:she|he|they|mara|the cook|the hunter)(?:[’']ll| (?:will|shall))\b/;
function declarationParts(text){
  const intro=directOpening(text.replace(speaking,''));
  const openingOath=beforeWords.exec(text);
  const speech=openingOath?text.slice(openingOath[0].length):intro.replace(assent,'').replace(vow,'');
  const framed=speech!==text;
  if(/^["“'‘]/.test(speech))text=speech;
  const quote={"'":"'","‘":"’",'"':'"','“':'”'}[text[0]];
  if(quote){
    // Apostrophes between letters remain inside the speech. Reject any
    // other opening or closing punctuation embedded in the quote.
    const close=text.slice(1).search(new RegExp(quote+'(?![a-z])'));
    if(close<1)return null;
    const content=text.slice(1,close+1).trim();
    const tail=text.slice(close+2).replace(/^[.,!]?\s*/,'').replace(/’/g,"'");
    if(/["“”‘]|(?:^|[^a-z])['’]|['’](?:[^a-z]|$)/.test(content))return null;
    const closingOath=afterWords.test(tail);
    if(openingOath&&tail||closingOath&&framed||(openingOath||closingOath)&&otherParty.test(content))return null;
    const explicit=closingOath||bindingTag(tail);
    const spoken=attributed.test(tail);
    if(tail&&!explicit&&!spoken&&!emphasis.test(tail))return null;
    return {content:spoken||explicit?content.replace(/,$/,''):content,explicit:explicit||speech!==intro,quoted:true};
  }
  // Equivalent unquoted first-person speech followed by the same tag.
  const tag=/[.,!;]+ ([^.,!;]+[.!]?)$/.exec(text.replace(/’/g,"'"));
  if(tag){
    const explicit=bindingTag(tag[1]);
    if(explicit||emphasis.test(tag[1]))return {content:text.slice(0,tag.index),explicit};
  }
  return {content:text,explicit:false};
}
function playerAssurance(raw,quoted){
  let words=raw.toLowerCase().replace(/[’‘]/g,"'").trim().replace(/\s+/g,' ')
    .replace(campHost,'the hunter')
    .replace(addressed,'').replace(greeting,'').replace(addressed,'')
    .replace(gratitude,'').replace(reciprocity,'')
    .replace(/\b(starwatch|tower)'s (?=(?:beacon|light|lamp|lantern|signal)\b)/g,'$1 ')
    .replace(/\b(i|we|you|she|mara|hunter|cook|tower|starwatch|lantern|beacon|signal|light|lamp)'ll\b/g,'$1 will')
    .replace(/\byou've\b/g,'you have').replace(/\bthat's\b/g,'that is')
    .replace(/\b(my|our) (?:solemn |sworn |sacred |personal )?word(?: of honou?r)?\b/g,'$1 word')
    .replace(/^(?:mara|the hunter|hunter|the cook) (?=i |we |you )/,'')
    .replace(/[.!]+$/,'');
  words=directOpening(words);
  if(!quoted)words=words.replace(delivery,'$1 ');
  words=words.replace(recipientFirst,'$1 $3 $2 word');
  if(address.test(words)){
    words=words.replace(address,'')
      .replace(/^(?:she|mara|the hunter) (?:has(?: got)?|holds) /,'you have ')
      .replace(/^(?:she|mara)'s got /,'you have ')
      .replace(/^(?:she|mara|the hunter) can /,'you can ');
  }
  return words.replace(/^(?:you can )?(?:count on|rely on|trust) (?:me|us) to /,'you have my word i will ');
}
// Responsibility can be expressed through a first-person undertaking
// or by committing to ensure the same result. Scope intensifiers to this
// frame rather than dropping words from the outcome itself.
const personal=/(?:personally|myself|ourselves)/;
const ownership=/(?:take|accept|assume) (?:(?:personal|full|sole) )?responsibility for /;
const accountable=new RegExp('^(?:i|we) '+ownership.source);
const ensureVerb=new RegExp('(?:see(?: to it)?(?: '+personal.source+')? that|(?:ensure|make (?:sure|certain))(?: '+personal.source+')?(?: that)?)');
const responsibility=/(?:seeing (?:to it )?that|(?:ensuring|making (?:sure|certain))(?: that)?)/;
const ensuring=new RegExp('^(?:'+ensureVerb.source+'|'+ownership.source+responsibility.source+') (.+)$');
const personalStart=new RegExp('^'+personal.source+' ');
// A first-person attribution at the end can modify a future result
// rather than a first-person verb. Do not strip another person's agency.
const ownAgency=/,? (?:by (?:my|our) (?:own )?hands?|with (?:my|our) (?:own )?(?:two )?hands|through (?:my|our) (?:own )?efforts)$/;
// A cleft highlights who accepts the duty. Require the player to be
// that person, a future act, and an independently expressed assurance.
const speakerFocus=/^(?:i(?:'m| am| will be| shall be) the one|we(?:'re| are| will be| shall be) the ones) (?:(?:who|that)(?:'ll| will| shall)|to) /;
const personalEnd=new RegExp(' '+personal.source+'$');
// An oath can stand in its own sentence. Resolve the following duty
// only under the player's future modal. Unconditional emphasis can
// surround that clause, but never erase a condition inside its objective.
const certainty=/(?:certainly|definitely|surely|absolutely)/;
const future=new RegExp('^(?:i|we) (?:(?:'+personal.source+'|'+certainty.source+') )?(?:will|shall) (?:'+certainty.source+' )?');
const unconditional=/(?:(?:come )?rain or shine|come what may|whatever (?:happens|the weather)|regardless of the weather|no matter what(?: happens| comes| it takes)?|without fail|one way or another)/;
const beforeDuty=new RegExp('^'+unconditional.source+'[,—]? ');
const duringDuty=new RegExp('^((?:i|we) (?:will|shall)), '+unconditional.source+', ');
const afterDuty=new RegExp(',? '+unconditional.source+'$');
function futureDuty(words){
  const duty=words.replace(beforeDuty,'').replace(duringDuty,'$1 ').replace(afterDuty,'');
  return future.test(duty)?duty:words;
}
// Accept responsibility for a signal as a result. A bare light, a piece
// of equipment or a place to visit does not identify that undertaking.
const responsibleFor=/^(?:you can )?(?:count on|rely on) (?:me|us) for (.+)$/;
const personalDuty=/(?:,? and |[.!;] )(?:i (?:will|shall) (?:be the one to )?|we (?:will|shall) (?:be the ones to )?)(?:see to (?:it|that)|make it happen)$/;
function signalClause(text,explicit){
  const duty=responsibleFor.exec(text);
  if(duty)return /\b(?:light|signal|beacon)\b/.test(duty[1])&&signalLamp(duty[1]);
  if(!explicit&&!vow.test(text)&&!assent.test(text)&&!ending.test(text)&&!accountable.test(text))return false;
  const core=text.replace(assent,'');
  const declaration=futureDuty(core.replace(vow,'').replace(assent,'').replace(ending,''))
    .replace(deadline,'').replace(ownAgency,'').replace(speakerFocus,'i will ');
  if(signalResult(declaration,false))return true;
  // A second clause can confirm responsibility for an already complete
  // future result. It cannot make a prediction into a promise on its own.
  const result=declaration.replace(personalDuty,'');
  if(result!==declaration&&!observer.test(result)&&signalResult(result,false))return true;
  if(accountable.test(declaration)){
    const duty=ensuring.exec(declaration.replace(/^(?:i|we) /,''));
    return !!duty&&signalResult(duty[1],true);
  }
  const undertaking=vow.test(core)||assent.test(text)&&ownWord.test(text);
  if(!future.test(declaration)&&!(undertaking&&/^to /.test(declaration)))return false;
  const act=declaration.replace(future,'').replace(/^to /,'').replace(personalStart,'').replace(personalEnd,'');
  // An assurance about the result at a named station can put the
  // speaker in charge. Merely promising to watch a light is different.
  if(/\byou have (?:my|our) word\b/.test(text)&&/^see (?:that|the|this) /.test(act)&&
    /\b(?:signal|beacon)\b/.test(act)&&/ (?:burning|lit|ablaze|blazing|alight) (?:up )?at (?:the )?(?:starwatch(?: tower)?|tower)$/.test(act)&&
    observedSignal('you will '+act,false))return true;
  if(lighting(act)||/^(?:send|give|raise|flash) (?:the |a )?(?:tower |starwatch )?signal(?: (?:at|from|on) (?:the )?(?:tower|starwatch))?$/.test(act))return true;
  const ensure=ensuring.exec(act);
  return !!ensure&&signalResult(ensure[1],true);
}
// Two assurances may describe one duty in different words. Each
// clause must bind the player to the signal independently. A role
// description alone needs another clause naming the actual result.
const finalListener=new RegExp(', '+vocative.source+'$');
export function signalAssurance(raw){
  if(typeof raw!=='string'||raw.length>MAX_REQUEST)return false;
  const parts=declarationParts(raw.trim().toLowerCase().replace(/\s+/g,' '));
  if(!parts)return false;
  // In a single quotation the aside is part of the spoken evidence.
  // Narrow only the objective, leaving the original quotation intact.
  const words=parts.quoted?pledgeSpan(parts.content).text:parts.content;
  if(signalClause(playerAssurance(words,parts.quoted),parts.explicit))return true;
  const clauses=words.split(/(?:[.!;—]+ +|,? +and +)/);
  if(clauses.length<2)return false;
  let concrete=false;
  for(const clause of clauses){
    const text=playerAssurance(clause,parts.quoted).replace(finalListener,'');
    if(signalClause(text,false))concrete=true;
    else {
      const role=responsibleFor.exec(text)?.[1];
      if(!role||!/(?:beacon|signal) (?:duty|job|task)$/.test(role)||!signalLamp(role.replace(/ [a-z]+$/,'')))return false;
    }
  }
  return concrete;
}
export function objective(note){
  if(note.audience.length!==1)return null;
  const words=note.text.toLowerCase().replace(/[’]/g,"'").trim()
    .replace(/^(?:i |we )?give (mara|the hunter|her|gorren|the ogre) (?:my|our) word(?: that)?[ ,]+(?:i'll|i will|we'll|we will|to) (.+?)(?: for (?:her|him|you))?[.!]?$/,'i promise $1 to $2')
    .replace(/^i promise her to /,note.audience[0]==='mara'?'i promise mara to ':'i promise her to ')
    .replace(/^you have my word,? (mara|gorren)[.,!] (?:i'll|i will) (.+?)(?: for you)?[.!]?$/,'i promise $1 to $2')
    .replace(/^(?:mara|gorren|the hunter|the ogre),\s*/,'')
    .replace(/^you have (?:my|our) word[.,! ]+(?:i'll|i will|we'll|we will) /,'')
    .replace(/^(?:i |we )?(?:promise|pledge|swear)(?: (?:to )?(?:mara|gorren|the hunter|the ogre|you))?[, ]+(?:that )?(?:i will |i'll |to )?/,'')
    .replace(/[.!;,\s]+$/,'').replace(/ (?:later|afterwards)$/,'');
  if(note.audience[0]==='mara'&&(lighting(words)||signalAssurance(note.text)))return 'signal';
  if(note.audience[0]==='ogre'&&/^pay(?: (?:you|him|gorren|the ogre))?(?: (?:the )?(?:toll|(?:three|3) (?:crowns|coins)))?$/.test(words))return 'toll';
  return null;
}
function proof(event,goal){
  const changed=(field,value)=>event.changes.some(c=>c.field===field&&c.after===value&&c.before!==value);
  if(goal==='signal'&&event.entities.includes('tower')&&changed('flags.towerSignal',true))return 'fulfilled';
  if(goal==='toll'){
    if(changed('flags.ogre','paid')&&event.changes.some(c=>c.field==='gold'&&c.before-c.after===3))return 'fulfilled';
    if(changed('flags.ogre','waived')||changed('flags.ogre','charmed'))return 'waived';
    if(changed('flags.ogre','fled')||changed('flags.ogre','dead'))return 'broken';
  }
  return null;
}
export function settlePromises(memory,event,{steps=[],renounce}={}){
  for(const note of memory.commitments){
    if(note.status!=='open')continue;
    const goal=objective(note);
    if(!goal)continue;
    const next=renounce===goal?'broken':proof(event,goal);
    if(!next)continue;
    // For one aggregate event the actual successful step must follow the
    // delivered pledge. An earlier payment cannot fulfil a later promise.
    let source;
    if(note.eventId===event.id){
      const step=steps.find(s=>s.succeeded&&Number(s.sourceId?.slice(1))>Number(note.source?.slice(1))&&
        (goal==='signal'?s.capability==='light':['pay','tell_story','attack','release','shoot'].includes(s.capability)));
      if(!step)continue;
      source=step.sourceId;
    }
    note.status=next;
    (event.settlements??=[]).push({eventId:note.eventId,source:note.source??null,goal,status:next,...(source?{afterSource:source}:{})});
  }
}
export function validSettlements(memory){
  const key=(eventId,source)=>eventId+':'+(source??'-');
  const notes=new Map(memory.commitments.map(n=>[key(n.eventId,n.source),n]));
  const seen=new Set();
  for(const event of memory.events){
    if(!Object.hasOwn(event,'settlements'))continue;
    if(!Array.isArray(event.settlements)||!event.settlements.length)return false;
    for(const link of event.settlements){
      if(!link||!Number.isSafeInteger(link.eventId)||link.eventId>event.id)return false;
      const id=key(link.eventId,link.source),note=notes.get(id);
      if(!note||seen.has(id)||!['fulfilled','waived','broken'].includes(link.status)||!link.goal||link.goal!==objective(note)||note.status!==link.status)return false;
      if(link.eventId===event.id&&(!/^s[0-7]$/.test(link.afterSource)||!note.source||link.afterSource<=note.source))return false;
      if(proof(event,link.goal)!==link.status&&!(link.status==='broken'&&event.resolvedAction==='renounce '+link.goal&&
        event.scene===(link.goal==='signal'?'camp':'bridge')))return false;
      seen.add(id);
    }
  }
  return true;
}
// Legacy notes may contain a human-readable status but have no causal link.
// Keep them readable. Only a linked settlement can earn or close an opportunity.
export function pledged(state,goal,status='open'){
  return state.memory.commitments.some(n=>n.status===status&&objective(n)===goal&&
    (status==='open'||state.memory.events.some(event=>event.settlements?.some(link=>
      link.goal===goal&&link.status===status&&link.eventId===n.eventId&&link.source===(n.source??null)))));
}
// A display of learned skills, derived from the save so Undo and imports
// work without a second mutable experience counter.
export function progression({flags}){
  const lessons=[flags.hunterMap&&'Wayfinding', (flags.towerLore||flags.alignmentLearned)&&'Lunar alignment',
    flags.sawUndertow&&'Reading currents',flags.bridgePeg==='repaired'&&'Hoist repair'].filter(Boolean);
  return {lessons,level:1+Math.floor(lessons.length/2)};
}
export function relationship(state,id){
  if(id==='ogre'){
    if(['fled','dead'].includes(state.flags.ogre))return state.flags.ogre;
    if(state.flags.gorrenFavor)return 'ally';
    if(pledged(state,'toll','broken'))return 'distrustful';
    if(pledged(state,'toll'))return 'awaiting payment';
    if(state.flags.ogre==='paid'||state.flags.ogre==='charmed')return 'passage agreed';
    return state.flags.ogreWarned?'grateful':'wary';
  }
  if(state.flags.maraVouched)return 'ally';
  if(pledged(state,'signal','broken'))return 'distrustful';
  if(pledged(state,'signal','fulfilled'))return 'saw the promised light';
  if(pledged(state,'signal'))return 'watching the tower';
  return state.flags.campMet?'acquainted':'wary';
}
// Public, relevant context only. No verbatim testimony, unused secrets or
// inferred motives are promoted to planner facts.
export function regionalMemory(state){
  const facts=[];
  if(state.scene==='camp')facts.push('Mara: '+relationship(state,'mara'));
  if(state.scene==='bridge'&&!['dead','fled'].includes(state.flags.ogre))facts.push('Gorren: '+relationship(state,'ogre'));
  if(state.scene==='tower'&&pledged(state,'signal'))facts.push('You promised Mara a light at Starwatch.');
  if(state.flags.maraVouched&&state.scene==='bridge')facts.push('Mara marked your map for passage.');
  return facts.filter(fact=>!fact.endsWith(': wary'));
}
