# Varun Shah — portfolio

Personal site. Second-year AI & Data Science student at Dwarkadas J. Sanghvi College of
Engineering.

No framework, no build step, no dependencies. Seven files of hand-written HTML, CSS and
JavaScript.

## Running it locally

Double-click `index.html`. That's it — it works straight off the filesystem.

One caveat: the "copy email" button falls back to a legacy method over `file://` because the
clipboard API needs a secure context. If you want to test it properly, serve the folder:

    python3 -m http.server 8000

Then open http://localhost:8000.

## Structure

    index.html        markup and all copy
    favicon.svg       tab icon
    vercel.json       security + cache headers for deployment
    css/style.css     design tokens, layout, every animation's CSS half
    js/utils.js       shared helpers, the single rAF loop, text splitting
    js/shader.js      WebGL fragment shader behind the hero
    js/cursor.js      custom cursor and magnetic buttons
    js/motion.js      scroll and interaction animations
    js/main.js        boot order

Scripts are plain `<script>` tags rather than ES modules, deliberately — that is what lets the
page run from `file://` as well as from a server.

## How it's put together

Everything hangs off one global, `PF`, set up in `utils.js`. Every animated module subscribes to a
single shared `requestAnimationFrame` loop via `PF.tick(fn)` instead of starting its own, so there
is exactly one frame callback no matter how many effects are running. `PF.tick` returns an
unsubscribe function; animations that finish (the loader, the count-up stats) call it and drop out.

The hero background is a raw WebGL fragment shader — layered value noise, domain-warped twice,
with topographic contour banding and cursor-driven warp. Its colours are read from the CSS custom
properties, which is why the accent switcher in the nav restyles the shader for free. If WebGL is
unavailable the canvas is hidden and a CSS gradient shows instead.

## Editing the content

Copy lives in `index.html` only. The things most likely to need changing:

- **Email** — appears twice, in the `data-copy` attribute and in the visible
  `<span data-copy-text>`. Both must match or the button copies the wrong thing.
- **Stats** — the `data-count` attribute on each `.stats__num` is the number it animates up to.
- **Difficulty bars** — the inline `--w` on each `.split__bar i` is a percentage of the largest
  bucket, not of any global total.
- **Accent colours** — the three `[data-accent]` blocks near the top of `css/style.css`.

## Accessibility and degradation

- Full `prefers-reduced-motion` support: the shader renders one static frame, the marquee stops,
  the pinned section un-pins, and every transition is reduced to nothing.
- Split headings are marked `aria-hidden` with a visually-hidden copy of the original string
  beside them, because letter-by-letter text reads badly to a screen reader.
- A `<noscript>` block and a six-second inline failsafe both guarantee the page is never left
  stuck behind the preloader with scrolling locked.

## Deploying

See `DEPLOY.md`.
