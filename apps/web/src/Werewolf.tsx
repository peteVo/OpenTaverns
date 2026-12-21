import { ClubLobby, type LobbyOptions } from './ClubLobby';
import { CopyInviteButton } from './InvitationCopy';
import { ClubWordmark, useClubPreferences } from './ClubPreferences';
import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { composition, defaultSettings, roleDefinitions, roles, type Action, type Prompt, type Role, type Settings, type View } from '@opentaverns/werewolf/client';
import { werewolfPresets } from '@opentaverns/game-catalog/presets';
import { RulesSheet } from './Rules';
import { werewolfSetupText } from './werewolf-setup-text';
import './werewolf.css';
type Room={partyId?:string;code:string;matchId:string;inviteUrl:string;host:string;hostName:string;hostOnly:boolean;isHost:boolean;self:string|null;spectator:boolean;seats:{id:string;name:string;connected:boolean;bot:boolean}[];game:View|null;werewolfSettings?:Settings;deadlineAt:number|null};
type Props={room:Room;connected:boolean;send:(action:Action)=>void;start:()=>Promise<void>;rematch:()=>void;manageBot:(id?:string)=>Promise<void>;configure:(settings:Settings)=>Promise<void>;clubLobby?:LobbyOptions;error:string};
export function RoleIllustration({role}:{role:Role}){
  const art:Record<Role,React.ReactNode>={
    'Simple Villager':<><path d="M24 68 60 36l36 32v39H24zM35 59V32h12v17"/><path d="M51 107V77h18v30M32 72h12v14H32M78 72h12v14H78"/></>,
    Werewolf:<><path d="m25 32 20 12 15-10 15 10 20-12-8 52-27 25-27-25z"/><path d="m36 64 14 6m34-6-14 6M51 84h18l-9 9zM49 102l11-9 11 9"/></>,
    Seer:<><circle cx="60" cy="65" r="30"/><path d="M24 65q36-35 72 0-36 35-72 0zM60 12v16M60 102v16M10 65h13M97 65h13"/><circle cx="60" cy="65" r="9"/></>,
    Witch:<><path d="M24 65h38l-6 40H30zM31 54l18-24 14 24zM43 28V13M33 17h20M75 70V44h15v26l14 20q5 17-22 17T60 90zM77 87h18"/></>,
    Hunter:<><path d="M30 21q66 39 0 78M30 21v78M18 60h81l-14-11m14 11-14 11M37 43l24 17-24 17"/><path d="m78 94 6-9 10 5-7 9z"/></>,
    Cupid:<><path d="M60 95 27 67C4 42 34 22 60 45c26-23 56-3 33 22zM18 102l84-82m-16 0h16v16M20 87l13 13"/></>,
    'Little Girl':<><path d="M20 28h80v82H20zM20 57h80M60 28v82M34 13h52"/><circle cx="48" cy="66" r="9"/><path d="m34 104 5-22h18l8 22M40 104v12m16-12v12"/></>,
    Thief:<><path d="M30 25h60v15H30zM35 40v49h50V40M33 67h18m18 0h18M24 112q36-38 72 0"/><circle cx="86" cy="23" r="11"/><path d="M76 29 58 49l5 5m3-15 5 5"/></>
    ,Defender:<><path d="M24 30 60 16l36 14v34q-2 27-36 45Q26 91 24 64z"/><path d="m40 58 20-17 20 17v26H40zM54 84V66h12v18"/></>
    ,'Village Idiot':<><path d="M34 35 25 19l24 12 12-19 12 19 24-12-10 27M30 44h60v43q-30 26-60 0z"/><path d="M40 60h9m22 0h9M46 85q14 10 28-3M28 115q32-32 64 0"/></>
  };
  return <svg className="ww-role-art" viewBox="0 0 120 130" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" aria-hidden="true"><path className="ww-art-halo" d="M8 118V54a52 52 0 0 1 104 0v64"/>{art[role]}</svg>;
}
function describeDecision(action:Action,name:(id:string)=>string){switch(action.type){case 'WOLF_CHOICE':return action.target?'Pack intention: '+name(action.target):'Pack intention: no victim';case 'SEER_CHOICE':return action.target?'Investigate '+name(action.target):'No investigation';case 'DEFENDER_CHOICE':return action.target?'Protect '+name(action.target):'No protection';case 'WITCH_CHOICE':return (action.heal?'Heal the wolf victim':'No healing')+'; '+(action.poison?'poison '+name(action.poison):'no poison');case 'CUPID_CHOICE':return 'Link '+action.players.map(name).join(' and ');case 'THIEF_CHOICE':return action.choice===null?'Keep Thief':'Take spare card '+(action.choice+1);case 'PEEK':return action.peek?'Risk a glimpse':'Stay asleep';case 'REACTION_CHOICE':return action.target?'Final choice: '+name(action.target):'No choice';default:return '';}}
function House({alive}:{alive:boolean}){return <svg viewBox="0 0 50 58" aria-hidden="true"><path d="M5 25 25 7l20 18v28H5z"/><path d="M12 18V7h7v6"/><path className={alive?'ww-lit-window':'ww-dark-window'} d="M18 29h14v15H18z"/><path d="M25 29v15M18 36h14"/></svg>;}
function Village({view,targets,onPick,selection}:{view:View;targets:string[];onPick:(id:string)=>void;selection:string[]}){
  const count=view.players.length,outer=count>12?Math.ceil(count*2/3):count;
  return <section className={`ww-village ${count>12?'ww-crowded':''}`} aria-label="Village seats"><div className="ww-square" aria-hidden="true"><span>{view.phase==='NIGHT'?'☾':'☼'}</span><i/><small>{view.players.filter(p=>p.alive).length} WINDOWS LIT</small></div>{view.players.map((p,i)=>{const inner=i>=outer;const n=inner?count-outer:outer;const angle=(inner?i-outer:i)*Math.PI*2/n-Math.PI/2;const radius=inner?20:42;return <button key={p.id} className={`ww-house ${p.alive?'':'ww-house-dead'} ${selection.includes(p.id)?'ww-house-selected':''}`} style={{left:`${50+Math.cos(angle)*radius}%`,top:`${50+Math.sin(angle)*radius}%`}} disabled={!targets.includes(p.id)} onClick={()=>onPick(p.id)} aria-label={`${p.name}, seat ${p.seat+1}, ${p.alive?'alive':'dead'}${p.id===view.sheriff?', Sheriff':''}${p.role?`, ${p.role}`:''}`} aria-pressed={selection.includes(p.id)} title={p.name}><span className="ww-seat-number">{String(p.seat+1).padStart(2,'0')}{p.id===view.sheriff?' · ★':''}</span><House alive={p.alive}/><b>{p.name}</b><small>{!p.alive?p.role||'Dead':p.connected?'Here':'Away'}</small></button>;})}</section>;
}
type Choice={targets:string[];heal:boolean;peek:boolean;thief:0|1|null};
function PrivatePrompt({room,prompt,send,onRules,retryError,pending=false}:{room:Room;prompt:Prompt;send:Props['send'];onRules:(id:string)=>void;retryError?:string;pending?:boolean}){
  const storage=`ww-choice:${room.code}:${room.matchId}:${room.self}:${prompt.window}`;
  const [choice,setChoice]=useState<Choice>(()=>{try{return JSON.parse(sessionStorage.getItem(storage)||'null')||{targets:[],heal:false,peek:false,thief:null};}catch{return{targets:[],heal:false,peek:false,thief:null};}});
  useEffect(()=>sessionStorage.setItem(storage,JSON.stringify(choice)),[choice,storage]);
  const name=(id:string|null)=>room.seats.find(p=>p.id===id)?.name||'No victim';
  function pick(id:string){setChoice(c=>({...c,targets:prompt.kind==='CUPID'?c.targets.includes(id)?c.targets.filter(t=>t!==id):[...c.targets,id].slice(-2):[id]}));}
  const footer=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(retryError)footer.current?.scrollIntoView({block:'nearest'});},[retryError]);
  function submit(){if(pending)return;const window=prompt.window;const target=choice.targets[0]||null;
    if(prompt.kind==='THIEF')send({type:'THIEF_CHOICE',window,choice:choice.thief});
    else if(prompt.kind==='CUPID')send({type:'CUPID_CHOICE',window,players:[choice.targets[0]!,choice.targets[1]!]});
    else if(prompt.kind==='LOVERS')send({type:'ACK_LOVERS',window});
    else if(prompt.kind==='DEFENDER')send({type:'DEFENDER_CHOICE',window,target});
    else if(prompt.kind==='SEER')send({type:'SEER_CHOICE',window,target});
    else if(prompt.kind==='WOLVES'&&room.game!.self!.role==='Little Girl')send({type:'PEEK',window,peek:choice.peek});
    else if(prompt.kind==='WOLVES')send({type:'WOLF_CHOICE',window,target});
    else if(prompt.kind==='WITCH')send({type:'WITCH_CHOICE',window,heal:choice.heal,poison:target});
    else if(prompt.kind==='SHERIFF_TIE')send({type:'SHERIFF_DECISION',window,target});
    else if(['HUNTER_SHOT','SHERIFF_SUCCESSION'].includes(prompt.kind))send({type:'REACTION_CHOICE',window,target});
    else send({type:'VOTE',window,target});
  }
  const title:Record<Prompt['kind'],string>={THIEF:'Two cards remain.',CUPID:'Choose two Lovers.',LOVERS:'A life linked to yours.',DEFENDER:'Which window will you shelter?',SEER:'Whose character will you read?',WOLVES:room.game!.self!.role==='Little Girl'?'A glimpse, at a risk.':'Choose together.',WITCH:'Two potions. One decision.',ROLE_REVEAL:'Your character is sealed.',SHERIFF_ELECTION:'Elect the Sheriff.',VILLAGE_VOTE:'Who does the village suspect?',SHERIFF_TIE:'The deciding voice.',HUNTER_SHOT:'Your final shot.',SHERIFF_SUCCESSION:'Pass on the office.'};
  if(prompt.locked)return <section className="ww-prompt"><span className="ww-kicker">SEALED / YOUR DECISION</span><h2>Your response is locked.</h2><p>It stays private until its window resolves. You may hide this area while you wait.</p></section>;
  const pack=prompt.pack;const ownPack=pack?.find(p=>p.player===room.self);
  const valid=prompt.kind==='CUPID'?choice.targets.length===2:prompt.kind==='THIEF'?choice.thief!==null||!prompt.choices!.every(r=>r==='Werewolf'):['SHERIFF_TIE','HUNTER_SHOT','SHERIFF_SUCCESSION'].includes(prompt.kind)?!!choice.targets[0]:true;
  return <section className="ww-prompt"><span className="ww-kicker">{room.game!.phase==='NIGHT'?'PRIVATE / ONLY YOUR DEVICE':'YOUR DECISION'}</span><h2>{title[prompt.kind]}</h2>{room.game!.phase==='NIGHT'&&room.game!.self!.lover&&<p>Your Lover: <b>{name(room.game!.self!.lover)}</b>. Their character remains private.</p>}
    {pack&&<div className="ww-pack"><h3>Your pack</h3>{pack.map(p=><p key={p.player}><b>{name(p.player)}</b><span>{p.submitted?name(p.target):'Choosing'}{p.locked?' · Locked':''}</span></p>)}<p>All wolves must agree. Disagreement gives no victim.</p></div>}
    {prompt.kind==='WITCH'&&<><p>Wolf victim: <b>{name(prompt.victim||null)}</b>.</p><label className="ww-check"><input type="checkbox" checked={choice.heal} disabled={!prompt.heal||!prompt.victim} onChange={e=>setChoice(c=>({...c,heal:e.target.checked}))}/>Use healing potion {prompt.heal?'':'(already used)'}</label><p>{prompt.poison?'Select a poison target below, or leave it unused.':'Your poison potion has been used.'}</p></>}
    {prompt.kind==='WOLVES'&&room.game!.self!.role==='Little Girl'?<><p>Peek for an uncertain group of possible wolves. Exposure has a one-in-three risk and makes you the wolf victim.</p><label className="ww-check"><input type="checkbox" checked={choice.peek} onChange={e=>setChoice(c=>({...c,peek:e.target.checked}))}/>Risk a glimpse</label></>:prompt.kind==='THIEF'?<div className="ww-thief-choices">{prompt.choices!.map((role,i)=><button key={i} aria-pressed={choice.thief===i} onClick={()=>setChoice(c=>({...c,thief:i as 0|1}))}><RoleIllustration role={role}/>{role}</button>)}<button aria-pressed={choice.thief===null} disabled={prompt.choices!.every(r=>r==='Werewolf')} onClick={()=>setChoice(c=>({...c,thief:null}))}>Keep Thief</button></div>:prompt.kind!=='LOVERS'&&<div className="ww-targets">{prompt.targets.filter(()=>prompt.kind!=='WITCH'||prompt.poison).map(id=><button key={id} aria-pressed={choice.targets.includes(id)} onClick={()=>pick(id)}>{name(id)}</button>)}{!['CUPID','HUNTER_SHOT','SHERIFF_SUCCESSION','SHERIFF_TIE'].includes(prompt.kind)&&<button aria-pressed={!choice.targets.length} onClick={()=>setChoice(c=>({...c,targets:[]}))}>{prompt.kind==='WITCH'?'No poison':prompt.kind==='SEER'?'No investigation':'No target'}</button>}</div>}
    <div className="ww-prompt-footer" ref={footer}>{retryError&&<p className="ww-retry-error" role="alert">{retryError}</p>}<button className="ww-primary" disabled={!valid} aria-disabled={pending||undefined} onClick={submit}>{prompt.kind==='WOLVES'&&pack?'Set pack intention':'Lock decision →'}</button>{ownPack?.submitted&&<button className="ww-primary" aria-disabled={pending||undefined} onClick={()=>{if(!pending)send({type:'WOLF_LOCK',window:prompt.window});}}>Lock pack response</button>}<button className="ww-text" onClick={()=>onRules(room.game!.self!.role.toLowerCase().replaceAll(' ','-'))}>What does my role do?</button></div>
  </section>;
}
function PrivateNotes({self,name}:{self:NonNullable<View['self']>;name:(id:string)=>string}){
  if(!self.lover&&!self.knowledge.length&&!self.glimpses.length)return null;
  return <section className="ww-knowledge">{self.lover&&<p>Your Lover: <b>{name(self.lover)}</b>. Character unknown.</p>}{self.knowledge.map(k=><p key={`${k.day}:${k.player}`}>Night {k.day}: {name(k.player)} — <b>{k.role}</b></p>)}{self.glimpses.map(k=><p key={k.day}>Night {k.day} glimpse: {k.players.map(name).join(', ')}. {k.caught?'You were discovered.':'A wolf was among these possibilities.'}</p>)}</section>;
}
function RoleReveal({room,send,onClose,onRules}:{room:Room;send:Props['send'];onClose:()=>void;onRules:(id:string)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);const [revealed,setRevealed]=useState(false);const self=room.game!.self!;
  useEffect(()=>{dialog.current?.showModal();},[]);
  return <dialog ref={dialog} className="ww-role-dialog" aria-label="Your private character" onClose={onClose}><button className="ww-close" aria-label="Hide role" onClick={()=>dialog.current?.close()}>Hide ×</button><span className="ww-kicker">SEALED / YOUR CHARACTER</span>{!revealed?<><div className="ww-seal" aria-hidden="true">☾</div><h2>A secret to keep.</h2><p>Reveal your character when only you can see the screen.</p><button className="ww-primary" onClick={()=>setRevealed(true)}>Reveal my role</button></>:<><RoleIllustration role={self.role}/><h2>{self.role}</h2><p>{roleDefinitions[self.role].summary}</p><p><b>{self.alignment==='WEREWOLVES'?'Your pack must eliminate every Villager.':'Help eliminate every Werewolf.'}</b>{self.lover?' A mixed-team Lover pair instead wins by surviving alone together. Your partner’s role stays unknown.':''}</p><PrivateNotes self={self} name={id=>room.seats.find(p=>p.id===id)?.name||id}/>{!self.confirmed&&room.game!.phase==='ROLE_REVEAL'?<button className="ww-primary" onClick={()=>{send({type:'CONFIRM_ROLE',window:self.prompt!.window});dialog.current?.close();}}>I understand →</button>:<button className="ww-primary" onClick={()=>dialog.current?.close()}>Hide my character</button>}<button className="ww-text" onClick={()=>onRules(self.role.toLowerCase().replaceAll(' ','-'))}>Character rules</button></>}</dialog>;
}
const privateRetryText={
  en:'Your decision was not locked. Review this prompt and try again.',
  de:'Deine Entscheidung wurde nicht gesperrt. Prüfe die Aufgabe und versuche es erneut.',
  vi:'Lựa chọn của bạn chưa được khóa. Hãy xem lại yêu cầu và thử lại.',
};

