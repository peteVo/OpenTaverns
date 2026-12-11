import type {ClubIdentityStore, VerifiedClubSubject} from './club-identity-store.js';
import type {ClubSessionStore} from './club-session-store.js';

/**
 * Unmounted, synchronous owner-only service, under the stores' one-writer lock.
 * Session tokens and fresh provider results come only from an authenticated
 * server adapter, not asserted account IDs, guest cookies or form claims.
 * The future adapter must bind fresh provider reauthentication to this browser,
 * request explicit confirmation and enforce origin/CSRF before any revocation.
 * Do not turn the export into an email or file held by the service.
 *
 * Scope is deliberately only club identity and live session metadata, not
 * profiles, friendships, matches, guest records, provider accounts or backups.
 * There is NO delete-account operation here. Deleting a binding alone leaves
 * sessions; revoking sessions alone leaves bindings. Before exposing deletion,
 * block new logins for the retiring identity, deny old sessions immediately,
 * recover interrupted work across *all* owned stores, and state backup expiry.
 */
export function createClubAccountData(identities:ClubIdentityStore,sessions:ClubSessionStore){
 return {
  exportSelf(token:string){
   const self=sessions.describeSelf(token);if(!self)return null;
   const linkedSignIns=identities.bindingCount(self.account);
   if(linkedSignIns===null)return null;
   return {version:1 as const,scope:'club-identity-and-active-sessions' as const,
    account:self.account,linkedSignIns,sessions:self.sessions};
  },
  revokeSessions(token:string,freshProof:VerifiedClubSubject,scope:'others'|'all'){
   if(scope!=='others'&&scope!=='all')return null;
   const self=sessions.resolve(token);if(!self)return null;
   const proven=identities.lookup(freshProof);
   if(proven!==self)return null;
   return sessions.revokeOwned(token,self,scope);
  },
 };
}
