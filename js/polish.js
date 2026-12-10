/* Venture - polish pass from the repo review (Carmack Council UI/UX refs, Duology ergonomics):
   phone tab bar within thumb reach, 16px inputs so iOS Safari never zooms, 40px+ touch targets on touch screens,
   suggested prompts for Sazed (no blank prompt box), near-black instead of pure black, one 150ms hover timing,
   and a visible label on content Sazed wrote. Loaded after every other module; touches nothing else's data. */
(function (KV) {
  if (!KV) return;
  const E = KV.esc;

  const css = `
  .btn,.chipbtn,.mmchip,#side nav a,.tbtn,.icard{transition:background-color .15s,border-color .15s,color .15s,opacity .15s}
  .ask{background:#111214!important;box-shadow:0 0 0 1px #111214,0 0 28px rgba(47,210,122,.15)}
  .ask .in{background:#0C0D10}
  .sazedfab{background:#111214}
  #door{background:#0D0E11}
  .askchips{display:flex;flex-wrap:wrap;gap:6px}
  .askchips button{background:transparent;border:1px solid #1E5A3A;color:#8fd9ae;border-radius:14px;padding:4px 10px;font-family:var(--body);font-size:12.5px;cursor:pointer;text-align:left}
  .askchips button:hover{border-color:#2FD27A;color:#D6FFE6}
  .ailabel{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--mute)}
  .ailabel i{width:6px;height:6px;border-radius:50%;background:#2FD27A;display:inline-block}
  #tabbar{display:none}
  .rtoggle{display:none}
  .dlrow:hover{background:color-mix(in srgb,var(--line2) 45%,transparent)}
  @media (pointer:coarse){
    .btn{min-height:40px}.btn.sm,.btn.x{min-height:36px}
    .chipbtn,.mmchip,.tbtn{min-height:36px}
    .chk{width:22px;height:22px;position:relative}
    .chk::after,.btn.x::after{content:'';position:absolute;inset:-10px}
    .btn.x{position:relative}
    .kchip,.foldhd,select.in,[data-act="bodyEnergy"]{min-height:40px}
    [data-act="bodyEnergy"]{min-width:40px}
    #readerNav .rbar{height:16px}
    .askchips button{min-height:36px}
    #main input[type=checkbox]:not(.chk){width:20px;height:20px;flex:none}
    #main label:has(>input[type=checkbox]){min-height:36px}
    #main a.meta,#main a:not([class]),.row>.lnk,div.lnk,.btitle{position:relative}
    #main a.meta::after,#main a:not([class])::after,.row>.lnk::after,div.lnk::after,.btitle::after{content:'';position:absolute;inset:-9px -8px}
  }
  @media (max-width:760px){
    .in,input,select,textarea,#pal input{font-size:16px!important}
    #side nav{display:none}
    body.navopen #side nav{display:flex;flex-direction:column;position:fixed;left:0;right:0;bottom:calc(58px + env(safe-area-inset-bottom,0px));max-height:70dvh;overflow:auto;z-index:58;background:var(--bg2);border-top:1px solid var(--line);padding:8px 10px 12px;gap:4px;box-shadow:0 -12px 40px rgba(0,0,0,.25)}
    body.navopen #side nav a{min-height:44px;align-items:center}
    body.navopen #side .grp{display:flex}
    #tabbar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:59;background:var(--bg2);border-top:1px solid var(--line);padding:0 4px env(safe-area-inset-bottom,0px)}
    #tabbar a{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:56px;color:var(--mute);text-decoration:none;font-family:var(--mono);font-size:12px;letter-spacing:.02em;text-transform:uppercase;border:0;background:transparent}
    #tabbar a b{font-family:var(--display);font-size:20px;line-height:1;font-weight:800;color:inherit}
    #tabbar a.on{color:var(--accent)}
    #main{padding-bottom:calc(84px + env(safe-area-inset-bottom,0px))}
    .sazedfab{bottom:calc(70px + env(safe-area-inset-bottom,0px))}
    .sazedpop{bottom:calc(128px + env(safe-area-inset-bottom,0px))}
    .toast{bottom:calc(76px + env(safe-area-inset-bottom,0px))}
    .toast.undo{bottom:calc(124px + env(safe-area-inset-bottom,0px))}
    .footlinks a[data-act="fullscreen"]{display:none}
    .rtoggle{display:inline-flex}
    .rtools:not(.open){display:none!important}
    .fchips{flex-wrap:wrap;overflow:hidden}
    .tbl.subtbl,.tbl.subtbl tbody{display:block}.tbl.subtbl thead{display:none}
    .tbl.subtbl tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px 12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line2)}
    .tbl.subtbl td{display:block;padding:0;border:0;min-width:0}
    .tbl.subtbl td:first-child{grid-column:1/-1}
    .tbl.subtbl td:nth-child(5){justify-self:end}
    .tbl.subtbl td:nth-child(4):not(:empty)::before{content:'used ';font-family:var(--mono);font-size:12px;color:var(--mute)}
  }`;
  const st = document.createElement('style'); st.id = 'polish-css'; st.textContent = css; document.body.appendChild(st);

  /* ---------- layout pass (10 Dec 2026): phone and tall-screen crowding. Readability first, same look. ---------- */
  const css2 = `
  /* tables that do not fit their box are shown as labelled blocks (class set by stackTables below) */
  table.tbl.stk,table.tbl.stk tbody{display:block}
  table.tbl.stk thead{display:none}
  .twrap:has(>table.stk){overflow:visible}
  table.tbl.stk tr{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:6px 12px;padding:10px 0;border-bottom:1px solid var(--line2)}
  table.tbl.stk tr:last-child{border-bottom:0}
  table.tbl.stk td{display:block;padding:0;border:0;min-width:0!important;overflow-wrap:anywhere}
  table.tbl.stk td:empty{display:none}
  table.tbl.stk td[data-th]::before{content:attr(data-th);display:block;font-family:var(--mono);font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:var(--mute)}
  table.tbl.stk td.stkwide{grid-column:1/-1}
  table.tbl.stk td.stkend{grid-column:1/-1;justify-self:end}
  table.tbl.subtbl.stk,table.tbl.subtbl.stk tbody{display:block}
  table.tbl.subtbl.stk tr{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center}
  table.tbl.subtbl.stk td:first-child{grid-column:1/-1}
  table.tbl.subtbl.stk td:nth-child(4):not(:empty)::before{content:'used ';font-family:var(--mono);font-size:12px;color:var(--mute)}
  table.tbl.subtbl.stk td:nth-child(5){justify-self:end}
  /* reading rows in a narrow box: the title gets the whole line, the buttons sit under it (class set by stackRows below) */
  .row.rstack{flex-wrap:wrap;row-gap:6px}
  .row.rstack>.t{order:-2;flex:1 1 100%;-webkit-line-clamp:4}
  .row.rstack:has(>.t+.meta)>.t{flex-basis:70%}
  .row.rstack>.t+.meta{order:-1;margin-left:auto;align-self:flex-start;padding-top:3px;white-space:nowrap}
  .row.rstack>.btn.sm{margin-right:auto}
  /* week as a day list (phones) */
  .wkagenda{display:flex;flex-direction:column;gap:10px}
  .wkday{border:1px solid var(--line2);border-radius:6px;background:var(--bg2);padding:10px 12px}
  .wkday.today{border-color:var(--accent);box-shadow:inset 3px 0 0 var(--accent)}
  .wkday.past{background:transparent;border-style:dashed}
  .wkday h3{margin:0 0 6px;font:600 15px/1.3 var(--body);display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px}
  .wkday h3 span{font:400 13px var(--mono);color:var(--mute)}
  .wkday h3 i{font:500 12px var(--mono);font-style:normal;text-transform:uppercase;letter-spacing:.06em;color:var(--accent)}
  .wkday h3 em{font:400 12.5px var(--body);font-style:normal;color:var(--mute);flex-basis:100%}
  .wkev{display:grid;grid-template-columns:96px minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 0 8px 10px;border-top:1px solid var(--line2);border-left:3px solid var(--line2)}
  .wkev.uni{border-left-color:var(--z-uni)}.wkev.work{border-left-color:var(--z-work)}.wkev.life{border-left-color:var(--z-life)}.wkev.money{border-left-color:var(--z-money)}
  .wkev.conflict{outline:2px solid var(--warn);outline-offset:-1px}
  .wkev .mono{font-size:13px;white-space:nowrap}
  .wkev .wt{min-width:0;overflow-wrap:anywhere}.wkev .wt b{display:block;font-weight:600;font-size:14.5px;line-height:1.3}.wkev .wt .meta{display:block}
  .wkdl{padding:6px 0;border-top:1px solid var(--line2);color:var(--accent);font-weight:600;font-size:14px;overflow-wrap:anywhere}
  .wkfree{padding:4px 0 2px}
  /* tall screen: habit history squares use the room the card has */
  :root[data-tall] .hgrid{grid-template-rows:repeat(7,21px);grid-auto-columns:21px;gap:4px}
  :root[data-tall] .hgrid button{width:21px;height:21px;border-radius:4px}
  @media (pointer:coarse){
    .fsw{position:relative}.fsw::after{content:'';position:absolute;inset:-10px -4px}
    .bchk::before{content:'';position:absolute;inset:-10px}
  }
  @media (max-width:760px){
    /* header: name, date and theme switch share one row, so every screen starts about 60px higher */
    #side{display:flex;flex-direction:row;flex-wrap:wrap;align-items:center}
    #side .brand{flex:1 1 0;min-width:0;border-bottom:0;flex-direction:column;align-items:flex-start;gap:1px;padding:10px 8px 9px 12px}
    #side .brand #brandmeta{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
    #brandmeta .bmtag{display:none}
    #side .foot{flex:none;border-top:0;padding:0 12px 0 0;background:transparent;gap:10px}
    #side .foot .tswitch{width:auto}
    #side .foot .tbtn{flex:none;min-width:38px;font-size:15px;padding:5px 0}
    #side .foot .tbtn span{display:none}
    #side .foot .footlinks{font-size:17px}
    @media (max-width:360px){.wkev{grid-template-columns:minmax(0,1fr) auto}.wkev>.mono{grid-column:1/-1;margin-bottom:-6px}}
    /* task rows: title on its own line, then time, date, area and the buttons */
    .row:has(>[data-act="taskToggle"]){position:relative;padding-left:34px;row-gap:2px;column-gap:10px;align-items:center}
    .row:has(>[data-act="taskToggle"])>[data-act="taskToggle"]{position:absolute;left:0;top:11px}
    .row:has(>[data-act="taskToggle"])>.t{flex:1 1 100%}
    .row:has(>[data-act="taskToggle"])>.chk.star{margin-left:auto}
    .row.done:has(>[data-act="taskToggle"])>.btn.x{margin-left:auto}
    /* reference list: the whole reference is readable, the buttons sit under it */
    .row:has(>[data-act="citeCopy"])>.t{flex:1 1 100%;display:block;-webkit-line-clamp:unset;overflow:visible}
    .row:has(>[data-act="citeCopy"])>[data-act="citeCopy"]{margin-left:auto}
    /* deadline countdown: the title gets the width, the area tag moves under it */
    .dlrow{display:grid!important;grid-template-columns:60px minmax(0,1fr) auto;gap:2px 10px!important;align-items:start!important;padding:6px 0;border-bottom:1px solid var(--line2)}
    .dlrow>.num{grid-row:1 / span 2;width:auto!important;font-size:32px!important;line-height:1.05}
    .dlrow>.tag{grid-column:2;grid-row:2;justify-self:start}
    .dlrow>.btn.x{grid-column:3;grid-row:1}
    /* year in pixels: the whole year fits the card */
    .pixels{grid-template-rows:repeat(7,auto);grid-auto-columns:minmax(0,1fr);gap:1px;overflow:visible}
    .pixels i{width:auto;height:auto;aspect-ratio:1;border-radius:1px}
    /* habit history: the last 12 weeks with squares a finger can hit */
    .hgrid{grid-template-rows:repeat(7,auto);grid-auto-columns:minmax(0,1fr);overflow:visible}
    .hgrid button{width:auto;height:auto;aspect-ratio:1;border-radius:4px}
    .hgrid button:nth-child(-n+28){display:none}
    /* mind map field chips: wrap, no sideways strip */
    .mmchips{flex-wrap:wrap;overflow:visible}
    .mmchips>*{flex:0 1 auto}
    /* world map key: readable on its own strip under the map */
    .wmlegend{background:var(--bg2);color:var(--ink)}
    /* wardrobe: a card without a picture does not hold a full square of grey */
    #main a[style*="aspect-ratio:1"]:not(:has(img)){aspect-ratio:auto!important}
  }`;
  const st2 = document.createElement('style'); st2.id = 'layout-css'; st2.textContent = css2; document.body.appendChild(st2);

  /* a table wider than its box becomes labelled blocks; a reading row in a narrow box puts its title first */
  function stackTables() {
    document.querySelectorAll('#main .twrap > table.tbl, #detail .twrap > table.tbl').forEach(t => {
      t.classList.remove('stk'); const wrap = t.parentNode;
      if (wrap.scrollWidth <= wrap.clientWidth + 2) return;
      if (t.classList.contains('subtbl')) { t.classList.add('stk'); return; }
      if (!t.tHead || !t.tHead.rows[0] || !t.tBodies[0]) return;
      const heads = [...t.tHead.rows[0].cells].map(c => c.textContent.trim());
      [...t.tBodies[0].rows].forEach(r => [...r.cells].forEach((c, i) => {
        if (heads[i]) c.setAttribute('data-th', heads[i]); else c.removeAttribute('data-th');
        c.classList.toggle('stkwide', !!heads[i] && (c.textContent.trim().length > 26 || !!c.querySelector('input,select,textarea')));
        c.classList.toggle('stkend', !heads[i]);
      }));
      t.classList.add('stk');
    });
  }
  function stackRows() {
    document.querySelectorAll('#main .row').forEach(r => { if (!r.querySelector(':scope > [data-act="readMark"]')) return; r.classList.remove('rstack'); if (r.clientWidth && r.clientWidth < 600) r.classList.add('rstack'); });
  }
  function fitLayout() { try { stackTables(); stackRows(); } catch (e) { console.warn(e); } }
  KV.hooks.afterRender.push(fitLayout);
  let fitTimer = 0; window.addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(fitLayout, 120); });

  /* ---------- phone tab bar: the four places you go most, plus everything else ---------- */
  const TABS = [['today', 'Today', 'T'], ['tasks', 'Tasks', '✓'], ['readings', 'Read', 'R'], ['ideas', 'Ideas', 'I']];
  const bar = document.createElement('nav'); bar.id = 'tabbar'; bar.setAttribute('aria-label', 'Main');
  document.body.appendChild(bar);
  function paintBar() {
    const v = KV.view;
    bar.innerHTML = TABS.filter(([id]) => KV.views[id]).map(([id, label, glyph]) => `<a href="#${id}" class="${v === id && !document.body.classList.contains('navopen') ? 'on' : ''}"><b>${E(glyph)}</b>${E(label)}</a>`).join('')
      + `<a href="#" data-act="navMore" class="${document.body.classList.contains('navopen') || !TABS.some(t => t[0] === v) ? 'on' : ''}"><b>≡</b>More</a>`;
  }
  KV.actions.navMore = () => { document.body.classList.toggle('navopen'); paintBar(); };
  window.addEventListener('hashchange', () => { document.body.classList.remove('navopen'); });
  document.addEventListener('click', e => { const path = e.composedPath ? e.composedPath() : []; if (document.body.classList.contains('navopen') && !path.some(n => n === bar || (n.id === 'side'))) { document.body.classList.remove('navopen'); paintBar(); } });

  /* ---------- phone: filter chips (Ideas) wrap to three rows with a "more" button instead of one long sideways line ---------- */
  const chipsOpen = {};
  function foldChips() {
    const phone = window.matchMedia('(max-width:760px)').matches;
    document.querySelectorAll('#main .fchips').forEach((box, i) => {
      const old = box.nextElementSibling && box.nextElementSibling.classList.contains('fmore') ? box.nextElementSibling : null;
      box.style.maxHeight = '';
      const kids = [...box.children], tops = [...new Set(kids.map(k => k.offsetTop))].sort((a, b) => a - b);
      if (!phone || tops.length <= 3) { if (old) old.remove(); return; }
      const key = KV.view + ':' + i, hidden = kids.filter(k => k.offsetTop >= tops[3]);
      const open = !!chipsOpen[key] || hidden.some(k => k.classList.contains('btn') && !k.classList.contains('ghost'));   // never hide the chip that is switched on
      if (!open) box.style.maxHeight = (tops[3] - tops[0] - 4) + 'px';
      const b = old || document.createElement('button'); b.type = 'button'; b.className = 'btn sm ghost fmore'; b.style.alignSelf = 'flex-start';
      b.textContent = open ? 'fewer' : 'more (' + hidden.length + ')'; b.setAttribute('aria-expanded', open ? 'true' : 'false');
      b.onclick = () => { chipsOpen[key] = !open; foldChips(); };
      if (!old) box.insertAdjacentElement('afterend', b);
    });
  }
  window.addEventListener('resize', () => foldChips());

  /* ---------- Sazed: suggested prompts so the box is never blank ---------- */
  const PROMPTS = {
    today: ['What should I do first today?', 'Plan my next three hours', 'What is due this week?'],
    week: ['Where is my week overloaded?', 'Find two free study blocks'],
    tasks: ['Which three tasks matter most today?', 'What can I drop or postpone?'],
    readings: ['Which reading should I do tonight?', 'Quiz me on my last reading'],
    seminars: ['What do I need for the next seminar?'],
    deadlines: ['What is the next deadline I am behind on?'],
    ideas: ['Connect today\'s idea to my courses', 'Give me a counter-argument to today\'s idea'],
    mindmap: ['Which ideas should I connect next?'],
    world: ['Which elections this month matter for the EU?', 'What changed in the conflicts this week?'],
    finances: ['Which subscriptions could I cut?'],
    desk: ['Summarise my watchlist risks'],
    kitchen: ['Plan three dinners from what I have'],
    _: ['What should I do first today?', 'What is due this week?']
  };
  function addChips() {
    ['askq', 'askq2'].forEach(id => {
      const q = document.getElementById(id); if (!q) return; const old = q.parentNode.querySelector('.askchips'); if (old && old.dataset.view === KV.view) return; if (old) old.remove();
      const list = PROMPTS[KV.view] || PROMPTS._;
      const box = document.createElement('div'); box.className = 'askchips'; box.dataset.view = KV.view;
      box.innerHTML = list.map(p => `<button type="button" data-prompt="${E(p)}">${E(p)}</button>`).join('');
      box.addEventListener('click', e => { const b = e.target.closest('button[data-prompt]'); if (!b) return; q.value = b.dataset.prompt; q.focus(); const go = q.closest('.body') && q.closest('.body').querySelector('[data-act="ask"]'); if (go) go.click(); });
      q.insertAdjacentElement('afterend', box);
    });
  }
  // the floating Sazed pop-up is built outside #main, so watch for it too
  new MutationObserver(() => addChips()).observe(document.body, { childList: true, subtree: false });

  KV.hooks.afterRender.push(() => { paintBar(); addChips(); foldChips(); });
  paintBar();
})(window.KV);
