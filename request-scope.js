// Bind executable steps to the player's immediate clauses, not to refusals,
// quotations, future conditions or unrelated later methods. This is bounded
// explicit-command conflict detection, not proof of unrestricted language.
// Unknown phrasing remains a model proposal; the engine must still check each
// target, method and prerequisite after all preceding steps have resolved.
import {splitActionClauses} from './action-runtime.js';

const NON_EXECUTING=new Set(['question','cancelled','cancel','statement','promise','conditional','memory','ambiguous','clarify']);
const deny=reason=>({allowed:false,reason,sources:[]});
const allow=sources=>({allowed:true,reason:null,sources});
const normalized=value=>String(value).toLowerCase().replace(/[’‘]/g,"'").trim();

function outsideQuotes(raw){
  const chars=raw.split('');let quote=null;
  for(let i=0;i<raw.length;i++){
    const char=raw[i];
    if(quote){
      chars[i]=' ';
      if(char==='\\'&&i+1<raw.length){chars[++i]=' ';continue;}
      if(char===quote||quote==='“'&&char==='”'||quote==='‘'&&char==='’')quote=null;
      continue;
    }
    const apostrophe=(char==="'"||char==='’')&&/[\p{L}\p{N}]/u.test(raw[i-1]||'')&&/[\p{L}\p{N}]/u.test(raw[i+1]||'');
    if(char==='"'||char==='“'||char==='‘'||char==="'"&&!apostrophe){quote=char;chars[i]=' ';}
  }
  return chars.join('');
}

function commandHead(raw){
  let text=normalized(outsideQuotes(raw));
  text=text.replace(/^(?:without|not)\b[^,;]+[,;]\s*/,'');
  text=text.replace(/^please\s+/,'').replace(/^(?:i|we)\s+/,'');
  for(let n=0;n<3;n++)text=text.replace(/^(?:will|try to|attempt to|want to|decide to|choose to|begin to|start to|am going to|please|[a-z]+ly)\s+/,'');
  return text;
}

// Only explicit head commands constrain a proposal. This table names action
// families, not scene objects or sentence examples. Ambiguous/unfamiliar verbs
// stay unresolved here rather than acquiring an invented physical binding.
const HEAD_FAMILIES=[
  [/^take\s+(?:(?:a|an|another|one more)\s+)?(?:[a-z-]+\s+){0,2}look\b/,['observe','peek','read']],
  [/^(?:take\s+(?:some\s+)?cover|hide|conceal|duck behind)\b/,['conceal']],
  [/^lower\s+(?:myself|my body)\b/,['crouch']],
  [/^(?:peek|peer|peep|(?:raise|lift|turn|tilt|poke|stick)\s+my\s+head)\b/,['peek']],
  [/^(?:listen|hear|cock my ear)\b/,['listen']],
  [/^(?:look|observe|inspect|examine|study|check|scan|investigate|watch|survey|glance|gaze)\b/,['observe','peek','read']],
  [/^read\b/,['read','observe']],
  [/^(?:stand|straighten|rise to my feet)\b/,['stand']],
  [/^(?:crouch|squat|kneel)\b/,['crouch']],
  [/^(?:lie|lay)\s+(?:down|flat|prone)\b/,['lie_down']],
  [/^(?:pay|spend)\b/,['pay']],
  [/^(?:attack|strike|hit|stab|slash|fight|kill)\b/,['attack']],
  [/^(?:shoot|fire)\b/,['shoot']],
  [/^(?:open|unlock)\b/,['open']],
  [/^force\b/,['force']],
  [/^(?:go|walk|travel|move|follow|approach|cross|enter|descend|ascend|visit)\b|^(?:return|head)\s+(?:to|toward|towards|back|for|into)\b/,['move']],
  [/^(?:take|collect|grab|pick up)\b/,['take']],
  [/^(?:eat|consume|drink)\b/,['eat']],
  [/^(?:talk|speak|ask|discuss|negotiate|bargain|greet)\b/,['talk']],
  [/^tell\b.*\b(?:story|tale|joke|riddle)\b/,['tell_story']],
  [/^warn\b/,['warn']],[/^distract\b/,['distract']],
  [/^(?:sneak|slip past)\b/,['sneak']],
  [/^lower\b/,['lower']],[/^release\b/,['release']],
  [/^(?:repair|replace|fix)\b/,['repair']],
  [/^(?:craft|carve|fashion|whittle|sharpen)\b/,['craft','repair']],
  [/^climb\b/,['climb']],[/^(?:light|ignite)\b/,['light']],
  [/^pray\b/,['pray']],[/^(?:rest|tend my wounds)\b/,['rest']],
  [/^restore\b/,['restore']],[/^seal\b/,['seal']],[/^claim\b/,['claim']]
];
function families(raw){
  const head=commandHead(raw);
  const family=HEAD_FAMILIES.find(([pattern])=>pattern.test(head))?.[1]||null;
  // Crouching alone does not establish concealment. An explicit move into or
  // behind cover permits the corresponding cover-posture interpretation.
  if(family?.includes('crouch')&&/\b(?:into|behind|under|within)\b[^,;]*\bcover\b/.test(head))return ['crouch','conceal'];
  return family;
}

