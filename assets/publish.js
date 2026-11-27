/*
 * The Build & publish page. pv.js runs the tabs; this adds, on top of them:
 *   - the spotlight on the figure of a tool's parts, which follows the chosen
 *     part and walks through the parts by itself until the reader picks one;
 *   - the request to the assistant, typed out the first time it comes into view;
 *   - the assistant's orb, the animated one PointillViz draws while an agent
 *     works (thinking-orbs-universal, vendored in assets/vendor/);
 *   - the form it generates, built row by row the first time it comes into view;
 *   - the nine gates, lit in turn the first time they come into view;
 *   - "On this page", its point on the section in view; on narrow screens a bar
 *     that names that section and opens the list.
 * With reduced motion the spotlight still follows the chosen part, the request
 * and the form are shown whole, the orb holds still and the gates are lit at
 * once. Without scripts every panel, the whole figure and the still orb show.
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

  /* ---------------------------------------------- the assistant's orb -- */
  const orbs = doc.querySelectorAll('[data-orb]');
  if (orbs.length) {
    const mount = () => import('./vendor/thinking-orbs-1.1.0/index.js').then((lib) => {
      orbs.forEach((host) => {
        try {
          lib.mountOrb(host, { state: 'working', size: +host.dataset.orb || 96, theme: 'dark' });
          host.classList.add('is-live');
        } catch (_) { /* the still dots stay */ }
      });
    }).catch(() => { /* the still dots stay */ });
    if ('requestIdleCallback' in window) requestIdleCallback(mount, { timeout: 2500 });
    else setTimeout(mount, 800);
  }

  /* ------------------------------------------ the generated form -- */
  doc.querySelectorAll('.pb-form').forEach((form) => {
    if (reduce) return;
    form.classList.add('is-wait');
    seen(form, () => requestAnimationFrame(() => form.classList.remove('is-wait')), 0.5);
  });

  /* ------------------------------------------ on this page (spy) -- */
  const toc = doc.querySelector('.pb-toc');
  const now = doc.querySelector('[data-pb-now]');
  const links = Array.from(doc.querySelectorAll('.pb-toc a[href^="#"]'));
  // On narrow screens the bar opens the list; a choice, Escape or a click elsewhere closes it.
  const barBtn = toc && toc.querySelector('.pb-toc__bar');
  if (barBtn) {
    const open = (on) => { toc.classList.toggle('is-open', on); barBtn.setAttribute('aria-expanded', String(on)); };
    barBtn.addEventListener('click', () => open(!toc.classList.contains('is-open')));
    links.forEach((a) => a.addEventListener('click', () => open(false)));
    doc.addEventListener('keydown', (e) => { if (e.key === 'Escape' && toc.classList.contains('is-open')) { open(false); barBtn.focus(); } });
    doc.addEventListener('click', (e) => { if (!toc.contains(e.target)) open(false); });
  }
  const heads = links.map((a) => doc.querySelector(a.getAttribute('href') + ' h2')).filter(Boolean);
  if (links.length && heads.length === links.length) {
    let current;
    let ticking = false;
    const update = () => {
      ticking = false;
      const css = getComputedStyle(doc.documentElement);
      const bar = (parseFloat(css.getPropertyValue('--pv-topbar-h')) || 64) * (parseFloat(css.getPropertyValue('--k')) || 1);
      const sub = toc && getComputedStyle(toc.querySelector('.pb-toc__bar')).display !== 'none' ? toc.offsetHeight : 0;
      const line = bar + sub + Math.min(window.innerHeight * 0.3, 220);
      let i = -1;
      heads.forEach((h, k) => { if (h.getBoundingClientRect().top <= line) i = k; });
      if (window.innerHeight + window.scrollY >= doc.documentElement.scrollHeight - 4) i = heads.length - 1;
      if (i === current) return;
      current = i;
      links.forEach((a, k) => (k === i ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')));
      if (now) now.textContent = i >= 0 ? links[i].textContent : '';
    };
    const ask = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    update();
  }

  /* ------------------------------------------------- the gates run -- */
  doc.querySelectorAll('.pb-gates').forEach((gates) => {
    if (reduce) { gates.classList.add('is-run'); return; }
    seen(gates, () => gates.classList.add('is-run'), 0.5);
  });
})();
