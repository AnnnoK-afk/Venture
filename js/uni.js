/* Venture - Uni: Today, Week, Tasks, Readings, Courses, Focus, Deadlines */
(function (KV) {
  const E = KV.esc, pad = n => String(n).padStart(2, '0');
  const ZONES = ['uni', 'life', 'money', 'work'];
  const zoneSel = (name, v) => `<select class="in" name="${name}">${ZONES.map(z => `<option ${z === v ? 'selected' : ''}>${z}</option>`).join('')}</select>`;
  const courseColor = c => (KV.list('courses').find(x => x.name === c || x.short === c) || {}).color || 'var(--accent)';
  /* A stored colour (a course's, an idea field's) used as text. On the light paper the same hue is darkened until it reads at 4.5:1 against the page colour; on the dark theme it is lightened the same way against the card colour. Anything that is not a plain hex colour passes through untouched. */
  const HEX6 = /^#[0-9a-f]{6}$/i, rdCache = {};
  const lumOf = hex => { const n = parseInt(hex.slice(1), 16), w = [0.2126, 0.7152, 0.0722]; return [n >> 16 & 255, n >> 8 & 255, n & 255].reduce((s, v, i) => { v /= 255; return s + w[i] * (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); }, 0); };
  KV.readable = col => {
    if (!HEX6.test(col || '')) return col;
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); if (!HEX6.test(bg)) return col;
    const lb = lumOf(bg);
    const key = col + bg; if (rdCache[key]) return rdCache[key];
    const n = parseInt(col.slice(1), 16), rgb = [n >> 16 & 255, n >> 8 & 255, n & 255]; let out = col;
    if (lb < 0.4) {
      const b2 = getComputedStyle(document.documentElement).getPropertyValue('--bg2').trim(), ref = HEX6.test(b2) ? Math.max(lb, lumOf(b2)) : lb;
      for (let k = 0; k < 0.9; k += 0.04) { out = '#' + rgb.map(v => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0')).join(''); if ((lumOf(out) + 0.05) / (ref + 0.05) >= 4.5) break; }
      return (rdCache[key] = out);
    }
    for (let k = 1; k > 0.2; k -= 0.03) { out = '#' + rgb.map(v => Math.round(v * k).toString(16).padStart(2, '0')).join(''); if ((lb + 0.05) / (lumOf(out) + 0.05) >= 4.5) break; }
    return (rdCache[key] = out);
  };

  /* ---------- Today ---------- */
  KV.views.today = function () {
    const now = new Date(), today = KV.today(), st = KV.doc('settings/app');
    const ev = KV.eventsOn(today), nowM = now.getHours() * 60 + now.getMinutes();
    const next = ev.find(e => KV.mins(e.end) > nowM);
    const allTasks = KV.list('tasks'); const open = allTasks.filter(t => !t.done);
    const top = allTasks.filter(t => t.top === today).sort(KV.by(t => (t.done ? 1 : 0) + (t.topAt || '')));
    const todayTasks = open.filter(t => (!t.due || t.due <= today) && t.top !== today && (t.rolled || 0) < 3).sort(KV.by(t => (t.time || '99') + t.title));
    const slipping = open.filter(t => (t.rolled || 0) >= 3 && t.top !== today);
    const doneToday = allTasks.filter(t => t.done && t.doneAt === today);
    const dls = KV.list('deadlines').filter(d => d.date >= today).sort(KV.by(d => d.date)).slice(0, 5);
    const ws = KV.weekStart(now); const week = []; for (let i = 0; i < 7; i++) week.push(KV.ymd(KV.addDays(ws, i)));
    const weekEnd = week[6];
    const estWeek = KV.sum(open.filter(t => t.est && (!t.due || t.due <= weekEnd)), t => Number(t.est || 0)) / 60;
    const bufH = KV.bufferMin ? KV.sum(week, d => KV.eventsOn(d).length * 2 * KV.bufferMin()) / 60 : 0;
    const committed = KV.sum(week, d => KV.hoursOn(d)) + estWeek + bufH;
    const avail = Number(st.hoursAvail || 53); const pct = committed / avail * 100;
    const conflicts = KV.sum(week, d => { const ev = KV.eventsOn(d); let n = 0; for (let i = 0; i < ev.length; i++) for (let j = i + 1; j < ev.length; j++) if (KV.mins(ev[j].start) < KV.mins(ev[i].end) && KV.mins(ev[j].end) > KV.mins(ev[i].start)) n++; return n; }); // overlapping pairs (3 clashing events = 3, not 1.5)
    const lt = KV.holiday(today, 'uni'), il = KV.holiday(today, 'work');
    const dlSoon = dls[0];
    const tall = KV.isTall;
    const hdr = `<div class="hdr">
      <div><div class="label">${KV.fmtDate(now, { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()}${KV.semWeek() ? ' · WEEK ' + pad(KV.semWeek()) : ''}</div>
      <div class="num big clock">${pad(now.getHours())}<b>:</b>${pad(now.getMinutes())}</div></div>
      <div style="flex:1 1 240px;min-width:0;display:flex;flex-direction:column;gap:6px"><div class="label">Capacity this week</div><div class="bar ${pct > 100 ? 'over' : ''}" style="height:10px"><i style="width:${Math.min(100, pct).toFixed(0)}%"></i></div><div class="meta">${committed.toFixed(0)} h committed of ${avail} h${estWeek || bufH ? ` (incl. ${[estWeek ? estWeek.toFixed(1) + ' h task estimates' : '', bufH ? bufH.toFixed(1) + ' h buffers' : ''].filter(Boolean).join(', ')})` : ''}${conflicts ? ` · <span style="color:var(--warn)">${conflicts} conflict${conflicts > 1 ? 's' : ''}</span>` : ''}</div></div>
      <div class="tagcol" style="display:flex;flex-direction:column;gap:4px;align-items:flex-end;min-width:0">
        <span class="tag">LT · ${lt ? E(lt.name) + ' · uni off' : 'uni on'}</span>
        <span class="tag">IL · ${il ? E(il.name) + ' · work off' : 'work on'}</span>
        ${dlSoon ? `<span class="tag acc">${KV.T(dlSoon.date)} · ${E(dlSoon.title)}</span>` : ''}
      </div>
    </div>`;
    const nowCard = `<section class="card hot"><div class="strip"><span>Now / next</span><b>${next ? next.start + '-' + next.end : 'clear'}</b></div><div class="body">
        ${next ? `<div style="font-size:20px;font-weight:600;line-height:1.15">${E(next.title)}</div><div class="meta">${next.start}-${next.end}${next.room ? ' · ' + E(next.room) : ''} · ${next.zone}</div>
        <div class="num" style="font-size:56px">${countdown(next, nowM)}</div><div class="bar hot"><i style="width:${progress(next, nowM)}%"></i></div>` : (() => { const up = nextUpcoming(); return up ? `<div class="meta">Nothing more today.</div><div style="font-size:18px;font-weight:600;line-height:1.15;margin-top:4px">${E(up.ev.title)}</div><div class="meta">${KV.fmtDate(up.date, { weekday: 'long' })} ${up.ev.start}-${up.ev.end}${up.ev.room ? ' · ' + E(up.ev.room) : ''} · ${up.ev.zone}</div><div class="num" style="font-size:40px;margin-top:6px">${up.days === 1 ? 'tomorrow' : 'in ' + up.days + ' d'}</div>` : `<div class="meta">Nothing more today.</div>${KV.list('timetable').length ? '' : '<div class="meta">Add your timetable under Week.</div>'}`; })()}
        ${next && ev.length > 1 && !tall ? `<div class="meta">${ev.slice(0, 6).map(e => `${e.start} ${E(e.title)}`).join(' · ')}${ev.length > 6 ? ` · +${ev.length - 6} more` : ''}</div>` : ''}
        ${KV.cueLine ? KV.cueLine() : ''}${KV.gapLine ? KV.gapLine() : ''}
      </div></section>`;
    const planCard = (KV.planCard ? KV.planCard(top) : '') + (KV.reviewCard ? KV.reviewCard() : '');
    const DONE_MAX = 12;
    const tasksCard = `<section class="card"><div class="strip"><span>Today · tasks</span><b>${todayTasks.length} open · ${doneToday.length} done</b></div><div class="body" style="gap:0">
        <form data-form="capture" style="margin-bottom:6px"><input class="in" id="capture" name="q" aria-label="Quick capture" placeholder="quick capture: 'seminar notes thu 15:30 ~45m uni' · 'gym every mon life'" autocomplete="off"></form>
        ${todayTasks.slice(0, tall ? 12 : 8).map(taskRow).join('') || '<div class="empty">Clear. Capture something above.</div>'}
        ${todayTasks.length > (tall ? 12 : 8) ? `<a href="#tasks" class="meta" style="padding-top:8px">+${todayTasks.length - (tall ? 12 : 8)} more in Tasks</a>` : ''}
        ${slipping.length ? `<div class="label slip" style="padding:12px 0 2px">Slipping · rolled 3+ times</div>${slipping.slice(0, 4).map(slipRow).join('')}` : ''}
        ${doneToday.length ? `<div style="padding-top:6px">${KV.fold('today:done', `Done today · ${doneToday.length} <span class="meta" style="text-transform:none;letter-spacing:0">tick again to undo</span>`, doneToday.slice(0, DONE_MAX).map(taskRow).join('') + (doneToday.length > DONE_MAX ? `<a href="#tasks" class="meta" style="display:block;padding-top:6px">+${doneToday.length - DONE_MAX} more (Tasks, with "done" on)</a>` : ''), false)}</div>` : ''}
      </div></section>`;
    const dlCard = `<section class="card"><div class="strip"><span>Deadlines</span><b>next ${dls.length}</b></div><div class="body" style="gap:8px">
        ${dls.map(d => `<div class="dlrow" data-act="dlOpen" data-id="${d.id}" style="display:flex;align-items:center;gap:12px"><span class="num" style="width:74px;font-size:30px;color:${KV.daysUntil(d.date) <= 7 ? 'var(--accent)' : 'inherit'}">${KV.Tbig(d.date)}</span><span style="flex:1;min-width:0">${E(d.title)}${d.description ? ' <span class="meta">▸</span>' : ''}</span><span class="tag ${d.zone}">${d.zone}</span></div>`).join('') || '<div class="empty">No deadlines ahead. Add some under Deadlines.</div>'}
        <div class="label" style="margin-top:4px">Workload · next 8 weeks</div>${heatmap()}
      </div></section>`;
    const rolledN = open.filter(t => t.rolled).length;
    const tail = `${KV.remindersRow ? KV.remindersRow() : ''}${KV.highlightsCard ? KV.highlightsCard() : ''}
    <div class="meta" style="display:flex;flex-wrap:wrap;gap:18px;justify-content:space-between;border-top:1px solid var(--line2);padding-top:8px"><span>${rolledN} rolled task${rolledN === 1 ? '' : 's'} open</span><span>${KV.db ? 'Synced' : 'Local only'} · ${E(KV.names.assistant)} standing by (bottom right)</span></div>`;
    // tall screen: the day runs down the left as a timeline, the cards stack on the right
    if (tall) return `${hdr}<div class="stack"><div class="tday"><div class="stack">${railCard(ev, nowM, lt, il)}${todayStrip(true)}</div><div class="stack">${nowCard}${planCard}${tasksCard}${dlCard}</div></div>${tail}</div>`;
    return `${hdr}<div class="stack"><div class="grid2">${nowCard}${planCard}</div><div class="grid2">${tasksCard}${dlCard}</div>${todayStrip()}${tail}</div>`;
  };
  // the day as a vertical timeline (tall screens): events where they fall, the free gaps between them, a line for now
  function railCard(ev, nowM, lt, il) {
    const H0 = 7, H1 = 23; const PX = Math.max(38, Math.min(62, Math.floor((window.innerHeight - 420) / (H1 - H0))));
    const y = m => (Math.max(H0 * 60, Math.min(H1 * 60, m)) - H0 * 60) / 60 * PX;
    const hrsTotal = KV.sum(ev, e => (KV.mins(e.end) - KV.mins(e.start)) / 60);
    const gaps = KV.freeGaps ? KV.freeGaps(KV.today(), Math.max(nowM, H0 * 60), H1 * 60).filter(g => g[1] - g[0] >= 45) : [];
    const dur = m => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? pad(m % 60) : ''}` : `${m}m`;
    return `<section class="card"><div class="strip"><span>The day</span><b>${ev.length ? `${ev.length} event${ev.length > 1 ? 's' : ''} · ${hrsTotal.toFixed(1)} h` : 'nothing scheduled'}</b></div><div class="body">
      ${lt || il ? `<div class="meta">${lt ? 'Uni off: ' + E(lt.name) : ''}${lt && il ? ' · ' : ''}${il ? 'Work off: ' + E(il.name) : ''}</div>` : ''}
      <div class="rail" style="--railh:${(H1 - H0) * PX}px;--railpx:${PX}px;margin-top:8px"><div class="hrs">${Array.from({ length: H1 - H0 + 1 }, (_, i) => `<span style="top:${i * PX}px">${pad(H0 + i)}</span>`).join('')}</div><div class="col">
        ${gaps.map(g => `<div class="free" style="top:${y(g[0]) + 2}px;height:${Math.max(16, y(g[1]) - y(g[0]) - 4)}px">free ${dur(g[1] - g[0])}</div>`).join('')}
        ${ev.map(e => { const s = KV.mins(e.start), en = KV.mins(e.end); if (en <= H0 * 60 || s >= H1 * 60) return ''; const h = Math.max(22, y(en) - y(s) - 2); return `<div class="ev ${E(e.zone)} ${en <= nowM ? 'past' : s <= nowM ? 'live' : ''}" style="top:${y(s)}px;height:${h}px" title="${E(e.title)} ${e.start}-${e.end}"><b>${E(e.title)}</b>${h > 40 ? `<span class="mono">${e.start}-${e.end}${e.room ? ' · ' + E(e.room) : ''}</span>` : ''}</div>`; }).join('')}
        ${nowM > H0 * 60 && nowM < H1 * 60 ? `<div class="now" style="top:${y(nowM)}px"></div>` : ''}
      </div></div></div></section>`;
  }
  // the quiet bottom row: weather · tonight · focus · readings
  function todayStrip(vertical) {
    const today = KV.today(); const w = KV.doc('weather/now'); const st = KV.doc('settings/app');
    const plan = KV.doc('kitchen/plan'); const dinner = (plan.slots || {})[today + '-dinner']; const recipe = dinner ? KV.S.col.recipes[dinner] : null;
    const focus = KV.doc('focus/log'); const todayMin = ((focus.sessions || []).filter(s => s.d === today)).reduce((a, s) => a + s.min, 0);
    const wkH = KV.focusWeekMin() / 60, target = Number(st.focusTarget || 10);
    const rs = KV.list('readings'); const due7 = rs.filter(r => r.due && KV.daysUntil(r.due) <= 7 && KV.daysUntil(r.due) >= 0); const dn = due7.filter(r => r.status === 'done').length;
    const rev = KV.reviewsDue ? KV.reviewsDue().length : 0;
    const age = w && w.updatedAt ? Math.round((Date.now() - new Date(w.updatedAt)) / 3600000) : null; const d0 = w && w.days && w.days[0];
    return `<section class="card"><div class="${vertical ? 'tiles' : 'stripgrid'}">
      <div><div class="label">Vilnius${age != null ? ` · ${age}h ago` : ''} <a href="#" data-act="refreshData" style="color:var(--mute);text-decoration:none">↻</a></div>${w && w.temp != null && isFinite(Number(w.temp)) ? `<div style="display:flex;align-items:baseline;gap:8px"><span class="num" style="font-size:34px">${Math.round(w.temp)}°</span><span style="font-size:13px">${E(w.cond || '')}</span></div><div class="meta">feels ${Math.round(w.feels != null ? w.feels : w.temp)}°${d0 ? ` · ${d0.hi}°/${d0.lo}°${d0.rain != null ? ' · ' + d0.rain + '% rain' : ''}` : ''}${d0 && d0.rain >= 40 ? ' · take a jacket' : ''}</div>` : '<div class="meta">No forecast loaded yet.</div>'}</div>
      <div><div class="label">Tonight</div>${recipe ? `<div style="font-size:15px;font-weight:600">${E(recipe.name)}</div><div class="meta">${recipe.mins || '?'} min · ${recipe.portions || '?'} portions</div>` : '<div class="meta">No dinner planned.</div>'}${KV.useSoonLine ? KV.useSoonLine() : ''}<div class="meta"><a href="#kitchen">Kitchen →</a> · <a href="https://www.youtube.com" target="_blank" rel="noopener">YouTube ↗</a></div></div>
      <div><div class="label">Focus</div><div style="display:flex;align-items:baseline;gap:6px"><span class="num" style="font-size:34px">${wkH.toFixed(1)}</span><span class="meta">of ${target} h this week</span></div><div class="bar ${wkH >= target ? 'hot' : ''}"><i style="width:${Math.min(100, wkH / target * 100).toFixed(0)}%"></i></div><div class="meta">${todayMin} min today · ${KV.focusState.running ? 'block running' : '<a href="#focus">start a block →</a>'}</div></div>
      <div><div class="label">Readings this week</div><div style="display:flex;align-items:baseline;gap:6px"><span class="num" style="font-size:34px">${dn}/${due7.length}</span><span class="meta">done</span></div><div class="meta">${due7.length - dn ? `${due7.length - dn} still to read` : 'all caught up'}${rev ? ` · <a href="#readings">${rev} to review</a>` : ''}</div><div class="meta"><a href="#readings">Readings →</a></div></div>
    </div></section>`;
  }
  KV.focusWeekMin = (d) => { const ws = KV.ymd(KV.weekStart(d || new Date())), we = KV.ymd(KV.addDays(KV.weekStart(d || new Date()), 6)); return (KV.doc('focus/log').sessions || []).filter(s => s.d >= ws && s.d <= we).reduce((a, s) => a + Number(s.min || 0), 0); };
  function slipRow(t) { return `<div class="row sliprow"><span class="t lnk" data-act="taskOpen" data-id="${t.id}">${E(t.title)} <span class="meta slip">↻${t.rolled}</span></span><button class="btn x" data-act="slip" data-v="today" data-id="${t.id}" title="star it for today">today ★</button><button class="btn x" data-act="slip" data-v="week" data-id="${t.id}">next week</button><button class="btn x" data-act="slip" data-v="split" data-id="${t.id}">break down</button><button class="btn x" data-act="slip" data-v="drop" data-id="${t.id}">drop</button></div>`; }
  KV.slipRow = slipRow;
  const WMO = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 51: 'Drizzle', 61: 'Rain', 71: 'Snow', 95: 'Thunder' };
  function weatherCard() {
    const w = KV.doc('weather/now'); if (!w || w.temp == null) return `<section class="card"><div class="strip"><span>Vilnius</span><b>weather</b></div><div class="body"><div class="meta">No forecast loaded yet. Sazed refreshes it twice a day.</div></div></section>`;
    const days = (w.days || []).slice(0, 4); const age = w.updatedAt ? Math.round((Date.now() - new Date(w.updatedAt)) / 3600000) : null;
    return `<section class="card"><div class="strip"><span>Vilnius</span><b>${age != null ? age + 'h ago · ' : ''}<a href="#" data-act="refreshData" style="color:inherit">↻</a></b></div><div class="body" style="gap:6px">
      <div style="display:flex;align-items:flex-end;gap:10px"><span class="num" style="font-size:52px">${Math.round(w.temp)}°</span><span style="font-size:13px;line-height:1.3">${E(w.cond || '')}<br><span class="meta">feels ${Math.round(w.feels != null ? w.feels : w.temp)}° · ${E(w.wind || '')}</span></span></div>
      <div style="display:grid;grid-template-columns:repeat(${days.length || 1},minmax(0,1fr));gap:4px">${days.map(d => `<div style="text-align:center;font-size:12px"><div class="meta">${E(d.day)}</div><div class="mono">${d.hi}°<span style="color:var(--mute)">/${d.lo}°</span></div><div class="meta" style="font-size:12px">${d.rain != null ? d.rain + '%' : ''}</div></div>`).join('')}</div>
      <div class="meta">${E(w.source || '')}${days[0] && days[0].rain >= 40 ? ' · take a jacket' : ''}</div></div></section>`;
  }
  KV.weatherLine = () => { const w = KV.doc('weather/now'); return w && w.temp != null ? `${Math.round(w.temp)}° ${(w.cond || '').toUpperCase()}` : ''; };
  function nextUpcoming() { for (let i = 1; i <= 14; i++) { const d = KV.ymd(KV.addDays(new Date(), i)); const ev = KV.eventsOn(d).sort(KV.by(e => e.start)); if (ev.length) return { date: d, ev: ev[0], days: i }; } return null; }
  function countdown(e, nowM) { const s = KV.mins(e.start); if (nowM < s) { const d = s - nowM; return `<span style="font-size:.5em">in</span> ${Math.floor(d / 60)}<span style="font-size:.5em">h</span>${pad(d % 60)}`; } const d = KV.mins(e.end) - nowM; return `${Math.floor(d / 60)}<span style="font-size:.5em">h</span>${pad(d % 60)} left`; }
  function progress(e, nowM) { const s = KV.mins(e.start), en = KV.mins(e.end); if (nowM < s) { const dayStart = Math.max(s - 240, 0); return Math.max(0, Math.min(100, (nowM - dayStart) / (s - dayStart) * 100)).toFixed(0); } return Math.min(100, (nowM - s) / (en - s) * 100).toFixed(0); }
  function heatmap() {
    const ws = KV.weekStart(new Date()); const cells = []; let max = 1; const vals = [];
    for (let w = 0; w < 8; w++) { let v = 0; for (let i = 0; i < 7; i++) { const d = KV.ymd(KV.addDays(ws, w * 7 + i)); v += KV.hoursOn(d) / 4; v += KV.list('deadlines').filter(x => x.date === d).length * 3; v += KV.list('readings').filter(x => x.due === d && x.status !== 'done').length; } vals.push(v); max = Math.max(max, v); }
    vals.forEach((v, w) => cells.push(`<div title="W${w + 1}: ${v.toFixed(0)}"><i style="opacity:${(v / max).toFixed(2)}"></i></div>`));
    return `<div class="heat">${cells.join('')}</div><div class="meta" style="display:flex;justify-content:space-between"><span>this week</span><span>+8 weeks</span></div>`;
  }
  function taskRow(t) { const today = KV.today(); const isTop = t.top === today; return `<div class="row ${t.done ? 'done' : ''}"><button class="chk ${t.done ? 'on' : ''}" data-act="taskToggle" data-id="${t.id}" aria-label="done"></button><span class="t lnk" data-act="taskOpen" data-id="${t.id}" title="open">${t.hl === today ? '<span style="color:var(--accent)" title="today’s highlight">◆</span> ' : ''}${E(t.title)}${KV.rowMarks ? KV.rowMarks(t) : ''}${t.description || t.deadline ? ' <span class="meta">▸</span>' : ''}${t.ifthen && !t.done ? `<div class="meta">↳ ${E(t.ifthen)}</div>` : ''}</span>${t.repeat ? `<span class="meta" title="${E(KV.repeatLabel(t.repeat))}">↺ ${E(KV.repeatLabel(t.repeat))}</span>` : ''}${t.est ? `<span class="meta">${KV.fmtEst(Number(t.est))}</span>` : ''}${t.time ? `<span class="mono" style="font-size:12px;color:var(--ink)">${t.time}</span>` : ''}${t.due && t.due !== today ? `<span class="meta" style="${t.due < today && !t.done ? 'color:var(--bad)' : ''}">${KV.fmtDate(t.due)}</span>` : ''}${t.rolled ? `<span class="meta ${t.rolled >= 3 ? 'slip' : ''}">↻${t.rolled}</span>` : ''}<span class="tag ${t.zone}">${t.zone}</span>${t.done ? '' : `<button class="chk star ${isTop ? 'on' : ''}" data-act="taskStar" data-id="${t.id}" title="${isTop ? 'remove from today’s top 3' : 'add to today’s top 3'}" aria-label="top 3">${isTop ? '★' : '☆'}</button>`}<button class="btn x" data-act="taskDel" data-id="${t.id}" aria-label="delete">×</button></div>`; }
  KV.taskRow = taskRow;
  KV.forms.capture = d => { if (!d.q.trim()) return; const p = KV.parseCapture(d.q); KV.save('tasks', null, Object.assign(p, { done: false, created: KV.today() })); };
  KV.actions.taskToggle = el => { const t = KV.S.col.tasks[el.dataset.id]; if (!t) return; const done = !t.done; const spawn = done && t.repeat && !t.spawned;
    KV.save('tasks', el.dataset.id, Object.assign({}, t, { done, doneAt: done ? KV.today() : null, spawned: spawn ? true : !!t.spawned }));
    const id = el.dataset.id; let spawnedId = null;
    if (spawn) { const nx = KV.nextDue(t.repeat, t.due || KV.today()); const copy = Object.assign({}, t, { due: nx, done: false, doneAt: null, rolled: 0, top: null, topAt: null, hl: null, created: KV.today(), spawned: false }); delete copy.id; spawnedId = KV.id(); KV.save('tasks', spawnedId, copy); }
    if (done && KV.undoToast) KV.undoToast(`Done: ${t.title.slice(0, 40)}${spawn ? ' · next one queued' : ''}`, () => { KV.save('tasks', id, Object.assign({}, t)); if (spawnedId) KV.del('tasks', spawnedId, { noUndo: true }); }); };
  KV.actions.taskDel = el => { KV.del('tasks', el.dataset.id); KV.list('events').filter(e => e.task === el.dataset.id).forEach(e => KV.del('events', e.id, { noUndo: true })); // its time blocks go with it
    if (KV.detail && KV.detail.id === el.dataset.id) KV.closeDetail(); };

  /* ---------- detail sheets: task + deadline ---------- */
  const rich = s => E(s || '').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  const courseOf = name => KV.list('courses').find(c => c.name === name);
  const dueLine = (date, time) => date ? `${KV.fmtDate(date, { weekday: 'long', day: '2-digit', month: 'long' })}${time ? ' · ' + time : ''} · <span class="mono">${KV.T(date)}</span>` : 'no date';
  KV.actions.taskOpen = el => KV.openDetail('task', el.dataset.id);
  KV.actions.dlOpen = el => KV.openDetail('deadline', el.dataset.id);
  KV.details.task = id => {
    const t0 = KV.S.col.tasks[id]; if (!t0) return null; const t = Object.assign({ id }, t0); const c = courseOf(t.course); const dl = t.deadline && KV.S.col.deadlines[t.deadline] ? Object.assign({ id: t.deadline }, KV.S.col.deadlines[t.deadline]) : null;
    return `${KV.detailHead('Task', t.zone)}<div class="dbody">
      <div class="dtitle ${t.done ? 'done' : ''}" style="${t.done ? 'color:var(--mute);text-decoration:line-through' : ''}">${E(t.title)}</div>
      <div class="dkv"><b>due</b><span>${dueLine(t.due, t.time)}</span>${c ? `<b>course</b><span><a href="#" data-act="go" data-v="course" data-p="${E(c.id)}" style="color:${c.color}">${E(c.name)}</a></span>` : t.course ? `<b>course</b><span>${E(t.course)}</span>` : ''}${t.waiting ? `<b>waiting on</b><span>${E(t.waiting)}</span>` : ''}${t.rolled ? `<b>rolled</b><span>${t.rolled}×</span>` : ''}<b>created</b><span>${t.created || '?'}</span></div>
      ${t.description ? `<div class="dtext">${rich(t.description)}</div>` : '<div class="meta">No description yet. Add one below — or ask Sazed to fill it in.</div>'}
      ${dl ? `<div class="label" style="margin-top:4px">Linked deadline</div><div class="dlrow" data-act="dlOpen" data-id="${dl.id}" style="display:flex;align-items:center;gap:12px;padding:6px 8px;border:1px solid var(--line)"><span class="num" style="font-size:28px;width:64px">${KV.Tbig(dl.date)}</span><span style="flex:1;min-width:0"><b>${E(dl.title)}</b><div class="meta">${dl.source ? E(KV.srcText(dl.source)) : E(dl.date)}</div></span><span class="meta">open ▸</span></div>` : ''}
      <form class="form" data-form="taskDesc"><input type="hidden" name="id" value="${t.id}"><label class="full"><span>Description / notes</span><textarea class="in" name="description" placeholder="what exactly needs doing, links, constraints…">${E(t.description || '')}</textarea></label>
        <label><span>Due</span><input class="in" type="date" name="due" value="${t.due || ''}"></label><label><span>Time</span><input class="in" type="time" name="time" value="${t.time || ''}"></label>
        <label><span>Estimate (min)</span><input class="in" type="number" min="0" step="5" name="est" value="${t.est || ''}" placeholder="45"></label><label><span>Repeat</span><input class="in" name="repeat" value="${E(KV.repeatLabel(t.repeat))}" placeholder="every mon · monthly on 5th"></label>
        <label class="full"><span>If-then plan</span><input class="in" name="ifthen" value="${E(t.ifthen || '')}" placeholder="When my 13:15 shift block ends, I'll open the draft"></label><label><span>Cue time (optional)</span><input class="in" type="time" name="cueTime" value="${t.cueTime || ''}"></label>
        <div class="full" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn">Save</button><button type="button" class="btn ghost" data-act="taskToggle" data-id="${t.id}">${t.done ? 'Mark open' : 'Mark done'}</button><button type="button" class="btn x" data-act="taskDel" data-id="${t.id}">delete</button></div></form>
      <form class="form" data-form="taskSplit"><input type="hidden" name="id" value="${t.id}"><label class="full"><span>Break it down · one step per line (replaces this task)</span><textarea class="in" name="steps" rows="3" placeholder="find 3 sources&#10;outline section 2&#10;draft intro">${''}</textarea></label><button class="btn ghost sm">Split into steps</button></form>
      <div class="meta">Esc or click outside to close.</div></div>`;
  };
  KV.details.deadline = id => {
    const d0 = KV.S.col.deadlines[id]; if (!d0) return null; const d = Object.assign({ id }, d0); const c = courseOf(d.course); const tasks = KV.list('tasks').filter(t => t.deadline === id);
    const days = KV.daysUntil(d.date);
    return `${KV.detailHead(d.kind || 'Deadline', d.zone)}<div class="dbody">
      <div style="display:flex;align-items:flex-start;gap:14px"><span class="num" style="font-size:46px;line-height:1;color:${days <= 7 && days >= 0 ? 'var(--accent)' : 'inherit'}">${KV.Tbig(d.date)}</span><div class="dtitle" style="flex:1">${E(d.title)}</div></div>
      <div class="dkv"><b>due</b><span>${dueLine(d.date, d.time)}</span>${c ? `<b>course</b><span><a href="#" data-act="go" data-v="course" data-p="${E(c.id)}" style="color:${c.color}">${E(c.name)}</a></span>` : d.course ? `<b>course</b><span>${E(d.course)}</span>` : ''}${d.weight ? `<b>weight</b><span>${E(d.weight)}% of grade</span>` : ''}${d.source ? `<b>source</b><span>${E(KV.srcText(d.source))}</span>` : ''}</div>
      ${d.description ? `<div class="label">The task, as posted</div><div class="dtext">${rich(d.description)}</div>` : '<div class="meta">No assignment text stored yet. Paste it below, or send to Synod and Sazed will pull it from eMokymai.</div>'}
      ${(d.files || []).length ? `<div class="label">Attached files</div>${d.files.map(f => `<a class="btn ghost sm" href="${E(KV.safeUrl(f.url))}" target="_blank" rel="noopener">⇩ ${E(f.name)}</a>`).join(' ')}` : ''}
      <div style="display:flex;gap:8px;flex-wrap:wrap">${d.url ? `<a class="btn" href="${E(KV.safeUrl(d.url))}" target="_blank" rel="noopener">Open on eMokymai ↗</a>` : ''}<button class="btn ghost" data-act="dlSpawn" data-id="${d.id}">+ task for this</button><button class="btn ghost" data-act="cowork" data-q="Pull the exact assignment text for '${E(d.title)}' from eMokymai into deadline ${d.id} (description, url, files)">Ask Sazed to refresh</button></div>
      ${tasks.length ? `<div class="label">Tasks</div>${tasks.map(taskRow).join('')}` : ''}
      <form class="form" data-form="dlDesc"><input type="hidden" name="id" value="${d.id}"><label class="full"><span>Assignment text (editable)</span><textarea class="in" name="description" placeholder="paste the brief here">${E(d.description || '')}</textarea></label><label class="full"><span>Link</span><input class="in" name="url" value="${E(d.url || '')}" placeholder="https://emokymai.vu.lt/mod/assign/view.php?id=…"></label>
        <div class="full" style="display:flex;gap:8px"><button class="btn">Save</button><button type="button" class="btn x" data-act="dlDel" data-id="${d.id}">delete deadline</button></div></form>
      <div class="meta">Esc or click outside to close.</div></div>`;
  };
  KV.forms.taskDesc = d => { const t = KV.S.col.tasks[d.id]; if (!t) return; const rp = (d.repeat || '').trim(); let repeat = t.repeat || null; if (!rp) repeat = null; else if (rp !== KV.repeatLabel(t.repeat)) { const r = KV.parseRepeat(/^(every|each|daily|weekly|monthly)/i.test(rp) ? rp : 'every ' + rp).rule; if (r) repeat = r; else KV.toast('Repeat not understood: try "every mon" or "monthly on 5th"'); }
    KV.save('tasks', d.id, Object.assign({}, t, { description: d.description.trim(), due: d.due || (repeat ? KV.firstDue(repeat) : null), time: d.time || null, est: d.est ? Number(d.est) : null, repeat, spawned: !!t.spawned, ifthen: (d.ifthen || '').trim() || null, cueTime: d.cueTime || null })); KV.toast('Saved'); };
  KV.forms.taskSplit = d => { const t = KV.S.col.tasks[d.id]; if (!t) return; const steps = (d.steps || '').split('\n').map(x => x.trim()).filter(Boolean); if (!steps.length) return; steps.forEach((st, i) => KV.save('tasks', null, { title: st, zone: t.zone, course: t.course || null, deadline: t.deadline || null, due: t.due && t.due >= KV.today() ? t.due : KV.today(), done: false, created: KV.today(), from: t.title })); KV.del('tasks', d.id); KV.closeDetail(); };
  KV.forms.dlDesc = d => { const x = KV.S.col.deadlines[d.id]; if (!x) return; KV.save('deadlines', d.id, Object.assign({}, x, { description: d.description.trim(), url: d.url.trim() })); };
  KV.actions.dlSpawn = el => { const d = KV.S.col.deadlines[el.dataset.id]; if (!d) return; KV.save('tasks', null, { title: d.title, due: d.date, time: d.time || null, zone: d.zone, course: d.course || null, deadline: d.id, description: d.description ? d.description.slice(0, 400) : '', done: false, created: KV.today() }); };
  KV.actions.go = el => { KV.closeDetail(); if (el.dataset.v === 'course') { KV.lsSet('courseLast', el.dataset.p); KV.go('course', { course: el.dataset.p }); } else KV.go(el.dataset.v); };

  /* ---------- Week ---------- */
  KV.weekOffset = 0; KV.weekMode = 'week';
  KV.views.week = function () {
    const base = KV.addDays(KV.weekStart(new Date()), KV.weekOffset * 7);
    const days = []; for (let i = 0; i < 7; i++) days.push(KV.addDays(base, i));
    const H0 = 7, H1 = KV.isTall ? 23 : 22, PX = KV.isTall ? 58 : 44; const wkh = (H1 - H0) * PX;
    const today = KV.today(); const now = new Date(); const nowM = now.getHours() * 60 + now.getMinutes();
    let grid = '';
    const narrow = window.matchMedia('(max-width:760px)').matches;   // phone: the seven-column grid needs 640px, so the week is listed day by day instead
    if (KV.weekMode === 'week' && narrow) {
      grid = `<div class="wkagenda">${days.map(d => { const y = KV.ymd(d); const evs = KV.eventsOn(y).slice().sort(KV.by(e => KV.mins(e.start))); const off = KV.holiday(y, 'uni') || KV.holiday(y, 'work'); const dls = KV.list('deadlines').filter(x => x.date === y);
        return `<section class="wkday ${y === today ? 'today' : ''} ${y < today ? 'past' : ''}"><h3><b>${KV.fmtDate(d, { weekday: 'long' })}</b> <span>${KV.fmtDate(d, { day: 'numeric', month: 'short' })}</span>${y === today ? '<i>today</i>' : ''}${off ? `<em>${E(off.kind)} ${E(off.name)}</em>` : ''}</h3>${dls.map(x => `<div class="wkdl">◆ ${E(x.title)}</div>`).join('')}${evs.map(e => `<div class="wkev ${e.zone} ${e.conflict ? 'conflict' : ''}"><span class="mono">${e.start}-${e.end}</span><span class="wt"><b>${E(e.title)}</b>${e.room ? `<span class="meta">${E(e.room)}</span>` : ''}${e.conflict ? '<span class="meta" style="color:var(--warn)">overlaps another entry</span>' : ''}</span>${e.kind === 'slot' ? `<button class="btn x" data-act="slotEdit" data-id="${e.id}">edit</button>` : `<button class="btn x" data-act="eventDelNow" data-id="${e.id}" aria-label="delete ${E(e.title)}">×</button>`}</div>`).join('') || (dls.length ? '' : '<div class="meta wkfree">nothing scheduled</div>')}</section>`; }).join('')}</div>`;
    } else if (KV.weekMode === 'week') {
      grid = `<div class="wkwrap"><div class="wk" style="--wkh:${wkh}px"><div class="hd"></div>${days.map(d => { const y = KV.ymd(d); const off = KV.holiday(y, 'uni') || KV.holiday(y, 'work'); return `<div class="hd ${y === today ? 'today' : ''} ${off ? 'off' : ''}" title="${off ? E(off.name) : ''}">${KV.fmtDate(d, { weekday: 'short' }).toUpperCase()} ${pad(d.getDate())}${off ? `<br><span style="font-size:12px">${E(off.kind)} ${E(off.name)}</span>` : ''}</div>`; }).join('')}
        <div class="hrs">${Array.from({ length: H1 - H0 }, (_, i) => `<span style="top:${i * PX}px">${pad(H0 + i)}</span>`).join('')}</div>
        ${days.map(d => { const y = KV.ymd(d); const evs = KV.eventsOn(y); const off = KV.holiday(y, 'uni') && KV.holiday(y, 'work'); return `<div class="col ${off ? 'off' : ''}" data-date="${y}" data-h0="${H0}" data-px="${PX}">${evs.map(e => { const top = (KV.mins(e.start) - H0 * 60) / 60 * PX, h = Math.max(18, (KV.mins(e.end) - KV.mins(e.start)) / 60 * PX - 2); const bm = KV.bufferMin ? KV.bufferMin() : 0; const bpx = bm / 60 * PX; return `${bm ? `<div class="buf" style="top:${top - bpx}px;height:${bpx}px"></div><div class="buf" style="top:${top + h + 2}px;height:${bpx}px"></div>` : ''}<button class="ev ${e.zone} ${e.conflict ? 'conflict' : ''}" style="top:${top}px;height:${h}px" data-act="${e.kind === 'slot' ? 'slotEdit' : 'eventDel'}" data-id="${e.id}" title="${E(e.title)} ${e.start}-${e.end}"><b>${E(e.title)}</b>${h > 30 ? `<span class="mono">${e.start}${e.room ? ' · ' + E(e.room) : ''}</span>` : ''}</button>`; }).join('')}${y === today && nowM > H0 * 60 && nowM < H1 * 60 ? `<div class="now" style="top:${(nowM - H0 * 60) / 60 * PX}px"></div>` : ''}</div>`; }).join('')}
      </div></div>`;
    } else {
      const m0 = new Date(now.getFullYear(), now.getMonth() + KV.weekOffset, 1); const start = KV.weekStart(m0); const cells = [];
      for (let i = 0; i < 42; i++) { const d = KV.addDays(start, i); const y = KV.ymd(d); const inM = d.getMonth() === m0.getMonth(); const off = KV.holiday(y, 'uni') || KV.holiday(y, 'work'); const evs = KV.eventsOn(y); const dls = KV.list('deadlines').filter(x => x.date === y); cells.push(`<div class="d ${y === today ? 'today' : ''} ${off ? 'off' : ''}" style="${inM ? '' : 'opacity:.4'}"><div class="n">${pad(d.getDate())}${off ? ` <span style="color:var(--mute)">${E(off.kind)}</span>` : ''}</div>${dls.map(x => `<div class="it" style="color:var(--accent)">◆ ${E(x.title)}</div>`).join('')}${evs.slice(0, 3).map(e => `<div class="it">${e.start} ${E(e.title)}</div>`).join('')}${evs.length > 3 ? `<div class="meta">+${evs.length - 3}</div>` : ''}</div>`); }
      grid = `<div class="label" style="margin-bottom:6px">${m0.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }).toUpperCase()}</div><div class="mo">${['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map(x => `<div class="d" style="min-height:0;font-family:var(--mono);font-size:12px;color:var(--mute)">${x}</div>`).join('')}${cells.join('')}</div>`;
    }
    const slots = KV.list('timetable').sort(KV.by(s => s.wd * 10000 + KV.mins(s.start)));
    const editing = KV.param && KV.param.slot ? KV.get('timetable', KV.param.slot) : null;
    const wkEnd = KV.ymd(days[6]); const trayAll = KV.list('tasks').filter(t => !t.done && !t.time && (!t.due || t.due <= wkEnd)).sort(KV.by(t => (t.top === today ? '0' : '1') + (t.due || '9999'))); const tray = trayAll.slice(0, 20);
    const trayHtml = KV.weekMode === 'week' && !narrow ? `<div class="tray"><span class="label">Drag onto the grid to block time</span>${tray.map(t => `<span class="tchip" draggable="true" data-task="${t.id}" title="${E(t.title)}">${t.top === today ? '★ ' : ''}${E(t.title)}${t.est ? ' <span class="meta">' + KV.fmtEst(Number(t.est)) + '</span>' : ''}</span>`).join('')}${trayAll.length > 20 ? `<a class="meta" href="#tasks">+${trayAll.length - 20} more in Tasks</a>` : ''}${tray.length ? '' : '<span class="meta">No unscheduled tasks this week.</span>'}</div>` : '';
    return `<div class="hdr"><div><div class="label">SCHEDULE${KV.semWeek() ? ' · SEMESTER WEEK ' + pad(KV.semWeekOf(base) || 0) : ''}</div><div class="num big">${KV.weekMode === 'week' ? `${KV.fmtDate(days[0], { day: '2-digit', month: 'short' }).toUpperCase()}<b>→</b>${KV.fmtDate(days[6], { day: '2-digit', month: 'short' }).toUpperCase()}` : 'MONTH'}</div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><button class="btn ghost sm" data-act="wkPrev">←</button><button class="btn ghost sm" data-act="wkToday">today</button><button class="btn ghost sm" data-act="wkNext">→</button><button class="btn sm ${KV.weekMode === 'week' ? '' : 'ghost'}" data-act="wkMode" data-m="week">week</button><button class="btn sm ${KV.weekMode === 'month' ? '' : 'ghost'}" data-act="wkMode" data-m="month">month</button></div>
      <div class="meta">${narrow && KV.weekMode === 'week' ? 'days off are named (LT mutes uni, IL mutes work) · overlaps are marked' : 'hatched = day off (LT mutes uni, IL mutes work) · amber outline = conflict'}</div></div>
    <div class="stack">${trayHtml}${grid}
    <div class="grid2">
      <section class="card"><div class="strip"><span>${editing ? 'Edit slot' : 'Add timetable slot'}</span><b>repeats weekly</b></div><div class="body">
        <form class="form" data-form="slot"><input type="hidden" name="id" value="${editing ? editing.id : ''}">
          <label class="full"><span>Title</span><input class="in" name="title" required value="${E(editing ? editing.title : '')}" placeholder="Public Policy seminar"></label>
          <label><span>Zone</span>${zoneSel('zone', editing ? editing.zone : 'uni')}</label>
          <label><span>Weekday</span><select class="in" name="wd">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => `<option value="${i + 1}" ${editing && Number(editing.wd) === i + 1 ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
          <label><span>Start</span><input class="in" type="time" name="start" required value="${editing ? editing.start : '10:00'}"></label>
          <label><span>End</span><input class="in" type="time" name="end" required value="${editing ? editing.end : '11:30'}"></label>
          <label><span>Room / place</span><input class="in" name="room" value="${E(editing ? editing.room || '' : '')}"></label>
          <label><span>From</span><input class="in" type="date" name="from" value="${editing ? editing.from || '' : (KV.doc('settings/app').semStart || '')}"></label>
          <label><span>To</span><input class="in" type="date" name="to" value="${editing ? editing.to || '' : (KV.doc('settings/app').semEnd || '')}"></label>
          <label><span>Only weeks (optional)</span><input class="in" name="weeks" value="${E(editing ? editing.weeks || '' : '')}" placeholder="1 3 5 7"></label>
          <div class="full" style="display:flex;gap:8px"><button class="btn">${editing ? 'Save' : 'Add slot'}</button>${editing ? `<button type="button" class="btn ghost" data-act="slotDel" data-id="${editing.id}">Delete</button><button type="button" class="btn x" data-act="slotCancel">cancel</button>` : ''}</div>
        </form></div></section>
      <section class="card"><div class="strip"><span>One-off event</span><b>date-specific</b></div><div class="body">
        <form class="form" data-form="event"><label class="full"><span>Title</span><input class="in" name="title" required placeholder="Midterm · Meta call · dentist"></label><label><span>Zone</span>${zoneSel('zone', 'uni')}</label><label><span>Date</span><input class="in" type="date" name="date" required value="${today}"></label><label><span>Start</span><input class="in" type="time" name="start" required value="10:00"></label><label><span>End</span><input class="in" type="time" name="end" required value="11:00"></label><label><span>Place</span><input class="in" name="room"></label><button class="btn">Add event</button></form>
        <div class="label" style="margin-top:8px">Money this week</div>
        <div class="meta">${(() => { const subs = KV.list('subs').filter(x => x.next && !x.cancelled).sort(KV.by(x => x.next)); const n = subs.find(x => x.next >= today); const open = KV.list('trades').filter(t => !t.exit).length; return `${n ? `next charge · ${E(n.name)} ${KV.T(n.next)}` : 'no charges due'} · ${KV.monthlyBurn ? KV.monthlyBurn().toFixed(0) : 0} €/mo subs + ${KV.monthlyFixed ? KV.monthlyFixed().toFixed(0) : 0} fixed · ${open} open position${open === 1 ? '' : 's'}`; })()}</div>
        <div class="label" style="margin-top:8px">Timetable · ${slots.length} slots</div>
        <div class="twrap"><table class="tbl"><tbody>${slots.map(s => `<tr><td class="mono">${(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][s.wd - 1] || '?')} ${s.start}-${s.end}</td><td>${E(s.title)}${s.room ? ` <span class="meta">${E(s.room)}</span>` : ''}</td><td><span class="tag ${s.zone}">${s.zone}</span></td><td><button class="btn x" data-act="slotEdit" data-id="${s.id}">edit</button></td></tr>`).join('') || '<tr><td class="meta">No slots yet: add your semester timetable on the left, once.</td></tr>'}</tbody></table></div>
      </div></section>
    </div></div>`;
  };
  window.matchMedia('(max-width:760px)').addEventListener('change', () => { if (KV.view === 'week') KV.render(true); });   // grid and day list swap when the window crosses phone width
  KV.actions.wkPrev = () => { KV.weekOffset--; KV.render(true); };
  KV.actions.wkNext = () => { KV.weekOffset++; KV.render(true); };
  KV.actions.wkToday = () => { KV.weekOffset = 0; KV.render(true); };
  KV.actions.wkMode = el => { KV.weekMode = el.dataset.m; KV.weekOffset = 0; KV.lsSet('weekMode', KV.weekMode); KV.render(true); };
  KV.forms.slot = d => { const id = d.id || null; delete d.id; d.wd = Number(d.wd); KV.save('timetable', id, d); KV.param = null; KV.toast(id ? 'Slot saved' : 'Slot added'); };
  KV.actions.slotEdit = el => { KV.param = { slot: el.dataset.id }; KV.render(true); setTimeout(() => { const f = document.querySelector('form[data-form="slot"]'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 30); };
  KV.actions.slotDel = el => { KV.del('timetable', el.dataset.id); KV.param = null; };
  KV.actions.slotCancel = () => { KV.param = null; KV.render(true); };
  KV.forms.event = d => KV.save('events', null, d);
  KV.actions.eventDelNow = el => { const id = el.dataset.id, old = KV.S.col.events[id]; if (!old) return; KV.del('events', id); if (KV.undoToast) KV.undoToast('Event deleted', () => KV.save('events', id, old)); else KV.toast('Event deleted'); };   // day list on phones: one tap and an undo, because a second tap is lost when a sync redraws the list
  KV.actions.eventDel = el => { const e = KV.S.col.events[el.dataset.id]; if (e && el.dataset.confirm === '1') { KV.del('events', el.dataset.id); return; } el.dataset.confirm = '1'; el.querySelector('b').textContent = 'click again to delete'; };

  /* ---------- Tasks ---------- */
  KV.taskFilter = { zone: 'all', range: 'week', showDone: false };
  KV.views.tasks = function () {
    const f = KV.taskFilter, today = KV.today(); const ws = KV.weekStart(new Date());
    let tasks = KV.list('tasks');
    if (f.zone !== 'all') tasks = tasks.filter(t => t.zone === f.zone);
    if (!f.showDone) tasks = tasks.filter(t => !t.done);
    const end = f.range === 'day' ? today : f.range === 'week' ? KV.ymd(KV.addDays(ws, 6)) : f.range === 'month' ? KV.ymd(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)) : '9999';
    tasks = tasks.filter(t => !t.due || t.due <= end || f.range === 'all');
    tasks.sort(KV.by(t => (t.due || '9999') + (t.time || '99')));
    const groups = {}; tasks.forEach(t => { const k = !t.due ? 'someday' : t.due < today ? 'overdue' : t.due === today ? 'today' : t.due; (groups[k] = groups[k] || []).push(t); });
    const keys = Object.keys(groups).sort((a, b) => ({ overdue: '0', today: '1', someday: 'zz' }[a] || a) > ({ overdue: '0', today: '1', someday: 'zz' }[b] || b) ? 1 : -1);
    const btn = (k, v, label) => `<button class="btn sm ${f[k] === v ? '' : 'ghost'}" data-act="taskFilter" data-k="${k}" data-v="${v}">${label}</button>`;
    const allOpen = KV.list('tasks').filter(t => !t.done).length; const shownOpen = tasks.filter(t => !t.done).length; const slipping = KV.list('tasks').filter(t => !t.done && (t.rolled || 0) >= 3);
    const rangeLabel = { day: 'today', week: 'this week', month: 'this month', all: 'open' }[f.range] || f.range;
    return `<div class="hdr"><div><div class="label">Tasks · ${allOpen} open in total</div><div class="num big">${shownOpen}<b> ${rangeLabel.toUpperCase()}</b></div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${['all', 'uni', 'life', 'money', 'work'].map(z => btn('zone', z, z)).join('')}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${['day', 'week', 'month', 'all'].map(r => btn('range', r, r)).join('')}<button class="btn sm ${f.showDone ? '' : 'ghost'}" data-act="taskFilter" data-k="showDone" data-v="${f.showDone ? '' : '1'}">done</button></div></div>
    <div class="stack">
      <form data-form="capture"><input class="in" id="capture" name="q" aria-label="Quick capture" placeholder="quick capture: 'policy brief draft fri 18:00 ~2h uni' · 'buy olive oil sat life' · 'pay rent monthly on 1st money'" autocomplete="off"></form>
      <div class="meta">Capture understands days (fri, 12.11), times (18:00), estimates (~45m, ~1.5h), repeats (every mon, every other week, monthly on 5th) and zones (uni, life, money, work). ☆ puts a task in today's top 3.</div>
      <div class="grid2">
        <section class="card"><div class="strip"><span>List</span><b>${f.range} · ${f.zone}</b></div><div class="body" style="gap:0">
          ${keys.map(k => `<div class="label" style="padding:10px 0 2px;${k === 'overdue' ? 'color:var(--bad)' : ''}">${k === 'today' || k === 'overdue' || k === 'someday' ? k : KV.fmtDate(k, { weekday: 'long', day: '2-digit', month: 'short' })}</div>${groups[k].map(taskRow).join('')}`).join('') || '<div class="empty">Nothing here. Type above and press Enter.</div>'}
        </div></section>
        <div class="stack">
        ${slipping.length ? `<section class="card"><div class="strip"><span class="slip">Slipping</span><b>rolled 3+ times · decide</b></div><div class="body" style="gap:0">${slipping.map(slipRow).join('')}</div></section>` : ''}
        <section class="card"><div class="strip"><span>Templates</span><b>spawn dated subtasks</b></div><div class="body">
          <form class="form" data-form="template"><label class="full"><span>Thing</span><input class="in" name="title" required placeholder="Policy brief"></label><label><span>Template</span><select class="in" name="kind"><option value="essay">essay / brief</option><option value="seminar">seminar prep</option><option value="exam">exam revision</option><option value="report">monthly report</option></select></label><label><span>Due</span><input class="in" type="date" name="due" required></label><label><span>Zone</span>${zoneSel('zone', 'uni')}</label><button class="btn">Create</button></form>
          <div class="meta">essay: research → outline → draft → edit → cite → submit, working back from the due date. seminar: readings → notes → 3 points + 1 question. exam: 7 revision blocks. report: pull numbers → draft → review → send.</div>
        </div></section>
        <section class="card"><div class="strip"><span>Waiting on</span><b>blocked</b></div><div class="body" style="gap:0">
          <form class="form" data-form="waiting"><label class="full"><span>Waiting for…</span><input class="in" name="title" required placeholder="group member's section · lecturer reply"></label><label><span>Nudge on</span><input class="in" type="date" name="due"></label><label><span>Zone</span>${zoneSel('zone', 'uni')}</label><button class="btn">Add</button></form>
          ${KV.list('tasks').filter(t => t.waiting && !t.done).map(taskRow).join('') || '<div class="meta" style="padding-top:8px">Nothing blocked.</div>'}
        </div></section>
        </div>
      </div>
    </div>`;
  };
  KV.actions.taskFilter = el => { const k = el.dataset.k, v = el.dataset.v; KV.taskFilter[k] = k === 'showDone' ? !!v : v; KV.lsSet('taskFilter', KV.taskFilter); KV.render(true); };
  KV.forms.template = d => {
    const due = KV.parseYmd(d.due); const mk = (title, daysBefore) => KV.save('tasks', null, { title, zone: d.zone, due: KV.ymd(KV.addDays(due, -daysBefore)), done: false, created: KV.today(), tpl: d.title });
    const T = d.title;
    if (d.kind === 'essay') [[`${T}: research + sources`, 10], [`${T}: outline`, 7], [`${T}: first draft`, 4], [`${T}: edit + tighten`, 2], [`${T}: citations (APA) + AI declaration`, 1], [`${T}: submit`, 0]].forEach(([t, n]) => mk(t, n));
    if (d.kind === 'seminar') [[`${T}: readings done`, 2], [`${T}: notes (thesis, 3 points)`, 1], [`${T}: one question to ask`, 1]].forEach(([t, n]) => mk(t, n));
    if (d.kind === 'exam') for (let i = 7; i >= 1; i--) mk(`${T}: revision block ${8 - i}/7`, i);
    if (d.kind === 'report') [[`${T}: pull numbers`, 4], [`${T}: draft`, 2], [`${T}: review`, 1], [`${T}: send`, 0]].forEach(([t, n]) => mk(t, n));
    KV.toast('Subtasks created');
  };
  KV.forms.waiting = d => KV.save('tasks', null, { title: 'Waiting: ' + d.title, zone: d.zone, due: d.due || null, waiting: true, done: false, created: KV.today() });

  /* ---------- Readings ---------- */
  KV.readFilter = { course: 'all', status: 'open' };
  KV.views.readings = function () {
    const courses = KV.list('courses'); const f = KV.readFilter; const today = KV.today();
    let rs = KV.list('readings'); if (f.course !== 'all') rs = rs.filter(r => r.course === f.course); if (f.status === 'open') rs = rs.filter(r => r.status !== 'done');
    rs.sort(KV.by(r => (r.due || '9999') + (r.course || '') + (r.unit || '')));
    const full = KV.list('readings'); const readHidden = full.filter(r => r.status === 'done' && (f.course === 'all' || r.course === f.course)).length;
    const cnt = (c, u) => { const l = full.filter(r => (r.course || 'Other') === c && (u == null || (r.unit || 'General') === u)); return `${l.filter(r => r.status === 'done').length}/${l.length} read`; }; // counts cover every reading, also the ones the filter hides
    const thisWeek = KV.list('readings').filter(r => r.status !== 'done' && r.due && r.due >= today && KV.daysUntil(r.due) <= 7);
    const byCourse = Object.create(null); rs.forEach(r => { (byCourse[r.course || 'Other'] = byCourse[r.course || 'Other'] || Object.create(null)); const u = r.unit || 'General'; (byCourse[r.course || 'Other'][u] = byCourse[r.course || 'Other'][u] || []).push(r); });
    const st = KV.doc('settings/app');
    return `<div class="hdr"><div><div class="label">READINGS · ${KV.list('readings').filter(r => r.status === 'done').length} / ${KV.list('readings').length} READ</div><div class="num big">READ<b>INGS</b></div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm ${f.course === 'all' ? '' : 'ghost'}" data-act="readFilter" data-k="course" data-v="all">all</button>${courses.map(c => `<button class="btn sm ${f.course === c.name ? '' : 'ghost'}" data-act="readFilter" data-k="course" data-v="${E(c.name)}">${E(c.short || c.name)}</button>`).join('')}<button class="btn sm ${f.status === 'open' ? '' : 'ghost'}" data-act="readFilter" data-k="status" data-v="${f.status === 'open' ? 'all' : 'open'}" title="${f.status === 'open' ? 'readings you marked as read are hidden: click to show them' : 'click to hide the readings you have read'}">${f.status === 'open' ? 'unread only' : 'showing all'}</button></div>
      <button class="btn sm" data-act="quizOpen">Quiz me (${E(KV.names.assistant)})</button>
      <div class="meta">"read →" opens the easy-read text right here in Venture; select text there to clip quotes or notes.</div></div>
    <div class="stack">
      ${KV.reviewCard ? KV.reviewCard() : ''}
      <section class="card"><div class="strip"><span>Read this week</span><b>${thisWeek.length} due</b></div><div class="body" style="gap:0">${thisWeek.sort(KV.by(r => r.due)).map(readRow).join('') || '<div class="meta">Nothing due in the next 7 days.</div>'}</div></section>
      <div class="grid2">
        <section class="card"><div class="strip"><span>By course › seminar</span><b>${f.status === 'open' ? `${rs.length} unread · ${readHidden} read, hidden` : `${rs.length} in total`}</b></div><div class="body" style="gap:0">
          ${Object.entries(byCourse).map(([c, units]) => { return KV.fold('rc:' + c, `<span style="color:${KV.readable(courseColor(c))}">${E(c)}</span><span class="mono" style="margin-left:auto;color:var(--mute)">${cnt(c)}</span>`, Object.entries(units).map(([u, list]) => KV.fold('ru:' + c + '|' + u, `<span class="meta">${E(KV.cleanUnit(u))}</span>${list.every(r => r.due && r.due < KV.today()) ? ' <span class="meta">· past</span>' : ''}<span class="mono" style="margin-left:auto;color:var(--mute);font-size:12px">${cnt(c, u)}</span>`, (list.some(r => r.status !== 'done') ? `<div style="display:flex;justify-content:flex-end;padding:2px 0 4px"><button class="btn x" data-act="readAllDone" data-course="${E(c)}" data-unit="${E(u)}">✓ mark all ${list.filter(r => r.status !== 'done').length} as read</button></div>` : '') + list.map(readRow).join(''), list.every(r => r.due && r.due < KV.today()))).join('')); }).join('') || '<div class="empty">No readings yet. Add them on the right, or ask Sazed in chat to import your reader\'s list.</div>'}
        </div></section>
        <div class="stack">
        <section class="card"><div class="strip"><span>Add reading</span></div><div class="body"><form class="form" data-form="reading">
          <label class="full"><span>Title</span><input class="in" name="title" required placeholder="Kingdon (2011) ch. 8"></label>
          <label><span>Course</span><select class="in" name="course">${courses.map(c => `<option>${E(c.name)}</option>`).join('')}<option>Other</option></select></label>
          <label><span>Seminar / unit</span><input class="in" name="unit" placeholder="Seminar 7"></label>
          <label><span>Due (seminar date)</span><input class="in" type="date" name="due"></label>
          <label><span>Pages</span><input class="in" type="number" name="pages" placeholder="24"></label>
          <label class="full"><span>Link (reader anchor or URL)</span><input class="in" name="url" placeholder="optional"></label>
          <button class="btn">Add</button></form>
          <details><summary class="meta" style="cursor:pointer">Bulk paste (one per line: Course | Unit | Title | due yyyy-mm-dd)</summary><form class="form" data-form="readingBulk"><textarea class="in full" name="text" rows="5" placeholder="Public Policy | Seminar 7 | Kingdon ch. 8 | 2026-11-05"></textarea><button class="btn">Import lines</button></form></details>
        </div></section>
        <section class="card"><div class="strip"><span>Seminar prep sheet</span><b>auto</b></div><div class="body"><div class="meta">Mark a reading as read and add a note (thesis, 3 points, 1 question). Notes roll up here per upcoming seminar.</div>
          ${upcomingSeminars().map(([key, list]) => `<div class="label" style="padding-top:6px">${E(key)}</div>${list.map(r => `<div style="font-size:13px"><b>${E(r.title)}</b> <span class="tag ${r.status === 'done' ? 'ink' : ''}">${r.status === 'done' ? 'read' : 'unread'}</span><div class="meta">${E(r.note || 'no note yet')}</div></div>`).join('')}`).join('') || '<div class="meta">No upcoming seminars with readings.</div>'}
        </div></section>
        </div>
      </div>
    </div>`;
  };
  function readRow(r) { const nextStatus = { todo: 'skimmed', skimmed: 'done', done: 'todo' }[r.status || 'todo']; return `<div class="row ${r.status === 'done' ? 'done' : ''}"><button class="btn sm ${r.status === 'done' ? '' : 'ghost'}" style="white-space:nowrap" data-act="readMark" data-id="${r.id}" title="${r.status === 'done' ? 'marked as read: click to undo' : 'mark as read'}">${r.status === 'done' ? '✓ read' : '○ mark read'}</button><span class="t">${E(r.title)}${r.pages ? ` <span class="meta">${r.pages} p · ~${Math.round(r.pages * 3)} min</span>` : ''}${r.url ? ` <a href="#" data-act="readOpen" style="white-space:nowrap" data-id="${r.id}" class="meta">read →</a>` : ''}</span>${r.due ? `<span class="meta" style="color:${KV.daysUntil(r.due) < 0 ? 'var(--bad)' : 'inherit'}">${KV.T(r.due)}</span>` : ''}<button class="btn x" data-act="readNote" data-id="${r.id}">note</button>${KV.backlinks && KV.backlinks(r.title).length ? `<button class="btn x" data-act="notesAbout" data-q="${E(r.title)}" title="notes that link here">notes ${KV.backlinks(r.title).length}</button>` : ''}<button class="btn x" data-act="readQs" data-id="${r.id}" title="self-test questions">qs${(r.qs || []).length ? ' ' + r.qs.length : ''}</button><button class="btn x" data-act="readDel" data-id="${r.id}">×</button></div>${KV.param && KV.param.note === r.id ? `<form class="form" data-form="readNote" style="padding:6px 0"><input type="hidden" name="id" value="${r.id}"><textarea class="in full" name="note" rows="3" placeholder="thesis · 3 points · 1 question">${E(r.note || '')}</textarea><button class="btn sm">Save note</button></form>` : ''}`; }
  function upcomingSeminars() { const today = KV.today(); const m = {}; KV.list('readings').filter(r => r.due && r.due >= today && KV.daysUntil(r.due) <= 14).forEach(r => { const k = `${r.due} · ${r.course} · ${r.unit || ''}`; (m[k] = m[k] || []).push(r); }); return Object.entries(m).sort(); }
  KV.actions.readFilter = el => { KV.readFilter[el.dataset.k] = el.dataset.v; KV.lsSet('readFilter', KV.readFilter); KV.render(true); };
  KV.actions.readCycle = el => { const r = KV.S.col.readings[el.dataset.id]; const next = { todo: 'skimmed', skimmed: 'done', done: 'todo' }[r.status || 'todo']; KV.save('readings', el.dataset.id, Object.assign({}, r, { status: next, doneAt: next === 'done' ? KV.today() : null })); };
  KV.actions.readDel = el => KV.del('readings', el.dataset.id);
  KV.actions.readNote = el => { KV.param = KV.param && KV.param.note === el.dataset.id ? null : { note: el.dataset.id }; KV.render(true); };
  KV.forms.readNote = d => { const r = KV.S.col.readings[d.id]; KV.save('readings', d.id, Object.assign({}, r, { note: d.note })); KV.param = null; };
  KV.forms.reading = d => KV.save('readings', null, Object.assign(d, { status: 'todo', pages: d.pages ? Number(d.pages) : null }));
  KV.forms.readingBulk = d => { let n = 0; d.text.split('\n').forEach(line => { const p = line.split('|').map(s => s.trim()); if (p.length >= 3 && p[2]) { KV.save('readings', null, { course: p[0], unit: p[1], title: p[2], due: p[3] || null, status: 'todo' }); n++; } }); KV.toast(`${n} readings added`); };

  /* ---------- Reader (embedded easy-read) ---------- */
  KV.readerCache = {};
  KV.actions.readOpen = el => { KV.lsSet('readerLast', el.dataset.id); KV.go('reader', { read: el.dataset.id }); };
  KV.readerPrefs = () => Object.assign({ theme: 'ft', font: 'atkinson', size: 18, lh: 1.65, measure: 62, focus: 0, ruler: 0, sect: 1, chk: 1, vol: 0.1 }, KV.lsGet('readerPrefs', {}));
  function readerTop(r, id) {
    const sib = KV.list('readings').filter(x => x.course === r.course && x.url).sort(KV.by(x => (x.unit || '') + x.url)); const idx = sib.findIndex(x => x.id === id);
    const pf = KV.readerPrefs();
    const tb = (act, d, label, on) => `<button class="btn sm ${on ? '' : 'ghost'}" data-act="${act}" ${d ? Object.entries(d).map(([k, v]) => `data-${k}="${v}"`).join(' ') : ''}>${label}</button>`;
    return `<div class="hdr" style="margin-bottom:8px"><div><div class="label">${E(r.course)} · ${E(r.unit || '')}</div><div style="font-size:22px;font-weight:600;line-height:1.15;max-width:60ch">${E(r.title)}</div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><a class="btn ghost sm" href="#readings">← readings</a>${idx > 0 ? `<button class="btn ghost sm" data-act="readOpen" data-id="${sib[idx - 1].id}">prev</button>` : ''}${idx < sib.length - 1 ? `<button class="btn ghost sm" data-act="readOpen" data-id="${sib[idx + 1].id}">next</button>` : ''}<button class="btn sm ${r.status === 'done' ? '' : 'ghost'}" data-act="readMark" data-id="${id}" title="${r.status === 'done' ? 'marked as read: click to undo' : 'mark this reading as read'}">${r.status === 'done' ? '✓ read' : '○ mark as read'}</button><button class="btn ghost sm" data-act="readQs" data-id="${id}">questions${(r.qs || []).length ? ' ' + r.qs.length : ''}</button><a class="btn ghost sm" href="${E(KV.safeUrl(r.url))}" target="_blank" rel="noopener">full reader ↗</a><button class="btn ghost sm rtoggle" data-act="readerTools" aria-expanded="${KV.readerToolsOpen ? 'true' : 'false'}" aria-controls="rtools">Aa settings</button></div></div>
      <div class="rtools${KV.readerToolsOpen ? ' open' : ''}" id="rtools" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
        <span class="label">bg</span>${['ft', 'sepia', 'paper', 'dark'].map(t => tb('rp', { k: 'theme', v: t }, t === 'ft' ? 'cream' : t, pf.theme === t)).join('')}
        <span class="label" style="margin-left:8px">font</span>${[['atkinson', 'Atkinson'], ['lexend', 'Lexend'], ['serif', 'Literata'], ['system', 'System']].map(([v, l]) => tb('rp', { k: 'font', v }, l, pf.font === v)).join('')}
        <span class="label" style="margin-left:8px">size</span>${tb('rp', { k: 'size', d: -1 }, '−')}${tb('rp', { k: 'size', d: 1 }, '+')}
        <span class="label" style="margin-left:8px">spacing</span>${tb('rp', { k: 'lh', d: -0.1 }, '−')}${tb('rp', { k: 'lh', d: 0.1 }, '+')}
        <span class="label" style="margin-left:8px">width</span>${tb('rp', { k: 'measure', d: -6 }, '−')}${tb('rp', { k: 'measure', d: 6 }, '+')}
        ${tb('rp', { k: 'focus', t: 1 }, 'focus (f)', pf.focus)}${tb('rp', { k: 'ruler', t: 1 }, 'ruler (r)', pf.ruler)}
        ${KV.readerExtraTop ? KV.readerExtraTop(r, id) : ''}
      </div>`;
  }
  KV.views.reader = function () {
    const id = (KV.param && KV.param.read) || KV.lsGet('readerLast', null); const r = id && KV.S.col.readings[id];
    if (!r) return `<div class="hdr"><div><div class="label">READER</div><div class="num big">NO <b>READING</b></div></div></div><div class="empty">Pick a reading under Readings and press "read →".</div>`;
    setTimeout(() => loadReading(Object.assign({ id }, r)), 0);
    return `<div id="readerTop">${readerTop(r, id)}</div><div id="readerNav" class="rnav"></div><div id="readerHost" class="reader-host" data-rid="${id}"><div class="meta" style="padding:20px">Loading the text…</div></div><div id="readerFoot" class="rfoot"></div><div id="readerRuler" class="rruler" hidden></div>`;
  };
  // Called by KV.render for non-forced re-renders while reading: refresh header/toolbar only, keep the text and scroll position.
  KV.readerPatch = function () {
    const id = (KV.param && KV.param.read) || KV.lsGet('readerLast', null); const host = document.getElementById('readerHost'); const top = document.getElementById('readerTop');
    if (!id || !host || !top || host.dataset.rid !== id || !host.shadowRoot) return false;
    const r = KV.S.col.readings[id]; if (!r) return false;
    top.innerHTML = readerTop(r, id); applyReaderPrefs(); if (KV.readerNavPatch) KV.readerNavPatch(); return true;
  };
  /* phones: the reader settings row is folded behind the "Aa settings" button so the text starts near the top (CSS in js/polish.js); the open state lasts until reload */
  KV.actions.readerTools = el => { KV.readerToolsOpen = !KV.readerToolsOpen; const t = document.getElementById('rtools'); if (t) t.classList.toggle('open', KV.readerToolsOpen); el.setAttribute('aria-expanded', KV.readerToolsOpen ? 'true' : 'false'); };
  KV.actions.rp = el => { const p = KV.readerPrefs(); const k = el.dataset.k; if (el.dataset.v) p[k] = el.dataset.v; else if (el.dataset.t) p[k] = p[k] ? 0 : 1; else p[k] = Math.round((Number(p[k]) + Number(el.dataset.d)) * 100) / 100; p.size = Math.max(13, Math.min(30, p.size)); p.lh = Math.max(1.2, Math.min(2.4, p.lh)); p.measure = Math.max(40, Math.min(110, p.measure)); p.vol = Math.max(0.02, Math.min(0.6, Number(p.vol) || 0.1)); KV.lsSet('readerPrefs', p); applyReaderPrefs(); KV.readerPatch(); };
  KV.applyReaderPrefs = () => applyReaderPrefs();
  function applyReaderPrefs() { const host = document.getElementById('readerHost'); if (!host) return; const p = KV.readerPrefs(); host.dataset.theme = p.theme; host.dataset.font = p.font; host.dataset.focus = p.focus; host.dataset.ruler = p.ruler; host.style.setProperty('--size', p.size + 'px'); host.style.setProperty('--lh', p.lh); host.style.setProperty('--measure', p.measure + 'ch'); const rl = document.getElementById('readerRuler'); if (rl) { rl.hidden = !p.ruler; rl.dataset.theme = p.theme; } }
  function readerFocusTick() { const host = document.getElementById('readerHost'); if (!host || !host.shadowRoot || !KV.readerPrefs().focus) return; const mid = window.innerHeight * 0.42; let best = null, bd = 1e9; host.shadowRoot.querySelectorAll('p,blockquote,.box,figure').forEach(el => { const b = el.getBoundingClientRect(); const d = b.top > mid ? b.top - mid : (b.bottom < mid ? mid - b.bottom : 0); if (d < bd) { bd = d; best = el; } }); host.shadowRoot.querySelectorAll('.cur').forEach(x => x.classList.remove('cur')); if (best) best.classList.add('cur'); }
  if (!window.__kvReaderWired) { window.__kvReaderWired = true; let yT = null; addEventListener('scroll', () => { readerFocusTick(); if (KV.view === 'reader') { clearTimeout(yT); yT = setTimeout(() => { const id = (KV.param && KV.param.read) || KV.lsGet('readerLast', null); if (id) KV.lsSet('readerY:' + id, window.scrollY); }, 600); } }, { passive: true }); addEventListener('mousemove', e => { const rl = document.getElementById('readerRuler'); if (rl && !rl.hidden) rl.style.top = (e.clientY - rl.offsetHeight / 2) + 'px'; }, { passive: true }); addEventListener('keydown', e => { if (KV.view !== 'reader' || /^(input|textarea|select)$/i.test(e.target.tagName)) return; const p = KV.readerPrefs(); let ch = false; if (e.key === 'f') { p.focus = p.focus ? 0 : 1; ch = true; } if (e.key === 'r') { p.ruler = p.ruler ? 0 : 1; ch = true; } if (e.key === '+' || e.key === '=') { p.size = Math.min(30, p.size + 1); ch = true; } if (e.key === '-') { p.size = Math.max(13, p.size - 1); ch = true; } if (ch) { KV.lsSet('readerPrefs', p); applyReaderPrefs(); KV.readerPatch(); } }); }
  async function loadReading(r) {
    const host = document.getElementById('readerHost'); if (!host) return;
    const [file, rid] = String(r.url || '').split('#');
    if (!/^reader\/[\w.-]+\.html$/.test(file)) { host.innerHTML = `<div class="empty">This reading isn't in the built-in reader. <a href="${E(KV.safeUrl(r.url))}" target="_blank" rel="noopener">Open it ↗</a></div>`; return; } // only Venture's own reader files are pulled into the page
    try {
      if (!KV.readerCache[file]) { const res = await fetch(file); if (!res.ok) throw new Error('HTTP ' + res.status); KV.readerCache[file] = await res.text(); }
      const doc = new DOMParser().parseFromString(KV.readerCache[file], 'text/html');
      const art = doc.getElementById(rid); if (!art) throw new Error('reading not found in file');
      let css = [...doc.querySelectorAll('style')].map(x => x.textContent).join('\n');
      if (!document.getElementById('readerFonts')) { const st = document.createElement('style'); st.id = 'readerFonts'; st.textContent = (css.match(/@font-face\{[^}]*\}/g) || []).join('\n'); document.head.appendChild(st); }
      css = css.replace(/@font-face\{[^}]*\}/g, '').replace(/:root\[([^\]]+)\]/g, ':host([$1])').replace(/:root\b/g, ':host').replace(/\bhtml\b/g, ':host').replace(/\bbody\b/g, '.kvbody');
      let root = host.shadowRoot || host.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${css}\n:host{display:block;background:var(--bg);color:var(--ink)} .kvbody{font-family:var(--font);font-size:var(--size);line-height:var(--lh);color:var(--ink);background:var(--bg);overflow-wrap:anywhere} .wrap{max-width:var(--measure);margin:0 auto;padding:28px 20px 80px} .reading{display:block!important} img{max-width:100%;height:auto} .bar,.side,.prog,.ruler{display:none!important}</style><div class="kvbody"><div class="wrap">${art.outerHTML}</div></div>`;
      const a = root.querySelector('article'); if (a) a.hidden = false;
      // tidy conversion leftovers: empty or symbol-only headings/paragraphs, and stacked rules
      root.querySelectorAll('h1,h2,h3,h4,h5,h6,p').forEach(el => { if (el.querySelector('img,svg,table,figure')) return; const t = el.textContent.replace(/\s+/g, ''); if (t === '' || /^[=\-_*#~·•.|]+$/.test(t)) el.remove(); });
      root.querySelectorAll('hr').forEach(h => { const p = h.previousElementSibling; if (!p || p.tagName === 'HR') h.remove(); });
      if (KV.clipMount) KV.clipMount(root, r.id);
      applyReaderPrefs(); readerFocusTick(); if (KV.readerMounted) KV.readerMounted(root, r); const y = KV.lsGet('readerY:' + r.id, 0); if (y && !(KV.rs && KV.rs.sectOn)) setTimeout(() => window.scrollTo(0, y), 60);
    } catch (e) { host.innerHTML = `<div class="empty">Could not load this reading here (${E(e.message)}). <a href="${E(KV.safeUrl(r.url))}" target="_blank" rel="noopener">Open the full reader ↗</a></div>`; }
  }

  const wordIn = (hay, needle) => needle.length > 200 ? false : new RegExp('(^|[^a-z0-9])' + needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])', 'i').test(hay); // 'pp' must not match 'apples'
  /* ---------- Courses ---------- */
  KV.views.courses = function () {
    const courses = KV.list('courses'); const editing = KV.param && KV.param.course ? KV.get('courses', KV.param.course) : null;
    return `<div class="hdr"><div><div class="label">COURSES · ${courses.length}</div><div class="num big">COUR<b>SES</b></div></div></div>
    <div class="stack"><div class="grid3">
      ${courses.map(c => { const rs = KV.list('readings').filter(r => r.course === c.name); const dn = rs.filter(r => r.status === 'done').length; const slots = KV.list('timetable').filter(s => { const t = String(s.title || '').toLowerCase(), k1 = String(c.short || c.name || '').toLowerCase(), k2 = String(c.name || '').toLowerCase(); return (k1 && wordIn(t, k1)) || (k2 && wordIn(t, k2)); }); const dls = KV.list('deadlines').filter(d => d.course === c.name && d.date >= KV.today()).sort(KV.by(d => d.date)); const grades = Array.isArray(c.grades) ? c.grades : []; const earned = KV.sum(grades.filter(g => g.grade != null && g.grade !== ''), g => Number(g.weight) * Number(g.grade) / 100); const weighted = KV.sum(grades.filter(g => g.grade != null && g.grade !== ''), g => Number(g.weight)); return `<section class="card" style="border-top:4px solid ${c.color || 'var(--accent)'}"><div class="strip"><span>${E(c.short || c.name)}</span><b>${rs.length ? Math.round(dn / rs.length * 100) + '% read' : 'no readings'}</b></div><div class="body">
        <div class="lnk" data-act="courseOpen" data-id="${c.id}" style="font-size:18px;font-weight:600;line-height:1.15;cursor:pointer">${E(c.name)}</div>
        <div class="meta">${E(c.lecturer || '')}${c.room ? ' · ' + E(c.room) : ''}<br>${slots.map(s => `${(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][s.wd - 1] || '?')} ${s.start}`).join(' · ') || 'no timetable slot yet'}</div>
        ${grades.length ? `<div class="label">Grading</div>${grades.map(g => `<div style="display:flex;justify-content:space-between;font-size:13px"><span>${E(g.name)} <span class="meta">${g.weight}%</span></span><span class="mono">${g.grade != null && g.grade !== '' ? g.grade : '—'}</span></div>`).join('')}<div class="meta">running: ${weighted ? (earned / weighted * 100).toFixed(1) : '—'} on ${weighted}% graded</div>${KV.needCalc ? KV.needCalc(c, earned, weighted) : ''}` : ''}
        ${dls.length ? `<div class="label">Next</div>${dls.slice(0, 3).map(d => `<div style="display:flex;justify-content:space-between;font-size:13px"><span>${E(d.title)}</span><span class="mono nw">${KV.T(d.date)}</span></div>`).join('')}` : ''}
        <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm" data-act="courseOpen" data-id="${c.id}">open course →</button>${c.url ? `<a class="btn ghost sm" href="${E(KV.safeUrl(c.url))}" target="_blank" rel="noopener">eMokymai ↗</a>` : ''}<button class="btn ghost sm" data-act="courseEdit" data-id="${c.id}">edit</button></div>
      </div></section>`; }).join('') || '<div class="empty">No courses yet.</div>'}
    </div>
    <section class="card"><div class="strip"><span>${editing ? 'Edit course' : 'Add course'}</span></div><div class="body"><form class="form" data-form="course"><input type="hidden" name="id" value="${editing ? editing.id : ''}">
      <label class="full"><span>Name</span><input class="in" name="name" required value="${E(editing ? editing.name : '')}"></label>
      <label><span>Short</span><input class="in" name="short" value="${E(editing ? editing.short || '' : '')}" placeholder="PP"></label>
      <label><span>Colour</span><input class="in" type="color" name="color" value="${editing && editing.color ? editing.color : '#BB3A5A'}"></label>
      <label><span>Lecturer</span><input class="in" name="lecturer" value="${E(editing ? editing.lecturer || '' : '')}"></label>
      <label><span>Room</span><input class="in" name="room" value="${E(editing ? editing.room || '' : '')}"></label>
      <label class="full"><span>eMokymai / course URL</span><input class="in" name="url" value="${E(editing ? editing.url || '' : '')}"></label>
      <label class="full"><span>Syllabus (book asset id or URL)</span><input class="in" name="syllabus" value="${E(editing ? editing.syllabus || '' : '')}" placeholder="paste a URL, or upload the PDF under Books and paste its id"></label>
      <label class="full"><span>Notes</span><textarea class="in" name="notes" rows="2">${E(editing ? editing.notes || '' : '')}</textarea></label>
      <label class="full"><span>Grading (name:weight:grade per line, grade optional)</span><textarea class="in" name="grades" rows="3" placeholder="Seminar participation:20:\nMidterm:30:8.5\nEssay:50:">${editing ? (editing.grades || []).map(g => E(`${g.name}:${g.weight}:${g.grade == null ? '' : g.grade}`)).join('\n') : ''}</textarea></label>
      <div class="full" style="display:flex;gap:8px"><button class="btn">${editing ? 'Save' : 'Add course'}</button>${editing ? `<button type="button" class="btn ghost" data-act="courseDel" data-id="${editing.id}">Delete</button><button type="button" class="btn x" data-act="courseCancel">cancel</button>` : ''}</div>
    </form></div></section></div>`;
  };
  KV.forms.course = d => { const id = d.id || null; delete d.id; d.grades = d.grades.split('\n').map(l => l.split(':')).filter(p => p[0] && p[0].trim()).map(p => ({ name: p[0].trim(), weight: Number(p[1]) || 0, grade: p[2] && p[2].trim() !== '' ? Number(p[2]) : null }));
    // keep fields this form doesn't show (grade aim, …); a rename carries every linked record along
    const prev = id ? KV.S.col.courses[id] : null; if (prev) d = Object.assign({}, prev, d);
    if (prev && prev.name && d.name && prev.name !== d.name) { let n = 0; ['readings', 'deadlines', 'tasks', 'books', 'slides', 'seminars', 'citations', 'quotes', 'notes', 'ideas'].forEach(col => KV.list(col).filter(r => r.course === prev.name).forEach(r => { const x = Object.assign({}, KV.S.col[col][r.id], { course: d.name }); KV.save(col, r.id, x); n++; })); const log = KV.doc('focus/log'); if ((log.sessions || []).some(x => x.course === prev.name)) KV.setDoc('focus/log', Object.assign({}, log, { sessions: log.sessions.map(x => x.course === prev.name ? Object.assign({}, x, { course: d.name }) : x) })); if (n) KV.toast(`Renamed · ${n} linked item${n === 1 ? '' : 's'} moved along`); }
    KV.save('courses', id, d); KV.param = null; };
  KV.actions.courseEdit = el => { KV.param = { course: el.dataset.id }; KV.render(true); };
  KV.actions.courseDel = el => { KV.del('courses', el.dataset.id); KV.param = null; };
  KV.actions.courseCancel = () => { KV.param = null; KV.render(true); };

  /* ---------- Course detail ---------- */
  KV.actions.courseOpen = el => { KV.lsSet('courseLast', el.dataset.id); KV.go('course', { course: el.dataset.id }); };
  KV.views.course = function () {
    const id = (KV.param && KV.param.course) || KV.lsGet('courseLast', null); const c = id && KV.get('courses', id);
    if (!c) return `<div class="empty">Pick a course under Courses.</div>`;
    const today = KV.today(); const rs = KV.list('readings').filter(r => r.course === c.name).sort(KV.by(r => (r.unit || '') + (r.url || '')));
    const units = {}; rs.forEach(r => (units[r.unit || 'General'] = units[r.unit || 'General'] || []).push(r));
    const key = String(c.short || c.name || '').toLowerCase(), cname = String(c.name || '').toLowerCase(); const tasks = KV.list('tasks').filter(t => { const tt = String(t.title || '').toLowerCase(); return !t.done && ((c.name && t.course === c.name) || (!t.course && ((key && wordIn(tt, key)) || (cname && wordIn(tt, cname))))); }).sort(KV.by(t => t.due || '9'));
    const dls = KV.list('deadlines').filter(d => d.course === c.name).sort(KV.by(d => d.date)); const slots = KV.list('timetable').filter(s => { const st = String(s.title || '').toLowerCase(), w = cname.split(' ')[0]; return (key && wordIn(st, key)) || (cname && wordIn(st, cname)) || (w && w.length > 4 && !/^(intro|introduction|politics|policy|public|the|seminar|workshop|research|studies)$/.test(w) && wordIn(st, w)); });
    const books = KV.list('books').filter(b => b.course === c.name); const dn = rs.filter(r => r.status === 'done').length;
    const syl = c.syllabus ? (c.syllabus.startsWith('http') ? c.syllabus : '/_blob/' + c.syllabus) : null;
    return `<div class="hdr" style="border-color:${c.color || 'var(--line)'}"><div><div class="label">COURSE · ${E(c.short || '')}</div><div class="num big" style="font-size:clamp(32px,5vw,60px)">${E(c.name).toUpperCase()}</div></div>
      <div class="meta">${E(c.lecturer || '')}${c.room ? ' · ' + E(c.room) : ''}<br>${slots.map(s => `${(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][s.wd - 1] || '?')} ${s.start}-${s.end}`).join(' · ') || 'no timetable slot matched'}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap"><a class="btn ghost sm" href="#courses">← courses</a>${syl ? `<a class="btn sm" href="${E(KV.safeUrl(syl))}" target="_blank" rel="noopener">syllabus ↗</a>` : ''}${c.url ? `<a class="btn ghost sm" href="${E(KV.safeUrl(c.url))}" target="_blank" rel="noopener">eMokymai ↗</a>` : ''}<button class="btn ghost sm" data-act="courseEdit" data-id="${c.id}">edit</button></div></div>
    <div class="stack"><div class="grid2">
      ${(() => { const decks = KV.list('slides').filter(x => x.course === c.name).sort(KV.by(x => Number(x.order) || 0)); return decks.length ? `<section class="card"><div class="strip"><span>Lecture slides</span><b>${decks.length}</b></div><div class="body" style="gap:0">${decks.map(x => `<div class="row"><span class="t lnk" data-act="deckGo" data-id="${x.id}">${E(x.title)}<span class="meta"> · ${E(x.unit || '')}${x.pages ? ' · ' + x.pages + ' p' : ''}</span></span><a class="btn x" href="/_blob/${E(x.asset)}" target="_blank" rel="noopener">↗</a></div>`).join('')}</div></section>` : ''; })()}
      <section class="card"><div class="strip"><span>Readings</span><b>${dn} / ${rs.length}</b></div><div class="body" style="gap:0">${Object.entries(units).map(([u, list]) => KV.fold('cu:' + c.name + '|' + u, `<span class="meta">${E(KV.cleanUnit(u))}</span>${list.every(r => r.due && r.due < today) ? ' <span class="meta">· past</span>' : ''}<span class="mono" style="margin-left:auto;color:var(--mute);font-size:12px">${list.filter(r => r.status === 'done').length}/${list.length} read</span>`, (list.some(r => r.status !== 'done') ? `<div style="display:flex;justify-content:flex-end;padding:2px 0 4px"><button class="btn x" data-act="readAllDone" data-course="${E(c.name)}" data-unit="${E(u)}">✓ mark all ${list.filter(r => r.status !== 'done').length} as read</button></div>` : '') + list.map(readRow).join(''), list.every(r => r.due && r.due < today))).join('') || '<div class="meta">No readings for this course yet.</div>'}</div></section>
      <div class="stack">
        <section class="card"><div class="strip"><span>Tasks</span><b>${tasks.length} open</b></div><div class="body" style="gap:0"><form data-form="captureCourse" style="margin-bottom:6px"><input type="hidden" name="course" value="${E(c.name)}"><input class="in" name="q" aria-label="Add a task for this course" placeholder="task for this course: 'outline fri 18:00'" autocomplete="off"></form>${tasks.map(taskRow).join('') || '<div class="meta" style="padding-top:8px">Nothing open.</div>'}</div></section>
        <section class="card"><div class="strip"><span>Deadlines + grading</span></div><div class="body" style="gap:6px">${dls.map(d => `<div class="dlrow" data-act="dlOpen" data-id="${d.id}" style="display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:3px 4px;${d.date < today ? 'color:var(--mute)' : ''}"><span>${E(d.title)}${d.weight ? ` <span class="meta">${d.weight}%</span>` : ''}${d.description ? ' <span class="meta">▸</span>' : ''}</span><span class="mono nw">${d.date < today ? 'past' : KV.T(d.date)}</span></div>`).join('') || '<div class="meta">No deadlines linked to this course (set the course when adding one).</div>'}${(c.grades || []).length ? `<div class="label" style="margin-top:6px">Grading</div>${c.grades.map(g => `<div style="display:flex;justify-content:space-between;font-size:13px"><span>${E(g.name)} <span class="meta">${g.weight}%</span></span><span class="mono">${g.grade != null && g.grade !== '' ? g.grade : '—'}</span></div>`).join('')}` : ''}</div></section>
        <section class="card"><div class="strip"><span>Books + files</span><b>${books.length}</b></div><div class="body" style="gap:0">${books.map(bookRow).join('') || '<div class="meta">None linked. Upload under Books and pick this course.</div>'}${c.notes ? `<div class="meta" style="padding-top:8px;white-space:pre-wrap">${E(c.notes)}</div>` : ''}</div></section>
      </div>
    </div></div>`;
  };
  KV.forms.captureCourse = d => { if (!d.q.trim()) return; const p = KV.parseCapture(d.q); KV.save('tasks', null, Object.assign(p, { zone: 'uni', course: d.course, done: false, created: KV.today() })); };

  /* ---------- Books (PDFs stored as assets, opened as-is) ---------- */
  KV.bookFilter = 'all';
  function bookRow(b) { return `<div class="row"><span class="t"><a href="${E('/_blob/' + b.asset)}" target="_blank" rel="noopener" style="color:inherit;font-weight:600">${E(b.title)}</a><div class="meta">${E(b.course || 'general')}${b.author ? ' · ' + E(b.author) : ''}${b.size ? ' · ' + (b.size / 1048576).toFixed(1) + ' MB' : ''}</div></span><a class="btn sm" href="${E('/_blob/' + b.asset)}" target="_blank" rel="noopener">open ↗</a><button class="btn x" data-act="bookDel" data-id="${b.id}">×</button></div>`; }
  KV.views.books = function () {
    const books = KV.list('books').sort(KV.by(b => (b.course || 'zzz') + b.title)); const courses = KV.list('courses');
    const shown = KV.bookFilter === 'all' ? books : books.filter(b => (b.course || 'general') === KV.bookFilter);
    const by = {}; shown.forEach(b => (by[b.course || 'general'] = by[b.course || 'general'] || []).push(b));
    return `<div class="hdr"><div><div class="label">BOOKS · ${books.length} FILES</div><div class="num big">LIB<b>RARY</b></div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm ${KV.bookFilter === 'all' ? '' : 'ghost'}" data-act="bookFilter" data-v="all">all</button>${courses.map(c => `<button class="btn sm ${KV.bookFilter === c.name ? '' : 'ghost'}" data-act="bookFilter" data-v="${E(c.name)}">${E(c.short || c.name)}</button>`).join('')}<button class="btn sm ${KV.bookFilter === 'general' ? '' : 'ghost'}" data-act="bookFilter" data-v="general">general</button></div>
      <div class="meta">PDFs are stored with Venture and open as-is in a new tab (fetched when you click, not kept in memory).</div></div>
    <div class="stack"><div class="grid2">
      <section class="card"><div class="strip"><span>Shelf</span><b>${shown.length}</b></div><div class="body" style="gap:0">${Object.entries(by).map(([c, list]) => `<div class="label" style="padding:10px 0 2px">${E(c)}</div>${list.map(bookRow).join('')}`).join('') || '<div class="empty">Empty shelf. Add PDFs on the right, or tell Sazed which folder on your Mac to load from.</div>'}</div></section>
      <section class="card"><div class="strip"><span>Add a book</span><b>PDF · up to 20 MB</b></div><div class="body"><form class="form" data-form="book">
        <label class="full"><span>PDF file</span><input class="in" type="file" accept="application/pdf" name="file" required></label>
        <label class="full"><span>Title</span><input class="in" name="title" placeholder="defaults to the file name"></label>
        <label><span>Author</span><input class="in" name="author"></label>
        <label><span>Course</span><select class="in" name="course"><option value="">general</option>${courses.map(c => `<option>${E(c.name)}</option>`).join('')}</select></label>
        <button class="btn">Upload</button></form><div class="meta">Bigger than 20 MB? Ask Sazed to split it or compress it first.</div></div></section>
    </div></div>`;
  };
  KV.actions.bookFilter = el => { KV.bookFilter = el.dataset.v; KV.lsSet('bookFilter', KV.bookFilter); KV.render(true); };
  KV.actions.bookDel = el => { const b = KV.S.col.books[el.dataset.id]; if (el.dataset.confirm !== '1') { el.dataset.confirm = '1'; el.textContent = 'sure? (file too)'; return; } KV.del('books', el.dataset.id, { noUndo: true }); if (b && b.asset) { (async () => { const a = window.claude && window.claude.use ? await window.claude.use('assets').catch(() => null) : null; if (a) a.delete(b.asset).catch(() => {}); })(); } };
  KV.forms.book = async (d, f) => {
    const file = f.querySelector('input[name=file]').files[0]; if (!file) return; if (file.size > 20 * 1048576) { KV.toast('Over 20 MB'); return; }
    const assets = window.claude && window.claude.use ? await window.claude.use('assets').catch(() => null) : null;
    if (!assets) { KV.toast('Uploads only work inside claude.ai'); return; }
    KV.toast('Uploading ' + file.name + '…');
    try { const r = await assets.upload(file, { type: 'application/pdf' }); await KV.save('books', null, { title: d.title || file.name.replace(/\.pdf$/i, ''), author: d.author, course: d.course || '', asset: r.id, size: file.size, added: KV.today() }); KV.toast('Added to the shelf'); } catch (e) { KV.toast('Upload failed: ' + (e.code || e.message)); }
  };

  /* ---------- Slides (lecture decks, viewed in place) ---------- */
  KV.slideFilter = KV.lsGet('slideFilter', 'all') || 'all';
  KV.views.slides = function () {
    const all = KV.list('slides').sort(KV.by(x => (x.course || '') + String(x.order || 0).padStart(3, '0') + (x.title || ''))); const courses = KV.list('courses');
    const shown = KV.slideFilter === 'all' ? all : all.filter(x => x.course === KV.slideFilter);
    const by = {}; shown.forEach(x => (by[x.course || 'other'] = by[x.course || 'other'] || []).push(x));
    const cur = KV.param && KV.param.deck ? KV.get('slides', KV.param.deck) : (KV.lsGet('deckLast', null) ? KV.get('slides', KV.lsGet('deckLast', null)) : null);
    const idx = cur ? shown.findIndex(x => x.id === cur.id) : -1;
    const color = c => (courses.find(k => k.name === c) || {}).color || 'var(--accent)';
    return `<div class="hdr"><div><div class="label">SLIDES · ${all.length} DECKS · ${KV.sum(all, x => Number(x.pages) || 0)} PAGES</div><div class="num big">LEC<b>TURES</b></div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm ${KV.slideFilter === 'all' ? '' : 'ghost'}" data-act="slideFilter" data-v="all">all</button>${courses.map(c => `<button class="btn sm ${KV.slideFilter === c.name ? '' : 'ghost'}" data-act="slideFilter" data-v="${E(c.name)}">${E(c.short || c.name)}</button>`).join('')}</div>
      <div class="meta">Decks are stored with Venture as PDFs and shown here as they are. On the phone, use "open ↗" for the full viewer.</div></div>
    <div class="stack">
      ${cur ? `<section class="card" style="border-top:4px solid ${color(cur.course)}"><div class="strip"><span>${E(cur.course)} · ${E(cur.unit || '')}</span><b>${cur.pages ? cur.pages + ' pages · ' : ''}<a href="/_blob/${E(cur.asset)}" target="_blank" rel="noopener" style="color:inherit">open ↗</a></b></div>
        <div class="body" style="gap:8px">
          <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div style="font-size:18px;font-weight:600;line-height:1.2">${E(cur.title)}</div><div style="display:flex;gap:6px">${idx > 0 ? `<button class="btn ghost sm" data-act="deckOpen" data-id="${shown[idx - 1].id}">← prev deck</button>` : ''}${idx >= 0 && idx < shown.length - 1 ? `<button class="btn ghost sm" data-act="deckOpen" data-id="${shown[idx + 1].id}">next deck →</button>` : ''}<button class="btn x" data-act="deckClose">close</button></div></div>
          <div class="deckwrap"><iframe class="deck" src="/_blob/${E(cur.asset)}#view=FitH&toolbar=1" title="${E(cur.title)}" loading="lazy"></iframe></div>
        </div></section>` : ''}
      <div class="grid2">
        <section class="card"><div class="strip"><span>Decks</span><b>${shown.length}</b></div><div class="body" style="gap:0">
          ${Object.entries(by).map(([c, list]) => `<div class="label" style="padding:10px 0 2px;color:${KV.readable(color(c))}">${E(c)}</div>${list.map(x => `<div class="row ${cur && cur.id === x.id ? 'on' : ''}"><span class="t lnk" data-act="deckOpen" data-id="${x.id}"><b>${E(x.title)}</b><div class="meta">${E(x.unit || '')}${x.pages ? ' · ' + x.pages + ' p' : ''}</div></span><a class="btn x" href="/_blob/${E(x.asset)}" target="_blank" rel="noopener">↗</a><button class="btn x" data-act="deckDel" data-id="${x.id}">×</button></div>`).join('')}`).join('') || '<div class="empty">No decks yet. Upload one on the right, or drop new slides into your Uni Reading folder and ask Sazed to pull them in.</div>'}
        </div></section>
        <section class="card"><div class="strip"><span>Add a deck</span><b>PDF · up to 20 MB</b></div><div class="body"><form class="form" data-form="slideDeck">
          <label class="full"><span>PDF file</span><input class="in" type="file" accept="application/pdf" name="file" required></label>
          <label class="full"><span>Title</span><input class="in" name="title" placeholder="defaults to the file name"></label>
          <label><span>Course</span><select class="in" name="course">${courses.map(c => `<option>${E(c.name)}</option>`).join('')}</select></label>
          <label><span>Unit / week</span><input class="in" name="unit" placeholder="Week 8"></label>
          <button class="btn">Upload</button></form><div class="meta">PowerPoint files: ask Sazed, he converts them to PDF from your Uni Reading folder.</div></div></section>
      </div>
    </div>`;
  };
  KV.actions.deckGo = el => { KV.lsSet('deckLast', el.dataset.id); KV.go('slides', { deck: el.dataset.id }); };
  KV.actions.slideFilter = el => { KV.slideFilter = el.dataset.v; KV.lsSet('slideFilter', KV.slideFilter); KV.render(true); };
  KV.actions.deckOpen = el => { KV.param = { deck: el.dataset.id }; KV.lsSet('deckLast', el.dataset.id); KV.render(true); window.scrollTo(0, 0); };
  KV.actions.deckClose = () => { KV.param = null; KV.lsSet('deckLast', null); KV.render(true); };
  KV.actions.deckDel = el => { if (el.dataset.confirm !== '1') { el.dataset.confirm = '1'; el.textContent = 'sure?'; return; } const x = KV.S.col.slides[el.dataset.id]; KV.del('slides', el.dataset.id, { noUndo: true }); if (KV.param && KV.param.deck === el.dataset.id) KV.param = null; if (x && x.asset) { (async () => { const a = window.claude && window.claude.use ? await window.claude.use('assets').catch(() => null) : null; if (a && a.delete) { try { await a.delete(x.asset); } catch (e) { /* ignore */ } } })(); } };
  KV.forms.slideDeck = async (d, f) => {
    const file = f.querySelector('input[name=file]').files[0]; if (!file) return; if (file.size > 20 * 1048576) { KV.toast('Over 20 MB'); return; }
    const assets = window.claude && window.claude.use ? await window.claude.use('assets').catch(() => null) : null;
    if (!assets) { KV.toast('Uploads only work inside claude.ai'); return; }
    KV.toast('Uploading ' + file.name + '…');
    try { const r = await assets.upload(file, { type: 'application/pdf' }); const id = await KV.save('slides', null, { title: d.title || file.name.replace(/\.pdf$/i, ''), course: d.course || '', unit: d.unit || '', asset: r.id, size: file.size, order: 99, added: KV.today() }); KV.param = { deck: id }; KV.toast('Deck added'); } catch (e) { KV.toast('Upload failed: ' + (e.code || e.message)); }
  };

  /* ---------- Citations (APA 7) ---------- */
  KV.citeFilter = 'all';
  function apa(c) {
    const auth = (c.authors || '').trim(); const yr = c.year ? `(${c.year}).` : '(n.d.).'; const it = t => `<i>${E(t)}</i>`;
    if (c.kind === 'book') return `${E(auth)} ${yr} ${it(c.title)}${c.edition ? ` (${E(c.edition)} ed.)` : ''}. ${E(c.publisher || '')}.${c.doi ? ` https://doi.org/${E(c.doi)}` : c.url ? ` ${E(c.url)}` : ''}`;
    if (c.kind === 'chapter') return `${E(auth)} ${yr} ${E(c.title)}. In ${E(c.editors || '')}${c.editors ? ' (Eds.), ' : ''}${it(c.container)}${c.pages ? ` (pp. ${E(c.pages)})` : ''}. ${E(c.publisher || '')}.${c.doi ? ` https://doi.org/${E(c.doi)}` : ''}`;
    if (c.kind === 'web') return `${E(auth || c.container || '')} ${c.year ? `(${E(c.year)}).` : '(n.d.).'} ${it(c.title)}. ${E(c.container || '')}${c.container ? '. ' : ''}${E(c.url || '')}`;
    return `${E(auth)} ${yr} ${E(c.title)}. ${it(c.container)}${c.volume ? `, ${it(c.volume)}` : ''}${c.issue ? `(${E(c.issue)})` : ''}${c.pages ? `, ${E(c.pages)}` : ''}.${c.doi ? ` https://doi.org/${E(c.doi)}` : c.url ? ` ${E(c.url)}` : ''}`;
  }
  KV.apaHtml = c => apa(c); KV.intext = c => intext(c);
  function intext(c) { const a = (c.authors || '').split(/,\s*(?:&|and)\s*|;\s*|,\s*&\s*/).filter(Boolean); const last = x => x.trim().split(',')[0].trim(); const n = a.length; const names = n === 0 ? (c.container || 'n.a.') : n === 1 ? last(a[0]) : n === 2 ? `${last(a[0])} & ${last(a[1])}` : `${last(a[0])} et al.`; return `(${names}, ${c.year || 'n.d.'})`; }
  KV.views.citations = function () {
    const courses = KV.list('courses'); let cs = KV.list('citations'); if (KV.citeFilter !== 'all') cs = cs.filter(c => (c.course || 'general') === KV.citeFilter);
    cs.sort(KV.by(c => (c.authors || c.title || '').toLowerCase()));
    const editing = KV.param && KV.param.cite ? KV.get('citations', KV.param.cite) : null; const e = editing || {};
    return `<div class="hdr"><div><div class="label">CITATIONS · APA 7 · ${KV.list('citations').length} SOURCES</div><div class="num big">REFER<b>ENCES</b></div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm ${KV.citeFilter === 'all' ? '' : 'ghost'}" data-act="citeFilter" data-v="all">all</button>${courses.map(c => `<button class="btn sm ${KV.citeFilter === c.name ? '' : 'ghost'}" data-act="citeFilter" data-v="${E(c.name)}">${E(c.short || c.name)}</button>`).join('')}${(() => { const names = new Set(courses.map(c => c.name)); const all = KV.list('citations'); const extra = [...new Set(all.map(c => c.course).filter(x => x && x !== 'general' && !names.has(x)))].sort((a, b) => (/^Y\d/.test(a) ? '0' : '1') + a > (/^Y\d/.test(b) ? '0' : '1') + b ? 1 : -1); return extra.length ? `<span class="meta" style="align-self:center;padding:0 2px">·</span>${extra.map(x => `<button class="btn sm ${KV.citeFilter === x ? '' : 'ghost'}" data-act="citeFilter" data-v="${E(x)}">${E(x)} <span style="opacity:.6">${all.filter(c => c.course === x).length}</span></button>`).join('')}` : ''; })()}${KV.list('citations').some(c => !c.course || c.course === 'general') ? `<button class="btn sm ${KV.citeFilter === 'general' ? '' : 'ghost'}" data-act="citeFilter" data-v="general">general</button>` : ''}</div>
      <button class="btn ghost sm" data-act="citeCopyAll">copy reference list</button></div>
    <div class="stack"><div class="grid2">
      <section class="card"><div class="strip"><span>Reference list</span><b>${cs.length}</b></div><div class="body" style="gap:0" id="citelist">${cs.map(c => `<div class="row" style="align-items:flex-start"><span class="t" style="font-size:13px;line-height:1.5"><span class="cite-text">${apa(c)}</span><div class="meta">${E(c.course || 'general')} · in-text ${E(intext(c))}${c.note ? ' · ' + E(c.note) : ''}</div></span><button class="btn x" data-act="citeCopy" data-id="${c.id}">copy</button><button class="btn x" data-act="citeEdit" data-id="${c.id}">edit</button><button class="btn x" data-act="citeDel" data-id="${c.id}">×</button></div>`).join('') || '<div class="empty">No sources yet. Add one on the right; readings you have imported can be added with "cite" from a course page later.</div>'}</div></section>
      <section class="card"><div class="strip"><span>${editing ? 'Edit source' : 'Add source'}</span><b>APA 7</b></div><div class="body"><form class="form" data-form="cite"><input type="hidden" name="id" value="${editing ? editing.id : ''}">
        <label><span>Type</span><select class="in" name="kind">${[['article', 'journal article'], ['book', 'book'], ['chapter', 'book chapter'], ['web', 'web page / report']].map(([v, l]) => `<option value="${v}" ${e.kind === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label><span>Course</span><select class="in" name="course"><option value="">general</option>${courses.map(c => `<option ${e.course === c.name ? 'selected' : ''}>${E(c.name)}</option>`).join('')}</select></label>
        <label class="full"><span>Authors (Last, F. M., & Last, F.)</span><input class="in" name="authors" value="${E(e.authors || '')}" placeholder="Kingdon, J. W."></label>
        <label><span>Year</span><input class="in" name="year" value="${E(e.year || '')}"></label>
        <label class="full"><span>Title</span><input class="in" name="title" required value="${E(e.title || '')}"></label>
        <label class="full"><span>Journal / book / site</span><input class="in" name="container" value="${E(e.container || '')}"></label>
        <label><span>Volume</span><input class="in" name="volume" value="${E(e.volume || '')}"></label><label><span>Issue</span><input class="in" name="issue" value="${E(e.issue || '')}"></label><label><span>Pages</span><input class="in" name="pages" value="${E(e.pages || '')}"></label>
        <label><span>Publisher</span><input class="in" name="publisher" value="${E(e.publisher || '')}"></label><label><span>Edition</span><input class="in" name="edition" value="${E(e.edition || '')}"></label><label><span>Editors</span><input class="in" name="editors" value="${E(e.editors || '')}"></label>
        <label><span>DOI</span><input class="in" name="doi" value="${E(e.doi || '')}" placeholder="10.xxxx/…"></label><label class="full"><span>URL</span><input class="in" name="url" value="${E(e.url || '')}"></label>
        <label class="full"><span>Note (what it's for)</span><input class="in" name="note" value="${E(e.note || '')}"></label>
        <div class="full" style="display:flex;gap:8px"><button class="btn">${editing ? 'Save' : 'Add'}</button>${editing ? `<button type="button" class="btn x" data-act="citeCancel">cancel</button>` : ''}</div></form>
        <details><summary class="meta" style="cursor:pointer">Bulk paste (one per line: kind | authors | year | title | container | volume | issue | pages | doi | course)</summary><form class="form" data-form="citeBulk"><textarea class="in full" name="text" rows="4"></textarea><button class="btn">Import</button></form></details>
      </div></section>
    </div></div>`;
  };
  KV.actions.citeFilter = el => { KV.citeFilter = el.dataset.v; KV.render(true); };
  KV.forms.cite = d => { const id = d.id || null; delete d.id; KV.save('citations', id, d); KV.param = null; };
  KV.actions.citeEdit = el => { KV.param = { cite: el.dataset.id }; KV.render(true); };
  KV.actions.citeCancel = () => { KV.param = null; KV.render(true); };
  KV.actions.citeDel = el => KV.del('citations', el.dataset.id);
  const plainCite = c => apa(c).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  KV.actions.citeCopy = async el => { const c = KV.S.col.citations[el.dataset.id]; try { await navigator.clipboard.writeText(plainCite(c)); KV.toast('Reference copied'); } catch (e) { KV.toast('Select and copy manually'); } };
  KV.actions.citeCopyAll = async () => { let cs = KV.list('citations'); if (KV.citeFilter !== 'all') cs = cs.filter(c => (c.course || 'general') === KV.citeFilter); cs.sort(KV.by(c => (c.authors || c.title || '').toLowerCase())); try { await navigator.clipboard.writeText('References\n\n' + cs.map(plainCite).join('\n\n')); KV.toast(`${cs.length} references copied`); } catch (e) { KV.toast('Clipboard refused here'); } };
  KV.forms.citeBulk = d => { let n = 0; d.text.split('\n').forEach(l => { const p = l.split('|').map(x => x.trim()); if (p.length >= 4 && p[3]) { KV.save('citations', null, { kind: p[0] || 'article', authors: p[1], year: p[2], title: p[3], container: p[4] || '', volume: p[5] || '', issue: p[6] || '', pages: p[7] || '', doi: p[8] || '', course: p[9] || '' }); n++; } }); KV.toast(`${n} sources added`); };

  /* ---------- Focus ---------- */
  KV.focusState = { running: false, endAt: null, len: 25, course: '', mode: 'work', tick: null, startedAt: null };
  function focusRing(size) {
    const fs = KV.focusState; let frac = 0, label = fs.flowMode && !fs.running ? '00:00' : `${pad(fs.len)}:00`;
    if (fs.running && fs.flow) { const el = Date.now() - fs.startedAt; frac = (el % 3600000) / 3600000; label = `${pad(Math.floor(el / 60000))}:${pad(Math.floor(el / 1000) % 60)}`; }
    else if (fs.running) { const left = Math.max(0, fs.endAt - Date.now()); frac = 1 - left / (fs.len * 60000); label = `${pad(Math.floor(left / 60000))}:${pad(Math.floor(left / 1000) % 60)}`; }
    return `<div style="width:${size}px;height:${size}px;border-radius:50%;flex:none;background:conic-gradient(var(--accent) 0 ${(frac * 100).toFixed(1)}%, var(--line2) ${(frac * 100).toFixed(1)}% 100%);display:grid;place-items:center;border:1px solid var(--line)"><div style="width:${size - 22}px;height:${size - 22}px;border-radius:50%;background:var(--bg2);display:grid;place-items:center"><span class="num" id="focusClock" style="font-size:${Math.round(size / 3.6)}px">${label}</span></div></div>`;
  }
  function focusStreak() { const log = KV.doc('focus/log').sessions || []; const days = new Set(log.map(s => s.d)); let n = 0; let d = new Date(); if (!days.has(KV.ymd(d))) d = KV.addDays(d, -1); while (days.has(KV.ymd(d))) { n++; d = KV.addDays(d, -1); } return n; }
  KV.views.focus = function () {
    const fs = KV.focusState; const log = KV.doc('focus/log').sessions || []; const today = KV.today();
    const byCourse = {}; log.forEach(s => { byCourse[s.course || 'unassigned'] = (byCourse[s.course || 'unassigned'] || 0) + s.min; });
    const last7 = []; for (let i = 6; i >= 0; i--) { const d = KV.ymd(KV.addDays(new Date(), -i)); last7.push([d, log.filter(s => s.d === d).reduce((a, s) => a + s.min, 0)]); }
    const mx = Math.max(25, ...last7.map(x => x[1]));
    return `<div class="hdr"><div><div class="label">FOCUS REACTOR · ${fs.mode === 'work' ? 'WORK BLOCK' : 'BREAK'}</div><div class="num big">${fs.running ? 'RUN<b>NING</b>' : 'ID<b>LE</b>'}</div></div><div class="meta">${log.filter(s => s.d === today).reduce((a, s) => a + s.min, 0)} min today · ${(KV.focusWeekMin() / 60).toFixed(1)} of ${Number(KV.doc('settings/app').focusTarget || 10)} h this week · ${log.length} sessions logged</div></div>
    <div class="stack"><div class="grid2">
      <section class="card"><div class="strip"><span>Reactor</span><b>${fs.len} min</b></div><div class="body" style="align-items:center;gap:16px">
        ${focusRing(220)}
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center"><button class="btn sm ${fs.flowMode ? 'ghost' : ''}" data-act="flowMode" data-v="0">blocks</button><button class="btn sm ${fs.flowMode ? '' : 'ghost'}" data-act="flowMode" data-v="1">flowtime</button></div>
        ${fs.flowMode ? '<div class="meta" style="text-align:center;max-width:320px">Counts up. Stop when your focus fades; the break it suggests is about a fifth of the time you worked.</div>' : `<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center">${[15, 25, 45, 60].map(n => `<button class="btn sm ${fs.len === n ? '' : 'ghost'}" data-act="focusLen" data-n="${n}">${n}</button>`).join('')}</div>`}
        <select class="in" aria-label="Course for this focus block" id="focusCourse" data-change="focusCourse" style="max-width:320px"><option value="">unassigned</option>${KV.list('courses').map(c => `<option ${fs.course === c.name ? 'selected' : ''}>${E(c.name)}</option>`).join('')}<option ${fs.course === 'work' ? 'selected' : ''}>work</option><option ${fs.course === 'other' ? 'selected' : ''}>other</option></select>
        <div style="display:flex;gap:8px">${fs.running ? (fs.flow ? `<button class="btn acc" data-act="flowStop">Stop + log</button><button class="btn ghost" data-act="focusAbort">Abort</button>` : `<button class="btn acc" data-act="focusStop">Stop + log</button><button class="btn ghost" data-act="focusAbort">Abort</button>`) : (fs.flowMode ? `<button class="btn acc" data-act="flowStart">Start flow</button>` : `<button class="btn acc" data-act="focusStart">Start block</button><button class="btn ghost" data-act="focusBreak">5 min break</button>`)}</div>
        <div class="meta">A finished block logs itself. Stop early and the minutes so far are logged.</div>
      </div></section>
      <div class="stack">
        <section class="card"><div class="strip"><span>Last 7 days</span><b>minutes</b></div><div class="body"><div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;align-items:end;height:120px">${last7.map(([d, m]) => `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end"><div style="width:100%;height:${(m / mx * 100).toFixed(0)}%;background:var(--accent);min-height:${m ? 3 : 0}px"></div><span class="meta">${KV.fmtDate(d, { weekday: 'narrow' })}</span></div>`).join('')}</div></div></section>
        <section class="card"><div class="strip"><span>By course</span><b>all time</b></div><div class="body" style="gap:6px">${Object.entries(byCourse).sort((a, b) => b[1] - a[1]).map(([c, m]) => `<div style="display:flex;justify-content:space-between;font-size:13px"><span>${E(c)}</span><span class="mono">${Math.round(m / 60 * 10) / 10} h</span></div>`).join('') || '<div class="meta">Nothing logged yet.</div>'}</div></section>
        <section class="card"><div class="strip"><span>Manual log</span></div><div class="body"><form class="form" data-form="focusManual"><label><span>Minutes</span><input class="in" type="number" name="min" required value="50"></label><label><span>Course</span><input class="in" name="course" list="courselist" placeholder="QRM"></label><datalist id="courselist">${KV.list('courses').map(c => `<option value="${E(c.name)}">`).join('')}</datalist><label><span>Date</span><input class="in" type="date" name="d" value="${today}"></label><button class="btn">Log</button></form></div></section>
      </div>
    </div></div>`;
  };
  KV.actions.focusLen = el => { if (KV.focusState.running) return; KV.focusState.len = Number(el.dataset.n); KV.render(true); };
  KV.actions.focusCourse = el => { KV.focusState.course = el.value; };
  KV.actions.focusStart = () => startFocus('work', KV.focusState.len);
  KV.actions.focusBreak = () => startFocus('break', 5);
  KV.startFocus = (mode, len) => startFocus(mode, len);
  function startFocus(mode, len) { const fs = KV.focusState; fs.flow = false; fs.running = true; fs.mode = mode; fs.len = len; fs.startedAt = Date.now(); fs.endAt = Date.now() + len * 60000; clearInterval(fs.tick); fs.tick = setInterval(tickFocus, 1000); KV.render(true); }
  KV.tickFocus = () => tickFocus();
  function tickFocus() { const fs = KV.focusState; if (fs.flow) { const el = Date.now() - fs.startedAt; const c = document.getElementById('focusClock'); if (c) c.textContent = `${pad(Math.floor(el / 60000))}:${pad(Math.floor(el / 1000) % 60)}`; return; } const left = fs.endAt - Date.now(); const el = document.getElementById('focusClock'); if (el) el.textContent = `${pad(Math.max(0, Math.floor(left / 60000)))}:${pad(Math.max(0, Math.floor(left / 1000) % 60))}`; if (left <= 0) { finishFocus(true); } }
  function finishFocus(complete) { const fs = KV.focusState; clearInterval(fs.tick); const mins = Math.min(fs.len || 25, Math.round((Date.now() - fs.startedAt) / 60000)); /* a block can't log more than its length (sleep, throttled tab) */ fs.running = false; if (fs.mode === 'work' && mins >= 1) { KV.focusLogAdd({ d: KV.today(), course: fs.course, min: mins, at: new Date().toISOString() }); KV.toast(`${mins} min logged${fs.course ? ' · ' + fs.course : ''}`); } fs.mode = 'work'; KV.render(true); if (complete) { try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); const o = ctx.createOscillator(); o.frequency.value = 660; o.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + .25); } catch (e) { /* silent */ } } }
  KV.actions.focusStop = () => finishFocus(false);
  KV.actions.focusAbort = () => { const fs = KV.focusState; clearInterval(fs.tick); fs.running = false; fs.mode = 'work'; KV.render(true); };
  KV.forms.focusManual = d => { KV.focusLogAdd({ d: d.d || KV.today(), course: d.course, min: Number(d.min), at: new Date().toISOString() }); };

  /* ---------- Deadlines ---------- */
  KV.views.deadlines = function () {
    const today = KV.today(); const all = KV.list('deadlines').sort(KV.by(d => d.date)); const ahead = all.filter(d => d.date >= today); const past = all.filter(d => d.date < today);
    const subs = KV.list('subs').filter(s => s.cancelBy && s.cancelBy >= today);
    return `<div class="hdr"><div><div class="label">DEADLINES · ${ahead.length} AHEAD</div><div class="num big">${ahead[0] ? KV.T(ahead[0].date) : 'CLEAR'}</div></div><div class="meta">${ahead[0] ? E(ahead[0].title) : 'nothing ahead'}</div></div>
    <div class="stack"><div class="grid2">
      <section class="card"><div class="strip"><span>Countdown</span></div><div class="body" style="gap:10px">
        ${ahead.map(d => `<div class="dlrow" style="display:flex;align-items:center;gap:12px"><span class="num" data-act="dlOpen" data-id="${d.id}" style="width:84px;font-size:38px;color:${KV.daysUntil(d.date) <= 7 ? 'var(--accent)' : 'inherit'}">${KV.Tbig(d.date)}</span><span data-act="dlOpen" data-id="${d.id}" style="flex:1;min-width:0"><b>${E(d.title)}</b>${d.description ? ' <span class="meta">▸</span>' : ''}<div class="meta">${KV.fmtDate(d.date, { weekday: 'long', day: '2-digit', month: 'long' })}${d.course ? ' · ' + E(d.course) : ''}${d.weight ? ' · ' + d.weight + '%' : ''}</div></span><span class="tag ${d.zone}">${d.zone}</span><button class="btn x" data-act="dlDel" data-id="${d.id}">×</button></div>`).join('') || '<div class="empty">No deadlines ahead.</div>'}
        ${subs.map(s => `<div style="display:flex;align-items:center;gap:12px"><span class="num" style="width:84px;font-size:38px">${KV.Tbig(s.cancelBy)}</span><span style="flex:1"><b>Cancel ${E(s.name)} by</b><div class="meta">${s.cancelBy}</div></span><span class="tag money">money</span></div>`).join('')}
        <div class="label" style="margin-top:6px">Workload · next 8 weeks</div>${heatmap()}
      </div></section>
      <div class="stack">
      <section class="card"><div class="strip"><span>Add deadline</span></div><div class="body"><form class="form" data-form="deadline">
        <label class="full"><span>Title</span><input class="in" name="title" required placeholder="Policy brief draft"></label>
        <label><span>Date</span><input class="in" type="date" name="date" required></label>
        <label><span>Zone</span>${zoneSel('zone', 'uni')}</label>
        <label><span>Course</span><select class="in" name="course"><option value=""></option>${KV.list('courses').map(c => `<option>${E(c.name)}</option>`).join('')}</select></label>
        <label><span>Weight %</span><input class="in" type="number" name="weight" placeholder="30"></label>
        <label><span>Also spawn</span><select class="in" name="tpl"><option value="">nothing</option><option value="essay">essay subtasks</option><option value="exam">7 revision blocks</option></select></label>
        <button class="btn">Add</button></form></div></section>
      ${past.length ? `<section class="card"><div class="strip"><span>Past</span><b>${past.length}</b></div><div class="body" style="gap:0">${past.slice(-8).reverse().map(d => `<div class="row done"><span class="t lnk" data-act="dlOpen" data-id="${d.id}">${E(d.title)}</span><span class="meta">${d.date}</span><button class="btn x" data-act="dlDel" data-id="${d.id}">×</button></div>`).join('')}</div></section>` : ''}
      </div>
    </div></div>`;
  };
  KV.forms.deadline = d => { const tpl = d.tpl; delete d.tpl; d.weight = d.weight ? Number(d.weight) : null; KV.save('deadlines', null, d); if (tpl) KV.forms.template({ title: d.title, kind: tpl, due: d.date, zone: d.zone }); };
  KV.actions.dlDel = el => KV.del('deadlines', el.dataset.id);


  /* ---------- Seminars: discussion questions + answers from the readings ---------- */
  KV.semFilter = KV.lsGet('semFilter', 'all') || 'all';
  const SEM_OK = new Set(['P', 'UL', 'OL', 'LI', 'B', 'I', 'STRONG', 'EM', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'BR', 'SPAN', 'SUP', 'SUB']);
  function semSafe(h) { const t = document.createElement('template'); t.innerHTML = String(h || ''); const walk = n => { [...n.childNodes].forEach(c => { if (c.nodeType === 1) { if (!SEM_OK.has(c.tagName)) { c.replaceWith(document.createTextNode(c.textContent)); return; } [...c.attributes].forEach(a => c.removeAttribute(a.name)); if (c.tagName === 'TABLE') c.setAttribute('class', 'tbl'); walk(c); } else if (c.nodeType !== 3) c.remove(); }); }; walk(t.content); return t.innerHTML; }
  function semCss() { if (document.getElementById('semcss')) return; const st = document.createElement('style'); st.id = 'semcss'; st.textContent = `.semq{border:1px solid var(--line2);border-radius:6px;background:var(--bg);margin:0}.semq>summary{cursor:pointer;padding:10px 12px;font-weight:500;line-height:1.4;list-style:none;display:flex;gap:10px}.semq>summary::-webkit-details-marker{display:none}.semq>summary .n{font-family:var(--mono);font-size:12px;color:var(--accent);flex:none;padding-top:2px}.semq[open]>summary{border-bottom:1px solid var(--line2)}.semans{padding:10px 14px 12px;font-size:14px;line-height:1.6;overflow-wrap:anywhere}.semans p{margin:0 0 8px}.semans ul,.semans ol{margin:4px 0 8px;padding-left:20px}.semans li{margin:0 0 4px}.semans table{margin:6px 0 10px}.semans .tbl td,.semans .tbl th{vertical-align:top}.semans .twrap{overflow-x:auto}.semsum{font-size:13.5px;line-height:1.55}.semsum ul{margin:4px 0 0;padding-left:18px}.semsum li{margin:0 0 3px}.semgrid{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:14px;align-items:start}@media (max-width:900px){.semgrid{grid-template-columns:minmax(0,1fr)}.semgrid>.card.hot{order:-1}}`; document.head.appendChild(st); }
  KV.views.seminars = function () {
    semCss();
    const today = KV.today(); const all = KV.list('seminars').sort(KV.by(s => (s.date || '9999-99-99') + String(s.seminar || '').padStart(12, '0')));
    const courses = [...new Set(all.map(s => s.course))];
    const shown = KV.semFilter === 'all' ? all : all.filter(s => s.course === KV.semFilter);
    const nextUp = shown.find(s => s.date && s.date >= today);
    let cur = KV.param && KV.param.sem ? KV.get('seminars', KV.param.sem) : null;
    if (!cur) { const last = KV.lsGet('semLast', null); cur = (last && shown.find(s => s.id === last)) || nextUp || shown[shown.length - 1] || null; }
    const nq = all.reduce((n, s) => n + (s.questions || []).length, 0);
    const by = Object.create(null); shown.forEach(s => (by[s.course] = by[s.course] || []).push(s));
    const list = Object.entries(by).map(([c, ss]) => `<div class="label" style="margin:10px 0 2px;color:${KV.readable(courseColor(c))}">${E(c)}</div>${ss.map(s => `<div class="row ${cur && cur.id === s.id ? 'on' : ''}" style="padding:7px 4px"><span class="meta nw" style="width:62px">${s.date ? KV.fmtDate(s.date, { day: '2-digit', month: 'short' }) : 'no date'}</span><span class="t lnk" data-act="semOpen" data-id="${s.id}"><b>${E(s.seminar || '')}</b> · ${E(s.title || s.unit || '')}</span><span class="meta nw">${(s.questions || []).length}${(s.questions || [])[0] && /^P/.test(s.questions[0].n) ? ' pts' : ' Q'}</span>${s.date && s.date >= today && KV.daysUntil(s.date) <= 7 ? '<span class="tag acc">soon</span>' : ''}</div>`).join('')}`).join('') || '<div class="empty">No seminars yet. Ask Sazed to prepare one.</div>';
    const detail = cur ? `<section class="card hot"><div class="strip"><span>${E(cur.course)} · ${E(cur.seminar || '')}</span><b>${cur.date ? KV.fmtDate(cur.date, { weekday: 'short', day: '2-digit', month: 'long' }) + ' · ' + KV.T(cur.date) : 'date not set'}</b></div><div class="body">
        <div style="font-size:22px;font-weight:600;line-height:1.2">${E(cur.title || cur.unit || '')}</div>
        ${cur.pdf ? `<div class="meta">Full pack: <b>${E(cur.pdf)}</b> · Uni Reading / ${E(cur.folder || '')}</div>` : ''}
        <div class="label" style="margin-top:6px">${(cur.questions || [])[0] && /^P/.test(cur.questions[0].n) ? 'Talking points' : 'Discussion questions'} · ${(cur.questions || []).length}</div>
        <div class="stack" style="gap:8px">${(cur.questions || []).map((q, i) => `<details class="semq" ${i === 0 ? 'open' : ''}><summary><span class="n">${E(q.n || 'Q' + (i + 1))}</span><span>${E(q.q)}</span></summary><div class="semans">${semSafe(q.a).replace(/<table class="tbl">/g, '<div class="twrap"><table class="tbl">').replace(/<\/table>/g, '</table></div>')}</div></details>`).join('')}</div>
        ${(cur.summaries || []).length ? `<div class="label" style="margin-top:10px">Readings · ${cur.summaries.length}</div>${cur.summaries.map(r => `<details class="semq"><summary><span class="n">${E(r.ref || '')}</span><span>${E(r.reading || '')}</span></summary><div class="semans semsum">${r.oneline ? `<p><i>${E(r.oneline)}</i></p>` : ''}<ul>${(Array.isArray(r.points) ? r.points : []).map(p => `<li>${E(p)}</li>`).join('')}</ul></div></details>`).join('')}` : ''}
        <div class="meta" style="margin-top:8px">Answers are drawn from the readings with page cites; items marked Position are suggested arguments for class.</div>
      </div></section>` : '<div class="empty">Pick a seminar.</div>';
    return `<div class="hdr"><div><div class="label">SEMINARS · ${all.length} PREPARED · ${nq} QUESTIONS</div><div class="num big">SEMI<b>NARS</b></div></div><div class="meta">${nextUp ? 'Next: ' + E(nextUp.course) + ' · ' + E(nextUp.seminar || '') + ' · ' + KV.T(nextUp.date) : ''}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm ${KV.semFilter === 'all' ? '' : 'ghost'}" data-act="semFilter" data-v="all">all</button>${courses.map(c => `<button class="btn sm ${KV.semFilter === c ? '' : 'ghost'}" data-act="semFilter" data-v="${E(c)}">${E((KV.list('courses').find(x => x.name === c) || {}).short || c)}</button>`).join('')}</div></div>
      <div class="semgrid"><section class="card"><div class="strip"><span>By course</span><b>${shown.length}</b></div><div class="body" style="gap:0">${list}</div></section>${detail}</div>`;
  };
  KV.actions.semOpen = el => { KV.lsSet('semLast', el.dataset.id); KV.go('seminars', { sem: el.dataset.id }); };
  KV.actions.semFilter = el => { KV.semFilter = el.dataset.v; KV.lsSet('semFilter', KV.semFilter); KV.param = null; KV.render(true); };

  KV.focusRing = focusRing; KV.heatmap = heatmap;
})(window.KV);
