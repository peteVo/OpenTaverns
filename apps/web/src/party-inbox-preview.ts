import {useEffect,useState} from 'react';
export const partyInboxBuild=import.meta.env.VITE_PARTY_INBOX_PREVIEW==='1';
export const partyInboxLabel={en:'Party inbox',de:'Postfach des Spieleabends',vi:'Hộp thư của nhóm'};
export function usePartyInboxAccess(){
  const [enabled,setEnabled]=useState<boolean|null>(partyInboxBuild?null:false);
  useEffect(()=>{
    if(!partyInboxBuild)return;
    const controller=new AbortController();
    void fetch('/api/previews/party-inbox',{credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal})
      .then(async r=>r.ok&&(await r.json())?.enabled===true)
      .then(ok=>{if(!controller.signal.aborted)setEnabled(ok);})
      .catch(()=>{if(!controller.signal.aborted)setEnabled(false);});
    return ()=>controller.abort();
  },[]);
  return enabled;
}
