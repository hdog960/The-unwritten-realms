import {getActionBinding,getSceneAffordances} from './world-affordances.js';
import {commandHead,explicitExcludedTargets} from './action-sources.js';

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
const numberWords={a:1,an:1,zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
const amountPattern=/\b(a|an|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+(?:\.\d+)?)\s+(?:golden\s+)?(?:crowns?|coins?)\b/g;
function moneyConstraints(text){
  const found=[];
  for(const match of text.matchAll(amountPattern)){
    const prefix=text.slice(Math.max(0,match.index-70),match.index);
    const lastVerb=pattern=>[...prefix.matchAll(pattern)].at(-1)?.index??-1;
    const transfer=lastVerb(/\b(?:pay|offer|spend|hand|give|toss|put|set|drop)\b/g);
    const retained=lastVerb(/\b(?:keep|retain|have|carry|possess|remaining|left)\b/g);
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
  tower:'tower|watchtower',vault:'vault|beacon'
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
function toolConflict(state,contract,text,positive){
  const required=new Set(contract.method.toolIds);
  // Missing tools are separately rejected by authoritative prerequisites.
  // Inventory-kind requirements still need this guard when no such item is
  // carried, so "shoot with a sword" never becomes an invented bow shot.
  if(!required.size&&!contract.prerequisites.some(p=>p.type==='inventory_kind'))return false;
  const aliases=toolIndex(state,required);
  const matchesRequired=phrase=>[...(aliases.get(nounPhrase(phrase))||[])].some(id=>required.has(id));
  for(const match of text.matchAll(/\b(?:without|not|never|do not|don't|will not|won't)\s+(?:(?:using|use|touching|touch|drawing|draw|carrying|carry)\s+)?([^,;.!?]*?)(?=[,;.!?]|\b(?:but|instead|then|while)\b|$)/g)){
    // "without dropping it" is not a prohibition on using the blade.
    for(const phrase of match[1].split(/\s+(?:and|or)\s+/))if(matchesRequired(phrase))return true;
  }
  if(/\b(?:unarmed|barehanded|bare-handed|by hand)\b/.test(positive))return true;
  const manner=/^(?:(?:great|utmost|extreme|extra)\s+)?(?:care|caution|confidence|precision|patience|force|difficulty|determination|all my strength)$/;
  for(const match of positive.matchAll(/\b(?:with|using|use)\s+([^,;.!?]*?)(?=[,;.!?]|\b(?:but|then|while|instead)\b|$)/g)){
    const phrase=nounPhrase(match[1]);
    if(!phrase||manner.test(phrase))continue;
    // Compare complete noun phrases, not substrings: an unknown "black blade"
    // must not be confused with the rusty sword merely because it says blade.
    for(const part of phrase.split(/\s+and\s+/))if(!matchesRequired(part))return true;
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

export function validateActionRequest(state,sourceText,plan){
  if(typeof sourceText!=='string'||!sourceText.trim()||!plan||!Array.isArray(plan.steps))return denied('A complete player request and action plan are required.');
  if(plan.mode!=='attempt')return ['question','statement','conditional','cancel','clarify'].includes(plan.mode)&&!plan.steps.length?
    allowed():denied('This non-action plan cannot contain executable steps.');
  const text=clean(unquoted(sourceText)),positive=positiveText(text),movement=movementConstraint(state,text);
  for(const step of plan.steps){
    if(['observe','peek','listen','read'].includes(step?.capability)){
      const catalog=getSceneAffordances(state),target=step.target==='here'?state.scene+'.scene':step.target;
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
    if(contract.amount?.unit==='crowns'){
      const fixed=contract.amount.value;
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
