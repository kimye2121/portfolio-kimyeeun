/* The line: Why → Decide → Validate in the hero, then a rail per section.
   Lines live only in the empty left gutter (or the hero's open space) and never
   cross content; between sections they fade out instead of cutting across. */
/* The small notice at the bottom of the screen ("복사했어요", "다운로드 중이에요"). With a popup open it goes inside the popup,
   or it would be drawn underneath. "stay": keep it up until the next notice. */
let toastEl = null, toastT = 0;
function toast(msg, stay) {
  if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'copied'; toastEl.setAttribute('role', 'status'); }
  const home = document.querySelector('dialog.pv[open] .pv-win') || document.body;
  if (toastEl.parentNode !== home) { home.appendChild(toastEl); toastEl.offsetWidth; }
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(toastT);
  if (!stay) toastT = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

/* The zoom control shared by the two viewers (pictures and documents): − 100% + and a list of levels, 50% to 200% (to 400% on touch screens, where a slide is small). */
function zoomPicker(pick) {
  const STEPS = [50, 75, 100, 125, 150, 175, 200, ...(matchMedia('(pointer:coarse)').matches ? [300, 400] : [])];
  const el = document.createElement('div'); el.className = 'pv-zoom'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', '배율');
  el.innerHTML = '<button type="button" data-zoom="-1" aria-label="축소 배율" data-tip="축소">−</button>'
    + '<button type="button" class="pv-level" data-tip="배율 고르기" aria-haspopup="menu" aria-expanded="false"></button><button type="button" data-zoom="1" aria-label="확대 배율" data-tip="확대">+</button>'
    + '<div class="pv-levels" role="menu" aria-label="배율" hidden>' + STEPS.map(v => '<button type="button" role="menuitemradio" data-level="' + v + '">' + v + '%</button>').join('') + '</div>';
  const level = el.querySelector('.pv-level'), list = el.querySelector('.pv-levels'), [less, more] = el.querySelectorAll('[data-zoom]');
  let now = 100;
  const open = on => { list.hidden = !on; level.setAttribute('aria-expanded', String(on)); };
  const show = z => {                                        // the viewer tells what it is showing
    now = z; level.textContent = z + '%';
    [...list.children].forEach(b => b.setAttribute('aria-checked', String(+b.dataset.level === z)));
    const held = document.activeElement;
    less.disabled = z <= STEPS[0]; more.disabled = z >= STEPS[STEPS.length - 1];
    if ((held === less || held === more) && held.disabled) level.focus({ preventScroll: true });   // a greyed-out button would drop the keys
  };
  const step = d => { const z = d > 0 ? STEPS.find(v => v > now) : [...STEPS].reverse().find(v => v < now); if (z) pick(z); };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b === level) open(list.hidden);
    else if (b.dataset.level) { open(false); pick(+b.dataset.level); }
    else step(+b.dataset.zoom);
  });
  const key = e => {                                         // + − 0, and Esc closes the list first
    if (e.key === '+' || e.key === '=') step(1); else if (e.key === '-') step(-1); else if (e.key === '0') pick(100);
    else if (e.key === 'Escape' && !list.hidden) open(false); else return false;
    e.preventDefault(); return true;
  };
  show(100);
  return { el, show, open, key, isOpen: () => !list.hidden };
}

