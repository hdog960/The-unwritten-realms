// The game host alone owns the transport. Each provider receives the same
// validated, whole request and returns text plus provenance. No routing,
// automatic retries, API secrets or client-selectable model substitutions.
import {PC_MODELS} from '../pc-client.js';
const fail=(status,code,message)=>Object.assign(new Error(message),{status,code});
const count=value=>Number.isSafeInteger(value)&&value>=0?value:null;
const ms=value=>Number.isFinite(value)&&value>=0?value/1000000:null;
const OLLAMA='http://127.0.0.1:11434';

export const LOCAL_BASELINE=Object.freeze({
 modelId:'qwen3.5:9b',
 digest:'56671c2ab9385f9cfcb404638e32cd62d88e3501d44822208363c010179a3c90',
 ollamaVersion:'0.40.21',quantization:'Q4_K_M'
});
const digestOf=model=>typeof model?.digest==='string'&&model.digest?model.digest:null;
const canonicalDigest=value=>value?.replace(/^sha256:/,'')??null;
async function responseJSON(response,limit=262144){
 if(!response.ok)throw fail(response.status===404?503:502,'OLLAMA_ERROR',response.status===404?'The selected model is unavailable in Ollama.':'Ollama could not complete this request. Check its window on the PC.');
 const chunks=[];let size=0;
 for await(const chunk of response.body){size+=chunk.length;if(size>limit){await response.body.cancel?.().catch(()=>{});throw fail(502,'UPSTREAM_TOO_LARGE','Ollama returned an oversized response.');}chunks.push(chunk);}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw fail(502,'UPSTREAM_JSON','Ollama returned an invalid response.');}
}

function ollamaRequest({messages,maxTokens,temperature,seed,format,contextTokens,maxPromptChars,promptChars,promptBytes,templateReserve},modelId){
 // Exact IDs, repeated JSON keys and repeated targets are correct in a plan.
 // Narrative diversity penalties must not bias these constrained decisions.
 const structured=format!==undefined;
 const presencePenalty=structured?0:1.5;
 const textOnlyGemma=modelId==='gemma4:12b-official-text';
 const options={num_ctx:contextTokens,num_predict:maxTokens,temperature,top_p:0.8,presence_penalty:presencePenalty,
  ...(structured?{repeat_penalty:1}:{}),...(textOnlyGemma?{draft_num_predict:0}:{}),...(seed!==undefined?{seed}:{})};
 return {payload:{model:modelId,messages:messages.map(({role,content})=>({role,content})),stream:false,think:false,truncate:false,shift:false,keep_alive:'5m',options,...(format!==undefined?{format}:{})},
  appliedGeneration:{maxTokens,temperature,topP:0.8,presencePenalty,...(structured?{repeatPenalty:1}:{}),...(textOnlyGemma?{draftNumPredict:0}:{}),enableThinking:false,contextTokens,maxPromptChars,promptChars,promptBytes,templateReserve,...(seed!==undefined?{seed}:{})}};
}

