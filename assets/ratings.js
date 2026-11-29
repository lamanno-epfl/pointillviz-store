/*! store.pointillviz.com · ratings.js · no dependencies
 *
 * What the store reads from, and sends to, its service (API below): each tool's ratings
 * and downloads, and the ORCID record an author linked to a GitHub account.
 *
 *   The gallery        window.STRatings.stats(), for the orders Top rated, Most rated
 *                      and Most downloaded (store.js).
 *   A tool's page      the rating under the name, the rating box, the tool's downloads,
 *                      and the ORCID iD of the account that published it.
 *   Build & publish    the box that links an ORCID record to a GitHub account.
 *
 * Nobody has an account here. To rate, a person signs in with GitHub or ORCID: the
 * page makes a random verifier, keeps it for this tab and sends its SHA-256 along; the
 * service sends the browser back with #pv_code, and only the verifier turns that code
 * into a session. The session is kept in this browser (localStorage) until it expires
 * or the person signs out, and is sent to the service and nowhere else.
 *
 * Every string the service answers reaches the page through textContent.
 */
(() => {
  'use strict';

  const API = 'https://pointillviz-api.pointillviz.workers.dev';

  const doc = document;
  const $ = (sel, ctx = doc) => ctx.querySelector(sel);
  const $$ = (sel, ctx = doc) => Array.from(ctx.querySelectorAll(sel));
  const KEYS = { github: 'st.session.github', orcid: 'st.session.orcid', rater: 'st.rater', signin: 'st.signin' };
  const NAMES = { github: 'GitHub', orcid: 'ORCID' };
  const ORCID_ID = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/;
  // A sign-in that was started is waited for this long.
  const SIGNIN_MS = 15 * 60 * 1000;

  // Storage can be refused (a private window, blocked site data): nothing is kept then.
  const box = (area) => ({
    get(key) { try { return window[area].getItem(key); } catch (e) { return null; } },
    set(key, value) { try { window[area].setItem(key, value); return true; } catch (e) { return false; } },
    del(key) { try { window[area].removeItem(key); } catch (e) { /* nothing was kept */ } },
  });
  const kept = box('localStorage');
  const tab = box('sessionStorage');
  const parse = (text) => { try { return JSON.parse(text); } catch (e) { return null; } };

  /* ======================================================= the service */

  // One request. The answer always has {ok, status, code, body}: status 0 and the code
  // "network" when the service was not reached.
  async function call(method, path, { token, body } = {}) {
    const init = { method, headers: {}, cache: 'no-store' };
    if (token) init.headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    let answered;
    try {
      answered = await fetch(API + path, init);
    } catch (e) {
      return { ok: false, status: 0, code: 'network', body: null };
    }
    let data = null;
    try { data = await answered.json(); } catch (e) { /* not JSON */ }
    return { ok: answered.ok, status: answered.status, code: (data && data.error) || '', body: data };
  }

  // Every tool's votes, ranking score and downloads; null when the service does not answer.
  let statsOnce = null;
  function stats() {
    if (!statsOnce) {
      statsOnce = call('GET', '/stats').then((r) => (r.ok && r.body && r.body.tools && typeof r.body.tools === 'object' ? r.body : null));
    }
    return statsOnce;
  }

  /* ======================================================= sessions */

  function session(provider) {
    const s = parse(kept.get(KEYS[provider]) || 'null');
    if (!s || typeof s.token !== 'string' || !s.who || s.who.provider !== provider) return null;
    if (!(Date.parse(s.expires) > Date.now())) {
      kept.del(KEYS[provider]);
      return null;
    }
    return s;
  }
  const dropSession = (provider) => kept.del(KEYS[provider]);
  function signOut() {
    dropSession('github');
    dropSession('orcid');
    kept.del(KEYS.rater);
  }
  // The account that rates: the one last signed in with to rate, else GitHub, else ORCID.
  function rater() {
    const chosen = kept.get(KEYS.rater);
    return (NAMES[chosen] && session(chosen)) || session('github') || session('orcid');
  }

  const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  // Step 1: to the provider's own sign-in page, by way of the service. `intent` says what
  // the sign-in is for, and is read again when the browser comes back. False when this
  // browser cannot start one.
  async function signIn(provider, intent) {
    if (!NAMES[provider] || !window.crypto || !window.crypto.subtle) return false;
    const verifier = base64url(window.crypto.getRandomValues(new Uint8Array(32)));
    const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    if (!tab.set(KEYS.signin, JSON.stringify({ provider, verifier, intent, at: Date.now() }))) return false;
    const back = window.location.origin + window.location.pathname + window.location.search;
    window.location.assign(`${API}/auth/${provider}/start?return=${encodeURIComponent(back)}&challenge=${base64url(new Uint8Array(digest))}`);
    return true;
  }

  // Steps 2 and 3: the address the browser came back to. Null when this is no return
  // from a sign-in; else {provider, intent} with the session kept, or {error, intent}.
  async function finishSignIn() {
    const m = /^#pv_(code|error)=([A-Za-z0-9._-]+)$/.exec(window.location.hash);
    if (!m) return null;
    try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { /* sandboxed */ }
    const started = parse(tab.get(KEYS.signin) || 'null');
    tab.del(KEYS.signin);
    const mine = started && typeof started.verifier === 'string' && Date.now() - started.at < SIGNIN_MS ? started : null;
    const intent = (mine && mine.intent) || null;
    if (m[1] === 'error') return { error: m[2] === 'denied' ? 'denied' : 'failed', intent };
    // A code this tab did not ask for. Going back in the browser's history after a
    // sign-in replays the provider's answer: with a session already here, that is all
    // it is, and nothing needs saying.
    if (!mine) return session('github') || session('orcid') ? null : { error: 'elsewhere', intent };
    const r = await call('POST', '/auth/token', { body: { code: m[2], verifier: mine.verifier } });
    const who = r.ok && r.body && r.body.session;
    if (!who || !NAMES[who.provider] || typeof r.body.token !== 'string') return { error: r.status === 0 ? 'network' : 'failed', intent };
    if (!kept.set(KEYS[who.provider], JSON.stringify({ token: r.body.token, expires: r.body.expires, who }))) return { error: 'storage', intent };
    return { provider: who.provider, intent };
  }

  const SIGNIN_ERRORS = {
    denied: 'The sign-in was cancelled.',
    elsewhere: 'That sign-in was started in another tab or browser. Start it again here.',
    storage: 'This browser does not let the store keep a sign-in. Allow site data for this site, then try again.',
    network: 'The store’s service did not answer. Try again in a moment.',
    failed: 'The sign-in did not complete. Try again.',
  };

  /* ======================================================= small parts */

  const plural = (n, word) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;

  // How far a row of five stars is lit for a mean: each star takes a cell of 1.1 em and
  // is 1 em wide inside it (store.css, .st-stars).
  function lit(mean) {
    const whole = Math.floor(mean);
    const part = mean - whole;
    return `${(((whole * 1.1 + (part ? 0.05 + part : 0)) / 5.5) * 100).toFixed(2)}%`;
  }

  function paintStars(el, votes, mean) {
    el.style.setProperty('--on', votes ? lit(mean) : '0%');
    el.setAttribute('aria-label', votes ? `${mean.toFixed(1)} out of 5` : 'No ratings yet');
  }

  // A mark drawn once in the page (the sign-in buttons carry both) is copied where needed.
  function mark(provider) {
    const drawn = $(`.st-mark--${provider === 'github' ? 'gh' : 'orcid'}`);
    return drawn ? drawn.cloneNode(true) : doc.createTextNode('');
  }

  // "who" as the page shows an account: its mark, then the login or the iD.
  function accountNode(who) {
    const out = doc.createElement('span');
    out.className = 'st-who';
    const name = doc.createElement('span');
    name.translate = false;
    name.textContent = who.provider === 'github' ? who.login : who.orcid;
    if (who.provider === 'orcid' && who.name) out.title = who.name;
    out.append(mark(who.provider), name);
    return out;
  }

  /* ======================================================= a tool's page */

  async function toolPage(returned) {
    const panel = $('#ratings');
    if (!panel) return;
    const tool = panel.dataset.tool;
    const el = (name) => $(`[data-${name}]`, panel);
    const avg = el('avg'), count = el('count'), label = el('mine-label'), pick = el('pick');
    const note = el('note'), out = el('out'), hint = el('hint'), inside = el('in'), who = el('who');
    const removeBtn = el('remove'), signOutBtn = el('signout');
    const stars = $$('[data-score]', pick);
    const line = $('[data-rating-line]');
    const lineText = line && $('[data-rating-text]', line);
    const view = { rating: { votes: 0, mean: null, counts: [0, 0, 0, 0, 0] }, mine: null, pending: null, busy: false, off: false };

    function say(text, tone) {
      note.textContent = text || '';
      if (tone) note.dataset.tone = tone; else delete note.dataset.tone;
    }

    function paintRating() {
      const { votes, mean, counts } = view.rating;
      avg.textContent = votes ? mean.toFixed(1) : '';
      count.textContent = plural(votes, 'rating');
      $$('[data-stars]').forEach((s) => paintStars(s, votes, mean));
      const most = Math.max(1, ...counts);
      $$('[data-bar]', panel).forEach((row) => {
        const n = counts[Number(row.dataset.bar) - 1] || 0;
        $('i', row).style.width = `${(n / most) * 100}%`;
        $('.st-rate__c', row).textContent = n.toLocaleString('en-US');
      });
      if (lineText) {
        lineText.textContent = '';
        if (votes) {
          const strong = doc.createElement('b');
          strong.textContent = mean.toFixed(1);
          lineText.append(strong, ` ${plural(votes, 'rating')}`);
        } else {
          lineText.textContent = 'No ratings yet';
        }
      }
    }

    function paintMine() {
      const account = rater();
      const shown = view.pending || view.mine || 0;
      label.textContent = view.mine ? 'Your rating' : 'Rate this tool';
      stars.forEach((s) => {
        const n = Number(s.dataset.score);
        s.toggleAttribute('data-on', n <= shown);
        s.setAttribute('aria-pressed', String(n === shown));
        s.disabled = view.off;
      });
      pick.setAttribute('aria-busy', String(view.busy));
      out.hidden = Boolean(account) || view.off;
      inside.hidden = !account || view.off;
      hint.textContent = view.pending
        ? `Sign in to save your ${plural(view.pending, 'star')}. No PointillViz account is needed.`
        : 'Sign in to rate. No PointillViz account is needed.';
      if (account) {
        who.textContent = '';
        who.append(accountNode(account.who));
        removeBtn.hidden = !view.mine;
      }
    }

    const paint = () => { paintRating(); paintMine(); };

    function refused(r, score) {
      if (r.status === 401) {
        // The session is over: the score stays chosen, to be saved by the next sign-in.
        signOut();
        view.mine = null;
        view.pending = score || null;
        say('Your sign-in has expired. Sign in again to rate.', 'warn');
      } else if (r.status === 429) {
        say('Too many rating changes today. Try again tomorrow.', 'warn');
      } else if (r.status === 404) {
        say('This tool cannot be rated yet. Try again in a few minutes.', 'warn');
      } else {
        say('The store’s service did not answer. Try again in a moment.', 'warn');
      }
    }

    const ratingOf = (body) => ({
      votes: Number(body.votes) || 0,
      mean: typeof body.mean === 'number' ? body.mean : null,
      counts: Array.isArray(body.counts) ? body.counts.map((n) => Number(n) || 0) : [0, 0, 0, 0, 0],
    });

    // True once this visit has sent a rating: what was read or chosen before it no longer counts.
    let touched = false;
    async function change(method, score) {
      const account = rater();
      if (!account || view.busy) return;
      touched = true;
      view.busy = true;
      paintMine();
      const r = await call(method, `/votes/${encodeURIComponent(tool)}`, { token: account.token, body: method === 'PUT' ? { score } : undefined });
      view.busy = false;
      if (r.ok && r.body) {
        view.rating = ratingOf(r.body);
        view.mine = r.body.mine || null;
        view.pending = null;
        say(method === 'PUT' ? 'Your rating is saved.' : 'Your rating is removed.', 'ok');
      } else {
        refused(r, method === 'PUT' ? score : 0);
      }
      paint();
    }

    pick.addEventListener('click', (e) => {
      const star = e.target.closest('[data-score]');
      if (!star || view.busy || view.off) return;
      const score = Number(star.dataset.score);
      if (rater()) {
        if (score !== view.mine) change('PUT', score);
        return;
      }
      view.pending = score;
      say('');
      paintMine();
    });
    $$('[data-signin]', panel).forEach((button) => {
      button.addEventListener('click', async () => {
        const provider = button.dataset.signin;
        kept.set(KEYS.rater, provider);
        const intent = view.pending ? { kind: 'vote', tool, score: view.pending } : { kind: 'rate', tool };
        if (!(await signIn(provider, intent))) say(SIGNIN_ERRORS.storage, 'warn');
      });
    });
    removeBtn.addEventListener('click', () => change('DELETE'));
    signOutBtn.addEventListener('click', () => {
      signOut();
      view.mine = null;
      view.pending = null;
      say('You are signed out.');
      paintMine();
    });
    if (line) {
      line.addEventListener('click', (e) => {
        e.preventDefault();
        panel.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        const first = stars.find((s) => !s.disabled);
        if (first) first.focus({ preventScroll: true });
      });
    }

    // What everyone sees: the totals, and the downloads among the details.
    const answered = await stats();
    const downloads = $('[data-fact="downloads"]');
    if (!answered) {
      view.off = true;
      if (downloads) downloads.remove();
      if (line) line.hidden = true;
      paint();
      say('Ratings cannot be shown right now.', 'warn');
      return;
    }
    const mine = answered.tools[tool] || {};
    view.rating = ratingOf(mine);
    if (downloads) $('dd', downloads).textContent = (Number(mine.downloads) || 0).toLocaleString('en-US');
    paint();
    authorIds();

    // What only this browser's account sees: its own rating.
    const account = rater();
    if (account) {
      const r = await call('GET', '/me', { token: account.token });
      if (r.status === 401) signOut();
      else if (!touched && r.ok && r.body && r.body.votes) view.mine = r.body.votes[tool] || null;
      paintMine();
    }

    // Back from a sign-in that this box started: say how it went, and save the score
    // that was chosen before it.
    const forThis = returned && returned.intent && returned.intent.tool === tool;
    if (returned && (forThis || !returned.intent)) {
      const chosen = forThis && returned.intent.kind === 'vote' ? Number(returned.intent.score) : 0;
      const valid = Number.isInteger(chosen) && chosen >= 1 && chosen <= 5;
      if (returned.error) {
        say(SIGNIN_ERRORS[returned.error] || SIGNIN_ERRORS.failed, 'warn');
        if (valid && !touched) {
          view.pending = chosen;
          paintMine();
        }
      } else if (valid && !touched && rater()) {
        await change('PUT', chosen);
      }
      const at = panel.getBoundingClientRect();
      if (at.top < 0 || at.bottom > window.innerHeight) panel.scrollIntoView({ block: 'center' });
    }
  }

  // The ORCID iD an owner linked: a chip beside their GitHub id, and a row in the details.
  async function authorIds() {
    const owners = $$('.st-by [data-owner-id]');
    if (!owners.length) return;
    const r = await call('GET', '/authors');
    const listed = r.ok && r.body && r.body.authors;
    if (!listed || typeof listed !== 'object') return;
    const byId = new Map(Object.values(listed).map((a) => [String(a.github_id), a]));
    const ids = [];
    owners.forEach((chip) => {
      const linked = byId.get(chip.dataset.ownerId) || listed[(chip.dataset.ownerLogin || '').toLowerCase()];
      if (!linked || !ORCID_ID.test(linked.orcid) || ids.includes(linked.orcid)) return;
      ids.push(linked.orcid);
      chip.after(orcidLink(linked, 'st-chip'));
    });
    const github = $('[data-fact="github"]');
    if (!ids.length || !github) return;
    const row = doc.createElement('div');
    row.className = 'st-facts__row';
    row.dataset.fact = 'orcid';
    const dt = doc.createElement('dt');
    dt.textContent = 'ORCID';
    const dd = doc.createElement('dd');
    ids.forEach((id) => dd.append(orcidLink({ orcid: id }, 'st-facts__id')));
    row.append(dt, dd);
    github.after(row);
  }

  function orcidLink(linked, cls) {
    const a = doc.createElement('a');
    a.className = cls;
    a.href = `https://orcid.org/${linked.orcid}`;
    a.rel = 'noopener';
    a.title = linked.name ? `${linked.name} on ORCID` : 'The author’s ORCID record';
    const id = doc.createElement('span');
    id.translate = false;
    id.textContent = linked.orcid;
    a.append(mark('orcid'), id);
    return a;
  }

  /* ======================================================= Build & publish: the link */

  async function linkBox(returned) {
    const panel = $('#orcid-link');
    if (!panel) return;
    const steps = { github: $('[data-step="github"]', panel), orcid: $('[data-step="orcid"]', panel) };
    const result = $('[data-result]', panel);
    const linkBtn = $('[data-link]', panel), unlinkBtn = $('[data-unlink]', panel), signOutBtn = $('[data-signout]', panel);
    const view = { link: null, busy: false };

    function say(text, tone) {
      result.textContent = text || '';
      if (tone) result.dataset.tone = tone; else delete result.dataset.tone;
    }

    function paintStep(provider, who) {
      const step = steps[provider];
      const done = $('[data-done]', step);
      $('[data-signin]', step).hidden = Boolean(who);
      done.hidden = !who;
      done.textContent = '';
      if (who) done.append(accountNode(who));
      step.toggleAttribute('data-ok', Boolean(who));
    }

    function paint() {
      const gh = session('github'), oc = session('orcid');
      const linked = gh && view.link && ORCID_ID.test(view.link.orcid) ? view.link : null;
      paintStep('github', gh && gh.who);
      paintStep('orcid', linked ? { provider: 'orcid', orcid: linked.orcid, name: linked.name } : oc && oc.who);
      panel.dataset.state = linked ? 'linked' : gh && oc ? 'ready' : 'open';
      linkBtn.hidden = Boolean(linked) || !(gh && oc);
      unlinkBtn.hidden = !linked;
      signOutBtn.hidden = !(gh || oc);
      [linkBtn, unlinkBtn].forEach((b) => { b.disabled = view.busy; });
      return { gh, oc, linked };
    }

    async function link() {
      const gh = session('github'), oc = session('orcid');
      if (!gh || !oc || view.busy) return;
      view.busy = true;
      paint();
      const r = await call('PUT', '/link/orcid', { token: gh.token, body: { orcid_token: oc.token } });
      view.busy = false;
      if (r.ok && r.body && ORCID_ID.test(r.body.orcid)) {
        view.link = r.body;
        say(`Linked. Every tool published by ${gh.who.login} now shows this ORCID iD.`, 'ok');
      } else if (r.status === 401) {
        dropSession('github');
        say('Your GitHub sign-in has expired. Sign in with GitHub again.', 'warn');
      } else if (r.code === 'bad_orcid_token') {
        dropSession('orcid');
        say('Your ORCID sign-in has expired. Sign in with ORCID again.', 'warn');
      } else {
        say('The store’s service did not answer. Try again in a moment.', 'warn');
      }
      paint();
    }

    async function unlink() {
      const gh = session('github');
      if (!gh || view.busy) return;
      view.busy = true;
      paint();
      const r = await call('DELETE', '/link/orcid', { token: gh.token });
      view.busy = false;
      if (r.ok) {
        view.link = null;
        say('The link is removed.', 'ok');
      } else if (r.status === 401) {
        dropSession('github');
        say('Your GitHub sign-in has expired. Sign in with GitHub again.', 'warn');
      } else {
        say('The store’s service did not answer. Try again in a moment.', 'warn');
      }
      paint();
    }

    $$('[data-signin]', panel).forEach((button) => {
      button.addEventListener('click', async () => {
        if (!(await signIn(button.dataset.signin, { kind: 'link' }))) say(SIGNIN_ERRORS.storage, 'warn');
      });
    });
    linkBtn.addEventListener('click', link);
    unlinkBtn.addEventListener('click', unlink);
    signOutBtn.addEventListener('click', () => {
      signOut();
      view.link = null;
      say('You are signed out.');
      paint();
    });

    paint();
    const gh = session('github');
    if (gh) {
      const r = await call('GET', '/me', { token: gh.token });
      if (r.status === 401) dropSession('github');
      else if (r.ok && r.body) view.link = r.body.orcid_link || null;
    }
    const now = paint();
    const forThis = returned && returned.intent && returned.intent.kind === 'link';
    if (returned && (forThis || !returned.intent)) {
      if (returned.error) say(SIGNIN_ERRORS[returned.error] || SIGNIN_ERRORS.failed, 'warn');
      // Both sign-ins are here and nothing is linked yet: this is what they were for.
      else if (forThis && now.gh && now.oc && !now.linked) await link();
      panel.scrollIntoView({ block: 'center' });
    }
  }

  /* ======================================================= boot */

  window.STRatings = Object.freeze({ stats });

  async function main() {
    const returned = await finishSignIn();
    toolPage(returned);
    linkBox(returned);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', main, { once: true });
  else main();
})();
