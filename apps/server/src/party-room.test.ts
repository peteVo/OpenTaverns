import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { expect, test } from 'vitest';
import { WebSocket } from 'ws';
import { nextBotAction as nextMosaicMove } from '@opentaverns/mosaic/simulate';
import { nextBotAction as nextNightMove } from '@opentaverns/night-transit/simulate';
import { PartyStore } from './party-store';

const origin = 'http://127.0.0.1:3107';
const fixtureKey = Buffer.alloc(32, 63).toString('base64url');

test('one private party finishes Night Transit and Mosaic through restart, host transfer and flag rollback', async () => {
  const root = resolve('.test-data');
  mkdirSync(root, { recursive: true });
  const directory = mkdtempSync(join(root, 'party-room-'));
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
  async function start(preview: boolean, launch: boolean) {
    output = '';
    server = spawn(process.execPath, [bundle, '--development', '--port=3107'], {
      stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, OPENTAVERNS_DATA_DIR: directory,
        OPENTAVERNS_PARTY_LOCAL_PREVIEW: preview ? '1' : '', OPENTAVERNS_PARTY_LAUNCH_PREVIEW: launch ? '1' : '',
        OPENTAVERNS_PARTY_IDENTITY_KEY: fixtureKey, OPENTAVERNS_ADMIN_KEY: 'synthetic-admin-fixture-abcdefghijklmnopqrstuvwxyz' },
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
    return { status: response.status, cookie: response.headers.get('set-cookie')?.split(';')[0], data: await response.json() };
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
    const initialIntent = { epoch, revision: detective.data.revision, requestId: 'launch-request' };
    expect((await call(`${path}/launch`, detective.cookie, initialIntent)).status).toBe(404);
    expect((await call(`${path}/launch`, host.cookie, initialIntent)).status).toBe(409);
    expect((await call(`${path}/command`, shadow.cookie, { type: 'vote', epoch, version: 0, gameId: 'blackout' })).status).toBe(409);
    expect((await call(`${path}/command`, shadow.cookie, { type: 'vote', epoch, version: 0, gameId: 'night-transit' })).status).toBe(200);
    for (const player of [shadow, detective]) {
      expect((await call(`${path}/command`, player.cookie, { type: 'ready', epoch, version: 0, ready: true })).status).toBe(200);
    }
    const revision = (await call(path, host.cookie)).data.revision;
    const intent = { ...initialIntent, revision };
    const launched = await Promise.all([call(`${path}/launch`, host.cookie, intent), call(`${path}/launch`, host.cookie, intent)]);
    expect(launched.map(result => result.status)).toEqual([200, 200]);
    const code = launched[0]!.data.roomCode as string;
    expect(launched[1]!.data.roomCode).toBe(code);
    expect(code).toMatch(/^[A-Z0-9]{6}$/);
    const tablePath = `/api/tables/${code}`;
    const tableFile = join(directory, `${code}.party.json`);
    expect(readdirSync(directory).filter(name => name.endsWith('.party.json'))).toEqual([`${code}.party.json`]);
    for (const person of [host, shadow, detective]) {
      expect(readFileSync(tableFile, 'utf8')).not.toContain(person.cookie!.split('=')[1]);
    }
    expect((await call(tablePath)).status).toBe(404);
    expect(await call(`${tablePath}/join`, '', { name: 'Outsider' })).toMatchObject({ status: 404, cookie: undefined });
    expect((await call(`/api/debug/tables/${code}`, host.cookie)).status).toBe(404);
    expect((await call(tablePath, `${shadow.cookie}; ${shadow.cookie}`)).status).toBe(404);
    const denied = new WebSocket(`${origin.replace('http', 'ws')}/ws?table=${code}`, { headers: { origin } });
    sockets.add(denied);
    await expect(once(denied, 'open')).rejects.toThrow();

    await stop();
    // Reproduce interruption after the room file was saved and before the receipt was committed.
    const saved = new PartyStore(directory).read(partyId)!;
    expect(saved.reservation?.status).toBe('committed');
    const { launchId, epoch: reservedEpoch, roomCode } = saved.reservation!;
    writeFileSync(join(directory, 'parties', `${partyId}.json`), JSON.stringify({ ...saved,
      reservation: { epoch: reservedEpoch, launchId, roomCode, status: 'pending' },
    }));
    const originalRoom = readFileSync(tableFile, 'utf8');
    const unrelated = JSON.parse(originalRoom);
    unrelated.table.partyLink.launchId = 'c0'.repeat(12);
    writeFileSync(tableFile, JSON.stringify(unrelated));
    await start(true, false);
    expect((await call(tablePath, shadow.cookie)).status).toBe(404);
    expect((await call(path, detective.cookie)).data.roomCode).toBeNull();
    expect(new PartyStore(directory).read(partyId)?.reservation?.status).toBe('pending');
    await stop();
    writeFileSync(tableFile, originalRoom);

    await start(true, false);
    const recovered = await call(path, detective.cookie);
    expect(recovered.data.roomCode).toBe(code);
    expect((await call(`${path}/launch`, host.cookie, intent)).status).toBe(404);
    expect((await call(`${tablePath}/join`, host.cookie, { name: 'New name', spectator: false })).data).toMatchObject({ self: null, spectator: true, isHost: true, hostName: 'Host' });
    const detectiveLobby = await connect(code, detective.cookie!);
    expect(detectiveLobby.state.isHost).toBe(false);
    await connect(code, shadow.cookie!);
    await connect(code, host.cookie!);
    const game = await call(`${tablePath}/start`, host.cookie, {});
    expect(game.status).toBe(200);
    expect((await call(`${path}/cancel`,host.cookie,{epoch})).status).toBe(409);
    expect(game.data.game).toMatchObject({ self: null, team: null, truth: null, shadowLocation: null });
    const playerView = await call(tablePath, shadow.cookie);
    expect(playerView.data.game.self).toMatchObject({ role: 'SHADOW', station: expect.any(Number) });
    const detectiveView = await call(tablePath, detective.cookie);
    expect(detectiveView.data.game.self).toMatchObject({ role: 'DETECTIVE', station: null });
    const note = 'Check the river crossings';
    detectiveLobby.socket.send(JSON.stringify({ type: 'GAME_ACTION', id: crypto.randomUUID(), matchId: game.data.matchId,
      expectedRevision: detectiveView.data.game.revision, action: { type: 'TEAM_NOTE', revision: detectiveView.data.game.revision, text: note },
    }));
    await expect.poll(async () => (await call(tablePath, detective.cookie)).data.game.team.notes[detectiveView.data.self]).toBe(note);
    expect(JSON.stringify((await call(tablePath, shadow.cookie)).data)).not.toContain(note);
    expect(JSON.stringify((await call(tablePath, host.cookie)).data)).not.toContain(note);
    expect(new PartyStore(directory).read(partyId)?.reservation).toMatchObject({ status: 'committed', matchId: game.data.matchId });

    await stop();
    await start(true, false);
    expect((await connect(code, detective.cookie!)).state).toMatchObject({ matchId: game.data.matchId, game: { team: { notes: { [detectiveView.data.self]: note } } } });
    const night=await finishMatch(code,[shadow.cookie!,detective.cookie!],nextNightMove);
    const firstResult=(await call(path,host.cookie)).data;
    expect(firstResult).toMatchObject({ phase:'open',launch:null,history:[{gameId:'night-transit',result:{type:'team',winner:night.winner}}] });
    expect(firstResult.epoch).toBeGreaterThan(epoch);
    expect(firstResult.members.every((member:{ready:boolean})=>!member.ready)).toBe(true);
    expect(JSON.stringify(firstResult.history)).not.toContain(note);
    expect(JSON.stringify(firstResult.history)).not.toContain(launchId);

    await stop();
    await start(true,true);
    expect((await call(path,host.cookie)).data.history).toEqual(firstResult.history);
    expect((await call(tablePath,shadow.cookie)).data.game.phase).toBe('GAME_OVER');
    const transfer=await call(`${path}/command`,host.cookie,{type:'transfer-host',epoch:firstResult.epoch,memberId:shadow.data.self.id});
    expect(transfer.status).toBe(200);
    const nextEpoch=transfer.data.epoch;
    expect((await call(`${path}/command`,shadow.cookie,{type:'vote',epoch:nextEpoch,version:0,gameId:'mosaic'})).status).toBe(200);
    for(const player of [shadow,detective]){
      expect((await call(`${path}/command`,player.cookie,{type:'ready',epoch:nextEpoch,version:0,ready:true})).status).toBe(200);
    }
    const nextRevision=(await call(path,shadow.cookie)).data.revision;
    const second=await call(`${path}/launch`,shadow.cookie,{epoch:nextEpoch,revision:nextRevision,requestId:'second-match'});
    expect(second.status).toBe(200);
    expect(second.data.roomCode).not.toBe(code);
    await connect(second.data.roomCode,shadow.cookie!);
    await connect(second.data.roomCode,detective.cookie!);
    const mosaicTablePath=`/api/tables/${second.data.roomCode}`;
    expect((await call(`${mosaicTablePath}/start`,shadow.cookie,{})).status).toBe(200);
    const partyFile=join(directory,'parties',`${partyId}.json`);
    const beforeMosaicFinish=readFileSync(partyFile);
    const mosaic=await finishMatch(second.data.roomCode,[shadow.cookie!,detective.cookie!],nextMosaicMove);
    const secondResult=(await call(path,host.cookie)).data;
    const winners=mosaic.winners.map((id:string)=>mosaic.players.find((player:{id:string})=>player.id===id).name);
    expect(secondResult).toMatchObject({phase:'open',history:[...firstResult.history,{gameId:'mosaic',result:{type:'players',winners}}]});

    await stop();
    // Keep the terminal room and reproduce a lost result write in the party snapshot.
    writeFileSync(partyFile,beforeMosaicFinish);
    await start(true,true);
    const recoveredResult=(await call(path,host.cookie)).data;
    expect(recoveredResult).toMatchObject({phase:'open',history:[...firstResult.history,{gameId:'mosaic',result:{type:'players',winners}}]});
    const thirdEpoch=recoveredResult.epoch;
    expect((await call(`${path}/command`,shadow.cookie,{type:'vote',epoch:thirdEpoch,version:0,gameId:'mosaic'})).status).toBe(200);
    for(const player of [shadow,detective]){
      expect((await call(`${path}/command`,player.cookie,{type:'ready',epoch:thirdEpoch,version:0,ready:true})).status).toBe(200);
    }
    const thirdRevision=(await call(path,shadow.cookie)).data.revision;
    const third=await call(`${path}/launch`,shadow.cookie,{epoch:thirdEpoch,revision:thirdRevision,requestId:'cancel-this-table'});
    expect(third.data.canCancel).toBe(true);
    expect((await call(`${path}/cancel`,detective.cookie,{epoch:thirdEpoch})).status).toBe(404);
    expect((await call(`${path}/cancel`,shadow.cookie,{epoch:nextEpoch})).status).toBe(409);
    const canceled=await call(`${path}/cancel`,shadow.cookie,{epoch:thirdEpoch});
    expect(canceled.data).toMatchObject({phase:'open',history:recoveredResult.history});
    expect(canceled.data.epoch).toBeGreaterThan(thirdEpoch);
    expect(readdirSync(directory)).not.toContain(`${third.data.roomCode}.party.json`);

    await stop();
    await start(false, true);
    expect((await call(tablePath, shadow.cookie)).status).toBe(404);
    expect((await call(`${tablePath}/join`, host.cookie, { name: 'Host' })).status).toBe(404);
    expect((await call('/api/tables', '', { name: 'Ordinary host', gameId: 'mosaic' })).status).toBe(201);
  } finally {
    await stop();
    rmSync(directory, { recursive: true, force: true });
  }
}, 40_000);
