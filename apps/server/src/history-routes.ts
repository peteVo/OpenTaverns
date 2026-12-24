import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';
import type { BlackoutRecapStore } from './blackout-recap-store';
import type { LocalHistoryStore } from './local-history-store';
import { localHistoryLifetimeMs, maxEntriesPerOwner, summarizeLocalHistory } from './local-history-store';
import type { ReplayConsentStore } from './replay-consent';
import type { TrioRecapStore } from './trio-recap-store';
import type { MosaicArchiveStore } from './mosaic-archive-store';
import { linkedRoomActor } from './party-http';
import type { TidecallScorecardStore } from './tidecall-scorecard-store';

type HistoryArchiveView = {
  list(actor: string): unknown;
  getFrame(matchId: string, actor: string, frame: number): unknown;
};

type PartyReviewView = {
  list(partyId: string, memberId: string): unknown;
  review(partyId: string, matchId: string, memberId: string): unknown;
};

type PartyLookup = {
  asyncParty(partyId: string, actor: string): { member: boolean; players: { id: string }[] } | undefined;
  listForGuest(req: IncomingMessage): { partyId: string; memberId: string; role: 'player' | 'spectator'; resultCount: number; lastResultAt: number | null }[];
};

export type HistoryRouteDeps = {
  send: (res: ServerResponse, status: number, data: unknown) => void;
  sameOrigin: (req: IncomingMessage) => boolean;
  readBody: (req: IncomingMessage) => Promise<unknown>;
  partyPreviewKey: Buffer | null;
  partyOrigin: (req: IncomingMessage) => string | undefined;
  getPartyApi: () => PartyLookup;
  mosaicArchive: MosaicArchiveStore | null;
  starloomArchive: HistoryArchiveView | null;
  wildwaysArchive: HistoryArchiveView | null;
  clockworkArchive: HistoryArchiveView | null;
  nightArchive: HistoryArchiveView | null;
  blackoutRecap: BlackoutRecapStore | null;
  tidecallScorecards: TidecallScorecardStore | null;
  hearthlandsReviews: PartyReviewView | null;
  saigonGridReviews: PartyReviewView | null;
  werewolfReviews: PartyReviewView | null;
  localHistory: LocalHistoryStore | null;
  replayConsent: ReplayConsentStore | null;
  trioRecap?: TrioRecapStore | null;
};

const nightHistoryPath = /^\/api\/parties\/([a-f0-9]{48})\/night-transit-history(?:\/([a-f0-9]{24})\/(0|[1-9][0-9]{0,2}))?$/;
const nightHistoryPrefix = /^\/api\/parties\/[a-f0-9]{48}\/night-transit-history(?:[/?]|$)/;
const replayPath = /^\/api\/parties\/([a-f0-9]{48})\/mosaic-history(?:\/([a-f0-9]{24})\/(0|[1-9]|[1-3][0-9]|40))?$/;
const starloomHistoryPrefix = /^\/api\/parties\/[a-f0-9]{48}\/starloom-history(?:[/?]|$)/;
const starloomHistoryPath = /^\/api\/parties\/([a-f0-9]{48})\/starloom-history(?:\/([a-f0-9]{24})\/(0|[1-9][0-9]?))?$/;
const wildwaysHistoryPrefix = /^\/api\/parties\/[a-f0-9]{48}\/wildways-history(?:[/?]|$)/;
const wildwaysHistoryPath = /^\/api\/parties\/([a-f0-9]{48})\/wildways-history(?:\/([a-f0-9]{24})\/(0|[1-9][0-9]?))?$/;
const clockworkHistoryPrefix = /^\/api\/parties\/[a-f0-9]{48}\/clockwork-history(?:[/?]|$)/;
const clockworkHistoryPath = /^\/api\/parties\/([a-f0-9]{48})\/clockwork-history(?:\/([a-f0-9]{24})\/(0|[1-2][0-9]|3[0-2]|[1-9]))?$/;
const blackoutRecapPath = /^\/api\/parties\/([a-f0-9]{48})\/blackout-recap(?:\/([a-f0-9]{24})\/(0|[1-9][0-9]?))?$/;
const tidecallScorecardPath = /^\/api\/parties\/([a-f0-9]{48})\/tidecall-scorecard(?:\/([a-f0-9]{24}))?$/;
const partyReviewPath = /^\/api\/parties\/([a-f0-9]{48})\/(hearthlands|saigon-grid|werewolf)-review(?:\/([a-f0-9]{24}))?$/;

