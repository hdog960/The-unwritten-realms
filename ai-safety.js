// Bound the sole narrator's prompt; preserve the confirmed outcome at the end.
export function compactAIMessages(messages) {
  if(!Array.isArray(messages))throw new TypeError("Expected chat messages");
  return messages.map(m=>{
    const content=String(m.content||"");
    if(m.role==="system")return {...m,content:content.slice(0,900)};
    if(content.length<=1300)return {...m,content};
    const split=content.lastIndexOf("\nConfirmed outcome:");
    if(split>=0){
      const tail=content.slice(split).slice(0,700);
      return {...m,content:content.slice(0,1299-tail.length)+"\n"+tail};
    }
    return {...m,content:content.slice(0,1300)};
  });
}
