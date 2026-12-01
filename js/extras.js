/* Venture - round 2: quotes + clipping, gap finder, buffers, if-then cues, grade calculator, people, highlights resurfacing,
   kitchen stock + cook mode + import, wishlist price watch, weekly Synod jobs, backlinks, year in pixels, Sazed brief + quiz */
(function (KV) {
  const E = KV.esc, pad = n => String(n).padStart(2, '0');
  const today = () => KV.today();
  const nowM = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const hrs = m => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? pad(m % 60) : ''}` : `${m}m`;
  KV.openAdds = KV.openAdds || {};

  /* ---------- Claude in the page (sample) ---------- */
  KV.sampleText = async function (prompt, onText) {
    const sample = window.claude && window.claude.use ? await window.claude.use('sample').catch(() => null) : null;
    if (!sample) throw Object.assign(new Error('offline'), { code: 'offline' });
    const r = await Promise.race([sample(prompt, { cache: false, onText: onText ? ({ text }) => onText(text) : undefined }), new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'timeout' })), 120000))]); return r.text;
  };
  const sazedPrompt = body => `You are ${KV.names.assistant}, the assistant inside ${KV.names.system}, the user's personal uni + life system. Plain prose, no em dashes. Use only the data given; do not invent data.\n\n${body}`;

  /* ---------- buffers, gaps, cues ---------- */
  KV.bufferMin = () => { const st = KV.doc('settings/app'); return st.bufferMin != null && st.bufferMin !== '' ? Number(st.bufferMin) : 15; };
  KV.freeGaps = function (ymd, fromM, toM) {
    const b = KV.bufferMin(); const busy = KV.eventsOn(ymd).map(e => [KV.mins(e.start) - b, KV.mins(e.end) + b]).sort((a, c) => a[0] - c[0]);
    const gaps = []; let cur = fromM;
    busy.forEach(([s, e]) => { if (e <= cur) return; if (s > cur) gaps.push([cur, Math.min(s, toM)]); cur = Math.max(cur, e); });
    if (cur < toM) gaps.push([cur, toM]);
    return gaps.filter(([s, e]) => e - s >= 25);
  };
  KV.gapLine = function () {
    const n = nowM(); const from = Math.max(n, 8 * 60); if (from >= 23 * 60) return '';
    const g = KV.freeGaps(today(), Math.ceil(from / 5) * 5, 23 * 60)[0]; if (!g) return `<div class="label" style="margin-top:6px">Free time</div><div class="meta">No free gap left today.</div>`;
    const len = g[1] - g[0]; const t0 = today();
    const fits = KV.list('tasks').filter(t => !t.done && t.est && Number(t.est) <= len && (!t.due || t.due <= t0 || t.top === t0)).sort(KV.by(t => (t.hl === t0 ? '0' : t.top === t0 ? '1' : '2') + (t.due || '9999'))).slice(0, 3);
    const noEst = KV.list('tasks').filter(t => !t.done && !t.est && (!t.due || t.due <= t0)).length;
    return `<div class="label" style="margin-top:8px">${g[0] <= n + 5 ? 'Free now' : 'Next free gap'}</div><div style="font-size:15px;font-weight:600">${KV.hm(g[0])}-${KV.hm(g[1])} <span class="meta">${hrs(len)}</span></div>
      <div class="meta">${fits.length ? 'fits: ' + fits.map(t => `<a href="#" data-act="taskOpen" data-id="${t.id}">${E(t.title)}</a> ${KV.fmtEst(Number(t.est))}`).join(' · ') : noEst ? `${noEst} task${noEst > 1 ? 's' : ''} without estimates: add ~45m to see what fits` : 'nothing estimated fits'}</div>`;
  };
  KV.cueLine = function () {
    const n = nowM(); const cues = KV.list('tasks').filter(t => !t.done && t.ifthen && t.cueTime && KV.mins(t.cueTime) >= n - 15 && KV.mins(t.cueTime) <= n + 60);
    return cues.map(t => `<div class="meta" style="margin-top:6px;color:var(--ink)"><span style="color:var(--accent)">Cue ${E(t.cueTime)}</span> · ${E(t.ifthen)} <a href="#" data-act="taskOpen" data-id="${t.id}">▸</a></div>`).join('');
  };

  /* ---------- grade calculator ---------- */
  KV.needCalc = function (c, earned, weighted) {
    const grades = Array.isArray(c.grades) ? c.grades : []; const total = KV.sum(grades, g => Number(g.weight) || 0); const left = grades.filter(g => g.grade == null || g.grade === '');
    const remW = KV.sum(left, g => Number(g.weight) || 0); if (!remW) return '';
    const T = Number(c.target) > 0 && Number(c.target) <= 10 ? Number(c.target) : 8; const need = (T * total / 100 - earned) / (remW / 100);
    const verdict = need > 10 ? `<span style="color:var(--bad)">out of reach (would need ${need.toFixed(1)})</span>` : need <= 1 ? '<span style="color:var(--ok)">already secured</span>' : `<b style="color:var(--ink)">${need.toFixed(1)}</b> average on the remaining ${remW}% (${left.map(g => E(g.name)).join(', ')})`;
    return `<form class="form" data-form="gradeTarget" style="grid-template-columns:auto 1fr;align-items:center;gap:6px"><input type="hidden" name="id" value="${c.id}"><label style="flex-direction:row;align-items:center;gap:6px"><span>Aim</span><input class="in" type="number" name="target" step="0.5" min="1" max="10" value="${T}" style="width:64px;padding:3px 6px"></label><div class="meta">${verdict}</div></form>`;
  };
  KV.forms.gradeTarget = d => { const c = KV.S.col.courses[d.id]; if (c) KV.save('courses', d.id, Object.assign({}, c, { target: Number(d.target) || 8 })); };

  /* ---------- backlinks ---------- */
  const linksIn = body => { const out = []; String(body || '').replace(/\[\[([^\]]{1,120})\]\]/g, (m, x) => { out.push(x.trim()); return m; }); return out; };
  // one index of [[links]] per notes snapshot, not a regex scan of every note for every reading row
  let blIdx = { col: null, m: null };
  KV.backlinks = name => { const n = String(name || '').toLowerCase(); if (!n) return []; const col = KV.S.col.notes; if (blIdx.col !== col || blIdx.rev !== KV.rev) { const m = new Map(); KV.list('notes').forEach(x => new Set(linksIn(x.body).map(l => l.toLowerCase())).forEach(l => { if (!m.has(l)) m.set(l, []); m.get(l).push(x); })); blIdx = { col, m, rev: KV.rev }; } return blIdx.m.get(n) || []; };
  // [[name]] lookups: one index per data revision instead of five list scans per link
  let rsIdx = { rev: -1, m: null };
  function resolve(name) {
    if (rsIdx.rev !== KV.rev || !rsIdx.m) { const m = new Map(); const add = (k, x, t) => { const key = String(t || '').toLowerCase(); if (key && !m.has(key)) m.set(key, { k, id: x.id, t }); };
      KV.list('readings').forEach(x => add('reading', x, x.title)); KV.list('courses').forEach(x => { add('course', x, x.name); if (x.short) { const key = x.short.toLowerCase(); if (!m.has(key)) m.set(key, { k: 'course', id: x.id, t: x.name }); } }); KV.list('tasks').forEach(x => add('task', x, x.title)); KV.list('people').forEach(x => add('person', x, x.name)); KV.list('notes').forEach(x => add('note', x, x.title)); rsIdx = { rev: KV.rev, m }; }
    return rsIdx.m.get(String(name || '').toLowerCase()) || null;
  }
  KV.linkChips = body => { const ls = [...new Set(linksIn(body))]; if (!ls.length) return ''; return `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">${ls.map(l => { const r = resolve(l); return r ? `<a href="#" class="tag" data-act="linkGo" data-k="${r.k}" data-id="${r.id}" style="text-decoration:none">${E(r.k)} · ${E(r.t)}</a>` : `<span class="tag" style="opacity:.5" title="no match yet">${E(l)}</span>`; }).join('')}</div>`; };
  KV.actions.linkGo = el => { const k = el.dataset.k, id = el.dataset.id;
    if (k === 'reading') { const r = KV.S.col.readings[id]; if (r && r.url) KV.actions.readOpen({ dataset: { id } }); else KV.go('readings'); }
    if (k === 'course') { KV.lsSet('courseLast', id); KV.go('course', { course: id }); }
    if (k === 'task') KV.openDetail('task', id);
    if (k === 'person') KV.go('people', { person: id });
    if (k === 'note') KV.go('notes', { note: id }); };

  /* ---------- quotes: clip from the reader, resurface, copy with citation ---------- */
  function citeFor(r) {
    if (!r) return null; const cs = KV.list('citations'); if (r.citation && KV.S.col.citations[r.citation]) return Object.assign({ id: r.citation }, KV.S.col.citations[r.citation]);
    const words = s => String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3);
    const rw = words(r.title); let best = null, bs = 0; cs.forEach(c => { const cw = words(c.title); const sc = rw.filter(w => cw.includes(w)).length; if (sc > bs) { bs = sc; best = c; } });
    return bs >= 2 ? best : null;
  }
  const withPage = (c, page) => { if (!c || !KV.intext) return ''; const t = KV.intext(c); return page ? t.replace(/\)$/, `, p. ${page})`) : t; };
  KV.quoteText = q => { const c = q.citation && KV.S.col.citations[q.citation] ? Object.assign({ id: q.citation }, KV.S.col.citations[q.citation]) : null; return `"${q.text}" ${c ? withPage(c, q.page) : (q.readingTitle ? `(${q.readingTitle}${q.page ? ', p. ' + q.page : ''})` : '')}`.trim(); };

  let clipBar = null, paraBtn = null;
  function ensureClipUi() {
    if (clipBar) return;
    clipBar = document.createElement('div'); clipBar.className = 'clipbar'; clipBar.hidden = true;
    clipBar.innerHTML = '<button type="button" data-clip="quote">Save quote</button><button type="button" data-clip="note">Add to note</button><button type="button" data-clip="both">Both</button>';
    paraBtn = document.createElement('button'); paraBtn.type = 'button'; paraBtn.className = 'parabtn'; paraBtn.hidden = true; paraBtn.title = 'clip this whole paragraph'; paraBtn.textContent = '¶+';
    document.body.append(clipBar, paraBtn);
    clipBar.addEventListener('mousedown', e => e.preventDefault());
    clipBar.addEventListener('click', e => { const b = e.target.closest('[data-clip]'); if (!b || !KV._clip) return; KV.openClip(Object.assign({}, KV._clip, { mode: b.dataset.clip })); clipBar.hidden = true; });
    paraBtn.addEventListener('click', () => { if (!paraBtn._p) return; KV.openClip({ text: paraBtn._p.innerText.trim(), reading: paraBtn._rid, para: true, mode: 'note' }); paraBtn.hidden = true; });
    addEventListener('scroll', () => { if (clipBar) clipBar.hidden = true; if (paraBtn) paraBtn.hidden = true; }, { passive: true });
  }
  KV.hooks.afterRender.push(view => { if (view !== 'reader' && clipBar) { clipBar.hidden = true; paraBtn.hidden = true; } });
  KV.clipMount = function (root, rid) {
    ensureClipUi(); if (root._clipWired === rid) return; root._clipWired = rid;
    root.addEventListener('mouseup', () => setTimeout(() => {
      const sel = root.getSelection ? root.getSelection() : document.getSelection(); const t = sel ? sel.toString().trim() : '';
      if (t.length < 3 || !sel.rangeCount) { clipBar.hidden = true; return; }
      const rect = sel.getRangeAt(0).getBoundingClientRect(); KV._clip = { text: t, reading: rid };
      clipBar.hidden = false; clipBar.style.top = Math.max(8, rect.top - 44) + 'px'; clipBar.style.left = Math.max(8, Math.min(innerWidth - 300, rect.left + rect.width / 2 - 140)) + 'px';
    }, 10));
    root.addEventListener('mouseover', e => {
      const p = e.target.closest && e.target.closest('p,blockquote,li'); if (!p || p.innerText.trim().length < 20) return;
      const r = p.getBoundingClientRect(); paraBtn._p = p; paraBtn._rid = rid; paraBtn.hidden = false;
      paraBtn.style.top = (r.top + 2) + 'px'; paraBtn.style.left = Math.max(4, r.left - 40) + 'px';
    });
  };
  KV.openClip = function (c) { KV._clipDraft = c; KV.openDetail('clip', 'x'); };
  KV.details.clip = () => {
    const c = KV._clipDraft; if (!c) return null; const r = c.reading ? KV.get('readings', c.reading) : null; const cite = citeFor(r);
    const notes = KV.list('notes').sort(KV.by(n => n.updated || '', -1)); const topics = [...new Set(KV.list('quotes').map(q => q.topic).filter(Boolean))];
    const lastNote = KV.lsGet('clipNote:' + (c.reading || ''), '');
    return `${KV.detailHead(c.para ? 'Clip paragraph' : 'Clip selection', r ? E(r.course || '') : '')}<div class="dbody">
      ${r ? `<div class="meta">${E(r.title)}</div>` : ''}
      <form class="form" data-form="clip">
        <label class="full"><span>Text (edit if needed)</span><textarea class="in" name="text" rows="${c.para ? 7 : 4}">${E(c.text)}</textarea></label>
        <label><span>Page</span><input class="in" name="page" value="${E(KV.lsGet('clipPage:' + (c.reading || ''), '') || '')}" placeholder="12"></label>
        <label><span>Source (APA)</span><select class="in" name="citation"><option value="">${r ? 'reading title only' : 'none'}</option>${KV.list('citations').sort(KV.by(x => (x.authors || x.title || '').toLowerCase())).map(x => `<option value="${x.id}" ${cite && cite.id === x.id ? 'selected' : ''}>${E((x.authors || '').split(',')[0])} (${E(x.year || 'n.d.')}) ${E((x.title || '').slice(0, 40))}</option>`).join('')}</select></label>
        <label class="full" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="asQuote" ${c.mode !== 'note' ? 'checked' : ''}> <span>Save to the quote bank</span></label>
        <label class="full"><span>Essay / topic (groups quotes)</span><input class="in" name="topic" list="qtopics" placeholder="policy brief · QRM lit review"><datalist id="qtopics">${topics.map(t => `<option value="${E(t)}">`).join('')}</datalist></label>
        <label class="full" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="asNote" ${c.mode !== 'quote' ? 'checked' : ''}> <span>Add to a note</span></label>
        <label class="full"><span>Which note</span><select class="in" name="note"><option value="">+ new note for this reading</option>${notes.map(n => `<option value="${n.id}" ${lastNote === n.id ? 'selected' : ''}>${E(n.title)}</option>`).join('')}</select></label>
        <label class="full"><span>Your comment (optional)</span><input class="in" name="comment" placeholder="why this matters"></label>
        <input type="hidden" name="reading" value="${E(c.reading || '')}">
        <div class="full"><button class="btn">Save</button></div></form>
      ${cite ? `<div class="meta">Cites as ${E(withPage(cite, 'X'))}</div>` : '<div class="meta">No matching citation found: pick one above, or add it under Citations for APA in-text citations.</div>'}
      <div class="meta">Esc or click outside to close.</div></div>`;
  };
  KV.forms.clip = d => {
    const text = (d.text || '').trim(); if (!text) return; const r = d.reading ? KV.get('readings', d.reading) : null; const at = new Date().toISOString();
    if (d.reading) KV.lsSet('clipPage:' + d.reading, d.page || '');
    const c = d.citation ? Object.assign({ id: d.citation }, KV.S.col.citations[d.citation]) : null;
    if (d.asQuote) KV.save('quotes', null, { text, reading: d.reading || null, readingTitle: r ? r.title : '', course: r ? r.course : '', citation: d.citation || null, page: d.page || '', topic: (d.topic || '').trim(), comment: (d.comment || '').trim(), at });
    if (d.asNote) {
      const ref = `— ${r ? `[[${r.title}]]` : 'source'}${d.page ? `, p. ${d.page}` : ''}${c ? ' ' + withPage(c, d.page) : ''}`;
      const chunk = `> ${text.replace(/\n+/g, '\n> ')}\n${ref}${d.comment ? '\n' + d.comment.trim() : ''}`;
      if (d.note && KV.S.col.notes[d.note]) { const n = KV.S.col.notes[d.note]; KV.save('notes', d.note, Object.assign({}, n, { body: (n.body ? n.body.replace(/\s+$/, '') + '\n\n' : '') + chunk, updated: at })); if (d.reading) KV.lsSet('clipNote:' + d.reading, d.note); }
      else { KV.save('notes', null, { title: r ? `${r.title}: notes` : 'Clipped notes', tag: r ? r.course : 'uni', body: chunk, updated: at }).then(id => { if (d.reading && id) KV.lsSet('clipNote:' + d.reading, id); }); }
    }
    KV._clipDraft = null; KV.closeDetail(); KV.toast(d.asQuote && d.asNote ? 'Saved to quotes + note' : d.asNote ? 'Added to note' : 'Quote saved');
  };

  KV.quoteFilter = 'all';
  KV.views.quotes = function () {
    let qs = KV.list('quotes').sort(KV.by(q => q.at || '', -1)); const topics = [...new Set(qs.map(q => q.topic || 'unsorted'))].sort();
    if (KV.quoteFilter !== 'all') qs = qs.filter(q => (q.topic || 'unsorted') === KV.quoteFilter);
    const by = {}; qs.forEach(q => (by[q.topic || 'unsorted'] = by[q.topic || 'unsorted'] || []).push(q));
    const btn = (v, l) => `<button class="btn sm ${KV.quoteFilter === v ? '' : 'ghost'}" data-act="quoteFilter" data-v="${E(v)}">${E(l)}</button>`;
    return `<div class="hdr"><div><div class="label">Quote bank · ${KV.list('quotes').length}</div><div class="num big">QUO<b>TES</b></div></div><div style="display:flex;gap:6px;flex-wrap:wrap">${btn('all', 'all')}${topics.map(t => btn(t, t)).join('')}</div>
      <div class="meta">Select text in the reader to clip it, or hover a paragraph and press ¶+. Copy gives the quote with its APA in-text citation.</div></div>
    <div class="stack">
      <section class="card"><div class="strip"><span>Add a quote by hand</span><b>for sources outside the reader</b></div><div class="body"><form class="form" data-form="quoteAdd">
        <label class="full"><span>Quote</span><textarea class="in" name="text" rows="3" required></textarea></label>
        <label><span>Source (APA)</span><select class="in" name="citation"><option value="">none</option>${KV.list('citations').map(x => `<option value="${x.id}">${E((x.authors || '').split(',')[0])} (${E(x.year || 'n.d.')})</option>`).join('')}</select></label>
        <label><span>Page</span><input class="in" name="page"></label><label><span>Essay / topic</span><input class="in" name="topic" list="qtopics2"><datalist id="qtopics2">${topics.map(t => `<option value="${E(t)}">`).join('')}</datalist></label>
        <button class="btn">Add quote</button></form></div></section>
      ${Object.entries(by).map(([t, list]) => `<section class="card"><div class="strip"><span>${E(t)}</span><b>${list.length} · <a href="#" data-act="quoteCopyAll" data-v="${E(t)}">copy all</a></b></div><div class="body" style="gap:0">${list.map(q => `<div class="row" style="align-items:flex-start"><span class="t"><div style="border-left:3px solid var(--accent);padding:2px 0 2px 10px;white-space:pre-wrap;line-height:1.5">${E(q.text)}</div><div class="meta" style="margin-top:4px">${E(KV.quoteText(q).replace(/^".*?" ?/s, '') || '')}${q.comment ? ' · ' + E(q.comment) : ''}${q.retired ? ' · not resurfacing' : ''}</div></span>
        <button class="btn x" data-act="quoteCopy" data-id="${q.id}">copy</button><button class="btn x" data-act="quoteToNote" data-id="${q.id}">→ note</button>${q.reading && KV.S.col.readings[q.reading] && KV.S.col.readings[q.reading].url ? `<button class="btn x" data-act="readOpen" data-id="${q.reading}">open</button>` : ''}<button class="btn x" data-act="quoteDel" data-id="${q.id}">×</button></div>`).join('')}</div></section>`).join('') || '<div class="empty">No quotes yet. Open a reading, select a sentence and press "Save quote".</div>'}
    </div>`;
  };
  KV.actions.quoteFilter = el => { KV.quoteFilter = el.dataset.v; KV.render(true); };
  KV.actions.quoteDel = el => KV.del('quotes', el.dataset.id);
  KV.actions.quoteCopy = async el => { const q = KV.get('quotes', el.dataset.id); try { await navigator.clipboard.writeText(KV.quoteText(q)); KV.toast('Copied with citation'); } catch (e) { KV.toast('Clipboard refused here'); } };
  KV.actions.quoteCopyAll = async el => { const v = el.dataset.v; const qs = KV.list('quotes').filter(q => (q.topic || 'unsorted') === v); try { await navigator.clipboard.writeText(qs.map(KV.quoteText).join('\n\n')); KV.toast(`${qs.length} quotes copied`); } catch (e) { KV.toast('Clipboard refused here'); } };
  KV.actions.quoteToNote = el => { const q = KV.get('quotes', el.dataset.id); if (!q) return; KV.openClip({ text: q.text, reading: q.reading, mode: 'note' }); };
  KV.forms.quoteAdd = d => KV.save('quotes', null, { text: d.text.trim(), citation: d.citation || null, page: d.page || '', topic: (d.topic || '').trim(), at: new Date().toISOString() });

  // daily resurfacing: 3 a day, least recently shown first
  KV.highlightsCard = function () {
    const t0 = today(); const pool = KV.list('quotes').filter(q => !q.retired && q.text && (!q.snooze || q.snooze <= t0)); if (!pool.length) return '';
    const daily = KV.doc('quotes/daily');
    const synced = KV.dbGone || (KV.loaded && KV.loaded['quotes/daily'] && KV.loaded['col:quotes']); // same guard as the idea of the day
    if (daily.date !== t0 && synced && !KV._pickingQuotes) { KV._pickingQuotes = true; setTimeout(() => { const ids = pool.slice().sort(KV.by(q => (q.lastShown || '0000') + q.id)).slice(0, 3).map(q => q.id); KV.setDoc('quotes/daily', { date: t0, ids }); ids.forEach(id => { const q = KV.S.col.quotes[id]; if (q) KV.save('quotes', id, Object.assign({}, q, { lastShown: t0 })); }); KV._pickingQuotes = false; }, 50); return ''; }
    const qs = (Array.isArray(daily.ids) ? daily.ids : []).map(id => KV.get('quotes', id)).filter(q => q && q.text); if (!qs.length) return '';
    return `<section class="card"><div class="strip"><span>From your reading</span><b>${qs.length} today · <a href="#quotes">quote bank</a></b></div><div class="body">${qs.map(q => `<div><div style="border-left:3px solid var(--line);padding:2px 0 2px 10px;line-height:1.5">${E(String(q.text || '').length > 320 ? String(q.text).slice(0, 320) + '…' : String(q.text || ''))}</div><div class="meta" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:2px"><span>${E(q.readingTitle || '')}${q.page ? ', p. ' + E(q.page) : ''}</span><a href="#" data-act="quoteSnooze" data-id="${q.id}">less often</a><a href="#" data-act="quoteRetire" data-id="${q.id}">retire</a></div></div>`).join('')}</div></section>`;
  };
  KV.actions.quoteSnooze = el => { const q = KV.S.col.quotes[el.dataset.id]; if (q) KV.save('quotes', el.dataset.id, Object.assign({}, q, { snooze: KV.ymd(KV.addDays(new Date(), 30)) })); KV.toast('Back in a month'); };
  KV.actions.quoteRetire = el => { const q = KV.S.col.quotes[el.dataset.id]; if (q) KV.save('quotes', el.dataset.id, Object.assign({}, q, { retired: true })); KV.toast('Kept in the bank, no longer resurfaces'); };

  /* ---------- people ---------- */
  const nextBday = p => { if (!p.bday || !/\d{2}-\d{2}$/.test(p.bday)) return null; const md = p.bday.slice(-5); const t0 = today(); let y = Number(t0.slice(0, 4)); let d = `${y}-${md}`; if (d < t0) d = `${y + 1}-${md}`; return d; };
  const checkDue = p => p.every && p.last ? KV.ymd(KV.addDays(KV.parseYmd(p.last), Number(p.every) * 7)) : null;
  KV.views.people = function () {
    const ps = KV.list('people').map(p => Object.assign({}, p, { nb: nextBday(p), cd: checkDue(p) })).sort(KV.by(p => [p.nb, p.cd].filter(Boolean).sort()[0] || '9999'));
    const editing = KV.param && KV.param.person ? KV.get('people', KV.param.person) : null; const e = editing || {}; const wants = KV.list('wants').filter(w => w.status !== 'bought');
    return `<div class="hdr"><div><div class="label">People · ${ps.length}</div><div class="num big">PEO<b>PLE</b></div></div><div class="meta">Birthdays, a check-in rhythm and gift ideas. Due ones show on Today.</div></div>
    <div class="stack"><div class="grid2">
      <section class="card"><div class="strip"><span>${editing ? 'Edit person' : 'Add a person'}</span></div><div class="body"><form class="form" data-form="person"><input type="hidden" name="id" value="${editing ? editing.id : ''}">
        <label class="full"><span>Name</span><input class="in" name="name" required value="${E(e.name || '')}"></label>
        <label><span>Birthday</span><input class="in" type="date" name="bday" value="${E(e.bday && e.bday.length === 10 ? e.bday : '')}"></label>
        <label><span>Check in every (weeks)</span><input class="in" type="number" min="0" name="every" value="${E(e.every || '')}" placeholder="3"></label>
        <label><span>Last contact</span><input class="in" type="date" name="last" value="${E(e.last || '')}"></label>
        <label class="full"><span>Gift ideas</span><textarea class="in" name="gifts" rows="2">${E(e.gifts || '')}</textarea></label>
        <label class="full"><span>Wishlist items for them (Wardrobe)</span><select class="in" name="wants" multiple size="${Math.min(5, Math.max(2, wants.length))}">${wants.map(w => `<option value="${w.id}" ${(e.wants || []).includes(w.id) ? 'selected' : ''}>${E(w.name || w.site || 'item')}</option>`).join('')}</select></label>
        <label class="full"><span>Note</span><input class="in" name="note" value="${E(e.note || '')}"></label>
        <div class="full" style="display:flex;gap:8px"><button class="btn">${editing ? 'Save' : 'Add'}</button>${editing ? '<button type="button" class="btn x" data-act="personCancel">cancel</button>' : ''}</div></form></div></section>
      <section class="card"><div class="strip"><span>Everyone</span><b>soonest first</b></div><div class="body" style="gap:0">${ps.map(p => { const bd = p.nb ? KV.daysUntil(p.nb) : null; const cd = p.cd ? KV.daysUntil(p.cd) : null; return `<div class="row" style="align-items:flex-start"><span class="t"><b>${E(p.name)}</b><div class="meta">${bd != null ? `birthday ${bd === 0 ? '<b style="color:var(--accent)">today</b>' : `in ${bd} d (${KV.fmtDate(p.nb, { day: '2-digit', month: 'short' })})`}` : 'no birthday'}${p.every ? ` · check in every ${p.every} wk · ${cd == null ? 'no last contact' : cd <= 0 ? `<span style="color:var(--warn)">due${cd < 0 ? ' ' + (-cd) + ' d ago' : ''}</span>` : `next in ${cd} d`}` : ''}</div>${p.gifts ? `<div class="meta">gifts: ${E(p.gifts)}</div>` : ''}${(p.wants || []).length ? `<div class="meta">wishlist: ${(p.wants || []).map(id => KV.S.col.wants[id] ? `<a href="#wardrobe">${E(KV.S.col.wants[id].name || 'item')}</a>` : '').filter(Boolean).join(' · ')}</div>` : ''}</span><button class="btn x" data-act="personTalked" data-id="${p.id}">talked today</button><button class="btn x" data-act="personEdit" data-id="${p.id}">edit</button><button class="btn x" data-act="personDel" data-id="${p.id}">×</button></div>`; }).join('') || '<div class="empty">Nobody yet.</div>'}</div></section>
    </div></div>`;
  };
  KV.forms.person = (d, f) => { const id = d.id || null; delete d.id; const sel = f.querySelector('select[name=wants]'); d.wants = sel ? [...sel.selectedOptions].map(o => o.value) : []; d.every = d.every ? Number(d.every) : null; KV.save('people', id, d); KV.param = null; };
  KV.actions.personEdit = el => { KV.param = { person: el.dataset.id }; KV.render(true); };
  KV.actions.personCancel = () => { KV.param = null; KV.render(true); };
  KV.actions.personDel = el => KV.del('people', el.dataset.id);
  KV.actions.personTalked = el => { const p = KV.S.col.people[el.dataset.id]; if (p) KV.save('people', el.dataset.id, Object.assign({}, p, { last: today() })); KV.toast('Logged'); };
  KV.remindersRow = function () {
    const items = [];
    KV.list('people').forEach(p => { const nb = nextBday(p); if (nb && KV.daysUntil(nb) <= 7) items.push(`birthday: <b style="color:var(--ink)">${E(p.name)}</b> ${KV.daysUntil(nb) === 0 ? 'today' : 'in ' + KV.daysUntil(nb) + ' d'}`); const cd = checkDue(p); if (cd && KV.daysUntil(cd) <= 0) items.push(`check in with <b style="color:var(--ink)">${E(p.name)}</b> <a href="#" data-act="personTalked" data-id="${p.id}">done</a>`); });
    KV.list('wants').filter(w => w.status !== 'bought' && w.target != null && w.price != null && Number(w.price) <= Number(w.target)).forEach(w => items.push(`<a href="#wardrobe">${E(w.name || 'wishlist item')}</a> is at your target price`));
    const subs = KV.list('subs').filter(s => s.rise && !s.rise.seen); if (subs.length) items.push(`<a href="#finances">${subs.length} subscription price rise${subs.length > 1 ? 's' : ''}</a>`);
    return items.length ? `<div class="meta" style="display:flex;flex-wrap:wrap;gap:6px 16px;padding:2px 2px 0"><span class="label">Heads-up</span>${items.map(i => `<span>${i}</span>`).join('')}</div>` : '';
  };

  /* ---------- kitchen: stock with expiry, cook mode with scaling, import ---------- */
  const stock = () => (Array.isArray(KV.doc('kitchen/stock').items) ? KV.doc('kitchen/stock').items : []).filter(i => i && i.name).map(i => Object.assign({}, i, { name: String(i.name), exp: /^\d{4}-\d{2}-\d{2}$/.test(i.exp || '') ? i.exp : null })).slice().sort(KV.by(i => i.exp || '9999'));
  KV.useSoonLine = () => { const s = stock().filter(i => i.exp && KV.daysUntil(i.exp) <= 3); return s.length ? `<div class="meta" style="color:var(--warn)">use soon: ${s.map(i => `${E(i.name)} (${KV.T(i.exp)})`).join(', ')}</div>` : ''; };
  KV.stockCard = function (recipes) {
    const s = stock(); const soon = s.filter(i => i.exp && KV.daysUntil(i.exp) <= 4).map(i => KV.str(i.name).toLowerCase());
    // recipes that use the most of what is about to go off, the quicker ones first; six at most
    const hits = r => soon.filter(n => (Array.isArray(r.ingredients) ? r.ingredients : []).some(g => g && g.name && (String(g.name).toLowerCase().includes(n) || n.includes(String(g.name).toLowerCase())))).length;
    const useUp = soon.length ? recipes.map(r => [r, hits(r)]).filter(x => x[1]).sort((a, b) => b[1] - a[1] || (Number(a[0].mins) || 999) - (Number(b[0].mins) || 999)).slice(0, 6).map(x => x[0]) : [];
    return `<section class="card"><div class="strip"><span>Fridge + pantry</span><b>${s.length} items</b></div><div class="body" style="gap:0">
      <form class="form" data-form="stockItem"><label><span>Item</span><input class="in" name="name" required placeholder="spinach"></label><label><span>Amount</span><input class="in" name="qty" placeholder="200 g"></label><label><span>Use by</span><input class="in" type="date" name="exp"></label><button class="btn">Add</button></form>
      ${s.map(i => { const d = i.exp ? KV.daysUntil(i.exp) : null; return `<div class="row"><span class="t">${E(i.name)} ${i.qty ? `<span class="meta">${E(i.qty)}</span>` : ''}</span>${i.exp ? `<span class="mono" style="font-size:12px;color:${d <= 1 ? 'var(--bad)' : d <= 3 ? 'var(--warn)' : 'var(--mute)'}">${KV.T(i.exp)}</span>` : ''}<button class="btn x" data-act="stockDel" data-id="${i.id}">used</button></div>`; }).join('') || '<div class="meta" style="padding-top:6px">Nothing tracked. Add things that can go off.</div>'}
      ${useUp.length ? `<div class="label" style="padding:10px 0 4px">Use it up</div><div style="display:flex;flex-wrap:wrap;gap:4px">${useUp.map(r => `<button class="kchip" data-act="cookOpen" data-id="${E(r.id)}">${E(KV.str(r.name))}</button>`).join('')}</div>` : ''}
    </div></section>`;
  };
  KV.forms.stockItem = d => { const items = (KV.doc('kitchen/stock').items || []).concat([{ id: KV.id(), name: d.name.trim(), qty: (d.qty || '').trim(), exp: d.exp || null, added: today() }]); KV.setDoc('kitchen/stock', { items }); };
  KV.actions.stockDel = el => { const all = KV.doc('kitchen/stock').items || []; const gone = all.find(i => i.id === el.dataset.id); KV.setDoc('kitchen/stock', { items: all.filter(i => i.id !== el.dataset.id) }); if (gone) KV.undoToast(`Removed ${gone.name}`, () => KV.setDoc('kitchen/stock', { items: (KV.doc('kitchen/stock').items || []).concat([gone]) })); };
  KV.forms.recipeImport = d => { const u = (d.url || '').trim(); if (!/^https?:\/\//.test(u)) { KV.toast('Paste a full link'); return; } KV.request(`kitchen: import the recipe at ${u} into the collection 'recipes' as {name, mins, portions, tags, ingredients: [{qty, unit (metric: g, ml, pcs), name, aisle}], method (one step per line), url}.`); KV.toast(`Queued for ${KV.names.assistant}: the recipe lands in your library`); };
  const METRIC = { oz: ['g', 28.35], lb: ['g', 453.6], lbs: ['g', 453.6], cup: ['ml', 240], cups: ['ml', 240], tbsp: ['ml', 15], tsp: ['ml', 5], pint: ['ml', 473], quart: ['ml', 946] };
  const fmtQty = (q, unit) => { if (q == null) return ''; let u = unit || ''; let v = q; const m = METRIC[u.toLowerCase()]; if (m) { v = q * m[1]; u = m[0]; } if (u === 'g' && v >= 1000) { v /= 1000; u = 'kg'; } if (u === 'ml' && v >= 1000) { v /= 1000; u = 'l'; } const r = (u === 'g' || u === 'ml') && v >= 50 ? Math.round(v / 5) * 5 : Math.round(v * 10) / 10; return `${r} ${u}`.trim(); };
  KV.cook = { portions: {}, done: {}, step: {}, build: {}, meal: 'dinner' }; let wake = null;
  KV.actions.cookOpen = el => { KV.openDetail('cook', el.dataset.id); try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { wake = w; }).catch(() => {}); } catch (e) { /* not allowed here */ } };
  const _close = KV.closeDetail; KV.closeDetail = () => { if (wake) { try { wake.release(); } catch (e) { /* ignore */ } wake = null; } _close(); };
  // one step per line; a recipe saved as one block falls back to sentences. Lines that start with "Tip:" are tips, not steps.
  const splitMethod = m => { const raw = typeof m === 'string' ? m : m == null ? '' : KV.str(m) || String(m); const lines = (/\n/.test(raw) ? raw.split(/\n+/) : raw.split(/(?<=\.)\s+(?=[A-Z])/)).map(x => x.trim()).filter(Boolean); const steps = [], tips = []; lines.forEach(l => { const t = l.match(/^tips?\s*[:\-]\s*(.+)$/i); if (t) tips.push(t[1]); else steps.push(l); }); return { steps, tips }; };
  const stepHtml = s => { const m = String(s).match(/^([A-Z][^:.!?]{1,30}):\s+(.+)$/s); return m ? `<b>${E(m[1])}.</b> ${E(m[2])}` : E(s); };
  const cookSteps = id => { const r = KV.S.col.recipes[id]; if (!r) return 0; let n = splitMethod(r.method).steps.length; const bld = r.builder && Array.isArray(r.builder.groups) ? r.builder : null; if (bld) { const sel = KV.cook.build[id] || {}; n += bld.groups.flatMap(g => (g.options || []).filter(o => (sel[g.key] || []).includes(o.id) && o.step)).length; } return n; };
  KV.details.cook = id => {
    const r = KV.S.col.recipes[id]; if (!r) return null; const base = Number(r.portions) > 0 ? Number(r.portions) : 2; const p = KV.cook.portions[id] || base; const f = p / base;
    let ing = (Array.isArray(r.ingredients) ? r.ingredients : []).filter(g => g && typeof g === 'object' && g.name != null && String(g.name).trim()); let { steps, tips } = splitMethod(r.method); const dn = KV.cook.done[id] || {};
    const bld = r.builder && Array.isArray(r.builder.groups) ? r.builder : null; let title = (typeof r.name === 'string' && r.name) || KV.str(r.name) || 'Untitled recipe'; let bldHtml = '';
    if (bld) {
      const sel = KV.cook.build[id] = KV.cook.build[id] || Object.fromEntries(bld.groups.map(g => [g.key, (g.options || []).filter(o => o.default).map(o => o.id)]));
      const picked = bld.groups.flatMap(g => (g.options || []).filter(o => (sel[g.key] || []).includes(o.id)));
      const ids = picked.map(o => o.id);
      ing = ing.concat(picked.flatMap(o => Array.isArray(o.ingredients) ? o.ingredients : []).filter(g => g && g.name));
      steps = picked.map(o => o.step).filter(Boolean).concat(steps);
      const fill = t => String(t).replace(/\{(\w+)\}/g, (m, k) => { const g = bld.groups.find(x => x.key === k); const o = g && (g.options || []).find(x => (sel[k] || []).includes(x.id)); return o ? (o.short || o.label) : ''; }).replace(/\s+/g, ' ').trim();
      const rule = (bld.names || []).find(n => (n.all || []).every(x => ids.includes(x)) && (!(n.any || []).length || (n.any || []).some(x => ids.includes(x))) && !(n.none || []).some(x => ids.includes(x)));
      title = fill(rule ? rule.name : (bld.fallback || title)); const why = rule && rule.note ? rule.note : '';
      bldHtml = `<div><div class="label">Build it · pick and the name changes</div>${bld.groups.map(g => `<div style="margin:6px 0 2px"><div class="meta">${E(g.label)}${g.pick === 'many' ? ' (any)' : ''}</div><div class="daychips" style="margin-top:3px">${(g.options || []).map(o => `<button class="kchip ${(sel[g.key] || []).includes(o.id) ? 'on' : ''}" data-act="buildPick" data-id="${E(id)}" data-g="${E(g.key)}" data-o="${E(o.id)}">${E(o.label)}</button>`).join('')}</div></div>`).join('')}${why ? `<div class="meta" style="margin-top:6px">${E(why)}</div>` : ''}</div>`;
    }
    const cur = Math.max(0, Math.min(KV.cook.step[id] || 0, steps.length - 1));
    const meal = KV.cook.meal === 'lunch' ? 'lunch' : 'dinner'; const slots = (KV.doc('kitchen/plan').slots && typeof KV.doc('kitchen/plan').slots === 'object') ? KV.doc('kitchen/plan').slots : {};
    const days = Array.from({ length: 7 }, (_, i) => { const d = KV.addDays(new Date(), i); const y = KV.ymd(d); return `<button class="kchip ${slots[y + '-' + meal] === id ? 'on' : ''}" data-act="cookPlan" data-id="${E(id)}" data-d="${y}">${i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : E(KV.fmtDate(d, { weekday: 'short', day: '2-digit' }))}</button>`; }).join('');
    const tags = Array.isArray(r.tags) ? r.tags.join(', ') : KV.str(r.tags || '');
    const mins = Number(r.mins) > 0 ? (Number(r.mins) < 60 ? Number(r.mins) + ' min' : Math.floor(Number(r.mins) / 60) + ' h' + (Number(r.mins) % 60 ? ' ' + pad(Number(r.mins) % 60) : '')) : '';
    return `${KV.detailHead('Cook', E(mins))}<div class="dbody">
      <div><div class="dtitle">${E(title)}</div><div class="meta">${[KV.str(r.cuisine || ''), tags].filter(Boolean).map(E).join(' · ')}</div></div>
      ${r.description ? `<div class="readcol" style="line-height:1.55">${E(KV.str(r.description))}</div>` : ''}${bldHtml}
      <div class="cookgrid">
        <div class="stack" style="gap:6px"><div class="cookhead"><span class="label">Ingredients</span><span style="flex:1"></span><button class="btn ghost sm" data-act="cookPortions" data-id="${E(id)}" data-d="-1" aria-label="fewer portions">−</button><span><b>${p}</b> <span class="meta">portion${p === 1 ? '' : 's'}${p !== base ? ` (recipe: ${base})` : ''}</span></span><button class="btn ghost sm" data-act="cookPortions" data-id="${E(id)}" data-d="1" aria-label="more portions">+</button></div>
          <div>${ing.map((g, i) => { const q = typeof g.qty === 'number' && isFinite(g.qty) ? g.qty * f : null; return `<div class="row ${dn[i] ? 'done' : ''}"><button class="chk ${dn[i] ? 'on' : ''}" data-act="cookIng" data-id="${E(id)}" data-i="${i}" aria-label="got it"></button><span class="t" style="-webkit-line-clamp:unset">${E(g.name)}</span><span class="mono nw" style="font-size:13px">${E(fmtQty(q, KV.str(g.unit || '')))}</span></div>`; }).join('') || '<div class="meta">No ingredients stored.</div>'}</div></div>
        <div class="stack" style="gap:8px">${steps.length ? `<div class="cookhead"><span class="label">Method</span><span class="meta">step ${cur + 1} of ${steps.length}</span><span style="flex:1"></span><button class="btn ghost sm" data-act="cookNav" data-id="${E(id)}" data-d="-1" ${cur === 0 ? 'disabled' : ''}>← back</button><button class="btn sm" data-act="cookNav" data-id="${E(id)}" data-d="1" ${cur >= steps.length - 1 ? 'disabled' : ''}>next →</button></div>
          <div>${steps.map((s, i) => `<div class="cstep ${i === cur ? 'cur' : i < cur ? 'done' : ''}" data-act="cookStep" data-id="${E(id)}" data-i="${i}"><span class="n">${i + 1}</span><span>${stepHtml(s)}</span></div>`).join('')}</div>` : '<div class="meta">No method stored.</div>'}
          ${tips.length ? `<div class="ctips"><span class="label">Tips</span>${tips.map(t => `<div>${E(t)}</div>`).join('')}</div>` : ''}</div>
      </div>
      <div><div class="label" style="margin-bottom:6px">Plan it for ${meal} <a href="#" data-act="cookMeal" class="meta" style="text-transform:none;letter-spacing:0;font-family:var(--body);margin-left:8px">${meal === 'dinner' ? 'lunch instead' : 'dinner instead'}</a></div><div class="daychips">${days}</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn x" data-act="cookEdit" data-id="${E(id)}">edit recipe</button>${r.url ? `<a class="meta" href="${E(KV.safeUrl(r.url))}" target="_blank" rel="noopener">original page ↗</a>` : ''}</div>
      ${r.source ? `<div class="meta">Source: ${E(KV.str(r.source) || (typeof r.source === 'string' ? r.source : ''))}</div>` : ''}
      <div class="meta">← → move through the steps. The screen stays on while this is open, if your browser allows it.</div></div>`;
  };
  const cookGo = (id, i) => { const n = cookSteps(id); if (!n) return; KV.cook.step[id] = Math.max(0, Math.min(n - 1, i)); KV.renderDetail(); const c = document.querySelector('#detail .cstep.cur'); if (c && c.scrollIntoView) c.scrollIntoView({ block: 'nearest' }); };
  KV.actions.cookNav = el => cookGo(el.dataset.id, (KV.cook.step[el.dataset.id] || 0) + Number(el.dataset.d));
  KV.actions.cookMeal = () => { KV.cook.meal = KV.cook.meal === 'lunch' ? 'dinner' : 'lunch'; KV.renderDetail(); };
  KV.actions.cookPlan = el => { const plan = KV.doc('kitchen/plan'); const cur = plan.slots && typeof plan.slots === 'object' && !Array.isArray(plan.slots) ? plan.slots : {}; const slots = Object.assign({}, cur); const key = el.dataset.d + '-' + (KV.cook.meal === 'lunch' ? 'lunch' : 'dinner'); const was = slots[key]; if (was === el.dataset.id) { delete slots[key]; KV.toast('Taken off the plan'); } else { slots[key] = el.dataset.id; const old = was && KV.S.col.recipes[was]; KV.toast(old ? `Planned, replacing ${KV.str(old.name).slice(0, 30)}` : 'Planned · ingredients are on the grocery list'); } KV.patchDoc('kitchen/plan', { slots }); KV.renderDetail(); };
  document.addEventListener('keydown', e => { if (!KV.detail || KV.detail.kind !== 'cook' || KV.locked || e.metaKey || e.ctrlKey || e.altKey) return; const t = (e.target.tagName || '').toLowerCase(); if (t === 'input' || t === 'textarea' || t === 'select') return; const id = KV.detail.id; if (e.key === 'ArrowRight') { e.preventDefault(); cookGo(id, (KV.cook.step[id] || 0) + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); cookGo(id, (KV.cook.step[id] || 0) - 1); } });
  KV.actions.buildPick = el => { const r = KV.S.col.recipes[el.dataset.id]; const bld = r && r.builder; if (!bld) return; const g = (bld.groups || []).find(x => x.key === el.dataset.g); if (!g) return; const sel = KV.cook.build[el.dataset.id] = KV.cook.build[el.dataset.id] || {}; const cur = (sel[g.key] || []).slice(); const i = cur.indexOf(el.dataset.o); if (g.pick === 'many') { if (i >= 0) cur.splice(i, 1); else cur.push(el.dataset.o); sel[g.key] = cur; } else sel[g.key] = i >= 0 && !g.required ? [] : [el.dataset.o]; KV.cook.done[el.dataset.id] = {}; KV.cook.step[el.dataset.id] = 0; KV.renderDetail(); };
  KV.actions.cookPortions = el => { const id = el.dataset.id; const r = KV.S.col.recipes[id]; const base = Number(r && r.portions) || 2; KV.cook.portions[id] = Math.max(1, Math.min(20, (KV.cook.portions[id] || base) + Number(el.dataset.d))); KV.renderDetail(); };
  KV.actions.cookIng = el => { const m = KV.cook.done[el.dataset.id] = KV.cook.done[el.dataset.id] || {}; m[el.dataset.i] = !m[el.dataset.i]; KV.renderDetail(); };
  KV.actions.cookStep = el => { KV.cook.step[el.dataset.id] = Number(el.dataset.i) || 0; KV.renderDetail(); };
  KV.actions.cookTonight = el => { const plan = KV.doc('kitchen/plan'); const slots = Object.assign({}, plan.slots || {}, { [today() + '-dinner']: el.dataset.id }); KV.patchDoc('kitchen/plan', { slots }); KV.toast('Set as tonight'); };
  KV.actions.cookEdit = el => { KV.closeDetail(); KV.param = { recipe: el.dataset.id }; KV.go('kitchen', { recipe: el.dataset.id }); };

  /* ---------- wishlist price watch + weekly Synod jobs ---------- */
  const priceJob = () => `wardrobe price check: for every item in 'wants' with status != bought and a url, read the current price; if it changed, set price and append {d: today, price} to priceHistory.`;
  KV.actions.priceCheck = () => { KV.request(priceJob()); KV.toast(`Queued for ${KV.names.assistant}`); };
  let wtries = 0;
  (function weekly() {
    const st = KV.S.doc['settings/app']; if (!KV.db || !st || !(KV.loaded && KV.loaded['settings/app'] && KV.loaded['col:requests'])) { if (wtries++ < 20) setTimeout(weekly, 3000); return; } // only from the synced settings, never a stale cache
    const wk = KV.weekKey(new Date()); if (st.weeklyQueued === wk) return;
    KV.patchDoc('settings/app', { weeklyQueued: wk });
    KV.request(`weekly jobs (${wk}): 1) ${priceJob()} 2) backup: export every Venture collection and doc as JSON to Google Drive, folder "Venture backups", file venture-${today()}.json, then patch settings/app lastBackup = today.`);
  })();

  /* ---------- day ratings: year in pixels + simple links ---------- */
  KV.pixelsCard = function () {
    const rt = KV.doc('day/ratings'); const t0 = KV.parseYmd(today()); const start = KV.addDays(KV.weekStart(t0), -7 * 51);
    const col = r => r == null ? 'var(--line2)' : ['', 'var(--bad)', 'color-mix(in srgb,var(--bad) 55%,var(--mute))', 'var(--mute)', 'color-mix(in srgb,var(--ok) 60%,var(--mute))', 'var(--ok)'][r];
    const cells = []; for (let w = 0; w < 52; w++) for (let d = 0; d < 7; d++) { const y = KV.ymd(KV.addDays(start, w * 7 + d)); if (y > today()) { cells.push('<i></i>'); continue; } const v = rt[y]; cells.push(`<i style="background:${col(v && v.r)}" title="${y}${v ? ' · ' + v.r + '/5' + (v.tags ? ' · ' + E(v.tags) : '') : ''}"></i>`); }
    const days = Object.entries(rt).filter(([, v]) => v && v.r); const avg = list => list.length ? (KV.sum(list, ([, v]) => v.r) / list.length).toFixed(1) : '–';
    let links = '';
    if (days.length >= 10) {
      const log = KV.doc('focus/log').sessions || []; const fm = y => KV.sum(log.filter(s => s.d === y), s => Number(s.min || 0));
      const a = days.filter(([y]) => fm(y) >= 60), b = days.filter(([y]) => fm(y) < 60); const h = days.filter(([y]) => KV.hoursOn(y) >= 8), l = days.filter(([y]) => KV.hoursOn(y) < 8);
      const tagAvg = {}; days.forEach(([, v]) => String(v.tags || '').split(/[,·]/).map(x => x.trim().toLowerCase()).filter(Boolean).forEach(tg => (tagAvg[tg] = tagAvg[tg] || []).push(v.r)));
      const tg = Object.entries(tagAvg).filter(([, v]) => v.length >= 3).map(([k, v]) => [k, KV.sum(v) / v.length]).sort((x, y) => y[1] - x[1]);
      links = `<div class="meta">Days with 60+ min focus average ${avg(a)} vs ${avg(b)} without · days with 8+ h scheduled ${avg(h)} vs ${avg(l)}${tg.length ? ` · best tags: ${tg.slice(0, 3).map(([k, v]) => `${E(k)} ${v.toFixed(1)}`).join(', ')}` : ''}. Patterns, not proof.</div>`;
    }
    return `<section class="card"><div class="strip"><span>Year in pixels</span><b>${days.length} rated · avg ${avg(days)}</b></div><div class="body"><div class="pixels">${cells.join('')}</div>${links || '<div class="meta">Rate the day at shutdown (1-5). Links to focus and workload show after 10 rated days.</div>'}</div></section>`;
  };
  KV.saveRating = (r, tags) => { const all = Object.assign({}, KV.doc('day/ratings')); all[today()] = { r: Number(r), tags: (tags || '').trim() }; return KV.setDoc('day/ratings', all); };

  /* ---------- Sazed quiz on readings ---------- */
  KV.quiz = { state: 'idle', qs: [], fb: '' };
  KV.actions.quizOpen = () => { KV.openDetail('quiz', 'x'); };
  KV.details.quiz = () => {
    const q = KV.quiz;
    const body = q.state === 'idle' ? `<div class="meta">${E(KV.names.assistant)} writes 5 questions from this fortnight's readings, your notes and your self-test questions, then marks your answers.</div><button class="btn" data-act="quizGo">Write my quiz</button>`
      : q.state === 'loading' ? `<div class="meta cursor">Writing questions</div>`
      : q.state === 'error' ? `<div class="meta">${E(q.fb)}</div><button class="btn ghost" data-act="quizReset">try again</button>`
      : `<form class="form" data-form="quizAnswer">${q.qs.map((x, i) => `<label class="full"><span>${i + 1}. ${E(x)}</span><textarea class="in" name="a${i}" rows="2">${E((q.ans || [])[i] || '')}</textarea></label>`).join('')}<div class="full" style="display:flex;gap:8px"><button class="btn">${q.state === 'marking' ? 'Marking…' : 'Mark my answers'}</button><button type="button" class="btn x" data-act="quizReset">new quiz</button></div></form>${q.fb ? `<div class="dtext">${E(q.fb)}</div>` : ''}`;
    return `${KV.detailHead('Quiz me', 'readings')}<div class="dbody">${body}<div class="meta">Esc or click outside to close.</div></div>`;
  };
  KV.actions.quizReset = () => { KV.quiz = { state: 'idle', qs: [], fb: '' }; KV.renderDetail(); };
  KV.actions.quizGo = async () => {
    KV.quiz.state = 'loading'; KV.renderDetail(); const t0 = today(); const lo = KV.ymd(KV.addDays(new Date(), -14)), hi = KV.ymd(KV.addDays(new Date(), 7));
    const rs = KV.list('readings').filter(r => (r.due && r.due >= lo && r.due <= hi) || (r.doneAt && r.doneAt >= lo)).slice(0, 12);
    if (!rs.length) { KV.quiz = { state: 'error', qs: [], fb: 'No readings due or finished in the last two weeks.' }; KV.renderDetail(); return; }
    const ctx = rs.map(r => `- ${r.title} (${r.course || ''})${r.note ? ' | note: ' + r.note : ''}${(r.qs || []).length ? ' | self-test: ' + r.qs.map(x => x.q + (x.a ? ' = ' + x.a : '')).join('; ') : ''}`).join('\n');
    try { const txt = await KV.sampleText(sazedPrompt(`Write 5 short-answer exam questions (mix recall, understanding, application) based on these readings and the user's notes. Return ONLY a JSON array of 5 strings.\n\nReadings:\n${ctx}`)); const m = txt.match(/\[[\s\S]*\]/); const qs = m ? JSON.parse(m[0]).map(x => typeof x === 'string' ? x : (x && (x.q || x.question || x.text)) || '').map(String).map(x => x.trim()).filter(Boolean).slice(0, 5) : []; if (!qs.length) throw new Error('no questions'); KV.quiz = { state: 'ready', qs, ctx, fb: '', at: t0 }; }
    catch (e) { KV.quiz = { state: 'error', qs: [], fb: e.code === 'offline' ? `${KV.names.assistant} is offline here (open Venture inside claude.ai).` : 'Could not write the quiz this time.' }; }
    KV.renderDetail();
  };
  KV.forms.quizAnswer = async d => {
    const q = KV.quiz; q.ans = q.qs.map((_, i) => d['a' + i] || ''); q.state = 'marking'; setTimeout(() => KV.renderDetail(), 0);
    try { const fb = await KV.sampleText(sazedPrompt(`Mark the user's answers. For each: right / partly / wrong, one line why, and the key point. End with one line on what to revisit. Base it on the readings context.\n\nContext:\n${q.ctx}\n\n${q.qs.map((x, i) => `Q${i + 1}: ${x}\nA: ${q.ans[i] || '(blank)'}`).join('\n\n')}`)); q.fb = fb; q.state = 'ready'; KV.save('terris', null, { kind: 'ask', q: 'Quiz: ' + q.qs.join(' | '), a: fb, at: new Date().toISOString(), view: 'readings' }); }
    catch (e) { q.fb = 'Could not mark this time.'; q.state = 'ready'; }
    KV.openDetail('quiz', 'x');
  };

  /* ---------- flowtime focus: count up, break of about a fifth ---------- */
  KV.actions.flowMode = el => { if (KV.focusState.running) return; KV.focusState.flowMode = el.dataset.v === '1'; KV.render(true); };
  KV.actions.flowStart = () => { const fs = KV.focusState; fs.flow = true; fs.running = true; fs.mode = 'work'; fs.startedAt = Date.now(); fs.endAt = null; clearInterval(fs.tick); fs.tick = setInterval(KV.tickFocus, 1000); KV.render(true); };
  KV.actions.flowStop = () => {
    const fs = KV.focusState; clearInterval(fs.tick); const mins = Math.round((Date.now() - fs.startedAt) / 60000); fs.running = false; fs.flow = false;
    if (mins >= 1) { KV.focusLogAdd({ d: today(), course: fs.course, min: mins, at: new Date().toISOString(), flow: true }); }
    const brk = Math.max(3, Math.round(mins / 5)); KV.render(true);
    KV.undoToast(`${mins} min logged · take ${brk} min off`, () => KV.startFocus('break', brk), `Start ${brk} min break`, false);
  };

  /* ---------- add-form folds for the new modules ---------- */
  if (KV.ADD) Object.assign(KV.ADD, { person: 'Add a person', quoteAdd: 'Add a quote by hand', stockItem: 'Add to fridge + pantry' });
})(window.KV);
