# GlanceDrive project page

Project page for **Glance to Update, One Pass to Decide: Real-Time Vision-Language-Action Models for Autonomous Driving**.

A static site (HTML, CSS and plain JavaScript, no build step), served by GitHub Pages from the root of this repository.

## Preview locally

```bash
python3 serve.py        # then open http://localhost:8000
```

`serve.py` is a small static server that answers HTTP Range requests, which Safari needs to play the videos.
`python3 -m http.server` also works in Chrome, but videos will not play in Safari with it.

## Layout

```
index.html                 the page (the Paper and arXiv buttons link to arXiv 2612.12009)
static/css/style.css       styles
static/js/main.js          videos play while on screen, offline-vs-real-time chart (data from the paper's tables), BibTeX copy
static/images/             figures (WebP / SVG), institution logos, favicon, social preview image
static/posters/            video poster frames
static/videos/             the summary video and the four result videos (H.264, web-ready)
```

## Common edits

- **Code link**: the Code button is a "coming soon" placeholder (`<span class="btn-pill is-soon">` in `index.html`). When the repository is public, turn it into `<a class="btn-pill" href="https://github.com/...">`, keep the GitHub icon, and delete the `soon-tag` span.
- **Paper and arXiv buttons**: Paper opens https://arxiv.org/pdf/2612.12009 and arXiv opens the abstract page. Neither link has a version suffix, so both always show the latest arXiv version.
- **Author homepages**: wrap a name in the author list in `<a href="...">…</a>`.
- **BibTeX**: the entry in the `#bibtex` section cites the arXiv preprint. Once the paper is accepted, change it to `@inproceedings` with `booktitle` set to the venue.
- **Social preview**: `og:image` and `twitter:image` in `<head>` must be absolute URLs; they point to `https://glancedrive.github.io/`.

Page layout inspired by [Nerfies](https://nerfies.github.io).
