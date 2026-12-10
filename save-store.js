// localStorage replaces each value atomically. Commit the authoritative save
// before publishing a turn in the UI; a quota error must not become lost history.
import {MAX_SAVE_CHARACTERS} from './world-memory.js';
export function commitSave(storage,next,{key,undoKey,previous}={}) {
  if(!storage||typeof storage.setItem!=='function')return {ok:false,error:'Browser storage is unavailable.'};
  try {
    const serialized=JSON.stringify(next);
    if(serialized.length>MAX_SAVE_CHARACTERS)return {ok:false,error:'The adventure has reached this storage format’s size limit; export a backup.'};
    storage.setItem(key,serialized);
  } catch(error) {
    return {ok:false,error:String(error?.message||error||'Could not save.')};
  }
  let undoSaved=null;
  if(previous!==undefined&&undoKey){
    try{storage.setItem(undoKey,JSON.stringify(previous));undoSaved=true;}
    catch{
      undoSaved=false;
      // Never offer an older, misleading undo snapshot after a failed write.
      try{storage.removeItem(undoKey);}catch{}
    }
  }
  return {ok:true,undoSaved};
}
