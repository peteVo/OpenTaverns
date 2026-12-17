import { createHmac } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Game } from '@opentaverns/cipher';
import { z } from 'zod';
import { CipherArchiveStore, cipherHistoryLifetimeMs } from './cipher-archive-store';

const digest=z.string().regex(/^[a-f0-9]{64}$/);
export const cipherReplaySeal=z.strictObject({ binding:digest, completedAt:z.number().int().safe().nonnegative().optional() });
type Seal=z.infer<typeof cipherReplaySeal>;
type Seat={id:string; token?:string; bot:boolean};
type Room={code:string; matchId:string; gameId:string; seats:Seat[]; game:Game|null; cipherReplay?:Seal};

function secret(value:unknown):value is string {
  return typeof value==='string'&&/^[A-Za-z0-9_-]{43}$/.test(value)&&Buffer.from(value,'base64url').toString('base64url')===value;
}
function mac(key:Buffer,domain:string,fields:string[]) {
  return createHmac('sha256',key).update('OpenTaverns/CipherReplay/v1/'+domain+'\0').update(JSON.stringify(fields)).digest('hex');
}
function guest(req:IncomingMessage){
  const h=req.rawHeaders.filter((_,i)=>!(i%2)).map(k=>k.toLowerCase());
  if(['host','origin','cookie'].some(n=>h.filter(k=>k===n).length>1))return;
  const values=(req.headers.cookie??'').split(';').map(c=>c.trim()).filter(c=>c.split('=',1)[0]?.trim()==='ot_session');
  if(values.length!==1||!values[0]!.startsWith('ot_session='))return;
  const token=values[0]!.slice('ot_session='.length);
  return secret(token)?token:undefined;
}

export function createCipherReplayPreview(directory:string,keyInput:string|Buffer|undefined,otherKeys:string[],requestOrigin?:(req:IncomingMessage)=>string|undefined){
  const parsedKey=keyInput instanceof Buffer ? (keyInput.length===32&&!otherKeys.includes(keyInput.toString('base64url'))?keyInput:null)
    : (secret(keyInput)&&!otherKeys.includes(keyInput)?Buffer.from(keyInput,'base64url'):null);
  if(!parsedKey)throw Error('Local Cipher replay requires a separate 32-byte key.');
  const key:Buffer=parsedKey,store=new CipherArchiveStore(directory,key);
  const known=new WeakMap<Room,string>();
  store.prune();
  function members(room:Room){
    if(room.gameId!=='cipher'||!/^[A-Z0-9]{6}$/.test(room.code)||!/^[a-f0-9]{24}$/.test(room.matchId)||
       room.seats.length<4||room.seats.length>10||new Set(room.seats.map(s=>s.id)).size!==room.seats.length||
       new Set(room.seats.map(s=>s.token)).size!==room.seats.length||
       room.seats.some(s=>s.bot||!secret(s.token)||!/^[a-f0-9]{24}$/.test(s.id)))return;
    if(!room.game||room.game.players.length!==room.seats.length||
       room.game.players.some((p,i)=>p.id!==room.seats[i]?.id))return;
    return room.seats.map(s=>({seatId:s.id,memberId:mac(key,'seat',[room.code,room.matchId,s.id,s.token!])}));
  }
  function binding(room:Room,roster:NonNullable<ReturnType<typeof members>>){
    return mac(key,'lineup',[room.code,room.matchId,...roster.flatMap(s=>[s.seatId,s.memberId])]);
  }
  function currentMember(room:Room,token:string){
    const ended=room.cipherReplay?.completedAt,now=Date.now();
    if(room.game?.phase!=='GAME_OVER'||ended===undefined||ended>now||now-ended>=cipherHistoryLifetimeMs||
       known.get(room)!==room.matchId||!secret(token))return;
    const seat=room.seats.find(s=>!s.bot&&s.token===token);
    if(!seat)return;
    const roster=members(room);
    if(!roster||room.cipherReplay!.binding!==binding(room,roster))return;
    return roster.find(s=>s.seatId===seat.id)?.memberId;
  }
  return {
    prune(){return store.prune();},
    available(room:Room,token:string){return !!currentMember(room,token);},
    arm(room:Room){
      if(room.game?.revision!==0)return undefined;
      const roster=members(room);
      return roster?{binding:binding(room,roster)}:undefined;
    },
    beforeSave(room:Room){
      if(!room.cipherReplay||room.cipherReplay.completedAt!==undefined||room.game?.phase!=='GAME_OVER')return;
      const roster=members(room);
      if(!roster||room.cipherReplay.binding!==binding(room,roster))return;
      room.cipherReplay={...room.cipherReplay,completedAt:Date.now()};
    },
    archive(room:Room){
      const ended=room.cipherReplay?.completedAt,now=Date.now();
      if(room.game?.phase!=='GAME_OVER'||ended===undefined||ended>now||now-ended>=cipherHistoryLifetimeMs||known.get(room)===room.matchId)return;
      const roster=members(room);
      if(!roster||room.cipherReplay!.binding!==binding(room,roster))return;
      store.save(room.matchId,ended,room.game,roster);
      known.set(room,room.matchId);
    },
    frame(req:IncomingMessage,res:ServerResponse,url:URL,find:(code:string)=>Room|undefined){
      const route=/^\/api\/previews\/cipher-replay\/([A-Z0-9]{6})\/([a-f0-9]{24})\/(0|[1-9][0-9]{0,2})$/.exec(url.pathname);
      if(!route||req.url!==url.pathname||req.method!=='GET'||req.headers.upgrade)return false;
      const site=req.headers['sec-fetch-site'];
      if(requestOrigin){
        const origin=requestOrigin(req);
        if(!origin||(site!==undefined&&site!=='same-origin')||(req.headers.origin!==undefined&&req.headers.origin!==origin))return false;
      }else{
        const host='127.0.0.1:'+req.socket.localPort;
        if(req.headers.host!==host||req.socket.localAddress!=='127.0.0.1'||req.socket.remoteAddress!=='127.0.0.1'||
          Object.keys(req.headers).some(n=>n==='forwarded'||n.startsWith('x-forwarded-'))||
          (req.headers.origin!==undefined&&req.headers.origin!=='http://'+host))return false;
      }
      const token=guest(req),room=find(route[1]!);
      if(!token||!room||room.matchId!==route[2])return false;
      const member=currentMember(room,token);
      if(!member)return false;
      const frame=store.getFrame(room.matchId,member,Number(route[3]),'viewer');
      if(!frame)return false;
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'});
      res.end(JSON.stringify(frame));
      return true;
    },
  };
}