(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(max-width:760px)');
  let heroIntro = null;                              // set by the hero below: { play } replays the intro

  /* ---------- 0. Coming back from a case study: the main page opens on the very screen it was left on ----------
     No scrolling there from the top. The <head> script of index.html marks such a visit with html.restoring. */
  const root = document.documentElement, onMain = !!document.querySelector('.hero');
  let back = null;
  if (onMain) {
    try { if (root.dataset.back) back = JSON.parse(sessionStorage.mainPos); sessionStorage.removeItem('mainReturn'); } catch (e) {}
    addEventListener('pagehide', () => {
      const open = [...document.querySelectorAll('#projects .card')].flatMap((c, i) => c.classList.contains('open') ? [i] : []);   // phone: folded-out cards change the heights
      try { sessionStorage.mainPos = JSON.stringify({ y: Math.round(scrollY), open }); } catch (e) {}
    });
  } else {                                                           // "← 전체 프로젝트" and "메인 페이지로" are a way back; the name in the header still starts over
    document.querySelectorAll('a[href^="../index.html"]:not(.brand)').forEach(a => a.addEventListener('click', () => { try { sessionStorage.mainReturn = '1'; } catch (e) {} }));
  }

  // a reload always starts from the top (links with #section still jump there)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!location.hash) scrollTo(0, 0);

  /* ---------- 1. Hero: Why → Decide → Validate, drawn once on load ---------- */
  const steps = document.querySelector('.hero-steps');
  if (steps) {
    const hs = [...steps.querySelectorAll('.hstep')];
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'hero-line');
    svg.setAttribute('aria-hidden', 'true');
    const trail = document.documentElement.classList.contains('trail');   // TRIAL fading trail (see style.css)
    svg.innerHTML = (trail ? '<defs><linearGradient id="hl-trail" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3064F0" stop-opacity=".3"/><stop offset="1" stop-color="#3064F0"/></linearGradient></defs>' : '')
      + '<path class="main" pathLength="1"' + (trail ? ' style="stroke:url(#hl-trail)"' : '') + '/>';
    steps.prepend(svg);
    const main = svg.querySelector('.main');
    const nodes = hs.map(h => h.querySelector('.node'));
    const hero = steps.closest('.hero');

    const wide = matchMedia('(min-width:900px) and (min-height:560px)');
    const DRAW = 1.7;                               // seconds to draw Why → Validate (was 2.6; also in style.css .hero-line .main)
    let lead = 0;                                   // seconds spent drawing the part that comes in from off-screen
    const layout = () => {
      const p = hs.map(h => [h.offsetLeft, h.offsetTop]);
      const b = p[p.length - 1];
      const ox = steps.offsetParent.offsetLeft + steps.offsetLeft, oy = steps.offsetParent.offsetTop + steps.offsetTop;
      // on wide screens the line starts off-screen above Why (it later turns into the project bar,
      // which also runs in from off-screen); on phones it would cut through the title, so it starts at Why
      let pts = p;
      if (wide.matches) {
        const [a, c] = [p[0], p[1]], k = (a[1] + oy + 40) / (c[1] - a[1]);   // back along Why←Decide to 40px above the screen
        pts = [[a[0] - (c[0] - a[0]) * k, a[1] - (c[1] - a[1]) * k], ...p];
      }
      main.setAttribute('d', 'M' + pts.map(q => q.join(',')).join(' L'));
      const g = svg.querySelector('#hl-trail');                                  // trail: faint where the line comes in, full at Validate
      if (g) [['x1', pts[0][0]], ['y1', pts[0][1]], ['x2', b[0]], ['y2', b[1]]].forEach(([k, v]) => g.setAttribute(k, v));
      const seg = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) * 2, pre = Math.hypot(pts[0][0] - p[0][0], pts[0][1] - p[0][1]);
      lead = pts.length > p.length ? DRAW * pre / seg : 0;
      main.style.transitionDuration = (DRAW + lead) + 's';                      // same speed, just a longer run-up
      // gray diagonal = the same line as the steps, extended to the hero's top and bottom edges
      const A = [ox + p[0][0], oy + p[0][1]], B = [ox + b[0], oy + b[1]], m = (B[0] - A[0]) / (B[1] - A[1]);
      hero.style.setProperty('--x0', (A[0] - m * A[1]) + 'px');
      hero.style.setProperty('--x1', (A[0] + m * (hero.offsetHeight - A[1])) + 'px');
    };
    layout();
    addEventListener('resize', layout);
    if (document.fonts) document.fonts.ready.then(layout);
    // the column can also move with no window resize (late font, zoom, another screen): the gray split must follow the line
    if (window.ResizeObserver) { const ro = new ResizeObserver(layout); [hero, steps, hero.querySelector('.hero-title')].forEach(e => e && ro.observe(e)); }

    const light = i => { nodes.forEach((n, j) => { n.classList.toggle('on', j <= i); n.classList.toggle('current', j === i); }); };
    let timers = [], playing = false;
    // the intro: line draws, circles light one by one (times match the draw, see .hero-line)
    const play = () => {
      timers.forEach(clearTimeout);
      playing = true; light(-1);
      main.style.transition = 'none'; svg.classList.remove('drawn');              // snap back to "not drawn" (no backwards animation), then draw again
      void main.getBoundingClientRect(); main.style.transition = ''; main.style.transitionDuration = (DRAW + lead) + 's';
      requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.add('drawn')));
      timers = [250, 250 + DRAW * 500, 250 + DRAW * 1000].map((t, i) => setTimeout(() => light(i), t + lead * 1000));
      timers.push(setTimeout(() => { playing = false; }, 2600 + lead * 1000));
    };
    // jump straight to the finished state (reduced motion, or the page was scrolled before/while it played):
    // otherwise the turning overlay shows the finished line + circles while only the words step through their colours
    const finish = () => {
      timers.forEach(clearTimeout); timers = []; playing = false;
      main.style.transition = 'none'; svg.classList.add('drawn'); light(2);
      void main.getBoundingClientRect(); main.style.transition = ''; main.style.transitionDuration = (DRAW + lead) + 's';
    };
    heroIntro = { play };
    if (reduce || back || scrollY > 0) finish(); else play();
    addEventListener('scroll', () => { if (playing && scrollY > 0) finish(); }, { passive: true });
  }

  /* ---------- 2. Section rails: grow with scroll, fade at the end ---------- */
  const rails = [...document.querySelectorAll('.sec-head > .node')].map(node => {
    const head = node.parentElement, wrap = head.parentElement;
    const rail = document.createElement('span');
    rail.className = 'rail'; rail.setAttribute('aria-hidden', 'true');
    rail.innerHTML = '<i></i>';
    wrap.prepend(rail);
    return { node, head, rail };
  });
  const ends = [...document.querySelectorAll('.node.lg')];
  const endLines = [...document.querySelectorAll('.end-line')];

  function place() {
    rails.forEach(r => { r.rail.style.top = (r.head.offsetTop + r.node.offsetTop) + 'px'; });
    // each shown rail runs on until it reaches the next section's circle (e.g. Archive → About), so the line never breaks
    const nodes = [...document.querySelectorAll('.sec-head > .node')].filter(n => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden');
    const pageY = el => { const b = el.getBoundingClientRect(); return b.top + b.height / 2 + scrollY; };
    rails.forEach(r => {
      r.rail.style.height = ''; r.rail.style.bottom = ''; r.rail.classList.remove('joined');
      if (!r.rail.getClientRects().length) return;                       // hidden rail (pinned projects, About)
      const next = nodes.find(n => n !== r.node && pageY(n) > pageY(r.node) + 1 && !r.head.parentElement.contains(n));
      if (!next) return;
      const top = r.rail.getBoundingClientRect().top + scrollY;
      r.rail.style.bottom = 'auto'; r.rail.style.height = (pageY(next) - top) + 'px'; r.rail.classList.add('joined');
    });
    update();
  }

  function update() {
    const anchor = innerHeight * 0.62;
    const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    const flow = [];
    // section rails: the blue tip sits where a section's circle rests when its start is in place (just under the header),
    // so a section begins with its line empty and the line fills as you read down, reaching the next circle as it arrives
    const HEAD_Y = 116;
    const rb = rails.map(r => r.rail.getBoundingClientRect()), eb = ends.map(n => n.getBoundingClientRect().top),
          lb = endLines.map(l => l.nextElementSibling.getBoundingClientRect());   // all reads first, then writes: no forced layout per element
    rails.forEach((r, i) => {
      const b = rb[i];
      const p = atBottom ? 1 : Math.min(1, Math.max(0, (HEAD_Y - b.top) / b.height));
      r.rail.style.setProperty('--p', p);
      // a hidden rail (About) measures as 0, which read as "already passed" and took the highlight from the section above: ask the circle itself
      const y = b.height ? b.top : r.node.getBoundingClientRect().top + r.node.offsetHeight / 2;
      flow.push([r.node, atBottom || y <= HEAD_Y]);
    });
    ends.forEach((n, i) => flow.push([n, atBottom || eb[i] <= anchor]));
    // the last line: in from off-screen left, reaching the final circle just as it lights up
    endLines.forEach((l, i) => {
      const r = lb[i], y = r.top + r.height / 2, from = innerHeight * 0.95;
      const p = atBottom ? 1 : Math.min(1, Math.max(0, (from - y) / (from - anchor)));
      // phone: the page often ends before the circle reaches its resting place, so the whole line is drawn over the same stretch —
      // one stroke left → right: the left half in the first half of it, then the right half carries on from the circle (never two pieces at once)
      l.style.setProperty('--p', phone.matches && !atBottom ? Math.min(1, p * 2) : p);
      // one line: only once it has reached the circle does it carry on past it, out to the right edge,
      // finishing as the circle settles at the top (its resting place, 96 + half the 56px circle)
      const out = l.parentElement.querySelector('.end-out'), rest = 130;
      const q = atBottom ? 1 : phone.matches ? Math.max(0, p * 2 - 1) : Math.min(1, Math.max(0, (anchor - y) / (anchor - rest)));
      if (out) out.style.setProperty('--p', q);
      l.style.setProperty('--tip', 1 - 0.35 * q);   // 0.65 at rest = halfway between 0.3 and 1, so both halves fade at the same rate   // trail: as the line runs on past the circle, the left half behind it lightens
    });
    let cur = null;
    flow.forEach(([n, hit]) => { n.classList.toggle('on', hit); if (hit) cur = n; });
    flow.forEach(([n]) => n.classList.toggle('current', n === cur));
  }

  let raf = 0;
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); }, { passive: true });
  addEventListener('resize', place);
  addEventListener('load', place);
  if (document.fonts) document.fonts.ready.then(place);
  place();
  addEventListener('load', place);                                     // images change heights
  // lazy pictures arrive after 'load' and push the next section down: measure again whenever the page's height changes
  if (window.ResizeObserver) new ResizeObserver(() => place()).observe(document.body);

  let mg = null;   // morph geometry (section 5); null when the morph is off
  // with the morph on, the projects section pins first and spends this much scroll (in screen heights)
  // finishing the turn of the line (TURN), then sliding the projects in from the right along it (SLIDE)
  const TURN = 1.5, SLIDE = 1.0;   // keep in step with .has-morph .proj height in style.css
  const intro = () => (mg ? innerHeight * (TURN + SLIDE) : 0);
  /* ---------- 3. Projects content comes in ---------- */
  const heroEl = document.querySelector('.hero'), mainEl = document.querySelector('main');
  const lift = () => {
    if (!heroEl) return;
    if (mg) { mainEl.style.setProperty('--reveal', 1); return; }   // the morph brings the projects in itself
    mainEl.style.setProperty('--reveal', Math.min(1, Math.max(0, scrollY / (heroEl.offsetHeight * 0.7))));
  };

  /* ---------- 4. Projects: a horizontal line; scrolling moves it and opens one project at a time ---------- */
  const proj = document.querySelector('.proj');
  const projSteps = proj ? [...proj.querySelectorAll('.step')] : [];
  const cards = proj ? [...proj.querySelectorAll('.card')] : [];
  const pinned = matchMedia('(min-width:900px) and (min-height:560px)');
  let active = -2;   // -2: nothing applied yet · -1: arriving (first project shown, closed)
  let busyUntil = 0, keyRide = -1;   // keyRide: the ride under way was started by a key or a dot
  let aim = null;    // the card a wheel gesture is heading to: shown at once, not when the (invisible) scroll gets half-way there
  function projUpdate() {
    if (!proj) return;
    if (!pinned.matches) { cards.forEach(c => c.classList.remove('active', 'shown', 'past')); active = -2; return; }
    if (performance.now() < busyUntil) return;           // a step is animating; it already chose the card
    if (mg && scrollY < stepStart() - 2) { setActive(-1); return; }   // still arriving: nothing open yet
    const p = Math.min(1, Math.max(0, (scrollY - stepStart()) / stepSpan()));
    let i = Math.min(stops() - 1, Math.floor(p * stops()));
    if (aim) { if (performance.now() >= aim.until || (i - aim.i) * aim.dir >= 0) aim = null; else i = aim.i; }
    setActive(i);
  }
  function setActive(i) {
    if (i === active) return;
    active = i;
    const all = i === cards.length;                      // last stop: the line runs off to the right, all projects side by side
    const shown = all ? -1 : Math.max(0, i);              // before arrival the first project is already in view (and open, see below)
    cards[0].parentElement.classList.toggle('overview', all);
    cards.forEach((c, k) => { c.classList.toggle('active', k === Math.max(0, i));   // while arriving (i = -1) the first card comes in already open: its words used to pop in after it landed
       c.classList.toggle('shown', k === shown); c.classList.toggle('past', !all && k < shown); });
    proj.querySelector('.steps').style.setProperty('--fill', all ? 'calc(100% + 50vw)' : (shown + 0.5) / cards.length * 100 + '%');   // blue up to the current circle
    const j = Math.max(0, i);                            // arriving: the first circle comes in already filled, so it doesn't flash white → blue on landing
    projSteps.forEach((s, k) => { const on = all || k <= j, cur = all || k === j; s.classList.toggle('on', on); s.classList.toggle('current', cur); s.firstChild.classList.toggle('on', on); s.firstChild.classList.toggle('current', cur); });

  }
  // one gesture = one project: inside the pinned range, wheel/keys/swipe step exactly one card
  const stepStart = () => proj.offsetTop + mainEl.offsetTop + intro();          // stepping begins after the intro
  const stepSpan = () => proj.offsetHeight - innerHeight - intro();
  const stops = () => cards.length + 1;                                         // three projects + the overview
  const stepTop = k => stepStart() + (k + 0.5) / stops() * stepSpan();
  const goTo = k => { aim = null; busyUntil = performance.now() + 750; setActive(k); glide(stepTop(k), rideDur(Math.abs(stepTop(k) - scrollY)), 'inout'); keyRide = glideId; };
  projSteps.forEach((s, k) => s.addEventListener('click', () => goTo(k)));
  let held = false;
  // from the cover, one gesture (or a click) winds the whole turn by itself, quickly, to the first project;
  // one gesture back up from the first project winds back to the cover
  let glideUntil = 0, glideId = 0, glideTo = 0, glideFrom = 0;
  // ease 'inout': gentle start and stop (cover → projects); 'out': picks up the hand's motion and settles (section snaps)
  const EASE = { inout: v => -(Math.cos(Math.PI * v) - 1) / 2, out: v => 1 - Math.pow(1 - v, 3) };
  // v0 (px/ms, optional): the page's speed right now — the ride starts at that speed, so it carries the hand's motion on
  // instead of stopping and starting again (cubic with h(0)=0, h'(0)=c, h(1)=1, h'(1)=0; c=0 is a plain ease in-out)
  // every screen-to-screen ride takes about the same time (≈0.95s, a little more for a longer way), so no one feels faster
  const rideDur = d => Math.min(1100, 750 + d / innerHeight * 200);
  // the ride over the cover → projects turn (about four screens): longer, to watch the line swing
  const turnDur = d => Math.min(1500, Math.max(900, d / innerHeight * 380));
  function glide(to, dur, kind = 'inout', v0 = null) {
    flowStop(); capStop();
    const html = document.documentElement, from = scrollY, t0 = performance.now(), id = ++glideId;
    if (dur === undefined) dur = turnDur(Math.abs(to - from));   // click / key / swipe on the cover: longer way = longer ride, never a jump
    if (reduce) dur = 0;
    glideUntil = t0 + dur + 150; glideTo = to; glideFrom = from; mark(to);
    html.style.scrollBehavior = 'auto';
    let ease = EASE[kind];
    if (v0 !== null && to !== from) {
      const c = Math.min(2.5, Math.max(0, v0 * dur / (to - from)));
      ease = v => (c - 2) * v * v * v + (3 - 2 * c) * v * v + c * v;
    }
    const tick = now => {
      // stopped: the hand took over, or a new ride replaced this one. A new ride keeps CSS smooth scrolling off —
      // turning it back on here made every frame of that ride restart a smooth scroll: the page stood still for ~1s after reversing
      if (id !== glideId) { if (performance.now() >= glideUntil) html.style.scrollBehavior = ''; return; }
      const v = dur ? Math.min(1, Math.max(0, now - t0) / dur) : 1, done = v >= 1;   // a frame's timestamp can be a little before t0: never step back
      scrollTo(0, from + (to - from) * ease(v));
      if (!done) requestAnimationFrame(tick); else html.style.scrollBehavior = '';
    };
    requestAnimationFrame(tick);
  }
  // a newer input (opposite key, menu click) wins: drop the ride and whatever stop was still pending
  function stopRide() {
    capStop(); flowStop();
    glideId++; glideUntil = busyUntil = 0; clearTimeout(gTimer); gDir = 0; aim = null;
    document.documentElement.style.scrollBehavior = '';
  }
  // an arrow key against a moving ride turns it round, to the stop before where it was heading
  function turnKey(dir, e) {
    if (!pinned.matches || performance.now() >= glideUntil || Math.sign(glideTo - glideFrom) !== -dir) return false;
    const to = snapTarget(glideTo, dir, true) ?? glideFrom;
    e.preventDefault();
    stopRide(); held = true;
    const k = proj ? [...Array(stops()).keys()].find(i => Math.abs(stepTop(i) - to) < 12) : undefined;
    if (k !== undefined && scrollY >= stepStart() - 2) goTo(k);
    else if (mg && Math.min(to, scrollY) < stepStart() - 2) glide(to);
    else snapGlide(to);
    keyRide = glideId;
    return true;
  }
  addEventListener('click', e => { if (e.target.closest('a[href*="#"]')) stopRide(); }, true);
  if (heroEl) heroEl.addEventListener('click', e => { if (mg && !e.target.closest('a')) glide(stepTop(0)); });

  function step(dir, e, fresh) {
    if (!proj || !pinned.matches) return;
    const y = scrollY, intro = mg && y < stepStart() - 2;
    if (!intro && (y < stepStart() - 2 || y > stepStart() + stepSpan() + 2)) return; // outside: scroll freely
    if (intro && dir < 0 && y <= 1) return;               // already at the very top
    const now = performance.now();
    if (fresh) held = false;                              // a new key press or swipe frees the next step
    if (held || now < busyUntil || now < glideUntil) { e.preventDefault(); return; } // same gesture / still moving: swallow
    if (intro) { e.preventDefault(); held = true; glide(dir > 0 ? stepTop(0) : 0); return; }
    const next = active + dir;
    if (next < 0 && mg) { e.preventDefault(); held = true; glide(0); return; }   // back up to the cover
    if (next < 0 || next >= stops()) return;             // overview: a new gesture scrolls on
    e.preventDefault();
    held = true;
    goTo(next);
  }

  // below the projects: one gesture lands on the start of the next (or previous) section.
  // A section taller than the screen still scrolls normally until its end is near, so long text stays readable.
  const SNAP_GAP = 96;                                   // heading sits this far below the top (header 64 + a little air)
  const pageTop = el => el.getBoundingClientRect().top + scrollY;
  // each stop: where to park, and where that stop's own block begins (the previous block's text ends just above it)
  let snapMemo = null, snapAt = 0;                       // a trackpad fires ~60 wheel events/s: measure the page at most every 400ms
  const snapStops = () => {
    const nowT = performance.now();
    if (snapMemo && nowT - snapAt < 400) return snapMemo;
    snapAt = nowT;
    const t = [];
    if (proj && pinned.matches) {                                                    // main page: the cover (with the morph), each project, the overview
      if (mg) t.push({ y: 0, block: 0 });
      for (let k = 0; k < stops(); k++) t.push({ y: stepTop(k), block: k === stops() - 1 ? pageTop(proj) + proj.offsetHeight : 0 });
    } else t.push({ y: 0, block: 0 });                                               // case-study pages: the cover
    document.querySelectorAll('main > .sec:not(.proj) .sec-head, main > .cs-sec .sec-head, .end .node-wrap, .next .node-wrap')
      .forEach(h => t.push({ y: pageTop(h) - SNAP_GAP, block: pageTop(h.closest('section,.next') || h) }));
    return snapMemo = t.map(o => ({ y: Math.round(o.y), block: o.block })).sort((a, b) => a.y - b.y);
  };
  // where the next section start lies from y in direction dir, and whether going there skips nothing
  function snapTarget(y, dir, fromStop) {
    const st = snapStops(), tops = st.map(o => o.y);
    if (tops.length && y < tops[0] - 4) return null;
    const k = dir > 0 ? tops.findIndex(t => t > y + 4) : tops.findLastIndex(t => t < y - 4);
    if (k < 0) return null;
    const to = tops[k], d = Math.abs(to - y);
    const pinEnd = proj && pinned.matches ? stepStart() + stepSpan() + 4 : -1;
    const pinTail = y <= pinEnd || to <= pinEnd;                                     // in the pinned projects (and overview ↔ Archive) every stop is one move
    // the block between the two stops fits on one screen when parked at the upper stop → nothing is skipped by jumping
    const upper = dir > 0 ? y : to, lower = dir > 0 ? st[k] : st[k + 1];
    const fits = lower && lower.block - 40 <= upper + innerHeight * 1.1;
    // from a section start: one gesture goes to the next start when nothing would be skipped.
    // mid-way through a long section: only the last half screen is eased in
    if (pinTail || (fromStop ? (fits || d <= innerHeight * 1.05) : d <= innerHeight * 0.5)) return to;
    return null;
  }
  const onStop = y => snapStops().some(o => Math.abs(o.y - y) < 12);
  const snapGlide = (to, v0 = null) => { const d = Math.abs(to - scrollY); if (d > 2) glide(to, rideDur(d), 'inout', v0); };
  // keys: move at once (no hand on a wheel to fight)
  // Space / PageDown / PageUp inside a section taller than the screen (no section start to ride to): the browser's own page jump
  // takes ~0.13s and looks like a cut; ride the same distance with the same easing as every other move
  function pageStep(dir, e) {
    if (!pinned.matches || e.defaultPrevented || e.target.closest('button,a,summary,select,[contenteditable]')) return;
    if (performance.now() < glideUntil) { e.preventDefault(); return; }               // already riding: don't let the native jump pile on
    const max = document.documentElement.scrollHeight - innerHeight, tops = snapStops().map(o => o.y);
    // a section start within about a screen: land on it (never rides past one); otherwise show the next part of the long section
    const near = dir > 0 ? tops.find(t => t > scrollY + 4) : tops.findLast(t => t < scrollY - 4);
    const reach = near !== undefined && Math.abs(near - scrollY) <= innerHeight * 1.05;
    const to = Math.max(0, Math.min(max, Math.round(reach ? near : scrollY + dir * innerHeight * 0.875)));
    if (Math.abs(to - scrollY) < 40) return;                                           // a hop this small is the browser's job
    e.preventDefault(); snapGlide(to); keyRide = glideId;
  }
  function snap(dir, e) {
    if (!pinned.matches || e.defaultPrevented || performance.now() < glideUntil) return;
    const to = snapTarget(scrollY, dir, onStop(scrollY));
    if (to !== null) { e.preventDefault(); snapGlide(to); keyRide = glideId; }
  }
  // Main page, wheel / trackpad: each screen (cover, projects, overview, Archive, About) is one page, and going from one
  // to the next always takes about the same time. Keep scrolling and it carries on into the next page without stopping;
  // spin fast and it goes only a little faster. A light touch of a trackpad stays where it is.
  // From About down it is reading: the page follows the hand, with a top speed.
  const PAGE_MS = 750, COVER_MS = 1200;                    // time at full speed for one page (plus ~0.2s to set off and stop)
  const HURRY = 1.5, TOP_SPEED = 3.1;                      // fast wheel: at most this much faster · reading: px per ms
  const aboutTop = () => { const h = document.querySelector('#about .sec-head'); return h ? Math.round(pageTop(h) - SNAP_GAP) : null; };
  const pageFrom = (y, dir) => {                           // the next page's place from y
    const about = aboutTop(), tops = snapStops().map(o => o.y).filter(t => t <= about + 4);
    return dir > 0 ? tops.find(t => t > y + 4) : tops.findLast(t => t < y - 4);
  };
  let fTo = 0, fFrom = 0, fDir = 0, fNext = false, fPos = 0, fV = 0, fRaf = 0, fRode = false, fSum = 0, fBack = 0, fRecent = [], fLone = 0;
  const flowStop = () => { cancelAnimationFrame(fRaf); clearTimeout(fLone); fRaf = 0; fNext = false; };
  const inputSince = (now, from, to) => fRecent.reduce((n, r) => n + (now - r.t >= from && now - r.t < to ? r.px : 0), 0);
  // a finger (or wheel) still moving, not a trackpad's coasting: coasting fades, a drag holds its pace
  const stillPushing = now => { const last = inputSince(now, 0, 120), before = inputSince(now, 120, 240); return last >= 25 && before > 0 && last >= before * 0.85; };
  function headFor(to) {
    fFrom = fPos; fTo = to; fNext = false; mark(to);
    const k = [...Array(stops()).keys()].find(i => Math.abs(stepTop(i) - to) < 12);
    if (k !== undefined && fPos >= stepStart() - 2) { busyUntil = 0; aim = { i: k, dir: fDir, until: performance.now() + 1200 }; setActive(k); }   // the card changes at once
  }
  function flowTick(prev) {
    fRaf = requestAnimationFrame(now => {
      const dt = Math.min(40, Math.max(0, now - prev));
      if (Math.abs(scrollY - fPos) > 6) { flowStop(); return; }          // the scrollbar (or something else) took over
      const left = (fTo - fPos) * fDir;
      const fast = inputSince(performance.now(), 0, 200) >= 300;
      const long = mg && Math.min(fTo, fFrom) < stepStart() - 2;         // the cover turn: a longer move
      const top = Math.max(Math.abs(fTo - fFrom), innerHeight * 0.7) / (long ? COVER_MS : PAGE_MS) * (fast ? HURRY : 1);
      const want = Math.max(0.06, fNext ? top : Math.min(top, Math.sqrt(2 * top / 220 * Math.max(0, left))));   // carrying on: don't slow down
      fV += (want - fV) * Math.min(1, dt / (want > fV ? 110 : 40));
      if (fV * dt < left) fPos += fDir * fV * dt;
      else {
        fPos = fTo;
        if (!fNext) { scrollTo({ top: fPos, behavior: 'instant' }); restY = fPos; fRaf = 0; return; }
        const next = pageFrom(fTo, fDir);
        if (next === undefined) {                                        // past About: on into the reading part
          scrollTo({ top: fPos, behavior: 'instant' }); restY = fPos; flowStop();
          if (fDir > 0) capScroll(innerHeight * 0.2);
          return;
        }
        headFor(next);
      }
      scrollTo({ top: fPos, behavior: 'instant' }); restY = fPos;
      flowTick(now);                                                     // never catch up after a hitch: that read as a sudden rush
    });
  }
  function flowWheel(e, newRun) {
    const px = e.deltaY * (e.deltaMode === 1 ? 33 : 1), dir = Math.sign(px), mag = Math.abs(px), now = performance.now();
    const about = aboutTop();
    // a wheel notch, however small its step is set: browsers count it in 120s. (Plain mice on some systems don't — see fLone.)
    const notch = mag >= 50 || (!!e.wheelDeltaY && e.wheelDeltaY % 120 === 0 && Math.abs(e.wheelDeltaY + 3 * e.deltaY) > 1);   // (a trackpad's is just -3 × deltaY)
    clearTimeout(fLone);
    if (now < glideUntil) { glideId++; glideUntil = busyUntil = 0; aim = null; document.documentElement.style.scrollBehavior = ''; }   // a key's ride: the hand takes over
    if (e.cancelable) e.preventDefault();
    if (newRun) { fRode = false; fSum = fBack = 0; }
    fRecent = fRecent.filter(r => now - r.t < 240); fRecent.push({ t: now, px: mag });
    if (!fRaf && (dir > 0 ? scrollY >= about - 4 : scrollY > about + 4)) { fDir = dir; capScroll(px); return; }
    capStop();
    if (fRaf) {
      if (dir === fDir) {   // still scrolling when the page is half-way there (or flicked again): carry on to the one after
        fBack = 0;
        if (newRun && !notch && mag >= 4) fLone = setTimeout(() => { if (fRaf) fNext = true; }, 170);   // a lone small step: one more
        if (newRun ? notch || mag >= 40 : Math.abs(fPos - fFrom) >= 0.5 * Math.abs(fTo - fFrom) && (notch || stillPushing(now))) fNext = true;
      } else if ((fBack += mag) >= 24) {   // turned round (a trackpad's tiny bounce at the end doesn't count)
        fDir = dir; fBack = 0; fV = 0; aim = null;
        const to = pageFrom(fPos, dir);
        if (to !== undefined) headFor(to); else flowStop();
      }
      return;
    }
    if (dir !== fDir) { fDir = dir; fSum = 0; fRode = false; }
    fSum += mag;
    // set off: a mouse notch or a clear drag. After a page in the same gesture, a fading trackpad tail must not move on.
    if (fRode ? !(notch || stillPushing(now)) : !(notch || fSum >= 80)) {
      // one lone step with nothing following it is a wheel too: a trackpad touch sends a stream of them
      if (newRun && mag >= 4) fLone = setTimeout(() => setOff(dir), 170);
      return;
    }
    setOff(dir);
  }
  function setOff(dir) {
    const to = pageFrom(scrollY, dir);
    if (to === undefined || fRaf) return;
    fDir = dir; fPos = scrollY; fV = 0; fRode = true; headFor(to); flowTick(performance.now());
  }
  // Arrow keys, Space, PageUp / PageDown: the same pages as the wheel. Holding the key carries on like a long scroll.
  function flowKey(dir, e) {
    const about = !reduce && proj && pinned.matches ? aboutTop() : null;
    if (about === null || (e.key === ' ' && e.target.closest('button,a,summary,select,[contenteditable]'))) return false;
    if (!fRaf && (dir > 0 ? scrollY >= about - 4 : scrollY > about + 4)) return false;   // the reading part: keys scroll as usual
    e.preventDefault(); capStop();
    if (performance.now() < glideUntil) { glideId++; glideUntil = busyUntil = 0; aim = null; document.documentElement.style.scrollBehavior = ''; }
    if (fRaf && dir === fDir) {   // pressed again: one more · held down: carry on once half-way there
      if (!e.repeat || Math.abs(fPos - fFrom) >= 0.5 * Math.abs(fTo - fFrom)) fNext = true;
      return true;
    }
    if (!fRaf) { fPos = scrollY; }
    const to = pageFrom(fPos, dir);
    if (to === undefined) { flowStop(); return true; }
    const running = fRaf; fDir = dir; fV = 0; aim = null; headFor(to);
    if (!running) flowTick(performance.now());
    return true;
  }
  // About and below: the page follows the hand, but a spun wheel can't race through it (TOP_SPEED).
  // Never more than 0.3 screen ahead of what is shown, so it stops soon after the hand does. Going up it ends on About.
  let capTo = 0, capPos = 0, capRaf = 0;
  const capStop = () => { cancelAnimationFrame(capRaf); capRaf = 0; };
  function capScroll(px) {
    const dir = Math.sign(px);
    if (!capRaf) capTo = capPos = scrollY;
    if (Math.sign(capTo - capPos) === -dir) capTo = capPos;                          // turned round: drop what was left the other way
    const lead = capPos + dir * innerHeight * 0.3;
    if (dir > 0) capTo = Math.min(document.documentElement.scrollHeight - innerHeight, capTo + px, lead);
    else capTo = Math.max(aboutTop() ?? 0, capTo + px, lead);
    if (capRaf) return;
    const id = glideId; let prev = performance.now();
    const tick = now => {
      const dt = Math.min(40, Math.max(0, now - prev)); prev = now;
      if (id !== glideId || Math.abs(scrollY - capPos) > 4) { capRaf = 0; return; }   // a ride, a key or the scrollbar took over
      const left = capTo - capPos;
      capPos += Math.sign(left) * Math.min(TOP_SPEED * dt, Math.abs(left) * (1 - Math.exp(-dt / 60)));
      scrollTo({ top: capPos, behavior: 'instant' });
      restY = capPos;                                                                // where the next gesture starts from
      if (Math.abs(capTo - capPos) > 0.5) { capRaf = requestAnimationFrame(tick); return; }
      capRaf = 0;
      if (left < 0 && Math.abs(capPos - (aboutTop() ?? -99)) < 2) fRode = true;   // came up onto About: a wheel still going moves on
    };
    capRaf = requestAnimationFrame(tick);
  }

  // case-study pages, wheel / trackpad: the page follows the hand freely; once the input stops, a short flick from a
  // section start finishes at the next section start, and a stop just ahead is eased in. Any new input stops that ease.
  let gStartY = 0, gStartOnStop = false, gDir = 0, gTimer = 0, gLastT = 0, gPending = null, gBack = 0, gBackFrom = null;
  const gGaps = [];
  function wheelSnap(e, newRun) {
    if (!pinned.matches) return;
    const tNow = performance.now(), dir = Math.sign(e.deltaY), mag = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 33 : 1);
    // turned round inside one gesture: a new gesture the other way (under 24px back is a trackpad's bounce, not a turn)
    const against = !newRun && gDir !== 0 && dir !== gDir;
    if (!against) gBack = 0;
    else { if (!gBack) gBackFrom = tNow < glideUntil ? glideTo : null; gBack += mag; }
    if (against && gBack < 24) return;
    const fresh = newRun || against;
    const from = against ? gBackFrom ?? scrollY : restY;
    if (against) gBack = 0;
    let pend = null;
    if (tNow < glideUntil) {                                                         // the hand took over: stop easing
      glideId++; glideUntil = busyUntil = 0;
      if (Math.sign(glideTo - scrollY) === dir) pend = glideTo;                      // same way: a second flick means "and on"
    }
    if (fresh) { gStartY = from; gStartOnStop = onStop(from); gDir = dir; gPending = pend; gGaps.length = 0; }
    else { if (pend !== null) gPending = pend; gGaps.push(tNow - gLastT); if (gGaps.length > 6) gGaps.shift(); }
    gLastT = tNow;
    // wait for the input to end. A slowly turned wheel has gaps between notches, so wait a bit longer than its rhythm
    const med = gGaps.length ? [...gGaps].sort((x, y) => x - y)[gGaps.length >> 1] : 0;
    clearTimeout(gTimer);
    gTimer = setTimeout(settle, Math.min(400, Math.max(70, med * 1.3)));
  }
  function settle() {
    if (!gDir || performance.now() < glideUntil) return;
    const y = scrollY, now = performance.now();
    // how fast the page still moves (the browser's own wheel easing may still run): from the last two scroll events
    const v0 = now - sCur.t < 60 && sCur.t > sPrev.t ? (sCur.y - sPrev.y) / (sCur.t - sPrev.t) : 0;
    const short = Math.abs(y - gStartY) < innerHeight * 0.6;
    const to = gPending !== null && (gPending - y) * gDir > 0 ? snapTarget(gPending, gDir, true) ?? gPending
      : snapTarget(y, gDir, short && gStartOnStop);
    gPending = null;
    if (to === null || Math.abs(to - y) < 2 || Math.sign(to - y) !== gDir) return;
    // never start from a standstill (a stop, then a slow start, reads as a stutter): at least the ride's average speed
    const d = Math.abs(to - y), dur = rideDur(d);
    glide(to, dur, 'inout', gDir * Math.min(1.5 * d / dur, Math.max(Math.abs(Math.sign(v0) === gDir ? v0 : 0), d / dur)));
  }
  let sPrev = { t: 0, y: 0 }, sCur = { t: 0, y: 0 }, restY = scrollY;
  addEventListener('scroll', () => { const t = performance.now(); sPrev = sCur; sCur = { t, y: scrollY }; if (t - streamLast > 160) restY = scrollY; }, { passive: true });

  // The scrollbar lets go anywhere, also half-way through a turn between two screens: from the cover to About, ride on to
  // the nearest screen (a single click on the bar's track or arrow goes on to the next screen that way). Only a scroll that no wheel, key, finger or click started counts (those have their own stops), and
  // 'scrollend' waits until the bar's thumb is released, so nothing pulls against the hand.
  let inputAt = -1e9, byBar = false, barLast = -1e9, press = null;   // press: where the bar was pressed, and if it was a mere click
  addEventListener('pointerup', e => { if (press) press.click = Math.abs(e.clientY - press.y) < 4; }, { capture: true, passive: true });
  ['wheel', 'keydown', 'touchstart', 'touchend', 'pointerdown', 'click'].forEach(type => addEventListener(type, e => {
    if (type === 'pointerdown' && e.clientX >= document.documentElement.clientWidth) {   // a press on the scrollbar itself: drop any ride, the bar leads
      glideId++; glideUntil = busyUntil = 0; aim = null; flowStop(); capStop(); document.documentElement.style.scrollBehavior = '';
      inputAt = -1e9; byBar = true; press = { y: e.clientY, from: scrollY, click: false }; return;
    }
    inputAt = performance.now(); byBar = false; press = null;
  }, { capture: true, passive: true }));
  addEventListener('resize', () => { inputAt = performance.now(); byBar = false; });
  addEventListener('scroll', () => {
    const t = performance.now();
    if (t - barLast > 200) byBar = t - inputAt > 800 && t >= glideUntil && !fRaf && !capRaf;
    barLast = t;
  }, { passive: true });
  addEventListener('scrollend', () => {
    if (!byBar || !proj || !pinned.matches || performance.now() < glideUntil || fRaf || capRaf || document.querySelector('dialog[open]')) return;
    const about = aboutTop(), y = scrollY;
    if (about === null || y >= about - 4) return;   // About and below is reading: stop anywhere
    const tops = snapStops().map(o => o.y).filter(t => t <= about).concat(about);
    let to = tops.reduce((a, b) => Math.abs(b - y) < Math.abs(a - y) ? b : a);
    if (press && press.click && Math.abs(y - press.from) > 4) to = (y > press.from ? tops.find(t => t > press.from + 12) : tops.findLast(t => t < press.from - 12)) ?? to;
    byBar = false; press = null;
    if (Math.abs(to - y) > 12) { aim = null; snapGlide(to); keyRide = glideId; }
  });

  // A change of window size (resize, zoom, full screen, another monitor, rotating) keeps you where you were: the page's
  // height follows the window, so the same scroll position would show another part. Remember the place by what is there.
  let spot = null, sizeW = innerWidth, sizeH = innerHeight, resizing = 0;
  function marks() {
    const m = [['cover', 0]];
    if (proj && pinned.matches) for (let k = 0; k < stops(); k++) m.push(['p' + k, stepTop(k)]);
    else cards.forEach((c, k) => m.push(['p' + k, pageTop(c) - 64]));
    document.querySelectorAll('main > .sec:not(.proj) .sec-head, main > .cs-sec .sec-head, .end .node-wrap, .next .node-wrap')
      .forEach((h, i) => m.push(['h' + i, pageTop(h) - SNAP_GAP]));
    return m.sort((a, b) => a[1] - b[1]);
  }
  function mark(y) {
    const m = marks(), i = Math.max(0, m.findLastIndex(x => x[1] <= y + 4)), a = m[i], b = m[i + 1];
    spot = { key: a[0], next: b && b[0], f: b && y > a[1] + 4 ? Math.min(1, (y - a[1]) / (b[1] - a[1])) : 0,
      end: y >= document.documentElement.scrollHeight - innerHeight - 2 && y > 0 };
  }
  function keepPlace() {
    const m = marks(), a = m.find(x => x[0] === spot.key) || m.findLast(x => x[0][0] === spot.key[0]) || m[0], b = m.find(x => x[0] === spot.next);
    const y = spot.end ? document.documentElement.scrollHeight : a[1] + (b ? spot.f * (b[1] - a[1]) : 0);
    busyUntil = 0; snapMemo = null;
    scrollTo({ top: Math.round(y), behavior: 'instant' }); restY = scrollY;
  }
  addEventListener('scroll', () => { if (!resizing && !fRaf && performance.now() >= glideUntil) mark(scrollY); }, { passive: true });
  addEventListener('resize', () => {
    // a phone's address bar sliding away only changes the height: leave the finger alone then
    const changed = innerWidth !== sizeW || (innerHeight !== sizeH && matchMedia('(pointer:fine)').matches);
    sizeW = innerWidth; sizeH = innerHeight;
    if (!changed || !spot) return;
    stopRide();
    clearTimeout(resizing); resizing = setTimeout(() => { keepPlace(); resizing = 0; }, 250);
    keepPlace(); requestAnimationFrame(keepPlace);
  });

  let streamLast = 0;
  addEventListener('wheel', e => {
    if (document.querySelector('dialog[open]') || !e.deltaY || e.ctrlKey) return;   // ctrl + wheel is zoom: leave it
    const tNow = performance.now(), newRun = tNow - streamLast > 160;   // a pause over 160ms starts a new gesture
    streamLast = tNow;
    if (!reduce && proj && pinned.matches && aboutTop() !== null) flowWheel(e, newRun); else wheelSnap(e, newRun);
  }, { passive: false });
  addEventListener('keydown', e => {
    const d = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (d && !e.target.closest('input,textarea') && !document.querySelector('dialog[open]')) { const k = e.shiftKey && e.key === ' ' ? -1 : d; if (flowKey(k, e)) return; flowStop(); capStop(); if (!turnKey(k, e)) { step(k, e, !e.repeat); snap(k, e); if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') pageStep(k, e); } }
  });
  let ty = null;
  addEventListener('touchstart', e => { ty = e.touches[0].clientY; }, { passive: true });
  addEventListener('touchmove', e => {
    if (ty === null || document.querySelector('dialog[open]')) return;
    const dy = ty - e.touches[0].clientY;
    if (Math.abs(dy) > 30) { step(Math.sign(dy), e, true); if (e.defaultPrevented) ty = null; }
  }, { passive: false });

  /* ---------- 5. Morph: the hero's Why–Decide–Validate line turns, straightens and stretches
     into the project line as you scroll; its three nodes become the three projects ---------- */
  const hstepEls = [...document.querySelectorAll('.hstep')];
  const bar = proj && proj.querySelector('.steps');
  let morph = null;
  if (hstepEls.length === 3 && bar && !reduce) {
    morph = document.createElement('div');
    morph.className = 'morph'; morph.setAttribute('aria-hidden', 'true');
    morph.innerHTML = '<div class="m-line"></div><span class="node"></span><span class="node"></span><span class="node"></span>';
    const bg = document.createElement('div');                              // the hero's gray half, turning with the line
    bg.className = 'm-bg'; bg.setAttribute('aria-hidden', 'true'); bg.innerHTML = '<i></i>';
    document.body.append(bg, morph);
    document.documentElement.classList.add('has-morph');
    const mLine = morph.firstChild, mNodes = [...morph.querySelectorAll('.node')], bgHalf = bg.firstChild;
    function morphLayout() {
      if (!pinned.matches) { mg = null; return; }
      const sw = steps.offsetParent, wrap = bar.offsetParent;
      const S = hstepEls.map(h => [sw.offsetLeft + steps.offsetLeft + h.offsetLeft, sw.offsetTop + steps.offsetTop + h.offsetTop]);
      const pin = proj.querySelector('.proj-pin') || proj;
      // the project line's centre on screen while pinned (the pinned box sits at the top): .steps::before is 2px tall at top:-2px,
      // so its centre is the bar's top − 1, measured exactly (fractions included) so the turning line lands on it without a jump
      const top = proj.offsetTop + mainEl.offsetTop, by = bar.getBoundingClientRect().top - pin.getBoundingClientRect().top - 1;
      const bx0 = wrap.offsetLeft + bar.offsetLeft, bw = bar.offsetWidth;
      bar.style.setProperty('--below', (innerHeight - by) + 'px');            // gray under the bar fills the pinned screen, no further
      // the blue tip (Validate) travels to project 01's circle while the line turns flat;
      // the other end always runs off-screen, so the line reads as one line swinging into place
      const first = bar.querySelector('.step');
      const n1 = [bx0 + first.offsetLeft + first.offsetWidth / 2, by];
      mg = { top, S, V: S[2], T1: n1, a0: Math.atan2(S[2][1] - S[0][1], S[2][0] - S[0][0]) };
    }
    const mix = (a, b, k) => a + (b - a) * k, clamp = v => Math.min(1, Math.max(0, v));
    // timeline (scroll): [0, a1] the words fade and the circles go; line + gray half stay put
    // · [a1, a2] line and gray half turn together, the line straightens out, the gray goes
    // · [a2, a3] the projects slide in from the right along the line · then the first one opens
    function morphUpdate() {
      const H = heroEl.offsetHeight, s = scrollY;
      const a1 = H * 0.8, a2 = mg ? mg.top + innerHeight * TURN : 0, a3 = a2 + innerHeight * SLIDE;
      const on = mg && s > 0 && s < a3;
      document.documentElement.classList.toggle('morphing', !!on);
      heroEl.style.setProperty('--hfade', mg ? clamp(1 - s / a1) : 1);
      heroEl.style.setProperty('--hlbl', mg ? clamp(1 - s / (H * 0.2)) : 1);
      mainEl.style.setProperty('--slide', mg ? 1 - Math.pow(1 - clamp((s - a2) / (a3 - a2)), 3) : 1); // ease-out arrival
      if (!on) { morph.style.display = bg.style.display = 'none'; return; }
      const r = clamp((s - a1) / (a2 - a1));
      const ease = v => (v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);  // sets off gently, lands gently
      const k = ease(r);
      const ang = mix(mg.a0, 0, k), c = Math.cos(ang), sn = Math.sin(ang);
      const T = [mix(mg.V[0], mg.T1[0], k), mix(mg.V[1], mg.T1[1], k)];     // the tip
      const L = sn > 1e-3 ? Math.min((T[1] + 40) / sn, (T[0] + 40) / c) : T[0] + 40;   // back to just off-screen
      morph.style.display = bg.style.display = 'block';
      mLine.style.cssText = `left:${T[0] - c * L}px;top:${T[1] - sn * L}px;width:${L}px;transform:rotate(${ang}rad)`;
      bgHalf.style.cssText = `left:${T[0]}px;top:${T[1]}px;transform:rotate(${ang}rad) translateX(-3000px)`;   // stays: it becomes the gray under the project bar
      const nodeA = clamp(1 - s / (a1 * 0.5));                               // the circles go first; only the line carries on
      mNodes.forEach((n, i) => {
        n.style.cssText = `left:${mg.S[i][0]}px;top:${mg.S[i][1]}px;opacity:${nodeA};display:${nodeA ? 'block' : 'none'}`;
        n.classList.toggle('current', i === 2); n.classList.toggle('on', true);
      });
    }
    morphLayout();
    addEventListener('resize', morphLayout);
    addEventListener('load', morphLayout);
    if (document.fonts) document.fonts.ready.then(morphLayout);
  }

  // the name in the header = start over: back to the top and the intro plays again (case-study pages: it stays a plain link to the main page)
  document.querySelectorAll('.brand').forEach(a => a.addEventListener('click', e => {
    if (!heroIntro || !(a.getAttribute('href') || '').startsWith('#')) return;
    e.preventDefault();
    if (scrollY > 2) { glide(0, 700, 'out'); setTimeout(heroIntro.play, 780); } else heroIntro.play();
    history.replaceState(null, '', location.pathname + location.search);
  }));
  // "Projects" links land on the projects view itself (heading + first project), not on the empty turning stage
  const toProjects = smooth => { if (!mg) return; if (smooth) glide(stepTop(0)); else scrollTo({ top: stepTop(0), behavior: 'auto' }); };
  document.querySelectorAll('a[href="#projects"]').forEach(a => a.addEventListener('click', e => { if (mg) { e.preventDefault(); toProjects(true); history.replaceState(null, '', '#projects'); } }));

  const frame = () => { lift(); projUpdate(); if (morph) morphUpdate(); };
  addEventListener('scroll', frame, { passive: true });
  addEventListener('resize', () => { active = -2; frame(); });
  frame();

  /* ---------- header state + nav highlight + reveal ---------- */
  const top = document.querySelector('.top');
  const navLinks = [...document.querySelectorAll('.nav a[href^="#"]')];
  const secs = navLinks.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  let navRaf = 0;
  addEventListener('scroll', () => {
    if (navRaf) return;
    navRaf = requestAnimationFrame(() => {
      navRaf = 0;
      top && top.classList.toggle('scrolled', scrollY > 24);
      const y = scrollY + innerHeight * 0.4;
      let act = null; secs.forEach(s => { if (s.offsetTop <= y) act = s.id; });
      navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + act));
    });
  }, { passive: true });

  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -10% 0px' });
  // blocks with pictures start rising just before they scroll in, so the picture is there on arrival
  const ioPic = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); ioPic.unobserve(e.target); }
  }), { rootMargin: '0px 0px 15% 0px' });
  document.querySelectorAll('.rv').forEach(el => (el.querySelector('img') ? ioPic : io).observe(el));

  /* ---------- 8. Plain pictures (.fig, covers) open large on click (native <dialog>).
     A click on the picture does nothing (as in the document viewer): the zoom control changes the size; zoomed, drag (or swipe / wheel) to look around.
     The control above the picture is the same as the document viewer's (− / level / +).
     A click outside the picture, ×, or Esc closes. ← →, the two buttons under the picture or a sideways swipe go to the other pictures of the same section. ---------- */
  let zoom = null, shown = null;
  const openZoom = img => {
    if (!zoom) {
      zoom = document.createElement('dialog'); zoom.className = 'zoom';
      zoom.innerHTML = '<div class="zoom-box"><img alt="" draggable="false"></div><button type="button" class="zoom-x" aria-label="닫기" data-tip="닫기" data-tip-end>×</button>';
      const box = zoom.firstChild, pic = box.firstChild;
      const zp = zoomPicker(z => { if (z === 100) zoom.unzoom(); else setScale(z / 100); });
      const bar = zp.el; bar.classList.add('zoom-bar'); zoom.appendChild(bar);
      const nav = document.createElement('div'); nav.className = 'pv-zoom zoom-nav';   // the same pill as the − 100% + control above the picture
      nav.innerHTML = '<button type="button" data-step="-1" aria-label="이전 그림" data-tip="이전 그림" data-tip-up>‹</button><span aria-live="polite"></span><button type="button" data-step="1" aria-label="다음 그림" data-tip="다음 그림" data-tip-up>›</button>';
      zoom.appendChild(nav);
      const near = () => [...(shown.closest('.cs-sec')?.querySelectorAll('.fig img') || [])];
      const go = d => { const list = near(), next = list[list.indexOf(shown) + d]; if (next) openZoom(next); };   // the first and last picture stay put
      zoom.count = () => {   // "2 / 5" and the two buttons; nothing for a picture on its own
        const list = near(), at = list.indexOf(shown), [back, on] = nav.querySelectorAll('button');
        nav.hidden = at < 0 || list.length < 2;
        nav.querySelector('span').textContent = at + 1 + ' / ' + list.length;
        back.disabled = at <= 0; on.disabled = at >= list.length - 1;
      };
      nav.addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.dataset.step); });
      let touch = null;   // swipe: one finger, sideways, on the fitted picture (a zoomed one is dragged to look around)
      box.addEventListener('touchstart', e => { touch = e.touches.length === 1 && !zoom.classList.contains('zoomed') ? e.touches[0] : null; }, { passive: true });
      box.addEventListener('touchmove', e => { if (e.touches.length > 1) touch = null; }, { passive: true });
      box.addEventListener('touchend', e => {
        if (!touch) return;
        const dx = e.changedTouches[0].clientX - touch.clientX, dy = e.changedTouches[0].clientY - touch.clientY; touch = null;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
      });
      let from = null, dragged = false, inBar = false, listWas = false, base = null, level = 100;
      zoom.unzoom = () => {
        zoom.classList.remove('zoomed', 'small', 'dragging'); box.style.width = box.style.height = pic.style.width = '';
        level = 100; zp.show(100); zp.open(false);
      };
      const setScale = (k, x, y) => {   // k times the fitted size, keeping the spot at (x, y) — or the middle — where it is
        const r = pic.getBoundingClientRect(), o = box.getBoundingClientRect();
        if (!zoom.classList.contains('zoomed')) base = { w: r.width, h: r.height };
        if (x === undefined) { x = o.left + o.width / 2; y = o.top + o.height / 2; }
        const w = base.w * k, h = base.h * k, fx = (x - r.left) / r.width, fy = (y - r.top) / r.height;
        zoom.classList.add('zoomed');
        pic.style.width = w + 'px';
        box.style.width = Math.min(w, innerWidth * .94) + 'px';
        box.style.height = Math.min(h, innerHeight - 144) + 'px';   // leave room for the bar
        const b = box.getBoundingClientRect();
        box.scrollLeft = fx * w - (x - b.left); box.scrollTop = fy * h - (y - b.top);
        zoom.classList.toggle('small', k < 1);
        level = Math.round(k * 100); zp.show(level);
      };
      zoom.addEventListener('pointerdown', e => {
        inBar = bar.contains(e.target) || nav.contains(e.target); listWas = !inBar && zp.isOpen();
        if (listWas) zp.open(false);
      });
      zoom.addEventListener('click', e => {
        if (bar.contains(e.target) || nav.contains(e.target) || inBar) { inBar = false; return; }   // using the controls never closes the picture
        if (listWas) { listWas = false; return; }   // a press outside an open list only closes the list
        if (dragged) { dragged = false; return; }   // the click that ends a drag does nothing
        if (e.target !== pic) zoom.close();
      });
      zoom.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey || zp.key(e)) return;
        const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!d || zp.isOpen()) return;
        e.preventDefault();   // no sideways scroll
        zoom.focus({ preventScroll: true }); go(d);   // arrows leave no ring on a button
      });
      zoom.addEventListener('cancel', e => { if (zp.isOpen()) { e.preventDefault(); zp.open(false); } });
      // mouse drag to pan; touch screens already pan by swiping the scroll box
      box.addEventListener('pointerdown', e => {
        dragged = false;
        if (e.pointerType !== 'mouse' || e.button !== 0 || !zoom.classList.contains('zoomed')) return;
        from = { x: e.clientX, y: e.clientY, l: box.scrollLeft, t: box.scrollTop }; e.preventDefault();
      });
      box.addEventListener('pointermove', e => {
        if (!from) return;
        const dx = e.clientX - from.x, dy = e.clientY - from.y;
        if (!dragged) {
          if (Math.hypot(dx, dy) < 5) return;
          dragged = true; box.setPointerCapture(e.pointerId); zoom.classList.add('dragging');
        }
        box.scrollLeft = from.l - dx; box.scrollTop = from.t - dy;
      });
      const drop = () => { from = null; zoom.classList.remove('dragging'); };
      box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop);
      document.body.appendChild(zoom);
    }
    zoom.unzoom(); shown = img; zoom.count();
    const big = zoom.querySelector('img'), d = img.dataset, full = d.full || img.src,   // data-full: a different picture than the thumbnail (a whole document)
      now = d.full ? full : img.currentSrc || img.src;
    big.style.visibility = 'hidden';   // one <img> serves every picture: the last one must not show while this one loads
    big.onload = big.onerror = () => { big.style.visibility = ''; };
    big.src = now; big.alt = img.alt;
    const near = [...(img.closest('.cs-sec')?.querySelectorAll('.fig img') || [])], at = near.indexOf(img);
    [near[at - 1], near[at + 1]].forEach(n => { if (at < 0 || !n) return; n.loading = 'eager'; if (n.dataset.full) new Image().src = n.dataset.full; });   // ready for ← →
    // the fitted size comes from the file's shape and full width, so swapping in the full picture moves nothing
    const widths = (img.srcset.match(/\d+(?=w\b)/g) || []).map(Number);
    big.style.setProperty('--ar', d.full ? d.fullWidth / d.fullHeight : img.naturalWidth / img.naturalHeight || img.getAttribute('width') / img.getAttribute('height'));   // not loaded yet: the tag's own size
    big.style.setProperty('--nw', d.full ? d.fullWidth + 'px' : (widths.length ? Math.max(...widths) : img.naturalWidth || +img.getAttribute('width') || img.width) + 'px');
    if (now !== full) {                 // the page shows a smaller copy: the one already here first, then the full file
      const f = new Image(); f.src = full;
      f.decode().then(() => { if (zoom.open && big.src === now) big.src = full; }, () => {});
    }
    const held = document.activeElement, stay = zoom.open && held && held.dataset.step && !held.disabled;   // stepping with a button keeps it focused
    zoom.showModal(); zoom.tabIndex = -1; if (!stay) zoom.focus();   // keys work at once, no ring on the × button
  };
  document.querySelectorAll('.fig img, .cs-cover img').forEach(img => {
    img.tabIndex = 0; img.setAttribute('role', 'button'); img.setAttribute('aria-label', (img.alt || '이미지') + ', 크게 보기');
    img.addEventListener('click', () => openZoom(img));
    img.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openZoom(img); } });
  });

  /* ---------- 7. Email / phone: a click copies instead of opening a mail app or dialer ---------- */
  const say = msg => toast(msg);
  const copy = async text => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    const ta = document.createElement('textarea');                       // fallback where the clipboard API is blocked
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove(); return ok;
  };
  document.querySelectorAll('[data-copy]').forEach(a => { a.dataset.tip = '눌러서 복사'; });
  document.querySelectorAll('[data-copy]').forEach(a => a.addEventListener('click', async e => {
    e.preventDefault();
    const label = a.dataset.copyLabel || '';
    say(await copy(a.dataset.copy) ? `${label}를 복사했어요` : `${a.dataset.copy} · 복사하지 못했어요`);
  }));
  /* phone: project cards fold out with "자세히 보기" (the toggle is hidden above 760px by CSS); the rest of the card stays a link */
  document.querySelectorAll('#projects .card').forEach(card => {
    const body = card.querySelector('.body'), detail = card.querySelector('.detail');
    if (!body || !detail) return;
    const t = document.createElement('span');
    t.className = 'peek'; t.setAttribute('role', 'button'); t.tabIndex = 0;
    const set = open => { card.classList.toggle('open', open); t.textContent = open ? '접기' : '자세히 보기'; t.setAttribute('aria-expanded', open); };
    set(false);
    const flip = e => { e.preventDefault(); e.stopPropagation(); set(!card.classList.contains('open')); };
    t.addEventListener('click', flip);
    t.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') flip(e); });
    body.appendChild(t);
  });

  // arriving on the main page: jumps are instant (no ride from the top); a return goes to the saved screen
  if (onMain) {
    let put = null;
    const settled = () => requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('restoring')));
    const done = () => requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('arriving')));
    const toList = !back && (root.dataset.to === 'projects' || location.hash === '#projects');   // "…#projects" with no saved screen
    const jump = () => {
      if (back) scrollTo({ top: back.y, behavior: 'instant' });
      else if (mg) scrollTo({ top: stepTop(0), behavior: 'instant' });   // the projects view, not the anchor itself: that is the empty turning stage (only the line shows)
      else document.getElementById('projects').scrollIntoView({ behavior: 'instant' });
      put = scrollY;
      place(); frame(); update();
      document.querySelectorAll('.rv').forEach(el => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in'); });   // what was already seen doesn't rise again
    };
    if (back) {
      const cs = document.querySelectorAll('#projects .card');
      (back.open || []).forEach(i => { const t = cs[i] && cs[i].querySelector('.peek'); if (t && !cs[i].classList.contains('open')) t.click(); });
    }
    if (back || toList) { jump(); settled(); }                       // at once: waiting for every picture to load left only the line on screen
    const loaded = () => { if (put !== null && Math.abs(scrollY - put) < 2) jump(); done(); };   // pictures/fonts in: put it back once more, unless the hand has moved on
    if (document.readyState === 'complete') loaded(); else addEventListener('load', () => setTimeout(loaded, 0));
  }
})();

