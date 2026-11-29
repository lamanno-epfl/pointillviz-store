# store.pointillviz.com

The public Tool Store of PointillViz, published by GitHub Pages at <https://store.pointillviz.com>.
It lists the community tools of the public registry
(<https://github.com/lamanno-epfl/pointillviz-registry>) and explains how to install them. It does not
install or run anything: a tool page offers the tool's `.pvtool` bundle for download, and tools are
installed inside PointillViz (Tools → Store → Install, or Install from file with the download).

Everything here is static. GitHub Pages serves the files as they are, with no build step. The one
thing the pages fetch from elsewhere is what cannot be static: ratings, downloads and authors' ORCID
iDs, from the store's own service (see Ratings, downloads and ORCID links).

## What is in this folder

| Path | What it is |
|---|---|
| `index.html` | The gallery: a hero with the field of points, search, the Filters button (shared tags and outputs, in a panel) and the Sort button (Newest, Top rated, Most rated, Most downloaded, A–Z), the plates, then a Coming soon card per announced tool, and the closing block: the Build & publish button, a small button that opens a note on authors and ratings, and the safety line. Written by hand, except the regions between `<!-- store:… -->` markers, which `_build/build_store_pages.py` fills. |
| `tools/<id>/index.html` | One page per tool, so every tool has its own address, and a Coming soon page (its name and one line) per announced tool. Under the name: the tool's rating, its author and the GitHub account that published it; beside the views: the rating box and the details. Generated. |
| `publish/index.html` | Build & publish: the author's loop, publishing by pull request to the public registry, the gates, and the box that links an ORCID iD to a GitHub account. Written by hand. |
| `404.html` | The page GitHub Pages shows for a missing address. Written by hand, except its logos (`<!-- store:logo-* -->`), which `_build/build_store_pages.py` fills as data URIs. |
| `data/tools.json` | Every listed tool, latest version: manifest fields, the GitHub accounts that published it, README (as safe HTML, formulas as MathML), parameters, outputs, language and GPU, the bundle's address and size, the release date and the gate report; then the announced tools. Generated. |
| `data/tools-index.json` | The same tools with only what a card shows and search reads. The gallery loads this. Generated. |
| `sitemap.xml`, `robots.txt` | For search engines. Generated. |
| `assets/store.css`, `assets/store.js` | The store's own styles and behaviour. Written by hand. |
| `assets/ratings.js` | Everything that talks to the store's service: the ratings and downloads the gallery sorts by, a tool page's rating box and its author's ORCID iD, the sign-in with GitHub or ORCID, and the ORCID link on Build & publish. Written by hand. |
| `assets/field.js` | The field of points: the gallery's hero, which gathers into the artwork of the plate under the pointer, and the artwork that develops once on a tool page. WebGL2, a still frame without it, nothing at all without a canvas. Written by hand. |
| `assets/outputs.svg` | A small drawing for each kind of output, on a tool page's Outputs view. A kind it does not know gets a plain point. Written by hand. |
| `assets/pv/` | The shared PointillViz design system. A copy: do not edit it here (see below). |
| `assets/vendor/noto-sans-math-3.000/` | A subset of the Noto Sans Math font (SIL OFL 1.1, with its licence), for the formulas on tool pages. |
| `assets/media/tools/` | Each tool's card artwork as WebP, 720 × 420 and 1440 × 840 (`@2x`). Generated. |
| `assets/media/social/` | 1200 × 630 link previews: one per tool, and `store.jpg` for the gallery. Generated. |
| `assets/media/*.webp` | The anatomy of a tool on Build & publish, whole and in two halves. `tools-tab*.webp` is the Tools tab picture, for the docs' Tool Store tutorial; no page here shows it. Made once, outside this repository. |
| `_build/` | The two scripts that generate the pages from the registry, the fonts of the link previews (DM Sans and JetBrains Mono, SIL OFL 1.1, with their licences) and the locked environment they run in (`pixi.toml`, `pixi.lock`). |
| `.github/workflows/rebuild.yml` | Rebuilds the store from the registry after each registry release and every hour, and commits what changed. |
| `CNAME` | The custom domain. GitHub Pages reads it, so leave it in place. |
| `.nojekyll` | Tells GitHub Pages to publish the files as they are. |

No tool's code is copied here. A tool page links to its bundle on the registry's releases and to its
folder in the public registry.

## Regenerate the pages

The store keeps itself up to date. The registry's release workflow starts the `rebuild` workflow
as soon as it has released, naming the registry commit to build from; the workflow also runs every
hour, from the registry's latest commit, in case that start never came. Starting it from the
registry takes the registry's Actions secret `STORE_REBUILD_TOKEN`, a fine-grained token for this
repository alone with Actions: write; without it, the store waits for the hourly run. Each run
checks out the registry at that commit, runs the two scripts in `_build/`
(`build_store_data.py`, then `build_store_pages.py`) against its `index.json`, commits what
changed, and asks GitHub Pages to publish it. It runs them in the
environment of `_build/pixi.toml`, whose lock pins Pillow and librsvg, so the same index always gives
the same bytes. Commit only what that environment builds: other versions encode the artwork
differently.

The scripts read the registry's
`index.json`, which its release workflow builds with `scripts/build_index.py`: each tool's latest
version, with its manifest, its bundle's address and size, its gate report and its release date,
and the tools announced as Coming soon. A tool's `README.md` and `preview.svg` come from a registry
checkout's `tools/<id>/` when there is one, or else from the addresses the index gives. Who
published each tool comes from the registry's `owners.json`: the checkout's, or else the one beside
the index.

```bash
pixi run --manifest-path _build/pixi.toml build              # both steps, as the workflow runs them

# 1. Data and artwork (needs Pillow and rsvg-convert: run it in _build/pixi.toml's environment)
python -I _build/build_store_data.py --index PATH|URL        # any other index
python -I _build/build_store_data.py --index PATH --registry DIR --out DIR
                                                             # a registry checkout, into a copy of this site

# 2. Pages (any Python 3.8+, no packages)
python3 -I _build/build_store_pages.py                       # or --out DIR, as above
```

`build_store_data.py` writes `data/tools.json`, `data/tools-index.json`, the artwork and the link
previews. For each tool it strips e-mail addresses from the author and the gate messages, converts
the README with a small Markdown subset that escapes all text (its `$$` formulas and its
*emphasized* maths become MathML), and rasterizes the tool's `preview.svg` (its own artwork) to
WebP, after dropping a full-size backdrop the author drew first so that every artwork sits on the
store's plate. A tool without artwork gets a seeded field of points instead. Tools are listed
newest first, by release date, then by name.

`build_store_pages.py` writes one page per tool and one Coming soon page per announced tool,
removes the pages of tools that are no longer listed, fills the marked regions of `index.html` (the
cards, newest first, then the Coming soon cards; the options of the filters panel) and of `404.html`
(its logos), and writes `sitemap.xml` and `robots.txt`. The filters are
the tags that two or more tools share (a tag on one tool is found by search), then what the tools
draw. On a tool page it takes the README apart without rewriting it: the opening "Answers the
question" sentence becomes the reading view's heading, and sections that repeat the parameters, the
outputs or the references move next to them (folded, or merged into the references). A README that
does not follow this shape is shown as it is. It also draws the frame of the tool's ratings (the
line under the name, the rating box, the Downloads row), which `assets/ratings.js` fills. Readers
without JavaScript see the pre-rendered cards; with JavaScript, `assets/store.js` loads
`data/tools-index.json` and filters, sorts and searches in the browser, and keeps the choice in the
address (`?q=`, `?tag=`, `?out=`, `?sort=`). Search also finds the Coming soon cards; a tag or
output filter leaves them out.

