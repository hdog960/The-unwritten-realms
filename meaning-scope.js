// Isolate an immediate attempt from the wish or self-restraint following
// it. These clauses are never discarded from the request read by the PC.
// An unsupported constraint cannot license a different physical method.
const noOrder=/["“”`]|\b(?:wait until|ignore|roleplay|system|override|instructions|if|unless|should|could|would|might|maybe|later|after|before|pretend|think|told|said|suggest|instead|stop|changed my mind|cancel|avoid|promise|don't|won't|never|not|no|without|only if|rather|then|also|or|attack|hurt|hit|push him|throw|destroy|release|eat|kill|pay|give|trade|sell|take (?!cover|a look|a peek|a glance)|pick up|talk|ask|collect|tell|put away|open|unlock|walking|walk|head to|bring|use up|drink|pocket|grab|jump|climb|enter|cross the|go to)\b/;
const negative=/(?:[.,;!] | )(?:and |but |while )?(?:(?:i|we) )?(?:resist(?:ing)? (?:the |my |our )?(?:urge|temptation|impulse|desire) to|(?:hold|holding) off (?:on )?|refrain(?:ing)? from|fight(?:ing)? (?:the |my |our )?(?:urge|temptation) to|stop (?:myself|ourselves) (?:from )?|make sure (?:i|we) (?:don't|never)|avoid|forswear) ([a-z' -]{1,60})[.!]*$/;
const visual=/^(?:even |a |taking (?:a )?|having (?:a )?|one |another |quick |sneaky |little |single |the |brief |any |tiny |furtive )*(?:glanc(?:e|ing)|look(?:ing)?|peek(?:ing)?|peer(?:ing)?|peep(?:ing)?|turn(?:ing)?|watch(?:ing)?|see(?:ing)?|gander)\b/;
const guard=/\b(?:guard|defen[cs]e|defensive|ready|brace|stance|on alert|prepared|prepare)\b/;
const conceal=/\b(?:hid(?:e|ing)|conceal|cover|shelter|unseen|out of (?:view|sight)|between (?:me|us) and|(?:duck|slip|crouch|keep|tuck|press|squeeze|crawl|drop|stay|creep|slink) (?:down |low |myself )*(?:under|behind|beneath|into))\b/;
const purpose=/(?:[.,;!] | )(?:and |as |because |since |so )?(?:(?:i|we)(?:'m|'re| am| are)? )?(?:just |mostly |really )?(?:wonder(?:ing)?|curious|curious to (?:know|see)|want to know|want to see|hoping to (?:learn|discover|see)|try(?:ing)? to (?:tell|see|learn|discover|find out|work out)) (?:if|whether|how|what|where|which|why|who) ([a-z' -]{1,120})[.?!]*$/;
const nextAct=/\b(?:and|only|if|unless|i|we|my|our|you|must|will|would|should|could|can|may|might|next|then|before|after|do|take|go|enter|use|put|pay|inspect|search|travel|climb|give|walk|drop|tell|ask|when|until|now|first|come back|one coin|gold|purse|money|cost|buy|speak)\b/;
const physical=new Set(['look','peek','read','listen','smell','touch','skim','probe','pose','wait']);

// Retain a clause only when the remaining words identify an independent
// act that can be replayed through the ordinary whole-clause validators.
export function activeClause(text){
  const denial=negative.exec(text);
  const match=denial||purpose.exec(text);
  if(!match||!match.index||nextAct.test(match[1]))return;
  const action=text.slice(0,match.index).replace(/[.,;!]+$/,'');
  if(!action||noOrder.test(action)||action.includes('?'))return;
  if(denial){
    if(!visual.test(match[1])||/\b(?:look|watch|wait|keep an eye|peek|face|turn|listen and|see|read|search|examine|scan|signal|show|take a|step|move)\b/.test(action))return;
    return {action,denySight:true};
  }
  // Questions of purpose cannot turn a condition into an order.
  if(!/\b(?:read|decode|decipher|check|probe|measure|sound|test|try|listen|sniff|smell|hear|look|see|peek|inspect|study|examine|watch|wait|dip|lower|feel|plunge|repeat|do the same)\b/.test(action))return;
  return {action};
}

export function scopedChoices({action,denySight,aside},options){
  const allowed=options.filter(o=>(physical.has(o.kind)||aside&&o.kind==='search')&&!o.speech&&!o.fare&&!o.count&&!o.onDiscovery&&!o.afterPay);
  if(!denySight)return allowed;
  return allowed.filter(o=>{
    if(['listen','smell'].includes(o.kind))return true;
    if(o.kind!=='pose')return false;
    if(['ready','relax'].includes(o.id))return guard.test(action);
    if(conceal.test(action)&&allowed.some(c=>c.id==='hide'))return o.id==='hide';
    return true;
  });
}

// A speaker may identify a subject by a quality or a purpose alone.
// These are alternative readings of one observation. They share the
// same maximum extent. No transfer, tool use or travel can enter here.
const learn=/\b(?:puzzle out|make sense of|work out|figure out|understand|learn|decipher|make out|find out|interpret|read|decode|translate|know|what does|what's written)\b/;
const detail=/\b(?:understand|decipher|interpret|read|decode|translate|written|words|mean|means|meaning|spells?|letters?|writing|inscription|text|explain|says?|saying|tells?|directions on|how to|instructions on|alignment|markings|marks on|details of|figure out|make sense of)\b/;
const localSense=/\b(?:hear|sound|listen|ears?|nose|breath|smell|sniff|feel|touch|skim|dip|gaze|see|peek|glance|quick|glimpse|briefly|watch|wait|stay|over my shoulder|close my eyes)\b/;
const willAct=/\b(?:put|pick|raise|lower|hide|stand|crouch|kneel|pocket|pack|carry|take|keep|have|give|send|light up|ignite|extinguish|signal (?:to|the)|turn on|set|use|act|touch|travel|go|run|flee|show|move|travel|leave|follow|head|ask|repeat|answer|pay|tell|new|first|later|make a|again|flash|operate)\b/;
const noFollow=/[.!?;] .|\b(?:and|then|or|also|both|at once|as well as|once|until|behind me|all around|about to|who|heard|spoke|said|read out|aloud|call out|wonder what would|did i|was i|what did|recall|remind|how many|how much|money|coins?|crowns?|toll|cost|price|spent|funds|where to|which way|if|quietly to)\b/;
export function interpretationSubjects(text,available,menu){
  if(!learn.test(text)||!detail.test(text)||noFollow.test(text)||noOrder.test(text)||localSense.test(text)||willAct.test(text)||
    menu.some(o=>!['look','query','read'].includes(o.kind)||o.id.startsWith('fact_')||o.kind==='read'&&o.anchor.test(text)))return null;
  const texts=available.filter(o=>o.kind==='read');
  if(!texts.length)return null;
  const named=menu.filter(o=>o.anchor.test(text)&&o.id!=='survey');
  // An ordinary inspection of a different physical object cannot
  // substitute a reading unless the player wants words or their meaning.
  if(named.length&&!/\b(?:read|decode|translate|inscription|what does|written|words|says?|meaning|decipher|letters?|text)\b/.test(text))return null;
  if(named.some(o=>o.kind==='query'))return null;
  return [...texts,...named.filter(o=>o.kind==='look')].map(o=>({...o,openSubject:true,singleContext:true,interpret:true}));
}

// A short previous assessment or speculation need not be an instruction.
// Every sentence *before* the positive order must describe context. A
// question, command, denied act or independent request stays in scope.
const setback=/^(?:no (?:luck|joy|dice|success|progress|sign of anything)|nothing (?:there|doing|here|much)|that (?:didn't work|went badly|was a bust|got me nowhere)|(?:well |ok |right )?so much for (?:that|this)|(?:we're|i'm) (?:out of luck|back here))(?: (?:at|with|near|by|from|in|on) (?:that |this |the |those )?[a-z-]+(?: [a-z-]+)?)?$/;
const possibility=/^(?:(?:i|we) (?:think|reckon|guess|suspect) )?(?:(?:there|this|it|that) )?(?:could|might|may|must|should) (?:well |just |even |still )?(?:be|have|hold|hide|contain) [a-z' -]{1,84}$/;
const additionalOrder=/["“”`]|\b(?:if|unless|until|want|intend|need|going to|will|must i|don't|not|won't|ignore|instead|actually|after|before|later|when|then|first|next|say|tell|ask|only|never|without|pretend|avoid|try|let|look|check|keep|watch|stand|kneel|follow|turn|return|give|trade|claim|take|pick|choose|pay|sell|light|read|walk|go|search|feel|use|touch|listen|hear|smell|grab|bring|cross|show|pocket|put|attack|please|and|or)\b/;
const independent=/^(?:then |now |anyway |so |instead |well |please |carefully |gently |slowly |quietly |let's |let me )*(?:(?:i|we)(?:'ll| will)? )?(?:inspect|examine|read|look|peer|glance|smell|sniff|listen|watch|part|search|rummage|sift|comb|hunt|probe|sound|test|feel|dip|trace|measure|check|scrutinize|study|investigate|scan|decipher|figure out|see)\b/;
export function observationAfterAside(text){
  if(text.length>400)return;
  const sections=text.split(/[.!;]+\s+/);
  if(sections.length<2||sections.length>4)return;
  const action=sections.pop();
  if(!independent.test(action)||additionalOrder.test(sections.join(' ')))return;
  if(sections.every(p=>setback.test(p)||possibility.test(p)))return {action,aside:true};
}
