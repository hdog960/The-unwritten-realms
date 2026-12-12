// Validate the proposed pickup against the entire turn. An instrument,
// a container and an object being evaluated have different grammatical
// roles. Only the object of the active instruction can change hands.
import {MAX_REQUEST} from './campaign.js';
import {BIBLE,carriedForm,regionalObject} from './world-bible.js';

const objects={
  take_charm:{
    key:'chapel.charm',
    name:/^(?:(?:small|tiny|little|shiny|silver|silvery|moon|moon-shaped|crescent|lunar) ){0,5}(?:charm|pendant|trinket|amulet|talisman|medallion|relic|locket|ornament|bauble|keepsake|moon)$/,
    source:/ (?:from|out of) (?:the|that|its) (?:open )?(?:silver )?(?:reliquary|case|relic case)$/
  },
  take_branch:{
    key:'forest.branch',
    name:/^(?:(?:fallen|downed|broken|long|straight|strong|solid|sturdy|hefty|heavy|wooden|ash|dry|thick|walking) ){0,5}(?:branch|stick|limb|bough|staff|pole|rod|(?:(?:piece|bit|length) of (?:fallen |dry |broken )?)?(?:deadfall|deadwood|wood|timber))$/,
    source:/ (?:from|off) (?:the|that) (?:trail|path|ground|forest floor)$/
  },
  take_bowl:{
    key:'valley.bowl',
    name:/^(?:(?:whole|entire|little|small|old|cracked|clay|earthenware|ceramic) ){0,5}(?:bowl|dish|crock|vessel|pot|container)$/,
    source:/ (?:from|out of) (?:the|those|these) (?:reeds|rushes|waterline|shallows)$/
  }
};
function names(item,text){
  return item.name.test(text.replace(/^(?:the|this|that|a|an) /,'').replace(item.source,''));
}

