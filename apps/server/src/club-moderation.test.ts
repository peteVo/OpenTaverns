import { expect, test } from 'vitest';
import { moderatorReports, moderateReport, newModeration, participantReportResponse, pruneModeration, submitReport } from './club-moderation';
const id = (n: number) => n.toString(16).padStart(32, '0');
const reporter = id(1), subject = id(2), room = id(3), moderator = id(4);
const request = { id: id(5), subject, room, category: 'disruption' } as const;
const verify = (authenticatedAccount: string, subject: string, room: string) => ({ authenticatedAccount, subject, room, sharedParticipation: true as const });
const canModerate = (actor: string) => actor === moderator;
const submitted = () => submitReport(newModeration(), reporter, request, 1, verify);
test('requires exact trusted admission, stores only allowlisted fields, and projects uniform receipt', () => {
  expect(submitReport(newModeration(), reporter, request, 1, () => verify(reporter, subject, id(6))).reports).toEqual([]);
  expect(submitReport(newModeration(), reporter, request, 1, () => { throw Error('unavailable'); }).reports).toEqual([]);
  const extra = { ...request, text: 'not persisted' };
  const s = submitReport(newModeration(), reporter, extra, 1, verify);
  expect(s.reports).toEqual([{ ...request, reporter, at: 1, status: 'open' }]);
  expect(participantReportResponse()).toEqual({ received: true });
  for (const actor of [reporter, subject]) expect(moderatorReports(s, actor, 1, canModerate)).toEqual([]);
});
test('deduplicates equivalent reports and rate-limits across rooms after a revoke until exact expiry', () => {
  let s = submitted();
  s = submitReport(s, reporter, { ...request, id: id(6) }, 2, verify);
  expect(s.reports).toHaveLength(1);
  for (const n of [10, 11]) s = submitReport(s, reporter, { ...request, room: id(n), id: id(n) }, 2, verify);
  s = moderateReport(s, moderator, request.id, 'revoke', 3, canModerate);
  const next = { ...request, room: id(12), id: id(12) };
  expect(submitReport(s, reporter, next, 86400, verify).reports).toHaveLength(2);
  expect(submitReport(s, reporter, next, 86401, verify).reports).toHaveLength(3);
});
test('only moderator can read, resolve or revoke; expired data disappears at seven days', () => {
  const s = submitted();
  expect(moderateReport(s, subject, request.id, 'revoke', 2, canModerate).reports).toEqual(s.reports);
  const resolved = moderateReport(s, moderator, request.id, 'resolve', 2, canModerate);
  expect(moderatorReports(resolved, moderator, 2, canModerate)[0]?.status).toBe('resolved');
  expect(moderateReport(resolved, moderator, request.id, 'revoke', 3, canModerate).reports).toEqual([]);
  const expired = 1 + 7 * 86400;
  expect(moderatorReports(resolved, moderator, expired-1, canModerate)).toHaveLength(1);
  expect(pruneModeration(resolved, expired)).toEqual({ clock: expired, reports: [], intake: [] });
});
