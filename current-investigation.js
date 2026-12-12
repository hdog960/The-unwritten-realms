// Water investigations bind a place, a physical method, and the extent of
// contact separately. A mention of an item never establishes possession.
// Whole unmatched instructions stay available to the ordinary interpreter.
import {BIBLE, regionalObject} from './world-bible.js';

const article=/^(?:my|our|the|a|an|this|that|some) (?:own )?/;
function implement(words){
  const noun=words.replace(/^(?:(?:the |one )?(?:tip|end|length) of )?/,'').replace(article,'');
  if(/^(?:bare )?(?:hand|hands|fingers?|fingertips?|palm)$/.test(noun))return 'hand';
  if(/^(?:(?:long|sturdy|straight|fallen|ash|wooden) ){0,3}(?:branch|stick|pole|wood)(?: from the (?:forest|thornwood))?$/.test(noun))
    return 'inventory.sturdy_branch';
  if(/^(?:hemp |braided |control )?(?:line|rope)(?: from mara)?$/.test(noun))return 'inventory.hemp_rope';
  return null;
}

function site(words,entities){
  const name=words.replace(article,'').replace(/ here$/,'');
  const candidates=entities.filter(e=>e.visible&&e.kind==='object'&&Object.hasOwn(BIBLE.soundings,e.id));
  // A locality restriction is part of the target. Never fall back to some
  // other body of water merely because the specified one isn't present.
  const reeds=/^(?:(?:water|current) (?:between|in|among|by|under|beside) (?:the )?)?(?:reeds|rushes|stalks|reed ?bed|stems)$/;
  const local=candidates.filter(e=>{
    if(reeds.test(name))return e.id==='valley.reeds';
    if(e.id==='valley.reeds')return false;
    if(/^(?:depths?|bottom|water|pool|current|flow|flow of (?:the )?water)$/.test(name))return true;
    if(e.id==='vault.pool')return name==='black pool';
    if(e.id==='valley.water')return /^(?:stream|shallow water|valley water|water in the valley|water beside the chapel)$/.test(name);
    if(e.id==='chapel.water')return /^(?:floodwater|flooded steps|chapel water|water (?:near|beside|by|in|under|at) the (?:pews|altar|chapel|steps))$/.test(name);
    return false;
  });
  if(local.length===1)return local[0].id;
  if(/^(?:river|water|water below|ravine)$/.test(name)&&entities.some(e=>e.visible&&e.id==='bridge.ravine'))return 'bridge.ravine';
  return null;
}

const manner=/^(?:(?:gently|carefully|cautiously|slowly|quietly|just) ){1,2}/;
function observation(text){
  const check=/^(?:probe|sound|gauge|measure|test|check|feel|explore|plumb)(?: for)? (.+)$/.exec(text);
  if(!check)return null;
  const bottom=/^(?:the )?bottom (?:of|by|near|in|under|beside) (.+)$/.exec(check[1]);
  if(bottom)return {place:bottom[1],depth:true};
  const depth=/^(?:how deep (.+?) (?:is|goes)|(?:the )?depth(?:s)? (?:of|in) (.+))$/.exec(check[1]);
  return {place:depth?.[1]||depth?.[2]||check[1],depth:!!depth||/^(?:probe|sound|plumb|measure) |\b(?:bottom|depths?)\b/.test(text)};
}

function inquiry(request){
  // Exact complements express what the traveler hopes to learn. A separate
  // action, conditional, extra tool or conflicting location never fits.
  const descent=/^(?:how deep (?:it|the water|the pool) (?:is|goes)|(?:the )?depth|(?:the )?bottom|(?:whether|if) (?:it|the tip) (?:touches|reaches|hits) (?:the )?bottom)$/;
  const drift=/^(?:(?:a |any |the )?(?:flow|pull|current|movement)|(?:the )?direction of the (?:water|current|flow)|(?:which way|where) (?:it|the water|the current) (?:runs|flows|goes|pulls|is flowing|is moving))$/;
  if(descent.test(request))return 'depth';
  if(drift.test(request))return 'flow';
  return null;
}

export function currentFrame(raw,entities){
  let text=raw.toLowerCase().trim().replace(/\s+/g,' ').replace(/[.!]$/,'')
    .replace(/^(?:please )?(?:i |we )?(?:want to |try to |would like to )?/,'').replace(manner,'');
  if(/^(?:compare|recall|review) (?:my |the |both )?(?:two )?(?:soundings|currents|water readings|depth readings)$/.test(text))
    return {capability:'probe',target:'self',method:'compare'};
  const pair=/^compare (?:the )?(?:current|water|flow|depth) here (?:with|to) (?:the )?(?:one|current|water|flow|depth|that) (?:in|at) (?:the )?(valley|chapel)$/.exec(text);
  if(pair&&entities.some(e=>e.visible&&e.id===(pair[1]==='valley'?'chapel.water':'valley.water')))
    return {capability:'probe',target:'self',method:'compare',scope:'valley-chapel'};
  text=text.replace(/(?:,? without (?:getting in|wading in|stepping in|entering the water))$/,'');
  let test,tool,extent;
  const use=/^use (.+?) to (.+)$/.exec(text);
  const front=/^(?:using|with) (.+?),? (?:i |we )?((?:probe|sound|gauge|measure|test|check|feel|explore|plumb) .+)$/.exec(text);
  const trailing=/^(.+?) (?:with|using) (.+)$/.exec(text);
  const lower=/^(?:dip|lower|dangle|put|place|poke|stick|push|slide|sink|press|trail) (.+?) (?:into|in|through|between|among) (.+)$/.exec(text);
  if(use||front){
    const [,noun,purpose]=use||front;
    tool=implement(noun);
    test=observation(purpose.replace(manner,'').replace(/^(?:see|find out|determine) how deep /,'check how deep '));
  }else if(trailing){
    tool=implement(trailing[2]);
    test=observation(trailing[1]);
  }else if(lower){
    tool=implement(lower[1]);
    const parts=lower[2].replace(/ until (?:i|we) (?:feel|touch|reach|hit) (?:the )?bottom$/,' to feel the bottom').split(/ (?:to|and) (?:see|find out|feel|check|measure|gauge|test|determine)(?: for)? /);
    if(parts.length>2)return null;
    if(parts.length===2){
      extent=inquiry(parts[1]);
      if(!extent)return null;
    }
    test={place:parts[0],depth:extent==='depth'};
  }else if(/^(?:probe|sound|plumb) (?:the )?(?:bottom|depths?|depth of .+)$/.test(text)){
    // A deliberate sounding can use a suitable carried branch when no
    // competing tool or contrary method was named.
    test=observation(text);
    tool='inventory.sturdy_branch';
  }else if(/^(?:touch|feel) (?:the )?(?:water|current|flow|stream|pool)$/.test(text)){
    tool='hand';
    test={place:text.slice(text.indexOf(' ')+1),depth:false};
  }
  if(!test||!tool)return null;
  const target=site(test.place,entities);
  if(!target)return null;
  // Dipping just the tip doesn't measure depth. A deliberate full probe
  // with a rigid implement can reach the authored sounding.
  const shallow=!!lower&&extent!=='depth';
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
