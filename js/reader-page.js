/* Venture Art - Readings page (reader.html). Moved out of the HTML so the Content Security Policy can forbid inline scripts. */
(function () {
  const T = {
    en: { drop: 'Drop PDF files here', pick: 'Choose PDFs', count: n => n + ' readings', note: 'Your PDFs are stored in this browser on this computer. They are not uploaded anywhere and are not part of the backup file, so keep the original files.', back: '← Shelf', ruler: 'Reading ruler', text: 'Easy-read text', pages: 'Page view', notext: 'This PDF has no usable text (it is a scan), so only the page view is available.', page: (a, b) => `page ${a} of ${b}`, del: 'Remove', tints: ['White paper', 'Grey paper', 'Green-grey paper', 'Blue-grey paper', 'Dark'], nolib: 'The PDF viewer could not load. Check the internet connection and reload.', full: 'Not enough space in this browser to keep that file.' },
    lt: { drop: 'Numesk PDF failus čia', pick: 'Pasirinkti PDF', count: n => n + ' skaitiniai', note: 'Tavo PDF failai saugomi šioje naršyklėje, šiame kompiuteryje. Jie niekur neįkeliami ir neįeina į atsarginės kopijos failą, todėl pasilik originalius failus.', back: '← Lentyna', ruler: 'Skaitymo liniuotė', text: 'Lengvas tekstas', pages: 'Puslapių vaizdas', notext: 'Šiame PDF nėra naudojamo teksto (tai skenuotas failas), todėl galimas tik puslapių vaizdas.', page: (a, b) => `${a} puslapis iš ${b}`, del: 'Pašalinti', tints: ['Baltas popierius', 'Pilkas popierius', 'Žalsvai pilkas popierius', 'Melsvai pilkas popierius', 'Tamsus'], nolib: 'Nepavyko įkelti PDF peržiūros. Patikrink interneto ryšį ir perkrauk.', full: 'Šioje naršyklėje nebėra vietos šiam failui.' }
  };
  let lang = 'en'; try { if (localStorage.getItem('va-lang') === 'lt') lang = 'lt'; } catch (e) {}
  const t = T[lang]; document.documentElement.lang = lang; const $ = id => document.getElementById(id);
  const E = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pref = { get(k, d) { try { const v = localStorage.getItem('va-rd-' + k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('va-rd-' + k, v); } catch (e) {} } };
  $('dropmsg').textContent = t.drop; $('pick').textContent = t.pick; $('note').textContent = t.note; $('back').textContent = t.back; $('rul').textContent = t.ruler;
  $('tint').innerHTML = ['', 'grey', 'green', 'blue', 'dark'].map((v, i) => `<option value="${v}">${t.tints[i]}</option>`).join('');

  /* ---------- storage: IndexedDB, one record per file ---------- */
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('va-reader', 1); r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const x = d.transaction('files', mode); const rq = fn(x.objectStore('files')); x.oncomplete = () => res(rq && rq.result); x.onerror = x.onabort = () => rej(x.error); }); };
  const all = () => tx('readonly', s => s.getAll());
  let FILES = [];
  async function refresh() { try { FILES = (await all()).sort((a, b) => (b.added || 0) - (a.added || 0)); } catch (e) { FILES = []; }
    $('count').textContent = t.count(FILES.length);
    $('list').innerHTML = FILES.map(f => `<div class="file"><div class="t" data-open="${E(f.id)}" tabindex="0"><b>${E(f.name)}</b><span class="meta">${(f.size / 1048576).toFixed(1)} MB${f.pages ? ' · ' + t.page(f.page || 1, f.pages) : ''}</span></div><button class="btn" data-del="${E(f.id)}">${t.del}</button></div>`).join(''); }
  async function addFiles(list) { for (const file of Array.from(list)) { if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) continue; const data = await file.arrayBuffer(); try { await tx('readwrite', s => s.put({ id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: file.name.replace(/\.pdf$/i, ''), size: file.size, added: Date.now(), data, page: 1 })); } catch (e) { $('dropmsg').textContent = t.full; } } refresh(); }
  $('fin').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
  const drop = $('drop'); ['dragover', 'dragenter'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); })); document.addEventListener('dragleave', () => drop.classList.remove('over'));
  document.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });
  $('list').addEventListener('click', async e => { const d = e.target.closest('[data-del]'); if (d) { await tx('readwrite', s => s.delete(d.dataset.del)); refresh(); return; } const o = e.target.closest('[data-open]'); if (o) open(o.dataset.open); });
  $('list').addEventListener('keydown', e => { if (e.key === 'Enter') { const o = e.target.closest('[data-open]'); if (o) open(o.dataset.open); } });

  /* ---------- reader ---------- */
  const R = { f: null, pdf: null, scale: Number(pref.get('zoom', '1')) || 1, mode: 'pages', text: null, obs: null, saveT: 0 };
  async function open(id) {
    if (!window.pdfjsLib) await new Promise(r => { window.addEventListener('pdfjs-ready', r, { once: true }); setTimeout(r, 8000); }); // pdf.js loads as a module, a moment after the page
    if (!window.pdfjsLib) { $('dropmsg').textContent = t.nolib; return; }
    const f = FILES.find(x => x.id === id); if (!f) return; R.f = f; R.text = null; R.mode = 'pages';
    $('shelf').style.display = 'none'; $('reader').style.display = 'flex'; $('title').textContent = f.name; $('pages').innerHTML = ''; $('text').style.display = 'none'; $('pages').style.display = '';
    R.pdf = await pdfjsLib.getDocument({ data: f.data.slice(0) }).promise; f.pages = R.pdf.numPages;
    $('tint').value = pref.get('tint', ''); applyTint(); await layout(); const el = $('pages').children[(f.page || 1) - 1]; if (el) el.scrollIntoView();
    checkText();
  }
  async function layout() {
    const host = $('pages'); host.innerHTML = ''; if (R.obs) R.obs.disconnect();
    const p1 = await R.pdf.getPage(1); const v1 = p1.getViewport({ scale: 1 }); const w = Math.min($('view').clientWidth - 28, 900) * R.scale; const ratio = v1.height / v1.width;
    R.obs = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) paint(en.target); }), { root: $('view'), rootMargin: '600px 0px' });
    for (let i = 1; i <= R.pdf.numPages; i++) { const d = document.createElement('div'); d.className = 'pg'; d.dataset.n = i; d.style.width = w + 'px'; d.style.height = Math.round(w * ratio) + 'px'; host.appendChild(d); R.obs.observe(d); }
  }
  async function paint(d) { if (d.dataset.done) return; d.dataset.done = '1'; const page = await R.pdf.getPage(Number(d.dataset.n)); const w = parseFloat(d.style.width); const base = page.getViewport({ scale: 1 }); const dpr = Math.min(window.devicePixelRatio || 1, 2); const vp = page.getViewport({ scale: w / base.width * dpr }); d.style.height = Math.round(w * base.height / base.width) + 'px'; const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; d.appendChild(c); await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; }
  function curPage() { const v = $('view'), mid = v.scrollTop + v.clientHeight / 3; let n = 1; Array.from($('pages').children).some(d => { if (d.offsetTop + d.offsetHeight > mid) { n = Number(d.dataset.n); return true; } return false; }); return n; }
  $('view').addEventListener('scroll', () => { if (!R.f || R.mode !== 'pages') return; const n = curPage(); $('pos').textContent = t.page(n, R.f.pages); clearTimeout(R.saveT); R.saveT = setTimeout(() => { R.f.page = n; tx('readwrite', s => s.put(R.f)).catch(() => {}); }, 800); });
  /* easy-read text: offered only when the PDF really carries text */
  async function checkText() { const b = $('txt'); b.disabled = true; b.textContent = t.text; b.title = ''; let chars = 0; const n = Math.min(R.pdf.numPages, 4);
    for (let i = 1; i <= n; i++) { const tc = await (await R.pdf.getPage(i)).getTextContent(); chars += tc.items.reduce((a, it) => a + (it.str || '').length, 0); }
    if (chars / n > 350) b.disabled = false; else b.title = t.notext; }
  async function buildText() { if (R.text) return; const out = [];
    for (let i = 1; i <= R.pdf.numPages; i++) { const tc = await (await R.pdf.getPage(i)).getTextContent(); let lines = [], cur = '', lastY = null, lastH = 12; const paras = [];
      tc.items.forEach(it => { const y = it.transform[5], h = it.height || lastH; if (lastY !== null && Math.abs(y - lastY) > h * 0.6) { lines.push({ s: cur, gap: Math.abs(y - lastY), h: lastH }); cur = ''; } cur += it.str; if (it.hasEOL) cur += ' '; lastY = y; lastH = h || lastH; }); if (cur.trim()) lines.push({ s: cur, gap: 0, h: lastH });
      let p = ''; lines.forEach(l => { const s = l.s.trim(); if (!s) return; p += (p ? (/-$/.test(p) ? '' : ' ') : '') + (/-$/.test(p) ? s : s); if (/-$/.test(p) && !/\s-$/.test(p)) p = p.slice(0, -1) + ''; if (l.gap > l.h * 1.9) { paras.push(p); p = ''; } }); if (p) paras.push(p);
      out.push(`<div class="pn">${i}</div>` + paras.map(x => `<p>${E(x.replace(/\s+/g, ' '))}</p>`).join('')); }
    R.text = out.join(''); }
  $('txt').addEventListener('click', async () => { if (R.mode === 'pages') { await buildText(); $('text').innerHTML = R.text; $('text').style.display = 'block'; $('pages').style.display = 'none'; R.mode = 'text'; $('txt').textContent = t.pages; $('text').style.fontSize = Math.round(18 * R.scale) + 'px'; } else { $('text').style.display = 'none'; $('pages').style.display = ''; R.mode = 'pages'; $('txt').textContent = t.text; } $('view').scrollTop = 0; });
  const zoom = k => { R.scale = Math.max(0.6, Math.min(2.2, R.scale * k)); pref.set('zoom', String(R.scale)); if (R.mode === 'text') $('text').style.fontSize = Math.round(18 * R.scale) + 'px'; else { const n = curPage(); layout().then(() => { const el = $('pages').children[n - 1]; if (el) el.scrollIntoView(); }); } };
  $('zi').addEventListener('click', () => zoom(1.15)); $('zo').addEventListener('click', () => zoom(1 / 1.15));
  function applyTint() { const v = $('tint').value; $('view').className = v ? 't-' + v : ''; }
  $('tint').addEventListener('change', () => { pref.set('tint', $('tint').value); applyTint(); });
  let ruler = false; $('rul').addEventListener('click', () => { ruler = !ruler; $('rul').classList.toggle('on', ruler); $('ruler').style.display = ruler ? 'block' : 'none'; });
  document.addEventListener('mousemove', e => { if (ruler) $('ruler').style.top = (e.clientY - 17) + 'px'; });
  $('back').addEventListener('click', () => { $('reader').style.display = 'none'; $('shelf').style.display = ''; $('ruler').style.display = 'none'; ruler = false; $('rul').classList.remove('on'); if (R.obs) R.obs.disconnect(); $('pages').innerHTML = ''; R.pdf = null; refresh(); });
  refresh();
})();
