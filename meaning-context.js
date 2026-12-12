// The topic of a question and the actor of a verb can differ. Establish
// what sort of turn this is before trying to match the subject by name.
// Each menu is reconstructed against the current save at commit time.
import {personalLedger,rememberedTopics} from './meaning-facts.js';
import {senseOptions} from './sense-options.js';
import {itemOptions} from './item-options.js';
import {activeText,limitedSense} from './meaning-language.js';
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
  if(!question.test(text)||restricted.test(text)||secondAct.test(text)||/\b(?:why don't|shall i|what if|can i|should i|could i|what about|how to|how do|where can|i want to|let us|will you|can you (?!tell))\b/.test(text))return null;
  if(/(?:[.!?;] | and |, )(?:please |just |now )?(?:i |we )?(?:go|walk|give|take|put|cross|show|check|ask|turn|close|look|tell (?!me)|wait|reach|follow|move|find|head|head for|light|pick|read|inspect|start|talk|grab|bring|stand|lower|stay there|keep going|leave|pass|pull|carry|climb|listen|drop|use|touch|make|sound|try)\b/.test(text))return null;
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
  if(!motion.test(text)||!topic.test(text)||firsthand.test(text)||limitedSense(text)||
    /\b(?:order|follow|directions?|road to|way to|path to|hypothetical|next|you|tell|before|ahead|route|future|price|across|toll|cost|paying|story|money|purse|worth|ownership|whose|damage|how do|would|still there|anyone there|how far|try)\b/.test(text))return null;
  const {entities}=getSceneAffordances(s);
  const visual=senseOptions(s,entities).filter(o=>o.kind==='look'&&!['survey','study_tracks'].includes(o.id));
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
