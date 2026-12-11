import './pwa-shell.css';
// Only the public shelf may opt into this static fallback. No cookie, URL
// credential, game state, notification permission or app storage is consulted.
type InstallPrompt = Event & {prompt:()=>Promise<void>};
const script=new URL('/ot-offline-sw.js',location.origin).href;
const shelf=()=>location.pathname==='/'&&!location.search;
const ours=(r:ServiceWorkerRegistration)=>[r.active,r.waiting,r.installing].some(w=>w?.scriptURL===script);
const langs={
 en:{install:'Install OpenTaverns',update:'Apply shelf update',tools:'App options'},
 de:{install:'OpenTaverns installieren',update:'Spieleregal aktualisieren',tools:'App-Optionen'},
 vi:{install:'Cài OpenTaverns',update:'Cập nhật kệ trò chơi',tools:'Tùy chọn ứng dụng'},
};
function locale(){
 const lang=document.querySelector('main[lang]')?.getAttribute('lang')||document.documentElement.lang;
 return lang==='de'||lang==='vi'?lang:'en';
}
async function boot(){
 if(!('serviceWorker' in navigator)||!window.isSecureContext)return;
 if(import.meta.env.VITE_PWA_SHELL!=='1'){
   const old=await navigator.serviceWorker.getRegistration('/');
   if(old&&ours(old)) {
     await old.unregister();
     if('caches' in window)for(const name of await caches.keys())if(name.startsWith('opentaverns:neutral-shell:'))await caches.delete(name);
   }
   return;
 }
 if(!shelf())return;
 // Retain the normal manifest for the non-preview build.
 const manifest=document.querySelector<HTMLLinkElement>('link[rel=manifest]');
 if(manifest)manifest.href='/pwa/club.webmanifest';
 let prompt:InstallPrompt|undefined, waiting:ServiceWorker|undefined;
 const tray=document.createElement('aside');
 tray.className='pwa-shelf-tools';
 function render(){
   const t=langs[locale()];tray.lang=locale();tray.setAttribute('aria-label',t.tools);tray.replaceChildren();
   if(!shelf()){tray.remove();return;}
   function add(label:string,action:()=>void){
     const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;tray.append(b);
   }
   if(prompt)add(t.install,()=>{const p=prompt;prompt=undefined;render();void p?.prompt().catch(()=>{});});
   if(waiting)add(t.update,()=>{const w=waiting;waiting=undefined;render();w?.postMessage('activate-neutral-shell');});
   if(tray.childElementCount)document.body.append(tray);else tray.remove();
 }
 window.addEventListener('beforeinstallprompt',event=>{if(!shelf())return;event.preventDefault();prompt=event as InstallPrompt;render();});
 window.addEventListener('appinstalled',()=>{prompt=undefined;render();});
 const registered=await navigator.serviceWorker.getRegistration('/');
 // Never replace another component's root-scope worker.
 if(registered&&!ours(registered))return;
 const reg=await navigator.serviceWorker.register('/ot-offline-sw.js',{scope:'/',updateViaCache:'none'});
 const update=()=>{waiting=reg.waiting??undefined;render();};
 update();
 reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',update));
 navigator.serviceWorker.addEventListener('controllerchange',update);
 window.addEventListener('popstate',render);
 new MutationObserver(()=>{if(tray.isConnected&&(!shelf()||tray.lang!==locale()))render();}).observe(document.getElementById('root')!,{subtree:true,attributes:true,attributeFilter:['lang'],childList:true});
}
void boot().catch(()=>{/* Optional install/offline support must never impair a table. */});
