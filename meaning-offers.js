import {speechCandidates} from './meaning-speaker.js';
import {shareCandidates} from './meaning-share.js';
import {inferredGoal} from './meaning-inference.js';
import {travelCandidates} from './meaning-wayfinding.js';
import {channelCandidates} from './meaning-channel.js';
import {purposeCandidates} from './meaning-purpose.js';
// Derive possible requests from the local person's actual offers.
// A polite expression of need can ask for an item. Permission is local
// to this one speaker, one item and any matching availability condition.
import {witnessedContext} from './meaning-scene.js';
import {itemOptions} from './item-options.js';
import {MAX_REQUEST} from './campaign.js';
import {socialOptions} from './social-options.js';
import {getSceneAffordances} from './world-affordances.js';
import {ledgerChoices} from './meaning-ledger.js';
import {witnessedExhibit} from './meaning-display.js';

const subjects=[
  {ids:['request_rope','rope_limit'],name:/^(?:(?:coil|length|piece|bit|roll) of )?(?:(?:hemp|strong|sturdy|climbing|spare|good) )?(?:rope|line|cord|cordage|twine)$/},
  {ids:['request_map','map_status'],name:/^(?:copy of (?:your |the )?)?(?:(?:charcoal|local|spare|star) )?(?:map|drawing|sketch)(?: of (?:the |this )?(?:area|region|valley))?$/}
];
const address=/^(?:hey,? |excuse me,? )?(?:mara|hunter|cook|miss|ma'am|friend)[,!:] /;
const appeal=/^(?:(?:i|we)(?:'d| would) (?:be (?:very |really |most |awfully )?(?:grateful|thankful|obliged) for|(?:really |greatly |much )?appreciate)|(?:i|we) could (?:really )?use|could you (?:please )?(?:spare|lend|give|let (?:me|us) have|pass|hand)(?: (?:me|us))?) (.+)$/;
const spare=/,? if (?:you (?:can|could) spare (?:it|one|any)|you(?:'ve| have) (?:got )?(it|one|any|some|a spare|a spare one)(?: (?:going spare|available|to spare|going|left|handy))?|there(?:'s| is) (?:one|any|a spare)(?: (?:going spare|going|available|to spare))?)$/;
function supply(s,raw){
  if(s.scene!=='camp')return;
  const text=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/[.!?]$/,'');
  const addressed=text.replace(address,'');
  const words=addressed.replace(/,? (?:please|thanks|thank you)$/,'');
  const reported=/^(?:i|we) tell (?:her|mara|the hunter|the cook) (.+?) and ask (?:her )?(?:if|whether) she (?:could|can|will) (?:give|lend|spare|pass|hand) (?:me|us) (?:some|one|it)$/.exec(words);
  const request=words.replace(spare,'');
  // A wish without an audience or stock proviso is not a request.
  if(!reported&&request===words&&text===addressed||raw.trim().endsWith('?')&&!request.startsWith('could you'))return;
  const object=appeal.exec(reported?.[1]??request)?.[1];
  if(!object)return;
  const name=object.replace(/^(?:a|one|some|a spare|a single) /,'');
  const subject=subjects.find(row=>row.name.test(name));
  if(!subject)return;
  const local=socialOptions(s,getSceneAffordances(s).entities,'');
  return local.filter(o=>subject.ids.includes(o.id));
}

// A location within a reference to an earlier method is not a destination.
// The method, implement and both sites must agree with the event ledger.
const repeat=/^(?:let's |i |we |i'll |we'll )?(?:try|repeat|use|do) (?:what worked|what (?:i|we) did|the same (?:thing|trick|test)) (?:back )?(?:in|at|by) (?:the )?(valley|chapel)[.;!] (.+)$/;
const depth=/^(?:i |we |i'll |we'll )?(?:push|sink|lower|dip|press|plunge) (?:the |my |our |this |that )?(?:same |sturdy |ash )?(?:branch|stick|rod|staff|pole) (?:down )?(?:(?:here|(?:by|at|beside|near|under|in|into) (?:the )?(altar|reeds|rushes|water|shallows|stream)) )?(?:down )?(?:(?:until|till) (?:the tip|the end|it|i|we) (?:finds?|hits?|touch(?:es)?|reaches?|feels?)|(?:all the way )?to) (?:the )?(?:bottom|bed|floor|streambed)[.!]?$/;
function repeatedTest(s,raw){
  if(!['chapel','valley'].includes(s.scene))return;
  const first=repeat.exec(raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim());
  const test=first&&depth.exec(first[2]);
  if(!test)return;
  const options=itemOptions(s,getSceneAffordances(s).entities,'').filter(o=>o.kind==='probe'&&o.ops[0]==='probe '+s.scene+'.water');
  const last=witnessedContext(s,options)?.lastTest;
  if(last?.target!==first[1]+'.water'||last.method!=='sound'||last.with!=='Sturdy branch'||
     test[1]==='altar'&&s.scene!=='chapel'||['reeds','rushes'].includes(test[1])&&s.scene!=='valley')return [];
  return options;
}

// Each family is mutually exclusive. Do not merge recollection with an
// inventory operation or let the model substitute another person's gift.
// No high-confidence guess can create equipment or open a route.
export function scopedOffers(s,raw){
  if(!s?.flags||s.flags.ending||typeof raw!=='string'||!raw||raw.length>MAX_REQUEST)return;
  const exhibit=witnessedExhibit(s,raw);
  const candidates=exhibit?[exhibit]:ledgerChoices(s,raw)??supply(s,raw)??repeatedTest(s,raw)??
    purposeCandidates(s,raw)??channelCandidates(s,raw)??travelCandidates(s,raw)??inferredGoal(s,raw)??speechCandidates(s,raw)??shareCandidates(s,raw);
  if(!candidates)return;
  return candidates.map(o=>({...o,...(['listen','smell'].includes(o.kind)?{sensoryOnly:true}:{}),contextBound:true,validatedRequest:true,scopedOffer:true}));
}
