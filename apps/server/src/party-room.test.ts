import { createHash } from 'node:crypto';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { expect, test } from 'vitest';
import { WebSocket } from 'ws';
import { nextBotAction as nextGuildforgeMove } from '@opentaverns/guildforge/simulate';
import { nextBotAction as nextMosaicMove } from '@opentaverns/mosaic/simulate';
import { nextBotAction as nextNightMove } from '@opentaverns/night-transit/simulate';
import { PartyStore } from './party-store';
import { PartyInboxStore } from './party-inbox';
import { INBOX_TTL } from './club-inbox';
import { mosaicHistoryLifetimeMs } from './mosaic-archive-store';
import { nightHistoryLifetimeMs } from './night-transit-archive-store';

const origin = 'http://127.0.0.1:3107';
const fixtureKey = Buffer.alloc(32, 63).toString('base64url');
const historyKey=Buffer.alloc(32,71).toString('base64url');
const capability='/api/previews/night-transit-history';

test('one private party finishes Night Transit and Mosaic through restart, host transfer and flag rollback', async () => {
  const root = resolve('.test-data');
  mkdirSync(root, { recursive: true });
  const workspace = mkdtempSync(join(root, 'party-room-'));
  const directory = join(workspace, 'source');
  const bundle = join(workspace, 'server.mjs');
  mkdirSync(directory, { mode: 0o700 });
  const testClock=join(workspace,'retention-clock.mjs'),testTime=join(workspace,'retention-time');
  writeFileSync(testClock, "import {readFileSync} from 'node:fs'; Date.now = () => Number(readFileSync(process.env.PARTY_FIXTURE_CLOCK, 'utf8'));\n");
  function time(value:number) {
    writeFileSync(testTime+'.next',String(value));
    renameSync(testTime+'.next',testTime);
  }
  // Only for the disposable tree created here. Include filenames and bytes, not timestamps.
  function fingerprint(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
      const file = join(dir, entry.name);
      if (entry.isDirectory()) return fingerprint(file).map(member => entry.name + '/' + member);
      if (!entry.isFile()) throw Error('Unexpected nonregular fixture entry.');
      return [entry.name + ':' + createHash('sha256').update(readFileSync(file)).digest('hex')];
    }).sort();
  }
  function copyTree(src: string, dst: string, filter?: (file: string) => boolean) {
    cpSync(src, dst, { recursive: true, filter });
    const syncModes = (from: string, to: string) => {
      chmodSync(to, lstatSync(from).mode & 0o777);
      for (const entry of readdirSync(to, { withFileTypes: true })) {
        const nextFrom = join(from, entry.name), nextTo = join(to, entry.name);
        if (entry.isDirectory()) syncModes(nextFrom, nextTo);
        else if (entry.isFile()) chmodSync(nextTo, lstatSync(nextFrom).mode & 0o777);
      }
    };
    syncModes(src, dst);
  }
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
  async function start(preview: boolean, launch: boolean, history=true, historyKeyInput=historyKey, dataDirectory=directory, clock=false) {
    output = '';
    server = spawn(process.execPath, [...(clock?['--import',testClock]:[]),bundle, '--development', '--port=3107', '--loopback'], {
      stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, PARTY_FIXTURE_CLOCK: testTime, OPENTAVERNS_DATA_DIR: dataDirectory,
        OPENTAVERNS_DISABLE_GAME_NIGHT: preview ? '0' : '1', OPENTAVERNS_PARTY_LAUNCH_PREVIEW: launch ? '1' : '0',
        OPENTAVERNS_MOSAIC_REPLAY_PREVIEW:'1', OPENTAVERNS_PARTY_INBOX_PREVIEW:clock?'1':'',
        OPENTAVERNS_NIGHT_HISTORY_PREVIEW:history?'1':'0',OPENTAVERNS_NIGHT_HISTORY_KEY:historyKeyInput,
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
  async function call(path: string, cookie = '', data?: object, extra:Record<string,string>={}) {
    const response = await fetch(origin + path, { method: data ? 'POST' : 'GET', headers: {
      origin, ...(cookie ? { cookie } : {}), ...(data ? { 'content-type': 'application/json' } : {}),...extra,
    }, body: data ? JSON.stringify(data) : undefined });
    return { status: response.status, cookie: response.headers.get('set-cookie')?.split(';')[0], headers:response.headers, data: await response.json() };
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
    expect(await call(capability)).toMatchObject({status:200,data:{enabled:true},cookie:undefined});
    const host = await call('/api/parties', '', { name: 'Host', role: 'spectator' });
    expect(host.status).toBe(201);
    const partyId = host.data.id;
    const path = `/api/parties/${partyId}`;
    const nightUrl=path+'/night-transit-history';
    const historyFile=join(directory,'night-transit-history','history.json');
    const partyFile=join(directory,'parties',`${partyId}.json`);
    const stranger=await call('/api/parties','',{name:'Elsewhere',role:'player'});
    const outsider=()=>call(nightUrl,stranger.cookie);
    const hidden={status:404,data:{error:'Replay not found.'}};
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
    const firstFrame=nightUrl+'/'+game.data.matchId+'/0';
    expect((await call(nightUrl,shadow.cookie)).data).toEqual({matches:[]});
    expect(await call(firstFrame,shadow.cookie)).toMatchObject(hidden);
    expect(existsSync(historyFile)).toBe(false);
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
    const beforeNightFinish=readFileSync(partyFile);
    const night=await finishMatch(code,[shadow.cookie!,detective.cookie!],nextNightMove);
    let firstResult=(await call(path,host.cookie)).data;
    expect(firstResult).toMatchObject({ phase:'open',launch:null,history:[{gameId:'night-transit',result:{type:'team',winner:night.winner}}] });
    expect(firstResult.epoch).toBeGreaterThan(epoch);
    expect(firstResult.members.every((member:{ready:boolean})=>!member.ready)).toBe(true);
    expect(JSON.stringify(firstResult.history)).not.toContain(note);
    expect(JSON.stringify(firstResult.history)).not.toContain(launchId);
    const listed=await call(nightUrl,shadow.cookie);
    expect(listed).toMatchObject({status:200,data:{matches:[{matchId:game.data.matchId,completedAt:firstResult.history[0].completedAt,frames:night.revision}]}});
    const {completedAt:oldTime,...first}=(await call(firstFrame,shadow.cookie)).data;
    expect(oldTime).toBe(firstResult.history[0].completedAt);
    expect(first).toMatchObject({phase:'SHADOW',frame:0,events:[]});
    const finalUrl=nightUrl+'/'+game.data.matchId+'/'+night.revision;
    const final=await call(finalUrl,detective.cookie);
    expect(final).toMatchObject({status:200,data:{phase:'GAME_OVER',winner:night.winner,reason:night.reason}});
    expect(final.headers.get('cache-control')).toBe('no-store');
    expect(final.headers.get('cross-origin-resource-policy')).toBe('same-origin');
    const transcript=JSON.stringify(final.data);
    expect(transcript).not.toContain(note);
    expect(transcript).not.toMatch(/"(?:seed|rng|actionLog|shadowLocation|self|truth|team|shadow|pings|notes|occupied)":/);
    const stored=readFileSync(historyFile,'utf8');
    expect(stored).not.toContain(note);
    for(const person of [host,shadow,detective]) {
      expect(transcript).not.toContain(person.data.self.id);
      expect(stored).not.toContain(person.data.self.id);
    }
    expect((await call(nightUrl,host.cookie)).data).toEqual({matches:[]});
    expect(await outsider()).toMatchObject(hidden);
    for(const [url,cookie,headers] of [
      [firstFrame,host.cookie,{}],[firstFrame,stranger.cookie,{}],[firstFrame,'',{}],
      [firstFrame,shadow.cookie+'; '+shadow.cookie,{}],[firstFrame,shadow.cookie,{origin:'https://foreign.invalid'}],
      [firstFrame,shadow.cookie,{'x-forwarded-host':'127.0.0.1:3107'}],[firstFrame,shadow.cookie,{'sec-fetch-site':'cross-site'}],
      [firstFrame+'?unused=1',shadow.cookie,{}],[firstFrame+'0',shadow.cookie,{}],
      [firstFrame.slice(0,-1)+'121',shadow.cookie,{}],
      [firstFrame.replace(partyId,stranger.data.id),shadow.cookie,{}],
    ] as [string,string,Record<string,string>][])expect(await call(url,cookie,undefined,headers)).toMatchObject(hidden);

    await stop();
    await start(true,true,false);
    expect((await call(capability)).data).toEqual({enabled:false});
    expect(await call(firstFrame,shadow.cookie)).toMatchObject(hidden);
    expect((await call(tablePath,shadow.cookie)).data.game.phase).toBe('GAME_OVER');
    await stop();
    await start(true,true,true,fixtureKey);
    expect((await call(capability)).data).toEqual({enabled:false});
    expect(await call(firstFrame,shadow.cookie)).toMatchObject(hidden);
    expect((await call(path,host.cookie)).data.history).toEqual(firstResult.history);

    await stop();
    // Wrong, but schema-valid winning side supplies no archival authority.
    const committed=JSON.parse(readFileSync(partyFile,'utf8'));
    committed.history[0].result.winner=night.winner==='SHADOW'?'DETECTIVES':'SHADOW';
    writeFileSync(partyFile,JSON.stringify(committed));
    rmSync(historyFile);
    await start(true,true);
    expect(await call(firstFrame,shadow.cookie)).toMatchObject(hidden);
    expect(existsSync(historyFile)).toBe(false);
    await stop();
    // Retry from terminal room + original pending result; recreate receipt and archive in startup order.
    writeFileSync(partyFile,beforeNightFinish);
    await start(true,true);
    firstResult=(await call(path,host.cookie)).data;
    expect(firstResult).toMatchObject({phase:'open',history:[{gameId:'night-transit',result:{type:'team',winner:night.winner}}]});
    const {completedAt,...recoveredFirst}=(await call(firstFrame,shadow.cookie)).data;
    expect(completedAt).toBe(firstResult.history[0].completedAt);
    expect(recoveredFirst).toEqual(first);
    expect((await call(finalUrl,detective.cookie)).data).toEqual({...final.data,completedAt});
    expect((await call(capability)).data).toEqual({enabled:true});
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
    expect((await call(firstFrame,shadow.cookie)).status).toBe(200);
    // Rehearse a cold restore, not just another start against the same directory.
    const expectedFrame = (await call(firstFrame, shadow.cookie)).data;
    await stop();
    const backup = join(workspace, 'cold-backup');
    const restored = join(workspace, 'restored');
    const sourceBefore = fingerprint(directory);
    // A shutdown may leave a stale runtime lock. It is not game data or a transferable lease.
    copyTree(directory, backup, file => file !== join(directory, 'server.lock'));
    const backupBefore = fingerprint(backup);
    expect(backupBefore).toEqual(sourceBefore.filter(entry => !entry.startsWith('server.lock:')));
    copyTree(backup, restored);
    expect(fingerprint(restored)).toEqual(backupBefore);

    // Reuse the same synthetic keys and browser identities at the same origin. A copy
    // of a directory alone does not grant a player or transfer an identity.
    await start(true, true, true, historyKey, restored);
    expect((await call(path, host.cookie)).data).toMatchObject({phase:'open', history:recoveredResult.history});
    const restoredGame = await call(mosaicTablePath, detective.cookie);
    expect(mosaic.phase).toBe('GAME_OVER');
    expect(restoredGame).toMatchObject({status:200,data:{game:{phase:mosaic.phase,revision:mosaic.revision,winners:mosaic.winners}}});
    const replay = await call(firstFrame, shadow.cookie);
    expect(replay.status).toBe(200);
    expect(replay.data).toEqual(expectedFrame);
    expect(await call(firstFrame, host.cookie)).toMatchObject(hidden); // spectator
    expect(await call(firstFrame, stranger.cookie)).toMatchObject(hidden); // other party
    expect((await call(mosaicTablePath)).status).toBe(404);
    // A real write must reach only the restore. The new host rotates the party invite.
    expect((await call(path + '/invite', shadow.cookie, {})).status).toBe(201);
    await stop();
    expect(readFileSync(join(restored, 'parties', partyId + '.json')))
      .not.toEqual(readFileSync(join(backup, 'parties', partyId + '.json')));
    expect(fingerprint(backup)).toEqual(backupBefore);
    expect(fingerprint(directory)).toEqual(sourceBefore);

    // Advance only a disposable restored server's clock. Archive retention is
    // seconds-based, while ordinary party results are independent of replay.
    const retention=join(workspace,'retention');
    copyTree(backup,retention);
    const expires=expectedFrame.completedAt+nightHistoryLifetimeMs;
    const retainedFile=join(retention,'night-transit-history','history.json');
    const beforeExpiry=readFileSync(retainedFile,'utf8');
    time(expires-1000);
    await start(true,true,true,historyKey,retention,true);
    expect(await call(firstFrame,shadow.cookie)).toMatchObject({status:200,data:expectedFrame});
    time(expires);
    expect(await call(firstFrame,shadow.cookie)).toMatchObject(hidden);
    expect(await call(nightUrl,shadow.cookie)).toMatchObject({status:200,data:{matches:[]}});
    expect(readFileSync(retainedFile,'utf8')===beforeExpiry).toBe(true);
    time(expires+5*60_000);
    // No read or write request is needed to trigger the running server's sweep.
    await expect.poll(()=>JSON.parse(readFileSync(retainedFile,'utf8')).manifest.items.length,{timeout:4000}).toBe(0);
    await stop();
    await start(true,true,true,historyKey,retention,true);
    expect(await call(path,shadow.cookie)).toMatchObject({status:200,data:{history:recoveredResult.history}});
    expect(await call(firstFrame,shadow.cookie)).toMatchObject(hidden);
    expect(await call(nightUrl,shadow.cookie)).toMatchObject({status:200,data:{matches:[]}});
    expect(JSON.parse(readFileSync(retainedFile,'utf8')).manifest.items).toHaveLength(0);
    await stop();
    expect(fingerprint(backup)).toEqual(backupBefore);
    expect(fingerprint(directory)).toEqual(sourceBefore);

    // Mosaic history has its own cutoff and keeps the party's result receipt.
    const mosaicRetention=join(workspace,'mosaic-retention');
    copyTree(backup,mosaicRetention);
    const mosaicUrl=path+'/mosaic-history';
    const mosaicFile=join(mosaicRetention,'mosaic-history','history.json');
    const beforeMosaicExpiry=readFileSync(mosaicFile,'utf8');
    const mosaicEntries=JSON.parse(beforeMosaicExpiry).entries;
    expect(mosaicEntries).toHaveLength(1);
    const [mosaicMatch]=mosaicEntries;
    const mosaicFrame=mosaicUrl+'/'+mosaicMatch.matchId+'/0';
    const mosaicExpiry=mosaicMatch.completedAt+mosaicHistoryLifetimeMs;
    // Seed a separate synthetic inbox while the copy's writer is stopped.
    // The global clock will age its first row out; no inbox request is made.
    const seededInbox=new PartyInboxStore(mosaicRetention);
    const created=Math.floor(mosaicExpiry/1000)*1000-INBOX_TTL*1000;
    seededInbox.command(partyId,'retention-fixture',{type:'preferences',enabledKinds:['match'],quiet:null},created-1);
    seededInbox.notify(partyId,'retention-fixture','match','expired-notice',created);
    seededInbox.notify(partyId,'retention-fixture','match','kept-notice',created+86_400_000);
    const inboxDir=join(mosaicRetention,'party-inboxes-v1');
    const inboxFile=join(inboxDir,readdirSync(inboxDir)[0]!);
    const inspectInbox=()=>JSON.parse(readFileSync(inboxFile,'utf8'));
    expect(inspectInbox().box.rows).toHaveLength(2);
    time(mosaicExpiry-1);
    await start(true,true,false,historyKey,mosaicRetention,true);
    expect(await call(mosaicFrame,shadow.cookie)).toMatchObject({status:200,data:{matchId:mosaicMatch.matchId}});
    expect(await call(mosaicFrame,host.cookie)).toMatchObject(hidden);
    expect(await call(mosaicUrl+'/stats',shadow.cookie)).toMatchObject({status:200,data:{played:1}});
    time(mosaicExpiry);
    expect(await call(mosaicFrame,shadow.cookie)).toMatchObject(hidden);
    expect(await call(mosaicUrl,shadow.cookie)).toMatchObject({status:200,data:{matches:[]}});
    expect(await call(mosaicUrl+'/stats',shadow.cookie)).toMatchObject({status:200,data:{played:0}});
    expect(readFileSync(mosaicFile,'utf8')).toBe(beforeMosaicExpiry);
    time(mosaicExpiry+5*60_000);
    await expect.poll(()=>JSON.parse(readFileSync(mosaicFile,'utf8')).entries.length,{timeout:4000}).toBe(0);
    await expect.poll(()=>inspectInbox().box.rows.length,{timeout:4000}).toBe(1);
    expect(inspectInbox().box.rows[0].created).toBe((created+86_400_000)/1000);
    expect(inspectInbox().box.prefs.enabled).toEqual(['match']);
    expect(inspectInbox().since.match).toBe(created-1);
    await stop();
    await start(true,true,false,historyKey,mosaicRetention,true);
    expect(await call(path,shadow.cookie)).toMatchObject({status:200,data:{history:recoveredResult.history}});
    expect(await call(mosaicFrame,shadow.cookie)).toMatchObject(hidden);
    expect(JSON.parse(readFileSync(mosaicFile,'utf8')).entries).toHaveLength(0);
    await stop();
    expect(fingerprint(backup)).toEqual(backupBefore);
    expect(fingerprint(directory)).toEqual(sourceBefore);

    await start(true, true);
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
    const lateInvite=await call(path+'/invite',shadow.cookie,{});
    const late=await call(path+'/join','',{name:'Late player',role:'player',invite:lateInvite.data.invite});
    expect(late.status).toBe(200);
    expect((await call(nightUrl,late.cookie)).data).toEqual({matches:[]});
    expect(await call(firstFrame,late.cookie)).toMatchObject(hidden);
    expect(await fetch(origin+path+'/command',{method:'POST',headers:{origin,cookie:detective.cookie!,'content-type':'application/json'},
      body:JSON.stringify({type:'leave',epoch:late.data.epoch})})).toMatchObject({status:204});
    expect(await call(firstFrame,detective.cookie)).toMatchObject(hidden);
    expect(await call(firstFrame,shadow.cookie)).toMatchObject({status:200});

    const ordinary=await call('/api/tables','',{name:'Ordinary Shadow',gameId:'night-transit'});
    const ordinaryPath='/api/tables/'+ordinary.data.code;
    expect(ordinary.status).toBe(201);
    await connect(ordinary.data.code,ordinary.cookie!);
    expect((await call(ordinaryPath+'/bots',ordinary.cookie,{})).status).toBe(200);
    const ordinaryStart=await call(ordinaryPath+'/start',ordinary.cookie,{});
    expect(ordinaryStart.status).toBe(200);
    expect(JSON.parse(readFileSync(join(directory,ordinary.data.code+'.json'),'utf8')).table).not.toHaveProperty('nightHistory');
    expect(await call(nightUrl+'/'+ordinaryStart.data.matchId+'/0',shadow.cookie)).toMatchObject(hidden);

    await stop();
    await start(false, true);
    expect((await call(capability)).data).toEqual({enabled:false});
    expect(await call(firstFrame,shadow.cookie)).toMatchObject(hidden);
    expect((await call(tablePath, shadow.cookie)).status).toBe(404);
    expect((await call(`${tablePath}/join`, host.cookie, { name: 'Host' })).status).toBe(404);
    expect((await call('/api/tables', '', { name: 'Ordinary host', gameId: 'mosaic' })).status).toBe(201);
  } finally {
    await stop();
    rmSync(workspace, { recursive: true, force: true });
  }
}, 40_000);

test('production-mode private Game Night completes Guildforge and Mosaic across restart, cold restore and rollback', async () => {
  const root = resolve('.test-data');
  mkdirSync(root, { recursive: true });
  const workspace = mkdtempSync(join(root, 'party-prod-'));
  const directory = join(workspace, 'source');
  const backup = join(workspace, 'backup');
  const bundle = join(workspace, 'server.mjs');
  mkdirSync(directory, { mode: 0o700 });
  const prodOrigin = 'http://127.0.0.1:3117';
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
  async function start(dir = directory, disableGameNight = false) {
    output = '';
    server = spawn(process.execPath, [bundle, '--port=3117', '--loopback'], {
      stdio: ['ignore', 'ignore', 'pipe'],
      env: { ...process.env, OPENTAVERNS_DATA_DIR: dir, ...(disableGameNight ? { OPENTAVERNS_DISABLE_GAME_NIGHT: '1' } : {}) },
    });
    server.stderr!.on('data', chunk => { output += chunk.toString(); });
    for (let attempt = 0; attempt < 100; attempt++) {
      if (server.exitCode !== null) throw Error(output);
      try { if ((await fetch(`${prodOrigin}/health`)).ok) return; } catch { /* Wait for listen. */ }
      await delay(50);
    }
    throw Error(`Production Game Night server failed to start. ${output}`);
  }
  async function call(path: string, cookie = '', data?: object) {
    const response = await fetch(prodOrigin + path, {
      method: data ? 'POST' : 'GET',
      headers: { origin: prodOrigin, ...(cookie ? { cookie } : {}), ...(data ? { 'content-type': 'application/json' } : {}) },
      body: data ? JSON.stringify(data) : undefined,
    });
    return { status: response.status, cookie: response.headers.get('set-cookie')?.split(';')[0], data: await response.text().then(t => t ? JSON.parse(t) : null) };
  }
  async function connect(code: string, cookie: string) {
    const socket = new WebSocket(`${prodOrigin.replace('http', 'ws')}/ws?table=${code}`, { headers: { cookie, origin: prodOrigin } });
    sockets.add(socket);
    const [frame] = await once(socket, 'message');
    return { socket, state: JSON.parse(frame.toString()).state };
  }
  async function finish<View>(code: string, playerCookies: string[], choose: (view: View, actor: string) => object | null) {
    const players = new Map<string, { cookie: string; socket: WebSocket }>();
    for (const cookie of playerCookies) {
      const { state, socket } = await connect(code, cookie);
      players.set(state.self, { cookie, socket });
    }
    const roomUrl = `/api/tables/${code}`;
    let view = (await call(roomUrl, playerCookies[0])).data;
    for (let turn = 0; turn < 300; turn++) {
      if (view.game.phase === 'GAME_OVER' || view.game.phase === 'MATCH_OVER') return view.game;
      const actor = view.game.active;
      const player = players.get(actor)!;
      view = (await call(roomUrl, player.cookie)).data;
      const revision = view.game.revision;
      const action = choose(view.game, actor);
      expect(action).toBeTruthy();
      const accepted = expect.poll(async () => (await call(roomUrl, player.cookie)).data.game.revision).toBeGreaterThan(revision);
      player.socket.send(JSON.stringify({ type: 'GAME_ACTION', id: crypto.randomUUID(), matchId: view.matchId, expectedRevision: revision, action }));
      await accepted;
      view = (await call(roomUrl, player.cookie)).data;
    }
    throw Error('Match exceeded turn limit.');
  }

  try {
    await build({ entryPoints: ['apps/server/src/index.ts'], bundle: true, platform: 'node', format: 'esm', external: ['ws', 'zod', 'cookie'], outfile: bundle });
    await start();
    expect(lstatSync(join(directory, 'party-identity-key')).mode & 0o777).toBe(0o600);
    const available = await fetch(`${prodOrigin}/api/parties`);
    expect(available.status).toBe(204);
    expect(available.headers.get('x-opentaverns-party-launch')).toBe('1');

    const host = await call('/api/parties', '', { name: 'Captain', role: 'player' });
    expect(host.status).toBe(201);
    const path = `/api/parties/${host.data.id}`;
    const invited = await call(`${path}/invite`, host.cookie, {});
    const guest = await call(`${path}/join`, '', { name: 'Artisan', role: 'player', invite: invited.data.invite });
    expect(guest.status).toBe(200);
    const epoch1 = guest.data.epoch;
    await call(`${path}/command`, host.cookie, { type: 'vote', epoch: epoch1, version: 0, gameId: 'guildforge' });
    await call(`${path}/command`, host.cookie, { type: 'ready', epoch: epoch1, version: 0, ready: true });
    await call(`${path}/command`, guest.cookie, { type: 'ready', epoch: epoch1, version: 0, ready: true });
    const rev1 = (await call(path, host.cookie)).data.revision;
    const launch1 = await call(`${path}/launch`, host.cookie, { epoch: epoch1, revision: rev1, requestId: 'round-1-guildforge' });
    expect(launch1.status).toBe(200);
    const gfCode = launch1.data.roomCode as string;
    await Promise.all([connect(gfCode, host.cookie!), connect(gfCode, guest.cookie!)]);
    expect((await call(`/api/tables/${gfCode}/start`, host.cookie, {})).status).toBe(200);
    await finish(gfCode, [host.cookie!, guest.cookie!], view => nextGuildforgeMove(view as never));

    // Restart mid-session between consecutive games; auto-generated party-identity-key persists cleanly.
    await stop();
    await start();
    const afterGame1 = await call(path, guest.cookie);
    expect(afterGame1.status).toBe(200);
    expect(afterGame1.data.history).toHaveLength(1);
    expect(afterGame1.data.history[0].gameId).toBe('guildforge');

    const epoch2 = afterGame1.data.epoch;
    await call(`${path}/command`, host.cookie, { type: 'vote', epoch: epoch2, version: 0, gameId: 'mosaic' });
    await call(`${path}/command`, host.cookie, { type: 'ready', epoch: epoch2, version: 0, ready: true });
    await call(`${path}/command`, guest.cookie, { type: 'ready', epoch: epoch2, version: 0, ready: true });
    const rev2 = (await call(path, host.cookie)).data.revision;
    const launch2 = await call(`${path}/launch`, host.cookie, { epoch: epoch2, revision: rev2, requestId: 'round-2-mosaic' });
    expect(launch2.status).toBe(200);
    const mxCode = launch2.data.roomCode as string;
    await Promise.all([connect(mxCode, host.cookie!), connect(mxCode, guest.cookie!)]);
    expect((await call(`/api/tables/${mxCode}/start`, host.cookie, {})).status).toBe(200);
    await finish(mxCode, [host.cookie!, guest.cookie!], (view, actor) => nextMosaicMove(view as never, actor));

    const afterGame2 = await call(path, host.cookie);
    expect(afterGame2.data.history.map((entry: { gameId: string }) => entry.gameId)).toEqual(['guildforge', 'mosaic']);

    // Cold restore into an isolated fresh directory.
    await stop();
    cpSync(directory, backup, { recursive: true, filter: p => !p.endsWith('server.lock') });
    chmodSync(backup, 0o700);
    chmodSync(join(backup, 'party-identity-key'), 0o600);
    await start(backup);
    const restored = await call(path, guest.cookie);
    expect(restored.status).toBe(200);
    expect(restored.data.history).toEqual(afterGame2.data.history);

    // Rollback seals Game Night routes without removing persisted state.
    await stop();
    await start(backup, true);
    expect((await call('/api/parties', host.cookie)).status).toBe(404);
    expect((await call(path, host.cookie)).status).toBe(404);
    expect((await call(`/api/tables/${mxCode}`, host.cookie)).status).toBe(404);
    expect((await call('/api/tables', '', { name: 'Guest', gameId: 'mosaic' })).status).toBe(201);
  } finally {
    await stop();
    rmSync(workspace, { recursive: true, force: true });
  }
}, 45_000);