export function createOllamaProvider({modelId=PC_MODELS[0],fetchImpl=globalThis.fetch,pinBaseline=false}={}){
 if(!PC_MODELS.includes(modelId))throw new TypeError('Unsupported PC model. Choose one of: '+PC_MODELS.join(', ')+'.');
 if(typeof pinBaseline!=='boolean')throw new TypeError('pinBaseline must be a boolean.');
 if(pinBaseline&&modelId!==LOCAL_BASELINE.modelId)throw new TypeError('The frozen baseline requires '+LOCAL_BASELINE.modelId+'.');
 let selectedDigest=pinBaseline?LOCAL_BASELINE.digest:null;
 const upstream=async(endpoint,init={},signal)=>{
  try{return await fetchImpl(OLLAMA+endpoint,{...init,redirect:'error',signal});}
  catch(error){if(signal?.aborted)throw error;throw fail(503,'OLLAMA_OFFLINE','Ollama is not reachable on this PC. Start the Ollama app and try again.');}
 };
 async function status(signal){
  const settled=await Promise.allSettled(['/api/tags','/api/ps','/api/version'].map(async endpoint=>responseJSON(await upstream(endpoint,{},signal))));
  const tags=settled[0].status==='fulfilled'?settled[0].value:null;
  const matching=listing=>Array.isArray(listing?.models)?listing.models.find(x=>x?.name===modelId||x?.model===modelId):null;
  const model=matching(tags);
  const running=settled[1].status==='fulfilled'?settled[1].value:null;
  const active=matching(running);
  const version=settled[2].status==='fulfilled'?settled[2].value?.version:null;
  const digest=digestOf(model),loadedDigest=digestOf(active);
  const quantization=typeof model?.details?.quantization_level==='string'?model.details.quantization_level:null;
  const installed=!!model&&!model.remote_host&&!model.remote_model;
  let error;
  if(!installed)error=tags?'The selected local model is not installed. Run the PC launcher to download it.':'Ollama is not reachable. Start the Ollama app on the PC.';
  else if(selectedDigest&&canonicalDigest(digest)!==selectedDigest)error='The installed weights no longer match the selected digest. Check the PC model before continuing.';
  else if(active&&(active.remote_host||active.remote_model||loadedDigest&&canonicalDigest(loadedDigest)!==canonicalDigest(digest)))
   error='Ollama has a different model loaded under this name. Check the PC model before continuing.';
  else if(pinBaseline&&version!==LOCAL_BASELINE.ollamaVersion)error='Pinned evaluation requires Ollama '+LOCAL_BASELINE.ollamaVersion+'.';
  else if(pinBaseline&&quantization!==LOCAL_BASELINE.quantization)error='Pinned evaluation requires '+LOCAL_BASELINE.quantization+' weights.';
  else if(!selectedDigest&&digest)selectedDigest=canonicalDigest(digest);
  return {provider:'ollama',modelId,ready:!error,available:installed,loaded:Array.isArray(running?.models)?!!active:null,
   digest,ollamaVersion:typeof version==='string'?version:null,baselinePinned:pinBaseline,
   quantization,
   allocation:active?{digest:loadedDigest,sizeBytes:count(active.size),vramBytes:count(active.size_vram),contextTokens:count(active.context_length)}:null,
   ...(error?{error}:{})};
 }
 async function generate(input,signal){
  const started=performance.now();
  const request=ollamaRequest(input,modelId);
  const before=await status(signal);
  signal?.throwIfAborted();
  if(!before.ready)throw fail(503,'MODEL_NOT_READY',before.error);
  const reply=await responseJSON(await upstream('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request.payload)},signal));
  const text=reply?.message?.content;
  if(reply?.model!==modelId)throw fail(502,'MODEL_MISMATCH','Ollama answered with a different model than the selected local profile.');
  if(reply.done!==true||typeof text!=='string'||!text.trim()||text.length>16384||reply.message.tool_calls?.length)throw fail(502,'INVALID_MODEL_OUTPUT','The PC model did not return a complete text answer.');
  // Qualification checks the running process after the call as well. A tag
  // lookup before dispatch alone cannot establish which weights were loaded.
  const after=pinBaseline?await status(signal):null;
  signal?.throwIfAborted();
  if(pinBaseline&&(!after.ready||canonicalDigest(after.allocation?.digest)!==LOCAL_BASELINE.digest))
   throw fail(502,'MODEL_MISMATCH','Ollama could not verify the pinned model after generation.');
  const prompt=count(reply.prompt_eval_count),completion=count(reply.eval_count);
  return {text:text.trim(),modelId,provider:'ollama',digest:before.digest,ollamaVersion:before.ollamaVersion,finishReason:typeof reply.done_reason==='string'?reply.done_reason:null,
   usage:{prompt_tokens:prompt,completion_tokens:completion,total_tokens:prompt!==null&&completion!==null?prompt+completion:null,
    loadDurationMs:ms(reply.load_duration),promptEvalDurationMs:ms(reply.prompt_eval_duration),evalDurationMs:ms(reply.eval_duration),totalDurationMs:ms(reply.total_duration),
    providerElapsedMs:performance.now()-started},
   appliedGeneration:{...request.appliedGeneration,returnedThinking:!!reply.message.thinking,baselinePinned:pinBaseline,quantization:before.quantization,
    loadedBefore:before.loaded,allocationBefore:before.allocation,...(after?{allocationAfter:after.allocation}:{})}};
 }
 return Object.freeze({modelId,status,generate});
}

// Dormant, host-only adapter. There is no network client, endpoint, key
// lookup or selection route for it. A future trusted transport must verify
// account, model/API support and prices, enforce the supplied hard ceiling
// before dispatch and return a final cost in integer millionths of a USD.
// An uncertain charge consumes its full reservation, including on abort.
export function createHostedProvider({modelId,completeCapped,budgetMicros,requestCapMicros}={}){
 const configured=typeof modelId==='string'&&modelId.trim().length>0&&typeof completeCapped==='function'
  &&count(budgetMicros)>0&&count(requestCapMicros)>0&&requestCapMicros<=budgetMicros;
 let remaining=configured?budgetMicros:0,busy=false;
 const status=async()=>({provider:'hosted',modelId,available:configured,ready:!busy&&remaining>0,remainingMicros:remaining});
 async function generate(input,signal){
  if(!configured)throw fail(503,'HOSTED_DISABLED','No hosted provider and bounded budget are configured.');
  if(busy)throw fail(429,'HOST_BUSY','A hosted answer is already in progress.');
  if(!remaining)throw fail(429,'BUDGET_EXHAUSTED','The hosted budget has been spent or reserved.');
  signal?.throwIfAborted();
  const {messages,maxTokens,temperature,format,seed}=input;
  // The named reasoning candidates use a fixed effort. Do not claim the
  // sampling controls requested of the local model on those transports.
  const controls=['gpt-6.2-sol','gpt-6.3-astra'].includes(modelId)?
    {reasoning_effort:'low'}:{temperature,...(seed!==undefined?{seed}:{})};
  const payload={model:modelId,messages:messages.map(({role,content})=>({role,content})),max_completion_tokens:maxTokens,
   ...controls,store:false,stream:false,
   ...(format===undefined?{}:{response_format:format==='json'?{type:'json_object'}:
    {type:'json_schema',json_schema:{name:'realm_decision',strict:true,schema:format}}})};
  const started=performance.now(),ceiling=Math.min(remaining,requestCapMicros);
  remaining-=ceiling;
  busy=true;
  try{
   let result;
   try{result=await completeCapped(payload,{maxCostMicros:ceiling,signal});}
   catch{signal?.throwIfAborted();throw fail(502,'HOSTED_ERROR','The hosted request failed. Its cost reservation was retained.');}
   signal?.throwIfAborted();
   const {reply,costMicros}=result??{};
   if(count(costMicros)===null||costMicros>ceiling){
    remaining=0;
    throw fail(502,'INVALID_COST','The hosted charge could not be verified. Further requests are disabled.');
   }
   if(reply?.model!==modelId)throw fail(502,'MODEL_MISMATCH','The hosted reply did not match the requested model.');
   const choice=Array.isArray(reply.choices)&&reply.choices.length===1?reply.choices[0]:null;
   const message=choice?.message,text=message?.content;
   if(choice?.finish_reason!=='stop'||message?.role!=='assistant'||message.refusal||message.tool_calls?.length||message.function_call||
    typeof text!=='string'||!text.trim()||text.length>16384)throw fail(502,'INVALID_MODEL_OUTPUT','The hosted model did not return one complete text answer.');
   const prompt=count(reply.usage?.prompt_tokens),completion=count(reply.usage?.completion_tokens);
   remaining+=ceiling-costMicros;
   return {provider:'hosted',modelId,text:text.trim(),finishReason:choice.finish_reason,
    usage:{prompt_tokens:prompt,completion_tokens:completion,total_tokens:count(reply.usage?.total_tokens),costMicros,providerElapsedMs:performance.now()-started},
    appliedGeneration:{maxTokens,...controls}};
  }finally{busy=false;}
 }
 return Object.freeze({modelId,status,generate});
}

export async function ensureModel(modelId){
 if(!PC_MODELS.includes(modelId))throw new TypeError('Unsupported PC model.');
 let tags;
 try{tags=await responseJSON(await fetch(OLLAMA+'/api/tags',{signal:AbortSignal.timeout(5000),redirect:'error'}));}
 catch{throw new Error('Start the Ollama app on this PC first, then run this launcher again. Install: https://ollama.com/download/windows');}
 if(tags.models?.some(model=>model.name===modelId||model.model===modelId)){process.stdout.write('Local weights already installed: '+modelId+'\n');return;}
 process.stdout.write('Downloading '+modelId+' to this PC. The first download can be several gigabytes. Ctrl+C cancels.\n');
 const controller=new AbortController();const stop=()=>controller.abort();process.once('SIGINT',stop);
 try{
  const response=await fetch(OLLAMA+'/api/pull',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:modelId,stream:true}),signal:controller.signal,redirect:'error'});
  if(!response.ok)throw new Error('Ollama refused the model download. Check its window and internet connection.');
  const decoder=new TextDecoder();let buffer='',lastProgress='';
  for await(const chunk of response.body){
   buffer+=decoder.decode(chunk,{stream:true});if(buffer.length>65536)throw new Error('Invalid download progress from Ollama.');
   let newline;while((newline=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,newline);buffer=buffer.slice(newline+1);if(!line.trim())continue;const progress=JSON.parse(line);if(progress.error)throw new Error(String(progress.error).slice(0,300));
    const message=String(progress.status||'Downloading')+(progress.total?' '+Math.floor(100*(progress.completed||0)/progress.total)+'%':'');
    if(message!==lastProgress){process.stdout.write(message+'\n');lastProgress=message;}
   }
  }
  const verify=await responseJSON(await fetch(OLLAMA+'/api/tags',{signal:AbortSignal.timeout(5000),redirect:'error'}));
  if(!verify.models?.some(model=>model.name===modelId||model.model===modelId))throw new Error('The download ended before the model was installed. Run the launcher again to resume.');
 }finally{process.off('SIGINT',stop);}
}
