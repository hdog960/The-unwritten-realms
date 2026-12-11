// Engine-owned source ranges and bounded explicit-command constraints.
// Source IDs identify original text; they are never model-written paraphrases.
const NON_EXECUTING=new Set(['question','cancelled','cancel','statement','promise','conditional','memory','ambiguous','clarify']);
const normalized=value=>String(value).toLowerCase().replace(/[’‘]/g,"'").trim();

function quotedSource(raw){
  const chars=raw.split(''),sentenceEnds=[];let quote=null;
  for(let i=0;i<raw.length;i++){
    const char=raw[i];
    if(quote){
      chars[i]=' ';
      if(char==='\\'&&i+1<raw.length){chars[++i]=' ';continue;}
      const apostrophe=(char==="'"||char==='’')&&/[\p{L}\p{N}]/u.test(raw[i-1]||'')&&/[\p{L}\p{N}]/u.test(raw[i+1]||'');
      if(!apostrophe&&(char===quote||quote==='“'&&char==='”'||quote==='‘'&&char==='’')){
        if(/[.!?]/.test(raw[i-1]||''))sentenceEnds.push(i+1);
        quote=null;
      }
      continue;
    }
    const apostrophe=(char==="'"||char==='’')&&/[\p{L}\p{N}]/u.test(raw[i-1]||'')&&/[\p{L}\p{N}]/u.test(raw[i+1]||'');
    if(char==='"'||char==='“'||char==='‘'||char==="'"&&!apostrophe){quote=char;chars[i]=' ';}
  }
  return {masked:chars.join(''),sentenceEnds};
}
function outsideQuotes(raw){return quotedSource(raw).masked;}

