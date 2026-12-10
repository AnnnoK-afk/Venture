/* Pink - her side. Sends encrypted requests to his Venture through ntfy.sh and shows his replies.
   Protocol and setup: README.md in this folder (Venture Forth repo). No names, keys or topics live in this file:
   they arrive in the private link's #fragment and stay in this phone's storage. */
(function () {
  'use strict';
  var RELAY = 'https://ntfy.sh';
  var CATS = [['need', '🛍️ Need'], ['pickup', '🛒 Pick up'], ['food', '🍜 Food'], ['come', '🏃 Come here'], ['call', '📞 Call me'], ['help', '🛠️ Help'], ['plan', '📅 Plan'], ['love', '💗 Love'], ['other', '✨ Other']];
  var ST = { queued: 'Waiting for signal', sent: 'Sent', got: 'Delivered', seen: 'Seen', onit: 'On it', done: 'Done', nope: 'Can’t right now' };
  var RANK = { queued: 0, sent: 1, got: 2, seen: 3, onit: 4, done: 5, nope: 5 };
  var BACKUPS = [['b1', '11h'], ['b2', '22h'], ['b3', '33h'], ['b4', '44h']];
  var $ = function (id) { return document.getElementById(id); };
  var te = new TextEncoder(), td = new TextDecoder(), AAD = te.encode('venture-pink-v1');
  var mem = {};
  function lsGet(k, d) { try { var v = localStorage.getItem('vpink:' + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } }
  function lsSet(k, v) { mem[k] = v; try { localStorage.setItem('vpink:' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }

  /* ---- pairing: everything secret lives in the link's #fragment, which never reaches a server ---- */
  function parse(h) {
    var i = h.indexOf('#'); if (i < 0) return null; var q = {};
    h.slice(i + 1).split('&').forEach(function (kv) { var j = kv.indexOf('='); if (j > 0) { try { q[kv.slice(0, j)] = decodeURIComponent(kv.slice(j + 1)); } catch (e) { /* bad part */ } } });
    if (!/^[A-Za-z0-9_-]{8,60}$/.test(q.t || '') || !/^[A-Za-z0-9_-]{40,50}$/.test(q.k || '')) return null;
    return { topic: q.t, key: q.k, name: (q.n || '').slice(0, 30), to: (q.to || '').slice(0, 30), relay: /^https?:\/\/[\w.:-]+$/.test(q.r || '') ? q.r : null };
  }
  var cfg = parse(location.hash);
  if (cfg) lsSet('cfg', cfg); else cfg = lsGet('cfg', null);
  function relay() { return (cfg && cfg.relay) || RELAY; }

  /* ---- crypto ---- */
  function b64u(buf) { var u = new Uint8Array(buf), s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64u(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  var keyP = null;
  function key() { return keyP || (keyP = crypto.subtle.importKey('raw', unb64u(cfg.key), 'AES-GCM', false, ['encrypt', 'decrypt'])); }
  function seal(obj) { var iv = crypto.getRandomValues(new Uint8Array(12)); return key().then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: AAD }, k, te.encode(JSON.stringify(obj))); }).then(function (ct) { var out = new Uint8Array(12 + ct.byteLength); out.set(iv); out.set(new Uint8Array(ct), 12); return 'vp1.' + b64u(out); }); }
  function unseal(s) { if (typeof s !== 'string' || s.indexOf('vp1.') !== 0) return Promise.resolve(null); var u; try { u = unb64u(s.slice(4)); } catch (e) { return Promise.resolve(null); } return key().then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12), additionalData: AAD }, k, u.slice(12)); }).then(function (pt) { return JSON.parse(td.decode(pt)); }).catch(function () { return null; }); }

  /* ---- relay ---- */
  function publish(topic, message, seq, delay) {
    var body = { topic: topic, message: message, sequence_id: seq }; if (delay) body.delay = delay;
    return fetch(relay() + '/', { method: 'POST', body: JSON.stringify(body), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r; });
  }

  /* ---- the outbox ---- */
  var items = lsGet('items', []);
  function save() { lsSet('items', items.slice(0, 80)); }
  function rid() { var a = 'abcdefghijkmnpqrstuvwxyz23456789', r = crypto.getRandomValues(new Uint8Array(8)), s = Date.now().toString(36); for (var i = 0; i < r.length; i++) s += a[r[i] % a.length]; return s; }
  function sendOne(it, again) {
    var payload = { v: 1, id: it.id, text: it.text, cat: it.cat, urg: it.urg, when: it.when, where: it.where, at: it.at, from: cfg.name || '' };
    return seal(payload).then(function (msg) {
      return publish(cfg.topic, msg, it.id).then(function () {
        if (RANK[it.status] < RANK.sent) it.status = 'sent'; it.sentAt = new Date().toISOString(); save(); paint();
        // backup copies in case his Mac is off for longer than the relay keeps messages (12 h); Venture cancels them once it has this one
        return Promise.all(BACKUPS.map(function (b) { return publish(cfg.topic, msg, it.id + '-' + b[0], b[1]).catch(function () { return null; }); }));
      });
    }).catch(function () { if (!again) { it.status = 'queued'; save(); paint(); } });
  }
  function flushQueue() { items.filter(function (it) { return it.status === 'queued'; }).forEach(function (it) { sendOne(it, true); }); }

  /* ---- replies from Venture ---- */
  var busy = false;
  function pollBack() {
    if (busy || !cfg || document.hidden) return; busy = true;
    fetch(relay() + '/' + encodeURIComponent(cfg.topic + '-back') + '/json?poll=1&since=all', { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (txt) {
        var lines = txt.split('\n').filter(Boolean).map(function (l) { try { return JSON.parse(l); } catch (e) { return null; } }).filter(function (m) { return m && m.event === 'message'; });
        return Promise.all(lines.map(function (m) { return unseal(m.message); }));
      })
      .then(function (outs) {
        var changed = false;
        outs.forEach(function (o) {
          if (!o || !o.id || !ST[o.status]) return;
          var it = items.find(function (x) { return x.id === o.id; }); if (!it) return;
          if (it.statusAt && o.at && o.at <= it.statusAt) return;
          it.status = o.status; it.statusAt = o.at || new Date().toISOString(); if (o.reply) it.reply = String(o.reply).slice(0, 300); changed = true;
        });
        if (changed) { save(); paint(); }
      })
      .catch(function () { /* offline: try again later */ })
      .then(function () { busy = false; });
  }

  /* ---- UI ---- */
  var cat = 'need', urg = 'today';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ago(iso) { var s = (Date.now() - Date.parse(iso)) / 1000; if (!isFinite(s)) return ''; if (s < 60) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'; return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); }
  function paint() {
    $('list').innerHTML = items.map(function (it) {
      var stale = it.status === 'sent' && it.sentAt && Date.now() - Date.parse(it.sentAt) > 50 * 3600 * 1000;
      return '<div class="item s-' + esc(it.status) + '"><div class="t">' + esc(it.text) + '</div><div class="m"><span class="badge">' + esc(ST[it.status] || it.status) + '</span><span>' + esc(ago(it.at)) + '</span>' + (it.urg === 'now' ? '<span>NOW</span>' : '') +
        (stale ? '<button class="lnk" data-again="' + esc(it.id) + '">not delivered yet · send again</button>' : '') + '</div>' + (it.reply ? '<div class="reply">' + esc(it.reply) + '</div>' : '') + '</div>';
    }).join('');
  }
  function boot() {
    if (!cfg) {
      $('unpaired').hidden = false;
      $('paste').addEventListener('input', function () { var c = parse(this.value.trim()); if (c) { lsSet('cfg', c); location.replace(location.pathname + '#' + this.value.trim().split('#')[1]); location.reload(); } });
      return;
    }
    $('app').hidden = false;
    if (cfg.to) $('sub').textContent = 'straight to ' + cfg.to + '’s Venture';
    if (cfg.name) $('text').placeholder = 'What do you need, ' + cfg.name + '?';
    var standalone = window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    if (!standalone && !lsGet('hintDone', false) && /#t=/.test(location.hash)) $('addhint').hidden = false;
    $('cats').innerHTML = CATS.map(function (c) { return '<button class="chip' + (c[0] === cat ? ' on' : '') + '" data-c="' + c[0] + '">' + c[1] + '</button>'; }).join('');
    $('cats').addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (!b) return; cat = b.dataset.c; [].forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); }); });
    $('urg').addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (!b) return; urg = b.dataset.v; [].forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); }); });
    $('send').addEventListener('click', function () {
      var text = $('text').value.trim(); if (!text) { $('text').focus(); return; }
      var it = { id: rid(), text: text, cat: cat, urg: urg, when: $('when').value.trim(), where: $('where').value.trim(), at: new Date().toISOString(), status: 'queued' };
      items.unshift(it); save(); paint();
      $('text').value = ''; $('when').value = ''; $('where').value = ''; $('send').disabled = true;
      cat = 'need'; urg = 'today'; [].forEach.call($('cats').children, function (x) { x.classList.toggle('on', x.dataset.c === cat); }); [].forEach.call($('urg').children, function (x) { x.classList.toggle('on', x.dataset.v === urg); });
      sendOne(it).then(function () {
        $('send').disabled = false;
        if (it.status === 'sent') { var p = $('pop'); p.classList.add('on'); setTimeout(function () { p.classList.remove('on'); }, 1400); $('note').textContent = ''; lsSet('hintDone', true); }
        else $('note').textContent = 'No signal. It sends by itself when you are back online.';
      });
    });
    $('list').addEventListener('click', function (e) { var b = e.target.closest('[data-again]'); if (!b) return; var it = items.find(function (x) { return x.id === b.dataset.again; }); if (it) { it.status = 'queued'; save(); paint(); sendOne(it); } });
    $('clear').addEventListener('click', function () { items = items.filter(function (x) { return x.status !== 'done' && x.status !== 'nope'; }); save(); paint(); });
    paint(); flushQueue(); pollBack();
    setInterval(function () { flushQueue(); pollBack(); }, 12000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { flushQueue(); pollBack(); } });
    window.addEventListener('online', function () { flushQueue(); pollBack(); });
  }
  boot();
})();
