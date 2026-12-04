# Venture security

Venture is a static website. It has no server of its own: everything a person writes stays in their own browser
(IndexedDB / localStorage), and the site only serves the app, public feeds (`feed/`) and public data (`data/`).

## What protects it

| Layer | What it does | Where |
|---|---|---|
| Content Security Policy | Scripts only from this site, no inline scripts, no eval, no plugins, no `<base>` hijack, no form posts. Images may come from any https shop page (wishlist). | `<meta>` at the top of every `.html` |
| Frame check | Another site can't frame Venture to trick clicks (GitHub Pages can't send `frame-ancestors`). | `js/frame-check.js` |
| Referrer | Links out don't tell other sites where you came from. | `<meta name="referrer" content="no-referrer">` |
| Self-hosted libraries | pdf.js, d3, topojson are copies in `lib/`, so no CDN can swap them. | `lib/` |
| Safe PDF opening | pdf.js 6.5.438 (patched for CVE-2024-4367), and every PDF opens with `isEvalSupported:false`, `enableScripting:false`. | `js/pdf-load.mjs` |
| Output escaping | Everything shown goes through `KV.esc`; links through `KV.safeUrl`; a click guard blocks any non-web link and strips `window.opener` / referrer from new tabs. | `js/core.js`, `js/guard.js` |
| Passcode door | Salted PBKDF2-SHA256, 600k rounds (older hashes raised on the next unlock), idle auto-lock, waits that grow with wrong tries and survive closing the tab, a door log that reports wrong tries, a privacy curtain when the app is in the background, optional lock-on-leave. | `js/core.js` (lock), `js/guard.js` |
| Backups | Never carry the passcode hash; restores and content packs can't set or remove the passcode; optional encrypted backups (AES-GCM 256, key from a passphrase via PBKDF2). | `js/guard.js`, `js/art.js` |
| Automatic check | `node scripts/security-check.mjs` fails on inline scripts, outside scripts, eval, inline handlers, a missing CSP, unsafe pdf.js options or anything that looks like a secret. Runs on every push. | `scripts/`, `.github/workflows/` |

## What the passcode is and isn't

The passcode stops someone who picks up an unlocked laptop or phone from reading Venture. It is not encryption of the
stored data: someone with full access to the browser profile (developer tools, malware) can still read the browser's
storage. That was a deliberate choice; `KV.SEC.deriveKey / encryptWithKey / decryptWithKey` are already in `js/guard.js`
if sections should be encrypted at rest later.

## Ready for later

- **Synced backend**: `supabase/schema.sql` creates the table with row-level security (each row readable and writable
  only by the account that wrote it), blocks signed-out access and caps row size. `js/adapter.js` already speaks to it.
  When switched on, add the project URL to `connect-src` and self-host supabase-js in `lib/`.
- **End-to-end encryption**: the crypto helpers above use non-extractable AES-GCM keys; a section can be sealed with
  `KV.SEC.encryptWithKey(key, value)` before it is saved.
- **Passkeys / Face ID unlock**: on the website build (not inside a claude.ai frame) WebAuthn is available; it would
  slot in next to `KV.checkPass` in `js/core.js`.

## Rules for changes (people and Claude)

1. No inline `<script>` and no `on…=` attributes: put code in `js/` and use `data-act` / `addEventListener`.
2. No scripts from other sites: copy the library into `lib/` and note its version.
3. Anything shown on screen goes through `KV.esc`; any link through `KV.safeUrl`.
4. A new outside service (an API) must be added to `connect-src` in the CSP of each page that uses it.
5. Never commit keys, tokens or personal content. The Supabase anon key is fine; the service_role key never is.
6. Run `node scripts/security-check.mjs` before pushing.

Found a problem? Tell Rashad directly rather than opening a public issue.
