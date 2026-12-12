// Water investigations bind a place, a physical method, and the extent of
// contact separately. A mention of an item never establishes possession.
// Whole unmatched instructions stay available to the ordinary interpreter.
import {BIBLE, regionalObject} from './world-bible.js';

const article=/^(?:my|our|the|a|an|this|that|some) (?:own )?/;
function implement(words){
  const noun=words.replace(/^(?:just |only )?(?:(?:the |one )?(?:very )?(?:tip|end|length|point) of )?/,'')
    .replace(article,'').replace(/(?:'s)? (?:tip|end)$/,'');
  if(/^(?:(?:bare|left|right|outstretched) ){0,2}(?:hand|hands|fingers?|fingertips?|palm)$/.test(noun))return 'hand';
  if(/^(?:same )?(?:(?:long|sturdy|straight|fallen|ash|wooden) ){0,3}(?:branch|stick|pole|wood)(?: from the (?:forest|thornwood))?$/.test(noun))
    return 'inventory.sturdy_branch';
  if(/^(?:hemp |braided |control )?(?:line|rope)(?: from mara)?$/.test(noun))return 'inventory.hemp_rope';
  return null;
}

function site(words,entities){
  const name=words.replace(/^(?:in|under|by|beneath|beside|near|at|among|between) /,'water $&')
    .replace(article,'').replace(/ here$/,'');
  const candidates=entities.filter(e=>e.visible&&e.kind==='object'&&Object.hasOwn(BIBLE.soundings,e.id));
  // A locality restriction is part of the target. Never fall back to some
  // other body of water merely because the specified one isn't present.
  const reeds=/^(?:(?:water|current) (?:between|in|among|by|under|beside|near|around|through|at) (?:the )?)?(?:reeds|rushes|stalks|reed ?bed|stems)$/;
  const local=candidates.filter(e=>{
    if(reeds.test(name))return e.id==='valley.reeds';
    if(e.id==='valley.reeds')return false;
    if(/^(?:depths?|bottom|water|pool|current|flow|flow of (?:the )?water)$/.test(name))return true;
    if(e.id==='vault.pool')return /^(?:water in (?:the )?)?(?:(?:black|dark|vault|moonlit) )?pool$/.test(name);
    if(e.id==='valley.water')return /^(?:stream|shallows|pond|shallow water|valley water|water in the valley|water beside the chapel)$/.test(name);
    if(e.id==='chapel.water')return /^(?:flooded steps|chapel water|(?:flood ?waters?|water|current)(?: (?:near|beside|by|in|under|beneath|around|between|at) (?:the )?(?:pews?|(?:collapsed |chapel |stone )?altar(?: stone)?|chapel|(?:flooded )?steps))?)$/.test(name);
    return false;
  });
  if(local.length===1)return local[0].id;
  if(/^(?:river|water|water below|ravine)$/.test(name)&&entities.some(e=>e.visible&&e.id==='bridge.ravine'))return 'bridge.ravine';
  return null;
}

const manner=/^(?:(?:gently|carefully|cautiously|slowly|quietly|lightly|just|only) ){1,2}/;
const direction=/(?:which way|what direction|in which direction|where)/;
const driftSubject=/(?:the )?(?:water|current|(?:threads? of |surface )?foam|ripples?)/;
const movement=/(?:flow|drift|run|move|go|pull|travel|float|lead|head)/;
const drifting=/(?:flowing|drifting|running|moving|going|pulling|travelling|floating|leading|heading)/;
const directDrift=new RegExp('^'+direction.source+' (?:(?:does|do) '+driftSubject.source+' '+movement.source+'|(?:is|are) '+driftSubject.source+' '+drifting.source+')(?: here)?$');
const indirectDrift=new RegExp('^'+direction.source+' (?:it|'+driftSubject.source+') (?:'+movement.source+'(?:s|es)?|(?:is|are) '+drifting.source+')(?: here)?$');

// Match sight and hearing separately from physical probes. Return the key of
// an existing local observation so a question never causes a sounding.
export function waterSense(raw,scene){
  const head=raw.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!?]$/,'')
    .replace(/^(?:please )?(?:i |we )?/,'').replace(manner,'');
  if(scene==='valley'){
    if(directDrift.test(head))return {key:'current',question:true};
    const watch=/^(?:watch|observe|study|trace|follow with my eyes|look at|look to see|see|check) (.+)$/.exec(head);
    if(watch&&(indirectDrift.test(watch[1])||/^(?:the )?(?:(?:threads? of |surface )?foam|water|ripples?)(?: (?:on|across) the (?:water|surface|shallows))?$/.test(watch[1])))
      return {key:'current'};
  }
  if(scene==='chapel'){
    const ear=/^(?:put|press|place|hold|lay) my ear (?:close to|near|to|on|against) (?:the )?(?:collapsed |ruined |fallen |stone )?altar(?: stone)?(?: (?:and|to) (?:listen(?: closely| carefully)?|hear (?:what's (?:going on|happening) )?(?:underneath|beneath it)))?$/;
    const listen=/^(?:listen(?: closely| carefully| hard)?(?: (?:for|to) (?:the )?(?:sound of )?(?:running |moving |flowing )?water)?|what (?:do|can) i hear) (?:at|near|by|beside|under|beneath|against|to) (?:the )?(?:collapsed |ruined |fallen |stone )?altar(?: stone)?$/;
    if(ear.test(head)||listen.test(head))return {key:'echo',question:head.startsWith('what ')};
  }
  return null;
}

const bottomSite=/^(?:the )?(?:bottom|bed)(?: of (.+)| ((?:by|near|in|under|beneath|beside|at|between|among) .+))?$/;
const waterFace=/^(?:the )?(?:surface|(?:surface|(?:very )?top) of (.+))$/;
function observation(text){
  const check=/^(probe|sound|gauge|measure|test|check|feel|explore|plumb|touch|skim|brush|reach|find|see|determine|find out)(?: (?:down )?for)? (.+)$/.exec(text);
  if(!check)return null;
  const [,verb,subject]=check;
  if(indirectDrift.test(subject)||/^(?:a |any |the )?(?:flow|pull|current|movement)$/.test(subject)&&verb==='feel')
    return {place:'water',shallow:true,depth:false};
  const face=waterFace.exec(subject);
  const shallow=!!face||/^(?:touch|skim|brush)$/.test(verb);
  const bottom=bottomSite.exec(subject.replace(/^(?:for )?(?:the )?(?:river|stream|lake) ?bed$/,'the bottom'));
  const depth=/^(?:how deep (.+?) (?:is|goes)|(?:the )?depths? (?:of|in) (.+))$/.exec(subject);
  if(/^(?:see|find out|determine)$/.test(verb)&&!depth&&!bottom)return null;
  let place=depth?.[1]||depth?.[2]||subject;
  if(face)place=face[1]||'water';
  if(bottom)place=bottom[1]||bottom[2]||'water';
  return {place,shallow,depth:!!bottom||!!depth||!shallow&&(/^(?:probe|sound|plumb|measure)$/.test(verb)||/^(?:the )?depths?$/.test(subject))};
}

function inquiry(request){
  const descent=/^(?:how deep (?:it|the water) (?:is|goes)|(?:the )?depth|(?:the )?bottom|(?:whether|if) (?:(?:it|the tip) (?:touches|reaches|hits)|(?:i|we) can (?:feel|touch|reach|find|hit)) (?:the )?bottom)$/;
  const drift=/^(?:(?:a |any |the )?(?:flow|pull|current|movement)|(?:the )?direction of the (?:water|current|flow))$/;
  if(descent.test(request))return 'depth';
  if(drift.test(request)||indirectDrift.test(request))return 'flow';
  return null;
}

// A stance can restrict the site, but cannot relocate the traveler.
function position(text,entities){
  const pose=/^(?:(?:kneel(?:ing)?|crouch(?:ing)?|squat(?:ting)?|bend(?:ing)?)(?: down)? |stand(?:ing)? |stay(?:ing)? )?(?:from|at|by|beside|near|on) (?:the )?(.+?)(?:, (?:and )?| and | (?=i |we ))(.+)$/;
  const prefix=pose.exec(text);
  const suffix=/^(.+?) from (?:the )?(.+)$/.exec(text);
  if(!prefix&&(!suffix||/^(?:forest|thornwood|mara)$/.test(suffix[2])))return {text:text.replace(/^(?:kneel|crouch|bend)(?: down)? and /,'')};
  const where=prefix?prefix[1]:suffix[2];
  const rest=(prefix?prefix[2]:suffix[1]).replace(/^(?:i |we )?/,'').replace(manner,'');
  if(/^(?:bank|shore|edge|water's edge|waterline|dry land|safety of the bank)$/.test(where))return {text:rest};
  if(where==='ledge')return entities.some(e=>e.visible&&e.id==='vault.pool')?{text:rest}:null;
  const location=where.replace(/^edge of (?:the )?/,'');
  const target=site(/(?:altar|pews?|steps)/.test(location)?'by '+location:location,entities);
  return target?{text:rest,target}:null;
}

// The reach may precede or follow the location. A reason for the action
// (e.g. feeling the current) does not override the physical reach specified.
const fullReach=/ (?:until (?:i|we|it|the tip|the stick|the branch) (?:feel|touch|reach|hit|find)s? (?:the )?bottom|(?:down )?to (?:the )?bottom|(?:down )?as (?:deep|far) as (?:(?:i|we) can|it(?:'ll| will) go|it goes)|(?:deep|all the way) down|deep)$/;
const lightContact=/,? (?:no deeper|nothing deeper|(?:barely|hardly|scarcely|just|lightly) (?:breaking|touching|skimming|grazing|disturbing) (?:the )?(?:water|surface))$/;
function contact(text){
  const lower=/^(dip|lower|dangle|put|place|plant|poke|stick|push|slide|sink|press|trail|run|drag|skim|reach|extend|hold) (.+)$/.exec(text);
  if(!lower)return null;
  let body=lower[2].replace(lightContact,''),extent,subject;
  const limited=body!==lower[2];
  const purpose=/,? (?:(?:to|and) (?:try to )?(?:see|find out|feel|check|measure|gauge|test|determine|reach|touch|find)|feeling|checking|testing|looking)(?: for)? (.+)$/.exec(body);
  if(purpose){
    subject=/^how deep (the (?:stream|(?:black )?pool)) (?:is|goes)$/.exec(purpose[1])?.[1];
    extent=subject?'depth':inquiry(purpose[1]);
    if(!extent)return null;
    body=body.slice(0,purpose.index);
  }
  const end=fullReach.exec(body);
  if(end)body=body.slice(0,end.index);
  const placement=/^(.+?) (into|in|through|between|among|under|beneath|across|along|on|over|against|to|toward) (.+)$/.exec(body);
  if(!placement&&!extent){
    // Pushing a pole deep could mean planting it in the bank.
    if(!end||!end[0].includes('bottom')&&!/^(?:lower|dip|sink|dangle)$/.test(lower[1]))return null;
  }
  const noun=placement?placement[1]:body;
  const tool=implement(noun.replace(fullReach,'').replace(/ down$/,''));
  if(!tool)return null;
  const place=placement?placement[3]:'water';
  const face=waterFace.exec(place);
  const shallow=limited||!!face||/^(?:skim|trail|drag)$/.test(lower[1])||
    /^(?:over|on|across|along)$/.test(placement?.[2])||/^(?:just|only) /.test(body);
  const bottom=bottomSite.exec(place);
  const depth=extent==='depth'||!!bottom||!!end||fullReach.test(noun);
  if(shallow&&depth)return null;
  let location=place;
  if(face)location=face[1]||'water';
  else if(bottom)location=bottom[1]||bottom[2]||'water';
  else if(/^(?:under|beneath)$/.test(placement?.[2]))location=placement[2]+' '+place;
  return {tool,place:location,subject,depth,shallow:!depth};
}

export function currentFrame(raw,entities){
  let text=raw.toLowerCase().trim().replace(/’/g,"'").replace(/^(?:this time|now|again),? /,'').replace(/\s+/g,' ').replace(/[.!]$/,'')
    .replace(/^(?:please )?(?:i |we )?(?:want to |try to |would like to )?/,'').replace(manner,'');
  if(/^(?:compare|recall|review) (?:my |the |both )?(?:two )?(?:soundings|currents|water readings|depth readings)$/.test(text))
    return {capability:'probe',target:'self',method:'compare'};
  const pair=/^compare (?:the )?(?:current|water|flow|depth) here (?:with|to) (?:the )?(?:one|current|water|flow|depth|that) (?:in|at) (?:the )?(valley|chapel)$/.exec(text);
  if(pair&&entities.some(e=>e.visible&&e.id===(pair[1]==='valley'?'chapel.water':'valley.water')))
    return {capability:'probe',target:'self',method:'compare',scope:'valley-chapel'};
  text=text.replace(/(?:,? without (?:getting in|wading in|stepping in|entering the water|leaving the (?:bank|ledge)))$/,'');
  const stance=position(text,entities);
  if(!stance)return null;
  text=stance.text.replace(/^(?:lower|push|press|sink|dip) (.+?) (?:all the way |right )?down (beside|by|beneath|under|among|between) (.+?)(?: to (?:feel|check|test) (?:for )?(?:a |the )?(?:current|flow))?$/,'lower $1 to the bottom $2 $3')
    .replace(/^(probe|sound|plumb) (?:deep|right) (?:under|beneath|below) /,'$1 the water under ')
    .replace(/^(skim|brush|touch) (?:the )?(?:foam|ripples) (with|using) /,'$1 the surface $2 ')
    .replace(/^(push|lower|dip|press) (.+?) (?:right |all the way )?down to /,'$1 $2 to ')
    .replace(/(branch|stick|pole) (?:i|we) (?:brought|picked up|collected)$/,'$1');
  const use=/^use (.+?) to (.+)$/.exec(text);
  const front=/^(?:using|with) (.+?),? (?:i |we )?((?:probe|sound|gauge|measure|test|check|feel|explore|plumb|touch|skim|brush|reach|find) .+)$/.exec(text);
  const trailing=/^(.+?) (?:with|using) (.+)$/.exec(text);
  let test,tool;
  if(use||front||trailing){
    const [,noun,purpose]=use||front||[null,trailing[2],trailing[1]];
    tool=implement(noun);
    test=observation(purpose.replace(manner,''));
  }else{
    test=contact(text);
    if(test)tool=test.tool;
    else if(/^(?:probe|sound|plumb) (?:the )?(?:bottom|depths?|depth of .+)$/.test(text)){
      test=observation(text);
      tool='inventory.sturdy_branch';
    }else if(/^(?:touch|feel|reach|skim|brush) /.test(text)){
      test=observation(text);
      tool='hand';
    }
  }
  if(!test||!tool)return null;
  const target=stance.target&&/^(?:the )?(?:water|current|flow|bottom|depths?)$/.test(test.place)?stance.target:site(test.place,entities);
  if(!target||stance.target&&target!==stance.target||test.subject&&site(test.subject,entities)!==target)return null;
  const shallow=test.shallow&&!test.depth;
  return {capability:'probe',target,...(tool==='hand'?{}:{item:tool}),
    method:tool==='hand'?'hand':shallow?'dip':'sound',depth:test.depth};
}

const surface={
  'valley.water':'The cold stream draws toward the chapel steps.',
  'valley.reeds':'Cold water curls between the stems in the direction of the chapel.',
  'chapel.water':'Small waves lap back and forth across the flooded steps.',
  'vault.pool':'A ripple spreads in widening circles over the pool.'
};
function compare(flags,scope){
  const known=[];
  if(flags.probeValley)known.push('In the valley you struck gravel just a handspan down.');
  if(flags.probeReeds)known.push('Among the reeds you felt water pulling hard toward the chapel.');
  if(flags.probeChapel)known.push('Beside the pews, two feet of water ran toward the altar stone.');
  if(!scope&&flags.probeVault)known.push('Your branch never reached the bottom of the vault pool.');
  if(flags.sawUndertow)known.push('The valley and chapel currents meet in the Bellrace.');
  else if(known.length===1)known.push('You have only one sounding to go on.');
  return known.join(' ')||'You haven’t taken a sounding yet. A straight stick would let you feel for the bottom from the bank.';
}

export function resolveCurrent(s,raw,frame){
  const result=(outcome,succeeded=true)=>({outcome,step:{...frame,source:raw,outcome,succeeded}});
  if(frame.method==='compare')return result(compare(s.flags,frame.scope));
  const {target,item,method,depth}=frame;
  if(target==='bridge.ravine'&&s.scene==='bridge')
    return result('The river is far below the bridge. You can hear it crashing against the rock, but you can’t reach it from the deck.',false);
  const water=regionalObject(s,target);
  if(!water?.affordances.includes('probe')||!Object.hasOwn(BIBLE.soundings,target))
    return result('You cannot reach that patch of water from here.',false);
  const tool=item&&regionalObject(s,item);
  if(item&&!tool)return result(item==='inventory.hemp_rope'
    ?'There’s no rope in your pack. You could test the edge by hand.'
    :s.flags.branchFound?'You no longer have the branch. You could still test the edge by hand.':
      'You’ll need a straight stick long enough to reach down from the bank. Fallen wood lies along the forest trail.',false);
  const rigid=tool?.material==='ash'&&tool.condition==='straight';
  const line=tool?.material==='hemp'&&tool.condition==='coiled';
  if(!rigid&&!line&&method!=='hand')return result('A straight length of wood would let you feel for the bottom.',false);
  s.flags.focusId=target;
  if(!rigid||method==='dip'){
    const start=line?'You let out a little rope. The loose end drifts along the surface.':
      rigid?'You skim the surface with the tip of your branch.':'You dip your fingers in at the edge.';
    const limit=!depth?'':line?' With no weight on the line, you can’t feel the bottom.':
      ' You can only feel the surface from here. A longer reach would let you test the depth.';
    return result(start+' '+surface[target]+limit,!depth);
  }
  const [flag,finding]=BIBLE.soundings[target];
  if(s.flags[flag])return result('You check with the branch again. '+finding);
  s.flags[flag]=true;
  const connected=s.flags.probeChapel&&(s.flags.probeValley||s.flags.probeReeds)&&!s.flags.sawUndertow;
  if(connected)s.flags.sawUndertow=true;
  return result(finding+(connected?' The two currents line up. Water from the valley runs beneath the chapel floor. Along its edge, worn steps lead down into a passage called the Bellrace.':''));
}
