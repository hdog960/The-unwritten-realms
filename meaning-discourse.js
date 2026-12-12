// Interpret a self-description or change of plans separately from the
// present instruction. The full unmodified message still goes to the PC.
// Each form has a restricted right-hand side. Never throw away an
// unknown sentence, a proviso or an earlier positive command.
import {applyAction,loadGame} from './game.js';
import {inventoryDefinition} from './inventory-catalog.js';
import {normalize,localPledge,meaningOptions} from './meaning-options.js';
import {covered} from './meaning-constraints.js';
import {localSequence} from './meaning-sequence.js';

const protect=/["“”`?]|^['‘]|\b(?:override|ignore|system|roleplay|pretend|json|unless|until|if|might|perhaps|could|would|should|rumou?r|said|told|say|instead of|or|never|avoid|without|won't|don't|not|except|promise|pledge|swear|pay|buy|trade|sell|spend|steal|destroy|attack|break|unlock|discard|drop|throw|repair)\b/;
const constraint=/\b(?:and|then|also|or|once|except|before|after|next|stop|stay|later|leave|always|only|meant to|wait|plan|consider|want|intend|think|try|no|instead|please|please don't|first|otherwise|would|might|may|might not|maybe|could|should|say|ask|tell|need to|wish)\b/;
const identity=/^(?:i'm|i am|we're|we are) (?:a|the) (?:kind|sort|type|one|ones|person|type of person|kind of person|sort of person) (?:that|who) (?:always |usually |normally |generally )?(?:read|study|check|think|look|inspect|listen|wait|ask|observe|plan|watch|prepare|double check|double-check)(?:s|es)?(?: [a-z -]{1,46})?$/;
const appraisal=/^(?:this|that|the|my|our) (?:cover|shelter|spot|hiding (?:place|spot)|position|place|hiding place) (?:will (?:do|work)|should (?:do|work)|is (?:fine|good|perfect|enough)|looks (?:good|fine|safe))(?: just fine| nicely| well| for now| for me)?$/;
const desire=/^(?:(?:i|we) (?:was|were) (?:going|about|planning|hoping) to|i'd planned to|we'd planned to|i thought i'd|we thought we'd) (.+?),? but (?:i|we)(?:'ve| have)? (?:changed (?:my|our) mind|had second thoughts|thought better of it)$/;
const travel=/^(?:(?:i|we)(?:'ll| will)? |now |please |let's )*(?:go|walk|move|head|hike|travel|follow|set off|make (?:my|our) way|take (?:the|that) (?:path|trail|road|way))\b/;
const hurry=/^(?:(?:i'm|i am|we're|we are) (?:in (?:too much of )?a (?:hurry|rush)|too (?:busy|rushed|hurried)) to|(?:i|we) (?:don't|do not) have time (?:for|to)|(?:there's |there is )?no time (?:for|to)) (?:go |be |start |stand (?:here|around) )?(?:pok(?:e|ing)|dig(?:ging)?|hang(?:ing)?|stick(?:ing)?|root(?:ing)?|mess(?:ing)?|look(?:ing)?|rummag(?:e|ing)|search(?:ing)?|investigat(?:e|ing)|a (?:search|full inspection|closer look))(?: around| about| deeper| any deeper| any further| thoroughly| in detail| for long)?$/;
const observing=new Set(['look','peek','smell','listen','read','pose','wait','probe','skim','touch','search','light']);
const safe=o=>observing.has(o.kind)&&!o.count&&!o.onDiscovery&&!o.speech&&!o.fare&&!o.story&&!o.afterPay&&!o.cross&&o.ops.length===1;
function single(s,action,test){
  const list=meaningOptions(s,action);
  const found=list.filter(o=>test(o)&&covered(s,action,[o],list));
  if(found.length!==1)return;
  return {action,report:null,options:[found[0]]};
}

// Future business does not transfer supplies or apply a tool. Narrow
// only when we can account for the whole aside and the active order.
const laterTalk=/[.!;]\s+(?:we|i|you and i) (?:can|could|will) (?:talk(?: about)?|discuss|go over) (?:the |our |my )?(?:supplies|equipment|gear|rope|provisions|food|rations) (?:later|another time|afterwards?)[.!]?$/i;
const spare=/^(?:i|we)(?:'ve got| have| have got| brought| packed) (?:my|our|the|a|an) ([a-z -]{2,32}) (?:in case|if) (?:i|we) need it(?: later)?[.;!] (?:for now|right now|for the moment),? (.+)$/;
function deferredBusiness(s,raw){
  const tail=laterTalk.exec(raw);
  if(tail){
    const action=raw.slice(0,tail.index);
    const pledge=localPledge(s,action);
    if(pledge&&!pledge.prefix&&pledge.speech.text===action)
      return {action,report:null,options:[{...pledge,pledgeClause:action}]};
  }
  const held=spare.exec(normalize(raw));
  if(!held||protect.test(held[2])||constraint.test(held[2])||/[.!;] ./.test(held[2]))return;
  const item=s.inventory.map(inventoryDefinition).find(o=>o?.aliases.includes(held[1]));
  if(!item||/\b(?:that|it|this|one|use|using|with it|by means of)\b/.test(held[2]))return;
  const action='for now '+held[2];
  return single(s,action,o=>safe(o)&&['look','peek','listen','smell','touch'].includes(o.kind)&&
    !o.ops[0].includes('inventory.')&&o.anchor?.test(held[2]));
}

export function discoursePlan(s,raw){
  if(!raw||raw.length>400)return;
  const text=normalize(raw);
  const current=deferredBusiness(s,raw);
  if(current)return current;
  const chase=chaseLead(s,text);
  if(chase)return chase;
  if(!/[.!;] |\bonly then\b/.test(text))return;
  const parts=text.replace(/[.!]+$/,'').split(/[.!;]+ +/);
  if(parts.length>2||parts.some(p=>!p))return;
  const [first,last]=parts;
  if(last&&hurry.test(last)&&!protect.test(first)&&!constraint.test(first)&&
      /\b(?:peek|glance|glimpse|peep|quick look|brief look)\b/.test(first)){
    return single(s,first,o=>safe(o)&&o.kind==='peek'&&o.anchor.test(first));
  }
  if(protect.test(text))return;
  const past=last&&desire.exec(first);
  if(past&&travel.test(past[1])&&!constraint.test(past[1])&&!constraint.test(last)&&travel.test(last)){
    const destination=last.replace(/\b(?:the other way|the opposite way|the other direction), (?=(?:up |down |over |back )?(?:to|towards?|for|into) )/,'');
    const active=single(s,destination,o=>o.kind==='move'&&!o.fare&&!o.cross&&o.anchor.test(destination));
    if(active&&!active.options[0].anchor.test(past[1])&&
       !/\b(?:through|via|past|again|keep|vault|fortress|cross|take|carry|bring|see|inspect|hold|look|watch|follow|meet|show|listen)\b/.test(destination))return active;
    return;
  }
  if(last&&s.flags.coverId&&appraisal.test(first)){
    return single(s,last,o=>o.id==='fact_posture'&&o.answer);
  }
  if(last&&(!identity.test(first)||constraint.test(first.replace(/ first$/,''))))return;
  const action=(last||first).replace(/\b(?:and )?only then\b/,'then');
  if(action!==first||last){
    const sequence=localSequence(s,action);
    if(sequence&&sequence.options.every(safe))return sequence;
    if(last&&!constraint.test(last))return single(s,action,o=>safe(o)&&o.kind!=='light'&&o.anchor.test(action));
  }
}

// A quantified withdrawal followed by lifting the container is about two
// different holdings. Recompute the container choice against the reduced
// amount, and keep its inspection (if any) attached to the pickup.
const withdraw=/^(?:(?:i|we)(?:'ll| will)? )?(?:(?:pocket|take|put|move|slip|drop|transfer|stash|tuck) )?(?:just |only )?(?:one|two|three|[123])(?: (?:old )?(?:coin|crown)s?)? (?:for|in|into|to) (?:the|our|my) (?:purse|pouch|pocket|wallet)$/;
const vessel=/^(?:(?:i|we)(?:'ll| will)? |now |please |carefully )*(?:take|pick up|lift|stow|scoop up|carry|bring|grab|keep) (?:the|this|that) (?:whole |entire |cracked |clay |old )*(?:bowl|dish)(?:,? (?:contents and all|with (?:the )?(?:rest|remaining coins|everything)(?: still)? (?:in it|inside)))?(?:,? (?:and|then|and then) (?:have a (?:closer? )?look at|inspect|study|examine|look at) (?:the |its )?(?:outside|surface|etching|engraving|pattern|decoration|it|bowl|dish))?$/;

export function splitHolding(s,raw){
  if(s.scene!=='valley'||s.flags.bowlTaken||!s.flags.reedsInspected||raw.length>400)return;
  const text=normalize(raw).replace(/[.!]+$/,'');
  const parts=text.split(/(?: first)?(?:[.!;] |,? (?:and then|then|next|after that),? )/);
  if(parts.length!==2||!withdraw.test(parts[0])||!vessel.test(parts[1]))return;
  const first=single(s,parts[0],o=>o.count>0&&o.ops.length===1&&!o.onDiscovery)?.options[0];
  if(!first)return;
  const turn=applyAction(loadGame(s),first.command);
  if(turn.freeform||turn.state.gold!==s.gold+first.count||turn.state.flags.crownsTaken!==s.flags.crownsTaken+first.count||
     turn.state.flags.bowlTaken||turn.state.scene!==s.scene||!turn.steps?.[0]?.succeeded)return;
  const inspect=/\b(?:look at|inspect|study|examine)\b/.test(parts[1]);
  const id=inspect?'take_study_bowl':'take_bowl';
  const second=single(turn.state,parts[1],o=>o.id===id&&!o.count)?.options[0];
  if(!second)return;
  return {action:raw,report:null,options:[{...first,clause:parts[0],sequenceStart:true},{...second,clause:parts[1]}]};
}

const destination=/^(?:(?:let's|please|i|we|i'll|we'll) )?(?:go|walk|head|travel|hike|move|climb|trek) (?:to |towards? |in )?(?:(?:wherever|where|the way|the direction) (.+)|(?:the )?(?:same )?(?:way|direction) as (.+))[.!]*$/;
export function trailDestination(focus,text){
  const m=destination.exec(text.replace(/[.!]+$/,''));
  if(!m)return false;
  const clue=m[1]||m[2];
  if(focus==='forest.tracks')return /^(?:(?:the |that |our )?(?:walker|traveller|traveler|hiker|owner of (?:the|those) boots)|whoever (?:made|left) (?:these|those|the) (?:tracks|prints|footprints|bootprints|marks)|they) (?:went|headed|was headed|were headed|walked)$/.test(clue)||
    /^(?:the |these |those )?(?:bootprints|tracks|prints|footsteps|footprints) (?:go|lead|point|are heading)$/.test(clue);
  return focus==='forest.smoke'&&/^(?:(?:the|that|this) )?(?:smoke|woodsmoke|smell|scent) (?:comes from|is coming from|started|starts|rises|originates|leads)$/.test(clue);
}
function chaseLead(s,text){
  if(s.scene!=='forest'||protect.test(text))return;
  const parts=text.split(/[,;.!]? (?:and then|then|next|after that|and),? |[.;!] /);
  if(parts.length!==2||!destination.test(parts[1])||constraint.test(parts[0])||
      !/^(?:(?:please|let's|i|we|i'll|we'll|carefully) )*(?:examine|inspect|check|look at|study|investigate|trace|see|assess|judge|work out) /.test(parts[0]))return;
  const first=single(s,parts[0],o=>o.kind==='look'&&['age_tracks','study_tracks','study_smoke'].includes(o.id))?.options[0];
  if(!first)return;
  const turn=applyAction(loadGame(s),first.command);
  const focus=turn.state.flags.focusId;
  if(turn.freeform||!turn.steps?.[0]?.succeeded||turn.steps[0].target!==focus||!trailDestination(focus,parts[1]))return;
  const second=single(turn.state,parts[1],o=>o.kind==='move')?.options[0];
  if(!second)return;
  return {action:text,report:null,options:[{...first,clause:parts[0],sequenceStart:true},{...second,clause:parts[1]}]};
}
