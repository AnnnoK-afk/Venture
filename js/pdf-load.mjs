/* Venture reader: loads the self-hosted pdf.js (lib/pdfjs, version in VERSION.txt) and hands it to reader.html as window.pdfjsLib.
   Self-hosted on purpose: no CDN can swap the file, and the Content Security Policy can stay 'self' only.
   pdf.js up to 4.1.392 ran attacker JavaScript from a crafted PDF (CVE-2024-4367). This version is patched, and every PDF is
   also opened with eval and PDF scripting turned off, so that class of bug has nothing to run even if it came back. */
import * as lib from '../lib/pdfjs/pdf.min.mjs';
const base = new URL('../lib/pdfjs/', import.meta.url);
const at = p => new URL(p, base).href;
lib.GlobalWorkerOptions.workerSrc = at('pdf.worker.min.mjs');
try { lib.GlobalWorkerOptions.rendererSrc = at('pdf.renderer.min.mjs'); } catch (e) { /* builds without a renderer worker */ }
const SAFE = { isEvalSupported: false, enableScripting: false };
const ASSETS = { wasmUrl: at('wasm/'), standardFontDataUrl: at('standard_fonts/'), cMapUrl: at('cmaps/'), cMapPacked: true, iccUrl: at('iccs/') };
/* the one door PDFs come through: the safe options are fixed here, so no caller can forget or override them */
const getDocument = src => lib.getDocument(Object.assign({}, ASSETS, src, SAFE));
window.pdfjsLib = Object.freeze(Object.assign({}, lib, { getDocument }));
window.dispatchEvent(new Event('pdfjs-ready'));
