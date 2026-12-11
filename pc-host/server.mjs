import http from 'node:http';
import {readFile,realpath,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {networkInterfaces} from 'node:os';
import {isIP} from 'node:net';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {PC_MODELS} from '../pc-client.js';
export {PC_MODELS};

const DEFAULT_CONTEXT_TOKENS=8192,MAX_CONTEXT_TOKENS=12288;
// contextTokens remains the advertised hard ceiling for existing clients.
// A generation records the smaller or larger context actually requested.
export const PC_LIMITS=Object.freeze({contextTokens:MAX_CONTEXT_TOKENS,defaultContextTokens:DEFAULT_CONTEXT_TOKENS,maxContextTokens:MAX_CONTEXT_TOKENS,maxOutputTokens:768,maxPromptChars:8000,maxSchemaChars:8192,templateReserve:512,maxRequestBytes:32768});
const OLLAMA='http://127.0.0.1:11434';
const repositoryRoot=fileURLToPath(new URL('../',import.meta.url));
const assets=new Set(['index.html','app.js','game.js','question-intents.js','read-only-question-facts.js','question-interpreter.js','action-runtime.js','action-references.js','action-plan.js','action-interpreter.js','action-sources.js','action-contracts.js','request-scope.js','world-affordances.js','inventory-catalog.js','world-memory.js','save-store.js','dm-context.js','dm-review.js','dm-composition.js','narration.js','ai-safety.js','ai-attempt.js','mobile-llm.js','ai-worker.js','ai-benchmark.js','ai-lab.js','ai-lab.html','ai-lab.css','pc-client.js','sw.js','manifest.webmanifest','icon.svg']);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webmanifest':'application/manifest+json; charset=utf-8'};
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const exactKeys=(value,allowed)=>plain(value)&&Object.keys(value).every(key=>allowed.includes(key));
const fail=(status,code,message)=>Object.assign(new Error(message),{status,code});
const privateIPv4=ip=>isIP(ip)===4&&(ip.startsWith('127.')||ip.startsWith('10.')||ip.startsWith('192.168.')||(ip.startsWith('172.')&&Number(ip.split('.')[1])>=16&&Number(ip.split('.')[1])<=31));
const normalizeIP=ip=>ip?.startsWith('::ffff:')?ip.slice(7):ip;
function localAddresses(){
 try{return [...new Set(Object.values(networkInterfaces()).flat().filter(x=>x&&x.family==='IPv4'&&privateIPv4(x.address)).map(x=>x.address))];}
 catch{return [];}
}
function equalSecret(a,b){const left=Buffer.from(String(a)),right=Buffer.from(String(b));return left.length===right.length&&timingSafeEqual(left,right);}

function json(res,status,data){
 if(res.destroyed||res.writableEnded)return;
 const encoded=JSON.stringify(data);
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Content-Length':Buffer.byteLength(encoded),'Cache-Control':'no-store'});res.end(encoded);
}
async function requestJSON(req,limit=PC_LIMITS.maxRequestBytes){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))throw fail(415,'JSON_REQUIRED','Send application/json.');
 if(req.headers['content-encoding']&&req.headers['content-encoding']!=='identity')throw fail(415,'ENCODING_NOT_SUPPORTED','Compressed request bodies are not accepted.');
 if(Number(req.headers['content-length'])>limit)throw fail(413,'BODY_TOO_LARGE','The request body exceeds the host limit.');
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>limit)throw fail(413,'BODY_TOO_LARGE','The request body exceeds the host limit.');chunks.push(chunk);}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw fail(400,'INVALID_JSON','The request is not valid JSON.');}
}
async function responseJSON(response,limit=262144){
 if(!response.ok)throw fail(response.status===404?503:502,'OLLAMA_ERROR',response.status===404?'The selected model is unavailable in Ollama.':'Ollama could not complete this request. Check its window on the PC.');
 const chunks=[];let size=0;
 for await(const chunk of response.body){size+=chunk.length;if(size>limit){await response.body.cancel?.().catch(()=>{});throw fail(502,'UPSTREAM_TOO_LARGE','Ollama returned an oversized response.');}chunks.push(chunk);}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw fail(502,'UPSTREAM_JSON','Ollama returned an invalid response.');}
}
function validSchema(schema,depth=0){
 if(depth>8||!plain(schema))return false;
 const supported=['type','properties','required','additionalProperties','items','enum','const','description','title','minLength','maxLength','minimum','maximum','minItems','maxItems','anyOf','oneOf','allOf'];
 if(Object.keys(schema).some(key=>!supported.includes(key)))return false;
 if(schema.type!==undefined&&!['object','array','string','boolean','integer','number','null'].includes(schema.type))return false;
 if(schema.properties!==undefined&&(!plain(schema.properties)||Object.keys(schema.properties).length>32||Object.entries(schema.properties).some(([key,value])=>key.length>80||['__proto__','constructor','prototype'].includes(key)||!validSchema(value,depth+1))))return false;
 if(schema.items!==undefined&&!validSchema(schema.items,depth+1))return false;
 if(schema.required!==undefined&&(!Array.isArray(schema.required)||schema.required.length>32||schema.required.some(x=>typeof x!=='string'||!Object.hasOwn(schema.properties||{},x))))return false;
 if(schema.additionalProperties!==undefined&&typeof schema.additionalProperties!=='boolean')return false;
 if(schema.enum!==undefined&&(!Array.isArray(schema.enum)||!schema.enum.length||schema.enum.length>64||schema.enum.some(x=>!['string','number','boolean'].includes(typeof x)&&x!==null)))return false;
 for(const key of ['anyOf','oneOf','allOf'])if(schema[key]!==undefined&&(!Array.isArray(schema[key])||!schema[key].length||schema[key].length>64||schema[key].some(x=>!validSchema(x,depth+1))))return false;
 for(const key of ['description','title'])if(schema[key]!==undefined&&(typeof schema[key]!=='string'||schema[key].length>512))return false;
 for(const key of ['minLength','maxLength','minItems','maxItems'])if(schema[key]!==undefined&&(!Number.isSafeInteger(schema[key])||schema[key]<0||schema[key]>4096))return false;
 for(const key of ['minimum','maximum'])if(schema[key]!==undefined&&!Number.isFinite(schema[key]))return false;
 if(schema.const!==undefined&&!['string','number','boolean'].includes(typeof schema.const)&&schema.const!==null)return false;
 return true;
}
function ollamaFormat(format){
 if(format===undefined)return undefined;
 let schema;
 if(exactKeys(format,['type','schema'])&&format.type==='json_object')schema=format.schema;
 else if(exactKeys(format,['type','json_schema'])&&format.type==='json_schema'&&exactKeys(format.json_schema,['name','strict','schema']))schema=format.json_schema.schema;
 else throw fail(400,'INVALID_FORMAT','Use a supported JSON response format.');
 if(schema===undefined&&format.type==='json_object')return 'json';
 if(typeof schema==='string'){if(schema.length>PC_LIMITS.maxSchemaChars)throw fail(400,'INVALID_FORMAT','The response schema is too large.');try{schema=JSON.parse(schema);}catch{throw fail(400,'INVALID_FORMAT','The response schema is not valid JSON.');}}
 if(!validSchema(schema)||JSON.stringify(schema).length>PC_LIMITS.maxSchemaChars)throw fail(400,'INVALID_FORMAT','The response schema is unsupported or too large.');
 return schema;
}
function generationRequest(body,modelId){
 if(!exactKeys(body,['messages','maxTokens','responseFormat','temperature','seed']))throw fail(400,'INVALID_REQUEST','Only messages and the documented generation settings are accepted.');
 const messages=body.messages;
 if(!Array.isArray(messages)||messages.length<2||messages.length>8||messages[0]?.role!=='system'||messages.at(-1)?.role!=='user'||
  messages.some((message,index)=>!exactKeys(message,['role','content'])||typeof message.content!=='string'||!message.content.trim()||!['system','user','assistant'].includes(message.role)||(index>0&&message.role==='system')))
  throw fail(400,'INVALID_MESSAGES','Provide a system instruction followed by current user context, using only text messages.');
 const maxTokens=body.maxTokens??PC_LIMITS.maxOutputTokens;
 const temperature=body.temperature??0.7;
 if(!Number.isInteger(maxTokens)||maxTokens<1||maxTokens>PC_LIMITS.maxOutputTokens)throw fail(400,'INVALID_TOKEN_BUDGET','maxTokens must be between 1 and '+PC_LIMITS.maxOutputTokens+'.');
 if(!Number.isFinite(temperature)||temperature<0||temperature>1.5)throw fail(400,'INVALID_TEMPERATURE','temperature must be between 0 and 1.5.');
 if(body.seed!==undefined&&(!Number.isSafeInteger(body.seed)||body.seed<0||body.seed>2147483647))throw fail(400,'INVALID_SEED','seed must be an integer between 0 and 2147483647.');
 const promptChars=messages.reduce((count,message)=>count+message.content.length,0);
 const promptBytes=messages.reduce((count,message)=>count+Buffer.byteLength(message.content,'utf8'),0);
 const requiredContext=promptBytes+maxTokens+PC_LIMITS.templateReserve;
 if(promptChars>PC_LIMITS.maxPromptChars||requiredContext>PC_LIMITS.maxContextTokens)throw fail(413,'CONTEXT_TOO_LARGE','The required facts exceed the PC model context budget. No facts were truncated.');
 // Keep the entire supplied context. Smaller requests need less allocation;
 // larger ones use the existing ceiling instead of discarding world facts.
 const contextTokens=requiredContext<=PC_LIMITS.defaultContextTokens?PC_LIMITS.defaultContextTokens:PC_LIMITS.maxContextTokens;
 const format=ollamaFormat(body.responseFormat);
 // Exact IDs, repeated JSON keys and repeated targets are correct in a plan.
 // Narrative diversity penalties must not bias these constrained decisions.
 const structured=format!==undefined;
 const presencePenalty=structured?0:1.5;
 const textOnlyGemma=modelId==='gemma4:12b-official-text';
 const options={num_ctx:contextTokens,num_predict:maxTokens,temperature,top_p:0.8,presence_penalty:presencePenalty,
  ...(structured?{repeat_penalty:1}:{}),...(textOnlyGemma?{draft_num_predict:0}:{}),...(body.seed!==undefined?{seed:body.seed}:{})};
 return {payload:{model:modelId,messages:messages.map(({role,content})=>({role,content})),stream:false,think:false,truncate:false,shift:false,keep_alive:'5m',options,...(format!==undefined?{format}:{})},
  appliedGeneration:{maxTokens,temperature,topP:0.8,presencePenalty,...(structured?{repeatPenalty:1}:{}),...(textOnlyGemma?{draftNumPredict:0}:{}),enableThinking:false,contextTokens,maxPromptChars:PC_LIMITS.maxPromptChars,promptChars,promptBytes,templateReserve:PC_LIMITS.templateReserve,...(body.seed!==undefined?{seed:body.seed}:{})}};
}

