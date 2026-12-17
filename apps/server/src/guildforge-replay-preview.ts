import { createHmac,timingSafeEqual } from 'node:crypto';
import type { IncomingMessage,ServerResponse } from 'node:http';
import { isDeepStrictEqual } from 'node:util';
import { createGame,maxReplaySteps,type Game } from '@opentaverns/guildforge';
import { z } from 'zod';
import { GuildforgeArchiveStore,guildforgeHistoryLifetimeMs } from './guildforge-archive-store';

export const guildforgeReplayPrefix='/api/previews/guildforge-replay';
const route=/^\/api\/previews\/guildforge-replay\/([A-Z0-9]{6})\/([a-f0-9]{24})\/(0|[1-9][0-9]{0,3})$/;
const digest=z.string().regex(/^[a-f0-9]{64}$/);
export const guildforgeReplaySeal=z.strictObject({binding:digest,completedAt:z.number().int().safe().nonnegative().optional()});
type Seal=z.infer<typeof guildforgeReplaySeal>;
type Seat={id:string;name:string;token?:string;bot:boolean};
type Room={code:string;matchId:string;gameId:string;seats:readonly Seat[];game:Game|null;guildforgeReplay?:Seal;partyLink?:unknown};
type Settings={development:boolean;enabled:string|undefined;keyInput:string|undefined;key?:Buffer|null;otherKeys:readonly string[];clock?:()=>number;requestOrigin?:(req:IncomingMessage)=>string|undefined};

function secret(value:unknown):value is string {
  return typeof value==='string'&&/^[A-Za-z0-9_-]{43}$/.test(value)&&Buffer.from(value,'base64url').toString('base64url')===value;
}
function mac(key:Buffer,domain:string,fields:string[]) {
  return createHmac('sha256',key).update('OpenTaverns/GuildforgePreview/v1/'+domain+'\0').update(JSON.stringify(fields)).digest('hex');
}
function guest(req:IncomingMessage){
  const names=req.rawHeaders.filter((_,i)=>!(i%2)).map(k=>k.toLowerCase());
  if(['host','origin','cookie','sec-fetch-site'].some(n=>names.filter(k=>k===n).length>1))return;
  const values=(req.headers.cookie??'').split(';').map(c=>c.trim()).filter(c=>c.split('=',1)[0]?.trim()==='ot_session');
  if(values.length!==1||!values[0]!.startsWith('ot_session='))return;
  const token=values[0]!.slice('ot_session='.length);
  return secret(token)?token:undefined;
}

function localRead(req:IncomingMessage) {
  const host='127.0.0.1:'+req.socket.localPort,origin='http://'+host;
  const requestOrigin=req.headers.origin,site=req.headers['sec-fetch-site'];
  return req.method==='GET'&&req.headers.host===host&&!req.headers.upgrade&&
    req.socket.localAddress==='127.0.0.1'&&req.socket.remoteAddress==='127.0.0.1'&&
    !Object.keys(req.headers).some(n=>n==='forwarded'||n.startsWith('x-forwarded-'))&&
    (site===undefined||site==='same-origin')&&
    (requestOrigin===origin||(requestOrigin===undefined&&site==='same-origin'));
}

function claims(target:string) {
  return target===guildforgeReplayPrefix||target.startsWith(guildforgeReplayPrefix+'/')||target.startsWith(guildforgeReplayPrefix+'?');
}
function respond(res:ServerResponse,status:number,body:unknown) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(body));
  return true;
}

/** Unmounted private preview. A caller must reserve this prefix even when
 * disabled, supply only its authoritative room, and use the exact saved
 * lifecycle: fresh prepare -> commit opening -> ordinary moves -> stamp
 * terminal -> commit terminal room (including seal) -> archiveCommitted.
 * A failed archival step must not roll back an accepted gameplay action.
 * A failure before room commit can leave an unreadable pending record, not
 * a published archive. Never reuse a match ID or decorate a legacy game. */
