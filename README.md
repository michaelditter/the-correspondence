# The Correspondence

**A shared page no server owns. Edit together. Edit offline. It always agrees with itself.**

A local-first shared document. Open it, share the invite link, and others edit the *same page* — live when you're online, and offline when you're not. When two people edit at once it merges with **no referee** and **no central server**. This is the **correspondence layer** from *[You Cannot Eat Code](https://youcannoteat.codes)* — the 1776 committees of correspondence that kept thirteen colonies in agreement without a capital — built in code with a [CRDT](https://crdt.tech) ([Yjs](https://github.com/yjs/yjs)).

> Committees of correspondence kept thirteen colonies in agreement without a central server. A conflict-free replicated data type does the same: edit apart, merge without a referee.

## Use it
Open the app, start typing, hit **Copy invite link**, send it. Anyone with the link edits the same page.
→ live at **[correspondence.youcannoteat.codes](https://youcannoteat.codes)** · or run it locally:
```bash
npx serve .      # or: python3 -m http.server 4556
# open http://localhost:4556
```
No build step, no account, no sign-in. The invite link *is* the room (it's in the URL).

## What makes it real (not a demo)
- **Local-first.** Your text is saved on your device (IndexedDB) and is fully editable with the network **off**.
- **No server holds it.** Edits sync **peer-to-peer** (WebRTC), and instantly between tabs/windows on the same machine (BroadcastChannel).
- **Conflict-free.** Concurrent edits from different people merge deterministically — that's the CRDT. There is no "last write wins," no lost paragraphs, no merge dialog.
- **Verify it yourself:** open this page in two windows with the same link, turn off Wi-Fi, type in both, turn Wi-Fi back on — both converge to the same text, no copy chosen over the other.

## <a name="cross-device"></a>Cross-device & running your own signaling
Two devices find each other through a tiny **signaling server**. It only helps browsers
discover each other to open a direct peer-to-peer connection — **it never sees your text**
(the document never passes through it). The defaults are public community servers
(`y-webrtc-eu.fly.dev`, `signaling.yjs.dev`).

For full sovereignty, run your own — it's one command — and point the app at it
(edit the `signaling` list in `app.js`):
```bash
npx y-webrtc-signaling --port 4444     # your own lighthouse; wss:// in production behind Caddy
```
On a restrictive network where WebRTC can't connect, same-machine tabs still sync
(BroadcastChannel) and every device still works offline and saves locally.

## How it works
- [**Yjs**](https://github.com/yjs/yjs) is the CRDT — the data structure that merges concurrent edits.
- [**y-indexeddb**](https://github.com/yjs/y-indexeddb) persists the document locally (offline / local-first).
- [**y-webrtc**](https://github.com/yjs/y-webrtc) syncs peers directly, no server in the middle.

All loaded as ES modules from a CDN via an import map — **no build step**. The one
gotcha it solves: the import map forces a *single* shared Yjs instance, so the
providers and the document actually talk to each other.

## The recording method, made real
This is one of *one real tool per recording layer*:
- **Print → Nostr:** [The Record](https://github.com/michaelditter/the-record) — a signed, uncensorable public record.
- **Correspondence → CRDT:** this.
- Oath → Ostrom charter, sermon/post → mesh radio: next.

MIT licensed. Built for *You Cannot Eat Code*.
