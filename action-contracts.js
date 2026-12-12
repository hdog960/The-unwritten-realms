import {gestureSubject} from './method-analogies.js';
import {sceneReading,landmarkReading} from './scene-language.js';
import {getActionBinding,getSceneAffordances} from './world-affordances.js';
import {directCommand,immediateTollHandover,commandHead,classifySourceForm,explicitExcludedTargets,explicitCoverTargets,sourceConstraints,createSourceClauses,validateSourceContext,validateSourcePlan,sourceDispositionOptions,families,outsideQuotes,namedObjectTargets,sourceActionSlots,objectOwnership,directedOperation} from './action-sources.js';
import {canonicalReferenceHistory,resolveActionReference} from './action-references.js';

// This is a bounded source/operation conflict check, not an unrestricted
// language parser or a permission to execute a plan. The engine still validates
// intent, public targets and physical prerequisites. In particular, a legal
// JSON pair does not prove that the player asked for its method or consequences.
const allowed=()=>({allowed:true,reason:null});
const denied=reason=>({allowed:false,reason});
const clean=value=>String(value).toLowerCase().replace(/[’‘]/g,"'");

function unquoted(text){
  return text.replace(/"(?:\\.|[^"\\])*"|“[^”]*”|‘[^’]*’|(?<![\p{L}\p{N}])'[^']*'(?![\p{L}\p{N}])/gu,' ');
}
function positiveText(text){
  // Negative clauses remain available in the original string for constraints,
  // but their tools/amounts are not affirmative alternative methods.
  return text.replace(/\b(?:without|do not|don't|will not|won't|never|not)\b[^,;.]*?(?=[,;.]|\b(?:but|instead|then)\b|$)/g,' ');
}

