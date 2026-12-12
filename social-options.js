// Local dialogue possibilities for the PC interpreter. The labels identify
// intents, while replies and executable commands stay on the game side.
import {answerConversation} from './conversation.js';
import {objective,pledged,relationship} from './campaign.js';
import {BIBLE} from './world-bible.js';
import {remaining} from './region-rules.js';
import {inventoryDefinition} from './inventory-catalog.js';
import {getSceneAffordances} from './world-affordances.js';

// Share the same dialogue cues when offering and checking actions. The
// player can address the local actor by name, role or pronoun. An item
// description is only a cue, never evidence of ownership.
const words=(...patterns)=>new RegExp('\\b(?:'+patterns.map(p=>p.source).join('|')+')\\b','i');
const greeting=/hello|hi|howdy|greetings|salutations|good (?:day|morning|evening|afternoon)|greet|hail/;
const hunter=words(greeting,/hey|mara|hunt(?:er|ress)|woman|lady|stranger|her|she|you|cook|chef|artist|cartographer|mapmaker|host|chat|talk|speak|conversation|introduce|introductions|company|acquaintance|meet|name/);
const rope=words(/ropes?|cord(?:s|age)?|coils?|lines?|hemp|twine|tether|lengths?|lashings?|hank|hawser|cable|cording|braid(?:ed hemp)?|climbing line|lifeline/);
const map=words(/maps?|copy|chart|sketch|drawing|charcoal|parchment|directions|route|paper|draw|drawn|landmarks?|diagram|layout/);

export const socialIntent=words(greeting,
  /introduce|introductions|meet|talk|speak|chat|conversation|converse|acquainted|exchange names|break the ice|start up|can tell me|have a word/,
  /what (?:does|can) (?:she|the woman|the hunter)|exchange a few words|ask for directions|make (?:friends|small talk)|strike up|hear (?:her|him) out/,
  /(?:she|he|woman|hunter) (?:can|will|has to) (?:say|tell)|ask (?:her|him|mara|the hunter) (?:for|about) (?:the way|directions|this place)/,
  /(?:offer|give|exchange|trade) (?:a |her |him |my )?(?:friendly |polite |warm )?(?:greeting|greetings|pleasantries|salute|welcome)/,
  /(?:make|strike up) (?:her |his |an |the )?acquaintance|(?:get to know|address|chat up) (?:her|him|mara|the hunter|the cook)/);

// Deliberately turning a carried item towards a witness is distinct from
// turning it for a personal inspection. Keep the witness in the same clause.
const woman=/(?:mara|the (?:woman|lady|huntress|hunter|cook|chef|artist|mapmaker|cartographer)|(?:the|my|our) host(?:ess)?)/;
const man=/(?:gorren|the (?:ogre|guard|keeper|big guy|giant|tollkeeper|toll collector|fellow))/;
// Only count speech addressed to the listener here. A quotation being
// read or reported cannot deliver an introduction. Parse the words and
// their attribution separately so either can come first.
// Locating the cook by a task or a place identifies the listener. It
// does not make the cooking vessel a second subject of the player's turn.
const dish='(?:(?:[a-z-]{2,16}(?:ing|ed|y)|hot|warm|thick|fragrant) )?(?:soup|stew|broth|brew|meal|dinner|supper|food)';
const station='(?:(?:the|her|a|that|this) )?(?:campfire|fire|pot|kettle|cooking|'+dish+')';
const atStation='(?:by|at|beside|near|over|behind|next to|in charge of) '+station;
const tending='(?:cooking|stirring|preparing|tending|making|doing|minding|watching|looking after|standing over) '+station;
const host='(?:(?:'+woman.source+'|her|the (?:stranger|host|person|one|camp cook))'+
  "(?: (?:who is |who's )?(?:"+atStation+'|'+tending+'))?'+
  "|whoever(?:'s| is) (?:"+atStation+'|'+tending+')|whoever (?:cooks|stirs|tends|minds|watches|makes) '+station+')';
