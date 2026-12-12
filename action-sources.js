// Engine-owned source ranges and bounded explicit-command constraints.
// Source IDs identify original text; they are never model-written paraphrases.
const NON_EXECUTING=new Set(['question','cancelled','cancel','statement','promise','conditional','constraint','memory','ambiguous','clarify']);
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
        // A closing inner quotation can stand between the sentence mark and
        // this outer close. Keep that punctuation as a possible outer speech
        // boundary without exposing any command inside either quotation.
        if(/[.!?]["'”’]*$/.test(raw.slice(0,i)))sentenceEnds.push(i+1);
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
const DURATION_ACTIVITY=/^(?:spend|take)\s+(?:(?:a|an|one|some|a few|several|\d+)\s+)?(?:moments?|minutes?|seconds?|time)\s+(?:on\s+)?([a-z]+)ing\b(.*)$/;

function presentCommandPrefix(text){
  const constraints=[];
  for(let count=0;count<3;count++){
    // These discourse markers sequence the current request. A physical
    // condition, reported event or promised future is not a removable aside.
    const discourse=/^(?:(?:meanwhile|in the meantime|afterwards?|now)|after answering(?: (?:this|that|the question|my question|these questions|those questions|both questions))?)\s*,\s*/.exec(text);
    const local=/^(?:while|as)\s+(?:i(?:'m| am)|we(?:'re| are))\s+(?:here|there)\s*,\s*/.exec(text);
    const cover=/^still\s+(?:sheltered|covered|hidden)\s+(?:by|behind|under|within)\s+([^,;.!?]+)\s*,\s*/.exec(text);
    const prefix=discourse||local||cover;
    if(!prefix||!text.slice(prefix[0].length).trim())break;
    if(cover)constraints.push({type:'cover',name:cover[1].trim()});
    text=text.slice(prefix[0].length);
  }
  return {text,constraints};
}

function commandHead(raw){
  let text=normalized(outsideQuotes(raw)).replace(/^(i|we)'ll\b/,'$1 will');
  text=text.replace(/^(?:and then|then),?\s+/,'');
  text=presentCommandPrefix(text).text;
  text=text.replace(/^(?:without|not)\b[^,;]+[,;]\s*/,'');
  text=text.replace(/^please\s+/,'').replace(/^(?:i|we)\s+/,'');
  for(let n=0;n<3;n++)text=text.replace(/^(?:will|try to|attempt to|want to|decide to|choose to|begin to|start to|am going to|please|only|just|merely|also|[a-z]+ly)\s+/,'');
  // In an instrument-first command the infinitive supplies the action family.
  // The original source is retained for the separate tool/method agreement.
  text=text.replace(/^use\s+[^;.!?]+?\s+to\s+(?=[a-z])/,'');
  // Spending time on a named activity still requests that activity. Recover
  // only an existing explicit family; unfamiliar gerunds stay unresolved.
  const duration=DURATION_ACTIVITY.exec(text);
  if(duration&&!/\b(?:and(?: then)?|then|while|but)\s+(?:(?:[a-z]+ly|also)\s+)*[a-z]+ing\b/.test(duration[2])){
    const bases=[duration[1],duration[1]+'e',duration[1].replace(/([a-z])\1$/,'$1')];
    const base=bases.find(word=>readinessHeadCapability(word+duration[2])||HEAD_FAMILIES.some(([pattern])=>pattern.test(word+duration[2])));
    if(base)text=base+duration[2];
  }
  return text;
}

// Preparation records the player's defensive intent, not an attack, an item
// operation, or a promised combat advantage. Require a complete bodily phrase
// so a second request or an unknown object cannot disappear into this family.
const READINESS_THREAT='(?:(?:a|an|the|any|another|incoming|possible|potential|coming|next)\\s+)*(?:fights?|attacks?|ambush|battle|combat|danger|trouble|impact)';
const READINESS_PURPOSE='(?:for\\s+'+READINESS_THREAT+'|to\\s+(?:defend(?:\\s+(?:myself|ourselves))?|fight|react))';
const PREPARE_BODY=new RegExp('^(?:brace(?:\\s+(?:myself|ourselves))?|(?:prepare|ready|steady)\\s+(?:myself|ourselves))(?:\\s+'+READINESS_PURPOSE+')?$');
const PREPARE_PURPOSE=new RegExp('^(?:prepare|(?:get|stand|stay|remain|become)\\s+ready)\\s+'+READINESS_PURPOSE+'$');
function readinessHeadCapability(head){
  const text=head.replace(/(?:[,;]\s*|\s+)(?:and then|then|and|while)\s*$/,'')
    .replace(/[.!?,;]+$/,'').trim().replace(/\s+(?:defensively|carefully|cautiously|again|right now|now)$/,'');
  if(/^(?:(?:lower|drop)\s+(?:my|our)\s+guard|stand down|stop bracing|relax(?:\s+(?:myself|ourselves))?)$/.test(text))return 'relax';
  if(PREPARE_BODY.test(text)||PREPARE_PURPOSE.test(text)||
    /^(?:(?:raise|keep|hold)\s+(?:up\s+)?(?:my|our)\s+guard(?:\s+up)?|(?:take|adopt|assume)\s+(?:(?:a|the)\s+)?(?:defensive|guarded)\s+stance|(?:get|stand|stay|remain|become)\s+ready)$/.test(text))return 'ready';
  return null;
}
export function readinessCapability(raw){return readinessHeadCapability(commandHead(raw));}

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
  [/^(?:go|walk|travel|move|follow|approach|cross|enter|descend|ascend|visit)\b|^(?:return|head|rush|hurry|dash|sprint|race|run|bolt)\s+(?:to|toward|towards|back|for|into)\b/,['move']],
  [/^see\s+(?:what|who|the source)\b/,['observe']],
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
const escaped=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function coverPlacementPhrase(raw){
  const head=commandHead(raw).split(/[,;.!?]|\b(?:and|then|but|while|without|not)\b/)[0];
  const relation=/\b(?:into|behind|under|within)\s+(.+?)(?=\s+(?:near|by|beside|next to|in front of|beyond|between|among|above|below|across|along|towards?|with|at|of|from|around|facing|watching|holding|inside|outside|in|on|into|behind|under|within)\b|$)/g;
  for(const match of head.matchAll(relation)){
    const phrase=match[1].trim();
    // "Into a crouch" supplies posture, so a following "behind NAME" may
    // still supply placement. A different first obstruction is not skipped
    // merely because a known cover is mentioned somewhere farther away.
    if(/^(?:a\s+)?crouch$/.test(phrase))continue;
    return phrase;
  }
  return null;
}
export function explicitCoverTargets(raw,{entities=[]}={}){
  const phrase=coverPlacementPhrase(raw);if(!phrase)return [];
  return entities.filter(entity=>entity?.visible&&entity.kind==='cover'&&
    [entity.label,...entity.aliases||[]].some(alias=>typeof alias==='string'&&
      new RegExp('(?<![\\p{L}\\p{N}_])'+escaped(normalized(alias))+'$','u').test(phrase))).map(entity=>entity.id);
}
function unresolvedPrefixedCompound(raw){
  const original=normalized(outsideQuotes(raw)).replace(/^(?:and then|then),?\s+/,''),prefix=presentCommandPrefix(original);
  if(prefix.text===original)return false;
  for(const match of prefix.text.matchAll(/\b(?:and then|then|and|but|while)\s+(?=\S)/g)){
    const tail=prefix.text.slice(match.index+match[0].length);
    if(readinessCapability(tail)||HEAD_FAMILIES.some(([pattern])=>pattern.test(commandHead(tail)))||parseConstraintFragment(tail.replace(turnScopePattern,' ')))continue;
    // Removing an aside must not turn an unresolved coordinated action or
    // second object into a one-step quota for just the first recognizable verb.
    return true;
  }
  return false;
}
function takesRoute(head){
  // In "take the narrow trail into ...", the direct object names a route.
  // Stop at its first relation: a branch from a trail or a map of a road is
  // still an item, and a route word inside a later phrase cannot rebind it.
  const object=/^take\s+(.+?)(?=\s+(?:and|or|but|then|while|to|into|onto|from|of|off|on|at|in|with|for|along|towards?|through|past|under|over|by|beside|near|behind|above|below|between|beyond|around|next to|within|inside|outside)\b|[,;.!?]|$)/.exec(head)?.[1];
  return !!object&&/^(?:(?:the|a|an|this|that|these|those)\s+)?(?:[a-z-]+\s+){0,4}(?:paths?|trails?|roads?|routes?|stairs|stairways?|staircases?|passages?)$/.test(object);
}
// A gift, a loan and payment of the toll have different recipients and
// consequences. Resolve both positions of the indirect object before a
// monetary transfer can supply a pay step. The contract checks the amount.
export function immediateTollHandover(raw){
  const head=directCommand(raw).replace(/ for (?:the |his )?(?:toll|passage|crossing)$/,'');
  const match=/^(?:give|hand(?: over)?|pass) (?:(gorren|the ogre|him|you) )?(?:the |my |exactly )?(?:one|two|three|four|five|six|seven|eight|nine|ten|[0-9]{1,6}) (?:crowns?|coins?)(?: to (gorren|the ogre|him|you))?$/.exec(head);
  return !!match&&!(match[1]&&match[2])&&!!(match[1]||match[2]||head.startsWith('hand over '));
}
function transferFamilies(head,entities){
  const verb=/^(give|lend|hand|donate)\b\s*(?:over\s+)?/.exec(head);
  if(!verb)return null;
  // The requested object, rather than a money word elsewhere in the sentence,
  // distinguishes a transfer. This also leaves "give a description", "give
  // a warning", and "give my sword a look" open to contextual interpretation.
  let object=head.slice(verb[0].length).split(/[,;.!?]|\s+(?:not|without|but|while|and|then)\b/)[0].trim();
  const recipients=[...new Set(['him','her','them','me','us','you',
    ...entities.filter(entity=>entity?.visible&&entity.kind==='actor')
      .flatMap(entity=>[entity.label,...entity.aliases||[]]).map(normalized)
      .flatMap(name=>name.startsWith('the ')?[name]:[name,'the '+name])])]
    .sort((a,b)=>b.length-a.length);
  const recipient=recipients.find(name=>object.startsWith(name+' '));
  if(recipient)object=object.slice(recipient.length).trim();
  const purpose=/\s+for\s+(.+)$/.exec(object)?.[1];
  object=object.replace(/\s+(?:to|for)\s+.+$/,'').replace(/\s+over$/,'').trim();
  const money=/^(?:(?:all|only|exactly|some|the|my|our|a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+){0,4}(?:crowns?|(?:gold\s+)?coins?|gold|money)$/;
  if(money.test(object))return ['lend','donate'].includes(verb[1])||purpose&&!/^(?:(?:the|his)\s+)?(?:toll|passage|crossing)$/.test(purpose)?['transfer']:['pay'];
  const physical=entities.filter(entity=>entity?.visible&&['item','object'].includes(entity.kind));
  const names=physical.flatMap(entity=>[entity.label,...entity.aliases||[]]).map(normalized);
  const bare=object.replace(/^(?:(?:the|a|an|some|my|our|your|his|her|their|this|that|these|those|own)\s+)+/,'');
  const known=names.some(name=>bare===name||bare.endsWith(' '+name)&&
    !/\b(?:of|about|regarding|concerning|on|for|with)\b/.test(bare.slice(0,-name.length)));
  // Hand/lend/donate with an unknown object remain unresolved. Only a public
  // physical object supplies the identity needed to prove this operation.
  return known?['transfer']:null;
}
function families(raw,{entities=[]}={}){
  const head=commandHead(raw);
  // An unresolved or coordinated duration activity is not literal payment or
  // item taking. Keep its full compound choice set for contextual planning.
  if(DURATION_ACTIVITY.test(head)||unresolvedPrefixedCompound(raw))return null;
  const readiness=readinessHeadCapability(head);
  const explicit=readiness?[readiness]:HEAD_FAMILIES.find(([pattern])=>pattern.test(head))?.[1]||transferFamilies(head,entities);
  const family=explicit?.includes('take')&&takesRoute(head)?['move']:explicit;
  // A posture-only operation would omit the explicitly requested placement.
  // Use the public cover catalog, not scene-specific sentence aliases. The
  // conceal operation establishes obstruction, never successful invisibility.
  const placement=family?.includes('crouch')?coverPlacementPhrase(raw):null;
  if(placement&&(explicitCoverTargets(raw,{entities}).length||
    /^(?:(?:the|a|some|my|this|that|current)\s+)*cover$/.test(placement)||/^(?:it|them|this|that|him|her)$/.test(placement)))return ['conceal'];
  // Deictic placement only selects the operation family. The existing typed
  // reference resolver must establish its public cover identity at execution;
  // an actor, unrelated object or unresolved pronoun cannot become local cover.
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
  // Complete readiness phrases deliberately do not absorb a coordinated
  // request. Recognize their first command here so the legacy adapter also
  // binds each subsequent operation to its own source, as v2 already does.
  const first=commandHead(raw).split(/;\s*|,\s*|\s+(?:and then|then|and|while)\s+/)[0];
  if(!families(raw)&&!readinessHeadCapability(first))return [raw];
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
  return !readinessHeadCapability(text)&&/^(?:stay|remain)\b/.test(text)&&! /\b(?:and|then|while)\b/.test(text);
}

// A bounded grammar for present restrictions, not a model-authored predicate
// language. The compiler resolves names/anchors against the public world.
const CONSTRAINT_NUMBER='(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\\d+(?:\\.\\d+)?)';
const CONSTRAINT_NUMBERS={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
export const TURN_SCOPE='(?:(?:during|throughout|for)\\s+(?:this(?: whole| entire)?|the whole|the entire)\\s+(?:turn|request)|(?:this(?: whole| entire)?|the whole|the entire)\\s+turn|in total|overall)';
const turnScopePattern=new RegExp('\\b'+TURN_SCOPE+'\\b','g');
const constraintNumber=text=>Object.hasOwn(CONSTRAINT_NUMBERS,text)?CONSTRAINT_NUMBERS[text]:Number(text);
const MONEY_RETENTION=/^(?:keep|retain)\s+(?:all\s+(?:of\s+)?)?my\s+(?:crowns?|coins?|money)$/;
function zeroMoneyRestriction(text){
  return MONEY_RETENTION.test(text)||/^(?:(?:do not|don't|never|will not|won't)\s+(?:spend|pay|give|hand over)|without\s+(?:spending|paying|giving|handing over))\s+(?:any\s+)?(?:(?:my|the)\s+)?(?:crowns?|coins?|money)$/.test(text);
}
function constraintHead(raw){
  const expanded=String(raw).replace(/^i['’]m\s+/i,'I am ').replace(/^we['’]re\s+/i,'We are ');
  return commandHead(expanded).replace(/^(?:am|are)\s+/,'')
    .replace(/^(staying|remaining|keeping|retaining|leaving)\b/,word=>({staying:'stay',remaining:'remain',keeping:'keep',retaining:'retain',leaving:'leave'})[word])
    .replace(/[.!?]+$/,'').replace(/\s+(?:for now|right now|now)$/,'').trim();
}
function excludedTarget(name,attention){
  return {type:'excludeTarget',name,attention,
    ...(/^(?:(?:all|any|the|these|those|known|available|current)\s+)*(?:paths|trails|roads|routes|exits|passages)$/.test(name)?{targetKind:'route'}:{})};
}
function parseConstraintFragment(raw){
  const text=constraintHead(raw);let match;
  if(/^(?:keep|hold)\s+(?:my|our)\s+(?:feet|legs|body|position)\s+(?:planted|still|in place)$/.test(text))
    return {type:'location',anchor:'here',stationary:true};
  if(/^(?:stay|remain)\s+(?:here|put|still|where i am|in (?:this|the same) (?:room|place|location))$/.test(text))
    return {type:'location',anchor:'here',stationary:/\b(?:put|still|where i am)\b/.test(text)};
  if(/^(?:stay|remain)\s+on\s+(?:this|the same|my current)\s+side$/.test(text))
    return {type:'location',anchor:'here',stationary:false};
  if(/^(?:stay|remain)\s+there$/.test(text))return {type:'location',anchor:'there',stationary:false};
  if((match=text.match(/^(?:stay|remain)\s+(?:in|inside|within|at)\s+(.+)$/)))
    return {type:'location',anchor:'named',name:match[1],stationary:false};
  if(/^(?:(?:do not|don't|never|will not|won't)\s+(?:move|go anywhere)|without moving)(?:\s+(?:off|from)\s+(?:this|the same|my current|our current)\s+(?:spot|place|position))?$/.test(text))
    return {type:'location',anchor:'here',stationary:true};
  if(/^(?:do not|don't|never|will not|won't)\s+(?:leave|exit)\s+(?:here|this (?:room|place|location)|the current (?:room|place|location))$/.test(text))
    return {type:'location',anchor:'here',stationary:false};
  if(/^(?:(?:do not|don't|never|will not|won't)\s+leave\s+(?:(?:my|the|this|current)\s+)?cover|without leaving\s+(?:(?:my|the|this|current)\s+)?cover|(?:stay|remain|keep)\s+(?:hidden|in cover))$/.test(text))
    return {type:'cover'};
  if((match=text.match(/^(?:stay|remain|keep(?: myself)?)\s+(standing|crouched|prone)$/)))return {type:'posture',posture:match[1]};
  if((match=text.match(/^(?:(?:do not|don't|never|will not|won't|not)\s+(crouch|stand(?: up)?|lie (?:down|flat|prone))|without\s+(crouching|standing(?: up)?|lying (?:down|flat|prone)))$/))){
    const action=match[1]||match[2];
    return {type:'forbidPosture',posture:/^crouch/.test(action)?'crouched':/^stand/.test(action)?'standing':'prone'};
  }
  if((match=text.match(new RegExp('^(?:spend|pay)\\s+(?:at most|no more than|up to)\\s+('+CONSTRAINT_NUMBER+')\\s+(?:crowns?|coins?)$'))))
    return {type:'maxSpend',amount:constraintNumber(match[1]),paymentHead:text.startsWith('pay ')};
  if((match=text.match(new RegExp("^(?:do not|don't|never|will not|won't)\\s+spend\\s+(?:more than|over)\\s+("+CONSTRAINT_NUMBER+')\\s+(?:crowns?|coins?)$'))))
    return {type:'maxSpend',amount:constraintNumber(match[1])};
  if(zeroMoneyRestriction(text))
    return {type:'maxSpend',amount:0};
  if((match=text.match(new RegExp('^(?:keep|retain)\\s+(?:at least\\s+)?('+CONSTRAINT_NUMBER+')\\s+(?:crowns?|coins?)$'))))
    return {type:'minimumGold',amount:constraintNumber(match[1])};
  if((match=text.match(/^(?:keep|hold)\s+(?:(?:my|our)\s+)?(?:(?:both|all)\s+)?(?:hands?|fingers?)\s+off\s+(.+)$/)))
    return excludedTarget(match[1],false);
  // These are bounded method restrictions, not extra actions or statements
  // to an NPC. Keeping eyes closed does not manufacture a visual observation;
  // forbidding close inspection still permits the explicitly requested peek.
  if(/^listening\s+only$/.test(text))return {type:'onlyAction',capabilities:['listen']};
  if(/^(?:(?:with|keep|leave)\s+)?(?:my|our)\s+eyes\s+(?:closed|shut)$/.test(text))
    return {type:'forbidAction',capabilities:['observe','peek','read'],targetIds:[]};
  if(/^(?:no|without)\s+(?:close|closer|detailed)\s+(?:examination|inspection)$/.test(text))
    return {type:'forbidAction',capabilities:['observe','read'],targetIds:[]};
  if(/^(?:(?:no|without)\s+reaching\s+in|(?:do not|don't|never|will not|won't)\s+reach\s+in)$/.test(text))
    return {type:'noncontact'};
  if((match=text.match(/^(?:leave|keep)\s+(.+?)\s+unlit$/)))
    return {type:'forbidAction',capabilities:['light'],name:match[1]};
  if((match=text.match(/^(?:(?:do not|don't|never|will not|won't)\s+(?:touch|handle|manipulate|move|alter|use|disturb)|without\s+(?:touching|handling|manipulating|moving|altering|using|disturbing))\s+(.+)$/))){
    // "Do not use the charm to unlock it" cancels the instrument-first
    // action, rather than naming an object called "charm to unlock it".
    const purpose=match[1].match(/\s+to\s+(.+)$/);
    if(purpose&&families(purpose[1]))return null;
    return excludedTarget(match[1],false);
  }
  if((match=text.match(/^(?:leave|keep)\s+(.+?)\s+(alone|untouched|undisturbed)$/)))
    return excludedTarget(match[1],match[2]==='alone');
  return null;
}
export function sourceConstraints(raw,{entities=[]}={}){
  const masked=normalized(outsideQuotes(raw));
  const explicitTurn=new RegExp('\\b'+TURN_SCOPE+'\\b').test(masked);
  const text=masked.replace(turnScopePattern,' ').replace(/^\s*[,;]\s*/,'')
    .replace(/(?:,\s*|\s+)(?:and then|then|and|while)\s*$/,'').trim();
  // Reuse the outer speech/future guard without asking it to parse constraints
  // recursively. Contents of a promise or report cannot author live rules.
  const form=sourceForm(raw,{entities},false);
  if(form&&form!=='cancel')return {constraints:[],complete:false,explicitTurn,body:text};
  const prefix=presentCommandPrefix(text);
  const parts=prefix.text.split(/\s*[,;]\s*(?:(?:and then|then|and|but|while)\s+)?|\s+(?:and then|then|and|but|while)\s+|\s+(?=without\b|with\s+(?:my|our)\s+eyes\s+(?:closed|shut)\b)/).filter(part=>part.trim());
  const constraints=prefix.constraints.map(value=>({...value,explicitTurn}));let complete=parts.length>0,permitted=true;
  for(const [index,part] of parts.entries()){
    // Bounded negative object and money restrictions remain meaningful after
    // an unfamiliar command. They do not assign it a positive method, target
    // or effect. The protected outer-form check above still excludes speech,
    // questions, promises and deferred conditions from authoring live rules.
    const parsed=parseConstraintFragment(part);
    const value=permitted||['excludeTarget','forbidAction','onlyAction','noncontact','posture','forbidPosture','location','cover'].includes(parsed?.type)||zeroMoneyRestriction(constraintHead(part))?parsed:null;
    if(value)constraints.push({...value,explicitTurn});
    else complete=false;
    if(index===0)permitted=!!value||!!families(part);
  }
  // A bounded offer to pay remains an action, not just a budget declaration.
  if(constraints.some(value=>value.paymentHead&&!explicitTurn))complete=false;
  // A standalone posture refusal retains ordinary cancellation semantics;
  // it does not become a prospective ban on a separately requested later act.
  // An attached refusal constrains its own action; explicit turn scope still
  // applies to every source through the shared restriction compiler.
  if(constraints.some(value=>value.type==='forbidPosture'))complete=false;
  return {constraints,complete,explicitTurn,body:text};
}


export {outsideQuotes,commandHead,families,protectedSource,splitKnownCommands,stayConstraint};

const ordinaryObjectName=value=>normalized(value).replace(/[.!?]+$/,'').trim()
  .replace(/^(?:(?:the|a|an|this|that|these|those|current)\s+)+/,'');
const objectOwner=entity=>entity.owner||(entity.id?.startsWith('inventory.')?'self':null);
const ownerPronouns={his:'him',her:'her',their:'them'};

// A possessive is part of the public object's identity, not a disposable
// determiner. Resolve its owner before matching objects or capabilities so an
// absent or ambiguous owner cannot be replaced with a convenient local item.
export function objectOwnership(entities,raw){
  let name=ordinaryObjectName(raw),owner=null,word=null,selfNamed=false;
  const carried=name.match(/\s+(?:(?:that|which)\s+)?(?:i(?:'m| am)|we(?:'re| are))\s+carrying$/);
  if(carried){owner='self';selfNamed=true;name=name.slice(0,carried.index).trim();}
  const pack=name.match(/\s+(?:in|inside|from|out of)\s+(?:my|our)\s+(?:own\s+)?(?:pack|backpack|bag|inventory)$/);
  if(pack){owner='self';selfNamed=true;name=name.slice(0,pack.index).trim();}
  const personal=name.match(/^(my|our)\s+(?:own\s+)?/);
  const possessive=!personal&&name.match(/^(his|her|their|[\p{L}][\p{L}\p{N} -]*'s)\s+(?:own\s+)?/u);
  if(personal){owner='self';selfNamed=true;word=personal[1];name=name.slice(personal[0].length);}
  else if(possessive){
    word=possessive[1];name=name.slice(possessive[0].length);
    const ownerName=word.replace(/'s$/,''),pronoun=ownerPronouns[word];
    const owners=entities.filter(entity=>entity.visible!==false&&['actor','body'].includes(entity.kind)&&
      (pronoun?entity.pronouns?.includes(pronoun):[entity.label,...entity.aliases||[]].some(alias=>normalized(alias)===ownerName)));
    if(owners.length!==1)return {name:ordinaryObjectName(name),owner:null,word,selfNamed,explicit:true,
      status:owners.length?'ambiguous':'missing'};
    if(owner&&owner!==owners[0].id)return {name:ordinaryObjectName(name),owner:null,word,selfNamed,explicit:true,status:'ambiguous'};
    owner=owners[0].id;
  }
  return {name:ordinaryObjectName(name),owner,word:word||(selfNamed?'my':null),selfNamed,
    explicit:!!owner,status:owner?'resolved':'none'};
}

// Exact restrictions and negative object mentions share the same alias and
// ownership binding. The inexact form is only for an already recognized
// whole-turn action refusal; each alias keeps its immediately attached owner.
export function namedObjectTargets(entities,raw,{exact=true,allowRoutes=false}={}){
  const text=normalized(raw),matches=[];
  const identity=exact?objectOwnership(entities,text):null;
  if(identity&&['missing','ambiguous'].includes(identity.status))return {status:identity.status,targetIds:[],explicitOwner:true};
  const escapeName=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const ownerNames=entities.filter(entity=>entity.visible!==false&&['actor','body'].includes(entity.kind))
    .flatMap(entity=>[entity.label,...entity.aliases||[]]).filter(Boolean).map(normalized).sort((a,b)=>b.length-a.length);
  let explicitOwner=!!identity?.explicit||!exact&&/\b(?:my|our|his|her|their|[\p{L}-]+'s)\s+/u.test(text),unresolvedOwner=null;
  for(const entity of entities){
    if(entity.visible===false||['context','scene','environment','self'].includes(entity.kind)||entity.kind==='route'&&!allowRoutes)continue;
    for(const alias of entity.aliases||[]){
      const name=ordinaryObjectName(alias);if(!name)continue;
      const occurrences=exact?(identity.name===name?[{index:0,0:name}]:[]):
        [...text.matchAll(new RegExp('(?<![\\p{L}\\p{N}_])'+escapeName(name)+'(?![\\p{L}\\p{N}_]|\'s\\b)','gu'))];
      for(const occurrence of occurrences){
        let binding=identity;
        if(!exact){
          const before=text.slice(0,occurrence.index),after=text.slice(occurrence.index+occurrence[0].length);
          const knownOwner=ownerNames.find(owner=>new RegExp('(?:^|[^\\p{L}\\p{N}_])'+escapeName(owner)+"'s\\s+(?:own\\s+)?$",'u').test(before));
          const prefix=knownOwner?knownOwner+"'s ":before.match(/\b((?:my|our|his|her|their|[\p{L}-]+'s)\s+(?:own\s+)?)$/u)?.[1]||'';
          const suffix=after.match(/^\s+(?:in|inside|from|out of)\s+(?:my|our)\s+(?:own\s+)?(?:pack|backpack|bag|inventory)\b/)?.[0]||'';
          binding=objectOwnership(entities,prefix+name+suffix);
        }
        explicitOwner ||= binding.explicit;
        if(['missing','ambiguous'].includes(binding.status)){unresolvedOwner=binding.status;continue;}
        if(binding.owner&&objectOwner(entity)!==binding.owner)continue;
        matches.push({id:entity.id,length:name.length});
      }
    }
  }
  if(unresolvedOwner)return {status:unresolvedOwner,targetIds:[],explicitOwner:true};
  const longest=Math.max(0,...matches.map(match=>match.length));
  const targetIds=[...new Set(matches.filter(match=>match.length===longest).map(match=>match.id))];
  return {status:targetIds.length===1?'resolved':targetIds.length>1?'ambiguous':unresolvedOwner||'missing',targetIds,explicitOwner};
}

export function explicitExcludedTargets(raw,entities){
  const text=normalized(outsideQuotes(raw)),nouns=[];
  for(const match of text.matchAll(/\bnot\s+([^,;.!?]+)|\bleav(?:e|ing)\s+([^,;.!?]+?)\s+alone\b/g)){
    nouns.push((match[1]||match[2]).trim());
  }
  return [...new Set(nouns.flatMap(noun=>namedObjectTargets(entities,noun,{allowRoutes:true}).targetIds))];
}

// Unlike commandHead (a family hint), recognition for a direct action must
// consume the entire command. Never strip unknown tools, modifiers or quotes.
export function directCommand(raw){
  if(outsideQuotes(raw)!==raw)return '';
  return normalized(raw).replace(/\s+/g,' ').replace(/[.!]+$/,'')
    .replace(/^(?:and then|then),? /,'').replace(/^please /,'')
    .replace(/^(?:i|we) /,'').replace(/^(?:want to|try to|attempt to|decide to|choose to) /,'')
    .replace(/^(?:(?:please|just|only|carefully|cautiously|quickly|slowly|quietly|briefly|closely) ){1,3}/,'');
}

// Directions expressed by a landmark use only an authored route association.
// A named sound without one does not permit travel to a more convenient exit.
function directedRoute(entities,name){
  const names=[ordinaryObjectName(name)];
  const sound=names[0].replace(/^(?:sound of (?:the )?|ringing |tolling )/,'').replace(/s$/,'');
  const routes=new Set();
  for(const entity of entities){
    if(!entity.visible||!(entity.kind==='route'||entity.routeTarget))continue;
    const terms=entity.kind==='sound'?[...names,sound]:names;
    if([entity.label,...entity.aliases||[]].some(alias=>terms.includes(ordinaryObjectName(alias))))
      routes.add(entity.routeTarget||entity.id);
  }
  const [target]=routes;
  return routes.size===1&&entities.some(e=>e.visible&&e.id===target&&e.capabilities?.includes('move'))?target:null;
}

// A method or purpose can put the operative noun somewhere other than the
// direct-object slot. Bind that noun once for both the interpreter and the
// admission checks. This is a proposal only. No text is removed from the
// saved source, the method check or the turn's constraint compiler.
export function directedOperation(raw,entities){
  const head=directCommand(raw);
  if(!head||/[,;?]|\b(?:and|or|then|while|but|unless|except|later|tomorrow)\b/.test(head))return null;
  const travel=/^(?:go|move|walk|follow|travel|enter|return|approach|head|rush|hurry|dash|sprint|race|run|bolt) (?:back )?(?:(?:to|towards?|into|for) )?(.+)$/.exec(head);
  if(travel){
    const target=directedRoute(entities,travel[1]);
    return target?{capability:'move',target}:null;
  }
  if(/^(?:look|peek|peer|peep|poke|stick|lean|tilt) (?:(?:my|our) heads? )?(?:out )?(?:around|round|past|over) (?:the |this |that )?(?:corner|edge)$/.test(head))
    return {capability:'peek',target:'here'};
  const identify=/^(?:(?:look|turn|turn around|turn back) to )?see (?:(?:what|who)(?:'s| is| was)? (?:making|made|caused|causing|produced|producing)|(?:the )?(?:source|cause) of) (.+?)(?: behind (?:me|us))?$/.exec(head);
  const purpose=/^(?:inspect|look at|examine|study|check|investigate|observe) (.+?) to (?:see|check|learn|find out|figure out|determine) (?:if|whether|how) (.+)$/.exec(head);
  const sight=/^(look|peer|peek|watch|gaze) (?:through|between) (.+?)(?: without (?:touching|disturbing|moving|handling) (.+))?$/.exec(head);
  if(!identify&&!purpose&&!sight)return null;
  const name=identify?.[1]||purpose?.[1]||sight[2];
  const candidates=namedObjectTargets(entities,name).targetIds.map(id=>entities.find(e=>e.id===id))
    .filter(e=>e.kind!=='cover'&&(!identify||e.kind==='sound'));
  if(candidates.length!==1)return null;
  const [entity]=candidates;
  if(sight){
    // Looking through a gap permits sight, looking through a pack can mean
    // rummaging. Only interpret a public aperture or spaced group directly.
    if(!/\b(?:gaps?|openings?|slits?|cracks?)\b/.test(name)&&
      !(entity.kind==='object'&&entity.referenceNumber==='plural'))return null;
    if(sight[3]&&!/^(?:it|them)$/.test(sight[3])&&!namedObjectTargets(entities,sight[3]).targetIds.includes(entity.id))return null;
  }
  return {capability:['peer','peek'].includes(sight?.[1])?'peek':'observe',target:entity.id};
}

// An open call addresses whoever can hear it at execution time. It is
// speech, never a request to select an NPC or enact a conversation reward.
export function isLocalCall(raw){
  const spoken=outsideQuotes(raw).trim().replace(/,\s*$/,'');
  const head=directCommand(spoken);
  // Named calls keep the address slot consumed by explicitSpeechRecipients.
  // A quoted command is speech content, never a second physical operation.
  if(/^(?:call(?: out)?|shout(?: out)?|yell(?: out)?) to (?:mara|gorren|(?:the )?(?:hunter|ogre))$/.test(head))
    return !/\b(?:try|want|attempt|choose|decide) to\b/i.test(spoken);
  return /^(?:call out|shout(?: out)?|yell(?: out)?|hail)(?: (?:hello|a greeting|a challenge))?(?: (?:to|at) (?:whoever|anyone|someone|everybody|everyone)(?: (?:is |might be )?(?:there|here|nearby|around|within earshot))?)?$/.test(head);
}

export const SOURCE_DISPOSITIONS=Object.freeze(['attempt','question','statement','promise','conditional','cancel','constraint','clarify']);
export const MAX_SOURCE_CLAUSES=8;
const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);

function sourceHead(raw,entities){
  let head=normalized(outsideQuotes(raw)).replace(/^(?:and then|then),?\s+/,'');
  head=head.replace(new RegExp('^'+TURN_SCOPE+'\\b\\s*,?\\s*'),'');
  head=presentCommandPrefix(head).text;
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
const QUESTION_HEAD=/^(?:(?:where|what|who|whose|which|why|how|explain|describe|summarize|list|tell me|show me|give me a (?:list|summary|rundown))\b|(?:can|could|would|should|may|might|is|are|was|were|do|does|did|have|has|had|will)\s+(?:i|you|we|he|she|it|they|there)\b)/;
function recallHead(head){
  return /^(?:what did (?:i|we)|when did (?:i|we)|did (?:i|we)|have (?:i|we)|do you remember|remind me|recall|my promises?)\b/.test(head)||
    QUESTION_HEAD.test(head)&&/\b(?:promises?|promised|pledges?|pledged|swear|swore|sworn|commitments?|(?:my|our) word|remember|earlier|yesterday)\b/.test(head);
}

export function isRecallQuestion(raw,{entities=[]}={}){return recallHead(sourceHead(raw,entities));}

function descriptiveContextHead(raw){
  // A neutral description is player-supplied context, not delivered speech or
  // authority to establish a fact. Do not remove a vocative or speech verb.
  let text=normalized(outsideQuotes(raw)).replace(/^(?:and then|then),?\s+/,'');
  text=presentCommandPrefix(text).text;
  if(/\?$/.test(text))return null;
  // These are third-person subject/predicate forms, not sensory commands.
  // Their appearance or inference is context; it cannot establish new canon.
  return /^(there|it|this|that|these|those|he|she|they|(?:the|a|an|this|that|these|those|my|our|his|her|their)\s+[^,;.!?]+?)\s+(?:is|are|was|were|looks?|seems?|appears?|sounds?|smells?|feels?|(?:must|may|might|could|should|would|will)\s+be)\s+(\S[^;.!?]*)/.exec(text);
}
export function isDescriptiveContext(raw){return !!descriptiveContextHead(raw);}

// Neutral descriptions supply conversational attention to existing public
// subjects, never facts, speech, or a changed saved focus. A group preserves
// ambiguity; [] explicitly blocks substitution for an unknown named subject.
export function descriptiveContextReferences(raw,{entities=[]}={}){
  const match=descriptiveContextHead(raw);if(!match)return null;
  const subject=match[1];
  if(/^(?:there|it|this|that|these|those|he|she|they)$/.test(subject))return null;
  const refs=[];
  for(const name of subject.split(/\s+(?:and|or)\s+/)){
    const matched=namedObjectTargets(entities,name,{allowRoutes:true});
    if(!matched.targetIds.length)return [];
    const candidates=matched.targetIds.map(id=>entities.find(entity=>entity.id===id)).filter(Boolean);
    const specific=candidates.filter(entity=>entity.kind!=='cover'&&entity.kind!=='route');
    const filtered=candidates.filter(entity=>
      !(entity.kind==='cover'&&specific.length===1)&&
      !(entity.kind==='route'&&specific.some(other=>other.routeTarget===entity.id)));
    refs.push(...filtered.map(entity=>entity.id));
  }
  return [...new Set(refs)];
}

function reportedCommandBoundary(raw,{entities=[]}={}){
  const masked=outsideQuotes(raw);
  for(const match of masked.matchAll(/,\s*(?:(?:and then|then|and)\s+)?|\s+(?:and then|then|and)\s+/gi)){
    const next=raw.slice(match.index+match[0].length);
    if(families(next,{entities})||/^,\s*(?:and\s+)?then\s+$/i.test(match[0])&&independentCommandTail(next,{entities}))return true;
  }
  return false;
}

// Parse the outer word-giving idiom once for both source protection and
// recipient binding. A name inside the promised contents is never an address.
// The recipient after "word to" can instead be an infinitive, so the caller
// must resolve that optional slot rather than treating any later name as one.
const WORD_MODIFIERS='(?:(?:hereby|now|[a-z]+ly)\\s+){0,3}';
const wordGivingHead=new RegExp('^(?:i|we)\\s+'+WORD_MODIFIERS+'(give|gave|(?:am|are|was|were)\\s+'+WORD_MODIFIERS+'(?:not\\s+)?giving|(?:have|had)\\s+(?:not\\s+)?given|(?:will|shall)\\s+'+WORD_MODIFIERS+'(?:not\\s+)?give|(?:am|are)\\s+(?:not\\s+)?going\\s+to\\s+give|(?:plan|intend)\\s+to\\s+give)\\s+','i');
function wordContentKind(tail,kind){
  const text=tail.trim();
  // A temporal phrase before the content defers the declaration itself.
  // Once "that", a colon or an infinitive starts the content, its future
  // times and coordinated actions belong to the promise and stay intact.
  if(/^(?:later|tomorrow|next time|eventually|after|once|when|until)\b/i.test(text))return kind==='promise'?'conditional':kind;
  return !text||/^[.:,!]/.test(text)||/^(?:that|(?:not\s+)?to)\b/i.test(text)||/^(?:i|we)(?:'ll|\s+will)\b/i.test(text)?kind:null;
}
export function wordCommitmentForm(raw){
  let text=outsideQuotes(String(raw??'')).replace(/[’‘]/g,"'").trim()
    .replace(/^(?:and then|then),?\s+/i,'').replace(/^please\s+/i,'')
    .replace(/^i'm\b/i,'I am').replace(/^we're\b/i,'We are')
    .replace(/^(i|we)'ve\b/i,'$1 have').replace(/^(i|we)'ll\b/i,'$1 will')
    .replace(/\b(are|is|was|were|have|had)n't\b/gi,'$1 not').replace(/\bwon't\b/gi,'will not');
  const deferred=/^(?:later|tomorrow|next time|eventually),?\s+/i.exec(text);
  if(deferred)text=text.slice(deferred[0].length);
  const giving=wordGivingHead.exec(text);
  let kind,recipientSlot=null,recipientRequired=false,tail;
  if(giving){
    const object=/^(?:(.{1,96}?)\s+)?(?:my|our)\s+word(?:\s+of\s+honou?r)?\b(.*)$/i.exec(text.slice(giving[0].length));
    if(!object)return null;
    const verb=normalized(giving[1]);
    kind=/^(?:gave|was|were|have|had)\b/.test(verb)?'statement':/\bnot\b/.test(verb)?'cancel':
      /^(?:will|shall|plan|intend)\b|\bgoing to\b/.test(verb)?'conditional':'promise';
    if(object[1]){recipientSlot=object[1].replace(/^to\s+/i,'').trim();recipientRequired=true;}
    tail=object[2];
    if(!recipientSlot){const address=/^\s+to\s+(.+)$/i.exec(tail);if(address)recipientSlot=address[1];}
  }else{
    const nominal=/^(?:my|our)\s+word\s+to\s+([^,:;.!?]{1,96}?)(?=\s*(?:[:,.!?]|$)|\s+(?:is|was|will|would|shall|isn't|wasn't)\b)(.*)$/i.exec(text);
    const possession=/^you\s+(have(?:\s+not)?|had|(?:will|shall)\s+(?:not\s+)?have|(?:do not|don't)\s+have)\s+(?:my|our)\s+word(?:\s+of\s+honou?r)?\b(.*)$/i.exec(text);
    if(nominal){
      recipientSlot=nominal[1].trim();recipientRequired=true;tail=nominal[2].trim();
      const tense=/^(is not|was not|was|(?:will|would|shall)\s+(?:not\s+)?be|is)\b\s*/i.exec(tail);
      kind=tense?/^was\b|^wasn't\b/i.test(tense[1])?'statement':/\bnot\b|n't\b/i.test(tense[1])?'cancel':/^(?:will|would|shall)\b/i.test(tense[1])?'conditional':'promise':'promise';
      if(tense)tail=tail.slice(tense[0].length);
    }else if(possession){
      kind=/^had$/i.test(possession[1])?'statement':/\bnot\b|\bdon't\b/i.test(possession[1])?'cancel':/^(?:will|shall)\b/i.test(possession[1])?'conditional':'promise';
      tail=possession[2];
    }else return null;
  }
  kind=wordContentKind(tail,kind);
  if(!kind)return null;
  return {kind:deferred&&kind==='promise'?'conditional':kind,recipientSlot,recipientRequired};
}

// These are narrow outer-form constraints, not a natural-language intent
// classifier. A keyword inside a promise, quote, report or physical command
// cannot hard-lock the entire source to a different discourse act. Unknown
// wording remains model-interpreted; it never inherits a legacy keyword guess.
function sourceForm(raw,{entities=[]}={},includeConstraints=true){
  const head=sourceHead(raw,entities);
  if(!head)return 'statement';
  const personal=head.replace(/^please\s+/,'').replace(/^(?:i|we)\s+(?:(?:hereby|now|[a-z]+ly)\s+)*/,'');
  // A complete present restriction has a stable engine meaning even when
  // phrased negatively. Speech, questions and future contents cannot parse as
  // this bounded grammar and continue through their protected outer forms.
  if(includeConstraints&&!/\?$/.test(head)&&sourceConstraints(raw,{entities}).complete)return 'constraint';
  if(/^(?:(?:am|are)\s+)?(?:don't|do not|never|won't|will not|refuse|avoid|not)\b/.test(personal)||
    /^(?:decide|choose|intend|want|mean|plan|prefer)\s+not\b/.test(personal))return 'cancel';
  if(/\?$/.test(head)||QUESTION_HEAD.test(head)||NOUN_QUESTION_HEAD.test(head)||recallHead(head))return 'question';
  if(/^(?:promise|pledge|swear)\b/.test(personal))return 'promise';
  if(isLocalCall(raw))return 'statement';
  const wordCommitment=wordCommitmentForm(head);
  if(wordCommitment)return wordCommitment.kind;
  if(/^(?:say|report|admit|claim\s+(?:that|to)|lie(?!\s+(?:down|flat|prone)\b))\b/.test(personal)||
    /^tell\b/.test(personal)&&(!families(head)?.includes('tell_story')||/["“]/.test(raw))||
    /^(?:i|we)\s+(?:promised|pledged|swore|said|reported|admitted|claimed|told)\b/.test(head))
    // An unquoted coordinated command after a report may be reported content
    // or a second instruction. Do not turn it into action or silently record
    // it as speech. Quoted content is masked; present promises retain their
    // promised sequence because that outer form was recognized above.
    return reportedCommandBoundary(raw,{entities})?'clarify':'statement';
  if(/^(?:i\s+)?ask\b[^;.!?]*\b(?:if|whether|can|could|would|should|how)\b/.test(head)||
    /^(?:(?:i|we)\s+)?(?:(?:am|are)\s+)?(?:(?:only|just|merely|[a-z]+ly)\s+)*(?:wonder|wondering|consider|considering|contemplate|contemplating|imagine|imagining|pretend|pretending|suppose|thinking about|think about|planning to|was going to|maybe|perhaps|might|could|would)\b/.test(head))return 'question';
  if(/^(?:if|unless)\b/.test(head)||/^(?:when|once|until)\b[^;.!?]*,/.test(head)||
    /^(?:i|we)\s+(?:will\s+)?(?:plan|intend)\s+to\b/.test(head)||
    /^(?:i|we)\s+(?:will\s+)?(?:decide|choose)\s+(?:about|whether)\b/.test(head)||
    /^(?:i|we)\s+(?:will\b|(?:decide|choose)\s+to\b)/.test(head)&&/\b(?:later|tomorrow|next time|eventually|after|once|when|until)\b/.test(head)&&! /\bnow\b/.test(head)||
    /\b(?:if|unless)\b/.test(head)&&! /\b(?:look|peek|peer|inspect|check|observe|examine|study)\b.*\b(?:to see|to check) if\b/.test(head))return 'conditional';
  if(/^when\b/.test(head))return 'question';
  if(isDescriptiveContext(raw))return reportedCommandBoundary(raw,{entities})?'clarify':'statement';
  // The legacy route adapter must not choose the first exit in an unresolved
  // alternative, or move before an explicitly deferred prerequisite.
  const choice=/^(.+?) (or|after|once|when) (.+)$/.exec(head);
  if(choice&&directedOperation(choice[1],entities)?.capability==='move')
    return choice[2]==='or'?'clarify':'conditional';
  // Quoted commands need an unquoted, explicit primary action to authorize a
  // physical step. A reported voice or inscription is statement/clarification.
  if(/["“”]/.test(raw)&&!families(raw))return 'statement';
  return null;
}
export function classifySourceForm(raw,options={}){return sourceForm(raw,options);}

function independentCommandTail(raw,{entities=[],allowAmbiguousTense=false}={}){
  const text=outsideQuotes(raw).trim(),head=commandHead(text);
  if(!head||classifySourceForm(text,{entities})||stayConstraint(text))return false;
  // A new explicit player subject or known imperative supplies a present
  // command. Otherwise accept only a bare, untensed verb-shaped restart; the
  // model must still interpret that unfamiliar verb and bind its target.
  if(/^(?:please\s+)?(?:i|we)\s+/i.test(text))return true;
  if(/^(?:to|that|because|after|before|when|once|until|if|unless|the|a|an|my|our|your|his|her|its|their|he|she|it|they|there|here|was|were|had|did|went|saw|took|gave|made|said|told|paid|left|came|ran|ate|drank|stood|sat|could|would|should|might|may|can|will|shall)\b/.test(head))return false;
  // These forms can be reported past events as well as imperatives. A new
  // sentence or an explicit player subject is needed to disambiguate them.
  if(!allowAmbiguousTense&&/^(?:read|cut|put|hit|set|hurt|let|cost|shut)\b/.test(head))return false;
  if(families(text,{entities}))return true;
  const first=/^([a-z]+)\s+\S/.exec(head)?.[1];
  return !!first&&!/(?:ed|ing|[^s]s)$/.test(first);
}

function independentProtectedSequence(prefix,next,{entities=[]}={}){
  const head=sourceHead(prefix,entities);
  if(QUESTION_HEAD.test(head)||recallHead(head)){
    // Only a clear recall request has a bounded end here. Other questions may
    // govern the complete coordinated sequence: "How do I inspect, then open"
    // and "What happens when I inspect, then open" authorize neither action,
    // even when written with a full stop. A question mark already supplies an
    // unambiguous independent sentence boundary in the general splitter.
    if(!/^(?:remind me\s+(?:what|which|who|where)|recall\s+(?:what|which|my|our)|do you remember\s+(?:what|which))\b/.test(head)||
      /\b(?:can|could|would|should|may|might|will|shall|how|when|once|until|after|before|unless)\b/.test(head))return false;
    if(!independentCommandTail(next,{entities,allowAmbiguousTense:true}))return false;
    // "Remind me to open it, then leave" is one remembered/deferred sequence.
    // Information retrieval followed by a new imperative is a separate act.
    if(/^(?:remind me|recall)\s+to\b/.test(head)||/\b(?:if|whether)\b/.test(head))return false;
    const infinitive=/\bto\s+(.+)/i.exec(outsideQuotes(prefix));
    if(!infinitive)return true;
    const recipient=normalized(infinitive[1]).replace(/[,;.!?]+$/,'').trim();
    return entities.some(entity=>entity?.kind==='actor'&&[entity.label,...entity.aliases||[]].some(name=>normalized(name)===recipient))||
      /^[\p{Lu}][\p{L}\p{M}'’-]*[.!?]?$/u.test(infinitive[1].trim());
  }
  if(!independentCommandTail(next,{entities}))return false;
  // An addressed, present instruction to tell someone a finite claim can be
  // followed by an independent imperative. Generic reports, quoted contents,
  // past speech, promises and "tell NAME to ..." retain their speech scope.
  const original=outsideQuotes(prefix).trim().replace(/^please\s+/i,'');
  const speech=/^(?:(i|we)\s+)?tell\s+(.+?)\s+(?:that\s+(.+)|((?:i|we|you|he|she|it|they)\s+.+))$/i.exec(original);
  if(!speech||/["“”‘’]/.test(prefix)||/\bto\s*$/i.test(speech[2]))return false;
  const content=(speech[3]||speech[4]).trim(),plain=normalized(content);
  if(/\b(?:promise[sd]?|pledge[sd]?|swear|swore|intend[sd]?|plan[sn]?|going to|will|would|shall)\b/.test(plain)||/\bto\s+[a-z]/.test(plain))return false;
  if(!speech[1])return true;
  // A finite past claim cannot share its tense with a bare present imperative.
  // This also works for lowercase names and noun subjects; capitalization is
  // not required to distinguish an already completed claim from a new act.
  if(/^.+?\s+(?:(?:already|just|previously|earlier|recently)\s+)*(?:was|were|had|did|went|saw|took|gave|made|said|told|paid|left|came|ran|ate|drank|stood|sat|[a-z]+ed)\b/.test(plain))return true;
  // A bare imperative cannot share a named singular subject's finite verb.
  // First-person/plural reported sequences remain ambiguous and protected.
  const actor=entities.some(entity=>entity?.kind==='actor'&&[entity.label,...entity.aliases||[]].some(name=>
    new RegExp('^(?:the\\s+)?'+escaped(normalized(name))+'\\s+(?!and\\b)').test(plain)));
  return actor||/^(?:he|she|it)\s+/i.test(content)||
    /^(?!The\b|A\b|An\b|I\b|We\b|They\b|You\b)[\p{Lu}][\p{L}\p{M}'’-]*\s+(?!and\b)/u.test(content);
}

const NOUN_QUESTION_HEAD=/^(?:is|are|was|were|does|did|has|had|can|could|would|should|will)\s+(?:the|this|that|these|those|my|our|your|his|her|its|their)\s+\S/;
const independentQuestionHead=head=>QUESTION_HEAD.test(head)||NOUN_QUESTION_HEAD.test(head)||recallHead(head);
function independentQuestionPair(prefix,next,{entities=[]}={}){
  const before=sourceHead(prefix,entities),after=sourceHead(next,entities);
  if(!independentQuestionHead(before))return false;
  if(classifySourceForm(next,{entities})!=='question')return false;
  // A repeated question head opens a second information request. The bounded
  // noun-subject inversion here excludes imperatives such as "have a look".
  return independentQuestionHead(after);
}

function independentInformationTail(prefix,next,{entities=[]}={}){
  if(classifySourceForm(prefix,{entities})||classifySourceForm(next,{entities})!=='question')return false;
  const head=sourceHead(next,entities);
  return QUESTION_HEAD.test(head)&&(!!families(prefix,{entities})||independentCommandTail(prefix,{entities}));
}

/** Semantic view only; immutable source ranges and saved speech stay exact. */
export function sourceClauseContent(source,next){
  const text=source.text;
  if(!next||source.end!==next.start)return text;
  const suffix=/(?:,\s*(?:(?:and then|then|and|while)\s*)?|;\s*|\s+(?:and then|then|and|while)\s*)$/i.exec(text);
  // An apparent separator inside an unfinished quote remains quoted data.
  if(!suffix||outsideQuotes(text).slice(suffix.index)!==suffix[0])return text;
  return text.slice(0,suffix.index).trimEnd();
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
    if(cut<raw.length&&families(masked.slice(cut),{entities}))cuts.push(cut);
  }
  cuts.push(raw.length);
  cuts.sort((a,b)=>a-b);
  const boundaries=[0];
  for(let index=0;index<cuts.length-1;index++){
    const start=cuts[index],end=cuts[index+1];
    const local=masked.slice(start,end),unresolvedCompound=unresolvedPrefixedCompound(raw.slice(start,end));let previous=0;
    for(const match of local.matchAll(/,\s*(?:(?:and then|then|and|while)\s+)?|\s+(?:and then|then|and|while)\s+/gi)){
      const prefix=raw.slice(start+previous,start+match.index),next=raw.slice(start+match.index+match[0].length,end);
      // An introductory recall cue or a locative relative clause
      // contributes to one question. Keep its exact comma and range with
      // that question. A second complete question still gets its own slot.
      if(/^,\s*$/.test(match[0])&&
        /^(?:remind me|tell me|where (?:it|he|she|they|the deer) (?:was|were) (?:standing|sitting|hiding|lying)(?: (?:just now|earlier|a (?:moment|second|minute) ago))?)$/i.test(prefix.trim())&&
        independentQuestionHead(sourceHead(next,entities))&&classifySourceForm(next,{entities})==='question')continue;
      const guard=classifySourceForm(raw.slice(start+previous,end),{entities});
      const speech=/^(?:call out|shout|yell|hail|say|report|promise|pledge|swear)\b/.test(commandHead(next));
      // Once a direction is complete an unknown coordinated predicate still
      // needs interpretation. Splitting it prevents a legacy move from
      // executing the known prefix and silently dropping the rest.
      const continuation=/\b(?:and|then)\b/i.test(match[0])&&directedOperation(prefix,entities)?.capability==='move';
      const knownNext=continuation||speech||isLocalCall(next)||families(next,{entities})&&!stayConstraint(next);
      const regionHead=part=>/^(?:probe|sound|test|show|display|present|turn (?:the )?(?:bronze )?wheel|use .+ to (?:probe|sound|test)|ask (?:mara|the hunter) for (?:a |the )?rope)\b/.test(directCommand(part));
      const joined=/\b(?:and|then)\b/i.test(match[0]);
      const knownCommands=!guard&&!unresolvedCompound&&(
        families(prefix,{entities})&&(knownNext||joined&&regionHead(next))||joined&&regionHead(prefix));
      const leadingRestriction=sourceConstraints(prefix,{entities}).complete&&knownNext;
      const restarted=/^,\s*(?:and\s+)?then\s+$/i.test(match[0])&&independentProtectedSequence(prefix,next,{entities});
      const questions=/^(?:,\s*(?:and\s+)?|\s+and\s+)$/i.test(match[0])&&independentQuestionPair(prefix,next,{entities});
      const information=/^(?:,\s*)?(?:and\s+)?then\s+$/i.test(match[0].trimStart())&&independentInformationTail(prefix,next,{entities});
      if(knownCommands||leadingRestriction||restarted||questions||information){
        previous=match.index+match[0].length;
        boundaries.push(start+previous);
      }
    }
    boundaries.push(end);
  }
  const ranges=[...new Set(boundaries)].sort((a,b)=>a-b),result=[];
  for(let index=0;index<ranges.length-1;index++){
    const start=ranges[index],end=ranges[index+1],text=raw.slice(start,end);
    const previous=result.at(-1);
    // A verbless amount/recipient specification can finish the preceding
    // payment request. It is not a second action merely because of a period.
    // Keep every byte together for amount, recipient and restriction checks.
    if(previous&&!previous.guard&&singlePaymentPurpose(previous.text,{entities})&&nominalPaymentDetail(text,{entities})){
      previous.end=end;previous.text=raw.slice(previous.start,end);
      previous.guard=classifySourceForm(previous.text,{entities});previous.families=['pay'];
    }else{
      const guard=classifySourceForm(text,{entities});
      let family=families(text,{entities});
      // A complete, owned preparation command can head one compound source.
      // Do not let the model relabel that source as a statement to drop both
      // acts. Subsequent slots still retain their independent capabilities.
      if(!guard&&!family){
        const first=text.split(/[,;]|\s+(?:and|then|while)\s+/i)[0];
        if(/^(?:ready|draw|wield|unsheathe|raise)\b/.test(directCommand(first))&&catalogReadinessFamily(first,entities))
          family=['ready'];
      }
      result.push({id:'s'+result.length,start,end,text,guard,families:family});
    }
  }
  if(result.length>MAX_SOURCE_CLAUSES)throw new RangeError('The request has more than '+MAX_SOURCE_CLAUSES+' source clauses. Split it into shorter turns; nothing has been carried out.');
  return result;
}

function nominalPaymentDetail(raw,{entities=[]}={}){
  if(/["“”]/.test(raw)||classifySourceForm(raw,{entities}))return false;
  const parts=normalized(raw).replace(/[.!?]+$/,'').split(/\s*,\s*(?:(?:and|but|while)\s+)?|\s+(?:and|but|while)\s+/);
  const match=new RegExp('^(?:(?:only|exactly)\\s+)?('+CONSTRAINT_NUMBER+')\\s+(?:crowns?|coins?)(?:\\s+(?:to|for)\\s+(.+))?$').exec(parts[0]);
  if(!match)return false;
  if(match[2]&&!entities.some(entity=>entity.visible!==false&&entity.kind==='actor'&&
    [entity.label,...entity.aliases||[]].some(alias=>ordinaryObjectName(alias)===ordinaryObjectName(match[2]))))return false;
  return parts.slice(1).every(part=>sourceConstraints(part,{entities}).complete);
}

function singlePaymentPurpose(raw,{entities=[]}={}){
  const head=commandHead(raw).replace(/[.!?]+$/,'').trim();
  // Grouping is only syntax repair for an already stated payment. Unknown
  // independent activities must keep their own required source, even beside
  // an amount. A coordinated action is likewise not one nominal specification.
  if(/[,;]|\b(?:and|then|while|but)\b/.test(head))return false;
  if(families(raw,{entities})?.includes('pay'))return true;
  return /^(?:cover|settle|foot|satisfy|meet|discharge)\s+(?:(?:the|his|her|my|our|this|that)\s+)?(?:toll|fare|fee|bill|charge|cost|payment|debt|demand)$/.test(head);
}

export function sourceDispositionOptions(source){
  if(source.guard)return source.guard==='clarify'?['clarify']:[source.guard,'clarify'];
  return source.families?['attempt','clarify']:SOURCE_DISPOSITIONS.filter(mode=>mode!=='constraint');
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
    if(!sourceDispositionOptions(source).includes(plan.clauses[source.id]))return {allowed:false,code:'source_disposition',sourceId:source.id,reason:'An explicit requested action cannot be dropped or a protected clause turned into an action.'};
  }
  const byId=new Map(sources.map(source=>[source.id,source])),used=new Set(),counts=new Map();
  const slotsById=new Map(sources.map(source=>[source.id,sourceActionSlots(source,{entities:context.entities||[]})]));let previous=-1;
  for(const step of plan.steps||[]){
    const source=byId.get(step.source),index=sources.indexOf(source);
    if(!source||plan.clauses[source.id]!=='attempt')return {allowed:false,reason:'An executable step must cite an immediate original clause.'};
    if(index<previous)return {allowed:false,reason:'The proposed steps change the order of your instructions.'};
    const slots=slotsById.get(source.id),position=counts.get(source.id)||0;
    const fixed=slots?.every(slot=>slot.maxSteps===1);
    const expected=fixed?slots[position]?.families:slots===null?source.families:null;
    if(expected&&!expected.includes(step.capability))return {allowed:false,code:'source_action',sourceId:source.id,reason:'That action differs from the command in its original requested act.'};
    counts.set(source.id,position+1);
    const maximum=slots?slots.reduce((sum,slot)=>sum+slot.maxSteps,0):source.families?1:4;
    if(counts.get(source.id)>maximum)return {allowed:false,code:'extra_steps',sourceId:source.id,reason:'The requested acts cannot authorize additional or duplicated steps.'};
    used.add(source.id);previous=index;
  }
  for(const source of sources){
    const slots=slotsById.get(source.id),minimum=slots?slots.reduce((sum,slot)=>sum+slot.minSteps,0):1;
    if(plan.clauses[source.id]==='attempt'&&(!used.has(source.id)||(counts.get(source.id)||0)<minimum))return {allowed:false,code:'missing_action',sourceId:source.id,reason:'A requested immediate act has no proposed action.'};
  }
  if(plan.mode==='attempt'&&Object.values(plan.clauses).includes('clarify'))return {allowed:false,reason:'An unresolved clause needs clarification before the combined turn can proceed.'};
  if(plan.mode!=='attempt'&&(plan.steps?.length||Object.values(plan.clauses).includes('attempt')))return {allowed:false,reason:'A nonexecuting reply cannot contain an immediate action.'};
  if(plan.mode!=='promise'&&plan.mode!=='attempt'&&plan.mode!=='clarify'&&Object.values(plan.clauses).includes('promise'))
    return {allowed:false,reason:'A present commitment must not become an ordinary report.'};
  if(plan.mode!=='clarify'&&plan.mode!=='attempt'&&!Object.values(plan.clauses).includes(plan.mode))
    return {allowed:false,reason:'The reply mode does not match any original clause.'};
  return {allowed:true,reason:null,sources:(plan.steps||[]).map(step=>byId.get(step.source).text),
    schedule:sources.map(source=>({source:source.id,start:source.start,end:source.end,text:source.text,
      disposition:plan.clauses[source.id],steps:(plan.steps||[]).filter(step=>step.source===source.id)}))};
}

// Semantic operation slots retain their original source identity. Their ranges
// name original UTF-16 spans; coordinated objects may reuse the original verb
// span rather than pretending the resulting operative text was contiguous.
function slotCommandView(raw){
  let text=outsideQuotes(raw).toLowerCase().replace(/[’‘]/g,"'"),start=0;
  const remove=pattern=>{const match=pattern.exec(text);if(!match)return false;start+=match[0].length;text=text.slice(match[0].length);return true;};
  remove(/^\s*/);remove(/^(?:and then|then),?\s+/);
  const prefixed=presentCommandPrefix(text);start+=text.length-prefixed.text.length;text=prefixed.text;
  remove(/^(?:without|not)\b[^,;]+[,;]\s*/);
  remove(/^(?:(?:standing|sitting|crouching|kneeling)\s+)?(?:with|using|from|beside|near|behind|under|inside|within|at|in|on)\b[^,;]+,\s*/)||
    remove(/^(?:standing|sitting|crouching|kneeling)\s+(?:here|there)\s*,\s*/)||
    remove(/^(?:from|beside|near|behind|under|inside|within|at|in|on)\b.+?\s+(?=(?:i|we)\s+)/);
  remove(/^please\s+/);remove(/^(?:i|we)(?:'ll)?\s+/);
  for(let n=0;n<5;n++)if(!remove(/^(?:will|try to|attempt to|want to|decide to|choose to|begin to|start to|am going to|please|only|just|merely|also|[a-z]+ly)\s+/))break;
  remove(/^use\s+[^;.!?]+?\s+to\s+(?=[a-z])/);
  const duration=/^(?:spend|take)\s+(?:(?:a|an|one|some|a few|several|\d+)\s+)?(?:moments?|minutes?|seconds?|time)\s+(?:on\s+)?(?=[a-z]+ing\b)/.exec(text);
  if(duration){start+=duration[0].length;text=text.slice(duration[0].length);}
  return {start,text};
}
function slotFamilies(raw,entities){
  const direct=families(raw,{entities});if(direct)return direct;
  const head=slotCommandView(raw).text.replace(/[.!?,;]+$/,'').trim();
  // These requested methods already have an explicit capability boundary in
  // the physical engine. Their absence from the current catalog must not
  // turn a whole requested spell or power into an unrelated observation.
  const power=/^(conjure|summon|teleport|levitate|fly|cast (?:a |the |my )?spell|turn invisible)\b/.exec(head)?.[1];
  if(power)return [power.startsWith('cast')?'cast':power==='turn invisible'?'invisibility':power];
  if(new RegExp('^(?:set|plant|position|square|steady)\\s+(?:my|our)\\s+(?:feet|stance|body|balance|shoulders)\\s+'+READINESS_PURPOSE+'$').test(head))return ['ready'];
  const weapon=catalogReadinessFamily(raw,entities);if(weapon)return [weapon];
  const view=slotCommandView(raw),gerund=/^([a-z]+)ing\b(.*)$/.exec(view.text);
  if(gerund)for(const base of [gerund[1],gerund[1]+'e',gerund[1].replace(/([a-z])\1$/,'$1')]){
    const found=families(base+gerund[2],{entities});if(found)return found;
  }
  return families(view.text,{entities});
}
function slotBodyMethod(raw){
  const head=slotCommandView(raw).text.replace(/[.!?,;]+$/,'').trim();
  // A sensory body movement supplies a method for the following perception,
  // not another world interaction. Owned weapons and other objects never fit.
  const method=/^(?:cup|raise|lift|angle|turn|tilt|direct|point|bring|hold)\s+(?:(?:a|an|my|our|one|both)\s+)*(?:hand|hands|head|face|ear|ears|eyes|gaze)\s+(?:up\s+)?(?:to|towards?|at|over|around)\s+(?:my|our)\s+(ear|ears|eyes)\s*$/.exec(head);
  return method?(method[1]==='eyes'?['observe','peek','read']:['listen']):null;
}
function slotObjectView(raw,entities=[]){
  const view=slotCommandView(raw);let text=view.text,offset=view.start;
  let prefix=/^(?:make|get|take|gain|form|have)\s+(?:(?:a|an|some|the|my|our)\s+)?(?:sense|understanding|assessment|view|look)\s+(?:of|at|on)\s+/.exec(text)||
    /^take\s+(?:(?:a|an|another|one more|careful|closer|quick)\s+)*look\s+(?:at\s+)?/.exec(text);
  if(!prefix)prefix=/^[a-z][a-z-]*\s+(?:(?:up|down|out|over|off|at|to|towards?|on|into|of)\s+)*/.exec(text);
  if(!prefix)return null;
  if(prefix[0]==='look '&&/^it over[.!?,;]*$/.test(text.slice(prefix[0].length)))text=text.slice(0,prefix[0].length+2);
  const preposition=prefix[0].trim().split(/\s+/).at(-1);
  offset+=prefix[0].length;text=text.slice(prefix[0].length);
  // A body movement followed by an infinitival perceptual purpose has no
  // literal direct object named "see ...". The full method remains in text.
  if(preposition==='to'&&/^(?:see|look|hear|listen|identify|find|learn|discover|understand)\b/.test(text))return null;
  const writing=/^(?:(?:the|some)\s+)?(?:words|text|writing|markings|letters|inscriptions|notes|runes)\s+(?:on|in)\s+/.exec(text);
  if(writing){offset+=writing[0].length;text=text.slice(writing[0].length);}
  // A subordinate purpose names a method, not a second direct object.
  if(/^(?:to|for|with|using|from|beside|near|behind|below|above|after|before|where|what|whether|if)\b/.test(text))return null;
  let end=text.length;
  for(const match of text.matchAll(/[,;.!?]|\s+(?:for|with|using|from|beside|near|behind|under|above|below|before|after|between|beyond|through|past|without|of|at|on|in|towards?)\b/g)){
    if(/\s+(?:from|in)\b/.test(match[0])&&/^\s+(?:from|in|inside|out of)\s+(?:my|our)\s+(?:own\s+)?(?:pack|backpack|bag|inventory)\b/.test(text.slice(match.index)))continue;
    if(match[0]===','){
      const after=text.slice(match.index+1).replace(/^\s*(?:and\s+)?/,'');
      const first=after.split(/\s+and\s+|[,;.!?]/)[0].trim();
      if(/^(?:the|a|an|my|our|your|his|her|their|this|that|these|those)\s+\S/.test(after)||slotNamedIds(entities,first).length)continue;
    }
    end=match.index;break;
  }
  let phrase=text.slice(0,end).trimEnd();
  phrase=phrase.replace(/\s+(?:up|down|again|now|instead|carefully|closely|briefly|quietly|slowly|open|closed|shut|unlocked|loose|free|apart|broken|alight)$/,'').trimEnd();
  if(!phrase)return null;
  return {text:phrase,start:offset,end:offset+phrase.length,verbStart:view.start,verbEnd:offset,
    role:/^(?:listen|hear)(?:ing)?\b/.test(view.text)&&['at','from','in','beside','near','behind'].includes(preposition)?'location':'object'};
}
function slotNamedIds(entities,text){
  const named=namedObjectTargets(entities,text,{allowRoutes:true}),ids=named.targetIds;
  const objects=ids.filter(id=>entities.find(entity=>entity.id===id)?.kind!=='cover');
  return objects.length?objects:ids;
}
function slotIndependentTail(raw,entities){
  const head=slotCommandView(raw).text;
  if(!head||classifySourceForm(raw,{entities})||sourceConstraints(raw,{entities}).complete)return false;
  if(slotFamilies(raw,entities))return true;
  if(/^[a-z]+(?:ing|ed)\b/.test(head))return false;
  if(/^(?:to|for|with|using|from|beside|near|behind|after|before|when|once|until|if|unless|the|a|an|my|our|your|his|her|its|their|this|that|these|those|he|she|it|they|there|here)\b/.test(head))return false;
  // Unfamiliar predicates can still head an independent verb phrase. A bare
  // adjective+noun is not enough; keep that coordination explicitly opaque.
  return /^[a-z][a-z-]*\s+(?:(?:myself|ourselves|my|our|his|her|their|your|the|a|an|this|that|these|those|it|them|him|me|us|to|towards?|at|on|into|up|down|out|over|off|for|with|from|behind|under|around)\b)/.test(head)||
    /^(?:i|we)\s+/i.test(raw.trim());
}

/**
 * [] means protected/constraint-only; null means unresolved coordination.
 * Otherwise each ordered slot is one requested authored operation. The only
 * variable-size slot is the already-declared crouch/conceal equivalence.
 */
export function sourceActionSlots(source,{entities=[]}={}){
  if(!source||typeof source.text!=='string'||!Number.isSafeInteger(source.start)||source.start<0)
    throw new TypeError('Operation slots require an original source range.');
  const raw=source.text,base=source.start;
  if(source.guard||classifySourceForm(raw,{entities}))return [];
  const masked=outsideQuotes(raw),ranges=[];let from=0,methodRanges=[],methodFamilies=null;
  const makeRange=(start,end)=>{
    while(start<end&&/\s/.test(raw[start]))start++;
    while(end>start&&/[\s;,]/.test(raw[end-1]))end--;
    const connector=/(?:,\s*|\s+)(?:and then|then|and|while)\s*$/i.exec(raw.slice(start,end));
    if(connector)end=start+connector.index;
    return {start,end};
  };
  for(const match of masked.matchAll(/,\s*(?:(?:and then|then|and|while)\s+)?|\s+(?:and then|then|and|while)\s+/gi)){
    const boundary=match.index,nextStart=boundary+match[0].length;
    const before=raw.slice(from,boundary),after=raw.slice(nextStart);
    if(!before.trim()||!after.trim())continue;
    const remaining=raw.slice(from).toLowerCase().replace(/[’‘]/g,"'");
    const discourse=presentCommandPrefix(remaining);
    if(remaining.length-discourse.text.length>=nextStart-from)continue;
    if(/^(?:(?:standing|sitting|crouching|kneeling)\s+)?(?:with|using|from|beside|near|behind|under|inside|within|at|in|on)\b|^(?:standing|sitting|crouching|kneeling)\s+(?:here|there)\b/i.test(before.trim()))continue;
    if(sourceConstraints(before,{entities}).complete)continue;
    if(sourceConstraints(after,{entities}).complete)continue;
    const serving=/^[a-z]+\s+(?:myself|ourselves)\s+to\s+(.+)$/.exec(slotCommandView(before).text);
    if(serving&&/^(?:eat|consume|chew|drink)\s+(?:it|them)(?:\s+(?:here|right now|now))*[.!?]?$/.test(slotCommandView(after).text.trim())){
      const food=serving[1].replace(/^(?:(?:a|an|one|the)\s+)?(?:bowl|serving|portion)\s+of\s+/,'');
      const named=namedObjectTargets(entities,food);
      if(named.targetIds.length===1&&entities.find(entity=>entity.id===named.targetIds[0])?.capabilities?.includes('eat')){methodFamilies=['eat'];continue;}
    }
    const bodyMethod=slotBodyMethod(before);
    if(bodyMethod&&slotIndependentTail(after,entities)){
      const nextFamily=slotFamilies(after,entities);
      if(nextFamily&&!nextFamily.some(capability=>bodyMethod.includes(capability)))return null;
      methodRanges.push([base+from,base+boundary]);methodFamilies=bodyMethod;from=nextStart;continue;
    }
    if(!slotIndependentTail(after,entities))continue;
    if(classifySourceForm(before,{entities}))return null;
    const range=makeRange(from,boundary);
    if(range.end<=range.start)return null;
    ranges.push({...range,methodRanges,methodFamilies});methodRanges=[];methodFamilies=null;from=nextStart;
  }
  const last=makeRange(from,raw.length);if(last.end>last.start)ranges.push({...last,methodRanges,methodFamilies});
  if(!ranges.length)return [];
  const result=[];
  for(const range of ranges){
    const part=raw.slice(range.start,range.end),object=slotObjectView(part,entities),family=slotFamilies(part,entities);
    const add=(text,spans,primary,extra={})=>{
      const directed=directedOperation(text,entities);
      const inferred=directed?[directed.capability]:slotFamilies(text,entities)||family;
      const capability=range.methodFamilies?(inferred?inferred.filter(value=>range.methodFamilies.includes(value)):range.methodFamilies):inferred;
      const placement=!capability&&explicitCoverTargets(text,{entities}).length>0;
      const target=slotObjectView(text,entities);
      result.push({start:base+primary.start,end:base+primary.end,text,ranges:spans.map(([start,end])=>[base+start,base+end]),
        families:capability,minSteps:1,maxSteps:placement?2:1,...(placement?{composite:'crouch_conceal'}:{}),
        ...(range.methodRanges.length?{methodRanges:range.methodRanges}:{}),
        ...(target?{targetText:target.text,targetRole:target.role}:{}),...extra});
    };
    const objectParts=object?[...object.text.matchAll(/,\s*(?:and\s+)?|\s+and\s+/g)]:[];
    if(objectParts.length){
      const starts=[0,...objectParts.map(match=>match.index+match[0].length)],ends=[...objectParts.map(match=>match.index),object.text.length];
      const pieces=starts.map((start,index)=>({start,end:ends[index],text:object.text.slice(start,ends[index]).trim()}));
      const nouns=pieces.every(piece=>/^(?:the|a|an|my|our|your|his|her|their|this|that|these|those)\s+\S/.test(piece.text)||
        slotNamedIds(entities,piece.text).length>0);
      if(!nouns)return null;
      for(const piece of pieces){
        const prefix=part.slice(0,object.start),suffix=part.slice(object.end);
        const text=prefix+piece.text+suffix;
        const objectStart=range.start+object.start+piece.start,objectEnd=range.start+object.start+piece.end;
        const spans=[[range.start,range.start+object.start],[objectStart,objectEnd]];
        if(object.end<part.length)spans.push([range.start+object.end,range.end]);
        add(text,spans,{start:objectStart,end:objectEnd},{sharedVerb:true});
      }
    }else {
      // Unknown nominal coordination within the operative object remains
      // opaque. Coordination confined to a manner/instrument/location tail
      // does not create another verb ("with care and patience").
      const head=slotCommandView(part),and=/\s+(?:and|or)\s+/.exec(head.text);
      if(and&&(!object||and.index<head.start+object.end-range.start)&&
        !/\b(?:with|using|from|beside|near|behind|under|above|below|between|for|to)\b/.test(head.text.slice(0,and.index)))return null;
      add(part,[[range.start,range.end]],range);
    }
  }
  return result;
}

function catalogReadinessFamily(raw,entities){
  const head=commandHead(raw);
  const match=/^(?:ready|prepare|raise|lift|hold|bring|brandish|keep|steady|draw|unsheathe|wield)\s+(.+)$/.exec(head);
  if(!match)return null;
  const phrase=match[1].replace(/\s+(?:up|out|between|across|in|at|for|to|towards?|against|beside|near|with|using|behind|without)\b.*$/,'').replace(/[.!?,;]+$/,'').trim();
  const identity=objectOwnership(entities,phrase);
  if(['missing','ambiguous'].includes(identity.status))return null;
  const candidates=entities.filter(entity=>entity.visible!==false&&
    (!identity.owner||(entity.owner||(entity.id.startsWith('inventory.')?'self':null))===identity.owner)&&
    [entity.label,...entity.aliases||[]].some(alias=>{
      const name=normalized(alias);if(name===identity.name)return true;
      if(!identity.name.endsWith(' '+name))return false;
      const descriptors=identity.name.slice(0,-name.length).trim().split(/\s+/);
      const labelWords=new Set(normalized(entity.label).split(/\s+/));
      return descriptors.length>0&&descriptors.every(word=>labelWords.has(word));
    }));
  return candidates.length===1&&candidates[0].owner==='self'&&candidates[0].capabilities?.includes('ready')?'ready':null;
}
