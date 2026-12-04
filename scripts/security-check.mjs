// Venture security check: `node scripts/security-check.mjs` (also runs on every push, see .github/workflows/security.yml).
// Fails when a change would quietly undo the hardening: inline scripts, scripts from other sites, eval, inline event
// handlers, a page without its Content-Security-Policy, pdf.js loaded without the safe options, or a secret in the code.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const problems = [];
const bad = (file, msg) => problems.push(`${relative(ROOT, file)}: ${msg}`);
const walk = dir => readdirSync(dir).flatMap(n => { const p = join(dir, n); if (/^(\.git|node_modules|lib)$/.test(n)) return []; return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(ROOT);

for (const f of files.filter(f => f.endsWith('.html'))) {
  const s = readFileSync(f, 'utf8');
  const head = (s.match(/<head[^>]*>([\s\S]*?)<\/head>/i) || [, s.slice(0, 4000)])[1];
  const csp = head.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/i);
  if (!csp) bad(f, 'no Content-Security-Policy <meta> in <head>');
  else {
    const scriptSrc = (csp[1].match(/script-src ([^;]+)/) || [, ''])[1];
    if (/unsafe-inline|unsafe-eval|\*|https?:/.test(scriptSrc.replace("'wasm-unsafe-eval'", ''))) bad(f, `script-src is too open: ${scriptSrc}`);
    for (const d of ["object-src 'none'", "base-uri 'none'"]) if (!csp[1].includes(d)) bad(f, `CSP is missing ${d}`);
    const firstScript = head.search(/<script/i); if (firstScript !== -1 && firstScript < head.indexOf('Content-Security-Policy')) bad(f, 'a script comes before the CSP meta');
  }
  if (!/js\/frame-check\.js/.test(s)) bad(f, 'frame-check.js is not loaded');
  for (const m of s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/\bsrc=/.test(m[1]) && m[2].trim()) bad(f, 'inline <script> (move it to a file in js/)');
    const src = (m[1].match(/src="([^"]+)"/) || [])[1]; if (src && /^(https?:)?\/\//.test(src)) bad(f, `script from another site: ${src} (self-host it in lib/)`);
  }
  if (/\son[a-z]+\s*=\s*["']/i.test(s.replace(/<script[\s\S]*?<\/script>/gi, ''))) bad(f, 'inline event handler attribute (onclick= etc.)');
}

for (const f of files.filter(f => /\.(m?js)$/.test(f))) {
  const s = readFileSync(f, 'utf8');
  if (/\beval\s*\(|new\s+Function\s*\(/.test(s)) bad(f, 'eval / new Function');
  if (/setTimeout\(\s*['"`]|setInterval\(\s*['"`]/.test(s)) bad(f, 'string passed to setTimeout/setInterval');
  if (/\son(click|error|load|mouseover|focus)=\\?["']/.test(s)) bad(f, 'inline event handler in a template');
  if (/<script[^>]+src=["']https?:/.test(s)) bad(f, 'script tag from another site in a template');
}

const pdf = files.find(f => f.endsWith('js/pdf-load.mjs'));
if (!pdf) bad(join(ROOT, 'js/pdf-load.mjs'), 'missing (the reader must load pdf.js through it)');
else { const s = readFileSync(pdf, 'utf8'); if (!/isEvalSupported:\s*false/.test(s) || !/enableScripting:\s*false/.test(s)) bad(pdf, 'PDFs must open with isEvalSupported:false and enableScripting:false'); }

const SECRET = [/sk-ant-[A-Za-z0-9_-]{10,}/, /sk-[A-Za-z0-9]{32,}/, /ghp_[A-Za-z0-9]{30,}/, /github_pat_[A-Za-z0-9_]{30,}/, /AKIA[0-9A-Z]{16}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /service_role/i, /xox[baprs]-[A-Za-z0-9-]{10,}/];
for (const f of files.filter(f => /\.(m?js|html|json|md|sql|txt|yml)$/.test(f) && !f.endsWith('security-check.mjs'))) {
  const s = readFileSync(f, 'utf8');
  for (const re of SECRET) if (re.test(s) && !(f.endsWith('schema.sql') && re.source === 'service_role')) bad(f, `looks like a secret (${re.source})`);
}

if (problems.length) { console.error('Security check failed:\n- ' + problems.join('\n- ')); process.exit(1); }
console.log(`Security check passed (${files.length} files).`);
