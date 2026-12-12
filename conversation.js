// A conversational question has an addressee, subject and purpose. The subject
// of "it" comes from witnessed actions and exact exchanges in the ledger.
// A nearby object, the display transcript or a player's claim is never proof.
import {pledged,objective} from './campaign.js';

const actorAt=s=>s.scene==='camp'?'mara':
  s.scene==='bridge'&&!['dead','fled'].includes(s.flags.ogre)?'gorren':null;
const audience=actor=>actor==='mara'?'mara':'ogre';
const witnesses={
  mara:{maraSawBowl:'bowl',maraSawCharm:'charm',maraSawShard:'shard',maraVouched:'mark',hunterMap:'signal'},
  gorren:{gorrenSawBowl:'bowl',gorrenSawShard:'shard',gorrenFavor:'toll'}
};

const shownItems={'inventory.clay_bowl':'bowl','inventory.silver_moon_charm':'charm',
  'inventory.dark_moon_shard':'shard','inventory.charcoal_star_map':'mark'};
function showing(event,actor){
  if(event.interpretationSource!=='regional rule'||event.resolvedAction!=='show '+(actor==='mara'?'camp.mara':'bridge.ogre'))return null;
  const item=event.referenceTrail?.[0];
  return Object.hasOwn(shownItems,item)?shownItems[item]:null;
}

// A bare follow-up must belong to this exchange, in this visit. A later
// explicit question can still call on old testimony or a settled promise.
function previousTopic(state,actor){
  const event=state.memory.events.at(-1);
  if(!event||event.turn!==state.turn||event.scene!==state.scene||
     event.changes.some(c=>c.field==='scene'))return null;
  const listener=audience(actor);
  if(event.interpretationSource==='conversation'&&event.speech?.some(s=>s.kind==='question'&&s.audience.includes(listener))){
    const [kind,speaker,topic]=event.resolvedAction?.split(' ')||[];
    if(kind==='conversation'&&speaker===actor)return topic;
  }
  const item=showing(event,actor);
  if(item)return item;
  if(event.kind==='promise'&&state.memory.commitments.some(n=>n.eventId===event.id&&n.audience.includes(listener)))return 'pledge';
  if(event.kind==='statement'&&state.memory.testimony.some(n=>n.eventId===event.id&&n.audience.includes(listener)))return 'claim';
  const topics=event.changes.flatMap(change=>{
    const key=change.field.slice('flags.'.length);
    if(!change.field.startsWith('flags.')||!change.after||!Object.hasOwn(witnesses[actor],key))return [];
    return [witnesses[actor][key]];
  });
  if(topics.length===1)return topics[0];
  if(actor==='gorren'&&event.changes.some(c=>c.field==='flags.ogre'&&['paid','charmed'].includes(c.after)))return 'toll';
  return null;
}

