# ADR 0001: The server orders changes, instead of a CRDT

- Status: accepted
- Date: 2026-12-30

## Context

Several people can edit one board at the same time, and some may be offline. All clients must reach the same state, permissions must be enforced on every change, and there must be an audit log.

## Decision

The server gives every accepted operation the next sequence number for its board. Clients apply operations in that order and replay their own unconfirmed changes on top.

- Changes to different fields of a card both survive.
- For the same field, the later sequence number wins and the other user is told.
- An operation can be rejected with a reason, for example when the card is archived.

## Why not a CRDT

A CRDT lets clients merge changes without a central server. SyncBoard always has a server, because it must check roles and record history. A CRDT would add metadata and merge rules without removing that server. It also accepts every change by design, which makes rejecting one harder. CRDTs suit co-editing of rich text and peer-to-peer apps, and both are out of scope.

## Consequences

- One ordered log per board serves sync, catch-up and audit.
- The rules are simple enough to test with random operations, delays and disconnects.
- Offline changes stay provisional until the server accepts them, so the interface must handle rejection.
- Writes to one board happen one at a time. The Phase 7 load test will show whether that is a bottleneck.
- If two people edit the same text field, one edit is overwritten rather than merged.
