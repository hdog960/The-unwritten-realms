// A toll can only be proposed from an affirmative, complete handover.
// The actual payment and any separately requested crossing run in the
// existing game handlers. No amount or counterparty comes from the model.
import {BIBLE,routeStatus} from './world-bible.js';
import {MAX_REQUEST} from './campaign.js';

const collector='(?:gorren|him|the (?:bridge |toll |big |mossy |moss-backed )?(?:ogre|guard|keeper|tollkeeper|collector|fellow|guy))';
const price=BIBLE.rules.toll;
const numeral=price===3?'(?:three|3)':String(price);
const fare='(?:the |his |my |our |your )?(?:(?:exact|full|whole|required|entire|agreed|usual) )?(?:bridge |crossing )?(?:toll|fee|fare)';
const cash='(?:the |his |my |our |your )?(?:full |exact |required |agreed )?'+numeral+' (?:coins|crowns)(?: (?:as|for|to cover) (?:'+fare+'|passage|the crossing))?';
const amount='(?:'+fare+'|'+cash+')';
const purse='(?: (?:from|out of) (?:my|our) (?:coin |money )?(?:purse|pouch|pocket|bag))?';
const hand='(?:hand|give|send|pass|slide|toss|flip|pay)';
const receiver='(?:to|over to|into the hands of) '+collector;
const payment=new RegExp('^(?:'+
  // Paying the toll names a unique recipient. Other transfers require
  // an identified collector as well as the complete currency or fee.
  'pay(?: up)? '+fare+purse+
  '|(?:pay|cover|settle) (?:the |his )?(?:bridge |crossing )?(?:toll|fee|fare) in full'+
  '|'+hand+' '+collector+' '+amount+purse+
  '|'+hand+' (?:over )?'+amount+purse+' '+receiver+
  '|'+hand+' (?:over )?'+amount+' '+receiver+purse+
  '|(?:pay|put|drop|place|count) '+amount+purse+' into (?:his|gorren\'s|the ogre\'s) (?:palm|hands?)'+
  ')(?: now| in (?:cash|coins|crowns)| for (?:passage|the crossing))?$');
// Merely counting money does not spend it. Count out the named fare to
// the collector, or count it for that collector and expressly proceed.
const countOut=new RegExp('^count out '+amount+purse+' (to|for) '+collector+'$');
const lead=/^(?:please,? )?(?:(?:i|we)(?: will|'ll)? |let's )?(?:now |just |promptly |carefully )?/;
const destination='(?:the )?(?:ashen keep|keep|fortress|castle|(?:far|other|opposite) (?:side|bank|end)|ruins)';
const bridge='(?: (?:the |this |that )?(?:bridge|span|gap))?';
const course='(?:across|over)'+bridge;
const move='(?:walk|head|stride|step|make (?:my|our) way|go|hike|travel|move|continue|march|stroll|proceed|run|carry on|get (?:me|us)|take (?:me|us))';
const onward=new RegExp('^(?:cross'+bridge+'|'+move+' (?:straight |right |on )?(?:'+course+'|past (?:him|gorren|the ogre)))(?: (?:to|into|towards?|for) '+destination+')?$');
const toKeep=new RegExp('^'+move+' (?:straight |right )?(?:to|into|towards?|for) '+destination+'$');
function crossing(part){
  const text=part.replace(lead,'').replace(/ (?:now|right away|immediately|while (?:we are|we\x27re) (?:even|square))$/,'');
  return onward.test(text)||toKeep.test(text);
}

export function explicitToll(s,raw){
  if(s?.scene!=='bridge'||s.flags?.ogre!=='guarding'||s.flags.bridgeApproach!=='west'||
     !['landing','clear'].includes(s.flags.ogrePosition)||routeStatus(s,'bridge','fortress')!=='guarded'||
     !Number.isSafeInteger(s.gold)||s.gold<price||s.gold>9999||
     typeof raw!=='string'||raw.length>MAX_REQUEST||/[?"“”\x60]/.test(raw))return null;
  const text=raw.toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').trim().replace(/[.!]$/,'');
  // Every clause must be consumed. Refusals, quotations, conditions,
  // hypothetical prices, extra operations and repeated payments fall out.
  const clauses=text.split(/(?:[,;.!] (?:and then |and |then )?| (?:and then|and|then) )/);
  if(clauses.length>2||clauses.some(clause=>!clause))return null;
  const [first,second]=clauses;
  const cross=!!second;
  if(cross&&!crossing(second))return null;
  const transfer=first.replace(lead,'');
  const counted=countOut.exec(transfer);
  if(!payment.test(transfer)&&!(counted&&(cross||counted[1]==='to')))return null;
  return {cross};
}