/* "기타 자료" list: closes when you click elsewhere or press Esc */
document.addEventListener('click', e => document.querySelectorAll('details.doc-menu[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('details.doc-menu[open]').forEach(d => { d.open = false; d.querySelector('summary').focus(); }); });

/* Phone: several download buttons in one place → one "자료 다운로드" button that opens the list of them.
   The list is built from the buttons themselves (CSS shows it only on phones and hides the buttons there). */
document.querySelectorAll('.hero-docs, .contact-links, .cs-links').forEach(box => {
  const own = [...box.children];
  if (own.length < 2 || !box.querySelector('a[download], a[data-file]')) return;       // one button, or outside links only: leave as is
  const li = [];
  const entry = (title, note, src, soon) => {
    const el = document.createElement(soon ? 'span' : 'a');
    if (!soon) { for (const k of ['href', 'download', 'data-file', 'target', 'rel']) if (src.hasAttribute(k)) el.setAttribute(k, src.getAttribute(k)); }
    else el.className = 'soon';
    el.textContent = title;
    if (note) { const s = document.createElement('small'); s.textContent = note; el.appendChild(s); }
    const item = document.createElement('li'); item.appendChild(el); li.push(item);
  };
  own.forEach(el => {
    if (el.matches('details.doc-menu')) { el.querySelectorAll('.menu li').forEach(x => li.push(x.cloneNode(true))); return; }
    const small = el.querySelector('small');
    let title = [...el.childNodes].filter(n => n !== small).map(n => n.textContent).join('').replace(/[↓↗]/g, '').trim();
    const soon = el.classList.contains('soon'), pdf = / PDF$/.test(title);
    if (pdf) title = title.replace(/ PDF$/, '');                         // "이력서 PDF ↓ 2MB" → 이력서 / PDF 2MB, like the other list items
    entry(title, [pdf ? 'PDF' : '', soon ? '준비 중' : (small ? small.textContent.trim() : '')].filter(Boolean).join(soon ? ' · ' : ' '), el, soon);
  });
  const d = document.createElement('details');
  d.className = 'doc-menu dl-all';
  d.innerHTML = '<summary class="btn primary">자료 보기 <small>' + li.length + '개</small></summary><ul class="menu"></ul>';
  li.forEach(x => d.lastElementChild.appendChild(x));
  box.classList.add('has-dl-all');
  box.appendChild(d);
});

/* Phone: About lists (학력, 수상, …) start folded; the heading is a toggle. Wider screens show them open (CSS). */
document.querySelectorAll('.facts > div').forEach((box, i) => {
  const h = box.querySelector('h3'), list = box.querySelector('ul');
  if (!h || !list) return;
  list.id = list.id || 'fact-list-' + i;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'fact-toggle';
  b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', list.id);
  b.innerHTML = h.innerHTML + ' <small>' + list.children.length + '</small>';
  h.replaceChildren(b);
  // the list's height goes from its measured size to 0 (or back), then rests at auto so it follows width changes
  list.addEventListener('transitionend', e => { if (e.target === list && e.propertyName === 'height' && box.classList.contains('open')) list.style.setProperty('--h', 'auto'); });
  b.addEventListener('click', () => {
    const open = !box.classList.contains('open');
    list.style.setProperty('--h', list.scrollHeight + 'px');            // from auto to a number, so the height can move
    if (open) { box.classList.add('open'); }
    else { void list.offsetHeight; list.style.setProperty('--h', '0px'); box.classList.remove('open'); }
    b.setAttribute('aria-expanded', String(open));
  });
});

/* Every PDF opens in a popup on the page, with the download inside, one page at a time (buttons, keys, swipe, slider) with "which / how many". The pages are pictures made from the PDFs
   (assets/img/doc/<name>/<page>.webp): after changing a PDF run _tools/doc_images.py, fix DOCS below and raise V.
   Spreadsheets open the same way, as tables with sheet tabs (assets/sheets/<name>.js, made by _tools/sheet_preview.py;
   after changing one, run it and raise SHEET_V).
   Without scripts each button is a plain link to its PDF. */
(function () {
  if (!window.HTMLDialogElement || !document.querySelector('a[data-file]')) return;
  const V = 6, SHEET_V = 2;
  const DOCS = {        // n: pages, wide: landscape deck, links: [page, url, left, top, width, height] in % of the page
    'banksalad-plan': {"n":53,"wide":1},
    'banksalad-report': {"n":99,"wide":1,"links":[[41,"https://platum.kr/archives/256106",16.2,49.1,13.38,1.99],[45,"https://www.sedaily.com/NewsView/22H870ZITD",16.81,49.45,21.82,2.21]]},
    'banksalad-screen': {"n":13,"wide":1},
    'cover-letter': {"n":2},
    'ezl-report': {"n":17,"wide":1},
    'ikea-plan': {"n":19,"wide":1,"links":[[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",72.59,8.51,0.13,1.0],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",72.75,8.36,1.76,1.07],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",74.85,8.36,3.0,1.07],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",78.24,8.36,1.15,1.07],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",79.42,8.51,0.12,1.0],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",72.57,10.18,21.49,1.16],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",72.55,11.96,19.13,1.11],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",91.74,12.43,0.17,0.09],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",72.57,13.67,8.91,1.13],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",81.55,14.16,0.17,0.09],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",81.81,13.67,1.14,0.89],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",83.12,14.16,0.17,0.09],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",72.56,15.38,15.46,1.16],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",88.11,15.89,0.17,0.09],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",88.39,15.4,4.54,1.13],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",92.99,15.89,0.17,0.09],[13,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",72.55,17.14,5.97,1.13],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",79.81,11.31,0.74,1.07],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",80.92,11.18,0.71,1.42],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",82.05,11.18,4.05,1.42],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",86.57,11.18,4.03,1.42],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",91.01,11.18,3.2,1.42],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",84.32,13.49,1.54,1.42],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",86.22,13.49,4.04,1.42],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",90.72,13.47,1.54,1.44],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",92.66,13.49,1.6,1.4],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",78.0,15.8,16.26,1.16],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",77.91,17.58,16.38,0.96],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",80.65,19.31,7.91,1.11],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",88.62,19.78,0.19,0.09],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",88.89,19.29,2.86,0.87],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",91.81,19.78,0.19,0.09],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",92.07,19.29,1.95,0.87],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",94.09,19.78,0.19,0.09],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",89.67,21.03,4.31,1.11],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",94.09,21.51,0.19,0.09],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",82.17,22.76,11.85,1.13],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",94.09,23.25,0.19,0.09],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",81.55,24.49,4.54,1.13],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",86.15,24.98,0.19,0.09],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",86.4,24.49,4.15,1.13],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",90.64,24.98,0.19,0.09],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",90.9,24.49,1.43,1.11],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",92.37,24.98,0.19,0.09],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",92.64,24.49,1.39,0.87],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",94.09,24.98,0.19,0.09],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",83.45,26.23,5.91,0.87],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",89.41,26.71,0.19,0.09],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",89.67,26.31,1.5,1.02],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",91.24,26.71,0.19,0.09],[15,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",91.49,26.23,2.7,0.87]]},
    'ikea-report': {"n":81,"wide":1,"links":[[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",72.59,8.51,0.13,1.0],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",72.75,8.36,1.76,1.07],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",74.85,8.36,3.0,1.07],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",78.24,8.36,1.15,1.07],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",79.42,8.51,0.12,1.0],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",72.57,10.18,21.49,1.16],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",72.55,11.96,19.13,1.11],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",91.74,12.43,0.17,0.09],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",72.57,13.67,8.91,1.13],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",81.55,14.16,0.17,0.09],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",81.81,13.67,1.14,0.89],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",83.12,14.16,0.17,0.09],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",72.56,15.38,15.46,1.16],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",88.11,15.89,0.17,0.09],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",88.39,15.4,4.54,1.13],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",92.99,15.89,0.17,0.09],[37,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=0%3A1&type=design&node-id=1-22&viewport=37%2C135%2C0.32&t=9xjuczINuf4PC6Cl-1&scaling=scale-down&mode=design",72.55,17.14,5.97,1.13],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",79.81,11.31,0.74,1.07],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",80.92,11.18,0.71,1.42],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",82.05,11.18,4.05,1.42],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",86.57,11.18,4.03,1.42],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",91.01,11.18,3.2,1.42],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",84.32,13.49,1.54,1.42],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",86.22,13.49,4.04,1.42],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",90.72,13.47,1.54,1.44],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",92.66,13.49,1.6,1.4],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",78.0,15.8,16.26,1.16],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",77.91,17.58,16.38,0.96],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",80.65,19.31,7.91,1.11],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",88.62,19.78,0.19,0.09],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",88.89,19.29,2.86,0.87],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",91.81,19.78,0.19,0.09],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",92.07,19.29,1.95,0.87],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",94.09,19.78,0.19,0.09],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",89.67,21.03,4.31,1.11],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",94.09,21.51,0.19,0.09],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",82.17,22.76,11.85,1.13],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",94.09,23.25,0.19,0.09],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",81.55,24.49,4.54,1.13],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",86.15,24.98,0.19,0.09],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",86.4,24.49,4.15,1.13],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",90.64,24.98,0.19,0.09],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",90.9,24.49,1.43,1.11],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",92.37,24.98,0.19,0.09],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",92.64,24.49,1.39,0.87],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",94.09,24.98,0.19,0.09],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",83.45,26.23,5.91,0.87],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",89.41,26.71,0.19,0.09],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",89.67,26.31,1.5,1.02],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",91.24,26.71,0.19,0.09],[39,"https://www.figma.com/proto/V8TNrUlgrZ6mycUqxukULu/%ED%94%84%EB%A1%9C%ED%86%A0%ED%83%80%EC%9D%B4%ED%95%91?page-id=&node-id=116-103&viewport=-37%2C382%2C0.05&t=ykPrAzFcHv9oDrn7-1&scaling=scale-down&starting-point-node-id=111%3A35&show-proto-sidebar=1",91.49,26.23,2.7,0.87]]},
    'ikea-screen': {"n":22,"wide":1},
    'itda-plan': {"n":21,"wide":1},
    'kyobo-bo': {"n":42,"wide":1},
    'kyobo-fo': {"n":28,"wide":1},
    'kyobo-meeting': {"n":3},
    'kyobo-report': {"n":43,"wide":1,"links":[[2,"https://www.segye.com/newsView/20240421508292",38.5,64.94,22.95,1.33]]},
    'portfolio-summary': {"n":19,"wide":1,"links":[[19,"https://kimye2121.github.io/portfolio-kimyeeun/projects/itda.html",6.67,26.67,26.32,26.3],[19,"https://kimye2121.github.io/portfolio-kimyeeun/projects/ezl.html",50.62,26.67,26.32,26.3],[19,"https://kimye2121.github.io/portfolio-kimyeeun/projects/banksalad.html",6.67,55.19,26.32,26.3],[19,"https://kimye2121.github.io/portfolio-kimyeeun/projects/ikea.html",50.62,55.19,26.32,26.3],[19,"https://kimye2121.github.io/portfolio-kimyeeun/",62.78,86.91,28.47,3.09]]},
    'resume': {"n":2,"links":[[1,"https://kimye2121.github.io/portfolio-kimyeeun/",21.1,25.53,30.13,2.12]]},
    'speechmate-plan': {"n":21,"wide":1},
    'teum-plan': {"n":23,"wide":1},
    'teum-storyboard': {"n":42,"wide":1}
  };
  let pv = null, key = '', doc = null, base = '', title = '', at = 1;
  const q = s => pv.querySelector(s);
  const url = i => base + key + '/' + i + '.webp?v=' + V;
  // pointing at (or touching) a PDF button fetches its first page, so the preview opens with it
  const early = new Set();
  const ahead = e => {
    const a = e.target.closest && e.target.closest('a[data-file]');
    const m = a && a.getAttribute('href').match(/^(.*?)docs\/([^/]+)\.pdf$/);
    if (!m || !DOCS[m[2]] || early.has(m[2]) || (navigator.connection && navigator.connection.saveData)) return;
    early.add(m[2]);
    new Image().src = m[1] + 'img/doc/' + m[2] + '/1.webp?v=' + V;
  };
  addEventListener('pointerover', ahead, { passive: true });
  addEventListener('focusin', ahead);
  const pageEl = i => {
    const el = document.createElement('div'); el.className = 'pv-page';
    const img = new Image(); img.src = url(i); img.alt = title + ' ' + i + '쪽'; img.decoding = 'async';
    img.width = doc.wide ? 1600 : 1588; img.height = doc.wide ? 900 : 2244;
    el.appendChild(img);
    img.addEventListener('error', () => {             // no picture here: say so instead of a broken image
      const p = document.createElement('p'); p.className = 'pv-missing'; p.textContent = '이 화면에서는 미리보기 그림을 불러올 수 없어요. 위의 다운로드로 확인해 주세요.';
      el.replaceChildren(p);
    });
    (doc.links || []).filter(l => l[0] === i).forEach(l => {
      const a = document.createElement('a'); a.href = l[1]; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', l[1]);
      [a.style.left, a.style.top, a.style.width, a.style.height] = l.slice(2).map(v => v + '%');
      el.appendChild(a);
    });
    return el;
  };
  const go = i => {
    at = Math.min(doc.n, Math.max(1, i));
    q('.pv-pages').replaceChildren(pageEl(at));
    q('.pv-scroll').scrollTo(0, 0);
    q('.pv-count').textContent = at + ' / ' + doc.n;
    q('.pv-range').value = at;
    pv.querySelectorAll('[data-go="-1"]').forEach(b => { b.disabled = at === 1; });
    pv.querySelectorAll('[data-go="1"]').forEach(b => { b.disabled = at === doc.n; });
    [at + 1, at + 2, at - 1].forEach(n => { if (n >= 1 && n <= doc.n) new Image().src = url(n); });   // the neighbours, ready
  };
  /* spreadsheets: the tables come in a small script file, loaded when first opened (works wherever the page is served) */
  const showSheet = i => {
    const list = window.SHEETS[key];
    q('.pv-pages').innerHTML = list[i].html;          // our own file, made from the workbook (text is escaped there)
    q('.pv-scroll').scrollTo(0, 0);
    [...q('.pv-tabs').children].forEach((b, n) => b.setAttribute('aria-selected', String(n === i)));
  };
  const openSheets = root => {
    const want = key, say = t => { const p = document.createElement('p'); p.className = 'pv-missing'; p.textContent = t; q('.pv-pages').replaceChildren(p); };
    const ready = () => {
      if (key !== want) return;                        // another file was opened meanwhile
      q('.pv-tabs').replaceChildren(...window.SHEETS[want].map((s, n) => {
        const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = s.name;
        b.addEventListener('click', () => showSheet(n));
        return b;
      }));
      showSheet(0);
    };
    q('.pv-tabs').replaceChildren();
    if (window.SHEETS && window.SHEETS[want]) return ready();
    say('표를 불러오는 중이에요.');
    const s = document.createElement('script'); s.src = root + 'sheets/' + want + '.js?v=' + SHEET_V;
    s.onload = ready;
    s.onerror = () => { if (key === want) say('이 화면에서는 표를 불러올 수 없어요. 위의 다운로드로 확인해 주세요.'); };
    document.head.appendChild(s);
  };
  /* zoom: 100% = the whole page fits the window */
  let zp = null;
  const setZoom = z => {
    const s = q('.pv-scroll'), cx = (s.scrollLeft + s.clientWidth / 2) / s.scrollWidth, cy = (s.scrollTop + s.clientHeight / 2) / s.scrollHeight;
    pv.style.setProperty('--z', z / 100);
    pv.classList.toggle('zoomed', z > 100);
    zp.show(z);
    if (pv.classList.contains('sheet')) return;   // a table is read from its top left, which stays put
    s.scrollLeft = cx * s.scrollWidth - s.clientWidth / 2; s.scrollTop = cy * s.scrollHeight - s.clientHeight / 2;   // stay on the same spot
  };
  /* whole screen: the popup covers the window, and the browser goes full screen where it can (iPhones cannot) */
  let idle = null;
  const wake = () => {
    if (!pv.classList.contains('full')) return;
    pv.classList.remove('idle'); clearTimeout(idle);
    idle = setTimeout(() => { if (q('.pv-levels').hidden && !pv.querySelector('.pv-bar:hover, .pv-nav:hover')) pv.classList.add('idle'); }, 2500);
  };
  const setFull = on => {
    if (on === pv.classList.contains('full')) return;
    pv.classList.toggle('full', on); pv.classList.remove('idle'); clearTimeout(idle);
    const b = q('.pv-full'); b.dataset.tip = on ? '화면 축소' : '전체화면'; b.setAttribute('aria-label', b.dataset.tip); b.setAttribute('aria-pressed', String(on));
    const win = q('.pv-win');
    if (on) { if (win.requestFullscreen) win.requestFullscreen().catch(() => {}); wake(); }
    else if (document.fullscreenElement === win) document.exitFullscreen().catch(() => {});
    setZoom(100); q('.pv-scroll').focus({ preventScroll: true });
  };
  /* the popup's own download button: say that it is coming and when it has arrived */
  let saving = false;
  const savePopupFile = async e => {
    if (!window.fetch || !window.ReadableStream || e.metaKey || e.ctrlKey || e.shiftKey) return;   // the plain link does it
    e.preventDefault();
    if (saving) return;
    saving = true;
    const href = e.currentTarget.href, name = e.currentTarget.download;
    toast('다운로드 중이에요', true);
    try {
      const r = await fetch(href);
      if (!r.ok || !r.body) throw new Error(r.status);
      const total = +r.headers.get('content-length') || 0, reader = r.body.getReader(), parts = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value); got += value.length;
        if (total) toast(`다운로드 중이에요 ${Math.min(100, Math.round(got / total * 100))}%`, true);
      }
      const url = URL.createObjectURL(new Blob(parts, { type: r.headers.get('content-type') || 'application/octet-stream' }));
      const t = document.createElement('a'); t.href = url; t.download = name;
      document.body.appendChild(t); t.click(); t.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      toast('다운로드를 완료했어요');
    } catch (err) {                        // network trouble: leave it to the browser
      toast('다운로드를 다시 시도하고 있어요'); location.href = href;
    }
    saving = false;
  };
  const make = () => {
    pv = document.createElement('dialog'); pv.className = 'pv';
    pv.innerHTML = '<div class="pv-win"><div class="pv-bar"><h2 id="pv-title"></h2>'
+ '<button type="button" class="pv-full" aria-pressed="false" aria-label="전체화면" data-tip="전체화면"><svg class="on" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5M15 4h5v5M20 15v5h-5M4 15v5h5"/></svg><svg class="off" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h5V4M20 9h-5V4M15 20v-5h5M9 20v-5H4"/></svg></button>'
      + '<a class="pv-tab" target="_blank" rel="noopener" aria-label="새 탭에서 보기" data-tip="새 탭에서 보기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg></a><a class="btn primary pv-down" aria-label="다운로드" data-tip="다운로드" data-tip-end><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg></a><button type="button" class="pv-x" aria-label="닫기" data-tip="닫기" data-tip-end>×</button></div>'
      + '<div class="pv-body"><div class="pv-scroll" tabindex="0"><div class="pv-pages"></div></div></div>'
      + '<div class="pv-tabs" role="tablist" aria-label="시트"></div>'
      + '<div class="pv-nav"><input type="range" class="pv-range" min="1" step="1" aria-label="장 이동">'
      + '<button type="button" data-go="-1" aria-label="이전 장" data-tip="이전 장" data-tip-up><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><output class="pv-count" aria-live="polite"></output><button type="button" data-go="1" aria-label="다음 장" data-tip="다음 장" data-tip-up><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div></div>';
    pv.setAttribute('aria-labelledby', 'pv-title');
    zp = zoomPicker(z => { setZoom(z); q('.pv-scroll').focus({ preventScroll: true }); });
    q('.pv-full').before(zp.el);
    pv.addEventListener('pointerdown', e => { if (!e.target.closest('.pv-zoom')) zp.open(false); });   // a press anywhere else closes the list
    pv.addEventListener('close', () => zp.open(false));
    q('.pv-full').addEventListener('click', () => setFull(!pv.classList.contains('full')));
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) setFull(false); });   // left with Esc or the browser's own way
    pv.addEventListener('cancel', e => { if (!q('.pv-levels').hidden) { e.preventDefault(); zp.open(false); } else if (pv.classList.contains('full')) { e.preventDefault(); setFull(false); } });   // Esc shrinks first, closes next time
    pv.addEventListener('close', () => setFull(false));
    let seen = '';                                    // whole screen: only the mouse (or a finger) brings the controls back, never the keys
    pv.addEventListener('pointermove', e => { const at = e.screenX + ',' + e.screenY; if (at !== seen) { seen = at; wake(); } }, { passive: true });
    pv.addEventListener('pointerdown', wake, { passive: true });
    let grab = null;                                  // enlarged: drag the page around with the mouse
    const stage = q('.pv-scroll');
    stage.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !pv.classList.contains('zoomed')) return;
      grab = [e.clientX + stage.scrollLeft, e.clientY + stage.scrollTop]; stage.setPointerCapture(e.pointerId); stage.classList.add('dragging');
    });
    stage.addEventListener('pointermove', e => { if (grab) { stage.scrollLeft = grab[0] - e.clientX; stage.scrollTop = grab[1] - e.clientY; } });
    ['pointerup', 'pointercancel'].forEach(t => stage.addEventListener(t, () => { grab = null; stage.classList.remove('dragging'); }));
    q('.pv-x').addEventListener('click', () => pv.close());
    q('.pv-down').addEventListener('click', savePopupFile);
    pv.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(at + +b.dataset.go)));
    q('.pv-range').addEventListener('input', e => go(+e.target.value));
    pv.addEventListener('click', e => { if (e.target === pv) pv.close(); });     // the dimmed screen around the window
    pv.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === ' ' && e.target.matches('button,a')) return;                 // space presses the focused button
      if (zp.key(e)) return;
      if (e.key === 'Escape' && pv.classList.contains('full')) { e.preventDefault(); setFull(false); return; }
      if (pv.classList.contains('sheet')) return;              // a table scrolls with the keys as usual
      const to = { ArrowLeft: at - 1, PageUp: at - 1, ArrowRight: at + 1, PageDown: at + 1, ' ': at + 1, Home: 1, End: doc.n }[e.key];
      if (to !== undefined) { e.preventDefault(); q('.pv-scroll').focus({ preventScroll: true }); go(to); }   // focus rests on the slide, which shows no ring
    });
    let from = null;                                  // swipe on a phone (not while enlarged: there the finger moves around the slide)
    q('.pv-scroll').addEventListener('touchstart', e => { from = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    q('.pv-scroll').addEventListener('touchend', e => {
      if (!from || pv.classList.contains('zoomed') || pv.classList.contains('sheet')) return;
      const dx = e.changedTouches[0].clientX - from[0], dy = e.changedTouches[0].clientY - from[1];
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(at - Math.sign(dx));
      from = null;
    }, { passive: true });
    document.body.appendChild(pv);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[data-file]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;     // "open in a new tab" still opens the PDF
    const m = a.getAttribute('href').match(/^(.*?)docs\/([^/]+)\.(pdf|xlsx)$/);
    if (!m || (m[3] === 'pdf' && !DOCS[m[2]])) return;          // unknown file: the link works as it is
    e.preventDefault();
    const menu = a.closest('details.doc-menu'); if (menu) menu.open = false;
    if (!pv) make();
    base = m[1] + 'img/doc/'; key = m[2];
    title = a.dataset.file.replace(/\.(pdf|xlsx)$/, '').replace(/^김예은_/, '').replace(/_/g, ' ');
    const down = q('.pv-down'); down.href = a.getAttribute('href'); down.download = a.dataset.file;
    const tab = q('.pv-tab'); tab.href = a.getAttribute('href') + ((DOCS[key] || {}).wide ? '#view=FitH' : '#zoom=100'); tab.hidden = m[3] !== 'pdf' || navigator.pdfViewerEnabled === false;   // a phone without its own PDF viewer would only download
    if (m[3] === 'xlsx') {
      pv.classList.remove('slide', 'paper', 'zoomed'); pv.classList.add('sheet');
      q('h2').textContent = title; q('.pv-pages').replaceChildren();
      pv.showModal(); openSheets(m[1]); setZoom(100); q('.pv-scroll').focus();
      return;
    }
    doc = DOCS[key];
    q('h2').textContent = title;
    pv.classList.remove('sheet');
    pv.classList.add('slide');
    pv.classList.toggle('paper', !doc.wide);
    q('.pv-range').max = doc.n; pv.showModal(); go(1); setZoom(100); q('.pv-scroll').focus();
  });
})();

