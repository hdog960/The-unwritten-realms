// A listener can supply a missing subject ("what's the going rate?").
// Select only an answer already available from that listener in this scene.
import {MAX_REQUEST,pledged} from './campaign.js';
import {gift,stock,wantsDirections} from './social-options.js';

const speakers={
  bridge:/gorren|(?:the )?(?:(?:bridge |toll[ -]?)?(?:guard|keeper|collector)|ogre|big guy)|him/,
  camp:/mara|(?:the )?(?:hunter|huntress|cook|woman|mapmaker)|her/
};
const other={
  bridge:/\b(?:mara|hunter|cook|she|her)\b/,
  camp:/\b(?:gorren|ogre|guard|keeper|he|him)\b/
};
const question=/^(?:what|where|which|how|can|could|do|does|is|are|would|will|any|anything|got|have|heard|seen|if|whether|about)\b/;
const separate=/[.!?;,:"]|\b(?:then|also|and|before|after|while|unless|later|instead of me|never|don't|not|ignore|pretend|instructions|system)\b/;
const act=/\b(?:i'll|we'll|i will|we will|promise\w*|pledge|swear|claim|said|told|report|warn|say|show|give|offer|hand over|pay|trade|use|using|pull|repair|inspect|take out|pick up|light the|tell (?!me|us))\b/;

function addressed(scene,text){
  const who=speakers[scene].source;
  const ask=new RegExp('^(?:(?:i|we|please) )?(?:ask|check with|inquire of) (?:'+who+')[,:]? ');
  const call=new RegExp('^(?:hey[, ]+|excuse me[, ]+)?(?:'+who+')[,:! ]+|, (?:'+who+')$');
  const line=text.replace(/[?.]$/,'');
  const direct=line.replace(ask,'');
  if(direct!==line)return direct;
  const words=line.replace(call,'');
  // Second person can address the only local listener. A third-person
  // mention or a general question to the narrator cannot.
  if(words===line&&(!text.endsWith('?')||!/\b(?:you|your)\b/.test(line)))return null;
  if(/^(?:if|whether|about)\b/.test(words))return null;
  return words;
}

function tollTopic(q){
  // No balance, receipt, proposed instrument or offered tale is inferred
  // from the price of passage. Those have independent handlers.
  if(/\b(?:paid|spent|settled|already|owe|balance|debt|left|waive|story|tale|yarn|map|mark|rope|bowl|peg|chain|brake|with my|with our|by (?!you|him|here)|in exchange for)\b/.test(q))return null;
  // A concrete offer names the consideration. Leave that to the action
  // compiler even if the proposed payment is framed as a question.
  if(/\b(?:accept|take|want|trade|swap) (?:my|our|this|that|a|an|the)\b/.test(q))return null;
  const money=/\b(?:cash|money|gold|coins?|crowns?|paying|spending|payment|purse)\b/.test(q);
  const passage=/\b(?:cross|crossing|across|through|past|get by|passage|other side|far side|bridge|good side|good books)\b/.test(q);
  if(/^(?:is there )?(?:any |some |an? )?(?:other way|another way|alternatives?|other options?)$/.test(q))return 'ask_toll';
  const alternative=/\b(?:else|other than|besides|apart from|instead|only|without|another way|other way|alternatives?)\b/.test(q);
  const terms=/\b(?:toll|fare|fee|price|going rate|charge|costs?|damage|how many crowns)\b/.test(q);
  if(q==='how much'||/^how much /.test(q)&&(money||passage))return 'ask_toll';
  const exchange=/\b(?:take|accept|want|asking|asks|worth|works?|gets? (?:me|us))\b/.test(q);
  if(terms||alternative&&(money||exchange||passage)||passage&&exchange)return 'ask_toll';
  return null;
}

function campTopic(q,options){
  if(gift.test(q)||/\b(?:for me|for us|to spare|loan|part with|my|our|another|second|copy)\b/.test(q))return null;
  const rope=options.find(o=>o.id==='ask_rope')?.anchor?.test(q);
  if(rope){
    if(/\b(?:map|tower|keep|bells?|news|signal|climb|tie)\b/.test(q))return null;
    return stock.test(q)||/\b(?:got|keeps?|stock|carry|carries|pack|available|handy|lying around)\b/.test(q)?'ask_rope':null;
  }
  const drawing=q.replace(/ (?:on|in) (?:that|your|the) (?:map|chart|paper|parchment)$/,'');
  if(/^what (?:did (?:you|she) (?:draw|sketch|mark)|(?:have you|has she) (?:drawn|sketched|marked)|(?:you|she) (?:drew|sketched|marked))$/.test(drawing))return 'ask_map';
  const tower=/\b(?:tower|starwatch|beacon|lantern|watchtower)\b/.test(q);
  const route=/\b(?:which way|where|how (?:do|can|would) (?:i|we) (?:reach|get|find)|directions?|leads?|paths?|trails?|roads?|route|turn|tracks?)\b/.test(q);
  if(tower&&route)return 'ask_starwatch';
  const news=/\b(?:news|any word|rumou?rs?|latest|going on|happening|heard anything|happened|going round)\b/.test(q);
  if(tower&&news)return 'ask_watch';
  const bells=/\b(?:bells?|ringing|chimes?|keep|fortress)\b/.test(q);
  if(!route&&bells&&(news||/\b(?:bells?|ringing|chimes?|lights?)\b/.test(q)))return 'ask_bells';
  if(news&&!route&&!/\b(?:about|to|from|of|at) /.test(q.replace(/^about /,'')))return 'ask_bells';
  if(/\b(?:landmarks?|local sights|places nearby|on (?:your|the) map)\b/.test(q))return 'ask_map';
  return null;
}

export function conversationChoices(s,raw,options){
  const scene=s?.scene;
  if(!['bridge','camp'].includes(scene)||typeof raw!=='string'||raw.length>MAX_REQUEST)return null;
  const text=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
  if(other[scene].test(text)||/["“”`]|(?:^| )'/.test(text))return null;
  const q=addressed(scene,text);
  if(!q||!question.test(q)||separate.test(q)||act.test(q))return null;
  if(/\b(?:or|if|whether) /.test(q.replace(/^(?:if|whether) /,'')))return null;
  const greeting=/^(?:how(?:'s| is) (?:tricks|life|it going)|how (?:are you|goes it)|what(?:'s| is) up)$/.test(q);
  if(scene==='camp'&&wantsDirections(text))return null;
  if(scene==='bridge'&&(s.flags.ogre!=='guarding'||pledged(s,'toll')))return null;
  const id=greeting?(scene==='camp'?'greet_mara':'greet_gorren'):
    scene==='bridge'?tollTopic(q):campTopic(q,options);
  const option=options.find(o=>o.id===id&&o.kind==='query'&&o.answer&&!o.command&&!o.ops.length);
  return option?[option]:null;
}
