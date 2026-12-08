# Winterlight Printing Co. — Paper Pop-Up Christmas Workshop

An interactive 3D handcrafted paper-cutout & watercolor pop-up Christmas commercial experience built with **Vite**, **TypeScript**, **Three.js**, and **WebGPU** (with automatic fallback to **WebGL**).

## Highlights

- **Beatrix Potter Watercolor & Kiss-Cut Cardstock Pipeline (`src/geometry/cardstockBuilder.ts`)**
  - Converts hand-painted watercolor & sepia-ink artwork into 3D extruded cardstock meshes with automatic `#f4efe2` kiss-cut paper borders, cold-press cotton paper bump/roughness maps, and raw cream cardboard side edges.
- **15.4-Second 8-Shot Stop-Motion Commercial Sequence (`src/camera/commercialDirector.ts`, `src/scene/lightingDirector.ts`)**
  - Opens in a cool midnight winter snowfall and sequentially clicks on the upper arched dormer lights, the left brick wall gooseneck sconce spotlight, and the warm amber workshop interior before gliding through macro close-ups of the desk bunny, ladder bunny, printing bear, and snow-ground greeting card.
- **WebGPU Macro Depth of Field (`src/main.ts`)**
  - Uses Three.js `RenderPipeline` + TSL `DepthOfFieldNode` with dynamic autofocus tied to camera orbit/zoom distance, automatically falling back to standard `WebGLRenderer` when WebGPU is unavailable.
- **13 Interactive 3D Hotspots & 7-Secret Stamp Passport (`src/ui/workshopUI.ts`)**
  - Click the **Christmas Tree** (cycle 4 fairy-light modes), **Artisan Bunny** (wrap & stack gifts), **Ladder Bunny** (hoist parcel), **Press Bear** (crank turbo letterpress), **Holiday Gazette Poster** (flip 3 watercolor editions), **Gooseneck Sconce**, **Attic Dormer Windows** (peek at the Owl & Sleepy Cat), **Royal Mail Postbox & Paper Moon** (launch airmail & summon Santa's sleigh), **London Snowman** (shake a snow flurry), **Hanging Stars**, and the **Snow Greeting Envelope**.
  - Unlocking all 7 stamps unlocks the embossed **Master Printer Seal** on the 3D greeting card and triggers the midnight finale.
- **Custom Letterpress Card Studio (`src/state/cardCustomization.ts`)**
  - Customize recipient, greeting message, sender, watercolor motif (`Holly`, `Robin`, `Star`, `Sleigh`), and wax seal color; click **Print on Letterpress!** to launch a custom envelope straight off the bear's press onto the snow, **Share Link** via URL query params, or **Save PNG** (`1200×780`).

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```
