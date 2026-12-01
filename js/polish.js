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
  @media (pointer:coarse){
    .btn{min-height:40px}.btn.sm,.btn.x{min-height:36px}
    .chipbtn,.mmchip,.tbtn{min-height:36px}
    .chk{width:22px;height:22px;position:relative}
    .chk::after,.btn.x::after{content:'';position:absolute;inset:-10px}
    .btn.x{position:relative}
  }
  @media (max-width:760px){
    .in,input,select,textarea,#pal input{font-size:16px!important}
    #side nav{display:none}
    body.navopen #side nav{display:flex;flex-direction:column;position:fixed;left:0;right:0;bottom:calc(58px + env(safe-area-inset-bottom,0px));max-height:70dvh;overflow:auto;z-index:58;background:var(--bg2);border-top:1px solid var(--line);padding:8px 10px 12px;gap:4px;box-shadow:0 -12px 40px rgba(0,0,0,.25)}
    body.navopen #side nav a{min-height:44px;align-items:center}
    body.navopen #side .grp{display:flex}
    #tabbar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:59;background:var(--bg2);border-top:1px solid var(--line);padding:0 4px env(safe-area-inset-bottom,0px)}
    #tabbar a{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:56px;color:var(--mute);text-decoration:none;font-family:var(--mono);font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;border:0;background:transparent}
    #tabbar a b{font-family:var(--display);font-size:20px;line-height:1;font-weight:800;color:inherit}
    #tabbar a.on{color:var(--accent)}
    #main{padding-bottom:calc(84px + env(safe-area-inset-bottom,0px))}
    .sazedfab{bottom:calc(70px + env(safe-area-inset-bottom,0px))}
    .sazedpop{bottom:calc(128px + env(safe-area-inset-bottom,0px))}
    .toast{bottom:calc(76px + env(safe-area-inset-bottom,0px))}
    .toast.undo{bottom:calc(124px + env(safe-area-inset-bottom,0px))}
  }`;
  const st = document.createElement('style'); st.id = 'polish-css'; st.textContent = css; document.body.appendChild(st);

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

  KV.hooks.afterRender.push(() => { paintBar(); addChips(); });
  paintBar();
})(window.KV);
