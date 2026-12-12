// A character budget is an early size guard, not a tokenizer measurement.
// Never silently slice instructions, negation, a target, or a confirmed outcome.
export function compactAIMessages(messages,{maxPromptChars=2600}={}) {
  if(!Array.isArray(messages)||messages.some(m=>!['system','user','assistant'].includes(m?.role)||typeof m.content!=='string')) throw new TypeError('Expected chat messages');
  const count=messages.reduce((n,m)=>n+m.content.length,0);
  if(count>maxPromptChars) throw new Error('Required context exceeds the local prompt budget; the verified game answer is retained.');
  return messages.map(m=>({role:m.role,content:m.content}));
}