const subjects=[
  ['bowl',/^(?:(?:cracked )?(?:clay )?(?:bowl|dish)|(?:little )?(?:figure|man|drawing|picture|figures|marks|markings)(?: on (?:the |my )?bowl)?)$/],
  ['signal',/^(?:(?:starwatch |tower |signal )?(?:tower|lantern|signal|light)|starwatch|answering light)$/],
  ['bell',/^(?:(?:chapel )?bell(?:s)?|ringing|(?:keep's )?lights|lights (?:in|at) the keep)$/],
  ['mark',/^(?:(?:charcoal |star )?map|(?:your |mara's )?(?:mark|countersign)|(?:hook|mark) on (?:the |my )?map)$/],
  ['charm',/^(?:silver )?(?:moon )?(?:charm|relic|amulet)$/],
  ['shard',/^(?:dark )?(?:moon )?(?:shard|splinter)$/],
  ['toll',/^(?:toll|price of passage|crossing|payment|fee|bargain|bridge toll|three crowns)$/],
  ['story',/^(?:good )?(?:tale|story|stories)$/],
  ['pledge',/^(?:promise|word|pledge|oath)$/],
  ['claim',/^(?:report|claim|what i (?:said|told you|told her|told him))$/]
];

function subject(words,previous,state,actor){
  const noun=words.replace(/^(?:this |that |the |my |our |those )/,'');
  if(/^(?:it|this|that)$/.test(noun))return previous;
  const described=noun.replace(/ (?:that )?i (?:showed|held up to) (?:you|her|him|mara|gorren)(?: earlier| before| last time)?$/,'');
  if(described===noun)return subjects.find(([,pattern])=>pattern.test(noun))?.[0];
  // An explicit reference can outlive this visit. Never let the last
  // conversational subject stand in for something actually shown.
  if(actor==='mara'?/\bgorren\b/.test(noun):/\bmara\b/.test(noun))return null;
  const seen=new Set(state.memory.events.map(e=>showing(e,actor)).filter(Boolean));
  if(/^(?:what|thing|item|object)$/.test(described))return seen.size===1?[...seen][0]:null;
  const topic=subjects.find(([,pattern])=>pattern.test(described))?.[0];
  return seen.has(topic)?topic:null;
}

// Separate the price of a crossing, the amount still due and what actually
// changed hands. Quoting an amount is never a handover or an installment.
function tollQuestion(text,context){
  const q=text.replace(/^(?:(?:i |we )?ask |(?:if|whether) )/,'');
  if(q===text&&/^(?:i|we) /.test(q))return null;
  if(/^(?:do (?:i|we) )?(?:(?:i|we) )?(?:owe|need to pay|have to pay) (?:anything|again|another toll)(?: to (?:pass|cross)(?: again)?)?$/.test(q))return 'due';
  if(/^(?:how much|what) (?:he|gorren|the ogre|you) (?:normally |usually |generally )?(?:charges?|asks?)(?: for (?:the )?(?:toll|crossing|passage))?$/.test(q))return 'price';
  const base=q.replace(/ (?:for (?:me|us) to |to let (?:me|us) |to )(?:get |go |walk |make it )?(?:pass|past|cross|across|through|over)(?: (?:the |this |your )?(?:broken )?bridge)?$/,'')
    .replace(/ (?:for|on|at) (?:the |this |your |a )?(?:bridge toll|toll|bridge|passage|crossing|trip across|way across)$/,'');
  // Share one amount slot between direct and reported price, balance and
  // payment questions. A named object outside this grammar is not the toll.
  const amount=/^(?:what|how much(?: money| gold)?|how many (?:gold )?(?:coins|crowns))\b ?/.exec(base);
  const predicate=amount?base.slice(amount[0].length):base;
  if(amount){
    if(!context&&base===q&&/^(?:is|are) (?:still )?left$/.test(predicate))return null;
    if(!predicate&&(base!==q||context&&base!=='what'))return 'price';
    if(/^(?:(?:do |would |will )?(?:i|we) (?:still )?(?:have|need|got) to (?:give|hand|pay)(?: you| him| gorren)?|(?:do |would |will )?you (?:charge|want|need|ask|take|accept|expect)(?: from me| me)?)$/.test(predicate)||
       /^(?:(?:are you|is he|he is) (?:asking|charging)|(?:he|gorren) (?:charges|wants|needs|asks|takes|expects)|does (?:he|gorren) (?:want|ask|charge|take))$/.test(predicate))return 'price';
    const cost=predicate.replace(/(?:the |a )?(?:crossing|passage|trip across)\b/,'it');
    if(/^(?:(?:will|would|does) it (?:take|cost|run)|it (?:will |would )?(?:take|cost)s?)(?: me| us)?$/.test(cost))return 'price';
    if(/^(?:(?:do )?(?:i|we) (?:still )?owe(?: you| him| gorren| the ogre)?(?: still| now| yet)?|(?:is|are) (?:still )?(?:left|due|unpaid|outstanding|owed)(?: to pay| to you)?)$/.test(predicate)||
       /^more (?:do )?(?:i|we) (?:have to pay|owe(?: you| him)?)$/.test(predicate))return 'due';
  }
  const price=base.replace(/^(?:what(?:'s| is)|how much is) /,'').replace(/^(?:what|how much) (.+) is$/,'$1');
  if(price!==base&&/^(?:the |your |his )?(?:going rate|asking price|damage|price of passage|bridge toll|cost|toll|price|fee|charge|crossing)$/.test(price))return 'price';
  if(/^(?:what(?:'s| is) (?:it|that) (?:going to|gonna) (?:cost(?: me| us)?|take)|name your price)$/.test(base))return 'price';
  if(/^(?:would|will|could|can|do|does|is|are) (?:(?:you|he) (?:accept|take|settle for) )?(?:a|one|two|three|1|2|3) (?:coins?|crowns?)(?: be enough| enough| do| work| cover it| suffice)?$/.test(base))return 'price';
  if(/^(?:do )?(?:i|we) (?:still )?owe (?:you |him |gorren )?(?:anything|something)(?: else| more| now)?$/.test(base)||
     /^(?:are we (?:all )?(?:square|even|settled|paid up)(?: now| yet)?|is (?:the |my )?(?:debt|toll) (?:paid|settled)|what(?:'s| is) (?:still )?(?:left to pay|due|outstanding|my balance))$/.test(base))return 'due';
  const receipt=predicate.replace(/ (?:yet|already|so far)$/,'');
  if(/^(?:did (?:i|we) (?:already )?pay|have (?:i|we) (?:already )?paid)(?: you| him| gorren| the ogre| the toll)?$/.test(receipt))return 'receipt';
  const transfer=receipt.replace(/ (?:a|one|1|the|my|that) (?:coin|crown)$/,'');
  if(transfer!==receipt&&/^(?:(?:did (?:i|we) (?:pay|give|hand)|have (?:i|we) (?:paid|given|handed))(?: you| gorren| him| the ogre)?|did (?:you|he|gorren) (?:take|accept|count|keep|get))$/.test(transfer)||
     /^did (?:a|one|1|the|my|that) (?:coin|crown) (?:count|go through)$/.test(receipt))return 'single';
  return null;
}

function storyQuestion(text,context){
  if(/^(?:i|he) /.test(text))return false;
  const q=text.replace(/^(?:if|whether) /,'')
    .replace(/ (?:instead(?: of (?:paying )?(?:you |the )?(?:coins|crowns|money|gold|toll|three crowns|paying))?|in (?:place|lieu) of (?:the )?(?:coins|crowns|money|toll)|for (?:the )?(?:toll|passage|crossing))$/,'');
  const story=/\b(?:a |my |one )?(?:good )?(?:story|tale|stories|yarn)\b/;
  if(!story.test(q))return context&&/^what (?:kind|sort)(?: would you like)?$/.test(q);
  const frame=q.replace(story,'STORY');
  return /^(?:(?:can|could|would|will|do|does) (?:you|he) (?:accept|take|like|want|settle for)|he (?:would|will|can|could) (?:take|accept)|he (?:accepts|takes|likes)|(?:can|could|may) i (?:tell(?: you| him)?|pay (?:you |him )?with|offer(?: you| him)?)|i (?:can|could) (?:tell(?: you| him)?|pay with)|what about|how about) STORY$/.test(frame)||
    /^(?:(?:will|would|can|could|does) STORY |STORY (?:will|would|could|can) )(?:do|work|be enough|count|suffice|cover (?:it|the toll)|get me (?:across|past(?: him| you)?|through))$/.test(frame)||
    /^(?:what (?:kind|sort|type) of )?STORY(?: (?:do you (?:like|want|take|accept)|would you (?:like|take|accept)|he (?:wants|likes)|are you after))?$/.test(frame)&&(context||q!==text||q.startsWith('what '));
}

function towerRoute(text,previous){
  const goal=text.replace(/ (?:from here|from camp|from the camp)$/,'').replace(/^where (.+) is$/,'where is $1');
  const destination=/ (?:the |that |your )?(?:(?:old |starwatch )?(?:tower|watchtower)|signal lantern|lantern|starwatch)$/.exec(goal)
    ||previous==='signal'&&/ (?:there|up there|it)$/.exec(goal);
  if(!destination)return false;
  return /^(?:where(?:'s| is)|where (?:can|do) (?:i|we) find|how (?:(?:do |can |should |would )?(?:i|we) |to )(?:reach|find|get (?:up )?to|get|head to|make (?:my|our) way to)|(?:which|what) (?:way|path|trail|route|road|tracks) (?:(?:takes?|leads?) (?:me |us )?)?to|(?:what's|what is) the (?:best |quickest )?(?:way|route|path) to|(?:show me |point out |tell me |for )?(?:the )?(?:way|route|path|directions) to)$/.test(goal.slice(0,destination.index));
}

function watchMotive(text){
  const lead=text.replace(/ (?:at |on |towards? )?(?:(?:the|this|that) )?(?:(?:old|distant|watch|starwatch) )?(?:tower|watchtower|keep|starwatch)$/,'');
  if(lead===text)return /^(?:what (?:are you|is she) (?:watching|waiting|looking) for|why (?:keep|stand) watch)$/.test(text);
  if(/^(?:why (?:do you|does she|you) (?:care(?: so much)? about|keep looking (?:up|back)|keep glancing|keep checking|keep your eye)|why she (?:cares about|keeps looking|keeps glancing)|what (?:are you|is she) (?:hoping|expecting|waiting) to see|what (?:are you|is she) looking for)$/.test(lead))return true;
  return /^(?:why (?:(?:do you|does she|you) (?:keep )?(?:watch|watching|keep watch|keep an eye|look|looking|stare|staring)|(?:are you|is she|she is|you're|she's) (?:still )?(?:watching|staring|looking|keeping watch|keeping an eye)|she (?:watches|keeps watching|keeps an eye)|watch)|what (?:draws|catches) (?:your|her) (?:eye|attention) (?:to|on)|what (?:keeps|has) (?:you|her) (?:watching|staring|looking|waiting|keeping watch)|what (?:are you|is she) (?:watching|looking|waiting) for|what (?:do you|does she) (?:hope|expect) to see|what she (?:hopes|expects) to see)$/.test(lead);
}

// Resolve only a vocative or the complement of an explicit request. The
// addressee has to be here, even when named at the end of a question.
function exchange(raw,actor){
  let text=raw.trim().toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').replace(/[?!.]+$/,'')
    .replace(/^(?:hey|so|okay|well|please),? /,'').replace(/,? please$/,'');
  const start=/^(?:((?:i |we )?(?:ask(?: of)?|question)) )?(mara|gorren|(?:the )?(?:hunter|huntress|ogre|big guy|bridge keeper|toll keeper)|her|him)(?:[,:]? |:)(.+)$/.exec(text);
  const end=!start&&/^(.+?), (mara|gorren|hunter|ogre)$/.exec(text);
  const who=start?.[2]||end?.[2];
  if(who&&(actor==='mara')!==/^(?:mara|(?:the )?hunt(?:er|ress)|her)$/.test(who))return null;
  text=(start?.[3]||end?.[1]||text).replace(/^(?:so|well|please),? /,'');
  // Don't detach part of a compound turn, quotation, condition or refusal.
  if(/[,.!?;:"“”]|\b(?:then|and|but|unless|never|without|not|don't|or)\b/.test(text))return null;
  if(actor==='mara'?/\b(?:he|him|his)\b/.test(text):/\b(?:she|her|hers)\b/.test(text))return null;
  if(!who&&/^(?:if|whether) /.test(text))return null;
  return {text,addressed:!!who,indirect:!!start?.[1]};
}

// A request for a thing is different from asking what someone owns or
// whether a deal is possible. Delegate availability and trust to the region.
function requestItem(turn){
  if(!turn?.addressed)return null;
  let {text,indirect}=turn;
  text=text.replace(/^any chance (?:that )?i (?:might|could|can) /,'could i ').replace(/ of my own$/,'');
  if(indirect&&/^(?:if|whether) (?:she|mara) (?:could|can|will) (?:give|spare|lend) (?:me )?(?:a |some |her )?(?:hemp )?rope$/.test(text))return 'rope';
  const asking=indirect&&text.startsWith('for ');
  if(asking)text=text.slice(4);
  else{
    const lead=indirect?/^to (?:please )?/:/^(?:(?:could|would|can|will) you (?:please )?)?/;
    const verb=text.replace(lead,'');
    if(indirect&&verb===text)return null;
    if(/^(?:(?:sign|mark|countersign|endorse) my (?:charcoal )?(?:star )?map|(?:put|draw|leave) (?:your|her) (?:mark|sign|hook) on my map|vouch for me)(?: (?:for|with|to) (?:gorren|the crossing|the bridge))?$/.test(verb))return 'mark';
    text=verb.replace(/^(?:(?:spare|lend|give|hand|pass|loan|share)(?: me)?|let me (?:have|borrow)|(?:may|can|could) i (?:please )?(?:borrow|have|get)) /,'');
    if(text===verb)return null;
  }
  return supply(text);
}

function supply(text){
  const object=text.replace(/ (?:for (?:me|(?:the|my) (?:road|trip|journey|bridge|hoist))|to me|with me)$/,'')
    .replace(/^(?:some of )?(?:a |the |some |your |her |that |any )/,'');
  if(/^(?:(?:length|coil|piece|bit) of )?(?:spare )?(?:hemp )?(?:rope|cord)$/.test(object)||/^(?:length|coil) of hemp$/.test(object))return 'rope';
  if(/^(?:copy of (?:your |her |the )?)?(?:charcoal )?(?:star )?map$/.test(object))return 'map';
  return null;
}

export function npcRequest(state,raw){
  if(typeof raw!=='string')return null;
  if(actorAt(state)==='gorren'&&/^(?:gorren|ogre|the ogre),? (?:can|could|will|would) you (?:please )?(?:waive|forgive|drop) (?:the |my )?(?:toll|fee)(?: (?:in return |in exchange )?for (?:the repair|fixing (?:it|that|the brake)|my help))?[?!.]?$/i.test(raw))
    return {command:'Ask Gorren to waive the toll',operations:['bargain bridge.ogre']};
  if(actorAt(state)!=='mara')return null;
  const item=requestItem(exchange(raw,'mara'));
  if(item==='rope')return {command:'Ask Mara for rope',operations:['request camp.mara']};
  if(item==='mark'&&state.inventory.includes('Charcoal star map'))
    return {command:'Show Mara my map',operations:['show camp.mara']};
  if(item==='map'&&!state.flags.hunterMap)return {command:'Talk to Mara',operations:['talk camp.mara']};
  return null;
}

function question(raw,actor,previous,state){
  const turn=exchange(raw,actor);
  if(!turn)return null;
  let {text,addressed}=turn;
  if(actor==='mara'){
    const item=text.replace(/^(?:do you have|have you got|(?:can|could|would) you show me|(?:if|whether) she (?:has|(?:might|could|can) (?:have|spare|lend me|give me))) /,'');
    if(item!==text){
      const topic=supply(item.replace(/ (?:to spare|i (?:can|could) borrow)$/,''));
      if(topic)return {topic};
    }
  }
  if(actor==='mara'&&state.flags.hunterMap&&(!turn.indirect||text.startsWith('to '))&&requestItem(turn)==='map')return {topic:'map'};
  text=text.replace(/^(?:(?:can|could|would|will) you (?:please )?|to )?(?:tell me|remind me|explain) (?=(?:why|where|what|how|which|whether|if) )/,'');
  if(actor==='gorren'){
    const context=addressed||previous==='toll'||previous==='story';
    if(storyQuestion(text,context))return {topic:'story'};
    const purpose=tollQuestion(text,context);
    if(purpose)return {topic:'toll',purpose};
  }
  if(actor==='mara'&&towerRoute(text.replace(/^(?:can|could|would) you /,''),previous))return {topic:'signal',purpose:'directions'};
  if(actor==='mara'&&watchMotive(text))return {topic:'signal',purpose:'why'};
  if(!addressed&&!previous&&!/^(?:(?:can|would|could) you |tell me |do you |why do you |did you |what did you |what do you |what are you )/.test(text))return null;
  text=text.replace(/^(?:please |(?:could|can|would) you |to )/,'');
  if(/^(?:do you trust me|(?:whether|if) (?:she|he) trusts me|what do you think of me)$/.test(text))return {topic:'trust'};
  if(/^(?:do you believe me|(?:whether|if) (?:she|he) believes me|do you believe (?:it|that|what i (?:said|told you)))$/.test(text))return {topic:'claim'};
  if(/^(?:did i keep my (?:promise|word)|(?:have|did) i (?:kept|fulfilled|broken|break) my (?:promise|word)|do i still owe you anything)$/.test(text))return {topic:'pledge'};
  if(actor==='mara'&&/^(?:why (?:do you|does she) (?:need|want) (?:me to light )?(?:the |a )?(?:signal |tower )?(?:light|lantern|signal)|what are you watching for)$/.test(text))
    return {topic:'signal',purpose:'why'};
  if(actor==='mara'&&(/^(?:who (?:sent|gave|answered) the (?:light|signal)|did you see the (?:light|lantern|signal))$/.test(text)||
     previous==='signal'&&/^(?:did you see it|what did you see|who answered|who was it)$/.test(text)))
    return {topic:'signal',purpose:'witness'};
  if(actor==='gorren'&&/^(?:why (?:do you|does he) (?:guard|watch) (?:this|the) bridge|why (?:do you|does he) (?:charge|collect|demand) (?:the |a )?toll|why three crowns)$/.test(text))
    return {topic:'toll',purpose:'why'};
  if(previous&&/^(?:how come|why (?:is that|so|though)|why's that)$/.test(text))return {topic:previous,purpose:'why'};
  if(previous&&/^(?:where (?:exactly|to|first)|which way|where (?:do|should) i (?:go|start))$/.test(text))return {topic:previous,purpose:'where'};
  const follow=/^(why|how|where|what next|now what|what should i do(?: next)?|what do i do next|what do you mean|tell me more|go on|explain|how so)$/.exec(text);
  if(follow&&previous)return {topic:previous,purpose:follow[1]};
  const query=/^(about|regarding|what (?:do you|does (?:she|he)) (?:know|think) (?:about|of)|what (?:she|he) (?:knows|thinks) (?:about|of)|what did you (?:think|make) of|what (?:she|he) (?:thought|made) of|do you remember|(?:whether|if) (?:she|he) remembers|tell me (?:more )?about|explain|what (?:do you|does (?:she|he)) make of|what (?:she|he) makes of|what about|why|how (?:do|should|can) i (?:use|read)|what (?:do|should|can) i do with|how about) (.+)$/.exec(text);
  const meaning=/^(?:what (?:does|do) (.+) mean|what (.+) means?|what(?: is|'s) (.+) for)$/.exec(text);
  const words=query?.[2]||meaning?.slice(1).find(Boolean);
  if(!words)return null;
  const topic=subject(words,previous,state,actor);
  return topic?{topic,purpose:query?.[1]??'meaning'}:null;
}

function claim(state,mara){
  const listener=mara?'mara':'ogre';
  const promises=new Set(state.memory.commitments.map(n=>n.eventId+'-'+n.source));
  const note=state.memory.testimony.findLast(n=>n.audience.includes(listener)&&!promises.has(n.eventId+'-'+n.source));
  if(!note)return null;
  // Claim text selects a subject. Only a witness can corroborate one.
  const light=/\b(?:lantern|signal|starwatch)\b/i.test(note.text);
  const toll=/\b(?:toll|paid|payment|crowns?)\b/i.test(note.text);
  if(light&&!toll&&mara)return state.flags.towerSignal?
    'Mara nods. “I saw the light at Starwatch myself. The keep answered. Who lit that second light, I couldn’t say.”':
    'Mara looks between the branches. “You told me about the signal. I’ve watched that tower all this time, and it’s still dark.”';
  if(toll&&!light){
    if(mara)return '“I heard what you said about the toll.” Mara shakes her head. “I can’t see Gorren’s palm from here. Ask him what you owe.”';
    if(state.flags.ogre==='paid')return 'Gorren grins. “I COUNTED ALL THREE MYSELF.”';
    if(state.flags.ogre==='guarding')return 'Gorren holds out his empty hand. “HEARD YOU. STILL WAITING FOR THE CROWNS.”';
  }
  return mara?'Mara watches the fire. “I heard you. There’s a difference between what I’ve heard and what I’ve seen.”':
    'Gorren scratches his chin. “I HEARD YOU. DOESN’T MEAN I SAW IT.”';
}

function pledge(state,mara){
  const goal=mara?'signal':'toll',listener=mara?'mara':'ogre';
  const latest=state.memory.commitments.findLast(n=>n.audience.includes(listener));
  if(!latest||objective(latest)!==goal)return null;
  if(!mara&&state.flags.ogre!=='guarding')return state.flags.ogre==='paid'?
    '“YOU PAID IN FULL.” Gorren holds up three thick fingers.':
    state.flags.ogre==='evaded'?null:'“WE SETTLED IT ANOTHER WAY.” Gorren waves you through.';
  if(latest.status==='broken'&&pledged(state,goal,'broken'))return mara?
    'Mara turns away from the tower. “You called it off. I stopped watching.”':'“YOU TOOK BACK YOUR WORD,” Gorren says. “TOLL STILL STANDS.”';
  if(latest.status==='open')return mara?
    '“A light in the tower,” Mara says. “That’s what you promised. Come back to this fire when it’s done.”':
    'Gorren taps his palm. “YOU SAID YOU’D PAY. THREE CROWNS. I’M WAITING.”';
  return mara&&latest.status==='fulfilled'&&state.flags.towerSignal&&pledged(state,goal,'fulfilled')?
    '“You kept your word,” Mara says. “I saw Starwatch flare, and the keep answered.”':null;
}

function reply(state,actor,topic,purpose,previous){
  const f=state.flags,mara=actor==='mara',again=topic===previous;
  if(topic==='rope'&&mara)return f.ropeGiven?
    'Mara shakes her head. “I gave you my only coil.”':
    '“One coil of hemp rope,” Mara says, patting her pack.';
  if(topic==='map'&&mara&&!f.hunterMap)return 'Mara unfolds a charcoal map. “The keep, the chapel and Starwatch. See?”';
  if(topic==='map'&&mara&&f.hunterMap)return '“You have my copy already,” Mara says. “Keep the charcoal dry.”';
  if(topic==='claim')return claim(state,mara);
  if(topic==='pledge')return pledge(state,mara);
  if(topic==='trust'){
    if(mara)return f.maraVouched?'“I signed my name to your passage,” Mara says. “That’s my answer.”':
      pledged(state,'signal','broken')?'“I watched the trees until you took back your word.” Mara closes her charcoal box. “What do you think?”':
      pledged(state,'signal','fulfilled')?'“You lit that lantern when you said you would.” Mara smiles. “That counts.”':
      'Mara studies you. “Ask me again when I’ve seen how you keep a promise.”';
    return f.ogre==='guarding'?'Gorren leans closer. “A BARGAIN KEPT. THAT’S HOW I KNOW.”':
      f.ogre==='evaded'?'Gorren narrows his eyes. “LIGHT FEET.”':'“WE HAD A BARGAIN.” Gorren nods. “WE KEPT IT.”';
  }
  if(topic==='bowl'){
    if(!(mara?f.maraSawBowl:f.gorrenSawBowl))return null;
    if(!mara)return 'Gorren squints. “A CRACKED DISH. ASK MARA ABOUT THE LITTLE SCRATCHES.”';
    if(purpose==='meaning')return 'Mara traces a short line in the dirt. “Water pulling on a stick. He’s trying to find which way it flows.”';
    if(purpose==='why')return '“Watch the surface and you’ll miss it,” Mara says. “Feel where the current pulls the stick.”';
    if(purpose==='where'||again)return '“By the reeds first,” Mara says. “Then under the chapel altar. Feel which way the stick pulls in each place.”';
    return '“He’s measuring the water,” Mara says. “Find a straight branch in the Thornwood. Try the reeds and the water under the chapel altar.”';
  }
  if(topic==='shard'&&(mara?f.maraSawShard:f.gorrenSawShard))return mara?
    'Mara looks away. “I can still see that splinter when I close my eyes. Please keep it covered.”':
    '“DARK THING.” Gorren shields his eyes. “KEEP IT AWAY FROM ME.”';
  if(topic==='charm'&&mara&&f.maraSawCharm)return '“The curve of your charm matches the moon on my charts,” Mara says. “I’d take it to the keep.”';
  if(topic==='mark'){
    if(mara&&f.maraVouched)return 'Mara traces a hook in the air. “That’s my word on the map. Show it to Gorren at the bridge.”';
    if(!mara&&f.gorrenFavor==='signal')return 'Gorren nods. “MARA’S HAND. I KNOW WHO SHE VOUCHES FOR. GO ON.”';
    return null;
  }
  if(topic==='bell'&&mara)return again?'“A century empty,” Mara says, “and then lights in those windows. I wish I knew who was there.”':
    'Mara lowers her voice. “When the bell rang, the lights came on in the keep. I couldn’t tell you why.”';
  if(topic==='signal'&&mara){
    if(purpose==='directions')return 'Mara points uphill. “Back into the Thornwood, then follow the tracks. The lantern stands by the stair at Starwatch.”';
    if(purpose==='why'&&f.towerSignal)return '“I wanted to know if the keep would answer Starwatch,” Mara says. “It did. Now I want to know who’s up there.”';
    if(purpose==='witness'||f.towerSignal)return f.towerSignal?
      'Mara nods. “Starwatch lit up first. Then the keep answered. I couldn’t see who did it.”':
      '“No signal from Starwatch yet.” Mara glances up through the pines.';
    if(pledged(state,'signal','broken'))return '“I stopped watching when you went back on your word.” Mara turns to the coals.';
    if(purpose==='where'||purpose==='how'||again&&purpose!=='why')return '“Take the tracks uphill through the Thornwood,” Mara says. “Light the lantern at Starwatch. I can watch the keep from here.”';
    return 'Mara parts two pine branches. “From here I can see the tower and the keep together. If Starwatch shines, I want to see whether anyone answers.”';
  }
  if(topic==='toll'&&!mara&&['price','receipt','single','due'].includes(purpose)){
    const single=purpose==='single';
    if(f.ogre==='paid')return single?
      'Gorren holds up three fingers. “THREE CROWNS IN FULL. NOTHING LEFT TO PAY.”':
      '“NOTHING MORE.” Gorren taps his purse. “YOU ALREADY PAID THREE CROWNS.”';
    if(f.ogre==='waived')return 'Gorren shakes his head. “NO COINS CHANGED HANDS. I WAIVED THE TOLL. YOU OWE NOTHING.”';
    if(f.ogre==='charmed')return '“NO COINS.” Gorren chuckles. “YOUR STORY SETTLED IT. YOU OWE NOTHING.”';
    if(f.ogre==='evaded')return 'You slipped past Gorren without paying. No coins changed hands.';
    if(single)return 'Gorren opens an empty hand. “I TOOK NO CROWN. ALL THREE CROWNS ARE STILL DUE.”';
    if(purpose==='receipt')return '“NOT A COIN YET.” Gorren raises three fingers. “THREE CROWNS OR A GOOD STORY.”';
    return pledged(state,'toll')?'“THREE CROWNS. YOU GAVE YOUR WORD.” Gorren waits.':
      '“THREE CROWNS OR A GOOD STORY,” Gorren says. “THEN YOU CAN CROSS.”';
  }
  if((topic==='toll'||topic==='story')&&!mara){
    if(f.ogre==='paid')return 'Gorren taps his purse. “THREE CROWNS. PAID. I DON’T CHARGE TWICE.”';
    if(f.ogre==='charmed')return '“YOUR STORY WAS ENOUGH.” Gorren is still chuckling.';
    if(f.ogre==='waived')return '“I GAVE MY WORD.” Gorren gestures across the bridge. “NO TOLL FOR YOU.”';
    if(f.ogre!=='guarding')return null;
    if(topic==='story')return '“A GOOD ONE.” Gorren settles in to listen. “TELL ME A STORY THAT MAKES ME FORGET I’M STANDING HERE AND YOU CAN KEEP YOUR CROWNS.”';
    if(purpose==='why')return 'Gorren stamps one broad foot. “I KEEP THIS CROSSING IN ORDER. THREE CROWNS FOR THE ROAD. OR A STORY FOR ME.”';
    return pledged(state,'toll')?'“I REMEMBER YOUR PROMISE.” Gorren stretches out a hand. “THREE CROWNS.”':
      '“THREE CROWNS OR A GOOD STORY,” Gorren says. “YOUR CHOICE.”';
  }
  return null;
}

export function answerConversation(state,raw){
  const actor=actorAt(state);
  if(!actor||typeof raw!=='string')return null;
  const previous=previousTopic(state,actor),frame=question(raw,actor,previous,state);
  if(!frame)return null;
  const outcome=reply(state,actor,frame.topic,frame.purpose,previous);
  if(!outcome)return null;
  // Suppress word-for-word repeats without making previous prose a source of
  // facts. A repeated question cannot manufacture an additional clue.
  const prior=state.memory.events.at(-1);
  if(frame.topic!=='toll'&&previous===frame.topic&&prior.interpretationSource==='conversation'&&prior.outcome===outcome){
    const limit=actor==='mara'?'Mara shakes her head. “That’s as much as I can tell you. What else is on your mind?”':
      'Gorren spreads his hands. “SAME ANSWER. GOT ANOTHER QUESTION?”';
    return {actor,topic:frame.topic,outcome:limit};
  }
  return {actor,topic:frame.topic,outcome};
}
