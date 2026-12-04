/* Venture Art - her edition, layered on top of Venture without changing its sections.
   Adds: trimmed navigation, grey palette (see css/art.css), EN/LT switch, plain-language deadlines,
   weekly backup reminder, content packs, live feeds from the site (news, world, art news),
   an art-news layer on the World map, My maps (map.html) and Readings (reader.html). */
(function (KV) {
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } } };
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lj = (k, d) => { try { const j = JSON.parse(ls.get(k, '') || 'null'); return j && typeof j === 'object' ? j : d; } catch (e) { return d; } };

  /* ---------------- language ---------------- */
  KV.lang = ls.get('va-lang', 'en') === 'lt' ? 'lt' : 'en';
  /* Only headers, menu names and instructions are translated here. Content (ideas, recipes, news) is translated
     by a Lithuanian pack: { vaPack: 1, i18n: { lt: { "ideas/<id>": { title: "...", summary: "..." } } } }. */
  const LT = {
    'Today': 'Šiandien', 'Week': 'Savaitė', 'Tasks': 'Užduotys', 'Readings': 'Skaitiniai', 'Courses': 'Kursai', 'Quotes': 'Citatos', 'Focus': 'Fokusas', 'Deadlines': 'Terminai',
    'Ideas': 'Idėjos', 'My maps': 'Mano žemėlapiai', 'Ideas map': 'Idėjų žemėlapis', 'World': 'Pasaulis', 'News': 'Naujienos', 'Notes': 'Užrašai', 'Kitchen': 'Virtuvė', 'Wardrobe': 'Norų sąrašas',
    'Finances': 'Finansai', 'Settings': 'Nustatymai', 'UNI': 'DIENA', 'THINK': 'MINTYS', 'LIFE': 'GYVENIMAS', 'MONEY': 'PINIGAI', 'SYSTEM': 'SISTEMA',
    'TODAY': 'ŠIANDIEN', 'WEEK': 'SAVAITĖ', 'TASKS': 'UŽDUOTYS', 'READINGS': 'SKAITINIAI', 'COURSES': 'KURSAI', 'QUOTES': 'CITATOS', 'FOCUS': 'FOKUSAS', 'DEADLINES': 'TERMINAI', 'IDEAS': 'IDĖJOS',
    'MY MAPS': 'MANO ŽEMĖLAPIAI', 'WORLD': 'PASAULIS', 'NEWS': 'NAUJIENOS', 'NOTES': 'UŽRAŠAI', 'KITCHEN': 'VIRTUVĖ', 'WARDROBE': 'NORŲ SĄRAŠAS', 'FINANCES': 'FINANSAI', 'SETTINGS': 'NUSTATYMAI', 'MIND MAP': 'IDĖJŲ ŽEMĖLAPIS',
    'Save': 'Išsaugoti', 'Add': 'Pridėti', 'Cancel': 'Atšaukti', 'Delete': 'Ištrinti', 'Edit': 'Redaguoti', 'Toggle theme': 'Keisti temą',
    'Active conflicts': 'Aktyvūs konfliktai', 'Upcoming elections': 'Artėjantys rinkimai', 'next 12 months': 'per 12 mėnesių', 'worst first': 'nuo rimčiausių',
    'Art news': 'Meno naujienos', 'by country': 'pagal šalį', 'Conflicts + elections': 'Konfliktai ir rinkimai',
    'Add an item': 'Pridėti daiktą', 'Edit item': 'Redaguoti daiktą', 'Language': 'Kalba', 'Backup': 'Atsarginė kopija', 'Content packs': 'Turinio paketai',
    'Back up now': 'Išsaugoti kopiją dabar', 'Load a content pack': 'Įkelti turinio paketą', 'Restore from a backup file': 'Atkurti iš kopijos failo',
    'It has been more than a week since your last backup.': 'Nuo paskutinės atsarginės kopijos praėjo daugiau nei savaitė.',
    'Everything you write here is kept in this browser only. A backup saves all of it into one file.': 'Viskas, ką čia rašai, saugoma tik šioje naršyklėje. Atsarginė kopija viską išsaugo į vieną failą.',
    'A content pack adds ideas, recipes and maps. It never changes what you wrote yourself. You can also drop the file anywhere on this page.': 'Turinio paketas prideda idėjų, receptų ir žemėlapių. Jis niekada nekeičia to, ką parašei pati. Failą galima tiesiog numesti bet kur šiame puslapyje.',
    'Your wishlist is empty. Paste a link to something you want, add its name and price, and it appears here as a card. Mark it bought when you get it.': 'Norų sąrašas tuščias. Įklijuok nuorodą į norimą daiktą, pridėk pavadinimą ir kainą, ir jis atsiras čia kaip kortelė. Kai nusipirksi, pažymėk kaip nupirktą.',
    'Add your own PDFs. They stay on this computer.': 'Pridėk savo PDF failus. Jie lieka šiame kompiuteryje.',
    'Your own map in the middle, the ideas library and your projects around it.': 'Tavo žemėlapis viduryje, aplink jį idėjų biblioteka ir tavo projektai.'
  };
  const ART = { 'Active conflicts': 'Art news', 'worst first': 'by country', 'Loading the map…': 'Loading the map…' };
  const tx = s => KV.lang === 'lt' && LT[s] ? LT[s] : s;
  KV.tx = tx;
  let trBusy = false;
  function translate(root) {
    if (trBusy) return; trBusy = true;
    try {
      const art = !!KV.artMode && KV.view === 'world'; const lt = KV.lang === 'lt';
      if (lt || art) {
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; const todo = [];
        while ((n = w.nextNode())) { const p = n.parentNode; if (!p || p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || p.nodeName === 'TEXTAREA') continue; const t = n.nodeValue.trim(); if (!t || t.length > 180) continue; let r = art && ART[t] ? ART[t] : t; if (lt && LT[r]) r = LT[r]; if (r !== t) todo.push([n, t, r]); }
        todo.forEach(([n, t, r]) => { n.nodeValue = n.nodeValue.replace(t, r); });
        if (lt) {
          root.querySelectorAll('.num.big').forEach(el => { const k = el.textContent.trim(); if (LT[k]) el.textContent = LT[k]; });
          root.querySelectorAll('[placeholder]').forEach(el => { const k = el.getAttribute('placeholder'); if (LT[k]) el.setAttribute('placeholder', LT[k]); });
        }
      }
    } finally { trBusy = false; }
  }
  let trQueued = false;
  new MutationObserver(() => { if (trQueued || trBusy) return; trQueued = true; requestAnimationFrame(() => { trQueued = false; translate(document.body); afterRender(); }); }).observe(document.documentElement, { childList: true, subtree: true });
  KV.actions.vaLang = el => { KV.lang = el.dataset.v === 'lt' ? 'lt' : 'en'; ls.set('va-lang', KV.lang); try { putNews(); KV.artFeed = Object.assign({}, KV.artFeed); } catch (e) {} document.documentElement.lang = KV.lang; frames.forEach(f => { try { f.el.contentWindow.location.reload(); } catch (e) {} }); KV.render(true); if (KV.renderNav) KV.renderNav(); else location.reload(); };

  /* content translations: fields from a Lithuanian pack are laid over records while LT is on, and taken out again before anything is saved */
  const ltOrig = {};
  function applyLt() {
    if (KV.lang !== 'lt') return; const map = (lj('va-i18n', {}).lt) || {};
    Object.keys(map).forEach(path => { const i = path.indexOf('/'); const col = path.slice(0, i), id = path.slice(i + 1); const rec = KV.S.col[col] && KV.S.col[col][id]; if (!rec || rec.__lt) return; const o = {}; Object.keys(map[path]).forEach(f => { if (typeof map[path][f] === typeof rec[f] || rec[f] == null) { o[f] = rec[f]; rec[f] = map[path][f]; } }); rec.__lt = 1; ltOrig[path] = { o, t: map[path] }; });
  }
  window.VA_unloc = (path, d) => { if (!d || !d.__lt) return d; const c = Object.assign({}, d); delete c.__lt; const s = ltOrig[path]; if (s) Object.keys(s.o).forEach(f => { if (c[f] === s.t[f]) { if (s.o[f] === undefined) delete c[f]; else c[f] = s.o[f]; } }); return c; };

  /* ---------------- plain-language deadlines (no T-2) ---------------- */
  KV.T = ymd => { const n = KV.daysUntil(ymd); if (isNaN(n)) return '-'; const lt = KV.lang === 'lt';
    if (n === 0) return lt ? 'šiandien' : 'today'; if (n === 1) return lt ? 'rytoj' : 'tomorrow'; if (n === -1) return lt ? 'vakar' : 'yesterday';
    return n > 0 ? (lt ? `po ${n} d.` : `in ${n} days`) : (lt ? `prieš ${-n} d.` : `${-n} days ago`); };

  /* ---------------- navigation: her sections only ---------------- */
  const KEEP = { UNI: ['today', 'week', 'tasks', 'deadlines', 'courses', 'library', 'quotes', 'focus'], THINK: ['ideas', 'maps', 'mindmap', 'world'], LIFE: ['news', 'notes', 'kitchen', 'wardrobe'], MONEY: ['finances'], SYSTEM: ['settings'] };
  const EXTRA = { library: ['library', 'Readings', 'readings', 'read'], maps: ['maps', 'My maps', 'mindmap', 'think'] };
  for (let i = KV.NAV.length - 1; i >= 0; i--) {
    const g = KV.NAV[i], want = KEEP[g[0]]; if (!want) { KV.NAV.splice(i, 1); continue; }
    const have = {}; g[1].forEach(it => { have[it[0]] = it; }); if (have.mindmap) have.mindmap[1] = 'Ideas map';
    g[1].length = 0; want.forEach(v => { const it = have[v] || EXTRA[v]; if (it) g[1].push(it); });
  }

  /* ---------------- embedded pages (My maps, Readings) kept alive across re-renders ---------------- */
  const frames = [{ view: 'maps', src: 'map.html', el: null }, { view: 'library', src: 'reader.html', el: null }];
  const head = (label, big, note) => `<div class="hdr"><div><div class="label">${label}</div><div class="num big">${big}</div></div><div class="meta">${E(tx(note))}</div></div><div class="vahost" id="vaHost"></div>`;
  KV.views.maps = () => head('Think', 'MY MAPS', 'Your own map in the middle, the ideas library and your projects around it.');
  KV.views.library = () => head('Read', 'READINGS', 'Add your own PDFs. They stay on this computer.');
  function placeFrames() {
    const host = document.getElementById('vaHost');
    frames.forEach(f => {
      const on = KV.view === f.view && host && !(KV.doorUp && KV.doorUp());
      if (on && !f.el) { f.el = document.createElement('iframe'); f.el.className = 'vaframe'; f.el.src = f.src; f.el.title = f.view; document.body.appendChild(f.el); f.el.addEventListener('load', syncTheme); }
      if (!f.el) return; f.el.style.display = on ? 'block' : 'none'; if (!on) return;
      const r = host.getBoundingClientRect(); const s = f.el.style; s.left = r.left + 'px'; s.top = r.top + 'px'; s.width = r.width + 'px'; s.height = Math.max(200, window.innerHeight - r.top - 10) + 'px';
    });
  }
  function syncTheme() { const th = document.documentElement.getAttribute('data-theme'); frames.forEach(f => { try { const d = f.el && f.el.contentDocument && f.el.contentDocument.documentElement; if (!d) return; if (th) d.setAttribute('data-theme', th); else d.removeAttribute('data-theme'); } catch (e) {} }); }
  new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.addEventListener('resize', placeFrames); window.addEventListener('scroll', placeFrames, true); setInterval(placeFrames, 600);

  /* ---------------- backup: everything in one file, reminder every week ---------------- */
  const EXTRA_KEYS = ['mm-ov', 'va-i18n', 'va-lang', 'va-reader-meta', 'va-lenses'];
  window.VA_LENSES = lj('va-lenses', null); /* which ideas each philosopher's lens lights up; arrives with the content pack */
  if (!ls.get('va-lastBackup', '')) ls.set('va-lastBackup', String(Date.now()));
  /* what a backup holds: everything in the app plus her browser-only keys, never the passcode hash (guard.js); used by plain and encrypted backups */
  const backupPayload = () => { const extra = {}; EXTRA_KEYS.forEach(k => { const v = ls.get(k, null); if (v !== null) extra[k] = v; }); return { exported: new Date().toISOString(), app: 'venture-art', col: KV.S.col, doc: KV.SEC ? KV.SEC.scrubDocs(KV.S.doc) : KV.S.doc, extra }; };
  if (KV.SEC) KV.SEC.payload = backupPayload;
  KV.actions.export = async () => {
    const data = JSON.stringify(backupPayload(), null, 1);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = `venture-backup-${KV.today()}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    ls.set('va-lastBackup', String(Date.now())); KV.toast(KV.lang === 'lt' ? 'Atsarginė kopija išsaugota' : 'Backup saved to your downloads'); KV.render(true);
  };
  const origImport = KV.actions.import;
  KV.actions.import = el => { const f = el.files && el.files[0]; if (f) { const r = new FileReader(); r.onload = () => { try { const j = JSON.parse(r.result); if (j && j.extra && typeof j.extra === 'object') Object.keys(j.extra).forEach(k => { if (EXTRA_KEYS.includes(k) && typeof j.extra[k] === 'string') ls.set(k, j.extra[k]); }); } catch (e) {} }; r.readAsText(f); } return origImport(el); };
  const backupDue = () => Date.now() - Number(ls.get('va-lastBackup', Date.now())) > 7 * 86400000;
  const banner = () => backupDue() ? `<section class="card vabanner"><div class="body" style="flex-direction:row;align-items:center;gap:12px;flex-wrap:wrap"><span style="flex:1;min-width:200px">${E(tx('It has been more than a week since your last backup.'))}</span><button class="btn sm" data-act="export">${E(tx('Back up now'))}</button></div></section>` : '';

  /* ---------------- content packs ---------------- */
  async function loadPack(j, quiet) {
    if (!j || j.vaPack !== 1) { if (!quiet) KV.toast(KV.lang === 'lt' ? 'Tai ne turinio paketas' : 'That file is not a content pack'); return; }
    if (!KV.db) { KV.toast('Storage is not ready yet, try again in a moment'); return; }
    let added = 0; const replace = new Set(Array.isArray(j.replace) ? j.replace : []);
    const bulk = window.VENTURE_LOCAL;
    const put = async (path, data) => { if (bulk) bulk.put(path, data); else { const i = path.indexOf('/'); await KV.db.collection(path.slice(0, i)).doc(path.slice(i + 1)).set(data); } added++; };
    for (const col of Object.keys(j.col || {})) { const docs = j.col[col]; if (!docs || typeof docs !== 'object') continue; const have = KV.S.col[col] || {}; for (const id of Object.keys(docs)) { if (!/^[A-Za-z0-9_.~:@+-]{1,180}$/.test(id) || !docs[id] || typeof docs[id] !== 'object') continue; if (have[id] && !replace.has(col + '/' + id) && !replace.has(col + '/*')) continue; await put(col + '/' + id, docs[id]); } }
    for (const path of Object.keys(j.doc || {})) { if (!/^[a-z]+\/[a-z]+$/.test(path) || !j.doc[path] || typeof j.doc[path] !== 'object') continue; if (KV.S.doc[path] && !replace.has(path)) continue; await put(path, KV.SEC ? KV.SEC.scrubDoc(path, j.doc[path], KV.S.doc[path]) : j.doc[path]); } /* a pack can never set, change or remove the passcode */
    if (bulk) bulk.flush();
    if (j.maps && typeof j.maps === 'object') { const ov = lj('mm-ov', { ideas: {}, links: {}, fields: {}, meta: {}, systems: {} }); ['systems', 'fields', 'ideas', 'links'].forEach(k => { ov[k] = ov[k] || {}; const upd = j.mapsUpdate === true && (k === 'systems' || k === 'fields'); Object.keys(j.maps[k] || {}).forEach(id => { if (!ov[k][id]) { ov[k][id] = j.maps[k][id]; added++; } else if (upd) { /* a newer pack may regroup its own topics; her names stay */ ov[k][id] = Object.assign({}, j.maps[k][id], k === 'fields' ? { name: ov[k][id].name } : {}); } }); }); (Array.isArray(j.mapsRemoveSystems) ? j.mapsRemoveSystems : []).forEach(s => { if (s !== 'me' && ov.systems[s] && !Object.keys(ov.fields).some(f => ov.fields[f].sys === s)) delete ov.systems[s]; }); if (!ls.set('mm-ov', JSON.stringify(ov))) KV.toast('Not enough browser storage for the maps'); frames.forEach(f => { if (f.view === 'maps' && f.el) try { f.el.contentWindow.location.reload(); } catch (e) {} }); }
    if (j.mapsLt && typeof j.mapsLt === 'object') { const ov = lj('mm-ov', null); if (ov) { const L = j.mapsLt; Object.keys(L.ideas || {}).forEach(id => { const o = ov.ideas && ov.ideas[id], t = L.ideas[id]; if (!o || !t) return; if (typeof t.t === 'string' && Array.isArray(o.t) && o.t[1] === o.t[0]) { o.t = [o.t[0], t.t.slice(0, 200)]; added++; } if (typeof t.s === 'string' && Array.isArray(o.s) && o.s[1] === o.s[0]) o.s = [o.s[0], t.s.slice(0, 3900)]; }); Object.keys(L.fields || {}).forEach(id => { if (ov.fields && ov.fields[id] && typeof L.fields[id] === 'string') ov.fields[id].lt = L.fields[id].slice(0, 60); }); Object.keys(L.links || {}).forEach(k => { if (ov.links && ov.links[k] && typeof L.links[k] === 'string') ov.links[k].whyLt = L.links[k].slice(0, 600); }); ls.set('mm-ov', JSON.stringify(ov)); frames.forEach(f => { if (f.view === 'maps' && f.el) try { f.el.contentWindow.location.reload(); } catch (e) {} }); } }
    if (j.lenses && typeof j.lenses === 'object') { ls.set('va-lenses', JSON.stringify(j.lenses)); window.VA_LENSES = j.lenses; added++; }
    if (j.i18n && typeof j.i18n === 'object') { const cur = lj('va-i18n', {}); Object.keys(j.i18n).forEach(lang => { cur[lang] = Object.assign(cur[lang] || {}, j.i18n[lang]); }); ls.set('va-i18n', JSON.stringify(cur)); }
    if (!quiet) KV.toast((KV.lang === 'lt' ? 'Paketas įkeltas, nauji įrašai: ' : 'Pack loaded, new items: ') + added); KV.render(true);
  }
  KV.loadPack = loadPack;
  const readPack = file => { const r = new FileReader(); r.onload = () => { let j = null; try { j = JSON.parse(r.result); } catch (e) {} if (j && j.vaPack === 1) loadPack(j); else if (j && j.col && j.doc) KV.toast(KV.lang === 'lt' ? 'Tai atsarginė kopija: atkurk ją Nustatymuose' : 'That is a backup file: restore it in Settings'); else KV.toast(KV.lang === 'lt' ? 'Tai ne turinio paketas' : 'That file is not a content pack'); }; r.readAsText(file); };
  KV.actions.vaPack = el => { const f = el.files && el.files[0]; if (f) readPack(f); el.value = ''; };
  window.addEventListener('dragover', e => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault(); });
  window.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (!f) return; e.preventDefault(); if (/\.json$/i.test(f.name)) readPack(f); });
  document.addEventListener('change', e => { const el = e.target; if (el && el.dataset && el.dataset.vachange === 'pack') KV.actions.vaPack(el); });

  /* ---------------- live feeds published with the site: news, world, art news ---------------- */
  KV.artFeed = lj('va-art', { items: [] });
  /* feed items may carry Lithuanian text in `lt`; the stored copy follows the language switch */
  function putNews() { const bulk = window.VENTURE_LOCAL, raw = lj('va-newsraw', null); if (!bulk || !raw || !Array.isArray(raw.items)) return; bulk.put('news/latest', Object.assign({}, raw, { items: raw.items.map(it => Object.assign({}, it, { t: KV.lang === 'lt' && it.lt ? it.lt : it.t })) })); bulk.flush(); }
  async function pullFeeds() {
    const get = async f => { try { const r = await fetch('feed/' + f + '?t=' + Math.floor(Date.now() / 600000), { cache: 'no-store' }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
    const [news, world, art] = await Promise.all([get('news.json'), get('world.json'), get('art.json')]);
    const bulk = window.VENTURE_LOCAL; if (!bulk) return; let ch = false;
    if (news && news.updatedAt && news.updatedAt !== ls.get('va-f-news', '')) { ls.set('va-newsraw', JSON.stringify(news)); putNews(); ls.set('va-f-news', news.updatedAt); ch = true; }
    if (world && world.updatedAt && world.updatedAt !== ls.get('va-f-world', '')) { if (world.meta) bulk.put('world/meta', world.meta); Object.keys(world.countries || {}).forEach(iso => { if (/^[A-Z]{3}$/.test(iso)) bulk.put('world/' + iso, world.countries[iso]); }); ls.set('va-f-world', world.updatedAt); ch = true; }
    if (ch) bulk.flush();
    if (art && Array.isArray(art.items)) { KV.artFeed = art; ls.set('va-art', JSON.stringify(art)); if (KV.artMode) { KV.rev = (KV.rev || 0) + 1; KV.render(true); } }
  }

  /* weather for Vilnius, straight from Open-Meteo (free, no key) */
  const WX = { 0: 'clear', 1: 'mostly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'fog', 51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 61: 'light rain', 63: 'rain', 65: 'heavy rain', 66: 'freezing rain', 67: 'freezing rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains', 80: 'showers', 81: 'showers', 82: 'heavy showers', 85: 'snow showers', 86: 'snow showers', 95: 'thunderstorm', 96: 'thunderstorm', 99: 'thunderstorm' };
  async function pullWeather() {
    const bulk = window.VENTURE_LOCAL; if (!bulk) return; const cur = KV.S.doc['weather/now']; if (cur && cur.updatedAt && Date.now() - new Date(cur.updatedAt) < 2 * 3600000) return;
    try { const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=54.6872&longitude=25.2797&current=temperature_2m,apparent_temperature,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Europe%2FVilnius&forecast_days=4'); if (!r.ok) return; const j = await r.json(); const c = j.current || {}, d = j.daily || {};
      const days = (d.time || []).map((t, i) => { const hi = Math.round(d.temperature_2m_max[i]), lo = Math.round(d.temperature_2m_min[i]), cond = WX[d.weather_code[i]] || ''; const day = new Date(t + 'T12:00:00').toLocaleDateString(KV.lang === 'lt' ? 'lt-LT' : 'en-GB', { weekday: 'short' }); return { date: t, day, d: day, hi, lo, max: hi, min: lo, high: hi, low: lo, cond }; });
      bulk.put('weather/now', { temp: c.temperature_2m, feels: c.apparent_temperature, cond: WX[c.weather_code] || '', wind: Math.round(c.wind_speed_10m) + ' km/h wind', updatedAt: new Date().toISOString(), days, source: 'open-meteo.com' }); bulk.flush();
    } catch (e) {}
  }

  /* ---------------- World: art-news layer (same map, different data) ---------------- */
  KV.artMode = false;
  const KIND = { biennial: 'major', prize: 'major', fair: 'major', exhibition: 'ongoing', museum: 'ongoing', news: 'tension' };
  KV.artWorld = () => { const o = {}; (KV.artFeed.items || []).forEach(it => { (it.countries || []).forEach(iso => { if (/^[A-Z]{3}$/.test(iso)) o[iso] = o[iso] || { sources: [] }; }); }); return o; };
  KV.artMeta = () => ({ updatedAt: KV.artFeed.updatedAt, trackers: KV.artFeed.sources || [], conflicts: (KV.artFeed.items || []).filter(it => it && it.title).map(it => (KV.lang === 'lt' ? Object.assign({}, it, { title: it.title_lt || it.title, note: it.note_lt || it.note }) : it)).map(it => ({ id: it.id || it.title, title: it.title, level: KIND[it.kind] || 'tension', countries: it.countries || [], lat: it.lat, lon: it.lon, summary: it.note || '', note: it.note || '', trend: it.kind || '', sources: it.url ? [{ name: it.source || 'source', url: it.url }] : [], updated: it.date })) });
  KV.actions.vaArt = el => { KV.artMode = el.dataset.v === 'art'; document.documentElement.classList.toggle('va-art', KV.artMode); KV.rev = (KV.rev || 0) + 1; KV.render(true); };

  /* ---------------- small additions inside existing sections ---------------- */
  const wrapView = (name, fn) => { const o = KV.views[name]; if (o) KV.views[name] = function () { return fn(o.apply(this, arguments)); }; };
  wrapView('today', h => { const i = h.indexOf('</div></div>'); return banner() ? h.replace('<div class="stack">', '<div class="stack">' + banner()) : h; });
  wrapView('wardrobe', h => (KV.list('wants').length ? h : h + `<section class="card" style="margin-top:12px"><div class="body"><p style="margin:0;max-width:64ch">${E(tx('Your wishlist is empty. Paste a link to something you want, add its name and price, and it appears here as a card. Mark it bought when you get it.'))}</p></div></section>`));
  wrapView('settings', h => h + `<div class="stack" style="margin-top:14px">
    <section class="card"><div class="strip"><span>${E(tx('Language'))}</span><b>English / Lietuvių</b></div><div class="body" style="flex-direction:row;gap:8px"><button class="btn sm ${KV.lang === 'en' ? '' : 'ghost'}" data-act="vaLang" data-v="en">English</button><button class="btn sm ${KV.lang === 'lt' ? '' : 'ghost'}" data-act="vaLang" data-v="lt">Lietuvių</button></div></section>
    <section class="card"><div class="strip"><span>${E(tx('Backup'))}</span><b>${backupDue() ? '!' : ''}</b></div><div class="body"><p style="margin:0;max-width:64ch">${E(tx('Everything you write here is kept in this browser only. A backup saves all of it into one file.'))}</p><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn sm" data-act="export">${E(tx('Back up now'))}</button><label class="btn ghost sm" style="cursor:pointer">${E(tx('Restore from a backup file'))}<input type="file" accept=".json,application/json" data-change="import" hidden></label><span class="meta">${new Date(Number(ls.get('va-lastBackup', Date.now()))).toLocaleDateString()}</span></div></div></section>
    <section class="card"><div class="strip"><span>${E(tx('Content packs'))}</span><b></b></div><div class="body"><p style="margin:0;max-width:64ch">${E(tx('A content pack adds ideas, recipes and maps. It never changes what you wrote yourself. You can also drop the file anywhere on this page.'))}</p><div><label class="btn sm" style="cursor:pointer">${E(tx('Load a content pack'))}<input type="file" accept=".json,application/json" data-vachange="pack" hidden></label></div></div></section></div>`);
  function afterRender() {
    placeFrames();
    document.querySelectorAll('#main .tag').forEach(t => { if (/^IL\s·/.test(t.textContent.trim())) t.remove(); });
    if (KV.view === 'world' && KV.artMode) { const lb = document.querySelector('#main .hdr .label'); const n = (KV.artFeed.items || []).length; const want = (KV.lang === 'lt' ? 'Mintys · meno naujienos: ' : 'Think · art stories: ') + n; if (lb && lb.textContent !== want) lb.textContent = want; document.querySelectorAll('#main section.card').forEach(s => { const sp = s.querySelector('.strip span'); if (sp && /^(Upcoming elections|Artėjantys rinkimai)$/.test(sp.textContent.trim())) s.style.display = 'none'; }); }
    if (KV.view === 'world') { const m = document.querySelector('#main .hdr .meta, .hdr .meta'); if (m && !m.querySelector('.vaseg')) { const s = document.createElement('span'); s.className = 'vaseg'; s.innerHTML = `<button class="${KV.artMode ? '' : 'on'}" data-act="vaArt" data-v="world">${E(tx('Conflicts + elections'))}</button><button class="${KV.artMode ? 'on' : ''}" data-act="vaArt" data-v="art">${E(tx('Art news'))}</button>`; m.prepend(s); } }
  }
  const origRender = KV.render;
  KV.render = function () { try { applyLt(); } catch (e) {} return origRender.apply(this, arguments); };
  document.documentElement.lang = KV.lang;
  const waitDb = setInterval(() => { if (KV.db || KV.dbGone) { clearInterval(waitDb); if (KV.db) { pullFeeds(); setTimeout(pullWeather, 1500); } } }, 400);
  setInterval(() => { if (KV.db && !document.hidden) pullWeather(); }, 60 * 60000);
  setInterval(() => { if (KV.db && !document.hidden) pullFeeds(); }, 30 * 60000);
})(window.KV);
