// The Correspondence — local-first shared document on Yjs (a CRDT).
// Data is local-first (IndexedDB) + peer-to-peer (WebRTC, and BroadcastChannel
// between tabs on the same machine). No server holds the text. Concurrent
// edits merge with no referee. Dependencies are vendored in /vendor as pinned
// ES-module bundles — no build step, no CDN, nothing phones home at runtime.
// Imports resolve through the import map in index.html so y-webrtc and
// y-indexeddb share the SAME Yjs instance (one CRDT, not two that can't talk).
import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import { IndexeddbPersistence } from 'y-indexeddb';

const $ = (s) => document.querySelector(s);
const doc = $('#doc');

// A fresh, hard-to-guess room id. The room id is the ONLY access control:
// anyone with the link can read, edit, and erase this page. So make it
// unguessable — crypto.getRandomValues, not Math.random (~72 bits of base36).
function newRoomId() {
  const bytes = new Uint8Array(9);
  crypto.getRandomValues(bytes);
  let s = '';
  for (const b of bytes) s += b.toString(36).padStart(2, '0');
  return 'corr-' + s.slice(0, 14);
}

// Room id lives in the URL hash, so the invite link IS the room.
function roomId() {
  let r = location.hash.slice(1);
  if (!r) { r = newRoomId(); location.hash = r; }
  return r;
}
const room = roomId();

// --- the shared document ---
const ydoc = new Y.Doc();
const persistence = new IndexeddbPersistence(room, ydoc);   // offline / local-first
// Signaling only helps peers discover each other; it never sees your content.
// For full sovereignty, run your own (see README) and point the app at it with
// ?signal=wss://your-server — no code edit required. Falls back to a public
// community server. Public signaling servers come and go: if cross-device sync
// never shows a peer, the signaling server is likely down — run your own.
function signalingServers() {
  const p = new URLSearchParams(location.search).getAll('signal')
    .flatMap((v) => v.split(','))
    .map((v) => v.trim())
    .filter(Boolean);
  return p.length ? p : ['wss://y-webrtc-eu.fly.dev'];
}
const provider = new WebrtcProvider(room, ydoc, {
  signaling: signalingServers()
});
const ytext = ydoc.getText('content');

// --- bind the textarea to Y.Text via a minimal prefix/suffix diff ---
// (preserves CRDT granularity so concurrent edits in different regions merge)
let applyingRemote = false;
// Map a caret offset from the old text to the new text by locating the region
// that actually changed (common prefix/suffix). Edits BEFORE the caret shift it
// by the length delta; edits AT or AFTER it leave it put. This keeps your
// cursor where you are typing even when a peer edits elsewhere.
function remapCaret(oldStr, newStr, caret) {
  const oLen = oldStr.length, nLen = newStr.length;
  let start = 0;
  const minLen = Math.min(oLen, nLen);
  while (start < minLen && oldStr[start] === newStr[start]) start++;
  let oEnd = oLen, nEnd = nLen;
  while (oEnd > start && nEnd > start && oldStr[oEnd - 1] === newStr[nEnd - 1]) { oEnd--; nEnd--; }
  if (caret <= start) return caret;                 // change is entirely after the caret
  if (caret >= oEnd) return caret + (nEnd - oEnd);   // change is entirely before the caret
  return Math.min(nEnd, caret + (nEnd - oEnd));      // caret sat inside the changed region
}
function pull() {
  const next = ytext.toString();
  const prev = doc.value;
  if (prev === next) return;
  applyingRemote = true;
  const selStart = doc.selectionStart, selEnd = doc.selectionEnd;
  doc.value = next;
  const a = Math.max(0, Math.min(next.length, remapCaret(prev, next, selStart)));
  const b = Math.max(0, Math.min(next.length, remapCaret(prev, next, selEnd)));
  try { doc.selectionStart = a; doc.selectionEnd = b; } catch (e) {}
  applyingRemote = false;
}
ytext.observe(pull);

