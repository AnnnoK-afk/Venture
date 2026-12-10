/* Venture - core: store, persistence, router, time, holidays, palette, Ask */
window.KV = (function () {
  const COLS = ['timetable', 'events', 'tasks', 'deadlines', 'courses', 'readings', 'recipes', 'wants', 'subs', 'watchlist', 'trades', 'books', 'requests', 'citations', 'notes', 'terris', 'slides', 'quotes', 'people', 'seminars', 'ideas', 'links', 'world'];
  const DOCS = ['settings/app', 'focus/log', 'kitchen/plan', 'kitchen/pantry', 'finance/plan', 'debrief/weeks', 'weather/now', 'news/latest', 'prefs/ui', 'day/plans', 'day/ratings', 'kitchen/stock', 'quotes/daily', 'ideas/daily', 'world/meta', 'ideas/canon'];
  const DOCSET = new Set(DOCS);
  const S = { col: {}, doc: {} };
  COLS.forEach(c => S.col[c] = {});
  DOCS.forEach(d => S.doc[d] = null);

  const KV = {
    S, db: null, user: null, caps: {}, view: null, param: null, ready: false,
    views: {}, actions: {}, forms: {}, hooks: { afterRender: [] },
    names: { system: 'Venture', assistant: 'Sazed' }
  };

  /* ---------- utils ---------- */
  const pad = n => String(n).padStart(2, '0');
  KV.ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  KV.parseYmd = s => { if (s instanceof Date) return isNaN(s) ? null : new Date(s.getFullYear(), s.getMonth(), s.getDate()); if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(s)) return null; const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  KV.today = () => KV.ymd(new Date());
  KV.addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  KV.weekStart = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return x; };
  KV.weekKey = d => KV.ymd(KV.weekStart(d));
  KV.wd = d => (d.getDay() + 6) % 7 + 1; // 1 = Mon .. 7 = Sun
  KV.mins = t => { if (!t || typeof t !== 'string') return 0; const [h, m] = t.split(':').map(Number); const v = (h || 0) * 60 + (m || 0); return isFinite(v) ? Math.max(0, Math.min(1440, v)) : 0; };
  KV.hm = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  KV.fmtDate = (d, o) => { const dt = d instanceof Date ? d : KV.parseYmd(d); return dt && !isNaN(dt) ? dt.toLocaleDateString('en-GB', o || { weekday: 'short', day: '2-digit', month: 'short' }) : '?'; };
  KV.daysUntil = ymd => { const d = KV.parseYmd(ymd); return d ? Math.round((d - KV.parseYmd(KV.today())) / 86400000) : NaN; };
  KV.T = ymd => { const n = KV.daysUntil(ymd); if (isNaN(n)) return '—'; return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 ? `in ${n} days` : `${-n} days ago`; };
/* The same countdown for the big number boxes: the number large and the unit small underneath, so plain words still fit a narrow column. Returns HTML. */
KV.Tbig = ymd => { const n = KV.daysUntil(ymd); if (isNaN(n)) return '—'; if (n === 0) return '<span style="font-size:.62em;white-space:nowrap">today</span>'; return `${Math.abs(n)}<small style="display:block;margin-top:3px;font:500 12px/1.2 var(--mono);letter-spacing:.02em;text-transform:none;color:var(--mute);white-space:nowrap">${n === 1 ? 'day' : n === -1 ? 'day ago' : n > 0 ? 'days' : 'days ago'}</small>`; };
  // text from anything: objects never throw or print [object Object]; a list joins, a record gives its name
  KV.str = s => { if (s == null) return ''; if (typeof s !== 'object') return String(s); if (Array.isArray(s)) return s.filter(x => x != null && typeof x !== 'object').join(', '); for (const k of ['name', 'title', 'text', 'apa']) if (typeof s[k] === 'string') return s[k]; return ''; };
  KV.esc = s => KV.str(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  KV.id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  KV.get = (col, id) => { const d = (S.col[col] || {})[id]; return d ? Object.assign({ id }, d) : null; };
  KV.list = col => Object.entries(S.col[col] || {}).map(([id, d]) => Object.assign({ id }, d));
  KV.doc = path => S.doc[path] || {};
  KV.sum = (arr, f) => arr.reduce((a, x) => a + (f ? f(x) : x), 0);
  KV.by = (f, dir = 1) => (a, b) => (f(a) > f(b) ? dir : f(a) < f(b) ? -dir : 0);
  KV.semWeek = () => { const cfg = KV.doc('settings/app'), st = cfg.semStart; if (!KV.parseYmd(st)) return null; const t0 = KV.today(); if (t0 < KV.ymd(KV.weekStart(KV.parseYmd(st))) || (KV.parseYmd(cfg.semEnd) && t0 > cfg.semEnd)) return null; return Math.round((KV.weekStart(new Date()) - KV.weekStart(KV.parseYmd(st))) / (7 * 86400000)) + 1; }; // round: a DST week is 1 h short
  KV.toast = msg => { document.querySelectorAll('.toast:not(.undo)').forEach(x => x.remove()); const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2200); };
  // preferences: synced through the prefs/ui document (Brave blocks localStorage inside the frame), localStorage as a fallback cache
  const PREF_SYNC = /^(theme|navClosed|slideFilter|deckLast|readerPrefs|readerLast|courseLast|last|collapsed|taskFilter|readFilter|weekMode|deskBook|bookFilter|wardrobeFilter|uiPrefs|semLast|semFilter|tallMode|kitchenTab|mmOrbit|mmLayer|mmChips|wmStyle|readerPos|fontTest|taskTab|boardFilter)$/;
  const memPrefs = {}; let prefTimer = null, prefDirty = {};
  KV.lsGet = (k, d) => { const doc = S.doc['prefs/ui']; if (doc && Object.prototype.hasOwnProperty.call(doc, k) && PREF_SYNC.test(k)) return doc[k]; if (Object.prototype.hasOwnProperty.call(memPrefs, k)) return memPrefs[k]; try { const v = localStorage.getItem('kv:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  KV.lsSet = (k, v) => { memPrefs[k] = v; try { localStorage.setItem('kv:' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } if (PREF_SYNC.test(k) && k !== 'store') { if (S.doc['prefs/ui']) S.doc['prefs/ui'][k] = v; else S.doc['prefs/ui'] = { [k]: v }; prefDirty[k] = v; clearTimeout(prefTimer); prefTimer = setTimeout(flushPrefs, 600); } };
  async function flushPrefs() { if (!KV.db) return; if (!KV.loaded['prefs/ui']) await KV.whenLoaded('prefs/ui', 10000); const dirty = prefDirty; prefDirty = {}; if (!Object.keys(dirty).length) return; const merged = Object.assign({}, S.doc['prefs/ui'] || {}, dirty); S.doc['prefs/ui'] = merged; dbWrite('d:prefs/ui', () => KV.db.doc('prefs/ui').set(merged)).then(r => { if (r !== true && r !== 'skipped') console.warn('prefs', r); }); }

  /* ---------- record hygiene: coerce types so one bad record can't break a view ---------- */
  const STR = ['title', 'name', 'text', 'body', 'ticker', 'q', 'a', 'course', 'unit', 'tag', 'topic', 'note', 'description', 'url', 'readingTitle', 'thesis', 'setup', 'feeling', 'gifts', 'ifthen', 'authors', 'at', 'thinker', 'oneLiner', 'summary', 'question', 'seminar', 'start', 'end', 'time', 'room', 'status', 'kind', 'img', 'syllabus', 'result', 'view', 'pdf', 'folder', 'capital', 'system', 'headOfState', 'headOfGov', 'watch', 'origin', 'field', 'era', 'short', 'color', 'weeks'];
  // list fields: anything that is not an array becomes []; holes and junk entries are dropped (objects for OBJ lists, strings for the rest)
  const ARR = ['qs', 'grades', 'ingredients', 'wants', 'priceHistory', 'files', 'quotes', 'keyClaims', 'terms', 'tags', 'links', 'questions', 'summaries', 'elections', 'otherElections', 'extraSources'];
  const OBJ = new Set(['qs', 'grades', 'priceHistory', 'quotes', 'links', 'questions', 'summaries', 'elections', 'otherElections']);
  const YMD = /^\d{4}-\d{2}-\d{2}$/;
  const PLAIN = ['start', 'end', 'time', 'cueTime', 'weight', 'pages', 'mins', 'portions', 'cost', 'entry', 'size', 'stop', 'exit', 'grade', 'status', 'side', 'cycle', 'year', 'cancelBy', 'created', 'next', 'kind', 'zone', 'currency', 'book', 'catalystDate', 'bday', 'every', 'qty', 'price'];
  KV.srcText = s => s && typeof s === 'object' ? String(s.apa || s.name || s.title || s.url || '') : String(s == null ? '' : s);
  // stored keys that would hijack text conversion (a record with its own toString or valueOf) are dropped, at any depth
  const defuse = (o, n) => { if (!o || typeof o !== 'object' || n > 8) return o; if (!Array.isArray(o)) ['toString', 'valueOf', '__proto__'].forEach(k => { if (Object.prototype.hasOwnProperty.call(o, k)) delete o[k]; }); Object.keys(o).forEach(k => defuse(o[k], (n || 0) + 1)); return o; };
  KV.clean = function (d) {
    if (!d || typeof d !== 'object' || Array.isArray(d)) return {};
    defuse(d, 0);
    STR.forEach(k => { if (!(k in d)) return; if (d[k] == null) { if (k === 'title' || k === 'name' || k === 'text') d[k] = ''; } else if (typeof d[k] !== 'string') d[k] = KV.str(d[k]); });
    if (!('title' in d) && !('name' in d) && !('text' in d) && !('ticker' in d) && !('q' in d)) d.title = '';
    if (typeof d.tags === 'string') d.tags = d.tags.split(',').map(x => x.trim()).filter(Boolean); // 'veg, quick' -> ['veg', 'quick']
    ARR.forEach(k => { if (!(k in d) || d[k] == null) return; if (!Array.isArray(d[k])) { d[k] = []; return; } d[k] = OBJ.has(k) ? d[k].filter(x => x && typeof x === 'object' && !Array.isArray(x)) : d[k].filter(x => x != null && typeof x !== 'object' || (x && typeof x === 'object' && !Array.isArray(x))).map(x => typeof x === 'object' ? x : (k === 'keyClaims' || k === 'terms' || k === 'tags' ? String(x) : x)); });
    if (d.zone != null && !(typeof d.zone === 'string' && /^[a-z-]{1,20}$/.test(d.zone))) d.zone = 'uni';
    if (d.nextElection != null && typeof d.nextElection !== 'object') d.nextElection = null;
    // plain fields printed straight into markup (times, numbers, colours, states): no markup characters can survive
    PLAIN.forEach(k => { if (d[k] == null) return; if (typeof d[k] === 'object') d[k] = null; else if (typeof d[k] === 'string') d[k] = d[k].replace(/[<>"'`&]/g, ''); });
    if (d.color != null && !/^#[0-9a-f]{3,8}$/i.test(String(d.color))) d.color = null;
    ['due', 'due0', 'date', 'next', 'doneAt', 'from', 'to', 'last'].forEach(k => { if (d[k] != null && d[k] !== '' && !(typeof d[k] === 'string' && YMD.test(d[k]))) d[k] = null; });
    if (d.rev != null && (typeof d.rev !== 'object' || Array.isArray(d.rev))) d.rev = null;
    if (d.repeat != null && (typeof d.repeat !== 'object' || !['day', 'weekday', 'week', 'month'].includes(d.repeat.u))) d.repeat = null;
    if (d.est != null && d.est !== '' && !(Number(d.est) > 0)) d.est = null; if (d.est > 1440) d.est = 1440;
    if (d.rolled != null && !(Number(d.rolled) >= 0)) d.rolled = 0;
    return d;
  };
  // documents: the settings doc drives dates on every screen, so one bad field must not take the whole app down
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  KV.cleanDoc = function (path, d) {
    if (d == null) return d; if (!isObj(d)) return {};
    defuse(d, 0);
    if (path === 'settings/app') {
      ['semStart', 'semEnd', 'examStart'].forEach(k => { if (d[k] != null && !(typeof d[k] === 'string' && YMD.test(d[k]))) d[k] = null; });
      ['daysOff', 'ilHolidays', 'ilRemoved'].forEach(k => { if (d[k] != null && !isObj(d[k])) d[k] = {}; else if (d[k]) Object.keys(d[k]).forEach(x => { if (!YMD.test(x)) delete d[k][x]; else if (k !== 'ilRemoved') d[k][x] = String(d[k][x] == null ? '' : d[k][x]); }); });
      if (d.uniBreaks != null) d.uniBreaks = Array.isArray(d.uniBreaks) ? d.uniBreaks.filter(b => isObj(b) && YMD.test(b.from || '') && YMD.test(b.to || '')) : [];
      if (d.passKdf != null && !(isObj(d.passKdf) && typeof d.passKdf.hash === 'string' && typeof d.passKdf.salt === 'string')) d.passKdf = null;
      ['systemName', 'assistantName', 'coworkTriggerId', 'passHash'].forEach(k => { if (d[k] != null && typeof d[k] !== 'string') d[k] = String(d[k]); });
    }
    if (path === 'weather/now') { const scrub = v => typeof v === 'string' ? v.replace(/[<>"'`]/g, '') : Array.isArray(v) ? v.map(scrub) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scrub(x)])) : v; d = scrub(d); }
    if (path === 'news/latest' && d.items != null && !Array.isArray(d.items)) d.items = [];
    if (path === 'news/latest' && Array.isArray(d.items)) d.items = d.items.filter(isObj);
    if (path === 'world/meta') { if (d.conflicts != null && !Array.isArray(d.conflicts)) d.conflicts = []; if (d.trackers != null && !Array.isArray(d.trackers)) d.trackers = []; if (Array.isArray(d.trackers)) d.trackers = d.trackers.filter(isObj); }
    return d;
  };
  KV.safeUrl = u => /^https?:\/\//i.test(String(u || '')) || /^(reader\/|\/_blob\/|#)/.test(String(u || '')) ? u : '#';

  /* ---------- persistence ---------- */
  let renderTimer = null;
  KV.schedule = () => { if (renderTimer) return; renderTimer = requestAnimationFrame(() => { renderTimer = null; KV.render(); }); };

  function loadLocal() {
    const snap = KV.lsGet('store', null);
    if (snap) { S.col = Object.assign(S.col, snap.col || {}); S.doc = Object.assign(S.doc, snap.doc || {}); Object.keys(S.doc).forEach(p => { S.doc[p] = KV.cleanDoc(p, S.doc[p]); }); Object.entries(S.col).forEach(([col, c]) => { if (!c || typeof c !== 'object') { S.col[col] = {}; return; } Object.keys(c).forEach(id => { if (DOCSET.has(col + '/' + id)) delete c[id]; else c[id] = KV.clean(c[id]); }); }); COLS.forEach(c => { if (!S.col[c]) S.col[c] = {}; }); }
    COLS.forEach(c => overlayCol(c, S.col[c])); DOCS.forEach(p => { S.doc[p] = overlayDoc(p, S.doc[p]); }); // unsent changes from the last session
  }
  // local cache: the whole store when it fits; when the browser's storage limit is hit, the heavy read-only collections are left out
  // (they come back with the sync) so tasks, deadlines and the timetable still open instantly
  const CACHE_TIERS = [[], ['terris', 'seminars'], ['terris', 'seminars', 'ideas', 'citations', 'world', 'requests', 'links'], ['terris', 'seminars', 'ideas', 'citations', 'world', 'requests', 'links', 'readings', 'notes', 'quotes', 'slides', 'books']];
  let localTimer = null; const flushLocal = () => { clearTimeout(localTimer); localTimer = null;
    for (const skip of CACHE_TIERS) { try { const col = skip.length ? Object.fromEntries(Object.entries(S.col).filter(([c]) => !skip.includes(c))) : S.col; localStorage.setItem('kv:store', JSON.stringify({ col, doc: S.doc, partial: skip })); KV.cacheTier = skip.length; return; } catch (e) { /* too big or blocked: try a smaller cut */ } }
    try { localStorage.removeItem('kv:store'); } catch (e) { /* blocked */ } };
  function saveLocal() { KV.rev = (KV.rev || 0) + 1; if (!localTimer) localTimer = setTimeout(flushLocal, 900); } // one stringify per burst of writes, not per write
  window.addEventListener('pagehide', () => { if (localTimer) flushLocal(); }); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && localTimer) flushLocal(); });

  /* ---------- outbox: no write is dropped ----------
     Every write sits in the outbox until the database confirms it. Sync snapshots are overlaid with what is still waiting, so a record
     never vanishes because its write failed or has not gone out yet. Failed writes retry with backoff (2 s doubling to 60 s), on
     reconnect and on the next open; the outbox is kept in this browser's storage. Writes go out at most 4 at a time and one at a time
     per record (the newest wins), which is what the database asks for. */
  const OB = { q: {}, delay: 2000, timer: null, saveTimer: null, toastAt: 0 };
  try { const o = JSON.parse(localStorage.getItem('kv:outbox') || '{}'); if (o && typeof o === 'object') Object.entries(o).forEach(([k, e]) => { if (e && typeof e === 'object' && ['set', 'del', 'doc'].includes(e.t)) OB.q[k] = Object.assign(e, { state: 'wait' }); }); } catch (e) { /* storage blocked */ }
  const obPersist = () => { clearTimeout(OB.saveTimer); OB.saveTimer = setTimeout(() => { try { if (Object.keys(OB.q).length) localStorage.setItem('kv:outbox', JSON.stringify(OB.q)); else localStorage.removeItem('kv:outbox'); } catch (e) { /* quota or blocked: the outbox lives in memory for this session */ } }, 400); };
  KV.pending = () => Object.values(OB.q).filter(e => e.state !== 'fly' || e.tries).length;
  KV.outbox = OB;
  function obNote() {
    let el = document.getElementById('syncnote');
    if (!el) { const host = document.querySelector('#side .brand'); if (!host) return; el = document.createElement('div'); el.id = 'syncnote'; el.className = 'meta'; el.style.cssText = 'color:var(--warn);flex-basis:100%'; host.style.flexWrap = 'wrap'; host.appendChild(el); }
    const all = Object.values(OB.q), stuck = all.filter(e => e.state === 'stuck').length, wait = all.filter(e => e.state === 'wait' || (e.state === 'fly' && e.tries)).length;
    const msg = stuck ? `${stuck} change${stuck > 1 ? 's' : ''} cannot sync (${all.find(e => e.state === 'stuck').why})` : wait ? `${wait} change${wait > 1 ? 's' : ''} waiting to sync` : KV.dbGone ? 'Not connected · changes stay on this device' : '';
    el.textContent = msg; el.hidden = !msg;
  }
  // pending writes win over an incoming snapshot
  function overlayCol(col, next) { for (const e of Object.values(OB.q)) { if (e.col !== col) continue; if (e.t === 'set') next[e.id] = KV.clean(JSON.parse(JSON.stringify(e.body))); else if (e.t === 'del') delete next[e.id]; } return next; }
  function overlayDoc(path, cur) { const e = OB.q['d:' + path]; return e ? KV.cleanDoc(path, JSON.parse(JSON.stringify(e.body))) : cur; }
  const WQ = { active: 0, max: 4, waiters: [], chain: {}, latest: {} };
  // one write at a time per record, 4 in flight overall; a write overtaken by a newer one for the same record is skipped
  function dbWrite(key, fn) {
    const token = WQ.latest[key] = {};
    const p = (WQ.chain[key] || Promise.resolve()).then(async () => {
      if (WQ.latest[key] !== token) return 'skipped';
      if (WQ.active >= WQ.max) await new Promise(r => WQ.waiters.push(r)); WQ.active++;
      try { await fn(); return true; } catch (e) { return e || { code: 'unavailable' }; }
      finally { WQ.active--; const n = WQ.waiters.shift(); if (n) n(); if (WQ.chain[key] === p) { delete WQ.chain[key]; if (WQ.latest[key] === token) delete WQ.latest[key]; } }
    });
    return WQ.chain[key] = p;
  }
  const obRun = e => e.t === 'set' ? KV.db.collection(e.col).doc(e.id).set(e.body) : e.t === 'del' ? KV.db.collection(e.col).doc(e.id).delete() : KV.db.doc(e.path).set(e.body);
  async function send(key, e) {
    e.at = Date.now(); e.tries = 0; e.state = KV.db ? 'fly' : 'wait'; OB.q[key] = e; obPersist();
    if (!KV.db) { obNote(); return; }
    await attempt(key, e);
  }
  async function attempt(key, e) {
    e.state = 'fly';
    const r = await dbWrite(key, () => obRun(e));
    if (OB.q[key] !== e) return;                                     // a newer write for this record took over
    if (r === true) { delete OB.q[key]; obPersist(); obNote(); return; }
    if (r === 'skipped') { e.state = 'wait'; obArm(); return; }           // overtaken in the queue by another writer of the same document: go again
    e.tries++; const code = r && r.code;
    if (code === 'invalid_argument' || code === 'quota_exceeded') { e.state = 'stuck'; e.why = code === 'quota_exceeded' ? 'database full' : JSON.stringify(e.body || '').length > 250000 ? 'too large, shorten it' : 'rejected'; KV.toast(code === 'quota_exceeded' ? 'Database is full · kept on this device' : e.why === 'rejected' ? 'The database rejected this change · kept on this device' : 'Too large to sync (256 KB limit) · kept on this device, shorten it'); }
    else { e.state = 'wait'; if (Date.now() - OB.toastAt > 8000) { OB.toastAt = Date.now(); KV.toast('Not synced yet · will retry'); } obArm(); }
    console.warn('db write', key, r); obPersist(); obNote();
  }
  function obArm(now) { if (OB.timer && !now) return; clearTimeout(OB.timer); OB.timer = setTimeout(obFlush, now ? 0 : OB.delay); }
  let obBusy = false, obFirst = true;
  async function obFlush() {
    OB.timer = null; if (!KV.db || obBusy) return; obBusy = true;
    const first = obFirst; obFirst = false;
    try { for (const [key, e] of Object.entries(OB.q)) { if (OB.q[key] !== e) continue; if (e.state === 'wait' || (first && e.state === 'stuck')) await attempt(key, e); } }
    finally { obBusy = false; }
    if (Object.values(OB.q).some(e => e.state === 'wait')) { OB.delay = Math.min(OB.delay * 2, 60000); obArm(); } else OB.delay = 2000;
    obNote();
  }
  KV.syncNow = () => { OB.delay = 2000; obArm(true); };
  window.addEventListener('online', () => KV.syncNow());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Object.keys(OB.q).length) KV.syncNow(); });
  window.addEventListener('pagehide', () => { try { if (Object.keys(OB.q).length) localStorage.setItem('kv:outbox', JSON.stringify(OB.q)); } catch (e) { /* blocked */ } });
  // one growing document: the focus log. Old sessions are folded into day totals (after 120 days) and month totals (after 400 days) once it nears the 256 KB document limit
  KV.focusLogAdd = function (session) {
    let sessions = ((KV.doc('focus/log').sessions) || []).concat([session]);
    if (JSON.stringify(sessions).length > 180000) {
      const cut = n => KV.ymd(KV.addDays(new Date(), -n)), dayCut = cut(120), monCut = cut(400), agg = {}, keep = [];
      sessions.forEach(s => { if (!s || typeof s.d !== 'string' || s.d >= dayCut) { keep.push(s); return; } const d = s.d < monCut ? s.d.slice(0, 7) + '-01' : s.d, k = d + '|' + (s.course || ''); const a = agg[k] = agg[k] || { d, course: s.course || '', min: 0, n: 0 }; a.min += Number(s.min) || 0; a.n += Number(s.n) || 1; });
      sessions = Object.values(agg).sort(KV.by(a => a.d)).concat(keep);
    }
    return KV.setDoc('focus/log', { sessions });
  };

  KV.save = async function (col, id, data) {
    id = id || KV.id();
    const body = KV.clean(Object.assign({}, data)); delete body.id;
    S.col[col][id] = body; KV.schedule(); saveLocal();
    await send('c:' + col + '/' + id, { t: 'set', col, id, body });
    return id;
  };
  KV.del = async function (col, id) {
    delete S.col[col][id]; KV.schedule(); saveLocal();
    await send('c:' + col + '/' + id, { t: 'del', col, id });
  };
  KV.setDoc = async function (path, data) {
    S.doc[path] = KV.cleanDoc(path, Object.assign({}, data)); KV.schedule(); saveLocal();
    await send('d:' + path, { t: 'doc', path, body: S.doc[path] });
  };
  KV.patchDoc = (path, patch) => KV.setDoc(path, Object.assign({}, KV.doc(path), patch));

  KV.loaded = {}; const loadWaiters = {};
  KV.markLoaded = k => { if (KV.loaded[k]) return; KV.loaded[k] = true; (loadWaiters[k] || []).forEach(f => f()); delete loadWaiters[k]; };
  // resolves when the first snapshot of a doc/collection arrived (or after ms, or at once when there is no database)
  KV.whenLoaded = (k, ms) => new Promise(res => { if (KV.loaded[k] || KV.dbGone) return res(true); (loadWaiters[k] = loadWaiters[k] || []).push(() => res(true)); setTimeout(() => res(!!KV.loaded[k]), ms || 4000); });
  async function connectDb() {
    if (!window.claude || !window.claude.use) { KV.dbGone = true; obNote(); return; }
    const db = await window.claude.use('db').catch(() => null);
    if (!db) { KV.dbGone = true; Object.keys(loadWaiters).forEach(k => KV.markLoaded(k)); obNote(); return; }
    KV.db = db; obNote(); if (Object.keys(OB.q).length) obArm(true);
    COLS.forEach(col => {
      db.collection(col).onSnapshot(snap => {
        const next = {}; snap.docs.forEach(d => { if (DOCSET.has(col + '/' + d.id)) return; next[d.id] = KV.clean(d.data()); }); // 'quotes/daily', 'ideas/daily', 'world/meta' are documents, not records
        S.col[col] = overlayCol(col, next); KV.markLoaded('col:' + col); saveLocal(); KV.schedule();
      }, e => console.warn('sub', col, e));
    });
    DOCS.forEach(path => {
      db.doc(path).onSnapshot(snap => { const hadPass = path === 'settings/app' && KV.hasPass(); S.doc[path] = overlayDoc(path, snap.exists ? KV.cleanDoc(path, snap.data()) : (S.doc[path] || null)); if (path === 'prefs/ui' && Object.keys(prefDirty).length) S.doc[path] = Object.assign({}, S.doc[path] || {}, prefDirty); /* unsent local changes win */ KV.markLoaded(path); if (path === 'settings/app' && !hadPass && KV.hasPass() && KV.openedNoPass && !KV.locked) { KV.openedNoPass = false; KV.lock(); } saveLocal(); KV.schedule(); }, e => console.warn('sub', path, e));
    });
  }

  /* ---------- holidays ---------- */
  function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return new Date(y, mo - 1, da); }
  const ltMemo = {};
  KV.ltHolidays = y => ltMemo[y] || (ltMemo[y] = ltHolidaysRaw(y));
  function ltHolidaysRaw(y) {
    const e = easter(y), f = (m, d, n) => [`${y}-${pad(m)}-${pad(d)}`, n];
    return Object.fromEntries([f(1, 1, 'New Year'), f(2, 16, 'Restoration of the State'), f(3, 11, 'Restoration of Independence'), [KV.ymd(e), 'Easter Sunday'], [KV.ymd(KV.addDays(e, 1)), 'Easter Monday'], f(5, 1, 'Labour Day'), f(6, 24, 'Joninės'), f(7, 6, 'Statehood Day'), f(8, 15, 'Žolinė'), f(11, 1, 'All Saints'), f(11, 2, 'All Souls'), f(12, 24, 'Christmas Eve'), f(12, 25, 'Christmas'), f(12, 26, 'Christmas 2nd day')]);
  }
  // Israeli days off (work closed). Dates for the 2026-27 cycle entered from memory - verify once in Settings.
  KV.ilDefault = { '2026-09-12': 'Rosh Hashanah', '2026-09-13': 'Rosh Hashanah', '2026-09-21': 'Yom Kippur', '2026-09-26': 'Sukkot', '2026-10-03': 'Simchat Torah', '2027-03-23': 'Purim (half)', '2027-04-22': 'Pesach I', '2027-04-28': 'Pesach VII', '2027-05-12': 'Yom HaAtzmaut', '2027-06-11': 'Shavuot', '2027-10-02': 'Rosh Hashanah', '2027-10-03': 'Rosh Hashanah', '2027-10-11': 'Yom Kippur', '2027-10-16': 'Sukkot', '2027-10-23': 'Simchat Torah' };
  KV.holiday = function (ymd, zone) {
    const y = Number(ymd.slice(0, 4)); const st = KV.doc('settings/app');
    const personal = (st.daysOff || {})[ymd];
    if (personal) return { name: personal, kind: 'off' };
    if (zone === 'work') { const il = Object.assign({}, KV.ilDefault, st.ilHolidays || {}); if (il[ymd]) return { name: il[ymd], kind: 'IL' }; return null; }
    if (zone === 'uni') { const lt = KV.ltHolidays(y); if (lt[ymd]) return { name: lt[ymd], kind: 'LT' }; const ex = st.uniBreaks || []; for (const b of ex) if (ymd >= b.from && ymd <= b.to) return { name: b.name || 'Uni break', kind: 'LT' }; return null; }
    const lt = KV.ltHolidays(y); if (lt[ymd]) return { name: lt[ymd], kind: 'LT' };
    return null;
  };

  /* ---------- events for a day ---------- */
  let evMemo = { rev: -1, m: {} };
  KV.eventsOn = function (ymd) { // cached per data revision: Today asks for the same days ~100 times per render
    if (evMemo.rev !== KV.rev) evMemo = { rev: KV.rev, m: {} };
    const hit = evMemo.m[ymd]; if (hit) return hit.map(e => Object.assign({}, e));
    const r = eventsOnRaw(ymd); evMemo.m[ymd] = r; return r.map(e => Object.assign({}, e));
  };
  function eventsOnRaw(ymd) {
    const d = KV.parseYmd(ymd), wd = KV.wd(d), out = [];
    KV.list('timetable').forEach(s => {
      if (Number(s.wd) !== wd) return;
      if (s.from && ymd < s.from) return; if (s.to && ymd > s.to) return;
      if (s.weeks && s.weeks.trim()) { const w = KV.semWeekOf(d); if (w && !s.weeks.split(/[ ,]+/).map(Number).includes(w)) return; }
      if (KV.holiday(ymd, s.zone)) return;
      out.push({ id: s.id, title: s.title, zone: s.zone, start: s.start, end: s.end, room: s.room, kind: 'slot' });
    });
    KV.list('events').forEach(e => { if (e.date === ymd) out.push(Object.assign({ kind: 'event' }, e)); });
    out.sort((a, b) => KV.mins(a.start) - KV.mins(b.start));
    // conflicts
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      if (KV.mins(out[j].start) < KV.mins(out[i].end) && KV.mins(out[j].end) > KV.mins(out[i].start)) { out[i].conflict = out[j].conflict = true; }
    }
    return out;
  };
  KV.semWeekOf = d => { const st = KV.doc('settings/app').semStart; if (!KV.parseYmd(st)) return null; return Math.round((KV.weekStart(d) - KV.weekStart(KV.parseYmd(st))) / (7 * 86400000)) + 1; };
  KV.hoursOn = ymd => KV.sum(KV.eventsOn(ymd), e => (KV.mins(e.end) - KV.mins(e.start)) / 60);

  /* ---------- tasks ---------- */
  /* recurrence: 'every mon', 'every 2 weeks', 'every other week', 'daily', 'every weekday', 'monthly on 5th' */
  const WDN = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7 };
  KV.parseRepeat = function (text) {
    let t = ' ' + String(text || '').trim() + ' '; let rule = null;
    const unitOf = w => { w = w.toLowerCase(); if (/^day/.test(w)) return ['day']; if (/^weekday/.test(w)) return ['weekday']; if (/^week/.test(w)) return ['week']; if (/^month/.test(w)) return ['month']; const k = w.slice(0, 3); return WDN[k] ? ['week', WDN[k]] : null; };
    t = t.replace(/\s(?:every|each)\s+(other\s+|\d+\s+)?(days?|weekdays?|weeks?|months?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)(?:\s+on\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?)?(?=\s)/i, (m, n, w, dom) => { const u = unitOf(w); if (!u) return m; rule = { u: u[0], n: n ? (/other/i.test(n) ? 2 : Math.max(1, Number(n))) : 1 }; if (u[1]) rule.wd = u[1]; if (dom && rule.u === 'month') rule.dom = Math.min(31, Number(dom)); return ' '; });
    if (!rule) t = t.replace(/\s(daily|weekly|monthly)(?:\s+on\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?)?(?=\s)/i, (m, w, dom) => { const u = { daily: 'day', weekly: 'week', monthly: 'month' }[w.toLowerCase()]; rule = { u, n: 1 }; if (dom && u === 'month') rule.dom = Math.min(31, Number(dom)); return ' '; });
    return { rule, rest: t };
  };
  KV.repeatLabel = r => { if (!r) return ''; const n = r.n > 1 ? (r.n === 2 ? 'other ' : r.n + ' ') : ''; const dn = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']; if (r.u === 'day') return r.n > 1 ? `every ${r.n} days` : 'daily'; if (r.u === 'weekday') return 'every weekday'; if (r.u === 'week') return r.wd ? `every ${n}${dn[r.wd]}` : (r.n > 1 ? `every ${n}week` : 'weekly'); if (r.u === 'month') return `${r.n > 1 ? 'every ' + n + 'month' : 'monthly'}${r.dom ? ' on the ' + r.dom + (['st', 'nd', 'rd'][((r.dom + 90) % 100 - 10) % 10 - 1] || 'th') : ''}`; return ''; };
  // first due date for a new rule (today or the next matching day)
  KV.firstDue = function (r, fromYmd) {
    const d = KV.parseYmd(fromYmd || KV.today());
    if (r.u === 'weekday') { while (KV.wd(d) > 5) d.setDate(d.getDate() + 1); return KV.ymd(d); }
    if (r.u === 'week' && r.wd) { while (KV.wd(d) !== r.wd) d.setDate(d.getDate() + 1); return KV.ymd(d); }
    if (r.u === 'month' && r.dom) { const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); if (d.getDate() > Math.min(r.dom, last)) { d.setDate(1); d.setMonth(d.getMonth() + 1); } const l2 = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(r.dom, l2)); return KV.ymd(d); }
    return KV.ymd(d);
  };
  // next occurrence after a given due date
  KV.nextDue = function (r, fromYmd) {
    const d = KV.parseYmd(fromYmd || KV.today());
    if (r.u === 'day') d.setDate(d.getDate() + (r.n || 1));
    else if (r.u === 'weekday') { do { d.setDate(d.getDate() + 1); } while (KV.wd(d) > 5); }
    else if (r.u === 'week') { if (r.wd) { d.setDate(d.getDate() + 1); while (KV.wd(d) !== r.wd) d.setDate(d.getDate() + 1); d.setDate(d.getDate() + 7 * ((r.n || 1) - 1)); } else d.setDate(d.getDate() + 7 * (r.n || 1)); } // done late on a Wednesday: next one is still a Monday
    else if (r.u === 'month') { const dom = r.dom || d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + (r.n || 1)); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(dom, last)); }
    let y = KV.ymd(d); const today = KV.today(); let guard = 0; while (y < today && guard++ < 400) { y = KV.nextDue(r, y); } return y;
  };
  KV.parseEst = function (t) { let est = null; t = t.replace(/\s~(\d+(?:[.,]\d+)?)\s?(h|hr|hrs|m|min|mins)?(?:\s?(\d{1,2})\s?(?:m|min)?)?(?=\s)/i, (m, n, u, extra) => { n = Number(String(n).replace(',', '.')); est = u && /^h/i.test(u) ? Math.round(n * 60 + Number(extra || 0)) : Math.round(n); est = Math.min(est, 1440); return ' '; }); return { est, rest: t }; };
  KV.fmtEst = m => !m ? '' : m < 60 ? `~${m}m` : `~${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
  KV.parseCapture = function (text) {
    let t = ' ' + text.trim() + ' ';
    const out = { title: '', zone: 'uni', due: null, time: null };
    const pe = KV.parseEst(t); t = pe.rest; if (pe.est) out.est = pe.est;
    const pr = KV.parseRepeat(t); t = pr.rest; if (pr.rule) out.repeat = pr.rule;
    const zones = { uni: 'uni', university: 'uni', work: 'work', life: 'life', money: 'money', fin: 'money', home: 'life' };
    t = t.replace(/\s[#@](uni|university|work|life|money|fin|home)\b/gi, (m, z) => { out.zone = zones[z.toLowerCase()]; return ' '; });
    t = t.replace(/\s(uni|university|work|life|money|fin|home)\s*$/i, (m, z, off, str) => { if (/\s(and|or|of|on|at|for|to|from|with|about|in|my|the|a)\s*$/i.test(str.slice(0, off))) return m; out.zone = zones[z.toLowerCase()]; return ' '; }); // bare zone word only at the end: 'essay on life and work' keeps its words
    const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
    const today = new Date();
    t = t.replace(/\s\(?(today|tod|tomorrow|tmrw|tmr|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?:[,;:)]+|[.!?]+(?=\s*$))?\s/i, (m, w, off, str) => { if (/^[A-Z]/.test(w) && /^[A-Z][a-z]/.test(str.slice(off + m.length))) return m; // 'Sun Tzu' is a name, not Sunday
      if (off === 0 && /^(today|tomorrow)$/i.test(w) && /^(is|was|will|has|had|isn't|wasn't|won't)\b/i.test(str.slice(off + m.length))) return m; // 'Today is the day' is a sentence, not a due date
      w = w.toLowerCase();
      if (w === 'today' || w === 'tod') out.due = KV.today();
      else if (w.startsWith('tm') || w === 'tomorrow') out.due = KV.ymd(KV.addDays(today, 1));
      else { const i = days.findIndex(d => w.startsWith(d)); if (i >= 0) { let n = (i + 1) - KV.wd(today); if (n <= 0) n += 7; out.due = KV.ymd(KV.addDays(today, n)); } }
      return ' ';
    });
    t = t.replace(/\s(\d{4})-(\d{2})-(\d{2})\s/, (m, y, mo, d) => { const dt = new Date(Number(y), Number(mo) - 1, Number(d)); if (dt.getMonth() === Number(mo) - 1 && dt.getDate() === Number(d)) { out.due = KV.ymd(dt); return ' '; } return m; });
    // dd/mm, d/m, dd.mm (two digits each: '3.2' in 'chapter 3.2' is not a date); a date already well past means next year
    t = t.replace(/\s(?:(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?|(\d{2})\.(\d{2})(?:\.(\d{2,4}))?|(\d{1,2})\.(\d{1,2})\.(\d{2,4}))\s/, (m, a1, a2, a3, b1, b2, b3, c1, c2, c3) => { const d = a1 || b1 || c1, mo = a2 || b2 || c2, y = a3 || b3 || c3; let yy = y ? (y.length === 2 ? 2000 + Number(y) : Number(y)) : today.getFullYear(); let dt = new Date(yy, Number(mo) - 1, Number(d)); if (!(Number(mo) >= 1 && Number(mo) <= 12 && dt.getDate() === Number(d))) return m; if (!y && dt < KV.addDays(today, -60)) dt = new Date(yy + 1, Number(mo) - 1, Number(d)); out.due = KV.ymd(dt); return ' '; });
    t = t.replace(/\s(\d{1,2})(?::(\d{2})|h)\s/, (m, h, mi) => { if (mi === undefined && Number(h) >= 1 && Number(h) <= 5 && !out.est) { out.est = Number(h) * 60; return ' '; } /* '2h' is a length (1h-5h), '14h' a clock time */ if (Number(h) <= 23 && (!mi || Number(mi) <= 59)) { out.time = `${pad(h)}:${pad(mi || 0)}`; return ' '; } return m; });
    t = t.replace(/\s(\d{1,2})\s?(am|pm)\s/i, (m, h, ap) => { let hh = Number(h) % 12; if (ap.toLowerCase() === 'pm') hh += 12; out.time = `${pad(hh)}:00`; return ' '; });
    out.title = t.replace(/\s+/g, ' ').trim() || text.trim();
    if (out.repeat && !out.due) out.due = KV.firstDue(out.repeat);
    if (out.repeat && out.repeat.u === 'month' && !out.repeat.dom && out.due) out.repeat.dom = Number(out.due.slice(8)); // pin the day so 31 Jan -> 28 Feb -> 31 Mar, no drift
    return out;
  };
  KV.rollover = async function () {
    const today = KV.today(); if (KV.lsGet('rolled', '') === today) return;
    if (!KV.dbGone) { await KV.whenLoaded('col:tasks', 15000); if (!KV.loaded['col:tasks']) return; } // a stale local cache must not reopen tasks finished on another device
    const tasks = KV.list('tasks').filter(t => !t.done && t.due && t.due < today);
    for (const t of tasks) await KV.save('tasks', t.id, Object.assign({}, t, { due: today, rolled: (t.rolled || 0) + 1, due0: t.due0 || (t.rolled ? null : t.due) })); // due0: the date it was first due (unknown for tasks that rolled before this was kept)
    // recurring: monthly client reports, due the 5th; created from the 25th of the month before
    const d0 = new Date(); const target = d0.getDate() >= 25 ? new Date(d0.getFullYear(), d0.getMonth() + 1, 1) : d0;
    if (d0.getDate() >= 25 || d0.getDate() <= 7) { const ym = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`; const exists = KV.S.col.tasks['monthly-reports-' + ym] || KV.list('tasks').some(t => t.recur === 'monthly-reports-' + ym);
      if (!exists) await KV.save('tasks', 'monthly-reports-' + ym, { title: 'Monthly client reports · ' + target.toLocaleDateString('en-GB', { month: 'long' }), zone: 'work', due: ym + '-05', done: false, created: today, recur: 'monthly-reports-' + ym }); }
    KV.lsSet('rolled', today);
    if (tasks.length) KV.toast(`${tasks.length} task${tasks.length > 1 ? 's' : ''} rolled to today`);
  };

  /* ---------- router / render ---------- */
  const NAV = [
    ['UNI', [['today', 'Today', 'home', 'uni'], ['week', 'Week', 'week', 'uni'], ['tasks', 'Tasks', 'tasks', 'uni'], ['readings', 'Readings', 'readings', 'read'], ['seminars', 'Seminars', 'seminars', 'read'], ['slides', 'Slides', 'slides', 'uni'], ['courses', 'Courses', 'courses', 'uni'], ['books', 'Books', 'books', 'read'], ['citations', 'Citations', 'citations', 'uni'], ['quotes', 'Quotes', 'quotes', 'read'], ['focus', 'Focus', 'focus', 'focus'], ['deadlines', 'Deadlines', 'deadlines', 'uni']]],
    ['THINK', [['ideas', 'Ideas', 'ideas', 'think'], ['mindmap', 'Mind map', 'mindmap', 'think'], ['world', 'World', 'world', 'think']]],
    ['LIFE', [['news', 'News', 'news', 'life'], ['notes', 'Notes', 'notes', 'life'], ['people', 'People', 'people', 'life'], ['kitchen', 'Kitchen', 'kitchen', 'life'], ['wardrobe', 'Wardrobe', 'wardrobe', 'life'], ['debrief', 'Debrief', 'debrief', 'life']]],
    ['MONEY', [['finances', 'Finances', 'finances', 'money'], ['desk', 'Trading desk', 'desk', 'money']]],
    ['WORK', [['work', 'Shifts', 'work', 'work']]],
    ['SAZED', [['terris', 'Terris', 'terris', 'sazed']]],
    ['SYSTEM', [['settings', 'Settings', 'settings', 'uni']]]
  ];
  KV.NAV = NAV;
  KV.zoneOf = view => { for (const [, items] of NAV) for (const it of items) if (it[0] === view) return it[3]; return 'uni'; };
  KV.go = (view, param) => { KV.param = param || null; if (location.hash.slice(1) !== view) location.hash = view; else KV.route(); };
  KV.route = function () {
    const h = location.hash.slice(1) || '';
    let view = h;
    if (!view || view === 'outside' || view.startsWith('zone-') || view.startsWith('room-')) view = KV.lsGet('last', 'today') || 'today';
    if (!KV.views[view]) view = 'today';
    KV.view = view; KV.lsSet('last', view); KV._toTop = true; KV._navGroup = null;
    KV.render(true);
  };
  KV.render = function (force) {
    if (KV.locked) return; // locked: the data never reaches the screen
    const view = KV.view; if (!view) return;
    const a = document.activeElement;
    if (!force && a && /^(input|textarea)$/i.test(a.tagName) && a.value && a.closest('#main')) {
      if (!a._kvDefer) { a._kvDefer = true; a.addEventListener('blur', () => { a._kvDefer = false; setTimeout(() => KV.render(true), 250); }, { once: true }); } // wait out the click that caused the blur (a Save button)
      return;
    }
    const zone = KV.zoneOf(view);
    document.documentElement.setAttribute('data-zone', zone); KV.applyTheme(); KV.applyTall();
    // Reader: data/pref updates must not rebuild the text (that is the black/white flicker). Patch the header only.
    if (view === 'reader' && !force && KV.readerPatch && KV.readerPatch()) { if (KV.detail) KV.renderDetail(); return; }
    {
      renderNav(); const main = document.getElementById('main');
      const toTop = KV._toTop || KV._painted !== view; KV._toTop = false; KV._painted = view;
      const keepY = toTop ? 0 : window.scrollY; const openD = toTop ? null : [...main.querySelectorAll('details')].map(x => x.open); const keepIn = toTop ? null : snapInputs(main);
      try { main.innerHTML = (KV.views[view] || KV.views.today)(); } catch (e) { console.error(e); main.innerHTML = `<div class="empty">This section hit an error: ${KV.esc(e.message)}</div>`; }
      KV.hooks.afterRender.forEach(f => { try { f(view); } catch (e) { console.warn(e); } });
      decorate(main, view);
      if (openD) { const ds = main.querySelectorAll('details'); if (ds.length === openD.length) ds.forEach((x, i) => { x.open = openD[i]; }); }
      if (keepIn) restoreInputs(main, keepIn);
      window.scrollTo(0, keepY);
    }
    if (KV.detail) KV.renderDetail();
    document.getElementById('brand').innerHTML = KV.esc(KV.names.system).toUpperCase() + '<b>.</b>';
    const th = KV.lsGet('theme', 'auto') || 'auto'; const tbtn = (v, l, t) => `<button class="tbtn ${th === v ? 'on' : ''}" data-act="setTheme" data-v="${v}" title="${t}">${l}</button>`;
    const tp = KV.tallPref(); const lbtn = (v, l, t) => `<button class="tbtn ${tp === v ? 'on' : ''}" data-act="setTall" data-v="${v}" title="${t}">${l}</button>`;
    document.getElementById('sidefoot').innerHTML = `<div class="tswitch" role="group" aria-label="Theme">${tbtn('light', '☀<span> light</span>', 'light theme')}${tbtn('dark', '☾<span> dark</span>', 'dark theme')}${tbtn('auto', '◐<span> auto</span>', 'follow the system theme')}</div><div class="tswitch lswitch" role="group" aria-label="Layout">${lbtn('on', 'tall', 'tall-screen layout (portrait monitor)')}${lbtn('off', 'wide', 'wide layout')}${lbtn('auto', 'auto', 'follow the window shape')}</div><span class="kbd">⌘K jump · N new · T today · Esc home<br></span><span class="footlinks"><a href="#" data-act="fullscreen" title="full screen">⛶<span> full screen</span></a>${KV.hasPass() ? ' <a href="#" data-act="lockNow" title="lock Venture now">⏻<span> lock</span></a>' : ''}</span>`; document.getElementById('brandmeta').innerHTML = `<span class="bmtag">PERSONAL INTERFACE · </span>${KV.fmtDate(new Date(), { day: '2-digit', month: '2-digit', year: '2-digit' })}${KV.semWeek() ? ' · W' + pad(KV.semWeek()) : ''}`;
  };
  // Unsaved typing survives a re-render (a sync, the 30 s tick): fields that differ from what the view drew are put back,
  // but only into the same form showing the same record (its hidden id fields match), so opening another note starts clean.
  function inKeys(root) {
    const seen = {}; return [...root.querySelectorAll('input,textarea,select')].filter(el => !['hidden', 'file', 'submit', 'button', 'reset'].includes(el.type)).map(el => {
      const f = el.form; const fk = f ? (f.dataset.form || f.id || 'form') + ':' + [...f.querySelectorAll('input[type=hidden]')].map(h => h.name + '=' + h.value).join('&') : '';
      const base = (el.id ? '#' + el.id : fk + '|' + (el.name || el.tagName)); const n = seen[base] = (seen[base] || 0) + 1; return [base + '|' + n, el];
    });
  }
  const dirtyIn = el => el.type === 'checkbox' || el.type === 'radio' ? el.checked !== el.defaultChecked : el.tagName === 'SELECT' ? [...el.options].some(o => o.selected !== o.defaultSelected) : el.value !== el.defaultValue;
  function snapInputs(root) {
    const out = {}; const act = document.activeElement;
    inKeys(root).forEach(([k, el]) => { if (dirtyIn(el) || el === act) out[k] = { v: el.value, c: el.checked, focus: el === act, s: el === act && typeof el.selectionStart === 'number' ? [el.selectionStart, el.selectionEnd] : null, dirty: dirtyIn(el) }; });
    return out;
  }
  function restoreInputs(root, saved) {
    if (!Object.keys(saved).length) return;
    inKeys(root).forEach(([k, el]) => { const x = saved[k]; if (!x) return; if (x.dirty) { if (el.type === 'checkbox' || el.type === 'radio') el.checked = x.c; else el.value = x.v; } if (x.focus) { try { el.focus({ preventScroll: true }); if (x.s && el.setSelectionRange) el.setSelectionRange(x.s[0], x.s[1]); } catch (e) { /* not focusable */ } } });
  }
  const groupOf = view => { for (const [g, items] of NAV) if (items.some(it => it[0] === view)) return g; return 'UNI'; };
  function renderNav() {
    const nav = document.getElementById('nav'); let i = 0; const tall = KV.isTall;
    const closed = KV.lsGet('navClosed', { MONEY: 1, WORK: 1, SYSTEM: 1 }) || {};
    const cur = tall ? (KV._navGroup && NAV.some(([g]) => g === KV._navGroup) ? KV._navGroup : groupOf(KV.view)) : null;
    nav.innerHTML = NAV.map(([g, items]) => { const off = tall ? g !== cur : !!closed[g]; const active = items.some(it => it[0] === KV.view); const links = items.map(([v, label]) => { i++; return `<a href="#${v}" class="${KV.view === v ? 'on' : ''}">${label}<span class="k">${pad(i)}</span></a>`; }).join('');
      return `<button class="grp ${off ? 'off' : ''} ${tall && g === cur ? 'cur' : ''} ${active ? 'has' : ''}" data-act="navGroup" data-g="${KV.esc(g)}" aria-expanded="${!off}"><span class="caret">${off ? '▸' : '▾'}</span>${g}${off && active ? '<span class="dot"></span>' : ''}<span class="cnt">${off ? items.length : ''}</span></button><div class="grplinks ${off ? 'off' : ''}">${links}</div>`; }).join('');
  }
  KV.renderNav = renderNav;

  /* ---------- actions & forms (event delegation) ---------- */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const fn = KV.actions[el.dataset.act]; if (!fn) return;
    e.preventDefault(); fn(el, e);
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-form]'); if (!f) return;
    e.preventDefault(); const fn = KV.forms[f.dataset.form]; if (!fn) return;
    // 'required' lets a field of spaces through; treat it as empty so no blank records get saved
    const blank = [...f.querySelectorAll('[required]')].find(el => !['file', 'checkbox', 'radio', 'hidden'].includes(el.type) && !String(el.value || '').trim());
    if (blank) { const lab = blank.closest('label'); const name = lab && lab.querySelector('span') ? lab.querySelector('span').textContent.split('·')[0].trim() : (blank.placeholder || blank.name); KV.toast(`Fill in ${name || 'the empty field'} first`); blank.value = ''; blank.focus(); return; }
    const st = f.querySelector('input[name="start"]'), en = f.querySelector('input[name="end"]');
    if (st && en && st.value && en.value && KV.mins(en.value) <= KV.mins(st.value)) { KV.toast('End time has to be after the start'); en.focus(); return; }
    const pw = new Set([...f.querySelectorAll('input[type="password"]')].map(el => el.name));
    const data = Object.fromEntries([...new FormData(f).entries()].filter(([, v]) => !(v instanceof File)).map(([k, v]) => [k, typeof v === 'string' && !pw.has(k) ? v.trim() : v])); fn(data, f);
    if (KV.openAdds) delete KV.openAdds[f.dataset.form];
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    f.reset(); KV.render(KV.view !== 'reader');
  });
  document.addEventListener('change', e => {
    const el = e.target.closest('[data-change]'); if (!el) return;
    const fn = KV.actions[el.dataset.change]; if (fn) fn(el, e);
  });
  KV.doorUp = () => { if (KV.locked) return true; const d = document.getElementById('door'); return !!(d && !d.hidden && !d.classList.contains('open')); };
  document.addEventListener('keydown', e => {
    if (KV.doorUp()) return;
    const tag = (e.target.tagName || '').toLowerCase(); const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); KV.palette(); return; }
    if (typing) { if (e.key === 'Escape') e.target.blur(); return; }
    if (e.key === 'Escape') { if (!document.getElementById('pal').hidden) { closePalette(); return; } if (KV.detail) { KV.closeDetail(); return; } if (KV.onEscape && KV.onEscape()) return; if (KV.view !== 'today') KV.go('today'); return; }
    if (e.key === 't') KV.go('today');
    if (e.key === 'n') { KV.go('tasks'); setTimeout(() => { const c = document.getElementById('capture'); if (c) c.focus(); }, 50); }
    if (e.key === '/') { e.preventDefault(); KV.palette(); }
  });
  window.addEventListener('hashchange', KV.route);

  /* ---------- command palette ---------- */
  let palSel = 0;
  function palItems(q) {
    const items = [];
    NAV.forEach(([g, list]) => list.forEach(([v, label]) => items.push({ k: g, t: label, run: () => KV.go(v) })));
    items.push({ k: 'THEME', t: 'Toggle light / dark', run: KV.toggleTheme });
    items.push({ k: 'LAYOUT', t: KV.isTall ? 'Switch to wide layout' : 'Switch to tall-screen layout', run: KV.toggleTall }); items.push({ k: 'LAYOUT', t: 'Layout: follow the window shape (auto)', run: () => KV.actions.setTall({ dataset: { v: 'auto' } }) });
    if (KV.hasPass()) items.push({ k: 'SYSTEM', t: 'Lock Venture', run: () => KV.lock() });
    items.push({ k: 'TASK', t: 'New task…', run: () => { KV.go('tasks'); setTimeout(() => { const c = document.getElementById('capture'); if (c) c.focus(); }, 50); } });
    if (q && q.length > 2) items.push({ k: 'TASK', t: `Add task: "${q}"`, run: () => { const p = KV.parseCapture(q); KV.save('tasks', null, Object.assign(p, { done: false, created: KV.today() })); KV.toast('Task added'); } });
    KV.list('readings').forEach(r => items.push({ k: 'READING', t: r.title, s: [r.note, (r.qs || []).map(q => q.q + ' ' + (q.a || '')).join(' ')].join(' '), run: () => KV.go('readings') }));
    KV.list('ideas').filter(i => i.title).forEach(i => items.push({ k: 'IDEA', t: i.title + (i.thinker ? ' · ' + i.thinker : ''), s: [i.oneLiner, i.summary, (i.tags || []).join(' ')].join(' '), run: () => KV.openDetail('idea', i.id) }));
    KV.list('courses').forEach(c => items.push({ k: 'COURSE', t: c.name, run: () => KV.go('courses') }));
    KV.list('tasks').filter(t => !t.done).forEach(t => items.push({ k: 'OPEN TASK', t: t.title, s: t.description, run: () => KV.openDetail('task', t.id) }));
    KV.list('deadlines').filter(d => d.date >= KV.today()).forEach(d => items.push({ k: 'DEADLINE', t: d.title, s: d.description, run: () => { KV.go('deadlines'); setTimeout(() => KV.openDetail('deadline', d.id), 60); } }));
    KV.list('notes').forEach(n => items.push({ k: 'NOTE', t: n.title, s: n.body, run: () => KV.go('notes', { note: n.id }) }));
    KV.list('citations').forEach(c => items.push({ k: 'SOURCE', t: [c.authors, c.year, c.title].filter(Boolean).join(' · '), run: () => KV.go('citations') }));
    KV.list('recipes').forEach(r => items.push({ k: 'RECIPE', t: r.name, s: (Array.isArray(r.ingredients) ? r.ingredients.map(i => i.name).join(' ') : ''), run: () => KV.go('kitchen', { recipe: r.id }) }));
    KV.list('wants').forEach(w => items.push({ k: 'WISHLIST', t: w.title || w.name || w.url || 'item', run: () => KV.go('wardrobe', { want: w.id }) }));
    KV.list('books').forEach(b => items.push({ k: 'BOOK', t: b.title, run: () => KV.go('books') }));
    KV.list('slides').forEach(x => items.push({ k: 'SLIDES', t: x.title, run: () => KV.go('slides', { deck: x.id }) }));
    KV.list('subs').forEach(s => items.push({ k: 'SUB', t: s.name, run: () => KV.go('finances') }));
    KV.list('watchlist').forEach(w => items.push({ k: 'TICKER', t: w.ticker, run: () => KV.go('desk') }));
    if (!q) return items.slice(0, 24);
    const ql = q.toLowerCase(); const hit = i => (i.t + ' ' + i.k).toLowerCase().includes(ql); const deep = i => !!i.s && String(i.s).toLowerCase().includes(ql);
    return items.filter(hit).concat(items.filter(i => !hit(i) && deep(i)).map(i => Object.assign({}, i, { k: i.k + ' · TEXT' }))).slice(0, 30);
  }
  KV.palette = function () {
    const pal = document.getElementById('pal'); pal.hidden = false; palSel = 0;
    pal.innerHTML = `<div class="box"><input id="palq" aria-label="Jump, search or add a task" placeholder="jump, search, or type a task…" autocomplete="off"><div class="list" id="pallist"></div></div>`;
    const q = document.getElementById('palq'); q.focus();
    const draw = () => { const items = palItems(q.value); document.getElementById('pallist').innerHTML = items.map((it, i) => `<div class="it ${i === palSel ? 'sel' : ''}" data-i="${i}">${KV.esc(it.t)}<span class="k">${it.k}</span></div>`).join(''); pal._items = items; };
    q.addEventListener('input', () => { palSel = 0; draw(); });
    q.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { palSel = Math.min(palSel + 1, pal._items.length - 1); draw(); e.preventDefault(); } if (e.key === 'ArrowUp') { palSel = Math.max(palSel - 1, 0); draw(); e.preventDefault(); } if (e.key === 'Enter') { const it = pal._items[palSel]; if (it) { closePalette(); it.run(); } } if (e.key === 'Escape') closePalette(); });
    pal.onclick = e => { const it = e.target.closest('.it'); if (it) { const item = pal._items[Number(it.dataset.i)]; closePalette(); item.run(); } else if (e.target === pal) closePalette(); };
    draw();
  };
  function closePalette() { const pal = document.getElementById('pal'); pal.hidden = true; pal.innerHTML = ''; }

  /* ---------- circuit traces: octilinear decorative lines ---------- */
  // Deterministic per seed so the same view always draws the same traces.
  function rng(seed) { let s = 0; for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  KV.trace = function (w, h, seed, n) {
    const r = rng(seed); const paths = []; const nodes = []; const lanes = n || 4; const gap = h / (lanes + 1);
    for (let i = 0; i < lanes; i++) {
      let x = w, y = Math.round(gap * (i + 1)); const dir = r() < .5 ? -1 : 1; let d = `M${x} ${y}`;
      const segs = 2 + Math.floor(r() * 2);
      for (let k = 0; k < segs; k++) {
        const run = Math.round(w * (0.12 + r() * 0.25)); x -= run; d += ` H${x}`;
        let jog = Math.round(gap * (0.4 + r() * 0.6)) * (k % 2 ? -dir : dir); if (x - Math.abs(jog) < 8) break;
        const lo = gap * (i + 0.3), hi = gap * (i + 1.7); if (y + jog < lo || y + jog > hi) jog = -jog; if (y + jog < lo || y + jog > hi) continue;
        x -= Math.abs(jog); y += jog; d += ` L${x} ${y}`;
      }
      const tail = Math.round(w * (0.05 + r() * 0.1)); x = Math.max(4, x - tail); d += ` H${x}`;
      paths.push(`<path d="${d}"/>`); nodes.push(r() < .6 ? `<circle cx="${x}" cy="${y}" r="2.2"/>` : `<rect x="${x - 2}" y="${y - 2}" width="4" height="4"/>`);
    }
    return `<svg class="trace" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">${paths.join('')}${nodes.join('')}</svg>`;
  };
  // Wide field for the empty space under a view. PCB rules: every line starts at an edge, runs horizontal,
  // jogs at exactly 45°, stays inside its own band (no crossings), and ends in a pad. Stubs branch only from corners.
  KV.traceField = function (w, h, seed) {
    const r = rng('field:' + seed); const U = 8; const snap = v => Math.round(v / U) * U; const out = [];
    const lanes = 4; const band = h / lanes;
    for (let i = 0; i < lanes; i++) {
      const fromRight = i % 2 === 0; const sgn = fromRight ? -1 : 1;
      const y0 = snap(band * i + band / 2); const yMin = snap(band * i + U), yMax = snap(band * (i + 1) - U);
      let x = fromRight ? w : 0, y = y0; let d = `M${x} ${y}`;
      const maxLen = w * (0.28 + r() * 0.2); const xEnd = fromRight ? w - maxLen : maxLen;
      const segs = 2 + Math.floor(r() * 3);
      for (let k = 0; k < segs; k++) {
        const remaining = Math.abs(xEnd - x); if (remaining < U * 4) break;
        const run = snap(remaining * (k === segs - 1 ? 1 : 0.3 + r() * 0.4)); x += sgn * run; d += ` H${x}`;
        if (k === segs - 1) break;
        // corner: maybe a 45° stub with a pad, then the jog
        if (r() < .45) { const sdir = r() < .5 ? -1 : 1; const len = U * (1 + Math.floor(r() * 2)); const sy = y + sdir * len; const lead = U * 2; if (sy >= yMin && sy <= yMax) out.push(`<path d="M${x} ${y} L${x + sgn * len} ${sy} H${x + sgn * (len + lead)}"/><circle cx="${x + sgn * (len + lead)}" cy="${sy}" r="2"/>`); }
        const room = y - yMin > yMax - y ? -1 : 1; const jog = U * (1 + Math.floor(r() * 2)) * room; const ny = y + jog; if (ny < yMin || ny > yMax) continue;
        x += sgn * Math.abs(jog); y = ny; d += ` L${x} ${y}`;
        if (r() < .3) out.push(`<circle cx="${x}" cy="${y}" r="1.6"/>`); // via
      }
      out.push(`<path d="${d}"/>`); out.push(r() < .6 ? `<circle cx="${x}" cy="${y}" r="2.6"/>` : `<rect x="${x - 2.5}" y="${y - 2.5}" width="5" height="5"/>`);
    }
    return `<svg class="trace" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${out.join('')}</svg>`;
  };
  KV.corner = () => `<svg class="trace corner" viewBox="0 0 38 38" aria-hidden="true"><path d="M38 0 H14 L0 14 M38 12 H24"/><circle cx="24" cy="12" r="2"/></svg>`;
  function decorate(main, view) {
    if (view !== 'reader' && !main.querySelector('.tracefoot')) main.insertAdjacentHTML('beforeend', `<div class="tracefoot" aria-hidden="true">${KV.trace(1000, 120, 'foot:' + view, 4)}</div>`);
    const side = document.getElementById('side'); const foot = document.getElementById('sidefoot');
    if (side && !side.querySelector('.trace') && foot) foot.insertAdjacentHTML('beforebegin', KV.trace(212, 54, 'side', 3));
    main.querySelectorAll('.card.ask, .card.reactor').forEach(c => { if (!c.querySelector('.trace.corner')) { c.style.position = c.style.position || 'relative'; c.insertAdjacentHTML('afterbegin', KV.corner()); } });
  }

  /* ---------- detail sheet (tasks, deadlines, anything clickable) ---------- */
  KV.detail = null; KV.details = {};
  KV.openDetail = (kind, id) => { KV.detail = { kind, id }; KV.renderDetail(); };
  KV.closeDetail = () => { KV.detail = null; const d = document.getElementById('detail'); d.hidden = true; d.innerHTML = ''; d._key = null; };
  KV.renderDetail = () => {
    const d = document.getElementById('detail'); if (!KV.detail || KV.locked) return;
    const a = document.activeElement; if (a && a.closest && a.closest('#detail') && /^(input|textarea)$/i.test(a.tagName) && a.value) return;
    const fn = KV.details[KV.detail.kind]; let html = fn ? fn(KV.detail.id) : null;
    if (!html) { KV.closeDetail(); return; }
    const key = KV.detail.kind + ':' + KV.detail.id; const keepY = d._key === key && d.firstElementChild ? d.firstElementChild.scrollTop : 0; d._key = key; d.innerHTML = `<div class="sheet k-${KV.esc(KV.detail.kind)}" role="dialog">${html}</div>`; d.hidden = false; if (keepY && d.firstElementChild) d.firstElementChild.scrollTop = keepY;
  };
  KV.actions.detailClose = () => KV.closeDetail();
  document.addEventListener('click', e => { if (e.target.id === 'detail') KV.closeDetail(); });
  KV.detailHead = (label, tag) => `<div class="strip"><span>${label}</span><b>${tag || ''} <a href="#" data-act="detailClose" style="color:inherit;margin-left:10px" aria-label="close">✕</a></b></div>`;
  KV.applyTheme = () => { const th = KV.lsGet('theme', 'auto'); const r = document.documentElement; if (th === 'dark' || th === 'light') r.setAttribute('data-theme', th); else r.removeAttribute('data-theme'); };
  KV.actions.setTheme = el => { KV.lsSet('theme', el.dataset.v); KV.applyTheme(); KV.render(true); };
  /* ---------- tall-screen mode: a layout for a portrait monitor. 'auto' follows the window's shape, 'on' / 'off' force it. Never on a phone. ---------- */
  KV.isTall = false;
  KV.tallPref = () => { const v = KV.lsGet('tallMode', 'auto'); return v === 'on' || v === 'off' ? v : 'auto'; };
  KV.tallWanted = () => { if (matchMedia('(max-width:760px)').matches) return false; const p = KV.tallPref(); if (p === 'on') return true; if (p === 'off') return false; return window.innerHeight >= window.innerWidth * 1.12; };
  KV.applyTall = () => { const want = KV.tallWanted(); const changed = want !== KV.isTall; KV.isTall = want; const r = document.documentElement; if (want) r.setAttribute('data-tall', '1'); else r.removeAttribute('data-tall'); return changed; };
  KV.actions.setTall = el => { KV.lsSet('tallMode', el.dataset.v); KV.applyTall(); KV.render(true); KV.toast(el.dataset.v === 'on' ? 'Tall-screen layout on' : el.dataset.v === 'off' ? 'Wide layout on' : 'Layout follows the window shape'); };
  KV.toggleTall = () => { KV.lsSet('tallMode', KV.isTall ? 'off' : 'on'); KV.applyTall(); KV.render(true); KV.toast(KV.isTall ? 'Tall-screen layout on' : 'Wide layout on'); };
  let tallTimer = null; window.addEventListener('resize', () => { clearTimeout(tallTimer); tallTimer = setTimeout(() => { if (KV.applyTall() && !KV.locked) KV.render(true); }, 180); });
  KV.toggleTheme = () => { const r = document.documentElement; const cur = r.getAttribute('data-theme'); const dark = cur ? cur === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; KV.lsSet('theme', dark ? 'light' : 'dark'); KV.applyTheme(); KV.render(true); };

  /* ---------- Ask (sample) + Cowork hand-off (mcp) ---------- */
  KV.context = function (view) {
    const today = KV.today(); const ev = KV.eventsOn(today);
    const open = KV.list('tasks').filter(t => !t.done).sort(KV.by(t => t.due || '9'));
    const dl = KV.list('deadlines').filter(d => d.date >= today).sort(KV.by(d => d.date)).slice(0, 8);
    const rd = KV.list('readings').filter(r => r.status !== 'done').slice(0, 20);
    return [`Today ${today}. View: ${view}. Semester week ${KV.semWeek() || '?'}.`,
      `Events today: ${ev.map(e => `${e.start}-${e.end} ${e.title} (${e.zone})`).join('; ') || 'none'}.`,
      `Open tasks: ${open.slice(0, 20).map(t => `${t.title} [${t.zone}${t.due ? ' due ' + t.due : ''}]`).join('; ') || 'none'}.`,
      `Deadlines: ${dl.map(d => `${d.title} ${d.date}`).join('; ') || 'none'}.`,
      `Readings not done: ${rd.map(r => `${r.title} (${r.course})`).join('; ') || 'none'}.`].join('\n');
  };
  KV.askBox = function (view) {
    return `<section class="card ask"><div class="strip"><span>Ask ${KV.esc(KV.names.assistant)}</span><b>● ready</b></div><div class="body">
      <textarea class="in" id="askq" rows="2" aria-label="Ask ${KV.esc(KV.names.assistant)}" placeholder="What should I do first today?"></textarea>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="ask">Ask here</button><button class="btn ghost" data-act="cowork">Send to Synod →</button><button class="btn x" data-act="askclear" title="clear, or stop waiting">clear</button></div>
      <div class="out" id="askout"></div>
      <div class="meta">Here = quick answer with today's data. Synod = full session, result lands back here.</div></div></section>`;
  };
  // Sazed's answer lives in memory, not only in the DOM, so a re-render (sync, saving to Terris) can't wipe it mid-read
  KV.askState = { busy: false, q: '', a: '', box: 'askout', cls: '' };
  const askBox = () => document.getElementById(KV.askState.box) || document.getElementById('askout') || document.getElementById('askout2');
  const paintAsk = () => { const out = askBox(); if (!out) return; out.textContent = KV.askState.a || ''; out.classList.toggle('cursor', KV.askState.busy); if (KV.askState.saved && !KV.askState.busy) out.insertAdjacentHTML('beforeend', '<div class="meta" style="margin-top:8px"><a href="#terris">saved to Terris →</a></div>'); };
  KV.hooks.afterRender.push(() => { if (KV.askState.a) paintAsk(); });
  const withTimeout = (p, ms, code) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error(code), { code })), ms))]);
  let askToken = 0;
  KV.actions.askclear = () => { askToken++; KV.askState = { busy: false, q: '', a: '', box: KV.askState.box }; ['askout', 'askout2'].forEach(i => { const o = document.getElementById(i); if (o) o.textContent = ''; }); };
  KV.actions.ask = async () => {
    if (KV.askState.busy) { KV.toast(`${KV.names.assistant} is still answering`); return; }
    const q2 = document.getElementById('askq2'); const q = q2 && q2.value.trim() && q2.offsetParent !== null ? q2 : (document.getElementById('askq') || q2); if (!q || !q.value.trim()) return;
    let question = q.value.trim(); if (question.length > 4000) { question = question.slice(0, 4000); KV.toast('Question trimmed to 4,000 characters'); }
    const my = ++askToken; KV.askState = { busy: true, q: question, a: 'Thinking…', box: q.id === 'askq2' ? 'askout2' : 'askout', saved: false }; paintAsk();
    const sample = window.claude && window.claude.use ? await window.claude.use('sample').catch(() => null) : null;
    if (!sample) { KV.askState.busy = false; KV.askState.a = `${KV.names.assistant} is offline here (open Venture inside claude.ai to ask).`; paintAsk(); return; }
    const prompt = `You are ${KV.names.assistant}, the assistant inside ${KV.names.system}, the user's personal uni + life system. Answer briefly and concretely in plain prose, no bullet lists, no em dashes. Use the data below; do not invent data.\n\n${KV.context(KV.view)}\n\nQuestion: ${question}`;
    try {
      const r = await withTimeout(sample(prompt, { cache: false, onText: ({ text }) => { if (my !== askToken) return; KV.askState.a = text; paintAsk(); } }), 120000, 'timeout');
      if (my !== askToken) return;
      KV.askState.a = r.text; KV.askState.busy = false; KV.askState.saved = true;
      KV.save('terris', null, { kind: 'ask', q: question, a: String(r.text || '').slice(0, 20000), at: new Date().toISOString(), view: KV.view });
    } catch (e) { if (my !== askToken) return; KV.askState.busy = false; KV.askState.a = e.code === 'not_granted' ? 'Asking was not allowed for this page.' : e.code === 'timeout' ? `${KV.names.assistant} took longer than 2 minutes. Try again, or send it to Synod for a full session.` : e.code === 'rate_limited' ? `${KV.names.assistant} is rate-limited right now. Try again in a minute.` : `Could not answer (${e.code || 'error'}).`; }
    paintAsk();
  };
  let coworkBusy = false;
  KV.actions.cowork = async el => {
    const preset = el && el.dataset && el.dataset.q;
    if (coworkBusy && !preset) { KV.toast('Already sending…'); return; }
    const q = document.getElementById('askq') || document.getElementById('askq2');
    const text = preset || (q && q.value.trim()); if (!text) return;
    if (!preset) { coworkBusy = true; KV.askState = { busy: true, q: text, a: 'Sending to Synod…', box: q && q.id === 'askq2' ? 'askout2' : 'askout' }; paintAsk(); }
    if (preset && el) { if (el.disabled) return; el.textContent = 'Sending…'; el.disabled = true; }
    const r = await KV.request(`From ${KV.names.system} (${KV.view}): ${text}\n\nContext:\n${KV.context(KV.view)}`);
    const msg = r === 'sent' ? 'Sent to Synod. The run shows up in your Claude tasks and the result lands in Terris (usually a few minutes).'
      : r === 'dup' ? 'Already sent in the last 30 minutes and still running. Its result will land in Terris.'
      : /^queued \(/.test(r) ? `Queued in Terris, but Synod could not be started (${r.slice(8, -1)}). Sazed picks it up on the next chat, or try again later.`
      : 'Queued in Terris. Synod is not wired to a scheduled task yet (see Settings), so Sazed picks this up on the next chat.';
    if (!preset) { coworkBusy = false; KV.askState = { busy: false, q: text, a: msg, box: KV.askState.box }; if (q && r !== 'dup') q.value = ''; paintAsk(); }
    if (preset && el) { el.textContent = r === 'sent' ? 'Sent ✓' : r === 'dup' ? 'Already sent ✓' : 'Queued for Sazed ✓'; el.title = msg; }
  };

  /* ---------- Terris: everything Sazed has answered or been asked to do ---------- */
  KV.terrisFilter = 'all';
  KV.actions.terrisFilter = el => { KV.terrisFilter = el.dataset.v; KV.render(true); };
  KV.actions.terrisDel = el => { const [col, id] = el.dataset.id.split('/'); KV.del(col, id); };
  KV.actions.terrisReask = el => { const t = KV.S.col.terris[el.dataset.id]; if (!t) return; const q = document.getElementById('askq'); if (q) { q.value = t.q; q.focus(); window.scrollTo(0, 0); } };
  KV.actions.copyText = async el => { try { await navigator.clipboard.writeText(el.dataset.text || ''); KV.toast('Copied'); } catch (e) { KV.toast('Copy blocked by the browser'); } };
  KV.views.terris = function () {
    const asks = KV.list('terris').map(t => Object.assign({ col: 'terris' }, t));
    const reqs = KV.list('requests').map(r => ({ col: 'requests', id: r.id, kind: 'synod', q: (r.text || '').split('\n\nContext:')[0].replace(/^From [^:]+: /, ''), a: r.result || '', at: r.at, view: r.view, done: r.done, doneAt: r.doneAt }));
    let all = asks.concat(reqs).sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
    const f = KV.terrisFilter; if (f === 'ask') all = all.filter(x => x.kind === 'ask'); if (f === 'synod') all = all.filter(x => x.kind === 'synod'); if (f === 'open') all = all.filter(x => x.kind === 'synod' && !x.done);
    const open = reqs.filter(r => !r.done).length;
    const rich = t => KV.esc(t || '').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
    const when = iso => iso ? KV.fmtDate(iso.slice(0, 10), { weekday: 'short', day: '2-digit', month: 'short' }) + ' ' + iso.slice(11, 16) : '';
    const btn = (v, l) => `<button class="btn sm ${f === v ? '' : 'ghost'}" data-act="terrisFilter" data-v="${v}">${l}</button>`;
    return `<div class="hdr"><div><div class="label">TERRIS · ${KV.esc(KV.names.assistant).toUpperCase()}'S ANSWERS</div><div class="num big">TER<b>RIS</b></div></div><div class="meta">${asks.length} answers · ${reqs.length} Synod runs · ${open} waiting</div></div>
    <div class="stack">
      ${KV.askBox('terris')}
      <div style="display:flex;gap:6px;flex-wrap:wrap">${btn('all', 'all')}${btn('ask', 'asked here')}${btn('synod', 'Synod')}${btn('open', 'waiting')}</div>
      ${all.map(x => `<section class="card ${x.kind === 'ask' ? '' : ''}" style="${x.kind === 'synod' && !x.done ? 'border-style:dashed' : ''}"><div class="strip" style="${x.kind === 'synod' ? 'background:#0B0B0D;color:#2FD27A;border-bottom:1px solid #2FD27A' : ''}"><span>${x.kind === 'ask' ? 'Asked here' : 'Synod'} · ${KV.esc(x.view || '')}</span><b style="${x.kind === 'synod' ? 'color:#2FD27A' : ''}">${when(x.at)}${x.kind === 'synod' ? (x.done ? ' · done' + (x.doneAt ? ' ' + when(x.doneAt) : '') : ' · waiting') : ''}</b></div><div class="body" style="gap:10px">
        <div style="font-weight:600;font-size:15px;line-height:1.3;overflow-wrap:anywhere">${KV.esc(x.q)}</div>
        ${x.a ? `<div style="white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55;border-left:3px solid #2FD27A;padding:4px 0 4px 12px">${rich(x.a)}</div>` : `<div class="meta">${x.kind === 'synod' ? (x.done ? 'Done. The result went straight into the data (weather, news, readings…), nothing to show as text.' : 'Waiting for a Synod run or the next chat with Sazed.') : ''}</div>`}
        <div style="display:flex;gap:8px;flex-wrap:wrap">${x.kind === 'ask' ? `<button class="btn ghost sm" data-act="terrisReask" data-id="${x.id}">ask again</button>` : ''}${x.a ? `<button class="btn ghost sm" data-act="copyText" data-text="${KV.esc(x.a)}">copy</button>` : ''}<button class="btn x" data-act="terrisDel" data-id="${x.col}/${x.id}">×</button></div>
      </div></section>`).join('') || '<div class="empty">Nothing yet. Ask Sazed anything, the answer lands here.</div>'}
    </div>`;
  };

  KV.actions.navGroup = el => { if (KV.isTall) { KV._navGroup = el.dataset.g; renderNav(); return; } const c = Object.assign({}, KV.lsGet('navClosed', {}) || {}); const g = el.dataset.g; if (c[g]) delete c[g]; else c[g] = 1; KV.lsSet('navClosed', c); renderNav(); };
  KV.cleanUnit = u => String(u || '').replace(/_-?\d+$/, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  KV.collapsed = (key, def) => { const c = KV.lsGet('collapsed', {}) || {}; return Object.prototype.hasOwnProperty.call(c, key) ? !!c[key] : !!def; };
  KV.actions.collapse = el => { const c = Object.assign({}, KV.lsGet('collapsed', {}) || {}); const k = el.dataset.key; const def = el.dataset.def === '1'; const cur = KV.collapsed(k, def); if (!cur === def) delete c[k]; else c[k] = cur ? 0 : 1; KV.lsSet('collapsed', c); KV.render(true); };
  KV.fold = (key, head, body, def) => { const off = KV.collapsed(key, def); return `<div class="fold ${off ? 'off' : 'on'}"><button class="foldhd" data-act="collapse" data-key="${KV.esc(key)}" data-def="${def ? 1 : 0}"><span class="caret">${off ? '▸' : '▾'}</span>${head}</button>${off ? '' : `<div class="foldbd">${body}</div>`}</div>`; };

  /* ---------- floating Sazed ---------- */
  KV.actions.sazedToggle = () => { const p = document.getElementById('sazedpop'); p.hidden = !p.hidden; if (!p.hidden) { const q = document.getElementById('askq2'); if (q) q.focus(); } };
  function mountSazed() {
    if (document.getElementById('sazedfab')) return;
    const fab = document.createElement('button'); fab.id = 'sazedfab'; fab.className = 'sazedfab'; fab.dataset.act = 'sazedToggle'; fab.title = 'Ask ' + KV.names.assistant; fab.innerHTML = '<span>S</span>';
    const pop = document.createElement('div'); pop.id = 'sazedpop'; pop.hidden = true; pop.className = 'sazedpop card ask';
    pop.innerHTML = `<div class="strip"><span>${KV.esc(KV.names.assistant)}</span><b><a href="#" data-act="sazedToggle" style="color:inherit">close ×</a></b></div><div class="body"><textarea class="in" id="askq2" rows="3" placeholder="ask from anywhere…"></textarea><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="ask">Ask here</button><button class="btn ghost" data-act="cowork">Send to Synod →</button><button class="btn x" data-act="askclear" title="clear, or stop waiting">clear</button></div><div class="out" id="askout2"></div></div>`;
    document.body.append(fab, pop);
  }
  KV.hooks.afterRender.push(() => { mountSazed(); });

  /* ---------- news view ---------- */
  KV.views.news = function () {
    const n = KV.doc('news/latest'); const items = n.items || []; const age = n.updatedAt ? Math.round((Date.now() - new Date(n.updatedAt)) / 3600000) : null;
    const bySrc = {}; items.forEach(i => (bySrc[i.src] = bySrc[i.src] || []).push(i));
    return `<div class="hdr"><div><div class="label">NEWS · YOUR SUBSCRIPTIONS</div><div class="num big">BRIEF<b>ING</b></div></div><div class="meta">${age != null ? `pulled ${Math.max(0, age)} h ago` : 'nothing pulled yet'} · FT · Reuters · WSJ · Axios</div><button class="btn ghost sm" data-act="refreshData">↻ refresh</button></div>
    <div class="stack"><div class="grid2">${Object.entries(bySrc).map(([src, list]) => `<section class="card"><div class="strip"><span>${KV.esc(src)}</span><b>${list.length}</b></div><div class="body" style="gap:0">${list.map(i => `<a class="row" href="${KV.esc(KV.safeUrl(i.h))}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit"><span class="t">${KV.esc(i.t)}</span><span class="meta">↗</span></a>`).join('')}</div></section>`).join('') || '<div class="empty">No headlines yet.</div>'}</div>
    <div class="meta">Headlines are read from your logged-in subscriptions by ${KV.esc(KV.names.assistant)} in chat (Chrome extension) and written here; links open the full article in your browser. An automatic morning pull needs the scheduled task approved.</div></div>`;
  };

  /* ---------- notes ---------- */
  KV.noteFilter = 'all';
  KV.views.notes = function () {
    const courses = KV.list('courses'); let ns = KV.list('notes').sort(KV.by(n => n.updated || '', -1));
    if (KV.noteFilter !== 'all') ns = ns.filter(n => (n.tag || 'general') === KV.noteFilter);
    if (KV.noteQuery) { const q = KV.noteQuery.toLowerCase(); ns = ns.filter(n => ((n.title || '') + ' ' + (n.body || '')).toLowerCase().includes(q)); }
    const editing = KV.param && KV.param.note ? KV.get('notes', KV.param.note) : null; const e = editing || {};
    const tags = Array.from(new Set(['uni', 'work', 'life', 'money'].concat(courses.map(c => c.name)).concat(KV.list('notes').map(n => n.tag).filter(Boolean))));
    return `<div class="hdr"><div><div class="label">NOTES · ${KV.list('notes').length}</div><div class="num big">NO<b>TES</b></div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm ${KV.noteFilter === 'all' ? '' : 'ghost'}" data-act="noteFilter" data-v="all">all</button>${tags.map(t => `<button class="btn sm ${KV.noteFilter === t ? '' : 'ghost'}" data-act="noteFilter" data-v="${KV.esc(t)}">${KV.esc(t)}</button>`).join('')}</div>
      <button class="btn sm" data-act="noteNew">+ new note</button></div>
    ${KV.noteQuery ? `<div class="meta" style="margin-bottom:10px">Showing notes that mention <b style="color:var(--ink)">${KV.esc(KV.noteQuery)}</b> · <a href="#" data-act="noteQueryClear">show all</a></div>` : ''}
    <div class="stack"><div class="grid2">
      <section class="card"><div class="strip"><span>${editing ? 'Editing' : 'New note'}</span><b>${editing && editing.updated ? KV.esc(editing.updated.slice(0, 10)) : 'autosaves on save'}</b></div><div class="body"><form class="form" data-form="note"><input type="hidden" name="id" value="${editing ? editing.id : ''}">
        <label class="full"><span>Title</span><input class="in" name="title" required value="${KV.esc(e.title || '')}" placeholder="Seminar 7 thoughts · Policy brief angle · Grocery ideas"></label>
        <label><span>Tag</span><input class="in" name="tag" list="notetags" value="${KV.esc(e.tag || '')}" placeholder="uni · course name · work"><datalist id="notetags">${tags.map(t => `<option value="${KV.esc(t)}">`).join('')}</datalist></label>
        <label class="full"><span>Body · link a reading, course or task with [[its name]]</span><textarea class="in" name="body" rows="14" style="font-family:var(--body);font-size:14px;line-height:1.55">${KV.esc(e.body || '')}</textarea></label>
        <div class="full" style="display:flex;gap:8px"><button class="btn">Save</button>${editing ? `<button type="button" class="btn ghost" data-act="noteDel" data-id="${editing.id}">Delete</button><button type="button" class="btn x" data-act="noteNew">new</button>` : ''}</div></form></div></section>
      <section class="card"><div class="strip"><span>All notes</span><b>${ns.length}</b></div><div class="body" style="gap:0">${ns.map(n => `<div class="row" style="align-items:flex-start;cursor:pointer" data-act="noteEdit" data-id="${n.id}"><span class="t"><b>${KV.esc(n.title)}</b><div class="meta">${KV.esc(n.tag || 'general')} · ${KV.esc((n.updated || '').slice(0, 10))}</div><div style="font-size:13px;color:var(--mute);white-space:pre-wrap;max-height:3.1em;overflow:hidden">${KV.esc((n.body || '').slice(0, 220))}</div>${KV.linkChips ? KV.linkChips(n.body) : ''}</span></div>`).join('') || '<div class="empty">No notes yet.</div>'}</div></section>
    </div></div>`;
  };
  KV.actions.noteFilter = el => { KV.noteFilter = el.dataset.v; KV.render(true); };
  KV.actions.noteQueryClear = () => { KV.noteQuery = null; KV.render(true); };
  KV.actions.notesAbout = el => { KV.noteQuery = el.dataset.q; KV.noteFilter = 'all'; KV.go('notes'); };
  KV.actions.noteNew = () => { KV.param = null; KV.openAdds = KV.openAdds || {}; KV.openAdds.note = 1; KV.render(true); };
  KV.actions.noteEdit = el => { KV.param = { note: el.dataset.id }; KV.render(true); };
  KV.actions.noteDel = el => { KV.del('notes', el.dataset.id); KV.param = null; };
  KV.forms.note = d => { const id = d.id || null; delete d.id; d.updated = new Date().toISOString(); KV.save('notes', id, d); KV.param = null; KV.toast('Note saved'); };

  /* ---------- settings view ---------- */
  KV.views.settings = function () {
    const st = KV.doc('settings/app'); const il = Object.assign({}, KV.ilDefault, st.ilHolidays || {});
    return `<div class="hdr"><div><div class="label">SYSTEM</div><div class="num big">SET<b>TINGS</b></div></div><div class="meta">${KV.db ? 'synced to your private database' : 'local to this browser'} · ${Object.values(S.col).reduce((a, c) => a + Object.keys(c).length, 0)} records · last Drive backup: ${st.lastBackup ? KV.esc(st.lastBackup) : 'none yet (runs weekly via Synod)'}</div></div>
    <div class="grid2">
      <section class="card"><div class="strip"><span>Names + semester</span></div><div class="body"><form class="form" data-form="settings">
        <label><span>System name</span><input class="in" name="systemName" value="${KV.esc(st.systemName || KV.names.system)}"></label>
        <label><span>Assistant name</span><input class="in" name="assistantName" value="${KV.esc(st.assistantName || KV.names.assistant)}"></label>
        <label><span>Semester start (Mon)</span><input class="in" type="date" name="semStart" value="${KV.esc(st.semStart || '')}"></label>
        <label><span>Semester end</span><input class="in" type="date" name="semEnd" value="${KV.esc(st.semEnd || '')}"></label>
        <label><span>Exam session opens</span><input class="in" type="date" name="examStart" value="${KV.esc(st.examStart || '')}"></label>
        <label><span>Weekly hours available</span><input class="in" type="number" name="hoursAvail" value="${KV.esc(st.hoursAvail || 53)}"></label>
        <label><span>Buffer around events (min)</span><input class="in" type="number" step="5" min="0" name="bufferMin" value="${KV.esc(st.bufferMin != null ? st.bufferMin : 15)}"></label>
        <label><span>Focus target (h / week)</span><input class="in" type="number" step="0.5" name="focusTarget" value="${KV.esc(st.focusTarget || 10)}"></label>
        <label><span>Synod task id</span><input class="in" name="coworkTriggerId" value="${KV.esc(st.coworkTriggerId || '')}" placeholder="trig_…"></label>
        <label><span>${KV.hasPass() ? 'New passcode (blank = keep)' : 'Door passcode (6+ characters)'}</span><input class="in" type="password" name="passcode" value="" placeholder="${KV.hasPass() ? 'set · type to change' : 'not set'}" autocomplete="new-password"></label>
        ${KV.hasPass() ? '<label><span>Current passcode (to change or remove)</span><input class="in" type="password" name="passcurrent" value="" autocomplete="current-password"></label>' : ''}
        <label><span>Auto-lock after idle (min)</span><input class="in" type="number" min="1" max="720" name="lockAfter" value="${KV.esc(st.lockAfter || 15)}"></label>
        <details class="full"><summary class="meta" style="cursor:pointer">How to wire Synod and the refresh buttons (one-time)</summary><div class="meta" style="margin-top:6px">Sazed cannot create scheduled tasks from this chat (blocked by the approval setting). In the Claude app, create a scheduled task with no schedule named "Synod", prompt: "You are Sazed inside Venture (artifact QeqjcHVkEBRb2Bzo8aaa6A). Read the collection 'requests' with ArtifactData, do every request with done=false (refresh weather: Met Office Vilnius page → weather/now; refresh news: Chrome extension → ft.com, reuters.com, wsj.com, axios.com top headlines → news/latest; anything else: act on it), then mark each request done=true." Paste its id (trig_…) above. Then every ↻ and "Send to Synod" fires it.</div></details>
        <div class="full" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn">Save</button><button type="button" class="btn ghost" data-act="theme">Toggle theme</button><button type="button" class="btn ghost" data-act="tallToggle">Tall / wide layout</button><button type="button" class="btn ghost" data-act="fullscreen">Full screen</button>${KV.hasPass() ? '<button type="button" class="btn ghost" data-act="lockNow">Lock now</button><button type="button" class="btn ghost" data-act="passClear">Remove passcode</button>' : ''}<button type="button" class="btn ghost" data-act="export">Export JSON</button><label class="btn ghost" style="cursor:pointer">Import JSON<input type="file" accept="application/json" data-change="import" hidden></label></div>
      </form></div></section>
      <section class="card"><div class="strip"><span>Days off</span><b>LT = uni · IL = work</b></div><div class="body" style="gap:0">
        ${KV.fold('set:il', 'Israeli days off (work)', `<div class="meta">Lithuanian public holidays are computed each year. Israeli days off below are pre-filled for 2026-27 from memory: verify them once, then add or remove lines.</div>
        <form class="form" data-form="ilholiday"><label><span>Date</span><input class="in" type="date" name="date" required></label><label><span>Name</span><input class="in" name="name" required></label><button class="btn">Add IL day</button></form>
        <div class="twrap"><table class="tbl"><thead><tr><th>Date</th><th>Israel</th><th></th></tr></thead><tbody>${Object.entries(il).filter(([d]) => !(st.ilRemoved || {})[d]).sort().map(([d, n]) => `<tr><td class="mono">${d}</td><td>${KV.esc(n)}</td><td><button class="btn x" data-act="ildel" data-id="${d}">×</button></td></tr>`).join('')}</tbody></table></div>`)}
        ${KV.fold('set:off', 'Personal days off + uni breaks', `<form class="form" data-form="dayoff"><label><span>Personal day off</span><input class="in" type="date" name="date" required></label><label><span>Label</span><input class="in" name="name" placeholder="leave, trip…"></label><button class="btn">Add</button></form>
        <div>${Object.entries(st.daysOff || {}).sort().map(([d, n]) => `<span class="tag" style="margin:2px">${d} ${KV.esc(n)} <a href="#" data-act="dayoffdel" data-id="${d}">×</a></span>`).join('') || '<span class="meta">no personal days off yet</span>'}</div>
        <form class="form" data-form="unibreak"><label><span>Uni break from</span><input class="in" type="date" name="from" required></label><label><span>to</span><input class="in" type="date" name="to" required></label><label><span>Name</span><input class="in" name="name" placeholder="Winter break"></label><button class="btn">Add</button></form>
        <div>${(st.uniBreaks || []).map((b, i) => `<span class="tag" style="margin:2px">${b.from} → ${b.to} ${KV.esc(b.name || '')} <a href="#" data-act="unibreakdel" data-id="${i}">×</a></span>`).join('')}</div>`)}
      </div></section>
    </div>`;
  };
  KV.forms.settings = async d => { KV.names.system = d.systemName || 'Venture'; KV.names.assistant = d.assistantName || 'Sazed'; const patch = { systemName: d.systemName, assistantName: d.assistantName, semStart: d.semStart, semEnd: d.semEnd, examStart: d.examStart, hoursAvail: Number(d.hoursAvail) || 53, focusTarget: Number(d.focusTarget) || 10, bufferMin: d.bufferMin === '' ? 15 : Math.max(0, Number(d.bufferMin) || 0), coworkTriggerId: (d.coworkTriggerId || '').trim(), lockAfter: Math.max(1, Math.min(720, Math.round(Number(d.lockAfter)) || 15)) };
    let msg = 'Settings saved';
    if (d.passcode) {
      const weak = KV.SEC ? KV.SEC.passProblem(d.passcode) : (d.passcode.length < 4 ? 'use at least 4 characters' : '');
      if (weak) msg = 'Settings saved · passcode NOT set: ' + weak;
      else if (KV.hasPass() && !(await KV.checkPass(d.passcurrent || '', true))) msg = 'Settings saved · passcode NOT changed: current passcode is wrong';
      else { patch.passKdf = await KV.makePass(d.passcode); patch.passHash = ''; msg = 'Passcode set · Venture now locks after ' + patch.lockAfter + ' idle min'; }
    }
    KV.patchDoc('settings/app', patch); KV.toast(msg); };
  KV.actions.passClear = async () => { const f = document.querySelector('form[data-form="settings"] input[name="passcurrent"]'); if (!(await KV.checkPass(f ? f.value : '', true))) { KV.toast('Type your current passcode first to remove it'); if (f) f.focus(); return; } KV.patchDoc('settings/app', { passHash: '', passKdf: null }); KV.toast('Passcode removed'); };
  KV.actions.lockNow = () => KV.lock();
  KV.hash = async str => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('venture:' + str)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); };
  KV.actions.fullscreen = () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => KV.toast('Full screen refused here; open Venture in its own Brave window')); } catch (e) { KV.toast('Full screen not available'); } };
  // Synod: every request is stored in 'requests' (shown in Terris); a fire starts a full cloud session, so identical open requests within 30 min are not fired twice
  const reqKey = t => String(t || '').split('\n\nContext:')[0].replace(/^From [^:]+: /, '').trim().toLowerCase();
  KV.request = async function (text) {
    const st = KV.doc('settings/app'); const at = new Date().toISOString(); const key = reqKey(text); const cutoff = Date.now() - 30 * 60000;
    const dup = KV.list('requests').find(r => !r.done && reqKey(r.text) === key && Date.parse(r.at || 0) > cutoff);
    if (dup) return 'dup';
    await KV.save('requests', null, { text, at, view: KV.view, done: false });
    if (st.coworkTriggerId) { const mcp = window.claude && window.claude.use ? await window.claude.use('mcp').catch(() => null) : null; if (!mcp) return 'queued (no access)'; try { await withTimeout(mcp.callTool('Claude Code Remote', 'fire_trigger', { trigger_id: st.coworkTriggerId, text }), 20000, 'timeout'); return 'sent'; } catch (e) { return 'queued (' + (e.code || 'error') + ')'; } }
    return 'queued';
  };
  KV.actions.refreshData = async el => { const what = el.dataset.what || 'weather and news'; const r = await KV.request('refresh ' + what); KV.toast(r === 'sent' ? `${KV.names.assistant} is refreshing ${what}` : r === 'dup' ? `Already refreshing ${what} (asked in the last 30 min)` : `Queued for ${KV.names.assistant} · runs on the next chat or Synod run`); };
  KV.forms.ilholiday = d => { const st = KV.doc('settings/app'); const removed = Object.assign({}, st.ilRemoved || {}); delete removed[d.date]; KV.patchDoc('settings/app', { ilHolidays: Object.assign({}, KV.ilDefault, st.ilHolidays || {}, { [d.date]: d.name }), ilRemoved: removed }); };
  KV.actions.ildel = el => { const st = KV.doc('settings/app'); const il = Object.assign({}, KV.ilDefault, st.ilHolidays || {}); delete il[el.dataset.id]; const removed = Object.assign({}, st.ilRemoved || {}); removed[el.dataset.id] = true; KV.patchDoc('settings/app', { ilHolidays: il, ilRemoved: removed }); };
  KV.forms.dayoff = d => { const st = KV.doc('settings/app'); KV.patchDoc('settings/app', { daysOff: Object.assign({}, st.daysOff || {}, { [d.date]: d.name || 'Day off' }) }); };
  KV.actions.dayoffdel = el => { const st = KV.doc('settings/app'); const o = Object.assign({}, st.daysOff || {}); delete o[el.dataset.id]; KV.patchDoc('settings/app', { daysOff: o }); };
  KV.forms.unibreak = d => { const st = KV.doc('settings/app'); KV.patchDoc('settings/app', { uniBreaks: (st.uniBreaks || []).concat([{ from: d.from, to: d.to, name: d.name }]) }); };
  KV.actions.unibreakdel = el => { const st = KV.doc('settings/app'); const b = (st.uniBreaks || []).slice(); b.splice(Number(el.dataset.id), 1); KV.patchDoc('settings/app', { uniBreaks: b }); };
  KV.actions.theme = KV.toggleTheme; KV.actions.tallToggle = () => KV.toggleTall();
  KV.actions.export = async () => {
    const data = JSON.stringify(KV.SEC ? KV.SEC.payload() : { exported: new Date().toISOString(), col: S.col, doc: S.doc }, null, 1); // KV.SEC.payload leaves the passcode hash out
    const dl = window.claude && window.claude.use ? await window.claude.use('downloads').catch(() => null) : null;
    if (dl) { try { await dl.save({ filename: `venture-${KV.today()}.json`, data }); KV.toast('Backup offered'); } catch (e) { KV.toast('Download declined'); } }
    else { try { await navigator.clipboard.writeText(data); KV.toast('Backup copied to clipboard'); } catch (e) { KV.toast('Could not export here'); } }
  };
  KV.actions.import = el => {
    const f = el.files[0]; if (!f) return; const r = new FileReader();
    r.onload = () => {
      let j; try { j = JSON.parse(r.result); } catch (e) { KV.toast('Import failed: not a Venture JSON file'); return; }
      const cols = Object.entries(j.col || {}).filter(([c, docs]) => COLS.includes(c) && docs && typeof docs === 'object');
      const docs = Object.entries(j.doc || {}).filter(([p, d]) => DOCS.includes(p) && d && typeof d === 'object');
      const n = cols.reduce((a, [, d]) => a + Object.keys(d).length, 0);
      if (!n && !docs.length) { KV.toast('Nothing to import in that file'); el.value = ''; return; }
      const run = async () => {
        KV.toast(`Importing ${n} records · keep this tab open`); const jobs = [];
        cols.forEach(([col, d]) => Object.entries(d).forEach(([id, rec]) => jobs.push(KV.save(col, id, rec))));
        docs.forEach(([p, d]) => { d = Object.assign({}, d); if (p === 'settings/app') { const cur = KV.doc('settings/app'); d.passKdf = cur.passKdf || null; d.passHash = cur.passHash || ''; } jobs.push(KV.setDoc(p, d)); }); // the passcode is never taken from a file
        await Promise.all(jobs); const left = Object.values(OB.q).filter(e => e.state !== 'fly').length; KV.toast(left ? `Imported ${n} records · ${left} not synced yet, retrying` : `Imported ${n} records`);
      };
      KV.undoToast(`Import ${n} records${j.exported ? ' from ' + String(j.exported).slice(0, 10) : ''}? Records with the same id are replaced.`, run, 'Import', false);
      el.value = '';
    };
    r.readAsText(f);
  };

  // IL holidays: apply removals
  const _holiday = KV.holiday;
  KV.holiday = function (ymd, zone) { const r = _holiday(ymd, zone); if (r && r.kind === 'IL' && (KV.doc('settings/app').ilRemoved || {})[ymd]) return null; return r; };

  /* ---------- lock: passcode door, idle auto-lock, owner check ---------- */
  // While locked nothing is rendered (render() returns early), the open views are wiped, and keys do nothing.
  // The passcode is stored as a salted PBKDF2 hash (KV.SEC.ITER rounds, 600k; older hashes are raised on the next unlock), so the stored value can't be reversed quickly.
  // Wrong tries are counted in localStorage, so closing the tab or opening a new one doesn't reset the wait. guard.js adds the door log, privacy curtain and link guard.
  const ss = { get: k => { try { return sessionStorage.getItem('kv:' + k); } catch (e) { return null; } }, set: (k, v) => { try { if (v == null) sessionStorage.removeItem('kv:' + k); else sessionStorage.setItem('kv:' + k, String(v)); } catch (e) { /* storage blocked */ } } };
  const lk = { get: k => { try { return localStorage.getItem('kv:' + k); } catch (e) { return ss.get(k); } }, set: (k, v) => { try { if (v == null) localStorage.removeItem('kv:' + k); else localStorage.setItem('kv:' + k, String(v)); } catch (e) { ss.set(k, v); } } };
  KV.locked = true;
  const hex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
  KV.kdf = async (pass, salt, iter) => { const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: iter }, key, 256)); };
  KV.makePass = async pass => { const salt = hex(crypto.getRandomValues(new Uint8Array(16))); const iter = (KV.SEC && KV.SEC.ITER) || 600000; return { v: 2, salt, iter, hash: await KV.kdf(pass, salt, iter) }; };
  KV.hasPass = () => { const st = KV.doc('settings/app'); return !!((st.passKdf && st.passKdf.hash) || st.passHash); };
  KV.checkPass = async function (input, noUpgrade) {
    const st = KV.doc('settings/app'); const k = st.passKdf;
    if (k && k.hash) { const ok = (await KV.kdf(String(input), String(k.salt || ''), Number(k.iter) || 310000)) === k.hash; if (ok && !noUpgrade && (Number(k.iter) || 0) < ((KV.SEC && KV.SEC.ITER) || 0)) KV.makePass(String(input)).then(n => KV.patchDoc('settings/app', { passKdf: n, passHash: '' })); return ok; } // fewer rounds than today's setting: re-hash after a good unlock
    if (st.passHash) { const ok = (await KV.hash(String(input))) === st.passHash; if (ok && !noUpgrade) KV.makePass(String(input)).then(k => KV.patchDoc('settings/app', { passKdf: k, passHash: '' })); return ok; } // old unsalted hash: upgrade on first unlock
    return true;
  };
  const idleMs = () => { const m = Number(KV.doc('settings/app').lockAfter); return (m > 0 ? Math.min(m, 720) : 15) * 60000; };
  let lastActive = Date.now(), lastMove = 0;
  const touch = () => { lastActive = Date.now(); };
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => window.addEventListener(ev, touch, { passive: true, capture: true }));
  window.addEventListener('pointermove', () => { const n = Date.now(); if (n - lastMove > 5000) { lastMove = n; touch(); } }, { passive: true });
  const idleCheck = () => { if (KV.locked) return; if (KV.hasPass() && Date.now() - lastActive > idleMs()) { KV.lock(); return; } ss.set('active', lastActive); };
  setInterval(idleCheck, 15000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') idleCheck(); else if (!KV.locked) ss.set('active', lastActive); }); // time away counts as idle
  const $ = id => document.getElementById(id);
  let fails = Number(lk.get('fails')) || 0, waitUntil = Number(lk.get('waitUntil')) || 0, armed = false, knocking = false;
  function wipe() { KV.closeDetail(); closePalette(); const pop = $('sazedpop'); if (pop) pop.hidden = true; KV.askState = { busy: false, q: '', a: '', box: 'askout' }; $('main').innerHTML = ''; $('nav').innerHTML = ''; }
  function doorOpen() {
    KV.openedNoPass = !KV.hasPass(); KV.locked = false; armed = false; document.body.classList.remove('kvlocked'); touch(); ss.set('active', lastActive); ss.set('door', '1');
    const d = $('door'); d.classList.add('open'); setTimeout(() => { d.hidden = true; d.classList.remove('open', 'locked'); $('doorform').hidden = true; }, 650);
    KV.render(true);
  }
  function doorAsk(msg) { armed = true; document.body.classList.add('kvlocked'); /* everything behind the door leaves the tab order (index.html: body.kvlocked) */ const d = $('door'); d.hidden = false; d.classList.remove('open'); d.classList.add('locked'); $('doorform').hidden = false; $('doorhint').textContent = msg || 'locked · enter passcode'; setTimeout(() => { const i = $('doorpass'); if (i) i.focus(); }, 30); }
  function doorPrivate() { document.body.classList.add('kvlocked'); const d = $('door'); d.hidden = false; d.classList.remove('open'); d.classList.add('locked', 'private'); $('doorform').hidden = true; $('doorhint').textContent = 'private space · not yours to open'; }
  async function knock() {
    if (armed || knocking || KV.notOwner || !KV.locked) return; knocking = true;
    if (!KV.hasPass() && !KV.loaded['settings/app'] && !KV.dbGone) { $('doorhint').textContent = 'syncing…'; await KV.whenLoaded('settings/app', 20000); } // fresh device: wait for the synced passcode before opening
    knocking = false; if (KV.notOwner) return doorPrivate();
    if (KV.hasPass()) doorAsk(); else doorOpen();
  }
  KV.lock = () => { if (!KV.hasPass()) { KV.toast('Set a passcode in Settings first'); return; } KV.locked = true; ss.set('active', null); wipe(); doorAsk('locked'); };
  KV.initDoor = function () {
    const d = $('door'), form = $('doorform'), inp = $('doorpass');
    d.addEventListener('click', knock); form.addEventListener('click', e => e.stopPropagation());
    form.addEventListener('submit', async e => {
      e.preventDefault(); e.stopPropagation(); const now = Date.now(); fails = Math.max(fails, Number(lk.get('fails')) || 0); waitUntil = Math.max(waitUntil, Number(lk.get('waitUntil')) || 0); // another tab may have counted tries
      if (now < waitUntil) { $('doorhint').textContent = `too many tries · wait ${Math.ceil((waitUntil - now) / 1000)} s`; return; }
      const btn = $('doorbtn'); if (btn) btn.disabled = true; $('doorhint').textContent = 'checking…';
      const ok = await KV.checkPass(inp.value); inp.value = ''; if (btn) btn.disabled = false;
      if (ok) { fails = 0; lk.set('fails', null); lk.set('waitUntil', null); doorOpen(); return; }
      fails++; lk.set('fails', fails);
      if (fails >= 3) { const sec = Math.min(300, 5 * 2 ** (fails - 3)); waitUntil = Date.now() + sec * 1000; lk.set('waitUntil', waitUntil); $('doorhint').textContent = `wrong passcode · wait ${sec} s`; } else $('doorhint').textContent = 'wrong passcode';
      inp.focus();
    });
    document.addEventListener('keydown', e => { if (KV.locked && !armed && !KV.notOwner && (e.key === 'Enter' || e.key === ' ') && !d.hidden) { e.preventDefault(); knock(); } });
    // reload within the idle window of an unlocked session: carry on; otherwise the door
    const act = Number(ss.get('active')); const recent = act && Date.now() - act < idleMs();
    if (recent && ss.get('door') === '1') { d.hidden = true; KV.locked = false; return; }
    if (KV.hasPass()) doorAsk(); else { d.hidden = false; $('doorhint').textContent = 'click the door'; KV.whenLoaded('settings/app', 6000).then(() => { if (KV.locked && !armed && !knocking && !KV.notOwner && KV.hasPass()) doorAsk(); }); } // a passcode that arrives with the sync takes over the door
  };
  // Owner check: Venture is yours only. The database rules already hide the data from anyone else; this shows them a closed door instead of an empty app.
  async function ownerCheck() {
    const u = window.claude && window.claude.use ? await window.claude.use('user').catch(() => null) : null; if (!u) return;
    const own = await Promise.resolve(u.isOwner()).catch(() => true); if (own) return;
    await KV.whenLoaded('settings/app', 6000); await KV.whenLoaded('col:readings', 2000);
    if (KV.doc('settings/app').systemName || KV.list('readings').length) return; // the data reached this viewer, so the platform counts them as you (degraded session): don't lock you out
    KV.notOwner = true; KV.locked = true; wipe(); doorPrivate();
  }

  /* ---------- boot ---------- */
  KV.boot = async function () {
    loadLocal(); KV.applyTheme(); KV.applyTall(); KV.initDoor();
    const st = KV.doc('settings/app'); if (st.systemName) KV.names.system = st.systemName; if (st.assistantName) KV.names.assistant = st.assistantName;
    KV.route();
    await connectDb(); ownerCheck();
    ['taskFilter', 'readFilter'].forEach(k => { const v = KV.lsGet(k, null); if (v && KV[k]) Object.assign(KV[k], v); }); ['weekMode', 'deskBook', 'bookFilter', 'wardrobeFilter', 'kitchenTab'].forEach(k => { const v = KV.lsGet(k, null); if (v != null) KV[k] = v; }); KV.schedule();
    const st2 = KV.doc('settings/app'); if (st2.systemName) KV.names.system = st2.systemName; if (st2.assistantName) KV.names.assistant = st2.assistantName;
    if (!KV.db) KV.schedule();
    setTimeout(() => KV.rollover(), 1500);
    let day = KV.today();
    setInterval(() => { if (KV.today() !== day) { day = KV.today(); KV.rollover(); KV.schedule(); } const a = document.activeElement; const typing = a && /^(input|textarea|select)$/i.test(a.tagName); if (!typing && (KV.view === 'today' || KV.view === 'focus')) KV.schedule(); }, 30000); // past midnight: roll over without a reload
  };
  return KV;
})();
