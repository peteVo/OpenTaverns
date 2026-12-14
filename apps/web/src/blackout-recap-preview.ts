import { useEffect,useState } from 'react';

export const blackoutRecapBuild = import.meta.env.VITE_BLACKOUT_RECAP_PREVIEW==='1' && import.meta.env.VITE_GAME_NIGHT_PREVIEW==='1';
export function useBlackoutRecapAccess(){
  const [enabled,setEnabled]=useState(false);
  useEffect(()=>{
    if(!blackoutRecapBuild||location.hostname!=='127.0.0.1')return;
    const controller=new AbortController();
    fetch('/api/previews/blackout-recap',{cache:'no-store',mode:'same-origin',credentials:'omit',redirect:'error',signal:controller.signal})
      .then(async r=>r.ok&&(await r.json())?.enabled===true)
      .then(value=>{if(!controller.signal.aborted)setEnabled(value);})
      .catch(()=>{if(!controller.signal.aborted)setEnabled(false);});
    return ()=>controller.abort();
  },[]);
  return enabled;
}
