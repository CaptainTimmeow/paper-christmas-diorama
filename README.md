# Winterlight Printing Co. — v3 (“The World Builds Itself”)

An interactive 3D paper-cutout & watercolour pop-up winter village and letterpress workshop built with **Vite**, **TypeScript**, **Three.js**, and **WebGPU** (with automatic fallback to **WebGL**).

## What’s in v3

- **18-Second Skippable Pop-Up Book Opening (`src/camera/commercialDirector.ts`, `src/scene/buildWorkshopPopUp.ts`)**
  - Begins on a blank cream cotton page, draws an architectural sepia-ink sketch, blooms into watercolour washes, folds up on paper hinges in four waves (distant hills, village lane, workshop, foreground courtyard), lights the dormer, sconce, and shop lamps one by one, and launches snowfall with a sleigh transit across the hanging moon.
- **Twelve Moments (`I`–`XII`) That Permanently Unfold a Village (`src/scene/buildVillageWorld.ts`)**
  - Every discovered moment unfolds a permanent hinged piece of the surrounding street: *Bramble & Crumb Bakery*, *Alder & Co. Bookbinders & Clockhouse*, *Finch & Son Toymakers*, *St. Jude’s Stone Tea-House & Bell-Cote*, snowy sledging hills with tobogganers, whispering birch & pine forest edges, a stadium-oval brass steam train loop, a wreath & cider stall, a frozen village skating pond with figure-eight skaters, and a Cotswold stone footbridge.
  - Inside the workshop, well-spaced artisan groups add California job-case type cabinets, an overhead drying line of clipped broadsheets, apothecary ink pots, deckle paper ream stacks, and three swinging brass & green-enamel pendant lamps.
- **Eighteen Silent Animated Curiosities (`src/state/curiosities.ts`)**
  - Completely silent before discovery (zero hover tags or cursor hints). Once found, they log in the Programme Index as `Curiosities · n found` without revealing a predetermined total.
- **Progressive Letterpress Proof & Personalised Shared Links (`src/state/cardCustomization.ts`, `src/textures/villageArt.ts`)**
  - An order envelope arrives at the start while the Royal Mail pillar box carries a persistent `Send a card` tag from second one.
  - A live proof rests on the platen press bed and gains a printed layer with each moment (registration pins, salutation, sepia rules, postmark, greeting, border, watercolour wash, illustration, gold stars, penny stamp, embossed wax seal, and master printer colophon).
  - At the Finale, the cast-iron platen slams down and the finished postcard flies up to the camera to **Save Postcard (PNG)** (`1200×780`) or **Copy Share Link** (URL query state, no backend).
  - Shared links personalise **one** object in the 3D world — the recipient’s monogram initial on a snow-dusted crimson-and-gold shopfront window ornament — and echo that exact ornament motif on their postcard.
- **Exact Visible-Pixel Grounding & Editorial Typography (`src/geometry/cardstockBuilder.ts`, `src/scene/terrain.ts`, `src/style.css`)**
  - Every die-cut piece is stripped of outer sticker halos, warm-defringed, anchored to its exact lowest visible pixel (`y = 0`), and grounded with a 3D snow-drift collar and soft radial contact shadow.
  - Editorial UI uses bundled Cormorant Garamond & Inter WOFF2 fonts, a 3-size typographic scale, and verified CC0 / CC BY 3.0 acoustic foley and music documented in [CREDITS.md](./CREDITS.md).

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```
