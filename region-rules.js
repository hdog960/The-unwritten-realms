// Small property-driven actions. The parser consumes the *entire* instruction.
// Unmatched modifiers, extra clauses, quotes, plans and questions stay with
// the ordinary source compiler. The client cannot submit one of these frames.
import {BIBLE,regionalObject} from './world-bible.js';
import {objective,pledged,relationship} from './campaign.js';

const quantities={a:1,one:1,two:2,three:3,four:4,five:5};
export function remaining(flags){
  return flags.reedsSearched?0:BIBLE.rules.reedCrowns-(flags.crownsTaken??0);
}
export function crowns(n){
  return ['no crowns','one old crown','two old crowns','three old crowns'][n];
}
export function takeFromBowl(state,n){
  const f=state.flags;
  if(!Number.isInteger(n)||n<=0||n>remaining(f)||state.gold+n>9999)return false;
  f.reedsInspected=true;
  f.crownsTaken=BIBLE.rules.reedCrowns-remaining(f)+n;
  f.reedsSearched=f.crownsTaken===BIBLE.rules.reedCrowns;
  state.gold+=n;
  return true;
}

const actors={mara:'camp.mara','the hunter':'camp.mara',gorren:'bridge.ogre','the ogre':'bridge.ogre'};
function named(entities,description,predicate){
  const noun=description.replace(/^(?:my|the|a|an)\s+/,'');
  const candidates=entities.filter(e=>e.visible&&predicate(e)&&e.aliases?.includes(noun));
  return candidates.length===1?candidates[0].id:null;
}
export function regionFrame(text,entities){
  const cmd=text.toLowerCase().trim().replace(/[.!]$/,'').replace(/\s+/g,' ')
    .replace(/^(?:please )?(?:i |we )?(?:want to |try to |would like to )?/,'');
  const turn=/^(?:turn|rotate|crank|spin|wind) (?:the )?(?:bronze )?(?:wheel|winch|handle)(?: (?:to the )?(clockwise|counterclockwise|counter-clockwise|anticlockwise|left|right))?$/.exec(cmd);
  if(turn)return {capability:'turn',target:'sluice.wheel',direction:turn[1]??null};
  if(/^(?:(?:take|collect|pocket|pick up) (?:no|zero|none of the) (?:coins|crowns)|leave (?:all )?(?:the )?(?:coins|crowns)(?: there| alone| in (?:the )?bowl| untouched| in place)?)$/.test(cmd))
    return {capability:'leave',target:'valley.coins'};
  if(/^(?:search|rummage through|sift through|part) (?:the )?(?:reeds|stalks|rushes)(?:,? (?:but |and )?leave (?:the )?(?:coins|crowns|money|everything)(?: alone| in place| there| untouched)?| without (?:taking|collecting|pocketing|removing) (?:any |the )?(?:anything|coins|crowns|money|it|them))$/.test(cmd))
    return {capability:'search',target:'valley.reeds',collect:false};
  const search=/^(?:search|look through|sift through|part) (?:the )?(?:reeds|reed ?bed|stalks|rushes)(?:,? (?:but |and )?)(.+)$/.exec(cmd.replace(/’/g,"'"));
  if(search&&/^(?:(?:do not|don't|never) (?:take|collect|pocket|touch|pick up) (?:anything|any coins|the coins|the crowns)|without picking (?:anything up|up anything)|leave (?:everything|the money|the coins) where (?:it is|they are)|for (?:tracks|footprints|(?:the |a )?bowl|clues))$/.test(search[1]))
    return {capability:'search',target:'valley.reeds',collect:false,tracks:/tracks|footprints/.test(search[1])};
  const split=/^(?:take|collect|pocket|pick up) (?:just )?(one|two|three|[1-3]) (?:coins?|crowns?) (?:but|and) leave (one|two|three|[1-3])(?: (?:coins?|crowns?)| behind)?$/.exec(cmd);
  if(split)return {capability:'take',target:'valley.coins',amount:quantities[split[1]]??Number(split[1]),retain:quantities[split[2]]??Number(split[2])};
  const portionText=cmd.replace(/ (?:and leave the rest|without (?:searching|disturbing|touching) the (?:reeds|stalks|bowl))$/,'');
  const fraction=/^(?:take|pick up|collect|pocket) (half|some|a few|a couple|all but one)(?: of)? (?:the )?(?:coins|crowns)$/.exec(portionText);
  if(fraction)return {capability:'take',target:'valley.coins',part:fraction[1]};
  const portion=/^(?:pick up|take|pocket|collect|gather|grab|lift) (?:just |only )?(?:the )?(?:(a|one|two|three|four|five|\d{1,6}|remaining|last|rest|rest of the|all)(?: of the)? )?(?:old )?(?:coins?|crowns?)(?: (?:from|out of) (?:the )?(?:cracked )?(?:clay )?bowl)?$/.exec(portionText);
  if(portion&&(!/ (?:coin|crown)s\b/.test(cmd)||portion[1]||/^(?:pocket|gather) | (?:from|out of) /.test(portionText))){
    if(!portion[1]&&/ (?:coin|crown)s\b/.test(cmd))return {capability:'take',target:'valley.coins',part:'all'};
    const unit=/(?:coin|crown)\b/.test(portionText)&&['remaining','last'].includes(portion[1])?'one':portion[1]??'one';
    return {capability:'take',target:'valley.coins',amount:quantities[unit]??(/^\d+$/.test(unit)?Number(unit):null)};
  }
  const show=/^(?:show|present|display|hold up) (?:(mara|the hunter|gorren|the ogre) )?((?:the |my )?[a-z -]{1,36}?)(?: to (mara|the hunter|gorren|the ogre))?$/.exec(cmd);
  if(show&&!(show[1]&&show[3])){
    const item=named(entities,show[2],e=>e.owner==='self');
    const recipient=actors[show[1]||show[3]]||entities.find(e=>e.visible&&e.kind==='actor')?.id;
    if(item&&recipient)return {capability:'show',target:recipient,item};
  }
  if(/^(?:ask (?:mara|the hunter) for|request|borrow) (?:a |the |some )?(?:hemp |control )?rope(?: from (?:mara|the hunter))?$/.test(cmd))
    return {capability:'request',target:'camp.mara',item:'inventory.hemp_rope'};
  if(/^(?:(?:ask (?:gorren|the ogre) (?:to (?:waive|forgive) (?:the |my )?toll|for (?:free |safe )?passage))|(?:bargain|negotiate) (?:with (?:gorren|the ogre) )?for (?:free |safe )?passage)(?: (?:in return |in exchange )?for (?:the |my )?(?:repair|help))?$/.test(cmd))
    return {capability:'bargain',target:'bridge.ogre'};
  const retract=/^(?:break|withdraw|renounce|take back) my (?:promise|pledge|word) to (mara|gorren|the hunter|the ogre)$/.exec(cmd);
  if(retract)return {capability:'renounce',target:actors[retract[1]]};
  const probe=/^(?:carefully |gently |cautiously )?(?:probe|test|sound|feel|check) (?:the )?(?:depth of (?:the )?)?([a-z ]{1,25}?) (?:with|using) ((?:the |my |a )?[a-z -]{1,28})$/.exec(cmd);
  const use=/^use ((?:the |my |a )?[a-z -]{1,28}) to (?:probe|test|sound|feel|check) (?:the )?(?:depth of (?:the )?)?([a-z ]{1,25})$/.exec(cmd);
  if(probe||use){
    const target=named(entities,probe?.[1]??use[2],e=>e.kind==='object');
    const tool=probe?.[2]??use[1];
    const item=named(entities,tool,e=>e.owner==='self')||
      (/^(?:the |a |my )?(?:sturdy |ash )?(?:branch|stick)$/.test(tool)?'inventory.sturdy_branch':null);
    if(target&&item)return {capability:'probe',target,item};
  }
  return null;
}
const soundings=BIBLE.soundings;
function permit(s,reason){
  if(s.flags.ogre!=='guarding')return 'Gorren nods toward the open span. “YOU CAN ALREADY PASS.”';
  s.flags.ogre='waived';s.flags.gorrenFavor=reason;s.flags.ogrePosition='clear';s.flags.ogreDistracted=false;
  return (reason==='repair'?'Gorren runs a thumb over the new peg. “YOU WATCHED MY BACK. I WATCH YOUR ROAD.”':
    'Gorren turns the map sideways and traces the charcoal stroke with a great blunt nail. “MARA’S HAND. I KNOW IT.”')+
    ' He stands aside and waives the toll. Your crowns stay in your purse. The way to the keep is open.';
}
function showItem(s,frame){
  const {target,item}=frame;
  if(!regionalObject(s,item)?.affordances.includes('show'))return null;
  const mara=target==='camp.mara',f=s.flags;
  if(item==='inventory.charcoal_star_map'){
    if(mara)return f.maraVouched?'Mara taps the mark at the bridge. “Show Gorren this side.”':meetMara(s);
    if(f.maraVouched)return permit(s,'signal');
    return 'Gorren leans close. “HER MAP, YES. WHERE’S HER MARK?” He hands it back. The drawing alone buys no passage.';
  }
  if(item==='inventory.clay_bowl'){
    if(mara){
      if(f.maraSawBowl)return f.sawUndertow?'“So you found where the water goes.” Mara smiles. “Better than paying the toll, eh?”':
        '“Try the reeds first,” Mara says. “Then the water under the altar. Feel which way the stick pulls.”';
      f.maraSawBowl=true;
      return 'Mara holds a finger over the rim without touching it. “My mother used to draw that little man. He’s sounding the water. A straight branch from the Thornwood will do.”';
    }
    if(f.gorrenSawBowl)return '“STILL YOURS,” Gorren says, waving the bowl away.';
    f.gorrenSawBowl=true;
    return remaining(f)?'Gorren bends low enough to see inside. “THOSE ARE OLD.” He counts them twice with a fingertip in the air. “YOU KEEP THE DISH.”':
      'Gorren peers inside. “EMPTY.” He holds his hands apart. “MY SOUP BOWL IS THIS BIG.”';
  }
  if(item==='inventory.silver_moon_charm'){
    if(mara){
      f.maraSawCharm=true;
      return 'Mara holds her hands near the silver, careful to leave it in yours. “See that curve? I’ve drawn it on a hundred charts. It belongs under the keep.”';
    }
    return '“COLD MOON.” Gorren rubs his palms. “KEEP IT.” His eyes follow the silver back into your pack.';
  }
  if(item==='inventory.dark_moon_shard'){
    s.flags[mara?'maraSawShard':'gorrenSawShard']=true;
    return mara?'“The sky’s missing a piece.” Mara folds her charts away from the glimmer. “And you brought it to my fire.”':
      'Gorren shields his eyes. “PUT THAT NIGHT AWAY.” You keep the shard.';
  }
  return (mara?'Mara glances at your ':'Gorren sizes up your ')+BIBLE.equipment[item].name.toLowerCase()+
    (mara?'. “I have my own gear. What are you after?”':'. “THAT’S YOURS.”')+' Nothing changes hands.';
}
export function meetMara(s){
  const f=s.flags;
  if(f.maraSawShard)return 'Mara keeps a wary eye on your pack. “I can still see that splinter when I close my eyes.”';
  if(f.maraVouched)return 'Mara feeds a twig to the coals. “I still see that flash when I close my eyes. The mark on your map will get you past Gorren.”';
  if(pledged(s,'signal','broken'))return '“I stopped watching when you took back your word.” Mara closes the charcoal box. “You’ll have to make your own bargain at the crossing.”';
  if(pledged(s,'signal','fulfilled')&&f.towerSignal){
    f.maraVouched=true;
    return '“I saw it. First your lantern, then the keep, like an eye opening.” Mara draws a hooked stroke across the bridge on your map. “Show this to Gorren. He’ll know who sent you.”';
  }
  if(pledged(s,'signal'))return 'Mara looks up through the branches. “A promise won’t shine through those pines. I’m still watching Starwatch.”';
  if(f.towerSignal)return '“I saw the tower flare and the keep answer.” Mara turns her palms toward the fire. “I wonder who was watching.”';
  return 'Mara points to the tower on your map. “The keep used to answer a light at Starwatch. Promise me you’ll light the lantern. I’ll keep watch here.”';
}
export function resolveRegionRequest(s,raw,entities){
  if(s.scene==='bridge'&&s.flags.ogre!=='guarding'&&/^(?:i )?pay (?:gorren|the ogre|the toll)(?: (?:three|3) (?:crowns|coins))?[.!]?$/i.test(raw)){
    const outcome=s.flags.ogre==='paid'?'Gorren closes his fist. “ONCE IS ENOUGH.” You already paid the toll.':'The crossing is open. No toll is due, and your crowns stay in your purse.';
    return {outcome,step:{capability:'pay',target:'bridge.ogre',source:raw,succeeded:false,outcome}};
  }
  const frame=regionFrame(raw,entities);
  if(!frame)return null;
  const {capability,target,item}=frame;
  const result=(outcome,succeeded=true,extra={})=>({step:{...frame,source:raw,outcome,succeeded},outcome,...extra});
  const fail=message=>result(message,false);
  if(capability==='turn'){
    if(!regionalObject(s,target)?.affordances.includes('turn'))return fail('There is no wheel within reach here.');
    if(s.flags.sluiceOpen)return fail('The bronze wheel sits fast against its stop. The grate stays raised.');
    if(!frame.direction&&!s.flags.sluiceStudied&&!s.flags.sluiceJammed)
      return fail('The wheel has play in both directions. Which way do you turn it? A spiral is carved into the stone beside it.');
    if(frame.direction&&!['clockwise','right'].includes(frame.direction)){
      const stuck=s.flags.sluiceJammed;s.flags.sluiceJammed=true;
      return fail(stuck?'The wheel will go no farther left. The grate is still down.':'The wheel turns left half a notch and catches. The grate shudders but stays down. You can feel slack to the right.');
    }
    s.flags.sluiceOpen=true;s.flags.sluiceJammed=false;
    return result('You turn the wheel clockwise. One by one the bars rise dripping from the channel. A narrow stair winds up behind the throne of the Ashen Keep. You can climb it without setting foot on the bridge.');
  }
  if(capability==='leave')return result('You leave everything where it is. No coins change hands.');
  if(capability==='search'){
    if(s.scene!=='valley')return fail('There are no reeds in reach here.');
    if(s.flags.bowlTaken)return result('You part the reeds. Water wells up through the hollow where the bowl sat.');
    s.flags.reedsSearchPerformed=true;s.flags.reedsInspected=true;s.flags.focusId=target;
    return result((frame.tracks?'The water has washed the mud smooth. No tracks stand out. ':'')+'You part the reeds. '+(remaining(s.flags)?'A cracked clay bowl holds '+crowns(remaining(s.flags))+'. You leave the money where it lies.':'The cracked clay bowl is empty.'));
  }
  if(capability==='take'){
    if(s.scene!=='valley'&&!s.flags.bowlTaken)return null;
    const pile=regionalObject(s,target);
    if(!pile)return fail(s.flags.reedsSearched?'The cracked bowl is empty.':'There are no coins in sight among the reeds.');
    if(frame.retain!==undefined&&frame.retain+frame.amount!==pile.quantity)return fail('Those numbers do not add up. The bowl holds '+crowns(pile.quantity)+'. You leave it untouched.');
    if(['some','a few'].includes(frame.part))return fail('The bowl holds '+crowns(pile.quantity)+'. How many do you want to take?');
    const n=frame.part==='half'?pile.quantity/2:frame.part==='all but one'?pile.quantity-1:frame.part==='a couple'?2:frame.amount??pile.quantity;
    if(!Number.isInteger(n))return fail('You can’t divide '+crowns(pile.quantity)+' evenly. How many will you take?');
    if(!n)return fail('You leave the bowl as it is.');
    frame.amount=n;
    if(n>pile.quantity)return fail('Only '+crowns(pile.quantity)+(pile.quantity===1?' remains':' remain')+' in the bowl. You leave the coins where they are.');
    if(!takeFromBowl(s,n))return fail('You cannot carry that amount. The coins stay in the bowl.');
    return result('You pocket '+crowns(n)+'. '+(remaining(s.flags)?'The cracked bowl still holds '+crowns(remaining(s.flags))+'.':'The cracked bowl is empty now.'));
  }
  if(capability==='probe'){
    const obstacle=regionalObject(s,target),tool=regionalObject(s,item);
    if(!tool)return fail('You have no such branch in your pack. Fallen wood lies along the forest trail.');
    if(!obstacle?.affordances.includes('probe')||!soundings[target])return fail('There is no open water to sound there. You draw back without disturbing it.');
    if(tool.material!=='ash'||tool.condition!=='straight')return fail('You need a straight length of wood to test the depth without stepping in. Your gear stays dry.');
    const [flag,finding]=soundings[target];
    if(s.flags[flag])return result('The same pull meets your branch. You learn nothing further from this spot.');
    s.flags[flag]=true;s.flags.focusId=target;
    const connection=s.flags.probeChapel&&(s.flags.probeValley||s.flags.probeReeds)&&!s.flags.sawUndertow;
    if(connection)s.flags.sawUndertow=true;
    return result(finding+(connection?' The two currents line up. Water from the valley runs beneath the chapel floor. Along its edge, worn steps lead down into a passage called the Bellrace.':''));
  }
  const listener=BIBLE.actors[target];
  if(!listener||!entities.some(e=>e.visible&&e.kind==='actor'&&e.id===target))return fail((listener?.name||'That listener')+' is not here to hear you.');
  const f=s.flags;
  if(capability==='renounce'){
    const goal=target==='camp.mara'?'signal':'toll';
    const outstanding=s.memory.commitments.filter(n=>n.audience.includes(target.split('.')[1])&&n.status==='open');
    if(!outstanding.length)return fail('There is no outstanding promise to withdraw here.');
    if(outstanding.length!==1||objective(outstanding[0])!==goal)return fail('Which undertaking do you mean? Your word still stands.');
    return result(goal==='signal'?'Mara shuts the charcoal box. “Then I’ll let the fire die. Ask Gorren for passage yourself.”':'“WORDS ARE LIGHT.” Gorren holds out his hand. “COINS HAVE WEIGHT.” The toll still stands.',true,{renounce:goal});
  }
  if(capability==='show'){
    const reply=showItem(s,frame);
    return reply?result(reply):null;
  }
  if(capability==='request'){
    if(f.ropeGiven||s.inventory.includes('Hemp rope'))return fail('Mara spreads her hands. “There was only one coil.”');
    if(relationship(s,'mara')==='distrustful')return fail('Mara ties the coil to her pack. “I trusted you with the signal once. This line stays here.”');
    if(!f.hunterMap)return fail('Mara draws the coil close. “I barely know you. Talk to me before you ask for my last line.”');
    f.ropeGiven=true;s.inventory.push('Hemp rope');
    return result('Mara frees a coil of hemp from her pack. “Keep it. Old brakes stick, and I’d rather you came back with both hands.” You stow the hemp rope.');
  }
  if(capability==='bargain'){
    if(f.ogre!=='guarding')return result('“NO MORE TOLL.” Gorren nods toward the keep.');
    if(f.ogreWarned&&f.bridgePeg==='repaired')return result(permit(s,'repair'));
    if(f.gorrenSawShard)return fail('“NO BARGAIN WITH THAT DARK IN YOUR PACK.” Gorren holds his ground.');
    return fail(f.ogreWarned?'“YOU WARNED ME. MEND THE BRAKE TOO, AND WE’RE EVEN.” The toll stands for now.':
      'Gorren drums three fingers on the parapet. “COIN. STORY. OR MARA’S MARK.” His gaze travels up to the old hoist.');
  }
  return null;
}
