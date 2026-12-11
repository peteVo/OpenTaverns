# M08: private club profile rules (offline foundation)

The server-side module is a pure state transition, not an account service. It has no endpoint, network, guest migration, identity provider, database or credentials. Current guest play is unchanged.

A future trusted adapter supplies the verified internal account ID, current party roster (unique scoped handles and IDs), server time in seconds and a fresh, never reused request ticket made from 16 cryptographically random bytes encoded as lowercase hex. None of those inputs are authority provided by a client. Only the addressed recipient can accept the current pending request. It expires after one day. Accepted ties apply to that party only. Block is global and cancels ties. Request attempts do not return a delivery receipt. Only the current owner sees their settings; the party projection exposes limited fields on applicable contacts. The server-side invite permission check must not become a public relationship lookup.

Before enabling accounts:
- Select a provider, validate issuer, audience and current session server-side, map the verified subject to a separate opaque internal ID, and implement cross-device session expiry and revocation. Never equate a display name with an account. Linking an existing guest requires explicit consent and proof of both identities.
- Implement a validated, versioned durable schema with atomic concurrency checks, server-side time and ticket generation, expiry cleanup and bounded retention; decide how to migrate and roll back. New profiles should begin with incoming requests and friend invitations off.
- Implement owner-authorized export and deletion with clear retention periods. The in-memory deletion helper removes current references only; persisted copies, linked sessions and backups need their own lifecycle. Test concurrent blocking, account removal, and request expiry against the actual store.
- Add an accessible consent/settings UI, verify on separate devices with synthetic accounts, and complete privacy review before exposing any feature. No public directory, address-book import, or unsolicited messages are required.
