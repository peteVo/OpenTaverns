import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { expect, test } from 'vitest';
import { WebSocket } from 'ws';
import { getLegalPlacementCells, stageTile, type Board, type Palette } from '@opentaverns/mosaic';
import { nextBotAction as nextMosaicMove } from '@opentaverns/mosaic/simulate';
import { createServer } from 'node:net';

const fixtureKey = Buffer.alloc(32, 63).toString('base64url');

test('Mosaic replay and async play bind to eligible party seats across process restart and rollback', async () => {
  const reservation = createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const address = reservation.address();
  if (!address || typeof address === 'string') throw Error('Missing fixture port');
  const port = address.port;
  const origin = 'http://127.0.0.1:' + port;
  await new Promise<void>((done, reject) => reservation.close(error => error ? reject(error) : done()));
  const root = resolve('.test-data');
  mkdirSync(root, { recursive: true });
  const directory = mkdtempSync(join(root, 'mosaic-http-'));
  const bundle = join(directory, 'server.mjs');
  const sockets = new Set<WebSocket>();
  let server: ChildProcess | undefined;
  let output = '';

  async function stop() {
    if (server?.exitCode === null) {
      const exited = once(server, 'exit');
      server.kill();
      await exited;
    }
    for (const socket of sockets) socket.terminate();
    sockets.clear();
  }
  async function start(preview: boolean, replay: boolean, asynchronous = false, timer = false) {
    output = '';
    server = spawn(process.execPath, [bundle, '--development', '--port=' + port], {
      stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, OPENTAVERNS_DATA_DIR: directory,
        OPENTAVERNS_DISABLE_GAME_NIGHT: preview ? '0' : '1', OPENTAVERNS_PARTY_LAUNCH_PREVIEW: '1', OPENTAVERNS_MOSAIC_REPLAY_PREVIEW: replay ? '1' : '0',
        OPENTAVERNS_ASYNC_MOSAIC_PREVIEW:asynchronous?'1':'',OPENTAVERNS_ASYNC_MOSAIC_TIMER_PREVIEW:timer?'1':'',OPENTAVERNS_PARTY_INBOX_PREVIEW:asynchronous?'1':'',OPENTAVERNS_PARTY_IDENTITY_KEY: fixtureKey, OPENTAVERNS_ADMIN_KEY: 'synthetic-admin-fixture-abcdefghijklmnopqrstuvwxyz' },
    });
    server.stderr!.on('data', chunk => { output += chunk.toString(); });
    for (let attempt = 0; attempt < 100; attempt++) {
      if (server.exitCode !== null) throw Error(output);
      try { if ((await fetch(`${origin}/health`)).ok) return; } catch { /* Wait for the process to listen. */ }
      await delay(50);
    }
    throw Error(`Local fixture failed to start. ${output}`);
  }
  async function call(path: string, cookie = '', data?: object) {
    const response = await fetch(origin + path, { method: data ? 'POST' : 'GET', headers: {
      origin, ...(cookie ? { cookie } : {}), ...(data ? { 'content-type': 'application/json' } : {}),
    }, body: data ? JSON.stringify(data) : undefined });
    return { status: response.status, cookie: response.headers.get('set-cookie')?.split(';')[0], data: await response.text().then(text => { try { return JSON.parse(text); } catch { return text; } }) };
  }
  async function connect(code: string, cookie: string) {
    const socket = new WebSocket(`${origin.replace('http', 'ws')}/ws?table=${code}`, { headers: { cookie, origin } });
    sockets.add(socket);
    const [frame] = await once(socket, 'message');
    return { socket, state: JSON.parse(frame.toString()).state };
  }
  async function finishMatch<View>(code: string, playerCookies: string[], choose: (view: View, actor: string) => object | null) {
    const players=new Map<string,{cookie:string;socket:WebSocket}>();
    for (const cookie of playerCookies) {
      const { state, socket }=await connect(code,cookie);
      players.set(state.self,{cookie,socket});
    }
    const roomUrl=`/api/tables/${code}`;
    let view=(await call(roomUrl,playerCookies[0])).data;
    for(let turn=0;turn<150;turn++){
      if(view.game.phase==='GAME_OVER'||view.game.phase==='MATCH_OVER')return view.game;
      const actor=view.game.active;
      const player=players.get(actor);
      if(!player)throw Error('The active seat is missing from the fixture.');
      view=(await call(roomUrl,player.cookie)).data;
      const revision=view.game.revision;
      const move=choose(view.game,actor);
      expect(move).toBeTruthy();
      const accepted=expect.poll(async()=> (await call(roomUrl,player.cookie)).data.game.revision).toBeGreaterThan(revision);
      player.socket.send(JSON.stringify({type:'GAME_ACTION',id:crypto.randomUUID(),matchId:view.matchId,expectedRevision:revision,action:move}));
      await accepted;
      view=(await call(roomUrl,player.cookie)).data;
    }
    throw Error('The linked fixture did not finish in 150 turns.');
  }

  try {
    await build({ entryPoints: ['apps/server/src/index.ts'], bundle: true, platform: 'node', format: 'esm', external: ['ws', 'zod', 'cookie'], outfile: bundle });
    await start(true, true);
    const host = await call('/api/parties', '', { name: 'Host', role: 'spectator' });
    expect(host.status).toBe(201);
    const partyId = host.data.id;
    const path = `/api/parties/${partyId}`;
    const issued = await call(`${path}/invite`, host.cookie, {});
    const shadow = await call(`${path}/join`, '', { name: 'Shadow', role: 'player', invite: issued.data.invite });
    const detective = await call(`${path}/join`, '', { name: 'Detective', role: 'player', invite: issued.data.invite });
    const epoch = detective.data.epoch;
    const api = path + '/mosaic-history';
    expect((await call(api,shadow.cookie)).data).toEqual({matches:[]});
    expect((await call(path + '/command',shadow.cookie,{type:'vote',epoch,version:0,gameId:'mosaic'})).status).toBe(200);
    for(const player of [shadow,detective])
      expect((await call(path + '/command',player.cookie,{type:'ready',epoch,version:0,ready:true})).status).toBe(200);
    const revision = (await call(path,host.cookie)).data.revision;
    const launched = await call(path + '/launch',host.cookie,{epoch,revision,requestId:'replay-test'});
    expect(launched.status).toBe(200);
    const code = launched.data.roomCode;
    for(const guest of [host,shadow,detective]) await connect(code,guest.cookie!);
    const started = await call('/api/tables/'+code+'/start',host.cookie,{});
    expect(started.status).toBe(200);
    const matchId=started.data.matchId;
    expect(typeof matchId).toBe('string');
    const frame=api+'/'+matchId+'/0';
    const missing=await call(frame,shadow.cookie);
    expect(missing.status).toBe(404);
    await finishMatch(code,[shadow.cookie!,detective.cookie!],nextMosaicMove);
    const list=await call(api,shadow.cookie);
    expect(list.status).toBe(200);
    expect(list.data.matches).toHaveLength(1);
    const [item]=list.data.matches;
    expect(Object.keys(item).sort()).toEqual(['completedAt','frames','matchId']);
    expect(item.matchId).toBe(matchId);
    expect(item.frames).toBeGreaterThan(1);
    const first=await call(frame,shadow.cookie);
    expect(first.status).toBe(200);
    const last=await call(api+'/'+matchId+'/'+item.frames,detective.cookie);
    expect(last.status).toBe(200);
    expect(last.data).toMatchObject({frame:item.frames,finished:true,matchId});
    expect(first.data).toMatchObject({frame:0,finished:false,matchId});
    expect(Object.keys(first.data).sort()).toEqual(['available','boards','commissions','completedAt','finished','frame','frames','matchId','round','rulesVersion']);
    for(const board of last.data.boards) expect(Object.keys(board).sort()).toEqual(['board','name','score','seat','winner']);
    for(const guest of [host,shadow,detective]) expect(JSON.stringify(last.data)).not.toContain(guest.cookie!.split('=')[1]);
    expect((await call(api,host.cookie)).data).toEqual({matches:[]});
    const stats=(await call(api+'/stats',shadow.cookie)).data;
    expect(stats).toMatchObject({played:1,firstMatch:item.completedAt,completed:item.completedAt});
    expect(stats.won).toBe(Number(last.data.boards.some((board:{name:string;winner:boolean})=>board.name==='Shadow'&&board.winner)));
    expect((await call(api+'/stats',host.cookie)).data).toEqual({played:0,won:0,sharedWins:0,firstMatch:null,completed:null});
    const outsider=await call('/api/parties','',{name:'Elsewhere',role:'player'});
    for(const [url,cookie] of [[frame,''],[frame,host.cookie],[frame,outsider.cookie],
      [frame,shadow.cookie+'; '+shadow.cookie],[frame.replace(partyId,outsider.data.id),shadow.cookie],
      [frame.slice(0,-1)+'01',shadow.cookie],[frame.slice(0,-1)+'41',shadow.cookie]]) {
      const denied=await call(url!,cookie);
      expect([denied.status,denied.data]).toEqual([404,missing.data]);
    }
    await stop(); await start(true,true);
    expect((await call(api,shadow.cookie)).data).toEqual(list.data);
    expect((await call(frame,shadow.cookie)).data).toEqual(first.data);
    await stop(); await start(true,false);
    expect((await call(api,shadow.cookie)).status).toBe(404);
    expect((await call(frame,shadow.cookie)).status).toBe(404);

    const asyncPath=path+'/async-mosaic';
    expect((await call(asyncPath,shadow.cookie)).status).toBe(404);
    await stop();await start(true,true,true);
    const beforeHandover=(await call(path,host.cookie)).data;
    const handover=await call(path+'/command',host.cookie,{type:'transfer-host',epoch:beforeHandover.epoch,memberId:shadow.data.self.id});
    expect(handover.status).toBe(200);
    const open=handover.data.epoch;
    expect((await call(path+'/command',shadow.cookie,{type:'vote',epoch:open,version:0,gameId:'mosaic'})).status).toBe(200);
    for(const player of [shadow,detective])
      expect((await call(path+'/command',player.cookie,{type:'ready',epoch:open,version:0,ready:true})).status).toBe(200);
    expect((await call(asyncPath,shadow.cookie,{turnHours:24})).status).toBe(409);
    expect((await call(asyncPath+'/consent',host.cookie,{enabled:true,epoch:open,turnHours:24})).status).toBe(404);
    expect((await call(asyncPath+'/consent',shadow.cookie,{enabled:true,epoch:open,turnHours:24})).status).toBe(200);
    expect((await call(asyncPath,shadow.cookie,{turnHours:24})).status).toBe(409);
    expect((await call(asyncPath+'/consent',detective.cookie,{enabled:true,epoch:open,turnHours:24})).status).toBe(200);
    expect((await call(asyncPath+'/consent',shadow.cookie)).data).toEqual({agreedHours:24,ownHours:24,approvals:2,players:2,epoch:open});
    expect((await call(asyncPath,shadow.cookie,{turnHours:1})).status).toBe(409);
    const inbox=path+'/inbox';
    expect((await call(inbox,shadow.cookie)).data).toEqual({preferences:{enabledKinds:[],quiet:null},notices:[]});
    for(const player of [shadow,detective])expect((await call(inbox,player.cookie,{type:'preferences',enabledKinds:['turn','match'],quiet:null})).status).toBe(200);
    expect((await call(inbox,outsider.cookie)).status).toBe(404);
    const newMatch=await call(asyncPath,shadow.cookie,{turnHours:24});
    expect(newMatch.status).toBe(201);
    expect(newMatch.data).toMatchObject({matchId:partyId,revision:0,turnHours:24});
    expect((await call(asyncPath,host.cookie)).status).toBe(404);
    expect((await call(asyncPath,outsider.cookie)).status).toBe(404);
    const active=newMatch.data.selfSeat===newMatch.data.activeSeat?shadow:detective;
    const next=active===shadow?detective:shadow;
    const firstInbox=await call(inbox,active.cookie);
    expect(firstInbox.data.notices).toHaveLength(1);
    expect(firstInbox.data.notices[0]).toMatchObject({kind:'turn',read:false});
    expect((await call(inbox,next.cookie)).data.notices).toEqual([]);
    const palette=newMatch.data.market.find(Boolean);
    const move={matchId:partyId,expectedRevision:0,actionId:'first-move',action:{type:'DRAFT_AND_PLACE',round:1,turn:1,revision:0,offer:palette.id,
      placements:palette.tiles.map((tile:{id:string},col:number)=>({tile:tile.id,row:0,col}))}};
    const moved=await call(asyncPath+'/move',active.cookie,move);
    expect(moved.status).toBe(200);
    expect(moved.data.revision).toBe(1);
    const nextInbox=(await call(inbox,next.cookie)).data;
    expect(nextInbox.notices).toHaveLength(1);
    expect(nextInbox.notices[0]).toMatchObject({kind:'turn',read:false});
    expect((await call(inbox,next.cookie,{type:'clear'})).data.notices).toEqual([]);
    await stop();await start(true,true,true);
    const retry=await call(asyncPath+'/move',active.cookie,move);
    expect(retry.status).toBe(200);
    expect(retry.data).toEqual(moved.data);
    expect((await call(inbox,next.cookie)).data.notices).toEqual([]);
    expect((await call(inbox,active.cookie)).data).toEqual(firstInbox.data);
    const queue='/api/async-mosaic/queue';
    const rows=(await call(queue,active.cookie)).data.matches;
    expect(rows).toEqual([{partyId,deadlineAt:moved.data.deadlineAt,ownTurn:false,round:1,phase:'DRAFTING'}]);
    expect((await call(queue,next.cookie)).data.matches[0].ownTurn).toBe(true);
    expect((await call(queue,outsider.cookie)).data).toEqual({matches:[]});
    expect((await call(queue)).status).toBe(404);

    await stop();
    // Age only the isolated fixture while the writer is stopped. Keep
    // authoritative action-to-start intervals unchanged so replay stays valid.
    const snapshot=join(directory,'async-mosaic',partyId+'.json');
    const stored=JSON.parse(readFileSync(snapshot,'utf8'));
    const offset=2*24*3600*1000;
    stored.startedAt-=offset;
    for(const move of stored.turns)move.at-=offset;
    writeFileSync(snapshot,JSON.stringify(stored)+'\n');
    await start(true,true,true,true);
    const turns=()=>JSON.parse(readFileSync(snapshot,'utf8')).turns;
    // Do not call a match GET: verify the timer persists a timeout on its own.
    await expect.poll(()=>turns().length).toBe(2);
    expect(turns().at(-1)?.type).toBe('timeout');
    expect((await call(queue,next.cookie)).data.matches[0].deadlineAt).toBeGreaterThan(Date.now()+23*3600*1000);

    const players = [shadow, detective];
    let finalMove: { cookie: string; intent: object; result: unknown } | undefined;
    for (let revision = 2; revision < 20; revision++) {
      if (revision === 10) {
        await stop();
        await start(true, true, true, true);
      }
      const waiting = await call(asyncPath, shadow.cookie);
      expect(waiting.status).toBe(200);
      expect(waiting.data).toMatchObject({ revision, phase: 'DRAFTING' });
      const actor = players[waiting.data.activeSeat as number]!;
      const current = actor === shadow ? waiting : await call(asyncPath, actor.cookie);
      expect(current.data.selfSeat).toBe(current.data.activeSeat);
      const offer = (current.data.market as (Palette | null)[]).find(offer => offer !== null)!;
      let board: Board = current.data.players[current.data.selfSeat].board;
      const placements = offer.tiles.map(tile => {
        const cell = getLegalPlacementCells(board)[0]!;
        const row = Math.floor(cell / 5), col = cell % 5;
        board = stageTile(board, tile, row, col);
        return { tile: tile.id, row, col };
      });
      const intent = { matchId: partyId, expectedRevision: revision, actionId: 'live-' + revision,
        action: { type: 'DRAFT_AND_PLACE', revision, turn: current.data.turn, round: current.data.round, offer: offer.id, placements } };
      const response = await call(asyncPath + '/move', actor.cookie, intent);
      expect(response.status).toBe(200);
      expect(response.data.revision).toBe(revision + 1);
      finalMove = { cookie: actor.cookie!, intent, result: response.data };
    }
    expect(finalMove).toBeDefined();
    expect(finalMove!.result).toMatchObject({ phase: 'GAME_OVER', revision: 20, deadlineAt: null, activeSeat: null });
    await stop();
    await start(true, true, true, true);
    expect(turns()).toHaveLength(20);
    const repeatedFinal = await call(asyncPath + '/move', finalMove!.cookie, finalMove!.intent);
    expect(repeatedFinal.status).toBe(200);
    expect(repeatedFinal.data).toEqual(finalMove!.result);
    for (const player of players) {
      expect((await call(queue, player.cookie)).data).toEqual({ matches: [] });
      const final = await call(asyncPath, player.cookie);
      expect(final.data.winningSeats.length).toBeGreaterThan(0);
      expect(final.data.players.every((seat: { board: Board }) => seat.board.filter(Boolean).length === 20)).toBe(true);
      const notices = (await call(inbox, player.cookie)).data.notices as { kind: string }[];
      expect(notices.filter(notice => notice.kind === 'match')).toHaveLength(1);
    }
    expect((await call(asyncPath, outsider.cookie)).status).toBe(404);
    expect((await call(asyncPath, host.cookie)).status).toBe(404);
    expect(turns()).toHaveLength(20);

  } finally {
    await stop(); rmSync(directory,{recursive:true,force:true});
  }
}, 60_000);
