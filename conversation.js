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
  if(event.interpretationSource==='regional rule'&&event.resolvedAction==='show '+(actor==='mara'?'camp.mara':'bridge.ogre')){
    const item=event.referenceTrail?.[0];
    const shown={'inventory.clay_bowl':'bowl','inventory.silver_moon_charm':'charm','inventory.dark_moon_shard':'shard','inventory.charcoal_star_map':'mark'};
    if(Object.hasOwn(shown,item))return shown[item];
  }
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

function subject(words,previous){
  const noun=words.replace(/^(?:this |that |the |my |our |those )/,'');
  if(/^(?:it|this|that|thing i showed you)$/.test(noun))return previous;
  return subjects.find(([,pattern])=>pattern.test(noun))?.[0];
}

// Separate the price of a crossing, the amount still due and what actually
// changed hands. Quoting an amount is never a handover or an installment.
function tollQuestion(text){
  const q=text.replace(/^(?:(?:i |we )?ask |(?:can|could|would) you tell me )/,'');
  if(/^(?:what|how much) (?:(?:the |a )?(?:crossing|passage|trip across) (?:will |would )?costs?|(?:will|would|does) (?:the |a )?(?:crossing|passage|trip across) cost)(?: me| us)?$/.test(q))return 'price';
  const base=q.replace(/ (?:for (?:the |this )?(?:toll|bridge|passage|crossing)|to (?:pass|cross|get across|get through|go across)(?: (?:the |this )?bridge)?|to let (?:me|us) (?:past|through|across|pass|cross))$/,'');
  if(/^(?:what|how much(?: money)?|how many (?:coins|crowns)) (?:(?:do )?(?:i|we) (?:still )?owe(?: you| him| gorren| the ogre)?|is (?:still )?(?:due|owed|outstanding|left to pay))$/.test(base)||
     /^(?:(?:do i|do we) (?:still )?owe (?:you |him |gorren )?anything|are we (?:square|even)|is (?:the |my )?(?:debt|toll) (?:paid|settled))$/.test(base))return 'due';
  if(/^(?:(?:did (?:i|we) (?:already )?pay|have (?:i|we) (?:already )?paid|how much (?:did (?:i|we) pay|have (?:i|we) paid))(?: you| him| gorren| the ogre| the toll)?(?: yet| already| so far)?)$/.test(base))return 'receipt';
  if(/^(?:(?:did (?:i|we) (?:pay|give|hand)|have (?:i|we) (?:paid|given|handed))(?: you| gorren| him| the ogre)?|did (?:you|he|gorren) (?:take|accept|count|keep|get)) (?:a|one|1|the|my|that) (?:coin|crown)(?: yet)?$/.test(base)||
     /^did (?:a|one|1|the|my|that) (?:coin|crown) (?:count|go through)$/.test(base))return 'single';
  if(/^(?:what|how much|how many (?:crowns|coins)) (?:are you (?:asking|charging)|(?:do|would|will) you (?:want|charge|ask|take|need)|(?:is he|he is) (?:asking|charging)|he (?:wants|charges|asks)|does (?:he|gorren) (?:want|ask|charge)|does it cost|will it cost(?: me)?|it costs|do (?:i|we) (?:need|have) to pay)$/.test(base)||
     /^(?:how much is (?:the |your )?(?:toll|fee|crossing)|what(?:'s| is) (?:your |the )?(?:fee|price|toll|charge)|name your price)$/.test(base)||
     base!==q&&/^(?:how much|how many (?:coins|crowns)|what do you want)$/.test(base))return 'price';
  return null;
}

function watchMotive(text){
  const lead=text.replace(/ (?:at |on |towards? )?(?:(?:the|this|that) )?(?:(?:old|distant|watch|starwatch) )?(?:tower|watchtower|keep|starwatch)$/,'');
  if(lead===text)return /^(?:what (?:are you|is she) (?:watching|waiting|looking) for|why (?:keep|stand) watch)$/.test(text);
  return /^(?:why (?:(?:do you|does she|you) (?:keep )?(?:watch|watching|keep watch|keep an eye|look|looking|stare|staring)|(?:are you|is she|she is|you're|she's) (?:still )?(?:watching|staring|looking|keeping watch|keeping an eye)|she (?:watches|keeps watching|keeps an eye)|watch)|what (?:draws|catches) (?:your|her) (?:eye|attention) (?:to|on)|what (?:keeps|has) (?:you|her) (?:watching|staring|looking|waiting|keeping watch)|what (?:are you|is she) (?:watching|looking|waiting) for|what (?:do you|does she) (?:hope|expect) to see|what she (?:hopes|expects) to see)$/.test(lead);
}

function question(raw,actor,previous){
  let text=raw.trim().toLowerCase().replace(/[’]/g,"'").replace(/\s+/g,' ').replace(/[?!.]+$/,'');
  const addressed=/^(?:(?:please )?(?:i |we )?(?:ask|question|ask of) )?(mara|gorren|the hunter|the ogre|the big guy|the bridge keeper|the toll keeper|her|him)(?:,? |: )(.+)$/.exec(text);
  if(addressed){
    if((actor==='mara')!==['mara','the hunter','her'].includes(addressed[1]))return null;
    text=addressed[2];
  }
  // Full frames only. A quoted, hypothetical or compound turn belongs to the
  // general source compiler, even if it starts with a familiar question.
  if(/[,.!?;:"“”]|\b(?:then|and|but|unless|never|without|not|don't|instead|or)\b/.test(text))return null;
  if(actor==='mara'?/\b(?:he|him|his)\b/.test(text):/\b(?:she|her|hers)\b/.test(text))return null;
  if(!addressed&&/^(?:if|whether) /.test(text))return null;
  if(actor==='gorren'){
    const purpose=tollQuestion(text);
    if(purpose)return {topic:'toll',purpose};
  }
  if(actor==='mara'&&watchMotive(text.replace(/^(?:(?:can|could|would) you )?tell me /,'')))return {topic:'signal',purpose:'why'};
  if(!addressed&&!previous&&!/^(?:(?:can|would|could) you |tell me |do you |why do you |did you |what do you |what are you )/.test(text))return null;
  text=text.replace(/^(?:please |(?:could|can|would) you |to )/,'');
  if(/^(?:do you trust me|(?:whether|if) (?:she|he) trusts me|what do you think of me)$/.test(text))return {topic:'trust'};
  if(/^(?:do you believe me|(?:whether|if) (?:she|he) believes me|do you believe (?:it|that|what i (?:said|told you)))$/.test(text))return {topic:'claim'};
  if(/^(?:did i keep my (?:promise|word)|(?:have|did) i (?:kept|fulfilled|broken|break) my (?:promise|word)|do i still owe you anything)$/.test(text))return {topic:'pledge'};
  if(actor==='mara'&&/^(?:where (?:is|can i find) (?:the )?(?:tower|signal lantern|starwatch)|how (?:do|can) i (?:reach|get to|find) (?:the )?(?:tower|signal lantern|starwatch)|where (?:the )?(?:tower|signal lantern|starwatch) is)$/.test(text))
    return {topic:'signal',purpose:'directions'};
  if(actor==='mara'&&/^(?:why (?:do you|does she) (?:need|want) (?:me to light )?(?:the |a )?(?:signal |tower )?(?:light|lantern|signal)|what are you watching for)$/.test(text))
    return {topic:'signal',purpose:'why'};
  if(actor==='mara'&&(/^(?:who (?:sent|gave|answered) the (?:light|signal)|did you see the (?:light|lantern|signal))$/.test(text)||
     previous==='signal'&&/^(?:did you see it|what did you see|who answered|who was it)$/.test(text)))
    return {topic:'signal',purpose:'witness'};
  if(actor==='gorren'&&/^(?:why (?:do you|does he) (?:guard|watch) (?:this|the) bridge|why (?:do you|does he) (?:charge|collect|demand) (?:the |a )?toll|why three crowns)$/.test(text))
    return {topic:'toll',purpose:'why'};
  if(actor==='gorren'&&/^(?:what (?:kind|sort) of (?:story|tale) (?:do you (?:like|want)|would you (?:like|take)|he wants)|will (?:a |my )?(?:story|tale) (?:do|work|be enough))$/.test(text))
    return {topic:'story'};
  const follow=/^(why|how|where|what next|now what|what should i do(?: next)?|what do i do next|what do you mean|tell me more|go on|explain|how so)$/.exec(text);
  if(follow&&previous)return {topic:previous,purpose:follow[1]};
  const query=/^(about|regarding|what (?:do you|does (?:she|he)) (?:know|think) about|what (?:she|he) (?:knows|thinks) about|tell me (?:more )?about|explain|what (?:do you|does (?:she|he)) make of|what (?:she|he) makes of|what about|why|how (?:do|should|can) i (?:use|read)|what (?:do|should|can) i do with|how about) (.+)$/.exec(text);
  const meaning=/^(?:what (?:does|do) (.+) mean|what (.+) means?|what(?: is|'s) (.+) for)$/.exec(text);
  const words=query?.[2]||meaning?.slice(1).find(Boolean);
  if(!words)return null;
  const topic=subject(words,previous);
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
    if(topic==='story')return '“A GOOD ONE.” Gorren settles in to listen. “MAKE ME FORGET I’M STANDING HERE.”';
    if(purpose==='why')return 'Gorren stamps one broad foot. “I KEEP THIS CROSSING IN ORDER. THREE CROWNS FOR THE ROAD. OR A STORY FOR ME.”';
    return pledged(state,'toll')?'“I REMEMBER YOUR PROMISE.” Gorren stretches out a hand. “THREE CROWNS.”':
      '“THREE CROWNS OR A GOOD STORY,” Gorren says. “YOUR CHOICE.”';
  }
  return null;
}

export function answerConversation(state,raw){
  const actor=actorAt(state);
  if(!actor||typeof raw!=='string')return null;
  const previous=previousTopic(state,actor),frame=question(raw,actor,previous);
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
