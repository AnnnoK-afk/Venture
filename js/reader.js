/* Venture - reader upgrades: one section at a time with progress, section check-ins that feed the spaced review, a font speed test,
   pink noise, and plain mark-as-read buttons. Loads after uni.js, plan.js and extras.js. */
(function (KV) {
  'use strict';
  const E = KV.esc;
  const RS = KV.rs = { id: null, root: null, secs: [], bodyWords: 0, i: 0, sectOn: false, done: {}, chk: null, test: null, noise: null, qCache: {}, qBusy: {}, off: 0, sig: '' };
  const P = () => Object.assign({ sect: 1, chk: 1, vol: 0.1 }, KV.readerPrefs());
  const setP = (k, v) => { const p = KV.readerPrefs(); p[k] = v; KV.lsSet('readerPrefs', p); };
  const host = () => document.getElementById('readerHost');
  const reading = () => (RS.id && KV.S.col.readings[RS.id]) || null;
  const wc = s => (String(s || '').trim().match(/\S+/g) || []).length;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const secTitle = i => { const s = RS.secs[i]; return s ? (s.title || 'Part ' + (i + 1)) : ''; };
  // reading speed for the time estimates: dense course texts go at roughly two thirds of the pace measured on the font test's easy passages
  const speed = () => { const t = KV.lsGet('fontTest', null) || {}; const w = t.wpm && (t.wpm[P().font] || t.wpm[t.best]); return clamp(Math.round((w || 290) * 0.65), 110, 300); };

  function css() {
    if (document.getElementById('rscss')) return; const st = document.createElement('style'); st.id = 'rscss';
    st.textContent = `.rnav{position:sticky;top:0;z-index:40;background:var(--bg);border:1px solid var(--line2);border-radius:6px;padding:8px 10px;margin:0 0 8px;display:flex;flex-direction:column;gap:7px}
.rnav:empty{display:none}.rnav .r1{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center}.rnav .where{flex:1 1 200px;min-width:0;font-size:14px;line-height:1.35}.rnav .where b{font-weight:600}
.rnav .where .meta{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rnav .btn[disabled],.rfoot .btn[disabled]{opacity:.35;cursor:default}
.rbar{display:flex;gap:3px;height:9px}.rbar button{flex:1 1 0;min-width:5px;border:0;padding:0;border-radius:3px;background:var(--line2);cursor:pointer}
.rbar button.dn{background:var(--mute)}.rbar button.on{background:var(--accent)}.rbar button.end{opacity:.45}
.rfoot{margin:12px 0 48px}.rfoot:empty{display:none}.rfoot .go{display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between}.rfoot .btn.big{padding:12px 20px;font-size:13px}
.rchk .q{border:1px solid var(--line2);border-radius:6px;background:var(--bg);padding:12px 14px}.rchk .q .qt{font-size:16px;font-weight:500;line-height:1.45}
.rchk .q .ans{margin-top:8px;padding:8px 10px;border-left:3px solid var(--accent);background:var(--bg2);font-size:14.5px;line-height:1.55}
.rchk .q .acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}.rchk .q.ok{opacity:.6}`;
    document.head.appendChild(st);
  }
  const SHADOW_CSS = `[data-sec].sx{display:none!important}
.kvbody.testing .wrap{display:none}
.kvtest{display:none;max-width:var(--measure);margin:0 auto;padding:28px 20px 60px}.kvbody.testing .kvtest{display:block}
.kvtest h2{border:0;margin:0 0 .5em;padding:0;font-size:1.25em}.kvtest .pass{font-size:var(--size);line-height:var(--lh);min-height:9em;margin:14px 0 20px}
.kvtest .small{font:14px/1.5 system-ui,sans-serif;color:var(--ink2);margin:0 0 12px}
.kvtest button{font:600 14px system-ui,sans-serif;padding:10px 18px;border-radius:6px;border:1px solid var(--ink);background:var(--ink);color:var(--bg);cursor:pointer;margin:0 8px 8px 0}
.kvtest button.g{background:transparent;color:var(--ink)}
.kvtest table{border-collapse:collapse;margin:6px 0 16px;font:15px system-ui,sans-serif}.kvtest td,.kvtest th{padding:6px 22px 6px 0;text-align:left;border-bottom:1px solid var(--rule)}`;

  /* ---------- sections ---------- */
  const END_RX = /^(references?( and notes)?|bibliography|works cited|literature cited|notes|endnotes|acknowledge?ments?|funding|declaration of [\w ]+|disclosure statement|appendix( [a-z0-9]+)?|appendices|about the authors?|notes? on contributors?|orcid( id)?|further reading)\s*[:.]?$/i;
  function build(root) {
    const art = root.querySelector('article'); if (!art) return [];
    const kids = [...art.children]; const total = kids.reduce((a, el) => a + wc(el.textContent), 0);
    const secs = []; let cur = null, cum = 0;
    const isHead = el => /^H[2-4]$/.test(el.tagName);
    const start = (title, kind) => { const prev = cur; cur = { title: title || '', kind, els: [], words: 0 }; secs.push(cur); return prev; };
    kids.forEach(el => {
      const tag = el.tagName, cls = ' ' + (el.className || '') + ' ', txt = el.textContent.replace(/\s+/g, ' ').trim(), w = wc(txt);
      const head = isHead(el) && (txt.match(/[A-Za-z]/g) || []).length >= 4; // a stray two-letter 'heading' from a scan does not start a section
      const endish = cum > total * 0.5 && (cls.includes(' notes ') || (head && END_RX.test(txt.replace(/^[\d.\s]+/, ''))));
      if (!cur) start('Start', 'front');
      else if (endish && cur.kind !== 'end') start('Notes and references', 'end');
      else if (cur.kind !== 'end') {
        const lim = tag === 'H2' ? 120 : tag === 'H3' ? 450 : tag === 'H4' ? 700 : 0;
        if (head && cur.words >= lim) {
          const prev = start(txt, 'body');
          while (prev.els.length > 1 && isHead(prev.els[prev.els.length - 1])) { const h = prev.els.pop(), hw = wc(h.textContent); prev.words -= hw; cur.els.unshift(h); cur.words += hw; cur.title = h.textContent.replace(/\s+/g, ' ').trim() + ' ' + cur.title; } // a heading set on two lines stays together
          const lp = prev.els[prev.els.length - 1], lt = lp && lp.tagName === 'P' && !(lp.className || '').trim() ? lp.textContent.replace(/\s+/g, ' ').trim() : '';
          if (lt && prev.els.length > 1 && wc(lt) <= 14 && !/[.!?;,]$/.test(lt) && !lp.querySelector('img,sup')) { prev.els.pop(); prev.words -= wc(lt); cur.els.unshift(lp); cur.words += wc(lt); cur.title = lt + ' ' + cur.title; } // its first line, when the converter left that as a short plain line
        } else if (!head && cur.words >= 900 && w >= 25 && /^(P|BLOCKQUOTE|UL|OL)$/.test(tag) && !/ (footnote|li|source|rhead|subtitle|endnote) /.test(cls)) start(txt.split(' ').slice(0, 7).join(' ').replace(/[,;:.]+$/, '') + ' …', 'body'); // long unbroken text: cut at a paragraph and name the part by its first words
      }
      cur.els.push(el); cur.words += w; cum += w;
    });
    for (let k = secs.length - 1; k > 0; k--) if (secs[k].kind !== 'end' && secs[k - 1].kind !== 'end' && secs[k].words < 60) { secs[k - 1].els.push(...secs[k].els); secs[k - 1].words += secs[k].words; secs.splice(k, 1); }
    secs.forEach((s, k) => s.els.forEach(el => { el.dataset.sec = k; }));
    RS.bodyWords = secs.filter(s => s.kind !== 'end').reduce((a, s) => a + s.words, 0);
    return secs;
  }
  const navEl = () => document.getElementById('readerNav');
  function toTop() { const h = host(), n = navEl(); if (!h) return; const off = (n ? n.offsetHeight + (parseFloat(n.style.top) || 0) : 0) + 12; window.scrollTo(0, Math.max(0, h.getBoundingClientRect().top + window.scrollY - off)); }
  function apply(keepScroll) {
    const hide = RS.chk && !RS.chk.peek;
    RS.secs.forEach((s, k) => s.els.forEach(el => el.classList.toggle('sx', !!(hide || (RS.sectOn && k !== RS.i)))));
    const h0 = host(); if (h0) h0.style.display = hide ? 'none' : ''; // a check-in is answered with the text out of sight
    if (hide) document.querySelectorAll('.parabtn,.clipbar').forEach(x => { x.hidden = true; }); // the clip buttons belong to the hidden text
    navPatch(); footPatch(); if (!keepScroll) toTop();
    if (RS.sectOn && RS.id) { const pos = Object.assign({}, KV.lsGet('readerPos', {}) || {}); if (pos[RS.id] !== RS.i) { pos[RS.id] = RS.i; const ks = Object.keys(pos); if (ks.length > 60) delete pos[ks[0]]; KV.lsSet('readerPos', pos); } }
    clearTimeout(RS.pre); const i = RS.i, id = RS.id;
    if (needsCheck(i) && !RS.qCache[i]) RS.pre = setTimeout(() => { if (KV.view === 'reader' && RS.id === id && RS.i === i) questions(i); }, 20000); // have the questions ready by the time the section is read
  }
  function go(i, keepScroll) { RS.chk = null; RS.i = clamp(i, 0, RS.secs.length - 1); apply(keepScroll); }

  KV.readerMounted = function (root, r) {
    css(); testAbort();
    if (RS.id !== r.id) RS.done = {};
    RS.id = r.id; RS.root = root; RS.chk = null; RS.qBusy = {};
    const st = document.createElement('style'); st.textContent = SHADOW_CSS; root.appendChild(st);
    RS.secs = build(root); RS.sig = RS.secs.length + ':' + RS.bodyWords;
    const saved = r.chk && r.chk.v === RS.sig ? r.chk : {}; RS.qCache = {}; Object.keys(saved).forEach(k => { if (k !== 'v' && Array.isArray(saved[k])) RS.qCache[k] = saved[k]; });
    RS.sectOn = !!P().sect && RS.secs.length > 1;
    const pos = (KV.lsGet('readerPos', {}) || {})[r.id]; RS.i = clamp(Number(pos) || 0, 0, Math.max(0, RS.secs.length - 1));
    apply(true);
  };
  KV.readerNavPatch = function () { const want = !!P().sect && RS.secs.length > 1; if (want !== RS.sectOn) { RS.sectOn = want; RS.chk = null; apply(true); return; } if (RS.noise) RS.noise.g.gain.value = clamp(Number(P().vol) || 0.1, 0.02, 0.6); navPatch(); footPatch(); };
  KV.readerExtraTop = function (r) {
    const p = P(); const tb = (k, label, on, title) => `<button class="btn sm ${on ? '' : 'ghost'}" data-act="rp" data-k="${k}" data-t="1" title="${title}">${label}</button>`;
    return `<span class="label" style="margin-left:8px">reading</span>${tb('sect', 'one section at a time', p.sect, 'show one section at a time instead of one long scroll')}${tb('chk', 'check-ins', p.chk, 'a recall question or two after each section')}<button class="btn sm ghost" data-act="rsFontTest" title="two minutes: find the font you read fastest">font speed test</button><button class="btn sm ${RS.noise ? '' : 'ghost'}" data-act="rsNoise" title="steady pink noise in the background">pink noise</button>${RS.noise ? `<button class="btn x" data-act="rp" data-k="vol" data-d="-0.04" title="quieter">−</button><button class="btn x" data-act="rp" data-k="vol" data-d="0.04" title="louder">+</button>` : ''}`;
  };

  function navHtml() {
    const r = reading(); if (!r || !RS.secs.length || RS.test) return '';
    const n = RS.secs.length, on = RS.sectOn;
    const leftW = RS.secs.slice(on ? RS.i : 0).filter(x => x.kind !== 'end').reduce((a, x) => a + x.words, 0), mins = Math.max(1, Math.round(leftW / speed()));
    const where = on ? `<b>Section ${RS.i + 1} of ${n}</b> · ${leftW ? `about ${mins} min left` : 'notes and references'}<span class="meta">${E(secTitle(RS.i))}</span>` : `<b>Whole text</b> · about ${mins} min<span class="meta">sections are off</span>`;
    return `<div class="r1">${on ? `<button class="btn ghost sm" data-act="rsGo" data-d="-1" ${RS.i ? '' : 'disabled'} title="previous section (←)">‹ prev</button>` : ''}<div class="where">${where}</div>${on ? `<button class="btn sm" data-act="rsNext" title="next section (→)">${RS.i < n - 1 ? 'next ›' : 'finish'}</button>` : ''}</div>
      ${on ? `<div class="rbar">${RS.secs.map((x, k) => `<button class="${k < RS.i ? 'dn' : k === RS.i ? 'on' : ''}${x.kind === 'end' ? ' end' : ''}" style="flex-grow:${Math.max(1, Math.round(x.words / 60))}" data-act="rsGo" data-i="${k}" title="${E((k + 1) + '. ' + secTitle(k))}"></button>`).join('')}</div>` : ''}`;
  }
  function navPatch() { const n = navEl(); if (!n) return; const side = document.getElementById('side'); n.style.top = (document.documentElement.hasAttribute('data-tall') && side ? side.offsetHeight : 0) + 'px'; n.innerHTML = navHtml(); }
  const markBtn = r => r.status === 'done' ? '<span class="tag ink">✓ read</span>' : '<button class="btn big acc" data-act="rsMarkRead">✓ Mark as read</button>';
  function footHtml() {
    const r = reading(); if (!r || !RS.secs.length || RS.test) return '';
    if (RS.chk) return checkHtml();
    if (!RS.sectOn) return `<div class="go"><span class="meta">End of the text.</span>${markBtn(r)}</div>`;
    const n = RS.secs.length, last = RS.i >= n - 1, lastBody = RS.secs[RS.i].kind !== 'end' && RS.secs.slice(RS.i + 1).every(x => x.kind === 'end');
    return `<div class="go"><button class="btn ghost" data-act="rsGo" data-d="-1" ${RS.i ? '' : 'disabled'}>← previous</button><span class="meta">${last ? 'End of the reading.' : lastBody ? 'That was the last section of the text.' : 'Next: ' + E(secTitle(RS.i + 1))}</span><span style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${lastBody || last ? markBtn(r) : ''}${last ? '' : `<button class="btn ${lastBody ? 'ghost' : 'big'}" data-act="rsNext">${lastBody ? 'notes and references →' : 'Next section →'}</button>`}</span></div>`;
  }
  function footPatch() { const f = document.getElementById('readerFoot'); if (f) f.innerHTML = footHtml(); }

  KV.actions.rsGo = el => { if (!RS.secs.length) return; go(el.dataset.i != null ? Number(el.dataset.i) : RS.i + Number(el.dataset.d || 0)); };
  KV.actions.rsNext = () => { if (!RS.secs.length) return; if (needsCheck(RS.i)) return openCheck('next'); advance(); };
  function advance() { if (RS.i < RS.secs.length - 1) go(RS.i + 1); else { const r = reading(); if (r && r.status !== 'done') markRead(); else KV.toast('End of the reading'); } }

  /* ---------- mark as read ---------- */
  function setRead(id, done) { const r = KV.S.col.readings[id]; if (!r) return null; const prev = { status: r.status || 'todo', doneAt: r.doneAt || null }; KV.save('readings', id, Object.assign({}, r, { status: done ? 'done' : 'todo', doneAt: done ? KV.today() : null })); return prev; }
  const restore = list => list.forEach(([id, prev]) => { const x = KV.S.col.readings[id]; if (x) KV.save('readings', id, Object.assign({}, x, prev)); });
  function markRead() { const id = RS.id, prev = setRead(id, true); if (!prev) return; if (KV.undoToast) KV.undoToast('Marked as read', () => restore([[id, prev]]), 'Undo', 'Back to unread'); else KV.toast('Marked as read'); }
  KV.actions.rsMarkRead = () => { if (needsCheck(RS.i)) return openCheck('mark'); markRead(); };
  KV.actions.readMark = el => { const id = el.dataset.id, r = KV.S.col.readings[id]; if (!r) return; const was = r.status === 'done', prev = setRead(id, !was); if (!was && KV.undoToast) KV.undoToast('Marked as read', () => restore([[id, prev]]), 'Undo', 'Back to unread'); };
  KV.actions.readAllDone = el => {
    const c = el.dataset.course, u = el.dataset.unit; const list = KV.list('readings').filter(r => (r.course || 'Other') === c && (r.unit || 'General') === u && r.status !== 'done'); if (!list.length) return;
    const prev = list.map(r => [r.id, setRead(r.id, true)]);
    if (KV.undoToast) KV.undoToast(`${list.length} reading${list.length === 1 ? '' : 's'} marked as read`, () => restore(prev), 'Undo', 'Back to unread');
  };

  /* ---------- check-ins: a recall question or two after each section; missed ones join the spaced review ---------- */
  function needsCheck(i) { const s = RS.secs[i]; return !!(P().chk && RS.sectOn && s && s.kind !== 'end' && s.words >= (s.kind === 'front' ? 350 : 150) && !RS.done[i]); }
  async function askSazed(i) {
    const r = reading(), s = RS.secs[i]; if (!r || !s) throw new Error('gone');
    const text = s.els.filter(el => !/\b(footnote|rhead|source|endnote)\b/.test(el.className || '')).map(el => el.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n').slice(0, 9000);
    const sem = KV.list('seminars').find(x => x.course === r.course && x.unit && x.unit === r.unit);
    const semQ = sem ? (sem.questions || []).map(q => `${q.n || ''} ${q.q || ''}`.trim()).join('\n') : '';
    const prompt = `You are ${KV.names.assistant}, the assistant inside ${KV.names.system}, a student's personal study system. Write check-in questions for retrieval practice, asked straight after he reads one section of a course reading.\n\nReading: ${r.title} (${r.course || ''}). Section ${i + 1} of ${RS.secs.length}: "${secTitle(i)}".\n${semQ ? `\nSeminar discussion questions for this unit. If this section helps answer one of them, aim a check-in at that part:\n${semQ}\n` : ''}\nSection text:\n"""\n${text}\n"""\n\nReturn ONLY a JSON array with 1 or 2 objects of the form {"q": "...", "a": "..."}. Each question must be answerable from this section alone and ask him to recall a key claim, concept or argument in his own words (no trivia, no page numbers, no yes/no questions). Each answer is 1 or 2 plain sentences that use only the section text. No em dashes.`;
    const sample = window.claude && window.claude.use ? await window.claude.use('sample').catch(() => null) : null;
    if (!sample) throw Object.assign(new Error('offline'), { code: 'offline' });
    const res = await Promise.race([sample(prompt, { modelTier: 'quick', cache: true }), new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'timeout' })), 45000))]);
    const m = String((res && res.text) || '').match(/\[[\s\S]*\]/); const arr = m ? JSON.parse(m[0]) : [];
    const qs = (Array.isArray(arr) ? arr : []).map(x => ({ q: String((x && x.q) || '').trim(), a: String((x && x.a) || '').trim() })).filter(x => x.q).slice(0, 2);
    if (!qs.length) throw new Error('empty'); return qs;
  }
  function questions(i) {
    if (RS.qCache[i]) return Promise.resolve(RS.qCache[i]);
    if (RS.off > Date.now()) return Promise.resolve(null);
    const id = RS.id, sig = RS.sig;
    if (!RS.qBusy[i]) RS.qBusy[i] = askSazed(i).then(qs => {
      if (RS.id !== id) return qs; RS.qCache[i] = qs; const r = reading();
      if (r) KV.save('readings', id, Object.assign({}, r, { chk: Object.assign({}, r.chk && r.chk.v === sig ? r.chk : {}, { v: sig, [i]: qs }) })); // keep them: the same questions next time, on any device
      return qs;
    }).catch(e => { if (/offline|not_granted|rate_limited/.test((e && e.code) || '')) RS.off = Date.now() + 10 * 60000; return null; }).finally(() => { delete RS.qBusy[i]; });
    return RS.qBusy[i];
  }
  const FREE = [{ q: 'In one or two sentences: what was the main point of this section?', a: '', free: true }];
  function openCheck(then) {
    const i = RS.i; RS.chk = { i, then, qs: null, shown: {}, mark: {}, peek: false }; apply(false);
    questions(i).then(qs => { if (!RS.chk || RS.chk.i !== i) return; RS.chk.qs = qs && qs.length ? qs : FREE; footPatch(); });
    setTimeout(() => { if (RS.chk && RS.chk.i === i && !RS.chk.qs) { RS.chk.qs = FREE; RS.chk.slow = true; footPatch(); } }, 12000); // never leave him waiting on a question
  }
  function checkHtml() {
    const c = RS.chk, n = RS.secs.length; const qs = c.qs;
    const body = !qs ? `<div class="meta cursor">${E(KV.names.assistant)} is writing a question</div>` : qs.map((q, k) => `<div class="q ${c.mark[k] === 'got' ? 'ok' : ''}"><div class="qt">${qs.length > 1 ? (k + 1) + '. ' : ''}${E(q.q)}</div>${c.shown[k] ? `<div class="ans">${q.a ? E(q.a) : 'No model answer for this one. Use "look at the section again" and compare it with what you said.'}</div><div class="acts">${c.mark[k] ? `<span class="tag ${c.mark[k] === 'got' ? 'ink' : 'acc'}">${c.mark[k] === 'got' ? 'got it' : 'missed · comes back tomorrow'}</span>` : `<button class="btn sm" data-act="rsChkMark" data-k="${k}" data-v="got">got it</button><button class="btn sm ghost" data-act="rsChkMark" data-k="${k}" data-v="miss">missed it</button>`}</div>` : `<div class="acts"><button class="btn sm" data-act="rsChkShow" data-k="${k}">${q.a ? 'show answer' : 'I have said it'}</button><span class="meta">say it in your head or out loud first</span></div>`}</div>`).join('');
    return `<section class="card hot rchk"><div class="strip"><span>Check-in · section ${c.i + 1} of ${n}</span><b>${c.peek ? 'text shown' : 'without looking back'}</b></div><div class="body">${body}
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center"><button class="btn x" data-act="rsChkPeek">${c.peek ? 'hide the text again' : 'look at the section again'}</button><span style="display:flex;gap:8px;align-items:center"><button class="btn x" data-act="rsChkDone" data-skip="1">skip</button><button class="btn" data-act="rsChkDone">${c.then === 'mark' ? 'Finish →' : 'Continue →'}</button></span></div>
      <div class="meta">Missed questions are added to this reading's self-test and come back in Today after 1, 3 and 7 days.</div></div></section>`;
  }
  KV.actions.rsChkShow = el => { if (!RS.chk) return; RS.chk.shown[el.dataset.k] = 1; footPatch(); };
  KV.actions.rsChkPeek = () => { if (!RS.chk) return; RS.chk.peek = !RS.chk.peek; apply(true); };
  KV.actions.rsChkMark = el => {
    const c = RS.chk; if (!c || !c.qs) return; const k = Number(el.dataset.k), q = c.qs[k]; if (!q) return; c.mark[k] = el.dataset.v === 'got' ? 'got' : 'miss';
    if (c.mark[k] === 'miss') { const r = reading(); if (r) { const text = q.free ? `What is the main point of the section "${secTitle(c.i)}"?` : q.q; const qs = (r.qs || []).slice(); if (!qs.some(x => x.q === text)) { qs.push({ q: text, a: q.a || `Reread section ${c.i + 1}: ${secTitle(c.i)}.`, src: 'checkin' }); KV.save('readings', RS.id, Object.assign({}, r, { qs, rev: { step: 0, next: KV.ymd(KV.addDays(new Date(), 1)) } })); } } }
    footPatch();
  };
  KV.actions.rsChkDone = () => { const c = RS.chk; if (!c) return; RS.done[c.i] = 1; RS.chk = null; if (c.then === 'mark') { apply(true); markRead(); } else advance(); };

  /* ---------- font speed test: eight short passages, two per font, order mirrored so that tiring does not favour a font ---------- */
  const FONTS = [['atkinson', 'Atkinson'], ['lexend', 'Lexend'], ['serif', 'Literata'], ['system', 'System']];
  const fontName = f => (FONTS.find(x => x[0] === f) || [f, f])[1];
  const PASS = [
    'A lighthouse keeper once had to climb the tower every evening to light the lamp by hand. The work was simple but could not be skipped, because ships relied on that single point of light to judge their distance from the rocks. Today most lighthouses run on timers and sensors, and the keepers are gone. The towers remain useful all the same, since a visible landmark still helps sailors confirm what their screens are telling them.',
    'Bread needs only flour, water, salt and yeast, yet small changes produce very different loaves. More water gives a looser dough and larger holes in the crumb. A longer, cooler rise gives the yeast time to develop flavour. A hot oven with steam in the first minutes lets the crust stretch before it sets. Bakers learn these effects by repeating the same recipe many times and changing one thing at a time.',
    'City trams fell out of favour in the middle of the last century, when buses seemed cheaper and more flexible. Many towns pulled up their rails and paved over the routes. Several decades later the same towns began laying new tracks. Trams carry more people per driver than buses, they run on electricity, and passengers tend to trust a route that is fixed in the street and cannot quietly be moved.',
    'A glacier is a river of ice that moves slowly downhill under its own weight. Snow that falls high on the mountain is pressed into ice over many years, while the lower end melts each summer. If more snow arrives than melts, the glacier grows and its front advances. If melting wins, the front retreats up the valley and leaves behind a line of broken rock that marks where it once stood.',
    'Honeybees share information about food by moving in patterns on the comb. A worker that has found good flowers returns to the hive and walks a short straight line while shaking her body, then circles back and repeats it. The direction of the line shows where the flowers lie in relation to the sun. The length of the shaking run tells the other bees roughly how far they will need to fly.',
    'Early maps were made by walking the land and measuring angles between hilltops and towers. Surveyors built chains of triangles across whole countries, each one fixed to the last, so that a small mistake at the start could grow into a large one at the far end. To control this they measured some lines twice, from both directions, and compared the results. The method was slow, but the maps it produced stayed in use for generations.',
    'Public libraries began as rooms where members paid a fee to borrow from a shared shelf. The idea of lending books to anyone, without charge, spread during the nineteenth century as towns started to fund reading rooms from local taxes. Supporters argued that an informed public was worth the cost. Critics worried that people would borrow only novels. Both turned out to be partly right, and libraries have balanced the two ever since.',
    'Tea leaves all come from the same plant, and the difference between green and black tea lies in what happens after picking. For green tea the leaves are heated quickly, which stops them from darkening and keeps a fresh, grassy taste. For black tea the leaves are rolled and left in the air for several hours. They turn brown and develop a stronger flavour before they are finally dried and packed.'
  ];
  function testBox() { const root = RS.root; if (!root) return null; let box = root.querySelector('.kvtest'); if (!box) { const kb = root.querySelector('.kvbody'); if (!kb) return null; box = document.createElement('div'); box.className = 'kvtest'; kb.prepend(box); box.addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (b) testAct(b.dataset.t, b.dataset.v); }); } return box; }
  function testAbort() { const t = RS.test; RS.test = null; if (!t) return; const root = RS.root, kb = root && root.querySelector('.kvbody'); if (kb) kb.classList.remove('testing'); if (KV.applyReaderPrefs) KV.applyReaderPrefs(); }
  function testPaint() {
    const t = RS.test, box = testBox(), h = host(); if (!t || !box || !h) return; const n = t.steps.length;
    if (t.k < 0) box.innerHTML = `<h2>Font speed test</h2><p class="small">About two minutes. You read ${n} short passages, two in each of the four fonts. Read each one once, at your normal pace and for meaning, then press <b>Done</b> or the space bar straight away. At the end you see your speed in each font.</p><button data-t="start">Start</button><button class="g" data-t="cancel">Cancel</button>`;
    else if (t.k < n) { const s = t.steps[t.k]; h.dataset.font = s.font; box.innerHTML = `<p class="small">Passage ${t.k + 1} of ${n}</p><div class="pass">${E(s.text)}</div><button data-t="done">Done (space)</button><button class="g" data-t="cancel">Cancel</button>`; requestAnimationFrame(() => requestAnimationFrame(() => { t.t0 = performance.now(); })); }
    else {
      const rows = FONTS.map(([f, name]) => { const x = t.res[f]; return { f, name, wpm: x && x.ms ? Math.round(x.w / (x.ms / 60000)) : 0 }; }).sort((a, b) => b.wpm - a.wpm); const best = rows[0], cur = rows.find(x => x.f === t.prev);
      if (KV.applyReaderPrefs) KV.applyReaderPrefs();
      if (!best || !best.wpm || rows.some(x => !x.wpm)) { box.innerHTML = `<h2>Not enough clean passages</h2><p class="small">Some passages were finished too fast or too slowly to count. Run it again when you can give it two quiet minutes.</p><button data-t="again">Run again</button><button class="g" data-t="cancel">Close</button>`; return; }
      const wpm = {}; rows.forEach(x => { wpm[x.f] = x.wpm; }); KV.lsSet('fontTest', { at: KV.today(), wpm, best: best.f });
      const gain = cur && cur.wpm ? Math.round((best.wpm / cur.wpm - 1) * 100) : 0;
      box.innerHTML = `<h2>Your reading speed by font</h2><table><tr><th>Font</th><th>Words per minute</th></tr>${rows.map(x => `<tr><td>${E(x.name)}${x.f === t.prev ? ' (current)' : ''}</td><td>${x.wpm}${x.f === best.f ? ' · fastest' : ''}</td></tr>`).join('')}</table>
        <p class="small">${best.f === t.prev ? `You already read fastest in ${E(best.name)}.` : `${E(best.name)} was ${gain}% faster than ${E(fontName(t.prev))}.`} A gap under about 10% is within the noise of a two-minute test, so run it again on another day before trusting a close result. The time estimates in the reader now use your measured speed.</p>
        ${best.f === t.prev ? '' : `<button data-t="use" data-v="${best.f}">Use ${E(best.name)}</button>`}<button class="g" data-t="cancel">${best.f === t.prev ? 'Close' : 'Keep ' + E(fontName(t.prev))}</button><button class="g" data-t="again">Run again</button>`;
    }
  }
  function testAct(a, v) {
    const t = RS.test; if (!t) return;
    if (a === 'cancel') { testAbort(); apply(true); return; }
    if (a === 'again') { testAbort(); KV.actions.rsFontTest(); return; }
    if (a === 'use') { setP('font', v); testAbort(); apply(true); if (KV.readerPatch) KV.readerPatch(); KV.toast('Reader font set to ' + fontName(v)); return; }
    if (a === 'start') { t.k = 0; testPaint(); toTop(); return; }
    if (a === 'done' && t.k >= 0 && t.k < t.steps.length && t.t0) {
      const s = t.steps[t.k], ms = performance.now() - t.t0, w = s.words / (ms / 60000);
      if (w >= 80 && w <= 900) { const x = t.res[s.font] = t.res[s.font] || { w: 0, ms: 0 }; x.w += s.words; x.ms += ms; } // a skipped or abandoned passage does not count
      t.k++; t.t0 = 0; testPaint(); toTop();
    }
  }
  KV.actions.rsFontTest = () => {
    const root = RS.root, kb = root && root.querySelector('.kvbody'); if (!kb) return; RS.chk = null;
    const order = shuffle(FONTS.map(f => f[0])), seq = order.concat(order.slice().reverse()), texts = shuffle(PASS.slice());
    RS.test = { steps: seq.map((f, k) => ({ font: f, text: texts[k], words: wc(texts[k]) })), k: -1, res: {}, prev: P().font, t0: 0 };
    kb.classList.add('testing'); navPatch(); footPatch(); testPaint(); toTop();
  };

  /* ---------- pink noise ---------- */
  function noiseOff() { const n = RS.noise; RS.noise = null; if (!n) return; try { n.src.stop(); n.ctx.close(); } catch (e) { /* already closed */ } }
  KV.actions.rsNoise = () => {
    if (RS.noise) { noiseOff(); if (KV.readerPatch) KV.readerPatch(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) throw new Error('no audio');
      const ctx = new AC(), sr = ctx.sampleRate, len = Math.floor(sr * 10), fade = Math.floor(sr * 0.5), raw = new Float32Array(len + fade);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < raw.length; i++) { const w = Math.random() * 2 - 1; b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; }
      const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = i < fade ? raw[i] * Math.sqrt(i / fade) + raw[len + i] * Math.sqrt(1 - i / fade) : raw[i]; // the end of the loop runs into its start without a click
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; const g = ctx.createGain(); g.gain.value = clamp(Number(P().vol) || 0.1, 0.02, 0.6); src.connect(g); g.connect(ctx.destination); src.start();
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
      RS.noise = { ctx, src, g };
    } catch (e) { RS.noise = null; KV.toast('Sound is blocked in this window'); }
    if (KV.readerPatch) KV.readerPatch();
  };

  /* ---------- leaving the reader, keys ---------- */
  const escBefore = KV.onEscape; // Esc closes the font test or a check-in before it leaves the reader
  KV.onEscape = () => { if (KV.view === 'reader' && RS.test) { testAbort(); apply(true); return true; } if (KV.view === 'reader' && RS.chk) { RS.chk = null; apply(true); return true; } return escBefore ? escBefore() : false; };
  KV.hooks.afterRender.push(view => { if (view !== 'reader') { testAbort(); noiseOff(); RS.chk = null; clearTimeout(RS.pre); } });
  document.addEventListener('keydown', e => {
    if (KV.view !== 'reader' || e.metaKey || e.ctrlKey || e.altKey || /^(input|textarea|select)$/i.test((e.target.tagName || ''))) return;
    if (KV.doorUp && KV.doorUp()) return;
    const t = RS.test;
    if (t) { if ((e.key === ' ' || e.key === 'Enter') && t.k >= 0 && t.k < t.steps.length) { e.preventDefault(); testAct('done'); } return; }
    if (!RS.secs.length || KV.detail) return;
    if (e.key === 'ArrowRight' && RS.sectOn && !RS.chk) { e.preventDefault(); KV.actions.rsNext(); }
    else if (e.key === 'ArrowLeft' && RS.sectOn && !RS.chk && RS.i > 0) { e.preventDefault(); go(RS.i - 1); }
  });

  /* ---------- seed records: seminar packs shipped as files (data/seed/*.json) are copied into the database once ---------- */
  let seedTries = 0;
  (async function seed() {
    if (!KV.db) { if (!KV.dbGone && seedTries++ < 20) setTimeout(seed, 3000); return; }
    let idx; try { const res = await fetch('data/seed/index.json', { cache: 'no-store' }); if (!res.ok) return; idx = await res.json(); } catch (e) { return; }
    for (const it of Array.isArray(idx) ? idx : []) {
      try {
        if (!it || !/^[a-z]+$/.test(it.col || '') || !/^[\w-]+$/.test(it.id || '') || !/^[\w.-]+\.json$/.test(it.file || '') || !KV.S.col[it.col]) continue;
        await KV.whenLoaded('col:' + it.col, 20000); if (!KV.db || !KV.loaded['col:' + it.col]) continue; // never write before the collection has arrived
        const cur = KV.S.col[it.col][it.id], v = Number(it.v) || 1; if (cur && (!cur.seed || Number(cur.seed) >= v)) continue; // already there, or made by hand: left alone
        const res = await fetch('data/seed/' + it.file, { cache: 'no-store' }); if (!res.ok) continue; const doc = await res.json(); if (!doc || typeof doc !== 'object' || Array.isArray(doc)) continue;
        await KV.save(it.col, it.id, Object.assign({}, doc, { seed: v }));
      } catch (e) { console.warn('seed', it && it.id, e); }
    }
  })();
})(window.KV);
