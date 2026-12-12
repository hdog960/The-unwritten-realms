// The ordinary adventure defaults to SmolLM2-360M-Instruct-q4f16_1-MLC.
// Other allowlisted local models are available only through explicit AI lab selection.
import {compactAIMessages} from './ai-safety.js';
import {createMobileEngine,generateMobileResult,getModelProfile} from './mobile-llm.js';
let engine=null,profile=getModelProfile(),initializing=false,generating=false;
self.onmessage=async({data})=>{
  if(!data?.type)return;
  if(data.type==='cancel'){engine?.interruptGenerate?.();return;}
  if(data.type==='init'){
    if(engine||initializing)return;
    initializing=true;
    try{
      profile=getModelProfile(data.profileId);
      self.postMessage({type:'stage',message:'Local model worker started: '+profile.name});
      self.postMessage({type:'stage',message:'Checking WebGPU and shader-f16 support'});
      if(!self.navigator?.gpu)throw new Error('GPU-02: WebGPU unavailable inside dedicated Worker');
      const adapter=await self.navigator.gpu.requestAdapter();
      if(!adapter)throw new Error('GPU-03: No usable WebGPU adapter');
      if(!adapter.features?.has('shader-f16'))throw new Error('GPU-04: Adapter lacks required shader-f16 feature');
      self.postMessage({type:'stage',message:'Loading local model runtime'});
      const webllm=await import('https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm');
      engine=await createMobileEngine(webllm,p=>{
        const n=Number(p?.progress);
        self.postMessage({type:'progress',file:String(p?.text||profile.name).slice(0,150),percent:Number.isFinite(n)?Math.max(0,Math.min(100,Math.round(n*100))):null});
      },{profileId:profile.id});
      self.postMessage({type:'ready',model:profile.modelId,profileId:profile.id,runtime:'0.2.89',device:{vendor:adapter.info?.vendor||'unknown',architecture:adapter.info?.architecture||'unknown',maxStorageBufferBindingSize:adapter.limits?.maxStorageBufferBindingSize||null}});
    }catch(error){
      if(engine?.unload){try{await engine.unload();}catch{}}
      engine=null;self.postMessage({type:'error',message:String(error?.message||error)});
    }finally{initializing=false;}
  }else if(data.type==='generate'){
    if(!engine||generating){self.postMessage({type:'error',id:data.id,message:engine?'Narrator busy':'Model is not loaded'});return;}
    generating=true;
    try{
      const messages=compactAIMessages(data.messages,{maxPromptChars:profile.maxPromptChars});
      const supplied=data.options||{};
      const result=await generateMobileResult(engine,messages,{profileId:profile.id,maxTokens:supplied.maxTokens,temperature:supplied.temperature,responseFormat:supplied.responseFormat,seed:supplied.seed});
      self.postMessage({type:'generated',id:data.id,...result});
    }catch(error){self.postMessage({type:'error',id:data.id,message:String(error?.message||error)});}
    finally{generating=false;}
  }
};
