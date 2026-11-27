/*
 * The Build & publish page. pv.js runs the tabs; this adds, on top of them:
 *   - the spotlight on the figure of a tool's parts, which follows the chosen
 *     part and walks through the parts by itself until the reader picks one;
 *   - the request to the assistant, typed out the first time it comes into view;
 *   - the nine gates, lit in turn the first time they come into view.
 * With reduced motion the spotlight still follows the chosen part, the request
 * is shown whole and the gates are lit at once. Without scripts every panel and
 * the whole figure show.
 */
(function () {
  'use strict';
  const doc = document;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seen = (el, fn, threshold) => {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); fn(); }
    }, { threshold });
    io.observe(el);
  };

  /* ------------------------------------------------- the spotlight -- */
  doc.querySelectorAll('[data-pb-spot]').forEach((box) => {
    const stage = box.querySelector('.pb-stage');
    const spot = box.querySelector('.pb-spot');
    const tabs = Array.from(box.querySelectorAll('[role="tab"]'));
    if (!stage || !spot || !tabs.length) return;
    const place = (tab) => {
      const [l, t, w, h] = (tab.dataset.spot || '0 0 100 100').split(/\s+/).map(Number);
      spot.style.setProperty('--l', `${l}%`);
      spot.style.setProperty('--t', `${t}%`);
      spot.style.setProperty('--w', `${w}%`);
      spot.style.setProperty('--h', `${h}%`);
      stage.style.setProperty('--pb-hue', getComputedStyle(tab).getPropertyValue('--h').trim() || 'var(--pv-accent)');
    };
    const chosen = () => tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];
    place(chosen());
    stage.classList.add('is-spot');
    box.addEventListener('pv:tabchange', (e) => place(e.detail.tab));

    // The tour: one part after another while the figure is on screen, until
    // the reader chooses a part themselves.
    if (reduce) return;
    let picked = false;
    let timer = null;
    const stop = () => { picked = true; clearInterval(timer); timer = null; };
    tabs.forEach((tab) => {
      tab.addEventListener('pointerdown', stop);
      tab.addEventListener('keydown', stop);
    });
    const next = () => {
      if (picked || doc.hidden) return;
      const i = tabs.indexOf(chosen());
      tabs[(i + 1) % tabs.length].click();
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        const on = entries.some((e) => e.isIntersecting);
        if (on && !picked && !timer) timer = setInterval(next, 3400);
        if (!on && timer) { clearInterval(timer); timer = null; }
      }, { threshold: 0.55 }).observe(stage);
    }
  });

  /* ------------------------------------------- the typed request -- */
  doc.querySelectorAll('[data-pb-type]').forEach((el) => {
    if (reduce) return;
    const text = el.textContent;
    const box = el.closest('.pb-prompt');
    if (box) box.style.minHeight = `${box.offsetHeight}px`;
    el.textContent = '';
    el.classList.add('is-typing');
    seen(el, () => {
      let n = 0;
      const step = () => {
        n = Math.min(text.length, n + 3);
        el.textContent = text.slice(0, n);
        if (n < text.length) setTimeout(step, 16);
        else setTimeout(() => {
          el.classList.remove('is-typing');
          if (box) box.style.minHeight = '';
        }, 1400);
      };
      step();
    }, 0.6);
  });

  /* ------------------------------------------------- the gates run -- */
  doc.querySelectorAll('.pb-gates').forEach((gates) => {
    if (reduce) { gates.classList.add('is-run'); return; }
    seen(gates, () => gates.classList.add('is-run'), 0.5);
  });
})();