function readStrictGuestCookie(req: IncomingMessage): { ok: boolean; token?: string } {
  const names = req.rawHeaders.filter((_, i) => !(i % 2)).map(k => k.toLowerCase());
  if (['host', 'origin', 'cookie', 'sec-fetch-site'].some(n => names.filter(k => k === n).length > 1)) return { ok: false };
  const values = (req.headers.cookie ?? '').split(';').map(p => p.trim()).filter(p => p.split('=', 1)[0]?.trim() === 'ot_session');
  if (!values.length) return { ok: true };
  const raw = values[0]!.slice('ot_session='.length);
  if (values.length !== 1 || !values[0]!.startsWith('ot_session=') || !/^[A-Za-z0-9_-]{43}$/.test(raw) ||
    Buffer.from(raw, 'base64url').toString('base64url') !== raw) {
    return { ok: false };
  }
  return { ok: true, token: raw };
}

export function createHistoryRoutes(deps: HistoryRouteDeps) {
  const {
    send, sameOrigin, readBody, partyPreviewKey, partyOrigin, getPartyApi,
    mosaicArchive, starloomArchive, wildwaysArchive, clockworkArchive, nightArchive,
    blackoutRecap, tidecallScorecards, hearthlandsReviews, saigonGridReviews, werewolfReviews,
    localHistory,
    replayConsent,
    trioRecap = null,
  } = deps;

  function serveNightHistory(req: IncomingMessage, res: ServerResponse) {
    const raw = req.url ?? '';
    if (!nightHistoryPrefix.test(raw)) return false;
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const absent = () => { send(res, 404, { error: 'Replay not found.' }); return true; };
    const match = nightHistoryPath.exec(raw);
    const names = req.rawHeaders.filter((_, i) => !(i % 2)).map(k => k.toLowerCase());
    const site = req.headers['sec-fetch-site'];
    const origin = req.headers.origin;
    if (!match || !nightArchive || req.method !== 'GET' || req.headers.upgrade ||
      (site !== undefined && site !== 'same-origin') || (origin === undefined && site !== 'same-origin') ||
      ['host', 'origin', 'cookie', 'sec-fetch-site'].some(n => names.filter(k => k === n).length > 1)) return absent();
    const [, partyId, matchId, frame] = match;
    const actor = linkedRoomActor(req, partyPreviewKey, partyId!, partyOrigin);
    if (!actor) return absent();
    try {
      if (!getPartyApi().asyncParty(partyId!, actor)?.member) return absent();
      if (!matchId) { send(res, 200, { matches: nightArchive.list(actor) }); return true; }
      const i = Number(frame);
      const view = i <= 120 ? nightArchive.getFrame(matchId, actor, i) : null;
      if (!view) return absent();
      send(res, 200, view);
      return true;
    } catch { return absent(); }
  }

  function serveHistoryEndpoint(req: IncomingMessage, res: ServerResponse, archive: HistoryArchiveView | null, prefix: RegExp, pathPattern: RegExp) {
    const raw = req.url ?? '';
    if (!prefix.test(raw)) return false;
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const absent = () => { send(res, 404, { error: 'Replay not found.' }); return true; };
    const match = pathPattern.exec(raw);
    const names = req.rawHeaders.filter((_, i) => !(i % 2)).map(k => k.toLowerCase());
    const site = req.headers['sec-fetch-site'];
    const origin = req.headers.origin;
    if (!match || !archive || req.method !== 'GET' || req.headers.upgrade ||
      (site !== undefined && site !== 'same-origin') || (origin === undefined && site !== 'same-origin') ||
      ['host', 'origin', 'cookie', 'sec-fetch-site'].some(n => names.filter(k => k === n).length > 1)) return absent();
    const [, partyId, matchId, frame] = match;
    const actor = linkedRoomActor(req, partyPreviewKey, partyId!, partyOrigin);
    if (!actor) return absent();
    try {
      if (!getPartyApi().asyncParty(partyId!, actor)?.member) return absent();
      if (!matchId) { send(res, 200, { matches: archive.list(actor) }); return true; }
      const view = archive.getFrame(matchId, actor, Number(frame));
      if (!view) return absent();
      send(res, 200, view);
      return true;
    } catch { return absent(); }
  }

  function serveBlackoutRecap(req: IncomingMessage, res: ServerResponse) {
    const raw = req.url ?? '';
    if (!/^\/api\/parties\/[a-f0-9]{48}\/blackout-recap(?:[/?]|$)/.test(raw)) return false;
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const absent = () => { send(res, 404, { error: 'Recap not found.' }); return true; };
    const match = blackoutRecapPath.exec(raw);
    const names = req.rawHeaders.filter((_, i) => !(i % 2)).map(k => k.toLowerCase());
    const site = req.headers['sec-fetch-site'];
    const origin = req.headers.origin;
    if (!match || !blackoutRecap || req.method !== 'GET' || req.headers.upgrade ||
      (site !== undefined && site !== 'same-origin') || (origin === undefined && site !== 'same-origin') ||
      ['host', 'origin', 'cookie', 'sec-fetch-site'].some(n => names.filter(k => k === n).length > 1)) return absent();
    const [, partyId, matchId, step] = match;
    const actor = linkedRoomActor(req, partyPreviewKey, partyId!, partyOrigin);
    if (!actor) return absent();
    try {
      const party = getPartyApi().asyncParty(partyId!, actor);
      if (!party?.member || !party.players.some(p => p.id === actor)) return absent();
      const result = matchId ? blackoutRecap.frame(partyId!, matchId, actor, Number(step)) : { matches: blackoutRecap.list(partyId!, actor) };
      if (!result) return absent();
      send(res, 200, result);
      return true;
    } catch { return absent(); }
  }

  function serveTidecallScorecard(req: IncomingMessage, res: ServerResponse) {
    const raw = req.url ?? '';
    if (!/^\/api\/parties\/[a-f0-9]{48}\/tidecall-scorecard(?:[/?]|$)/.test(raw)) return false;
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const absent = () => { send(res, 404, { error: 'Scorecard not found.' }); return true; };
    const match = tidecallScorecardPath.exec(raw);
    const names = req.rawHeaders.filter((_, i) => !(i % 2)).map(k => k.toLowerCase());
    const site = req.headers['sec-fetch-site'];
    const origin = req.headers.origin;
    if (!match || !tidecallScorecards || req.method !== 'GET' || req.headers.upgrade ||
      (site !== undefined && site !== 'same-origin') || (origin === undefined && site !== 'same-origin') ||
      ['host', 'origin', 'cookie', 'sec-fetch-site'].some(n => names.filter(k => k === n).length > 1)) return absent();
    const [, partyId, matchId] = match;
    const actor = linkedRoomActor(req, partyPreviewKey, partyId!, partyOrigin);
    if (!actor) return absent();
    try {
      const party = getPartyApi().asyncParty(partyId!, actor);
      if (!party?.member || !party.players.some(p => p.id === actor)) return absent();
      const result = matchId ? tidecallScorecards.scorecard(partyId!, matchId, actor) : { matches: tidecallScorecards.list(partyId!, actor) };
      if (!result) return absent();
      send(res, 200, result);
      return true;
    } catch { return absent(); }
  }

  function servePartyReview(req: IncomingMessage, res: ServerResponse) {
    const raw = req.url ?? '';
    if (!/^\/api\/parties\/[a-f0-9]{48}\/(?:hearthlands|saigon-grid|werewolf)-review(?:[/?]|$)/.test(raw)) return false;
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const absent = () => { send(res, 404, { error: 'Recap not found.' }); return true; };
    const match = partyReviewPath.exec(raw);
    const names = req.rawHeaders.filter((_, i) => !(i % 2)).map(k => k.toLowerCase());
    const site = req.headers['sec-fetch-site'];
    const origin = req.headers.origin;
    if (!match || req.method !== 'GET' || req.headers.upgrade ||
      (site !== undefined && site !== 'same-origin') || (origin === undefined && site !== 'same-origin') ||
      ['host', 'origin', 'cookie', 'sec-fetch-site'].some(n => names.filter(k => k === n).length > 1)) return absent();
    const [, partyId, slug, matchId] = match;
    const storeForSlug: PartyReviewView | null = slug === 'hearthlands' ? hearthlandsReviews : slug === 'saigon-grid' ? saigonGridReviews : werewolfReviews;
    if (!storeForSlug) return absent();
    const actor = linkedRoomActor(req, partyPreviewKey, partyId!, partyOrigin);
    if (!actor) return absent();
    try {
      const party = getPartyApi().asyncParty(partyId!, actor);
      if (!party?.member || !party.players.some(p => p.id === actor)) return absent();
      const result = matchId ? storeForSlug.review(partyId!, matchId, actor) : { matches: storeForSlug.list(partyId!, actor) };
      if (!result) return absent();
      send(res, 200, result);
      return true;
    } catch { return absent(); }
  }

  function serveTrioRecap(req: IncomingMessage, res: ServerResponse) {
    const raw = req.url ?? '';
    const match = /^\/api\/parties\/([a-f0-9]{48})\/(?:trio|standings)-recap$/.exec(raw);
    if (!match) return false;
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const absent = () => { send(res, 404, { error: 'Recap not found.' }); return true; };
    const names = req.rawHeaders.filter((_, i) => !(i % 2)).map(k => k.toLowerCase());
    const site = req.headers['sec-fetch-site'];
    const origin = req.headers.origin;
    if (!trioRecap || req.method !== 'GET' || req.headers.upgrade ||
      (site !== undefined && site !== 'same-origin') || (origin === undefined && site !== 'same-origin') ||
      ['host', 'origin', 'cookie', 'sec-fetch-site'].some(n => names.filter(k => k === n).length > 1)) return absent();
    const partyId = match[1]!;
    const actor = linkedRoomActor(req, partyPreviewKey, partyId, partyOrigin);
    if (!actor) return absent();
    try {
      const party = getPartyApi().asyncParty(partyId, actor);
      if (!party?.member || !party.players.some(p => p.id === actor)) return absent();
      send(res, 200, { matches: trioRecap.listForParty(partyId) });
      return true;
    } catch { return absent(); }
  }

  function handlePartyArchives(req: IncomingMessage, res: ServerResponse): boolean {
    return (
      serveNightHistory(req, res) ||
      serveHistoryEndpoint(req, res, starloomArchive, starloomHistoryPrefix, starloomHistoryPath) ||
      serveHistoryEndpoint(req, res, wildwaysArchive, wildwaysHistoryPrefix, wildwaysHistoryPath) ||
      serveHistoryEndpoint(req, res, clockworkArchive, clockworkHistoryPrefix, clockworkHistoryPath) ||
      serveBlackoutRecap(req, res) ||
      serveTidecallScorecard(req, res) ||
      servePartyReview(req, res) ||
      serveTrioRecap(req, res)
    );
  }

  async function handleLocalArchive(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    if (url.pathname === '/api/previews/local-archive') {
      if (req.url !== url.pathname) { send(res, 404, { error: 'Archive not found.' }); return true; }
      send(res, req.method === 'GET' ? 200 : 405, req.method === 'GET' ? { enabled: !!localHistory } : { error: 'Method not allowed.' });
      return true;
    }
    if (!['/api/archive', '/api/archive/export', '/api/archive/clear'].includes(url.pathname)) return false;
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!localHistory || url.search || req.url !== url.pathname || req.headers.upgrade) {
      send(res, 404, { error: 'Archive not found.' });
      return true;
    }
    const clearing = url.pathname === '/api/archive/clear';
    if (req.method !== (clearing ? 'POST' : 'GET')) {
      send(res, 405, { error: 'Method not allowed.' });
      return true;
    }
    const site = req.headers['sec-fetch-site'];
    if ((site !== undefined && site !== 'same-origin') ||
      (clearing ? (!req.headers.origin || !sameOrigin(req)) : (req.headers.origin !== undefined && !sameOrigin(req)))) {
      send(res, 403, { error: 'This request came from another site.' });
      return true;
    }
    if (clearing && !/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'] ?? '')) {
      send(res, 415, { error: 'Use JSON.' });
      return true;
    }
    const cookieCheck = readStrictGuestCookie(req);
    if (!cookieCheck.ok) {
      send(res, 400, { error: 'Invalid guest session.' });
      return true;
    }
    if (clearing) {
      try { z.object({}).strict().parse(await readBody(req)); }
      catch { send(res, 400, { error: 'Invalid request.' }); return true; }
      if (!cookieCheck.token) { send(res, 200, { cleared: 0 }); return true; }
      const parties = getPartyApi().listForGuest(req);
      const ownerKeys = [localHistory.ownerForGuest(cookieCheck.token), ...parties.map(p => localHistory.ownerForPartyMember(p.partyId, p.memberId))];
      send(res, 200, { cleared: localHistory.clearOwners(ownerKeys) });
      return true;
    }
    const retentionDays = Math.round(localHistoryLifetimeMs / (24 * 60 * 60 * 1000));
    if (!cookieCheck.token) {
      const empty = {
        version: 1 as const,
        hasSession: false,
        retentionDays,
        maxEntries: maxEntriesPerOwner,
        entries: [],
        stats: summarizeLocalHistory([]),
        parties: [],
      };
      if (url.pathname === '/api/archive/export') {
        res.setHeader('Content-Disposition', 'attachment; filename="opentaverns-local-archive.json"');
        send(res, 200, { version: 1 as const, scope: 'browser-session-local' as const, exportedAt: Date.now(), retentionDays, maxEntries: maxEntriesPerOwner, entries: [], stats: empty.stats });
        return true;
      }
      send(res, 200, empty);
      return true;
    }
    const parties = getPartyApi().listForGuest(req);
    const ownerKeys = [localHistory.ownerForGuest(cookieCheck.token), ...parties.map(p => localHistory.ownerForPartyMember(p.partyId, p.memberId))];
    const entries = localHistory.readForOwners(ownerKeys);
    const stats = summarizeLocalHistory(entries);
    if (url.pathname === '/api/archive/export') {
      res.setHeader('Content-Disposition', 'attachment; filename="opentaverns-local-archive.json"');
      send(res, 200, { version: 1 as const, scope: 'browser-session-local' as const, exportedAt: Date.now(), retentionDays, maxEntries: maxEntriesPerOwner, entries, stats });
      return true;
    }
    send(res, 200, {
      version: 1 as const,
      hasSession: true,
      retentionDays,
      maxEntries: maxEntriesPerOwner,
      entries,
      stats,
      parties: parties.map(({ partyId, role, resultCount, lastResultAt }) => ({ partyId, role, resultCount, lastResultAt })),
    });
    return true;
  }

  function handleHistoryPreviewsAndMosaic(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
    if (url.pathname === '/api/previews/tidecall-scorecard') {
      if (req.url !== url.pathname) { send(res, 404, { error: 'Scorecard not found.' }); return true; }
      send(res, req.method === 'GET' ? 200 : 405, req.method === 'GET' ? { enabled: !!tidecallScorecards } : { error: 'Method not allowed.' });
      return true;
    }
    if (url.pathname === '/api/previews/blackout-recap') {
      if (req.url !== url.pathname) { send(res, 404, { error: 'Recap not found.' }); return true; }
      send(res, req.method === 'GET' ? 200 : 405, req.method === 'GET' ? { enabled: !!blackoutRecap } : { error: 'Method not allowed.' });
      return true;
    }
    if (url.pathname === '/api/previews/starloom-history') {
      if (req.url !== url.pathname) { send(res, 404, { error: 'Replay not found.' }); return true; }
      send(res, req.method === 'GET' ? 200 : 405, req.method === 'GET' ? { enabled: !!starloomArchive } : { error: 'Method not allowed.' });
      return true;
    }
    if (url.pathname === '/api/previews/wildways-history') {
      if (req.url !== url.pathname) { send(res, 404, { error: 'Replay not found.' }); return true; }
      send(res, req.method === 'GET' ? 200 : 405, req.method === 'GET' ? { enabled: !!wildwaysArchive } : { error: 'Method not allowed.' });
      return true;
    }
    if (url.pathname === '/api/previews/clockwork-history') {
      if (req.url !== url.pathname) { send(res, 404, { error: 'Replay not found.' }); return true; }
      send(res, req.method === 'GET' ? 200 : 405, req.method === 'GET' ? { enabled: !!clockworkArchive } : { error: 'Method not allowed.' });
      return true;
    }
    if (url.pathname === '/api/previews/night-transit-history') {
      if (req.url !== url.pathname) { send(res, 404, { error: 'Replay not found.' }); return true; }
      send(res, req.method === 'GET' ? 200 : 405, req.method === 'GET' ? { enabled: !!nightArchive } : { error: 'Method not allowed.' });
      return true;
    }
    if (url.pathname === '/api/previews/hearthlands-review' || url.pathname === '/api/previews/saigon-grid-review' || url.pathname === '/api/previews/werewolf-review') {
      if (req.url !== url.pathname) { send(res, 404, { error: 'Recap not found.' }); return true; }
      const enabled = url.pathname.endsWith('hearthlands-review') ? !!hearthlandsReviews : url.pathname.endsWith('saigon-grid-review') ? !!saigonGridReviews : !!werewolfReviews;
      send(res, req.method === 'GET' ? 200 : 405, req.method === 'GET' ? { enabled } : { error: 'Method not allowed.' });
      return true;
    }
    if (url.pathname === '/api/previews/mosaic-replay') {
      send(res, req.method === 'GET' ? 200 : 405, req.method === 'GET' ? { enabled: !!mosaicArchive } : { error: 'Method not allowed.' });
      return true;
    }
    const replay = replayPath.exec(url.pathname);
    const statsParty = url.pathname.match(/^\/api\/parties\/([a-f0-9]{48})\/mosaic-history\/stats$/)?.[1];
    if (replay || /^\/api\/parties\/[a-f0-9]{48}\/mosaic-history(?:\/|$)/.test(url.pathname)) {
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      const hidden = { error: 'Replay not found.' };
      const partyId = statsParty ?? replay?.[1];
      if (!partyId || !mosaicArchive || req.method !== 'GET' || req.url !== url.pathname) { send(res, 404, hidden); return true; }
      const actor = linkedRoomActor(req, partyPreviewKey, partyId, partyOrigin);
      if (!actor) { send(res, 404, hidden); return true; }
      try {
        if (statsParty) { send(res, 200, mosaicArchive.stats(actor)); return true; }
        if (!replay?.[2]) { send(res, 200, { matches: mosaicArchive.list(actor) }); return true; }
        const frame = mosaicArchive.getFrame(replay[2], actor, Number(replay[3]));
        send(res, frame ? 200 : 404, frame ?? hidden);
        return true;
      } catch { send(res, 404, hidden); return true; }
    }
    return false;
  }

  async function handleReplayShare(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    const publicMatch = /^\/api\/replay-share\/public\/([a-f0-9]{32})$/.exec(url.pathname);
    const consentMatch = /^\/api\/replay-share\/([a-f0-9]{24})(?:\/(consent))?$/.exec(url.pathname);
    if (!publicMatch && !consentMatch) return false;
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    if (!replayConsent || url.search || req.url !== url.pathname) {
      send(res, 404, { error: 'Shared replay unavailable.' });
      return true;
    }
    if (publicMatch) {
      if (req.method !== 'GET') { send(res, 405, { error: 'Method not allowed.' }); return true; }
      const shared = replayConsent.readPublicShare(publicMatch[1]!);
      send(res, shared ? 200 : 404, shared ?? { error: 'Shared replay unavailable.' });
      return true;
    }
    const [, matchId, action] = consentMatch!;
    const cookieCheck = readStrictGuestCookie(req);
    if (!cookieCheck.ok || !cookieCheck.token) {
      send(res, 404, { error: 'Shared replay unavailable.' });
      return true;
    }
    if (!action && req.method === 'GET') {
      const status = replayConsent.getStatus(matchId!, cookieCheck.token);
      send(res, status ? 200 : 404, status ?? { error: 'Shared replay unavailable.' });
      return true;
    }
    if (action === 'consent' && req.method === 'POST') {
      if (!sameOrigin(req)) { send(res, 403, { error: 'Cross-origin request blocked.' }); return true; }
      const parsed = z.object({ consented: z.boolean() }).strict().safeParse(await readBody(req).catch(() => undefined));
      if (!parsed.success) { send(res, 400, { error: 'Invalid consent payload.' }); return true; }
      const status = replayConsent.setConsent(matchId!, cookieCheck.token, parsed.data.consented);
      send(res, status ? 200 : 404, status ?? { error: 'Shared replay unavailable.' });
      return true;
    }
    send(res, 405, { error: 'Method not allowed.' });
    return true;
  }

  return {
    handlePartyArchives,
    handleLocalArchive,
    handleHistoryPreviewsAndMosaic,
    handleReplayShare,
  };
}
