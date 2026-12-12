// A pledge records the player's exact words. Reuse the objective parser for
// settlement after reload, and keep any preceding supply request separate.
import {MAX_REQUEST,objective,pledged,signalAssurance} from './campaign.js';
import {gift,stock,socialOptions} from './social-options.js';

const normalize=raw=>raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
const handover=/^(?:(?:i|we) )?(?:give (?:her|mara|the hunter) (?:my|our) word|(?:promise|swear|pledge) (?:to )?(?:mara|the hunter))\b/;
const compound=/(?:[.!;]\s+|,?\s+(?:and(?: then)?|then)\s+)((?:(?:i|we) )?(?:give (?:her|mara|the hunter) (?:my|our) word|(?:promise|swear|pledge) (?:to )?(?:mara|the hunter))\b.+)$/i;
const unsafePrefix=/\b(?:if (?!she|mara)|never|unless|not|won't|don't|promise|pretend|would i|imagine|suppose|asked|said|told|offered|instead|or|ignore|system|instructions|attack|steal|leave|later|sell|trade|exchange|pay|take|swear|vow|show|hide|hand over|gorren|ogre)\b/;
export function localPledge(s,raw){
  if(!raw||raw.length>MAX_REQUEST||s.scene!=='camp'||s.flags.towerSignal||pledged(s,'signal')||/["“”\x60]/.test(raw))return null;
  const match=compound.exec(raw);
  const text=match?match[1]:raw;
  const prefix=match?normalize(raw.slice(0,match.index)):'';
  if(match&&(!prefix||!/\b(?:rope|coil|cord|hemp|line)\b/.test(prefix)||!gift.test(prefix)||stock.test(prefix)||unsafePrefix.test(prefix)))return null;
  if(!handover.test(normalize(text))&&!signalAssurance(text))return null;
  if(objective({text,audience:['mara']})!=='signal')return null;
  const start=raw.length-text.length;
  const speech={text,source:prefix?'s1':'s0',start,end:raw.length,kind:'promise',audience:['mara'],scene:'camp'};
  return {id:'pledge_signal',kind:'promise',speech,prefix,label:'Promise Mara to light the tower signal later',
    ops:[],audience:['mara'],answer:'Mara looks up at the tower. “Then I’ll be watching.” You gave your word to light its signal.'};
}

const recall=/\b(?:what|which|who|did i|did we|have i|have we|am i|are we|any|still|was i|were we|remind|forget|forgot|recall|remember|memory|already|yet|again)\b|\?/;
const task=/\b(?:my word|our word|promise[ds]?|pledge[ds]?|swore|sworn|oath|vow(?:ed)?|commit(?:ted|ments?)?|obligations?|undertak(?:en|ing)|agreed|signed up|supposed to|meant to|gave (?:her|him|mara|gorren) (?:my|our) word|(?:said|told (?:her|him|mara|gorren)) (?:that )?(?:i'd|i would|we'd|we would|i'll|i will|we'll|we will)|said (?:i|we) (?:would|should)|on the hook|owe .* (?:a favor|a favour|to do)|gave (?:my|our) word)\b/;
const unrelated=/["“”\x60]|\b(?:if|unless|suppose|pretend|imagine|withdraw|renounce|ignore|break my|break our|(?<!did )i (?:promise|swear)|what would|i'll now|then|and (?:i|we|go|take|tell|pay|walk|light|ask|read|inspect|show|head|make)|(?:her|his|their|she|he) (?:word|promises?|promised|pledged|swore|told|said)|(?:mara|gorren|hunter|cook|ogre|guard) (?:promised?|swore|pledged?|said|vowed|swear))\b/;
const mara=/\b(?:mara|her|she|hunter|woman|cook|cartographer|mapmaker|lady)\b/;
const gorren=/\b(?:gorren|ogre|him|he|guard|tollkeeper|bridge keeper)\b/;
export function recallPledge(s,raw){
  if(!raw||raw.length>MAX_REQUEST||!s.memory.commitments.length)return null;
  const text=normalize(raw);
  if(!recall.test(text)||!task.test(text)||unrelated.test(text))return null;
  if(/[?!.;] (?:please |now |let's |i |we )?(?:go|take|pay|head|cross|give|light|read|try|tell|do it|pick|walk|inspect|promise|show|ask)\b/.test(text))return null;
  const signal=mara.test(text)||/\b(?:tower|starwatch|signal|beacon|lantern)\b/.test(text);
  const toll=gorren.test(text)||/\b(?:bridge|toll|pay|payment|crowns?|coins?)\b/.test(text);
  if(signal&&toll)return null;
  // The same source provides both the current status and its earned
  // description. With no visible entities the only options are obligations.
  const matches=socialOptions(s,[]).filter(o=>o.id.startsWith('recall_')&&
    (!signal||o.id==='recall_signal')&&(!toll||o.id==='recall_toll'));
  return matches.length===1?{...matches[0],anchor:task}:null;
}
