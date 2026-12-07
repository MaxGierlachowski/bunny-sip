# Landing page

`site/` is the product page at <https://maxgierlachowski.github.io/bunny-sip/>. It follows the pages of
hermes-ui and agentbox (one self-contained `index.html`, reveal on scroll, light and dark), with the app's
own look: Fredoka and Nunito, the pink, water and carrot colours and the painted art.

`.github/workflows/pages.yml` checks and publishes `site/` on every push to the default branch that touches
it. There is no build step. Once, in the repo settings: Pages, Source "GitHub Actions".

Local preview: serve the parent of a folder named `bunny-sip` that points to `site/`, e.g.
`mkdir -p /tmp/p && ln -s "$PWD/site" /tmp/p/bunny-sip && cd /tmp/p && python3 -m http.server`,
then open `http://localhost:8000/bunny-sip/`.

## What moves

- Hero: tap a cup or the glass, the water rises, the bunny hops and changes mood, confetti at the goal.
  Left alone and in view, it sips by itself. Petals drift down, bubbles rise behind the text.
- Burrow: pick a fur and an outfit, the bunny tries it on and blinks.
- Friends: compare today or the week, pushes drop in while the card is in view, coins fly on a gift.
- Watch: the ring fills when it scrolls into view, the button adds a glass.

## Rules

- Self-contained: inline CSS and JS, no external fonts, scripts, images, cookies or trackers. The workflow
  checks this and that every `assets/` file the page points to exists.
- German and English: every text has its English copy in `data-en` (alt texts `data-en-alt`, labels
  `data-en-label`). The page starts in the browser's language, the switch is remembered.
- Light and dark through `prefers-color-scheme`, screenshots exist in both.
  `prefers-reduced-motion` stops every animation and the self playing demo.
- Relative links only (`assets/…`), absolute URLs only for canonical, `og:image` and GitHub.
- Made up demo data only (names, amounts).

## Assets

- `assets/art/`: copies of `app/assets/art` (bunny moods for every fur, all outfit overlays, scenes,
  companions, petal). Copy again after `tools/art` repaints them.
- `assets/shots/`: the web export at 390×844, scale 2, demo data from Dec 7 to 10, Today, History and
  Burrow, light and dark, as WebP.
- `assets/fonts/`: Latin subsets of the app's fonts (`pyftsubset … --flavor=woff2`), OFL licences next to them.
- `favicon.png`, `apple-touch-icon.png`: from `app/assets/images/icon.png`. `assets/og.png`: 1200×630.