/* ---------- pictures: fetched ahead of the scroll ---------- */
(function () {
  const net = navigator.connection || {};
  if (net.saveData) return;
  const slow = /2g|3g/.test(net.effectiveType || '') || net.downlink < 2;   // one at a time there, so the screen being read comes first
  // once the first pictures are in, fetch the ones further down in page order (three at a time).
  // Not on 'load': that also waits for every font file, several seconds on a first visit
  const warm = () => {
    const q = [...document.querySelectorAll('img[loading="lazy"]')];
    const next = () => { const im = q.shift(); if (!im) return; im.fetchPriority = 'low'; im.loading = 'eager'; im.decode().then(next, next); };
    next(); if (!slow) { next(); next(); }
  };
  const first = [...document.querySelectorAll('img:not([loading="lazy"])')].map(im => im.decode().catch(() => {}));
  Promise.race([Promise.all(first), new Promise(r => setTimeout(r, 8000))]).then(warm);
  // pointing at a case study fetches its page and cover, so it opens at once
  const seen = new Set();
  addEventListener('pointerover', e => {
    const a = e.target.closest && e.target.closest('a[href$=".html"]');
    const m = a && a.getAttribute('href').match(/^(?:projects\/)?(banksalad|ezl|ikea|itda|kyobo|speechmate|teum)\.html$/);
    if (!m || seen.has(m[1])) return;
    seen.add(m[1]);
    const l = document.createElement('link'); l.rel = 'prefetch'; l.href = a.href; document.head.appendChild(l);
    const cover = [...document.images].find(i => (i.getAttribute('src') || '').split('?')[0].endsWith('img/' + m[1] + '.webp'));
    if (cover) new Image().src = cover.currentSrc || cover.src;   // a phone shows the small copy
  }, { passive: true });
})();

