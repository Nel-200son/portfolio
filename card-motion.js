/* ==========================================================================
   NELSON KUADJO PORTFOLIO : SIMPLE SLIDE-IN CARD MOTION ENGINE (v2.1)
   Clean, reliable one-shot slide-up + fade entrance (IntersectionObserver +
   scroll check) with subtle desktop hover tilt. Zero scrub, zero freeze.
   ========================================================================== */
(function () {
  'use strict';

  const REDUCED_MOTION = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CAN_HOVER = () =>
    window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const state = {
    initialized: false,
    observer: null,
    statsCounted: false,
    activeTilts: new Map(),
    rafId: null,
  };

  // Inject one tiny stylesheet for crisp GPU slide-in without interfering with hover tilt
  function injectSlideStyle() {
    if (document.getElementById('cm-slide-style')) return;
    const style = document.createElement('style');
    style.id = 'cm-slide-style';
    style.textContent = `
      .cm-card.cm-slide-transition {
        transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1),
                    opacity 0.45s ease-out,
                    border-color 0.25s,
                    box-shadow 0.25s !important;
      }
    `;
    document.head.appendChild(style);
  }

  function ensureGlareLayer(card) {
    if (card.querySelector('.cm-glare')) return;
    const glare = document.createElement('div');
    glare.className = 'cm-glare';
    glare.setAttribute('aria-hidden', 'true');
    card.appendChild(glare);
  }

  function resetRestVars(el) {
    el.style.setProperty('--cm-x', '0px');
    el.style.setProperty('--cm-z', '0.01px');
    el.style.setProperty('--cm-rx', '0deg');
    el.style.setProperty('--cm-ry', '0deg');
    el.style.setProperty('--cm-rz', '0deg');
    el.style.setProperty('--cm-scale', '1');
    el.style.setProperty('--cm-reveal', '1');
    el.style.setProperty('--cm-bar', '1');
    el.style.setProperty('--cm-sheen', '165%');
  }

  function setCardVisibleInstant(el) {
    resetRestVars(el);
    delete el.dataset.cmPending;
    el.dataset.cmRevealed = 'true';
    el.classList.remove('cm-slide-transition');
    el.style.transitionDelay = '';
    el.style.setProperty('--cm-y', '0px');
    el.style.setProperty('--cm-o', '1');
  }

  function animateCardSlideIn(el, delayMs = 0) {
    if (el.dataset.cmRevealed === 'true') return;
    delete el.dataset.cmPending;
    el.dataset.cmRevealed = 'true';
    resetRestVars(el);

    if (REDUCED_MOTION()) {
      setCardVisibleInstant(el);
      return;
    }

    el.classList.add('cm-slide-transition');
    el.style.transitionDelay = `${delayMs}ms`;
    // Force initial offset frame, then glide smoothly to final position
    void el.offsetHeight;
    el.style.setProperty('--cm-y', '0px');
    el.style.setProperty('--cm-o', '1');

    // Clean up transition class once settled so hover 3D tilt stays instant 60fps
    setTimeout(() => {
      el.classList.remove('cm-slide-transition');
      el.style.transitionDelay = '';
    }, 620 + delayMs);
  }

  // --------------------------------------------------------------------------
  // SUBTLE INTERACTIVE HOVER TILT + GLARE (Desktop fine pointer only)
  // --------------------------------------------------------------------------
  function tickTilts() {
    let keepRunning = false;
    state.activeTilts.forEach((t, el) => {
      const k = 0.16;
      t.rx += (t.trx - t.rx) * k;
      t.ry += (t.try - t.ry) * k;
      t.lift += (t.tlift - t.lift) * k;
      t.gx += (t.tgx - t.gx) * 0.22;
      t.gy += (t.tgy - t.gy) * 0.22;
      t.go += (t.tgo - t.go) * 0.16;

      el.style.setProperty('--tilt-rx', `${t.rx.toFixed(3)}deg`);
      el.style.setProperty('--tilt-ry', `${t.ry.toFixed(3)}deg`);
      el.style.setProperty('--tilt-lift', `${t.lift.toFixed(2)}px`);
      el.style.setProperty('--glare-x', `${t.gx.toFixed(1)}%`);
      el.style.setProperty('--glare-y', `${t.gy.toFixed(1)}%`);
      el.style.setProperty('--glare-o', `${t.go.toFixed(3)}`);

      const settled =
        Math.abs(t.rx - t.trx) < 0.02 &&
        Math.abs(t.ry - t.try) < 0.02 &&
        Math.abs(t.lift - t.tlift) < 0.05 &&
        Math.abs(t.go - t.tgo) < 0.01;

      if (settled && !t.hovered) {
        el.style.setProperty('--tilt-rx', '0deg');
        el.style.setProperty('--tilt-ry', '0deg');
        el.style.setProperty('--tilt-lift', '0px');
        el.style.setProperty('--glare-o', '0');
        state.activeTilts.delete(el);
      } else {
        keepRunning = true;
      }
    });

    if (keepRunning) {
      state.rafId = requestAnimationFrame(tickTilts);
    } else {
      state.rafId = null;
    }
  }

  function ensureTiltLoop() {
    if (!state.rafId) state.rafId = requestAnimationFrame(tickTilts);
  }

  function bindInteractiveTilt(card, maxAngle = 4, liftPx = -4) {
    card.classList.add('cm-card');
    ensureGlareLayer(card);
    if (!CAN_HOVER() || REDUCED_MOTION() || card.dataset.cmTiltReady) return;
    card.dataset.cmTiltReady = 'true';

    const getRecord = () => {
      let rec = state.activeTilts.get(card);
      if (!rec) {
        rec = {
          rx: 0, ry: 0, trx: 0, try: 0,
          lift: 0, tlift: 0,
          gx: 50, gy: 50, tgx: 50, tgy: 50,
          go: 0, tgo: 0,
          hovered: false,
        };
        state.activeTilts.set(card, rec);
      }
      return rec;
    };

    card.addEventListener('pointerenter', () => {
      const rec = getRecord();
      rec.hovered = true;
      rec.tlift = liftPx;
      rec.tgo = 1;
      ensureTiltLoop();
    });

    card.addEventListener('pointermove', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      const rect = card.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
      const rec = getRecord();
      rec.hovered = true;
      rec.trx = -ny * maxAngle;
      rec.try = nx * maxAngle;
      rec.tlift = liftPx;
      rec.tgx = (nx + 1) * 50;
      rec.tgy = (ny + 1) * 50;
      rec.tgo = 1;
      ensureTiltLoop();
    });

    card.addEventListener('pointerleave', () => {
      const rec = getRecord();
      rec.hovered = false;
      rec.trx = 0;
      rec.try = 0;
      rec.tlift = 0;
      rec.tgo = 0;
      ensureTiltLoop();
    });
  }

  // --------------------------------------------------------------------------
  // ONE-SHOT REVEAL (INTERSECTION OBSERVER + DIRECT SCROLL SAFETY NET)
  // --------------------------------------------------------------------------
  function ensureObserver() {
    if (state.observer || !('IntersectionObserver' in window)) return state.observer;
    state.observer = new IntersectionObserver(
      (entries) => {
        let batchIdx = 0;
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          state.observer.unobserve(el);
          animateCardSlideIn(el, Math.min(batchIdx * 55, 220));
          batchIdx += 1;
        });
      },
      { rootMargin: '60px 0px 60px 0px', threshold: 0.01 }
    );
    return state.observer;
  }

  function revealVisibleNow() {
    const pending = document.querySelectorAll('.cm-card[data-cm-pending="true"]');
    if (!pending.length) return;
    const vh = window.innerHeight || 800;
    let batchIdx = 0;
    pending.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.height === 0 && rect.width === 0) return;
      if (rect.top < vh + 60 && rect.bottom > -60) {
        if (state.observer) state.observer.unobserve(el);
        animateCardSlideIn(el, Math.min(batchIdx * 55, 220));
        batchIdx += 1;
      }
    });
  }

  function setupStatsCounter(container) {
    if (state.statsCounted || REDUCED_MOTION()) return;
    const nums = Array.from(container.querySelectorAll('.experience-stat-top strong'))
      .map((el) => {
        const match = el.textContent.trim().match(/^(\d+)(.*)$/);
        return match ? { el, target: parseInt(match[1], 10), suffix: match[2] } : null;
      })
      .filter(Boolean);

    if (!nums.length || !('IntersectionObserver' in window)) return;

    const statObs = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting || state.statsCounted) return;
        state.statsCounted = true;
        statObs.disconnect();
        if (!window.gsap) return;
        nums.forEach(({ el, target, suffix }) => {
          const obj = { val: 0 };
          window.gsap.to(obj, {
            val: target,
            duration: 1.0,
            ease: 'power2.out',
            onUpdate: () => {
              el.textContent = `${Math.round(obj.val)}${suffix}`;
            },
          });
        });
      },
      { threshold: 0.2 }
    );
    statObs.observe(container);
  }

  const BLOCKS = [
    { id: 'experience-col-education', selector: '.experience-card', tab: null, maxTilt: 3.5, lift: -3 },
    { id: 'experience-col-work', selector: '.experience-card', tab: null, maxTilt: 3.5, lift: -3 },
    { query: '.experience-stats', selector: '.experience-stat-card', tab: null, maxTilt: 4.5, lift: -4 },
    { id: 'projects-grid-container', selector: '.portfolio-project-card', tab: 'projects', maxTilt: 4, lift: -5 },
    { id: 'certificates-grid-container', selector: '.cert-glow-card', tab: 'certificates', maxTilt: 4.5, lift: -4 },
    { id: 'achievements-grid-container', selector: '.cert-glow-card', tab: 'achievements', maxTilt: 4.5, lift: -4 },
    { id: 'techstack-grid-container', selector: '.portfolio-skill-card', tab: 'techstack', maxTilt: 5.5, lift: -4 },
  ];

  function prepareBlock(cfg, forcePlayNow = false) {
    const container = cfg.id ? document.getElementById(cfg.id) : document.querySelector(cfg.query);
    if (!container) return;

    const cards = Array.from(container.querySelectorAll(cfg.selector));
    if (!cards.length) return;

    const obs = ensureObserver();
    const vh = window.innerHeight || 800;

    cards.forEach((card, idx) => {
      bindInteractiveTilt(card, cfg.maxTilt, cfg.lift);
      resetRestVars(card);

      if (REDUCED_MOTION() || !obs) {
        setCardVisibleInstant(card);
        return;
      }

      if (forcePlayNow) {
        delete card.dataset.cmRevealed;
        delete card.dataset.cmPending;
        card.style.setProperty('--cm-y', '22px');
        card.style.setProperty('--cm-o', '0');
        const rect = card.getBoundingClientRect();
        if (rect.top < vh + 80 && rect.bottom > -80) {
          animateCardSlideIn(card, Math.min(idx * 50, 200));
        } else {
          card.dataset.cmPending = 'true';
          obs.observe(card);
        }
        return;
      }

      if (card.dataset.cmRevealed === 'true') return;

      const rect = card.getBoundingClientRect();
      if (rect.top < vh + 60 && rect.bottom > -60) {
        card.style.setProperty('--cm-y', '22px');
        card.style.setProperty('--cm-o', '0');
        animateCardSlideIn(card, Math.min(idx * 50, 200));
      } else {
        card.dataset.cmPending = 'true';
        card.style.setProperty('--cm-y', '24px');
        card.style.setProperty('--cm-o', '0');
        obs.observe(card);
      }
    });
  }

  function rebuildAllVisible() {
    BLOCKS.forEach((cfg) => {
      if (cfg.tab) {
        const pane = document.getElementById(`tab-${cfg.tab}`);
        if (!pane || !pane.classList.contains('is-active')) return;
      }
      prepareBlock(cfg, false);
    });
  }

  function activateTab(tabName) {
    const cfg = BLOCKS.find((b) => b.tab === tabName);
    if (!cfg) return;
    requestAnimationFrame(() => {
      prepareBlock(cfg, true);
    });
  }

  function init() {
    if (state.initialized) return;
    state.initialized = true;
    injectSlideStyle();

    const statsEl = document.querySelector('.experience-stats');
    if (statsEl) setupStatsCounter(statsEl);

    window.addEventListener('scroll', revealVisibleNow, { passive: true, capture: true });
    document.addEventListener('scroll', revealVisibleNow, { passive: true, capture: true });
    window.addEventListener('resize', revealVisibleNow, { passive: true });
    window.addEventListener('hashchange', () => setTimeout(revealVisibleNow, 60), { passive: true });

    rebuildAllVisible();
    revealVisibleNow();
  }

  window.CardMotion = { init, activateTab, refresh: rebuildAllVisible };
})();
