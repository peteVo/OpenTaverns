import { useEffect,useState } from 'react';
import { partyHistoryOn } from './history-flags';
export const tidecallScorecardBuild=partyHistoryOn(import.meta.env.VITE_TIDECALL_SCORECARD_PREVIEW);
export function useTidecallScorecardAccess(){
  const [enabled,setEnabled]=useState(false);
  useEffect(()=>{
    if(!tidecallScorecardBuild)return;
    const controller=new AbortController();
    fetch('/api/previews/tidecall-scorecard',{cache:'no-store',mode:'same-origin',credentials:'omit',redirect:'error',signal:controller.signal})
      .then(async r=>r.ok&&(await r.json())?.enabled===true)
      .then(value=>{if(!controller.signal.aborted)setEnabled(value);})
      .catch(()=>{if(!controller.signal.aborted)setEnabled(false);});
    return ()=>controller.abort();
  },[]);
  return enabled;
}
