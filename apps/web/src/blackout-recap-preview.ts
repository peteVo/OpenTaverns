import { useEffect,useState } from 'react';
import { partyHistoryOn } from './history-flags';

export const blackoutRecapBuild = partyHistoryOn(import.meta.env.VITE_BLACKOUT_RECAP_PREVIEW);
export function useBlackoutRecapAccess(){
  const [enabled,setEnabled]=useState(false);
  useEffect(()=>{
    if(!blackoutRecapBuild)return;
    const controller=new AbortController();
    fetch('/api/previews/blackout-recap',{cache:'no-store',mode:'same-origin',credentials:'omit',redirect:'error',signal:controller.signal})
      .then(async r=>r.ok&&(await r.json())?.enabled===true)
      .then(value=>{if(!controller.signal.aborted)setEnabled(value);})
      .catch(()=>{if(!controller.signal.aborted)setEnabled(false);});
    return ()=>controller.abort();
  },[]);
  return enabled;
}
