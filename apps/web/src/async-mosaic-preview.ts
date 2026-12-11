import {useEffect,useState} from 'react';
export const asyncMosaicBuild=import.meta.env.VITE_ASYNC_MOSAIC_PREVIEW==='1';
export const asyncMosaicLabel={en:'Mosaic by turns',de:'Mosaic zu unterschiedlichen Zeiten',vi:'Chơi Mosaic theo lượt'};
export function useAsyncMosaicAccess(){
  const [enabled,setEnabled]=useState<boolean|null>(asyncMosaicBuild?null:false);
  useEffect(()=>{
    if(!asyncMosaicBuild)return;
    const controller=new AbortController();
    void fetch('/api/previews/async-mosaic',{credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal})
      .then(async r=>r.ok&&(await r.json())?.enabled===true)
      .then(ok=>{if(!controller.signal.aborted)setEnabled(ok);})
      .catch(()=>{if(!controller.signal.aborted)setEnabled(false);});
    return ()=>controller.abort();
  },[]);
  return enabled;
}