export default function Werewolf({room,connected,send:sendAction,start,rematch,manageBot,configure,clubLobby,error}:Props){
  const preferences=useClubPreferences();
  const view=room.game;const host=room.isHost;const [rulesSection,setRules]=useState<string|null>(null);const [role,setRole]=useState(false);const [openNight,setOpenNight]=useState<string|null>(null);const [history,setHistory]=useState(false);const [truthDay,setTruthDay]=useState(1);
  const [privateAttempt,setPrivateAttempt]=useState<{key:string;pending:boolean}|null>(null);
  useEffect(()=>{
    if(error||!connected)setPrivateAttempt(previous=>previous?.pending?{...previous,pending:false}:previous);
  },[error,connected]);
  function send(action:Action){setPrivateAttempt(null);sendAction(action);}
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  const [settings,setSettings]=useState<Settings>(room.werewolfSettings||defaultSettings);const [busy,setBusy]=useState(false);const [setupError,setSetupError]=useState('');
  const savedSettings = JSON.stringify(room.werewolfSettings ?? defaultSettings);
  useEffect(() => { setSettings(JSON.parse(savedSettings) as Settings); }, [savedSettings]);
  const header=<header className="ww-header"><a className="brand" href="/">OPEN<span>TAVERNS</span></a><span>WEREWOLF / {room.code}</span><button onClick={()=>setRules('overview')}>Rules</button></header>;
  const setup=composition(room.seats.length,settings);
  async function save(){setBusy(true);setSetupError('');try{await configure(settings);}catch(e){setSetupError((e as Error).message);}finally{setBusy(false);}}
  if (!view) {
    const mayConfigure = host && !busy && (clubLobby?.connected ?? true);
    const text = werewolfSetupText[clubLobby?.preferences.locale ?? 'en'];
    const setupForm = <>
      <div className="club-presets" role="group" aria-label="Presets">
        {werewolfPresets.map(preset => <button key={preset.id} type="button" className="club-button" disabled={!mayConfigure}
          onClick={() => { setSettings(current => ({ ...current, ...preset.settings })); }}
          title={preset.descriptions[clubLobby?.preferences.locale ?? 'en']}>
          {preset.labels[clubLobby?.preferences.locale ?? 'en']}
        </button>)}
      </div>
      <label>{text.ruleset}<select disabled={!mayConfigure} value={settings.ruleset} onChange={event => {
        const ruleset = event.target.value as Settings['ruleset'];
        setSettings(current => ({...current, ruleset, roles: setup.cards, revealDeaths: true}));
      }}>
        <option value="CLASSIC">{text.classic}</option>
        <option value="CLASSIC_PLUS">{text.plus}</option>
        <option value="CUSTOM">{text.custom}</option>
      </select></label>
      {settings.ruleset !== 'CUSTOM' ? <label>{text.composition}<select disabled={!mayConfigure} value={settings.preset}
        onChange={event => setSettings(current => ({...current, preset: event.target.value as Settings['preset']}))}>
        <option value="BASIC">{text.basic}</option>
        <option value="POWERS">{text.powers}</option>
      </select></label> : <div className={clubLobby ? 'club-setup-roles' : 'ww-role-builder'} lang="en">
        {roles.map(role => {
          const max = role === 'Werewolf' ? 4 : role === 'Simple Villager' ? 13 : 1;
          const count = settings.roles?.filter(card => card === role).length ?? 0;
          return <label key={role}><span>{role}<small>{roleDefinitions[role].summary}</small></span>
            <input disabled={!mayConfigure} type="number" min={0} max={max} value={count} onChange={event => {
              const nextCount = Math.max(0, Math.min(max, Math.trunc(Number(event.target.value)) || 0));
              setSettings(current => ({...current, roles: [...(current.roles ?? []).filter(card => card !== role), ...Array<Role>(nextCount).fill(role)]}));
            }}/>
          </label>;
        })}
      </div>}
      <div className={clubLobby ? 'club-composition' : 'ww-composition'} lang="en">
        {roles.filter(role => setup.cards.includes(role)).map(role => <span key={role}>{setup.cards.filter(card => card === role).length} × {role}</span>)}
      </div>
      <div className={clubLobby ? 'club-composition' : 'ww-guidance'}>
        <span>{text.villagePower} <b>{setup.villagePower}</b></span>
        <span>{text.packPower} <b>{setup.werewolfPower}</b></span>
        <span>{text.neutralComplexity} <b>{setup.neutralComplexity}</b></span>
        <span>{text.complexity} <b>{setup.complexity}</b></span>
      </div>
      {setup.warnings.map(message => <p lang="en" className={clubLobby ? 'club-setup-issue' : 'ww-setup-warning'} key={message}>{message}</p>)}
      {setup.errors.map(message => <p lang="en" className={clubLobby ? 'club-setup-issue' : 'ww-setup-error'} key={message}>{message}</p>)}
      <label>{text.pacing}<select disabled={!mayConfigure} value={settings.pacing} onChange={event => {
        const pacing = event.target.value as Settings['pacing'];
        setSettings(current => ({...current, pacing, nightSeconds: pacing === 'FAST' ? 15 : pacing === 'STANDARD' ? 30 : 60}));
      }}>
        <option value="RELAXED">{text.relaxed}</option>
        <option value="STANDARD">{text.standard}</option>
        <option value="FAST">{text.fast}</option>
      </select></label>
      <div className={clubLobby ? 'club-field-pair' : 'ww-timing'}>
        <label>{text.night}<input type="number" disabled={!mayConfigure} min={10} max={600} value={settings.nightSeconds}
          onChange={event => setSettings(current => ({...current, nightSeconds: Number(event.target.value)}))}/></label>
        <label>{text.discussion}<input type="number" disabled={!mayConfigure} min={0} max={3600} value={settings.discussionSeconds}
          onChange={event => setSettings(current => ({...current, discussionSeconds: Number(event.target.value)}))}/></label>
      </div>
      <label className="ww-check"><input type="checkbox" disabled={!mayConfigure} checked={settings.sheriff}
        onChange={event => setSettings(current => ({...current, sheriff: event.target.checked}))}/>{text.sheriff}</label>
      <label className="ww-check"><input type="checkbox" disabled={!mayConfigure || settings.ruleset === 'CLASSIC'} checked={settings.revealDeaths}
        onChange={event => setSettings(current => ({...current, revealDeaths: event.target.checked}))}/>{text.reveal}</label>
      {host && <button className={clubLobby ? 'club-button' : 'ww-primary'} disabled={!mayConfigure} onClick={() => void save()}>{busy ? text.saving : text.save}</button>}
      {setupError && <p role="alert" lang="en">{setupError}</p>}
    </>;
    if (clubLobby) {
      return <ClubLobby {...clubLobby} preferences={preferences} room={{...room, gameId: 'werewolf'}} error={error} start={start} manageBot={manageBot}
        settings={<div className="club-setup-fields">{setupForm}</div>} setupReady={!busy && setup.errors.length === 0 && JSON.stringify(settings) === savedSettings}/>;
    }
    return <main className="ww ww-lobby">{header}<section className="ww-lobby-intro"><div><span className="ww-kicker">A VILLAGE FOR 8–18 PEOPLE</span><h1>The windows glow.<br/>The village gathers.</h1><p>Familiar characters, hidden intentions. An automatic moderator keeps every night, vote and final reaction in order.</p><div className="ww-lobby-art" aria-hidden="true"><House alive/><House alive/><House alive/><span>☾</span></div></div><aside className="ww-invitation"><QRCodeSVG value={room.inviteUrl} size={140} marginSize={3} title="Scan to join Werewolf"/><code>{room.inviteUrl}</code><CopyInviteButton url={room.inviteUrl} label="Copy invitation"/></aside></section><div className="ww-lobby-body"><section><h2>At the village square <small>{room.seats.length}/18</small></h2><div className="ww-roster">{room.seats.map((p,i)=><div key={p.id}><span>{String(i+1).padStart(2,'0')}</span><b>{p.name}</b><small>{p.bot?'Bot':p.connected?'Here':'Away'}{p.id===room.host?' · Host':''}</small>{host&&!p.connected&&!p.bot&&p.id!==room.host&&<button onClick={()=>manageBot(p.id)}>Use bot</button>}</div>)}</div>{host&&<div className="ww-lobby-actions"><button disabled={room.seats.length>=18} onClick={()=>manageBot()}>Add bot ＋</button><button className="ww-primary" disabled={busy||setup.errors.length>0||room.seats.some(p=>!p.bot&&!p.connected)||JSON.stringify(settings)!==savedSettings} onClick={start}>Begin Werewolf →</button></div>}{host&&JSON.stringify(settings)!==savedSettings&&<p className="ww-setup-hint">Save your setup before starting.</p>}</section><section className="ww-setup"><span className="ww-kicker">THE CHARACTER POOL / PUBLIC SETUP</span><h2>Choose the gathering.</h2>{setupForm}</section></div>{error&&<p className="ww-error" role="alert">{error}</p>}{rulesSection&&<RulesSheet gameId="werewolf" section={rulesSection} onClose={()=>setRules(null)}/>}</main>;
  }
  const activeHeader=<header className="ww-header ww-game-header"><ClubWordmark/><span className="ww-game-title">Werewolf <em>/ {room.code}</em></span><button onClick={()=>setRules('overview')}>Rules</button><button type="button" className="ww-theme" aria-pressed={preferences.afterHours} aria-label="After Hours" onClick={preferences.toggleTheme}><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M13.5 2a8.8 8.8 0 1 0 8.4 12A9.9 9.9 0 0 1 13.5 2Z"/></svg><span>After Hours</span></button></header>;
  const self=view.self;const prompt=self?.prompt;const night=view.phase==='NIGHT';const name=(id:string)=>view.players.find(p=>p.id===id)?.name||id;const canPrivate=!!self;
  const nightKey=night&&self?`${room.code}:${room.matchId}:${self.id}:${view.day}`:null;
  const privateOpen=nightKey!==null&&openNight===nightKey;
  const privateWindow=nightKey&&prompt?`${nightKey}:${prompt.window}`:null;
  const ownPrivateAttempt=privateWindow!==null&&privateAttempt?.key===privateWindow;
  const nightPending=!connected||!!(ownPrivateAttempt&&privateAttempt?.pending);
  const retryError=ownPrivateAttempt&&error&&!prompt?.locked?privateRetryText[preferences.locale]:undefined;
  function sendNight(action:Action){
    if(nightPending||privateWindow===null)return;
    // A proposed pack target is editable; a lock in the same window is not.
    setPrivateAttempt({key:privateWindow,pending:action.type!=='WOLF_CHOICE'});
    sendAction(action);
  }

  const aliveCount=view.players.filter(p=>p.alive).length;const awayCount=view.players.filter(p=>!p.connected).length;
  const title=view.phase==='GAME_OVER'?view.outcome!.team==='NO_WINNER'?'No window remains lit.':view.outcome!.team==='LOVERS'?'Two lives, one ending.':view.outcome!.team==='VILLAGE'?'The village can rest.':'The pack holds the village.':night?'The village sleeps.':view.phase==='ROLE_REVEAL'?'A secret for each window.':view.phase==='DEATH_RESOLUTION'?'A final duty remains.':view.phase==='SHERIFF_ELECTION'?'Choose a public voice.':view.phase==='SHERIFF_TIE'?'The Sheriff must decide.':view.phase==='VILLAGE_VOTE'?'The village points together.':view.phase==='VOTE_RESULT'?'The votes are counted.':view.phase==='DAWN'?'The windows tell a story.':'Gather at the square.';
  return <main className={`ww ww-game ${night?'ww-night':'ww-day'}`} data-werewolf-theme={preferences.afterHours?'after-hours':'daylight'}>{activeHeader}<section className="ww-scene-heading"><div><span className="ww-kicker">{night?'NIGHT':'DAY'} {String(view.day).padStart(2,'0')} / {aliveCount} ALIVE</span><h1>{title}</h1><p>{view.history.at(-1)?.text}</p></div><div className="ww-scene-tools">{room.deadlineAt&&<span className="ww-clock">Window closes in {Math.max(0,Math.ceil((room.deadlineAt-now)/1000))}s</span>}{canPrivate&&<button onClick={()=>setRole(true)}>My sealed character</button>}<button onClick={()=>setHistory(h=>!h)}>{history?'Hide notices':'Village notices'}</button></div></section><details className="ww-seat-list"><summary>Public status · {aliveCount} alive · {awayCount} away</summary><ol>{view.players.map(p=><li key={p.id}><span>{p.seat+1}</span><b>{p.name}</b><small>{p.alive?'Alive':'Dead'} · {p.connected?'Here':'Away'}{p.id===view.sheriff?' · Sheriff':''}{p.role?` · ${p.role}`:''}</small></li>)}</ol></details><div className={`ww-game-layout ${night&&privateOpen&&prompt?'ww-private-focused':''}`}><Village view={view} targets={[]} selection={[]} onPick={()=>{}}/><aside className="ww-action-area">
    {view.sheriff&&<p className="ww-office">★ Sheriff: <b>{name(view.sheriff)}</b></p>}{self&&!self.alive&&!prompt&&view.phase!=='GAME_OVER'&&<section className="ww-wait"><h2>Your window is dark.</h2><p>You remain at the Table, observing public events. Keep your information out of living discussion.</p></section>}
    {view.phase==='ROLE_REVEAL'&&self&&!self.confirmed&&<section className="ww-wait"><h2>Your role is sealed.</h2><p>Reveal it privately and confirm that you understand.</p><button className="ww-primary" onClick={()=>setRole(true)}>Open my character →</button></section>}
    {view.phase==='NIGHT'&&self?.alive&&<button className="ww-private-toggle" aria-expanded={privateOpen} aria-controls="ww-private-area" onClick={()=>setOpenNight(privateOpen?null:nightKey)}>{privateOpen?'Hide private area':'Open private area'}</button>}
    {night&&self?.alive&&<div id="ww-private-area" className="ww-private-area" hidden={!privateOpen}>
      {privateOpen&&prompt&&prompt.kind!=='ROLE_REVEAL'&&<PrivatePrompt key={`${room.matchId}:${self.id}:${prompt.window}`} room={room} prompt={prompt} send={sendNight} pending={nightPending} retryError={retryError} onRules={setRules}/>}
      {privateOpen&&!prompt&&<section className="ww-wait"><h2>No private task tonight.</h2><p>Your private notes remain visible only here.</p></section>}
      {privateOpen&&<PrivateNotes self={self} name={name}/>}
    </div>}
    {!night&&self&&prompt&&prompt.kind!=='ROLE_REVEAL'&&<PrivatePrompt key={`${room.matchId}:${self.id}:${prompt.window}`} room={room} prompt={prompt} send={send} onRules={setRules}/>}
    {night&&(!self?.alive||!privateOpen)&&<section className="ww-wait"><span className="ww-kicker">THE VILLAGE RESTS</span><h2>Keep the night quiet.</h2><p>The moderator will reveal dawn. Nobody sees who has a private task.</p></section>}
    {self?.alive&&view.phase==='DAY_DISCUSSION'&&<section className="ww-wait"><h2>Talk it through.</h2><p>Compare what people said and how they voted. Everyone must choose whom to trust.</p><button className="ww-primary" disabled={view.ready.includes(self.id)} onClick={()=>send({type:'READY',window:view.window!})}>{view.ready.includes(self.id)?'Ready to vote':'Ready to vote →'}</button><p>{view.ready.length} of {view.players.filter(p=>p.alive).length} ready.</p></section>}
    {self?.alive&&self.id===view.chair&&['DAWN','VOTE_RESULT','DAY_DISCUSSION'].includes(view.phase)&&<button className="ww-secondary" onClick={()=>send({type:'ADVANCE',window:view.window!})}>{view.phase==='DAY_DISCUSSION'?'Begin village vote →':'Continue →'}</button>}
    {['VOTE_RESULT','SHERIFF_TIE'].includes(view.phase)&&view.voteResults.at(-1)&&<section className="ww-vote-results"><h2>The village vote</h2>{Object.entries(view.voteResults.at(-1)!.counts).map(([id,count])=><p key={id}><b>{name(id)}</b><strong>{count}</strong></p>)}<p>{view.voteResults.at(-1)!.result?`${name(view.voteResults.at(-1)!.result!)} was selected.`:'No single accusation leads.'}</p><small>Sheriff contributions count twice. Ballots reveal only after closing.</small></section>}
    {view.phase==='GAME_OVER'&&<section className="ww-wait ww-final" aria-labelledby="ww-final-title"><span className="ww-kicker">THE FINAL REVEAL</span><h2 id="ww-final-title">{view.outcome!.team==='NO_WINNER'?'No side wins':`${view.outcome!.team==='LOVERS'?'Lovers':view.outcome!.team==='VILLAGE'?'Village':'Werewolves'} victory`}</h2>{view.outcome!.winners.length>0&&<ul className="ww-final-winners" aria-label="Winning players">{view.outcome!.winners.map(id=><li key={id}>{name(id)}</li>)}</ul>}{host&&!room.partyId&&<button className="ww-primary" disabled={room.seats.some(p=>!p.bot&&!p.connected)} onClick={()=>{setPrivateAttempt(null);rematch();}}>Play Again →</button>}</section>}
    {host&&!room.partyId&&room.seats.filter(p=>!p.bot&&!p.connected&&p.id!==room.host).map(p=><button className="ww-secondary" key={p.id} onClick={()=>{setPrivateAttempt(null);void manageBot(p.id);}}>Bot takeover: {p.name}</button>)}
  </aside></div>{history&&<section className="ww-notices"><span className="ww-kicker">PUBLIC / THE VILLAGE RECORD</span><h2>Notices at the square.</h2>{view.history.slice().reverse().map((entry,i)=><p key={i}><span>DAY {entry.day}</span>{entry.text}</p>)}</section>}
    {view.truth&&<section className="ww-truth"><span className="ww-kicker">AFTER THE MATCH / ALL SECRETS OPEN</span><h2>What really happened.</h2><div className="ww-truth-roles">{view.truth.players.map(p=><div key={p.id}><RoleIllustration role={p.role}/><b>{name(p.id)}</b><span>{p.role}</span>{p.originalRole!==p.role&&<small>Originally {p.originalRole}</small>}{p.lover&&<small>Lover: {name(p.lover)}</small>}</div>)}</div><label>Explore a day<input type="range" min={1} max={view.day} value={truthDay} onChange={e=>setTruthDay(Number(e.target.value))}/></label><h3>Day & night {truthDay}</h3>{view.truth.events.filter(e=>e.day===truthDay).map((e,i)=><p key={i}>{e.text}</p>)}{view.voteResults.filter(v=>v.day===truthDay).map((v,i)=><div className="ww-truth-votes" key={i}><h3>{v.kind==='SHERIFF_ELECTION'?'Sheriff election':'Village vote'}</h3>{v.ballots.map(b=><p key={b.player}>{name(b.player)} → {b.target?name(b.target):'No vote'} {b.weight===2?'(Sheriff ×2)':''}</p>)}</div>)}<details className="ww-truth-decisions"><summary>Submitted private decisions</summary>{view.truth.actions.filter(e=>e.day===truthDay&&['THIEF_CHOICE','CUPID_CHOICE','DEFENDER_CHOICE','SEER_CHOICE','WOLF_CHOICE','WITCH_CHOICE','PEEK','REACTION_CHOICE'].includes(e.action.type)).map((e,i)=><p key={i}><b>{name(e.actor)}</b> — {describeDecision(e.action,name)}</p>)}</details></section>}
    {error&&!privateAttempt&&<p className="ww-error" role="alert">{error}</p>}{role&&self&&<RoleReveal room={room} send={send} onClose={()=>setRole(false)} onRules={setRules}/ >}{rulesSection&&<RulesSheet gameId="werewolf" section={rulesSection} onClose={()=>setRules(null)}/ >}
  </main>;
}
