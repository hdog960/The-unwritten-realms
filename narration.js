// Keep experimental local-model prose concise. Reject obvious malformed output
// instead of replacing a verified game-engine result with unreadable text.
export function inspectNarration(raw) {
  if (typeof raw !== "string") return {text:null,reason:"non-text output"};
  let text = raw
    .replace(/<\|[^>]*\|>/g, "")
    .replace(/^(?:(?:assistant|narrator|response|answer)\s*:\s*)+/i, "")
    .replace(/^["'\x60]+|["'\x60]+$/g, "")
    .replace(/\*\*/g, "")
    .trim();
  if (/\b(as an ai|language model|system prompt|user prompt|I cannot comply|here is (?:the|a) (?:story|response))\b/i.test(text)) return {text:null,reason:"AI/meta commentary"};
  if (/^\s*(?:#{1,6}\s|\d+[.)]\s|[-*]\s)/m.test(text)) return {text:null,reason:"list or heading"};
  if (/\b(?:assistant|system|user)\s*:/i.test(text)) return {text:null,reason:"role marker"};
  text = text.replace(/\s+/g, " ").trim();
  if (/(\b[a-z]{2,}\b)(?:[\s,.]+\1){3,}/i.test(text) || /(.{24,})\1/i.test(text)) return {text:null,reason:"repetition"};
  if (/[{}<>]/.test(text)) return {text:null,reason:"unexpected markup"};
  // A token cap may cut off the last sentence; keep complete sentences only.
  const sentences=text.match(/[^.!?]+[.!?]+(?:["']?)/g);
  if(!sentences?.length)return {text:null,reason:"no complete sentence"};
  const short=sentences.slice(0,4).join(" ").replace(/\s+/g," ").trim();
  const words=short.split(/\s+/).filter(Boolean);
  if(words.length<6||short.length<25)return {text:null,reason:"too short"};
  if(words.length>115||short.length>850)return {text:null,reason:"too long"};
  if(!/\b(you|your)\b/i.test(short))return {text:null,reason:"missing second person"};
  return {text:short,reason:null};
}

export function cleanNarration(raw){return inspectNarration(raw).text;}