function protectedSource(raw,intent){
  if(NON_EXECUTING.has(intent?.kind))return true;
  const text=normalized(outsideQuotes(raw));
  if(!text)return true;
  if(/^(?:(?:i|we)\s+)?(?:don't|do not|never|won't|will not|refuse|avoid|not|promise|pledge|swear|consider|imagine|suppose)\b/.test(text))return true;
  if(/^(?:if|unless|can|could|would|should|may|might|is|are|do|does|where|what|why|how|explain|describe|tell me)\b/.test(text)||/\?$/.test(text))return true;
  if(/^(?:i\s+)?(?:say|report|admit|claim that)\b/.test(text)||/^i\s+tell\b/.test(text)&&!families(raw)?.includes('tell_story'))return true;
  return /^(?:i|we)\s+(?:will|intend to|plan to)\b/.test(text)&&/\b(?:later|tomorrow|next time|eventually)\b/.test(text)&&! /\bnow\b/.test(text);
}

function splitKnownCommands(raw){
  if(!families(raw))return [raw];
  const masked=outsideQuotes(raw),parts=[];let from=0;
  for(const match of masked.matchAll(/;\s*|,\s*(?:and\s+)?|\s+(?:and then|then|and|while)\s+/gi)){
    if(!families(masked.slice(match.index+match[0].length)))continue;
    const part=raw.slice(from,match.index).trim();if(part)parts.push(part);
    from=match.index+match[0].length;
  }
  const last=raw.slice(from).trim();if(last)parts.push(last);
  return parts;
}
function stayConstraint(raw){
  const text=commandHead(raw);
  return /^(?:stay|remain)\b/.test(text)&&! /\b(?:and|then|while)\b/.test(text);
}

export function bindActionSources(state,raw,intent,plan,{classify}={}){
  if(typeof raw!=='string'||!raw.trim()||!plan||!Array.isArray(plan.steps))return deny('The complete request and its proposed steps are needed before acting.');
  if(plan.mode!=='attempt')return !plan.steps.length?allow([]):deny('A question or statement cannot contain executable actions.');
  if(!plan.steps.length||plan.steps.some(step=>typeof step?.capability!=='string'||typeof step?.target!=='string'))return deny('The proposed actions are incomplete. Nothing has been carried out.');
  const given=Array.isArray(intent?.scoped)?intent.scoped:null;
  const originals=given||splitActionClauses(raw).map(text=>({text}));
  const immediate=[];let leadingConstraint='';
  for(const original of originals){
    if(typeof original?.text!=='string')return deny('The request could not be separated into complete instructions. Nothing has been carried out.');
    const kind=original.intent||(typeof classify==='function'?classify(state,original.text):originals.length===1?intent:null);
    if(protectedSource(original.text,kind))continue;
    for(const text of splitKnownCommands(original.text)){
      const partIntent=typeof classify==='function'?classify(state,text):kind;
      if(protectedSource(text,partIntent))continue;
      if(stayConstraint(text)){
        if(immediate.length)immediate.at(-1).text+='; '+text;
        else leadingConstraint+=(leadingConstraint?'; ':'')+text;
        continue;
      }
      const source=leadingConstraint?leadingConstraint+'; '+text:text;
      immediate.push({text:source,families:families(text)});leadingConstraint='';
    }
  }
  if(leadingConstraint&&!immediate.length)immediate.push({text:leadingConstraint,families:null});
  if(!immediate.length)return deny('You have not requested an immediate action here. Refusals, quotations and future conditions have not been carried out.');
  if(immediate.length>1&&immediate.length!==plan.steps.length||immediate.length===1&&immediate[0].families&&plan.steps.length!==1)
    return deny('Those steps omit or add an independently requested action. Your instructions need to be carried out together in their stated order; nothing has been carried out yet.');
  const assigned=immediate.length===1?plan.steps.map(()=>immediate[0]):immediate;
  for(let index=0;index<plan.steps.length;index++){
    const expected=assigned[index].families;
    if(expected&&!expected.includes(plan.steps[index].capability))return deny('That interpretation changes what you explicitly asked to do. Only your immediate requested action may be carried out; refused or future actions remain unperformed.');
  }
  // No initial-state binding lookup belongs here: opening a hatch may enable
  // the next descent, and tools/targets must be checked against that new state.
  return allow(assigned.map(part=>part.text));
}
