// Single local 360M WebLLM narrator. No alternative model or remote inference.
import {compactAIMessages} from "./ai-safety.js";
import {createMobileEngine,generateMobileText} from "./mobile-llm.js";
let engine=null,initializing=false,generating=false;
self.onmessage=async({data})=>{
  if(!data?.type)return;
  if(data.type==="init"){
    if(engine||initializing)return;
    initializing=true;
    try{
      self.postMessage({type:"stage",message:"worker started; preparing 360M WebLLM"});
      if(!self.navigator?.gpu)throw new Error("GPU-02: WebGPU unavailable inside dedicated Worker");
      self.postMessage({type:"stage",message:"Checking WebGPU adapter shader-f16"});
      const adapter=await self.navigator.gpu.requestAdapter();
      if(!adapter)throw new Error("GPU-03: No usable WebGPU adapter");
      if(!adapter.features?.has("shader-f16"))throw new Error("GPU-04: Adapter lacks required shader-f16 feature");
      self.postMessage({type:"stage",message:"Loading 360M WebLLM runtime"});
      const webllm=await import("https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm");
      engine=await createMobileEngine(webllm,p=>{
        const n=Number(p?.progress);
        self.postMessage({type:"progress",file:String(p?.text||"360M model").slice(0,150),percent:Number.isFinite(n)?Math.max(0,Math.min(100,Math.round(n*100))):null});
      });
      self.postMessage({type:"ready",model:"SmolLM2-360M-Instruct-q4f16_1-MLC"});
    }catch(error){
      if(engine?.unload){try{await engine.unload()}catch{}}
      engine=null;self.postMessage({type:"error",message:String(error?.message||error)});
    }finally{initializing=false;}
  }else if(data.type==="generate"){
    if(!engine||generating){self.postMessage({type:"error",id:data.id,message:engine?"Narrator busy":"Model is not loaded"});return;}
    generating=true;
    try{
      const output=await generateMobileText(engine,compactAIMessages(data.messages));
      self.postMessage({type:"generated",id:data.id,text:output});
    }catch(error){self.postMessage({type:"error",id:data.id,message:String(error?.message||error)});}
    finally{generating=false;}
  }
};
