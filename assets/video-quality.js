/* Video settings in a "⋮" menu on top of a recording (<figure data-quality>):
   quality (data-src), playback speed (data-rate) and sound (data-sound).
   Switching quality keeps the playback position, play state and speed; the quality choice is remembered. */
(() => {
  const KEY = 'video-quality';
  document.querySelectorAll('figure[data-quality]').forEach(fig => {
    const v = fig.querySelector('video');
    const qs = [...fig.querySelectorAll('button[data-src]')];
    const rs = [...fig.querySelectorAll('button[data-rate]')];
    const snd = fig.querySelector('button[data-sound]');
    const more = fig.querySelector('details.v-more');
    if (!v || !qs.length) return;
    const press = (list, b) => list.forEach(x => x.setAttribute('aria-pressed', String(x === b)));

    const pick = (b, keepPlace) => {
      if (b.getAttribute('aria-pressed') === 'true') return;
      press(qs, b);
      const t = v.currentTime, playing = !v.paused && !v.ended, rate = v.playbackRate;
      v.src = b.dataset.src;
      v.addEventListener('loadedmetadata', () => {
        v.playbackRate = rate;
        if (keepPlace && t > 0) v.currentTime = Math.min(t, v.duration || t);
        if (keepPlace && playing) v.play().catch(() => {});
      }, { once: true });
      try { localStorage.setItem(KEY, String(qs.indexOf(b))); } catch (e) {}
    };
    qs.forEach(b => b.addEventListener('click', () => pick(b, true)));

    rs.forEach(b => b.addEventListener('click', () => {
      v.defaultPlaybackRate = v.playbackRate = Number(b.dataset.rate); press(rs, b);
    }));

    const showSound = () => {
      if (!snd) return;
      snd.textContent = v.muted ? '소리 켜기' : '소리 끄기';
      snd.setAttribute('aria-pressed', String(!v.muted));
    };
    if (snd) snd.addEventListener('click', () => { v.muted = !v.muted; if (!v.muted && !v.volume) v.volume = 1; });
    v.addEventListener('volumechange', showSound);
    showSound();

    if (more) {   // any choice, an outside click or Esc closes the menu
      more.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { more.open = false; }));
      document.addEventListener('click', e => { if (more.open && !more.contains(e.target)) more.open = false; });
      more.addEventListener('keydown', e => { if (e.key === 'Escape') { more.open = false; more.querySelector('summary').focus(); } });
    }

    // fullscreen: the player's own button would make the bare <video> fullscreen and leave the ⋮ menu behind,
    // so our button (in its place) and a double click put the whole figure (video + menu) fullscreen
    const fsBtn = fig.querySelector('.v-fs');
    const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
    const toggleFs = () => {
      if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      const f = fig.requestFullscreen || fig.webkitRequestFullscreen;
      if (f) f.call(fig);
      else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();   // iPhone: only the video itself can go fullscreen
    };
    if (fsBtn) fsBtn.addEventListener('click', toggleFs);
    v.addEventListener('dblclick', e => { e.preventDefault(); toggleFs(); });
    const onFs = () => {
      const full = fsEl() === fig;
      fig.classList.toggle('is-full', full);
      if (fsBtn) { fsBtn.dataset.tip = full ? '전체 화면 나가기' : '전체 화면'; fsBtn.setAttribute('aria-label', fsBtn.dataset.tip); }
    };
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);

    // the ⋮ button shows and hides together with the player's bar: visible while paused or the pointer moves,
    // hidden after a short rest during playback or when the pointer leaves
    let idleT;
    const canHide = () => !v.paused && !v.ended && !(more && more.open);
    const wake = () => {
      fig.classList.remove('idle'); clearTimeout(idleT);
      idleT = setTimeout(() => { if (canHide()) fig.classList.add('idle'); }, 2500);
    };
    ['mousemove', 'touchstart', 'focusin'].forEach(e => fig.addEventListener(e, wake, { passive: true }));
    fig.addEventListener('mouseleave', () => { if (canHide()) { clearTimeout(idleT); fig.classList.add('idle'); } });
    v.addEventListener('play', wake);
    ['pause', 'ended'].forEach(e => v.addEventListener(e, () => { clearTimeout(idleT); fig.classList.remove('idle'); }));

    // first quality: the one picked before, else low on data-saver / slow networks, else the default
    let i = -1;
    try { const s = localStorage.getItem(KEY); if (s !== null) i = Number(s); } catch (e) {}
    if (!(i >= 0 && i < qs.length)) {
      const c = navigator.connection;
      i = c && (c.saveData || /2g/.test(c.effectiveType || '')) ? 0 : qs.findIndex(b => b.getAttribute('aria-pressed') === 'true');
    }
    if (i >= 0) pick(qs[i], false);
  });
})();
