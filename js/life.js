/* Venture - Life: Kitchen, Wardrobe (wishlist), Debrief */
(function (KV) {
  const E = KV.esc, pad = n => String(n).padStart(2, '0');
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const AISLES = ['produce', 'bakery', 'dairy', 'meat/fish', 'dry goods', 'frozen', 'drinks', 'household', 'other'];

  /* ---------- Kitchen: a cookbook you browse, a week you plan, a list that writes itself ---------- */
  KV.kitchenWeek = 0; KV.kitchenTab = 'cookbook';
  KV.recipeFilter = { q: '', c: '', t: '', time: '', sort: 'cuisine' };
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const famOf = r => { const c = KV.str(r.cuisine || '').trim(); return c.split(' - ')[0].split(' / ')[0].trim().slice(0, 40) || 'Other'; };
  const isMomFam = f => /^mom/i.test(f) ? 1 : 0;
  const OTHER = 'More cuisines'; let famN = {}; // cuisines with a single recipe share one chip and one chapter
  const chapOf = r => { const f = famOf(r); return famN[f] === 1 && !isMomFam(f) ? OTHER : f; };
  const chapSort = (a, b, na, nb) => (isMomFam(b) - isMomFam(a)) || ((a === OTHER) - (b === OTHER)) || nb - na || a.localeCompare(b);
  const tagsOf = r => (Array.isArray(r.tags) ? r.tags : KV.str(r.tags || '').split(',')).map(t => String(t).trim().toLowerCase()).filter(Boolean);
  const isMom = r => !!isMomFam(famOf(r)) || tagsOf(r).includes("mom's");
  const minsLabel = m => !(m > 0) ? '' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`;
  const TYPE_TAGS = ['quick', 'easy', 'veg', 'vegan', 'pasta', 'noodles', 'rice', 'soup', 'bread', 'baking', 'pastry', 'dessert', 'breakfast', 'chicken', 'beef', 'pork', 'seafood', 'fried', 'curry', 'tacos', 'pizza', 'slow', 'spicy', 'party', 'project'];
  const TIMES = { quick: ['30 min or less', m => m > 0 && m <= 30], mid: ['30-60 min', m => m > 30 && m <= 60], long: ['1-2 h', m => m > 60 && m <= 120], project: ['over 2 h', m => m > 120] };
  const AISLE_ORDER = ['produce', 'bakery', 'dairy', 'meat', 'meat/fish', 'seafood', 'dry goods', 'spices', 'frozen', 'drinks', 'household', 'other'];
  // every recipe made safe to draw: a name that is text, ingredients that are a list of named things
  const recipesAll = () => { const xs = recipesRaw(); famN = {}; xs.forEach(r => { famN[famOf(r)] = (famN[famOf(r)] || 0) + 1; }); return xs; };
  const recipesRaw = () => KV.list('recipes').map(r => Object.assign(r, { name: (typeof r.name === 'string' && r.name.trim()) || KV.str(r.name) || KV.str(r.title) || 'Untitled recipe', ingredients: (Array.isArray(r.ingredients) ? r.ingredients : []).filter(i => isObj(i) && i.name != null && String(i.name).trim()) })).sort(KV.by(r => r.name.toLowerCase()));
  KV.recipesAll = recipesAll;
  const planSlots = () => { const s = KV.doc('kitchen/plan').slots; return isObj(s) ? s : {}; };
  const plannedMap = slots => { const t0 = KV.today(), m = {}; Object.keys(slots).sort().forEach(k => { const d = k.slice(0, 10), rid = slots[k]; if (typeof rid === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= t0 && !m[rid]) m[rid] = d; }); return m; };
  function filteredRecipes(recipes) {
    const F = KV.recipeFilter; let xs = recipes;
    if (F.c) xs = xs.filter(r => chapOf(r) === F.c);
    if (F.t) xs = xs.filter(r => tagsOf(r).includes(F.t) || (F.t === 'veg' && tagsOf(r).includes('vegan')));
    if (F.time && TIMES[F.time]) xs = xs.filter(r => TIMES[F.time][1](Number(r.mins)));
    if (F.q) { const q = F.q.toLowerCase(); xs = xs.filter(r => [r.name, KV.str(r.cuisine || ''), tagsOf(r).join(' '), KV.str(r.description || ''), r.ingredients.map(i => i.name).join(' ')].join(' ').toLowerCase().includes(q)); }
    return xs;
  }
  function rcard(r, planned) {
    const tags = tagsOf(r).filter(t => t !== "mom's").slice(0, 4); const p = planned[r.id];
    return `<button class="rcard ${isMom(r) ? 'mom' : ''}" data-act="cookOpen" data-id="${E(r.id)}"><span class="rtop"><span>${E(KV.str(r.cuisine || ''))}</span><span class="time">${E(minsLabel(Number(r.mins)))}</span></span><b>${E(r.name)}</b>${r.description ? `<span class="rdesc">${E(KV.str(r.description))}</span>` : ''}<span class="rtags">${p ? `<span class="planned">planned ${p === KV.today() ? 'today' : E(KV.fmtDate(p, { weekday: 'short' }))}</span>` : ''}${tags.map(t => `<span>${E(t)}</span>`).join('')}</span></button>`;
  }
  function recipeGrid(recipes, slots) {
    const F = KV.recipeFilter; const xs = filteredRecipes(recipes); const planned = plannedMap(slots);
    if (!xs.length) return `<div class="empty">${recipes.length ? 'No recipes match. Clear a filter or the search.' : 'No recipes yet. Add one below, or paste a link and ' + E(KV.names.assistant) + ' imports it.'}</div>`;
    if (F.sort === 'time') return `<div class="kgrid">${xs.slice().sort(KV.by(r => (Number(r.mins) > 0 ? Number(r.mins) : 99999))).map(r => rcard(r, planned)).join('')}</div>`;
    if (F.sort === 'az' || F.q) return `<div class="kgrid">${xs.map(r => rcard(r, planned)).join('')}</div>`;
    const by = {}; xs.forEach(r => (by[chapOf(r)] = by[chapOf(r)] || []).push(r)); // chapters, like a cookbook: Mom's first, then the biggest
    return Object.entries(by).sort((a, b) => chapSort(a[0], b[0], a[1].length, b[1].length)).map(([f, list]) => `<div class="ksec"><b>${E(f)}</b><span class="meta">${list.length}</span></div><div class="kgrid">${list.map(r => rcard(r, planned)).join('')}</div>`).join('');
  }
  const countLine = recipes => { const n = filteredRecipes(recipes).length; return n === recipes.length ? `${n} recipes` : `${n} of ${recipes.length}`; };
  const ingLine = i => `${i.qty != null ? i.qty : ''} ${KV.str(i.unit || '')} ${KV.str(i.name)}${i.aisle ? ' @' + KV.str(i.aisle) : ''}`.replace(/\s+/g, ' ').trim();
  function recipeForm(editing) {
    const e = editing || {};
    return `<form class="form" data-form="recipe"><input type="hidden" name="id" value="${editing ? E(editing.id) : ''}">
      <label class="full"><span>Name</span><input class="in" name="name" required value="${E(editing ? editing.name : '')}" placeholder="Shakshuka"></label>
      <label><span>Cuisine</span><input class="in" name="cuisine" value="${E(KV.str(e.cuisine || ''))}" placeholder="Italian - Rome"></label>
      <label><span>Minutes</span><input class="in" type="number" min="0" name="mins" value="${editing ? E(e.mins || '') : ''}"></label>
      <label><span>Portions</span><input class="in" type="number" min="1" name="portions" value="${editing ? E(e.portions || 2) : 2}"></label>
      <label><span>Tags</span><input class="in" name="tags" value="${E(editing ? tagsOf(e).join(', ') : '')}" placeholder="veg, quick, pasta"></label>
      <label class="full"><span>In a sentence</span><input class="in" name="description" value="${E(KV.str(e.description || ''))}" placeholder="what it is and why you like it"></label>
      <label class="full"><span>Ingredients, one per line: amount unit name @aisle</span><textarea class="in" name="ingredients" rows="7" placeholder="6 eggs @dairy\n400 g chopped tomatoes @dry goods\n1 onion @produce">${editing ? e.ingredients.map(i => E(ingLine(i))).join('\n') : ''}</textarea></label>
      <label class="full"><span>Method, one step per line (start a line with "Tip:" for a tip)</span><textarea class="in" name="method" rows="7">${E(editing ? KV.str(e.method || '') : '')}</textarea></label>
      <div class="full" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn">${editing ? 'Save recipe' : 'Add recipe'}</button>${editing ? `<button type="button" class="btn ghost" data-act="recipeDel" data-id="${E(editing.id)}">Delete</button><button type="button" class="btn x" data-act="recipeCancel">cancel</button>` : ''}</div>
    </form>`;
  }
  function tonightCard(recipes, slots) {
    const t0 = KV.today(); const rid = slots[t0 + '-dinner']; const r = typeof rid === 'string' ? recipes.find(x => x.id === rid) : null; const soon = KV.useSoonLine ? KV.useSoonLine() : '';
    if (r) return `<section class="card hot"><div class="strip"><span>Tonight</span><b>${E(minsLabel(Number(r.mins)))}${r.portions ? ' · ' + E(r.portions) + ' portions' : ''}</b></div><div class="body"><div class="tonight"><span class="tn">${E(r.name)}</span><button class="btn sm" data-act="cookOpen" data-id="${E(r.id)}">Start cooking</button><a class="meta" href="#" data-act="kTab" data-v="week">change the plan</a></div>${soon}</div></section>`;
    const quick = recipes.filter(x => Number(x.mins) > 0 && Number(x.mins) <= 30); const doy = Math.floor(Date.now() / 86400000);
    const picks = quick.length ? [0, 1, 2].map(i => quick[(doy * 3 + i * 7) % quick.length]).filter((x, i, a) => a.indexOf(x) === i) : [];
    return `<section class="card"><div class="strip"><span>Tonight</span><b>${rid === '__left' ? 'leftovers' : rid === '__out' ? 'eating out' : 'nothing planned'}</b></div><div class="body"><div class="tonight">${picks.length ? `<span class="meta">Quick ideas:</span>${picks.map(x => `<button class="kchip" data-act="cookOpen" data-id="${E(x.id)}">${E(x.name)}<i>${E(minsLabel(Number(x.mins)))}</i></button>`).join('')}` : '<span class="meta">Open a recipe and plan it for tonight.</span>'}</div>${soon}</div></section>`;
  }
  function cookbookTab(recipes, slots) {
    const F = KV.recipeFilter; const editing = KV.param && KV.param.recipe ? recipes.find(r => r.id === KV.param.recipe) : null;
    const fams = {}; recipes.forEach(r => { fams[chapOf(r)] = (fams[chapOf(r)] || 0) + 1; });
    const famList = Object.entries(fams).sort((a, b) => chapSort(a[0], b[0], a[1], b[1]));
    const tagCount = {}; recipes.forEach(r => new Set(tagsOf(r)).forEach(t => { tagCount[t] = (tagCount[t] || 0) + 1; }));
    const top = TYPE_TAGS.filter(t => tagCount[t] >= 2).sort((a, b) => tagCount[b] - tagCount[a]).slice(0, 12); const types = TYPE_TAGS.filter(t => top.includes(t) || F.t === t);
    const chip = (k, v, label, n, cls) => `<button class="kchip ${(F[k] || '') === v ? 'on' : ''} ${cls || ''}" data-act="kFilter" data-k="${k}" data-v="${E(v)}">${E(label)}${n != null ? `<i>${n}</i>` : ''}</button>`;
    return `<div class="stack">
      ${editing ? `<section class="card hot" id="recipeedit"><div class="strip"><span>Edit recipe</span><b>${E(editing.name)}</b></div><div class="body">${recipeForm(editing)}</div></section>` : tonightCard(recipes, slots)}
      <section class="card"><div class="strip"><span>Cookbook</span><b id="recipecount">${countLine(recipes)}</b></div><div class="body">
        <div class="kbar"><input class="in" id="recipeq" type="search" aria-label="Search recipes" placeholder="search dishes, ingredients, tags" value="${E(F.q || '')}" autocomplete="off">
          <select class="in" data-change="kSort" style="width:auto" aria-label="Sort"><option value="cuisine" ${F.sort === 'cuisine' ? 'selected' : ''}>by cuisine</option><option value="az" ${F.sort === 'az' ? 'selected' : ''}>A to Z</option><option value="time" ${F.sort === 'time' ? 'selected' : ''}>quickest first</option></select>
          <button class="btn ghost sm" data-act="kSurprise" title="open a random recipe from what is shown">Surprise me</button>${F.c || F.t || F.time || F.q ? '<button class="btn x" data-act="kClear">clear filters</button>' : ''}</div>
        <div class="kfacets">
          <div class="chips">${chip('c', '', 'All', recipes.length)}${famList.map(([f, n]) => chip('c', f, f, n, isMomFam(f) ? 'mom' : '')).join('')}</div>
          <div class="chips">${Object.entries(TIMES).map(([k, [l]]) => chip('time', k, l)).join('')}${types.length ? '<span class="meta" aria-hidden="true">·</span>' : ''}${types.map(t => chip('t', t, t)).join('')}</div>
        </div>
        <div id="recipegrid">${recipeGrid(recipes, slots)}</div>
      </div></section>
      <div class="grid2">
        ${editing ? '' : `<section class="card"><div class="strip"><span>Add a recipe</span><b>by hand</b></div><div class="body">${recipeForm(null)}</div></section>`}
        <section class="card"><div class="strip"><span>Import from a link</span><b>${E(KV.names.assistant)} fills it in</b></div><div class="body"><form class="form" data-form="recipeImport" style="grid-template-columns:1fr auto"><input class="in" name="url" type="url" aria-label="Recipe link to import" placeholder="paste a recipe link" required><button class="btn ghost sm">Import</button></form><div class="meta">Ingredients come in metric with aisles, the method one step per line.</div></div></section>
      </div>
    </div>`;
  }
  function groceryData(recipes, slots, ws) {
    const plan = KV.doc('kitchen/plan'); const wk = KV.ymd(ws); const byId = {}; recipes.forEach(r => { byId[r.id] = r; });
    const pantry = (Array.isArray(KV.doc('kitchen/pantry').items) ? KV.doc('kitchen/pantry').items : []).map(s => KV.str(s).toLowerCase()).filter(Boolean);
    const need = {};
    for (let i = 0; i < 7; i++) for (const m of ['lunch', 'dinner']) { const r = byId[slots[`${KV.ymd(KV.addDays(ws, i))}-${m}`]]; if (!r) continue; r.ingredients.forEach(ing => { const nm = String(ing.name).toLowerCase(); if (pantry.includes(nm)) return; const unit = KV.str(ing.unit || ''); const k = nm + '|' + unit.toLowerCase(); need[k] = need[k] || { name: String(ing.name), aisle: KV.str(ing.aisle || '').toLowerCase() || 'other', qty: 0, unit, from: [] }; need[k].qty += Number(ing.qty) || 0; if (!need[k].from.includes(r.name)) need[k].from.push(r.name); }); }
    const ex = isObj(plan.extras) && Array.isArray(plan.extras[wk]) ? plan.extras[wk] : [];
    ex.forEach(x => { if (x == null || typeof x === 'object') return; x = String(x); need['x:' + x.toLowerCase()] = { name: x, aisle: 'other', qty: 0, unit: '', extra: true, from: [] }; });
    const checked = isObj(plan.checked) && Array.isArray(plan.checked[wk]) ? plan.checked[wk] : [];
    return { need: Object.values(need), checked, pantry, wk };
  }
  KV.groceryText = function () { const ws = KV.addDays(KV.weekStart(new Date()), KV.kitchenWeek * 7); const g = groceryData(recipesAll(), planSlots(), ws); const by = {}; g.need.filter(n => !g.checked.includes(n.name.toLowerCase())).forEach(n => (by[n.aisle] = by[n.aisle] || []).push(n)); return Object.keys(by).sort((a, b) => aisleRank(a) - aisleRank(b)).map(a => a.toUpperCase() + '\n' + by[a].map(n => `- ${n.name}${n.qty ? ` (${+n.qty.toFixed(2)} ${n.unit})`.replace(' )', ')') : ''}`).join('\n')).join('\n\n'); };
  const aisleRank = a => { const i = AISLE_ORDER.indexOf(a); return i < 0 ? 50 : i; };
  function weekTab(recipes, slots) {
    const narrow = matchMedia('(max-width:760px)').matches; const tall = KV.isTall || narrow; const ws = KV.addDays(KV.weekStart(new Date()), KV.kitchenWeek * 7); const t0 = KV.today(); const byId = {}; recipes.forEach(r => { byId[r.id] = r; });
    const days = Array.from({ length: 7 }, (_, i) => KV.addDays(ws, i));
    const fam = {}; recipes.forEach(r => (fam[famOf(r)] = fam[famOf(r)] || []).push(r));
    const famKeys = Object.keys(fam).sort((a, b) => (isMomFam(b) - isMomFam(a)) || a.localeCompare(b));
    const options = rid => `<option value="">nothing</option><option value="__left" ${rid === '__left' ? 'selected' : ''}>Leftovers</option><option value="__out" ${rid === '__out' ? 'selected' : ''}>Out / skip</option>${famKeys.map(f => `<optgroup label="${E(f)}">${fam[f].map(x => `<option value="${E(x.id)}" ${x.id === rid ? 'selected' : ''}>${E(x.name)}</option>`).join('')}</optgroup>`).join('')}`;
    const cell = (d, m) => { const y = KV.ymd(d), key = `${y}-${m}`, rid = slots[key]; const r = byId[rid]; const label = r ? r.name : rid === '__left' ? 'Leftovers' : rid === '__out' ? 'Out / skip' : '';
      return `<label class="slot ${label ? '' : 'empty0'} ${y === t0 ? 'today' : ''}">${label ? `<span class="sn">${E(label)}</span>${r && Number(r.mins) > 0 ? `<span class="sm">${E(minsLabel(Number(r.mins)))}</span>` : ''}` : `<span class="plus">+ ${m}</span>`}<select data-change="mealSet" data-key="${key}" aria-label="${m}, ${E(KV.fmtDate(d))}">${options(typeof rid === 'string' ? rid : '')}</select></label>`; };
    const dh = d => `<div class="ph ${KV.ymd(d) === t0 ? 'today' : ''}">${E(KV.fmtDate(d, { weekday: 'short' }))} <span>${pad(d.getDate())}</span></div>`;
    const grid = tall
      ? `<div class="plan"><div></div><div class="ph">Lunch</div><div class="ph">Dinner</div>${days.map(d => dh(d) + cell(d, 'lunch') + cell(d, 'dinner')).join('')}</div>`
      : `<div class="twrap"><div class="plan" style="min-width:760px"><div></div>${days.map(dh).join('')}<div class="pm">Lunch</div>${days.map(d => cell(d, 'lunch')).join('')}<div class="pm">Dinner</div>${days.map(d => cell(d, 'dinner')).join('')}</div></div>`;
    const cooking = [...new Set(days.flatMap(d => ['lunch', 'dinner'].map(m => slots[`${KV.ymd(d)}-${m}`])).filter(rid => byId[rid]))];
    const planCard = `<section class="card"><div class="strip"><span>Week of ${E(KV.fmtDate(ws, { day: '2-digit', month: 'short' }))}</span><b style="display:flex;gap:6px;align-items:center"><button class="btn ghost sm" data-act="kwPrev" aria-label="previous week">←</button><button class="btn ghost sm" data-act="kwToday">this week</button><button class="btn ghost sm" data-act="kwNext" aria-label="next week">→</button></b></div><div class="body">${grid}
      ${cooking.length ? `<div class="chips"><span class="meta">Open:</span>${cooking.map(rid => `<button class="kchip" data-act="cookOpen" data-id="${E(rid)}">${E(byId[rid].name)}</button>`).join('')}</div>` : '<div class="meta">Tap a slot to choose a dish. Cook two portions and pick "Leftovers" for the next day\'s lunch.</div>'}</div></section>`;
    const g = groceryData(recipes, slots, ws); const byAisle = {}; g.need.forEach(n => (byAisle[n.aisle] = byAisle[n.aisle] || []).push(n));
    const got = g.need.filter(n => g.checked.includes(n.name.toLowerCase())).length;
    const groceryCard = `<section class="card"><div class="strip"><span>Grocery list</span><b>${g.need.length ? `${got} of ${g.need.length} in the basket` : 'empty'}</b></div><div class="body" style="gap:0">
        ${g.need.length ? `<div class="bar hot gprog" style="margin-bottom:10px"><i style="width:${(got / g.need.length * 100).toFixed(0)}%"></i></div>` : ''}
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:4px"><form data-form="groceryExtra" style="flex:1;min-width:0"><input class="in" name="item" aria-label="Add a grocery item" placeholder="add something: coffee, dish soap…" autocomplete="off"></form>${g.need.length ? '<button class="btn ghost sm" data-act="groceryCopy" title="copy what is still to buy, grouped by aisle">Copy list</button>' : ''}</div>
        ${Object.keys(byAisle).sort((a, b) => aisleRank(a) - aisleRank(b) || a.localeCompare(b)).map(aisle => `<div class="label aisle">${E(aisle)}</div>${byAisle[aisle].map(n => { const k = n.name.toLowerCase(); const on = g.checked.includes(k); return `<div class="row ${on ? 'done' : ''}"><button class="chk ${on ? 'on' : ''}" data-act="groceryCheck" data-k="${E(k)}" data-wk="${g.wk}" aria-label="got it"></button><span class="t" ${n.from.length ? `title="for ${E(n.from.join(', '))}"` : ''}>${E(n.name)}${n.qty ? ` <span class="meta">${+n.qty.toFixed(2)} ${E(n.unit)}</span>` : ''}</span>${n.extra ? `<button class="btn x" data-act="groceryExtraDel" data-k="${E(n.name)}" data-wk="${g.wk}" aria-label="remove">×</button>` : `<button class="btn x" data-act="pantryAdd" data-k="${E(n.name)}" title="always in the house: never list it again">have it</button>`}</div>`; }).join('')}`).join('') || '<div class="empty">Plan a meal and its ingredients land here, grouped by aisle.</div>'}
        ${g.pantry.length ? `<div class="label aisle">Always in the house (never listed)</div><div style="display:flex;flex-wrap:wrap;gap:4px">${g.pantry.map(p => `<span class="tag" style="text-transform:none;letter-spacing:0;font-family:var(--body);font-size:12.5px">${E(p)} <a href="#" data-act="pantryDel" data-k="${E(p)}" aria-label="remove ${E(p)}">×</a></span>`).join('')}</div>` : ''}
      </div></section>`;
    const stock = KV.stockCard ? KV.stockCard(recipes) : '';
    return tall && !narrow ? `<div class="grid2"><div class="stack">${planCard}${stock}</div>${groceryCard}</div>` : `<div class="stack">${planCard}<div class="grid2">${groceryCard}${stock}</div></div>`;
  }
  KV.views.kitchen = function () {
    const recipes = recipesAll(); const slots = planSlots(); const editing = KV.param && KV.param.recipe;
    const tab = editing ? 'cookbook' : KV.kitchenTab === 'week' ? 'week' : 'cookbook';
    const nPlanned = Object.keys(plannedMap(slots)).filter(rid => KV.S.col.recipes[rid]).length;
    return `<div class="hdr"><div><div class="label">Kitchen · ${recipes.length} recipes${nPlanned ? ' · ' + nPlanned + ' planned' : ''}</div><div class="num big">KIT<b>CHEN</b></div></div>
      <div class="seg" role="tablist">${[['cookbook', 'Cookbook'], ['week', 'Plan + shop']].map(([v, l]) => `<button role="tab" aria-selected="${tab === v}" class="${tab === v ? 'on' : ''}" data-act="kTab" data-v="${v}">${l}</button>`).join('')}</div></div>
      ${tab === 'week' ? weekTab(recipes, slots) : cookbookTab(recipes, slots)}`;
  };
  const redrawGrid = () => { const recipes = recipesAll(); const g = document.getElementById('recipegrid'); if (g) g.innerHTML = recipeGrid(recipes, planSlots()); const c = document.getElementById('recipecount'); if (c) c.textContent = countLine(recipes); };
  document.addEventListener('input', e => { if (e.target.id !== 'recipeq') return; KV.recipeFilter.q = e.target.value; redrawGrid(); });
  KV.actions.kTab = el => { KV.kitchenTab = el.dataset.v === 'week' ? 'week' : 'cookbook'; KV.lsSet('kitchenTab', KV.kitchenTab); KV.param = null; KV.render(true); };
  KV.actions.kFilter = el => { const k = el.dataset.k, v = el.dataset.v; if (!['c', 't', 'time'].includes(k)) return; KV.recipeFilter[k] = KV.recipeFilter[k] === v ? '' : v; KV.render(true); };
  KV.actions.kSort = el => { KV.recipeFilter.sort = el.value; KV.render(true); };
  KV.actions.kClear = () => { KV.recipeFilter = { q: '', c: '', t: '', time: '', sort: KV.recipeFilter.sort }; KV.render(true); };
  KV.actions.kSurprise = () => { const xs = filteredRecipes(recipesAll()); if (!xs.length) { KV.toast('Nothing to pick from'); return; } KV.actions.cookOpen({ dataset: { id: xs[Math.floor(Math.random() * xs.length)].id } }); };
  KV.actions.groceryCopy = async () => { const t = KV.groceryText(); try { await navigator.clipboard.writeText(t); KV.toast(t ? 'List copied' : 'Nothing left to buy'); } catch (e) { KV.toast('Copy blocked by the browser'); } };
  KV.actions.recipeQ = el => { KV.recipeFilter.q = el.value; redrawGrid(); };
  KV.actions.kwPrev = () => { KV.kitchenWeek--; KV.render(true); };
  KV.actions.kwNext = () => { KV.kitchenWeek++; KV.render(true); };
  KV.actions.kwToday = () => { KV.kitchenWeek = 0; KV.render(true); };
  KV.actions.mealSet = el => { const slots = Object.assign({}, planSlots()); if (el.value) slots[el.dataset.key] = el.value; else delete slots[el.dataset.key]; KV.patchDoc('kitchen/plan', { slots }); };
  const weekList = (obj, wk) => (isObj(obj) && Array.isArray(obj[wk]) ? obj[wk] : []).filter(x => x != null && typeof x !== 'object').map(String);
  KV.actions.groceryCheck = el => { const plan = KV.doc('kitchen/plan'); const checked = Object.assign({}, isObj(plan.checked) ? plan.checked : {}); const list = weekList(checked, el.dataset.wk); const i = list.indexOf(el.dataset.k); if (i >= 0) list.splice(i, 1); else list.push(el.dataset.k); checked[el.dataset.wk] = list; KV.patchDoc('kitchen/plan', { checked }); };
  KV.forms.groceryExtra = d => { if (!d.item.trim()) return; const ws = KV.ymd(KV.addDays(KV.weekStart(new Date()), KV.kitchenWeek * 7)); const plan = KV.doc('kitchen/plan'); const extras = Object.assign({}, isObj(plan.extras) ? plan.extras : {}); extras[ws] = weekList(extras, ws).concat([d.item.trim()]); KV.patchDoc('kitchen/plan', { extras }); };
  KV.actions.groceryExtraDel = el => { const plan = KV.doc('kitchen/plan'); const extras = Object.assign({}, isObj(plan.extras) ? plan.extras : {}); extras[el.dataset.wk] = weekList(extras, el.dataset.wk).filter(x => x !== el.dataset.k); KV.patchDoc('kitchen/plan', { extras }); };
  const pantryItems = () => (Array.isArray(KV.doc('kitchen/pantry').items) ? KV.doc('kitchen/pantry').items : []).filter(x => typeof x === 'string');
  KV.actions.pantryAdd = el => { KV.setDoc('kitchen/pantry', { items: pantryItems().concat([el.dataset.k]) }); KV.toast('Marked as always in the house'); };
  KV.actions.pantryDel = el => { KV.setDoc('kitchen/pantry', { items: pantryItems().filter(x => x.toLowerCase() !== el.dataset.k) }); };
  KV.forms.recipe = d => { const id = d.id || null; delete d.id; d.mins = d.mins ? Number(d.mins) : null; d.portions = d.portions ? Number(d.portions) : null;
    d.tags = String(d.tags || '').split(',').map(x => x.trim()).filter(Boolean).join(', ');
    const was = {}; const prev0 = id ? KV.S.col.recipes[id] : null; (prev0 && Array.isArray(prev0.ingredients) ? prev0.ingredients : []).forEach(i => { if (i && typeof i === 'object' && i.name != null) { const k = ingLine(i); if (!was[k]) was[k] = i; } });
    d.ingredients = String(d.ingredients || '').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).map(l => { if (was[l]) return JSON.parse(JSON.stringify(was[l])); // a line you did not touch keeps its stored amount, unit, name, aisle and price exactly
      let aisle = 'other'; l = l.replace(/@([\w\/ ]+)$/, (m, a) => { aisle = a.trim().toLowerCase(); return ''; }).trim(); // "400 g chopped tomatoes" has a unit; "4 ripe tomatoes" does not: only a real unit word is read as one
      const m = l.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/); if (!m || !m[2].trim()) return { qty: null, unit: '', name: l, aisle }; const rest = m[2].trim(); const u = rest.match(/^(g|kg|mg|ml|cl|dl|l|tsp|tbsp|cups?|oz|lbs?|pcs?|cloves?|bunch|bunches|heads?|pinch|pinches|slices?|cans?|sheets?|sticks?|sprigs?|cm)\b\.?\s+([A-Za-z\u00C0-\u024F].*)$/i);
      return u ? { qty: Number(m[1].replace(',', '.')), unit: u[1], name: u[2].trim(), aisle } : { qty: Number(m[1].replace(',', '.')), unit: '', name: rest, aisle }; });
    // keep what the form doesn't show: the import url, the builder, the source, and each ingredient's price (by name)
    const prev = id ? KV.S.col.recipes[id] : null; if (prev) { const price = {}; (Array.isArray(prev.ingredients) ? prev.ingredients : []).forEach(i => { if (i && i.name && i.price != null) price[String(i.name).toLowerCase()] = i.price; }); d.ingredients.forEach(i => { const p = price[i.name.toLowerCase()]; if (p != null) i.price = p; }); d = Object.assign({}, prev, d); }
    KV.save('recipes', id, d); KV.param = null; KV.toast(id ? 'Recipe saved' : 'Recipe added'); };
  KV.actions.recipeEdit = el => { KV.param = { recipe: el.dataset.id }; KV.render(true); };
  KV.actions.recipeDel = el => { KV.del('recipes', el.dataset.id); KV.param = null; };
  KV.actions.recipeCancel = () => { KV.param = null; KV.render(true); };

  /* ---------- Wardrobe: things I want (links, images, prices) ---------- */
  const CATS = ['clothing', 'shoes', 'tech', 'home', 'books', 'other'];
  KV.wardrobeFilter = 'want';
  const money = (p, c) => p == null || p === '' || isNaN(Number(p)) ? '' : `${Number(p).toLocaleString('en-GB', { maximumFractionDigits: 2 })} ${E(c || 'EUR')}`;
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  KV.views.wardrobe = function () {
    const all = KV.list('wants').sort(KV.by(w => (w.status === 'bought' ? 'z' : 'a') + (w.priority === 'high' ? '0' : w.priority === 'low' ? '2' : '1') + (w.addedAt || '')));
    const f = KV.wardrobeFilter; const shown = f === 'all' ? all : f === 'want' ? all.filter(w => w.status !== 'bought') : f === 'bought' ? all.filter(w => w.status === 'bought') : all.filter(w => w.cat === f && w.status !== 'bought');
    const wanted = all.filter(w => w.status !== 'bought'); const byCur = {}; wanted.forEach(w => { const p = Number(w.price); if (p > 0) { const c = w.currency || 'EUR'; byCur[c] = (byCur[c] || 0) + p; } }); // never add USD to ILS
    const editing = KV.param && KV.param.want ? KV.get('wants', KV.param.want) : null;
    const btn = (v, l) => `<button class="btn sm ${f === v ? '' : 'ghost'}" data-act="wfilter" data-v="${v}">${l}</button>`;
    return `<div class="hdr"><div><div class="label">WARDROBE · ${wanted.length} WANTED · ${all.length - wanted.length} BOUGHT</div><div class="num big">WARD<b>ROBE</b></div></div><div class="meta">wishlist total ≈ <span class="mono">${Object.entries(byCur).sort((a, b) => b[1] - a[1]).map(([c, v]) => money(v, c)).join(' + ') || money(0, 'EUR')}</span>${wanted.filter(w => w.target != null && w.price != null && Number(w.price) <= Number(w.target)).length ? ` · <b style="color:var(--accent)">${wanted.filter(w => w.target != null && w.price != null && Number(w.price) <= Number(w.target)).length} at target price</b>` : ''} · <a href="#" data-act="priceCheck">check prices now</a></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${btn('want', 'wanted')}${CATS.map(c => btn(c, c)).join('')}${btn('bought', 'bought')}${btn('all', 'all')}</div></div>
    <div class="stack">
      <section class="card"><div class="strip"><span>${editing ? 'Edit item' : 'Add an item'}</span><b>${editing ? '' : 'paste a link, Sazed fills the rest'}</b></div><div class="body">${wantForm(editing)}</div></section>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px">
        ${shown.map(w => `<section class="card" style="${w.status === 'bought' ? 'opacity:.6' : ''}">
          <a href="${E(safeUrl(w.url))}" target="_blank" rel="noopener" style="display:block;background:var(--line2);aspect-ratio:1;overflow:hidden">${w.img ? `<img src="${E(imgSrc(w.img))}" alt="${E(w.name || '')}" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block">` : `<div style="height:100%;display:grid;place-items:center;font-family:var(--mono);font-size:12px;color:var(--sel-meta,var(--mute));padding:12px;text-align:center">${w.pending ? 'waiting for Sazed to fetch the image' : 'no image yet'}</div>`}</a>
          <div class="body" style="gap:4px;padding:10px">
            <div style="font-weight:600;font-size:14px;line-height:1.25">${E(w.name || host(w.url) || 'untitled')}</div>
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><span class="num" style="font-size:20px;white-space:nowrap">${money(w.price, w.currency) || '<span class="meta">price ?</span>'}</span>${w.url ? `<a class="meta" href="${E(safeUrl(w.url))}" target="_blank" rel="noopener">${E(w.site || host(w.url))} ↗</a>` : ''}</div>
            ${w.target != null || (w.priceHistory || []).length > 1 ? `<div class="meta">${w.target != null ? `target ${money(w.target, w.currency)}` : ''}${(w.priceHistory || []).length > 1 ? `${w.target != null ? ' · ' : ''}low ${money(Math.min(...w.priceHistory.map(h => h.price)), w.currency)} · ${w.priceHistory.length} checks` : ''}${w.target != null && w.price != null && Number(w.price) <= Number(w.target) ? ' · <b style="color:var(--accent)">at target</b>' : ''}</div>` : ''}
            ${w.note ? `<div class="meta">${E(w.note)}</div>` : ''}
            <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-top:4px"><span class="tag life">${E(w.cat || 'other')}</span>${w.priority === 'high' ? '<span class="tag" style="border-color:var(--accent);color:var(--accent)">priority</span>' : ''}${w.status === 'bought' ? '<span class="tag">bought</span>' : ''}<span style="flex:1"></span>
              <button class="btn x" data-act="wantEdit" data-id="${w.id}" title="edit">✎</button><button class="btn x" data-act="wantBought" data-id="${w.id}" title="${w.status === 'bought' ? 'back to wanted' : 'mark bought'}">${w.status === 'bought' ? '↶' : '✓'}</button><button class="btn x" data-act="wantDel" data-id="${w.id}">×</button></div>
            ${(!w.img || w.price == null || w.price === '') && w.url && w.status !== 'bought' ? `<button class="btn ghost sm" data-act="wantFetch" data-id="${w.id}">${w.pending ? 'queued for Sazed ✓' : 'ask Sazed to fetch image + price'}</button>` : ''}
          </div></section>`).join('') || `<div class="empty" style="grid-column:1/-1">Nothing here. Paste a link above, or tell ${E(KV.names.assistant)} "add this to my wardrobe" with the link.</div>`}
      </div>
    </div>`;
  };
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '#';
  function imgSrc(v) { v = String(v || ''); return v.startsWith('/') || v.startsWith('data:') || v.startsWith('http') ? v : '/_blob/' + v; }
  function wantForm(w) {
    return `<form class="form" data-form="want"><input type="hidden" name="id" value="${w ? w.id : ''}">
      <label class="full"><span>Link</span><input class="in" name="url" type="url" value="${E(w ? w.url || '' : '')}" placeholder="https://… (product page)" ${w ? '' : 'required'}></label>
      <label><span>Name</span><input class="in" name="name" value="${E(w ? w.name || '' : '')}" placeholder="leave empty, Sazed fills it"></label>
      <label><span>Category</span><select class="in" name="cat">${CATS.map(c => `<option ${w && w.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label><span>Price</span><input class="in" name="price" type="number" step="0.01" value="${w && w.price != null ? w.price : ''}" placeholder="?"></label>
      <label><span>Currency</span><select class="in" name="currency">${['EUR', 'USD', 'GBP', 'ILS'].map(c => `<option ${(w ? w.currency : 'EUR') === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label><span>Target price</span><input class="in" name="target" type="number" step="0.01" value="${w && w.target != null ? w.target : ''}" placeholder="alert at or below"></label>
      <label><span>Priority</span><select class="in" name="priority">${['normal', 'high', 'low'].map(c => `<option ${(w ? w.priority || 'normal' : 'normal') === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label><span>Image (optional)</span><input class="in" type="file" accept="image/*" name="photo"></label>
      <label class="full"><span>Note</span><input class="in" name="note" value="${E(w ? w.note || '' : '')}" placeholder="size M, wait for sale, …"></label>
      <div class="full" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn">${w ? 'Save' : 'Add + ask Sazed to fetch details'}</button>${w ? `<button type="button" class="btn x" data-act="wantCancel">cancel</button>` : ''}</div></form>`;
  }
  KV.uploadImage = async function (file, maxPx) {
    // downscale in-browser, then store as an asset if available, else as a data URI
    const bmp = await createImageBitmap(file); const scale = Math.min(1, (maxPx || 900) / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
    const assets = window.claude && window.claude.use ? await window.claude.use('assets').catch(() => null) : null;
    if (assets) { try { const r = await assets.upload(blob, { type: 'image/jpeg' }); return r.id; } catch (e) { console.warn('asset upload', e); } }
    return await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
  };
  KV.forms.want = async (d, f) => {
    const id = d.id || null; delete d.id; const file = f.querySelector('input[name=photo]').files[0]; const prev = id ? KV.S.col.wants[id] : null;
    const w = Object.assign({}, prev || { status: 'want', addedAt: new Date().toISOString() }, d);
    w.price = d.price === '' ? (prev ? prev.price : null) : Number(d.price); w.site = host(w.url); if (!w.name) w.name = prev ? prev.name : '';
    w.target = d.target === '' || d.target == null ? null : Number(d.target);
    if (w.price != null && (!prev || Number(prev.price) !== Number(w.price))) w.priceHistory = ((prev && prev.priceHistory) || []).concat([{ d: KV.today(), price: Number(w.price) }]);
    if (file) { KV.toast('Uploading image…'); w.img = await KV.uploadImage(file, 800); }
    const needs = w.url && (!w.img || w.price == null || !w.name);
    if (needs) w.pending = true;
    const newId = (await KV.save('wants', id, w)) || id; KV.param = null;
    if (needs) KV.request(`wardrobe: fetch details for want ${newId || id}: ${w.url}. Extract the product name, price + currency, the main product image (store it as an asset and set img), and set pending false.`);
  };
  KV.actions.wantEdit = el => { KV.param = { want: el.dataset.id }; KV.render(true); window.scrollTo(0, 0); };
  KV.actions.wantCancel = () => { KV.param = null; KV.render(true); };
  KV.actions.wantDel = el => { KV.del('wants', el.dataset.id); KV.param = null; };
  KV.actions.wantBought = el => { const w = KV.S.col.wants[el.dataset.id]; if (!w) return; KV.save('wants', el.dataset.id, Object.assign({}, w, { status: w.status === 'bought' ? 'want' : 'bought', boughtAt: w.status === 'bought' ? null : KV.today() })); };
  KV.actions.wantFetch = async el => { const w = KV.S.col.wants[el.dataset.id]; if (!w) return; await KV.save('wants', el.dataset.id, Object.assign({}, w, { pending: true })); KV.request(`wardrobe: fetch details for want ${el.dataset.id}: ${w.url}. Extract name, price + currency, main product image (store as asset, set img), set pending false.`); KV.toast(`Queued for ${KV.names.assistant}`); };
  KV.actions.wfilter = el => { KV.wardrobeFilter = el.dataset.v; KV.render(true); };

  /* ---------- Debrief (weekly review) ---------- */
  KV.debriefWeek = 0;
  KV.views.debrief = function () {
    const ws = KV.addDays(KV.weekStart(new Date()), KV.debriefWeek * 7); const wk = KV.ymd(ws); const we = KV.ymd(KV.addDays(ws, 6));
    const weeks = KV.doc('debrief/weeks'); const d = (weeks[wk] || {});
    const tasks = KV.list('tasks'); const done = tasks.filter(t => t.done && t.doneAt >= wk && t.doneAt <= we); const rolled = tasks.filter(t => !t.done && t.rolled); const open = tasks.filter(t => !t.done);
    const log = (KV.doc('focus/log').sessions || []).filter(s => s.d >= wk && s.d <= we); const mins = KV.sum(log, s => s.min); const byCourse = {}; log.forEach(s => byCourse[s.course || 'unassigned'] = (byCourse[s.course || 'unassigned'] || 0) + s.min);
    const readDone = KV.list('readings').filter(r => r.doneAt && r.doneAt >= wk && r.doneAt <= we).length;
    const nextWs = KV.addDays(ws, 7); const nextDl = KV.list('deadlines').filter(x => x.date >= KV.ymd(nextWs) && x.date <= KV.ymd(KV.addDays(nextWs, 13))).sort(KV.by(x => x.date));
    const nextRead = KV.list('readings').filter(r => r.status !== 'done' && r.due && r.due >= KV.ymd(nextWs) && r.due <= KV.ymd(KV.addDays(nextWs, 6)));
    const nextHours = KV.sum(Array.from({ length: 7 }, (_, i) => KV.hoursOn(KV.ymd(KV.addDays(nextWs, i)))), x => x);
    const pri = d.priorities || ['', '', ''];
    return `<div class="hdr"><div><div class="label">DEBRIEF · WEEK OF ${KV.fmtDate(ws, { day: '2-digit', month: 'short' }).toUpperCase()}</div><div class="num big">DE<b>BRIEF</b></div></div><div style="display:flex;gap:6px"><button class="btn ghost sm" data-act="dbPrev">←</button><button class="btn ghost sm" data-act="dbToday">this week</button><button class="btn ghost sm" data-act="dbNext">→</button></div></div>
    <div class="stack"><div class="grid4">
      <section class="card"><div class="strip"><span>Done</span></div><div class="body"><div class="num" style="font-size:56px">${done.length}</div><div class="meta">tasks completed</div></div></section>
      <section class="card"><div class="strip"><span>Study</span></div><div class="body"><div class="num" style="font-size:56px">${(mins / 60).toFixed(1)}<span style="font-size:20px">h</span></div><div class="meta">of ${Number(KV.doc('settings/app').focusTarget || 10)} h target · ${Object.entries(byCourse).sort((a, b) => b[1] - a[1]).map(([c, m]) => `${E(c)} ${Math.round(m)}m`).join(' · ') || 'nothing logged'}</div></div></section>
      <section class="card"><div class="strip"><span>Readings</span></div><div class="body"><div class="num" style="font-size:56px">${readDone}</div><div class="meta">finished this week</div></div></section>
      <section class="card"><div class="strip"><span>Rolled</span></div><div class="body"><div class="num" style="font-size:56px;color:${rolled.length ? 'var(--warn)' : 'inherit'}">${rolled.length}</div><div class="meta">still open after rolling</div></div></section>
    </div>
    ${KV.pixelsCard ? KV.pixelsCard() : ''}
    <div class="grid2">
      <section class="card"><div class="strip"><span>Review</span><b>what moved · what stuck</b></div><div class="body">
        <form class="form" data-form="debrief"><input type="hidden" name="wk" value="${wk}">
          <label class="full"><span>What went well</span><textarea class="in" name="well" rows="2">${E(d.well || '')}</textarea></label>
          <label class="full"><span>What stuck (and why)</span><textarea class="in" name="stuck" rows="2">${E(d.stuck || '')}</textarea></label>
          <label class="full"><span>Three priorities for next week</span><input class="in" name="p1" value="${E(pri[0] || '')}" placeholder="1"><input class="in" name="p2" value="${E(pri[1] || '')}" placeholder="2" style="margin-top:4px"><input class="in" name="p3" value="${E(pri[2] || '')}" placeholder="3" style="margin-top:4px"></label>
          <button class="btn">Save debrief</button></form>
        ${rolled.length ? `<div class="label">Rolled tasks · decide: keep, reschedule or drop</div>${rolled.slice(0, 25).map(KV.taskRow).join('')}${rolled.length > 25 ? `<a class="meta" href="#tasks">+${rolled.length - 25} more in Tasks</a>` : ''}` : ''}
      </div></section>
      <section class="card"><div class="strip"><span>Next week</span><b>${nextHours.toFixed(0)} h scheduled</b></div><div class="body">
        <div class="label">Deadlines in 14 days</div>${nextDl.map(x => `<div style="display:flex;justify-content:space-between;font-size:13px"><span>${E(x.title)}</span><span class="mono">${KV.T(x.date)}</span></div>`).join('') || '<div class="meta">none</div>'}
        <div class="label">Readings due</div>${nextRead.map(r => `<div style="font-size:13px">${E(r.title)} <span class="meta">${E(r.course)} · ${KV.fmtDate(r.due)}</span></div>`).join('') || '<div class="meta">none</div>'}
        <div class="label">Days off</div><div class="meta">${Array.from({ length: 7 }, (_, i) => { const y = KV.ymd(KV.addDays(nextWs, i)); const u = KV.holiday(y, 'uni'), w = KV.holiday(y, 'work'); return u || w ? `${KV.fmtDate(y)}: ${u ? 'uni off (' + E(u.name) + ')' : ''}${u && w ? ', ' : ''}${w ? 'work off (' + E(w.name) + ')' : ''}` : null; }).filter(Boolean).join('<br>') || 'none'}</div>
        <div class="label">Open tasks</div><div class="meta">${open.length} open · ${open.filter(t => !t.due).length} without a date</div>
      </div></section>
    </div></div>`;
  };
  KV.actions.dbPrev = () => { KV.debriefWeek--; KV.render(true); };
  KV.actions.dbNext = () => { KV.debriefWeek++; KV.render(true); };
  KV.actions.dbToday = () => { KV.debriefWeek = 0; KV.render(true); };
  KV.forms.debrief = d => { const weeks = KV.doc('debrief/weeks'); KV.setDoc('debrief/weeks', Object.assign({}, weeks, { [d.wk]: { well: d.well, stuck: d.stuck, priorities: [d.p1, d.p2, d.p3], savedAt: KV.today() } })); KV.toast('Debrief saved'); };
})(window.KV);
