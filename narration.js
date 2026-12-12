// This checks presentation, not semantic truth. The UI always retains the engine's
// confirmed result, and generated prose never changes the saved world.
export function inspectNarration(raw,{maxWords=300,maxCharacters=2600,requireComplete=false}={}) {
  if(typeof raw!=='string')return {text:null,reason:'non-text output'};
  let text=raw.trim();
  if(/<think>/i.test(text)&&!/<\/think>/i.test(text))return {text:null,reason:'unfinished reasoning'};
  text=text.replace(/<think>[\s\S]*?<\/think>/gi,'').replace(/<\|[^>]*\|>/g,'')
    .replace(/^(?:(?:assistant|narrator|response|answer)\s*:\s*)+/i,'')
    .replace(/^[\x60]+|[\x60]+$/g,'').replace(/\*\*/g,'').trim();
  if(/\b(as an ai|language model|system prompt|user prompt|I cannot comply|here is (?:the|a) (?:story|response))\b/i.test(text))return {text:null,reason:'AI/meta commentary'};
  if(/^\s*(?:#{1,6}\s|\d+[.)]\s|[-*]\s)/m.test(text))return {text:null,reason:'list or heading'};
  if(/\b(?:assistant|system|user)\s*:/i.test(text))return {text:null,reason:'role marker'};
  if(/(\b[a-z]{2,}\b)(?:[\s,.]+\1){3,}/i.test(text)||/(.{40,})\1/i.test(text))return {text:null,reason:'repetition'};
  if(/[{}<>]/.test(text))return {text:null,reason:'unexpected markup'};
  text=text.replace(/[ \t]+/g,' ').replace(/\n[ \t]*\n+/g,'\n\n');
  // Keep the complete prefix after a token cap, preserving paragraphs and dialogue.
  const endings=[...text.matchAll(/[.!?](?:["'”’])?(?=\s|$)/g)];
  if(!endings.length)return {text:null,reason:'no complete sentence'};
  const last=endings.at(-1);
  if(requireComplete&&text.slice(last.index+last[0].length).trim())return {text:null,reason:'incomplete sentence'};
  text=text.slice(0,last.index+last[0].length).trim();
  const words=text.split(/\s+/).filter(Boolean);
  if(words.length<5||text.length<25)return {text:null,reason:'too short'};
  if(words.length>maxWords||text.length>maxCharacters)return {text:null,reason:'too long'};
  return {text,reason:null};
}
export function cleanNarration(raw,options){return inspectNarration(raw,options).text;}

// Gameplay must inspect the transport result before accepting readable prose.
// A token-limited draft can end with a complete sentence while omitting the
// important rest of a combined turn. Historical presentation-only cleanup is
// still available above; it is not a completion or factuality decision.
export function inspectNarrationResponse(response,options={}){
  if(!response||typeof response!=='object'||Array.isArray(response)||response.finishReason!=='stop')
    return {text:null,reason:'incomplete narration'};
  return inspectNarration(response.text,{...options,requireComplete:true});
}
