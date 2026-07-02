# The Correspondence

**A shared page no server owns. Edit together. Edit offline. It always agrees with itself.**

A local-first shared document. Open it, share the invite link, and others edit the *same page* — live when you're online, and offline when you're not. When two people edit at once it merges with **no referee** and **no central server**. This is the **correspondence layer** from *[You Cannot Eat Code](https://youcannoteat.codes)* — the 1776 committees of correspondence that kept thirteen colonies in agreement without a capital — built in code with a [CRDT](https://crdt.tech) ([Yjs](https://github.com/yjs/yjs)).

> Committees of correspondence kept thirteen colonies in agreement without a central server. A conflict-free replicated data type does the same: edit apart, merge without a referee.

Source & issues: **[github.com/michaelditter/the-correspondence](https://github.com/michaelditter/the-correspondence)**. A hosted demo is deploying at `correspondence.youcannoteat.codes` (not live yet) — until then, run it locally in about ten seconds:

## Run it locally
```bash
npm run serve        # serves on http://localhost:4556 (python3 -m http.server)
# or, if you prefer Node:  npx serve -l 4556 .
```
Then open **http://localhost:4556**. No build step, no account, no sign-in. The invite link *is* the room (it's in the URL hash).

> Note: open it over `http://`, not by double-clicking the file. `file://` breaks ES-module import maps and you'll get a blank page.

## What makes it real (not a demo)
- **Local-first.** Your text is saved on your device (IndexedDB) and stays **fully editable with the network off**. A tab you've already opened keeps working with no connection. (Loading the app for the *first* time still needs to fetch the files — after that it runs from local scripts, no CDN; see [Offline & durability](#durability).)
- **No server holds it.** Edits sync **peer-to-peer** (WebRTC), and instantly between tabs/windows on the same machine (BroadcastChannel).
- **Conflict-free.** Concurrent edits from different people merge deterministically — that's the CRDT. There is no "last write wins," no lost paragraphs, no merge dialog.

**Verify it yourself (single machine):** open this page in two windows with the same link, turn off Wi-Fi, type in both, turn Wi-Fi back on — both converge to the same text, no copy chosen over the other.

**Verify cross-device (the real test):** open the same link on a phone on cellular *and* a laptop on Wi-Fi, both pointed at the same reachable signaling server (see below). Watch the status badge go from `this device only` to `connected · N peers`, then type on one and watch it appear on the other. If the badge never leaves `this device only`, your signaling server is unreachable — [run your own](#cross-device).

## <a name="cross-device"></a>Cross-device & running your own signaling
Two devices find each other through a tiny **signaling server**. It only helps browsers
discover each other and open a direct peer-to-peer connection — **it never sees your text**
(the document never passes through it).

**Honest caveat:** the signaling server *does* see the room ID and the peers' IP addresses.
The public default is a third party. Public y-webrtc signaling servers come and go and are
frequently down; if the status badge never shows a peer, assume the default is unreachable and
run your own. For anything you care about, run your own — it's one command:

```bash
PORT=4444 npx -p y-webrtc y-webrtc-signaling     # your own lighthouse; put wss:// behind Caddy in production
# 4444 is also the default, so `npx -p y-webrtc y-webrtc-signaling` works too.
```

Then point the app at it **without editing any code** — add a `?signal=` query parameter:

```
http://localhost:4556/?signal=wss://your-server#your-room
```

You can pass several, comma-separated: `?signal=wss://a,wss://b`. With no `?signal=`, the app
falls back to a single public community server (`wss://y-webrtc-eu.fly.dev`).

**Restrictive networks are common.** WebRTC needs a direct path between peers. On symmetric-NAT
and many corporate/university networks that path can't be opened even with a healthy signaling
server, and this app ships **no TURN relay**, so cross-device sync will simply fail there. When
it does, same-machine tabs still sync (BroadcastChannel) and every device still works offline and
saves locally. To make it work across such networks you'd configure a TURN server in the
`WebrtcProvider` options — out of scope for this minimal build.

## <a name="durability"></a>Where your bytes live (durable, not eternal)
This is the honest durability model, in one place:

- Your text lives in **IndexedDB, per browser profile, per device**. There is no cloud copy.
- **Replication *is* the durability.** Anyone who opens the invite link holds a full replica.
  A page lives as long as at least one person keeps a copy. No single platform can recall it —
  but nothing here is permanent, and nothing here is a backup. Use **Download .txt** for a copy you own.
- **What deletes it:** clearing site data, "reset" of the browser, a browser reinstall, or —
  on Safari — Intelligent Tracking Prevention evicting script-writable storage after ~7 days
  without a visit. The app calls `navigator.storage.persist()` to request durable storage and
  shows `persistent` vs `best-effort` in the status bar so you know which you got.
- **At rest it is not encrypted.** IndexedDB content sits in the clear on your disk, as is normal
  for local-first apps. In transit between peers it *is* encrypted (WebRTC's mandatory DTLS).

## Threat model & access control (read this before using it for anything real)
- **The link is the only key.** Anyone who has the invite link can **read, edit, and erase**
  everything on the page. There is no login, no per-user permission.
- **No history, no undo of vandalism, no attribution.** The CRDT converges to a single agreed
  text; it does not keep a signed record of who wrote what. If someone deletes the page, it's gone
  from every replica that syncs after them. This is a *shared draft*, not a tamper-evident ledger —
  for a signed public record, see [The Record](https://github.com/michaelditter/the-record).
- **Guessing the room:** room IDs are generated with `crypto.getRandomValues` (~72 bits), so they
  aren't practically guessable — but every room ID is announced in the clear to the signaling
  server, whose operator can see it. y-webrtc supports a room password (PBKDF2 + AES-GCM over the
  signaling payload); **this app does not use it** — the link is the sole access control. Treat the
  link like a password: don't post it publicly for anything you wouldn't want a stranger to erase.

## Browser support
Needs ES-module **import maps**: Chrome/Edge 89+, Safari 16.4+, Firefox 108+. Older browsers
(some municipal-office machines included) will show a blank page with no visible error.

## How it works
- [**Yjs**](https://github.com/yjs/yjs) is the CRDT — the data structure that merges concurrent edits.
- [**y-indexeddb**](https://github.com/yjs/y-indexeddb) persists the document locally (offline / local-first).
- [**y-webrtc**](https://github.com/yjs/y-webrtc) syncs peers directly, no server in the middle.

All three are **vendored into `vendor/`** as pinned, self-contained ES-module bundles and loaded
through the import map in `index.html` — **no build step, no CDN, no third-party script origin at
runtime.** The import map forces a *single* shared Yjs instance so the providers and the document
actually talk to each other. Fonts are self-hosted in `vendor/fonts/` for the same reason: nothing
phones home. (To refresh the bundles, re-fetch the pinned versions from esm.sh and re-vendor.)

## The recording method, made real
This is one of *one real tool per recording layer*:
- **Print → Nostr:** [The Record](https://github.com/michaelditter/the-record) — a signed, uncensorable public record.
- **Correspondence → CRDT:** this.
- Oath → Ostrom charter, sermon/post → mesh radio: next.

MIT licensed. Built for *You Cannot Eat Code*.
