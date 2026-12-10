/* Venture - daily loop (morning plan, top 3, shutdown), undo, slip prompt, add-form folds, time-blocking, retrieval practice */
(function (KV) {
  const E = KV.esc;
  const tomorrow = () => KV.ymd(KV.addDays(new Date(), 1));
  const nowHM = () => { const d = new Date(); return KV.hm(d.getHours() * 60 + d.getMinutes()); };

  /* ---------- undo instead of instant delete ---------- */
  let lastUndo = null;
  KV.undoToast = function (msg, fn, label, okMsg) {
    document.querySelectorAll('.toast.undo').forEach(x => x.remove());
    const t = document.createElement('div'); t.className = 'toast undo'; t.setAttribute('role', 'status');
    t.innerHTML = '<span></span><button type="button"></button>'; t.querySelector('span').textContent = msg; t.querySelector('button').textContent = label || 'Undo';
    let used = false; const run = () => { if (used) return; used = true; try { fn(); } catch (e) { console.warn(e); } t.remove(); lastUndo = null; if (okMsg !== false) KV.toast(okMsg || 'Restored'); };
    t.querySelector('button').addEventListener('click', run); document.body.appendChild(t); lastUndo = run;
    setTimeout(() => { t.remove(); if (lastUndo === run) lastUndo = null; }, 6000);
  };
  const rawDel = KV.del;
  KV.del = function (col, id, opt) {
    const d = KV.S.col[col] && KV.S.col[col][id]; const snap = d ? JSON.parse(JSON.stringify(d)) : null;
    const p = rawDel(col, id);
    if (snap && !(opt && opt.noUndo)) { const name = snap.title || snap.name || snap.ticker || snap.q || (snap.text || '').slice(0, 40) || 'item'; KV.undoToast(`Deleted "${String(name).slice(0, 48)}"`, () => KV.save(col, id, snap)); }
    return p;
  };
  document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && lastUndo && !/^(input|textarea|select)$/i.test(e.target.tagName)) { e.preventDefault(); lastUndo(); } });

  /* ---------- top 3 ---------- */
  const topOpen = day => KV.list('tasks').filter(t => t.top === day && !t.done);
  KV.actions.taskStar = el => {
    const t = KV.S.col.tasks[el.dataset.id]; if (!t) return; const today = KV.today();
    if (t.top === today) { KV.save('tasks', el.dataset.id, Object.assign({}, t, { top: null, topAt: null })); return; }
    if (topOpen(today).length >= 3) { KV.toast('Top 3 is full: unstar one first'); return; }
    KV.save('tasks', el.dataset.id, Object.assign({}, t, { top: today, topAt: new Date().toISOString() }));
  };

  /* ---------- slip prompt (rolled 3+ times) ---------- */
  KV.actions.slip = el => {
    const id = el.dataset.id, t = KV.S.col.tasks[id]; if (!t) return; const v = el.dataset.v, today = KV.today();
    if (v === 'today') { const room = topOpen(today).length < 3; KV.save('tasks', id, Object.assign({}, t, { due: today, rolled: 0, due0: null, top: room ? today : t.top, topAt: room ? new Date().toISOString() : t.topAt })); KV.toast(room ? 'Starred for today' : 'Due today (top 3 already full)'); }
    if (v === 'week') { KV.save('tasks', id, Object.assign({}, t, { due: KV.ymd(KV.addDays(new Date(), 7)), rolled: 0, due0: null })); KV.toast('Moved to next week'); }
    if (v === 'split') { if (KV.taskSheetFold) KV.taskSheetFold(id, 'split'); KV.openDetail('task', id); setTimeout(() => { const a = document.querySelector('#detail textarea[name="steps"]'); if (a) { a.focus(); a.scrollIntoView({ block: 'center' }); } }, 40); }
    if (v === 'drop') KV.del('tasks', id);
  };

  /* ---------- day plans: morning plan + evening shutdown, kept inline on Today ---------- */
  KV.shutdownOpen = false;
  function savePlan(patch, day) {
    day = day || KV.today(); const all = Object.assign({}, KV.doc('day/plans')); const cut = KV.ymd(KV.addDays(new Date(), -60));
    Object.keys(all).forEach(k => { if (k < cut) delete all[k]; });
    all[day] = Object.assign({}, all[day] || {}, patch); return KV.setDoc('day/plans', all);
  }
  function freeToday() {
    const n = new Date(); const nowM = n.getHours() * 60 + n.getMinutes(); const from = Math.max(nowM, 8 * 60), to = 23 * 60; if (from >= to) return 0;
    let busy = 0; KV.eventsOn(KV.today()).forEach(e => { const s = Math.max(from, KV.mins(e.start)), en = Math.min(to, KV.mins(e.end)); if (en > s) busy += en - s; });
    return Math.max(0, to - from - busy);
  }
  const hrs = m => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m}m`;

  KV.planCard = function (top) {
    const today = KV.today(); const p = (KV.doc('day/plans') || {})[today] || {}; const row = KV.taskRow;
    const topDone = top.filter(t => t.done).length;
    // closed day
    if (p.shutdown && !KV.shutdownOpen) {
      return `<section class="card"><div class="strip"><span>Day closed</span><b>shut down ${E(p.shutdown.at || '')} · <a href="#" data-act="planReopen">reopen</a></b></div><div class="body">
        <div class="meta">Top 3: ${topDone} of ${top.length} done.</div>${top.map(row).join('')}
        ${p.shutdown.first ? `<div class="label" style="margin-top:6px">Tomorrow starts with</div><div style="font-size:16px;font-weight:600">${E(p.shutdown.first)}</div>` : ''}
        ${p.shutdown.note ? `<div class="meta" style="margin-top:4px">“${E(p.shutdown.note)}”</div>` : ''}${(KV.doc('day/ratings')[today] || {}).r ? `<div class="meta">Day rated ${KV.doc('day/ratings')[today].r}/5</div>` : ''}
      </div></section>`;
    }
    // evening shutdown
    if (KV.shutdownOpen) {
      const left = KV.list('tasks').filter(t => !t.done && t.due && t.due <= today).sort(KV.by(t => (t.top === today ? '0' : '1') + t.title));
      return `<section class="card"><div class="strip"><span>Shutdown</span><b>about 2 min · <a href="#" data-act="shutCancel">cancel</a></b></div><div class="body"><div class="steps">
        <div class="step"><div class="label"><i>1</i> Tick what got done</div>${top.map(row).join('') || '<div class="meta">No top 3 today.</div>'}</div>
        <div class="step"><div class="label"><i>2</i> Leftovers · move them on purpose</div>${left.map(t => `<div class="row"><span class="t">${E(t.title)}${t.top === today ? ' <span class="meta">★</span>' : ''}</span><button class="btn x" data-act="shutMove" data-v="tomorrow" data-id="${t.id}">tomorrow</button><button class="btn x" data-act="shutMove" data-v="someday" data-id="${t.id}">someday</button><button class="btn x" data-act="shutMove" data-v="drop" data-id="${t.id}">drop</button></div>`).join('') || '<div class="meta">Nothing left over. Clean day.</div>'}</div>
        <div class="step"><div class="label"><i>3</i> Close the loop</div><form class="form" data-form="shutdown">
          <label class="full"><span>Tomorrow starts with</span><input class="in" name="first" placeholder="the first thing you'll do (lands in tomorrow's top 3)" autocomplete="off"></label>
          <label class="full"><span>One line about today (optional)</span><input class="in" name="note" autocomplete="off"></label>
          <div class="full"><span class="label">Rate the day</span><div style="display:flex;gap:6px;margin-top:4px">${[1, 2, 3, 4, 5].map(n => `<label style="flex-direction:row;align-items:center;gap:4px;cursor:pointer"><input type="radio" name="rating" value="${n}"> ${n}</label>`).join('')}</div></div>
          <label class="full"><span>Tags (optional)</span><input class="in" name="tags" placeholder="gym, slept well, long shift" autocomplete="off"></label>
          <div class="full"><button class="btn">Shutdown complete</button></div></form></div>
      </div></div></section>`;
    }
    // morning plan
    if (!p.planned && !p.skipped) {
      const y = KV.ymd(KV.addDays(new Date(), -1)); const yp = (KV.doc('day/plans') || {})[y] || {};
      const doneY = KV.list('tasks').filter(t => t.done && t.doneAt === y).length;
      const rolledIn = KV.list('tasks').filter(t => !t.done && t.rolled && t.due === today);
      const horizon = KV.ymd(KV.addDays(new Date(), 2));
      const cands = KV.list('tasks').filter(t => !t.done && t.top !== today && (!t.due || t.due <= horizon)).sort(KV.by(t => (t.due || '9999') + (t.time || '99'))).slice(0, 8);
      const openTop = top.filter(t => !t.done); const est = KV.sum(openTop, t => Number(t.est || 0)); const noEst = openTop.filter(t => !t.est).length; const free = freeToday();
      return `<section class="card"><div class="strip"><span>Plan today</span><b>about 2 min · <a href="#" data-act="planSkip">skip</a></b></div><div class="body"><div class="steps">
        <div class="step"><div class="label"><i>1</i> Yesterday + today</div><div class="meta">${doneY} task${doneY === 1 ? '' : 's'} done${rolledIn.length ? ` · ${rolledIn.length} rolled into today` : ''}${yp.shutdown && yp.shutdown.first ? ` · you said today starts with <b style="color:var(--ink)">${E(yp.shutdown.first)}</b>` : ''}</div>
          ${p.brief ? `<div class="dtext" style="font-size:13.5px;margin-top:6px">${E(p.brief)}</div>` : `<button class="btn ghost sm" data-act="brief" style="margin-top:6px">Brief me (${E(KV.names.assistant)})</button><div id="briefOut" class="meta" style="white-space:pre-wrap"></div>`}</div>
        <div class="step"><div class="label"><i>2</i> Pick your top 3 · ${openTop.length}/3</div>${top.map(row).join('')}${top.length ? '<div style="height:6px"></div>' : ''}${cands.map(row).join('') || '<div class="meta">No open tasks for the next few days.</div>'}
          <form data-form="capture" style="margin-top:6px"><input class="in" name="q" aria-label="Quick capture" placeholder="add one: 'draft intro ~1h uni'" autocomplete="off"></form></div>
        ${openTop.length ? `<div class="step"><div class="label"><i>2b</i> Pick one highlight · 60-90 min</div><div style="display:flex;flex-wrap:wrap;gap:6px">${openTop.map(t => `<button class="btn sm ${t.hl === today ? '' : 'ghost'}" data-act="hlSet" data-id="${t.id}">◆ ${E(t.title.slice(0, 40))}</button>`).join('')}</div><div class="meta">Choose for urgency, satisfaction or joy.</div></div>` : ''}
        <div class="step"><div class="label"><i>3</i> Does it fit?</div><div class="bar ${est > free ? 'over' : 'hot'}" style="height:8px"><i style="width:${free ? Math.min(100, est / free * 100).toFixed(0) : 100}%"></i></div>
          <div class="meta">Top 3 ≈ ${hrs(est)} · about ${hrs(free)} free today after events${noEst ? ` · ${noEst} without an estimate (open it, or capture with ~45m)` : ''}${est > free ? ' · <span style="color:var(--bad)">more than today holds: move one</span>' : ''}</div></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="planLock">Lock in plan</button></div>
      </div></div></section>`;
    }
    // planned day: the top 3
    const late = new Date().getHours() >= 18;
    return `<section class="card"><div class="strip"><span>Today's top 3</span><b>${p.planned ? 'planned ' + E(p.at || '') : 'unplanned'} · <a href="#" data-act="planEdit">re-plan</a></b></div><div class="body" style="gap:0">
      ${p.brief ? `<details style="margin-bottom:6px"><summary class="meta" style="cursor:pointer">${E(KV.names.assistant)}'s brief</summary><div class="dtext" style="font-size:13.5px">${E(p.brief)}</div></details>` : ''}
      ${top.slice().sort(KV.by(t => t.hl === today ? 0 : 1)).map(row).join('') || '<div class="empty">No top 3 yet. Star ☆ a task to add it.</div>'}
      ${top.length && !top.some(t => t.hl === today) ? `<div class="meta" style="padding-top:6px">No highlight yet: ${top.filter(t => !t.done).map(t => `<a href="#" data-act="hlSet" data-id="${t.id}">◆ ${E(t.title.slice(0, 30))}</a>`).join(' · ')}</div>` : ''}
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding-top:10px"><span class="meta" style="flex:1">${top.length ? `${topDone} of ${top.length} done` : ''}${top.some(t => t.est && !t.done) ? ` · ${hrs(KV.sum(top.filter(t => !t.done), t => Number(t.est || 0)))} left` : ''}</span><button class="btn ${late ? '' : 'ghost'} sm" data-act="shutOpen">Shut down day</button></div>
    </div></section>`;
  };
  KV.actions.hlSet = el => { const t = KV.S.col.tasks[el.dataset.id]; if (!t) return; const today = KV.today(); KV.list('tasks').filter(x => x.hl === today && x.id !== el.dataset.id).forEach(x => KV.save('tasks', x.id, Object.assign({}, KV.S.col.tasks[x.id], { hl: null }))); KV.save('tasks', el.dataset.id, Object.assign({}, t, { hl: t.hl === today ? null : today, top: today })); };
  KV.actions.brief = async el => {
    const out = document.getElementById('briefOut'); if (el) { el.disabled = true; el.textContent = 'Writing…'; }
    const st = KV.doc('settings/app'); const w = KV.doc('weather/now');
    const ctx = KV.context('today') + `\nWeather: ${w && w.temp != null ? Math.round(w.temp) + '° ' + (w.cond || '') : 'unknown'}.\nFree gaps today: ${KV.freeGaps ? KV.freeGaps(KV.today(), 8 * 60, 23 * 60).map(g => KV.hm(g[0]) + '-' + KV.hm(g[1])).join(', ') : '?'}.\nFocus this week: ${(KV.focusWeekMin() / 60).toFixed(1)} of ${st.focusTarget || 10} h.`;
    try { const txt = await KV.sampleText(`You are ${KV.names.assistant} inside ${KV.names.system}. Write the user's morning brief: at most 5 short lines, plain prose, no em dashes, no lists symbols. Cover: the shape of the day (shift/classes), the most urgent deadline, what to pick for the top 3, and one practical note (weather or a free gap). Use only this data.\n\n${ctx}`, t => { if (out) out.textContent = t; });
      savePlan({ brief: txt.trim() }); }
    catch (e) { if (out) out.textContent = e.code === 'offline' ? `${KV.names.assistant} is offline here (open Venture inside claude.ai).` : 'Could not write the brief.'; if (el) { el.disabled = false; el.textContent = 'Brief me'; } }
  };
  KV.actions.planLock = () => { savePlan({ planned: true, at: nowHM() }); KV.toast('Plan locked in'); };
  KV.actions.planSkip = () => { savePlan({ skipped: true }); };
  KV.actions.planEdit = () => { savePlan({ planned: false, skipped: false }); };
  KV.actions.planReopen = () => { const all = Object.assign({}, KV.doc('day/plans')); const p = Object.assign({}, all[KV.today()] || {}); delete p.shutdown; all[KV.today()] = p; KV.setDoc('day/plans', all); };
  KV.actions.shutOpen = () => { KV.shutdownOpen = true; KV.render(true); };
  KV.actions.shutCancel = () => { KV.shutdownOpen = false; KV.render(true); };
  KV.actions.shutMove = el => { const t = KV.S.col.tasks[el.dataset.id]; if (!t) return; const v = el.dataset.v; if (v === 'drop') { KV.del('tasks', el.dataset.id); return; } KV.save('tasks', el.dataset.id, Object.assign({}, t, { due: v === 'tomorrow' ? tomorrow() : null, top: null, topAt: null })); };
  KV.forms.shutdown = d => {
    const first = (d.first || '').trim(); const tm = tomorrow();
    if (first) { const pc = KV.parseCapture(first); KV.save('tasks', null, Object.assign(pc, { due: tm, done: false, created: KV.today(), top: tm, topAt: new Date().toISOString() })); }
    savePlan({ shutdown: { at: nowHM(), first: first ? KV.parseCapture(first).title : '', note: (d.note || '').trim() } });
    if (d.rating && KV.saveRating) KV.saveRating(d.rating, d.tags);
    KV.shutdownOpen = false; KV.toast('Shutdown complete. Done for today.');
  };

  /* ---------- add-forms stay folded until you need them ---------- */
  KV.openAdds = KV.openAdds || {};
  const ADD = { slot: 'Add timetable slot', event: 'Add one-off event', template: 'Spawn steps from a template', waiting: 'Add something you are waiting on', reading: 'Add a reading', course: 'Add a course', book: 'Add a book', slideDeck: 'Add a deck', cite: 'Add a source', deadline: 'Add a deadline', focusManual: 'Log minutes by hand', recipe: 'Add a recipe', sub: 'Add a subscription', note: 'New note', watch: 'Add to watchlist' };
  KV.ADD = ADD;
  KV.hooks.afterRender.push(() => {
    document.querySelectorAll('#main form.form[data-form]').forEach(f => {
      const name = f.dataset.form; if (!KV.ADD[name]) return;
      const idIn = f.querySelector('input[name="id"]'); if (idIn && idIn.value) return; // editing: keep open
      const body = f.parentElement; if (!body) return;
      if (KV.openAdds[name]) { if (!f.nextElementSibling || !f.nextElementSibling.matches('.addclose')) f.insertAdjacentHTML('afterend', `<button type="button" class="btn x addclose" data-act="addClose" data-f="${name}" style="align-self:flex-start">close</button>`); return; }
      const sibs = [...body.children].filter(x => x !== f);
      const helpers = sibs.filter(x => (x.tagName === 'DETAILS' && x.querySelector('form')) || (x.classList.contains('meta') && x.previousElementSibling === f));
      f.hidden = true; helpers.forEach(x => { x.hidden = true; });
      f.insertAdjacentHTML('beforebegin', `<button type="button" class="btn ghost sm addbtn" data-act="addOpen" data-f="${name}">+ ${KV.ADD[name]}</button>`);
      const rest = sibs.filter(x => !helpers.includes(x));
      const card = f.closest('.card'); if (card && !rest.length && body.parentElement === card) card.classList.add('addshut');
    });
  });
  KV.actions.addOpen = el => { const n = el.dataset.f; KV.openAdds[n] = 1; const y = window.scrollY; KV.render(true); window.scrollTo(0, y); setTimeout(() => { const f = document.querySelector(`#main form[data-form="${n}"]`); if (f) { f.scrollIntoView({ block: 'nearest' }); const i = f.querySelector('input:not([type=hidden]),textarea,select'); if (i) i.focus(); } }, 30); };
  KV.actions.addClose = el => { delete KV.openAdds[el.dataset.f]; const y = window.scrollY; KV.render(true); window.scrollTo(0, y); };

  /* ---------- time-blocking: drag a task onto the week grid ---------- */
  const colAt = e => e.target && e.target.closest ? e.target.closest('.wk .col[data-date]') : null;
  document.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('[data-task]'); if (!c) return; e.dataTransfer.setData('text/plain', c.dataset.task); e.dataTransfer.effectAllowed = 'move'; });
  document.addEventListener('dragover', e => { const col = colAt(e); if (!col) return; e.preventDefault(); document.querySelectorAll('.wk .col.drop').forEach(x => { if (x !== col) x.classList.remove('drop'); }); col.classList.add('drop'); });
  document.addEventListener('dragleave', e => { const col = colAt(e); if (col && !col.contains(e.relatedTarget)) col.classList.remove('drop'); });
  document.addEventListener('drop', e => {
    const col = colAt(e); if (!col) return; e.preventDefault(); col.classList.remove('drop');
    const id = e.dataTransfer.getData('text/plain'); const t = KV.S.col.tasks[id]; if (!t) return;
    const r = col.getBoundingClientRect(); const H0 = Number(col.dataset.h0) || 7, PX = Number(col.dataset.px) || 44;
    let m = H0 * 60 + Math.round(((e.clientY - r.top) / PX * 60) / 15) * 15; m = Math.max(H0 * 60, Math.min(22 * 60 + 45, m));
    const dur = Math.max(15, Number(t.est) || 60); const start = KV.hm(m), end = KV.hm(Math.min(23 * 60 + 59, m + dur));
    KV.list('events').filter(e => e.task === id).forEach(e => KV.del('events', e.id, { noUndo: true })); // re-blocking moves the block, it doesn't add a second one
    KV.save('events', null, { title: t.title, zone: t.zone || 'uni', date: col.dataset.date, start, end, room: '', task: id });
    KV.save('tasks', id, Object.assign({}, t, { due: col.dataset.date, time: start }));
    KV.toast(`Blocked ${KV.fmtDate(col.dataset.date)} ${start}-${end}`);
  });

  /* ---------- retrieval practice on readings (+1, +3, +7 days) ---------- */
  const STEPS = [1, 3, 7];
  KV.reviewsDue = () => KV.list('readings').filter(r => (r.qs || []).length && r.rev && !r.rev.done && r.rev.next && r.rev.next <= KV.today());
  KV.reviewCard = function () {
    const due = KV.reviewsDue(); if (!due.length) return '';
    return `<section class="card hot"><div class="strip"><span>Review · self-test</span><b>${due.length} due</b></div><div class="body">
      ${due.map(r => `<div style="border-bottom:1px solid var(--line2);padding-bottom:10px"><div style="font-weight:600">${E(r.title)} <span class="meta">${E(r.course || '')} · round ${(r.rev.step || 0) + 1} of 3</span></div>
        ${r.qs.map(q => `<details class="qa"><summary>${E(q.q)}</summary><div>${q.a ? E(q.a) : 'No answer stored: check the reading or your note.'}</div></details>`).join('')}
        <div style="display:flex;gap:6px;margin-top:6px"><button class="btn sm" data-act="revGot" data-id="${r.id}">got it</button><button class="btn ghost sm" data-act="revShaky" data-id="${r.id}">shaky · again tomorrow</button></div></div>`).join('')}
      <div class="meta">Answer in your head before opening each question. Each reading comes back after 1, 3 and 7 days.</div></div></section>`;
  };
  KV.actions.revGot = el => { const r = KV.S.col.readings[el.dataset.id]; if (!r) return; const step = ((r.rev && r.rev.step) || 0) + 1; const rev = step >= STEPS.length ? { step, done: true, next: null } : { step, next: KV.ymd(KV.addDays(new Date(), STEPS[step])) }; KV.save('readings', el.dataset.id, Object.assign({}, r, { rev })); KV.toast(rev.done ? 'Locked in: all 3 rounds done' : `Next round in ${STEPS[step]} days`); };
  KV.actions.revShaky = el => { const r = KV.S.col.readings[el.dataset.id]; if (!r) return; KV.save('readings', el.dataset.id, Object.assign({}, r, { rev: Object.assign({}, r.rev, { next: tomorrow() }) })); };
  KV.actions.readQs = el => KV.openDetail('qs', el.dataset.id);
  KV.details.qs = id => {
    const r0 = KV.S.col.readings[id]; if (!r0) return null; const qs = (r0.qs || []).concat([{}, {}, {}]).slice(0, Math.max(3, (r0.qs || []).length));
    return `${KV.detailHead('Self-test questions', E(r0.course || ''))}<div class="dbody">
      <div class="dtitle">${E(r0.title)}</div>
      <div class="meta">Write the questions a seminar or exam would ask, with a short answer. They come back for review after 1, 3 and 7 days${r0.rev ? (r0.rev.done ? ' (all rounds done)' : ` (next: ${E(r0.rev.next || '')})`) : ''}.</div>
      <form class="form" data-form="qs"><input type="hidden" name="id" value="${id}">
        ${qs.map((q, i) => `<label class="full"><span>Question ${i + 1}</span><input class="in" name="q${i}" value="${E(q.q || '')}"></label><label class="full"><span>Answer</span><textarea class="in" name="a${i}" rows="2">${E(q.a || '')}</textarea></label>`).join('')}
        <div class="full" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn">Save questions</button><button type="button" class="btn ghost" data-act="cowork" data-q="Draft 3 retrieval-practice questions with short answers for the reading '${E(r0.title)}' (${E(r0.course || '')}) and write them into readings/${id} as qs: [{q, a}], plus rev: {step: 0, next: tomorrow}.">Ask ${E(KV.names.assistant)} to draft</button></div></form>
      <div class="meta">Esc or click outside to close.</div></div>`;
  };
  KV.forms.qs = d => {
    const r = KV.S.col.readings[d.id]; if (!r) return; const qs = [];
    for (let i = 0; i < 10; i++) { const q = (d['q' + i] || '').trim(); if (q) qs.push({ q, a: (d['a' + i] || '').trim() }); }
    const rev = qs.length ? (!r.rev || r.rev.done || !(r.qs || []).length ? { step: 0, next: tomorrow() } : r.rev) : null;
    KV.save('readings', d.id, Object.assign({}, r, { qs, rev })); KV.toast(qs.length ? 'Questions saved · first review tomorrow' : 'Questions cleared');
  };

  /* ---------- one-time calm defaults: fold Money, Work, System in the sidebar ---------- */
  let tries = 0;
  (function migrate() {
    const prefs = KV.S.doc['prefs/ui'];
    if (!KV.db || !prefs) { if (tries++ < 15) setTimeout(migrate, 2000); return; }
    const u = Object.assign({}, prefs.uiPrefs || {}); if (u.calm1) return;
    KV.lsSet('navClosed', Object.assign({}, prefs.navClosed || {}, { MONEY: 1, WORK: 1, SYSTEM: 1 }));
    KV.lsSet('uiPrefs', Object.assign(u, { calm1: 1 })); KV.schedule();
  })();
})(window.KV);
