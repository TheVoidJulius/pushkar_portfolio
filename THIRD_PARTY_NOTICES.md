# Third-party notices

## adityaojha (Aditya Ojha)

Source: https://github.com/AdityaKodez/adityaojha

Used in:

- `src/components/site/extras/Bookshelf.tsx` and `Bookshelf.css`: adapted from `components/ui/bookshelf.tsx`
- `src/components/site/SectionRail.tsx`: adapted from `components/section-rail.tsx`
- `src/components/site/Stickers.tsx`: the hand-drawn stickers come from the `trazo-stickers` npm package by the same author (MIT); only its original artwork is used
- `src/components/site/footer/VisitorCounter.tsx`: the odometer digits are adapted from `components/landing/visitor-counter-odometer.tsx`
- `src/components/site/Scribble.tsx`: adapted from `components/landing/writing-underline.tsx`
- `src/components/site/footer/PlanetScene.ts`: the pixel-art look of the footer planet (drawn at low resolution, a 4×4 ordered dither into a short palette, animated in flipbook steps) follows `components/landing/footer-earth.tsx`; the 3D scene, moon, satellites, palette and code are our own
- `src/components/site/footer/Signature.tsx` and the word-by-word footer note in `PlanetFooter.tsx`: the ideas come from `signature.tsx` and `footer.tsx`; the drawings and the code are our own (no artwork or signature path from that repository is used)
- `src/components/site/arc/ProjectIndex.tsx`: the grouped list with folder icons, paper labels and the hover preview is adapted from `components/project-explorer.tsx`
- `src/components/sponsor/SponsorWall.tsx`: the hopping sponsor tiles with one gliding tooltip follow `components/landing/sponsors.tsx`; the "take a seat" tile and the code are our own
- `public/images/books/`: book cover and spine images from that repository's `public/images/books` (the cover artwork belongs to each book's publisher)

```
MIT License

Copyright (c) 2026 Aditya Ojha

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## ArcGallery

`src/components/site/arc/ArcGallery.tsx` started from an arc gallery WebGL component that the site owner supplied; it was reworked for this site (scroll-pinned progress instead of a wheel hijack, theme colours, focus rim, shared frame clock).

## Nimbus UI · Liquid Navbar ("Waterline")

By guglielmogiannattasio.it, supplied by the site owner. `src/components/site/nav/LiquidNavbar.tsx` and `LiquidNavbar.css` are adapted from it: the water shader, drop physics and icon scenes are its work; the site colours, both themes, the shared frame clock with idle sleep, section links and the controls inside the pill are ours.

## Nimbus UI · Liquid Checkout ("Tidepool")

By guglielmogiannattasio.it, supplied by the site owner. `src/components/sponsor/WaterPass.tsx` takes its idea from it (a payment card filled with water that sloshes as it tilts and fills up as checkout goes on); the cartoon pass, the toon water shader and the code are a rewrite of our own. The checkout layout on `/sponsor` follows its two-column card-and-steps arrangement.

## react-icons

Source: https://github.com/react-icons/react-icons (MIT). Brand marks come from Font Awesome (icons CC BY 4.0) and Simple Icons (CC0); each brand belongs to its owner.

## CircularSplitRoll (21st.dev)

- `src/components/site/skills/CircularSplitRoll.tsx`: adapted from the `CircularSplitRoll` component on 21st.dev, supplied by the site owner. The wheel geometry, focus curve and props follow it; the scroll driver, item windowing and the category rail are our own. Check the component's page on 21st.dev for its licence.

## Skill logos

- `public/skills/*.svg`: colour logos from Devicon (https://github.com/devicons/devicon, MIT); `shadcn.svg` and `openai.svg` from Simple Icons (https://github.com/simple-icons/simple-icons, CC0). Every logo is a trademark of its owner and is shown only to name the tool.