// fetchImpl and timeouts are dependency-injection hooks for local unit tests.
// Requests cannot choose an upstream URL, model, tools, shell or file path.
export function createPCHost(options={}){
 const modelId=options.modelId??PC_MODELS[0];
 if(!PC_MODELS.includes(modelId))throw new TypeError('Unsupported PC model. Choose one of: '+PC_MODELS.join(', ')+'.');
 const lan=options.lan===true;
 const bindAddress=lan?'0.0.0.0':'127.0.0.1';
 const port=options.port??8787;
 if(!Number.isInteger(port)||port<0||port>65535)throw new TypeError('Invalid listen port.');
 const root=path.resolve(options.root??repositoryRoot);
 const fetchImpl=options.fetchImpl??globalThis.fetch;
 const pairCode=randomBytes(4).toString('hex').toUpperCase();
 const tokens=new Set();
 let attempts=0,attemptWindow=Date.now(),activeGeneration=false;
 const allowedIPs=new Set(['127.0.0.1',...(lan?localAddresses():[])]);
 const upstream=async(endpoint,init={},signal)=>{
  try{return await fetchImpl(OLLAMA+endpoint,{...init,redirect:'error',signal});}
  catch(error){if(signal?.aborted)throw error;throw fail(503,'OLLAMA_OFFLINE','Ollama is not reachable on this PC. Start the Ollama app and try again.');}
 };
 async function modelStatus(signal){
  const settled=await Promise.allSettled(['/api/tags','/api/ps','/api/version'].map(async endpoint=>responseJSON(await upstream(endpoint,{},signal))));
  const tags=settled[0].status==='fulfilled'?settled[0].value:null;
  const model=Array.isArray(tags?.models)?tags.models.find(x=>x.name===modelId||x.model===modelId):null;
  const running=settled[1].status==='fulfilled'?settled[1].value:null;
  const version=settled[2].status==='fulfilled'?settled[2].value.version:null;
  const localModel=!!model&&!model.remote_host&&!model.remote_model;
  return {hosted:true,modelId,ready:localModel,available:localModel,loaded:Array.isArray(running?.models)?running.models.some(x=>x.name===modelId||x.model===modelId):null,
   digest:typeof model?.digest==='string'?model.digest:null,ollamaVersion:typeof version==='string'?version:null,
   contextTokens:PC_LIMITS.contextTokens,defaultContextTokens:PC_LIMITS.defaultContextTokens,maxContextTokens:PC_LIMITS.maxContextTokens,
   maxOutputTokens:PC_LIMITS.maxOutputTokens,maxPromptChars:PC_LIMITS.maxPromptChars,requiresPairing:true,
   ...(!localModel?{error:tags?'The selected local model is not installed. Run the PC launcher to download it.':'Ollama is not reachable. Start the Ollama app on the PC.'}:{})};
 }
 const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; base-uri 'self'; object-src 'none'");
  const controller=new AbortController();
  const onClose=()=>{if(!res.writableEnded)controller.abort(new Error('Client disconnected'));};
  res.on('close',onClose);req.on('aborted',onClose);
  let timer;
  try{
   const remote=normalizeIP(req.socket.remoteAddress);
   if(!(remote==='::1'||privateIPv4(remote))||(!lan&&remote!=='127.0.0.1'&&remote!=='::1'))throw fail(403,'LOCAL_NETWORK_ONLY','This host accepts only local or private-network clients.');
   const currentPort=server.address()?.port;
   const host=req.headers.host?.toLowerCase();
   const socketIP=normalizeIP(req.socket.localAddress);
   const addresses=[...allowedIPs,...(lan&&privateIPv4(socketIP)?[socketIP]:[]),'localhost'];
   const allowedHosts=new Set(addresses.map(ip=>ip+':'+currentPort));
   if(currentPort===80)for(const address of addresses)allowedHosts.add(address);
   if(!host||!allowedHosts.has(host))throw fail(403,'INVALID_HOST','Open the exact PC address printed by the launcher.');
   const origin=req.headers.origin;
   if((origin!==undefined&&origin!=='http://'+host)||req.headers['sec-fetch-site']==='cross-site')throw fail(403,'FOREIGN_ORIGIN','Only this game page may call the PC host.');
   if(req.method==='POST'&&origin!=='http://'+host)throw fail(403,'ORIGIN_REQUIRED','A same-origin request is required.');
   if(!req.url?.startsWith('/')||req.url.startsWith('//')||req.url.length>2048)throw fail(400,'INVALID_PATH','Invalid request path.');
   let pathname;try{pathname=decodeURIComponent(req.url.split('?')[0]);}catch{throw fail(400,'INVALID_PATH','Invalid request path.');}
   if(pathname.includes('\\')||pathname.includes('\0')||pathname.split('/').includes('..'))throw fail(403,'INVALID_PATH','That path is not available.');
   if(pathname==='/api/pair'&&req.method==='POST'){
    if(Date.now()-attemptWindow>60000){attemptWindow=Date.now();attempts=0;}
    if(++attempts>8)throw fail(429,'PAIR_RATE_LIMIT','Too many pairing attempts. Wait a minute and use the code on the PC.');
    const body=await requestJSON(req,1024);
    if(!exactKeys(body,['code'])||typeof body.code!=='string'||!equalSecret(body.code.replace(/[ -]/g,'').toUpperCase(),pairCode))throw fail(401,'PAIR_FAILED','That pairing code does not match the PC window.');
    if(tokens.size>=32)throw fail(429,'PAIR_LIMIT','This host already has 32 paired sessions. Restart it to clear them.');
    const token=randomBytes(32).toString('base64url');tokens.add(token);json(res,200,{token});return;
   }
   if(pathname==='/api/host-info'&&req.method==='GET'){
    // Discovery must work even while Ollama is offline or still loading. A
    // missing upstream must never look like an ordinary mobile-hosted game.
    json(res,200,{hosted:true,modelId,available:null,ready:null,loaded:null,requiresPairing:true,
     contextTokens:PC_LIMITS.contextTokens,defaultContextTokens:PC_LIMITS.defaultContextTokens,maxContextTokens:PC_LIMITS.maxContextTokens,
     maxOutputTokens:PC_LIMITS.maxOutputTokens,maxPromptChars:PC_LIMITS.maxPromptChars});return;
   }
   if(pathname.startsWith('/api/')){
    const authorization=req.headers.authorization;
    if(typeof authorization!=='string'||!authorization.startsWith('Bearer ')||!tokens.has(authorization.slice(7)))throw fail(401,'PAIR_REQUIRED','Pair this browser with the code shown on the PC.');
    if(pathname==='/api/dm/status'&&req.method==='GET'){
     timer=setTimeout(()=>controller.abort(new Error('Status timeout')),options.statusTimeoutMs??4000);
     json(res,200,await modelStatus(controller.signal));return;
    }
    if(pathname==='/api/dm/generate'&&req.method==='POST'){
     const body=await requestJSON(req);const request=generationRequest(body,modelId);
     if(activeGeneration)throw fail(429,'HOST_BUSY','The PC is already generating an answer. Wait for it to finish or cancel that request.');
     activeGeneration=true;
     try{
      timer=setTimeout(()=>controller.abort(new Error('Generation timeout')),options.inferenceTimeoutMs??180000);
      const status=await modelStatus(controller.signal);
      if(!status.ready)throw fail(503,'MODEL_NOT_READY',status.error);
      const reply=await responseJSON(await upstream('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request.payload)},controller.signal));
      const text=reply?.message?.content;
      if(reply.model!==modelId)throw fail(502,'MODEL_MISMATCH','Ollama answered with a different model than the selected local profile.');
      if(reply.done!==true||typeof text!=='string'||!text.trim()||text.length>16384||reply.message.tool_calls?.length)throw fail(502,'INVALID_MODEL_OUTPUT','The PC model did not return a complete text answer.');
      const count=value=>Number.isSafeInteger(value)&&value>=0?value:null;
      const ms=value=>Number.isFinite(value)&&value>=0?value/1000000:null;
      const prompt=count(reply.prompt_eval_count),completion=count(reply.eval_count);
      json(res,200,{text:text.trim(),modelId,digest:status.digest,ollamaVersion:status.ollamaVersion,finishReason:typeof reply.done_reason==='string'?reply.done_reason:null,
       usage:{prompt_tokens:prompt,completion_tokens:completion,total_tokens:prompt!==null&&completion!==null?prompt+completion:null,
        loadDurationMs:ms(reply.load_duration),promptEvalDurationMs:ms(reply.prompt_eval_duration),evalDurationMs:ms(reply.eval_duration),totalDurationMs:ms(reply.total_duration)},
       appliedGeneration:{...request.appliedGeneration,returnedThinking:!!reply.message.thinking}});
     }finally{activeGeneration=false;}
     return;
    }
    throw fail(404,'NOT_FOUND','That API route is not available.');
   }
   if(!['GET','HEAD'].includes(req.method))throw fail(405,'METHOD_NOT_ALLOWED','Use GET for game assets.');
   const asset=pathname==='/'?'index.html':pathname.slice(1);
   if(!assets.has(asset))throw fail(404,'NOT_FOUND','That game asset is not available.');
   const rootReal=await realpath(root);let fileReal;
   try{fileReal=await realpath(path.join(rootReal,asset));}catch{throw fail(404,'NOT_FOUND','That game asset is not available.');}
   const relative=path.relative(rootReal,fileReal);
   if(relative.startsWith('..')||path.isAbsolute(relative))throw fail(403,'INVALID_PATH','That path is not available.');
   const info=await stat(fileReal);if(!info.isFile()||info.size>4*1024*1024)throw fail(404,'NOT_FOUND','That game asset is not available.');
   const data=req.method==='HEAD'?null:await readFile(fileReal);
   res.writeHead(200,{'Content-Type':mime[path.extname(asset)]||'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-cache'});res.end(data);
  }catch(error){
   if(!res.destroyed){const aborted=controller.signal.aborted;json(res,aborted?504:error.status??500,{error:aborted?'The PC request timed out or was cancelled.':error.status?error.message:'The PC host could not complete this request.',code:aborted?'REQUEST_TIMEOUT':error.code??'HOST_ERROR'});}
  }finally{clearTimeout(timer);res.off('close',onClose);req.off('aborted',onClose);}
 });
 server.headersTimeout=10000;server.requestTimeout=15000;server.keepAliveTimeout=5000;server.maxHeadersCount=32;
 return {server,pairCode,modelId,lan,root,
  async listen(){await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,bindAddress,()=>{server.off('error',reject);resolve();});});return server.address();},
  async close(){server.closeAllConnections();await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));},
  urls(){const listeningPort=server.address()?.port??port;return [...allowedIPs].map(ip=>'http://'+ip+':'+listeningPort);}
 };
}

