// The Correspondence — local-first shared document on Yjs (a CRDT).
// Data is local-first (IndexedDB) + peer-to-peer (WebRTC, and BroadcastChannel
// between tabs on the same machine). No server holds the text. Concurrent
// edits merge with no referee. ESM from esm.sh — no build step.
// Imports resolve through the import map in index.html so y-webrtc and
// y-indexeddb share the SAME Yjs instance (one CRDT, not two that can't talk).
import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import { IndexeddbPersistence } from 'y-indexeddb';

const $ = (s) => document.querySelector(s);
const doc = $('#doc');

// Room id lives in the URL hash, so the invite link IS the room.
function roomId() {
  let r = location.hash.slice(1);
  if (!r) { r = 'corr-' + Math.random().toString(36).slice(2, 9); location.hash = r; }
  return r;
}
const room = roomId();

// --- the shared document ---
const ydoc = new Y.Doc();
const persistence = new IndexeddbPersistence(room, ydoc);   // offline / local-first
const provider = new WebrtcProvider(room, ydoc, {
  // Signaling only helps peers discover each other; it never sees your content.
  // Run your own (see README) and replace these for full sovereignty.
  signaling: ['wss://y-webrtc-eu.fly.dev', 'wss://signaling.yjs.dev']
});
const ytext = ydoc.getText('content');

// --- bind the textarea to Y.Text via a minimal prefix/suffix diff ---
// (preserves CRDT granularity so concurrent edits in different regions merge)
let applyingRemote = false;
function pull() {
  const next = ytext.toString();
  if (doc.value === next) return;
  applyingRemote = true;
  const pos = doc.selectionStart;
  const delta = next.length - doc.value.length;
  doc.value = next;
  const p = Math.max(0, Math.min(next.length, pos + (pos >= doc.selectionStart ? 0 : delta)));
  try { doc.selectionStart = doc.selectionEnd = p; } catch (e) {}
  applyingRemote = false;
}
ytext.observe(pull);

doc.addEventListener('input', () => {
  if (applyingRemote) return;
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

// --- presence: how many people on this page ---
const me = { name: 'someone', color: '#C6A77A' };
provider.awareness.setLocalStateField('user', me);
function updatePeers() { $('#peers').textContent = provider.awareness.getStates().size || 1; }
provider.awareness.on('change', updatePeers);
updatePeers();

// --- network status ---
const net = $('#net');
function setNet(live) {
  net.innerHTML = live
    ? '<span class="dot live"></span> connected · peer-to-peer'
    : '<span class="dot off"></span> offline · still editable';
}
provider.on('status', (e) => setNet(!!(e && e.connected)));
provider.on('peers', () => setNet(provider.connected));
window.addEventListener('online', () => { try { provider.connect(); } catch (e) {} });
window.addEventListener('offline', () => setNet(false));
setNet(provider.connected);

// "saved" flicker on local persist
persistence.on('synced', () => flickerSaved());
let savedT;
function flickerSaved() {
  const s = $('#saved'); s.textContent = 'saved on this device ✓';
  clearTimeout(savedT); savedT = setTimeout(() => { s.textContent = 'saved on this device'; }, 1500);
}
doc.addEventListener('input', flickerSaved);

// --- controls ---
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 1800); }
$('#copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(location.href); toast('Invite link copied — anyone with it edits this page.'); }
  catch (e) { toast(location.href); }
});
$('#new').addEventListener('click', () => { location.hash = 'corr-' + Math.random().toString(36).slice(2, 9); location.reload(); });

// expose for verification / debugging
window.__corr = { ydoc, ytext, provider, persistence, room };