doc.addEventListener('input', () => {
  if (applyingRemote) return;
  // Minimal common-prefix/suffix diff. With repeated characters (e.g. typing
  // 'a' into 'aa') the change can register at a neighbouring index; the CRDT
  // still converges correctly for all peers, only the exact insertion point of
  // a concurrent edit can shift. Acceptable for a shared draft.
  const oldStr = ytext.toString();
  const newStr = doc.value;
  let start = 0;
  const minLen = Math.min(oldStr.length, newStr.length);
  while (start < minLen && oldStr[start] === newStr[start]) start++;
  let endOld = oldStr.length, endNew = newStr.length;
  while (endOld > start && endNew > start && oldStr[endOld - 1] === newStr[endNew - 1]) { endOld--; endNew--; }
  ydoc.transact(() => {
    if (endOld > start) ytext.delete(start, endOld - start);
    if (endNew > start) ytext.insert(start, newStr.slice(start, endNew));
  });
});

// initial paint once local data has loaded
persistence.whenSynced.then(pull);
pull();

// --- presence & network status ---
// Count REAL peers from the 'peers' event, not provider.connected (which in
// y-webrtc is true from construction whether or not any signaling or peer
// exists — it would show green with nobody on the other end). webrtcPeers are
// other devices/networks; bcPeers are other tabs on THIS machine. We show only
// remote (webrtc) peers as "connected", so a dead signaling server reads as
// "this device only" instead of a lie.
const net = $('#net');
const peersEl = $('#peers');
let webrtcPeers = 0, bcPeers = 0;

function render() {
  const remote = webrtcPeers;                 // other people, over the network
  const localTabs = bcPeers;                  // your own other tabs, same machine
  peersEl.textContent = 1 + remote + localTabs; // total live editors incl. you
  if (remote > 0) {
    net.innerHTML = `<span class="dot live"></span> connected · ${remote} peer${remote === 1 ? '' : 's'}`;
  } else if (localTabs > 0) {
    net.innerHTML = '<span class="dot live"></span> this device only · other tabs synced';
  } else {
    net.innerHTML = '<span class="dot off"></span> this device only · still editable';
  }
}
provider.on('peers', (e) => {
  webrtcPeers = e.webrtcPeers ? e.webrtcPeers.length : webrtcPeers;
  bcPeers = e.bcPeers ? e.bcPeers.length : bcPeers;
  render();
});
window.addEventListener('online', () => { try { provider.connect(); } catch (e) {} });
window.addEventListener('offline', () => { webrtcPeers = 0; render(); });
render();

// --- durability: ask the browser to keep our IndexedDB store ---
// Without this, storage is "best-effort" and can be evicted under pressure
// (and Safari's ITP deletes script-writable storage after ~7 days idle).
// We reflect the honest state in the label — persistent vs best-effort.
let savedLabel = 'saved on this device';
async function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      const already = navigator.storage.persisted ? await navigator.storage.persisted() : false;
      const ok = already || await navigator.storage.persist();
      savedLabel = ok ? 'saved on this device · persistent' : 'saved on this device · best-effort';
      $('#saved').textContent = savedLabel;
    }
  } catch (e) { /* storage API unavailable; leave default label */ }
}
requestPersistence();

// "saved" flicker on local persist
persistence.on('synced', () => flickerSaved());
let savedT;
function flickerSaved() {
  const s = $('#saved'); s.textContent = savedLabel + ' ✓';
  clearTimeout(savedT); savedT = setTimeout(() => { s.textContent = savedLabel; }, 1500);
}
doc.addEventListener('input', flickerSaved);

// --- controls ---
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 1800); }
$('#copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(location.href); toast('Invite link copied — anyone with it edits this page.'); }
  catch (e) { toast(location.href); }
});
$('#new').addEventListener('click', () => { location.hash = newRoomId(); location.reload(); });

// Download a plain-text copy — your own portable replica, no server needed.
const dl = $('#download');
if (dl) dl.addEventListener('click', () => {
  const blob = new Blob([ytext.toString()], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = room + '.txt';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  toast('Downloaded ' + room + '.txt');
});

// expose for verification / debugging
window.__corr = { ydoc, ytext, provider, persistence, room };