async function ensureModel(modelId){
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
async function main(){
 if(Number(process.versions.node.split('.')[0])<22)throw new Error('Install Node.js 22 or newer: https://nodejs.org/en/download');
 const args=process.argv.slice(2);const options={};let pull=false;
 for(let i=0;i<args.length;i++){
  if(args[i]==='--lan')options.lan=true;
  else if(args[i]==='--pull')pull=true;
  else if(args[i]==='--model')options.modelId=args[++i];
  else if(args[i]==='--dist')options.root=path.join(repositoryRoot,'dist');
  else if(args[i]==='--port')options.port=Number(args[++i]);
  else if(args[i]==='--help'){process.stdout.write('node pc-host/server.mjs [--lan] [--pull] [--model '+PC_MODELS.join('|')+'] [--dist] [--port 8787]\nWithout --lan only this PC can connect. --pull downloads missing local weights once. The official-text tag is a separately provisioned development package.\n');return;}
  else throw new Error('Unknown option: '+args[i]);
 }
 const host=createPCHost(options);
 if(pull)await ensureModel(host.modelId);
 await host.listen();
 process.stdout.write('\nThe Unwritten Realms PC host\nModel: '+host.modelId+'\n'+(host.lan?'Private Wi-Fi mode: keep this PC and phone on the same trusted network.\n':'This PC only. Add --lan to allow your phone on private Wi-Fi.\n'));
 for(const url of host.urls())process.stdout.write('Open '+url+'\n');
 if(host.lan&&host.urls().every(url=>url.includes('127.0.0.1')))process.stdout.write('A private LAN address could not be listed. Run ipconfig on Windows and use the Wi-Fi IPv4 address with this port.\n');
 process.stdout.write('Pairing code: '+host.pairCode.slice(0,4)+'-'+host.pairCode.slice(4)+'\nKeep this window open. Ctrl+C stops the host and invalidates paired sessions.\n');
 const stop=async()=>{await host.close();process.exit(0);};process.once('SIGINT',stop);process.once('SIGTERM',stop);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(error=>{process.stderr.write('PC host: '+error.message+'\n');process.exitCode=1;});
