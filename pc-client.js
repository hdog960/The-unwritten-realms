// The phone talks only to the PC that serves this page. It never forwards a
// player-supplied server URL or exposes Ollama directly to the browser.
export const PC_PROMPT_PROFILE=Object.freeze({id:'pc',name:'PC Dungeon Master',contextTokens:12288,maxOutputTokens:768,maxPromptChars:8000,status:'PC candidate; requires review'});
// Shared by browser discovery and the host. Development derivatives have
// distinct identities and are never selected as a silent replacement.
export const PC_MODELS=Object.freeze(['qwen3.5:9b','qwen3.5:4b','qwen3.5:9b-official-text','gemma4:12b-official-text']);
const TOKEN_KEY='unwritten-realms-pc-session-v1';
const localModel=id=>typeof id==='string'&&PC_MODELS.includes(id);
const session=()=>{try{return globalThis.sessionStorage;}catch{return null;}};
function abortError(message){return Object.assign(new Error(message),{name:'AbortError'});}

export async function discoverPCHost(fetchImpl=globalThis.fetch) {
  if(typeof fetchImpl!=='function')return null;
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),1800);
  try{
    const response=await fetchImpl('./api/host-info',{cache:'no-store',credentials:'same-origin',signal:controller.signal});
    if(!response.ok)return null;
    const info=await response.json();
    return info?.hosted===true&&localModel(info.modelId)?info:null;
  }catch{return null;}finally{clearTimeout(timer);}
}

export function createPCClient({fetchImpl=globalThis.fetch,storage=session(),timeoutMs=180000}={}) {
  let token=null;let active=null;const inFlight=new Set();
  try{token=storage?.getItem(TOKEN_KEY)||null;}catch{}
  const remember=value=>{token=value;try{value?storage?.setItem(TOKEN_KEY,value):storage?.removeItem(TOKEN_KEY);}catch{}};
  async function request(path,{body,authorized=true,signal,timeout=timeoutMs}={}) {
    if(authorized&&!token)throw new Error('Enter the pairing code shown on your PC.');
    const controller=new AbortController();
    inFlight.add(controller);
    const abort=()=>controller.abort(signal?.reason||abortError('Request stopped'));
    if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
    const timer=setTimeout(()=>controller.abort(abortError('The PC took too long to answer. Your recorded game result is unchanged.')),timeout);
    try{
      const response=await fetchImpl(path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(authorized?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'same-origin',signal:controller.signal});
      let data;try{data=await response.json();}catch{throw new Error('The PC returned an unreadable reply. Check that its game window is still running.');}
      if(controller.signal.aborted)throw controller.signal.reason||abortError('Request stopped');
      if(!response.ok){
        if(response.status===401&&authorized)remember(null);
        const error=new Error(String(data?.error||'The PC request failed.').slice(0,500));error.code=data?.code||String(response.status);throw error;
      }
      return data;
    }catch(error){
      if(controller.signal.aborted)throw controller.signal.reason instanceof Error?controller.signal.reason:abortError('Request stopped');
      if(error instanceof TypeError)throw new Error('The PC could not be reached. Check its game window and your private Wi-Fi connection.');
      throw error;
    }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);inFlight.delete(controller);}
  }
  return {
    hasSession(){return Boolean(token);},
    async pair(code){
      const data=await request('./api/pair',{body:{code:String(code||'').trim()},authorized:false});
      if(typeof data?.token!=='string'||data.token.length<16||data.token.length>256)throw new Error('The PC did not return a valid session.');
      remember(data.token);return data;
    },
    async status(){
      const result=await request('./api/dm/status');
      if(!localModel(result?.modelId)||typeof result.ready!=='boolean')throw new Error('The PC returned an unsupported model configuration.');
      return result;
    },
    async generate(messages,options={}){
      if(active)throw new Error('The PC is already answering this page.');
      const controller=new AbortController();active=controller;
      const abort=()=>controller.abort(options.signal?.reason||abortError('Generation stopped'));
      if(options.signal?.aborted)abort();else options.signal?.addEventListener('abort',abort,{once:true});
      try{
        const result=await request('./api/dm/generate',{signal:controller.signal,body:{messages,maxTokens:options.maxTokens??PC_PROMPT_PROFILE.maxOutputTokens,...(options.temperature===undefined?{}:{temperature:options.temperature}),...(options.seed===undefined?{}:{seed:options.seed}),...(options.responseFormat?{responseFormat:options.responseFormat}:{})}});
        if(!localModel(result?.modelId)||typeof result.text!=='string'||!result.text.trim())throw new Error('The PC model returned no usable text.');
        return result;
      }finally{options.signal?.removeEventListener('abort',abort);if(active===controller)active=null;}
    },
    cancel(){active?.abort(abortError('Generation stopped'));for(const request of inFlight)request.abort(abortError('Request stopped'));},
    forget(){active?.abort(abortError('PC disconnected'));for(const request of inFlight)request.abort(abortError('PC disconnected'));remember(null);}
  };
}