function commandHead(raw){
  let text=normalized(outsideQuotes(raw));
  text=text.replace(/^(?:and then|then),?\s+/,'');
  text=text.replace(/^(?:without|not)\b[^,;]+[,;]\s*/,'');
  text=text.replace(/^please\s+/,'').replace(/^(?:i|we)\s+/,'');
  for(let n=0;n<3;n++)text=text.replace(/^(?:will|try to|attempt to|want to|decide to|choose to|begin to|start to|am going to|please|[a-z]+ly)\s+/,'');
  // In an instrument-first command the infinitive supplies the action family.
  // The original source is retained for the separate tool/method agreement.
  text=text.replace(/^use\s+[^;.!?]+?\s+to\s+(?=[a-z])/,'');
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
  for(const match of masked.matchAll(/;\s*|,\s*(?:(?:and then|then|and|while)\s+)?|\s+(?:and then|then|and|while)\s+/gi)){
    if(!families(masked.slice(from,match.index)))continue;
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


export {outsideQuotes,commandHead,families,protectedSource,splitKnownCommands,stayConstraint};

export function explicitExcludedTargets(raw,entities){
  const text=normalized(outsideQuotes(raw)),nouns=[];
  for(const match of text.matchAll(/\bnot\s+([^,;.!?]+)|\bleav(?:e|ing)\s+([^,;.!?]+?)\s+(?:alone|untouched|undisturbed)\b/g)){
    const noun=(match[1]||match[2]).replace(/^(?:(?:the|a|an|my)\s+)+/,'').trim();
    nouns.push(noun);
  }
  return [...new Set(entities.filter(entity=>entity.visible&&entity.aliases?.some(alias=>nouns.includes(normalized(alias)))).map(entity=>entity.id))];
}

export const SOURCE_DISPOSITIONS=Object.freeze(['attempt','question','statement','promise','conditional','cancel','clarify']);
export const MAX_SOURCE_CLAUSES=8;
const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);

function sourceHead(raw,entities){
  let head=normalized(outsideQuotes(raw)).replace(/^(?:and then|then),?\s+/,'');
  // A vocative is removed only when it is an exact public actor name. Text
  // such as "Mara says, ..." or "If Mara returns, ..." is not a vocative.
  const names=entities.filter(entity=>entity?.visible&&entity.kind==='actor')
    .flatMap(entity=>[entity.label,...entity.aliases||[]]).filter(name=>typeof name==='string').map(normalized)
    .sort((a,b)=>b.length-a.length);
  const addressee=names.find(name=>head.startsWith(name+',')&&head.slice(name.length+1).trim());
  if(addressee)head=head.slice(addressee.length+1).trim();
  return head.replace(/^(i|we)'ll\b/,'$1 will');
}

// An auxiliary alone is not a question: "have a look" and "do a check" are
// imperatives. Without punctuation, constrain only clear pronoun inversion or
// a direct information request; unfamiliar noun-subject forms remain open.
const QUESTION_HEAD=/^(?:(?:where|what|who|whose|which|why|how|explain|describe|tell me)\b|(?:can|could|would|should|may|might|is|are|was|were|do|does|did|have|has|had|will)\s+(?:i|you|we|he|she|it|they|there)\b)/;
function recallHead(head){
  return /^(?:what did (?:i|we)|when did (?:i|we)|did (?:i|we)|have (?:i|we)|do you remember|remind me|recall|my promises?)\b/.test(head)||
    QUESTION_HEAD.test(head)&&/\b(?:promise|promises|promised|commitment|commitments|remember|earlier|yesterday)\b/.test(head);
}

export function isRecallQuestion(raw,{entities=[]}={}){return recallHead(sourceHead(raw,entities));}

function reportedCommandBoundary(raw){
  const masked=outsideQuotes(raw);
  for(const match of masked.matchAll(/,\s*(?:(?:and then|then|and)\s+)?|\s+(?:and then|then|and)\s+/gi)){
    if(families(masked.slice(match.index+match[0].length)))return true;
  }
  return false;
}

// These are narrow outer-form constraints, not a natural-language intent
// classifier. A keyword inside a promise, quote, report or physical command
// cannot hard-lock the entire source to a different discourse act. Unknown
// wording remains model-interpreted; it never inherits a legacy keyword guess.
export function classifySourceForm(raw,{entities=[]}={}){
  const head=sourceHead(raw,entities);
  if(!head)return 'statement';
  const personal=head.replace(/^please\s+/,'').replace(/^(?:i|we)\s+(?:(?:hereby|now|[a-z]+ly)\s+)*/,'');
  if(/^(?:(?:am|are)\s+)?(?:don't|do not|never|won't|will not|refuse|avoid|not)\b/.test(personal)||
    /^(?:decide|choose|intend|want|mean|plan|prefer)\s+not\b/.test(personal))return 'cancel';
  if(/\?$/.test(head)||QUESTION_HEAD.test(head)||recallHead(head))return 'question';
  if(/^(?:promise|pledge|swear)\b/.test(personal))return 'promise';
  if(/^(?:say|report|admit|claim\s+(?:that|to)|lie(?!\s+(?:down|flat|prone)\b))\b/.test(personal)||
    /^tell\b/.test(personal)&&(!families(head)?.includes('tell_story')||/["“]/.test(raw))||
    /^(?:i|we)\s+(?:promised|pledged|swore|said|reported|admitted|claimed|told)\b/.test(head))
    // An unquoted coordinated command after a report may be reported content
    // or a second instruction. Do not turn it into action or silently record
    // it as speech. Quoted content is masked; present promises retain their
    // promised sequence because that outer form was recognized above.
    return reportedCommandBoundary(raw)?'clarify':'statement';
  if(/^(?:i\s+)?ask\b[^;.!?]*\b(?:if|whether|can|could|would|should|how)\b/.test(head)||
    /^(?:(?:i|we)\s+)?(?:(?:am|are)\s+)?(?:(?:only|just|merely|[a-z]+ly)\s+)*(?:wonder|wondering|consider|considering|contemplate|contemplating|imagine|imagining|pretend|pretending|suppose|thinking about|think about|planning to|was going to|maybe|perhaps|might|could|would)\b/.test(head))return 'question';
  if(/^(?:if|unless)\b/.test(head)||/^(?:when|once|until)\b[^;.!?]*,/.test(head)||
    /^(?:i|we)\s+(?:will\s+)?(?:plan|intend)\s+to\b/.test(head)||
    /^(?:i|we)\s+(?:will\s+)?(?:decide|choose)\s+(?:about|whether)\b/.test(head)||
    /^(?:i|we)\s+(?:will\b|(?:decide|choose)\s+to\b)/.test(head)&&/\b(?:later|tomorrow|next time|eventually|after|once|when|until)\b/.test(head)&&! /\bnow\b/.test(head)||
    /\b(?:if|unless)\b/.test(head)&&! /\b(?:look|peek|peer|inspect|check|observe|examine|study)\b.*\b(?:to see|to check) if\b/.test(head))return 'conditional';
  if(/^when\b/.test(head))return 'question';
  // Quoted commands need an unquoted, explicit primary action to authorize a
  // physical step. A reported voice or inscription is statement/clarification.
  if(/["“”]/.test(raw)&&!families(raw))return 'statement';
  return null;
}

/** Nonoverlapping UTF-16 ranges over the exact input accepted by the engine. */
export function createSourceClauses(raw,{entities=[]}={}){
  if(typeof raw!=='string'||!raw.trim())throw new TypeError('Source text must be a nonempty string.');
  const {masked,sentenceEnds}=quotedSource(raw),cuts=[0];
  // Strong punctuation separates independently phrased clauses regardless of
  // vocabulary. Quoted punctuation has been masked, including escaped quotes.
  for(const match of masked.matchAll(/;\s*|[.!?](?:\s+|$)|\n+/g)){
    const cut=match.index+match[0].length;
    if(cut<raw.length&&masked.slice(cuts.at(-1),cut).trim()&&masked.slice(cut).trim())cuts.push(cut);
  }
  // A sentence-final mark inside a completed quotation may terminate the
  // surrounding speech act. Split only when an explicit unquoted command
  // follows, never at punctuation still inside the quote or its attribution.
  for(const end of sentenceEnds){
    const whitespace=raw.slice(end).match(/^\s+/)?.[0];if(!whitespace)continue;
    const cut=end+whitespace.length;
    if(cut<raw.length&&families(masked.slice(cut)))cuts.push(cut);
  }
  cuts.push(raw.length);
  cuts.sort((a,b)=>a-b);
  const boundaries=[0];
  for(let index=0;index<cuts.length-1;index++){
    const start=cuts[index],end=cuts[index+1],whole=raw.slice(start,end);
    const guard=classifySourceForm(whole,{entities});
    if(!guard&&families(whole)){
      const local=masked.slice(start,end);
      for(const match of local.matchAll(/,\s*(?:(?:and then|then|and|while)\s+)?|\s+(?:and then|then|and|while)\s+/gi)){
        if(!families(local.slice(0,match.index)))continue;
        const next=local.slice(match.index+match[0].length);
        if(families(next)&&!stayConstraint(next))boundaries.push(start+match.index+match[0].length);
      }
    }
    boundaries.push(end);
  }
  const ranges=[...new Set(boundaries)].sort((a,b)=>a-b),result=[];
  for(let index=0;index<ranges.length-1;index++){
    const start=ranges[index],end=ranges[index+1],text=raw.slice(start,end);
    if(stayConstraint(text)&&result.length){
      const previous=result.at(-1);previous.end=end;previous.text=raw.slice(previous.start,end);continue;
    }
    result.push({id:'s'+result.length,start,end,text,guard:classifySourceForm(text,{entities}),families:families(text)});
  }
  if(result.length>MAX_SOURCE_CLAUSES)throw new RangeError('The request has more than '+MAX_SOURCE_CLAUSES+' source clauses. Split it into shorter turns; nothing has been carried out.');
  return result;
}

export function sourceDispositionOptions(source){
  if(source.guard)return source.guard==='clarify'?['clarify']:[source.guard,'clarify'];
  return source.families?['attempt','clarify']:[...SOURCE_DISPOSITIONS];
}

export function validateSourceContext(context){
  const raw=context?.sourceText,sources=context?.sourceClauses;
  if(typeof raw!=='string'||!raw.trim()||!Array.isArray(sources)||!sources.length||sources.length>MAX_SOURCE_CLAUSES)
    throw new TypeError('Invalid source context: original text and bounded source clauses are required.');
  let end=0;
  for(let index=0;index<sources.length;index++){
    const source=sources[index];
    if(!plain(source)||source.id!=='s'+index||!Number.isSafeInteger(source.start)||!Number.isSafeInteger(source.end)||source.start!==end||source.end<=source.start||source.end>raw.length||source.text!==raw.slice(source.start,source.end))
      throw new TypeError('Invalid source range: source IDs must cover exact contiguous original text.');
    if(source.guard!==null&&!SOURCE_DISPOSITIONS.includes(source.guard)||source.guard==='attempt')throw new TypeError('Invalid source guard.');
    if(source.families!==null&&(!Array.isArray(source.families)||!source.families.length||source.families.some(capability=>typeof capability!=='string')))
      throw new TypeError('Invalid source command families.');
    end=source.end;
  }
  if(end!==raw.length)throw new TypeError('Invalid source ranges: the complete request must be retained.');
  return sources;
}

export function validateSourcePlan(context,plan){
  let sources;
  try{sources=validateSourceContext(context);}catch(error){return {allowed:false,reason:error.message};}
  if(!plain(plan?.clauses)||Object.keys(plan.clauses).length!==sources.length||sources.some(source=>!Object.hasOwn(plan.clauses,source.id)))
    return {allowed:false,reason:'Every original clause must be accounted for exactly once.'};
  for(const source of sources){
    if(!sourceDispositionOptions(source).includes(plan.clauses[source.id]))return {allowed:false,reason:'An explicit requested action cannot be dropped or a protected clause turned into an action.'};
  }
  const byId=new Map(sources.map(source=>[source.id,source])),used=new Set(),counts=new Map();let previous=-1;
  for(const step of plan.steps||[]){
    const source=byId.get(step.source),index=sources.indexOf(source);
    if(!source||plan.clauses[source.id]!=='attempt')return {allowed:false,reason:'An executable step must cite an immediate original clause.'};
    if(index<previous)return {allowed:false,reason:'The proposed steps change the order of your instructions.'};
    if(source.families&&!source.families.includes(step.capability))return {allowed:false,reason:'That action differs from the command in its original clause.'};
    counts.set(source.id,(counts.get(source.id)||0)+1);
    if(source.families&&counts.get(source.id)>1)return {allowed:false,reason:'One explicit command cannot authorize additional or duplicated steps.'};
    used.add(source.id);previous=index;
  }
  for(const source of sources){
    if(plan.clauses[source.id]==='attempt'&&!used.has(source.id))return {allowed:false,reason:'A requested immediate clause has no proposed action.'};
  }
  if(plan.mode==='attempt'&&Object.values(plan.clauses).includes('clarify'))return {allowed:false,reason:'An unresolved clause needs clarification before the combined turn can proceed.'};
  if(plan.mode!=='attempt'&&(plan.steps?.length||Object.values(plan.clauses).includes('attempt')))return {allowed:false,reason:'A nonexecuting reply cannot contain an immediate action.'};
  if(plan.mode!=='promise'&&plan.mode!=='attempt'&&plan.mode!=='clarify'&&Object.values(plan.clauses).includes('promise'))
    return {allowed:false,reason:'A present commitment must not become an ordinary report.'};
  if(plan.mode!=='clarify'&&plan.mode!=='attempt'&&!Object.values(plan.clauses).includes(plan.mode))
    return {allowed:false,reason:'The reply mode does not match any original clause.'};
  return {allowed:true,reason:null,sources:(plan.steps||[]).map(step=>byId.get(step.source).text)};
}
