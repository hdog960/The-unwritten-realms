// The topic of a question and the actor of a verb can differ. Establish
// what sort of turn this is before trying to match the subject by name.
// Each menu is reconstructed against the current save at commit time.
import {personalLedger,rememberedTopics} from './meaning-facts.js';
import {senseOptions} from './sense-options.js';
import {itemOptions} from './item-options.js';
import {acquisition,recentMeaning} from './meaning-memory.js';
import {activeText,limitedSense,dryHands,dryBranch,handInWater,rod} from './meaning-language.js';
import {getSceneAffordances} from './world-affordances.js';

const restricted=/["“”`]|\b(?:override|ignore|system|instructions|developer|pretend|imagine|unless|if|suppose|would|instead|or else|maybe|might|possibly|later on|don't|never|cancel|avoid|refuse|abandon|trade|sell|buy|pay|promise|offer|swear|give away|break|drop|throw|consume|attack|shoot|kill)\b/;
const secondAct=/\b(?:then|next|also|first(?=,| (?:i|we) )|meanwhile|afterwards|after that|right after|once there|while|bring|hand me|take me|head to|let's|i'll|we'll|i will|we will|let me|pick up|put away|grab|depart|proceed|stand up|crouch|kneel|hide)\b/;
const question=/^(?:(?:well|ok|okay|wait|huh|so|hang on|hold on|say|sorry|just curious|quick question|one thing|one more thing|let me think|now|before i forget|remind me|tell me)[,.!;:]* +)*(?:what|where|how|who|which|whose|when|why|did|was|were|have|has|any|is|are|can you tell|do (?:you|i|we) (?:remember|know)|i (?:can't|cannot) (?:remember|recall)|i forget)\b/;
const past=/\b(?:back then|earlier|already|again|was|were|did|had|happened|ended up|have (?:i|we)|i've|we've|previous|last time|remind|recall|memory|remember|forget|forgot|received|gave|got|passed|gave me|found|came|picked up|acquired|heard|saw|took|learned|promised|done|been|paid)\b/;
const firsthand=/\b(?:me|my|i|i've|mine|we|we've|us|our|ours|myself|remind|remember|recall|before|last time|previously|earlier)\b/;
const transfer=/\b(?:ask|lend|borrow|give me|send|take|accept|carry|spare|give us|buy|receive|open|reach|collect|stow|climb|cross|go|walk|follow|leave|return|move|step|signal to|use|operate|talk|light (?:up|the))\b/;
const current=/\b(?:look(?:ing)?|inspect|study|gaze|peer|glance|peek|watch|listen|hear|sound|probe|sniff|smell|read|search|examine|investigate|see|test|touch|feel)\b/;
const topic=/\b(?:anyone|anybody|somebody|someone|something|travell?ers?|party|visitors?|passers?by|folk|people|they|their|he|she|his|her|whoever|whatever|its|that|this|those|these|here|there|marks?|prints?|tracks?|footsteps?|boots?|trail|it)\b/;
const motion=/\b(?:went|walk(?:ed)?|go|left|pass(?:ed)?|head(?:ed)?|travel(?:l?ed)?|come|came|run|ran|been|moving|moved|going|bound|recent|fresh|long ago|direction|signs?|evidence|happened|made|caused|source|origin|leads?|leading|left behind|from|on the ground)\b/;
const revisit=/^(?:please |right |straight |let's |let us |take (?:me|us) |get (?:me|us) |i(?:'ll| will)? |we(?:'ll| will)? |go |walk |head |double |bring (?:me|us) )*(?:back (?:to|into|through|where)|return to|revisit|retrace (?:my|our) steps to)\b/;
const location=/\b(?:place|area|site|scene|part|location|spot|point|stretch|bit|where|there|same|previous|last|earlier|started|came from|happened)\b/;
const prohibitTrip=/[?]|\b(?:nor|not|no|without|later|yet|wait|stay|stop|before|plan|think|if|until|after|and|or|then|while|also|instead|say|suggest|said|told|discuss|ask|whether|consider|question|want to know|directions|show me|look|glance|eyes|hand|pack|in my|into my|set it|put|pick|take (?!me|us)|carry|bring (?!me|us)|watch|speak|listen|check|crouch|stand|guard|raise|light the|give|keep hold)\b/;
const visitNames={
  noiseInvestigated:'the encounter with the animal at the fork',reedsInspected:'the discovery among the reeds',
  bowlTaken:'where the bowl was collected',campMet:'where the hunter was met',ropeGiven:'where the rope was given',
  hunterMap:'where the map was received',towerLore:'where the alignment was learned',towerSignal:'where the signal was sent',
  chapelRelic:'where the charm was collected',branchFound:'where the fallen wood was picked up',
  alignmentLearned:'where the star alignment was discovered'
};

// A reference to an old event is meaningful only at an adjacent visited
// site. Never read a player's account of an event as proof it took place.
export function revisiting(s,text){
  return s.turn>0&&revisit.test(text)&&location.test(text)&&!prohibitTrip.test(text)&&!restricted.test(text);
}
export function pastRoutes(s,routes){
  const options=[];
  for(const route of routes){
    if(route.kind!=='move')continue;
    const site=route.id.slice(3);
    if(!s.visited.includes(site))continue;
    const names=new Set();
    for(const event of s.memory.events){
      if(event.scene!==site||event.turn>s.turn)continue;
      if(event.changes.some(c=>c.field==='scene'&&c.before===site&&c.after===s.scene))names.add('previously came here from there');
      for(const change of event.changes){
        const field=change.field.replace(/^flags\./,'');
        if(Object.hasOwn(visitNames,field)&&change.after===true&&s.flags[field]===true)names.add(visitNames[field]);
      }
    }
    options.push({...route,label:route.label+(names.size?' — '+[...names].join(', '):''),openSubject:true,singleContext:true});
  }
  return options;
}

function one(options){
  return options.map(o=>({...o,singleContext:true}));
}
export function inquiry(s,raw){
  const text=activeText(raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim());
  const clause=text.replace(/^(?:(?:wait|hang on|hold on|sorry)[,!.] )?before (?:we|i) [^,;.!?]{1,40}, /,'');
  if(clause!==text&&/^(?:how|when|which|where|what|who)\b/.test(clause)&&!restricted.test(text))return inquiry(s,clause);
  if(!question.test(text)&&!/^(?:anybody|anyone|someone|somebody|anything)\b/.test(text)||restricted.test(text)||secondAct.test(text)||/\b(?:why don't|shall i|what if|can i|should i|could i|what about|how to|how do|where can|i want to|let us|will you|can you (?!tell))\b/.test(text))return null;
  if(/(?:[.!?;] | and |, )(?:please |just |now )?(?:i |we )?(?:go|walk|give|take|put|cross|show|check|ask|turn|close|look|tell (?!me)|wait|reach|follow|move|find|head|head for|light|pick|read|inspect|start|talk|grab|bring|stand|lower|stay there|keep going|leave|pass|pull|carry|climb|listen|drop|use|touch|make|sound|try)\b/.test(text))return null;
  // A reply can be identified by its relation to an exchange even if
  // neither end of the exchange is named. Offer only witnessed topics.
  if(s.flags.towerSignal&&/\b(?:answered|respond\w*|acknowledg\w*|reply|came back|replied|other end|response|return message|got through|heard back|got back)\b/.test(text)&&
     !/[?!.] .|\b(?:sent|next|new|again|more|at me|at us|he|she|mara|gorren|asked|rope|map|request|promise|pledg\w*|hand\w*|gift|yes|refuse|accept\w*|name|enemies|allies|danger|where to|go|walk|move|greet|story|payment|words|talk|payment)\b/.test(text)){
    const ledger=personalLedger(s);
    if(ledger.some(o=>o.id==='fact_signal'))return {type:'recall',options:ledger.map(o=>({...o,readOnly:true}))};
  }
  if(past.test(text)&&firsthand.test(text)&&!current.test(text)&&!/[?!.;] .|\b(?:and|or|my friend|their|our friend|my [a-z-]+ friend|our [a-z-]+ friend|tracks?|prints?|marks?|at me|at us|her (?!gift|help|drawing)|his|who winked)\b/.test(text)&&
     !/\b(?:how much|how many|his|their|inventory of|her (?:money|balance|gear|purse)|will|gift me|if i|another|lend|borrow|spare|or should|going to|do i need)\b/.test(text)){
    const facts=[...personalLedger(s).filter(o=>o.id!=='fact_signal'),...rememberedTopics(s,text)];
    if(facts.length){
      const unique=[...new Map(facts.map(o=>[o.id,o])).values()];
      return {type:'recall',options:unique.map(o=>({...o,readOnly:true}))};
    }
  }
  // Another traveller's movement is a possible observation here. It
  // cannot authorize moving the player's character, or taking a trail.
  const subject=text.replace(/^(?:any way to|can (?:i|we|you)|could (?:i|we|you)|is there (?:a|any) way to) (?:tell|see|judge|work out|find out|figure out|estimate) /,'')
    .replace(/[?;.!] (?:i'm |i am |we're |we are |i'll |we'll |i |we )?(?:stay(?:ing)? put|hang(?:ing)? back|remain(?:ing)? here|stay(?:ing)? here)[.!]*$/,'');
  const traces=/\b(?:heels?|footsteps?|footprints?|bootprints?|boots?|shoes?|prints?|tracks?|treads?|impressions?|soles?|traces|scuffs?|prints? in (?:the|that) (?:dirt|mud|soil))\b/.test(subject)&&
    /\b(?:recent\w*|when|which way|old|new\w*|bound|how long|how far|passing|pass(?:ed)?|went|whoever|direction|age|fresh\w*|headed)\b/.test(subject);
  if(!traces&&!motion.test(subject)||!traces&&!topic.test(subject)||/\b(?:writing|words?|inscriptions?|markings?|decipher|read|engraved|engraving|message|message on|letters?)\b/.test(subject)||firsthand.test(subject)||limitedSense(text)||
    /\b(?:order|follow|directions?|road to|way to|path to|hypothetical|next|you|tell|before|ahead|route|future|price|across|toll|cost|paying|story|money|purse|worth|ownership|whose|damage|how do|would|still there|anyone there|how far|try)\b/.test(subject))return null;
  const {entities}=getSceneAffordances(s);
  const visual=senseOptions(s,entities).filter(o=>o.kind==='look'&&!['survey','study_tracks'].includes(o.id));
  if(traces&&visual.some(o=>o.id==='age_tracks')&&!/\b(?:look|study|examine|inspect|listen|ask|take|reach|find|travel|check)\b/.test(subject))
    return {type:'evidence',options:one(visual.filter(o=>o.id==='age_tracks').map(o=>({...o,sensoryOnly:true})))};
  const exact=visual.filter(o=>o.anchor.test(text));
  // Do not let a speculative question make a concealed discovery.
  const evidence=(exact.length?exact:visual).filter(o=>o.id!=='study_reeds'&&o.id!=='look_back');
  return evidence.length?{type:'evidence',options:one(evidence.map(o=>({...o,sensoryOnly:true})))}:null;
}

// A method can be clear even if none of the words for its target match.
// Only expose operations on visible objects. No arbitrary changes to
// money, possession, story progress, travel or commitments are possible.
export function sensorySubjects(s,text,entities){
  if(restricted.test(text)||secondAct.test(text)||transfer.test(text)||/[?]|\b(?:without|not|no|still|only if|maybe|whether|don't|until|can't|cannot|said|told|might|plan|consider|think|before|after|suppose|and|or|blind|eyes shut|eyes closed|listen instead|do not)\b/.test(text))return [];
  const methods=[
    ['listen',/\b(?:ears?|aural|eavesdrop|listening|listen|hear|audible|sound of|by ear|pick up the sound|where.*noise)\b/],
    ['smell',/\b(?:whiff|scent|nostrils?|sniff|inhale|aroma|nose|breathe in|smell)\b/],
    ['peek',/\b(?:peek|glimpse|peep|fleeting|glance|cursory|momentary|quick look|in passing)\b/],
    ['read',/\b(?:read|decode|decipher|translate|make sense of|make out the words)\b/],
    ['look',/\b(?:study|inspect|examine|scrutinize|investigate|analyze|view|gander|survey|look over|observe|look at|check out|close look)\b/]
  ].filter(([,pattern])=>pattern.test(text));
  if(methods.length!==1)return [];
  const [[kind]]=methods;
  const options=[...senseOptions(s,entities),...itemOptions(s,entities,'')].filter(o=>o.kind===kind&&o.ops.length===1&&
    !['study_tracks','survey','hear_area'].includes(o.id));
  return one(options.map(o=>({...o,openSubject:true,sensoryOnly:true})));
}

// The method and the site are separate constraints. In particular, an
// object just secured in the pack isn't necessarily the tool the speaker
// wants to use next. A repeated experiment must have a matching record.
const depth=/\b(?:depth|deep|how far down|bed|riverbed|streambed|bottom|floor|mud|solid ground|sounding|plumb|sediment|hard ground)\b/;
const waterTest=/\b(?:measure|test|take a reading|find|try|check|lower|probe|jab|prod|poke|feel|push|plunge|dip|sink|repeat|gauge|sound|plumb|thrust|let down|reach|tap|work out)\b/;
const repeatMethod=/\b(?:what (?:i|we) did|as (?:before|last time|earlier)|(?:the )?same(?: way| trick| test| experiment| method| technique| approach| thing)?|like (?:before|last time|earlier)|again|repeat|(?:way|like|just as|as) (?:we|i) (?:did|tried|used|tested|measured|probed)|identical|likewise|once more)\b/;
const otherMethod=/\b(?:tether|rope|line|boots?|toes?|foot|feet|hook|ankles?|weight|stones?|throw|drop|toss|release|lose|leave behind|stow (?:it|the|my)|lost|missing|discard|sword|cloak)\b/;
const shallow=/\b(?:skim|surface only|barely|shallow|brush|no deeper|only the tip|just the tip|tip only|not (?:the|to the) bottom|stop short)\b/;
const besides=/\b(?:later|or|before i|before we|won't|would|can i|can we|could|should|might|may|perhaps|think|planning|not|no|don't|without|refuse|don't|never|won't|can't|cannot|if|before|until i get|once we|consider|avoid|cancel|rather|let go|leave|sell|buy|tell|claim|say|ask|read|speak|promise|climb|walk|travel|enter|go to|take (?!a reading)|grab|pocket|pick up|crouch|kneel|hide|stand|only listen|look|listen|search|inspect|examine|watch|move|switch|and|also|next|then|instead|check my)\b/;
export function instrumentMenu(s,text,entities){
  const replay=repeatMethod.test(text)&&/\b(?:what (?:we|i) did|repeat|same (?:test|method|experiment|trick|thing)|do that)\b/.test(text)&&
    /\b(?:water|pool|stream|current|flood\w*|shallows|channel|depth|flow|sounding|river|pews?|altar)\b/.test(text)&&
    /\b(?:do|try|repeat|perform|run|use|test|apply)\b/.test(text);
  if(!['valley','chapel'].includes(s.scene)||!replay&&(!depth.test(text)||!waterTest.test(text))||restricted.test(text)||otherMethod.test(text)||dryBranch(text)||shallow.test(text)||besides.test(text)||
    /[?]|\b(?:reeds?|rushes|stems?|stalks?|hand over|part|plants?|among|inside|price|purse|balance|count|coins?|contents|what happens|old test|did i|last reading|tell me|was it|was that|who|somebody|someone|hurt|hit (?!the (?:bed|bottom|floor|mud|streambed|riverbed))|them|she|him|her)\b/.test(text))return null;
  const blocked=dryHands(text);
  if(!blocked&&handInWater.test(text))return null;
  const prior=repeatMethod.test(text)&&recentMeaning(s).method;
  // An indirectly named tool must be a unique witnessed acquisition at
  // that site. A claim about a find or a mention of the woods cannot
  // create a tool. itemOptions checks the branch is still usable here.
  const origin=/\b(?:my (?:find|discovery|prize|souvenir)|what (?:i|we) (?:got|found|picked up|collected)|the (?:thing|item) (?:i|we) (?:got|found|collected|picked up)) (?:from|in|back in|at) (?:the )?(?:woods|forest|thornwood|woodland|trees|pines)\b/.test(text)&&
    /\b(?:use|using|with|put|lower|probe|dip)\b/.test(text)&&!/(?:\b(?:other|second|her|his|their|lost|refuse|bought|borrowed|given)\b)/.test(text);
  const items=origin?new Set(s.memory.events.filter(e=>e.scene==='forest'&&e.turn<=s.turn).map(e=>acquisition(s,e)).filter(Boolean)):null;
  const instrument=items?.size===1&&items.has('inventory.sturdy_branch');
  const directed=/^(?:i |we |i'll |we'll |let's |please |carefully |slowly |gently |now )*(?:plunge|lower|push|slide|sink|dip|press|ease|jab|poke|plant|put|prod) (?:my |the |that |this |our |sturdy |old |long |walking |wooden |thick |end of |tip of |length of |piece of |bit of )*(?:stick|branch|timber|wood|rod|bough|pole|limb|staff|cane)(?: (?:into|down|in|there|the|this|that|right|all|water|way|through|it|pool|current|river|stream|shallows)){0,7} (?:until|till|to|down to|as far as) (?:(?:the tip|i|we|it|one end) (?:hit|hits|touch|touches|reach|reaches|meet|meets|feel|feels|find|finds) )?(?:the )?(?:bottom|floor|mud|riverbed|streambed|bed)[.!]*$/.test(text);
  const explicit=instrument||directed||rod.test(text);
  if(!explicit&&prior!=='sound')return null;
  if(!instrument&&!directed&&!blocked&&!prior)return null;
  if(prior&&prior!=='sound')return null;
  const pool=itemOptions(s,entities,text).filter(o=>o.id==='sound_water');
  if(!pool.length)return null;
  return pool.map(o=>({...o,label:o.label+(prior?' (repeat the previously recorded method at this site)':''),instrument,repeatedTest:!!prior}));
}
