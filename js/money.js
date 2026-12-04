/* Venture - Money: Finances (subscriptions + plan), Trading desk; Work (slim) */
(function (KV) {
  const E = KV.esc, pad = n => String(n).padStart(2, '0');
  const monthly = s => { const c = Number(s.cost) || 0; if (!isFinite(c)) return 0; return s.cycle === 'yearly' ? c / 12 : s.cycle === 'quarterly' ? c / 3 : s.cycle === 'weekly' ? c * 52 / 12 : c; };
  KV.monthlyBurn = () => KV.sum(KV.list('subs').filter(s => !s.cancelled && s.kind !== 'fixed'), monthly);
  KV.monthlyFixed = () => KV.sum(KV.list('subs').filter(s => !s.cancelled && s.kind === 'fixed'), monthly);
  function advance(s) { // roll next charge date forward past today
    if (!s.next) return s.next; const d0 = KV.parseYmd(s.next); if (!d0) return s.next; const today = KV.parseYmd(KV.today()); let guard = 0;
    // step whole months from the original day and clamp (a 31st charge lands on 30 Nov / 28 Feb, not on the 3rd of the next month)
    const dom = d0.getDate(), step = s.cycle === 'yearly' ? 12 : s.cycle === 'quarterly' ? 3 : 1; let d = new Date(d0), k = 0;
    while (d < today && guard++ < 600) { if (s.cycle === 'weekly') { d.setDate(d.getDate() + 7); continue; } k += step; const y = d0.getFullYear(), m = d0.getMonth() + k; const last = new Date(y, m + 1, 0).getDate(); d = new Date(y, m, Math.min(dom, last)); }
    return KV.ymd(d);
  }

  /* ---------- Finances ---------- */
  KV.views.finances = function () {
    const today = KV.today(); const subs = KV.list('subs').map(s => Object.assign({}, s, { nextCalc: advance(s) })).sort(KV.by(s => s.nextCalc || '9'));
    const live = subs.filter(s => !s.cancelled); const fixedItems = live.filter(s => s.kind === 'fixed'); const active = live.filter(s => s.kind !== 'fixed'); const burn = KV.sum(active, monthly); const fixedFromItems = KV.sum(fixedItems, monthly);
    const blocked = subs.filter(s => s.blocked); const dead = subs.filter(s => s.cancelled && !s.blocked);
    const in30 = active.filter(s => s.nextCalc && KV.daysUntil(s.nextCalc) <= 30);
    const unused = active.filter(s => s.used === false);
    const plan = KV.doc('finance/plan'); const contrib = plan.contributions || []; const target = Number(plan.targetMonthly) || 0;
    const months = []; const n0 = new Date(); for (let i = 11; i >= 0; i--) { const d = new Date(n0.getFullYear(), n0.getMonth() - i, 1); months.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`); }
    const byMonth = {}; contrib.forEach(c => byMonth[c.month] = (byMonth[c.month] || 0) + Number(c.amount));
    const mx = Math.max(target || 1, ...Object.values(byMonth), 1);
    const editing = KV.param && KV.param.sub ? KV.get('subs', KV.param.sub) : null;
    const groceries = Number(plan.groceriesMonthly) || 0; const fixed = (Number(plan.fixedMonthly) || 0) + fixedFromItems;
    const row = s => `<tr style="${s.cancelled ? 'opacity:.5' : ''}"><td><b>${E(s.name)}</b>${s.rise && !s.rise.seen ? `<div class="meta" style="color:var(--warn)">price up ${Number(s.rise.from).toFixed(2)} → ${Number(s.rise.to).toFixed(2)} (+${Math.round((s.rise.to / s.rise.from - 1) * 100)}%) on ${E(s.rise.at)} · <a href="#" data-act="riseSeen" data-id="${s.id}">ok</a></div>` : ''}${s.card ? `<div class="meta">${E(s.card)}</div>` : ''}${s.blocked ? '<div class="meta" style="color:var(--warn)">blocked at card · not cancelled in the service</div>' : s.cancelled ? '<div class="meta">cancelled</div>' : ''}${s.cancelBy ? `<div class="meta" style="color:var(--warn)">cancel by ${E(s.cancelBy)}</div>` : ''}</td><td class="mono nw">${(Number(s.cost) || 0).toFixed(2)} ${E(s.currency || '€')}<div class="meta">${E(s.cycle)}${s.cycle !== 'monthly' ? ` · ${monthly(s).toFixed(2)}/mo` : ''}</div></td><td class="mono nw">${s.nextCalc && !s.cancelled ? `${KV.T(s.nextCalc)}<div class="meta">${s.nextCalc}</div>` : '—'}</td><td>${s.cancelled ? '' : `<button class="btn sm ${s.used === false ? 'ghost' : ''}" data-act="subUsed" data-id="${s.id}">${s.used === false ? 'no' : 'yes'}</button>`}</td><td style="white-space:nowrap">${s.url ? `<a class="btn x" href="${E(KV.safeUrl(s.url))}" target="_blank" rel="noopener">manage ↗</a>` : ''}<button class="btn x" data-act="subEdit" data-id="${s.id}">edit</button></td></tr>`;
    const group = (label, list) => list.length ? `<tr><td colspan="5" class="label" style="padding:12px 0 4px">${label}</td></tr>${list.map(row).join('')}` : '';
    return `<div class="hdr"><div><div class="label">FINANCES · ${active.length} SUBSCRIPTIONS · ${fixedItems.length} FIXED COSTS${blocked.length ? ` · ${blocked.length} BLOCKED` : ''}</div><div class="num big">${burn.toFixed(0)}<b>€</b><span style="font-size:.35em;letter-spacing:0"> / MONTH IN SUBS</span></div></div>
      <div class="meta">${subs.filter(x => x.rise && !x.rise.seen).length ? `<span style="color:var(--warn)">${subs.filter(x => x.rise && !x.rise.seen).length} price rise${subs.filter(x => x.rise && !x.rise.seen).length > 1 ? 's' : ''} to review</span> · ` : ''}${in30.length} charges in the next 30 days · ${unused.length} marked unused${unused.length ? ` · ${KV.sum(unused, monthly).toFixed(0)} €/mo to reclaim` : ''}<br>fixed ${fixed.toFixed(0)} + groceries ${groceries} + subs ${burn.toFixed(0)} = <b>${(fixed + groceries + burn).toFixed(0)} €/mo</b>${blocked.length ? ` · blocked at card, not counted: ${KV.sum(blocked, monthly).toFixed(0)} €/mo` : ''}</div></div>
    <div class="stack"><div class="grid2">
      <section class="card"><div class="strip"><span>Subscriptions</span><b>next charge first</b></div><div class="body" style="gap:0">
        <div class="twrap"><table class="tbl"><thead><tr><th>Service</th><th>Cost</th><th>Next</th><th>Used</th><th></th></tr></thead><tbody>
        ${group('Fixed costs', fixedItems)}${group('Subscriptions', active)}${group('Blocked at card', blocked)}${group('Cancelled', dead)}
        </tbody></table></div>
      </div></section>
      <div class="stack">
        <section class="card"><div class="strip"><span>${editing ? 'Edit subscription' : 'Add subscription'}</span></div><div class="body"><form class="form" data-form="sub"><input type="hidden" name="id" value="${editing ? editing.id : ''}">
          <label class="full"><span>Service</span><input class="in" name="name" required value="${E(editing ? editing.name : '')}"></label>
          <label><span>Cost</span><input class="in" type="number" step="0.01" name="cost" required value="${editing ? editing.cost : ''}"></label>
          <label><span>Currency</span><input class="in" name="currency" value="${E(editing ? editing.currency || '€' : '€')}"></label>
          <label><span>Cycle</span><select class="in" name="cycle">${['monthly', 'yearly', 'quarterly', 'weekly'].map(c => `<option ${editing && editing.cycle === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
          <label><span>Next charge</span><input class="in" type="date" name="next" value="${editing ? editing.next || '' : ''}"></label>
          <label><span>Card / account</span><input class="in" name="card" value="${E(editing ? editing.card || '' : '')}" placeholder="Revolut · ****1234"></label>
          <label><span>Cancel by</span><input class="in" type="date" name="cancelBy" value="${editing ? editing.cancelBy || '' : ''}"></label>
          <label class="full"><span>Manage URL</span><input class="in" name="url" value="${E(editing ? editing.url || '' : '')}"></label>
          <label><span>Status</span><select class="in" name="status"><option value="active">active</option><option value="blocked" ${editing && editing.blocked ? 'selected' : ''}>blocked at card</option><option value="cancelled" ${editing && editing.cancelled && !editing.blocked ? 'selected' : ''}>cancelled</option></select></label>
          <label><span>Kind</span><select class="in" name="kind"><option value="sub">subscription</option><option value="fixed" ${editing && editing.kind === 'fixed' ? 'selected' : ''}>fixed cost (rent, bills)</option></select></label>
          <div class="full" style="display:flex;gap:8px"><button class="btn">${editing ? 'Save' : 'Add'}</button>${editing ? `<button type="button" class="btn ghost" data-act="subDel" data-id="${editing.id}">Delete</button><button type="button" class="btn x" data-act="subCancel">cancel</button>` : ''}</div></form></div></section>
        <section class="card"><div class="strip"><span>Monthly picture</span></div><div class="body"><form class="form" data-form="finplan">
          <label><span>Other fixed / mo</span><input class="in" type="number" name="fixedMonthly" value="${Number(plan.fixedMonthly) || ''}" placeholder="utilities not listed above"></label>
          <label><span>Groceries / mo</span><input class="in" type="number" name="groceriesMonthly" value="${groceries || ''}"></label>
          <label><span>Investing target / mo</span><input class="in" type="number" name="targetMonthly" value="${target || ''}"></label>
          <button class="btn">Save</button></form></div></section>
      </div>
    </div>
    <section class="card"><div class="strip"><span>Investment plan</span><b>contributions vs target</b></div><div class="body">
      <div style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:6px;align-items:end;height:120px">${months.map(m => { const v = byMonth[m] || 0; return `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end" title="${m}: ${v}"><div style="width:100%;height:${(v / mx * 100).toFixed(0)}%;background:${target && v >= target ? 'var(--ok)' : 'var(--accent)'};min-height:${v ? 3 : 0}px"></div><span class="meta">${m.slice(5)}</span></div>`; }).join('')}</div>
      ${target ? `<div class="meta">target line: ${target} €/mo · last 12 months total ${KV.sum(months, m => byMonth[m] || 0).toFixed(0)} €</div>` : '<div class="meta">Set a monthly target above and log contributions here. The ten-year plan lives in chat with Sazed; this is the month-by-month tally.</div>'}
      <form class="form" data-form="contrib"><label><span>Month</span><input class="in" type="month" name="month" value="${KV.today().slice(0, 7)}"></label><label><span>Amount</span><input class="in" type="number" name="amount" required></label><label><span>Note</span><input class="in" name="note" placeholder="ETF · long-term book"></label><button class="btn">Log contribution</button></form>
    </div></section></div>`;
  };
  KV.forms.sub = d => { const id = d.id || null; delete d.id; d.cost = Number(d.cost); d.blocked = d.status === 'blocked'; d.cancelled = d.status !== 'active'; delete d.status; const prev = id ? KV.S.col.subs[id] : null; d.used = prev ? prev.used : true;
    const today = KV.today(); d.priceHistory = prev ? (prev.priceHistory || [{ d: prev.since || 'before', cost: Number(prev.cost) }]) : [{ d: today, cost: d.cost }];
    if (prev && Number(prev.cost) !== d.cost) { d.priceHistory = d.priceHistory.concat([{ d: today, cost: d.cost }]); if (d.cost >= Number(prev.cost) * 1.05) { d.rise = { from: Number(prev.cost), to: d.cost, at: today, seen: false }; KV.toast(`${d.name}: price up ${Math.round((d.cost / prev.cost - 1) * 100)}%`); } else d.rise = null; } else if (prev) d.rise = prev.rise || null;
    KV.save('subs', id, d); KV.param = null; };
  KV.actions.riseSeen = el => { const s = KV.S.col.subs[el.dataset.id]; if (s) KV.save('subs', el.dataset.id, Object.assign({}, s, { rise: Object.assign({}, s.rise, { seen: true }) })); };
  KV.actions.subEdit = el => { KV.param = { sub: el.dataset.id }; KV.render(true); };
  KV.actions.subDel = el => { KV.del('subs', el.dataset.id); KV.param = null; };
  KV.actions.subCancel = () => { KV.param = null; KV.render(true); };
  KV.actions.subUsed = el => { const s = KV.S.col.subs[el.dataset.id]; KV.save('subs', el.dataset.id, Object.assign({}, s, { used: s.used === false ? true : false })); };
  KV.forms.finplan = d => KV.patchDoc('finance/plan', { fixedMonthly: Number(d.fixedMonthly) || 0, groceriesMonthly: Number(d.groceriesMonthly) || 0, targetMonthly: Number(d.targetMonthly) || 0 });
  KV.forms.contrib = d => { const p = KV.doc('finance/plan'); KV.patchDoc('finance/plan', { contributions: (p.contributions || []).concat([{ month: d.month, amount: Number(d.amount), note: d.note }]) }); };

  /* ---------- Trading desk ---------- */
  KV.deskBook = 'spec';
  const FEEL = ['calm', 'confident', 'uncertain', 'rushed', 'FOMO', 'revenge', 'bored'];
  const MISTAKES = ['none', 'early exit', 'late exit', 'moved stop', 'oversized', 'no plan', 'chased entry', 'ignored catalyst'];
  KV.deskStats = function (closed, pnl, r) {
    if (!closed.length) return '';
    const group = key => { const m = {}; closed.forEach(t => { const k = t[key] || '—'; (m[k] = m[k] || []).push(t); }); return Object.entries(m).sort((a, b) => b[1].length - a[1].length).map(([k, list]) => `<tr><td>${E(k)}</td><td class="mono">${list.length}</td><td class="mono">${Math.round(list.filter(t => pnl(t) > 0).length / list.length * 100)}%</td><td class="mono">${(KV.sum(list, r) / list.length).toFixed(2)}</td></tr>`).join(''); };
    const withHi = closed.filter(t => t.hi != null && t.lo != null && Math.abs(Number(t.entry) - Number(t.stop)));
    const mfe = t => { const per = Math.abs(Number(t.entry) - Number(t.stop)); return (t.side === 'short' ? Number(t.entry) - Number(t.lo) : Number(t.hi) - Number(t.entry)) / per; };
    const left = withHi.length ? KV.sum(withHi, t => mfe(t) - r(t)) / withHi.length : null;
    const tbl = (title, key) => `<div><div class="label">${title}</div><table class="tbl"><thead><tr><th>${key}</th><th>n</th><th>win</th><th>avg R</th></tr></thead><tbody>${group(key)}</tbody></table></div>`;
    return `<section class="card"><div class="strip"><span>What works</span><b>${closed.length} closed trades</b></div><div class="body"><div class="grid3">${tbl('By setup', 'setup')}${tbl('By feeling', 'feeling')}${tbl('By mistake', 'mistake')}</div>
      <div class="meta">${left != null ? `Exit analysis on ${withHi.length} trades with high/low logged: on average the trade went ${KV.sum(withHi, mfe) / withHi.length > 0 ? (KV.sum(withHi, mfe) / withHi.length).toFixed(2) : '0'} R in your favour and you took ${(KV.sum(withHi, r) / withHi.length).toFixed(2)} R, leaving ${left.toFixed(2)} R on the table.` : 'Log the high and low while a trade was open (when closing it) to unlock exit analysis.'}</div></div></section>`;
  };
  const CHECK = ['Thesis written in one sentence', 'Catalyst and date known', 'Position size from the calculator', 'Stop set before entry', 'Target and exit plan written', 'Not revenge, not FOMO'];
  KV.views.desk = function () {
    const book = KV.deskBook; const trades = KV.list('trades').filter(t => t.book === book).sort(KV.by(t => t.date, -1)); const isClosed = t => t.exit != null && t.exit !== ''; const open = trades.filter(t => !isClosed(t)); const closed = trades.filter(isClosed);
    const pnl = t => (Number(t.exit) - Number(t.entry)) * Number(t.size) * (t.side === 'short' ? -1 : 1);
    const r = t => { const risk = Math.abs(Number(t.entry) - Number(t.stop)) * Number(t.size); return risk ? pnl(t) / risk : 0; };
    const total = KV.sum(closed, pnl); const wins = closed.filter(t => pnl(t) > 0).length; const avgR = closed.length ? KV.sum(closed, r) / closed.length : 0;
    const watch = KV.list('watchlist').filter(w => (w.book || 'spec') === book).sort(KV.by(w => w.catalystDate || '9'));
    const plan = KV.doc('finance/plan'); const pot = Number(plan[book + 'Pot']) || 0; const riskPct = Number(plan.riskPct) || 1;
    const today = KV.today(); const catalysts = KV.list('watchlist').filter(w => w.catalystDate && w.catalystDate >= today).sort(KV.by(w => w.catalystDate)).slice(0, 6);
    // equity curve (closed trades cumulative)
    const curve = []; let acc = 0; closed.slice().sort(KV.by(t => t.exitDate || t.date)).forEach(t => { acc += pnl(t); curve.push(acc); });
    const sizing = KV.param && KV.param.sizing ? KV.param.sizing : null;
    const checks = KV.param && KV.param.checks ? KV.param.checks : [];
    return `<div class="hdr"><div><div class="label">TRADING DESK · ${book === 'spec' ? 'SPECULATIVE POT' : 'LONG-TERM BOOK'}</div><div class="num big" style="color:${total >= 0 ? 'var(--ok)' : 'var(--bad)'}">${total >= 0 ? '+' : ''}${total.toFixed(0)}<b>€</b></div></div>
      <div style="display:flex;gap:6px"><button class="btn sm ${book === 'spec' ? '' : 'ghost'}" data-act="deskBook" data-b="spec">spec pot</button><button class="btn sm ${book === 'long' ? '' : 'ghost'}" data-act="deskBook" data-b="long">long-term</button></div>
      <div class="meta">${closed.length} closed · win ${closed.length ? Math.round(wins / closed.length * 100) : 0}% · avg ${avgR.toFixed(2)} R · ${open.length} open · pot ${pot || '—'} € · risk/trade ${riskPct}%</div></div>
    <div class="stack"><div class="grid3">
      <section class="card"><div class="strip"><span>Equity curve</span><b>closed trades</b></div><div class="body">${sparkline(curve)}<div class="meta">${curve.length ? `${curve.length} points · peak ${Math.max(...curve).toFixed(0)} · trough ${Math.min(...curve).toFixed(0)}` : 'no closed trades yet'}</div></div></section>
      <section class="card"><div class="strip"><span>Watchlist</span><b>${watch.length}</b></div><div class="body" style="gap:0">
        ${watch.map(w => `<div class="row"><span class="mono" style="font-weight:700;min-width:60px">${E(w.ticker)}</span><span class="t"><span class="meta">${E(w.note || '')}</span></span>${w.catalystDate ? `<span class="tag ${KV.daysUntil(w.catalystDate) <= 7 ? 'acc' : ''}">${E(w.catalystLabel || 'catalyst')} ${KV.T(w.catalystDate)}</span>` : ''}<button class="btn x" data-act="watchDel" data-id="${w.id}">×</button></div>`).join('') || '<div class="meta">Empty. Quotes stay manual for now; FMP live quotes can be wired through the connector later.</div>'}
        <form class="form" data-form="watch" style="margin-top:8px"><label><span>Ticker</span><input class="in" name="ticker" required placeholder="NNOX"></label><label><span>Note</span><input class="in" name="note" placeholder="thesis in 5 words"></label><label><span>Catalyst</span><input class="in" name="catalystLabel" placeholder="earnings · PDUFA"></label><label><span>Date</span><input class="in" type="date" name="catalystDate"></label><button class="btn">Watch</button></form>
      </div></section>
      <section class="card"><div class="strip"><span>Catalyst calendar</span><b>all books</b></div><div class="body" style="gap:6px">${catalysts.map(w => `<div style="display:flex;align-items:center;gap:10px"><span class="num" style="width:70px;font-size:30px;color:${KV.daysUntil(w.catalystDate) <= 7 ? 'var(--accent)' : 'inherit'}">${KV.T(w.catalystDate)}</span><span style="flex:1"><b class="mono">${E(w.ticker)}</b> ${E(w.catalystLabel || '')}<div class="meta">${KV.fmtDate(w.catalystDate)}</div></span></div>`).join('') || '<div class="meta">No upcoming catalysts.</div>'}</div></section>
    </div>
    <div class="grid2">
      <section class="card"><div class="strip"><span>Position sizing</span><b>risk ${riskPct}% of ${pot || '?'} €</b></div><div class="body">
        <form class="form" data-form="sizing"><label><span>Entry</span><input class="in" type="number" step="0.01" name="entry" required value="${sizing ? sizing.entry : ''}"></label><label><span>Stop</span><input class="in" type="number" step="0.01" name="stop" required value="${sizing ? sizing.stop : ''}"></label><label><span>Target</span><input class="in" type="number" step="0.01" name="target" value="${sizing ? sizing.target || '' : ''}"></label><button class="btn">Size it</button></form>
        ${sizing ? (() => { const risk = pot * riskPct / 100; const perShare = Math.abs(sizing.entry - sizing.stop); const shares = perShare ? Math.floor(risk / perShare) : 0; const rr = sizing.target && perShare ? (Math.abs(sizing.target - sizing.entry) / perShare).toFixed(2) : null; return `<div class="grid3" style="gap:8px"><div><div class="label">Shares</div><div class="num" style="font-size:40px">${shares}</div></div><div><div class="label">Position</div><div class="num" style="font-size:40px">${(shares * sizing.entry).toFixed(0)}<span style="font-size:16px">€</span></div></div><div><div class="label">Risk · R:R</div><div class="num" style="font-size:40px">${risk.toFixed(0)}<span style="font-size:16px">€</span>${rr ? ` <span style="font-size:18px">${rr}R</span>` : ''}</div></div></div>${!perShare ? '<div class="meta" style="color:var(--bad)">Entry and stop are the same price, so there is no risk per share to size from. Move the stop.</div>' : ''}${shares * sizing.entry > pot ? '<div class="meta" style="color:var(--bad)">Position exceeds the pot: stop is too tight for this pot or the entry too far.</div>' : ''}`; })() : '<div class="meta">Set the pot and risk % below once; then every trade is sized the same way.</div>'}
        <form class="form" data-form="deskPlan"><label><span>Spec pot €</span><input class="in" type="number" name="specPot" value="${plan.specPot || ''}"></label><label><span>Long-term book €</span><input class="in" type="number" name="longPot" value="${plan.longPot || ''}"></label><label><span>Risk per trade %</span><input class="in" type="number" step="0.1" name="riskPct" value="${plan.riskPct || 1}"></label><button class="btn ghost">Save</button></form>
      </div></section>
      <section class="card"><div class="strip"><span>Log a trade</span><b>checklist first</b></div><div class="body">
        <div style="display:flex;flex-direction:column;gap:4px">${CHECK.map((c, i) => `<label style="display:flex;gap:8px;align-items:center;font-size:13px;cursor:pointer"><input type="checkbox" data-change="deskCheck" data-i="${i}" ${checks.includes(i) ? 'checked' : ''}> ${c}</label>`).join('')}</div>
        <form class="form" data-form="trade" ${checks.length < CHECK.length ? 'style="opacity:.45;pointer-events:none"' : ''}><input type="hidden" name="book" value="${book}">
          <label><span>Ticker</span><input class="in" name="ticker" required></label><label><span>Side</span><select class="in" name="side"><option>long</option><option>short</option></select></label><label><span>Date</span><input class="in" type="date" name="date" value="${today}"></label>
          <label><span>Entry</span><input class="in" type="number" step="0.0001" name="entry" required value="${sizing ? sizing.entry : ''}"></label><label><span>Size (shares)</span><input class="in" type="number" step="any" name="size" required></label><label><span>Stop</span><input class="in" type="number" step="0.0001" name="stop" required value="${sizing ? sizing.stop : ''}"></label><label><span>Target</span><input class="in" type="number" step="0.0001" name="target" value="${sizing ? sizing.target || '' : ''}"></label>
          <label><span>Setup</span><input class="in" name="setup" list="setuplist" placeholder="breakout · earnings drift"><datalist id="setuplist">${[...new Set(KV.list('trades').map(t => t.setup).filter(Boolean))].map(x => `<option value="${E(x)}">`).join('')}</datalist></label>
          <label><span>Feeling</span><select class="in" name="feeling">${FEEL.map(f => `<option>${f}</option>`).join('')}</select></label>
          <label class="full"><span>Thesis</span><input class="in" name="thesis" required placeholder="one sentence"></label>
          <button class="btn acc">Log trade</button></form>
        ${checks.length < CHECK.length ? '<div class="meta">Tick all six to unlock the form. That is the point.</div>' : ''}
      </div></section>
    </div>
    ${KV.deskStats(closed, pnl, r)}
    <section class="card"><div class="strip"><span>Journal</span><b>${trades.length} trades</b></div><div class="body"><div class="twrap"><table class="tbl"><thead><tr><th>Date</th><th>Ticker</th><th>Side</th><th>Entry</th><th>Size</th><th>Stop</th><th>Exit</th><th>P&amp;L</th><th>R</th><th>Thesis / post-mortem</th><th></th></tr></thead><tbody>
      ${trades.map(t => `<tr><td class="mono">${E(t.date)}</td><td class="mono"><b>${E(t.ticker)}</b></td><td>${E(t.side)}</td><td class="mono">${E(t.entry)}</td><td class="mono">${E(t.size)}</td><td class="mono">${E(t.stop)}</td><td class="mono">${t.exit != null && t.exit !== '' ? E(t.exit) : `<form class="form" data-form="tradeExit" style="grid-template-columns:1fr auto;gap:4px"><input type="hidden" name="id" value="${t.id}"><input class="in" type="number" step="0.0001" name="exit" placeholder="exit" required style="padding:3px 6px"><button class="btn sm">close</button><input class="in" type="number" step="0.0001" name="hi" placeholder="high while open" style="padding:3px 6px"><input class="in" type="number" step="0.0001" name="lo" placeholder="low while open" style="padding:3px 6px"></form>`}</td><td class="mono" style="color:${t.exit ? (pnl(t) >= 0 ? 'var(--ok)' : 'var(--bad)') : 'inherit'}">${t.exit ? (pnl(t) >= 0 ? '+' : '') + pnl(t).toFixed(0) : 'open'}</td><td class="mono">${t.exit ? r(t).toFixed(2) : ''}</td><td style="max-width:260px"><div style="font-size:12px">${E(t.thesis || '')}</div>${t.exit ? `<form class="form" data-form="tradePM" style="grid-template-columns:1fr auto;gap:4px;margin-top:4px"><input type="hidden" name="id" value="${t.id}"><input class="in" name="pm" value="${E(t.pm || '')}" placeholder="post-mortem" style="padding:3px 6px"><button class="btn sm ghost">save</button><select class="in" name="mistake" style="padding:3px 6px">${MISTAKES.map(m => `<option ${(t.mistake || 'none') === m ? 'selected' : ''}>${m}</option>`).join('')}</select></form>` : ''}${t.setup || t.feeling ? `<div class="meta">${E(t.setup || '')}${t.setup && t.feeling ? ' · ' : ''}${E(t.feeling || '')}</div>` : ''}</td><td><button class="btn x" data-act="tradeDel" data-id="${t.id}">×</button></td></tr>`).join('') || '<tr><td colspan="11" class="meta">No trades in this book.</td></tr>'}
    </tbody></table></div></div></section></div>`;
  };
  function sparkline(vals) { if (!vals.length) return `<div style="height:90px;border:1px dashed var(--line2)"></div>`; const w = 300, h = 90, mn = Math.min(0, ...vals), mx = Math.max(0, ...vals), span = (mx - mn) || 1; const pts = vals.map((v, i) => `${(i / Math.max(1, vals.length - 1) * w).toFixed(1)},${(h - (v - mn) / span * h).toFixed(1)}`); const zero = h - (0 - mn) / span * h; return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="90" role="img" aria-label="equity curve" style="display:block;max-width:100%"><line x1="0" x2="${w}" y1="${zero}" y2="${zero}" stroke="var(--line2)" stroke-width="1"/><polyline points="${pts.join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2"/><circle cx="${pts[pts.length - 1].split(',')[0]}" cy="${pts[pts.length - 1].split(',')[1]}" r="3" fill="var(--accent)"/></svg>`; }
  KV.actions.deskBook = el => { KV.deskBook = el.dataset.b; KV.param = null; KV.render(true); };
  KV.forms.watch = d => { const ticker = String(d.ticker || '').toUpperCase().replace(/[^A-Z0-9.:\-]/g, '').slice(0, 12); if (!ticker) { KV.toast('Ticker: letters and numbers only, e.g. NNOX'); return; } return KV.save('watchlist', null, Object.assign(d, { ticker, book: KV.deskBook })); };
  KV.actions.watchDel = el => KV.del('watchlist', el.dataset.id);
  KV.forms.sizing = d => { KV.param = Object.assign({}, KV.param || {}, { sizing: { entry: Number(d.entry), stop: Number(d.stop), target: d.target ? Number(d.target) : null } }); KV.render(true); };
  KV.forms.deskPlan = d => KV.patchDoc('finance/plan', { specPot: Number(d.specPot) || 0, longPot: Number(d.longPot) || 0, riskPct: Number(d.riskPct) || 1 });
  KV.actions.deskCheck = el => { const p = KV.param = Object.assign({}, KV.param || {}); const c = (p.checks || []).slice(); const i = Number(el.dataset.i); const k = c.indexOf(i); if (k >= 0) c.splice(k, 1); else c.push(i); p.checks = c; KV.render(true); };
  KV.forms.trade = d => { ['entry', 'size', 'stop', 'target'].forEach(k => d[k] = d[k] ? Number(d[k]) : null); KV.save('trades', null, d); KV.param = null; KV.toast('Trade logged'); };
  KV.forms.tradeExit = d => { const t = KV.S.col.trades[d.id]; KV.save('trades', d.id, Object.assign({}, t, { exit: Number(d.exit), exitDate: KV.today(), hi: d.hi ? Number(d.hi) : null, lo: d.lo ? Number(d.lo) : null })); };
  KV.forms.tradePM = d => { const t = KV.S.col.trades[d.id]; KV.save('trades', d.id, Object.assign({}, t, { pm: d.pm, mistake: d.mistake && d.mistake !== 'none' ? d.mistake : null })); };
  KV.actions.tradeDel = el => KV.del('trades', el.dataset.id);

  /* ---------- Work (slim) ---------- */
  KV.views.work = function () {
    const today = KV.today(); const ws = KV.weekStart(new Date());
    const shifts = KV.list('timetable').filter(s => s.zone === 'work'); const tasks = KV.list('tasks').filter(t => t.zone === 'work' && !t.done).sort(KV.by(t => t.due || '9'));
    const weekHours = KV.sum(Array.from({ length: 7 }, (_, i) => KV.eventsOn(KV.ymd(KV.addDays(ws, i))).filter(e => e.zone === 'work').reduce((a, e) => a + (KV.mins(e.end) - KV.mins(e.start)) / 60, 0)), x => x);
    const il = KV.holiday(today, 'work'); const nextOff = Array.from({ length: 60 }, (_, i) => KV.ymd(KV.addDays(new Date(), i))).map(y => [y, KV.holiday(y, 'work')]).find(([, h]) => h);
    return `<div class="hdr"><div><div class="label">WORK · KEPT SLIM ON PURPOSE</div><div class="num big">${weekHours.toFixed(0)}<b>H</b><span style="font-size:.35em;letter-spacing:0"> THIS WEEK</span></div></div><div class="meta">${il ? `Today off: ${E(il.name)}` : 'Working day in Israel'}${nextOff ? ` · next IL day off ${KV.fmtDate(nextOff[0])} (${E(nextOff[1].name)})` : ''}<br>Client data and work tasks live in the work system. This side only knows when you are on shift.</div></div>
    <div class="stack"><div class="grid2">
      <section class="card"><div class="strip"><span>Shifts</span><b>${shifts.length} weekly</b></div><div class="body" style="gap:0">${shifts.sort(KV.by(s => s.wd * 10000 + KV.mins(s.start))).map(s => `<div class="row"><span class="mono">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][s.wd - 1]} ${s.start}-${s.end}</span><span class="t">${E(s.title)}</span><button class="btn x" data-act="slotEditFromWork" data-id="${s.id}">edit</button></div>`).join('') || '<div class="meta">No shifts yet. Add them under Week with zone "work"; Israeli holidays mute them automatically.</div>'}</div></section>
      <section class="card"><div class="strip"><span>Work tasks</span><b>${tasks.length}</b></div><div class="body" style="gap:0"><form data-form="capture" style="margin-bottom:6px"><input class="in" name="q" placeholder="quick capture: 'send report fri 17:00 work'" autocomplete="off"></form>${tasks.map(KV.taskRow).join('') || '<div class="meta" style="padding-top:8px">Nothing open.</div>'}</div></section>
    </div>${KV.askBox('work')}</div>`;
  };
  KV.actions.slotEditFromWork = el => { KV.param = { slot: el.dataset.id }; KV.go('week', KV.param); };
})(window.KV);