export function createGuildforgeReplayPreview(directory:string,settings:Settings) {
  const {development,enabled,keyInput,key:directKey,otherKeys,clock=Date.now,requestOrigin}=settings;
  if(!development||enabled!=='1')return undefined;
  const parsedKey=directKey instanceof Buffer?(directKey.length===32&&!otherKeys.includes(directKey.toString('base64url'))?directKey:null)
    :(secret(keyInput)&&!otherKeys.includes(keyInput)?Buffer.from(keyInput,'base64url'):null);
  if(!parsedKey)return undefined;
  const key:Buffer=parsedKey;
  let store:GuildforgeArchiveStore;
  try{store=new GuildforgeArchiveStore(directory,key,{now:clock});}catch{return undefined;}
  const archived=new WeakMap<Room,string>();
  function members(room:Room){
    if(room.gameId!=='guildforge'||room.partyLink!==undefined||!/^[A-Z0-9]{6}$/.test(room.code)||!/^[a-f0-9]{24}$/.test(room.matchId)||
       room.seats.length<2||room.seats.length>4||new Set(room.seats.map(s=>s.id)).size!==room.seats.length||
       new Set(room.seats.map(s=>s.token)).size!==room.seats.length||room.seats.some(s=>s.bot!==false||!secret(s.token)||
         !/^[a-f0-9]{24}$/.test(s.id)||typeof s.name!=='string'||s.name.length<1||s.name.length>64)||
       !room.game||room.game.players.length!==room.seats.length||
       room.game.players.some((p,i)=>p.id!==room.seats[i]?.id||p.name!==room.seats[i]?.name))return;
    return room.seats.map(s=>({seatId:s.id,name:s.name,memberId:mac(key,'seat',[room.code,room.matchId,s.id,s.token!])}));
  }
  function binding(room:Room,roster:NonNullable<ReturnType<typeof members>>){
    return mac(key,'lineup',[room.code,room.matchId,...roster.flatMap(s=>[s.seatId,s.name,s.memberId])]);
  }
  function validatedBinding(room:Room){
    if(!room.game||room.game.replay?.matchId!==room.matchId)return;
    const seal=guildforgeReplaySeal.safeParse(room.guildforgeReplay),roster=members(room);
    if(!seal.success||!roster||!timingSafeEqual(Buffer.from(seal.data.binding,'hex'),Buffer.from(binding(room,roster),'hex')))return;
    return {seal:seal.data,roster,game:room.game};
  }
  function terminal(room:Room){
    const checked=validatedBinding(room),now=clock();
    if(!checked||checked.game.phase!=='GAME_OVER'||!Number.isSafeInteger(now))return;
    const at=checked.seal.completedAt;
    if(at===undefined||at>now||now-at>=guildforgeHistoryLifetimeMs)return;
    return {at,roster:checked.roster,game:checked.game};
  }
  function currentMember(room:Room,token:string){
    if(archived.get(room)!==room.matchId||!secret(token))return;
    const seat=room.seats.find(s=>!s.bot&&s.token===token);
    return seat?terminal(room)?.roster.find(s=>s.seatId===seat.id)?.memberId:undefined;
  }
  return {
    /** Prepare only an exact trusted fresh authoritative opening. No caller
     * object mutation. Compare before any disk write; all live failures fall
     * back to ordinary Guildforge, without an inferred history. */
    prepare(room:Room){
      if(!room.game||room.game.revision!==0||room.game.replay!==undefined||room.guildforgeReplay!==undefined)return;
      const roster=members(room);
      if(!roster)return;
      try{
        const opening=createGame(roster.map(({seatId,name})=>({id:seatId,name})),room.game.seed);
        const normalized={...room.game,players:room.game.players.map(p=>({...p,connected:true}))};
        if(!isDeepStrictEqual(opening,normalized))return;
        const game=store.begin(room.matchId,roster,room.game.seed);
        // Connection state is a live concern; preserve it across the opt-in.
        for(const [i,p] of game.players.entries())p.connected=room.game.players[i]!.connected;
        return {game,seal:{binding:binding(room,roster)} satisfies Seal};
      }catch{return;}
    },
    /** Return a pure timestamp update for the same authoritative room save. */
    stampTerminal(room:Room):Seal|undefined {
      const current=validatedBinding(room),now=clock();
      if(!current||current.game.phase!=='GAME_OVER'||!Number.isSafeInteger(now)||now<0)return;
      return current.seal.completedAt===undefined?{...current.seal,completedAt:now}:current.seal;
    },
    archiveCommitted(room:Room){
      const ended=terminal(room);
      if(!ended)return false;
      if(archived.get(room)===room.matchId)return true;
      try{
        store.save(room.matchId,ended.at,ended.game);
        archived.set(room,room.matchId);return true;
      }catch{return false;}
    },
    prune(){return store.prune();},
    available(room:Room,token:string){return !!currentMember(room,token);},
    frame(req:IncomingMessage,res:ServerResponse,find:(code:string)=>Room|undefined){
      const target=req.url??'';
      if(!claims(target))return false;
      const notFound=()=>respond(res,404,{error:'Not found.'});
      const matched=route.exec(target);
      const allowedRequest=requestOrigin?(()=>{
        const origin=requestOrigin(req),site=req.headers['sec-fetch-site'],requestHeader=req.headers.origin;
        return req.method==='GET'&&!req.headers.upgrade&&!!origin&&(site===undefined||site==='same-origin')&&
          (requestHeader===undefined||requestHeader===origin);
      })():localRead(req);
      if(!matched||!allowedRequest||Number(matched[3])>maxReplaySteps)return notFound();
      const token=guest(req);
      if(!token)return notFound();
      const room=find(matched[1]!);
      if(!room||room.code!==matched[1]||room.matchId!==matched[2])return notFound();
      const member=currentMember(room,token);
      if(!member)return notFound();
      try{
        const frame=store.getFrame(room.matchId,member,Number(matched[3]),'viewer');
        return frame?respond(res,200,frame):notFound();
      }catch{return notFound();}
    },
  };
}

/** Reserve the preview path even when feature configuration is absent or invalid. */
export function handleGuildforgeReplayPreview(preview:ReturnType<typeof createGuildforgeReplayPreview>,
  req:IncomingMessage,res:ServerResponse,find:(code:string)=>Room|undefined) {
  if(!claims(req.url??''))return false;
  return preview?preview.frame(req,res,find):respond(res,404,{error:'Not found.'});
}