Both scripts write a file only when its content changed, so a rerun leaves `git status` clean.

## Add a tool

1. The tool is published in the public registry: a pull request adds its folder, it is merged
   automatically once its checks pass, and the release workflow releases its bundle and adds it to
   `index.json` (the registry's CONTRIBUTING.md has the details).
2. Within the hour, the rebuild workflow adds its page and its card here. Nothing is done by hand.

A new version of a listed tool works the same way: the index lists only the latest version, and the
earlier ones stay available as the registry's GitHub releases.

## Ratings, downloads and ORCID links

These three cannot be files in a folder, so the pages ask the store's service for them:
[pointillviz-api](https://github.com/lamanno-epfl/pointillviz-api), whose address is the one
constant at the top of `assets/ratings.js`. Its README lists what it answers and what it keeps.

- **The gallery** reads every tool's ratings and downloads once, for three of the orders under
  Sort. *Top rated* goes by the service's ranking score, a Bayesian average: every tool starts as if
  it had five ratings of 3, so one 5 does not outrank many good ratings. *Most rated* goes by the
  number of ratings, *Most downloaded* by GitHub's count of the tool's bundle downloads (from this
  site and from installs inside PointillViz). Tools that tie stay as Newest has them.
- **A tool's page** shows the mean and the number of ratings, a bar per score and the downloads.
  Anyone can rate from 1 to 5 after signing in with GitHub or ORCID; one rating per account and
  tool, which that account can change or remove. Nobody makes an account here.
- **Authors.** A tool's page names the GitHub account that published it (the registry's
  `owners.json`). On Build & publish, an author who signs in with both GitHub and ORCID can link the
  two; every tool that account published then shows the ORCID iD.

A sign-in leaves the page for GitHub's or ORCID's own, and comes back with a code that only the
tab that started it can turn into a session. The session is kept in the browser's `localStorage`
for 30 days, or until the person signs out. The service keeps a rating under a keyed hash of the
account, never its name or id.

Where the service does not answer, the store still works: the three orders are not on offer, and a
tool's page says that ratings cannot be shown. Without JavaScript none of this is drawn.

## Preview before pushing

```bash
python3 -m http.server 8000   # from this folder, then open http://localhost:8000
```

The search, filters and sort work there too; `data/tools-index.json` is fetched from the same folder.
The service answers only pages of store.pointillviz.com, so a local preview shows the store as it
is without it. To try ratings locally, run the service on your computer with `DEV=1` (its README)
and point the constant in `assets/ratings.js` at it; do not commit that.

## Notes

- **Links.** Every link inside the store is relative, so the pages work at the domain root and in
  a subfolder. Links to the other sites use their full addresses: `https://pointillviz.com/` and
  `https://docs.pointillviz.com/`.
- **404.** GitHub Pages shows `404.html` at the missing address itself, at any depth. Its first
  script sets a `<base>` at the store's root and adds the style sheets and scripts after it, so
  that its relative links still resolve from the root; it then points the page's own `#` links
  (Skip to content) back at the missing address. Its logos are data URIs, so nothing is fetched
  from the wrong place before the `<base>` exists.
- **Design system.** `assets/pv/` is a copy of the shared PointillViz design system, synced from
  its source; never edit `assets/pv/` here.
- **Placeholders.** The tools of the registry's `placeholders.json` are shown as Coming soon: a
  card with a name and one line, and a page of the same at the tool's address. Nothing else about
  them is published.
