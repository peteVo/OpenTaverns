import './pwa-shell.css';
// Only the public shelf may opt into this static fallback. No cookie, URL
// credential, game state, notification permission or app storage is consulted.
type InstallPrompt = Event & {prompt:()=>Promise<void>};
const script=new URL('/ot-offline-sw.js',location.origin).href;
const shelf=()=>location.pathname==='/'&&!location.search;
const ours=(r:ServiceWorkerRegistration)=>[r.active,r.waiting,r.installing].some(w=>w?.scriptURL===script);
const langs={
 en:{install:'Install OpenTaverns',update:'Apply shelf update', applying:'Applying shelf update…', updated:'Offline shelf updated.', failed:'The shelf update did not finish. You can try again when it is offered.',tools:'App options',help:'How to install',instructions:'Look for Install or Add to Home Screen in your browser’s menu. If neither appears, keep using OpenTaverns in your browser.',online:'Live games need a connection.'},
 de:{install:'OpenTaverns installieren',update:'Spieleregal aktualisieren', applying:'Spieleregal wird aktualisiert…', updated:'Das Offline-Spieleregal wurde aktualisiert.', failed:'Die Aktualisierung wurde nicht abgeschlossen. Versuche es erneut, sobald sie angeboten wird.',tools:'App-Optionen',help:'So installierst du die App',instructions:'Suche im Browsermenü nach „Installieren“ oder „Zum Startbildschirm hinzufügen“. Falls beides fehlt, kannst du OpenTaverns weiter im Browser nutzen.',online:'Für Live-Spiele brauchst du eine Internetverbindung.'},
 vi:{install:'Cài OpenTaverns',update:'Cập nhật kệ trò chơi', applying:'Đang cập nhật kệ trò chơi…', updated:'Đã cập nhật kệ trò chơi ngoại tuyến.', failed:'Chưa cập nhật xong. Hãy thử lại khi bản cập nhật xuất hiện.',tools:'Tùy chọn ứng dụng',help:'Cách cài đặt',instructions:'Tìm mục Cài đặt hoặc Thêm vào màn hình chính trong trình đơn của trình duyệt. Nếu không thấy, bạn vẫn có thể dùng OpenTaverns trong trình duyệt.',online:'Cần kết nối mạng để chơi trực tuyến.'},
};
function locale(){
 const lang=document.querySelector('main[lang]')?.getAttribute('lang')||document.documentElement.lang;
 return lang==='de'||lang==='vi'?lang:'en';
}
async function boot(){
 if(window.top!==window||!('serviceWorker' in navigator)||!window.isSecureContext)return;
 const pwaDisabled=import.meta.env.VITE_DISABLE_PWA_SHELL==='1'||import.meta.env.VITE_PWA_SHELL==='0';
 if(pwaDisabled){
   const old=await navigator.serviceWorker.getRegistration('/');
   if(old&&!ours(old))return;
   if(old)await old.unregister();
   // A previous rollback may have been interrupted after unregistering.
   // Clear only our static cache namespace, never another root worker's data.
   if((old||shelf())&&'caches' in window)
     for(const name of await caches.keys())if(name.startsWith('opentaverns:neutral-shell:'))await caches.delete(name);
   return;
 }
 if(!shelf())return;
 // Retain the normal manifest for the non-preview build.
 const manifest=document.querySelector<HTMLLinkElement>('link[rel=manifest]');
 if(manifest)manifest.href='/pwa/club.webmanifest';
 let prompt:InstallPrompt|undefined, waiting:ServiceWorker|undefined;
 let applying:ServiceWorker|undefined, updateStatus:'applying'|'updated'|'failed'|undefined;
 const status=document.createElement('p');
 status.className='pwa-shelf-status';status.setAttribute('role','status');status.tabIndex=-1;
 const standalone=window.matchMedia('(display-mode: standalone)');
 let installed=false, helpOpen=false;
 const tray=document.createElement('aside');
 tray.className='pwa-shelf-tools';
 function activeTheme(){
  return document.querySelector('main[data-theme]')?.getAttribute('data-theme')==='after-hours'?'after-hours':'daylight';
 }
 function render(){
  // The native toggle event is queued. A language render can replace the
  // disclosure first, so preserve the current DOM state synchronously.
  const previous=tray.querySelector('details');
  if(previous)helpOpen=previous.open;
  const statusFocused=document.activeElement===status;
  const t=langs[locale()];tray.lang=locale();tray.dataset.theme=activeTheme();tray.setAttribute('aria-label',t.tools);tray.replaceChildren();
   if(!shelf()){tray.remove();return;}
   function add(label:string,action:()=>void){
     const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;tray.append(b);
   }
   if(!installed&&!standalone.matches){
     if(prompt)add(t.install,()=>{
       const p=prompt;
       prompt=undefined;helpOpen=true;render();tray.querySelector('summary')?.focus();
       if(p){try{void p.prompt().catch(()=>{});}catch{/* Browser declined the prompt. */}}
     });
     else {
       const details=document.createElement('details'), summary=document.createElement('summary');
       details.open=helpOpen;summary.textContent=t.help;details.append(summary);
       for(const text of [t.instructions,t.online]){
         const p=document.createElement('p');p.textContent=text;details.append(p);
       }
       tray.append(details);
     }
   }
   if(waiting&&!applying)add(t.update,()=>{
     const worker=waiting;
     if(!worker)return;
     applying=worker;updateStatus='applying';render();status.focus();
     const failed=()=>{
       if(applying!==worker)return;
       applying=undefined;updateStatus='failed';
       if(waiting===worker&&worker.state==='redundant')waiting=undefined;
       render();
     };
     worker.addEventListener('statechange',()=>{if(worker.state==='redundant')failed();});
     try{worker.postMessage('activate-neutral-shell');}catch{failed();}
   });
   if(updateStatus)tray.append(status);
   if(tray.childElementCount){
     if(!tray.isConnected)document.body.append(tray);
     if(updateStatus&&status.textContent!==t[updateStatus])status.textContent=t[updateStatus];
     if(statusFocused&&status.isConnected)status.focus({preventScroll:true});
   }else tray.remove();
 }
 window.addEventListener('beforeinstallprompt',event=>{if(!shelf())return;event.preventDefault();prompt=event as InstallPrompt;render();});
 window.addEventListener('appinstalled',()=>{installed=true;prompt=undefined;render();});
 standalone.addEventListener('change',render);
 const registered=await navigator.serviceWorker.getRegistration('/');
 // Never replace another component's root-scope worker.
 if(registered&&!ours(registered))return;
 const reg=await navigator.serviceWorker.register('/ot-offline-sw.js',{scope:'/',updateViaCache:'none'});
 const update=()=>{waiting=reg.waiting??undefined;render();};
 update();
 reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',update));
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
   if(applying&&navigator.serviceWorker.controller===applying){
     applying=undefined;updateStatus='updated';
   }
   update();
 });
 window.addEventListener('popstate',render);
 const sync=()=>{if((tray.isConnected&&!shelf())||tray.lang!==locale()||tray.dataset.theme!==activeTheme()||(!tray.isConnected&&shelf()&&!installed&&!standalone.matches))render();};
 const observer=new MutationObserver(sync);
 observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 observer.observe(document.getElementById('root')!,{subtree:true,childList:true,attributes:true,attributeFilter:['data-theme']});
}
void boot().catch(()=>{/* Optional install/offline support must never impair a table. */});