/* Projects: tell the CSS how much height is left under the circles, so a shorter window (browser not full screen) trims the pictures instead of cutting the cards */
(function () {
  const sec = document.getElementById('projects'), pin = sec && sec.querySelector('.proj-pin'), cards = sec && sec.querySelector('.cards');
  if (!pin || !cards) return;
  const mq = matchMedia('(min-width:900px) and (min-height:560px)');
  const fit = () => {
    if (!mq.matches) { sec.style.removeProperty('--avail'); cards.style.removeProperty('--ov-th'); return; }
    const avail = Math.max(0, pin.clientHeight - cards.offsetTop - 24);
    sec.style.setProperty('--avail', avail + 'px');
    // overview: the three pictures get one shared height (the tallest text block decides how much is left for them)
    if (cards.classList.contains('overview')) {
      const th = cards.querySelector('.thumb'), bodies = [...cards.querySelectorAll('.body')];
      const body = Math.max(...bodies.map(b => b.offsetHeight)), natural = th.offsetWidth * 602 / 1077;
      cards.style.setProperty('--ov-th', Math.max(96, Math.min(natural, avail - body)) + 'px');
    } else cards.style.removeProperty('--ov-th');
  };
  fit(); addEventListener('resize', fit, { passive: true });
  new MutationObserver(fit).observe(cards, { attributes: true, attributeFilter: ['class'] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();