// Keep the direction explicit. "From the case" identifies a source,
// whereas "in the case" could specify where to stash the item.
const lead=/^(?:please )?(?:(?:i|we)(?:'ll| will| want to|'d like to)? |let's |let me |let us )?(?:now |just |carefully |gently |quickly ){0,2}/;
const collect=/^(?:pick up|scoop up|grab|collect|gather|snag|retrieve|lift|claim|pocket|stow|pack|stash|secure) (.+)$/;
const carry=/^(?:take|bring|lug|carry|tote|haul|cart)(?: along)? (.+?)(?: along)?(?: with (?:me|us))?$/;
const place=/^(?:put|place|drop|slip|slide|tuck|stow|pack|stash) (.+?) (?:in|into|inside) (?:my|our) (?:pack|backpack|bag|satchel|pocket|pouch)$/;
const progressive=/^(?:i'm|i am|we're|we are) (?:taking|pocketing|grabbing|picking up|collecting) (.+?)(?: with (?:me|us))?$/;
function directObject(part){
  const instruction=part.replace(/ (?:now|right now|please|for myself|for ourselves)$/,'');
  const order=instruction.replace(lead,'');
  return place.exec(order)?.[1]??/^(?:pick|scoop) (.+) up$/.exec(order)?.[1]??
    carry.exec(order)?.[1]??collect.exec(order)?.[1]??progressive.exec(instruction)?.[1];
}

// An evaluation can supply the antecedent for a following pronoun.
// A description alone cannot authorize anything.
const quality='(?:good|solid|strong|sturdy|straight|useful|handy|nice|light|interesting|promising|perfect|right)';
const purpose='(?:me|us|(?:my|our) (?:purposes|needs)|the job)';
const appraisal=new RegExp('^(.+?) (?:(?:looks|seems|is|feels) (?:pretty |quite |really )?'+quality+
  '(?: enough)?(?: for '+purpose+')?|will come in handy|will do(?: nicely)?)$');
const continueAs=/(?:(?:(?:i|we)(?:'ll| will)? )?(?:stay|remain)|(?:(?:i'm|i am|we're|we are) )?(?:still|staying|remaining))/;
const local=new RegExp('^'+continueAs.source+' (?:put|(?:right )?here|in place|where (?:i am|we are))(?: for now)?$');
const stance=new RegExp('^'+continueAs.source+' (standing|upright|crouched|crouching|prone)$');
const postures={standing:'standing',upright:'standing',crouched:'crouched',crouching:'crouched',prone:'prone'};
const departure=/(?:leave|go|move on|head out|set off|go anywhere|get going)/;
const leaving=/(?:leaving|going|moving on|heading out|setting off|going anywhere)/;
const staying=new RegExp("^(?:(?:i'm|i am|we're|we are) (?:in no (?:hurry|rush) to "+departure.source+
  "|not "+leaving.source+")|(?:i|we)(?: will not| won't) "+departure.source+
  '|no (?:hurry|rush) to '+departure.source+')(?: yet| just yet| for now)?$');

// Past or deferred work is context, never a second operation. A claim
// about a tool or earlier sounding must agree with the live game.
const tool='(?:my|our) (?:sturdy |ash |walking )?(?:branch|stick|staff|pole|rod)';
const inHand=new RegExp('^(?:with )?'+tool+' (?:is )?(?:still )?in (?:my |our )?hand$');
const site='(?:the )?(?:water|stream|shallows|current|depths?|water depth)';
const measuring='(?:(?:measuring|testing|sounding|checking|probing) '+site+'|taking (?:depth )?(?:measurements|soundings))';
const study='(?:(?:the |my |our )?(?:depth )?(?:measurements|soundings|tests)|'+measuring+')';
const sounded='(?:measured|tested|sounded|checked|probed) '+site+'(?: with '+tool+')?';
const used='used '+tool+' to (?:measure|test|sound|check|probe) '+site;
const history=new RegExp("^(?:(?:i|we)(?:'ve| have)? |after (?:i|we) |having )(?:already |just )?(?:"+
  sounded+'|'+used+')(?: earlier)?$');
const resume=new RegExp('^before (?:i|we) (?:get back to|resume|return to) '+study+'(?: with '+tool+')?$');
const deferred=new RegExp('^(?:'+leaving.source+'|'+study+') (?:can|will have to) wait(?: (?:until|till) later)?$');
function unchanged(s,part){
  if(local.test(part)||staying.test(part))return true;
  const pose=stance.exec(part);
  return pose&&s.flags.posture===postures[pose[1]];
}
function background(s,part){
  if(deferred.test(part))return true;
  if(!s.inventory.includes(BIBLE.equipment['inventory.sturdy_branch'].name))return false;
  return inHand.test(part)||(history.test(part)||resume.test(part))&&
    Object.values(BIBLE.soundings).some(([flag])=>s.flags[flag]);
}

// In an explicit later journey the pronoun still refers to the object
// just appraised. No travel or acquisition is implied by that plan.
const laterTrip=/^(?:i|we)(?:'ll| will) (?:bring|carry|take) it (?:along|with (?:me|us)) (?:when|once) (?:i|we) (?:go|head|set off|leave|set out|start|depart)(?: (?:up|down|over|back) there| uphill| downhill)?$/;
const now=/^(?:for now|for the moment|right now) /;
export function learnedPickup(s,raw,id){
  if(!s?.flags||s.flags.ending||!Array.isArray(s.inventory)||typeof id!=='string'||!Object.hasOwn(objects,id)||
     typeof raw!=='string'||!raw||raw.length>MAX_REQUEST)return null;
  const item=objects[id],target=regionalObject(s,item.key);
  if(!target||target.owner||!target.affordances.includes('take')||s.inventory.includes(carriedForm(item.key).name))return null;
  const text=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim().replace(/[.!]$/,'')
    .replace(/^(?:okay|well|all right|right|now|please)[,.!] /,'').replace(/, please$/,'');
  const parts=text.split(/(?:[,.;!—–] *(?:(?:and|so|but|though|while) )?| (?:and|so|but|though|while) | (?=before ))/);
  let topic=false,taken=false;
  for(const part of parts){
    if(unchanged(s,part))continue;
    // Mentioning a separate subject breaks any link to a prior noun.
    if(background(s,part)){
      topic=false;
      continue;
    }
    const subject=appraisal.exec(part)?.[1];
    if(subject){
      if(topic||taken||!names(item,subject))return null;
      topic=true;
      continue;
    }
    if(topic&&!taken&&laterTrip.test(part)&&parts.length===3&&part===parts[1]&&now.test(parts[2]))continue;
    const object=directObject(part.replace(now,''));
    if(taken||!object||!names(item,object)&&!(topic&&/^(?:it|that|this)$/.test(object)))return null;
    taken=true;
  }
  return taken?id:null;
}
