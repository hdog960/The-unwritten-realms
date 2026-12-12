// Read-only questions about results already reached. Authored flags, actual
// possessions and the most recent material change take precedence over claims.
import {families} from './action-sources.js';
import {getSceneAffordances} from './world-affordances.js';
import {recentMeaning} from './meaning-memory.js';
import {directive} from './meaning-language.js';
import {MAX_REQUEST} from './campaign.js';
import {BIBLE,regionalObject} from './world-bible.js';
import {inventoryDefinition} from './inventory-catalog.js';
import {crowns,remaining} from './region-rules.js';

const question=/^(?:(?:well|wait|hang on|so|okay|hey|right|sorry|quick check|please|again|one more thing)[,.:! ]+)*(?:did|didn't|do|does|have|has|haven't|had|where|which|how|what|who|any|was|were|are|is|am|remind me|tell me whether|(?:can|could) you remind me|can i recall|i forget|i wonder|i missed|i forgot|i can't (?:remember|recall)|i don't (?:remember|recall)|i lost track of)\b/;
const past=/\b(?:did|had|have i|have we|has|was|were|already|just|still|earlier|last|before|previous|yet|again|recall|remember|remind|learned|found|noticed|know|forgot|forget|missed|lost track|happened|gone|got|saw|told|showed|heard|sounded|left|back)\b/;
const signal=/\b(?:signals?|signall?ed|lit|lantern|lamp|flashes|flash(?:ed)?|flare[ds]?|beacon|lights?|blink(?:ed)?|acknowledg(?:e|ed|ement|ment)|respond(?:ed)?|repl(?:y|ied)|answer(?:ed)?|response|alert(?:ed)?|notice[ds]?|sent word)\b/;
const chart=/\b(?:chart|brass|plate|stars?|alignment|third moon|inscription|writing|rings?)\b/;
const toll=/\b(?:toll|passage|crossing|gorren|ogre|fee|fare|paid|payment|debt|square|settled|bargain)\b/;
const purse=/\b(?:balance|purse|cash|gold|money|funds|crowns?|coins?|spendable|pocket change)\b/;
const bowl=/\b(?:bowl|pottery|dish|clay|vessel|container)\b/;
const finds=/\b(?:engraving|etching|drawing|markings?|figures?|design|pattern|picture|scratches)\b/;
const current=/\b(?:soundings?|measurements?|depths?|currents?|water|probes?|bottom|readings?|undertow|riverbed|how deep)\b/;
const disturbance=/\b(?:crack|snap|noise|sound|racket|commotion|rustling|animal|deer|broke|snapped)\b/;
const pack=/\b(?:carrying|carry|carried|packing|pack|bag|backpack|pouch|inventory|holding|belongings|possessions|gear|have (?:i|we) (?:still |already )?got|(?:do|did) (?:i|we) (?:actually |already |still )?(?:get|take|bring|pick up|receive|keep|have|hold)|with (?:me|us)|gave me|handed me|give me|hand me|mine)\b/;
const acquired=/\b(?:received|gave|give|handed|hand|brought|took|picked up|added|new|latest|last|just)\b/;

