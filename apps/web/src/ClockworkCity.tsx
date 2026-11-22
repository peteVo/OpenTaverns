import type { CSSProperties } from 'react';
import { coordinate, destination, getLegalMoves, type Command, type Contract, type Coord, type Program, type View } from '@opentaverns/clockwork-couriers/client';
import type { TextKey } from './clockwork-text';

export function CommandIcon({command,size=24}:{command:Command;size?:number}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{command==='WAIT'?<><path d="M8 5v14M16 5v14"/></>:<g transform={`rotate(${({NORTH:0,EAST:90,SOUTH:180,WEST:270} as const)[command]} 12 12)`}><path d="M12 20V4m-7 7 7-7 7 7"/></g>}</svg>;
}
export function PassIcon(){return <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m12 2 8 5v10l-8 5-8-5V7z"/><path d="M12 17V7m-4 4 4-4 4 4"/></svg>;}
export function ParcelIcon(){return <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m3 7 9-4 9 4v11l-9 4-9-4zM3 7l9 4 9-4M12 11v11M7 5l10 4"/></svg>;}
const depotPaths = [
  <><path d="M3 10h18l-3-6H6zM5 10v11h14V10M9 21v-7h6v7M3 10v3m6-3v3m6-3v3m6-3v3"/></>,
  <><path d="M7 7h10v12H7zM9 3h6v4M12 19v3M7 12h10M12 7v12"/></>,
  <><path d="M6 4h12v13H6zM9 17l-3 5m9-5 3 5M6 12h12M9 7h1m4 0h1"/></>,
  <><path d="M8 4h8v4h4v8h-4v4H8v-4H4V8h4z"/><circle cx="12" cy="12" r="3"/></>,
  <><path d="m3 12 9-9 9 9v9H3zM12 3v18M3 12h18M7 7v14m10-14v14"/></>,
  <><path d="M6 3h9l4 4v14H6zM15 3v5h4M9 12h7m-7 4h7"/></>,
  <><path d="M4 21V10l6 4v-4l7 4V4h3v17zM7 18h2m4 0h2"/></>,
  <><path d="M3 9h18M5 9v8m7-8v8m7-8v8M3 20q3-4 6 0t6 0 6 0M4 6l8-4 8 4"/></>,
  <><circle cx="12" cy="12" r="9"/><path d="M12 5v7l4 3M12 1v2m0 18v2M1 12h2m18 0h2"/></>,
  <><path d="M4 15a8 8 0 0 1 16 0ZM7 15v6h10v-6M12 3V1m6 4 2-2M4 3l2 2M10 8l5 3"/></>,
  <><path d="M3 21V6h18v15M6 21V11a3 3 0 0 1 6 0v10m0 0V11a3 3 0 0 1 6 0v10M2 3h20"/></>,
  <><path d="M7 5h10l3 12H4zM8 17l-3 5m11-5 3 5M7 11h10M12 5V2m-5 0h10"/></>,
];
export function DepotIcon({icon}:{icon:number}) {return <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{depotPaths[icon]}</svg>;}
export function RobotArt({seat}:{seat:number}) {
  const shapes=[<rect key="r" x="-16" y="-16" width="32" height="32" rx="7"/>,<path key="p" d="M-17 14v-21a17 17 0 0 1 34 0v21z"/>,<path key="p" d="m-18-9 10-10H8L18-9V10L8 19H-8L-18 10z"/>,<path key="p" d="M-18-16h36v25l-9 9H-9l-9-9z"/>,<path key="p" d="m0-21 20 14v20H-20V-7z"/>];
  return <g className={`cc-robot-art cc-robot-${seat}`}><rect className="cc-wheel" x="-22" y="-9" width="7" height="21" rx="3"/><rect className="cc-wheel" x="15" y="-9" width="7" height="21" rx="3"/>{shapes[seat]}<path className="cc-antenna" d="M0-18v-7m-3 0h6"/><text className="cc-robot-number" textAnchor="middle" y="7">{seat+1}</text></g>;
}
const at = (p: Coord) => ({x:54+p.x*80,y:54+p.y*80});
export function previewRoute(game: View,position: Coord,program: Program) {
  let p = position;
  return program.commands.map(command => {const valid=getLegalMoves(game.city,p,game.roadworks).includes(command);const from=p;if(valid)p=destination(p,command);return{from,to:p,valid,command};});
}
export default function ClockworkCity({game,self,program,selected,onDepot,t}:{game:View;self:string|null;program:Program|null;selected:Contract|undefined;onDepot:(id:string)=>void;t:(key:TextKey)=>string}) {
  const me=game.players.find(p=>p.id===self),last=game.history.at(-1);
  const route=me&&program&&game.phase==='PLANNING'?previewRoute(game,me.position,program):[];
  const highlighted=new Set(selected?[selected.pickup,selected.destination]:me?.cargo?[game.contracts.find(c=>c.id===me.cargo)!.destination]:[]);
  return <svg className="cc-city" viewBox="0 0 588 588" role="group" aria-label={t('map')}>
    <title>{t('map')} · 7 × 7</title><desc>{t('depotHelp')}</desc>
    <defs><pattern id="cc-roadworks" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="10" fill="#513c2b"/><rect x="5" width="5" height="10" fill="#efbd5f"/></pattern></defs>
    <rect className="cc-city-ground" x="8" y="8" width="572" height="572" rx="24"/>
    <rect className="cc-city-frame" x="21" y="21" width="546" height="546" rx="15"/>
    {Array.from({length:36},(_,i)=>{const x=94+(i%6)*80,y=94+Math.floor(i/6)*80;return <g className={`cc-neighborhood cc-neighborhood-${i%4}`} key={i} aria-hidden="true"><rect x={x-24} y={y-23} width="48" height="46" rx={i%3===0?14:5}/><path d={`M${x-15} ${y-13}h30v26h-30zM${x-15} ${y}h30M${x} ${y-13}v26`}/>{i%4===0&&<><circle cx={x} cy={y} r="9"/><path d={`M${x} ${y-6}v6l4 3`}/></>}{i%4===1&&<><circle cx={x-12} cy={y-10} r="3"/><circle cx={x+12} cy={y+10} r="3"/></>}</g>;})}
    <g className="cc-streets" aria-hidden="true">{game.city.edges.map(e=>{const a=at(coordinate(e.a)),b=at(coordinate(e.b));return <line key={e.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>;})}</g>
    <g className="cc-street-marks" aria-hidden="true">{game.city.edges.map(e=>{const a=at(coordinate(e.a)),b=at(coordinate(e.b));return <line key={e.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>;})}</g>
    {Array.from({length:49},(_,i)=>{const p=at(coordinate(i));return <circle key={i} className="cc-junction" cx={p.x} cy={p.y} r="7"/>;})}
    {game.city.garages.map((g,i)=>{const p=at(g);return <g className="cc-garage" key={i} transform={`translate(${p.x} ${p.y})`} aria-hidden="true"><rect x="-23" y="-24" width="46" height="48" rx="7"/><path d="M-14 15V-6l14-9L14-6v21M-10 1h20m-20 6h20"/></g>;})}
    {game.city.closed.map(e=>{const a=at(coordinate(e.a)),b=at(coordinate(e.b));return <g key={e.id} className="cc-barrier" transform={`translate(${(a.x+b.x)/2} ${(a.y+b.y)/2}) rotate(${a.x===b.x?0:90})`}><title>{t('barrier')}</title><rect x="-16" y="-8" width="32" height="16" rx="3"/><path d="M-9-3v6M0-3v6M9-3v6"/></g>;})}
    {game.roadworks&&(()=>{const a=at(coordinate(game.roadworks.a)),b=at(coordinate(game.roadworks.b));return <g className="cc-roadworks" transform={`translate(${(a.x+b.x)/2} ${(a.y+b.y)/2}) rotate(${a.x===b.x?0:90})`}><title>{t('roadworks')}: {game.roadworks.id}</title><rect x="-23" y="-9" width="46" height="18" rx="3"/><circle cx="-19" cy="-13" r="4"/><circle cx="19" cy="-13" r="4"/></g>;})()}
    {game.city.depots.map(d=>{const p=at(d),parcel=game.contracts.find(c=>c.status==='AVAILABLE'&&c.pickup===d.id);return <g key={d.id} className={`cc-depot ${highlighted.has(d.id)?'cc-highlight':''} ${selected?.destination===d.id?'cc-destination':''}`} transform={`translate(${p.x} ${p.y})`} role="button" tabIndex={0} aria-label={`${t('inspect')} ${d.id} ${d.name}${parcel?` · ${parcel.id} · ${parcel.value} ${t('points')}`:''}`} onClick={()=>onDepot(d.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onDepot(d.id);}}}>
      <rect className="cc-depot-hit" x="-30" y="-30" width="60" height="64" rx="8"/><rect className="cc-depot-face" x="-21" y="-23" width="42" height="44" rx="7"/><g transform="translate(-12 -19)"><DepotIcon icon={d.icon}/></g><text className="cc-depot-label" textAnchor="middle" y="16">{d.id}</text>{parcel&&<g className="cc-parcel-tag" transform="translate(13 -25)"><rect x="-5" y="-5" width="27" height="21" rx="4"/><text textAnchor="middle" x="8" y="10">{parcel.value}</text></g>}{selected?.destination===d.id&&<circle className="cc-target-ring" r="29"/>}
    </g>;})}
    {route.map((r,i)=>{const a=at(r.from),b=at(r.to);return <g key={i} className={r.valid?'cc-route':'cc-route-invalid'} aria-hidden="true"><line x1={a.x} y1={a.y} x2={b.x} y2={b.y}/><circle cx={b.x+(r.command==='WAIT'?i*7:0)} cy={b.y+26} r="10"/><text x={b.x+(r.command==='WAIT'?i*7:0)} y={b.y+30} textAnchor="middle">{i+1}</text>{!r.valid&&<path d={`m${a.x-8} ${a.y+18} 16 16m0-16-16 16`}/>}</g>;})}
    {game.players.map(p=>{const point=at(p.position),movement=last?.movements.find(m=>m.player===p.id),event=last?.parcels.find(e=>e.player===p.id);return <g key={p.id} className={`cc-robot ${p.id===self?'cc-your-robot':''}`} style={{transform:`translate(${point.x}px, ${point.y}px)`} as CSSProperties}>
      <title>{p.robot} · {p.name} · ({p.position.x},{p.position.y}) · {p.score} {t('points')}</title>{p.id===self&&<ellipse className="cc-self-ring" rx="28" ry="27"/>}<g key={last?.id} className={movement&&!movement.moved&&movement.reason!=='WAIT'?'cc-bump':''}><RobotArt seat={p.seat}/>{p.cargo&&<g className="cc-carried-parcel" transform="translate(11 7)"><rect x="-7" y="-6" width="20" height="17" rx="2"/><path d="M3-6v17m-10-9h20"/></g>}</g>{event&&<g key={last!.id+'event'} className="cc-parcel-event"><circle r="30"/><text textAnchor="middle" y="-31">{event.type==='DELIVERY'?`+${event.points}`:t('pickup')}</text></g>}{movement?.priority!=='NONE'&&movement?.priority&&<g className="cc-pass-event" transform="translate(-32 -32)"><PassIcon/></g>}
    </g>;})}
    <g className="cc-coordinates" aria-hidden="true">{Array.from({length:7},(_,i)=><g key={i}><text x={54+i*80} y="584" textAnchor="middle">{i}</text><text x="1" y={58+i*80}>{i}</text></g>)}</g>
  </svg>;
}
