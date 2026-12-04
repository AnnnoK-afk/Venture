/* Venture - frame check. Loaded first on every page of the website build.
   A page can't forbid other sites from framing it with a <meta> tag (frame-ancestors only works as a server header, and
   GitHub Pages can't send one), so this does it in script: if another site puts Venture in a frame (clickjacking), the page
   blanks itself. Venture's own pages framing each other (index -> map.html, reader.html) are fine. */
(function () {
  if (window.top === window.self) return;
  let same = false; try { same = window.top.location.origin === window.location.origin; } catch (e) { same = false; }
  if (same) return;
  window.VENTURE_FRAMED = true; document.documentElement.style.display = 'none';
  window.stop && window.stop();
  throw new Error('Venture refuses to run inside a frame from another site');
})();