// The direct path recognizes an explicit consumption operation. A contextual
// plan can interpret an unfamiliar operative verb, but still has to agree with
// the complete named object, ownership, quantity and method in the source.
// Neither path chooses a convenient food merely because one is available.
export function resolveConsumptionRequest(state,sourceText){
  return consumptionRequest(state,sourceText);
}
function consumptionRequest(state,sourceText,{proposed=false,discourseReferences}={}){
  const text=clean(unquoted(String(sourceText))),positive=positiveText(text);
  const head=commandHead(positive).trim();
  const action=head.match(/^(eat|consume|chew|drink|taste|sip|nibble)\b\s*(.*)$/)||
    head.match(/^(?:take|have)\s+(?:(?:a|one|some)\s+)?(sip|taste|nibble|bite)\b\s*(?:of\s+)?(.*)$/);
  const reject=reason=>({requested:!!action||proposed,allowed:false,target:null,reason});
  const unrelated='Taking, storing, sharing, asking about, or describing food does not consume it. That different action has not been replaced with eating.';
  if(!action&&!proposed)return reject(unrelated);
  const catalog=getSceneAffordances(state),entities=catalog.entities;
  const family=proposed?families(sourceText,{entities}):null;
  if(family&&!family.includes('eat'))return reject(unrelated);
  // These known possession methods may have no executable world operation,
  // but their absence must not make them eligible for a food substitution.
  if(proposed&&/^(?:share|give|lend|hand|offer|donate|pass|drop|store|stow|save|keep|pack|carry|put|set)\b/.test(head))
    return reject(unrelated);
  // With a model proposal, the unknown first verb supplies meaning through
  // the normal interpretation/confirmation flow. Strip only grammatical
  // particles and a reflexive subject before the object; never search farther
  // along a sentence for a convenient food word or ignore an unknown noun.
  let object=action?.[2];
  if(object===undefined)object=head.replace(/^[\p{L}-]+\s+/u,'')
    .replace(/^(?:(?:myself|ourselves)\s+)?(?:(?:to|into|on|of|off|up|down|at|in)\s+)*/,'');
  // Ordered source slices retain their trailing connector so their exact
  // bytes still cover the original input. It is punctuation, not the object.
  let phrase=object.trim().replace(/(?:[,;]\s*|\s+)(?:and then|then|and)\s*$/,'')
    .replace(/[.!?,;]+$/,'').trim();
  // Remove only a complete recognized restriction. An unresolved simultaneous
  // action (for example, handing another item away) must not disappear here.
  const modifier=phrase.match(/\s*[,;]?\s+\b(?:while|but)\s+(.*)$/);
  if(modifier&&sourceConstraints(modifier[1],{entities}).complete)
    phrase=phrase.slice(0,modifier.index).trim();
  // An unfamiliar leading expression may explicitly finish with consuming
  // that same object. This is one operation, not permission to drop another
  // physical action. The local pronoun is checked against the named identity.
  const elaboration=proposed&&!action?phrase.match(/\s+(?:and(?:\s+then)?|then)\s+(?:(?:i|we)\s+)?(eat|consume|chew|drink)\s+(it|them)(?:\s+(?:here|right now|now))?$/):null;
  if(elaboration)phrase=phrase.slice(0,elaboration.index).trim();
  phrase=phrase.replace(/\s+(?:again|right now|now|here)[.!?,;]*$/,'').trim();
  // The established rations interaction treats this ordinary indefinite
  // wording as its one authored ration, not as a new fractional inventory.
  phrase=phrase.replace(/^some\s+of\s+/,'');
  let owner=null;
  const carried=phrase.match(/\s+(?:from|in|inside|out of)\s+(?:my|our)\s+(?:own\s+)?(?:pack|backpack|bag|inventory)$/);
  if(carried){owner='self';phrase=phrase.slice(0,carried.index).trim();}
  // A bowl/serving names the authored whole unit. Unwrap it before resolving
  // its owner's name, so a serving of her stew retains the same possession.
  phrase=phrase.replace(/^(?:(?:some|the|a|an|this|that|these|those)\s+)+/,'')
    .replace(/^(?:one|1)\s+/,'')
    .replace(/^(?:bowl|serving|portion)\s+of\s+(?:the\s+)?/,'').trim();
  if(/^(?:my|our)\s+/.test(phrase)){owner='self';phrase=phrase.replace(/^(?:my|our)\s+(?:own\s+)?/,'');}
  else {
    const possessive=phrase.match(/^(?:(?:the\s+)?([\p{L} -]+)'s|(her|his|their))\s+/u);
    if(possessive){
      const name=possessive[1]?.trim(),pronoun=({her:'her',his:'him',their:'them'})[possessive[2]];
      const owners=entities.filter(entity=>entity.visible&&entity.kind==='actor'&&
        (name?(entity.aliases||[]).some(alias=>clean(alias)===name):entity.pronouns?.includes(pronoun)));
      if(owners.length!==1||owner&&owner!==owners[0].id)
        return reject('That food owner is not uniquely established here. Another person’s possessions have not been replaced with your food.');
      owner=owners[0].id;phrase=phrase.slice(possessive[0].length);
    }
  }
  phrase=phrase.replace(/^(?:(?:some|the|a|an|this|that|these|those)\s+)+/,'')
    .replace(/^(?:one|1)\s+/,'');
  // The authored operations consume one complete unit. A bowl/serving of stew
  // names that unit; a bite, half, or multiple portions must not acquire it.
  phrase=phrase.replace(/^(?:bowl|serving|portion)\s+of\s+(?:the\s+)?/,'').trim();
  let candidates;
  if(/^(?:it|them|this|that|these|those)$/.test(phrase)&&!owner){
    const reference=resolveActionReference({...catalog,discourseReferences,
      referenceHistory:canonicalReferenceHistory(state,entities),focus:state.flags.focusId||catalog.focus},sourceText,{capability:'eat'});
    if(reference.status!=='resolved')return reject(reference.reason||'The food reference is not established. Name which available food you want to eat.');
    candidates=entities.filter(entity=>entity.visible&&entity.id===reference.target);
  }else candidates=entities.filter(entity=>entity.visible&&
    (!owner||(entity.owner||(entity.id.startsWith('inventory.')?'self':null))===owner)&&
    [entity.label,...(entity.aliases||[])].some(alias=>{
      const name=clean(alias);
      if(name===phrase)return true;
      // Descriptor+noun composition must come from that object's authored
      // name. "Dried food" identifies dried rations; an unknown condition
      // such as poisoned food cannot acquire the same consumption effect.
      if(!phrase.endsWith(' '+name))return false;
      const descriptors=phrase.slice(0,-name.length).trim().split(/\s+/);
      const known=new Set(clean(entity.label).replace(/[^\p{L}\p{N} -]/gu,' ').split(/\s+/));
      return descriptors.length>0&&descriptors.every(word=>known.has(word));
    }));
  if(candidates.length!==1)return {...reject(candidates.length>1?
    'More than one available item matches that food request. Name which food you want to consume; none has been selected for you.':
    'No available food or drink matches that complete request and ownership here or in your pack. Nothing has been consumed and your health is unchanged.'),
    deferred:/\b(?:and|then|while)\b/.test(phrase)};
  const target=candidates[0];
  if(!target.capabilities.includes('eat'))
    return reject('That object has no established eating interaction. It has not been replaced with another item, and your health is unchanged.');
  // One authored ration or serving is indivisible. A model cannot turn a
  // sample, fractional amount or multiple portions into that complete unit.
  if(['taste','sip','nibble','bite'].includes(action?.[1])||
    /\b(?:partially|partly|half|quarter|fraction|sip|sips|taste|nibble|nibbles|bite|bites|mouthful|mouthfuls|spoonful|spoonfuls)\b|\b(?:a\s+little|a\s+bit|part\s+of)\b/.test(positive)||
    /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|several|multiple|few|couple)\b/.test(positive)||
    [...positive.matchAll(/\b\d+(?:[./]\d+)?\b/g)].some(match=>Number(match[0])!==1))
    return reject('A sample or a different quantity does not authorize consuming one whole ration or serving. That portion has no established resolution; no food or health has changed.');
  if((action?.[1]==='drink'||elaboration?.[1]==='drink')&&target.id!=='camp.stew')
    return reject('That food has no established drinking interaction. No item has been substituted or consumed, and your health is unchanged.');
  if(elaboration){
    const reference=resolveActionReference({...catalog,focus:target.id,referenceHistory:[target.id]},'Eat '+elaboration[2],{capability:'eat'});
    if(reference.status!=='resolved'||reference.target!==target.id)
      return reject('That food reference does not identify the named serving or ration. Nothing has been consumed.');
  }
  // Keep negative methods and object restrictions after extracting the
  // positive target. Their local pronouns refer to that named food; they must
  // not vanish when the direct path uses the same operation as a model plan.
  const restrictionTargets=name=>{
    if(!name.trim())return [target.id];
    const context={...catalog,focus:target.id,
      referenceHistory:[target.id,...canonicalReferenceHistory(state,entities)]};
    const reference=resolveActionReference(context,'Observe '+name,{capability:'observe'});
    return reference.status==='resolved'?[reference.target]:reference.status==='none'?
      catalogRestrictionTargets(entities,name):[];
  };
  const restrictions=sourceConstraints(sourceText,{entities}).constraints
    .filter(rule=>rule.type==='excludeTarget').map(rule=>rule.name);
  for(const match of text.matchAll(/\b(?:without|do not|don't|will not|won't|never|not)\s+(?:(?:actually|fully)\s+)?(?:swallow(?:ing)?|consum(?:e|ing)|eat(?:ing)?|us(?:e|ing)\s+up)\b\s*([^,;.!?]*?)(?=[,;.!?]|\b(?:but|then|instead)\b|$)/g))
    restrictions.push(match[1].trim());
  for(const name of restrictions){
    const targets=restrictionTargets(name);
    if(!targets.length)return reject('The object in your food restriction is not established. No food has been consumed while that restriction is unresolved.');
    if(targets.includes(target.id))return reject('Consuming that food would use up the ration or serving, which conflicts with your restriction. Nothing has been consumed and your health is unchanged.');
  }
  return {requested:true,allowed:true,target:target.id,reason:null};
}
const numberWords={a:1,an:1,zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
const amountPattern=/\b(a|an|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+(?:\.\d+)?)\s+(?:of (?:the |these |those )?)?(?:(?:single|little|last|old|remaining|small|golden|gold|silver|more)\s+){0,3}(?:crowns?|coins?)\b/g;
function moneyConstraints(text){
  const found=[];
  for(const match of text.matchAll(amountPattern)){
    const prefix=text.slice(Math.max(0,match.index-70),match.index);
    const lastVerb=pattern=>[...prefix.matchAll(pattern)].at(-1)?.index??-1;
    const transfer=lastVerb(/\b(?:pay|offer|spend|hand|give|toss|put|set|drop)\b/g);
    const retained=lastVerb(/\b(?:keep(?:ing)?|retain(?:ing)?|have|carry|possess|remaining|left)\b/g);
    if(retained>transfer)continue;
    const value=Object.hasOwn(numberWords,match[1])?numberWords[match[1]]:Number(match[1]);
    const limit=/\b(?:up to|at most|no more than)\s*$/.test(prefix)?'max':
      /\b(?:at least|no less than)\s*$/.test(prefix)?'min':'exact';
    found.push({value,limit});
  }
  return found;
}

const currentPlaces={
  crossroads:'road|crossroads|fork',valley:'valley|reeds',bridge:'bridge|landing',forest:'forest|woods|pines',
  chapel:'chapel|altar',camp:'camp|campfire|fire',fortress:'throne(?: room)?|keep|fortress',
  tower:'tower|watchtower',sluice:'sluice|bellrace|watercourse',vault:'vault|beacon'
};
function movementConstraint(state,text){
  const stationary=/\b(?:without\s+moving|(?:do not|don't|will not|won't)\s+(?:move|go anywhere)|(?:stay|remain)\s+(?:here|put|still|where i am))\b/.test(text);
  const currentRoom=/\b(?:stay|remain)\s+(?:in|inside|within)\s+(?:this|the same)\s+(?:room|place|location)\b/.test(text);
  const places=currentPlaces[state?.scene];
  const named=places&&new RegExp('\\b(?:stay|remain)\\s+(?:in|inside|beside|by|at|near|within)\\s+(?:(?:the|this)\\s+)?(?:'+places+')\\b').test(text);
  return {stationary,noTravel:stationary||currentRoom||Boolean(named)};
}

function nounPhrase(value){
  return clean(value).trim().replace(/^(?:(?:my|the|a|an|this|that|our|any|both)\s+)+/,'')
    .replace(/\s+(?:to|as|for|at|against|into|onto|while|but|then|instead)\b.*$/,'').trim();
}
function toolIndex(state,required){
  const aliases=new Map();
  const add=(alias,id)=>{
    const key=nounPhrase(alias);if(!key)return;
    if(!aliases.has(key))aliases.set(key,new Set());
    aliases.get(key).add(id);
  };
  // Resolve real carried objects and declared visible fixtures. Names mentioned
  // by the player create neither inventory nor fixtures. Class aliases let an
  // owned "Hunting bow" be "my bow".
  for(const entity of getSceneAffordances(state).entities){
    if(!entity.visible||!entity.id.startsWith('inventory.')&&!required.has(entity.id))continue;
    for(const alias of [entity.label,...entity.aliases])add(alias,entity.id);
    for(const kind of ['bow','arrow','rope'])if(new RegExp('\\b'+kind+'\\b','i').test(entity.label))add(kind,entity.id);
    if(entity.aliases.includes('sword')){
      for(const part of ['hilt','pommel','sword hilt','sword pommel',"sword's hilt","sword's pommel",'hilt of my sword','pommel of my sword','hilt of the sword','pommel of the sword'])add(part,entity.id);
    }
  }
  return aliases;
}
function prerequisiteKnowledge(state,contract,phrase,{requireKnown=true}={}){
  // Knowledge is a typed authored prerequisite, not another material tool.
  // A player reference cannot create it or excuse an unrelated instrument.
  if(!contract.prerequisites.some(requirement=>requirement.type==='known_alignment'))return false;
  const name=nounPhrase(phrase);
  const alignment=/^(?:(?:known|learned|learnt|recorded)\s+)?(?:ring\s+)?alignment(?:\s+(?:(?:that|which)\s+)?(?:i|we)\s+(?:(?:just|already|previously)\s+)?(?:learned|learnt|know))?$/.test(name);
  return alignment&&(!requireKnown||!!(state.flags?.alignmentLearned||state.flags?.towerLore||state.flags?.hunterMap));
}
function toolConflict(state,contract,text,positive){
  const required=new Set(contract.method.toolIds);
  // Missing tools are separately rejected by authoritative prerequisites.
  // Inventory-kind requirements still need this guard when no such item is
  // carried, so "shoot with a sword" never becomes an invented bow shot.
  if(!required.size&&!contract.prerequisites.some(p=>p.type==='inventory_kind'))return false;
  const aliases=toolIndex(state,required);
  const matchesRequired=phrase=>[...(aliases.get(nounPhrase(phrase))||[])].some(id=>required.has(id));
  for(const match of text.matchAll(/\b(?:without|not|never|do not|don't|will not|won't)\s+(?:(?:using|use|touching|touch|drawing|draw|carrying|carry|knowing|know|remembering|remember)\s+)?([^,;.!?]*?)(?=[,;.!?]|\b(?:but|instead|then|while)\b|$)/g)){
    // "without dropping it" is not a prohibition on using the blade.
    for(const phrase of match[1].split(/\s+(?:and|or)\s+/))
      if(matchesRequired(phrase)||prerequisiteKnowledge(state,contract,phrase,{requireKnown:false}))return true;
  }
  if(/\b(?:unarmed|barehanded|bare-handed|by hand)\b/.test(positive))return true;
  const manner=/^(?:(?:great|utmost|extreme|extra)\s+)?(?:care|caution|confidence|precision|patience|force|difficulty|determination|all my strength)$/;
  for(const match of positive.matchAll(/\b(?:with|using|use)\s+([^,;.!?]*?)(?=[,;.!?]|\b(?:but|then|while|instead)\b|$)/g)){
    const phrase=nounPhrase(match[1]);
    if(!phrase||manner.test(phrase))continue;
    // Compare complete noun phrases, not substrings: an unknown "black blade"
    // must not be confused with the rusty sword merely because it says blade.
    for(const part of phrase.split(/\s+and\s+/))
      if(!matchesRequired(part)&&!prerequisiteKnowledge(state,contract,part))return true;
  }
  return false;
}

function forceConflict(text,positive){
  const forbiddenSword=/\b(?:keep|keeping|leave|leaving)\s+(?:(?:my|the)\s+)?(?:sword|blade)\s+(?:sheathed|unused|in (?:its|the) sheath|in (?:my|the) pack)\b/.test(text)||
    /\b(?:without|not|do not|don't|will not|won't)\s+(?:(?:using|use|drawing|draw|unsheathing|unsheathe|touching|touch)\s+)(?:(?:my|the)\s+)?(?:sword|blade|hilt|pommel)\b/.test(text);
  if(forbiddenSword)return true;
  if(/\b(?:i\s+)?(?:kick|punch)\b/.test(positive)||/\b(?:with|using|use)\s+(?:(?:my|both|two|the)\s+)?(?:bare\s+)?(?:hands?|fists?|foot|feet|boot)\b/.test(positive))return true;
  if(/\b(?:sharp edge|point|tip)\s+of\s+(?:(?:my|the)\s+)?(?:sword|blade)\b/.test(positive))return true;
  return false;
}
function stoneConflict(text,positive){
  const noThrow=/\b(?:without|not|never|avoid(?:ing)?|do not|don't|will not|won't)\s+(?:(?:actually|ever|any)\s+)?(?:throw(?:ing)?|toss(?:ing)?|hurl(?:ing)?|lob(?:bing)?)\b/.test(text);
  const noise=/\b(?:i|by|and|then)\s+(?:loudly\s+)?(?:shout(?:ing)?|yell(?:ing)?|whistl(?:e|ing)|clap(?:ping)?|scream(?:ing)?|sing(?:ing)?)\b/.test(positive)||
    /^(?:shout|yell|whistle|clap|scream|sing)\b/.test(positive.trim())||
    /\bwith\s+(?:a\s+)?(?:shout|yell|whistle|clap|scream|song)\b/.test(positive);
  return noThrow||noise;
}

function physicalMethodInPerception(state,positive,catalog){
  // A manner phrase is not evidence of contact. Require a physical command,
  // a contact-body instrument, or a named object/instrument. This deliberately
  // leaves unfamiliar descriptive language to the proposal instead of keeping
  // an ever-growing list of harmless emotions and adverbs.
  for(const clause of positive.split(/[,;.!?]/)){
    const head=commandHead(clause);
    if(/^(?:touch|feel|press|pull|push|test|try(?!\s+to\b)|pry|pick|probe|tap|handle|manipulate)\b/.test(head))return true;
    // A resultative request such as VERB an object open with an instrument is
    // a physical attempt even when VERB is unfamiliar. Do not replace it with
    // a harmless look merely because the instrument has no authored binding.
    // Explicit sensory heads and information-seeking complements remain looks.
    const family=families(clause,{entities:catalog.entities});
    if((!family||family.some(capability=>!['observe','peek','listen','read'].includes(capability)))&&
      !/\b(?:if|whether)\b/.test(head)&&/\b(?:open|closed|shut|unlocked|loose|free|apart|broken|alight)\s+(?:with|using|by)\b/.test(head))return true;
  }
  const visibleObjects=new Set(catalog.entities.filter(entity=>entity.visible&&['object','item'].includes(entity.kind)).map(entity=>entity.id));
  const instruments=toolIndex(state,visibleObjects);
  for(const match of positive.matchAll(/\b(?:with|using|use)\s+([^,;.!?]*?)(?=[,;.!?]|\b(?:but|then|while|instead)\b|$)/g)){
    for(const phrase of match[1].split(/\s+and\s+/)){
      const tool=nounPhrase(phrase);
      if(instruments.has(tool))return true;
      if(/^(?:(?:own|bare|naked|both|left|right|two|gloved)\s+)*(?:fingers?|fingertips?|hands?|thumbs?|knuckles?|fists?|feet|foot|toes?|elbows?|knees?|shoulders?)$/.test(tool))return true;
      if(/(?:^|\s)(?:tools?|devices?|instruments?|implements?|weapons?)$/.test(tool))return true;
    }
  }
  return false;
}

function requiresVisualPerception(sourceText,entities){
  // Infer only an explicit method in a present command, never the identity of
  // a sound or its target. Reports, questions and quoted/negated alternatives
  // do not establish a body movement that the player is attempting now.
  if(classifySourceForm(sourceText,{entities}))return false;
  const text=clean(outsideQuotes(sourceText)),positive=positiveText(text);
  const heads=positive.split(/[,;.!?]|\b(?:and(?: then)?|then|but|while)\b/)
    .map(part=>commandHead(part).replace(/^(?:(?:only|just|merely)\s+)+/,''));
  const noLooking=/\b(?:without|not|never|avoid(?:ing)?|do not|don't|will not|won't)\s+(?:(?:ever|even|by)\s+)?(?:look(?:ing)?|watch(?:ing)?|see(?:ing)?|open(?:ing)?\s+(?:my|our)\s+eyes)\b/.test(text)||
    /\b(?:my|our)\s+eyes\s+(?:(?:remain|stay|are|kept)\s+)?(?:closed|shut)\b/.test(positive)||
    heads.some(head=>/^(?:close|shut)\s+(?:my|our)\s+eyes\b/.test(head));
  // A source that explicitly requests both senses keeps both choices. The
  // stepper will still apply this rule separately to other original sources;
  // an independent listening instruction must not inherit an earlier look.
  const hearing=heads.some(head=>/^(?:listen(?:ing)?|hear(?:ing)?|cock\s+(?:my|our)\s+ears?)\b/.test(head))||
    /\bto\s+(?:listen|hear)\b|\b(?:by|through)\s+(?:listening|hearing)\b|\bby\s+ear\b|\b(?:with|using)\s+(?:only\s+)?(?:my|our)\s+ears?\b/.test(positive);
  if(noLooking||hearing)return false;
  return heads.some(head=>{
    if(/^see\s+(?:what|who|the source)\b/.test(head))return true;
    // Eyes/gaze name the visual instrument. A head/body turn needs a visual
    // or source-identification purpose; turning a crank, page, another
    // person's head or one's attention does not match this body grammar.
    if(/^(?:turn|direct|shift|cast|fix|train|raise|lift|lower)\s+(?:my|our)\s+(?:eyes|gaze)\b/.test(head))return true;
    const orientation=/^(?:turn|rotate|pivot|swivel|swing|orient)\b\s*/.exec(head);
    if(!orientation)return false;
    let purpose=head.slice(orientation[0].length)
      .replace(/^(?:(?:my|our)\s+(?:head|body|face)|myself|ourselves)\b\s*/,'')
      .replace(/^(?:(?:around|round|back|left|right)\s+)*/,'');
    purpose=purpose.replace(/^towards?\s+[^,;.!?]*?\s+(?=to\s)/,'');
    return /^to\s+(?:(?:look|see|watch|inspect|examine)\b|identify\s+(?:(?:the|its|that|this)\s+)?(?:source|cause)\b|(?:find out|identify)\s+(?:what|who)\s+(?!(?:to|i|we|you|he|she|they|my|our|his|her|their|the|a|an)\b)[a-z]+\b)/.test(purpose);
  });
}

// Conceal is the authored composite of crouching and entering named local
// cover. Removing its immediately preceding posture-only duplicate changes
// neither the requested final position nor a consequential operation. This
// is not permission to infer a missing conceal step or discard other actions.
export function normalizeSourcePlacement(state,sourceText,steps){
  const targets=explicitCoverTargets(sourceText,{entities:getSceneAffordances(state).entities});
  const publicCovers=new Set(getSceneAffordances(state).capabilities.find(capability=>capability.id==='conceal')?.targetIds||[]);
  const normalized=[],reductions=[];
  for(let index=0;index<steps.length;index++){
    const first=steps[index],next=steps[index+1];
    if(first?.capability==='crouch'&&first.target==='self'&&next?.capability==='conceal'&&first.source===next.source&&
      targets.includes(next.target)&&publicCovers.has(next.target)){
      normalized.push(next);reductions.push({kind:'redundant_crouch_before_conceal',sourceStepIndexes:[index,index+1]});index++;
    }else normalized.push(first);
  }
  return {steps:normalized,reductions};
}

// A restriction applies across the whole turn, even when a different
// source clause contains a number or describes an imagined use of money.
export function reservesFunds(raw){
  const text=clean(unquoted(raw)).replace(/\s+/g,' ');
  const funds='(?:(?:all|every) )?(?:(?:the|my|our|these|those|that|this) )?(?:loose |old |hard earned |last |spending )?(?:coins?|crowns?|cash|money|change|pennies|gold|funds|purse|savings|balance)';
  const still='(?:right |exactly |completely |entirely )?(?:put|untouched|unmoved|intact|unspent|alone|as (?:it is|they are|is)|in place|where (?:it|they) (?:is|are|was|were|lie|lies|sit|sits|belong|belongs))';
  return new RegExp('(?:^|[.?!,;:] |\\b(?:but|and|while|with|so|meanwhile|that said) )'+funds+' (?:must |shall |should |will |are to |is to )?(?:stay(?:s|ing)?|remain(?:s|ing)?) '+still+'\\b').test(text)||
    new RegExp('\\b(?:leave|leaving|keep|keeping) '+funds+' '+still+'\\b').test(text);
}

export function validateActionRequest(state,sourceText,plan,{discourseReferences}={}){
  if(typeof sourceText!=='string'||!sourceText.trim()||!plan||!Array.isArray(plan.steps))return denied('A complete player request and action plan are required.');
  if(plan.mode!=='attempt')return ['question','statement','conditional','cancel','clarify'].includes(plan.mode)&&!plan.steps.length?
    allowed():denied('This non-action plan cannot contain executable steps.');
  const text=clean(unquoted(sourceText)),positive=positiveText(text),movement=movementConstraint(state,text);
  for(const step of plan.steps){
    if((step.capability==='pay'||step.target==='valley.coins')&&/\b(?:no|none|nothing|zero|neither|not a single)\b(?! more than)/.test(positive))
      return denied('You keep the coins where they are. No money changes hands.');
    // A pile can be visible while the player is only checking a
    // balance. A model suggestion needs transfer authority in its own
    // affirmative clause. Exclude nouns such as "my pocket" and "a
    // stash", as well as non-material uses of the verb "take".
    if(step.capability==='take'&&step.target==='valley.coins'){
      const changesHands=positive
        .replace(/\b(?:a|the|our|my|his|her|their|this|that) (?:[a-z-]+ ){0,2}(?:stash|pocket|take|haul|cut)\b/g,'reserve')
        .replace(/\btake (?:a |the |another |one |quick |careful )*(?:look|peek|glance|stock|count|tally|inventory|moment|note|time|measure)\b/g,'review');
      if(!/\b(?:take|grab|pocket|stow|scoop|bag|collect|pick up|lift|retrieve|gather|snag|bring|carry|sweep|slip|put|tuck|pour|tip|empty|transfer|remove|fish out|help myself|keep for myself|add (?:them|these|those|it) to)\b/.test(changesHands))
        return denied('The coins stay where they are. Do you want to move them into your purse?');
    }
    if(step.capability==='pay'){
      const head=directCommand(sourceText);
      if(/\b(?:tomorrow|later|afterwards?|eventually|someday|next (?:time|week|turn)|when i return|on my return|in (?:an? |one |two |three |\d+ )?(?:hour|day|week|turn)s?)\b/.test(positive.split(/[;.]/)[0]))
        return denied('You’ve named a later payment. Your crowns stay in your purse.');
      if(/^(?:give|hand|lend|donate|pass)\b/.test(head)&&!immediateTollHandover(sourceText)||
        /\b(?:pay|give|hand|send|pass|offer|toss)\b.*\b(?:her|them|mara|hunter|stranger|someone else)\b/.test(positive))
        return denied('That transfer does not settle Gorren’s toll. Nothing changes hands.');
    }
    if(step.capability==='tell_story'&&/\b(?:no|none|nothing|cannot|can.t|unable|never|not)\b/.test(positive))
      return denied('Gorren hears no story in those words. The toll still stands.');
    if(step.capability==='light'&&step.target==='tower.lantern'&&!/\b(?:lantern|lamp|it|that|this|signal)\b/.test(positive))
      return denied('That is not the signal lantern. No signal is lit.');
    if(['claim','seal','restore'].includes(step.capability)&&!/\b(?:beacon|rings|mechanism|it|this|that|moonlight|power|core)\b/.test(positive))
      return denied('That names no part of the beacon. Its fate remains undecided.');
    if(step.capability==='take'&&step.target==='valley.coins'&&/\b(?:bowl|container)\b.*\b(?:coins?|crowns?|money)\b/.test(text))
      return denied('The coins are still in the bowl. Do you want to pick up the bowl or pocket the coins?');
    if(step.capability==='take'&&step.target==='valley.bowl'&&!state.flags.reedsSearched&&/\b(?:without|leave|except|but not)\b.*\b(?:coins?|crowns?|money|anything)\b/.test(text))
      return denied('The coins are loose inside. Do you want to carry them in the bowl?');
    if(step.capability==='search'&&step.target==='valley.reeds'&&/\b(?:without|never|leave|not|no|don't|except|(?:reeds|reed ?bed|stalks) for)\b/.test(text))
      return denied('That kind of search would disturb the reeds or collect the coins. They remain as you found them.');
    if(step?.capability==='eat'){
      const consumption=consumptionRequest(state,sourceText,{proposed:true,discourseReferences});
      if(!consumption.allowed)return denied(consumption.reason);
      if(consumption.target!==step.target)
        return denied('That request identifies a different food from the proposed action. No food has been substituted or consumed, and your health is unchanged.');
    }
    if(['conceal','crouch'].includes(step?.capability)){
      const entities=getSceneAffordances(state).entities,targets=explicitCoverTargets(sourceText,{entities});
      if(targets.length&&(step.capability==='crouch'||!targets.includes(step.target))){
        const requested=targets.map(id=>entities.find(entity=>entity.id===id)?.label||id).join(' or ');
        return denied(step.capability==='crouch'?
          'Changing posture alone does not establish the requested placement behind '+requested+'. Taking cover there requires the conceal interaction, which establishes crouched cover. Your position has not changed.':
          'The requested placement is behind '+requested+', not the proposed cover. That different placement has not been carried out; your position has not changed.');
      }
    }
    if(['observe','peek','listen','read'].includes(step?.capability)){
      const catalog=getSceneAffordances(state),target=step.target==='here'?state.scene+'.scene':step.target;
      if(step.capability==='listen'&&requiresVisualPerception(sourceText,catalog.entities))
        return denied('You asked to look toward or visually identify the source. Listening alone does not carry out that visual method. No observation or discovery has been made; use an available looking action for the original request.');
      if(explicitExcludedTargets(sourceText,catalog.entities).some(id=>id===step.target||id===target))
        return denied('You explicitly excluded that object or asked to leave it alone. It has not been examined; choose the object you want to attend to.');
      if(physicalMethodInPerception(state,positive,catalog)){
        const entity=catalog.entities.find(item=>item.id===target&&item.visible);
        return denied('Looking or listening does not carry out the physical tool or touch method you described. That physical attempt has not been carried out.'+(entity?' What is established about '+entity.label.toLowerCase()+': '+entity.description:''));
      }
    }
    const contract=getActionBinding(state,step?.capability,step?.target)?.contract;
    if(!contract)continue; // Public pair and generic sensory validation belong to the engine.
    if(contract.movement.mode==='travel'&&movement.noTravel||contract.movement.mode==='local'&&movement.stationary)
      return denied('That would change your position, but you asked to stay here. You remain where you are.');
    // These public bindings collect the entire balance. A model cannot
    // enlarge a smaller share by naming the pile or searching its container.
    // Explicit shares use the regional quantity handler instead.
    if(step.target==='valley.coins'&&step.capability==='take'||step.target==='valley.reeds'&&step.capability==='search'){
      const amounts=moneyConstraints(positive);
      const pile=step.target==='valley.coins'?contract.amount.value:getActionBinding(state,'take','valley.coins')?.contract.amount?.value;
      if(amounts.some(x=>x.value!==pile)||
         /\b(?:single|one of|two of|only one|only two|just one|just two|a pair|a couple|some of|half of|all but|except|few of|one more|two more)\b/.test(positive)||
         pile!==1&&/\b(?:coin|crown)\b/.test(positive)&&!amounts.length)
        return denied('That would take a different number of coins. You leave them where they are.');
    }
    if(step.target==='valley.coins'&&step.capability==='take'){
      // Quantity is income, not a toll. A model proposal for the whole
      // pile cannot stand in for a request for a portion.
      if(/\b(?:half|some|few|couple|part|either|each|all but|another|one of|two of|leave|except)\b/.test(positive))
        return denied('That would take a different number of coins. You leave them where they are.');
    }else if(contract.amount?.unit==='crowns'){
      const fixed=contract.amount.value;
      const restrictions=sourceConstraints(sourceText,{entities:getSceneAffordances(state).entities});
      if(fixed>0&&restrictions.constraints.some(rule=>rule.type==='maxSpend'&&rule.amount===0))
        return denied('That payment conflicts with your instruction to keep your money. No crowns have been spent.');
      if(moneyConstraints(positive).some(x=>x.limit==='max'?fixed>x.value:x.limit==='min'?fixed<x.value:fixed!==x.value))
        return denied('Gorren’s toll is '+fixed+' crowns. Paying it would spend a different amount than you requested. Your money stays with you.');
      if(/\b(?:i\s+)?offer\b/.test(positive)&&!/\b(?:pay|spend|hand|give|toss)\b/.test(positive))
        return denied('You have offered terms; Gorren has not agreed to them. Paying his toll would spend '+fixed+' crowns now, so your money stays with you.');
    }
    if(contract.method.id==='sword_hilt_force'&&forceConflict(text,positive))
      return denied('Forcing this lock uses your sword hilt and can cost 3 health. Your requested method has not been resolved; the hatch is unchanged.');
    if(contract.method.id==='stone_throw'&&stoneConflict(text,positive))
      return denied('A stone thrown into the ravine would distract Gorren. Your requested method is different, so no stone is thrown and the distraction has not been carried out.');
    if(toolConflict(state,contract,text,positive))
      return denied('This would '+contract.method.description[0].toLowerCase()+contract.method.description.slice(1)+'. Your requested tool or constraint differs, so that approach has not been resolved and nothing has been changed.');
  }
  return allowed();
}

// Turn restrictions are compiled only from exact player sources. The language
// plan selects actions; it cannot submit or weaken these predicates.
const compiledTurns=new WeakSet();
const NONCONTACT=new Set(['observe','listen','peek','read','talk','tell_story','warn','stand','crouch','lie_down','relax','rest']);
const noncontactStep=step=>NONCONTACT.has(step.capability)||step.capability==='ready'&&step.target==='self';
const POSTURES={stand:'standing',crouch:'crouched',lie_down:'prone',conceal:'crouched',move:'standing'};
const constraintFailure=reason=>({allowed:false,reason,rules:[],summary:[]});
const constraintName=text=>clean(text).trim().replace(/^(?:(?:the|a|an|my|this|that|these|those|current)\s+)+/,'').replace(/[.!?]+$/,'');
const escapeConstraint=text=>text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function catalogRestrictionTargets(entities,phrase,{exact=true,allowRoutes=false}={}){
  const resolved=namedObjectTargets(entities,phrase,{exact,allowRoutes});
  return resolved.status==='resolved'?resolved.targetIds:[];
}
function refusalTargets(entities,command,capabilities){
  const travel=capabilities.includes('move');
  const directed=travel&&directedOperation(command,entities);
  if(directed?.capability==='move')return {status:'resolved',targetIds:[directed.target]};
  return namedObjectTargets(entities,command,{exact:false,allowRoutes:travel});
}
function excludedTargets(entities,rule){
  if(rule.targetKind==='route')return entities.filter(entity=>entity.visible&&entity.kind==='route').map(entity=>entity.id);
  const resolved=namedObjectTargets(entities,rule.name,{allowRoutes:true});
  if(resolved.status==='resolved')return resolved.targetIds;
  // A named obstruction and the cover operation offered under that same
  // catalog name must both remain excluded. This is not a choice between
  // distinct possessions: require exactly one object and one cover with the
  // same established owner. Other ambiguous names still need clarification.
  const candidates=entities.filter(entity=>resolved.targetIds.includes(entity.id));
  return candidates.length===2&&candidates.some(entity=>entity.kind==='object')&&
    candidates.some(entity=>entity.kind==='cover')&&candidates[0].owner===candidates[1].owner?resolved.targetIds:[];
}
function explicitRestrictionObject(entities,source){
  if(!source)return null;
  const directed=directedOperation(source.text,entities);
  if(directed&&['observe','peek'].includes(directed.capability)&&directed.target!=='here')return [directed.target];
  const parts=clean(outsideQuotes(source.text)).split(/\s*[,;]\s*(?:(?:and then|then|and|but|while)\s+)?|\s+(?:and then|then|and|but|while)\s+|\s+(?=without\b)/)
    .map(part=>part.trim()).filter(Boolean);
  let targets=null;
  for(const part of parts){
    if(sourceConstraints(part,{entities}).complete)continue;
    // A protected utterance cannot supply an operative object by stripping
    // its report, question, promise or future tense down to an inner command.
    if(classifySourceForm(part,{entities}))return [];
    let head=commandHead(part).replace(/^(?:(?:only|just|merely)\s+)+/,'');
    head=head.replace(/^take\s+(?:(?:a|another|careful|closer|quick)\s+)*look\s+(?:at\s+)?/,'inspect ');
    const object=/^[a-z][a-z-]*\s+(?:(?:at|to|towards?|over|into|on)\s+)?(.+)$/.exec(head)?.[1];
    if(!object)return [];
    // Resolve the complete direct object before any location, instrument or
    // purpose. A box beside a lantern remains an unknown box; a later known
    // noun cannot become the antecedent merely because it supports an action.
    const name=object.replace(/[.!?]+$/,'').trim()
      .replace(/\s+(?:for|with|using|from|beside|near|behind|above|below|at|on|in|of|towards?|through|past|between|beyond|without)\b.*$/,'')
      .replace(/\s+(?:(?:carefully|closely|quietly|slowly|briefly|again|now)|once more)$/,'').trim();
    if(/^(?:it|them|him|her|this|that|here|there)$/.test(name))return [];
    const named=excludedTargets(entities,{name});
    if(!named.length)return [];
    if(targets&&JSON.stringify([...targets].sort())!==JSON.stringify([...named].sort()))return [];
    targets=named;
  }
  return targets;
}
function sourceRestrictionTargets(entities,rule,source,previous){
  const word=clean(rule.name||'').trim().replace(/[.!?]+$/,'');
  if(!/^(?:it|them|him|her|this|that)$/.test(word))return excludedTargets(entities,rule);
  // Only explicit objects in these original sources establish this local
  // antecedent. Saved focus, generated prose and proposed targets are absent.
  const own=explicitRestrictionObject(entities,source);
  const targets=own===null?explicitRestrictionObject(entities,previous):own;
  if(!targets?.length)return [];
  return targets.every(id=>{
    const entity=entities.find(item=>item.id===id);
    if(word==='them')return entity?.referenceNumber==='plural'||entity?.pronouns?.includes('them');
    if(['him','her'].includes(word))return ['actor','body'].includes(entity?.kind)&&entity?.pronouns?.includes(word);
    if(word==='it')return entity?.referenceNumber!=='plural'||entity?.pronouns?.includes('it');
    return true;
  })?targets:[];
}
function restrictionCover(entities,coverId,name){
  const covers=entities.filter(entity=>entity.visible!==false&&entity.kind==='cover');
  // The restriction itself asks for cover, so an obstruction and the cover
  // relation it provides are not competing ordinary-object interpretations.
  const targets=name===undefined?[]:namedObjectTargets(entities,name).targetIds.filter(id=>covers.some(entity=>entity.id===id));
  if(name!==undefined&&targets.length!==1)return {targets,reason:'The cover named in your restriction is not uniquely established here. No other obstruction has been substituted for it.'};
  const cover=covers.find(entity=>entity.id===coverId);
  if(!cover)return {targets,reason:'You have no established cover to preserve. This restriction cannot make you hidden by itself.'};
  if(targets.length&&targets[0]!==cover.id)return {targets,reason:'You are not behind the cover named in this restriction. Remaining sheltered there cannot move you into it.'};
  return {targets,cover};
}
function sourceEntryCover(initial,sources,steps,scope){
  let coverId=initial.flags?.coverId;
  if(scope.kind!=='source')return coverId;
  const entry=sources.findIndex(source=>source.id===scope.sourceId),entities=getSceneAffordances(initial).entities;
  for(const step of steps){
    if(sources.findIndex(source=>source.id===step.source)>=entry)continue;
    const target=step.resolvedTarget||step.target,contract=getActionBinding(initial,step.capability,target)?.contract;
    if(step.capability==='stand'||step.capability==='move'||contract?.movement.mode==='travel')coverId=null;
    if(step.capability==='conceal'&&entities.some(entity=>entity.id===target&&entity.visible&&entity.kind==='cover'))coverId=target;
    for(const effect of contract?.effects||[])if(effect.type==='local_context'&&Object.hasOwn(effect,'coverId'))coverId=effect.coverId;
  }
  // This projection authorizes no effect. Earlier steps still execute through
  // their real prerequisites, and the per-step check below requires this
  // obstruction to be present in the actual state before preservation begins.
  return coverId;
}
function appliesTo(rule,source){return rule.scope.kind==='turn'||rule.scope.sourceId===source;}
function restrictionScope(spec,standalone,previous,source){
  return spec.explicitTurn||standalone&&!previous?{kind:'turn'}:
    {kind:'source',sourceId:standalone?previous.id:source.id};
}
function explicitSpeechTargets(state,text){
  const head=clean(outsideQuotes(text)).trim().replace(/^please\s+/,'').replace(/^(?:i|we)\s+/,'');
  return getSceneAffordances(state).entities.filter(entity=>entity.visible&&entity.kind==='actor'&&
    [entity.label,...entity.aliases||[]].some(alias=>{
      const name=escapeConstraint(clean(alias));
      return new RegExp('^(?:'+name+'\\s*,|(?:promise|tell|ask)\\s+(?:to\\s+)?'+name+'\\b|(?:say|report|speak|talk|swear|pledge)\\s+(?:to|with)\\s+'+name+'\\b)').test(head);
    })).map(entity=>entity.id);
}
function stepRestriction(state,step,rule){
  const target=step.resolvedTarget||step.target;
  const contract=getActionBinding(state,step.capability,target)?.contract;
  return operationRestriction(step,rule,contract);
}
function operationRestriction(step,rule,contract){
  const target=step.resolvedTarget||step.target;
  if(rule.type==='onlyAction'&&!rule.capabilities.includes(step.capability))
    return 'That action conflicts with your instruction to use only the stated sensory method.';
  // Following a route is not reaching into or handling an object. Stationary
  // position has its own restriction and must not be inferred from this one.
  if(rule.type==='noncontact'&&!noncontactStep(step)&&step.capability!=='move')
    return 'That physical interaction conflicts with your instruction not to reach in or make contact.';
  if(rule.type==='location'){
    if(step.capability==='move'||contract?.movement.mode==='travel'){
      const destination=contract?.movement.destination||target?.replace(/^route\./,'');
      if(!rule.allowArrival||destination!==rule.scene)return 'That travel conflicts with your instruction to remain at the specified location.';
    }
    if(rule.stationary&&contract?.movement.mode==='local')return 'That local movement conflicts with your instruction to keep your position.';
  }
  if(rule.type==='cover'&&(['move','stand'].includes(step.capability)||step.capability==='conceal'&&target!==rule.coverId))
    return 'That action would leave your established cover, contrary to your restriction.';
  if(rule.type==='posture'&&POSTURES[step.capability]&&POSTURES[step.capability]!==rule.posture)
    return 'That action would change the posture you asked to preserve.';
  if(rule.type==='forbidPosture'&&POSTURES[step.capability]===rule.posture)
    return 'That action adopts the posture you explicitly refused, including when it is part of entering cover.';
  if(rule.type==='excludeTarget'){
    const involved=rule.targetKind==='route'&&(target.startsWith('route.')||step.capability==='move'||contract?.movement.mode==='travel')||
      rule.targetIds.includes(target)||contract?.method.toolIds.some(id=>rule.targetIds.includes(id));
    if(involved&&(rule.attention||!noncontactStep(step)))
      return rule.attention?'You asked to leave that target alone; this step would interact with it.':
        'You asked not to touch or manipulate that target; this step uses it physically. Looking and listening remain possible.';
  }
  if(rule.type==='forbidAction'&&rule.capabilities.includes(step.capability)&&(!rule.targetIds.length||rule.targetIds.includes(target)))
    return 'That action conflicts with an explicit refusal elsewhere in this request.';
  return null;
}

const planningRecord=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&
  (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const planningId=value=>typeof value==='string'&&/^[a-z][a-z0-9_.:-]{0,79}$/u.test(value);
function planningError(message){throw new TypeError('Invalid planning restriction context: '+message);}

// Derive from the same plain public context used by the planner. No supplied
// blocked-pair packet or object identity is trusted, and JSON round trips are
// supported. This is a conservative generation aid, never execution approval.
export function planningRestrictionsFor(context){
  if(!Object.hasOwn(context,'sourceClauses'))return [];
  const sources=validateSourceContext(context),entities=context.entities;
  // Capability-only callers can still construct and parse response schemas.
  // Without a public entity catalog, no additional restriction can be derived
  // here; prompt construction separately requires that catalog as before.
  if(entities===undefined)return [];
  if(!Array.isArray(entities)||!Array.isArray(context.capabilities))planningError('public entities and capabilities are required.');
  const canonical=createSourceClauses(context.sourceText,{entities});
  if(canonical.length!==sources.length||canonical.some((source,index)=>
    ['id','start','end','text','guard','families'].some(key=>JSON.stringify(source[key])!==JSON.stringify(sources[index][key]))))
    planningError('source restrictions must match their exact original clauses.');
  const visible=new Set(entities.filter(entity=>entity.visible!==false).map(entity=>entity.id));
  const pairs=[];
  for(const capability of context.capabilities)for(const target of capability.targetIds||[])
    if(visible.has(target))pairs.push({capability:capability.id,target});
  const pairKeys=new Set(pairs.map(step=>step.capability+'|'+step.target)),operations=new Map();
  if(context.operations!==undefined){
    if(!Array.isArray(context.operations))planningError('operations must be an array.');
    for(const operation of context.operations){
      const key=operation?.capability+'|'+operation?.target;
      if(!planningRecord(operation)||!pairKeys.has(key)||operations.has(key))planningError('operations must be unique public capability/target pairs.');
      if(operation.tools!==undefined&&(!Array.isArray(operation.tools)||operation.tools.some(tool=>!planningId(tool))))planningError('operation tools must be bounded IDs.');
      if(operation.amount!==undefined&&(!planningRecord(operation.amount)||typeof operation.amount.unit!=='string'||
        !Number.isFinite(operation.amount.value)||operation.amount.value<0))planningError('operation amount must be a finite nonnegative quantity.');
      if(operation.movement!==undefined&&!['stay','local','travel'].includes(operation.movement))planningError('operation movement must be an established mode.');
      if(operation.destination!==undefined&&!planningId(operation.destination))planningError('operation destination must be a bounded ID.');
      operations.set(key,{method:{toolIds:operation.tools||[]},amount:operation.amount,
        movement:{mode:operation.movement||(operation.destination?'travel':null),destination:operation.destination}});
    }
  }
  const possible=sources.filter(source=>sourceDispositionOptions(source).includes('attempt'));
  const results=[];
  for(const candidate of possible){
    const rules=[],requirements=[];
    const visual=requiresVisualPerception(candidate.text,entities);
    if(visual)requirements.push({forbid:['listen']});
    // This is the same explicit placement used by the execution guard. It
    // does not infer an unfamiliar verb's action family or remove preparatory
    // steps from an unknown compound. The complete source remains available.
    const placement=explicitCoverTargets(candidate.text,{entities});
    if(placement.length)requirements.push({placementFor:['crouch','conceal'],coverTargets:placement,plainCrouchInsufficient:true});
    for(const [index,source] of sources.entries()){
      // An unknown clause elsewhere might resolve to speech or a question.
      // Only this candidate's own assumed execution, an explicit command or
      // an engine-recognized restriction establishes an active rule here.
      const active=source.id===candidate.id||['constraint','cancel'].includes(source.guard)||!source.guard&&source.families;
      if(!active)continue;
      const parsed=sourceConstraints(source.text,{entities});
      const standalone=source.guard==='constraint'||source.guard==='cancel'&&parsed.complete;
      let specs=parsed.constraints;
      if(source.guard==='cancel'&&!specs.length&&parsed.explicitTurn){
        const command=commandHead(parsed.body).replace(/^(?:do not|don't|never|will not|won't|refuse to|avoid)\s+/,'');
        const capabilities=families(command);
        if(capabilities){
          const targets=refusalTargets(entities,command,capabilities);
          // An unresolved owner is not a targetless ban on every other
          // person's object. Execution asks for the missing identity instead.
          if(targets.status==='ambiguous'||targets.explicitOwner&&targets.status!=='resolved')continue;
          specs=[{type:'forbidAction',capabilities,targetIds:targets.targetIds,explicitTurn:true}];
        }
      }
      for(const spec of specs){
        let previous;
        if(standalone&&!spec.explicitTurn){
          const prior=possible.filter(item=>sources.indexOf(item)<index);
          // If another possible action intervenes, the actual preceding step
          // depends on the model's dispositions. Do not guess its scope.
          if(prior.length&&prior.at(-1).id!==candidate.id)continue;
          previous=prior.at(-1);
        }
        const scope=restrictionScope(spec,standalone,previous,source);
        if(scope.kind==='source'&&scope.sourceId!==candidate.id)continue;
        const rule={...spec,scope};delete rule.explicitTurn;delete rule.paymentHead;
        if(rule.type==='location'){
          if(rule.anchor==='there')continue; // The selected earlier move establishes this anchor.
          if(rule.anchor==='named'){
            const places=currentPlaces[context.scene],name=constraintName(rule.name);
            if(!places||!new RegExp('^(?:'+places+')$').test(name))continue;
            rule.scene=context.scene;
          }else rule.scene=scope.kind==='turn'?context.scene:null;
          rule.allowArrival=false;
        }
        if(rule.type==='cover'){
          const resolved=restrictionCover(entities,context.coverId,rule.name);
          if(resolved.reason){
            // A later source may follow an earlier concealment. Report only
            // the current fact; do not prune candidates using a guessed state.
            if(resolved.targets.length===1)requirements.push({preserveCover:resolved.targets[0],currentlyEstablished:false});
            continue;
          }
          rule.coverId=resolved.cover.id;
        }
        if(rule.type==='posture'&&scope.kind==='turn'&&context.posture!==rule.posture)continue;
        if(rule.type==='excludeTarget'||rule.type==='forbidAction'&&rule.name){
          const referencePrevious=previous||possible.filter(item=>sources.indexOf(item)<index).at(-1);
          rule.targetIds=sourceRestrictionTargets(entities,rule,source,referencePrevious);
          if(!rule.targetIds.length&&rule.targetKind!=='route')continue;
        }
        if(['maxSpend','minimumGold'].includes(rule.type)&&(!Number.isFinite(rule.amount)||rule.amount<0||rule.amount>9999))continue;
        rules.push(rule);
      }
    }
    if(!rules.length&&!requirements.length)continue;
    const forbidden=pairs.filter(step=>{
      if(visual&&step.capability==='listen')return true;
      const operation=operations.get(step.capability+'|'+step.target);
      const cost=step.capability==='pay'&&operation?.amount?.unit==='crowns'?operation.amount.value:0;
      return rules.some(rule=>operationRestriction(step,rule,operation)||rule.type==='maxSpend'&&cost>rule.amount);
      // Do not prune minimumGold: an earlier action might supply income. Nor
      // does an absent tool/prerequisite prove a later step cannot use it.
    });
    const descriptions=[...requirements,...rules.map(rule=>rule.type==='maxSpend'?{spendAtMost:rule.amount}:
      rule.type==='minimumGold'?{retainAtLeast:rule.amount}:
      rule.type==='location'?{stay:rule.scene||'current location at this step',...(rule.stationary?{stationary:true}:{})}:
      rule.type==='cover'?{preserveCover:rule.coverId}:rule.type==='posture'?{preservePosture:rule.posture}:
      rule.type==='forbidPosture'?{doNotAdoptPosture:rule.posture}:
      rule.type==='onlyAction'?{only:rule.capabilities}:rule.type==='noncontact'?{noPhysicalContact:true}:
      rule.type==='excludeTarget'?rule.targetKind==='route'?{[rule.attention?'leaveRoutesAlone':'doNotTouchRoutes']:true}:
        {[rule.attention?'leaveAlone':'doNotTouch']:rule.targetIds}:
      {forbid:rule.capabilities,...(rule.targetIds.length?{targets:rule.targetIds}:{})})];
    results.push({source:candidate.id,restrictions:descriptions,forbidden});
  }
  return results;
}

export function compileTurnConstraints(initial,raw,sources,plan){
  if(typeof raw!=='string'||!Array.isArray(sources)||!plan||!Array.isArray(plan.steps))return constraintFailure('The complete original sources and plan are required to check restrictions.');
  let canonical;
  try{canonical=createSourceClauses(raw,{entities:getSceneAffordances(initial).entities});}
  catch(error){return constraintFailure(error.message);}
  if(sources.length!==canonical.length||sources.some((source,index)=>['id','start','end','text'].some(key=>source?.[key]!==canonical[index][key])))
    return constraintFailure('Restriction sources must be the exact original contiguous ranges.');
  if(plan.version===2){
    const validation=validateSourcePlan({sourceText:raw,sourceClauses:canonical,entities:getSceneAffordances(initial).entities},plan);
    if(!validation.allowed)return constraintFailure(validation.reason);
  }
  const immediate=canonical.filter(source=>!source.guard);
  const steps=plan.steps.map((step,index)=>({...step,source:step.source||
    (immediate.length===1?immediate[0].id:immediate[index]?.id)}));
  if(steps.some(step=>!canonical.some(source=>source.id===step.source)))return constraintFailure('Every physical step needs an original source before its restrictions can be checked.');
  const rules=[];
  for(const [index,source] of canonical.entries()){
    const disposition=plan.version===2?plan.clauses[source.id]:source.guard||'attempt';
    if(['question','statement','promise','conditional','clarify'].includes(disposition))continue;
    const parsed=sourceConstraints(source.text,{entities:getSceneAffordances(initial).entities}),previous=canonical.slice(0,index).findLast(candidate=>steps.some(step=>step.source===candidate.id));
    const standalone=disposition==='constraint'||disposition==='cancel'&&parsed.complete;
    let specs=parsed.constraints;
    // An ordinary cancellation withdraws a proposed act; it does not forbid
    // a new, later instruction. The binder resolves backwards revocations.
    // Only an explicit turn-wide refusal adds a prospective action ban here.
    if(disposition==='cancel'&&!specs.length&&steps.length&&parsed.explicitTurn){
      const command=commandHead(parsed.body).replace(/^(?:do not|don't|never|will not|won't|refuse to|avoid)\s+/,'');
      const deniedFamilies=families(command);
      if(!deniedFamilies)return constraintFailure('A restriction in your request has no established scope or target yet. Please make it explicit before the combined turn proceeds.');
      const targets=refusalTargets(getSceneAffordances(initial).entities,command,deniedFamilies);
      if(targets.status==='ambiguous'||targets.explicitOwner&&targets.status!=='resolved')
        return constraintFailure('The object or owner in your restriction is not uniquely established here. No other possession has been substituted for it.');
      specs=[{type:'forbidAction',capabilities:deniedFamilies,targetIds:targets.targetIds,explicitTurn:true}];
    }
    for(const spec of specs){
      const scope=restrictionScope(spec,standalone,previous,source);
      const rule={...spec,source:source.id,start:source.start,end:source.end,text:source.text,scope};
      delete rule.explicitTurn;delete rule.paymentHead;
      if(spec.type==='location'){
        if(spec.anchor==='there'){
          const move=steps.filter(step=>step.capability==='move'&&canonical.findIndex(candidate=>candidate.id===step.source)<=index).at(-1);
          if(!move||!move.target?.startsWith('route.'))return constraintFailure('“There” does not identify an established destination for this restriction.');
          rule.scene=move.target.slice(6);rule.allowArrival=true;
          if(scope.kind==='source')rule.scope={kind:'source',sourceId:move.source};
        }else if(spec.anchor==='named'){
          const name=constraintName(spec.name),places=currentPlaces[initial.scene];
          if(!places||!new RegExp('^(?:'+places+')$').test(name))return constraintFailure('That place is not established as your current location; the restriction cannot silently move you there.');
          rule.scene=initial.scene;rule.allowArrival=false;
        }else{rule.scene=scope.kind==='turn'?initial.scene:null;rule.allowArrival=false;}
      }
      if(spec.type==='cover'){
        const resolved=restrictionCover(getSceneAffordances(initial).entities,sourceEntryCover(initial,canonical,steps,scope),spec.name);
        if(resolved.reason)return constraintFailure(resolved.reason);
        rule.coverId=resolved.cover.id;
      }
      if(spec.type==='posture'&&scope.kind==='turn'&&initial.flags?.posture!==spec.posture)
        return constraintFailure('That posture is not your recorded starting posture; remaining in it cannot establish it retroactively.');
      if(spec.type==='excludeTarget'||spec.type==='forbidAction'&&spec.name){
        rule.targetIds=sourceRestrictionTargets(getSceneAffordances(initial).entities,spec,source,previous);
        if(!rule.targetIds.length&&spec.targetKind!=='route')return constraintFailure('The object in your restriction is not uniquely established here. It has not been silently substituted with another target.');
      }
      if(['maxSpend','minimumGold'].includes(spec.type)&&(!Number.isFinite(spec.amount)||spec.amount<0||spec.amount>9999))
        return constraintFailure('That monetary restriction is outside the supported crown range.');
      if(spec.type==='minimumGold'&&scope.kind==='turn'&&initial.gold<spec.amount)
        return constraintFailure('You currently have fewer crowns than the amount you asked to retain. No money has been created or spent.');
      rules.push(rule);
    }
  }
  const spoken=canonical.flatMap(source=>['promise','statement','question'].includes(plan.clauses?.[source.id]||source.guard)?
    explicitSpeechTargets(initial,source.text).map(target=>({source:source.id,capability:'talk',target})):[]);
  const ordered=[...steps,...spoken].sort((a,b)=>canonical.findIndex(source=>source.id===a.source)-canonical.findIndex(source=>source.id===b.source));
  const projected={crowns:0,sources:{},possibleGold:initial.gold};
  for(const step of ordered){
    const contract=getActionBinding(initial,step.capability,step.target)?.contract;
    const cost=step.capability==='pay'&&contract?.amount?.unit==='crowns'?Math.max(0,contract.amount.value):0;
    projected.crowns+=cost;projected.sources[step.source]=(projected.sources[step.source]||0)+cost;
    // An optimistic bound avoids rejecting a retention floor when an earlier
    // authored operation might supply money. The actual postcheck remains the
    // authority; projected income never creates a resource or a discovery.
    projected.possibleGold+=Math.max(0,...(contract?.effects||[]).filter(effect=>effect.type==='resource'&&effect.key==='gold').map(effect=>effect.delta))-cost;
    for(const rule of rules){
      if(!appliesTo(rule,step.source))continue;
      const conflict=stepRestriction(initial,step,rule);if(conflict)return constraintFailure(conflict);
      if(rule.type==='maxSpend'&&(rule.scope.kind==='turn'?projected.crowns:projected.sources[step.source])>rule.amount)
        return constraintFailure('The planned fixed costs exceed your '+rule.amount+'-crown spending limit. No part of this turn has been carried out.');
      if(rule.type==='minimumGold'&&projected.possibleGold<rule.amount)
        return constraintFailure('The planned fixed costs would leave fewer than the '+rule.amount+' crowns you asked to retain. No part of this turn has been carried out.');
    }
  }
  const compiled={allowed:true,reason:null,rules:rules.map(rule=>Object.freeze({...rule,scope:Object.freeze(rule.scope),
    ...(rule.targetIds?{targetIds:Object.freeze([...rule.targetIds])}:{}),...(rule.capabilities?{capabilities:Object.freeze([...rule.capabilities])}:{})})),
    summary:[...new Set(rules.map(rule=>rule.text.trim()))],stepSources:steps.map(step=>step.source),sourceIds:canonical.map(source=>source.id)};
  Object.freeze(compiled.rules);Object.freeze(compiled.summary);Object.freeze(compiled.stepSources);Object.freeze(compiled.sourceIds);Object.freeze(compiled);
  compiledTurns.add(compiled);return compiled;
}

export function validateTurnConstraints(before,after,step,compiled,spentSoFar={crowns:0,sources:{}}){
  const fail=reason=>({allowed:false,reason,spentSoFar});
  if(!compiledTurns.has(compiled)||!compiled.allowed)return fail('Only engine-compiled restrictions can authorize a turn result.');
  if(!step||typeof step.source!=='string'||!compiled.sourceIds.includes(step.source))return fail('The candidate step needs its original source ID for restriction checks.');
  const priorSources=spentSoFar?.sources||{};
  if(!Number.isFinite(spentSoFar?.crowns)||spentSoFar.crowns<0||Object.values(priorSources).some(value=>!Number.isFinite(value)||value<0))
    return fail('The cumulative spending record is invalid.');
  const spent=Math.max(0,before.gold-after.gold),next={crowns:spentSoFar.crowns+spent,sources:{...priorSources,
    [step.source]:(priorSources[step.source]||0)+spent}};
  for(const rule of compiled.rules){
    if(!appliesTo(rule,step.source))continue;
    const conflict=stepRestriction(before,step,rule);if(conflict)return fail(conflict);
    if(rule.type==='location'&&after.scene!==(rule.scene??before.scene))return fail('The candidate result would leave the location you asked to preserve.');
    if(rule.type==='cover'&&before.flags?.coverId!==rule.coverId)return fail('The cover you asked to preserve was not established before this source began.');
    if(rule.type==='cover'&&after.flags?.coverId!==rule.coverId)return fail('The candidate result would leave your established cover.');
    if(rule.type==='posture'&&after.flags?.posture!==rule.posture)return fail('The candidate result would change the posture you asked to preserve.');
    if(rule.type==='maxSpend'&&(rule.scope.kind==='turn'?next.crowns:next.sources[step.source])>rule.amount)
      return fail('The candidate result would exceed your '+rule.amount+'-crown spending limit.');
    if(rule.type==='minimumGold'&&after.gold<rule.amount)return fail('The candidate result would leave fewer crowns than you asked to retain.');
  }
  return {allowed:true,reason:null,spentSoFar:next};
}

function positiveNamedTargets(entities,phrase,{routeScope=false}={}){
  const ownership=objectOwnership(entities,phrase);
  if(['missing','ambiguous'].includes(ownership.status))return {status:ownership.status,ids:[]};
  const routeNamed=routeScope||/\s+(?:route|path|trail)$/.test(ownership.name);
  const name=routeNamed?ownership.name.replace(/\s+(?:route|path|trail)$/,''):ownership.name,found=[];
  for(const entity of entities){
    if(entity.visible===false||['context','scene','environment','self'].includes(entity.kind)||
      (routeNamed?entity.kind!=='route':entity.kind==='route'))continue;
    if(ownership.owner&&(entity.owner||(entity.id.startsWith('inventory.')?'self':null))!==ownership.owner)continue;
    for(const alias of [entity.label,...entity.aliases||[]]){
      const bare=clean(alias).replace(/^(?:the|a|an)\s+/,'');
      if(name===bare||! /\b(?:and|or|of|from|with|in|on|at|to)\b/.test(name)&&
        new RegExp('^(?:[a-z-]+\\s+){1,3}'+escapeConstraint(bare)+'$').test(name)){
        found.push(entity);break;
      }
    }
  }
  const ordinary=found.filter(entity=>entity.kind!=='cover'),selected=ordinary.length?ordinary:found;
  const ids=[...new Set(selected.map(entity=>entity.id))];
  return {status:ids.length===1?'resolved':ids.length?'ambiguous':'missing',ids};
}
function positiveSlotTarget(context,slot,step,{afterTravel=false}={}){
  // Food identity/quantity is resolved by the dedicated consumption contract
  // against each actual intermediate state, including a preceding meal.
  if(step.capability==='eat')return null;
  // A destination observation names objects against the actual arrived scene,
  // not the original scene's public catalog. The neutral placeholder retains
  // the complete original method/target for ordered execution to resolve.
  if(afterTravel&&step.target==='here'&&['observe','listen','peek','read'].includes(step.capability))return null;
  const head=directCommand(slot.text);
  const route=landmarkReading(head,context.entities||[]);
  if(route?.reason)return route.reason;
  if(route)return step.capability==='move'&&step.target===route.target?null:'That would lead away from the route you described.';
  const directed=directedOperation(slot.text,context.entities||[]);
  if(directed){
    const local=directed.target==='here'&&step.target===context.scene+'.scene';
    const relative=step.target==='here'&&['observe','peek'].includes(directed.capability);
    if(directed.capability!==step.capability||directed.target!==step.target&&!local&&!relative)
      return 'That proposal changes the requested method or its destination. No different target has been substituted.';
    return null;
  }
  const gesture=gestureSubject(slot.text,context.entities||[]);
  if(gesture)return gesture.target===step.target&&gesture.allows(step.capability)?null:'That would change what you focused on or how you approached it.';
  const sense=sceneReading(head,context.entities||[]);
  if(sense?.ambiguous)return 'Which do you mean — '+sense.candidates.map(e=>e.label.toLowerCase()).join(' or ')+'?';
  if(sense)return sense.target===step.target&&sense.methods.includes(step.capability)?null:'That would change what you wanted to examine or how you approached it.';
  const phrase=slot.targetText;
  if(step.capability==='ready'&&!phrase&&step.target!=='self')return 'Body readiness does not name an item to ready.';
  if(!phrase)return null;
  const normalized=clean(phrase).trim().replace(/[.!?,;]+$/,'');
  // These identities depend on the actual preceding operation, not on a
  // precommit guess from the original state's focus. Execution resolves them.
  if(/^(?:it|them|him|her|this|that|here|there)(?:$|\s+(?:again|now|once|more|where|with|without|from|under|beneath|above|below|behind|beside|near|after|before|at|in|on)\b)/.test(normalized))return null;
  if(/^(?:myself|ourselves)$/.test(normalized)||
    /^(?:my|our)\s+(?:own\s+)?(?:head|body|face|eyes?|ears?|gaze|hands?|fists?|feet|stance|balance|breathing|guard|posture|position|surroundings)\b/.test(normalized))
    return step.capability==='ready'&&step.target!=='self'?'Body readiness cannot ready an unrequested item.':null;
  if(/^(?:around|about|again|now|carefully|closely|quietly|slowly|briefly|out|ahead|back)(?:\s+(?:around|again|now|carefully|closely|quietly|slowly|briefly|out|ahead|back))*$/.test(normalized))return null;
  if(slot.targetRole==='location'&&step.capability==='listen')return null;
  if(['listen','peek','observe'].includes(step.capability)&&
    /^(?:(?:the|my|our|this|current)\s+)?(?:room|area|place|scene|surroundings|activity|view|way|path ahead)$/.test(normalized)){
    return ['here',context.scene+'.scene',context.scene+'.environment'].includes(step.target)?null:
      'That general local observation does not name the proposed separate object.';
  }
  const resolved=positiveNamedTargets(context.entities||[],phrase);
  const reference=resolveActionReference(context,slot.text,{capability:step.capability,namedTargets:true});
  if(['missing','unavailable','ambiguous'].includes(reference.status))return reference.reason||'That requested object is not uniquely established.';
  if(step.capability==='move'){
    const destination=positiveNamedTargets(context.entities||[],phrase,{routeScope:true});
    if(destination.status==='resolved'&&destination.ids[0]===step.target)return null;
  }
  if(resolved.status==='resolved'){
    const expected=resolved.ids[0];
    // A named cover relation and the obstruction it belongs to are distinct
    // authored targets. Conceal may use its explicitly named cover identity.
    if(step.capability==='conceal'&&explicitCoverTargets(slot.text,{entities:context.entities||[]}).includes(step.target))return null;
    const entity=context.entities.find(entity=>entity.id===expected);
    if(expected!==step.target&&!(step.capability==='move'&&entity?.routeTarget===step.target)&&
      !(step.target==='here'&&['observe','peek','listen','read'].includes(step.capability)))return 'That operation names a different positive target from its original requested act.';
    return null;
  }
  if(resolved.status==='ambiguous')return 'The positive target of that requested act is not uniquely established.';
  // The existing contracts retain responsibility for abstract payment/travel
  // wording and authored methods. Perceptual named objects cannot be replaced
  // with a convenient nearby object simply because it has a legal capability.
  if(['observe','listen','peek','read','ready'].includes(step.capability)){
    const owned=objectOwnership(context.entities||[],phrase);
    const otherName=namedObjectTargets(context.entities||[],slot.text,{exact:false,allowRoutes:true}).targetIds.length>0;
    const relational=/\b(?:that|which|who|where)\b/.test(phrase);
    if(!slot.families&&!owned.explicit&&!otherName&&!/\b(?:missing|unknown|nonexistent|imaginary)\b/.test(phrase)||relational)return null;
    return 'The positive target is not uniquely established here. No other public object has been substituted for that named target.';
  }
  return null;
}
function coverageError(code,reason,sourceId){return {allowed:false,reason,code,...(sourceId?{sourceId}:{})};}

/** Whole-plan source/act admission. No state, focus, history or effect is changed. */
export function validatePlanActionCoverage(context,plan){
  if(plan?.version!==2||plan.mode!=='attempt')return {allowed:true,reason:null,code:null,stepSources:[]};
  let sources;
  try{sources=validateSourceContext(context);}catch(error){return coverageError('invalid_context',error.message);}
  const entities=context.entities||[],canonical=createSourceClauses(context.sourceText,{entities});
  if(canonical.length!==sources.length||canonical.some((source,index)=>
    ['id','start','end','text','guard','families'].some(key=>JSON.stringify(source[key])!==JSON.stringify(sources[index][key]))))
    return coverageError('invalid_context','Requested acts must come from the complete original player sources.');
  const stepSources=Array(plan.steps.length),stepReferences=Array(plan.steps.length).fill(null);let lexicalAntecedent=null;
  for(const source of sources){
    const indexed=plan.steps.map((step,index)=>({step,index})).filter(entry=>entry.step.source===source.id);
    if(plan.clauses?.[source.id]!=='attempt'){
      if(indexed.length)return coverageError('source_scope','A nonexecuting source cannot authorize an operation.',source.id);
      continue;
    }
    const slots=sourceActionSlots(source,{entities});
    if(slots===null){
      // Unresolved syntax is not a quota of four free catalog acts. Multiple
      // operations need independently grounded demands; neither duplicates nor
      // unrelated targets can be certified by reusing an opaque source.
      if(indexed.length>1)return coverageError('source_action','This source does not establish separate requested acts for all the proposed operations.',source.id);
      if(!indexed.length)return coverageError('missing_action','A requested immediate source has no proposed action.',source.id);
      const step=indexed[0].step;
      const reference=resolveActionReference(context,source.text,{capability:step.capability,namedTargets:true});
      if(reference.status==='resolved'&&reference.target!==step.target)
        return coverageError('source_action','The proposed target differs from the original requested object.',source.id);
      if(['missing','unavailable','ambiguous'].includes(reference.status))
        return coverageError('source_action',reference.reason||'The requested object is not uniquely established.',source.id);
      stepSources[indexed[0].index]=source.text;continue;
    }
    const minimum=slots.reduce((sum,slot)=>sum+slot.minSteps,0),maximum=slots.reduce((sum,slot)=>sum+slot.maxSteps,0);
    if(indexed.length<minimum)return coverageError('missing_action','The plan omits an independently requested positive act.',source.id);
    if(indexed.length>maximum||!slots.length)return coverageError('extra_steps','The plan adds operations beyond the requested positive acts.',source.id);
    let position=0;
    for(let index=0;index<slots.length;index++){
      const slot=slots[index],remainingMin=slots.slice(index+1).reduce((sum,item)=>sum+item.minSteps,0);
      let assigned=[indexed[position]];
      if(slot.composite==='crouch_conceal'&&indexed.length-position>remainingMin+1){
        const first=indexed[position]?.step,second=indexed[position+1]?.step;
        const covers=explicitCoverTargets(slot.text,{entities});
        if(first?.capability!=='crouch'||first.target!=='self'||second?.capability!=='conceal'||!covers.includes(second.target))
          return coverageError('extra_steps','Only the declared crouch-and-enter-cover operation can cover this one placement request.',source.id);
        assigned=[indexed[position],indexed[position+1]];
      }
      const referenceWord=/^(it|them|him|her|this|that|there)(?:$|\s+(?:again|now|once|more|where|with|without|from|under|beneath|above|below|behind|beside|near|after|before|at|in|on)\b)/.exec(clean(slot.targetText||'').trim())?.[1];
      const antecedent=lexicalAntecedent&&entities.find(entity=>entity.id===lexicalAntecedent);
      const compatible=antecedent&&referenceWord&&(referenceWord==='them'?antecedent.referenceNumber==='plural'||antecedent.pronouns?.includes('them'):
        ['him','her'].includes(referenceWord)?['actor','body'].includes(antecedent.kind)&&antecedent.pronouns?.includes(referenceWord):
        referenceWord==='it'?antecedent.referenceNumber!=='plural'&&(!['actor','body'].includes(antecedent.kind)||antecedent.pronouns?.includes('it')):true);
      for(const entry of assigned){
        const {step}=entry;
        if(compatible){
          if(step.target!==lexicalAntecedent&&!(step.target==='here'&&['observe','listen','peek','read'].includes(step.capability)))
            return coverageError('source_action','That pronoun refers to the explicitly named object in the original request, not a different target.',source.id);
          stepReferences[entry.index]=[lexicalAntecedent];
        }
        if(slot.families&&!slot.families.includes(step.capability))
          return coverageError('source_action','That operation changes the family of its original requested act.',source.id);
        const compositePosture=assigned.length===2&&step.capability==='crouch';
        const mismatch=compositePosture?null:positiveSlotTarget(context,slot,step,{afterTravel:plan.steps.slice(0,entry.index).some(prior=>prior.capability==='move')});
        if(mismatch)return coverageError('source_action',mismatch,source.id);
        stepSources[entry.index]=slot.text;
      }
      if(!referenceWord&&slot.targetText){
        const named=positiveNamedTargets(entities,slot.targetText);
        lexicalAntecedent=named.status==='resolved'?named.ids[0]:null;
      }
      if(assigned.some(entry=>entry.step.capability==='move'))lexicalAntecedent=null;
      position+=assigned.length;
    }
  }
  if(stepSources.some(text=>typeof text!=='string'))return coverageError('source_scope','Every operation needs its original requested-act text.');
  return {allowed:true,reason:null,code:null,stepSources,stepReferences};
}
