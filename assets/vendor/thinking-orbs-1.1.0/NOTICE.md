# thinking-orbs-universal — vendored copy

- **Version pinned:** 1.1.0 (npm `thinking-orbs-universal@1.1.0`)
- **Source:** `dist/index.js`, `dist/OrbController-DRcbmh1H.js` and
  `dist/ThinkingOrbElement-wHgIYO9k.js` from the npm tarball
  `thinking-orbs-universal-1.1.0.tgz`
- **Upstream project:** https://github.com/wangbin3162/thinking-orbs-universal
- **License:** MIT (see `LICENSE` in this directory, taken from the same tarball)
- **SHA-256:**
  - `index.js` — `37403c86dc2e8805622faa8e1436595b38852fd4da3e20e18a075f51a5a625d9`
  - `OrbController-DRcbmh1H.js` — `6ac34604dac79671897a0fce1f26a943868e50947198388ff0dcad3f6231ec4b`
  - `ThinkingOrbElement-wHgIYO9k.js` — `3865aa7ff56400d5afcb28c1ffd9c1c8d630f14130fe6983990ca83e8f767a97`

The published ESM needs no bundler: its only import specifiers are the two
relative chunk files above, and it has no runtime dependencies. The chunk names
are content-hashed upstream and change with every release, so they are pinned.

Used for the assistant's orb on the Build & publish page (`assets/publish.js`),
the same animated orb PointillViz shows while an agent works. It pauses by
itself off screen, in a hidden tab and under reduced motion.
