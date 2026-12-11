# Winterlight Printing Co. — v4 (“Advent & Replies”)

An interactive 3D paper-cutout & watercolour pop-up winter village and letterpress workshop built with **Vite**, **TypeScript**, **Three.js**, and **WebGPU** (with automatic fallback to **WebGL**).

## What’s New in v4

- **Live Date-Gated Advent Calendar (`src/state/advent.ts`, `src/scene/buildAdventCalendar.ts`, `src/scene/buildAdventAdditions.ts`)**
  - A 25-door kiss-cut cream paper Advent calendar hangs on the workshop’s outer east brick wall (accessible via the top-right **Advent** navigation button), keyed to the visitor’s local clock from **1–25 December** (sealed before 1 December; all doors opened from 26 December through January; testable via `?day=1..25&hour=0..23`).
  - Missed earlier days unfold automatically in a staggered cascade after the opening; today’s door gleams in gold and hinges open on click to unveil and hinge-unfold its permanent addition in the village — culminating in the three new Beatrix Potter watercolour characters (*badger lamplighter*, *field-mouse carollers*, and *Royal Mail mole postman*), an extra holly mail railcar on the train loop, **Christmas Eve** (`24 Dec, 18:00+`) chimney parcel drops from Santa’s sleigh, and **Christmas Day** (`25 Dec`) workshop gifts and postmark edition.
- **Reply Links & Keepsake Lit Windows (`src/state/replies.ts`, `src/scene/buildReplyWindows.ts`)**
  - Recipients opening a shared card link gain a **Write Back** action at the finale (`reply=1`), prefilling a reply order addressed to the original sender.
  - When the sender opens a reply link, the pressed reply card lands first and then lights up one of **12 shop-street window panes** across Bramble & Crumb, Alder & Co., Finch & Son, and St. Jude’s with the replier’s initial and wax-seal dot (`localStorage`, no backend; while preserving the single-ornament rule on outgoing card links).

## Core v3 Architecture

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
