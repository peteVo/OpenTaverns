import {useEffect,useState} from 'react';
import {partyHistoryOn} from './history-flags';

export const nightTransitHistoryBuild=partyHistoryOn(import.meta.env.VITE_NIGHT_TRANSIT_HISTORY_PREVIEW);
export const nightTransitHistoryLabel={en:'Night Transit history',de:'Night-Transit-Verlauf',vi:'Lịch sử Night Transit'};

export function useNightTransitHistoryAccess(){
 const [enabled,setEnabled]=useState<boolean|null>(nightTransitHistoryBuild?null:false);
 useEffect(()=>{
  if(!nightTransitHistoryBuild)return;
  const controller=new AbortController();
  const timer=window.setTimeout(()=>{if(!controller.signal.aborted){setEnabled(false);controller.abort();}},3000);
  void fetch('/api/previews/night-transit-history',{credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal})
   .then(async r=>r.ok&&(await r.json()).enabled===true)
   .then(value=>{if(!controller.signal.aborted)setEnabled(value);})
   .catch(()=>{if(!controller.signal.aborted)setEnabled(false);}).finally(()=>clearTimeout(timer));
  return ()=>{clearTimeout(timer);controller.abort();};
 },[]);
 return enabled;
}