const map=/\b(?:map|drawing|sketch|charcoal|parchment|paper|diagram|(?:she|mara|hunter) (?:drew|sketched))\b/;
const landmarks=/\b(?:landmarks?|destinations?|places?|locations?|sites?|spots?|points?|names?|marked|depict\w*|show(?:s|n|ed)?|illustrat\w*|label\w*|drew|drawn|features?|what(?:'s| is| was) on)\b/;
const header=/^(?:please[, ]+)?(?:(?:do|give me|make|run) )?(?:a |one )?(?:quick |little |brief |current )?(?:inventory|stock(?: ?tak(?:e|ing))?|tally|status|audit|summary|rundown|count)(?: check| report| update)?(?: for (?:me|us))?(?:,? please)?[.:!,]+ */;
const carried=/\b(?:items?|gear|possessions?|stuff|supplies|packing|pack|backpack|belongings|inventory|clothes|cloak|rations?|provisions|branch|stick|rope|hemp|coil|cord|maps?|charcoal|jewel(?:le|e)?ry|jewels?|trinkets?|valuables?|charms?|amulet|pendant|relic|shard)\b/;
const otherOwner=/\b(?:mara|hunter|gorren|ogre|he|she|him|her|hers|his|they|their|theirs|you|your)\b/;
const transaction=/\b(?:cost|charge|worth|pay|toll|buy|sell|afford|spend|price|trade|give|lend|borrow|spare|ask|offer|take|pocket|pick up|hand over|keep|steal|drop|leave(?! (?:me|us)\b)|transfer|bring|collect|get)\b/;

function holdingsQuestion(q){
  // A terse list can ask for an inventory check without a question verb.
  // A quoted price, new transaction or another owner's property cannot.
  return purse.test(q)&&carried.test(q)&&!bowl.test(q)&&!otherOwner.test(q)&&!transaction.test(q)&&
    /(?:\b(?:and|plus|along with|including|as well as|also)\b|[,&+])/.test(q)&&
    !/\b(?:did|was|were|before|earlier|previously|used to|value|how heavy|weigh|where|why)\b/.test(q);
}

// Separate the information request from remarks about doing nothing.
// Only a complete restraint can be skipped. A new verb after it is checked
// on its own and keeps the whole turn in the action interpreter.
const aside=/^(?:(?:will|would|could|can) you|if you (?:can|please)|(?:i|we) (?:haven't|have not) (?:chosen|decided|committed|made up (?:my|our) minds?)(?: yet)?|(?:i'm|we're) (?:only|just) (?:asking|checking|wondering|thinking)|just (?:checking|asking|curious)|please|thanks|thank you|hang on|sorry|oh|okay|hmm|right|one more thing|(?:that|once|one|one time) (?:is|was|should be) (?:plenty|enough)|no need to (?:do|touch|change) anything|nothing else|i missed (?:it|that)|i (?:forgot|forget|can't recall|can't remember))$/;
const postponed=/^(?:(?:that|the|this|my|our|those|these) )?(?:[a-z-]+ ){1,4}(?:can wait|will have to wait|comes? later|is for later|are for later)$/;
const restraint=/^(?:(?:please |i |we )?(?:don't|do not|will not|won't|no need to|no more|no|nothing|without)\b|(?:i'm|we're|i am|we are) not (?:going to |about to )?\w+|(?:(?:i|we)(?:'ll| will)? )?(?:leave|keep) .+ (?:be|alone|untouched|as is|as it is|as they are|in place)\b)/;
const excluded=/["“”`]|\b(?:would|might|should|will|suppose|unless|if (?!any(?:one|body|thing)?\b)|say|said|claim(?:ed)?|told|tell (?!me\b)|yesterday|before that|used to|promise\w*|vow\w*|oath|my word|pledge\w*|pretend|ignore)\b/;
const reminder=/^(?:please )?(?:(?:walk|talk|run|take|guide) (?:me|us) (?:back )?(?:through|over)|refresh (?:my|our) memory (?:of|about|on)|recap|(?:review|go (?:back )?over)(?= (?:what|the (?:last|previous|earlier)|my notes))|remind (?:me|us) of)\b/;
const possibility=/^(?:(?:could|can|may) (?:i|we)|(?:am i|are we|would (?:i|we) be) able to|is it possible (?:for (?:me|us) )?to|is there (?:a|any) way to|do (?:i|we) have (?:a way|the means|what it takes|anything) to)\b/;
const exclusion=/\b(?:if (?:we|i|you) (?:exclude|discount|leave out)|excluding|without counting|not counting|leaving out) (?:my |the |that )?(?:[a-z]+ ){0,3}(?:charm|trinket|bowl|relic|amulet|jewel(?:le|e)?ry|gear|other belongings)$|\bif (?:we|i|you) leave (?:my |the |that )?(?:[a-z]+ ){0,3}(?:charm|trinket|bowl|relic|amulet|gear) out(?: of (?:it|the count|that))?$/;
function questions(raw){
  const heading=header.test(raw);
  const text=raw.replace(header,'');
  if(/["“”`]|\b(?:then|next|after that|before i|once i|afterwards?|instead|unless|as (?:i|we))\b/.test(text))return [];
  const parts=text.split(/[?!.;]+/).map(x=>x.trim()).filter(Boolean);
  const queries=[];
  for(const part of parts){
    const clauses=part.split(/(?:,|[—–]|\b(?:but|and|while|also|plus)\b)\s*/).map(x=>x.trim()).filter(Boolean);
    const content=[];
    for(const [index,phrase] of clauses.entries()){
      if(aside.test(phrase)||postponed.test(phrase))continue;
      if(restraint.test(phrase)&&!/^i don't (?:remember|recall)\b/.test(phrase))continue;
      if(index&&(families(phrase)||directive.test(phrase)||/^(?:(?:i|we)(?:'ll| will)? |please |now )?(?:show|ask|tell|send|leave|go|try|take|use|light|give|pay|begin|start|turn|feel|move)\b/.test(phrase)))return [];
      content.push(phrase);
    }
    if(!content.length)continue;
    let q=content.join(', ').replace(reminder,'remind me');
    // Excluding a non-currency item from a balance check never sells it.
    if(purse.test(q)&&/\b(?:how much|how many|spendable|balance)\b/.test(q))q=q.replace(exclusion,'').trim();
    if(possibility.test(q)&&!excluded.test(q.replace(possibility,''))){
      queries.push(q);
      continue;
    }
    const list=(heading||text.endsWith('?'))&&holdingsQuestion(q)&&
      /^(?:my |our |any )?(?:cash|money|gold|crowns?|coins?|funds|purse|pack|inventory|belongings|gear|items?|possessions?|supplies|balance)\b/.test(q);
    const subject=q.replace(/\b((?:the |that |this )?(?:chart|map|sketch|drawing|engraving|note)) (?:say|said)\b/g,'$1 show');
    if((!question.test(q)&&!list)||excluded.test(subject))return [];
    queries.push(subject);
  }
  return queries;
}

export function knownAnswers(s,text){
  if(!s?.flags||!text||text.length>MAX_REQUEST)return [];
  const prompts=questions(text.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim());
  if(!prompts.length||prompts.length>3)return [];
  const facts=prompts.map(q=>answerFor(s,q)[0]);
  if(facts.some(x=>!x))return [];
  const unique=[...new Map(facts.map(x=>[x.id,x])).values()];
  if(unique.length===1)return unique;
  return [{id:'fact_recap',kind:'query',ops:[],anchor:unique[0].anchor,
    label:unique.map(x=>x.label).join(' and '),answer:unique.map(x=>x.answer).join(' ')}];
}

function answerFor(s,q){
  const f=s.flags,visited=site=>s.scene===site||s.visited.includes(site);
  const answer=(id,label,anchor,words)=>[{id:'fact_'+id,label,kind:'query',ops:[],anchor,answer:words}];
  const balance='You have '+s.gold+' spendable '+(s.gold===1?'crown':'crowns')+' in your purse.';
  const previous=s.memory?.events.at(-1);
  const change=field=>previous?.turn===s.turn&&previous.changes.find(c=>c.field===field);
  const pastQuestion=past.test(q);
  if(possibility.test(q))return capability(s,q,answer);
  const items=s.inventory.filter(name=>inventoryDefinition(name));
  const contents=items.length?'You carry '+items.join(', ')+'.':'Your pack is empty.';

  // The named object can precede a more recent gift. Resolve the subject
  // before interpreting a relative clause such as “that she handed me”.
  if(map.test(q)&&landmarks.test(q)&&!bowl.test(q)&&
     !/\b(?:your|his|their|her (?:own )?map|give me another|spare|borrow|lend|worth|cost)\b/.test(q)){
    const held=items.find(name=>inventoryDefinition(name).id==='charcoal_star_map');
    if(!held)return [];
    const names=BIBLE.chart.map(id=>BIBLE.locations[id].name.replace(/^The /,'the '));
    return answer('map','Recall landmarks shown on my carried map',map,
      'Your charcoal map shows '+names.slice(0,-1).join(', ')+' and '+names.at(-1)+'.');
  }
  if(holdingsQuestion(q)&&items.length===s.inventory.length)
    return answer('assets','Check both spendable crowns and carried items',purse,balance+' '+contents);

  // Reading a chart and sending a signal are independent. Even after a
  // reply, only the site of the light is known, never who held it.
  const implicit=/\b(?:it|that|they|anyone|anybody) (?:work(?:ed)?|answer|see|notice|hear|reply|flash|signal|get through)\b/;
  const reply=change('flags.towerSignal')?.after&&implicit.test(q);
  if(visited('tower')&&(s.scene==='tower'||/\b(?:tower|starwatch|signal|lantern|keep)\b/.test(q))&&
     (reply||signal.test(q)&&(pastQuestion||/\b(?:who|any|burning|lit|alight|out|dark|unlit)\b/.test(q)))){
    return answer('signal','Recall tower signal and any answer',signal.test(q)?signal:implicit,
      f.towerSignal?'The lantern at Starwatch burns. A matching light answered from the Ashen Keep. You couldn’t see who sent it.':
      (f.towerLore?'You read the chart. ':'')+'The tower lantern is still dark. You haven’t sent a signal or seen an answering light.');
  }
  if(visited('tower')&&chart.test(q)&&pastQuestion&&(s.scene==='tower'||/\b(?:starwatch|tower|chart)\b/.test(q)))
    return answer('chart','Recall the reading of the star chart',chart,f.towerLore?
      'You copied the alignment from the brass chart. A silver ring marks the third moon. The note reads “'+BIBLE.discoveries.sky.truth+'”':
      'You haven’t deciphered the star chart yet.');

  if(visited('bridge')&&toll.test(q)&&/\b(?:paid|waived|settled|still owe|square|already|accepted|did (?:i|we) pay|did (?:he|gorren) (?:take|accept))\b/.test(q)){
    const result={guarding:'Gorren still bars the bridge. The toll remains unpaid.',paid:'You paid Gorren three crowns. You have passage.',
      charmed:'Gorren accepted your story for passage. He took no coins.',waived:'Gorren waived the toll. You have passage.'}[f.ogre];
    if(result)return answer('toll','Recall the passage agreement and current balance',toll,result+' '+balance);
  }

  if(f.reedsInspected&&bowl.test(q)&&finds.test(q)&&pastQuestion)
    return answer('etching','Recall the marks on the clay bowl',finds,f.bowlStudied?
      'On the bowl a line joins the reeds to a low arch. A figure at each end dips a stick in the water.':
      'You haven’t studied the surface of the bowl yet.');
  if(f.reedsInspected&&bowl.test(q)&&/\b(?:many|left|remain\w*|inside|contents|hold\w*|coins?|crowns?|money)\b/.test(q)){
    const n=remaining(f);
    return answer('bowl','Recall bowl contents and separate purse balance',bowl,
      (f.bowlTaken?'You carry the bowl. ':'The bowl stayed in the reeds. ')+(n?'It holds '+crowns(n)+'. ':'It is empty. ')+balance);
  }
  if(purse.test(q)&&/\b(?:how many|how much|my balance|have left|still have|still got)\b/.test(q)&&
     !/\b(?:afford|worth|earn|hers?|his|their|you|your|mara|gorren|ogre|hunter|they|he|she|spend|pay|price|cost|charge|bowl|reeds|toll|spare|lend)\b/.test(q))
    return answer('purse','Count spendable crowns',purse,balance);
  if(pack.test(q)&&/\b(?:i|we|me|us|my|our|mine|inventory)\b/.test(q)&&!/\b(?:your|her|his|their|offer|lend|borrow|spare|another|more|cost|worth|enough|yesterday)\b/.test(q)){
    // Never use text supplied by an unrecognized inventory entry as an answer.
    const inventory=change('inventory');
    const added=inventory&&items.filter(name=>inventory.after.includes(name)&&!inventory.before.includes(name));
    if(added?.length&&acquired.test(q)&&/\b(?:what|which|where)\b/.test(q)&&
       !/\b(?:he|gorren|ogre|they|you)\b/.test(q)&&(!/\b(?:mara|she|hunter)\b/.test(q)||previous.scene==='camp'))
      return answer('receipt','Recall what just entered my pack',pack,'You just added '+added.join(', ')+' to your pack.');
    if(/\b(?:she|he|they|mara|gorren|gave|handed|ogre|hunter|you)\b/.test(q))return [];
    if(items.length===s.inventory.length&&!/\b(?:did|before|earlier|previously|was|were)\b/.test(q))
      return answer('possession','Check what I carry now',pack,contents);
  }

  if(current.test(q)&&pastQuestion&&/\b(?:readings?|measure\w*|probe\w*|soundings?|sounded|tested|depth|connect\w*|join\w*|again|compare|learn\w*|discover\w*)\b/.test(q)){
    const findings=Object.values(BIBLE.soundings).filter(([flag])=>f[flag]).map(([,words])=>words);
    if(f.sawUndertow)findings.push('The currents join under the chapel floor at the Bellrace.');
    if(findings.length)return answer('current','Recall completed water soundings',current,findings.join(' '));
  }
  if(f.noiseInvestigated&&disturbance.test(q)&&pastQuestion&&/\b(?:what|which|who|remember|remind)\b/.test(q)&&
     (s.scene==='crossroads'||/\b(?:fork|road|twig|branch|snap|deer)\b/.test(q)))
    return answer('tracks','Recall the source of the snap',disturbance,'An ivy-antlered deer broke the branch behind you and vanished into the trees.');
  return [];
}

// Capability questions are deliberately narrower than actions. Check what
// is present and usable now, without revealing the results of trying it.
const pick=/\b(?:take|pick up|lift|carry|bring|pack|grab|stow|haul|lug|tote|pocket|collect|keep|remove)\b/;
const probe=/\b(?:probe|sound(?:ing)? (?:the |this |that )?(?:water|pool|stream|current)|depth|deep|bottom|riverbed|bed of the stream)\b/;
const containerRef=/\b(?:it|that|this|the (?:whole|entire) (?:lot|thing)|everything|all of (?:it|that))\b/;
function capability(s,q,answer){
  if(/\b(?:trade|sell|buy|offer|give|hand over|pay|owe|ask|swap|throw|spill|break|drop|discard|hide|damage|force|other side|unlock|open|guarantee)\b/.test(q)||directive.test(q))return [];
  const {entities}=getSceneAffordances(s);
  const can=(id,act)=>entities.some(e=>e.id===id&&e.visible&&!e.owner&&e.capabilities.includes(act));
  const has=id=>entities.some(e=>e.id===id&&e.owner==='self'&&e.visible);
  const remembered=recentMeaning(s);
  const target=remembered.reference||s.flags.focusId;
  if(pick.test(q)){
    if(/\b(?:look|peek|glance|moment|time|picture|step|rest|sniff|whiff|closer|study|inspect|examine)\b/.test(q))return [];
    const indirect=containerRef.test(q)&&['valley.bowl','valley.coins','inventory.clay_bowl'].includes(target);
    if((bowl.test(q)||indirect)&&(can('valley.bowl','take')||has('inventory.clay_bowl'))){
      const n=remaining(s.flags);
      const held=has('inventory.clay_bowl');
      const contents=n?crowns(n)+' inside':'no coins inside';
      return answer('carry_bowl','Can I carry the bowl with its contents?',pick,
        (held?'You already carry the bowl with ':'Yes. You can lift the bowl with ')+contents+
        '. Only coins you move into your purse count as spending money.');
    }
    const items=[
      [/\b(?:branch|stick|limb|bough|staff)\b/,'forest.branch','inventory.sturdy_branch','sturdy branch'],
      [/\b(?:amulet|charm|talisman|trinket|pendant|relic)\b/,'chapel.charm','inventory.silver_moon_charm','silver moon charm']
    ];
    for(const [name,source,id,what] of items)if(name.test(q)&&!bowl.test(q)){
      if(has(id))return answer('held_item','Check if I already carry this item',name,'You already have the '+what+' in your pack.');
      if(can(source,'take'))return answer('available_item','Check whether this item can be taken',name,'Yes. The '+what+' is within reach. You can put it in your pack.');
    }
  }
  if(probe.test(q)&&!pick.test(q)&&!/\b(?:swim|dive|jump|wade|drink|cross|reach across)\b/.test(q)){
    const water=Object.keys(BIBLE.soundings).some(id=>regionalObject(s,id)?.affordances.includes('probe'));
    if(!water)return [];
    const branch=has('inventory.sturdy_branch');
    const reply=/\b(?:rope|cord|line|hands?|fingers?)\b/.test(q)?
      'That method only tests the surface. ':'';
    return answer('depth_tool','Check whether my gear can test the water depth',probe,reply+
      (branch?'You can probe the water with your sturdy branch.':'You need a straight stick to probe the depth. You have none in your pack.'));
  }
  if(/\b(?:read|decipher|study|consult)\b/.test(q)&&chart.test(q)&&can('tower.chart','read')&&!map.test(q))
    return answer('read_chart','Can I read the chart here?',chart,'Yes. The brass star chart is here, within reading distance.');
  if(signal.test(q)&&/\b(?:light|ignite|send|kindle|signal)\b/.test(q)&&can('tower.lantern','light'))
    return answer('send_signal','Can I send a signal here?',signal,s.flags.towerSignal?
      'The signal lantern is already burning.':'Yes. The signal lantern hangs beside the stair, still unlit.');
  return [];
}
