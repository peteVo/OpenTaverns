import {useEffect,useState} from 'react';
import {partyHistoryOn} from './history-flags';
export const starloomHistoryBuild=partyHistoryOn(import.meta.env.VITE_STARLOOM_HISTORY_PREVIEW);
export const starloomHistoryLabel={en:'Starloom replays',de:'Starloom-Wiederholungen',vi:'Xem lại ván Starloom'};
export function useStarloomHistoryAccess(){
  const [enabled,setEnabled]=useState<boolean|null>(starloomHistoryBuild?null:false);
  useEffect(()=>{
    if(!starloomHistoryBuild)return;
    const controller=new AbortController();
    fetch('/api/previews/starloom-history',{mode:'same-origin',credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal})
      .then(async r=>r.ok&&(await r.json())?.enabled===true)
      .then(value=>{if(!controller.signal.aborted)setEnabled(value);})
      .catch(()=>{if(!controller.signal.aborted)setEnabled(false);});
    return ()=>controller.abort();
  },[]);
  return enabled;
}
