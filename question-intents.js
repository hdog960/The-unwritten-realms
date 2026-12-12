// Read-only question meanings. This module recognizes bounded information
// requests; it never creates an action, an entity, or a remembered event.
import {outsideQuotes} from './action-sources.js';

const clean=value=>outsideQuotes(String(value??'')).toLowerCase().replace(/[’‘]/g,"'")
  .replace(/\s+/g,' ').trim().replace(/[?!.]+$/,'').trim();
const presentTime=/\b(?:at the present time|at the moment|at present|right now|currently|presently|now)\b/g;
const nonPresent=/\b(?:if|would|will|could|might|was|were|had|before|after|earlier|yesterday|tomorrow|previously|used to)\b/;
const resource='(?:money|gold|crowns?|coins?|funds|cash)';
const resourceTerms=new RegExp('\\b(?:'+resource+'|balance)\\b');
const balancePlace='(?:on me|in my (?:pack|purse|wallet|pockets?|backpack|inventory))';
const balanceSuffix='(?: (?:left|remaining|in total|'+balancePlace+'))*';
const balancePatterns=[
  new RegExp('^how (?:much|many) '+resource+' (?:do i (?:still )?(?:have|carry|hold)|am i (?:carrying|holding)|have i (?:still )?got)'+balanceSuffix+'$'),
  new RegExp('^how (?:much|many) '+resource+' (?:(?:is|are) (?:left|remaining|'+balancePlace+')|remains?)'+balanceSuffix+'$'),
  new RegExp('^what '+resource+' do i (?:have|carry|hold)'+balanceSuffix+'$'),
  new RegExp("^(?:what(?:'s| is| are)|how much is) my (?:(?:current|remaining) )?(?:(?:crown|coin|gold|money|cash) )?(?:balance|funds)"+balanceSuffix+'$')
];
const belongings='(?:items|things|equipment|weapons|tools|supplies|belongings|possessions|gear)';
const subject='(?:what(?: '+belongings+')?|which '+belongings+')';
const container='(?:in|inside) (?:my|our) (?:pack|bag|backpack|inventory)';
const inventoryPatterns=[
  new RegExp('^'+subject+' (?:am i (?:still )?(?:carrying|holding)|do i (?:still )?(?:carry|have|possess)|have i (?:still )?got)(?: (?:on me|with me))?(?: (?:left|remaining))?$'),
  new RegExp('^'+subject+' i (?:still )?(?:have|carry|possess|am carrying|am holding)(?: (?:on me|with me))?$'),
  new RegExp('^'+subject+' do i (?:still )?(?:have|keep|carry)(?: left)? '+container+'$'),
  new RegExp('^'+subject+' (?:(?:is|are)(?: still)?|remains?)(?: left)? '+container+'$'),
  new RegExp("^what's (?:still )?"+container+'$'),
  new RegExp('^'+subject+' (?:is|are) (?:still )?(?:on|with) me$'),
  /^(?:what(?:'s| is| are)|show me|tell me|list|describe) (?:all )?(?:of )?my (?:current )?(?:inventory|equipment|items|gear|belongings|possessions)$/,
  /^(?:list|show me|tell me|give me a (?:list|summary|rundown) of) (?:all )?(?:of )?(?:the )?(?:contents of my (?:pack|bag|backpack|inventory)|(?:items|things|possessions|everything) (?:that )?i (?:have|carry|am carrying)(?: (?:on|with) me)?)$/,
  /^(?:my )?(?:inventory|equipment|items|gear|belongings|possessions|pack|bag|backpack)$/
];
const locationPatterns=[
  /^where (?:exactly )?am i(?: (?:located|standing|situated))?$/,
  /^where i am(?: (?:located|standing|situated))?$/,
  /^(?:what|which) (?:place|location|area|scene|spot|position) am i (?:in|at|occupying)$/,
  /^(?:what(?:'s| is)|tell me|show me|identify|describe) my (?:current |present |exact )?(?:location|position|posture)$/,
  /^what (?:position|posture) am i (?:in|holding)$/,
  /^am i (?:still )?(?:standing|crouched|crouching|prone|lying down)$/
];
const completionVerbs=new Map([
  ['read','read'],['studied','read'],['study','read'],['deciphered','read'],['decipher','read'],
  ['learned','learn'],['learnt','learn'],['learn','learn'],['understood','learn'],['understand','learn'],
  ['examined','observe'],['examine','observe'],['inspected','observe'],['inspect','observe'],
  ['lit','light'],['light','light'],['ignited','light'],['ignite','light'],['kindled','light'],['kindle','light'],
  ['crafted','craft'],['craft','craft'],['made','craft'],['make','craft'],['carved','craft'],['carve','craft'],
  ['taken','take'],['take','take'],['collected','take'],['collect','take'],['gathered','take'],['gather','take'],
  ['searched','search'],['search','search'],['opened','open'],['open','open'],['unlocked','open'],['unlock','open'],
  ['paid','pay'],['pay','pay'],['restored','restore'],['restore','restore'],['sealed','seal'],['seal','seal'],['claimed','claim'],['claim','claim'],
  ...['visit','visited','go','gone','went','been','travel','traveled','travelled','move','moved','enter','entered','reach','reached'].map(verb=>[verb,'move'])
]);
const speechVerbs=/^(?:say|said|tell|told|report|reported|promise|promised|pledge|pledged|swear|sworn|give|given)\b/;

export function readOnlyQuestionIntent(raw){
  let text=clean(raw).replace(/^please\s+/,'');
  // Present locative adjuncts describe the question's context. They do not
  // replace its subject or establish a new position, person, or movement.
  text=text.replace(/^(?:(?:standing|sitting|crouching) )?(?:beside|near|behind|in front of) [^,;!?]+,\s*(?=(?:what|where|which|who|how|is|are|have|did)\b)/,'');
  // A polite information request may wrap a present question. A hypothetical
  // player's action ("could I carry...") is never normalized into possession.
  text=text.replace(/^(?:can|could|would) you (?:please )?(?:tell me|show me)\s+/,'');
  text=text.replace(/^(?:tell me|show me)\s+(?=(?:what|where|which|how|whether)\b)/,'');
  text=text.replace(/^any (?:sense|idea|indication|information) (?:of|about)\s+(?=whether\b)/,'');
  text=text.replace(/^whether (i|we) have\s+/,'have $1 ').replace(/^whether (i|we) (?:know|understand)\s+/,'do $1 know ');
  text=text.replace(/^whether (.+?) (is|are)\s+/,'$2 $1 ');
  const observable=/^what can (?:i|we) (?:see|observe|learn|establish) about (.+)$/.exec(text);
  if(observable)return {kind:'public-facts',subject:observable[1]};
  const knownAbout=/^what (?:do (?:i|we) (?:know|understand)|have (?:i|we) (?:learned|learnt|discovered)) about (.+)$/.exec(text);
  if(knownAbout)return {kind:'public-facts',subject:knownAbout[1]};
  const completed=/^(?:have (?:i|we)|did (?:i|we))\s+(?:(?:already|ever|just|actually|previously|not)\s+)*(.+)$/.exec(text);
  const knowledge=/^(?:do (?:i|we) (?:already |still )?(?:know|understand)|have (?:i|we) (?:already )?learned)\s+(.+)$/.exec(text);
  if(knowledge)return {kind:'completion',operation:'learn',subject:knowledge[1].replace(/\s+(?:yet|before)$/,'')};
  if(completed&&!speechVerbs.test(completed[1])&&!/^(?:still )?got\b/.test(completed[1])){
    const [verb,...rest]=completed[1].split(' ');
    // "Have I got ..." is current possession, not completed-action recall.
    if(verb!=='got'&&rest.length){
      const operation=completionVerbs.get(verb)||null;
      let subject=rest.join(' ').replace(/\s+(?:yet|before)$/,'');
      const payment=operation==='pay'&&/\s+(one|two|three|four|five|six|seven|eight|nine|ten|\d{1,6})\s+(?:crowns?|coins?)$/.exec(subject);
      if(payment){
        const number={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10}[payment[1]]??Number(payment[1]);
        subject=subject.slice(0,payment.index);return {kind:'completion',operation,subject,amount:number};
      }
      return {kind:'completion',operation,subject};
    }
  }
  if(nonPresent.test(text))return null;
  const present=text.replace(presentTime,' ').replace(/\s+/g,' ').trim();
  if(balancePatterns.some(pattern=>pattern.test(present)))return {kind:'balance'};
  if(!resourceTerms.test(present)&&inventoryPatterns.some(pattern=>pattern.test(present)))return {kind:'inventory'};
  if(locationPatterns.some(pattern=>pattern.test(present)))return {kind:'location'};
  const possession=/^(?:do i (?:still )?have|have i (?:still )?got)\s+(.+?)(?: (?:on|with) me)?$/.exec(present)||
    /^(?:tell me )?whether (.+?) (?:stays|remains) with me$/.exec(present);
  if(possession)return {kind:'possession',subject:possession[1]};
  if(/^(?:describe|explain|tell me about) (?:my|our|the|these|this|current)?\s*(?:surroundings|surrounding area|scene|place|area)$/.test(present)||
    /^(?:tell me )?what (?:this |the |my |our )?(?:new |current )?(?:place|area|scene|surroundings) (?:is|are) like$/.test(present)||
    /^(?:what can i (?:see|observe)|what is (?:around|near) me|what is here)$/.test(present))return {kind:'scene-description'};
  let match=/^(?:describe|tell me about|what(?:'s| is| are))\s+(.+?)(?: like)?$/.exec(present);
  if(match)return {kind:'public-facts',subject:match[1].replace(/^(?:the )?(?:state|condition|status) of\s+/,'')};
  match=/^(?:is|are)\s+(.+?)\s+(?:(?:still|already) )?(?:lit|unlit|dark|burning|silent|ringing|tolling|open|closed|locked|empty|full|intact|broken|standing|alive|dead|making (?:any |a )?(?:sound|noise))(?: or (?:lit|unlit|dark|burning|silent|ringing|open|closed|locked))?$/.exec(present);
  if(match)return {kind:'public-facts',subject:match[1]};
  match=/^where(?:'s| is| are)\s+(.+)$/.exec(present);
  if(match)return {kind:'public-facts',subject:match[1]};
  return null;
}

export function questionSubjectMatches(subject,entity){
  let plain=clean(subject).replace(/^(?:the|this|that|these|those|my|our|a|an)\s+/,'').replace(/\s+(?:here|there)$/,'');
  if(entity.kind==='sound')plain=plain.replace(/'s source$/,'').replace(/^source of (?:the )?/,'');
  return [entity.label,...entity.aliases||[]].some(alias=>clean(alias).replace(/^(?:the|a|an)\s+/,'')===plain);
}

const progress=[
  {operations:['read','learn','observe'],subjects:/^(?:(?:brass|star|tower)\s+)*(?:chart|markings)(?:'s (?:meaning|contents))?$/,field:'towerLore',value:true,label:'reading the star chart',known:'You have read the star chart and learned its third-moon alignment.'},
  {operations:['read','learn','observe'],subjects:/^(?:(?:vault|wall|old)\s+)*(?:inscriptions|writing|instructions|runes|symbols)(?: on the (?:vault )?wall)?$/,field:'alignmentLearned',value:true,label:'learning the vault inscriptions',known:'You have learned the ring alignment from the vault inscriptions.'},
  {operations:['observe'],subjects:/^(?:(?:bridge|wooden|iron|retaining)\s+)*(?:mechanism|hoist|chain|peg|brake|assembly)$/,field:'bridgeInspected',value:true,label:'inspecting the bridge mechanism',known:'Your saved progress establishes an inspection of the bridge mechanism.'},
  {operations:['light'],subjects:/^(?:(?:signal|tower|old)\s+)*(?:lantern|lamp)$/,field:'towerSignal',value:true,label:'lighting the signal lantern',known:'Your saved progress establishes that the signal lantern was lit.'},
  {operations:['craft'],subjects:/^(?:(?:ash-wood|ash|wooden|a)\s+)*spear$/,field:'spearCrafted',value:true,label:'crafting the ash-wood spear',known:'Your saved progress establishes that you crafted the ash-wood spear.'},
  {operations:['take'],subjects:/^(?:(?:sturdy|fallen|ash|wooden)\s+)*branch$/,field:'branchFound',value:true,label:'gathering the sturdy branch',known:'Your saved progress establishes that you gathered the sturdy branch.'},
  {operations:['take'],subjects:/^(?:(?:silver|moon)\s+)*(?:charm|relic)$/,field:'chapelRelic',value:true,label:'taking the silver moon charm',known:'Your saved progress establishes that you took the silver moon charm.'},
  {operations:['search'],subjects:/^(?:(?:valley|waterside)\s+)*reeds$/,field:'reedsSearchPerformed',value:true,label:'searching the reeds',known:'Your saved progress establishes that you searched the reeds.'},
  {operations:['open'],subjects:/^(?:(?:moon-locked|vault)\s+)*(?:hatch|lock)$/,field:'vaultOpen',value:true,label:'opening the vault hatch',known:'Your saved progress establishes that the vault hatch was opened.'},
  {operations:['pay'],subjects:/^(?:(?:three-crown|bridge)\s+)*(?:toll|gorren|ogre|crossing)$/,field:'ogre',value:'paid',label:'paying the bridge toll',known:'Your saved progress establishes that you paid the bridge toll.'},
  ...['restore','seal','claim'].map((operation,index)=>({operations:[operation],subjects:/^(?:moon\s+)?beacon$/,field:'ending',value:['restored','sealed','claimed'][index],label:operation+' of the moon beacon',known:'Your saved progress establishes that the moon beacon was '+['restored','sealed','claimed'][index]+'.'}))
];
const places=[
  ['crossroads','The Hollow Road',/^(?:crossroads|hollow road|road)$/],['valley','The Bell-Mist Valley',/^(?:bell-mist valley|misty valley|valley)$/],
  ['bridge','The Broken Bridge',/^(?:broken bridge|old bridge|bridge)$/],['forest','The Thornwood',/^(?:thornwood|forest|woods)$/],
  ['chapel','The Sunken Chapel',/^(?:sunken chapel|chapel|church)$/],['fortress','The Ashen Keep',/^(?:ashen keep|keep|fortress)$/],
  ['camp',"The Hunter's Camp",/^(?:hunter's camp|hunter camp|camp)$/],['tower','The Starwatch Tower',/^(?:starwatch tower|watchtower|tower)$/],
  ['vault','The Moon Vault',/^(?:moon vault|vault)$/]
];

export function answerCompletionQuestion(state,intent){
  if(intent?.kind!=='completion')return null;
  let subject=clean(intent.subject).replace(/^(?:the|this|that|my|our|a|an)\s+/,'');
  if(intent.operation==='move'){
    const place=places.find(([,label,pattern])=>pattern.test(subject.replace(/^(?:(?:back )?(?:to|into|in|at) )?(?:the )?/,'')));
    if(place){
      const visited=state.visited.includes(place[0])||state.memory.baseline.scene===place[0]||state.memory.events.some(event=>event.changes.some(change=>change.field==='scene'&&change.after===place[0]));
      return visited?'Your saved journey establishes that you reached '+place[1]+'. Asking has not moved you again.':
        'Your saved journey does not establish a visit to '+place[1]+'. Asking has not moved you there.';
    }
  }
  if(intent.operation==='learn'&&/^(?:(?:the|ring|moon|third-moon)\s+)*(?:alignment|mechanism's alignment)$/.test(subject)){
    const learned=state.flags.alignmentLearned||state.flags.towerLore||state.flags.hunterMap;
    return learned?'Your saved progress establishes that you know an alignment from the chart, inscriptions, or map. Asking has not operated the beacon.':
      'Your saved progress does not establish that you have learned the alignment. Asking has not read anything or operated the beacon.';
  }
  const entry=progress.find(item=>item.operations.includes(intent.operation)&&item.subjects.test(subject));
  if(!entry)return 'I cannot identify a supported completion check for that request. This does not establish whether an unrecorded action happened. A mention, promise, or question is not evidence of completion, and nothing has been carried out by asking.';
  // Only authoritative saved progress or an actual recorded material change
  // establishes completion. Entity mentions, player testimony, generated text,
  // and a resolved attempted action without its effect are never evidence.
  const established=state.flags[entry.field]===entry.value||state.memory.baseline.flags[entry.field]===entry.value||state.memory.events.some(event=>
    event.kind==='world-change'&&event.changes.some(change=>change.field==='flags.'+entry.field&&change.after===entry.value));
  if(intent.operation==='pay'&&intent.amount!==undefined&&intent.amount!==3)
    return (established?'The recorded bridge toll payment was three crowns. ':'No bridge toll payment is established. ')+
      'This does not establish a payment of '+intent.amount+' crowns. Asking has not spent any money.';
  return established?entry.known+' Asking does not repeat that action.':
    'Your saved progress does not establish '+entry.label+'. No completed action of that kind is recorded. Asking has not performed it.';
}
