# M08: private club profile rules and storage

The profile reducer and its single-writer registry are local foundations, not an account service. Neither is mounted as a network endpoint. Guest play, identity-provider configuration and migration are unchanged.

The registry requires a currently verified club session and an authoritative current party roster (unique scoped handles and IDs). It takes time and freshly generated request tickets from the server, not from a command body. Only the addressed recipient can accept the current pending request. It expires after one day. Accepted friendships are visible only in their original party. Block is global and cancels ties. Request attempts do not give a delivery receipt. Only the owner sees their settings; the party projection exposes limited fields on applicable contacts. The invite permission check must not become a public relationship lookup.

The versioned registry uses a dedicated key to authenticate a bounded snapshot, an existing table writer lock on POSIX, and a private staged write and rename. Authentication is not encryption: names, pending tickets and relationships require private storage and backups. It cannot detect restoration or removal of a complete, formerly valid snapshot. Profile erasure requires a current session plus separate purpose-bound, one-use evidence. It removes the live profile and incoming/outgoing references; it does not erase the underlying identity, sessions, match records or backups.

Before enabling accounts:
- Select an approved provider and HTTPS origin. Resolve issuer/audience/session server-side and map the verified subject to a separate opaque internal ID. Verify cross-device expiry and revocation. Guest linking requires explicit consent and proof of both identities.
- Wire settings and erasure only through a reviewed adapter, with incoming requests and friend invitations initially off in the UI. Connect the separate erasure proof, owner export, and cross-store account lifecycle; specify operator backup retention and recovery generation. No account or relationship data belongs in logs.
- Verify concurrent blocking/account removal at the actual transport, run accessible consent/settings and delete/export on separate devices with synthetic accounts, and complete privacy review before exposing any feature. No public directory, address-book import, or unsolicited messages are required.

## Synthetic lifecycle rehearsal

The account adapter’s sign-in callback and scoped export are exercised with real signed OIDC responses through a local injected transport and synthetic requests, without an external provider. The stores are re-opened under the table writer lock between steps. A verified proof for another account cannot revoke the owner’s sessions; revoking others keeps the current session, and revoking all ends only that account’s live sessions. The unrelated account and synthetic guest table remain unchanged. Signing in again resolves to the same account. That original lifecycle rehearsal exercised the trusted service boundary only. The separate reauthentication foundation below remains unmounted.


## Fresh sign-in before revoking sessions (unmounted)

The revocation flow has its own exact callback and Secure, HttpOnly, SameSite=Lax host cookie. A specific live club session and the chosen scope (other sessions or all sessions) are fixed at start. The callback must present the original session, browser flow cookie and single-use state before a code exchange. This flow cannot create a session or change the sign-in flow.

The pinned provider is asked for fresh login ([OIDC Core](https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest)). Its signed `auth_time`, not the token issue time, must be at or after the second in which the flow started and no later than token issuance or the current time. After provider verification the same session and account must still be active. A valid callback only prepares a confirmation. It has a separate opaque one-use ticket scoped to the same session and original choice, valid for at most 60 seconds and never beyond the original five-minute flow. The confirmation service rechecks live session and account ownership. Restart clears pending flows and confirmations, but does not restore revoked sessions.

This is synthetic service-boundary evidence, not a mounted revocation route or an operating identity provider. A future adapter must reject ambiguous session cookies, pin exact HTTPS ingress, require same-origin start and explicit POST confirmation, keep tickets out of URLs and logs, serve no-store responses, and clear the canonical club cookie after successful all-session revocation. Test browser behavior and provider compatibility before enabling it. This does not authorize or implement erasure, migration, or a live rollout.
