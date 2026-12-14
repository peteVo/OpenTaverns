import {useEffect,useState} from 'react';
export const starloomHistoryBuild=import.meta.env.VITE_STARLOOM_HISTORY_PREVIEW==='1'&&import.meta.env.VITE_GAME_NIGHT_PREVIEW==='1';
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
