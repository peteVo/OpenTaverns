import {useEffect,useState} from 'react';
export const mosaicReplayBuild=import.meta.env.VITE_MOSAIC_REPLAY_PREVIEW==='1';
export const mosaicReplayLabel={en:'Mosaic replays',de:'Mosaic-Wiederholungen',vi:'Xem lại ván Mosaic'};
export function useMosaicReplayAccess(){
  const [enabled,setEnabled]=useState<boolean|null>(mosaicReplayBuild?null:false);
  useEffect(()=>{
    if(!mosaicReplayBuild)return;
    const controller=new AbortController();
    void fetch('/api/previews/mosaic-replay',{credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal})
      .then(async r=>r.ok&&(await r.json())?.enabled===true)
      .then(ok=>{if(!controller.signal.aborted)setEnabled(ok);})
      .catch(()=>{if(!controller.signal.aborted)setEnabled(false);});
    return ()=>controller.abort();
  },[]);
  return enabled;
}
