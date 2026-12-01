/* Venture - backend adapter.
   Inside claude.ai the page talks to window.claude (db, sample, mcp, assets, downloads, user) and this file does nothing.
   Outside claude.ai (the home-screen web app), js/config.js sets window.VENTURE_CONFIG and this file provides a
   window.claude.use(name) stand-in with the same small API the rest of the code already uses:
     db.collection(c).onSnapshot(cb, err)   snap.docs[i].id / .data()
     db.collection(c).doc(id).set(obj) / .delete()
     db.doc('col/id').set(obj) / .onSnapshot(cb, err)   snap.exists / .data()
   Backends: 'local' (this browser only) or 'supabase' (synced, signed in; see supabase/schema.sql in the app folder).
   Capabilities with no stand-in (sample = ask Sazed, mcp = Synod, assets = uploads) resolve null, and the UI already
   treats null as "not available here". */
(function () {
  const CFG = window.VENTURE_CONFIG;
  if (!CFG) return;                                  // in claude.ai: no config file, nothing to do
  if (window.claude && window.claude.use) return;    // a real runtime is present: never shadow it

  /* ---------- a tiny in-memory store with Firestore-like listeners ---------- */
  function makeStore(persist) {
    const rows = {};                                  // 'col/id' -> data
    const colSubs = {}, docSubs = {};
    const snapCol = col => ({ docs: Object.keys(rows).filter(k => k.startsWith(col + '/') && k.indexOf('/', col.length + 1) === -1).map(k => ({ id: k.slice(col.length + 1), data: () => JSON.parse(JSON.stringify(rows[k])) })) });
    const snapDoc = path => ({ exists: Object.prototype.hasOwnProperty.call(rows, path), data: () => rows[path] ? JSON.parse(JSON.stringify(rows[path])) : undefined });
    function emit(path) {
      const col = path.split('/')[0];
      (colSubs[col] || []).forEach(f => { try { f(snapCol(col)); } catch (e) { console.warn(e); } });
      (docSubs[path] || []).forEach(f => { try { f(snapDoc(path)); } catch (e) { console.warn(e); } });
    }
    const api = {
      rows, emit,
      put(path, data, quiet) { rows[path] = data; if (!quiet) emit(path); },
      drop(path, quiet) { delete rows[path]; if (!quiet) emit(path); },
      emitAll() { Object.keys(colSubs).forEach(c => colSubs[c].forEach(f => f(snapCol(c)))); Object.keys(docSubs).forEach(p => docSubs[p].forEach(f => f(snapDoc(p)))); },
      db: {
        collection(col) {
          return {
            onSnapshot(cb) { (colSubs[col] = colSubs[col] || []).push(cb); setTimeout(() => cb(snapCol(col)), 0); return () => { colSubs[col] = colSubs[col].filter(f => f !== cb); }; },
            doc(id) { const path = col + '/' + id; return { set: async d => { if (window.VA_unloc) d = window.VA_unloc(path, d); api.put(path, d); await persist.set(path, d); }, delete: async () => { api.drop(path); await persist.del(path); } }; }
          };
        },
        doc(path) {
          return {
            set: async d => { if (window.VA_unloc) d = window.VA_unloc(path, d); api.put(path, d); await persist.set(path, d); },
            onSnapshot(cb) { (docSubs[path] = docSubs[path] || []).push(cb); setTimeout(() => cb(snapDoc(path)), 0); return () => { docSubs[path] = docSubs[path].filter(f => f !== cb); }; }
          };
        }
      }
    };
    return api;
  }

  /* ---------- backend: local (IndexedDB-free, uses localStorage; fine for one device) ---------- */
  /* ---------- backend: local. Rows live in the browser's IndexedDB (room for hundreds of MB); an older localStorage copy is moved over once ---------- */
  function localBackend() {
    const KEY = 'venture:rows';
    const full = e => { console.warn('local save failed', e); if (window.KV && KV.toast) KV.toast('Could not save in this browser: make a backup now'); };
    const idb = new Promise((res, rej) => { try { const r = indexedDB.open('venture', 1); r.onupgradeneeded = () => r.result.createObjectStore('rows'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
    let legacy = false; const dirty = new Set(); let timer = null;
    const write = async () => {
      clearTimeout(timer); timer = null; if (!dirty.size) return; const paths = Array.from(dirty); dirty.clear();
      if (legacy) { try { localStorage.setItem(KEY, JSON.stringify(store.rows)); } catch (e) { full(e); } return; }
      try { const db = await idb; await new Promise((res, rej) => { const tx = db.transaction('rows', 'readwrite'); const st = tx.objectStore('rows'); paths.forEach(p => { if (Object.prototype.hasOwnProperty.call(store.rows, p)) st.put(store.rows[p], p); else st.delete(p); }); tx.oncomplete = res; tx.onerror = tx.onabort = () => rej(tx.error); }); } catch (e) { paths.forEach(p => dirty.add(p)); full(e); }
    };
    const mark = p => { dirty.add(p); if (!timer) timer = setTimeout(write, 120); };
    const store = makeStore({ set: async p => mark(p), del: async p => mark(p) });
    window.VENTURE_LOCAL = { put: (p, d) => { store.put(p, d); mark(p); }, flush: () => write() };
    window.addEventListener('pagehide', () => { write(); }); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') write(); });
    const ready = (async () => {
      let old = null; try { old = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { old = null; }
      try {
        const db = await idb;
        const rows = await new Promise((res, rej) => { const out = {}; const rq = db.transaction('rows', 'readonly').objectStore('rows').openCursor(); rq.onsuccess = () => { const c = rq.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); }; rq.onerror = () => rej(rq.error); });
        Object.entries(rows).forEach(([k, v]) => store.put(k, v, true));
        if (old && typeof old === 'object') { Object.entries(old).forEach(([k, v]) => { if (!Object.prototype.hasOwnProperty.call(rows, k)) { store.put(k, v, true); dirty.add(k); } }); await write(); if (!dirty.size) { try { localStorage.removeItem(KEY); } catch (e) {} } }
        try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
      } catch (e) { legacy = true; if (old && typeof old === 'object') Object.entries(old).forEach(([k, v]) => store.put(k, v, true)); }
      store.emitAll(); return store.db;
    })();
    return { ready, label: 'this device only' };
  }

  /* ---------- backend: Supabase (one table, row-level security, realtime) ---------- */
  function supabaseBackend() {
    const sb = window.supabase && window.supabase.createClient ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
    if (!sb) { console.warn('supabase-js missing'); return localBackend(); }
    window.VENTURE_SB = sb;
    const TABLE = CFG.table || 'venture_docs';
    const split = path => { const i = path.indexOf('/'); return [path.slice(0, i), path.slice(i + 1)]; };
    const store = makeStore({
      set: async (path, data) => { const [col, id] = split(path); const { error } = await sb.from(TABLE).upsert({ col, id, data, updated_at: new Date().toISOString() }, { onConflict: 'owner,col,id' }); if (error) throw error; },
      del: async path => { const [col, id] = split(path); const { error } = await sb.from(TABLE).delete().match({ col, id }); if (error) throw error; }
    });
    const ready = (async () => {
      await signIn(sb);
      for (let from = 0; ; from += 1000) {             // load everything once, 1000 rows a page
        const { data, error } = await sb.from(TABLE).select('col,id,data').range(from, from + 999);
        if (error) throw error;
        data.forEach(r => store.put(r.col + '/' + r.id, r.data, true));
        if (data.length < 1000) break;
      }
      store.emitAll();
      sb.channel('venture-sync').on('postgres_changes', { event: '*', schema: 'public', table: TABLE }, p => {
        const r = p.new && p.new.col ? p.new : p.old; if (!r || !r.col) return; const path = r.col + '/' + r.id;
        if (p.eventType === 'DELETE') store.drop(path); else store.put(path, p.new.data);
      }).subscribe();
      return store.db;
    })();
    return { ready, label: 'synced (Supabase)' };
  }

  /* Email one-time code: works inside a home-screen app, unlike magic links that open Safari. */
  async function signIn(sb) {
    const { data } = await sb.auth.getSession(); if (data && data.session) return data.session;
    return new Promise(resolve => {
      const box = document.createElement('div'); box.id = 'signin';
      box.innerHTML = `<form class="card" style="max-width:360px;width:100%;padding:18px;display:flex;flex-direction:column;gap:10px">
        <div class="num" style="font-size:34px">VENTURE<b style="color:var(--accent)">.</b></div>
        <div class="meta" id="si-msg">Sign in with your email. You get a 6-digit code.</div>
        <input class="in" id="si-email" type="email" autocomplete="email" placeholder="email" required>
        <input class="in" id="si-code" inputmode="numeric" autocomplete="one-time-code" placeholder="6-digit code" hidden>
        <button class="btn" id="si-go">Send code</button></form>`;
      box.style.cssText = 'position:fixed;inset:0;z-index:90;display:grid;place-items:center;padding:24px;background:var(--bg)';
      document.body.appendChild(box);
      const f = box.querySelector('form'), em = box.querySelector('#si-email'), code = box.querySelector('#si-code'), go = box.querySelector('#si-go'), msg = box.querySelector('#si-msg');
      let sent = false;
      f.addEventListener('submit', async e => {
        e.preventDefault(); go.disabled = true;
        if (!sent) { const { error } = await sb.auth.signInWithOtp({ email: em.value.trim(), options: { shouldCreateUser: !!CFG.allowSignup } }); go.disabled = false; if (error) { msg.textContent = 'Could not send the code: ' + error.message; return; } sent = true; code.hidden = false; code.focus(); go.textContent = 'Sign in'; msg.textContent = 'Code sent to ' + em.value.trim() + '. Check your inbox.'; return; }
        const { data: d, error } = await sb.auth.verifyOtp({ email: em.value.trim(), token: code.value.trim(), type: 'email' }); go.disabled = false;
        if (error) { msg.textContent = 'That code did not work: ' + error.message; return; }
        box.remove(); resolve(d.session);
      });
    });
  }

  const backend = CFG.backend === 'supabase' ? supabaseBackend() : localBackend();

  /* ---------- downloads stand-in: a plain file download ---------- */
  const downloads = { save: async ({ filename, data }) => { const blob = data instanceof Blob ? data : new Blob([typeof data === 'string' ? data : JSON.stringify(data)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename || 'venture.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); return { saved: true }; } };

  window.claude = {
    use(name) {
      if (name === 'db') return backend.ready.catch(e => { console.warn('backend', e); return null; });
      if (name === 'downloads') return Promise.resolve(downloads);
      if (name === 'user') return Promise.resolve({ isOwner: () => true, canEdit: () => true, can: () => true });
      return Promise.resolve(null);                   // sample, mcp, assets: not available outside claude.ai yet
    }
  };
  window.VENTURE_BACKEND = backend.label;
})();
