/* Venture - Tasks: board (To do / In progress / Done), autosaving task sheet with a notes log, and the Overview tab.
   Modelled on a team task board, cut down to one person. It works on the existing tasks collection, so capture, rollover,
   top 3, repeats and time-blocking keep working. Optional fields this module adds to a task:
     stage: 'doing'            in progress (absent = to do; finished is still the `done` flag)
     prio: 'high' | 'low'      absent = normal
     sub: 'waiting'|'blocked'  why an open task is stuck, with subNote (who / what); cleared when the task is done
     log: [{ at, text }]       dated notes on the task
     due0                      the date it was first due, kept by rollover (core.js) so "overdue since" and on-time stay true
     doneTs                    completion time, only used to order the Done column
   Loaded after uni.js and plan.js. Replaces KV.views.tasks (the previous view is the List tab), KV.details.task and
   KV.actions.taskToggle. */
(function (KV) {
  if (!KV) return;
  const E = KV.esc;
  const STAGES = [['todo', 'To do'], ['doing', 'In progress'], ['done', 'Done']];
  const STAGE = Object.fromEntries(STAGES);
  const PRIOS = [['high', 'High'], ['normal', 'Normal'], ['low', 'Low']];
  const SUBS = [['waiting', 'Waiting on someone'], ['blocked', 'Blocked']];
  const SUB_SHORT = { waiting: 'Waiting', blocked: 'Blocked' };
  const ZONES = [['uni', 'Uni'], ['life', 'Life'], ['money', 'Money'], ['work', 'Work']];
  const ZONE = Object.fromEntries(ZONES);
  const TABS = [['board', 'Board'], ['list', 'List'], ['overview', 'Overview']];
  const DONE_PAGE = 20;
  const ZRE = /^[a-z-]{1,20}$/;

  /* ---------- reading a task ---------- */
  const num = v => Number(v) || 0;
  const stageOf = t => t.done ? 'done' : t.stage === 'doing' ? 'doing' : 'todo';
  const prioOf = t => t.prio === 'high' ? 'high' : t.prio === 'low' ? 'low' : 'normal';
  const subOf = t => t.done ? null : t.sub === 'blocked' ? 'blocked' : (t.sub === 'waiting' || t.waiting) ? 'waiting' : null;
  const origDue = t => t.due0 || t.due || null;
  // overdue: its date has passed, or rollover already pushed it on (rolled) - both mean it is behind the date it was planned for
  const isOverdue = (t, today) => !t.done && !!t.due && (t.due < today || num(t.rolled) > 0);
  const doneLate = t => { const od = origDue(t); return !!od && (t.doneAt > od || (!t.due0 && num(t.rolled) > 0)); };
  const logOf = t => Array.isArray(t.log) ? t.log.filter(x => x && typeof x === 'object' && typeof x.text === 'string' && x.text) : [];
  const courseRec = name => name ? KV.list('courses').find(c => c.name === name || c.short === name) || null : null;
  const zoneOf = t => ZRE.test(t.zone || '') ? t.zone : 'uni';
  const rich = s => E(s || '').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  const dNum = ymd => KV.fmtDate(ymd, { day: 'numeric', month: 'short' });
  const dShort = ymd => { const n = KV.daysUntil(ymd); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : KV.fmtDate(ymd, { weekday: 'short', day: 'numeric', month: 'short' }); };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const IC = {
    cal: '<svg class="bic" viewBox="0 0 16 16" aria-hidden="true"><rect x="2.2" y="3.2" width="11.6" height="10.6" rx="1.6"/><path d="M2.2 6.6h11.6M5.3 1.8v2.6M10.7 1.8v2.6"/></svg>',
    note: '<svg class="bic" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.2h11v7.6H7.2l-2.8 2.6v-2.6H2.5z"/></svg>'
  };

  function areaPill(t) {
    const c = courseRec(t.course);
    if (c) return `<span class="barea" style="--ac:${E(c.color || 'var(--mute)')}" title="${E(c.name)}">${E(c.short || c.name)}</span>`;
    if (t.course) return `<span class="barea">${E(t.course)}</span>`;
    const z = zoneOf(t); return `<span class="tag ${z}">${z}</span>`;
  }
  // what the overdue marker says: the day it was first due when known, else how many times it has rolled
  function overdueBit(t, today) { const r = num(t.rolled); const since = t.due0 || (t.due < today ? t.due : null); return since ? dNum(since) : r ? '↻' + r : ''; }
  function dueBit(t, today) {
    if (!t.due) return '';
    const od = isOverdue(t, today), r = num(t.rolled);
    if (od) { const bit = overdueBit(t, today); return `<span class="bdue od" title="${E(`Overdue${t.due0 ? ' since ' + KV.fmtDate(t.due0) : ''}${r ? ' · rolled ' + plural(r, 'time') : ''}`)}">${IC.cal}overdue${bit ? ' · ' + E(bit) : ''}</span>`; }
    return `<span class="bdue" title="${E('Due ' + KV.fmtDate(t.due))}">${IC.cal}${E(dShort(t.due))}${t.time && !t.done ? ` <span class="mono">${E(t.time)}</span>` : ''}</span>`;
  }

  /* ---------- order and filters ---------- */
  const PR = { high: 0, normal: 1, low: 2 };
  // open columns: overdue first, then by date (no date last), then priority - a fixed rule, so nothing has to be dragged into place
  const openSort = today => (a, b) => {
    const od = (isOverdue(b, today) ? 1 : 0) - (isOverdue(a, today) ? 1 : 0); if (od) return od;
    const da = origDue(a) || '9999', db = origDue(b) || '9999'; if (da !== db) return da < db ? -1 : 1;
    const pa = PR[prioOf(a)], pb = PR[prioOf(b)]; if (pa !== pb) return pa - pb;
    const ra = num(a.rolled), rb = num(b.rolled); if (ra !== rb) return rb - ra;
    const ta = a.time || '99', tb = b.time || '99'; if (ta !== tb) return ta < tb ? -1 : 1;
    return String(a.title).localeCompare(String(b.title));
  };
  const doneSort = (a, b) => { const da = a.doneAt || '', db = b.doneAt || ''; if (da !== db) return da < db ? 1 : -1; return num(b.doneTs) - num(a.doneTs) || String(a.title).localeCompare(String(b.title)); };

  const FDEF = { area: 'all', prio: 'any', due: 'any', sub: 'any' };
  function filt() {
    const f = Object.assign({}, FDEF), s = KV.lsGet('boardFilter', null);
    if (s && typeof s === 'object') Object.keys(FDEF).forEach(k => { if (typeof s[k] === 'string') f[k] = s[k]; });
    if (f.area.startsWith('c:') && !KV.S.col.courses[f.area.slice(2)]) f.area = 'all'; // the course was removed
    return f;
  }
  const filtOn = f => Object.keys(FDEF).some(k => f[k] !== FDEF[k]);
  function match(t, f, today, wk0, wk1) {
    if (f.area !== 'all') { if (f.area.startsWith('c:')) { const c = courseRec(t.course); if (!c || 'c:' + c.id !== f.area) return false; } else if ('z:' + zoneOf(t) !== f.area) return false; }
    if (f.prio !== 'any' && prioOf(t) !== f.prio) return false;
    if (f.due === 'today' && t.due !== today) return false;
    if (f.due === 'week' && !(t.due && t.due >= wk0 && t.due <= wk1)) return false;
    if (f.due === 'overdue' && !isOverdue(t, today)) return false;
    if (f.due === 'none' && t.due) return false;
    if (f.sub !== 'any' && (subOf(t) || 'none') !== f.sub) return false;
    return true;
  }
  function stats() {
    const today = KV.today(), all = KV.list('tasks'), open = all.filter(t => !t.done), ws = KV.weekStart(new Date());
    const wk0 = KV.ymd(ws), wk1 = KV.ymd(KV.addDays(ws, 6));
    return { today, all, open, wk0, wk1, overdue: open.filter(t => isOverdue(t, today)), doing: open.filter(t => stageOf(t) === 'doing'), doneWeek: all.filter(t => t.done && t.doneAt >= wk0 && t.doneAt <= wk1) };
  }

  /* ---------- small builders ---------- */
  const opt = (v, l, cur) => `<option value="${E(v)}"${v === cur ? ' selected' : ''}>${E(l)}</option>`;
  const sortedCourses = () => KV.list('courses').sort(KV.by(c => String(c.short || c.name).toLowerCase()));
  const areaFilterOpts = () => { const out = [['all', 'All areas']]; ZONES.forEach(([z, l]) => { out.push(['z:' + z, l]); if (z === 'uni') sortedCourses().forEach(c => out.push(['c:' + c.id, 'Uni · ' + (c.short || c.name)])); }); return out; };
  const areaVal = t => { const z = zoneOf(t); if (!t.course) return z; const c = courseRec(t.course); return z + '|' + (c ? c.name : t.course); };
  function areaSel(name, cur, attrs) {
    const opts = []; ZONES.forEach(([z, l]) => { opts.push([z, l]); if (z === 'uni') sortedCourses().forEach(c => opts.push(['uni|' + c.name, 'Uni · ' + (c.short ? c.short + ' · ' : '') + c.name])); });
    if (!opts.some(o => o[0] === cur)) opts.push([cur, cur.replace('|', ' · ')]);
    return `<select class="in" name="${name}" ${attrs || ''}>${opts.map(([v, l]) => opt(v, l, cur)).join('')}</select>`;
  }
  const parseArea = v => { v = String(v || 'uni'); const i = v.indexOf('|'); const z = i < 0 ? v : v.slice(0, i); return { zone: ZRE.test(z) ? z : 'uni', course: i < 0 ? null : v.slice(i + 1).trim() || null }; };
  const curTab = () => { const v = KV.lsGet('taskTab', 'board'); return TABS.some(t => t[0] === v) ? v : 'board'; };
  const tabsRow = tab => `<div class="ttabs"><div class="seg" role="tablist" aria-label="Task views">${TABS.map(([v, l]) => `<button role="tab" aria-selected="${tab === v}" class="${tab === v ? 'on' : ''}" data-act="tTab" data-v="${v}">${l}</button>`).join('')}</div></div>`;

  /* ---------- the board ---------- */
  KV.boardCol = 'todo'; KV.boardDoneN = DONE_PAGE;
  function card(t, today) {
    const pr = prioOf(t), sb = subOf(t), n = logOf(t).length, id = E(t.id), note = KV.str(t.subNote);
    const bits = [areaPill(t),
      sb ? `<span class="bpill ${sb === 'blocked' ? 'blk' : 'wait'}" title="${E(sb === 'blocked' ? 'Blocked' : 'Waiting on someone')}${note ? ': ' + E(note) : ''}">${SUB_SHORT[sb]}${note ? ' · ' + E(note.slice(0, 22)) : ''}</span>` : '',
      pr !== 'normal' ? `<span class="bpill ${pr === 'high' ? 'hi' : 'lo'}">${pr === 'high' ? 'High' : 'Low'}</span>` : '',
      dueBit(t, today),
      t.est && !t.done ? `<span>${E(KV.fmtEst(Number(t.est)))}</span>` : '',
      t.repeat ? `<span title="${E(KV.repeatLabel(t.repeat))}">↺</span>` : '',
      n ? `<span class="bdue" title="${plural(n, 'note')}">${IC.note}${n}</span>` : '',
      t.top === today && !t.done ? '<span class="bstar" title="in today’s top 3">★</span>' : ''].filter(Boolean).join('');
    return `<article class="bcard${t.done ? ' done' : ''}" draggable="true" data-task="${id}">
      <button class="bchk${t.done ? ' on' : ''}" data-act="taskToggle" data-id="${id}" aria-label="${t.done ? 'Mark as not done' : 'Mark as done'}" title="${t.done ? 'Mark as not done' : 'Mark as done'}"></button>
      <span class="btitle" role="button" tabindex="0" data-act="taskOpen" data-id="${id}">${E(t.title) || '<span class="meta">untitled</span>'}</span>
      <button class="bdots" data-act="cardMenu" data-id="${id}" aria-label="More actions" aria-haspopup="menu">⋯</button>
      <div class="bmeta">${bits}</div></article>`;
  }
  function boardView() {
    const s = stats(), today = s.today, f = filt(), on = filtOn(f);
    const cols = { todo: [], doing: [], done: [] };
    s.all.forEach(t => { if (match(t, f, today, s.wk0, s.wk1)) cols[stageOf(t)].push(t); });
    cols.todo.sort(openSort(today)); cols.doing.sort(openSort(today)); cols.done.sort(doneSort);
    const cur = STAGE[KV.boardCol] ? KV.boardCol : 'todo';
    const fsel = (k, label, opts) => `<select class="in" id="bf-${k}" aria-label="${label}" data-change="bFilter" data-k="${k}">${opts.map(([v, l]) => opt(v, l, f[k])).join('')}</select>`;
    const col = ([st, label]) => {
      const list = cols[st], shown = st === 'done' ? list.slice(0, KV.boardDoneN) : list, rest = list.length - shown.length;
      return `<section class="bcol" data-stage="${st}" aria-label="${label}">
        <div class="bhead"><span class="bdot"></span><b>${label}</b><span class="bn">${list.length}</span><button class="btn x" data-act="taskNew" data-v="${st}" aria-label="New task in ${label}" title="New task in ${label}">+</button></div>
        <div class="bcards" data-stage="${st}">
          <button class="btn ghost sm bnew" data-act="taskNew" data-v="${st}">+ New task in ${label}</button>
          ${shown.map(t => card(t, today)).join('') || `<div class="bempty">${on ? 'No tasks match these filters.' : st === 'done' ? 'Nothing finished yet.' : 'No tasks'}</div>`}
          ${rest > 0 ? `<button class="btn ghost sm bmore" data-act="bMore">Show ${Math.min(DONE_PAGE, rest)} more of ${rest}</button>` : ''}
        </div></section>`;
    };
    return `<div class="hdr"><div><div class="label">Tasks · board</div><div class="num big">${s.open.length}<b> OPEN</b></div></div>
      <div class="meta">${s.doing.length} in progress · ${s.overdue.length ? `<span class="bod">${s.overdue.length} overdue</span>` : 'none overdue'} · ${s.doneWeek.length} done this week</div></div>
    <div class="bbar">
      <form data-form="capture"><input class="in" id="capture" name="q" placeholder="quick capture: 'policy brief draft fri 18:00 ~2h uni !high' · lands in To do" autocomplete="off" aria-label="Quick capture"></form>
      <div class="bfilters">
        ${fsel('area', 'Area', areaFilterOpts())}
        ${fsel('prio', 'Priority', [['any', 'Any priority']].concat(PRIOS))}
        ${fsel('due', 'Due', [['any', 'Any date'], ['today', 'Today'], ['week', 'This week'], ['overdue', 'Overdue'], ['none', 'No due date']])}
        ${fsel('sub', 'Sub-status', [['any', 'Any sub-status'], ['none', 'No sub-status']].concat(SUBS))}
        ${on ? '<button class="btn x" data-act="bClear">Clear filters</button>' : ''}
      </div>
    </div>
    <div class="boardwrap"><div class="board" data-col="${cur}">
      <div class="btabs" role="tablist" aria-label="Column">${STAGES.map(([st, l]) => `<button role="tab" aria-selected="${cur === st}" class="${cur === st ? 'on' : ''}" data-act="bCol" data-v="${st}">${l} <i>${cols[st].length}</i></button>`).join('')}</div>
      <div class="bcols">${STAGES.map(col).join('')}</div>
    </div></div>`;
  }

  /* ---------- overview ---------- */
  function overviewView() {
    const s = stats(), today = s.today, now = new Date(), st = KV.doc('settings/app');
    const done = s.all.filter(t => t.done && t.doneAt);
    const ws = KV.weekStart(now), wkOf = ymd => { const d = KV.parseYmd(ymd); return d ? KV.ymd(KV.weekStart(d)) : ''; };
    const per = {}; done.forEach(t => { const k = wkOf(t.doneAt); per[k] = (per[k] || 0) + 1; });
    const weeks = []; for (let i = 11; i >= 0; i--) { const k = KV.ymd(KV.addDays(ws, -7 * i)); weeks.push({ k, n: per[k] || 0 }); }
    const cur = weeks[11].n, last = weeks[10].n, target = last + 1, left = Math.max(0, target - cur);
    const bestN = Math.max.apply(null, weeks.map(w => w.n)), best = bestN ? weeks.filter(w => w.n === bestN).pop() : null;
    // streak: days in a row with a task done. Today does not break it while it is still open; Fri, Sat and personal days off never do.
    const days = new Set(done.map(t => t.doneAt)), off = st.daysOff || {};
    const rest = d => { const wd = KV.wd(d); return wd === 5 || wd === 6 || !!off[KV.ymd(d)]; };
    let streak = 0, d = new Date(); d.setHours(12, 0, 0, 0); if (!days.has(today)) d = KV.addDays(d, -1);
    for (let i = 0; i < 730; i++) { if (days.has(KV.ymd(d))) streak++; else if (!rest(d)) break; d = KV.addDays(d, -1); }
    const cut = KV.ymd(KV.addDays(now, -30)), dated = done.filter(t => t.doneAt >= cut && origDue(t)), onTime = dated.filter(t => !doneLate(t)).length;
    const upAll = s.open.filter(t => t.due && (isOverdue(t, today) || t.due <= s.wk1)).sort(openSort(today)), up = upAll.slice(0, 8);
    const odN = s.overdue.length, doingN = s.doing.filter(t => !isOverdue(t, today)).length, todoN = s.open.length - odN - doingN, openN = s.open.length;
    const C = 2 * Math.PI * 42, frac = Math.min(1, cur / target);
    const upPill = t => isOverdue(t, today) ? `<span class="bpill odp">Overdue${overdueBit(t, today) ? ' · ' + E(overdueBit(t, today)) : ''}</span>` : `<span class="bpill">${t.due === today ? 'Today' : E(dShort(t.due))}${t.time ? ' ' + E(t.time) : ''}</span>`;
    const seg = (n, cls) => n ? `<i class="${cls}" style="flex:${n} 1 0"></i>` : '';
    // by area: every zone with open tasks, its courses listed under Uni
    const areas = []; ZONES.forEach(([z, l]) => {
      const zt = s.open.filter(t => zoneOf(t) === z); if (!zt.length) return;
      const row = (key, name, list, sub, color) => ({ key, name, sub, color, open: list.length, doing: list.filter(t => stageOf(t) === 'doing').length, od: list.filter(t => isOverdue(t, today)).length });
      areas.push(row('z:' + z, l, zt, false, null));
      if (z === 'uni') sortedCourses().map(c => row('c:' + c.id, c.name, zt.filter(t => { const r = courseRec(t.course); return r && r.id === c.id; }), true, c.color)).filter(r => r.open).sort((a, b) => b.od - a.od || b.open - a.open).forEach(r => areas.push(r));
    });
    const max = Math.max(1, bestN);
    const bars = weeks.map((w, i) => `<div class="wb${best && w.k === best.k ? ' best' : ''}${i < 2 ? ' e0' : i > 9 ? ' e1' : ''}" tabindex="0" data-tip="${E(`Week of ${dNum(w.k)} · ${w.n} done`)}"><div class="wp">${w.n && (i === 11 || (best && w.k === best.k)) ? `<span class="wv">${w.n}</span>` : ''}<i style="height:${w.n ? Math.max(4, Math.round(w.n / max * 82)) : 0}%"></i></div><div class="wl">${i % 2 ? `<span${i % 4 === 3 ? '' : ' class="ovx"'}>${E(dNum(w.k))}</span>` : ''}</div></div>`).join('');
    return `<div class="hdr"><div><div class="label">${E(KV.fmtDate(now, { weekday: 'long', day: 'numeric', month: 'short' }))} · tasks overview</div><div class="num big">${cur}<b> DONE THIS WEEK</b></div></div>
      <div class="meta">Where you stand this week, and what to finish next.</div></div>
    <div class="ovwrap">
      <div class="ovrow1">
        <section class="card ovring"><div class="strip"><span>This week</span><b>Mon to Sun</b></div><div class="body">
          <div class="ring" role="img" aria-label="${cur} of ${target} tasks done this week"><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="42"/><circle class="fg" cx="50" cy="50" r="42" stroke-dasharray="${(C * frac).toFixed(1)} ${C.toFixed(1)}"/></svg><div class="c"><div><span class="num">${cur}</span><div class="meta">/ ${target}</div></div></div></div>
          <div><div class="ovhl">${left ? `${left} more to beat last week` : last ? `Last week beaten by ${cur - last}` : 'On the board this week'}</div><div class="meta">Last week: ${last} done</div></div>
        </div></section>
        <section class="card ovstat"><div class="strip"><span>Streak</span></div><div class="body"><div><span class="num">${streak}</span> <span class="meta">${streak === 1 ? 'day' : 'days'}</span></div><div class="meta">Days in a row with a task done. Fri, Sat and days off never break it.</div></div></section>
        <section class="card ovstat"><div class="strip"><span>Best week</span></div><div class="body"><div><span class="num">${best ? best.n : '0'}</span> <span class="meta">done</span></div><div class="meta">${best ? 'Week of ' + E(KV.fmtDate(best.k, { day: 'numeric', month: 'short', year: 'numeric' })) : 'No finished tasks yet'} · last 12 weeks</div></div></section>
        <section class="card ovstat"><div class="strip"><span>On time</span></div><div class="body"><div><span class="num">${dated.length ? Math.round(onTime / dated.length * 100) + '%' : '-'}</span></div><div class="meta">${dated.length ? `${onTime} of ${plural(dated.length, 'task')} with a due date, last 30 days` : 'No dated tasks finished in the last 30 days'}</div></div></section>
      </div>
      <div class="ovrow2">
        <section class="card"><div class="strip"><span>Next up</span><b><a href="#" data-act="tTab" data-v="board">Open board</a></b></div><div class="body" style="gap:0">
          <div class="meta" style="padding-bottom:4px">Overdue first, then due today, then later this week.</div>
          ${up.map(t => `<div class="nurow" data-act="taskOpen" data-id="${E(t.id)}"><div class="nul"><div class="nut">${E(t.title)}</div><div class="meta">${areaPill(t)}</div></div>${upPill(t)}</div>`).join('') || '<div class="empty">Nothing overdue and nothing due this week.</div>'}
          ${upAll.length > up.length ? `<a href="#" class="meta" data-act="tTab" data-v="board" style="padding-top:8px">+${upAll.length - up.length} more on the board</a>` : ''}
        </div></section>
        <div class="stack">
          <section class="card"><div class="strip"><span>Open tasks</span><b>${openN} open</b></div><div class="body">
            ${openN ? `<div class="obar" role="img" aria-label="${odN} overdue, ${doingN} in progress, ${todoN} to do">${seg(odN, 'od')}${seg(doingN, 'doing')}${seg(todoN, 'todo')}</div>` : '<div class="meta">Nothing open.</div>'}
            <div class="oleg"><span><i class="od"></i>Overdue <b>${odN}</b></span><span><i class="doing"></i>In progress <b>${doingN}</b></span><span><i class="todo"></i>To do <b>${todoN}</b></span></div>
          </div></section>
          <section class="card"><div class="strip"><span>Completed per week</span><b>last 12 weeks</b></div><div class="body">
            ${bestN ? `<div class="wkchart">${bars}</div><div class="meta">Tasks moved to Done, by week. The best week is highlighted.</div>` : '<div class="meta">Nothing finished in the last 12 weeks yet. Tick a task and the first bar appears.</div>'}
          </div></section>
        </div>
      </div>
      <section class="card"><div class="strip"><span>By area</span><b>open tasks</b></div><div class="body"><div class="twrap">
        ${areas.length ? `<table class="tbl ovtbl"><thead><tr><th>Area</th><th class="nw">Open</th><th class="nw">Overdue</th><th class="nw ovx">In progress</th></tr></thead><tbody>${areas.map(a => `<tr class="${a.sub ? 'sub' : ''}"><td><a href="#" data-act="bArea" data-v="${E(a.key)}">${a.sub ? `<span class="barea" style="--ac:${E(a.color || 'var(--mute)')}">${E(a.name)}</span>` : `<b>${E(a.name)}</b>`}</a></td><td class="mono">${a.open}</td><td class="mono${a.od ? ' bod' : ''}">${a.od}</td><td class="mono ovx">${a.doing}</td></tr>`).join('')}</tbody></table>` : '<div class="meta">No open tasks.</div>'}
      </div></div></section>
    </div>`;
  }

  /* ---------- the Tasks view: Board, List (the earlier view), Overview ---------- */
  const listView = KV.views.tasks;
  KV.views.tasks = function () { const tab = curTab(); return tabsRow(tab) + (tab === 'list' ? listView() : tab === 'overview' ? overviewView() : boardView()); };
  KV.actions.tTab = el => { if (!TABS.some(t => t[0] === el.dataset.v)) return; KV.lsSet('taskTab', el.dataset.v); KV._toTop = true; if (KV.view !== 'tasks') KV.go('tasks'); else KV.render(true); };
  KV.actions.bCol = el => { if (STAGE[el.dataset.v]) { KV.boardCol = el.dataset.v; KV.render(true); } };
  KV.actions.bFilter = el => { const f = filt(); if (!(el.dataset.k in FDEF)) return; f[el.dataset.k] = el.value; KV.lsSet('boardFilter', f); KV.boardDoneN = DONE_PAGE; KV.render(true); };
  KV.actions.bClear = () => { KV.lsSet('boardFilter', Object.assign({}, FDEF)); KV.boardDoneN = DONE_PAGE; KV.render(true); };
  KV.actions.bMore = () => { KV.boardDoneN += DONE_PAGE; KV.render(true); };
  KV.actions.bArea = el => { KV.lsSet('boardFilter', Object.assign({}, FDEF, { area: el.dataset.v })); KV.lsSet('taskTab', 'board'); KV.boardDoneN = DONE_PAGE; KV._toTop = true; KV.render(true); };
  // small marks for task rows elsewhere (Today, the List tab): high priority and in progress
  KV.rowMarks = t => t.done ? '' : (prioOf(t) === 'high' ? ' <span class="bpill hi sm" title="high priority">high</span>' : '') + (stageOf(t) === 'doing' ? ' <span class="bdot doing" title="in progress" style="display:inline-block;vertical-align:middle"></span>' : '');
  // quick capture: '!' or '!high' marks a task high priority, '!low' low
  const baseCapture = KV.parseCapture;
  KV.parseCapture = function (text) {
    let prio = null; const t = (' ' + String(text || '') + ' ').replace(/\s!(high|hi|h|low|lo|l)?(?=\s)/i, (m, w) => { prio = !w || /^h/i.test(w) ? 'high' : 'low'; return ' '; }).trim();
    const out = baseCapture(t || String(text || '')); if (prio) out.prio = prio; return out;
  };

  /* ---------- moving a task between stages ---------- */
  function complete(id) {
    const t = KV.S.col.tasks[id]; if (!t || t.done) return; const today = KV.today(), spawn = !!t.repeat && !t.spawned;
    KV.save('tasks', id, Object.assign({}, t, { done: true, doneAt: today, doneTs: Date.now(), spawned: spawn ? true : !!t.spawned, sub: null, subNote: null, waiting: null }));
    let spawnedId = null;
    if (spawn) { const copy = Object.assign({}, t, { due: KV.nextDue(t.repeat, t.due || today), done: false, doneAt: null, doneTs: null, rolled: 0, due0: null, top: null, topAt: null, hl: null, created: today, spawned: false, stage: null, sub: null, subNote: null, waiting: null, log: [] }); delete copy.id; spawnedId = KV.id(); KV.save('tasks', spawnedId, copy); }
    if (KV.undoToast) KV.undoToast(`Done: ${String(t.title).slice(0, 40)}${spawn ? ' · next one queued' : ''}`, () => { KV.save('tasks', id, Object.assign({}, t)); if (spawnedId) KV.del('tasks', spawnedId, { noUndo: true }); });
  }
  // reopening goes back to the stage it was in (or the column it was dropped on) and takes it out of the stats again
  function reopen(id, to) {
    const t = KV.S.col.tasks[id]; if (!t || !t.done) return;
    KV.save('tasks', id, Object.assign({}, t, { done: false, doneAt: null, doneTs: null, stage: (to ? to === 'doing' : t.stage === 'doing') ? 'doing' : null }));
  }
  function moveTask(id, to) {
    const t = KV.S.col.tasks[id]; if (!t || !STAGE[to]) return; const from = stageOf(t); if (from === to) return;
    if (to === 'done') { complete(id); return; } if (from === 'done') { reopen(id, to); return; }
    KV.save('tasks', id, Object.assign({}, t, { stage: to === 'doing' ? 'doing' : null }));
  }
  KV.moveTask = moveTask;
  KV.actions.taskToggle = el => { const t = KV.S.col.tasks[el.dataset.id]; if (!t) return; if (t.done) reopen(el.dataset.id); else complete(el.dataset.id); };
  KV.actions.bMove = el => moveTask(el.dataset.id, el.dataset.v);

  // drag a card onto another column (the week grid's own drop handler ignores these targets)
  let dragId = null;
  const dropCol = e => e.target && e.target.closest ? e.target.closest('.bcol[data-stage]') : null;
  const clearDrop = () => document.querySelectorAll('.bcol.drop,.bcard.dragging').forEach(x => x.classList.remove('drop', 'dragging'));
  document.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('.bcard[data-task]'); dragId = c ? c.dataset.task : null; if (c) { closeMenu(); c.classList.add('dragging'); } });
  document.addEventListener('dragend', () => { dragId = null; clearDrop(); });
  document.addEventListener('dragover', e => { if (!dragId) return; const col = dropCol(e); if (!col) return; e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'; document.querySelectorAll('.bcol.drop').forEach(x => { if (x !== col) x.classList.remove('drop'); }); col.classList.add('drop'); });
  document.addEventListener('drop', e => { if (!dragId) return; const col = dropCol(e); if (!col) return; e.preventDefault(); const id = dragId; dragId = null; clearDrop(); moveTask(id, col.dataset.stage); });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('btitle')) { e.preventDefault(); e.target.click(); } });

  /* ---------- card menu ---------- */
  let menuAnchor = null, menuTop = 0;
  function closeMenu() { const m = document.getElementById('bmenu'); if (m) m.remove(); menuAnchor = null; }
  KV.actions.cardMenu = el => {
    const was = document.getElementById('bmenu'); const same = was && was.dataset.id === el.dataset.id; closeMenu(); if (same) return;
    const id = el.dataset.id, t = KV.S.col.tasks[id]; if (!t) return; const st = stageOf(t), eid = E(id), top = t.top === KV.today();
    const m = document.createElement('div'); m.id = 'bmenu'; m.className = 'bmenu'; m.dataset.id = id; m.setAttribute('role', 'menu');
    m.innerHTML = STAGES.filter(([x]) => x !== st).map(([x, l]) => `<button role="menuitem" data-act="bMove" data-id="${eid}" data-v="${x}">Move to ${l}</button>`).join('')
      + `<hr><button role="menuitem" data-act="taskOpen" data-id="${eid}">Open</button>`
      + (t.done ? '' : `<button role="menuitem" data-act="taskStar" data-id="${eid}">${top ? 'Remove from today’s top 3' : 'Star for today’s top 3'}</button>`)
      + `<hr><button role="menuitem" data-act="taskDel" data-id="${eid}">Delete</button>`;
    document.body.appendChild(m);
    const r = el.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight; menuAnchor = el; menuTop = r.top;
    m.style.left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)) + 'px';
    m.style.top = (r.bottom + h + 12 > window.innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4) + 'px';
    const first = m.querySelector('button'); if (first) first.focus({ preventScroll: true });
  };
  document.addEventListener('click', e => { if (!(e.target.closest && e.target.closest('[data-act="cardMenu"]'))) closeMenu(); });
  // scrolling closes the menu once its button has moved away from it (a redraw that replaced the button leaves the menu alone)
  window.addEventListener('scroll', () => { if (menuAnchor && menuAnchor.isConnected && Math.abs(menuAnchor.getBoundingClientRect().top - menuTop) > 6) closeMenu(); }, true);
  window.addEventListener('resize', closeMenu);
  document.addEventListener('keydown', e => {
    const m = document.getElementById('bmenu'); if (!m) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const bs = [...m.querySelectorAll('button')], i = bs.indexOf(document.activeElement); const n = bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length]; if (n) { e.preventDefault(); n.focus(); } }
  }, true);
  const baseLock = KV.lock; KV.lock = function () { closeMenu(); return baseLock.apply(this, arguments); };

  /* ---------- task sheet: every field saves as it changes ---------- */
  const fold = { id: null, more: false, split: false };
  KV.taskSheetFold = (id, which) => { fold.id = id; fold.more = false; fold.split = false; if (which in fold) fold[which] = true; };
  document.addEventListener('toggle', e => { const d = e.target; if (d && d.dataset && d.dataset.fold && d.closest && d.closest('#detail') && d.dataset.fold in fold) fold[d.dataset.fold] = d.open; }, true);
  KV.details.task = id => {
    const t0 = KV.S.col.tasks[id]; if (!t0) return null; const t = Object.assign({ id }, t0), today = KV.today(), eid = E(id);
    const st = stageOf(t), pr = prioOf(t), sb = subOf(t), od = isOverdue(t, today), r = num(t.rolled), log = logOf(t), c = courseRec(t.course);
    const dl = t.deadline && KV.S.col.deadlines[t.deadline] ? Object.assign({ id: t.deadline }, KV.S.col.deadlines[t.deadline]) : null;
    if (fold.id !== id) { fold.id = id; fold.more = false; fold.split = false; }
    const moreSet = [t.est ? KV.fmtEst(Number(t.est)) : '', KV.repeatLabel(t.repeat), t.ifthen ? 'if-then set' : ''].filter(Boolean).join(' · ');
    const ch = `data-change="taskSet" data-id="${eid}"`;
    const sel = (name, opts, cur) => `<select class="in" name="${name}" ${ch}>${opts.map(([v, l]) => opt(v, l, cur)).join('')}</select>`;
    const line = [t.done ? `Done${t.doneAt ? ' ' + E(KV.fmtDate(t.doneAt)) : ''}` : od ? `<span class="bod">Overdue${t.due0 ? ' since ' + E(KV.fmtDate(t.due0)) : ''}${r ? ' · rolled ' + plural(r, 'time') : ''}</span>` : '',
      t.due ? `${t.done ? 'was due' : 'due'} ${E(KV.fmtDate(t.due, { weekday: 'long', day: 'numeric', month: 'long' }))}${t.time ? ' ' + E(t.time) : ''}${t.done ? '' : ` · <span class="mono">${KV.T(t.due)}</span>`}` : (t.done ? '' : 'No due date')].filter(Boolean).join(' · ');
    const when = at => { const d = new Date(at); return isNaN(d) ? '' : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
    return `${KV.detailHead('Task', E(STAGE[st]))}<div class="dbody tsheet">
      <textarea class="in ttitle" name="title" rows="${Math.max(1, Math.min(4, Math.ceil(String(t.title).length / 44)))}" maxlength="200" aria-label="Title" ${ch}>${E(t.title)}</textarea>
      <div class="meta">${line}</div>
      <div class="form">
        <label><span>Status</span>${sel('stage', STAGES, st)}</label>
        <label><span>Priority</span>${sel('prio', PRIOS, pr)}</label>
        ${t.done ? '' : `<label${sb ? '' : ' class="full"'}><span>Sub-status · why it is stuck</span>${sel('sub', [['none', 'None']].concat(SUBS), sb || 'none')}</label>${sb ? `<label><span>${sb === 'waiting' ? 'Waiting on' : 'Blocked by'}</span><input class="in" name="subNote" value="${E(KV.str(t.subNote))}" maxlength="120" placeholder="${sb === 'waiting' ? 'who or what' : 'what is in the way'}" autocomplete="off" ${ch}></label>` : ''}`}
        <label><span>Due</span><input class="in" type="date" name="due" value="${E(t.due || '')}" ${ch}></label>
        <label><span>Time</span><input class="in" type="time" name="time" value="${E(t.time || '')}" ${ch}></label>
        <label class="full"><span>Area</span>${areaSel('area', areaVal(t), ch)}</label>
        <label class="full"><span>Description</span><textarea class="in" name="description" maxlength="10000" placeholder="what exactly needs doing, links, constraints…" ${ch}>${E(t.description || '')}</textarea></label>
      </div>
      ${c ? `<div class="meta"><a href="#" data-act="go" data-v="course" data-p="${E(c.id)}">${E(c.name)} course page →</a></div>` : ''}
      <details data-fold="more"${fold.more ? ' open' : ''}><summary>Estimate, repeat and if-then plan${moreSet ? ` · <span style="color:var(--ink)">${E(moreSet)}</span>` : ''}</summary><div class="form">
        <label><span>Estimate (min)</span><input class="in" type="number" min="0" step="5" name="est" value="${E(t.est || '')}" placeholder="45" ${ch}></label>
        <label><span>Repeat</span><input class="in" name="repeat" value="${E(KV.repeatLabel(t.repeat))}" placeholder="every mon · monthly on 5th" autocomplete="off" ${ch}></label>
        <label class="full"><span>If-then plan</span><input class="in" name="ifthen" value="${E(t.ifthen || '')}" placeholder="When my 13:15 shift block ends, I'll open the draft" autocomplete="off" ${ch}></label>
        <label><span>Cue time (optional)</span><input class="in" type="time" name="cueTime" value="${E(t.cueTime || '')}" ${ch}></label>
      </div></details>
      ${dl ? `<div class="label">Linked deadline</div><div class="dlrow" data-act="dlOpen" data-id="${E(dl.id)}" style="display:flex;align-items:center;gap:12px;padding:6px 8px;border:1px solid var(--line2);border-radius:6px"><span class="num" style="font-size:28px;width:64px">${KV.T(dl.date)}</span><span style="flex:1;min-width:0"><b>${E(dl.title)}</b><div class="meta">${dl.source ? E(KV.srcText(dl.source)) : E(dl.date)}</div></span><span class="meta">open ▸</span></div>` : ''}
      <div class="tacts"><button type="button" class="btn${t.done ? ' ghost' : ''}" data-act="taskToggle" data-id="${eid}">${t.done ? 'Mark as not done' : 'Mark as done'}</button>${t.done ? '' : `<button type="button" class="btn ghost" data-act="taskStar" data-id="${eid}">${t.top === today ? '★ In today’s top 3' : '☆ Star for today'}</button>`}<button type="button" class="btn x" data-act="taskDel" data-id="${eid}">Delete</button></div>
      <div class="label">Notes${log.length ? ' · ' + log.length : ''}</div>
      ${log.length ? `<div class="tlog">${log.map((x, i) => `<div class="tnote"><div class="meta"><span>${E(when(x.at))}</span><button type="button" class="btn x" data-act="taskNoteDel" data-id="${eid}" data-i="${i}" aria-label="Delete note">×</button></div><div class="tnt">${rich(x.text)}</div></div>`).join('')}</div>` : '<div class="meta">No notes yet. Log progress, a link, or what is holding it up.</div>'}
      <form data-form="taskNote" class="tcomp"><input type="hidden" name="id" value="${eid}"><textarea class="in" name="text" rows="2" maxlength="2000" placeholder="Add a note…" aria-label="New note" required></textarea><div><span class="meta">Ctrl or ⌘ + Enter adds it</span><button class="btn sm">Add note</button></div></form>
      <details data-fold="split"${fold.split ? ' open' : ''}><summary>Break it down into steps</summary><form class="form" data-form="taskSplit"><input type="hidden" name="id" value="${eid}"><label class="full"><span>One step per line (replaces this task)</span><textarea class="in" name="steps" rows="3" placeholder="find 3 sources&#10;outline section 2&#10;draft intro"></textarea></label><button class="btn ghost sm">Split into steps</button></form></details>
      <div class="meta">Created ${t.created ? E(KV.fmtDate(t.created, { day: 'numeric', month: 'short', year: 'numeric' })) : '?'} · changes save as you go · Esc or click outside to close.</div></div>`;
  };
  KV.details.taskNew = stage => {
    const st = STAGE[stage] ? stage : 'todo', f = filt();
    const c = f.area.startsWith('c:') ? KV.S.col.courses[f.area.slice(2)] : null, area = c ? 'uni|' + c.name : f.area.startsWith('z:') ? f.area.slice(2) : 'uni';
    return `${KV.detailHead('New task', E(STAGE[st]))}<div class="dbody tsheet">
      <form class="form" data-form="taskNew"><input type="hidden" name="stage" value="${st}">
        <label class="full"><span>Title</span><input class="in" name="title" required maxlength="200" autocomplete="off" placeholder="what needs doing"></label>
        <label><span>Priority</span><select class="in" name="prio">${PRIOS.map(([v, l]) => opt(v, l, 'normal')).join('')}</select></label>
        <label><span>Due</span><input class="in" type="date" name="due"></label>
        <label class="full"><span>Area</span>${areaSel('area', area)}</label>
        <label class="full"><span>Description</span><textarea class="in" name="description" rows="3" maxlength="10000" placeholder="optional"></textarea></label>
        <div class="full"><button class="btn">Create task</button></div>
      </form>
      <div class="meta">Lands in ${E(STAGE[st])}. Sub-status, repeat and notes are on the task once it exists.</div></div>`;
  };
  KV.actions.taskNew = el => { closeMenu(); KV.openDetail('taskNew', STAGE[el.dataset.v] ? el.dataset.v : 'todo'); setTimeout(() => { const i = document.querySelector('#detail input[name="title"]'); if (i) i.focus(); }, 30); };
  KV.forms.taskNew = d => {
    const title = String(d.title || '').replace(/\s+/g, ' ').trim().slice(0, 200); if (!title) return;
    const st = STAGE[d.stage] ? d.stage : 'todo', today = KV.today(), a = parseArea(d.area);
    const rec = { title, zone: a.zone, course: a.course, due: d.due || null, time: null, description: String(d.description || '').trim().slice(0, 10000), prio: d.prio === 'high' || d.prio === 'low' ? d.prio : null, stage: st === 'doing' ? 'doing' : null, done: st === 'done', doneAt: st === 'done' ? today : null, created: today };
    if (st === 'done') rec.doneTs = Date.now();
    const id = KV.id(); KV.save('tasks', id, rec); KV.toast('Task created'); KV.openDetail('task', id);
  };
  KV.actions.taskSet = el => {
    const id = el.dataset.id, t = KV.S.col.tasks[id]; if (!t) return;
    const k = el.name; let v = typeof el.value === 'string' ? el.value.trim() : ''; const next = Object.assign({}, t);
    if (k === 'stage') { moveTask(id, v); return; }
    if (k === 'title') { v = v.replace(/\s+/g, ' ').slice(0, 200); if (!v) { el.value = t.title || ''; KV.toast('A task needs a title'); return; } next.title = v; }
    else if (k === 'description') next.description = v.slice(0, 10000);
    else if (k === 'prio') next.prio = v === 'high' || v === 'low' ? v : null;
    else if (k === 'sub') { next.sub = v === 'waiting' || v === 'blocked' ? v : null; next.waiting = v === 'waiting' ? (t.waiting || true) : null; if (!next.sub) next.subNote = null; }
    else if (k === 'subNote') next.subNote = v.slice(0, 120) || null;
    else if (k === 'due') { next.due = v || (t.repeat ? KV.firstDue(t.repeat) : null); if (next.due !== t.due) { next.rolled = 0; next.due0 = null; } } // a new date is a new commitment
    else if (k === 'time') next.time = v || null;
    else if (k === 'area') { const a = parseArea(v); next.zone = a.zone; next.course = a.course; }
    else if (k === 'est') next.est = Number(v) > 0 ? Math.min(1440, Math.round(Number(v))) : null;
    else if (k === 'repeat') { if (!v) next.repeat = null; else if (v !== KV.repeatLabel(t.repeat)) { const rule = KV.parseRepeat(/^(every|each|daily|weekly|monthly)/i.test(v) ? v : 'every ' + v).rule; if (!rule) { KV.toast('Repeat not understood: try "every mon" or "monthly on 5th"'); return; } next.repeat = rule; next.spawned = false; if (!next.due) next.due = KV.firstDue(rule); } }
    else if (k === 'ifthen') next.ifthen = v || null;
    else if (k === 'cueTime') next.cueTime = v || null;
    else return;
    if (el.tagName !== 'SELECT' && 'defaultValue' in el) el.defaultValue = el.value; // saved: no longer unsaved typing
    KV.save('tasks', id, next);
  };
  KV.forms.taskNote = d => {
    const t = KV.S.col.tasks[d.id], text = String(d.text || '').trim().slice(0, 2000); if (!t || !text) return;
    let log = logOf(t).slice(-99).concat([{ at: new Date().toISOString(), text }]);
    while (log.length > 1 && JSON.stringify(log).length > 90000) log = log.slice(1); // a task is one database record: keep it well under the size limit
    KV.save('tasks', d.id, Object.assign({}, t, { log }));
    setTimeout(() => { const a = document.querySelector('#detail form[data-form="taskNote"] textarea'); if (a) a.focus({ preventScroll: true }); }, 80);
  };
  KV.actions.taskNoteDel = el => {
    const id = el.dataset.id, t = KV.S.col.tasks[id]; if (!t) return; const log = logOf(t), i = Number(el.dataset.i); if (!(i >= 0 && i < log.length)) return;
    const before = log.slice(); log.splice(i, 1); KV.save('tasks', id, Object.assign({}, t, { log }));
    if (KV.undoToast) KV.undoToast('Note deleted', () => { const cur = KV.S.col.tasks[id]; if (cur) KV.save('tasks', id, Object.assign({}, cur, { log: before })); });
  };
  document.addEventListener('keydown', e => {
    const el = e.target; if (!el || !el.closest || !el.closest('#detail')) return;
    if (e.key === 'Enter' && el.classList.contains('ttitle')) { e.preventDefault(); el.blur(); return; }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && el.tagName === 'TEXTAREA' && el.form && el.form.dataset.form === 'taskNote') { e.preventDefault(); if (el.form.requestSubmit) el.form.requestSubmit(); else el.form.querySelector('button').click(); }
  });

  /* The sheet is redrawn whenever its task changes. Core skips that redraw while any filled field has focus, which would leave the
     sheet showing old values after an autosave. Here: unsaved typing and date/time/number fields are never interrupted (the redraw
     waits for focus to leave); otherwise the sheet is redrawn and focus goes back to the same field. */
  const baseRenderDetail = KV.renderDetail; let stale = false;
  const isSheet = () => KV.detail && (KV.detail.kind === 'task' || KV.detail.kind === 'taskNew');
  KV.renderDetail = function (fresh) {
    if (!isSheet() || KV.locked) return baseRenderDetail();
    const d = document.getElementById('detail'), a = document.activeElement, inside = !!a && a !== document.body && d.contains(a);
    const same = d._key === KV.detail.kind + ':' + KV.detail.id; // another sheet was asked for: always draw it
    if (same && inside && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT')) {
      const picky = fresh !== true && a.tagName === 'INPUT' && /^(date|time|number)$/.test(a.type);
      if (picky || a.value !== a.defaultValue) { stale = true; return; }
    }
    const key = d._key, keep = inside && a.name ? { name: a.name, form: a.form ? a.form.dataset.form || '' : '', s: typeof a.selectionStart === 'number' && a.tagName !== 'SELECT' ? [a.selectionStart, a.selectionEnd] : null } : null;
    stale = false; if (inside && a.blur) a.blur();
    baseRenderDetail();
    if (keep && KV.detail && d._key === key) {
      const el = [...d.querySelectorAll('[name]')].find(x => x.name === keep.name && x.type !== 'hidden' && (x.form ? x.form.dataset.form || '' : '') === keep.form);
      if (el) { try { el.focus({ preventScroll: true }); if (keep.s && el.setSelectionRange) el.setSelectionRange(keep.s[0], keep.s[1]); } catch (e) { /* not focusable */ } }
    }
  };
  document.addEventListener('focusout', e => { if (stale && e.target.closest && e.target.closest('#detail')) setTimeout(() => { if (stale && isSheet()) KV.renderDetail(true); }, 0); });

  /* ---------- after each draw: fit the columns to the window, keep their scroll positions ---------- */
  const scrollMemo = {};
  document.addEventListener('scroll', e => { const c = e.target; if (c && c.classList && c.classList.contains('bcards')) scrollMemo[c.dataset.stage] = c.scrollTop; }, true);
  function fit() {
    const cols = document.querySelector('#main .bcols'); if (!cols) return; const c = cols.querySelector('.bcards'); if (!c) return;
    const top = c.getBoundingClientRect().top + window.scrollY;
    cols.style.setProperty('--bh', Math.max(320, Math.round(window.innerHeight - top - 26)) + 'px');
  }
  KV.hooks.afterRender.push(view => {
    const onBoard = view === 'tasks' && curTab() === 'board', m = document.getElementById('bmenu');
    if (m && (!onBoard || !KV.S.col.tasks[m.dataset.id])) closeMenu(); // a redraw from a sync leaves an open menu alone
    if (!onBoard) { Object.keys(scrollMemo).forEach(k => delete scrollMemo[k]); return; }
    fit(); document.querySelectorAll('#main .bcards').forEach(c => { const y = scrollMemo[c.dataset.stage]; if (y) c.scrollTop = y; });
  });
  let fitTimer = null; window.addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(fit, 120); });

  /* ---------- styles ---------- */
  const NARROW = `.bcols{grid-template-columns:minmax(0,1fr)}.bcol{display:none}.bhead{display:none}.btabs{display:flex}.bcards{max-height:none;overflow:visible;padding-top:10px}.bcards .bnew{display:block}
    .board[data-col="todo"] .bcol[data-stage="todo"],.board[data-col="doing"] .bcol[data-stage="doing"],.board[data-col="done"] .bcol[data-stage="done"]{display:flex}`;
  const css = `
  :root{--b-doing:#1E73A8}
  :root[data-theme="dark"]{--b-doing:#4298CE}
  @media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--b-doing:#4298CE}}
  .bod{color:var(--bad);font-weight:600}
  .ttabs{display:flex;margin-bottom:14px}
  #main:has(.bcols) .tracefoot{display:none}
  .bbar{display:flex;flex-direction:column;gap:10px;margin-bottom:14px}
  .bfilters{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .bfilters select.in{width:auto;max-width:100%;flex:0 1 auto;padding:6px 10px;font-size:14px}
  .boardwrap{container-type:inline-size}
  .btabs{display:none;border:1px solid var(--line2);border-radius:6px;overflow:hidden;margin-bottom:10px}
  .btabs button{flex:1;background:transparent;border:0;border-right:1px solid var(--line2);padding:9px 6px;font-family:var(--body);font-size:14px;font-weight:500;color:var(--mute);white-space:nowrap}
  .btabs button:last-child{border-right:0}.btabs button.on{background:var(--ink);color:var(--bg)}
  .btabs i{font-style:normal;font-family:var(--mono);font-size:12px;opacity:.75;margin-left:2px}
  .bcols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:start}
  .bcol{display:flex;flex-direction:column;min-width:0;border:1px solid var(--line2);border-radius:8px;background:color-mix(in srgb,var(--ink) 4%,var(--bg))}
  .bcol[data-stage="doing"]{background:color-mix(in srgb,var(--b-doing) 9%,var(--bg))}
  .bcol[data-stage="done"]{background:color-mix(in srgb,var(--ok) 8%,var(--bg))}
  .bcol.drop{outline:2px dashed var(--accent);outline-offset:-2px}
  .bhead{display:flex;align-items:center;gap:8px;padding:10px 10px 8px 14px;font-family:var(--mono);font-size:12px;letter-spacing:.08em;text-transform:uppercase}
  .bhead b{font-weight:500}.bhead .bn{color:var(--mute)}
  .bhead .btn.x{margin-left:auto;font-size:17px;line-height:1;padding:2px 9px}
  .bdot{width:8px;height:8px;border-radius:50%;background:var(--mute);flex:none}
  .bcol[data-stage="doing"] .bdot,.bdot.doing{background:var(--b-doing)}.bcol[data-stage="done"] .bdot{background:var(--ok)}
  .bcards{display:flex;flex-direction:column;gap:8px;padding:2px 8px 10px;min-height:76px;max-height:var(--bh,none);overflow-y:auto;scrollbar-width:thin}
  .bcards .bnew{display:none;width:100%;border-radius:6px;padding:8px}
  .bcards .bmore{align-self:center}
  .bempty{padding:18px 8px;text-align:center;color:var(--mute);font-size:13.5px}
  .bcard{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:0 10px;align-items:start;flex:none;background:var(--bg2);border:1px solid var(--line2);border-radius:7px;padding:10px 6px 10px 10px;cursor:grab;box-shadow:0 1px 2px rgba(0,0,0,.06);transition:border-color .15s}
  .bcard:hover{border-color:color-mix(in srgb,var(--ink) 38%,transparent)}
  .bcard:active{cursor:grabbing}.bcard.dragging{opacity:.4}
  .bchk{width:18px;height:18px;border-radius:50%;border:1.5px solid var(--mute);background:transparent;padding:0;margin-top:1px;display:grid;place-items:center;color:var(--bg2);font-size:11px;line-height:1;position:relative}
  .bchk:hover{border-color:var(--accent)}
  .bchk.on{background:var(--ink);border-color:var(--ink)}.bchk.on::after{content:'✓';font-weight:700}
  .btitle{font-size:14.5px;line-height:1.35;font-weight:500;cursor:pointer;overflow-wrap:anywhere;border-radius:2px}
  .btitle:hover{text-decoration:underline;text-decoration-color:var(--accent)}
  .bcard.done .btitle{color:var(--mute);text-decoration:line-through}
  .bdots{background:transparent;border:0;color:var(--mute);font-size:18px;line-height:1;padding:0 6px 4px;border-radius:4px;position:relative}
  .bdots:hover{background:var(--line2);color:var(--ink)}
  .bmeta{grid-column:2/-1;display:flex;flex-wrap:wrap;align-items:center;gap:4px 9px;margin-top:7px;padding-right:4px;font-size:12.5px;color:var(--mute);min-width:0}
  .barea{display:inline-flex;align-items:center;gap:5px;font-size:12.5px;color:var(--ink);white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
  .barea::before{content:'';width:7px;height:7px;border-radius:50%;background:var(--ac,var(--mute));flex:none}
  .bpill{display:inline-block;padding:0 7px;border-radius:10px;border:1px solid var(--line2);font-size:12px;line-height:1.55;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;color:var(--ink);vertical-align:middle}
  .bpill.hi{background:var(--ink);border-color:var(--ink);color:var(--bg);font-weight:600}
  .bpill.lo{border-style:dashed;color:var(--mute)}
  .bpill.wait{color:var(--warn);border-color:color-mix(in srgb,var(--warn) 55%,transparent);background:color-mix(in srgb,var(--warn) 10%,transparent)}
  .bpill.blk{border-color:var(--mute);background:repeating-linear-gradient(135deg,transparent 0 4px,var(--line2) 4px 5px)}
  .bpill.odp{color:var(--bad);border-color:color-mix(in srgb,var(--bad) 50%,transparent);background:color-mix(in srgb,var(--bad) 9%,transparent);font-weight:600}
  .bpill.sm{font-size:12px;line-height:1.4;padding:0 6px}
  .bdue{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;font-variant-numeric:tabular-nums}
  .bdue.od{color:var(--bad);font-weight:600}
  .bdue .mono{font-size:12px}
  .bstar{color:var(--accent)}
  .bic{width:13px;height:13px;flex:none;stroke:currentColor;fill:none;stroke-width:1.5;stroke-linejoin:round}
  .bmenu{position:fixed;z-index:66;min-width:200px;display:flex;flex-direction:column;background:var(--bg2);border:1px solid var(--line);border-radius:7px;padding:4px;box-shadow:0 12px 32px rgba(0,0,0,.28)}
  .bmenu button{background:transparent;border:0;text-align:left;padding:8px 10px;border-radius:4px;font-family:var(--body);font-size:14px;color:var(--ink)}
  .bmenu button:hover,.bmenu button:focus-visible{background:var(--line2);outline:none}
  .bmenu hr{border:0;border-top:1px solid var(--line2);margin:4px 2px}
  @container (max-width:719px){${NARROW}}
  @media (max-width:760px){${NARROW}}
  @media (pointer:coarse){.bchk{width:22px;height:22px}.bchk::before,.bdots::before{content:'';position:absolute;inset:-9px}.bdots{font-size:22px;padding:0 8px 6px}.bmenu button{padding:11px 12px}}

  #detail .tsheet .ttitle{font-size:20px;font-weight:600;line-height:1.25;border-color:transparent;background:transparent;padding:4px 7px;margin:0 -7px;width:calc(100% + 14px);min-height:0;resize:none;field-sizing:content}
  #detail .tsheet .ttitle:hover{border-color:var(--line2)}
  #detail .tsheet .ttitle:focus{border-color:var(--accent);background:var(--bg)}
  .tsheet .form{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}
  .tsheet details>summary{cursor:pointer;font-size:13px;color:var(--mute);padding:4px 0}
  .tsheet details[open]>summary{margin-bottom:8px}
  .tacts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  .tlog{display:flex;flex-direction:column;gap:8px}
  .tnote{border:1px solid var(--line2);border-radius:7px;padding:6px 8px 9px 11px;background:var(--bg)}
  .tnote>.meta{display:flex;justify-content:space-between;align-items:center;gap:8px}
  .tnote .btn.x{border-color:transparent}
  .tnt{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14.5px;line-height:1.5}
  .tcomp{display:flex;flex-direction:column;gap:6px}
  #detail .tcomp textarea.in{min-height:0;font-size:14.5px}
  .tcomp>div{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}

  .ovwrap{container-type:inline-size;display:flex;flex-direction:column;gap:16px}
  .ovrow1{display:grid;grid-template-columns:minmax(0,1.5fr) repeat(3,minmax(0,1fr));gap:16px;align-items:stretch}
  .ovrow2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}
  .ovring .body{flex-direction:row;align-items:center;gap:18px;flex-wrap:wrap}
  .ovhl{font-size:17px;font-weight:600;line-height:1.25}
  .ring{width:108px;height:108px;flex:none;position:relative}
  .ring svg{width:100%;height:100%;transform:rotate(-90deg);display:block}
  .ring circle{fill:none;stroke-width:9}.ring .bg{stroke:var(--line2)}.ring .fg{stroke:var(--accent)}
  .ring .c{position:absolute;inset:0;display:grid;place-items:center;text-align:center}
  .ring .num{font-size:38px}
  .ovstat .num{font-size:46px}
  .ovstat .body{justify-content:space-between}
  .nurow{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--line2);cursor:pointer;min-width:0}
  .nurow:last-of-type{border-bottom:0}
  .nurow:hover .nut{text-decoration:underline;text-decoration-color:var(--accent)}
  .nul{flex:1;min-width:0}
  .nut{font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nurow .bpill{flex:none}
  .obar{display:flex;gap:2px;height:14px}
  .obar i,.oleg i{display:block;background:color-mix(in srgb,var(--ink) 24%,var(--bg2))}
  .obar i{height:100%;min-width:4px;border-radius:2px}
  .obar .od,.oleg .od{background:var(--bad)}.obar .doing,.oleg .doing{background:var(--b-doing)}
  .oleg{display:flex;flex-wrap:wrap;gap:4px 18px;font-size:13.5px}
  .oleg span{display:inline-flex;align-items:center;gap:6px}
  .oleg i{width:9px;height:9px;border-radius:2px}
  .oleg b{font-variant-numeric:tabular-nums}
  .wkchart{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:2px}
  .wb{position:relative;display:flex;flex-direction:column;min-width:0;border-radius:3px;outline-offset:1px}
  .wb:hover{background:var(--line2)}
  .wp{height:124px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;border-bottom:1px solid var(--line2)}
  .wp i{display:block;width:min(24px,72%);background:color-mix(in srgb,var(--ok) 75%,var(--bg2));border-radius:4px 4px 0 0}
  .wb.best .wp i{background:var(--ink)}
  .wv{font-family:var(--mono);font-size:12px;line-height:1.5;color:var(--ink)}
  .wl{height:20px;position:relative}
  .wl span{position:absolute;left:50%;top:4px;transform:translateX(-50%);white-space:nowrap;font-family:var(--mono);font-size:12px;color:var(--mute)}
  .wb:hover::after,.wb:focus-visible::after{content:attr(data-tip);position:absolute;bottom:calc(100% + 4px);left:50%;transform:translateX(-50%);background:var(--ink);color:var(--bg);font-size:12.5px;line-height:1.3;padding:4px 8px;border-radius:4px;white-space:nowrap;z-index:3;pointer-events:none}
  .wb.e0:hover::after,.wb.e0:focus-visible::after{left:0;transform:none}
  .wb.e1:hover::after,.wb.e1:focus-visible::after{left:auto;right:0;transform:none}
  .ovtbl td,.ovtbl th{padding:7px 8px}
  .ovtbl th:not(:first-child),.ovtbl td:not(:first-child){text-align:right;width:1%}
  .ovtbl a{color:var(--ink);text-decoration:none}.ovtbl a:hover{text-decoration:underline;text-decoration-color:var(--accent)}
  .ovtbl tr.sub td:first-child{padding-left:22px}
  @container (max-width:900px){.ovrow1{grid-template-columns:repeat(3,minmax(0,1fr))}.ovrow1>.ovring{grid-column:1/-1}}
  @container (max-width:640px){.ovrow2{grid-template-columns:minmax(0,1fr)}}
  @container (max-width:480px){.ovrow1{grid-template-columns:minmax(0,1fr)}.ovx{display:none}}
  `;
  const el = document.createElement('style'); el.id = 'board-css'; el.textContent = css; document.body.appendChild(el);
})(window.KV);
