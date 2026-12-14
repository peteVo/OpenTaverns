// Private domain model only. No transport, sanctions,
// notifications, or staffed queue. IDs come from an authenticated adapter.
export const reportCategories = ['harassment', 'disruption', 'unsafe-content'] as const;
type Category = typeof reportCategories[number];
type Status = 'open' | 'resolved';
type Report = { id: string; reporter: string; subject: string; room: string; category: Category; at: number; status: Status };
export type ModerationState = { clock: number; reports: Report[]; intake: { reporter: string; at: number }[] };
type Proof = { authenticatedAccount: string; room: string; subject: string; sharedParticipation: true };
type Verify = (actor: string, subject: string, room: string) => Proof | null;
type CanModerate = (actor: string) => boolean;
const id = (v: string) => typeof v === 'string' && /^[a-f0-9]{32}$/.test(v);
export const moderationReportLimit = 512;
export const moderationIntakeLimit = 1536;
const DAY = 86400;
const RETENTION = 7 * DAY;
export const newModeration = (): ModerationState => ({ clock: 0, reports: [], intake: [] });
export function pruneModeration(s: ModerationState, now: number): ModerationState {
  if (!Number.isSafeInteger(now) || now < s.clock) throw Error('Invalid moderation clock');
  return { clock: now, reports: s.reports.filter(r => now - r.at < RETENTION), intake: s.intake.filter(r => now - r.at < DAY) };
}
function permitted(fn: () => boolean) {
  try { return fn() === true; } catch { return false; }
}
export function submitReport(input: ModerationState, reporter: string, request: {
  id: string; subject: string; room: string; category: Category;
}, now: number, verify: Verify): ModerationState {
  const s = pruneModeration(input, now);
  const { id: key, subject, room, category } = request;
  if (![key, reporter, subject, room].every(id) || reporter === subject ||
      !reportCategories.includes(category) || s.reports.length >= moderationReportLimit || s.intake.length >= moderationIntakeLimit || s.intake.length >= 512 ||
      s.reports.some(r => r.id === key || (r.reporter === reporter && r.subject === subject && r.room === room && r.category === category)) ||
      s.intake.filter(r => r.reporter === reporter).length >= 3) return s;
  if (!permitted(() => {
    const p = verify(reporter, subject, room);
    return p?.authenticatedAccount === reporter && p.subject === subject && p.room === room && p.sharedParticipation === true;
  })) return s;
  return { ...s, reports: [...s.reports, { id: key, reporter, subject, room, category, at: now, status: 'open' }],
    intake: [...s.intake, { reporter, at: now }] };
}
// Uniform receipt: participants cannot inspect stored reports, decisions,
// identities or history, nor distinguish intake denial from acceptance.
export const participantReportResponse = () => ({ received: true as const });
export function moderatorReports(input: ModerationState, actor: string, now: number, canModerate: CanModerate): Report[] {
  return id(actor) && permitted(() => canModerate(actor))
    ? pruneModeration(input, now).reports.map(r => ({ ...r })) : [];
}
export function moderateReport(input: ModerationState, actor: string, key: string, action: 'resolve' | 'revoke',
  now: number, canModerate: CanModerate): ModerationState {
  const s = pruneModeration(input, now);
  if (!id(actor) || !id(key) || !permitted(() => canModerate(actor))) return s;
  if (action === 'revoke') return { ...s, reports: s.reports.filter(r => r.id !== key) };
  if (action === 'resolve') return { ...s, reports: s.reports.map(r => r.id === key ? { ...r, status: 'resolved' } : r) };
  return s;
}
