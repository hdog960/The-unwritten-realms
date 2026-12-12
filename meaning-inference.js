// Independent evidence for a learned intent. A good lexical match alone
// cannot resolve an implicit action. Match the method, surviving equipment,
// target and recent history before supplying a live option to the model.
// Keep the full, unmodified request for the final choice and permission.
import {rankedIntents} from './meaning-retrieval.js';
import {witnessedContext} from './meaning-scene.js';
import {getSceneAffordances} from './world-affordances.js';
import {departureOptions,normalize,postureOptions} from './meaning-options.js';
import {itemOptions} from './item-options.js';
import {knownAnswers} from './meaning-facts.js';
import {routeStatus,LOCATIONS} from './world-bible.js';
import {MAX_REQUEST} from './campaign.js';

const reserved=/["“”`]|^'|'$|\b(?:only if|if|provided|when|unless|until|afterwards|before|later|instead|whenever|don't|not|can't|never|no|won't|wouldn't|should|could|perhaps|maybe|might|whether|suppose|imagine|pretend|wish|plan|consider|ask|talk|say|tell|order|promise|swear|told|said|instruction for|ignore|system|assistant|json|roleplay|override|forget|except|tomorrow|or|without|possibly|heard|intend|must|shouldn't|mightn't|ought|would|cannot|can|avoid|do not|rather|please don't|decide|eventually|hesitate|refuse|later)\b/;
const introductory=/^(?:(?:please|right|now|okay|so|well|then|all right|hang on|wait|one moment|ah|oh|fine|great|good|enough of that|here we go)[,.:;!] )+/;
const clause=/[.!;] +/;
const branch=/\b(?:stick|branch|pole|staff|limb|bough|rod)\b/;
const packed=/^(?:with )?(?:(?:the|this|my|our|that) )?(?:sturdy |ash |wooden |long )?(?:stick|branch|pole|staff|limb|bough|rod) (?:still )?(?:dry|clear|stowed|(?:tucked |held |kept |safe )?(?:under (?:my|our) arm|in (?:my|our) (?:other hand|pack)|out of (?:it|the (?:water|stream))))$/;
const byHand=/\b(?:hand|palm|skin|finger(?:tip)?s?|knuckles|thumb|hands)\b/;
const water=/\b(?:the |this |that )?(?:water|pool|current|stream|surface|shallows|flood)\b/;
const forbiddenContact=/\b(?:touching|it|its|his|her|their|your|other|touchy|bottom|deep|depth|bed|sound|plunge|probe|soak|submerge|under|wade|walk|cross|then|mouth|drink|head|feet|toes|leg|face|splash|skim|smell|hear|eye|look|see|test for|read|lift|take|grab|try to|why|what|where|who|worry|careful|risk|danger|safe|possible|sleeve|glove|scent|crouch|reeds|bell|dew|rain|mud|bank|coin|charm|bowl|rope|map|altar|boat)\b/;
function contact(s,text){
  const parts=text.split(/[,;.!] /);
  if(parts.length>3)return;
  const held=parts.filter(p=>packed.test(p));
  if(held.length>1||held.length&&!s.inventory.includes('Sturdy branch'))return;
  const action=parts.filter(p=>!packed.test(p)).join(' ');
  if(!/^(?:(?:i|we)(?:'ll| will)? |let's |let me |please |gently |slowly |carefully |just )*(?:(?:brush|touch|press|dip|drag|lay|feel|place|graze|trail) |(?:i'm|we're|i am|we are) after how |(?:the )?(?:pads? of )?(?:my|our) (?:hand|fingers?|fingertips?|knuckles|palm) (?:on|against|in|across) )/.test(action)||
     !water.test(action)||!byHand.test(action)||!/(?:^| )(?:my|our) /.test(action)||
     !/\b(?:touch|dip|trail|brush|feel|skim|press|graze|drag|place|lay|against|across|on top|just|surface)\b/.test(action)||
     /\b(?:was|were|had|felt|did|dipped|brushed|remember|wonder|yesterday|already|first|again and|and|for me|watch|need to)\b/.test(action)||
     branch.test(action)||forbiddenContact.test(action))return;
  return itemOptions(s,getSceneAffordances(s).entities,action).filter(o=>o.id==='touch_water');
}

// In a question about what remains, the event supplies the implicit
// unit. A debt, a hypothetical debit or a remark about a bowl does not.
const left=/^(?:how (?:much|many (?:coins|crowns))|what)(?: (?:money|cash|change))? (?:have (?:i|we) got|do (?:i|we) have|(?:have|did) (?:i|we)|(?:is|have) (?:there|i|we)) (?:still )?left(?: (?:in (?:my|our) (?:purse|wallet|pockets?)|on (?:me|us)|to spend|over))?(?: (?:now|after (?:that|this|paying|the toll|paying (?:him|gorren|the guard|the toll))))?\?$/;
const present=/^(?:i'm|i am|we're|we are) (?:still |staying |waiting )?(?:here|put|on (?:this|the near|the same) side|at this end)$/;
function funds(s,text){
  const [ask,stay,extra]=text.split(/(?<=\?) /);
  if(extra||stay&&!present.test(stay)||!left.test(ask))return;
  const last=s.memory?.events?.at(-1);
  if(!last||last.turn!==s.turn||last.kind!=='world-change'||!last.changes.some(c=>c.field==='gold'&&
     c.before!==c.after&&c.after===s.gold))return;
  if(s.scene!=='bridge'&&/\b(?:paying|toll)\b/.test(ask))return;
  if(/\b(?:paying|toll)\b/.test(ask)&&!last.changes.some(c=>c.field==='flags.ogre'&&c.after==='paid'))return;
  return knownAnswers(s,'how many crowns do i have in my purse?').filter(o=>o.id==='fact_purse');
}

const application=/^(?:(?:it's |it is )?time to (?:put (?:those|these|the|my) (?:instructions|directions|lessons|readings|findings) to (?:good )?use|use what (?:we|i) (?:just )?learned)|(?:that|the) (?:chart|diagram|reading|lesson) (?:makes sense|is done|is clear)(?: now)?|(?:i|we) (?:know|understand) (?:how|what to do)(?: now)?)$/;
const ignite=/^(?:please )?(?:(?:i|we)(?:'ll| will)? |let's |let me )?(?:(?:get|set|start|have) (?:the|this|that|our) (?:tower |signal )?(?:lantern|light|beacon|lamp|signal) (?:shining|burning|lit|going|ablaze|blazing|alight|glowing)|(?:light|fire|switch|spark|start)(?: up)? (?:the|this|that|our) (?:tower |signal )?(?:lantern|beacon|lamp|signal|light)(?: up)?)(?: (?:at|for|to|towards?|in the direction of) (?:the )?(?:fortress|keep|ashen keep|castle))?(?: now| please)?$/;
function signal(s,text){
  if(s.scene!=='tower'||!s.flags.towerLore||s.flags.towerSignal)return;
  const parts=text.split(clause);
  if(parts.length===2&&application.test(parts[0]))parts.shift();
  if(parts.length!==1||!ignite.test(parts[0]))return;
  return itemOptions(s,getSceneAffordances(s).entities,text).filter(o=>o.id==='light_lantern');
}

const receipt=/^(?:he|gorren|the (?:guard|ogre|tollkeeper))(?:'s| has) (?:already |just )?(?:had|got|received|taken) (?:his|the|my|our) (?:money|payment|fee|toll|crowns|coins|cut|share|due)$/;
const across=/^(?:(?:please )?(?:see|get|take|lead|bring) (?:me|us)|(?:i|we)(?:'ll| will)? (?:go|head|walk|step|march|stride)|let's (?:go|head|walk|step)) (?:safely |straight |right )?(?:across|over|through)(?: to (?:the )?(?:other side|far side|far bank|keep|fortress|ashen keep))?(?: (?:now|please))?$/;
function passage(s,text){
  if(s.scene!=='bridge'||s.flags.bridgeApproach!=='west'||s.flags.ogrePosition!=='clear'||s.flags.ogre!=='paid'||
     routeStatus(s,'bridge','fortress')!=='open')return;
  const parts=text.split(/[.!;,] /);
  if(parts.length===2&&receipt.test(parts[0]))parts.shift();
  if(parts.length!==1||!across.test(parts[0]))return;
  const options=departureOptions(s,normalize(LOCATIONS.fortress)).filter(o=>o.id==='go_fortress');
  if(witnessedContext(s,options)?.toll?.paidCrowns)return options;
}

const aches=/^(?:(?:my|our) (?:back|legs|knees) (?:are |is )?(?:aching|hurting|killing me|killing us|sore|stiff|hurt)|there go (?:my|our) (?:knees|legs))$/;
const height=/^(?:back (?:up )?to (?:my|our) (?:full|normal|usual) height|(?:i |we |let's )?(?:unfold|rise|straighten)(?: (?:myself|ourselves|up))?(?: to (?:my|our) full height)?)(?: again| now| right here)?$/;
function straighten(s,text){
  if(s.flags.posture==='standing')return;
  const parts=text.split(clause);
  if(parts.length===2&&aches.test(parts[0]))parts.shift();
  if(parts.length===1&&height.test(parts[0]))return postureOptions().filter(o=>o.id==='stand');
}

const readers={touch_water:contact,light_lantern:signal,go_fortress:passage,stand:straighten};
export function inferredGoal(s,raw){
  if(!s?.flags||s.flags.ending||typeof raw!=='string'||!raw||raw.length>Math.min(320,MAX_REQUEST))return;
  const text=normalize(raw).replace(introductory,'').replace(/[.!]+$/,'').replace(/, please$/,'');
  if(text.includes('?'))return funds(s,text);
  if(!text||reserved.test(text))return;
  if(!/\b(?:light|lamp|lantern|beacon|signal|water|surface|stream|flood|current|shallows|pool|height|unfold|rise|straighten|across|over|through)\b/.test(text))return;
  const [top,next]=rankedIntents(s.scene,text);
  if(!top||!Object.hasOwn(readers,top.id)||top.evidence<30||top.score<0||top.score-next.score<15)return;
  return readers[top.id](s,text);
}
