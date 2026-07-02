# Security & threat model — The Correspondence

The Correspondence is a **local-first shared draft**, not a secure or tamper-evident system.
Understand these properties before using it for anything sensitive.

## What it protects
- **Content in transit** between peers is encrypted by WebRTC's mandatory DTLS/SCTP. The
  signaling server never sees the document text.
- **Runtime supply chain:** all code (Yjs, y-webrtc, y-indexeddb) and fonts are **vendored into
  the repo** and loaded locally — no CDN, no third-party script origin at runtime. To update a
  dependency, re-vendor the pinned version deliberately and review the diff.

## What it does NOT protect
- **Access control:** the invite link is the *only* key. Anyone with the link can read, edit, and
  **erase** the page. There is no login and no per-user permission.
- **History / attribution:** there is no signed record of who wrote what, no undo of vandalism, no
  version history. The CRDT converges to one agreed text. For a signed, uncensorable public record,
  use [The Record](https://github.com/michaelditter/the-record) instead.
- **Metadata:** the signaling server sees room IDs and peer IP addresses. The public default is a
  third party. Room IDs are generated with `crypto.getRandomValues` (~72 bits) so they are not
  practically guessable, but they are visible to whoever operates the signaling server. Run your
  own signaling server (`?signal=wss://your-server`) to keep that metadata in your hands.
- **At rest:** IndexedDB content is stored **unencrypted** on the device, as is normal for
  local-first apps. Do not assume at-rest encryption.
- **Durability:** durable, not eternal. A page lives as long as at least one replica survives.
  Clearing site data, a browser reinstall, or Safari ITP eviction (~7 days idle) can delete a
  device's copy. Use **Download .txt** for a copy you own.

## If you self-host a signaling server
The y-webrtc signaling server is, by design, an open relay: it accepts and rebroadcasts
subscription messages for any topic. If you expose one publicly, put it behind a reverse proxy
(e.g. Caddy) with **connection and message rate limiting** to avoid it being used for amplification
or resource exhaustion.

## Reporting
Open an issue at
[github.com/michaelditter/the-correspondence/issues](https://github.com/michaelditter/the-correspondence/issues),
or for anything sensitive email the address in the book's colophon rather than filing publicly.
