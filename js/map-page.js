/* Venture Art - My maps (map.html). Moved out of the HTML so the Content Security Policy can forbid inline scripts. */
(function () {
  const UI = {
    en: { count: (n, l) => `${n} ideas · ${l} links`, search: 'fly to an idea…', help: 'drag to turn · shift-drag to pan · scroll to zoom · click a dot to open · double-click empty space to reset',
      light: 'Light', dark: 'Dark', reqs: 'Requests', reqintro: 'Ask for a design change, a new function, or anything else about this map. Claude checks this list once a day, makes the change, and answers here.', kdesign: 'Design', kfeature: 'Function', kother: 'Other', fkind: 'About', freq: 'What would you like?', send: 'Send', sopen: 'open', sdone: 'done', squestion: 'question for you', noreq: 'No requests yet.', reqlocal: 'Requests can only be sent when changes are saved with this page.', delreq: 'Delete this request', answer: 'Answer', add: '+ Idea', connect: 'Connect to…', edit: 'Edit', del: 'Delete', sure: 'Delete this idea?', yes: 'Yes, delete', cancel: 'Cancel', save: 'Save', ftitle: 'Title', fcluster: 'Topic', ftext: 'Text', linkto: 'Link it to', why: 'Why do they connect? (optional)', pick: 'Click another dot to connect it · Esc cancels', newidea: 'New idea', editidea: 'Edit idea', newlink: 'New link', added: 'added', edited: 'edited', shared: 'Changes are saved with this page', local: 'Saved in this browser', failed: 'Not saved: this needs edit access to the page', wait: 'connecting…', restore: n => `Restore removed originals (${n})`, unlink: 'Remove this link', all: 'All sources', notes: 'Her notes', book: 'Book', canva: 'Canva', panel: 'panel', hide: 'hide', back: 'overview', map: 'Mind map', words: 'In the source', conn: 'Connected to', same: 'Same topic',
      intro: 'Your own map sits in the middle. Other systems, like the ideas library or a project, sit around it. Click a system to fly to it. You can connect any two dots, also across systems.', systems: 'Systems', addsys: '+ Project', newsys: 'New project', sysname: 'Name of this system', mymap: 'My map', topics: 'Topics in this system', addtopic: '+ Topic', rename: 'Rename', deltopic: 'Delete empty topic', mapname: 'Map name', backup: 'Backup', backuptip: 'Your map lives only in this browser. Copy this text somewhere safe now and then. To restore or move the map, paste a saved copy here and press Load.', copy: 'Copy', load: 'Load', copied: 'Copied', badjson: 'That text is not a saved map.', newtopic: 'New topic', topicn: 'Topic', emptyidea: 'Empty idea', emptytext: 'Press Edit to write your own idea here.',
      start: 'Start here', clusters: 'Clusters', tip: 'Click a cluster chip to hide it. Use the source switch to see only what comes from her own notes, the book, or the board.', book_: p => `Žukauskaitė, p. ${p}` },
    lt: { count: (n, l) => `${n} idėjos · ${l} jungtys`, search: 'ieškoti idėjos…', help: 'tempk, kad suktum · shift + tempk, kad stumtum · slink, kad artintum · spausk tašką · dukart spausk tuščią vietą, kad grįžtum',
      light: 'Šviesi', dark: 'Tamsi', reqs: 'Prašymai', reqintro: 'Paprašyk dizaino pakeitimo, naujos funkcijos ar bet ko kito apie šį žemėlapį. Claude šį sąrašą tikrina kartą per dieną, padaro pakeitimą ir atsako čia.', kdesign: 'Dizainas', kfeature: 'Funkcija', kother: 'Kita', fkind: 'Apie', freq: 'Ko norėtum?', send: 'Siųsti', sopen: 'atvira', sdone: 'padaryta', squestion: 'klausimas tau', noreq: 'Prašymų dar nėra.', reqlocal: 'Prašymus galima siųsti tik tada, kai pakeitimai išsaugomi šiame puslapyje.', delreq: 'Ištrinti šį prašymą', answer: 'Atsakymas', add: '+ Idėja', connect: 'Sujungti su…', edit: 'Redaguoti', del: 'Ištrinti', sure: 'Ištrinti šią idėją?', yes: 'Taip, ištrinti', cancel: 'Atšaukti', save: 'Išsaugoti', ftitle: 'Pavadinimas', fcluster: 'Tema', ftext: 'Tekstas', linkto: 'Sujungti su', why: 'Kodėl jos susijusios? (nebūtina)', pick: 'Spausk kitą tašką, kad sujungtum · Esc atšaukia', newidea: 'Nauja idėja', editidea: 'Redaguoti idėją', newlink: 'Nauja jungtis', added: 'pridėta', edited: 'pakeista', shared: 'Pakeitimai išsaugomi šiame puslapyje', local: 'Išsaugota šioje naršyklėje', failed: 'Neišsaugota: reikia redagavimo prieigos', wait: 'jungiamasi…', restore: n => `Atkurti pašalintus (${n})`, unlink: 'Pašalinti šią jungtį', all: 'Visi šaltiniai', notes: 'Jos užrašai', book: 'Knyga', canva: 'Canva', panel: 'skydelis', hide: 'slėpti', back: 'apžvalga', map: 'Minčių žemėlapis', words: 'Šaltinyje', conn: 'Susiję', same: 'Ta pati tema',
      intro: 'Tavo žemėlapis yra viduryje. Kitos sistemos, pvz., idėjų biblioteka ar projektas, išdėstytos aplink. Spausk sistemą, kad prie jos nuskristum. Gali sujungti bet kuriuos du taškus, ir tarp sistemų.', systems: 'Sistemos', addsys: '+ Projektas', newsys: 'Naujas projektas', sysname: 'Šios sistemos pavadinimas', mymap: 'Mano žemėlapis', topics: 'Šios sistemos temos', addtopic: '+ Tema', rename: 'Pervadinti', deltopic: 'Ištrinti tuščią temą', mapname: 'Žemėlapio pavadinimas', backup: 'Atsarginė kopija', backuptip: 'Žemėlapis saugomas tik šioje naršyklėje. Kartais nukopijuok šį tekstą į saugią vietą. Norėdama atkurti ar perkelti žemėlapį, įklijuok išsaugotą kopiją čia ir spausk Įkelti.', copy: 'Kopijuoti', load: 'Įkelti', copied: 'Nukopijuota', badjson: 'Šis tekstas nėra išsaugotas žemėlapis.', newtopic: 'Nauja tema', topicn: 'Tema', emptyidea: 'Tuščia idėja', emptytext: 'Spausk Redaguoti ir parašyk savo idėją.',
      start: 'Pradėk čia', clusters: 'Klasteriai', tip: 'Spausk klasterio žymę, kad jį paslėptum. Šaltinių jungikliu rodyk tik tai, kas iš jos užrašų, knygos ar lentos.', book_: p => `Žukauskaitė, p. ${p}` }
  };
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  let lang = ls.get('va-lang', 'en') === 'lt' ? 'lt' : 'en';
  const L = () => UI[lang]; const tx = a => a[lang === 'lt' ? 1 : 0];
  const E = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const srcGroup = s => 'notes';
  const SRCN = { v1: ['Voice note 1', 'Balso įrašas 1'], v2: ['Voice note 2', 'Balso įrašas 2'], n: ['Typed notes', 'Užrašai'], c: ['Canva board', 'Canva lenta'] }; const srcName = s => typeof s !== 'string' ? '' : s[0] === 'b' ? L().book_(s.slice(1)) : SRCN[s] ? SRCN[s][lang === 'lt' ? 1 : 0] : s;

  /* ---------- graph ---------- */
  let FK = []; const byId = new Map();
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const ANCH = {};
  let SK = []; const SYSAT = {}; const SYSR = {};
  function calcFields() {
    Object.keys(FIELDS).forEach(k => delete FIELDS[k]);
    if (!OV.systems || !Object.keys(OV.systems).length) OV.systems = { me: { name: '', n: 0 } };
    SK = Object.keys(OV.systems).sort((a, b) => (OV.systems[a].n || 0) - (OV.systems[b].n || 0)); if (SK.includes('me')) { SK.splice(SK.indexOf('me'), 1); SK.unshift('me'); }
    SK.forEach((s, i) => { if (i === 0) { SYSAT[s] = [0, 0, 0]; return; } const m = SK.length - 1, ang = (i - 1) / m * 6.2832 + 0.5, R = 3400 + (m > 6 ? 800 : 0); SYSAT[s] = [Math.cos(ang) * R, ((i % 2) ? 1 : -1) * 180, Math.sin(ang) * R]; });
    Object.keys(OV.fields).sort((a, b) => (OV.fields[a].n || 0) - (OV.fields[b].n || 0)).forEach(id => { const o = OV.fields[id]; if (!o || typeof o.name !== 'string') return; const nm = o.name.slice(0, 60) || '?'; const sys = SK.includes(o.sys) ? o.sys : SK[0]; FIELDS[id] = { en: nm, lt: typeof o.lt === 'string' && o.lt ? o.lt.slice(0, 60) : nm, sys, c: PALETTE[Math.abs(o.c | 0) % PALETTE.length] }; });
    FK = Object.keys(FIELDS);
    const cnt = {}; Object.keys(OV.ideas).forEach(id => { const o = OV.ideas[id]; if (o && FIELDS[o.f]) cnt[FIELDS[o.f].sys] = (cnt[FIELDS[o.f].sys] || 0) + 1; });
    SK.forEach(s => { const fs = FK.filter(k => FIELDS[k].sys === s), n = fs.length, at = SYSAT[s]; SYSR[s] = n < 2 ? 0 : Math.max(n < 4 ? 240 : 400, Math.min(1000, 240 + (cnt[s] || 0) * 3.4)); fs.forEach((k, i) => { if (n === 1) { ANCH[k] = at.slice(); return; } const y = 1 - (i / (n - 1)) * 2; const r = Math.sqrt(1 - y * y); const th = Math.PI * (3 - Math.sqrt(5)) * i; const R = SYSR[s]; ANCH[k] = [at[0] + Math.cos(th) * r * R, at[1] + y * R * 0.62, at[2] + Math.sin(th) * r * R]; }); });
  }
  const sysName = s => (OV.systems[s] && (lang === 'lt' && OV.systems[s].lt || OV.systems[s].name)) || L().mymap;
  /* The map = the original notes (SEED) + her own changes (OV), which are kept outside the page. */
  const SEED = NODES.slice(); const OBJ = new Map(); let EDGES = []; const OV = { ideas: {}, links: {}, fields: {}, meta: {}, systems: {} };
  SEED.forEach(n => { const a = ANCH[n.f]; n.x = a[0] + (rnd() - 0.5) * 160; n.y = a[1] + (rnd() - 0.5) * 160; n.z = a[2] + (rnd() - 0.5) * 160; n.vx = n.vy = n.vz = 0; n.seed = true; n.f0 = n.f; n.t0 = n.t; n.s0 = n.s; n.g0 = new Set(n.q.map(q => srcGroup(q[2]))); OBJ.set(n.id, n); });
  const str = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
  const pair = (v, old, max) => Array.isArray(v) ? [str(v[0], max) || (old ? old[0] : ''), str(v[1], max) || (old ? old[1] : '')] : (old || ['', '']);
  const lkey = (a, b) => a < b ? a + '__' + b : b + '__' + a;
  let sig = '';
  function rebuild() {
    calcFields(); NODES.length = 0; byId.clear();
    SEED.forEach(n => { const o = OV.ideas[n.id]; if (o && o.del) return; n.f = o && FIELDS[o.f] ? o.f : n.f0; n.t = o && o.t ? pair(o.t, n.t0, 200) : n.t0; n.s = o && o.s ? pair(o.s, n.s0, 4000) : n.s0; n.edited = !!o; NODES.push(n); });
    Object.keys(OV.ideas).forEach(id => { const ex = OBJ.get(id); if (ex && ex.seed) return; const o = OV.ideas[id]; if (!o || o.del || !FIELDS[o.f]) return; const t = pair(o.t, null, 200); if (!t[0] && !t[1]) return; let n = ex;
      if (!n) { const nr = OBJ.get(str(o.near, 80)); const a = nr ? [nr.x, nr.y, nr.z] : ANCH[o.f]; n = { id, q: [], mine: true, x: a[0] + (Math.random() - 0.5) * 90, y: a[1] + (Math.random() - 0.5) * 90, z: a[2] + (Math.random() - 0.5) * 90, vx: 0, vy: 0, vz: 0, g0: new Set(['notes']) }; OBJ.set(id, n); }
      n.q = Array.isArray(o.q) ? o.q.filter(q => Array.isArray(q) && typeof q[0] === 'string').slice(0, 8) : []; n.f = o.f; n.t = [t[0] || t[1], t[1] || t[0]]; const s = pair(o.s, null, 4000); n.s = [s[0] || s[1], s[1] || s[0]]; NODES.push(n); });
    NODES.forEach(n => { n.nb = new Set(); n.links = []; n.groups = n.g0; byId.set(n.id, n); });
    EDGES = []; const seen = new Set();
    const add = (ia, ib, why, key, mine) => { const a = byId.get(ia), b = byId.get(ib); if (!a || !b || a === b || seen.has(key)) return; seen.add(key); const e = { a, b, why, key, mine, cross: a.f !== b.f }; a.nb.add(b.id); b.nb.add(a.id); a.links.push(e); b.links.push(e); EDGES.push(e); };
    LINKS.forEach(l => { const k = lkey(l[0], l[1]); const o = OV.links[k]; if (o && o.del) return; add(l[0], l[1], l[2] ? [l[2], l[3]] : null, k, false); });
    Object.keys(OV.links).forEach(k => { const o = OV.links[k]; if (!o || o.del) return; const w = str(o.why, 600), wl = str(o.whyLt, 600); add(str(o.a, 80), str(o.b, 80), w ? [w, wl || w] : null, k, true); });
    NODES.forEach(n => { n.deg = n.nb.size; });
    const s2 = SK.join() + '~' + FK.join() + '#' + NODES.map(n => n.id + n.f).join() + '|' + EDGES.length; if (sig && s2 !== sig) { let al = 0.45; for (let i = 0; i < 90; i++) { tick(al); al *= 0.97; } } sig = s2;
  }
  function tick(a) {
    for (let i = 0; i < NODES.length; i++) { const p = NODES[i]; for (let j = i + 1; j < NODES.length; j++) { const q = NODES[j]; let dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z; const d2 = dx * dx + dy * dy + dz * dz + 30; if (d2 > 160000) continue; const d = Math.sqrt(d2); const f = 5200 * a / d2; dx /= d; dy /= d; dz /= d; p.vx += dx * f; p.vy += dy * f; p.vz += dz * f; q.vx -= dx * f; q.vy -= dy * f; q.vz -= dz * f; } }
    EDGES.forEach(e => { const p = e.a, q = e.b; const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z; const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; const k = 0.02 * (e.cross ? 0.08 : 1) * a * (d - 105) / d; p.vx += dx * k; p.vy += dy * k; p.vz += dz * k; q.vx -= dx * k; q.vy -= dy * k; q.vz -= dz * k; });
    NODES.forEach(p => { const an = ANCH[p.f]; if (!an) return; p.vx += (an[0] - p.x) * 0.04 * a; p.vy += (an[1] - p.y) * 0.04 * a; p.vz += (an[2] - p.z) * 0.04 * a; p.vx *= 0.6; p.vy *= 0.6; p.vz *= 0.6; p.x += clamp(p.vx, -40, 40); p.y += clamp(p.vy, -40, 40); p.z += clamp(p.vz, -40, 40); });
  }
  rebuild(); { let al = 1; for (let i = 0; i < 420; i++) { tick(al); al *= 0.99; } }

  /* ---------- state + dom ---------- */
  const $ = id => document.getElementById(id);
  const wrap = $('wrap'), cv = $('cv'), ctx = cv.getContext('2d'), panel = $('panel');
  const S = { cam: { tx: 0, ty: 30, tz: 0, yaw: 0.6, pitch: 0.2, dist: 1250 }, home: 1250, sel: null, hover: null, hidden: {}, src: 'all', panelOpen: !matchMedia('(max-width:760px)').matches, W: 0, H: 0, dpr: 1, proj: [], anim: null, last: 0, drag: false, dust: [], sys: 'me', form: null, connect: null, confirm: false, mx: 0, my: 0 };
  const store = { db: null, mode: 'wait', failed: false }; let REQ = [];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (let i = 0; i < 260; i++) S.dust.push([(rnd() - 0.5) * 3200, (rnd() - 0.5) * 2200, (rnd() - 0.5) * 3200]);
  let C = {};
  function colors() { const cs = getComputedStyle(document.documentElement); const g = k => cs.getPropertyValue(k).trim(); C = { bg: g('--bg2'), ink: g('--ink'), mute: g('--mute') }; const m = /^#([0-9a-f]{2})/i.exec(C.bg); C.dark = m ? parseInt(m[1], 16) < 128 : false; }
  const fcol = f => FIELDS[f].c[C.dark ? 1 : 0];
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
  const vis = n => !S.hidden[n.f];
  const lit = n => S.src === 'all' || n.groups.has(S.src);

  function size() { S.dpr = Math.min(window.devicePixelRatio || 1, 2); S.W = wrap.clientWidth; S.H = wrap.clientHeight; cv.width = S.W * S.dpr; cv.height = S.H * S.dpr; cv.style.width = S.W + 'px'; cv.style.height = S.H + 'px'; fit(); }
  const docked = () => S.W <= 760;
  function area() { const pw = S.panelOpen && !docked() ? 372 : 0; const ph = S.panelOpen && docked() ? Math.min(panel.offsetHeight + 12, S.H * 0.5) : 0; const top = docked() ? 120 : 110; return { w: S.W - pw, h: S.H - ph - top, cx: (S.W - pw) / 2, cy: top + (S.H - ph - top) / 2 }; }
  const focal = a => Math.min(a.w * 1.1, a.h * 1.25) * 0.95;
  function fit() { const a = area(); const F = focal(a) || 600; S.home = clamp(640 * F / (Math.min(a.w, a.h * 1.2) * 0.5 || 300), 700, 2600); if (!S.sel && !S.touched) S.cam.dist = S.home; }
  function project(x, y, z) { const c = S.cam, A = S.A; x -= c.tx; y -= c.ty; z -= c.tz; const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch); const x1 = x * cy - z * sy, z1 = x * sy + z * cy; const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp + c.dist; if (z2 < 30) return null; const s = S.F / z2; return { sx: A.cx + x1 * s, sy: A.cy - y2 * s, z: z2, s }; }
  function fog(z) { const far = S.cam.dist + 2600, st = S.cam.dist + 1100; if (z < 60) return clamp(z / 60, 0, 1); if (z > far) return 0.07; return z < st ? 1 : 1 - 0.93 * (z - st) / (far - st); }
  function pan(dx, dy) { const c = S.cam; const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch); const k = c.dist / (S.F || 600); c.tx -= (cy * dx + sy * sp * dy) * k; c.ty += cp * dy * k; c.tz -= (-sy * dx + cy * sp * dy) * k; }
  function glide(to) { const c = S.cam; S.anim = { t0: performance.now(), from: { tx: c.tx, ty: c.ty, tz: c.tz, dist: c.dist }, to: Object.assign({ tx: c.tx, ty: c.ty, tz: c.tz, dist: c.dist }, to) }; if (reduced) { Object.assign(c, S.anim.to); S.anim = null; } }

  function draw() {
    const A = S.A = area(); S.F = focal(A); const dpr = S.dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, S.W, S.H);
    const ringAt = (R, a) => { ctx.beginPath(); let on = false; for (let i = 0; i <= 96; i++) { const t = i / 96 * 6.2832; const p = project(Math.cos(t) * R, -420, Math.sin(t) * R); if (!p) { on = false; continue; } if (on) ctx.lineTo(p.sx, p.sy); else { ctx.moveTo(p.sx, p.sy); on = true; } } ctx.strokeStyle = rgba(C.dark ? '#E6E9EE' : '#14171C', a); ctx.lineWidth = 1; ctx.stroke(); };
    ringAt(520, C.dark ? 0.09 : 0.08); ringAt(900, C.dark ? 0.05 : 0.05);
    ctx.fillStyle = C.mute; S.dust.forEach(d => { const p = project(d[0], d[1], d[2]); if (!p) return; const a = fog(p.z) * 0.3; ctx.globalAlpha = a; const s = clamp(p.s * 1.4, 0.4, 2); ctx.fillRect(p.sx, p.sy, s, s); }); ctx.globalAlpha = 1;
    const focus = S.hover || S.sel; const fN = focus ? byId.get(focus) : null; const nb = fN ? fN.nb : null;
    const P = new Map(); NODES.forEach(n => { if (!vis(n)) return; const p = project(n.x, n.y, n.z); if (p) { p.a = fog(p.z) * (lit(n) ? 1 : 0.16); P.set(n.id, p); } });
    /* cluster glow */
    const cen = {}; NODES.forEach(n => { if (!vis(n)) return; const c = cen[n.f] = cen[n.f] || [0, 0, 0, 0, 0]; c[0] += n.x; c[1] += n.y; c[2] += n.z; c[3]++; });
    NODES.forEach(n => { const c = cen[n.f]; if (!c || !vis(n)) return; const d = Math.hypot(n.x - c[0] / c[3], n.y - c[1] / c[3], n.z - c[2] / c[3]); if (d > c[4]) c[4] = d; });
    Object.entries(cen).forEach(([f, c]) => { const p = project(c[0] / c[3], c[1] / c[3], c[2] / c[3]); if (!p) return; const rad = clamp((c[4] + 50) * p.s * 1.3, 30, 900); let a = fog(p.z) * (C.dark ? 0.2 : 0.14); if (fN) a *= fN.f === f ? 1 : 0.4; const g = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, rad); g.addColorStop(0, rgba(fcol(f), a)); g.addColorStop(1, rgba(fcol(f), 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.sx, p.sy, rad, 0, 6.2832); ctx.fill(); c.p = p; });
    /* edges */
    ctx.lineCap = 'round';
    EDGES.forEach(e => { const pa = P.get(e.a.id), pb = P.get(e.b.id); if (!pa || !pb) return; const hot = fN && (e.a.id === focus || e.b.id === focus); let a = Math.min(pa.a, pb.a) * (e.cross ? 0.3 : 0.62); if (fN) a *= hot ? 2.6 : 0.22; a = clamp(a, 0, 1); if (a < 0.025) return;
      const ca = fcol(e.a.f), cb = fcol(e.b.f); if (ca === cb) ctx.strokeStyle = rgba(ca, a); else { const g = ctx.createLinearGradient(pa.sx, pa.sy, pb.sx, pb.sy); g.addColorStop(0, rgba(ca, a)); g.addColorStop(1, rgba(cb, a)); ctx.strokeStyle = g; }
      ctx.lineWidth = clamp(Math.min(pa.s, pb.s) * (hot ? 2.4 : 1.3), 0.6, hot ? 3 : 1.8); ctx.setLineDash(e.cross && !hot ? [5, 5] : []); ctx.beginPath(); ctx.moveTo(pa.sx, pa.sy); ctx.lineTo(pb.sx, pb.sy); ctx.stroke(); });
    ctx.setLineDash([]);
    if (S.connect && P.get(S.connect)) { const p = P.get(S.connect); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(p.sx, p.sy); ctx.lineTo(S.mx, S.my); ctx.stroke(); ctx.setLineDash([]); }
    /* nodes far to near */
    const order = [...P.entries()].sort((x, y) => y[1].z - x[1].z); const proj = []; const labels = [];
    order.forEach(([id, p]) => { const n = byId.get(id); let r = clamp((5.5 + Math.min(n.deg, 10) * 0.75) * p.s * 1.25, 2, 30); if (id === 'o1') r *= 1.45; let a = p.a; const inN = !fN || id === focus || nb.has(id); if (!inN) a *= 0.2; const col = fcol(n.f);
      if (C.dark && r > 3 && a > 0.3) { const g = ctx.createRadialGradient(p.sx, p.sy, r * 0.6, p.sx, p.sy, r * 2.6); g.addColorStop(0, rgba(col, a * 0.35)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.sx, p.sy, r * 2.6, 0, 6.2832); ctx.fill(); }
      ctx.globalAlpha = a; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, 6.2832); ctx.fill(); ctx.strokeStyle = C.bg; ctx.lineWidth = 1; ctx.stroke();
      if (id === 'o1') { ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(p.sx, p.sy, r + 4, 0, 6.2832); ctx.stroke(); }
      if (false) { ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(p.sx, p.sy, r + 3, 0, 6.2832); ctx.stroke(); }
      if (id === S.sel || id === S.connect) { ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.sx, p.sy, r + (id === 'o1' ? 8 : 4), 0, 6.2832); ctx.stroke(); }
      ctx.globalAlpha = 1; proj.push({ id, sx: p.sx, sy: p.sy, r, a, z: p.z });
      if (a > 0.3 || id === focus) labels.push({ id, p, r, a, pri: id === focus ? 0 : nb && nb.has(id) ? 1 : id === 'o1' ? 1.5 : 2 }); });
    S.proj = proj;
    const hit = (bx, list) => list.some(q => !(bx[2] < q[0] || bx[0] > q[2] || bx[3] < q[1] || bx[1] > q[3]));
    /* cluster captions */
    const boxes = []; ctx.textAlign = 'center';
    Object.entries(cen).sort((x, y) => (x[1].p ? x[1].p.z : 0) - (y[1].p ? y[1].p.z : 0)).forEach(([f, c]) => { const p = c.p; if (!p) return; let a = fog(p.z) * clamp((p.z - 200) / 250, 0, 1); if (fN) a *= fN.f === f ? 1 : 0.45; if (a < 0.08) return; const fs = clamp(12 * p.s * 1.7, 11.5, 15); ctx.font = `500 ${fs.toFixed(1)}px 'JetBrains Mono', ui-monospace, monospace`; const txt = FIELDS[f][lang].toUpperCase() + '  ' + c[3]; const w = ctx.measureText(txt).width; let y = p.sy - c[4] * p.s - 18, bx = null;
      for (let t = 0; t < 3; t++) { bx = [p.sx - w / 2 - 8, y - fs - 3, p.sx + w / 2 + 8, y + fs * 0.4 + 3]; if (!hit(bx, boxes)) break; y -= fs * 1.5; bx = null; } if (!bx) return; boxes.push(bx);
      ctx.globalAlpha = clamp(a, 0, 1); ctx.lineWidth = 4; ctx.strokeStyle = C.bg; ctx.strokeText(txt, p.sx, y); ctx.fillStyle = fcol(f); ctx.fillText(txt, p.sx, y); });
    ctx.textAlign = 'left'; ctx.globalAlpha = 1;
    labels.sort((x, y) => x.pri - y.pri || x.p.z - y.p.z).forEach(Lb => { const n = byId.get(Lb.id); const fs = clamp(11.5 * Lb.p.s * 1.5, 11.5, 16) * (Lb.pri === 0 ? 1.12 : 1); ctx.font = `${Lb.pri === 0 ? 600 : 500} ${fs.toFixed(1)}px 'IBM Plex Sans', system-ui, sans-serif`; let txt = tx(n.t); if (txt.length > 44 && Lb.pri > 0) txt = txt.slice(0, 42) + '…'; const x = Lb.p.sx + Lb.r + 6, y = Lb.p.sy + fs * 0.34; const bw = ctx.measureText(txt).width, bx = [x - 2, y - fs, x + bw + 2, y + fs * 0.35]; if (Lb.pri > 0 && hit(bx, boxes)) return; boxes.push(bx);
      ctx.globalAlpha = clamp(Lb.pri >= 2 ? Lb.a : Math.max(Lb.a, 0.8), 0, 1); ctx.lineWidth = 3.5; ctx.strokeStyle = C.bg; ctx.strokeText(txt, x, y); ctx.fillStyle = C.ink; ctx.fillText(txt, x, y); });
    ctx.globalAlpha = 1;
  }
  function frame(t) {
    if (S.anim) { const k = clamp((t - S.anim.t0) / 650, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; ['tx', 'ty', 'tz', 'dist'].forEach(p => { S.cam[p] = S.anim.from[p] + (S.anim.to[p] - S.anim.from[p]) * e; }); if (k >= 1) S.anim = null; }
    else if (!reduced && !S.drag && !S.sel && !S.hover && !S.form && !S.connect && t - S.last > 2500) S.cam.yaw += 0.0011;
    draw(); requestAnimationFrame(frame);
  }
  function pick(x, y) { let best = null, bz = 1e9; S.proj.forEach(p => { if (p.a < 0.12) return; if (Math.hypot(p.sx - x, p.sy - y) < p.r + 7 && p.z < bz) { best = p.id; bz = p.z; } }); return best; }
  function select(id, fly) { S.sel = id; S.req = false; S.form = null; S.confirm = false; S.panelOpen = true; wrap.classList.remove('pclosed'); const n = byId.get(id); if (n && fly) { S.touched = true; glide({ tx: n.x, ty: n.y, tz: n.z, dist: 430 }); } paintPanel(); }
  function sysHome(s) { const at = SYSAT[s] || [0, 0, 0]; const n = FK.filter(k => FIELDS[k].sys === s).length; return { tx: at[0], ty: at[1] + 20, tz: at[2], dist: S.home * Math.max(0.7, Math.min(2.6, (SYSR[s] || 300) / 400)) }; }
  function reset() { S.sel = null; S.req = false; S.form = null; S.confirm = false; setConnect(null); S.touched = true; fit(); glide(sysHome(S.sys)); paintPanel(); }

  /* ---------- panel + controls ---------- */
  const dot = f => `<i style="background:${fcol(f)}"></i>`;
  const canEdit = () => store.mode !== 'wait';
  function setConnect(id) { S.connect = id; const hn = $('hint'); hn.hidden = !id; hn.textContent = id ? L().pick : ''; }
  const fieldOpts = cur => FK.map(f => `<option value="${f}" ${f === cur ? 'selected' : ''}>${E(sysName(FIELDS[f].sys))} · ${E(FIELDS[f][lang])}</option>`).join('');
  function formHtml() {
    const t = L(), F = S.form;
    if (F.type === 'link') { const a = byId.get(F.a), b = byId.get(F.b); if (!a || !b) { S.form = null; return null; }
      return `<div class="strip"><span class="label">${t.newlink}</span><span></span></div>
        <div class="lk" style="cursor:default"><span class="lt">${dot(a.f)}${E(tx(a.t))}</span></div><div class="lk" style="cursor:default"><span class="lt">${dot(b.f)}${E(tx(b.t))}</span></div>
        <div class="form" style="margin-top:12px"><label>${t.why}<textarea id="f-why" maxlength="600"></textarea></label><div class="acts"><button class="btn pri" data-act="saveLink">${t.save}</button><button class="btn" data-act="cancel">${t.cancel}</button></div></div>`; }
    const n = F.type === 'edit' ? byId.get(F.id) : null; if (F.type === 'edit' && !n) { S.form = null; return null; }
    const sel = F.type === 'new' && S.sel ? byId.get(S.sel) : null;
    return `<div class="strip"><span class="label">${F.type === 'edit' ? t.editidea : t.newidea}</span><span></span></div>
      <div class="form"><label>${t.ftitle}<input type="text" id="f-title" maxlength="200" value="${n ? E(tx(n.t)) : ''}"></label>
      <label>${t.fcluster}<select id="f-field">${fieldOpts(n ? n.f : sel ? sel.f : (FK.find(k => FIELDS[k].sys === S.sys) || FK[0]))}</select></label>
      <label>${t.ftext}<textarea id="f-text" maxlength="4000">${n ? E(tx(n.s)) : ''}</textarea></label>
      ${sel ? `<label class="chk"><input type="checkbox" id="f-link" checked> ${t.linkto}: ${E(tx(sel.t))}</label>` : ''}
      <div class="acts"><button class="btn pri" data-act="saveIdea">${t.save}</button><button class="btn" data-act="cancel">${t.cancel}</button></div></div>`;
  }
  function paintPanel() {
    const t = L();
    if (S.form) { const f = formHtml(); if (f) { panel.innerHTML = f; const first = panel.querySelector('#f-title, #f-why'); if (first) first.focus(); return; } }
    if (S.req) { const keep = $('f-req') ? $('f-req').value : '', kk = $('f-kind') ? $('f-kind').value : 'design', had = document.activeElement && document.activeElement.id === 'f-req'; const on = store.mode === 'db';
      const KN = { design: t.kdesign, feature: t.kfeature, other: t.kother }, SN = { open: t.sopen, done: t.sdone, question: t.squestion };
      panel.innerHTML = `<div class="strip"><span class="label">${t.reqs}</span><span><button data-act="back">${t.back}</button> · <button data-act="hide">${t.hide}</button></span></div>
        <p class="sum">${E(t.reqintro)}</p>
        <div class="form"><label>${t.fkind}<select id="f-kind">${Object.keys(KN).map(k => `<option value="${k}" ${k === kk ? 'selected' : ''}>${KN[k]}</option>`).join('')}</select></label>
        <label>${t.freq}<textarea id="f-req" maxlength="2000"></textarea></label>
        <div class="acts"><button class="btn pri" data-act="sendReq" ${on ? '' : 'disabled'}>${t.send}</button></div>${on ? '' : `<p class="meta">${E(t.reqlocal)}</p>`}</div>
        <div style="margin-top:10px">${REQ.length ? REQ.map(r => `<div class="req"><div class="top"><span><span class="pill ${r.status === 'open' ? 'open' : ''}">${SN[r.status] || SN.open}</span> <span class="meta">${E(KN[r.kind] || KN.other)} · ${E(r.at.slice(0, 10))}</span></span><button class="x" data-act="delReq" data-key="${E(r.id)}" title="${t.delreq}" aria-label="${t.delreq}">×</button></div><p>${E(r.text)}</p>${r.reply ? `<div class="reply"><span class="label">${t.answer}</span><p>${E(r.reply)}</p></div>` : ''}</div>`).join('') : `<p class="meta">${t.noreq}</p>`}</div>`;
      $('f-req').value = keep; if (had) $('f-req').focus(); return; }
    if (S.sel && !byId.has(S.sel)) S.sel = null;
    if (!S.sel) {
      const cnt = f => NODES.filter(n => n.f === f).length;
      const keepB = $('f-backup') && document.activeElement === $('f-backup') ? $('f-backup').value : null;
      panel.innerHTML = `<div class="strip"><span class="label">${t.map}</span><button data-act="hide">${t.hide}</button></div>
        <p class="sum">${E(t.intro)}</p>
        <div class="form"><label>${t.mapname}<input type="text" id="f-name" maxlength="40" value="${E(str(OV.meta.name && OV.meta.name.v, 40))}"></label></div>
        <label style="display:${S.sys === 'me' ? 'none' : 'flex'};flex-direction:column;gap:4px;font-size:12.5px;color:var(--mute);margin-top:8px">${t.sysname}<input type="text" id="f-sys" maxlength="40" value="${E(OV.systems[S.sys] ? OV.systems[S.sys].name : '')}" style="border:1px solid var(--line2);background:var(--bg);color:var(--ink);border-radius:4px;padding:6px 8px;font:inherit"></label>
        <div class="label sec">${t.topics} · ${E(sysName(S.sys))}</div>${FK.filter(f => FIELDS[f].sys === S.sys).map(f => `<div class="lkrow"><span class="lk" style="cursor:default"><span class="lt">${dot(f)}<input type="text" class="tname" data-f="${E(f)}" maxlength="60" value="${E(FIELDS[f].en)}" aria-label="${t.rename}"> <span class="meta">${cnt(f)}</span></span></span>${cnt(f) ? '' : `<button class="x" data-act="delTopic" data-key="${E(f)}" title="${t.deltopic}" aria-label="${t.deltopic}">×</button>`}</div>`).join('')}
        <div class="acts" style="margin-top:10px"><button class="btn" data-act="addTopic">${t.addtopic}</button></div>
        <div class="label sec">${t.backup}</div><p class="meta">${E(t.backuptip)}</p>
        <div class="form"><textarea id="f-backup" style="min-height:70px;font-family:var(--mono);font-size:11px" spellcheck="false"></textarea><div class="acts"><button class="btn" data-act="copyBackup">${t.copy}</button><button class="btn" data-act="loadBackup">${t.load}</button><span class="meta" id="bmsg" style="align-self:center"></span></div></div>`;
      $('f-backup').value = keepB !== null ? keepB : JSON.stringify(OV);
      return;
    }
    const n = byId.get(S.sel); const col = fcol(n.f); const ok = canEdit() ? '' : 'disabled';
    const cross = n.links.filter(e => e.why || e.cross), same = n.links.filter(e => !e.why && !e.cross);
    const row = e => { const o = e.a === n ? e.b : e.a; return `<div class="lkrow"><button class="lk" data-id="${E(o.id)}"><span class="lt">${dot(o.f)}${E(tx(o.t))}</span>${e.why ? `<span class="why">${E(tx(e.why))}</span>` : ''}</button><button class="x" data-act="unlink" data-key="${E(e.key)}" title="${t.unlink}" aria-label="${t.unlink}" ${ok}>×</button></div>`; };
    panel.innerHTML = `<div class="strip"><span class="tag" style="color:${col}">${dot(n.f)}${E(FIELDS[n.f][lang])}</span><span><button data-act="back">${t.back}</button> · <button data-act="hide">${t.hide}</button></span></div>
      <h2 class="ptitle">${E(tx(n.t))}</h2><p class="sum" style="white-space:pre-wrap">${E(tx(n.s))}</p>
      <div class="acts">${S.confirm ? `<span class="meta" style="align-self:center">${t.sure}</span><button class="btn pri" data-act="delYes">${t.yes}</button><button class="btn" data-act="cancel">${t.cancel}</button>` : `<button class="btn" data-act="connect" ${ok}>${t.connect}</button><button class="btn" data-act="edit" ${ok}>${t.edit}</button><button class="btn" data-act="del" ${ok}>${t.del}</button>`}</div>
      ${n.q.length ? `<div class="label sec">${t.words}</div>` + n.q.map(q => `<div class="q" style="--qc:${col}"><p class="o" lang="lt">${E(q[0])}</p>${lang === 'en' ? `<p class="g">${E(q[1])}</p>` : ''}<p class="s">${E(srcName(q[2]))}</p></div>`).join('') : ''}
      ${cross.length ? `<div class="label sec">${t.conn}</div>${cross.map(row).join('')}` : ''}
      ${same.length ? `<div class="label sec">${t.same}</div>${same.map(row).join('')}` : ''}`;
    panel.scrollTop = 0;
  }
  /* ---------- saving her changes ---------- */
  function persist(kind, id, data) {
    if (data) OV[kind][id] = data; else delete OV[kind][id];
    rebuild();
    if (store.mode === 'db') { const ref = store.db.collection(kind).doc(id); (data ? ref.set(data) : ref.delete()).then(() => { if (store.failed) { store.failed = false; paintBar(); } }).catch(() => { store.failed = true; paintBar(); }); }
    else ls.set('mm-ov', JSON.stringify(OV));
  }
  const uid = () => 'u' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  function saveIdea() {
    const F = S.form, title = $('f-title').value.trim().slice(0, 200), text = $('f-text').value.trim().slice(0, 4000), f = FIELDS[$('f-field').value] ? $('f-field').value : FK[0]; if (!title) { $('f-title').focus(); return; }
    const li = lang === 'lt' ? 1 : 0;
    if (F.type === 'edit') { const n = byId.get(F.id); if (!n) return; const t = n.t.slice(), s = n.s.slice(); if (n.mine) { t[0] = t[1] = title; s[0] = s[1] = text; } else { t[li] = title; s[li] = text; } const d = { f, t, s }; if (n.mine && OV.ideas[n.id] && OV.ideas[n.id].near) d.near = OV.ideas[n.id].near; S.form = null; persist('ideas', n.id, d); paintBar(); paintPanel(); return; }
    const id = uid(), link = $('f-link') && $('f-link').checked && S.sel, from = S.sel; const d = { f, t: [title, title], s: [text, text] }; if (from) d.near = from;
    S.form = null; persist('ideas', id, d); if (link) persist('links', lkey(from, id), { a: from, b: id, why: '' }); paintBar(); select(id, true);
  }
  function saveLink() { const F = S.form; const why = $('f-why').value.trim().slice(0, 600); S.form = null; persist('links', lkey(F.a, F.b), { a: F.a, b: F.b, why }); paintBar(); select(F.a, false); }
  function removeLink(key) { const e = EDGES.find(x => x.key === key); if (!e) return; if (e.mine) persist('links', key, null); else persist('links', key, { a: e.a.id, b: e.b.id, del: true }); paintBar(); paintPanel(); }
  function removeIdea(id) { const n = byId.get(id); if (!n) return; S.sel = null; S.confirm = false; if (n.mine) persist('ideas', id, null); else persist('ideas', id, { del: true }); paintBar(); paintPanel(); }
  function restoreAll() { Object.keys(OV.ideas).filter(id => OV.ideas[id] && OV.ideas[id].del).forEach(id => persist('ideas', id, null)); Object.keys(OV.links).filter(k => OV.links[k] && OV.links[k].del).forEach(k => persist('links', k, null)); paintBar(); paintPanel(); }
  function sendReq() { const text = $('f-req').value.trim().slice(0, 2000); if (!text || store.mode !== 'db') { $('f-req').focus(); return; } const kind = ['design', 'feature', 'other'].includes($('f-kind').value) ? $('f-kind').value : 'other'; $('f-req').value = '';
    store.db.collection('requests').doc(uid()).set({ text, kind, status: 'open', at: new Date().toISOString(), reply: '' }).catch(() => { store.failed = true; paintBar(); }); }
  function openStore() {
    let ok = false; try { const j = JSON.parse(ls.get('mm-ov', '') || 'null'); if (j && j.ideas && j.links && j.fields) { OV.ideas = j.ideas; OV.links = j.links; OV.fields = j.fields; OV.meta = j.meta || {}; OV.systems = j.systems || {}; ok = Object.keys(j.fields).some(k => !j.fields[k].sys || j.fields[k].sys === 'me'); } } catch (e) {}
    if (!OV.systems.me) OV.systems.me = { name: '', n: 0 };
    if (!ok) { const t = L(); for (let i = 0; i < 6; i++) { const f = 'f' + (i + 1); OV.fields[f] = { name: t.topicn + ' ' + (i + 1), c: i, n: i + 1, sys: 'me' }; const a = f + 'a', b = f + 'b'; OV.ideas[a] = { f, t: [t.emptyidea, t.emptyidea], s: [t.emptytext, t.emptytext] }; OV.ideas[b] = { f, t: [t.emptyidea, t.emptyidea], s: [t.emptytext, t.emptytext] }; OV.links[lkey(a, b)] = { a, b, why: '' }; } }
    store.mode = 'local'; ls.set('mm-ov', JSON.stringify(OV)); rebuild(); { let al = 1; for (let i = 0; i < 260; i++) { tick(al); al *= 0.99; } } const h0 = sysHome('me'); Object.assign(S.cam, h0); S.touched = true; paintBar(); paintPanel();
  }
  function paintBar() {
    const t = L(); document.documentElement.lang = lang;
    $('count').textContent = t.count(NODES.length, EDGES.length); $('search').placeholder = t.search; $('help').textContent = t.help; $('toggle').textContent = t.panel; $('addbtn').textContent = t.add; $('mapname').textContent = (str(OV.meta.name && OV.meta.name.v, 40) || t.map).toUpperCase(); document.title = str(OV.meta.name && OV.meta.name.v, 40) || t.map; $('addbtn').disabled = !canEdit(); { const o = REQ.filter(r => r.status !== 'done').length; $('reqbtn').textContent = t.reqs + (o ? ' (' + o + ')' : ''); } const st = $('status'); st.textContent = store.failed ? t.failed : store.mode === 'db' ? t.shared : store.mode === 'local' ? t.local : t.wait; st.classList.toggle('bad', store.failed); if (S.connect) $('hint').textContent = t.pick;
    $('slist').innerHTML = NODES.map(n => `<option value="${E(tx(n.t))}"></option>`).join('');
    document.querySelectorAll('#langseg button').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
    $('srcseg').innerHTML = ['all'].map(k => `<button data-src="${k}" class="${S.src === k ? 'on' : ''}">${t[k]}</button>`).join('');
    $('themeseg').innerHTML = ['light', 'dark'].map(k => `<button data-theme-set="${k}" class="${(k === 'dark') === C.dark ? 'on' : ''}" aria-pressed="${(k === 'dark') === C.dark}">${t[k]}</button>`).join('');
    $('syschips').innerHTML = SK.map(s => `<button class="chip sys ${s === S.sys ? 'cur' : ''}" data-sys="${E(s)}">${E(sysName(s))}<em>${NODES.filter(n => FIELDS[n.f] && FIELDS[n.f].sys === s).length}</em></button>`).join('') + `<button class="chip" data-sys="+">${t.addsys}</button>`;
    $('chips').innerHTML = FK.filter(f => FIELDS[f].sys === S.sys).map(f => `<button class="chip ${S.hidden[f] ? 'off' : ''}" data-f="${f}">${dot(f)}${E(FIELDS[f][lang])}<em>${NODES.filter(n => n.f === f).length}</em></button>`).join('');
  }
  panel.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const a = b.dataset.act;
    if (b.dataset.id && !a) select(b.dataset.id, true); else if (a === 'back') reset(); else if (a === 'hide') { S.panelOpen = false; wrap.classList.add('pclosed'); }
    else if (a === 'connect') { setConnect(S.sel); } else if (a === 'edit') { S.form = { type: 'edit', id: S.sel }; paintPanel(); }
    else if (a === 'del') { S.confirm = true; paintPanel(); } else if (a === 'delYes') removeIdea(S.sel);
    else if (a === 'cancel') { S.form = null; S.confirm = false; setConnect(null); paintPanel(); }
    else if (a === 'saveIdea') saveIdea(); else if (a === 'saveLink') saveLink(); else if (a === 'unlink') removeLink(b.dataset.key); else if (a === 'restore') restoreAll();
    else if (a === 'addTopic') { const ns = Object.keys(OV.fields).map(k => OV.fields[k].n || 0); const n = (ns.length ? Math.max.apply(null, ns) : 0) + 1; persist('fields', uid(), { name: L().newtopic, c: (n - 1) % PALETTE.length, n, sys: S.sys }); paintBar(); paintPanel(); }
    else if (a === 'delTopic') { if (!NODES.some(n => n.f === b.dataset.key) && FK.filter(k => FIELDS[k].sys === S.sys).length > 1) { persist('fields', b.dataset.key, null); paintBar(); paintPanel(); } }
    else if (a === 'copyBackup') { const v = JSON.stringify(OV); $('f-backup').value = v; $('f-backup').select(); const done = () => { $('bmsg').textContent = L().copied; }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(done).catch(() => {}); }
    else if (a === 'loadBackup') { try { const j = JSON.parse($('f-backup').value); if (!j || typeof j.ideas !== 'object' || typeof j.links !== 'object' || typeof j.fields !== 'object' || !Object.keys(j.fields).length) throw 0; OV.ideas = j.ideas; OV.links = j.links; OV.fields = j.fields; OV.systems = j.systems && typeof j.systems === 'object' ? j.systems : {}; OV.meta = j.meta && typeof j.meta === 'object' ? j.meta : {}; ls.set('mm-ov', JSON.stringify(OV)); rebuild(); paintBar(); paintPanel(); } catch (e) { $('bmsg').textContent = L().badjson; } } else if (a === 'sendReq') sendReq(); else if (a === 'delReq' && store.mode === 'db') store.db.collection('requests').doc(b.dataset.key).delete().catch(() => {}); });
  $('reqbtn').addEventListener('click', () => { setConnect(null); S.form = null; S.sel = null; S.req = true; S.panelOpen = true; wrap.classList.remove('pclosed'); paintPanel(); });
  panel.addEventListener('change', e => { const el = e.target; if (el.classList.contains('tname')) { const f = el.dataset.f, v = el.value.trim().slice(0, 60); if (v && OV.fields[f]) { persist('fields', f, Object.assign({}, OV.fields[f], { name: v })); paintBar(); } } else if (el.id === 'f-sys' && OV.systems[S.sys]) { persist('systems', S.sys, Object.assign({}, OV.systems[S.sys], { name: el.value.trim().slice(0, 40) })); paintBar(); } else if (el.id === 'f-name') { persist('meta', 'name', { v: el.value.trim().slice(0, 40) }); paintBar(); } });
  $('addbtn').addEventListener('click', () => { if (!canEdit()) return; setConnect(null); S.req = false; S.form = { type: 'new' }; S.panelOpen = true; wrap.classList.remove('pclosed'); paintPanel(); });
  $('toggle').addEventListener('click', () => { S.panelOpen = true; wrap.classList.remove('pclosed'); });
  $('langseg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; lang = b.dataset.lang; ls.set('va-lang', lang); paintBar(); paintPanel(); });
  $('themeseg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const v = b.dataset.themeSet; ls.set('mm-theme', v); document.documentElement.setAttribute('data-theme', v); });
  $('srcseg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.src = b.dataset.src; paintBar(); });
  $('syschips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; let s = b.dataset.sys; if (s === '+') { s = uid(); const ns = SK.map(k => OV.systems[k].n || 0); const n = Math.max.apply(null, ns.concat([0])) + 1; persist('systems', s, { name: L().newsys, n }); const f = uid(); persist('fields', f, { name: L().topicn + ' 1', c: n % PALETTE.length, n: Date.now() % 1e9, sys: s }); persist('ideas', uid(), { f, t: [L().emptyidea, L().emptyidea], s: [L().emptytext, L().emptytext] }); } S.sys = s; S.sel = null; S.form = null; paintBar(); paintPanel(); S.touched = true; glide(sysHome(s)); });
  $('chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const f = b.dataset.f; S.hidden[f] = !S.hidden[f]; if (S.sel && S.hidden[byId.get(S.sel).f]) { S.sel = null; paintPanel(); } paintBar(); });
  $('search').addEventListener('change', () => { const v = $('search').value.trim().toLowerCase(); if (!v) return; const m = n => (n.t[0] + ' ' + n.t[1]).toLowerCase(); const hit = NODES.find(n => n.t[0].toLowerCase() === v || n.t[1].toLowerCase() === v) || NODES.find(n => m(n).includes(v)) || NODES.find(n => (n.s[0] + n.s[1]).toLowerCase().includes(v)); if (hit) { S.hidden[hit.f] = false; paintBar(); select(hit.id, true); $('search').value = ''; $('search').blur(); } });

  /* ---------- pointer ---------- */
  const ptr = new Map(); let down = null, moved = 0, pinch0 = 0;
  const loc = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); down = { b: e.button, shift: e.shiftKey }; moved = 0; S.drag = true; S.anim = null; S.last = performance.now(); if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); } });
  cv.addEventListener('pointermove', e => { S.last = performance.now(); if (!ptr.has(e.pointerId)) { const [x, y] = loc(e); S.mx = x; S.my = y; const h = pick(x, y); S.hover = h; cv.style.cursor = h ? 'pointer' : 'grab'; return; }
    const p = ptr.get(e.pointerId); const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) { S.cam.dist = clamp(S.cam.dist + (pinch0 - d) * 4, 160, 9000); S.touched = true; } pinch0 = d; return; }
    if (down && (down.b === 2 || down.shift || e.shiftKey)) { pan(dx, dy); S.touched = true; } else { S.cam.yaw -= dx * 0.005; S.cam.pitch = clamp(S.cam.pitch + dy * 0.004, -1.4, 1.4); } });
  const up = e => { ptr.delete(e.pointerId); if (ptr.size < 2) pinch0 = 0; if (ptr.size) return; S.drag = false; if (down && moved < 6) { const [x, y] = loc(e); const h = pick(x, y); if (h && S.connect && h !== S.connect) { S.form = { type: 'link', a: S.connect, b: h }; setConnect(null); S.panelOpen = true; wrap.classList.remove('pclosed'); paintPanel(); } else if (h && !S.connect) select(h, true); } down = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { if (!ptr.size) S.hover = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); S.anim = null; S.touched = true; S.last = performance.now(); S.cam.dist = clamp(S.cam.dist + e.deltaY * 1.4, 160, 9000); }, { passive: false });
  cv.addEventListener('dblclick', e => { const [x, y] = loc(e); if (!pick(x, y)) reset(); });
  window.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (S.connect || S.form || S.confirm) { S.form = null; S.confirm = false; setConnect(null); paintPanel(); } else if (S.sel) reset(); });

  { const st = ls.get('mm-theme', ''); if (st === 'light' || st === 'dark') document.documentElement.setAttribute('data-theme', st); }
  colors(); new MutationObserver(() => { colors(); paintBar(); paintPanel(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { colors(); paintBar(); paintPanel(); });
  if (!S.panelOpen) wrap.classList.add('pclosed');
  paintBar(); paintPanel(); new ResizeObserver(size).observe(wrap); size();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {});
  openStore();
  requestAnimationFrame(frame);
})();
