/* Venture - THINK: Ideas library + idea of the day, 3D mind map, world map (conflicts + elections) */
(function (KV) {
  const E = KV.esc;
  const today = () => KV.today();
  /* one line saying what an idea was checked against: an academic book or article (kind 'academic'), or an older reference-work check */
  const chk = i => { const c = i.checked || {}; const a = `<a href="${E(c.url)}" target="_blank" rel="noopener">${E((c.kind === 'academic' && c.apa) || c.name || 'a source')} ↗</a>`; return c.kind === 'academic' ? `${c.primary ? 'Checked against the work itself' : 'Academic source'}: ${a} · reference confirmed in OpenAlex on ${E(c.on || '')}` : `Citation and core claims checked against ${a} on ${E(c.on || '')}`; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const isDark = () => { const t = document.documentElement.getAttribute('data-theme'); return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
  const hashStr = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rand = seed => { let a = hashStr(seed) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  /* ---------- fields + helpers ---------- */
  const isl = (r, deg, y) => [Math.round(Math.cos(deg * Math.PI / 180) * r), y, Math.round(Math.sin(deg * Math.PI / 180) * r)];
  const FIELDS = {
    ethics: { label: 'Ethics', c: ['#A04058', '#DC8298'] },
    'political-theory': { label: 'Political theory', c: ['#2F62B0', '#7EA6F2'] },
    democracy: { label: 'Democracy + regimes', c: ['#7A4FB0', '#B79AF0'] },
    ir: { label: 'IR + justice', c: ['#1C7D65', '#4FD1AA'] },
    policy: { label: 'Public policy', c: ['#243D7D', '#6B85CB'] },
    gender: { label: 'Gender + power', c: ['#B83C76', '#F08ABA'] },
    china: { label: 'China + East Asia', c: ['#417A9D', '#81B1DA'] },
    method: { label: 'Method + meaning', c: ['#4E7180', '#9BC3D3'] },
    // separate maps: each sits apart from the core sphere, in the space around and behind it as seen from the opening view, with its own anchor
    econ: { label: 'Economics', c: ['#5F7F1C', '#B9D66A'], map: 'econ', at: isl(1120, 65, -330) },
    knowledge: { label: 'Knowledge + science', c: ['#0E7F9C', '#5FD0EA'], map: 'knowledge', at: isl(1120, 20, 330) },
    media: { label: 'Persuasion + media', c: ['#8B3FA8', '#D79AF0'], map: 'media', at: isl(1120, 245, -330) },
    strategy: { label: 'Strategy + decisions', c: ['#48576C', '#8FA0BD'], map: 'strategy', at: isl(1120, 155, -330) },
    mind: { label: 'Mind + self', c: ['#4B4FC4', '#9EA2F5'], map: 'mind', at: isl(1120, 110, 330) },
    language: { label: 'Language + logic', c: ['#1F8A7A', '#62D9C4'], map: 'language', at: isl(1120, 200, 330) },
    metaphysics: { label: 'Being + time', c: ['#2E6F8E', '#7CC4E8'], map: 'metaphysics', at: isl(1120, 290, 330) },
    existential: { label: 'Existence', c: ['#8E2F3F', '#F07F92'], map: 'existential', at: isl(720, 65, 520) },
    faith: { label: 'Faith + reason', c: ['#38447E', '#8690CC'], map: 'faith', at: isl(720, 185, 520) },
    aesthetics: { label: 'Art + film', c: ['#B0528F', '#F2A0D4'], map: 'aesthetics', at: isl(720, 305, 520) },
    law: { label: 'Law + justice', c: ['#3A5A78', '#8FB4D9'], map: 'law', at: isl(1120, 335, -330) },
    critical: { label: 'Power + critique', c: ['#913D52', '#E9819B'], map: 'critical', at: isl(720, 20, -520) },
    society: { label: 'Society + modernity', c: ['#3F7D3A', '#8FD488'], map: 'society', at: isl(720, 140, -520) },
    india: { label: 'India + Buddhism', c: ['#40669E', '#81A2DA'], map: 'india', at: isl(720, 260, -520) }
  };
  /* lenses: a second way to colour the same map, by the tradition an idea belongs to */
  const LENSES = {
    wittgenstein: { label: 'Wittgensteinian', c: ['#0E7F9C', '#5FD0EA'], blurb: 'Meaning is use. Look at the practice, the language game, the form of life.' },
    foucault: { label: 'Foucauldian', c: ['#913D52', '#E9819B'], blurb: 'Power produces subjects and knowledge. Ask how a truth became sayable.' },
    nietzsche: { label: 'Nietzschean', c: ['#7A4FB0', '#B79AF0'], blurb: 'Values have a history and a psychology. Whose life does this morality serve?' },
    marx: { label: 'Marxian', c: ['#417A9D', '#81B1DA'], blurb: 'Material conditions and class shape ideas. Who owns, who works, who benefits?' },
    aristotle: { label: 'Aristotelian', c: ['#5F7F1C', '#B9D66A'], blurb: 'Things have ends. Character and practical judgement matter more than rules.' },
    hegel: { label: 'Hegelian', c: ['#4B4FC4', '#9EA2F5'], blurb: 'Freedom and selfhood are won through recognition, conflict and history.' },
    weber: { label: 'Weberian', c: ['#4E7180', '#9BC3D3'], blurb: 'Rationalisation, legitimacy, and the meaning people give their own action.' },
    arendt: { label: 'Arendtian', c: ['#B83C76', '#F08ABA'], blurb: 'Politics is acting and speaking among equals. Thoughtlessness is the danger.' },
    rawls: { label: 'Rawlsian', c: ['#2F62B0', '#7EA6F2'], blurb: 'Justice as fairness: principles that free and equal people could all accept.' },
    stoic: { label: 'Socratic + Stoic', c: ['#48576C', '#8FA0BD'], blurb: 'Examine your life. Govern your judgements, not the world.' },
    hume: { label: 'Humean', c: ['#243D7D', '#6B85CB'], blurb: 'Sceptical empiricism: habit, sentiment and convention do more than reason.' },
    machiavelli: { label: 'Machiavellian', c: ['#1C7D65', '#4FD1AA'], blurb: 'Politics as it is: power, necessity and appearances.' }
  };
  const LK = Object.keys(LENSES); const TIERW = { c: 0, k: 1, x: 2 }; const TIERN = { c: 'core', k: 'kin', x: 'foil' };
  const lcol = k => LENSES[k].c[isDark() ? 1 : 0];
  let LDATA = null; // { lens: { ideaId: [tier, why] } } from data/ideas/lens-members.json; a doc's own `lenses` field wins
  const lensOf = id => { const out = []; const doc = (KV.S.col.ideas || {})[id] || {}; LK.forEach(k => { const m = (doc.lenses && doc.lenses[k]) || ((LDATA || window.VA_LENSES) && (LDATA || window.VA_LENSES)[k] && (LDATA || window.VA_LENSES)[k][id]); if (m) out.push({ k, tier: TIERW[m[0]] != null ? m[0] : 'k', why: m[1] || '', basis: m[2] || '', src: m[4] ? { name: m[3] || '', url: m[4] } : null }); }); return out.sort((a, b) => TIERW[a.tier] - TIERW[b.tier]); };
  const lensLine = id => { const L = lensOf(id); return L.length ? `<div class="ltags">${L.map(l => `<button class="ltag ${l.tier}" data-act="mmLens" data-v="${l.k}" style="--lc:${lcol(l.k)}" title="${E(l.why)}">${E(LENSES[l.k].label)} · ${TIERN[l.tier]}</button>`).join('')}</div>` : ''; };
  /* the tags plus, in plain sight, why each lens claims the idea and what that rests on */
  const lensBlock = id => { const L = lensOf(id).filter(l => l.why || l.basis); return lensLine(id) + (L.length ? `<div class="lwhys">${L.map(l => `<div class="meta lwhy"><b style="color:var(--ink)">${E(LENSES[l.k].label)} · ${TIERN[l.tier]}</b>${btag(l.basis, LBASIS)}${l.why ? `<div>${E(l.why)}</div>` : ''}${srcLine(l.src)}</div>`).join('')}</div>` : ''); };
  const FKEYS = Object.keys(FIELDS);
  const mapOf = f => (FIELDS[f] && FIELDS[f].map) || 'core';
  const hasField = f => typeof f === 'string' && Object.prototype.hasOwnProperty.call(FIELDS, f);
  const fieldOf = i => hasField(i && i.field) ? i.field : 'method';
  const fcol = f => (hasField(f) ? FIELDS[f] : FIELDS.method).c[isDark() ? 1 : 0];
  const ftxt = f => KV.readable ? KV.readable(fcol(f)) : fcol(f); // field colour as text: darkened on the light paper so it reads
  const ORIGIN = { reading: 'from your readings', classic: 'classic', daily: 'daily drop' };
  const LEVEL = { war: 4, major: 3, ongoing: 2, tension: 1 };
  const LVLABEL = { war: 'War', major: 'Major conflict', ongoing: 'Ongoing conflict', tension: 'Tension / unrest' };

  const ideas = () => KV.list('ideas').filter(i => i && i.title);
  const idea = id => KV.get('ideas', id);
  const linkKey = (a, b) => a < b ? `${a}__${b}` : `${b}__${a}`;
  // suggested links live on each idea (idea.links: [{to,type,why}]); the 'links' collection only stores decisions (kept/dropped) and his own links
  let dlCache = { ideas: null, out: {} };
  const derivedLinks = () => { const col = KV.S.col.ideas || {}; if (dlCache.ideas === col && dlCache.rev === KV.rev) return dlCache.out; const out = {};
    Object.entries(col).forEach(([id, d]) => { (Array.isArray(d && d.links) ? d.links : []).forEach(l => { if (!l || !l.to || l.to === id || !col[l.to]) return; const key = linkKey(id, l.to); if (out[key]) { const o = out[key]; if (BW[l.basis] != null && (BW[o.basis] == null || BW[l.basis] < BW[o.basis])) o.basis = l.basis; if (!o.src && l.src && l.src.url) o.src = l.src; return; } const [a, b] = id < l.to ? [id, l.to] : [l.to, id]; out[key] = { id: key, a, b, type: l.type || 'parallels', why: l.why || '', status: 'suggested', by: 'sazed', from: id, basis: l.basis || '', src: l.src && l.src.url ? l.src : null }; }); });
    dlCache = { ideas: col, out, rev: KV.rev }; return out; };
  KV.linkOf = key => KV.S.col.links[key] || derivedLinks()[key] || null;
  const allLinks = () => { const stored = KV.S.col.links || {}; const m = Object.assign({}, derivedLinks()); Object.entries(stored).forEach(([k, l]) => { m[k] = Object.assign({ id: k }, m[k] || {}, l); }); return Object.values(m).filter(l => l.a && l.b && KV.S.col.ideas[l.a] && KV.S.col.ideas[l.b]); };
  const lrank = l => l.status !== 'suggested' ? -1 : (BW[l.basis] != null ? BW[l.basis] : 2.5);
  const linksOf = id => allLinks().filter(l => l.status !== 'rejected' && (l.a === id || l.b === id) && shown(l)).sort((x, y) => lrank(x) - lrank(y));
  const otherEnd = (l, id) => l.a === id ? l.b : l.a;
  const LTYPE = { 'builds-on': 'builds on', critiques: 'critiques', parallels: 'parallels', tension: 'in tension with', applies: 'applies' };
  /* what a link rests on: t = the works themselves, l = the scholarship, o = the assistant's own comparison, w = loose. Lens memberships: c own idea, d direct tie, s sourced, f foil, p parallel only */
  const BW = { t: 0, l: 1, o: 2, w: 3 };
  const BASIS = { t: ['in the texts', 'One work cites, answers, extends or criticises the other, or both are by the same author.'], l: ['in the scholarship', 'Scholars draw this comparison. The two works do not cite each other.'], o: ["%A's comparison", 'A comparison drawn by %A. Reasonable, but no source makes it: keep it or drop it.'], w: ['loose', 'A thin link. Off the map unless you turn loose links on. Drop it if it does not earn its place.'] };
  const LBASIS = { c: ['own idea', "The thinker's own work."], d: ['direct tie', 'Cites, extends, applies or answers the thinker in the text itself.'], s: ['sourced', 'A published study makes this reading.'], f: ['foil', 'What the lens argues against.'], p: ['parallel', 'A resemblance only. No line of descent from the thinker.'] };
  const btag = (b, T) => T[b] ? `<span class="lbas ${b}" title="${E(T[b][1].replace(/%A/g, KV.names.assistant))}">${E(T[b][0].replace(/%A/g, KV.names.assistant))}</span>` : '';
  const srcLine = s => s && s.url ? `<div class="meta lsrc">Source: <a href="${E(s.url)}" target="_blank" rel="noopener">${E(s.name || s.url)} ↗</a></div>` : '';
  let linkDepth = +KV.lsGet('mmDepth', 1); if (!(linkDepth >= 0 && linkDepth <= 2)) linkDepth = 1; // 0 documented only, 1 + comparisons, 2 + loose
  const shown = l => l.status !== 'suggested' || !l.basis || BW[l.basis] == null || BW[l.basis] <= 1 + linkDepth; // kept, own and ungraded links always show
  const hiddenOf = id => allLinks().filter(l => l.status !== 'rejected' && (l.a === id || l.b === id) && !shown(l)).length;
  const moreLinks = id => { const n = hiddenOf(id); return n ? `<div class="meta" style="padding-top:6px">${n} weaker link${n === 1 ? '' : 's'} hidden (${linkDepth ? 'loose' : 'comparisons and loose'}) · <a href="#" data-act="linkDepth" data-v="2">show</a></div>` : (linkDepth === 2 ? `<div class="meta" style="padding-top:6px"><a href="#" data-act="linkDepth" data-v="1">hide loose links</a></div>` : ''); };
  KV.actions.linkDepth = el => { const v = el && el.dataset ? el.dataset.v : null; linkDepth = v != null && v !== '' ? +v : (linkDepth + 1) % 3; KV.lsSet('mmDepth', linkDepth); KV.render(); };

  // APA in-text citation from the stored APA reference
  function authorsOf(i) {
    const apa = (i.source && i.source.apa) || ''; const m = apa.match(/^(.*?)\s*\((\d{4}[a-z]?|n\.d\.)/);
    let names = []; if (m) names = m[1].split(/,\s*(?:&\s*)?|\s+&\s+/).map(s => s.trim()).filter(t => t && !/^([A-Z][a-z]?\.\s?-?)+$/.test(t) && !/^&$/.test(t));
    if (!names.length) names = [String(i.thinker || 'Unknown').split(/\s+/).pop()];
    const year = m ? m[2] : (i.year || 'n.d.');
    const who = names.length === 1 ? names[0] : names.length === 2 ? `${names[0]} & ${names[1]}` : `${names[0]} et al.`;
    return { who, year };
  }
  const inText = (i, page) => { const a = authorsOf(i); return `(${a.who}, ${a.year}${page ? ', ' + page : ''})`; };
  const quoteWithCite = (i, q) => `"${q.text}" ${inText(i, q.page)}`;

  function findReading(i) {
    const rs = KV.list('readings').filter(r => r.url); if (!rs.length) return null;
    const file = ((i.source && i.source.file) || '').split('/').pop().replace(/\.(pdf|docx)$/i, '').toLowerCase();
    const sur = String(i.thinker || '').split(/[\s/]+/).filter(Boolean).map(s => s.toLowerCase());
    const tok = s => new Set(String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3));
    const ft = tok(file); let best = null, bs = 0;
    rs.forEach(r => { const tt = tok(r.title + ' ' + (r.url || '')); let s = 0; ft.forEach(w => { if (tt.has(w)) s++; }); if (sur.some(x => x.length > 3 && tt.has(x))) s += 1.5; if (s > bs) { bs = s; best = r; } });
    return bs >= 2.5 ? best : null;
  }

  /* ---------- idea of the day ---------- */
  KV.ideaOfDay = function () {
    const t0 = today(); const all = ideas(); if (!all.length) return null;
    const feat = all.filter(i => i.featuredOn === t0).sort(KV.by(i => i.addedAt || '', -1))[0]; if (feat) return feat;
    const d = KV.doc('ideas/daily'); if (d.date === t0 && KV.S.col.ideas[d.id]) return idea(d.id);
    if (!KV.dbGone && !(KV.loaded && KV.loaded['ideas/daily'] && KV.loaded['col:ideas'])) return null;
    if (!KV._pickingIdea) {
      KV._pickingIdea = true;
      setTimeout(() => {
        const d2 = KV.doc('ideas/daily'); if (d2.date === today() && KV.S.col.ideas[d2.id]) { KV._pickingIdea = false; return; }
        const pick = ideas().slice().sort(KV.by(i => (i.lastShown || '0000') + String(hashStr(i.id + t0)).padStart(10, '0')))[0];
        if (pick) { KV.setDoc('ideas/daily', { date: t0, id: pick.id }); const raw = Object.assign({}, KV.S.col.ideas[pick.id], { lastShown: t0 }); KV.save('ideas', pick.id, raw); }
        KV._pickingIdea = false;
      }, 60);
    }
    return null;
  };

  /* ---------- pieces ---------- */
  const fieldTag = f => `<span class="tag ftag" style="border-color:${ftxt(f)};color:${ftxt(f)}">${E((FIELDS[f] || FIELDS.method).label)}</span>`;
  const byline = i => `${E(i.thinker || '')}${i.year ? ' · ' + E(i.year) : ''}${i.course ? ' · ' + E(i.course) : ''}`;
  function quotesHtml(i, max) {
    return (i.quotes || []).slice(0, max || 9).map((q, k) => `<figure class="pq"><blockquote>${E(q.text)}</blockquote><figcaption class="meta">${E(inText(i, q.page))} <a href="#" data-act="ideaCopyQ" data-id="${E(i.id)}" data-k="${k}">copy</a></figcaption></figure>`).join('');
  }
  function connChips(i) {
    const ls = linksOf(i.id); if (!ls.length) return '<span class="meta">no connections yet</span>';
    return ls.map(l => { const o = KV.S.col.ideas[otherEnd(l, i.id)]; if (!o) return ''; return `<button class="chipbtn ${l.status === 'suggested' ? 'sug' : ''}" data-act="ideaOpen" data-id="${E(otherEnd(l, i.id))}" title="${E(l.why || '')}"><i style="background:${fcol(fieldOf(o))}"></i>${E(o.title)}</button>`; }).join('');
  }
  function actionsRow(i) {
    const r = findReading(i);
    return `<div class="ideaacts"><button class="btn sm" data-act="mmFocus" data-id="${E(i.id)}">open in mind map</button>${r ? `<button class="btn ghost sm" data-act="readOpen" data-id="${E(r.id)}">open the reading</button>` : ''}<button class="btn ghost sm" data-act="ideaFav" data-id="${E(i.id)}">${i.fav ? '★ saved' : '☆ save'}</button><button class="btn ghost sm" data-act="ideaOpen" data-id="${E(i.id)}">full idea</button></div>`;
  }

  function heroCard(i) {
    if (!i) return `<section class="card ihero"><div class="strip"><span>Idea of the day</span><b>${KV.fmtDate(new Date())}</b></div><div class="body"><div class="empty">${ideas().length ? 'Picking today\'s idea…' : 'No ideas yet. They arrive from your readings and a new one drops every day.'}</div></div></section>`;
    const f = fieldOf(i);
    return `<section class="card ihero" style="--fc:${fcol(f)}"><div class="strip"><span>Idea of the day</span><b>${i.origin === 'daily' ? 'new today · ' : ''}${KV.fmtDate(new Date())}</b></div>
      <div class="body">
        <div class="ihead"><div style="min-width:0">${fieldTag(f)} <span class="meta">${E(ORIGIN[i.origin] || '')}</span><h2 class="ititle">${E(i.title)}</h2><div class="meta">${byline(i)}</div></div></div>
        ${i.oneLiner ? `<p class="ione">${E(i.oneLiner)}</p>` : ''}
        <div class="igrid">
          <div class="stack" style="gap:10px;min-width:0"><p class="isum">${E(i.summary || '')}</p>
            ${(i.keyClaims || []).length ? `<div><div class="label">Key claims</div><ul class="iclaims">${i.keyClaims.map(c => `<li>${E(c)}</li>`).join('')}</ul></div>` : ''}
            ${(i.terms || []).length ? `<div class="iterms">${i.terms.map(t => `<span class="tag">${E(t)}</span>`).join('')}</div>` : ''}
            ${i.question ? `<div class="iq"><span class="label">Think with it</span><div>${E(i.question)}</div></div>` : ''}
          </div>
          <div class="stack" style="gap:10px;min-width:0">${quotesHtml(i, 3)}</div>
        </div>
        <div><div class="label" style="margin-bottom:6px">Connections</div><div class="chips">${connChips(i)}</div></div>
        ${actionsRow(i)}
        <form class="form" data-form="ideaNote"><input type="hidden" name="id" value="${E(i.id)}"><label class="full"><span>My note</span><textarea class="in" name="note" rows="2" placeholder="what you make of it, where it fits in an essay">${E(i.note || '')}</textarea></label><button class="btn sm" style="justify-self:start">Save note</button></form>
        <div class="ailabel"><i></i><span>${i.origin === 'mine' ? 'Your own entry' : ((i.quotes || []).length ? `Summary and links written by ${E(KV.names.assistant)}; quotes checked word for word against the source` : (i.checked && i.checked.url ? `Summary and links written by ${E(KV.names.assistant)}. ${chk(i)}; no quotes yet` : `Summary and links written by ${E(KV.names.assistant)} from general knowledge of the work, not checked against the text; no quotes yet`))}</span></div>${i.source && i.source.apa ? `<div class="meta">Source: ${E(i.source.apa)}</div>` : ''}
      </div></section>`;
  }

  /* ---------- library ---------- */
  KV.ideaFilter = KV.ideaFilter || { q: '', field: 'all', origin: 'all', course: 'all', sort: 'new', fav: false };
  const ERA = { ancient: 0, medieval: 0.5, 'early-modern': 1, modern: 2, contemporary: 3 };
  function filtered() {
    const F = KV.ideaFilter; let xs = ideas();
    if (F.field !== 'all') xs = xs.filter(i => fieldOf(i) === F.field);
    if (F.origin !== 'all') xs = xs.filter(i => (i.origin || 'reading') === F.origin);
    if (F.course !== 'all') xs = xs.filter(i => (i.course || '') === F.course);
    if (F.fav) xs = xs.filter(i => i.fav);
    if (F.lens && F.lens !== 'all') xs = xs.filter(i => lensOf(i.id).some(l => l.k === F.lens));
    if (F.q) { const q = F.q.toLowerCase(); xs = xs.filter(i => [i.title, i.thinker, i.oneLiner, i.summary, (i.tags || []).join(' '), (i.terms || []).join(' '), (i.quotes || []).map(x => x.text).join(' ')].join(' ').toLowerCase().includes(q)); }
    const s = { new: KV.by(i => (i.addedAt || '') + i.id, -1), az: KV.by(i => String(i.title).toLowerCase()), thinker: KV.by(i => String(i.thinker || '').split(/\s+/).pop().toLowerCase()), era: KV.by(i => (ERA[i.era] != null ? ERA[i.era] : 9) + String(i.year || '').padStart(5, '0')) }[F.sort] || KV.by(i => i.title);
    return xs.sort(s);
  }
  function cardHtml(i) {
    const f = fieldOf(i); const n = linksOf(i.id).length;
    return `<button class="icard" data-act="ideaOpen" data-id="${E(i.id)}" style="--fc:${fcol(f)}"><span class="ictop"><span class="label" style="color:${ftxt(f)}">${E((FIELDS[f] || {}).label || '')}</span>${i.fav ? '<span class="star">★</span>' : ''}</span><b>${E(i.title)}</b><span class="meta">${E(i.thinker || '')}${i.year ? ' · ' + E(i.year) : ''}</span>${i.oneLiner ? `<span class="icone">${E(i.oneLiner)}</span>` : ''}<span class="meta icfoot">${(i.quotes || []).length} quote${(i.quotes || []).length === 1 ? '' : 's'} · ${n} link${n === 1 ? '' : 's'}${i.origin === 'daily' ? ' · daily' : ''}</span></button>`;
  }
  KV.ideaShow = KV.ideaShow || 24;
  const gridHtml = () => { const xs = filtered(); if (!xs.length) return '<div class="empty" style="grid-column:1/-1">No ideas match.</div>'; const more = xs.length - KV.ideaShow; return xs.slice(0, KV.ideaShow).map(cardHtml).join('') + (more > 0 ? `<button class="btn ghost sm" data-act="ideaMore" style="grid-column:1/-1;justify-self:center">show ${more} more</button>` : ''); };

  KV.views.ideas = function () {
    const all = ideas(); const F = KV.ideaFilter; const hero = KV.ideaOfDay();
    const courses = [...new Set(all.map(i => i.course).filter(Boolean))].sort();
    const chip = (k, v, l, extra) => `<button class="btn sm ${F[k] === v ? '' : 'ghost'}" data-act="ideaF" data-k="${k}" data-v="${E(v)}">${extra || ''}${E(l)}</button>`;
    const counts = {}; all.forEach(i => { counts[fieldOf(i)] = (counts[fieldOf(i)] || 0) + 1; });
    const nLinks = allLinks().filter(l => l.status !== 'rejected').length, nSug = allLinks().filter(l => l.status === 'suggested').length;
    return `<div class="hdr"><div><div class="label">Think · ${all.length} ideas · ${nLinks} connections</div><div class="num big">IDE<b>AS</b></div></div><div class="meta" style="max-width:520px">A new idea every day, plus the big ideas from your readings with quotes and page numbers. ${nSug ? `<a href="#mindmap">${nSug} suggested connection${nSug === 1 ? '' : 's'}</a> waiting in the mind map.` : ''}</div></div>
    <div class="stack">
      ${heroCard(hero)}
      <section class="card"><div class="strip"><span>Library</span><b><span id="ideacount">${filtered().length}</span> shown</b></div><div class="body">
        <div class="ibar"><input class="in" id="ideaq" type="search" aria-label="Search ideas" placeholder="search ideas, thinkers, quotes" value="${E(F.q)}" autocomplete="off">
          <select class="in" aria-label="Sort ideas" data-change="ideaSort" style="width:auto"><option value="new" ${F.sort === 'new' ? 'selected' : ''}>newest</option><option value="az" ${F.sort === 'az' ? 'selected' : ''}>A to Z</option><option value="thinker" ${F.sort === 'thinker' ? 'selected' : ''}>thinker</option><option value="era" ${F.sort === 'era' ? 'selected' : ''}>era</option></select>
          ${courses.length ? `<select class="in" aria-label="Filter ideas by course" data-change="ideaCourse" style="width:auto;max-width:220px"><option value="all">all courses</option>${courses.map(c => `<option ${F.course === c ? 'selected' : ''}>${E(c)}</option>`).join('')}</select>` : ''}<select class="in" aria-label="Filter ideas by lens" data-change="ideaLens" style="width:auto" title="show only ideas a lens claims"><option value="all">any lens</option>${LK.map(k => `<option value="${k}" ${F.lens === k ? 'selected' : ''}>${E(LENSES[k].label)}</option>`).join('')}</select></div>
        <div class="chips fchips">${chip('field', 'all', 'all fields')}${FKEYS.filter(k => counts[k]).map(k => chip('field', k, `${FIELDS[k].label} ${counts[k]}`, `<i class="dot" style="background:${fcol(k)}"></i>`)).join('')}</div>
        <div class="chips fchips">${chip('origin', 'all', 'any origin')}${chip('origin', 'reading', 'from readings')}${chip('origin', 'classic', 'classics')}${chip('origin', 'daily', 'daily drops')}<button class="btn sm ${F.fav ? '' : 'ghost'}" data-act="ideaFav2">★ saved</button></div>
        <div class="igridlib" id="ideagrid">${gridHtml()}</div>
      </div></section>
      <section class="card ask"><div class="strip"><span>Ask ${E(KV.names.assistant)} for an idea</span><b>goes to Synod</b></div><div class="body"><form class="form" data-form="ideaAsk" style="grid-template-columns:1fr auto"><input class="in" name="q" aria-label="Ask about a thinker or an idea" placeholder="e.g. Hannah Arendt on the banality of evil, or something on small states" required><button class="btn">Ask</button></form><div class="meta">${E(KV.names.assistant)} adds it with a summary, real quotes and suggested connections.</div></div></section>
    </div>`;
  };
  document.addEventListener('input', e => {
    if (e.target.id !== 'ideaq') return; KV.ideaFilter.q = e.target.value;
    const g = document.getElementById('ideagrid'); if (g) g.innerHTML = gridHtml(); const c = document.getElementById('ideacount'); if (c) c.textContent = filtered().length;
  });
  KV.actions.ideaMore = () => { KV.ideaShow += 48; const g = document.getElementById('ideagrid'); if (g) g.innerHTML = gridHtml(); };
  KV.actions.ideaF = el => { KV.ideaFilter[el.dataset.k] = el.dataset.v; KV.render(true); };
  KV.actions.ideaFav2 = () => { KV.ideaFilter.fav = !KV.ideaFilter.fav; KV.render(true); };
  KV.actions.ideaLens = el => { KV.ideaFilter.lens = el.value; KV.render(true); };
  KV.actions.ideaSort = el => { KV.ideaFilter.sort = el.value; KV.render(true); };
  KV.actions.ideaCourse = el => { KV.ideaFilter.course = el.value; KV.render(true); };
  KV.actions.ideaOpen = el => { const id = el.dataset.id; const i = KV.S.col.ideas[id]; if (!i) return; if (!i.seen) KV.save('ideas', id, Object.assign({}, i, { seen: true })); KV.openDetail('idea', id); };
  KV.actions.ideaFav = el => { const i = KV.S.col.ideas[el.dataset.id]; if (i) KV.save('ideas', el.dataset.id, Object.assign({}, i, { fav: !i.fav })); };
  KV.actions.ideaCopyQ = async el => { const i = idea(el.dataset.id); const q = i && (i.quotes || [])[Number(el.dataset.k)]; if (!q) return; try { await navigator.clipboard.writeText(quoteWithCite(i, q)); KV.toast('Quote copied with citation'); } catch (e) { KV.toast('Clipboard refused here'); } };
  KV.actions.ideaCopyRef = async el => { const i = idea(el.dataset.id); if (!i || !i.source) return; try { await navigator.clipboard.writeText(i.source.apa || ''); KV.toast('Reference copied'); } catch (e) { KV.toast('Clipboard refused here'); } };
  KV.actions.mmFocus = el => { KV.closeDetail(); KV.go('mindmap', { focus: el.dataset.id }); };
  KV.forms.ideaNote = d => { const i = KV.S.col.ideas[d.id]; if (i) { KV.save('ideas', d.id, Object.assign({}, i, { note: (d.note || '').trim() })); KV.toast('Note saved'); } };
  KV.forms.ideaAsk = async d => { const q = (d.q || '').trim(); if (!q) return; const r = await KV.request(`add idea: ${q}\n\nContext: write it to the 'ideas' collection with a verbatim-quoted summary (origin "daily" not needed, use "classic" or "reading"), and add 3-5 suggested links to existing ideas in 'links'.`); KV.toast(r === 'sent' ? `${KV.names.assistant} is on it` : r === 'dup' ? 'Already asked in the last 30 min' : `Queued for ${KV.names.assistant}`); };

  KV.details.idea = id => {
    const i = idea(id); if (!i) return null; const f = fieldOf(i); const ls = linksOf(id);
    return `${KV.detailHead('Idea', fieldTag(f))}<div class="dbody">
      <div class="dtitle">${E(i.title)}</div><div class="meta">${byline(i)} · ${E(ORIGIN[i.origin] || '')}</div>
      ${i.oneLiner ? `<p class="ione" style="margin:0">${E(i.oneLiner)}</p>` : ''}
      ${actionsRow(i)}
      <div class="dtext" style="white-space:normal">${E(i.summary || '')}</div>
      ${lensBlock(i.id)}
      <div class="ailabel"><i></i><span>${i.origin === 'mine' ? 'Your own entry' : ((i.quotes || []).length ? `Written by ${E(KV.names.assistant)}; quotes checked word for word against the source` : (i.checked && i.checked.url ? `Written by ${E(KV.names.assistant)}. ${chk(i)}; no quotes yet` : `Written by ${E(KV.names.assistant)} from general knowledge of the work, not checked against the text; no quotes yet`))}</span></div>
      ${(i.keyClaims || []).length ? `<div><div class="label">Key claims</div><ul class="iclaims">${i.keyClaims.map(c => `<li>${E(c)}</li>`).join('')}</ul></div>` : ''}
      ${(i.quotes || []).length ? `<div><div class="label" style="margin-bottom:6px">Quotes</div>${quotesHtml(i)}</div>` : ''}
      ${(i.terms || []).length ? `<div><div class="label">Terms</div><div class="iterms">${i.terms.map(t => `<span class="tag">${E(t)}</span>`).join('')}</div></div>` : ''}
      ${i.question ? `<div class="iq"><span class="label">Think with it</span><div>${E(i.question)}</div></div>` : ''}
      <div><div class="label" style="margin-bottom:4px">Connections · ${ls.length}</div>${ls.map(l => linkRow(l, id)).join('') || '<div class="meta">none yet</div>'}${moreLinks(id)}</div>
      <form class="form" data-form="ideaNote"><input type="hidden" name="id" value="${E(id)}"><label class="full"><span>My note</span><textarea class="in" name="note" rows="3">${E(i.note || '')}</textarea></label><button class="btn sm" style="justify-self:start">Save note</button></form>
      ${i.source && i.source.apa ? `<div class="meta">APA: ${E(i.source.apa)} <a href="#" data-act="ideaCopyRef" data-id="${E(id)}">copy</a></div>` : ''}
      ${i.source && i.source.url ? `<div class="meta"><a href="${E(KV.safeUrl(i.source.url))}" target="_blank" rel="noopener">source ↗</a></div>` : ''}
      ${(i.tags || []).length ? `<div class="meta">tags: ${i.tags.map(E).join(', ')}</div>` : ''}
    </div>`;
  };
  function linkRow(l, id) {
    const o = KV.S.col.ideas[otherEnd(l, id)]; if (!o) return '';
    const dir = l.a === id ? (LTYPE[l.type] || 'connects to') : (LTYPE[l.type] || 'connects to');
    return `<div class="lrow ${l.status === 'suggested' ? 'sug' : ''}"><div><a href="#" data-act="ideaOpen" data-id="${E(otherEnd(l, id))}"><i class="dot" style="background:${fcol(fieldOf(o))}"></i>${E(o.title)}</a> <span class="meta">${E(dir)}${l.status === 'suggested' ? ' · suggested' : l.status === 'mine' ? ' · yours' : ''}</span>${btag(l.basis, BASIS)}</div>${l.why ? `<div class="meta lwhy">${E(l.why)}</div>` : ''}${srcLine(l.src)}
      <div class="lacts">${l.status === 'suggested' ? `<button class="btn x" data-act="linkSet" data-id="${E(linkKey(l.a, l.b))}" data-v="accepted">✓ keep</button><button class="btn x" data-act="linkSet" data-id="${E(linkKey(l.a, l.b))}" data-v="rejected">✕ drop</button>` : `<button class="btn x" data-act="linkSet" data-id="${E(linkKey(l.a, l.b))}" data-v="rejected" title="remove this connection">remove</button>`}</div></div>`;
  }
  KV.actions.linkSet = el => { const l0 = KV.linkOf(el.dataset.id); if (!l0) return; const l = Object.assign({}, l0); delete l.id; delete l.from; KV.save('links', el.dataset.id, Object.assign({}, l, { status: el.dataset.v, at: new Date().toISOString() })); KV.toast(el.dataset.v === 'accepted' ? 'Connection kept' : 'Connection dropped'); };

  // a small card on Today, after the quote highlights
  const _hl = KV.highlightsCard;
  KV.highlightsCard = function () {
    const base = _hl ? _hl() : ''; let card = '';
    try { const i = KV.ideaOfDay(); if (i) card = `<section class="card"><div class="strip"><span>Idea of the day</span><b><a href="#ideas">ideas</a></b></div><div class="body" style="gap:4px"><div style="display:flex;gap:8px;align-items:baseline;flex-wrap:wrap"><i class="dot" style="background:${fcol(fieldOf(i))}"></i><a href="#" data-act="ideaOpen" data-id="${E(i.id)}" style="color:inherit;font-weight:600">${E(i.title)}</a><span class="meta">${E(i.thinker || '')}</span></div>${i.oneLiner ? `<div class="meta">${E(i.oneLiner)}</div>` : ''}</div></section>`; } catch (e) { /* ignore */ }
    return base + card;
  };

  /* =====================================================================
     MIND MAP: hand-rolled 3D force graph on a canvas, kept alive across re-renders
     ===================================================================== */
  const MM = { built: false, nodes: new Map(), edges: [], cam: { tx: 0, ty: 0, tz: 0, yaw: 0.55, pitch: 0.22, dist: 950 }, par: { x: 0, y: 0 }, mouse: { x: 0.5, y: 0.5 }, lastInput: 0, hidden: {}, showSug: true, hover: null, sel: null, connectFrom: null, connectTo: null, panelOpen: !matchMedia('(max-width:760px)').matches, keys: {}, alpha: 0, raf: 0, sig: '', proj: [], anim: null, dragging: false, pending: false, dust: [] };
  KV.MM = MM; MM.orbit = true; MM.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ANCH = {}; const CORE_KEYS = FKEYS.filter(k => !FIELDS[k].map); const SIDE_KEYS = FKEYS.filter(k => FIELDS[k].map);
  const sideAt = (k, tall) => { const a = FIELDS[k].at; return tall ? [a[0] * 0.5, a[1] * 1.9 + (a[1] > 0 ? 70 : -70), a[2] * 0.6] : a; };
  SIDE_KEYS.forEach(k => { ANCH[k] = sideAt(k, false); });
  function setAnchors(tall) { if (MM._tall === tall) return false; SIDE_KEYS.forEach(k => { const o = ANCH[k], a = sideAt(k, tall); MM.nodes.forEach(nd => { if (nd.f === k) { nd.x += a[0] - o[0]; nd.y += a[1] - o[1]; nd.z += a[2] - o[2]; } }); ANCH[k] = a; }); MM._tall = tall; return true; }
  CORE_KEYS.forEach((k, i) => { const n = CORE_KEYS.length; const y = 1 - (i / (n - 1)) * 2; const r = Math.sqrt(1 - y * y); const th = Math.PI * (3 - Math.sqrt(5)) * i; ANCH[k] = [Math.cos(th) * r * 560, y * 400, Math.sin(th) * r * 560]; });
  const LANCH = {}; LK.forEach((k, i) => { const n = LK.length; const y = 1 - (i / (n - 1)) * 2; const r = Math.sqrt(1 - y * y); const th = Math.PI * (3 - Math.sqrt(5)) * i; LANCH[k] = [Math.cos(th) * r * 1120, y * 680, Math.sin(th) * r * 1120]; });
  MM.layer = 'fields'; MM.lensOn = {}; MM.gather = false; MM.chipsOpen = false;
  MM.anchorOf = p => { if (MM.layer === 'lenses' && MM.gather) { if (p.lk) { const a = LANCH[p.lk]; return MM._tall ? [a[0] * 0.55, a[1] * 1.8, a[2] * 0.6] : a; } const a = ANCH[p.f] || [0, 0, 0]; return [a[0] * 0.22, a[1] * 0.22, a[2] * 0.22]; } return ANCH[p.f] || [0, 0, 0]; };
  function recalcLens() { const on = LK.filter(k => MM.lensOn[k]); MM.nodes.forEach(n => { n.L = lensOf(n.id); n.act = on.length ? n.L.filter(l => MM.lensOn[l.k]) : n.L; n.lk = n.act.length ? n.act[0].k : null; }); MM.wake = performance.now(); }

  function buildMM() {
    const wrap = document.createElement('div'); wrap.className = 'mmwrap';
    wrap.innerHTML = `<canvas class="mmcv" aria-label="3D mind map of your ideas"></canvas>
      <div class="mmbar"><input class="in mmsearch" list="mmlist" aria-label="Find an idea on the map" placeholder="fly to an idea…" autocomplete="off"><datalist id="mmlist"></datalist><div class="mmchips"></div></div>
      <div class="mmhint meta"></div>
      <div class="mmhelp meta">drag to turn · shift-drag to pan · scroll to fly · click a dot to open</div>
      <button class="btn sm mmtoggle" data-act="mmPanel">panel</button>
      <aside class="mmpanel"></aside>`;
    MM.wrap = wrap; MM.cv = wrap.querySelector('canvas'); MM.ctx = MM.cv.getContext('2d'); MM.panel = wrap.querySelector('.mmpanel'); MM.hint = wrap.querySelector('.mmhint');
    const r = rand('dust'); for (let i = 0; i < 380; i++) MM.dust.push([(r() - 0.5) * 3900, (r() - 0.5) * 2700, (r() - 0.5) * 3900]);
    const cv = MM.cv; const ptr = new Map(); let down = null, moved = 0, pinch0 = 0;
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); down = { x: e.clientX, y: e.clientY, b: e.button, shift: e.shiftKey }; moved = 0; MM.dragging = true; MM.anim = null; MM.lastInput = performance.now(); if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); } });
    cv.addEventListener('pointermove', e => {
      const rc = cv.getBoundingClientRect(); MM.mouse.x = (e.clientX - rc.left) / rc.width; MM.mouse.y = (e.clientY - rc.top) / rc.height;
      if (!ptr.has(e.pointerId)) { MM.hoverAt(e.clientX - rc.left, e.clientY - rc.top); return; }
      const p = ptr.get(e.pointerId); const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); MM.lastInput = performance.now();
      if (ptr.size === 2) { const [a, b] = [...ptr.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) dolly((pinch0 - d) * 4); pinch0 = d; pan(dx / 2, dy / 2); return; }
      if (down && (down.b === 2 || down.shift || e.shiftKey)) pan(dx, dy); else { MM.cam.yaw -= dx * 0.005; MM.cam.pitch = clamp(MM.cam.pitch + dy * 0.004, -1.45, 1.45); }
    });
    const up = e => { ptr.delete(e.pointerId); if (ptr.size < 2) pinch0 = 0; if (ptr.size) return; MM.dragging = false; if (down && moved < 6) { const rc = cv.getBoundingClientRect(); MM.clickAt(e.clientX - rc.left, e.clientY - rc.top); } down = null; if (MM.pending) { MM.pending = false; KV.render(); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { if (!ptr.size) { MM.hover = null; cv.style.cursor = ''; MM.wake = performance.now(); } });
    cv.addEventListener('wheel', e => { e.preventDefault(); MM.anim = null; MM.lastInput = performance.now(); if (e.ctrlKey) dolly(e.deltaY * 6); else if (e.shiftKey) pan(-e.deltaX, -e.deltaY); else dolly(e.deltaY * 1.6); }, { passive: false });
    cv.addEventListener('dblclick', e => { const rc = cv.getBoundingClientRect(); if (!pick(e.clientX - rc.left, e.clientY - rc.top)) resetCam(); });
    const search = wrap.querySelector('.mmsearch');
    search.addEventListener('change', () => { const v = search.value.trim().toLowerCase(); if (!v) return; const hit = [...MM.nodes.values()].find(n => n.title.toLowerCase() === v) || [...MM.nodes.values()].find(n => n.title.toLowerCase().includes(v) || n.thinker.toLowerCase().includes(v)); if (hit) { select(hit.id, true); search.value = ''; search.blur(); } });
    window.addEventListener('keydown', e => { if (!wrap.isConnected) return; const t = (e.target.tagName || '').toLowerCase(); if (t === 'input' || t === 'textarea' || t === 'select' || e.metaKey || e.ctrlKey) return; const k = e.key.toLowerCase(); if (['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { MM.keys[k] = 1; MM.anim = null; MM.lastInput = performance.now(); e.preventDefault(); } });
    KV.onEscape = () => { if (KV.view !== 'mindmap' || !wrap.isConnected) return false; if (MM.connectFrom) { MM.connectFrom = null; MM.connectTo = null; paintPanel(); return true; } if (MM.sel) { MM.sel = null; paintPanel(); return true; } return false; };
    window.addEventListener('keyup', e => { delete MM.keys[e.key.toLowerCase()]; });
    window.addEventListener('blur', () => { MM.keys = {}; });
    new ResizeObserver(() => { size(); fitHome(); }).observe(wrap);
    MM.built = true;
  }
  function size() { MM.wake = performance.now(); const cv = MM.cv; if (!cv || !MM.wrap.isConnected) return; const dpr = Math.min(window.devicePixelRatio || 1, 2); const w = MM.wrap.clientWidth, h = MM.wrap.clientHeight; if (!w || !h) return; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; MM.W = w; MM.H = h; MM.dpr = dpr; }
  function basis() {
    const c = MM.cam; const yaw = c.yaw + MM.par.x, pitch = clamp(c.pitch + MM.par.y, -1.5, 1.5);
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const back = [sy * cp, sp, cy * cp]; // from target toward camera
    const pos = [c.tx + back[0] * c.dist, c.ty + back[1] * c.dist, c.tz + back[2] * c.dist];
    const f = [-back[0], -back[1], -back[2]];
    const rl = Math.hypot(f[0], f[2]) || 1; const r = [-f[2] / rl, 0, f[0] / rl];
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    return { pos, f, r, u };
  }
  function pan(dx, dy) { const b = basis(); const k = MM.cam.dist / (focal() || 600); MM.cam.tx -= (b.r[0] * dx - b.u[0] * dy) * k; MM.cam.ty -= (b.r[1] * dx - b.u[1] * dy) * k; MM.cam.tz -= (b.r[2] * dx - b.u[2] * dy) * k; }
  function dolly(amount) {
    const c = MM.cam; let nd = c.dist * Math.exp(amount * 0.0011);
    if (nd < 70) { const b = basis(); const step = (70 - nd); c.tx += b.f[0] * step; c.ty += b.f[1] * step; c.tz += b.f[2] * step; nd = 70; } // fly through
    c.dist = clamp(nd, 70, 5600);
  }
  // the camera distance at which the whole map fits the part of the canvas the panel and the chips leave free
  function insets() { const dock = KV.isTall || MM.W <= 760; const bar = MM.wrap ? MM.wrap.querySelector('.mmbar') : null; const top = bar ? bar.offsetHeight + 18 : 60; const ph = MM.panelOpen && dock && MM.panel ? Math.min(MM.panel.offsetHeight + 10, MM.H * 0.5) : 0; return { dock, top, ph, effW: MM.panelOpen && !dock ? MM.W - 360 : MM.W, effH: MM.H - ph }; }
  function fitHome() {
    if (!MM.W || !MM.nodes.size) return; const I = insets(); let rxz = 1, ry = 1; MM.nodes.forEach(nd => { rxz = Math.max(rxz, Math.hypot(nd.x, nd.z)); ry = Math.max(ry, Math.abs(nd.y)); });
    const foc = Math.min(I.effW * 1.15, I.effH) * 0.95; const sc = Math.min((I.effW / 2 - 60) / (rxz + 50), ((I.effH - I.top) / 2 - 30) / (ry + 70));
    const home = clamp(foc / Math.max(sc, 0.05) * 1.02, 420, 5200); const atHome = !MM.home || (Math.abs(MM.cam.dist - MM.home) < 3 && Math.hypot(MM.cam.tx, MM.cam.ty, MM.cam.tz) < 3);
    MM.home = home; if (atHome && !MM.sel && !MM.anim) MM.cam.dist = home;
  }
  function resetCam() { glide({ tx: 0, ty: 0, tz: 0, dist: MM.home || 950 }); MM.sel = null; paintPanel(); }
  function glide(to) { const c = MM.cam; MM.anim = { from: { tx: c.tx, ty: c.ty, tz: c.tz, dist: c.dist }, to: Object.assign({ tx: c.tx, ty: c.ty, tz: c.tz, dist: c.dist }, to), t0: performance.now(), dur: 800 }; }

  function project(b, x, y, z) {
    const vx = x - b.pos[0], vy = y - b.pos[1], vz = z - b.pos[2];
    const zc = vx * b.f[0] + vy * b.f[1] + vz * b.f[2]; if (zc < 6) return null;
    const xc = vx * b.r[0] + vy * b.r[1] + vz * b.r[2], yc = vx * b.u[0] + vy * b.u[1] + vz * b.u[2];
    const foc = focal(); return { sx: MM.cx + xc * foc / zc, sy: MM.cy - yc * foc / zc, z: zc, s: foc / zc };
  }
  function focal() { return Math.min((MM.effW || MM.W) * 1.15, MM.effH || MM.H) * 0.95; } // sized to the part of the canvas the panel leaves free
  function fog(z) { const far = MM.cam.dist + 2500; const near = 40; if (z < near) return clamp(z / near, 0, 1); if (z > far) return 0; const start = MM.cam.dist + 120; return z < start ? 1 : clamp(1 - (z - start) / (far - start), 0, 1); }

  // graph data sync (keeps positions)
  function syncGraph() {
    const xs = ideas(); const ls = allLinks();
    const sig = xs.map(i => i.id + ':' + fieldOf(i)).sort().join('|') + '#' + ls.map(l => l.a + l.b + l.status + (l.basis || '')).sort().join('|') + '#' + linkDepth;
    if (sig === MM.sig) return; const first = !MM.sig; MM.sig = sig;
    const seen = new Set();
    xs.forEach(i => { seen.add(i.id); const f = fieldOf(i); let n = MM.nodes.get(i.id); if (!n) { const r = rand(i.id); const a = ANCH[f]; n = { id: i.id, x: a[0] + (r() - 0.5) * 160, y: a[1] + (r() - 0.5) * 160, z: a[2] + (r() - 0.5) * 160, vx: 0, vy: 0, vz: 0 }; MM.nodes.set(i.id, n); }
      n.f = f; n.title = i.title || i.id; n.thinker = i.thinker || ''; n.origin = i.origin; });
    [...MM.nodes.keys()].forEach(k => { if (!seen.has(k)) MM.nodes.delete(k); });
    MM.edges = ls.filter(l => l.status !== 'rejected' && shown(l)).map(l => ({ a: MM.nodes.get(l.a), b: MM.nodes.get(l.b), sug: l.status === 'suggested', type: l.type, key: linkKey(l.a, l.b), soft: l.status === 'suggested' && BW[l.basis] >= 2 })).filter(e => e.a && e.b); MM.edges.forEach(e => { e.cross = mapOf(e.a.f) !== mapOf(e.b.f); });
    MM.nodes.forEach(n => { n.deg = 0; n.nb = new Set(); n.hub = false; }); MM.edges.forEach(e => { e.a.deg++; e.b.deg++; e.a.nb.add(e.b.id); e.b.nb.add(e.a.id); });
    { const byF = {}; MM.nodes.forEach(n => (byF[n.f] = byF[n.f] || []).push(n)); Object.values(byF).forEach(list => list.sort((x, y) => y.deg - x.deg || (x.title < y.title ? -1 : 1)).slice(0, 2).forEach(n => { if (n.deg > 0) n.hub = true; })); }
    const dl = document.getElementById('mmlist') || MM.wrap.querySelector('#mmlist'); if (dl) dl.innerHTML = [...MM.nodes.values()].sort(KV.by(n => n.title)).map(n => `<option value="${E(n.title)}">`).join('');
    if (first) { MM.alpha = 1; const warm = MM.nodes.size > 260 ? 110 : 300; for (let i = 0; i < warm; i++) tick(); MM.alpha = 0.08; let rad = 0; MM.nodes.forEach(n => { rad = Math.max(rad, Math.hypot(n.x, n.y, n.z)); }); MM.home = 0; fitHome(); } else MM.alpha = Math.max(MM.alpha, 0.35);
  }
  function tick() {
    const ns = [...MM.nodes.values()]; const a = MM.alpha; if (a < 0.004) return; const n = ns.length;
    const SAMP = 150; if (n > 260) { const sc = (n - 1) / SAMP; for (let i = 0; i < n; i++) { const p = ns[i]; for (let s = 0; s < SAMP; s++) { const q = ns[(Math.random() * n) | 0]; if (q === p) continue; let dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z; const d2 = dx * dx + dy * dy + dz * dz + 30; if (d2 > 360000) continue; const d = Math.sqrt(d2); const f = 5200 * a * sc / d2; p.vx += dx / d * f; p.vy += dy / d * f; p.vz += dz / d * f; } } }
    else for (let i = 0; i < n; i++) { const p = ns[i]; for (let j = i + 1; j < n; j++) { const q = ns[j]; let dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z; const d2 = dx * dx + dy * dy + dz * dz + 30; if (d2 > 360000) continue; const d = Math.sqrt(d2); const f = 5200 * a / d2; dx /= d; dy /= d; dz /= d; p.vx += dx * f; p.vy += dy * f; p.vz += dz * f; q.vx -= dx * f; q.vy -= dy * f; q.vz -= dz * f; } }
    MM.edges.forEach(e => { const p = e.a, q = e.b; const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z; const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; const k = (e.sug ? 0.006 : 0.016) * (e.cross ? 0.1 : 1) * a * (d - 140) / d; p.vx += dx * k; p.vy += dy * k; p.vz += dz * k; q.vx -= dx * k; q.vy -= dy * k; q.vz -= dz * k; });
    ns.forEach(p => { const an = MM.anchorOf(p); p.vx += (an[0] - p.x) * 0.032 * a; p.vy += (an[1] - p.y) * 0.032 * a; p.vz += (an[2] - p.z) * 0.032 * a; p.vx *= 0.6; p.vy *= 0.6; p.vz *= 0.6; p.x += clamp(p.vx, -40, 40); p.y += clamp(p.vy, -40, 40); p.z += clamp(p.vz, -40, 40); });
    MM.alpha *= 0.985;
  }

  function colors() { const cs = getComputedStyle(document.documentElement); MM.col = { edge: cs.getPropertyValue('--bg').trim() || '#C4D8EA', bg: cs.getPropertyValue('--bg2').trim() || '#DEE9F5', ink: cs.getPropertyValue('--ink').trim() || '#141718', mute: cs.getPropertyValue('--mute').trim() || '#6B594D', acc: cs.getPropertyValue('--accent').trim() || '#2F5D8C', dark: isDark() }; MM.fcol = {}; MM.ftx = {}; FKEYS.forEach(k => { MM.fcol[k] = fcol(k); MM.ftx[k] = ftxt(k); }); LK.forEach(k => { const c = lcol(k); MM.fcol['L:' + k] = c; MM.ftx['L:' + k] = KV.readable ? KV.readable(c) : c; }); }
  const glows = {}; // field -> { col, cv }: a 128px radial glow in the field colour
  function glow(f) { const col = MM.fcol[f]; if (!col) return null; const g0 = glows[f]; if (g0 && g0.col === col) return g0.cv; const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, rgba(col, 1)); g.addColorStop(0.5, rgba(col, 0.45)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); glows[f] = { col, cv }; return cv; }
  const rgba = (hex, a) => { const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a.toFixed(3)})`; };

  function frame(t) {
    MM.raf = 0; if (!MM.wrap || !MM.wrap.isConnected) return;
    const c = MM.cam; const now = performance.now();
    if (MM.anim) { const A = MM.anim; const k = clamp((now - A.t0) / A.dur, 0, 1); const ez = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; ['tx', 'ty', 'tz', 'dist'].forEach(p => { c[p] = A.from[p] + (A.to[p] - A.from[p]) * ez; }); if (k >= 1) MM.anim = null; }
    const K = MM.keys; if (Object.keys(K).length) { const b = basis(); const sp = Math.max(4, c.dist * 0.012); const mv = (v, s) => { c.tx += v[0] * s; c.ty += v[1] * s; c.tz += v[2] * s; }; if (K.w || K.arrowup) mv(b.f, sp); if (K.s || K.arrowdown) mv(b.f, -sp); if (K.a || K.arrowleft) mv(b.r, -sp); if (K.d || K.arrowright) mv(b.r, sp); if (K.q) mv(b.u, -sp); if (K.e) mv(b.u, sp); }
    const idle = now - MM.lastInput > 1800 && !MM.dragging; const tpx = idle ? (MM.mouse.x - 0.5) * 0.22 : MM.par.x, tpy = idle ? (MM.mouse.y - 0.5) * 0.12 : MM.par.y; MM.par.x += (tpx - MM.par.x) * 0.03; MM.par.y += (tpy - MM.par.y) * 0.03;
    const orbiting = MM.orbit && !MM.reduced && idle && now - MM.lastInput > 3500 && !MM.hover && !MM.sel && !MM.connectFrom && !MM.anim;
    MM._half = !MM._half; if (orbiting && MM._half) { MM.raf = requestAnimationFrame(frame); return; } // ambient: 30 frames a second is plenty
    if (orbiting) c.yaw += 0.0022;
    if (MM.alpha > 0.004) tick();
    const moving = orbiting || MM.alpha > 0.004 || MM.anim || MM.dragging || Object.keys(K).length || now - Math.max(MM.lastInput, MM.wake || 0) < 2600 || Math.abs(tpx - MM.par.x) > 0.0006 || Math.abs(tpy - MM.par.y) > 0.0006;
    if (moving) draw(); // a still map costs nothing
    MM.raf = requestAnimationFrame(frame);
  }
  function draw() {
    const ctx = MM.ctx, W = MM.W, H = MM.H, dpr = MM.dpr || 1; if (!W) return; const C = MM.col; const b = basis();
    const dock = KV.isTall || W <= 760; const ph = MM.panelOpen && dock && MM.panel ? Math.min(MM.panel.offsetHeight + 10, H * 0.5) : 0; // docked under the graph (tall screen, phone) or beside it
    const topIn = MM._top || 60; MM.effW = MM.panelOpen && !dock ? W - 360 : W; MM.effH = H - ph; MM.cx = MM.effW / 2; MM.cy = topIn * 0.6 + (MM.effH - topIn * 0.6) / 2; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // two faint rings under the core: a floor to read the rotation against
    const ringAt = (R, a) => { ctx.beginPath(); let on = false; for (let i = 0; i <= 96; i++) { const t = i / 96 * 6.2832; const p = project(b, Math.cos(t) * R, -380, Math.sin(t) * R); if (!p) { on = false; continue; } if (on) ctx.lineTo(p.sx, p.sy); else { ctx.moveTo(p.sx, p.sy); on = true; } } ctx.strokeStyle = rgba(C.dark ? '#DFE0E5' : '#141414', a); ctx.lineWidth = 1; ctx.stroke(); };
    ringAt(760, C.dark ? 0.085 : 0.07); ringAt(1420, C.dark ? 0.05 : 0.045);
    // depth dust
    ctx.fillStyle = C.mute; MM.dust.forEach(d => { const p = project(b, d[0], d[1], d[2]); if (!p) return; const a = fog(p.z) * 0.35; if (a < 0.02) return; ctx.globalAlpha = a; const s = clamp(p.s * 1.4, 0.4, 2.2); ctx.fillRect(p.sx, p.sy, s, s); }); ctx.globalAlpha = 1;
    const focus = MM.hover || MM.sel; const fN = focus ? MM.nodes.get(focus) : null; const nb = fN ? fN.nb : null;
    const vis = n => !MM.hidden[n.f];
    const LZ = MM.layer === 'lenses', GA = LZ && MM.gather; const G = GA ? (n => n.lk ? 'L:' + n.lk : null) : (n => n.f); const capName = k => k.slice(0, 2) === 'L:' ? LENSES[k.slice(2)].label : FIELDS[k].label;
    const P = new Map(); MM.nodes.forEach(n => { if (!vis(n)) return; const p = project(b, n.x, n.y, n.z); if (p) { p.a = fog(p.z); if (p.a > 0.01) P.set(n.id, p); } });
    // cluster names: a quiet caption above each separate map so the separate maps can be told apart from a distance
    const cen = {}; MM.nodes.forEach(n => { if (!vis(n)) return; const g = G(n); if (!g) return; const c = cen[g] = cen[g] || [0, 0, 0, 0, -1e9]; c[0] += n.x; c[1] += n.y; c[2] += n.z; c[3]++; if (n.y > c[4]) c[4] = n.y; });
    MM.nodes.forEach(n => { const c = cen[G(n)]; if (!c || !vis(n)) return; const d = Math.hypot(n.x - c[0] / c[3], n.y - c[1] / c[3], n.z - c[2] / c[3]); if (d > (c[5] || 0)) c[5] = d; });
    // a soft glow behind each cluster in its field colour: the group reads as one region before any dot is read
    Object.entries(cen).forEach(([f, c]) => { if (c[3] < 2 || (LZ && !GA)) return; const p = project(b, c[0] / c[3], c[1] / c[3], c[2] / c[3]); if (!p) return; const rad = clamp(((c[5] || 60) + 40) * p.s * 1.3, 30, 1100); let a = fog(p.z) * (C.dark ? 0.2 : 0.13); if (fN) a *= G(fN) === f ? 1 : 0.4; if (a < 0.012) return; const sp = glow(f); if (!sp) return; ctx.globalAlpha = clamp(a, 0, 1); ctx.drawImage(sp, p.sx - rad, p.sy - rad, rad * 2, rad * 2); }); ctx.globalAlpha = 1;
    // edges
    ctx.lineCap = 'round';
    MM.edges.forEach(e => {
      if (e.sug && !MM.showSug) return; const pa = P.get(e.a.id), pb = P.get(e.b.id); if (!pa || !pb) return;
      const hot = fN && (e.a.id === focus || e.b.id === focus); let a = Math.min(pa.a, pb.a) * (e.sug ? (e.soft ? 0.11 : 0.24) : 0.62); if (fN) a *= hot ? (e.sug ? 3 : 1.6) : 0.25;
      let ca = MM.fcol[e.a.f] || C.acc, cb = MM.fcol[e.b.f] || C.acc;
      if (LZ) { const ea = e.a.act || [], eb = e.b.act || []; const sh = ea.find(l => eb.some(m => m.k === l.k)); if (sh) ca = cb = MM.fcol['L:' + sh.k]; else { ca = cb = C.mute; a *= 0.2; } }
      if (a < 0.03 && !hot) return;
      if (hot) ctx.strokeStyle = rgba(MM.fcol[fN.f] || C.acc, clamp(a, 0, 1));
      else if (e.sug) ctx.strokeStyle = rgba(C.dark ? '#DFE0E5' : '#141414', clamp(a * 0.7, 0, 1));
      else if (ca === cb || a < 0.14) ctx.strokeStyle = rgba(ca, clamp(a, 0, 1));
      else { const g = ctx.createLinearGradient(pa.sx, pa.sy, pb.sx, pb.sy); g.addColorStop(0, rgba(ca, clamp(a, 0, 1))); g.addColorStop(1, rgba(cb, clamp(a, 0, 1))); ctx.strokeStyle = g; }
      ctx.lineWidth = clamp(Math.min(pa.s, pb.s) * (hot ? 2.2 : 1.1), 0.5, hot ? 3 : 1.8); ctx.setLineDash(e.sug ? [4, 5] : []);
      ctx.beginPath(); ctx.moveTo(pa.sx, pa.sy); ctx.lineTo(pb.sx, pb.sy); ctx.stroke();
    });
    ctx.setLineDash([]);
    // connect-mode rubber band
    if (MM.connectFrom && P.get(MM.connectFrom)) { const p = P.get(MM.connectFrom); ctx.strokeStyle = C.acc; ctx.lineWidth = 1.5; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(p.sx, p.sy); ctx.lineTo(MM.mouse.x * W, MM.mouse.y * H); ctx.stroke(); ctx.setLineDash([]); }
    // nodes far to near
    const order = [...P.entries()].sort((x, y) => y[1].z - x[1].z); const proj = []; const labels = [];
    order.forEach(([id, p]) => {
      const n = MM.nodes.get(id); const base = 5 + Math.min(n.deg, 10) * 0.7; let r = clamp(base * p.s * 1.15, 1.5, 34);
      let a = p.a; const inN = !fN || id === focus || (nb && nb.has(id)); if (!inN) a *= 0.18;
      let col = MM.fcol[n.f] || C.acc; const act = LZ ? (n.act || []) : null; let gk = n.f;
      if (LZ) { if (act.length) { gk = 'L:' + act[0].k; col = MM.fcol[gk]; if (act[0].tier === 'c') r *= 1.28; } else { gk = null; col = C.mute; a *= 0.3; r *= 0.8; } }
      ctx.fillStyle = col; if (C.dark && r > 3.2 && a > 0.3 && gk) { const sp = glow(gk); if (sp) { const gr = r * 2.8; ctx.globalAlpha = a * 0.42; ctx.drawImage(sp, p.sx - gr, p.sy - gr, gr * 2, gr * 2); } } // a soft bloom, not a flat disc
      ctx.globalAlpha = a;
      if (LZ && act.length > 1) { const m = Math.min(act.length, 4); for (let j = 0; j < m; j++) { ctx.fillStyle = MM.fcol['L:' + act[j].k]; ctx.beginPath(); ctx.moveTo(p.sx, p.sy); ctx.arc(p.sx, p.sy, r, -1.5708 + j / m * 6.2832, -1.5708 + (j + 1) / m * 6.2832); ctx.closePath(); ctx.fill(); } } // in several lenses: a split disc
      else if (LZ && act.length && act[0].tier === 'x') { ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, 6.2832); ctx.fillStyle = C.bg; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.4, r * 0.3); ctx.beginPath(); ctx.arc(p.sx, p.sy, r * 0.82, 0, 6.2832); ctx.stroke(); } // foil: hollow
      else { ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, 6.2832); ctx.fill(); }
      if (LZ && act.length && act[0].tier === 'c' && r > 2.5) { ctx.strokeStyle = col; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(p.sx, p.sy, r + 3.2, 0, 6.2832); ctx.stroke(); } // core: ringed
      ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, 6.2832);
      if (r > 3) { ctx.globalAlpha = a * 0.75; ctx.strokeStyle = C.bg; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = a; }
      if (n.origin === 'daily') { ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(p.sx, p.sy, r + 3, 0, 6.2832); ctx.stroke(); }
      if (id === MM.sel || id === MM.connectFrom) { ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.sx, p.sy, r + 4, 0, 6.2832); ctx.stroke(); }
      ctx.globalAlpha = 1; proj.push({ id, sx: p.sx, sy: p.sy, r, a, z: p.z });
      const near = p.z < MM.cam.dist * 0.8 + 60; if ((near && a > 0.35) || id === focus || (nb && nb.has(id) && a > 0.1) || (n.hub && !fN && a > 0.3)) labels.push({ id, p, r, a, pri: id === focus ? 0 : nb && nb.has(id) ? 1 : 2 });
    });
    MM.proj = proj;
    const hit = (bx, list) => list.some(q => !(bx[2] < q[0] || bx[0] > q[2] || bx[3] < q[1] || bx[1] > q[3]));
    const caps = []; Object.entries(cen).forEach(([f, c]) => { if (c[3] < 2) return; const p = project(b, c[0] / c[3], c[1] / c[3], c[2] / c[3]); if (!p) return; let a = fog(p.z) * 0.92 * clamp((p.z - 240) / 280, 0, 1); if (fN) a *= G(fN) === f ? 0.9 : 0.4; if (LZ && !GA) a *= 0.6; if (a < 0.05) return; caps.push({ f, n: c[3], x: p.sx, y: p.sy - (c[5] || 60) * p.s - 16, z: p.z, a, s: p.s }); });
    const capBoxes = []; const capHit = MM.capHit = []; ctx.textAlign = 'center';
    caps.sort((x, y) => x.z - y.z).forEach(k => { const fs = clamp(12 * k.s * 1.7, 11.5, 15); ctx.font = `500 ${fs.toFixed(1)}px 'JetBrains Mono', ui-monospace, monospace`; const txt = capName(k.f).toUpperCase() + '  ' + k.n; const w = ctx.measureText(txt).width; let y = k.y, bx = null;
      for (let t = 0; t < 3; t++) { bx = [k.x - w / 2 - 8, y - fs - 3, k.x + w / 2 + 8, y + fs * 0.4 + 3]; if (!hit(bx, capBoxes)) break; y -= fs * 1.5; bx = null; } if (!bx) return; capBoxes.push(bx); capHit.push({ bx, f: k.f });
      ctx.globalAlpha = clamp(k.a * (C.dark ? 1 : 1.5), 0, 1); ctx.lineWidth = 4; ctx.strokeStyle = C.bg; ctx.strokeText(txt, k.x, y); ctx.fillStyle = (LZ && !GA) ? C.mute : (MM.ftx[k.f] || C.mute); ctx.fillText(txt, k.x, y); });
    ctx.textAlign = 'left'; ctx.globalAlpha = 1;
    const boxes = capBoxes.slice();
    labels.sort((x, y) => x.pri - y.pri || x.p.z - y.p.z).slice(0, 60).forEach(L => {
      const n = MM.nodes.get(L.id); const fs = clamp(11.5 * L.p.s * 1.4, 11.5, 17) * (L.pri === 0 ? 1.15 : 1); ctx.font = `${L.pri === 0 ? 600 : 500} ${fs.toFixed(1)}px 'IBM Plex Sans', system-ui, sans-serif`;
      const txt = n.title.length > 46 ? n.title.slice(0, 44) + '…' : n.title; const x = L.p.sx + L.r + 5, y = L.p.sy + fs * 0.34;
      const bw = ctx.measureText(txt).width, bx = [x - 2, y - fs, x + bw + 2, y + fs * 0.35]; if (L.pri > 0 && hit(bx, boxes)) return; boxes.push(bx);
      ctx.globalAlpha = clamp(L.pri === 2 ? L.a : Math.max(L.a, 0.75), 0, 1); ctx.lineWidth = 3.5; ctx.strokeStyle = C.bg; ctx.strokeText(txt, x, y); ctx.fillStyle = C.ink; ctx.fillText(txt, x, y);
      if (L.pri === 0 && n.thinker) { ctx.font = `400 ${(fs * 0.78).toFixed(1)}px 'JetBrains Mono', monospace`; ctx.fillStyle = C.mute; ctx.strokeText(n.thinker, x, y + fs * 1.05); ctx.fillText(n.thinker, x, y + fs * 1.05); }
    });
    ctx.globalAlpha = 1;
  }
  function pick(x, y) { let best = null, bd = 1e9; MM.proj.forEach(p => { if (p.a < 0.12) return; const d = Math.hypot(p.sx - x, p.sy - y); if (d < p.r + 7 && p.z < bd) { bd = p.z; best = p.id; } }); return best; }
  MM.hoverAt = (x, y) => { if (MM.dragging) return; MM.wake = performance.now(); const id = pick(x, y); const cap = !id && (MM.capHit || []).some(q => FIELDS[q.f] && x >= q.bx[0] && x <= q.bx[2] && y >= q.bx[1] && y <= q.bx[3]); if (id !== MM.hover || cap !== MM._capHover) { MM.hover = id; MM._capHover = cap; MM.cv.style.cursor = id || cap ? 'pointer' : ''; } };
  MM.clickAt = (x, y) => { const id = pick(x, y); if (!id) { const c = (MM.capHit || []).find(q => x >= q.bx[0] && x <= q.bx[2] && y >= q.bx[1] && y <= q.bx[3]); if (c && FIELDS[c.f]) KV.actions.mmFly({ dataset: { v: c.f } }); return; } if (MM.connectFrom && id !== MM.connectFrom) { MM.connectTo = id; MM.panelOpen = true; paintPanel(); return; } select(id, true); };
  function select(id, fly) { MM.sel = id; MM.panelOpen = true; const n = MM.nodes.get(id); if (n && fly) glide({ tx: n.x, ty: n.y, tz: n.z, dist: 230 }); paintPanel(); }

  function paintPanel() {
    MM.wake = performance.now(); const P = MM.panel; if (!P) return; MM.wrap.classList.toggle('pclosed', !MM.panelOpen);
    if (MM.connectFrom) {
      const a = idea(MM.connectFrom), b = MM.connectTo ? idea(MM.connectTo) : null; MM.hint.textContent = b ? '' : 'Connect mode: click the idea to connect to · Esc cancels'; MM.hint.hidden = !!b;
      P.innerHTML = `<div class="strip"><span>New connection</span><b><a href="#" data-act="mmConnectCancel" style="color:inherit">cancel</a></b></div><div class="body">
        <div><b>${E(a ? a.title : '')}</b></div>${b ? `<form class="form" data-form="mmLink" style="grid-template-columns:1fr"><input type="hidden" name="a" value="${E(MM.connectFrom)}"><input type="hidden" name="b" value="${E(MM.connectTo)}">
        <label><span>Relation</span><select class="in" name="type">${Object.entries(LTYPE).map(([k, v]) => `<option value="${k}">${E(v)}</option>`).join('')}</select></label>
        <div><b>${E(b.title)}</b></div><label><span>Why (your words)</span><textarea class="in" name="why" rows="3" placeholder="what links them" required></textarea></label><button class="btn">Save connection</button></form>` : '<div class="meta">Now click the idea it connects to.</div>'}</div>`;
      return;
    }
    MM.hint.hidden = true;
    const i = MM.sel ? idea(MM.sel) : null;
    if (!i) {
      if (MM.layer === 'lenses') { P.innerHTML = lensPanel(); return; }
      const ls = allLinks(); const sugs = ls.filter(l => l.status === 'suggested').sort((x, y) => lrank(y) - lrank(x)); const sug = sugs.length; const kept = MM.edges.length - MM.edges.filter(e => e.sug).length;
      const sugRow = l => { const A = idea(l.a), B = idea(l.b); return A && B ? `<div class="lrow sug"><div><a href="#" data-act="mmSel" data-id="${E(l.a)}">${E(A.title)}</a> <span class="meta">${E(LTYPE[l.type] || 'and')}</span> <a href="#" data-act="mmSel" data-id="${E(l.b)}">${E(B.title)}</a>${btag(l.basis, BASIS)}</div>${l.why ? `<div class="meta lwhy">${E(l.why)}</div>` : ''}${srcLine(l.src)}<div class="lacts"><button class="btn x" data-act="linkSet" data-id="${E(linkKey(l.a, l.b))}" data-v="accepted">✓ keep</button><button class="btn x" data-act="linkSet" data-id="${E(linkKey(l.a, l.b))}" data-v="rejected">✕ drop</button></div></div>` : ''; };
      const open = P.querySelector('details') ? P.querySelector('details').open : false;
      P.innerHTML = `<div class="strip"><span>Mind map</span><b>${MM.nodes.size} ideas · ${kept} kept link${kept === 1 ? '' : 's'} · <a href="#" data-act="mmPanel" style="color:inherit">hide</a></b></div><div class="body two"><div class="stack" style="gap:8px"><div class="meta">Each dot is an idea, in its field's colour; bigger dots have more connections. Coloured lines are links you kept or made. Faint dashed lines are ${E(KV.names.assistant)}'s suggestions, each marked by what it rests on: the texts, the scholarship, or only a comparison. Loose ones stay off the map unless you switch them on.</div><div class="meta">Click a dot to open it, or a section name to fly there. Open the fields list to hide a field. Switch to Lenses to see which tradition claims which idea. Double-click empty space for the overview.</div></div>
        <div>${sug ? `<details ${open ? 'open' : ''}><summary>${sug} suggested connection${sug === 1 ? '' : 's'} to review</summary>${sugs.slice(0, 5).map(sugRow).join('')}${sug > 5 ? `<div class="meta" style="padding-top:6px">Showing 5, weakest first, so the flimsy ones can go first. The rest come up as you keep or drop these, or open an idea to see its own.</div>` : ''}</details>` : '<div class="meta">No suggestions waiting.</div>'}</div>
      </div>`;
      return;
    }
    const f = fieldOf(i); const ls = linksOf(i.id);
    P.innerHTML = `<div class="strip"><span style="color:${ftxt(f)}">${E(FIELDS[f].label)}</span><b><a href="#" data-act="mmDesel" style="color:inherit" aria-label="close">✕</a></b></div><div class="body two">
      <div class="stack" style="gap:10px"><div><div class="mmtitle">${E(i.title)}</div><div class="meta">${byline(i)}</div></div>
        ${i.oneLiner ? `<div class="ione" style="font-size:15.5px">${E(i.oneLiner)}</div>` : ''}
        <div class="isum" style="font-size:14px">${E(i.summary || '')}</div>
        ${quotesHtml(i, 2)}
        ${lensBlock(i.id)}
        <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm" data-act="ideaOpen" data-id="${E(i.id)}">full idea</button><button class="btn ghost sm" data-act="mmConnect">+ connect</button></div></div>
      <div><div class="label">Connections · ${ls.length}</div>${ls.map(l => linkRow(l, i.id).replace(/data-act="ideaOpen"/, 'data-act="mmSel"')).join('') || '<div class="meta">none yet. Use + connect.</div>'}${moreLinks(i.id)}</div>
    </div>`;
  }
  function lensPanel() {
    const on = LK.filter(k => MM.lensOn[k]); const mem = {}; LK.forEach(k => { mem[k] = { c: [], k: [], x: [] }; });
    MM.nodes.forEach(n => (n.L || []).forEach(l => { mem[l.k][l.tier].push({ id: n.id, title: n.title, why: l.why, basis: l.basis, src: l.src }); }));
    const row = k => { const m = mem[k]; return `<button class="lensrow ${MM.lensOn[k] ? 'on' : ''}" data-act="mmLens" data-v="${k}"><i style="background:${lcol(k)}"></i><span><b>${E(LENSES[k].label)}</b><span class="meta">${E(LENSES[k].blurb)}</span></span><em>${m.c.length + m.k.length + m.x.length}</em></button>`; };
    const list = (k, t) => mem[k][t].sort(KV.by(x => String(x.title).toLowerCase())).map(x => `<div class="lrow"><div><a href="#" data-act="mmSel" data-id="${E(x.id)}">${E(x.title)}</a>${t === 'k' ? btag(x.basis, LBASIS) : ''}</div>${x.why ? `<div class="meta lwhy">${E(x.why)}</div>` : ''}${srcLine(x.src)}</div>`).join('');
    const one = on.length === 1 ? on[0] : null;
    return `<div class="strip"><span>Lenses</span><b>${on.length ? on.length + ' on' : 'all on'} · <a href="#" data-act="mmPanel" style="color:inherit">hide</a></b></div><div class="body two"><div class="stack" style="gap:2px">${(on.length ? on : LK).map(row).join('')}
      <div class="meta" style="padding-top:8px">A lens lights up the ideas a tradition would claim. Ringed dot = core, the thinker's own idea. Plain dot = kin, builds on it or shares the approach. Hollow dot = foil, what the lens argues against. Split dots sit in more than one lens. Each kin entry says what it rests on: a direct tie in the text, a published study, or only a parallel. A parallel is a resemblance, not descent, so argue with it.</div></div>
      <div>${one ? ['c', 'k', 'x'].map(t => mem[one][t].length ? `<div class="label" style="margin-top:6px">${TIERN[t]} · ${mem[one][t].length}</div>${list(one, t)}` : '').join('') : '<div class="meta">Pick one lens to list its ideas here. Pick several to compare them on the map. Gather pulls each lens into its own constellation.</div>'}</div></div>`;
  }
  function paintChips() {
    MM.wake = performance.now();
    requestAnimationFrame(() => { const bar = MM.wrap && MM.wrap.querySelector('.mmbar'); if (bar) MM._top = bar.offsetHeight + 18; });
    const box = MM.wrap.querySelector('.mmchips'); const counts = {}; MM.nodes.forEach(n => { counts[n.f] = (counts[n.f] || 0) + 1; });
    const LZ = MM.layer === 'lenses'; const seg = `<span class="mmseg"><button class="${LZ ? '' : 'on'}" data-act="mmLayer" data-v="fields">Fields</button><button class="${LZ ? 'on' : ''}" data-act="mmLayer" data-v="lenses">Lenses</button></span>`; let mid;
    if (LZ) { const lc = {}; MM.nodes.forEach(n => (n.L || []).forEach(l => { lc[l.k] = (lc[l.k] || 0) + 1; })); const any = LK.some(k => MM.lensOn[k]);
      mid = LK.map(k => `<button class="mmchip ${any && !MM.lensOn[k] ? 'dim' : ''}" data-act="mmLens" data-v="${k}" title="${E(LENSES[k].blurb)}"><i style="background:${lcol(k)}"></i><span>${E(LENSES[k].label)}</span><em>${lc[k] || 0}</em></button>`).join('') + (any ? '<button class="mmchip" data-act="mmLensClear"><span>all lenses</span></button>' : '') + `<button class="mmchip tog ${MM.gather ? 'on' : ''}" data-act="mmGather" title="pull each lens together into its own constellation"><span>gather</span></button>`; }
    else { const ks = FKEYS.filter(k => counts[k]); const hid = ks.filter(k => MM.hidden[k]).length;
      mid = `<button class="mmchip" data-act="mmChips" title="list the fields, click one to hide it"><span>${ks.length} fields${hid ? ' · ' + hid + ' hidden' : ''} ${MM.chipsOpen ? '▾' : '▸'}</span></button>` + (MM.chipsOpen ? ks.map(k => `<button class="mmchip ${MM.hidden[k] ? 'off' : ''}" data-act="mmField" data-v="${k}" title="${E(FIELDS[k].label)}"><i style="background:${fcol(k)}"></i><span>${E(FIELDS[k].label)}</span></button>`).join('') : ''); }
    box.innerHTML = seg + mid + `<button class="mmchip ${MM.showSug ? '' : 'off'}" data-act="mmSug" title="show or hide suggested links"><i class="dash"></i><span>suggestions</span></button><button class="mmchip" data-act="linkDepth" title="which suggested links are drawn: documented ones only, plus ${E(KV.names.assistant)}'s own comparisons, plus loose ones"><span>${['documented only', '+ comparisons', '+ loose'][linkDepth]}</span></button>${MM.reduced ? '' : `<button class="mmchip ${MM.orbit ? '' : 'off'}" data-act="mmOrbit" title="slow rotation while you are not touching it"><span>⟳ orbit</span></button>`}<button class="mmchip" data-act="mmReset"><span>reset view</span></button>`;
  }
  KV.actions.mmFly = el => { const k = el.dataset.v; let x = 0, y = 0, z = 0, n = 0, r = 0; MM.nodes.forEach(nd => { if (nd.f === k) { x += nd.x; y += nd.y; z += nd.z; n++; } }); if (!n) { const a = ANCH[k]; if (!a) return; x = a[0]; y = a[1]; z = a[2]; n = 1; } x /= n; y /= n; z /= n; MM.nodes.forEach(nd => { if (nd.f === k) r = Math.max(r, Math.hypot(nd.x - x, nd.y - y, nd.z - z)); }); MM.hidden[k] = false; MM.sel = null; glide({ tx: x, ty: y, tz: z, dist: clamp(r * 2.6, 380, 900) }); paintChips(); };
  KV.actions.mmField = el => { const k = el.dataset.v; MM.hidden[k] = !MM.hidden[k]; paintChips(); };
  const lensKick = () => { recalcLens(); if (MM.gather) MM.alpha = 1; paintChips(); paintPanel(); };
  KV.actions.mmLayer = el => { MM.layer = el.dataset.v === 'lenses' ? 'lenses' : 'fields'; KV.lsSet('mmLayer', MM.layer); lensKick(); };
  KV.actions.mmLens = el => { const k = el.dataset.v; if (!LENSES[k]) return; if (KV.view !== 'mindmap') { MM.layer = 'lenses'; MM.lensOn = { [k]: true }; KV.lsSet('mmLayer', 'lenses'); if (KV.closeDetail) KV.closeDetail(); location.hash = '#mindmap'; return; } if (MM.layer !== 'lenses') { MM.layer = 'lenses'; KV.lsSet('mmLayer', 'lenses'); MM.lensOn = {}; } MM.lensOn[k] = !MM.lensOn[k]; MM.sel = null; lensKick(); };
  KV.actions.mmLensClear = () => { MM.lensOn = {}; lensKick(); };
  KV.actions.mmGather = () => { MM.gather = !MM.gather; MM.alpha = 1; recalcLens(); paintChips(); };
  KV.actions.mmChips = () => { MM.chipsOpen = !MM.chipsOpen; KV.lsSet('mmChips', MM.chipsOpen); paintChips(); };
  KV.actions.mmSug = () => { MM.showSug = !MM.showSug; paintChips(); };
  KV.actions.mmOrbit = () => { MM.orbit = !MM.orbit; KV.lsSet('mmOrbit', MM.orbit); MM.lastInput = performance.now() - 4000; paintChips(); };
  KV.actions.mmReset = () => resetCam();
  KV.actions.mmPanel = () => { MM.panelOpen = !MM.panelOpen; paintPanel(); };
  KV.actions.mmSel = el => { if (MM.nodes.has(el.dataset.id)) select(el.dataset.id, true); };
  KV.actions.mmDesel = () => { MM.sel = null; if (matchMedia('(max-width:760px)').matches) MM.panelOpen = false; paintPanel(); };
  KV.actions.mmConnect = () => { if (!MM.sel) return; MM.connectFrom = MM.sel; MM.connectTo = null; paintPanel(); };
  KV.actions.mmConnectCancel = () => { MM.connectFrom = null; MM.connectTo = null; paintPanel(); };
  KV.forms.mmLink = d => { if (!d.a || !d.b || d.a === d.b) return; const key = linkKey(d.a, d.b); const prev = KV.S.col.links[key] || {}; const [a, b] = d.a < d.b ? [d.a, d.b] : [d.b, d.a]; KV.save('links', key, Object.assign({}, prev, { a, b, type: d.type || 'parallels', why: (d.why || '').trim(), status: 'mine', by: 'me', at: new Date().toISOString() })); MM.connectFrom = null; MM.connectTo = null; MM.sel = d.a; KV.toast('Connection saved'); };

  KV.views.mindmap = function () {
    const n = ideas().length; const sug = allLinks().filter(l => l.status === 'suggested').length;
    return `<div class="hdr mmhdr"><div><div class="label">Think · ${n} ideas${sug ? ' · ' + sug + ' suggestions' : ''}</div><div class="num big">MIND <b>MAP</b></div></div><div class="meta">Fly through your ideas. Far ones fade out, near ones come into focus.</div></div>
      ${n ? '<div id="mmHost" class="mmhost"></div>' : '<div class="empty">No ideas yet. They show up here as soon as the Ideas library has some.</div>'}`;
  };
  function mountMM() {
    const host = document.getElementById('mmHost'); if (!host) return; if (!MM.built) buildMM();
    MM.orbit = KV.lsGet('mmOrbit', true) !== false; if (!MM._mountedOnce) { MM.layer = KV.lsGet('mmLayer', 'fields') === 'lenses' ? 'lenses' : 'fields'; MM.chipsOpen = KV.lsGet('mmChips', false) === true; } host.appendChild(MM.wrap); colors(); size(); const moved = setAnchors(!!KV.isTall); syncGraph(); recalcLens(); paintChips(); paintPanel(); if (moved) { MM.alpha = Math.max(MM.alpha, 0.25); } fitHome();
    const foc = KV.param && KV.param.focus; if (foc && MM.nodes.has(foc)) { KV.param = null; MM.sel = foc; const nd = MM.nodes.get(foc); if (!MM._mountedOnce) { MM.cam.tx = nd.x; MM.cam.ty = nd.y; MM.cam.tz = nd.z; MM.cam.dist = 900; } glide({ tx: nd.x, ty: nd.y, tz: nd.z, dist: 230 }); }
    MM._mountedOnce = true; paintPanel();
    if (!MM.raf) MM.raf = requestAnimationFrame(frame);
  }

  /* =====================================================================
     WORLD: d3 map, conflicts by level, upcoming elections
     ===================================================================== */
  const NUM2ISO = {'004':'AFG','008':'ALB','010':'ATA','012':'DZA','016':'ASM','020':'AND','024':'AGO','028':'ATG','031':'AZE','032':'ARG','036':'AUS','040':'AUT','044':'BHS','048':'BHR','050':'BGD','051':'ARM','052':'BRB','056':'BEL','060':'BMU','064':'BTN','068':'BOL','070':'BIH','072':'BWA','074':'BVT','076':'BRA','084':'BLZ','086':'IOT','090':'SLB','092':'VGB','096':'BRN','100':'BGR','104':'MMR','108':'BDI','112':'BLR','116':'KHM','120':'CMR','124':'CAN','132':'CPV','136':'CYM','140':'CAF','144':'LKA','148':'TCD','152':'CHL','156':'CHN','158':'TWN','162':'CXR','166':'CCK','170':'COL','174':'COM','175':'MYT','178':'COG','180':'COD','184':'COK','188':'CRI','191':'HRV','192':'CUB','196':'CYP','203':'CZE','204':'BEN','208':'DNK','212':'DMA','214':'DOM','218':'ECU','222':'SLV','226':'GNQ','231':'ETH','232':'ERI','233':'EST','234':'FRO','238':'FLK','239':'SGS','242':'FJI','246':'FIN','248':'ALA','250':'FRA','254':'GUF','258':'PYF','260':'ATF','262':'DJI','266':'GAB','268':'GEO','270':'GMB','275':'PSE','276':'DEU','288':'GHA','292':'GIB','296':'KIR','300':'GRC','304':'GRL','308':'GRD','312':'GLP','316':'GUM','320':'GTM','324':'GIN','328':'GUY','332':'HTI','334':'HMD','336':'VAT','340':'HND','344':'HKG','348':'HUN','352':'ISL','356':'IND','360':'IDN','364':'IRN','368':'IRQ','372':'IRL','376':'ISR','380':'ITA','384':'CIV','388':'JAM','392':'JPN','398':'KAZ','400':'JOR','404':'KEN','408':'PRK','410':'KOR','414':'KWT','417':'KGZ','418':'LAO','422':'LBN','426':'LSO','428':'LVA','430':'LBR','434':'LBY','438':'LIE','440':'LTU','442':'LUX','446':'MAC','450':'MDG','454':'MWI','458':'MYS','462':'MDV','466':'MLI','470':'MLT','474':'MTQ','478':'MRT','480':'MUS','484':'MEX','492':'MCO','496':'MNG','498':'MDA','499':'MNE','500':'MSR','504':'MAR','508':'MOZ','512':'OMN','516':'NAM','520':'NRU','524':'NPL','528':'NLD','531':'CUW','533':'ABW','534':'SXM','535':'BES','540':'NCL','548':'VUT','554':'NZL','558':'NIC','562':'NER','566':'NGA','570':'NIU','574':'NFK','578':'NOR','580':'MNP','581':'UMI','583':'FSM','584':'MHL','585':'PLW','586':'PAK','591':'PAN','598':'PNG','600':'PRY','604':'PER','608':'PHL','612':'PCN','616':'POL','620':'PRT','624':'GNB','626':'TLS','630':'PRI','634':'QAT','638':'REU','642':'ROU','643':'RUS','646':'RWA','652':'BLM','654':'SHN','659':'KNA','660':'AIA','662':'LCA','663':'MAF','666':'SPM','670':'VCT','674':'SMR','678':'STP','682':'SAU','686':'SEN','688':'SRB','690':'SYC','694':'SLE','702':'SGP','703':'SVK','704':'VNM','705':'SVN','706':'SOM','710':'ZAF','716':'ZWE','724':'ESP','728':'SSD','729':'SDN','732':'ESH','740':'SUR','744':'SJM','748':'SWZ','752':'SWE','756':'CHE','760':'SYR','762':'TJK','764':'THA','768':'TGO','772':'TKL','776':'TON','780':'TTO','784':'ARE','788':'TUN','792':'TUR','795':'TKM','796':'TCA','798':'TUV','800':'UGA','804':'UKR','807':'MKD','818':'EGY','826':'GBR','831':'GGY','832':'JEY','833':'IMN','834':'TZA','840':'USA','850':'VIR','854':'BFA','858':'URY','860':'UZB','862':'VEN','876':'WLF','882':'WSM','887':'YEM','894':'ZMB','983':'XXK'};
  const NAME2ISO = { Somaliland: 'SOM', Kosovo: 'XKX', 'N. Cyprus': 'CYP', 'Siachen Glacier': 'IND', 'Indian Ocean Ter.': 'AUS' };
  const WM = { built: false, loading: null, k: 1, sel: null, t: null, dragging: false };
  KV.WM = WM;
  const world = () => { const w = (KV.artMode && KV.artWorld ? KV.artWorld() : KV.S.col.world) || {}; const o = {}; Object.keys(w).forEach(k => { if (/^[A-Z]{3}$/.test(k)) o[k] = w[k]; }); return o; };
  let artMemo = { f: null, m: null }; const meta = () => { if (KV.artMode && KV.artMeta) { if (artMemo.f !== KV.artFeed) artMemo = { f: KV.artFeed, m: KV.artMeta() }; return artMemo.m; } return KV.doc('world/meta'); };
  const normLevel = l => { l = String(l || '').toLowerCase(); if (LEVEL[l]) return l; if (/war|severe|extreme|critical/.test(l)) return 'war'; if (/major|high|significant/.test(l)) return 'major'; if (/ongoing|moderate|limited|active/.test(l)) return 'ongoing'; if (/tension|unrest|low|stable|watch/.test(l)) return 'tension'; return 'ongoing'; };
  const srcLinks = s => (Array.isArray(s) ? s : s ? [s] : []).map(x => typeof x === 'string' ? { name: x.replace(/^https?:\/\/(www\.)?/, '').split('/')[0], url: x } : x).filter(x => x && x.url);
  const numOr = v => (v === null || v === '' || v === undefined || typeof v === 'boolean') ? NaN : Number(v);
  let caCache = { w: null, m: null, out: [] };
  function conflictsAll() {
    const wcol = KV.artMode ? KV.artFeed : KV.S.col.world, mdoc = KV.artMode ? 'art' : KV.S.doc['world/meta']; if (caCache.w === wcol && caCache.m === mdoc && caCache.rev === KV.rev) return caCache.out;
    const out = [], byKey = {};
    const add = (c, iso) => {
      if (typeof c === 'string') { const ex = byKey[c.toLowerCase()]; if (ex && iso) { if (!Array.isArray(ex.countries)) ex.countries = []; if (!ex.countries.includes(iso)) ex.countries.push(iso); } return; } // a country listing a conflict by its id
      if (!c || typeof c !== 'object' || Array.isArray(c) || !(c.title || c.name)) return;
      const key = String(c.id || c.title || c.name).toLowerCase(); let ex = byKey[key];
      if (!ex) { ex = Object.assign({}, c, { key, countries: [], title: String(c.title || c.name), level: normLevel(c.level), lat: numOr(c.lat), lon: numOr(c.lon) }); if (Math.abs(ex.lat) > 90 || Math.abs(ex.lon) > 180) { ex.lat = NaN; ex.lon = NaN; } out.push(ex); byKey[key] = ex; }
      const cs = Array.isArray(c.countries) ? c.countries : typeof c.countries === 'string' ? c.countries.split(/[\s,]+/) : [];
      cs.forEach(x => { if (typeof x === 'string' && /^[A-Z]{3}$/.test(x) && !ex.countries.includes(x)) ex.countries.push(x); }); if (iso && !ex.countries.includes(iso)) ex.countries.push(iso);
    };
    const m = meta(); (Array.isArray(m.conflicts) ? m.conflicts : []).forEach(c => add(c));
    const refs = [];
    Object.entries(world()).forEach(([iso, d]) => { if (!d || typeof d !== 'object') return; const list = Array.isArray(d.conflicts) ? d.conflicts : typeof d.conflicts === 'string' ? [d.conflicts] : d.conflict ? [d.conflict] : []; list.forEach(c => { if (typeof c === 'string') refs.push([c, iso]); else add(c, iso); }); });
    refs.forEach(([c, iso]) => add(c, iso));
    out.sort(KV.by(c => -(LEVEL[c.level] || 0) * 100 + (c.trend === 'worsening' ? -1 : 0)));
    caCache = { w: wcol, m: mdoc, out, rev: KV.rev }; return out;
  }
  function country(iso) {
    const d0 = world()[iso]; const d = d0 && typeof d0 === 'object' ? d0 : {}; const els = (Array.isArray(d.elections) ? d.elections : []).concat(d.nextElection ? [d.nextElection] : [], Array.isArray(d.otherElections) ? d.otherElections : []).filter(e => e && e.date);
    const uniq = []; els.forEach(e => { if (!uniq.some(u => u.date === e.date && u.type === e.type)) uniq.push(e); }); uniq.sort(KV.by(e => e.date));
    return { iso, name: d.name || WM.names && WM.names[iso] || iso, capital: d.capital, system: d.system || d.gov || d.government, head: d.headOfState || d.head, gov: d.headOfGov || d.leader || d.headOfGovernment, elections: uniq, watch: d.watch || d.notes || d.note, sources: srcLinks(d.sources), raw: d };
  }
  const cConflicts = iso => conflictsAll().filter(c => c.countries.includes(iso));
  const worstLevel = iso => { let w = null; cConflicts(iso).forEach(c => { if (!w || LEVEL[c.level] > LEVEL[w]) w = c.level; }); return w; };
  const elDate = s => { s = String(s || ''); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; if (/^\d{4}-\d{2}$/.test(s)) return s + '-28'; if (/^\d{4}$/.test(s)) return s + '-12-31'; return null; };
  const elLabel = s => { s = String(s || ''); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return KV.fmtDate(s, { day: '2-digit', month: 'short', year: 'numeric' }); if (/^\d{4}-\d{2}$/.test(s)) return KV.fmtDate(s + '-01', { month: 'short', year: 'numeric' }); return s; };
  const nextEl = iso => country(iso).elections.find(e => (elDate(e.date) || '') >= today());
  const soonEl = iso => { const e = nextEl(iso); const d = e && elDate(e.date); return d && KV.daysUntil(d) <= 183 ? e : null; };

  KV.actions.wmRetry = () => KV.render(true);
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); }); }
  function loadWorld() {
    if (WM.loading) return WM.loading;
    WM.loading = (async () => { if (!window.d3) await loadScript('lib/d3.min.js'); if (!window.topojson) await loadScript('lib/topojson-client.min.js'); const r = await fetch('data/countries-50m.json'); if (!r.ok) throw new Error('map data ' + r.status); return r.json(); })();
    WM.loading.catch(() => { WM.loading = null; });
    return WM.loading;
  }
  function buildWorld(topo) {
    const d3 = window.d3; const W = 960, H = 500;
    const wrap = document.createElement('div'); wrap.className = 'wmwrap';
    wrap.innerHTML = `<div class="wmmap"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="World map of conflicts and elections"></svg>
      <div class="wmctl"><button class="btn sm ghost" data-act="wmZoom" data-v="1.6" aria-label="zoom in">+</button><button class="btn sm ghost" data-act="wmZoom" data-v="0.625" aria-label="zoom out">−</button><button class="btn sm ghost" data-act="wmReset">reset</button></div>
      <div class="wmlegend meta"></div><div class="wmtip" hidden></div></div><aside class="wmpanel"></aside>`;
    const svg = d3.select(wrap.querySelector('svg')); const fc = window.topojson.feature(topo, topo.objects.countries);
    const proj = d3.geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], { type: 'Sphere' }); const path = d3.geoPath(proj);
    WM.names = {}; fc.features.forEach(f => { f.iso = NUM2ISO[f.id] || NAME2ISO[f.properties.name] || null; if (f.iso && !WM.names[f.iso]) WM.names[f.iso] = f.properties.name; });
    const g = svg.append('g'); g.append('path').attr('class', 'wsphere').attr('d', path({ type: 'Sphere' }));
    g.append('path').attr('class', 'wgrat').attr('d', path(d3.geoGraticule10()));
    WM.paths = g.append('g').selectAll('path').data(fc.features).join('path').attr('class', 'wc').attr('d', path)
      .on('mousemove', (ev, f) => { const tip = wrap.querySelector('.wmtip'); const rc = wrap.querySelector('.wmmap').getBoundingClientRect(); const lv = f.iso ? worstLevel(f.iso) : null; const el = f.iso ? nextEl(f.iso) : null; tip.hidden = false; tip.innerHTML = `<b>${E(f.iso ? country(f.iso).name : f.properties.name)}</b>${lv ? `<br><span>${E(LVLABEL[lv])}</span>` : ''}${el ? `<br><span>${E(el.type || 'election')} · ${E(elLabel(el.date))}</span>` : ''}`; tip.style.left = Math.min(ev.clientX - rc.left + 12, rc.width - 180) + 'px'; tip.style.top = (ev.clientY - rc.top + 12) + 'px'; })
      .on('mouseleave', () => { wrap.querySelector('.wmtip').hidden = true; })
      .on('click', (ev, f) => { if (!f.iso) return; selectCountry(f.iso, true); });
    WM.hot = svg.append('g').attr('class', 'whot'); WM.elg = svg.append('g').attr('class', 'wel0'); WM.cent = {};
    WM.feat = {}; fc.features.forEach(f => { if (f.iso && (!WM.feat[f.iso] || path.area(f) > path.area(WM.feat[f.iso]))) WM.feat[f.iso] = f; });
    WM.zoom = d3.zoom().scaleExtent([1, 24]).translateExtent([[-80, -40], [W + 80, H + 40]]).on('start', () => { WM.dragging = true; }).on('end', () => { WM.dragging = false; if (WM.pending) { WM.pending = false; KV.render(); } }).on('zoom', ev => { WM.t = ev.transform; g.attr('transform', ev.transform); placeHot(); });
    svg.call(WM.zoom).on('dblclick.zoom', null);
    Object.assign(WM, { wrap, svg, g, proj, path, W, H, built: true, panel: wrap.querySelector('.wmpanel') });
  }
  function placeHot() {
    const t = WM.t || window.d3.zoomIdentity; const cs = conflictsAll().filter(c => Number.isFinite(c.lat) && Number.isFinite(c.lon));
    const sel = WM.hot.selectAll('g.hs').data(cs, c => c.key).join(enter => { const e = enter.append('g').attr('class', c => 'hs lv-' + c.level); e.append('circle').attr('class', 'ring'); e.append('circle').attr('class', 'core'); e.append('title').text(c => c.title); e.on('click', (ev, c) => focusConflict(c.key)); return e; });
    sel.attr('class', c => 'hs lv-' + c.level).attr('transform', c => { const p = WM.proj([c.lon, c.lat]); return p ? `translate(${t.applyX(p[0])},${t.applyY(p[1])})` : 'translate(-99,-99)'; });
    sel.select('.core').attr('r', c => HR[c.level] || 4); sel.select('.ring').attr('r', c => (HR[c.level] || 4) + 1);
    // a diamond on every country that votes within six months (a marker, so a big country is no louder than a small one)
    const els = Object.keys(world()).filter(iso => WM.feat[iso] && soonEl(iso));
    const em = WM.elg.selectAll('rect.em').data(els, d => d).join(enter => { const r = enter.append('rect').attr('class', 'em').attr('width', 7).attr('height', 7); r.append('title'); r.on('click', (ev, iso) => selectCountry(iso, true)); return r; });
    em.attr('transform', iso => { const c = WM.cent[iso] || (WM.cent[iso] = WM.path.centroid(mainLand(iso))); return c && isFinite(c[0]) ? `translate(${t.applyX(c[0])},${t.applyY(c[1]) - 1}) rotate(45) translate(-3.5,-3.5)` : 'translate(-99,-99)'; });
    em.select('title').text(iso => { const e = soonEl(iso); return `${country(iso).name}: ${e ? (e.type || 'election') + ' · ' + elLabel(e.date) : 'election'}`; });
  }
  const HR = { war: 7, major: 5.8, ongoing: 4.6, tension: 3.6 };
  // the main landmasses of a country: France without Guiana and Réunion
  function mainLand(iso) { const f0 = WM.feat[iso]; if (!f0 || !f0.geometry || f0.geometry.type !== 'MultiPolygon') return f0; const parts = f0.geometry.coordinates.map(c => ({ c, a: WM.path.area({ type: 'Polygon', coordinates: c }) })); const big = Math.max(...parts.map(x => x.a)); return { type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: parts.filter(x => x.a >= big * 0.25).map(x => x.c) } }; }
  function paintWorld() {
    if (!WM.built) return; WM.paths.attr('class', f => { const lv = f.iso ? worstLevel(f.iso) : null; return 'wc' + (lv ? ' lv-' + lv : '') + (f.iso && f.iso === WM.sel ? ' sel' : ''); });
    placeHot();
    WM.wrap.querySelector('.wmlegend').innerHTML = ['war', 'major', 'ongoing', 'tension'].map(l => `<span><i class="lg lv-${l}" style="width:${Math.round(HR[l] * 2)}px;height:${Math.round(HR[l] * 2)}px"></i>${E(LVLABEL[l])}</span>`).join('') + '<span><i class="lg el"></i>votes within 6 months</span>';
    paintCountry();
  }
  function zoomTo(iso) {
    const f0 = WM.feat[iso]; if (!f0) return; const f = mainLand(iso); // zoom to the main landmasses, not France + Guiana + Réunion
    const [[x0, y0], [x1, y1]] = WM.path.bounds(f); let dx = x1 - x0, dy = y1 - y0; if (dx > WM.W * 0.6) return; // skip wrapping giants
    const k = clamp(0.7 / Math.max(dx / WM.W, dy / WM.H), 1, 14); const x = (x0 + x1) / 2, y = (y0 + y1) / 2;
    WM.svg.transition().duration(650).call(WM.zoom.transform, window.d3.zoomIdentity.translate(WM.W / 2, WM.H / 2).scale(k).translate(-x, -y));
  }
  function selectCountry(iso, zoom) { WM.sel = iso; paintWorld(); if (zoom) zoomTo(iso); if (matchMedia('(max-width:760px)').matches) WM.panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  function focusConflict(key) { const c = conflictsAll().find(x => x.key === key); if (!c) return; const iso = c.countries[0]; if (iso) selectCountry(iso, true); }
  function paintCountry() {
    const P = WM.panel; if (!P) return; const iso = WM.sel;
    if (!iso) {
      const all = conflictsAll(); const n = all.length; const by = {}; all.forEach(c => { by[c.level] = (by[c.level] || 0) + 1; });
      const worse = all.filter(c => /worsen|escalat|deteriorat/i.test(String(c.trend || ''))).slice(0, 6);
      const t0 = today(); const soon = []; Object.keys(world()).forEach(k => { const e = nextEl(k); const d = e && elDate(e.date); if (d && d >= t0 && /^\d{4}-\d{2}-\d{2}$/.test(String(e.date))) soon.push({ iso: k, e, d }); }); soon.sort(KV.by(x => x.d));
      P.innerHTML = `<div class="strip"><span>World</span><b>${n} conflict${n === 1 ? '' : 's'} tracked</b></div><div class="body"><div class="wpgrid"><div class="stack" style="gap:10px">
        ${n ? `<div style="display:flex;flex-wrap:wrap;gap:6px 14px">${['war', 'major', 'ongoing', 'tension'].filter(l => by[l]).map(l => `<span style="display:inline-flex;align-items:baseline;gap:6px"><span class="num" style="font-size:26px">${by[l]}</span><span class="tag lvtag lv-${l}">${E(LVLABEL[l])}</span></span>`).join('')}</div>` : ''}
        <div class="meta">A dot sits where each conflict is, bigger and redder the worse it is. The countries involved carry a faint tint. Diamonds mark countries that vote within six months. Click any country for its file.</div></div>
        <div class="stack" style="gap:10px">${worse.length ? `<div><div class="label">Getting worse</div>${worse.map(c => `<div class="row lnkrow" data-act="worldFocus" data-iso="${E(c.countries[0] || '')}" style="padding:6px 0"><span class="tag lvtag lv-${c.level}">${E(c.level)}</span><span class="t"><b>${E(c.title)}</b></span></div>`).join('')}</div>` : ''}
        ${soon.length ? `<div><div class="label">Voting next</div>${soon.slice(0, 3).map(x => `<div class="row lnkrow" data-act="worldFocus" data-iso="${E(x.iso)}" style="padding:6px 0"><span class="mono nw" style="font-size:13px;color:var(--accent);min-width:88px">${KV.T(x.d)}</span><span class="t"><b>${E(country(x.iso).name)}</b> <span class="meta">${E(x.e.type || 'election')}</span></span></div>`).join('')}</div>` : ''}</div>
      </div></div>`; return; }
    const c = country(iso); const cs = cConflicts(iso); const ne = nextEl(iso);
    const wiki = `https://en.wikipedia.org/wiki/${encodeURIComponent(String(c.name).replace(/ /g, '_'))}`;
    P.innerHTML = `<div class="strip"><span>${E(iso)}</span><b><a href="#" data-act="wmDesel" style="color:inherit" aria-label="close">✕</a></b></div><div class="body"><div class="wpgrid"><div class="stack" style="gap:10px">
      <div class="mmtitle">${E(c.name)}</div>
      <div class="dkv wkv">${c.capital ? `<b>Capital</b><span>${E(c.capital)}</span>` : ''}${c.system ? `<b>System</b><span>${E(c.system)}</span>` : ''}${c.head ? `<b>Head of state</b><span>${E(c.head)}</span>` : ''}${c.gov ? `<b>Government</b><span>${E(c.gov)}</span>` : ''}</div>
      ${ne ? `<div class="wel"><span class="num" style="font-size:30px;color:var(--accent);white-space:nowrap;flex:none">${elDate(ne.date) && /^\d{4}-\d{2}-\d{2}$/.test(ne.date) ? KV.Tbig(ne.date) : E(elLabel(ne.date))}</span><div><b>${E(ne.type || 'Election')}</b><div class="meta">${E(elLabel(ne.date))}${ne.note ? ' · ' + E(ne.note) : ''}</div></div></div>` : (() => { const tb = c.elections.find(e => !elDate(e.date)); return tb ? `<div class="wel"><span class="num" style="font-size:24px;color:var(--mute);white-space:nowrap;flex:none">${E(String(tb.date).toUpperCase().slice(0, 6))}</span><div><b>${E(tb.type || 'Election')}</b><div class="meta">${tb.note ? E(tb.note) : 'no date set'}</div></div></div>` : `<div class="meta">No upcoming national election on file.</div>`; })()}
      ${c.elections.filter(e => e !== ne && (elDate(e.date) || '') >= today()).map(e => `<div class="meta">then: ${E(e.type || 'election')} · ${E(elLabel(e.date))}</div>`).join('')}
      </div><div class="stack" style="gap:10px">
      ${cs.length ? `<div><div class="label">Conflicts · ${cs.length}</div>${cs.map(x => `<div class="wcon"><div><span class="tag lvtag lv-${x.level}">${E(x.level)}</span> <b>${E(x.title)}</b></div>${x.summary ? `<div class="meta" style="color:var(--ink)">${E(x.summary)}</div>` : ''}<div class="meta">${x.since ? 'since ' + E(x.since) : ''}${x.trend ? ' · ' + E(x.trend) : ''}${x.parties ? ' · ' + E(Array.isArray(x.parties) ? x.parties.join(', ') : x.parties) : ''}${x.casualties || x.fatalities ? ' · ' + E(x.casualties || x.fatalities) : ''}</div>${srcLinks(x.sources).length ? `<div class="meta">${srcLinks(x.sources).map(s => `<a href="${E(KV.safeUrl(s.url))}" target="_blank" rel="noopener">${E(s.name || 'source')}</a>`).join(' · ')}</div>` : ''}</div>`).join('')}</div>` : '<div class="meta">No active conflict on file.</div>'}
      ${c.watch ? `<div class="iq"><span class="label">Watch</span><div>${E(c.watch)}</div></div>` : ''}
      <div class="meta wlinks"><a href="${E(wiki)}" target="_blank" rel="noopener">Wikipedia</a><a href="https://www.cfr.org/global-conflict-tracker" target="_blank" rel="noopener">CFR tracker</a><a href="https://www.crisisgroup.org/crisiswatch" target="_blank" rel="noopener">CrisisWatch</a><a href="https://www.electionguide.org/elections/upcoming/" target="_blank" rel="noopener">ElectionGuide</a>${c.sources.map(s => `<a href="${E(KV.safeUrl(s.url))}" target="_blank" rel="noopener">${E(s.name || 'source')}</a>`).join('')}</div>
    </div></div></div>`;
  }
  KV.actions.wmZoom = el => { if (WM.built) WM.svg.transition().duration(300).call(WM.zoom.scaleBy, Number(el.dataset.v)); };
  KV.actions.wmReset = () => { if (WM.built) WM.svg.transition().duration(500).call(WM.zoom.transform, window.d3.zoomIdentity); };
  KV.actions.wmDesel = () => { WM.sel = null; paintWorld(); };
  KV.actions.worldFocus = el => { const iso = el.dataset.iso; if (!iso) return; document.getElementById('wmHost') && document.getElementById('wmHost').scrollIntoView({ behavior: 'smooth', block: 'start' }); if (WM.built) selectCountry(iso, true); else WM.sel = iso; };
  KV.actions.worldRefresh = async () => { const r = await KV.request('refresh world map: conflicts and next elections'); KV.toast(r === 'sent' ? `${KV.names.assistant} is refreshing the world map` : r === 'dup' ? 'Already refreshing (asked in the last 30 min)' : `Queued for ${KV.names.assistant}`); };

  KV.views.world = function () {
    const cs = conflictsAll(); const m = meta(); const t0 = today();
    const els = []; Object.keys(world()).forEach(iso => { country(iso).elections.forEach(e => { const d = elDate(e.date); if (d && d >= t0 && KV.daysUntil(d) <= 366) els.push({ iso, e, d }); }); }); els.sort(KV.by(x => x.d));
    const age = m.updatedAt ? Math.round((Date.now() - new Date(m.updatedAt)) / 86400000) : null;
    const trackers = m.trackers || [];
    return `<div class="hdr"><div><div class="label">Think · ${cs.length} conflicts · ${els.length} elections in the next 12 months</div><div class="num big">WOR<b>LD</b></div></div><div class="meta" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${m.updatedAt ? `updated ${age === 0 ? 'today' : age + ' d ago'} (${E(KV.fmtDate(new Date(m.updatedAt), { day: '2-digit', month: 'short' }))})` : 'not updated yet'}<button class="btn ghost sm" data-act="worldRefresh">↻ refresh</button></div></div>
      <div class="stack">
        <div id="wmHost" class="wmhost"><div class="empty">Loading the map…</div></div>
        <div class="grid2">
          <section class="card"><div class="strip"><span>Active conflicts</span><b>worst first</b></div><div class="body" style="gap:0">${cs.map(c => `<div class="row lnkrow" data-act="worldFocus" data-iso="${E(c.countries[0] || '')}"><span class="tag lvtag lv-${c.level}">${E(c.level)}</span><span class="t"><b>${E(c.title)}</b><div class="meta">${c.countries.map(x => E(country(x).name)).join(', ')}${c.trend ? ' · ' + E(c.trend) : ''}</div></span></div>`).join('') || '<div class="empty">No conflict data yet. Press refresh.</div>'}</div></section>
          <section class="card"><div class="strip"><span>Upcoming elections</span><b>next 12 months</b></div><div class="body" style="gap:0">${els.map(x => `<div class="row lnkrow" data-act="worldFocus" data-iso="${E(x.iso)}"><span class="num" style="width:70px;font-size:24px;color:${KV.daysUntil(x.d) <= 30 ? 'var(--accent)' : 'inherit'}">${/^\d{4}-\d{2}-\d{2}$/.test(x.e.date) ? KV.Tbig(x.d) : E(elLabel(x.e.date))}</span><span class="t"><b>${E(country(x.iso).name)}</b><div class="meta">${E(x.e.type || 'election')} · ${E(elLabel(x.e.date))}${x.e.note ? ' · ' + E(x.e.note) : ''}</div></span></div>`).join('') || '<div class="empty">No election data yet.</div>'}</div></section>
        </div>
        ${trackers.length ? `<section class="card"><div class="strip"><span>Live trackers</span><b>open in your browser</b></div><div class="body" style="gap:0">${trackers.map(t => `<div class="row"><span class="t"><a href="${E(KV.safeUrl(t.url))}" target="_blank" rel="noopener"><b>${E(t.name)}</b></a><div class="meta">${E(t.what || '')}</div></span><a class="btn x" href="${E(KV.safeUrl(t.url))}" target="_blank" rel="noopener">open ↗</a></div>`).join('')}</div></section>` : ''}
      </div>`;
  };
  function mountWorld() {
    const host = document.getElementById('wmHost'); if (!host) return;
    if (WM.built) { host.innerHTML = ''; host.appendChild(WM.wrap); paintWorld(); return; }
    loadWorld().then(topo => { if (!WM.built) buildWorld(topo); const h = document.getElementById('wmHost'); if (!h) return; h.innerHTML = ''; h.appendChild(WM.wrap); paintWorld(); if (WM.sel) zoomTo(WM.sel); })
      .catch(e => { const h = document.getElementById('wmHost'); if (h) h.innerHTML = `<div class="empty">The map could not load (${E(e.message)}). Usually a dropped connection. <button class="btn sm" data-act="wmRetry">Try again</button></div>`; });
  }

  /* ---------- mount hooks + render guard ---------- */
  fetch('data/ideas/lens-members.json').then(r => r.ok ? r.json() : null).then(j => { if (!j) return; LDATA = j; if (MM.built) { recalcLens(); if (KV.view === 'mindmap' && MM.wrap && MM.wrap.isConnected) { paintChips(); paintPanel(); } } }).catch(() => {});
  /* canon pack: ideas that ship with the page are written into the database once, so they sync, take notes and can be deleted like any other idea */
  const CANON = 'canon-2026-11-15';
  /* one pack of ideas: copied into the database once (a marker on ideas/canon remembers it), so a pack idea can be edited or deleted like any other */
  async function importPack(NAME) {
    const st = KV.doc('ideas/canon'); if (st.packs && st.packs[NAME]) return;
    const have = KV.S.col.ideas || {}; if (Object.keys(have).length < 40) return; // never seed an empty or half-synced library
    const res = await fetch('data/ideas/' + NAME + '.json'); if (!res.ok) return; const pack = await res.json(); if (!pack || !Array.isArray(pack.ideas)) return; const todo = pack.ideas.filter(x => x && x.id && x.data && !have[x.id]);
    if (todo.length) KV.toast('Adding ' + todo.length + ' checked ideas to the map…');
    for (let k = 0; k < todo.length; k += 6) { await Promise.all(todo.slice(k, k + 6).map(x => KV.save('ideas', x.id, x.data))); await new Promise(r => setTimeout(r, 260)); }
    for (const p of (pack.patches || [])) { const d = KV.S.col.ideas[p.id]; if (!d || !Array.isArray(d.links)) continue; let links = d.links.map(l => Object.assign({}, l)), hit = false;
      if (p.op === 'relink' && KV.S.col.ideas[p.to] && !links.some(l => l.to === p.to)) links.forEach(l => { if (l.to === p.from) { l.to = p.to; hit = true; } });
      if (p.op === 'retype') links.forEach(l => { if (l.to === p.to && l.type !== p.type) { l.type = p.type; hit = true; } });
      if (hit) await KV.save('ideas', p.id, Object.assign({}, d, { links })); }
    for (const b of (pack.bridges || [])) { const d = KV.S.col.ideas[b.a]; if (!d || !KV.S.col.ideas[b.b] || KV.linkOf(linkKey(b.a, b.b))) continue; await KV.save('ideas', b.a, Object.assign({}, d, { links: (d.links || []).concat([Object.assign({ to: b.b, type: b.type, why: b.why }, b.basis ? { basis: b.basis } : {}, b.src && b.src.url ? { src: b.src } : {})]) })); }
    const now = KV.doc('ideas/canon'); await KV.setDoc('ideas/canon', Object.assign({}, now, { packs: Object.assign({}, now.packs || {}, { [NAME]: { at: new Date().toISOString(), added: todo.length } }) })); // keeps the other markers on the doc
    if (todo.length) KV.toast(todo.length + ' ideas added · ' + Object.keys(KV.S.col.ideas).length + ' on the map');
  }
  async function importCanon() {
    if (importCanon.busy) return; importCanon.busy = true;
    try {
      if (!KV.dbGone) { await KV.whenLoaded('col:ideas', 25000); if (!KV.loaded['col:ideas']) return; await KV.whenLoaded('ideas/canon', 12000); }
      let more = []; try { const r = await fetch('data/ideas/packs.json'); if (r.ok) { const j = await r.json(); if (Array.isArray(j)) more = j.filter(n => typeof n === 'string' && /^[\w-]+$/.test(n) && n !== CANON); } } catch (e) { /* no list here: the canon pack alone */ }
      for (const name of [CANON].concat(more)) { try { await importPack(name); } catch (e) { console.warn('idea pack', name, e); } }
    } catch (e) { console.warn('canon import', e); } finally { importCanon.busy = false; }
  }
  setTimeout(importCanon, 3000);
  /* rechecks: better verification sources for ideas already in the database (data/ideas/rechecks.json), applied once per file version */
  async function applyRechecks() {
    if (applyRechecks.busy || KV.dbGone) return; applyRechecks.busy = true;
    try {
      await KV.whenLoaded('col:ideas', 25000); await KV.whenLoaded('ideas/canon', 12000);
      if (!KV.loaded['col:ideas'] || !KV.loaded['ideas/canon']) return;            // never write the marker over a doc that has not arrived
      const res = await fetch('data/ideas/rechecks.json'); if (!res.ok) return; const pack = await res.json();
      const st = KV.doc('ideas/canon'); if (!pack || !pack.v || !pack.checked || (st.rechecks && st.rechecks[pack.v])) return;
      const have = KV.S.col.ideas || {}; if (Object.keys(have).length < 40) return;
      const skip = pack.skipOrigins || []; const todo = Object.keys(pack.checked).filter(id => { const d = have[id], c = pack.checked[id]; return d && c && c.url && skip.indexOf(d.origin) < 0 && !(d.checked && d.checked.url === c.url && d.checked.on === c.on); });
      for (let k = 0; k < todo.length; k += 6) { await Promise.all(todo.slice(k, k + 6).map(id => KV.S.col.ideas[id] ? KV.save('ideas', id, Object.assign({}, KV.S.col.ideas[id], { checked: pack.checked[id] })) : null)); await new Promise(r => setTimeout(r, 260)); }
      const work = {}; // one save per idea, however many fixes touch it
      for (const f of (pack.fixes || [])) { const d = KV.S.col.ideas[f.id]; if (!d || !Array.isArray(d.links)) continue; const w = work[f.id] || (work[f.id] = { links: d.links.map(l => Object.assign({}, l)), hit: false });
        if (f.op === 'rewhy') w.links.forEach(l => { if (l.to === f.to && l.why !== f.why) { l.why = f.why; w.hit = true; } });
        if (f.op === 'retype') w.links.forEach(l => { if (l.to === f.to && l.type !== f.type) { l.type = f.type; w.hit = true; } });
        if (f.op === 'src' && f.src && f.src.url) w.links.forEach(l => { if (l.to === f.to && !(l.src && l.src.url === f.src.url)) { l.src = f.src; w.hit = true; } });
        if (f.op === 'basis' && f.map) w.links.forEach(l => { const b = f.map[l.to]; if (b && l.basis !== b) { l.basis = b; w.hit = true; } });
        if (f.op === 'unlink') { const n = w.links.length; w.links = w.links.filter(l => l.to !== f.to); if (w.links.length !== n) w.hit = true; } }
      const ids = Object.keys(work).filter(id => work[id].hit); const fixed = ids.length;
      for (let k = 0; k < ids.length; k += 6) { await Promise.all(ids.slice(k, k + 6).map(id => KV.S.col.ideas[id] ? KV.save('ideas', id, Object.assign({}, KV.S.col.ideas[id], { links: work[id].links })) : null)); await new Promise(r => setTimeout(r, 260)); }
      await KV.setDoc('ideas/canon', Object.assign({}, KV.doc('ideas/canon'), { rechecks: Object.assign({}, st.rechecks || {}, { [pack.v]: { at: new Date().toISOString(), updated: todo.length } }) }));
      if (todo.length || fixed) KV.toast([todo.length ? todo.length + ' ideas now cite academic sources' : '', fixed ? 'links on ' + fixed + ' ideas now say what they rest on' : ''].filter(Boolean).join(' · '));
    } catch (e) { console.warn('rechecks', e); } finally { applyRechecks.busy = false; }
  }
  setTimeout(applyRechecks, 9000);
  KV.hooks.afterRender.push(view => {
    if (view === 'mindmap') mountMM(); else if (MM.raf) { cancelAnimationFrame(MM.raf); MM.raf = 0; }
    if (view === 'world') mountWorld();
  });
  const _render = KV.render;
  KV.render = function (force) {
    if (!force && ((KV.view === 'mindmap' && MM.dragging) || (KV.view === 'world' && WM.dragging))) { if (KV.view === 'mindmap') MM.pending = true; else WM.pending = true; return; }
    return _render.apply(this, arguments);
  };
  // theme switch repaints canvas colours on next mount (render(true) remounts)

})(window.KV);
