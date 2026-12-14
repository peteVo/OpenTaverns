import { useEffect,useState } from 'react';
export const tidecallScorecardBuild=import.meta.env.VITE_TIDECALL_SCORECARD_PREVIEW==='1'&&import.meta.env.VITE_GAME_NIGHT_PREVIEW==='1';
export function useTidecallScorecardAccess(){
  const [enabled,setEnabled]=useState(false);
  useEffect(()=>{
    if(!tidecallScorecardBuild||location.hostname!=='127.0.0.1')return;
    const controller=new AbortController();
    fetch('/api/previews/tidecall-scorecard',{cache:'no-store',mode:'same-origin',credentials:'omit',redirect:'error',signal:controller.signal})
      .then(async r=>r.ok&&(await r.json())?.enabled===true)
      .then(value=>{if(!controller.signal.aborted)setEnabled(value);})
      .catch(()=>{if(!controller.signal.aborted)setEnabled(false);});
    return ()=>controller.abort();
  },[]);
  return enabled;
}