const attribution=new RegExp('^(?:to '+host+'|(?:(?:i|we) )?(?:(?:say|call|speak|remark|announce|call out|introduce (?:myself|ourselves)) to |(?:tell|greet|address) )'+host+')$');
const welcome=/^(?:hello|hey|hi|hail|howdy|greetings|salutations|(?:good )?(?:morning|day|evening|afternoon)|well met|nice to meet you|pleased to meet you|excuse me)(?: there| friend| stranger| mara| hunter| cook| miss| ma'am)?$/;
const newcomer=/^(?:i'm|i am|we're|we are) (?:just |only |quite |a little |a bit )?(?:new(?: (?:here|around here|to (?:these parts|the area|this place|the valley|the region|these lands)))?|passing through|lost|a (?:travell?er|visitor|wanderer|newcomer|stranger|guest)|travell?ers|visitors|wanderers|newcomers|strangers|guests)(?: here| in these parts| around here| on the road| in town)?$/;
const arrival=/^(?:(?:i|we)(?:'ve| have)? (?:only )?(?:just )?(?:arrived|got here|come to town)|(?:it's |this is )?(?:my|our) first (?:time|visit|day) (?:here|in these parts)|(?:my name is|name's|call me) [a-z][a-z'-]{1,23})$/;
const cooking='(?:(?:the|that|this|your|her) )?(?:'+dish+'|cooking)';
const praise=new RegExp('^(?:(?:it|that|this|'+cooking+') )?'+
  '(?:looks|smells) (?:really |quite |very |pretty |rather )?(?:good|nice|great|delicious|lovely|amazing|wonderful|promising|inviting|tasty|tempting|fantastic|divine|heavenly|like (?:onions?|soup|stew|dinner|supper|home|heaven))(?: to (?:me|us)| (?:in |over )?(?:here|there)| in (?:the|that) (?:pot|kettle))?$');
// A local approach may identify the recipient of a compliment. An
// unaddressed opinion about the food cannot establish a meeting.
const approachHost="(?:(?:i|we)(?:'ll| will)? |let's |let me |please )?(?:politely |warmly )?"+
  '(?:(?:approach|(?:go|walk|come|step|move) (?:over |up )?to) '+host+' (?:and |to ))?';
const tellHost=new RegExp('^'+approachHost+'(?:tell |say to |remark to )'+host+' (?:that )?');
const praiseHost=new RegExp('^(?:(?:(?:my|our) )?compliments to '+host+'|'+approachHost+
  '(?:compliment|praise) (?:'+host+' on '+cooking+'|her (?:'+dish+'|cooking)))$');
function complimentCook(part){
  const tag=tellHost.exec(part);
  return tag?praise.test(part.slice(tag[0].length)):praiseHost.test(part);
}
const pleasantry=part=>praise.test(part)||/^(?:mara|friend|miss|ma'am|stranger|there|hunter|cook|hello there)$/.test(part);
const spokenHello='(?:say|offer|call(?: out)?|shout|holler|give|send) (?:a )?(?:cheery |cheerful |friendly |polite |warm |loud )?(?:hello|hi|hail|howdy|greetings?|good (?:morning|afternoon|day|evening))';
const callGreeting=new RegExp("^(?:(?:i|we)(?:'ll| will)? |let's |let me |please )?(?:politely |warmly )?"+
  spokenHello+'(?: (?:to|at) '+host+')?$');
const presence=/^(?:is )?(?:anyone|anybody|someone|somebody) (?:here|there|around|(?:at )?home|in camp)\?$/;
// Describing a smell or a sound in passing need not request a new
// investigation. Require a complete, unquoted order to begin a conversation.
const courtesy='(?:a |an )?(?:warm |friendly |small |polite |courteous |brief |quick )?(?:smile|nod|wave|bow)';
const greetingGesture=new RegExp('^(?:with '+courtesy+'|(?:i |we )?(?:(?:smile|nod|wave|bow)(?: politely| warmly| in greeting)?|(?:give|offer) (?:her |mara )?'+courtesy+'))$');
const chat='(?:a |some )?(?:brief |short |casual |friendly )?(?:chat|talk|conversation|word|small talk)';
const continueChat='(?:get (?:chatting|talking|acquainted)|(?:start|begin) (?:chatting|talking)|(?:start|begin|strike up|have) '+chat+'|make small talk|exchange pleasantries|chat(?: for a (?:while|bit))?)';
const beginChat=new RegExp("^(?:(?:i|we)(?:'ll| will)? |let's |let me |please )?(?:politely |warmly )?"+
  '(?:(?:start|begin|open|strike up|have) '+chat+' with|(?:break the ice|make small talk) with|(?:chat|talk|speak) (?:to|with)|introduce (?:myself|ourselves|us) to) '+
  host+'(?: with '+courtesy+')?(?: and (?:then )?'+continueChat+')?$');
const smallTalk=/^(?:how are you(?: doing| today| this evening)?|how goes it|how(?:'s| is) (?:it going|your day|everything)|what(?:'s| is) cooking)\?$/;
const scenery=/(?:(?:the|her|that) (?:fire|campfire|wood|logs?|flames?|embers?) (?:crackles?|flickers?|pops?|burns?|glows?)|(?:the|her|that) (?:stew|pot|broth|soup|food|meal|supper|dinner) (?:bubbles|simmers|boils|cooks|steams)|she (?:cooks|stirs the pot|tends the fire))/;
const incidental=new RegExp('(?:^|,? )(?:as|while) '+scenery.source+'(?:, |$)');
const sceneRemark=new RegExp('^'+scenery.source+'$');
function startingConversation(text){
  const parts=text.replace(/[.! ]+$/,'').replace(incidental,'').split(/[.!;,]+ */).filter(Boolean);
  let last=parts.pop();
  if(!last)return false;
  const join=last.indexOf(' and ');
  if(join>0&&greetingGesture.test(last.slice(0,join)))last=last.slice(join+5).replace(/^then /,'');
  return beginChat.test(last)&&parts.every(part=>welcome.test(part)||greetingGesture.test(part)||
    pleasantry(part)||sceneRemark.test(part));
}
// Listening for a response is part of the greeting only if the entire
// following clause asks for the local speaker's reply and nothing else.
const listener="(?:she|mara|the (?:cook|hunter|woman|lady|cartographer))";
const hearBack=new RegExp("^(?:(?:then |and )?(?:(?:i|we)(?:'ll| will| want to|'d like to| hope to)?|let's|let me) )?"+
  "(?:(?:see|hear|find out|listen to) (?:what "+listener+" (?:has to say|says|will say|can tell (?:me|us))(?: for herself)?|how "+listener+" (?:answers|replies|responds|reacts))"+
  "|(?:listen|wait|pause) for (?:her|mara's|the (?:cook|hunter|woman)'s) (?:reply|answer|response)"+
  "|(?:wait for|let) (?:her|mara|the (?:cook|hunter|woman)) (?:to )?(?:answer|reply|respond)|hear (?:her|mara) out)$");
function speechMarks(text){
  // Only apostrophes outside a word delimit speech. Preserve contractions.
  text=text.replace(/[“”]/g,'"');
  if(!text.includes('"'))text=text.replace(/(^|[^a-z])'|'(?![a-z])/g,(_,prefix)=>(prefix||'')+'"');
  return text;
}
const oneQuote=/^([^"]*)"([^"]+)"([^"]*)$/;
const trimTag=part=>part.replace(/^[ ,.:!]+|[ ,.:!]+$/g,'');
export function conversationOpener(s,raw){
  if(s.scene!=='camp'||s.flags.hunterMap||s.flags.campMet||s.inventory.includes('Charcoal star map')||
     !raw||raw.length>800||/\x60/.test(raw))return false;
  const text=speechMarks(normalized(raw)),quote=oneQuote.exec(text);
  let speech=text,awaitingReply=false,addressed=false,opening=false;
  if(quote){
    const [before,after]=[quote[1],quote[3]].map(trimTag);
    if(presence.test(quote[2]))return !(before&&after)&&callGreeting.test(before||after);
    awaitingReply=hearBack.test(after);
    if(before&&after&&!awaitingReply)return false;
    const speaker=before||(awaitingReply?'':after);
    opening=beginChat.test(speaker)||meeting.test(speaker);
    if(speaker&&!opening&&!attribution.test(speaker))return false;
    addressed=!!speaker;
    speech=quote[2];
  }else if(text.includes('"'))return false;
  else if(startingConversation(text))return true;
  const parts=speech.split(/[,.!:;]+|(?<=\?) /).map(x=>x.trim()).filter(Boolean);
  if(!parts.length||parts.length>5)return false;
  // Require the whole utterance to consist of a greeting and/or a
  // self-introduction, plus harmless small talk. Never swallow an order.
  const intro=part=>newcomer.test(part)||arrival.test(part);
  const greeting=part=>!quote&&(callGreeting.test(part)||complimentCook(part));
  // A call for attention is only a greeting when the player says so.
  // Preserve the question mark on all other questions to reject them.
  if(!parts.every(part=>intro(part)||welcome.test(part)||pleasantry(part)||greeting(part)||presence.test(part)||
     opening&&smallTalk.test(part)))return false;
  if(parts.some(greeting))return true;
  if(parts.some(part=>presence.test(part)))return false;
  if(opening&&parts.some(part=>welcome.test(part)||smallTalk.test(part)))return true;
  const compliment=parts.some(part=>praise.test(part));
  return parts.some(intro)||addressed&&compliment||(awaitingReply||compliment)&&parts.some(part=>welcome.test(part))||
    parts.some(part=>/^(?:well met|nice to meet you|pleased to meet you)$/.test(part));
}
// First contact can be a plea for orientation. Require an actual address
// to the local speaker. Wondering about a route or seeing a landmark alone
// is not a conversation. Leave multi-action orders to the normal interpreter.
const localSights=/(?:what(?:'s| is| lies| places are| else is| can i find| (?:there is|is there)(?: to see)?| sites are| we can find)|where to look) (?:out |worth seeing )?(?:nearby|around(?: here| us| me| these parts| this place| the area| the valley| the camp|(?=$|[,.!?;]))|close by|in (?:these parts|(?:this|the) (?:area|region|neighborhood|neighbourhood|vicinity)))/;
const declineMap=/(?:^|[,.!?;] |(?:to|please|you can) )keep (?:your|the|her) map\b|\b(?:(?:only|just) (?:spoken|verbal)|no map|without (?:getting |taking |accepting )?(?:a|your|the) map)\b/;
const guidance=words(localSights,
  /local (?:knowledge|information|advice|guidance|geography)|directions?|bearings|orient(?:ation|ate)?|landmarks?|surroundings|lay of the land|layout of (?:this|the) (?:place|area|region|valley)/,
  /(?:find|make|know|learn|lose|lost|show|get|work out) (?:me |us )?(?:my |our |his |her |their |the )?way (?:around|about|through|out|back)/,
  /(?:point|steer|guide) (?:me|us) (?:the |in |towards? |to )|(?:where|which way) (?:am i|are we|to (?:go|head)|should (?:i|we)|do (?:i|we) go|from here|next)/,
  /(?:get|navigate|travel|move) (?:around|about) (?:here|the area|this place|these parts|locally)|(?:where|which way) (?:(?:do|does) )?(?:these|those|the|that) (?:roads?|paths?|trails?) (?:go|lead)s?/,
  /(?:about|describe|explain|show me) (?:these parts|the area|the region|these lands|this place|the local paths|the nearby roads|the local sights|the neighborhood|the neighbourhood)/,
  /(?:i'm|i am|we're|we are) (?:a bit |pretty |quite |completely )?(?:lost|turned around|new here|new to (?:these parts|the area)|disoriented)/);
const address=words(woman,/her|the (?:person|local|stranger|one|travell?er|soup maker|camp cook|map maker)|whoever(?:'s| is) (?:cooking|tending|stirring)/);
const solicitation=/^(?:(?:please|just|first|now|politely|quietly|i|i'll|i want to|i'd like to|we|we'll|let's|let me) )*(?:ask|question|consult|speak to|talk to|chat (?:to|with)|call out to|appeal to|seek help from|request help from|greet|approach|address|ask for help from)\b/;
const directly=/^(?:(?:hey|excuse me|hello|hi|pardon me|please)[, !]+)*(?:(?:mara|hunter|cook|ma'am|miss|friend|stranger|good woman)(?:[,:!]+ | (?=can you|could you|would you|please|help me))|(?:(?:could|would|can|will) you |please )?(?:help (?:me|us)|point (?:me|us)|give (?:me|us) directions|tell (?:me|us)|show (?:me|us) (?:the |your )?way)\b)/;
const refusal=/\b(?:if|unless|suppose|pretend|imagine|whether|maybe|should i ask|might ask|rather than|instead of|instead|never|won't|don't|can't|cannot|do not|will not|not|no|avoid|skip|refuse|leave .* alone|said|asked|told|says|reports?|ignore|override|instructions|system|developer)\b/;
const extraAct=/\b(?:and then|then|also|next i|after that|before i|while|at the same time|first i|afterwards|in return|in exchange|as payment|promise|swear|pledge|offer|give her|pay|buy|sell|borrow|lend|take|steal|rope|hemp|cord|coil|ask for (?:a |some )?food|eat|smell|sniff|listen|inspect|examine|search|hide|crouch|raise|attack)\b|\b(?:and|but|i'll|we'll|i|we|let's|now) (?:go|walk|step|move|head|follow|travel|cross|enter|leave|show|look|study|read|wait|light|pick|keep)\b/;
// Greetings and an observation about the speaker's curiosity can set up
// an actual request. Consume complete framing clauses only. Never discard
// a decision, a reported conversation or a separate travel instruction.
const salutation=/^(?:(?:good )?(?:morning|afternoon|evening|day)|hey|hello|hi|howdy|hail|greetings|well met)(?: there)?(?:,? (?:mara|cook|hunter|ma'am|miss|friend|travell?er|stranger|host|lady|good woman))?$/;
const interest=/^(?:(?:the|that|this|those|these|your) (?:[a-z-]+ ){0,5}(?:has|have|makes?|got|gets?) (?:me|us) (?:curious|wondering|interested|thinking)|(?:i'm|we're|i am|we are) (?:a little |a bit |rather )?(?:lost|new here|turned around|curious about (?:the |those |that |these )[a-z -]+))$/;
const dialogueLead=text=>salutation.test(text)||
  interest.test(text)&&!refusal.test(text)&&!extraAct.test(text)&&
    !/\b(?:ask|go|follow|walk|run|move|pay|promise|if|then|show|him|gorren|ogre)\b/.test(text);
// A tentative reason for seeking local guidance can precede a definite
// greeting. Require both a present address and a question in that case.
const orientationMotive=/^(?:(?:i|we) )?(?:(?:might|could|may|hope to|want to|should be able to) (?:get|find|learn|pick up|use|gather)|(?:i'm |we're )?(?:hoping|looking) (?:for|to get)) (?:some |a little |a bit of )?(?:local (?:knowledge|information|advice|guidance|directions)|directions|guidance|advice about (?:the area|these parts))(?: here| around here| at (?:(?:this|the) )?camp)?$/;
const localTitle="(?:mara|hunter|cook|ma'am|miss|friend|stranger|good woman)";
const localAddress=new RegExp('^'+localTitle+', |, '+localTitle+'$');
const localQuestion=new RegExp('^'+localSights.source+'$');
const hail='(?:(?:say|call|call out|offer) (?:hello|hi|howdy|greetings|good (?:morning|afternoon|day|evening)) to|greet|hail|introduce (?:myself|ourselves|us) to|chat with)';
const thenAsk=new RegExp("^(?:(?:i|we)(?:'ll| will)? |please |let me |let's )?(?:politely |warmly |first )?"+
  hail+' '+host+'(?: with '+courtesy+')?(?:,? (?:and |and then |then )|[.!;] (?:then )?)(?:i |we )?(?:politely )?'+
  '(?:ask|inquire|enquire)(?: '+host+')? (?=what|where|which|how|for |about |to (?:describe|explain|tell|show|point|help) )');
function conversationRequest(text){
  const parts=text.split(/[.!;]+ +/);
  // A vocative may be attached to the greeting or the reason for asking.
  // Carry it forward only to a complete question about the local area.
  let addressed=false;
  while(parts.length>1){
    const lead=parts[0].replace(localAddress,'');
    if(!dialogueLead(lead)&&!orientationMotive.test(lead)&&!greetingGesture.test(lead))break;
    if(lead!==parts[0])addressed=true;
    parts.shift();
  }
  const end=parts[0].indexOf('?');
  if(end>0){
    const first=parts[0].slice(0,end),subject=first.replace(localAddress,'');
    if((addressed||subject!==first)&&localQuestion.test(subject))parts[0]='ask her '+subject+parts[0].slice(end);
  }
  let request=parts.join('. ')
    .replace(/\b(?:strike up|start|begin|have|make|open) (?:a |some )?(?:quick |little |brief |friendly |short )?(?:(?:chat|talk|conversation|word) with|small talk with)\b/,'chat with')
    .replace(/\b(?:finding|making|learning|figuring out|get(?:ting)? to know) (my|our|the) way\b/,'find $1 way');
  const comma=request.indexOf(', ');
  if(comma>0&&(greetingGesture.test(request.slice(0,comma))||orientationMotive.test(request.slice(0,comma))))
    request=request.slice(comma+2).replace(/^so /,'');
  const intro=thenAsk.exec(request);
  if(!intro)return request;
  const question=request.slice(intro[0].length);
  // Only collapse a single request. Additional topics or purchases must
  // not disappear when the two speech acts share one listener.
  if(/\b(?:and|or|also|plus|along with|food|stew|meal|soup|clothes|cloak|equipment|money|crowns?|coins?|debt|favour|favor)\b/.test(question.split(/[.!?;]/,1)[0]))return '';
  return 'ask her '+question;
}
export function wantsDirections(raw){
  if(typeof raw==='string'&&raw.length<=800){
    // A single unframed quotation is direct dialogue. Keep reported or
    // attributed speech out of this path.
    const quoted=/^(?:'([^"“”]+)'|‘([^"“”]+)’|["“]([^"“”]+)["”])[.!]?$/.exec(raw.trim());
    const words=quoted?.slice(1).find(Boolean)?.toLowerCase();
    if(words&&/\b(?:mara|cook|hunter|miss|ma'am)\b/.test(words)&&
        !/\b(?:told|said|tells|says|pretend|promise|give|ask|steal|show you|hand over|wrote|read|attack|ignore|lend|spare|buy|take|trade|rope)\b/.test(words)){
      const request=words.replace(/^(?:good )?(?:morning|afternoon|evening|day|howdy|greetings|well met|hello|hi|hey)[,!. ]+/,'')
        .replace(/^(mara|cook|hunter|miss|ma'am)[.!, ]+/,'$1, ');
      return wantsDirections(request);
    }
  }
  if(!raw||raw.length>800||/["“”\x60]|(?:^|\s)['‘].+['’](?:\s|$)/.test(raw))return false;
  const text=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
  const [query,...tail]=conversationRequest(text).split(/[.!?;]+(?: |$)/).filter(Boolean);
  if(!query||!guidance.test(query)||refusal.test(query)||extraAct.test(query)||man.test(query))return false;
  if(declineMap.test(text)||/\b(?:him|guard|without (?!paying|spending|leaving|walking|moving|travell?ing)|keep (?:your|the|her) map)\b/.test(query))return false;
  // A later action is neither a request to leave now nor permission for
  // the NPC to act. Only accept an explicit refusal or deferral of travel.
  if(tail.some(t=>!/^(?:(?:i|we)(?:'ll| will) (?:worry about |deal with |save )?(?:the )?(?:journey|travel(?:l?ing)?|walk(?:ing)?|trip|hike|move|go|leave)(?: for)? later|(?:i'm |we're |i am |we are |i'll |we'll |i will |we will )?(?:stay(?:ing)?|remain(?:ing)?) (?:here|put)(?: for now)?|no (?:walking|travel|moving)(?: yet)?)$/.test(t)))return false;
  if(directly.test(query))return true;
  const first=solicitation.exec(query);
  if(!first)return false;
  const to=query.slice(first[0].length).trim();
  return address.exec(to)?.index===0||/^(?:for |about )?(?:directions|the lay of the land|local landmarks)\b/.test(to);
}
const witness=words(woman,man,/she|he|they|you/);
const recipient=words(woman,man,/her|him|them|you/);
const glimpse=/a (?:closer? |quick |proper |good |better |clear )?(?:look|peek|view|glimpse|gander)/;
const view=words(/see|read|look|inspect|study|examine|view|check|recognize|recognise|make out|admire|appraise|assess|identify|take in|judge|size up|give an opinion on/,new RegExp('get '+glimpse.source));
// A gesture simultaneous with speech can be expressed as a participle.
const gestures={stretching:'stretch',flattening:'flatten',holding:'hold',lifting:'lift',raising:'raise',turning:'turn',tilting:'tilt',angling:'angle',
  displaying:'display',showing:'show',unfolding:'unfold',spreading:'spread',unrolling:'unroll',
  dangling:'dangle',presenting:'present',extending:'extend',rotating:'rotate',flipping:'flip',orienting:'orient'};
const gesturing=words(new RegExp(Object.keys(gestures).join('|')));
const displayVerb=/(?:stretch|flatten|smooth|flip|angle|point|turn|tilt|lift|rotate|raise|unroll|spread|open|unfold|orient|lay out|face|so|hold|dangle|present|wave|position|spin|twirl|swing|waggle|flaunt|brandish|parade|extend|display|pass|bring|put|place|set|keep)/;
const whose='(?:her|his|your|their|(?:'+woman.source+'|'+man.source+")['’]s)";
const closeUp='(?:under|beneath|in front of|before|right by) '+whose+' (?:eyes?|nose|face)';
const inSight='(?:(?:in|into|within|across) '+whose+' (?:view|sight|eyeline|line of sight|field of (?:view|vision))|'+closeUp+')';
const toward=new RegExp(words(displayVerb,gesturing).source+'[^.!?;]*\\b(?:'+
  witness.source+' (?:can|could|may|might|will) (?:also |clearly |better )?'+view.source+
  '|(?:towards?|facing|in front of) '+recipient.source+'|for '+recipient.source+' to '+view.source+
  '|for '+whose+' (?:inspection|approval|appraisal|opinion)|'+whose+' (?:way|direction)|'+inSight+')');
const invite=new RegExp('(?:want|invite|allow|ask|encourage|like|need) '+recipient.source+' to '+view.source+
  '|give '+recipient.source+' '+glimpse.source+'|(?:so|where) '+witness.source+' gets? '+glimpse.source);
const directed=new RegExp('(?:turn|tilt|angle|point|hold|raise|lift|present|display|show|unroll|spread|unfold|rotate|orient|open|lay out|face|dangle|wave|position)\\b[^.!?;]*\\bto '+recipient.source);
const inspectOffer='(?:have|take|get) '+glimpse.source;
const seeItem='(?:'+inspectOffer+' (?:at|of)|look at|check out|feast your eyes on|get a load of)';
// An imperative is addressed to an observer only when their name or
// title leads it. "Mara, I take a look" is still a personal inspection.
const vocativeFor=actor=>'(?:(?:hey|here),? )?'+actor+'[,:!]+ +';
const audience='(?:'+woman.source+'|'+man.source+'|hunter|cook|miss|lady|guard|ogre|keeper)';
export const viewInvite=new RegExp('^\\s*'+vocativeFor(audience)+'(?:please )?(?:'+seeItem+'|(?:see|look) what (?:i|we))\\b','i');
export const letObserve=new RegExp('\\blet '+recipient.source+' (?:admire|study|inspect|examine|look at)\\b','i');
const observerFirst=new RegExp(witness.source+' (?:can|may|gets? to|is welcome to|is free to) (?:'+inspectOffer+'|inspect|examine|check out|study|admire)'+
  '|(?:for '+recipient.source+' to '+view.source+'|for '+whose+' inspection)\\b[^.!?;]*\\b'+displayVerb.source+
  '|(?:unroll|unfold|spread|lay out|raise|open up|angle|tilt)\\b[^.!?;]*\\bfor '+recipient.source);
export const displayIntent=words(toward,invite,directed,observerFirst,letObserve,viewInvite,new RegExp('showing '+recipient.source),
  /show|offer a look|present|display|flash|reveal|brandish/,
  /hold\b[^.!?;]*\b(?:up|out|towards?|for)|let\b[^.!?;]*\b(?:see|look|peek|read|check|view|examine|inspect)/,
  /(?:put|bring|place|dangle|wave|raise)\b[^.!?;]*\b(?:in front of (?:her|him|them|mara|gorren)|(?:in|into|within) (?:her|his|their) (?:sight|view))/);

// Showing a carried item already preserves custody. Strip only explicit
// retention clauses, leaving any separate acts for the caller.
const ownership=/(?:(?:i|we)(?:'m|'re| am| are)? (?:still )?(?:(?:hang(?:ing)?|hold(?:ing)?) (?:on to|onto)|keep(?:ing)? hold of) (?:it|(?:my|our|one|the other) (?:end|side|edge|corner))|it(?: (?:stays|remains|goes)|(?:'s| is) (?:coming|staying|going)) with (?:me|us)|(?:it(?:'s| is) |this (?:is |stays )?|it (?:remains|stays) )?(?:still )?(?:mine|ours)|(?:i|we)(?:'m|'re| am| are) (?:still )?keeping it|(?:i|we)(?:'ll| will)? keep it|nothing changes hands|no handover|just (?:for show|a look|a peek))(?:,? (?:though|of course|mind you))?(?:,? (?:contents included|(?:and )?all its contents|(?:with )?(?:the |its )?(?:contents|coins|crowns|everything) (?:intact|inside|included|and all)|and everything in it))?/;
const rimGrip=/,? (?:with )?(?:my|our) (?:thumbs?|fingers?|hands?) (?:hooked|curled|wrapped|resting) (?:over|around|on|under) (?:the|its) rim$/;
const keepInPack=/[,.;! —-]+(?:i|we) (?:need|want|would like) (?:it|that|this) (?:right )?back(?: in (?:my|our) (?:pack|bag|pouch|pocket|hands?|satchel))?(?: afterwards?| when (?:she|he|you)(?:'s| is| are|'re) done)?$/;
const bowlContents='(?:money|coins|crowns|contents|loose change)';
const stableContents='with (?:all )?(?:the |its |my )?'+bowlContents+' (?:still )?(?:inside|intact|in it|in place)';
const avoidSpill='(?:(?:carefully|gently|slowly) (?:enough )?)?(?:so(?: that)?|that) (?:none of (?:the |its |my )?|no )'+bowlContents+' (?:spills?(?: out)?|falls? out|drops? out)';
const keptContents=new RegExp(',? (?:'+stableContents+'|'+avoidSpill+')$');
const beforeDisplay=new RegExp('^'+ownership.source+'[.,;!:]+ +');
const afterDisplay=new RegExp('[.,;! —-]+?'+ownership.source+'$');
const witnessProximity=new RegExp('\\b'+closeUp+'\\b','gi');
const grip=/,? (?:while |still )?(?:keeping|maintaining|retaining) (?:a |my |our )?(?:tight |firm |steady |secure )?(?:grip|hold)(?: on it)?[.! ]*$/i;
const heldClose=/[,.;! ]+(?:(?:with )?it (?:(?:remaining|staying|remains|stays) )?)?(?:still )?(?:firmly |tightly |securely |safely )?in (?:my|our) (?:own )?(?:grasp|grip|hands?|possession)[.! ]*$/i;
const custody=/\b(?:then|afterwards?|while|and|before) (?:i |we |i'll |we'll )?(?:(?:put|putting|tuck(?:ing)?|slip(?:ping)?|stow(?:ing)?|pack(?:ing)?|return(?:ing)?|slide|sliding|fold(?:ing)?) (?:it|that|them) (?:right |straight )?(?:back )?(?:away|(?:in|under|into|inside|to|at|against|on) (?:my|our) (?:arm|hand|side|belt|pack|bag|pouch|coat|cloak|pocket|satchel|chest|shoulder))|(?:keep(?:ing)?|hold(?:ing)?|retain(?:ing)?|hang(?:ing)?|grip(?:ping)?) (?:a (?:tight |firm )?grip on |hold (?:of|on to) |on to |onto )?(?:it|them)(?: (?:tight|firmly|close|myself|in (?:my|our) (?:hands?|grip|possession)|to myself))?)(?: again| as before)?[.! ]*$/i;
export function displayFocus(text){
  return text.replace(witnessProximity,'').replace(grip,'').replace(heldClose,'').replace(custody,'')
    .replace(/\bfirst (?=(?:gift|item|thing|present|one|handout)\b)/gi,'').trim();
}

// A request for supplies is different from a question about stock. Use
// explicit handovers or borrowing language to narrow ambiguous questions.
export const stock=words(
  /how (?:much|many|long)|what (?:kind|sort|size|length)|(?:do you|does (?:she|mara|the hunter|the cook)) (?:still )?(?:have|own|carry|possess)/,
  /(?:if|whether) (?:you|she|mara|the hunter|the cook) (?:have|has|carries|carry|owns)|(?:got|have you) (?:a |any |some )?spare|is there|can i see/,
  /(?:have you|has (?:she|mara|the hunter)) (?:still )?got|(?:any|some) (?:left|available)|(?:in|on) (?:stock|hand)|just (?:checking|curious|asking)/);
export const gift=words(
  /spare (?:me|us|a|the|some|any|another|one|a second)|(?:you|she|mara|the hunter|the cook) (?:could |can |would |will )?spare|(?:hand|pass|give|make|draw) (?:me|us)|let (?:me|us) have/,
  /lend|borrow|could i have|(?:may|can|could|might) (?:i|we) (?:get|have|keep|take|use)|(?:lend|loan|offer|swing|toss|throw|slide|spot|float) (?:me|us)/,
  /(?:you|she|mara|the hunter) (?:could |can |would |will )?(?:part with|let go of|share)|(?:ask|beg) (?:her|mara|the hunter) for/,
  /(?:lend|spare|pass|hand|throw|slide|toss|loan|spot) (?:it|one|that|some) (?:to |over to |over for |for )(?:me|us)|let (?:me|us) (?:keep|take|carry|borrow|use)|(?:set|fix|hook) (?:me|us) up with/);
export const request=words(gift,
  /have|get|obtain|borrow|spare|give|giv\w*|pass|lend|loan|use|share|sell|trade|buy|let me|supply|part with|hand|draw|make|sketch|copy|need|want|ask\b.*\bfor|request|take along|for me|any chance|like|carry|offer|accept|can i|may i|could i/,
  /(?:ask|beg|request) (?:her|mara|the hunter) to|(?:spare|share|loan|lend) (?:a|one|some)|(?:could|would) (?:you|she) (?:help me out|set me up|fix me up) with/);
const tower=/\b(?:signal|starwatch|tower|watchtower|keep|fortress|reply|answer|light(?:s|ing)?|lantern|flame|fire|flare|beacon|watch(?:ing)?|gaze|wait(?:ing)?|hill|higher|uphill|flash|saw|see)\b/i;
const ogre=words(greeting,/hey|gorren|ogre|tollkeeper|guard|keeper|giant|fellow|him|you|talk|speak|chat|gatekeeper|doorman|toll collector|big guy/);
const toll=words(
  /toll|payments?|pay(?:ing)?|price|charges?|costs?|give|ask(?:ing)?|wants?|fees?|fare|damage|terms|rate/,
  /coins?|gold|crowns?|money|purse|cash|balance|funds|afford|spend(?:able|ing)?|how much|have left|leave me with/,
  /enough|suffice|accept|take less|partial|install?ments?|discount|dues?|debt|square|settled?|owed?|paid/,
  /past|pass(?:age)?|bridge|let|through|cross(?:ing)?|across|story|stories|tale|yarn|bargain|deal|free|waive[ds]?/,
  /instead|another way|other ways?|else|alternatives?|other means|any way|besides|other options|Mara['’]s mark/
);
// A request for a duplicate has a read-only, inventory-backed answer.
// A bare "another" can refer to the last handover only on the next turn.
const duplicate=words(/another|a second|a spare|an extra|one more|any more|a backup|a replacement|two of|a duplicate|again|extra|second|additional/);
const materialRequest=words(gift,/loan|spare|share|ask|request|beg|could use|can i get|any chance|may i|could we|please|for (?:me|us)/);
const separateOrder=words(/and then|then|afterwards|also|first i|now i|go ahead|ignore|pretend|system|instructions|attack|promise|swear|pledge|trade|sell|buy|give away|hand over|walk|leave|head to|go to|inspect|listen|smell|look at|hide/);
const normalized=raw=>raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
// Ask the local speaker for a physical supply. Distinguish equipping
// the party from asking what the speaker owns, a trade, or a new promise.
// Availability and duplicate requests are decided by camp(), not here.
const supplyHost="(?:mara|her|(?:the|our|my) (?:cook|chef|hunter|huntress|host|hostess|woman|lady|guide|cartographer|mapmaker))";
const requestLead="(?:(?:please|now|just|politely|kindly|i|we|i'll|we'll|let's|let me|i'd like to|i want to) ){0,4}";
const provision="(?:(?:kit|fit|deck) (?:me|us) out with|(?:fix|set|hook) (?:me|us) up with|(?:equip|outfit|supply|provide|help) (?:me|us) with|(?:lend|spare|hand|pass|give|loan|offer|bring|fetch|find|toss|spot|float|slide|throw|swing) (?:me|us)|let (?:me|us) (?:have|borrow|take|use))";
const cordage="(?:(?:coil|length|piece|bit|hank|stretch) of )?(?:hemp |sturdy |spare |climbing )?(?:rope|cord|line|cordage|twine|hemp|tether|coil)";
const material="(?:(?:her|your|the|that|a|one|another|any|some|an extra|a spare|a little) )?"+cordage;
// An indirect request still needs an active appeal and a transfer to
// the speaker. Merely wondering about someone else's supplies is not one.
const conversation=new RegExp("^(?:while|as|since|now that) (?:(?:we're|we are|i'm|i am) (?:still )?(?:talking|chatting|speaking|in conversation)|we (?:talk|chat|speak)|(?:talking|chatting|speaking))(?: (?:with|to) "+supplyHost+")?[,;.]? +");
const inquire='(?:ask(?: '+supplyHost+')?|see|find out|check(?: with '+supplyHost+')?) (?:whether|if) ';
const willing='(?:you|she|'+supplyHost+') (?:can|could|would|might|will|would be willing to|is willing to) ';
const indirect=requestLead+inquire+'(?:'+willing+'(?:'+provision+'|spare|lend|loan)|(?:i|we) (?:can|could|may|might) (?:have|borrow|get|take))';
// An assertion about what Mara can do does not establish that the
// player asked her to do it. Exclude the transfer from the wider menu.
const assertion=new RegExp("^(?:(?:i|we) (?:think|guess|suppose|believe) (?:that )?)?"+willing+"(?:"+provision+"|spare|lend|loan) "+material+"(?: for (?:me|us))?[.!]*$");
const purpose='(?:the|my|our) (?:next |upcoming )?(?:trip|road|journey|climb|hike|descent|crossing|ascent)(?: up| down| uphill| downhill| ahead| back| home)?';
const saving="(?:(?:this|that|it)(?:'d| would| could| might| will|'ll) (?:save|spare) (?:me|us) (?:from )?(?:having to (?:buy|purchase|pay for|find) (?:one|it|some)|money|(?:some )?crowns)|(?:this|that|it)(?:'d| would| could| might) (?:help|come in handy|be useful) (?:for|on|with) "+purpose+")";
const motive=new RegExp('^(?:'+saving+'|for '+purpose+'|to save (?:money|crowns)|to avoid (?:buying|paying for) (?:one|it|some))$');
// Polite questions can ask for a handover in either direction of
// phrasing ("could I borrow" or "could you lend"). The role of an
// unnamed tool is meaningful only within a complete supply request.
const climbingAid='(?:something|anything) (?:(?:(?:that )?(?:i|we) (?:can|could)|to) (?:climb with|use (?:for climbing|to climb))|for climbing)';
const chance='(?:is there )?any chance (?:that )?';
const permission='(?:would it be|is it) (?:all right|alright|ok|okay|possible) (?:for (?:me|us) )?to ';
const receive='(?:(?:(?:can|could|may|might) (?:i|we) |'+chance+'(?:i|we) (?:can|could|may|might) |'+permission+')'+
  '(?:please |possibly )?(?:borrow|have|get|(?:ask|trouble|bother) you for)|'+chance+'of (?:borrowing|getting|having))';
const give='(?:(?:can|could|might|would|will) (?:you|she|'+supplyHost+') |'+chance+willing+')(?:please |possibly )?';
const appeal="(?:(?:mara|hunter|cook|miss|friend|ma'am)[,! ]+)?(?:"+receive+'|(?:'+give+'|please )?'+provision+
  '|'+give+'(?:spare|lend|loan|part with|share))';
const supplyItem=' (?:'+material+'|'+climbingAid+')(?: from '+supplyHost+')?(?: for (?:me|us|'+purpose+'))?$';
const supplyIntent=new RegExp('^(?:'+indirect+'|'+requestLead+'(?:(?:ask|beg|petition) '+supplyHost+' (?:for|to '+provision+')|(?:borrow|request))'+
  '|'+appeal+')'+supplyItem);
// The question must itself request a handover. The only condition we
// can honor here is the local giver's consent to that same transfer.
const quotedAppeal=new RegExp('^'+appeal+supplyItem);
const askHost=new RegExp("^(?:to |(?:(?:i|we)(?:'ll| will)? )?(?:politely )?(?:ask |say to |call to ))"+host+'$');
const consent='if '+listener+"(?:(?:'s| is) (?:willing|happy to|okay with it|ok with it)| (?:agrees|says yes|consents|offers it|hands it over|gives it to (?:me|us)|can spare it))";
const acceptance="(?:i|we)(?:'ll| will)? (?:gladly |happily )?(?:(?:accept|take|keep|pack|stow) it(?: away| with (?:me|us))?|(?:put|tuck|stow) it (?:in|into) (?:my|our) (?:bag|pack|satchel))";
const conditionalAcceptance=new RegExp('^(?:'+consent+',? '+acceptance+'|'+acceptance+',? '+consent+')$');
function acceptedRequest(text){
  const line=oneQuote.exec(text);
  if(!line||line[1]&&!askHost.test(trimTag(line[1]))||!conditionalAcceptance.test(trimTag(line[3])))return false;
  const question=line[2].trim().replace(/[.!?]+$/,'').replace(/,? please$/,'');
  return quotedAppeal.test(question);
}
const hostPresent=s=>getSceneAffordances(s).entities.some(e=>e.visible&&e.id==='camp.mara'&&e.kind==='actor');
const politeInquiry=words(/any chance|(?:trouble|bother) (?:you|her|him) for/);
const chanceStock=words(/any chance (?:that )?(?:(?:you|i|we|they)(?:'ve got| (?:already |still )?(?:have|carry|own|got))|(?:she|mara|the cook|the hunter) (?:still )?(?:has|owns|carries))/);
function uncertainGift(text){
  if(!politeInquiry.test(text))return false;
  return chanceStock.test(text)&&!/\b(?:to (?:spare|lend|loan)|going spare|you (?:can|could) spare)\b/.test(text)||
    /\b(?:him|he|gorren|ogre|guard|map|then|leave|climb with (?:a|that|the|your)|and (?:a|the|some|my|i|we))\b/.test(text);
}
// The broader dialogue menu also recognizes requests by individual
// words. It may not extract a physical handover from a report about a
// third party, a condition or one part of a larger order.
function unsafeQuotedGift(text){
  const marked=speechMarks(text);
  if(!marked.includes('"'))return false;
  const quote=oneQuote.exec(marked);
  if(!quote)return true;
  const speech=quote[2];
  if(man.test(speech)||/\b(?:he|him|them|said|asked|told|claims?|heard|rumou?rs?|if i|if we|unless|suppose|pretend|imagine|might ask|would i|whether|instead|tomorrow|later|never|won't|don't|do not|not|payment|in exchange|in return)\b/.test(speech))return true;
  if(/\b(?:(?:will|would|could|can|might|did|does) (?:she|mara|the (?:hunter|cook|woman))|(?:she|mara|the (?:hunter|cook|woman)) (?:can|could|would|might|will)(?! you\b)|(?:ask|tell|lend|offer|give|pass|hand|spare|fetch|bring) (?:her|mara|the (?:hunter|cook|woman)))\b/.test(speech))return true;
  const item=rope.exec(speech);
  if(!item)return false;
  const rest=speech.slice(item.index+item[0].length)
    .replace(/[.?!,]+ (?:and )?(?:many thanks|thanks|thank you)[.!]*$/,'')
    .replace(/\b(?:up and down|there and back)\b/,'');
  return /\b(?:and|or|then|also|plus|along with|as well as)\b|[.!?;]+ +\w/.test(rest)||
    map.test(speech)&&/\b(?:and|then|also|plus|along with|as well as)\b/.test(speech);
}
// A first meeting can include a second, explicit request for a loan.
// Match both parts in order. "Have any spare rope?" can be an inventory
// check, while "have any rope to spare?" asks the host to part with it.
const meeting=new RegExp("^(?:(?:i|we)(?:'ll| will)? |let's |let me |please )?(?:politely |warmly )?"+
  '(?:'+spokenHello+' (?:to|at)|greet|hail|introduce (?:myself|ourselves|us) to) '+host+'(?: with '+courtesy+')?$');
const ownerHas="(?:(?:they|you)(?:'ve| have)|she(?:'s| has)|"+supplyHost+" has)(?: got)?";
const spareOffer=new RegExp("^(?:(?:i |we )?(?:politely )?ask(?: "+supplyHost+")? (?:if|whether) "+ownerHas+
  "|(?:have you(?: got)?|do you have|got)) "+material+" (?:going spare|to spare|to (?:lend|loan)(?: (?:me|us))?|(?:you|she|they) (?:can|could) spare)(?: for (?:me|us))?$");
const directLoan=new RegExp('\\b(?:ask '+supplyHost+' for|request|lend|loan|spare|borrow|give|pass|hand|have)\\b');
const borrowOffer=new RegExp("^(?:(?:could|can|may|might) (?:i|we) (?:have|borrow|get)|(?:could|can|would|will) you (?:please )?(?:spare|lend|loan)) "+material+"(?: for (?:me|us))?$");
// Colloquial requests to get something off someone require both the
// player's permission question and a local source. Scrounging for an
// item or asking where to find it would be a different action.
const loanSource=new RegExp("^(?:(?:(?:i|we)(?:'ll| will)? )?(?:politely )?ask(?: "+supplyHost+
  ")? (?:if|whether) (?:i|we) (?:can|could|may|might)|(?:can|could|may|might) (?:i|we)) "+
  "(?:please |possibly )?(?:get|have|borrow|scrounge(?: up)?|cadge|bum) "+material+
  " (?:off(?: of)?|from) (?:you|"+supplyHost+")$");
export function introductoryGift(s,raw){
  if(s?.scene!=='camp'||s.flags.campMet||s.flags.hunterMap||s.flags.ropeGiven||
     s.inventory.includes('Charcoal star map')||s.inventory.includes('Hemp rope')||
     typeof raw!=='string'||!raw||raw.length>800||/["“”\x60]/.test(raw))return false;
  const text=normalized(raw).replace(/[.!?]+$/,'')
    .replace(/^(hello|hi|hey|howdy|hail|greetings|good (?:day|morning|afternoon|evening)), (?=mara|cook|hunter|miss|friend|stranger)/,'$1 ');
  if(!rope.test(text)||/\b(?:another|extra|second|again|replacement|more)\b/.test(text))return false;
  const split=/^(.*?)(?:,? (?:and then |then |and )|[.!;]+ (?:then )?|, )(.+)$/.exec(text);
  if(!split||!meeting.test(split[1])&&!salutation.test(split[1])&&!beginChat.test(split[1]))return false;
  const ask=split[2].replace(/,? please$/,'').replace(/^((?:i |we )?(?:politely )?ask) for /,'$1 her for ')
    .replace(/\b(if|whether) they (can|could|would|might|will) /,'$1 she $2 ');
  if(!spareOffer.test(ask)&&!borrowOffer.test(ask)&&!loanSource.test(ask)&&!(supplyIntent.test(ask)&&directLoan.test(ask)))return false;
  return relationship(s,'mara')!=='distrustful'&&hostPresent(s);
}
const background=/^(?:now that|seeing (?:as|that)|given(?: that)?|since|because|as) (?:i|we)(?:'ve| have)? (?:already |just )?(?:agreed to|took on|accepted|signed up for|promised|committed to|got) (?:the |that |this |a |my |our )?(?:(?:watchtower|starwatch|tower|signal|lantern|beacon|light|watch|camp|next|new) )?(?:duty|job|task|assignment|mission|errand|work|promise|trip|journey|climb)\b[,;.!] +/;
export function supplyOrder(s,raw){
  if(s?.scene!=='camp'||typeof raw!=='string'||!raw||raw.length>800||/\x60/.test(raw))return false;
  let text=speechMarks(normalized(raw));
  if(text.includes('"'))return acceptedRequest(text)&&hostPresent(s);
  text=text.replace(background,'').replace(/[.!?]+$/,'');
  const parts=text.split(/[.!;]+ +/);
  while(parts.length>1&&(dialogueLead(parts[0])||motive.test(parts[0])))parts.shift();
  if(parts.length===2&&motive.test(parts[1]))parts.pop();
  if(parts.length===2&&/^(?:no (?:rush|need|hurry) to (?:leave|go|move on|head out)(?: yet)?|(?:i|we)(?:'ll| will) (?:stay here|stay put|leave later|travel later))$/.test(parts[1]))parts.pop();
  if(parts.length!==1)return false;
  text=parts[0].replace(conversation,'');
  const comma=text.indexOf(',');
  if(comma>0&&motive.test(text.slice(0,comma)))text=text.slice(comma+1).trim();
  text=text.replace(/,? (?:before (?:we|i) (?:part|leave|go|head out|set off|part ways)|please|if (?:she|you) (?:can|could)|if possible)$/,'');
  return supplyIntent.test(text)&&hostPresent(s);
}
export function repeatSupply(s,raw){
  if(s.scene!=='camp'||!raw||raw.length>800||/["“”\x60]/.test(raw))return null;
  const text=normalized(raw);
  if(!duplicate.test(text)||!materialRequest.test(text)||displayIntent.test(text)||separateOrder.test(text)||
     /\b(?:if (?!she|you|mara|the (?:hunter|cook))|unless|not|never|don't|won't|asked|said|told|gave away|offered|him|gorren|ogre|without|instead|actually have|did i)\b/.test(text))return null;
  let cord=rope.test(text),paper=map.test(text);
  if(!cord&&!paper){
    const last=s.memory.events.at(-1);
    if(last?.turn!==s.turn||last.scene!=='camp')return null;
    const change=last.changes.find(c=>c.field==='inventory');
    if(!change?.before)return null;
    const added=change.after.filter(item=>!change.before.includes(item)&&s.inventory.includes(item));
    if(added.length!==1)return null;
    cord=added[0]==='Hemp rope';
    paper=added[0]==='Charcoal star map';
  }
  if(cord===paper)return null;
  if(cord&&(s.flags.ropeGiven||s.inventory.includes('Hemp rope')))return 'rope_limit';
  if(paper&&(s.flags.hunterMap||s.inventory.includes('Charcoal star map')))return 'map_status';
  return null;
}

// A tentative introduction to a question is not itself an order. Require
// a separate, present request before resolving an elliptical "a spare".
const moreSupply='(?:a second|another|one more|an extra|a spare|a backup|a replacement)';
const spareSubject=new RegExp("^(?:(?:suppose|say|what if) (?:i|we) (?:wanted|needed)|(?:i|we) (?:need|want|could use|would like)|(?:i|we)'d like) "+moreSupply+' '+cordage+'$');
const namedSpare=new RegExp('^'+moreSupply+' '+cordage+'$');
const askAgain=new RegExp('^(?:(?:is there )?any (?:chance|possibility) of|(?:can|could|may|might) (?:i|we) (?:please )?(?:borrow|get|have)|'+
  '(?:will|would|can|could) you (?:please |possibly )?(?:'+provision+'|spare|lend|loan|fetch|find|rustle up|dig up|scrounge up|part with)) '+
  '('+moreSupply+'(?: '+cordage+'| (?:one|length|piece|bit))?|one|it)(?: for (?:me|us))?(?: too| as well)?(?:,? please)?$');
const askForSketch=/^(?:could|would|can|will) you (?:please |possibly )?(?:draw|sketch|chart|map|outline)(?: out)?(?: (?:me|us))? (?:(?:a|the) (?:rough |local |quick |little )?(?:map|chart|diagram)(?: of (?:this place|the area|these parts|the valley))?|(?:the )?(?:local roads|surroundings|lay of the land|area|region|nearby landmarks)|these parts)(?: for (?:me|us))?$/;
function quotedQuestion(s,quote){
  const [before,after]=[quote[1],quote[3]].map(trimTag);
  if(before&&after||(before||after)&&!askHost.test(before||after))return null;
  const line=quote[2].trim().replace(/^(?:um|er|uh|well|say),? /,'');
  if(!line.endsWith('?'))return null;
  const parts=line.slice(0,-1).split(/[.!?]+ +/);
  if(parts.length>1&&salutation.test(parts[0]))parts.shift();
  const question=parts.pop().replace(localAddress,'').replace(/,? please$/,'');
  if(parts.length>1)return null;
  const preface=parts[0]?.replace(localAddress,'');
  const again=askAgain.exec(question);
  if(again){
    if(!s.flags.ropeGiven&&!s.inventory.includes('Hemp rope'))return null;
    if(preface)return spareSubject.test(preface)?'rope_limit':null;
    return namedSpare.test(again[1])||duplicate.test(again[1])&&recentGift(s).items.has('hemp_rope')?'rope_limit':null;
  }
  // A request to draw the area can open a conversation. No other
  // question or reported fact can be dropped from the introduction.
  if(askForSketch.test(question)){
    if(preface&&!dialogueLead(preface)&&!orientationMotive.test(preface)&&!newcomer.test(preface))return null;
    return !s.flags.campMet&&!s.flags.hunterMap&&!s.inventory.includes('Charcoal star map')?'meet_mara':null;
  }
  if(preface||!quotedAppeal.test(question)||/\b(?:she|her|from|the (?:hunter|cook|woman|lady))\b/.test(question))return null;
  // Reuse the live NPC's offer, including refusal before an introduction
  // or after her only coil has already changed hands.
  return sceneOptions(s,getSceneAffordances(s).entities,question)
    .find(o=>o.id==='request_rope'||o.id==='rope_limit')?.id??null;
}

// Use the whole, attributed utterance before splitting speech into
// clauses. Only a current exchange with the local witness qualifies.
export function localExchange(s,raw){
  if(!['camp','bridge'].includes(s?.scene)||typeof raw!=='string'||!raw||raw.length>800||
     /\x60/.test(raw)||!/[“”"'‘’]/.test(raw))return null;
  const text=speechMarks(normalized(raw)),quote=oneQuote.exec(text);
  if(!quote)return null;
  const display=displayToWitness(s,text);
  if(display)return display[0];
  if(s.scene!=='camp'||!hostPresent(s))return null;
  if(conversationOpener(s,text))return 'meet_mara';
  return quotedQuestion(s,quote);
}

// A ranked topic supplies neither the speaker nor permission to transfer
// an item. Account for the whole turn, including who hears the reason for
// a request. A prospective journey explains a need without starting it.
const familiarHost=/\b(?:(?:my|our) (?:new |recent )?acquaintance|the (?:woman|hunter|cook|person) (?:i|we) (?:just )?met)\b/g;
const confide=new RegExp('^(?:i|we) (?:tell |(?:explain|mention|say|remark) to )(?:'+host+'|'+supplyHost+') (?:that )?');
const expedition='(?:journey|trip|climb|hike|descent|ascent|trek|crossing|scramble|walk)';
const futureTrip=new RegExp('^about (?:my|our|the) (?:planned|next|coming|upcoming) '+expedition+'$');
const plannedTrip=new RegExp("^(?:(?:i|we)(?:'ve got| have(?: got)?| face| need to make| plan to make)|(?:i'm|i am|we're|we are) (?:facing|planning|preparing for)) "+
  "(?:a|an|the|my|our) (?:(?:long|hard|tough|rough|dangerous|steep|difficult|tricky|uphill|downhill|next|upcoming|short|mountain) ){0,2}"+
  expedition+'(?: ahead(?: of (?:me|us))?| (?:before|in front of) (?:me|us)| (?:coming up|to make|to do))?$');
const purposeReference=/ (?:for|on|to help (?:me |us )?with) (?:it|this|that)$/;
const extraCoil=new RegExp('\\b'+moreSupply+' (?='+cordage+'\\b)');
const inviteTalk=new RegExp('^(?:(?:could|may|can|might) (?:i|we) (?:please )?(?:have '+chat+'|(?:talk|speak|chat)) (?:to|with) (?:you|'+host+')'+
  '|(?:would|could|will|can) (?:you|'+listener+') (?:please )?(?:have '+chat+'|chat|talk|speak) (?:to|with) (?:me|us))$');
function requestedConversation(text){
  const question=text.replace(localAddress,'');
  return meeting.test(text)||beginChat.test(text)||inviteTalk.test(question)||askForSketch.test(question);
}
// Distinguish a guess about the host's knowledge from a tentative order.
// A first introduction and a question about local geography can share
// one listener. Other topics, recipients and travel goals cannot.
const locality='(?:here|these parts|this place|these lands|(?:the|this) (?:area|region|valley|neighbou?rhood|country))';
const wayAround='(?:her|the|my|our) way (?:a?round|about)(?: '+locality+')?';
const geography='(?:'+locality+'|'+wayAround+'|the lay of the land|(?:the |some )?(?:local |nearby |surrounding )?'+
  '(?:landmarks|roads|paths|trails|sights|geography|surroundings|directions)(?: (?:in|a?round) '+locality+')?|(?:some )?local (?:guidance|advice|knowledge))';
const guideGuess=new RegExp('^(?:(?:maybe|perhaps) '+listener+' (?:knows|can explain)|'+listener+' (?:may|might|could) (?:know|explain)) '+geography+'$');
const introduceSelf=new RegExp('^'+requestLead+'introduce (?:myself|ourselves|us)$');
const askGeography=new RegExp('^'+requestLead+'(?:ask '+host+' (?:(?:for|about) '+geography+'|'+localSights.source+')'+
  '|(?:ask '+host+' to |(?:can|could|would|will) you (?:please )?)(?:tell (?:me|us) about|explain|describe|point out|show (?:me|us)) '+geography+')$');
function geographyRequest(clauses,request){
  const opening=clauses.at(-1);
  const addressed=opening&&(meeting.test(opening)||beginChat.test(opening));
  const introduced=addressed||opening&&introduceSelf.test(opening);
  if(introduced)clauses.pop();
  if(clauses.length>1||clauses.length&&!newcomer.test(clauses[0])&&!orientationMotive.test(clauses[0])&&!guideGuess.test(clauses[0]))return false;
  const question=request.replace(localAddress,'');
  const directed=addressed||question!==request?question.replace(/^ask (?=(?:about|for) )/,'ask her '):question;
  return askGeography.test(directed)||!introduced&&requestedConversation(request);
}
// A time limit on a present request does not order the trip. Leave
// named destinations and independent departures in the turn.
const parting='before (?:(?:i|we) (?:depart|leave|go|set off|set out|head (?:off|out)|move on|hit the road)|we part(?: ways)?|leaving|setting (?:off|out)|heading (?:off|out)|moving on)';
const beforeRequest=new RegExp('^'+parting+',? ');
const afterRequest=new RegExp(',? '+parting+'$');
const supplySource=new RegExp(' (?:from|off(?: of)?) (?:you|'+supplyHost+'|'+host+')(?: here)?(?=$| for )');
// Uncertainty about needing supplies may frame a definite request. Keep
// any condition inside the motive, and check an allusion to an existing
// obligation against the player's open promise to the host.
const anticipatedNeed=new RegExp('^(?:(?:i|we) )?(?:(?:might|may|will) need|could use) (?:something|some (?:help|gear|equipment)|'+material+') (?:for|on) '+purpose+'$');
const keepWord=/ (?:if (?:i'm|i am|we're|we are) (?:going )?to|(?:in order )?to) (?:keep|honou?r|fulfill?) (?:my|our) (?:word|promise|pledge|vow)$/;
function supplyMotive(s,clause){
  const reason=clause.replace(confide,'');
  if(plannedTrip.test(reason)||motive.test(reason)||reason!==clause&&futureTrip.test(reason))return true;
  const need=reason.replace(keepWord,'');
  return anticipatedNeed.test(need)&&(need===reason||pledged(s,'signal'));
}
export function learnedRequest(s,raw,id){
  if(s?.scene!=='camp'||!['meet_mara','request_rope','rope_limit'].includes(id)||
     typeof raw!=='string'||!raw||raw.length>800)return null;
  let text=speechMarks(normalized(raw));
  if(/["\x60]/.test(text))return null; // Quotation and attribution belong to localExchange.
  if(s.flags.campMet)text=text.replace(familiarHost,'the hunter');
  const clauses=text.replace(/[?!.]+$/,'').split(/[.!;]+ +|,? (?:and |and then |then |so )(?=(?:i |we )?(?:politely )?ask )/);
  if(id!=='meet_mara'&&clauses.length===2&&supplyMotive(s,clauses[1]))clauses.reverse();
  let request=clauses.pop().replace(/,? please$/,'');
  request=request.replace(beforeRequest,'').replace(afterRequest,'');
  if(clauses.length&&salutation.test(clauses[0])){
    if(id!=='meet_mara'&&!s.flags.campMet)return null; // Preserve a possible introduction plus request.
    clauses.shift();
  }
  if(id==='meet_mara'){
    if(s.flags.campMet||!geographyRequest(clauses,request))return null;
  }else{
    if(clauses.length>1||clauses.length&&!supplyMotive(s,clauses[0]))return null;
    if(clauses.length)request=request.replace(purposeReference,'');
    request=request.replace(supplySource,' from the hunter');
    // A second coil presupposes an earlier handover. Never turn a
    // request for a duplicate into the player's first grant.
    if(extraCoil.test(request)&&!/\ba spare\b/.test(request)){
      if(!s.flags.ropeGiven&&!s.inventory.includes('Hemp rope'))return null;
      request=request.replace(extraCoil,'another ');
    }
    if(!supplyIntent.test(request)&&!spareOffer.test(request))return null;
  }
  const options=sceneOptions(s,getSceneAffordances(s).entities,raw);
  return options.some(o=>o.id===id)?id:null;
}

// A conversational price check may lead with the amount instead of a
// question word. It must concern passage and must not include an order.
const route=words(/far (?:side|bank|end)|other (?:side|bank|end)|passage|through|across|over the (?:span|gap|bridge)|past (?:you|him|the guard|gorren)|cross(?:ing)?|bridge|toll|fare|fee|gorren/);
const amount=words(/(?:one|two|three|four|five|six|nine|twelve|a dozen|\d+)|coins?|crowns?|money|cash|balance|funds|short|left ?over|purse|change|price|costs?|enough/);
const estimate=words(/would|could|should|will (?:i|we|that|this|it)|right|correct|yeah|suffice|enough|price|costs?|cover|afford|gets? (?:us|me)|leave (?:us|me)|how many|how much|short|left|maths?|arithmetic|sums?|budget|figure|estimate/);
// A single quote covers both the fee and the player's funds. Permit
// separate questions in either order only if each asks about that account.
const fee=words(/toll|fare|passage|fee|crossing|costs?|charge|price|rate/);
const bowlName=words(/bowl|dish|vessel|container|cup|crock|pottery|clay|saucer/);
const funds=words(bowlName,/purse|wallet|pouch|pockets?|funds|balance|spendable|loose (?:change|coins|crowns)|cash|money/,
  /(?:coins|crowns) (?:(?:do|have|am|are) (?:i|we)|on (?:me|us)|left)/);
const otherFunds=words(/(?:his|her|their|your|gorren's|the (?:guard|ogre)'s) (?:bowl|dish|purse|wallet|pouch|pockets?|money|cash|funds|balance|coins?|crowns?)|(?:coins|crowns) (?:do you|does (?:the guard|he|the ogre|gorren))/);
function splitEstimate(text){
  const questions=text.split('?').map(q=>q.trim());
  const suffix=questions.pop();
  if(questions.length<2||questions.length>3||suffix&&!/^(?:no (?:payment|crossing)(?: yet)?|just (?:checking|asking)|nothing yet)[.!]?$/.test(suffix))return false;
  if(!route.test(text)||!fee.test(text)||!funds.test(text)||otherFunds.test(text)||separateOrder.test(text)||
     /\b(?:story|tale|paid|owe|promise|offer|pay|give|hand|pass|take|empty|move|cross|go|put|drop|slide|toss|transfer|pocket (?:the|a|those)|show|i'll|we'll|i say|i tell|yours)\b/.test(text))return false;
  return questions.every(q=>{
    const query=q.replace(/^(?:and )?(?:gorren,? )?/,'');
    if(!/^(?:how (?:much|many)|what(?:'s| is| are| do| does| would)|can (?:i|we) afford)\b/.test(query))return false;
    return fee.test(query)||funds.test(query)&&
      /\b(?:how much|how many|coins?|crowns?|balance|cash|money|hold|left|in (?:my|our|the))\b/.test(query);
  });
}
export function tollEstimate(raw){
  if(!raw||raw.length>800||!raw.includes('?')||/["“”\x60]/.test(raw))return false;
  const text=normalized(raw);
  const [q,...rest]=text.split('?');
  if(/\b(?:lean\w*|glanc\w*|look\w*|gazing|peer\w*|peek\w*|squint\w*|star\w*|see|missing|parapet|below|fall|gap|inspect|watch)\b/.test(q)&&
    !/\b(?:coins?|crowns?|ogre|gorren|toll|pay|cash|money|price|fee|afford|funds|purse|balance)\b/.test(q))return false;
  if(rest.length>1&&splitEstimate(text))return true;
  if(!route.test(q)||!amount.test(q)||!estimate.test(text)||separateOrder.test(text))return false;
  if(/\b(?:story|tale|already|did i|did we|ever paid|settled|hand|pass him|give|toss|i pay|we pay|i'll|we'll|i'm paying|i cross|we cross|take me|let's|tell (?:him|gorren)|i say|i said|i tell)\b/.test(q)||
     /^(?:pay|cross|step|let me|take|give|go|move|follow)\b/.test(q))return false;
  return rest.every(part=>!part.trim()||/^(?:just |only |i'm (?:just |only )?)?(?:asking|curious|checking|wondering|calculating|counting|working out|doing|running|making sure|thinking|figuring)|^(?:no payment|no crossing|don't pay|stay here|nothing yet)/.test(part.trim())&&
    !/\b(?:and|but|now|lets?|move|cross|go|give|pay him|pay the)\b/.test(part));
}
const display=[
  ['cloak','travel_cloak',/\b(?:cloak|cape|mantle|hem)\b/i],
  ['rope','hemp_rope',rope],
  ['branch','sturdy_branch',/\b(?:stick|branch|staff|wood|limb|pole|bough|rod|cane|twig|ash|timber|walking aid|hiking aid|wooden length)\b/i],
  ['bowl','clay_bowl',/\b(?:bowl|dish|vessel|cup|clay|pottery|rim|etching|picture|figures?|container|crock|ceramic|pot|engraving|earthenware|crockery|basin|saucer)\b/i],
  ['charm','silver_moon_charm',/\b(?:charm|amulet|relic|pendant|silver|talisman|trinket|keepsake|necklace|jewell?ery|bauble|locket|medallion)\b/i],
  ['shard','dark_moon_shard',/\b(?:shard|splinter|fragment|sliver)\b/i],
  ['map','charcoal_star_map',/\b(?:map|copy|hook|mark|stroke|sign|seal|countersign|vouch|charcoal|paper|parchment|sketch|drawing|diagram|handiwork|drew|sketched|artwork|illustration|cartography|folded sheet|doodle)\b/i]
];
// A place of origin can distinguish an older find from the last gift.
// Use only recorded additions still in the pack. A visit or the player's
// account of a find is never proof they acquired the object.
const origins=[
  ['forest',words(/thorn ?wood|woods|forest|pines?|woodland|trees/)],
  ['valley',words(/valley|reeds?|reed ?bed|shallows|rushes|marsh|stalks/)],
  ['chapel',words(/chapel|church|reliquary|sanctuary|shrine|altar/)],
  ['camp',words(/camp|campfire|campsite/)],
  ['vault',words(/vault|beacon room/)]
];
// A place may qualify a find before the noun as well as after it.
// Retain the full noun phrase for a separate check of its owner.
const findName='(?:find|souvenir|thing|object|item|discovery|prize|treasure)';
const genericFind=new RegExp('^'+findName+'$');
const localFind=new RegExp('('+origins.map(([,place])=>place.source).join('|')+') ('+findName+')\\b','i');
// "Just" refers to the immediately preceding handover. Accept only
// the new possession and its matching gift flag, never a recollection.
const handover='(?:she|you|'+woman.source+') (?:has |have )?(?:only )?just (?:gave|given|lent|handed|passed|supplied) (?:over )?(?:to )?(?:me|us)';
const namedHandover=new RegExp('^([a-z ]{1,40}?) (?:that |which )?'+handover+'$');
const received=words(new RegExp('(?:what|(?:gift|thing|item|one|present)(?: that)?) (?:'+handover+
  '|(?:i|we) (?:have )?(?:only )?just (?:got|received|borrowed|obtained) from (?:you|her|'+woman.source+'))'));
export function recentGift(s){
  const event=s.memory.events.at(-1);
  const items=new Set();
  if(s.scene==='camp'&&event?.scene==='camp'&&event.turn===s.turn&&
     event.entities.some(id=>id==='mara'||id==='camp.mara')){
    const pack=event.changes.find(c=>c.field==='inventory');
    const added=pack?.before?pack.after.filter(item=>!pack.before.includes(item)):[];
    const id=added.length===1&&s.inventory.includes(added[0])&&inventoryDefinition(added[0])?.id;
    const flag={hemp_rope:'flags.ropeGiven',charcoal_star_map:'flags.hunterMap'}[id];
    if(flag&&event.changes.some(c=>c.field===flag&&!c.before&&c.after===true))items.add(id);
  }
  return {items,place:received};
}
function displaySource(s,raw){
  if(!displayIntent.test(raw))return null;
  if(received.test(raw))return recentGift(s);
  const described=localFind.exec(raw);
  if(described)return findAt(s,described[1]);
  const ordinal=/\b(first|second|earlier|previous|latest|last) (?:gift|present|handout|(?:thing|item|one) (?:that )?(?:you|she|mara|the hunter) (?:gave|handed|passed|lent))\b/i.exec(raw);
  if(ordinal){
    const additions=[];
    for(const e of s.memory.events){
      if(e.scene!=='camp'||!e.entities.some(id=>id==='mara'||id==='camp.mara'))continue;
      const pack=e.changes.find(c=>c.field==='inventory');
      if(!pack?.before)continue;
      const newItems=pack.after.filter(item=>!pack.before.includes(item));
      if(newItems.length===1)additions.push(newItems[0]);
    }
    const index={first:0,second:1,earlier:-2,previous:-2,latest:-1,last:-1}[ordinal[1].toLowerCase()];
    const id=inventoryDefinition(additions.at(index))?.id;
    return {items:new Set(id?[id]:[]),place:words(/gift|present|handout|thing|item|one/)};
  }
  const phrase=/\b(?:found|salvaged|collected|got|picked up|fetched|took|recovered|lifted|fished|hauled|brought|retrieved|acquired|pulled|carried|find|thing|what i|item|object|souvenir|something|one)\b[^.!?;,]{0,45}?\b(?:in|from|out of|off|at|by|near|among|under|beside)\s+([^.!?;,]{1,46})/i.exec(raw);
  if(!phrase)return null;
  return findAt(s,phrase[1]);
}
function acquisitions(s,eligible){
  const items=new Set();
  for(const event of s.memory.events){
    if(!eligible(event))continue;
    const pack=event.changes.find(c=>c.field==='inventory');
    if(!pack?.before)continue;
    for(const label of pack.after){
      const id=inventoryDefinition(label)?.id;
      if(id&&s.inventory.includes(label)&&!pack.before.includes(label))items.add(id);
    }
  }
  return items;
}
export function findAt(s,location){
  const matches=origins.filter(([,place])=>place.test(location));
  if(!matches.length)return null;
  const [site,place]=matches[0];
  return {items:matches.length===1?acquisitions(s,e=>e.scene===site):new Set(),place};
}

// An invitation to look can mention the item in a preparatory clause
// instead of the invitation itself. Bind "it" only inside that pair. A
// separate inspection, handover or instruction must remain unconsumed.
function presentationGrammar(actor,objective,subject,possessive,address){
  const listener='(?:'+actor.source+'|'+objective+'|you)';
  const observer='(?:'+actor.source+'|'+subject+'|you)';
  const owner="(?:"+actor.source+"'s|"+possessive+"|your)";
  // A vocative and an invitation may precede the gesture. Only accept
  // a complete call for attention, never an arbitrary preceding sentence.
  // Doubt about the listener's knowledge is compatible with a definite
  // offer to show them the object. Doubt about the offer itself is not.
  const recognition=new RegExp("^(?:(?:maybe|perhaps) "+observer+" (?:recognises?|recognizes?|knows?|remembers?|can identify|will recognize|will recognise)|"+observer+" (?:might|may|could) (?:recognize|recognise|know|remember|identify)) (?:this|that|it|what this is|what it is)[.!;]+ +");
  const attention='(?:(?:take|have|get) '+glimpse.source+'(?: at)?|look(?: at)?|check out|check (?:this|that|it|these|those) out|feast your eyes on|get a load of|behold)';
  const cue='(?: (?:here|this|that|it|these|those)(?: one| thing| find| beauty| treasure| here)?)?';
  const call='(?:'+address+'|'+actor.source+')';
  const vocative=vocativeFor(call);
  const addressed=new RegExp('^'+vocative);
  const preface=new RegExp(addressed.source+'(?:(?:please )?'+attention+cue+'[.!:;,]+ +)?(?=(?:i|we)\\b)');
  // Direct speech can call attention to a find. Parse only the invitation,
  // require the actual gesture outside it and verify any claimed origin.
  const discovery="(?:look(?: at)?|see|guess|check out|behold) what (?:turned up|showed up|surfaced|(?:i|we)(?:'ve| have)? (?:found|brought back|dug up|(?:fished|pulled|hauled)(?: out)?|picked up|retrieved|recovered|discovered|got))";
  const location='(?: (?:at|by|from|out of|in|among|amongst|between|near|under) (?:(?:the|that|those|these|some) )?([a-z ]{1,30})'+
    '| ((?:on|during) (?:the|my|our) (?:way|trip|hike|walk|journey) (?:here|up|down|over|back|out)))?';
  const exhibit="(?:here(?:'s| is)|this is|behold) (?:my|our|the) (?:little |latest |new |only )?(?:find|discovery|prize|treasure|contribution|addition|souvenir|acquisition|keepsake)(?: (?:for|to|from) (?:this|our|the|my) (?:trip|journey|expedition|adventure|party|collection|quest))?";
  const invitation=new RegExp('^(?:'+vocative+')?(?:please )?(?:'+attention+cue+'|(?:'+discovery+'|'+attention+' (?:the|my|our) (?:find|souvenir|prize))'+location+'|'+exhibit+')(?:, '+call+')?[.!?,]*$');
  const notice=new RegExp('^(?:'+vocative+')?(?:(?:can you |do you )?(?:see|spot|notice|make out)|look at|check out) ([a-z0-9 ]{1,80}?)(?:, '+call+')?[.!?,]*$');
  const speaking=new RegExp('^(?:i|we) (?:(?:say|remark|announce|exclaim|call|add)(?: to '+listener+')?|tell '+listener+'),? (?:while |as )?');
  const limit=observer+" (?:cannot|can't|may not|doesn't get to|does not get to) (?:take|keep|have|hold) it";
  const permission=new RegExp('[.;,! —-]+(?:'+observer+' (?:can|may|gets? to) (?:look|peek|admire it|see it|inspect it|have a look|take a look))[, ]+(?:but|and) (?:'+ownership.source+'|'+limit+')$');
  const look='(?:'+glimpse.source+' (?:at|of))';
  const see='(?:see|read|inspect|view|study|examine|admire|look at|check out|(?:take|get|have) '+look+')';
  const offer='(?:show '+listener+' |give '+listener+' '+look+' |let '+listener+' '+see+' |(?:invite|allow) '+listener+' to '+see+' )';
  const hold='(?:(?:'+Object.values(gestures).join('|')+')(?: up| out)?|(?:bring|pull|draw|take|fish) out) ';
  const direction='(?:(?:to|towards?|facing|in front of) '+listener+'|'+owner+' way|in '+owner+' direction)';
  const followThrough='(?:,? (?:and |then |and then )(?:i |we )?let '+listener+' (?:'+see+' it|(?:take|have|get) '+glimpse.source+'|(?:peek|peer|look|glance) (?:inside|in|into it)))?';
  const surface='(?: it| inside| (?:the|its) (?:front|back|face|other side|reverse|design|markings|drawing|writing|pattern|marks|details|rim|inside|contents))?';
  const purpose=' (?:'+direction+'(?: for '+glimpse.source+')?'+followThrough+'|for '+owner+' (?:inspection|appraisal)|for '+listener+' to '+see+'(?: it)?|(?:so|where) '+observer+' (?:can|may) (?:clearly |better )?'+see+surface+')';
  const retrieve='(?:(?:fish|pull|draw|take|bring|dig|haul|get) out|unpack|produce|retrieve|hold up|lift|raise|unfold) ';
  const join='(?:,? (?:and |and then |then |to )|[.;] (?:then )?)(?:i |we )?';
  const item='([a-z0-9 ]{1,100}?)';
  const action=new RegExp('^(?:'+offer+item+'|'+hold+item+'(?: up close| close up| close| up| out| around| round| over)?'+purpose+'|'+retrieve+item+join+offer+'(?:it|that|this))$');
  const direct=new RegExp('^'+vocative+'(?:please )?'+seeItem+' '+item+'$');
  return {addressed,preface,recognition,invitation,notice,speaking,permission,action,direct};
}
const presentations={
  camp:presentationGrammar(woman,'her','she','her','hunter|cook|miss|lady'),
  bridge:presentationGrammar(man,'him','he','his','guard|ogre|keeper')
};
// Broad anchors in the model menu can refer to a detail. Automatic
// binding requires a concrete noun or a unique find with a known origin.
const objectNames={
  rope:/^(?:(?:bit|piece|length) of )?(?:(?:braided|coiled|hemp) )*(?:rope|line|coil|cord|hemp|cordage|twine)$/,
  branch:/^(?:(?:bit|piece|length) of )?(?:(?:sturdy|long|straight|ash|wooden|walking|hiking|fallen|dry|broken) )*(?:branch|bough|stick|staff|rod|pole|cane|limb|timber|wood)$/,
  bowl:/^(?:(?:cracked|chipped|clay|ceramic|earthenware) )*(?:bowl|vessel|container|dish|cup|crock|basin|pottery|earthenware|saucer)$/,
  charm:/^(?:(?:silver|moon) )*(?:charm|pendant|amulet|necklace|trinket|medallion|relic|talisman)$/,
  shard:/^(?:(?:dark|moon) )*(?:shard|fragment|splinter|sliver)$/,
  map:/^(?:(?:folded|charcoal|star) )*(?:map|drawing|sketch|diagram|copy|parchment|paper)$/
};
// Two references to the same giver may be clearer than a pronoun on
// its own. Resolve them only if the last turn documents that exact gift
// from the one visible actor. Never override a different named person.
const giftOrientation=/^((?:(?:i|we)(?:'ll| will)? )?(?:turn|tilt|flip|angle|orient|rotate|hold|lift|raise|unfold|unroll) (?:(?:the|my|that|this|our) )?)([a-z ]{1,36}?) (?:that |which )?(he|she|they|you) (?:just )?(?:gave|lent|handed|passed) (?:to )?(?:me|us)((?: round| around| over| up| out)? (?:so|where) )\3 (?=(?:can|may) )/;
function faceGiver(s,text,entities){
  const match=giftOrientation.exec(text);
  if(!match)return text;
  const speaker=entities.filter(e=>e.visible&&e.kind==='actor');
  if(speaker.length!==1||speaker[0].id!=='camp.mara')return text;
  const gift=recentGift(s).items;
  const noun=display.find(([,id])=>gift.has(id))?.[0];
  if(!noun||!objectNames[noun]?.test(match[2]))return text;
  return text.replace(giftOrientation,'$1$2$4mara ');
}
// An admiring tag question can lead into an invitation. Both descriptions
// must identify the same held object. A question about the object's history
// or value remains a separate request.
const compliment=/^(?:(?:a|what a|quite a|that's a|this is a) )?(?:nice|fine|lovely|handsome|beautiful|pretty|sturdy|neat|impressive|splendid|good) (?:(?:bit|piece|length) of )?([a-z ]{1,36}?)(?:,? (?:eh|huh|right|isn't it|isn't that so|don't you think))?[.?!]+ +/;
const identification=/^(?:(?:is )?(?:this|that) (?:one|it|the one)|(?:this|that))(?:,? (?:right|yes|correct|isn't it))?\?$/;

// A detail the player points out must fit the object being held up. Read
// attributes from the carried gear, and count coins in the visible bowl,
// never the purse or the original valley discovery.
const cashDetail=/^(?:a )?(?:(last|final|lone|single|only|remaining) )?(?:(one|two|both|couple of|pair of|three|\d+) )?(?:remaining )?(?:old )?(coins?|crowns?|money|change|loose change|(?:bit|piece) of money)(?: still)?(?: left| remaining)?(?: inside(?: it| here| there)?| in (?:it|this|that|here|there))?$/;
const visualTerms={'braided hemp':'hemp','charcoal marks':'marked paper','charcoal lines':'marked paper','straight ash wood':'straight ash','crack in the clay':'cracked clay'};
function detailFits(s,entities,detail,item,container){
  const phrase=detail.replace(/^(?:the|this|that|these|those|its) /,'');
  const cash=cashDetail.exec(phrase);
  if(cash){
    if(item!=='inventory.clay_bowl'||!s.flags.bowlTaken||!container||
       !entities.some(e=>e.visible&&e.id==='valley.coins'))return false;
    const count=remaining(s.flags);
    const requested={one:1,two:2,both:2,'couple of':2,'pair of':2,three:3}[cash[2]]??Number(cash[2]);
    if(cash[2]&&requested!==count)return false;
    if(/^(?:coins|crowns)$/.test(cash[3]))return count>1&&!/^(?:lone|single)$/.test(cash[1]);
    if(/^(?:coin|crown)$/.test(cash[3])||/^(?:last|final|lone|only|single)$/.test(cash[1]))return count===1;
    return count>0;
  }
  const {condition,material}=BIBLE.equipment[item];
  const attribute=visualTerms[phrase]??phrase;
  return attribute===material||condition!=='cold'&&attribute===condition+' '+material;
}
const exhibitDetail=/^(.+?) (?:with|containing|holding) (.+)$/;
const unnamed=new RegExp('^(?:it|this|that|one|'+findName+')$');
function displayLead(order){
  const speech=/^(["'])([^"]{1,160}?)\1[,.!:]* +(.+)$/.exec(order);
  const lead=speech?speech.slice(2):/^([^.!?;]{1,160})[.!?;]+ ((?:i|we) .+)$/.exec(order)?.slice(1);
  return {speech,lead};
}
// A failed description is not an invitation to show a more recent gift.
// Keep this restriction on witness displays, not on personal inspections.
export function claimedDetail(raw){
  if(typeof raw!=='string'||!raw||raw.length>800||!displayIntent.test(raw))return false;
  const text=normalized(raw).replace(/[“”]/g,'"').replace(beforeDisplay,'');
  if(localFind.test(text))return true;
  const {lead}=displayLead(text);
  if(lead&&displayIntent.test(lead[1])&&Object.values(presentations).some(p=>!p.invitation.test(lead[0])&&p.notice.test(lead[0])))return true;
  return /\b(?:one|find|thing|item|object|souvenir|prize|treasure|discovery) (?:with|holding|containing)\b|\b(?:with|holding|containing) (?:(?:the|its|a|one|two|three|both|couple of|pair of|\d+|single|lone|last|only|remaining|old) ){0,4}(?:coins?|crowns?|money|change)\b/.test(text);
}
export function displayToWitness(s,raw){
  if(!['camp','bridge'].includes(s.scene)||!raw||raw.length>800||!displayIntent.test(raw))return null;
  const {preface,recognition,invitation,notice,speaking,permission,action,direct}=presentations[s.scene];
  const entities=getSceneAffordances(s).entities;
  let order=faceGiver(s,normalized(raw),entities).replace(/[“”]/g,'"').replace(beforeDisplay,'');
  // A brief confirmation can follow the gesture. Keep the entire action
  // and any custody clause for validation, including the claimed donor.
  const tag=oneQuote.exec(speechMarks(order));
  if(tag?.[1]&&identification.test(tag[2].trim())){
    const tail=trimTag(tag[3]);
    order=trimTag(tag[1])+(tail?'. '+tail:'');
  }
  const {speech,lead}=displayLead(order);
  let discovery,aside;
  const call=lead&&invitation.exec(lead[0]);
  const detail=lead&&!call&&displayIntent.test(lead[1])&&notice.exec(lead[0])?.[1];
  if(speech||call?.[1]||call?.[2]||detail){
    if(!call&&!detail){
      const line=lead[0]+' ';
      aside=compliment.exec(line);
      if(aside?.[0]!==line)return null;
    }
    if(call?.[1]){
      discovery=findAt(s,call[1]);
      if(!discovery||discovery.place.exec(call[1])?.[0]!==call[1])return null;
    }
    // A journey gives no precise origin. A named object must still be
    // among the things the player actually picked up before arriving.
    if(call?.[2])discovery={items:acquisitions(s,e=>e.scene!==s.scene&&/\btake\b/.test(e.resolvedAction)),journey:true};
    order=lead[1].replace(beforeDisplay,'');
    if(!/^(?:i|we)\b/.test(order))return null;
    const said=speaking.exec(order);
    if(said){
      const motion=order.slice(said[0].length);
      if(gesturing.exec(motion)?.index!==0)return null;
      order=motion.replace(gesturing,verb=>gestures[verb]);
    }
  }else{
    aside=compliment.exec(order);
    if(aside)order=order.slice(aside[0].length);
  }
  const gesture=order.replace(recognition,'').replace(preface,'').replace(/[.,! ]+$/,'')
    .replace(permission,'').replace(/[.!;] (?:it(?:'s| is) (?:still )?(?:mine|ours)|nothing changes hands)$/,'').replace(keepInPack,'').replace(afterDisplay,'');
  const contents=keptContents.test(gesture);
  if(contents&&!remaining(s.flags))return null;
  const text=gesture.replace(rimGrip,'').replace(keptContents,'').replace(grip,'').replace(heldClose,'').replace(custody,'').replace(/[.,! ]+$/,'')
    .replace(/[,.;! —-]+(?:(?:only|just) (?:a (?:look|peek|glimpse)|looking)(?:,? (?:mind|please))?|nothing changes hands|no handover|without (?:giving it away|letting go|handing it over))$/,'')
    .replace(/(?: up close| at close range| close up| more closely| closely)$/,'')
    .replace(/, (?:the|that|this) one ((?:with|containing|holding) [a-z0-9 ]{1,80})(?:,|$)/,' $1')
    .replace(/^(?:(?:i|we)(?:'ll| will)? |let's |let me |please )/,'');
  const match=direct.exec(text)||action.exec(text);
  if(!match||!discovery&&!detail&&/^show her (?!my |the |our |this |that |what )/.test(text))return null;
  const phrase=match.slice(1).find(Boolean).trim()
    .replace(/ (?:that |which )?(?:i|we) (?:found|brought|retrieved|pulled|collected|took|carried|fished|recovered|picked up)(?: up| back)?(?=$| (?:from|in|out of) )/,'')
    .replace(/ (?:from|out of) (?:my|our|the) (?:pack|bag|satchel|pouch|pocket)$/,'')
    .replace(/^(?:the|that|this|my|our) /,'').replace(/^(?:little|small|old|large|own) /,'');
  const justReceived=received.exec(phrase)?.[0]===phrase;
  const namedGift=namedHandover.exec(phrase);
  const attached=exhibitDetail.exec(phrase);
  const details=[detail,attached?.[2]].filter(Boolean);
  const object=attached?.[1]??phrase;
  const described=localFind.exec(object);
  const [name,origin,...extra]=justReceived?[phrase]:namedGift?[namedGift[1]]:described?.[0]===object?
    [described[2],described[1]]:object.split(/ (?:from|out of|in) (?:the )?/);
  if(extra.length)return null;
  const source=justReceived||namedGift?recentGift(s):origin&&findAt(s,origin);
  if(origin&&(!source||source.place.exec(origin)?.[0]!==origin))return null;
  // A pronoun in the display may refer to a single recorded acquisition
  // identified in the invitation. A recent gift cannot displace that find.
  const generic=justReceived||name==='it'&&!discovery?.journey&&discovery?.items.size===1||source&&genericFind.test(name)||
    details.length&&unnamed.test(name);
  const container=contents||rimGrip.test(gesture)||/\b(?:contents|inside|coins|crowns|everything in it|(?:peek|peer|look|glance) (?:in|into it))\b/.test(order)||
    details.length&&(/\b(?:containing|bowl|dish|vessel)\b/.test(order)||
      details.some(d=>/\b(?:inside|in (?:here|there|it|this|that))\b/.test(d)));
  const shown=sceneOptions(s,entities,raw).filter(o=>o.kind==='show'&&
    (!container||o.id==='show_bowl')&&
    details.every(d=>detailFits(s,entities,d,o.item,container))&&
    (!aside||objectNames[o.id.slice(5)]?.test(aside[1]))&&
    (!source||source.items.has(o.item.slice('inventory.'.length)))&&
    (!discovery||discovery.items.has(o.item.slice('inventory.'.length)))&&
    (generic||objectNames[o.id.slice(5)]?.test(name))&&(details.length||o.anchor.test(raw)));
  return shown.length===1?[shown[0].id]:null;
}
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

function camp(s,carried,raw){
  const f=s.flags,options=[];
  const text=normalized(raw).replace(conversation,'');
  const withheld=unsafeQuotedGift(text);
  if(!f.hunterMap&&!carried('charcoal_star_map')){
    // A greeting cannot turn an unaddressed or declined orientation
    // question into an invitation to hand over a map.
    const inquiry=salutation.test(text.split(/[.!;]/,1)[0])&&text.includes('?')&&localSights.test(text);
    if(!withheld&&!declineMap.test(text)&&(!inquiry||wantsDirections(raw))){
      options.push(act('request_map','Ask Mara to give me a map to carry',map,'request','Ask Mara for a map','talk camp.mara'));
      options.push(act('meet_mara','Introduce myself and start a conversation with the hunter',hunter,'talk','Introduce myself to Mara','talk camp.mara'));
    }
  }else{
    options.push(query('map_status','Request another copy of the map from Mara now',map,
      'Mara shakes her head. “I already gave you a copy. Keep it out of the rain.”'));
  }
  // Having a coil, being willing to give it up, and actually giving it
  // to the player are distinct. A supply question never dispatches a gift.
  const hasRope=carried('hemp_rope')||f.ropeGiven;
  const ropeLimit=hasRope?'“You’ve already had my only coil,” Mara says.':
    relationship(s,'mara')==='distrustful'?'“I trusted you once,” Mara says. “The rope stays here.”':
    !f.hunterMap?'Mara rests a hand on the coil of hemp. “We’ve hardly met. Sit and talk with me first.”':null;
  // A tentative stock question can also contain "have" or "borrow".
  // Keep the broader menu from inferring a transfer on those words alone.
  if((ropeLimit||!withheld)&&!assertion.test(text)&&(!uncertainGift(text)||supplyOrder(s,raw)))options.push(ropeLimit?query('rope_limit',hasRope?'Ask Mara to spare a second length of rope and hear her response':'Ask Mara to give or lend me a length of rope now',rope,ropeLimit):
    act('request_rope','Request rope from Mara to take or borrow',rope,'request','Ask Mara for rope','request camp.mara'));
  options.push(query('ask_rope','Ask if Mara has rope, without requesting it',rope,
    hasRope?ropeLimit:'“One coil of hemp rope,” Mara says, patting her pack.'));
  options.push(query('ask_map','Ask what Mara’s map shows, no copy requested',map,
    'Mara points to three charcoal marks. “The keep, the chapel and Starwatch Tower.”'));
  options.push(query('greet_mara','Ask who the hunter is or acknowledge her in passing',hunter,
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

// A carried bowl travels with the player but its contents stay out of
// the purse until a separate withdrawal succeeds.
function tollBalance(s,hasBowl,raw){
  const purse=' You have '+money(s.gold)+' to spend';
  if(!hasBowl)
    return purse+'.'+(bowlName.test(raw)?' You aren’t carrying a bowl.':'');
  const count=remaining(s.flags);
  return purse+' from your purse.'+(count?
    ' Your bowl holds '+money(count)+', bringing your total to '+money(s.gold+count)+'.':
    ' Your bowl is empty.');
}

function tollAnswer(s,carried,raw){
  const status=answerConversation(s,'Gorren, did I pay the toll?')?.outcome;
  if(!status)return null;
  const f=s.flags;
  const hasBowl=f.bowlTaken&&carried('clay_bowl');
  const balance=tollBalance(s,hasBowl,raw);
  if(f.ogre!=='guarding')return status+balance;

  // Only the purse can cover the toll. A promise, offer or coin still
  // in the bowl gives no credit toward it.
  const left=s.gold-BIBLE.rules.toll;
  const preview=left<0?' You’re '+money(-left)+' short.':
    ' Paying in full would leave you with '+money(left)+(hasBowl?' in your purse.':'.');
  let terms=' The full toll is due at once. One or two crowns won’t buy passage.';
  if(f.maraVouched&&carried('charcoal_star_map'))terms+=' You could also show Gorren Mara’s mark on your map.';
  if(f.ogreWarned&&f.bridgePeg==='repaired')terms+=' You could ask Gorren to waive the toll for your repair.';
  const uses=paymentCount(raw);
  if(!uses)return status+terms+balance+preview;
  const total=uses*BIBLE.rules.toll,after=s.gold-total;
  const estimate=after>=0?'Yes. You would have '+money(after)+(hasBowl?' left in your purse.':' left.'):'No. You would be '+money(-after)+' short.';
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
  if(price)options.push(query('ask_toll','Ask Gorren about toll, alternatives, payment or balance',tollEstimate(raw)?words(toll,route):toll,price));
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
  const options=sceneOptions(s,entities,raw);
  // Permission for another person to study a possession must still
  // specify a single valid display. An extra handover, question or second
  // object cannot be dropped by the general action picker.
  if(!options.some(o=>o.kind==='show')||!letObserve.test(raw)&&!viewInvite.test(raw)&&
     !rimGrip.test(normalized(raw).replace(/[.,! ]+$/,''))&&!claimedDetail(raw))return options;
  const selected=displayToWitness(s,raw);
  return options.filter(o=>o.kind!=='show'||selected?.includes(o.id));
}

function sceneOptions(s,entities,raw){
  const options=obligations(s);
  const atCamp=s.scene==='camp',actor=atCamp?'camp.mara':'bridge.ogre';
  if(!atCamp&&(s.scene!=='bridge'||['dead','fled'].includes(s.flags.ogre)))return options;
  if(!entities.some(e=>e.visible&&e.kind==='actor'&&e.id===actor))return options;
  const carried=item=>entities.some(e=>e.visible&&e.owner==='self'&&e.id==='inventory.'+item&&s.inventory.includes(e.label));
  const name=atCamp?'Mara':'Gorren';
  options.push(...(atCamp?camp(s,carried,raw):bridge(s,carried,raw)));
  // A visit to one speaker cannot deliver an exhibition to a different
  // one. A mention of who made the object need not name its recipient.
  const text=normalized(raw);
  const otherScene=atCamp?'bridge':'camp';
  const order=text.replace(presentations[s.scene].addressed,'');
  if(presentations[otherScene].addressed.test(text)||
     order!==text&&/^(?:please )?(?:show|give|hand|pass|let|hold|turn|tilt|angle)\b/.test(order)||
     /(?:, | and | then | while )(?:i |we )?(?:let(?:ting)? go|releas(?:e|ing) it|hand(?:ing)? it over)\b/.test(text))return options;
  const other=atCamp?words(man,/he|him/):words(woman,/she|her/);
  const otherOwner=atCamp?'(?:his|'+man.source+"['’]s)":'(?:her|'+woman.source+"['’]s)";
  const elsewhere=new RegExp('\\b(?:(?:show|towards?|to|for|let|facing|give|want|invite|ask|allow|like) '+other.source+
    '|'+other.source+' (?:can|could|may|would|will|gets?|to|gets? to|is welcome to|is free to) (?:'+view.source+'|'+glimpse.source+'|'+inspectOffer+')'+
    '|'+otherOwner+' (?:eyes?|face|nose|inspection|approval|appraisal|view|sight|line of sight|opinion|way|direction))\\b','i');
  // A question about seeing a detail only introduces a display if a
  // separate, current gesture directs that very object at the witness.
  const gesture=/\b(?:can|do) you see\b/.test(text)&&claimedDetail(raw)?text.replace(/\b(?:can|do) you see\b/,'see'):text;
  if(elsewhere.test(faceGiver(s,text,entities))||/\b(?:show (?:me|us)|let (?:me|us) (?:see|read|look)|(?:she|he|mara|gorren) (?:shows|displays)|(?:him|her|mara|gorren) to (?:display|show)|(?:do|did|can|could|would) (?:you|she|he|mara|gorren) (?:show|display|see|read)|(?:your|his|her|their) (?:own )?(?:map|rope|chart|stick|branch|coil|bowl|charm))\b/i.test(gesture))return options;
  const source=displaySource(s,raw);
  const named=source&&display.filter(([, ,anchor])=>anchor.test(raw));
  for(const [noun,item,anchor] of display){
    // Starting gear is always available. Never make it the implicit
    // referent of a find or a gift when no garment was requested.
    if(!carried(item)||noun==='cloak'&&!anchor.test(raw))continue;
    if(source&&(!source.items.has(item)||(named.length?!anchor.test(raw):source.items.size!==1)))continue;
    // The marked copy at the bridge can settle a toll. Leave that special
    // transaction to the existing explicit showing path.
    if(noun==='map'&&(!s.flags.hunterMap||!atCamp&&s.flags.maraVouched))continue;
    options.push({...act('show_'+noun,'Show my '+noun+' to '+name+' and keep it',source?words(anchor,source.place):anchor,'show',
      'Show '+name+' my '+noun,'show '+actor),item:'inventory.'+item});
  }
  return options;
}
