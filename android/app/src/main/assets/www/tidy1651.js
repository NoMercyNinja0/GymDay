/* GymDay 1.65.1 (tidy1651.js): small helpers for the cleanup. A long description under a setting shows its first two lines (app165.css); a tap on it shows all of it and
   does nothing else. window.__v1651 = false: as 1.65.0. */
(function () {
  if (window.__v1651 === false) return;
  const SEL = '.set-page .row:not([data-act]) > .grow > .xs.dim, .set-card .row:not([data-act]) > .grow > .xs.dim';
  document.addEventListener('click', e => {
    const d = e.target && e.target.closest ? e.target.closest(SEL) : null; if (!d || d.closest('[data-act]')) return;
    if (e.target.closest('[data-act], a, button, input, select, textarea, summary')) return;          // a button or link inside the text works as always
    if (d.classList.contains('open') || d.scrollHeight <= d.clientHeight + 2) return;          // not cut short: a tap does what it always did
    e.preventDefault(); e.stopPropagation(); d.classList.add('open');
  }, true);
})();
