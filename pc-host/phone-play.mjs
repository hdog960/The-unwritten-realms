// Windows convenience entry point for the isolated v0.12.2 playtest.
// All pairing, gameplay, concurrency and generation still use the stock host.
import {execFile,spawn} from 'node:child_process';
import {access} from 'node:fs/promises';
import {realpathSync} from 'node:fs';
import {networkInterfaces} from 'node:os';
import path from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {createPCHost} from './server.mjs';
import {createOllamaProvider,LOCAL_BASELINE} from './providers.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const port=8794;
const versionEndpoint='http://127.0.0.1:11434/api/version';

async function startOllama(){
  const location=process.env.LOCALAPPDATA;
  const app=location&&path.join(location,'Programs','Ollama','ollama app.exe');
  if(process.platform!=='win32'||!app||!await access(app).then(()=>true,()=>false))
    throw new Error('Open Ollama from the Windows Start menu, then open Play on MSI again.');
  await new Promise((resolve,reject)=>{
    const child=spawn(app,[],{cwd:path.dirname(app),detached:true,stdio:'ignore',
      env:{...process.env,OLLAMA_HOST:'127.0.0.1:11434',OLLAMA_NO_CLOUD:'1'}});
    child.once('error',()=>reject(new Error('Windows could not start Ollama. Open Ollama from Start and try again.')));
    child.once('spawn',()=>{child.unref();resolve();});
  });
}

// Only start the app when loopback explicitly refused the connection.
// A timeout or a different service on that port is not an invitation to start a second copy.
async function ollamaListening(request,starting=false){
  try{
    const response=await request(versionEndpoint,{redirect:'error',signal:AbortSignal.timeout(2500)});
    await response.body?.cancel();
    if(response.ok)return true;
    if(starting&&response.status===503)return false;
  }catch(error){
    if(error.cause?.code==='ECONNREFUSED'||starting&&(error.name==='TimeoutError'||error.cause?.code==='ECONNRESET'))return false;
  }
  throw new Error('Ollama did not respond normally. Let any other AI session finish and try again.');
}

export async function prepareModel({request=fetch,open=startOllama,sleep=wait,log=console.log}={}){
  log('Checking the local Qwen model...');
  if(!await ollamaListening(request)){
    log('Starting Ollama...');
    await open();
    const until=Date.now()+30000;
    for(let attempt=0;attempt<30;attempt++){
      await sleep(1000);
      if(await ollamaListening(request,true))break;
      if(attempt===29||Date.now()>=until)throw new Error('Ollama is still starting. Wait for it to open, then try Play on MSI again.');
    }
  }
  const provider=createOllamaProvider({pinBaseline:true,fetchImpl:request});
  const status=await provider.status(AbortSignal.timeout(8000));
  if(!status.ready){
    if(!status.available)throw new Error('Could not verify the installed '+LOCAL_BASELINE.modelId+' model. Check the Ollama app. No model was downloaded or replaced.');
    throw new Error(status.error+' Found Ollama '+(status.ollamaVersion||'unknown')+', '+(status.quantization||'unknown quantization')+'. No settings were changed.');
  }
  return status;
}

// Use Windows' redirected Desktop folder. Treat the target path as data, including spaces and quotes.
// Never overwrite an existing shortcut. The launcher also works when shortcut creation is blocked.
const shortcutCommand=`
$ErrorActionPreference = 'Stop'
$desktop = [Environment]::GetFolderPath('DesktopDirectory')
$file = Join-Path $desktop 'Unwritten Realms - Phone 0.12.2.lnk'
$shell = New-Object -ComObject WScript.Shell
if (Test-Path -LiteralPath $file) {
  if ($shell.CreateShortcut($file).TargetPath -ne $env:REALMS_PLAY_FILE) { Write-Output 'different' }
  exit 0
}
$link = $shell.CreateShortcut($file)
$link.TargetPath = $env:REALMS_PLAY_FILE
$link.WorkingDirectory = Split-Path -LiteralPath $env:REALMS_PLAY_FILE
$link.Description = 'Play The Unwritten Realms on your phone over private Wi-Fi'
$link.Save()
Write-Output 'created'
`;
async function desktopShortcut(){
  if(process.platform!=='win32')return;
  try{
    const powershell=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
    const {stdout}=await promisify(execFile)(powershell,['-NoProfile','-NonInteractive','-Command',shortcutCommand],
      {windowsHide:true,timeout:8000,env:{...process.env,REALMS_PLAY_FILE:path.join(root,'Play on MSI.cmd')}});
    if(stdout.trim()==='created')console.log('Desktop shortcut created: Unwritten Realms - Phone 0.12.2');
    if(stdout.trim()==='different')console.log('An older desktop shortcut was left alone. Keep using Play on MSI in this folder.');
  }catch{
    console.log('Desktop shortcut unavailable. Next time, open Play on MSI in this folder.');
  }
}

export function phoneAddresses(urls,adapters=networkInterfaces()){
  const wifi=new Set(Object.entries(adapters).filter(([name])=>/wi[ -]?fi|wlan|wireless/i.test(name))
    .flatMap(([,rows])=>(rows||[]).map(row=>row.address)));
  return urls.filter(url=>!new URL(url).hostname.startsWith('127.'))
    .sort((a,b)=>Number(wifi.has(new URL(b).hostname))-Number(wifi.has(new URL(a).hostname)));
}

export async function play({request=fetch,log=console.log,shortcut=desktopShortcut,listenPort=port,adapters}={}){
  const host=createPCHost({lan:true,port:listenPort,pinBaseline:true,fetchImpl:request});
  if(!phoneAddresses(host.urls(),adapters).length)throw new Error('Connect the MSI to your home network and open Play on MSI again.');
  const status=await prepareModel({request,log});
  try{await host.listen();}
  catch(error){
    if(error.code==='EADDRINUSE')throw new Error('Port '+listenPort+' is already in use. Check for an open phone playtest window and use its pairing code. The existing service was left running.');
    throw error;
  }
  const links=phoneAddresses(host.urls(),adapters);
  await shortcut();
  log('\nREADY FOR YOUR PHONE   |   '+status.modelId+'   |   '+status.quantization);
  log('1. Connect your iPhone to this same private Wi-Fi.');
  log('2. Open Safari and go to   '+links[0]);
  for(const address of links.slice(1))log('   Other network address   '+address);
  log('3. Under Narrator, enter   '+host.pairCode.slice(0,4)+'-'+host.pairCode.slice(4));
  log('   Tap Connect PC narrator. Keep the pairing code private.');
  log('\nKeep the MSI awake. Close this window when finished playing.');
  log('Use only one AI session at a time. Leave port 8793 for the earlier game.');
  return host;
}

function isEntryPoint(){
  if(typeof import.meta.main==='boolean')return import.meta.main;
  if(!process.argv[1])return false;
  try{
    const main=realpathSync.native(process.argv[1]),self=realpathSync.native(fileURLToPath(import.meta.url));
    return process.platform==='win32'?main.toLowerCase()===self.toLowerCase():main===self;
  }catch{return false;}
}
if(isEntryPoint()){
  play().then(host=>{
    const stop=async()=>{await host.close();process.exit(0);};
    process.once('SIGINT',stop);
    process.once('SIGTERM',stop);
  }).catch(error=>{
    console.error('\nCould not start the phone playtest. '+error.message);
    process.exitCode=1;
  });
}
