/* Video quality switch: <figure data-quality> holds a <video> and buttons with data-src.
   Switching keeps the playback position and play state; the choice is remembered. */
(() => {
  const KEY = 'video-quality';
  document.querySelectorAll('figure[data-quality]').forEach(fig => {
    const v = fig.querySelector('video');
    const bs = [...fig.querySelectorAll('button[data-src]')];
    if (!v || !bs.length) return;

    const pick = (b, keepPlace) => {
      if (b.getAttribute('aria-pressed') === 'true') return;
      bs.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      const t = v.currentTime, playing = !v.paused && !v.ended;
      v.src = b.dataset.src;
      if (keepPlace && (t > 0 || playing)) {
        v.addEventListener('loadedmetadata', () => {
          if (t > 0) v.currentTime = Math.min(t, v.duration || t);
          if (playing) v.play().catch(() => {});
        }, { once: true });
      }
      try { localStorage.setItem(KEY, String(bs.indexOf(b))); } catch (e) {}
    };
    const more = fig.querySelector('details.v-more');
    bs.forEach(b => b.addEventListener('click', () => { pick(b, true); if (more) more.open = false; }));
    if (more) {   // the menu closes on an outside click or Esc
      document.addEventListener('click', e => { if (more.open && !more.contains(e.target)) more.open = false; });
      more.addEventListener('keydown', e => { if (e.key === 'Escape') { more.open = false; more.querySelector('summary').focus(); } });
    }

    // first choice: the one picked before, else low on data-saver / slow networks, else the default
    let i = -1;
    try { const s = localStorage.getItem(KEY); if (s !== null) i = Number(s); } catch (e) {}
    if (!(i >= 0 && i < bs.length)) {
      const c = navigator.connection;
      i = c && (c.saveData || /2g/.test(c.effectiveType || '')) ? 0 : bs.findIndex(b => b.getAttribute('aria-pressed') === 'true');
    }
    if (i >= 0) pick(bs[i], false);
  });
})();
