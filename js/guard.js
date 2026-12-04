/* Venture - guard.js: the security layer every edition shares. Loads right after core.js, before the modules.
   What it adds (nothing here sends anything anywhere):
   - passcode rules for new passcodes (6+ characters, no 123456 / 111111 / "password" style codes)
   - a door log on this device: wrong tries since you last opened Venture are shown when you open it
   - a privacy curtain: while Venture is in the background (app switcher, another tab) the screen is covered
   - optional "lock as soon as I leave" (Settings > Security)
   - a link guard: only web, mail and Venture's own links can be opened; new tabs get no window.opener and no referrer
   - backups never carry the passcode hash, and content packs or restores can't change or remove the passcode
   - encrypted backups (AES-GCM 256, key from a passphrase via PBKDF2-SHA256) and the helpers for future end-to-end encryption
   Core reads KV.SEC.ITER for new passcode hashes; raising it upgrades old hashes on the next unlock. */
(function (KV) {
  'use strict';
  if (!KV) return;
  const SEC = KV.SEC = KV.SEC || {};
  SEC.version = 1;
  SEC.ITER = 600000;          // PBKDF2-HMAC-SHA256 rounds: OWASP's 2023 figure. Stored with every hash, so it can be raised later.
  SEC.MIN_PASS = 6;
  SEC.STANDALONE = !!window.VENTURE_CONFIG;   // website / home-screen build (no claude.ai around it)
  const E = s => (KV.esc ? KV.esc(s) : String(s));
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } } };
  const toast = m => { if (KV.toast) KV.toast(m); };

  /* ---------- passcode rules ---------- */
  const COMMON = new Set(['password', 'passcode', 'passwort', 'qwerty', 'qwertyui', 'qwerty123', 'letmein', 'iloveyou', 'welcome', 'abc123', 'abcdef', 'abcd1234', '1q2w3e', '1q2w3e4r', 'asdfgh', 'zxcvbn', 'venture', 'sazed', 'synod', 'admin', 'secret', 'monkey', 'dragon', '121212', '123123', '112233', '696969', '159753', '147258', '123321', '654321', 'password1']);
  SEC.passProblem = function (p) {
    p = String(p || '');
    if (p.length < SEC.MIN_PASS) return `use at least ${SEC.MIN_PASS} characters`;
    const low = p.toLowerCase();
    if (/^(.)\1+$/.test(p)) return 'one character repeated is the first thing anyone tries';
    const seq = s => { for (let i = 1; i < s.length; i++) { if (s.charCodeAt(i) - s.charCodeAt(i - 1) !== s.charCodeAt(1) - s.charCodeAt(0) || Math.abs(s.charCodeAt(1) - s.charCodeAt(0)) !== 1) return false; } return true; };
    if (seq(low)) return 'a straight run like 123456 or abcdef is too easy to guess';
    if (COMMON.has(low) || /^(19|20)\d\d$/.test(p)) return 'that one is on every list of common passcodes';
    if (/^(\d\d)\1+$/.test(p) || /^(\d\d\d)\1+$/.test(p)) return 'a repeating pattern like 121212 is too easy to guess';
    return '';
  };

  /* ---------- small crypto kit (Web Crypto only) ---------- */
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(String(s || '')), c => c.charCodeAt(0));
  SEC.random = n => crypto.getRandomValues(new Uint8Array(n));
  /* a 256-bit AES-GCM key from a passphrase; extractable:false, so page code can use it but never read it out */
  SEC.deriveKey = async (pass, salt, iter) => {
    const base = await crypto.subtle.importKey('raw', te.encode(String(pass)), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  };
  SEC.encryptWithKey = async (key, value, aad) => { const iv = SEC.random(12); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(aad || 'venture') }, key, te.encode(JSON.stringify(value))); return { iv: b64(iv), ct: b64(ct) }; };
  SEC.decryptWithKey = async (key, box, aad) => JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv), additionalData: te.encode(aad || 'venture') }, key, unb64(box.ct))));
  /* sealed envelope: everything needed to open it except the passphrase */
  const AAD = 'venture-sealed-v1';
  SEC.seal = async (value, pass) => { const salt = SEC.random(16), iter = SEC.ITER; const box = await SEC.encryptWithKey(await SEC.deriveKey(pass, salt, iter), value, AAD); return { venture: 'sealed', v: 1, made: new Date().toISOString(), kdf: { name: 'PBKDF2', hash: 'SHA-256', iter, salt: b64(salt) }, cipher: { name: 'AES-GCM', iv: box.iv }, data: box.ct }; };
  SEC.isSealed = j => !!(j && j.venture === 'sealed' && j.v === 1 && j.kdf && j.cipher && j.data);
  SEC.open = async (env, pass) => { if (!SEC.isSealed(env)) throw new Error('not a sealed Venture file'); const iter = Math.max(100000, Math.min(10000000, Number(env.kdf.iter) || 0)); const key = await SEC.deriveKey(pass, unb64(env.kdf.salt), iter); return SEC.decryptWithKey(key, { iv: env.cipher.iv, ct: env.data }, AAD); };

  /* ---------- the passcode never leaves through a backup or comes in through a file ---------- */
  const PASS_FIELDS = ['passKdf', 'passHash'];
  SEC.scrubDoc = function (path, d, keepFrom) {
    if (path !== 'settings/app' || !d || typeof d !== 'object') return d;
    const out = Object.assign({}, d); PASS_FIELDS.forEach(k => delete out[k]);
    if (keepFrom) PASS_FIELDS.forEach(k => { if (keepFrom[k] != null) out[k] = keepFrom[k]; });
    return out;
  };
  SEC.scrubDocs = docs => { const out = Object.assign({}, docs || {}); if (out['settings/app']) out['settings/app'] = SEC.scrubDoc('settings/app', out['settings/app']); return out; };
  /* what a backup holds; an edition can replace this (the art edition adds its browser-only keys) */
  SEC.payload = SEC.payload || (() => ({ exported: new Date().toISOString(), col: KV.S.col, doc: SEC.scrubDocs(KV.S.doc) }));

  /* ---------- door log (this device only) ---------- */
  const LOG = 'kv:doorlog';
  SEC.log = () => { try { const a = JSON.parse(ls.get(LOG, '[]')); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  SEC.note = k => { const a = SEC.log(); a.push({ k, t: Date.now() }); ls.set(LOG, JSON.stringify(a.slice(-60))); };
  const checkPass = KV.checkPass;
  if (checkPass) KV.checkPass = async function (input, fromSettings) {
    const ok = await checkPass.apply(this, arguments);
    if (fromSettings || !KV.hasPass || !KV.hasPass()) return ok;          // only door attempts are logged
    if (!ok) { SEC.note('fail'); return ok; }
    const log = SEC.log(); let n = 0, last = 0; for (let i = log.length - 1; i >= 0 && log[i].k !== 'open'; i--) if (log[i].k === 'fail') { n++; last = Math.max(last, log[i].t); }
    SEC.note('open');
    if (n) setTimeout(() => toast(`${n} wrong passcode ${n === 1 ? 'try' : 'tries'} on this device since you last opened Venture (last ${new Date(last).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })})`), 900);
    return ok;
  };
  const lock = KV.lock; if (lock) KV.lock = function () { const r = lock.apply(this, arguments); if (KV.locked) SEC.note('lock'); return r; };

  /* ---------- privacy curtain + lock as soon as I leave ---------- */
  let curtain = null;
  const cover = on => {
    if (on && !curtain) { curtain = document.createElement('div'); curtain.id = 'kvcurtain'; curtain.setAttribute('aria-hidden', 'true'); curtain.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#07080c;display:grid;place-items:center;color:#5a5f6a;font:600 13px/1 ui-monospace,Menlo,monospace;letter-spacing:.3em'; curtain.textContent = 'VENTURE'; }
    if (on) { if (!curtain.isConnected) document.body.appendChild(curtain); } else if (curtain && curtain.isConnected) curtain.remove();
  };
  const guarded = () => !!(KV.hasPass && KV.hasPass() && !KV.locked);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (!guarded()) return;
      if (KV.doc && KV.doc('settings/app').lockOnHide) KV.lock(); else cover(true);
    } else setTimeout(() => cover(false), 60);                            // core's idle check runs first and may lock
  });
  window.addEventListener('pagehide', () => { if (guarded()) cover(true); });
  window.addEventListener('pageshow', () => cover(false));

  /* ---------- link guard ---------- */
  const OK_PROTO = new Set(['http:', 'https:', 'mailto:', 'blob:']);
  document.addEventListener('click', e => {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a) return;
    const raw = a.getAttribute('href') || ''; if (raw === '' || raw[0] === '#') return;
    let u; try { u = new URL(raw, location.href); } catch (err) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (!OK_PROTO.has(u.protocol)) { e.preventDefault(); e.stopImmediatePropagation(); toast('Blocked a link that was not a web address'); return; }
    if (u.origin !== location.origin || a.target === '_blank') { const rel = new Set((a.rel || '').split(/\s+/).filter(Boolean)); rel.add('noopener'); rel.add('noreferrer'); a.rel = Array.from(rel).join(' '); }
  }, true);

  /* ---------- a passphrase box (no window.prompt: it shows the text and some frames block it) ---------- */
  SEC.ask = (title, note, twice) => new Promise(resolve => {
    const box = document.createElement('div'); box.id = 'kvsecask';
    box.style.cssText = 'position:fixed;inset:0;z-index:2147482000;background:rgba(0,0,0,.55);display:grid;place-items:center;padding:20px';
    box.innerHTML = `<form class="card" style="max-width:380px;width:100%;padding:18px;display:flex;flex-direction:column;gap:10px;background:var(--bg,#111);color:var(--ink,#eee)">
      <b>${E(title)}</b><div class="meta">${E(note)}</div>
      <input class="in" type="password" name="a" autocomplete="new-password" placeholder="passphrase" required>
      ${twice ? '<input class="in" type="password" name="b" autocomplete="new-password" placeholder="again" required>' : ''}
      <div class="meta" data-msg style="color:var(--warn,#e5484d)"></div>
      <div style="display:flex;gap:8px"><button class="btn">OK</button><button type="button" class="btn ghost" data-x>Cancel</button></div></form>`;
    const done = v => { box.remove(); resolve(v); };
    const f = box.querySelector('form'), msg = box.querySelector('[data-msg]');
    box.querySelector('[data-x]').addEventListener('click', () => done(null));
    box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } });
    f.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); const a = f.a.value; if (twice) { const p = SEC.passProblem(a) || (a.length < 8 ? 'use at least 8 characters for a backup' : ''); if (p) { msg.textContent = p; return; } if (a !== f.b.value) { msg.textContent = 'the two do not match'; return; } } done(a); });
    document.body.appendChild(box); setTimeout(() => f.a.focus(), 30);
  });

  /* ---------- encrypted backup + restoring one ---------- */
  const download = async (name, text) => {
    const dl = window.claude && window.claude.use ? await window.claude.use('downloads').catch(() => null) : null;
    if (dl) { await dl.save({ filename: name, data: text }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  };
  SEC.exportSealed = async () => {
    const pass = await SEC.ask('Encrypted backup', 'Pick a passphrase for this file. It is not stored anywhere: without it the backup cannot be opened, by anyone, you included.', true); if (!pass) return;
    toast('Encrypting…');
    try { const env = await SEC.seal(SEC.payload(), pass); await download(`venture-sealed-${KV.today ? KV.today() : Date.now()}.json`, JSON.stringify(env)); ls.set('va-lastBackup', String(Date.now())); toast('Encrypted backup saved'); }
    catch (e) { toast('Encrypted backup failed: ' + (e && e.message || e)); }
  };
  KV.actions = KV.actions || {};
  KV.actions.secExport = () => SEC.exportSealed();
  KV.actions.secLockOnHide = () => { const on = !KV.doc('settings/app').lockOnHide; KV.patchDoc('settings/app', { lockOnHide: on }); toast(on ? 'Venture now locks as soon as you leave it' : 'Venture now covers the screen when you leave, and locks after the idle time'); };
  KV.actions.secClearLog = () => { ls.set(LOG, null); toast('Door log cleared'); KV.render && KV.render(true); };

  /* ---------- late wiring: after every module has added its own versions ---------- */
  function late() {
    // restoring: a sealed file is opened first, then handed to the normal import as plain JSON
    const imp = KV.actions.import;
    if (imp && !imp._sealedAware) {
      KV.actions.import = function (el) {
        const f = el && el.files && el.files[0]; if (!f) return imp.apply(this, arguments);
        f.text().then(async text => {
          let j = null; try { j = JSON.parse(text); } catch (e) { /* not JSON: the normal import says so */ }
          if (!SEC.isSealed(j)) return imp.call(KV.actions, el);
          const pass = await SEC.ask('Open encrypted backup', 'Type the passphrase this backup was saved with.'); try { el.value = ''; } catch (e) { /* read-only */ }
          if (!pass) return;
          let data; try { data = await SEC.open(j, pass); } catch (e) { toast('Wrong passphrase, or the file is damaged'); return; }
          const plain = new File([JSON.stringify(data)], f.name.replace(/sealed/i, 'opened'), { type: 'application/json' });
          imp.call(KV.actions, { files: [plain], value: '' });
        });
      };
      KV.actions.import._sealedAware = true;
    }
    // Settings > Security card
    const view = KV.views && KV.views.settings;
    if (view && !view._sec) {
      KV.views.settings = function () { return view.apply(this, arguments) + securityCard(); };
      KV.views.settings._sec = true;
    }
  }
  function securityCard() {
    const st = KV.doc('settings/app'); const k = st.passKdf || {}; const has = KV.hasPass();
    const log = SEC.log().slice(-8).reverse();
    const when = t => new Date(t).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
    const label = { fail: 'wrong passcode', open: 'opened', lock: 'locked' };
    const rounds = k.iter ? Math.round(k.iter / 1000) + 'k' : (st.passHash ? 'old format, upgraded on next unlock' : '');
    return `<section class="card" style="margin-top:14px"><div class="strip"><span>Security</span><b>${has ? 'passcode on' : 'no passcode'}</b></div><div class="body">
      <div class="meta">${has ? `Passcode stored as a salted PBKDF2-SHA256 hash (${E(rounds)} rounds${k.iter && k.iter < SEC.ITER ? ', raised to ' + SEC.ITER / 1000 + 'k on your next unlock' : ''}). Auto-lock after ${E(st.lockAfter || 15)} idle min. Wrong tries make the door wait longer each time, also across tabs.` : 'Set a passcode above to turn on the door, auto-lock and the privacy curtain.'}</div>
      <div class="meta">${st.lockOnHide ? 'Locks as soon as you leave Venture (another app or tab).' : 'When you leave Venture the screen is covered; it locks after the idle time.'}</div>
      <div class="meta">Backups never include your passcode. Restores and content packs can't change or remove it.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${has ? `<button type="button" class="btn ghost" data-act="secLockOnHide">${st.lockOnHide ? 'Lock after idle time instead' : 'Lock as soon as I leave'}</button>` : ''}<button type="button" class="btn ghost" data-act="secExport">Encrypted backup</button>${log.length ? '<button type="button" class="btn ghost" data-act="secClearLog">Clear door log</button>' : ''}</div>
      <div class="meta">Encrypted backups are opened with Import / Restore like any other backup; it asks for the passphrase.</div>
      ${log.length ? `<div class="label">Door log · this device</div><div class="meta" style="line-height:1.7">${log.map(x => `${E(when(x.t))} · ${E(label[x.k] || x.k)}`).join('<br>')}</div>` : ''}
    </div></section>`;
  }
  const boot = KV.boot;
  KV.boot = function () {
    if (window.VENTURE_FRAMED) return;                                      // framed by another site: frame-check.js blanked the page
    late();
    return boot.apply(this, arguments);
  };
})(window.KV);
