// Free inference runs on the device. The catalog only downloads public model assets.
// A catalog entry is a candidate, not a claim of iPhone or narrative qualification.
export const WEBLLM_VERSION = '0.2.89';
export const MOBILE_MODEL_ID = 'SmolLM2-360M-Instruct-q4f16_1-MLC';
export const MODEL_PROFILES = Object.freeze({
  smol360: Object.freeze({id:'smol360',name:'SmolLM2 360M',modelId:MOBILE_MODEL_ID,contextTokens:1024,prefillTokens:128,maxOutputTokens:256,maxPromptChars:2600,license:'Apache-2.0',status:'existing default'}),
  qwen08: Object.freeze({id:'qwen08',name:'Qwen3.5 0.8B',modelId:'Qwen3.5-0.8B-q4f16_1-MLC',contextTokens:2048,prefillTokens:128,maxOutputTokens:384,maxPromptChars:5200,disableThinking:true,license:'Apache-2.0',status:'candidate; test on this device'}),
  qwen2: Object.freeze({id:'qwen2',name:'Qwen3.5 2B',modelId:'Qwen3.5-2B-q4f16_1-MLC',contextTokens:4096,prefillTokens:128,maxOutputTokens:512,maxPromptChars:10000,disableThinking:true,license:'Apache-2.0',status:'candidate; test on this device'}),
  qwen4: Object.freeze({id:'qwen4',name:'Qwen3.5 4B',modelId:'Qwen3.5-4B-q4f16_1-MLC',contextTokens:4096,prefillTokens:128,maxOutputTokens:512,maxPromptChars:10000,disableThinking:true,license:'Apache-2.0',status:'larger candidate; desktop trial recommended'})
});
export function getModelProfile(id='smol360') {
  if (!Object.hasOwn(MODEL_PROFILES,id)) throw new Error('Unknown local model profile');
  return MODEL_PROFILES[id];
}
export function mobileModelAppConfig(prebuiltAppConfig,profileId='smol360') {
  const profile=getModelProfile(profileId);
  const record=prebuiltAppConfig?.model_list?.find(x=>x.model_id===profile.modelId);
  if(!record?.model||!record?.model_lib) throw new Error('Official WebLLM model unavailable in this runtime: '+profile.modelId);
  // Preserve model-specific templates, stop IDs and recurrent-state settings.
  return {model_list:[{...record,overrides:{...record.overrides,context_window_size:profile.contextTokens,prefill_chunk_size:profile.prefillTokens}}]};
}
export function mobileCompletionRequest(messages,options={}) {
  if(!Array.isArray(messages)||messages.some(m=>!['system','user','assistant'].includes(m?.role)||typeof m.content!=='string')) throw new TypeError('Expected valid chat messages');
  const profile=getModelProfile(options.profileId);
  const requested=Number(options.maxTokens ?? profile.maxOutputTokens);
  if(!Number.isInteger(requested)||requested<1) throw new TypeError('Invalid output token budget');
  const request={messages:messages.map(m=>({role:m.role,content:m.content})),max_tokens:Math.min(requested,profile.maxOutputTokens),temperature:options.temperature??0.2,top_p:0.9,stream:false};
  if(profile.disableThinking) request.extra_body={enable_thinking:false};
  if(options.responseFormat) request.response_format=structuredClone(options.responseFormat);
  if(Number.isInteger(options.seed)) request.seed=options.seed;
  return request;
}
export async function createMobileEngine(webllm,onProgress,options={}) {
  if(typeof webllm?.CreateMLCEngine!=='function') throw new Error('WebLLM runtime lacks CreateMLCEngine');
  const profile=getModelProfile(options.profileId);
  return webllm.CreateMLCEngine(profile.modelId,{appConfig:mobileModelAppConfig(webllm.prebuiltAppConfig,profile.id),initProgressCallback:onProgress});
}
export async function generateMobileResult(engine,messages,options={}) {
  // The game supplies retrieved memory explicitly; a stale cached chat must not
  // silently become a second source of world facts or grow on every turn.
  if(typeof engine.resetChat==='function') await engine.resetChat(true);
  const request=mobileCompletionRequest(messages,options);
  const profile=getModelProfile(options.profileId);
  let rawContentTokens=null;
  // tokenize() is a public 0.2.89 API. It does not apply the chat template;
  // reserve wrapper tokens separately and expose both figures in the report.
  const templateReserve=64+32*messages.length;
  if(typeof engine.tokenize==='function') {
    const encoded=await Promise.all(messages.map(m=>engine.tokenize(m.content)));
    rawContentTokens=encoded.reduce((n,ids)=>n+ids.length,0);
    if(rawContentTokens+templateReserve+request.max_tokens>profile.contextTokens)throw new Error('Required facts plus response exceed the model context budget. No world facts were truncated.');
  }
  const reply=await engine.chat.completions.create(request);
  const choice=reply?.choices?.[0];
  const text=String(choice?.message?.content||'').trim();
  if(!text) throw new Error('WebLLM produced empty output');
  return {text,usage:reply.usage||null,finishReason:choice.finish_reason||null,modelId:profile.modelId,appliedGeneration:{maxTokens:request.max_tokens,temperature:request.temperature,enableThinking:request.extra_body?.enable_thinking??null,rawContentTokens,templateReserve}};
}
export async function generateMobileText(engine,messages,options={}) {
  return (await generateMobileResult(engine,messages,options)).text;
}
