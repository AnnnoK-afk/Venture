# Venture (website build) - rules for Claude

Read SECURITY.md before changing HTML or adding a library. In short:

- No inline `<script>` blocks or `onclick=`-style attributes: the Content-Security-Policy in each page blocks them and the page breaks. Put code in `js/`.
- No scripts from CDNs: self-host in `lib/`. pdf.js loads only through `js/pdf-load.mjs`.
- A new outside API needs its origin added to `connect-src` in the CSP `<meta>` of the pages that call it.
- Escape everything shown with `KV.esc`, links with `KV.safeUrl`.
- `js/guard.js` loads right after `js/core.js` in index.html; keep that order.
- Run `node scripts/security-check.mjs` before every push; it must pass.
