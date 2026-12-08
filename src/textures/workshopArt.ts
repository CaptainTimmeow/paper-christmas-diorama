import { applyPaperMottling } from './paperTextures';
import { DEFAULT_CARD_CONFIG, type CardConfig, type CardMotif } from '../state/cardCustomization';

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Helper: paints hand-painted uneven watercolor bricks with sketchy sepia ink mortar.
 */
function paintWatercolorBricks(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  brickW: number,
  brickH: number,
  seed: number,
): void {
  const rand = seededRand(seed);
  // Warm mortar paper base
  ctx.fillStyle = '#c8b8a4';
  ctx.fillRect(0, 0, w, h);

  const brickTones = [
    [146, 56, 42],
    [164, 67, 49],
    [126, 46, 35],
    [154, 74, 52],
    [115, 42, 34],
    [168, 82, 58],
  ];

  const rows = Math.ceil(h / brickH) + 1;
  const cols = Math.ceil(w / brickW) + 2;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (brickW * 0.5);
    for (let c = -1; c < cols; c++) {
      const x = c * brickW + offset + (rand() - 0.5) * 3;
      const y = r * brickH + (rand() - 0.5) * 2;
      const bw = brickW - 5 + (rand() - 0.5) * 3;
      const bh = brickH - 5 + (rand() - 0.5) * 2;

      const base = brickTones[Math.floor(rand() * brickTones.length)];
      const shade = 0.85 + rand() * 0.3;
      const cr = Math.min(255, Math.round(base[0] * shade));
      const cg = Math.min(255, Math.round(base[1] * shade));
      const cb = Math.min(255, Math.round(base[2] * shade));

      ctx.fillStyle = `rgb(${cr}, ${cg}, ${cb})`;
      ctx.beginPath();
      ctx.roundRect(x, y, bw, bh, 3);
      ctx.fill();

      // Subtle darker watercolor pigment pooling on one edge
      ctx.fillStyle = `rgba(54, 18, 14, ${0.08 + rand() * 0.14})`;
      ctx.fillRect(x, y + bh * 0.65, bw, bh * 0.35);

      // Hand-drawn sepia ink edge on random bricks
      if (rand() > 0.25) {
        ctx.strokeStyle = `rgba(48, 24, 18, ${0.22 + rand() * 0.22})`;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
      }
    }
  }
}

/**
 * 1. Front Victorian Red-Brick Storefront Facade (mapped cleanly to 6.5 x 4.65 extruded shape).
 *    Note: UV v=1 is top (canvas y=0), v=0 is bottom (canvas y=h).
 */
export function drawStorefrontFacadeCanvas(): HTMLCanvasElement {
  const w = 2048;
  const h = 1464;
  const { canvas, ctx } = makeCanvas(w, h);

  // Base watercolor brick texture
  paintWatercolorBricks(ctx, w, h, 88, 42, 1882);

  // Dark slate-blue mansard roof band along upper quarter (leaving central arched pediment brick)
  const mansardY = h * 0.26;
  ctx.save();
  ctx.fillStyle = '#28364c';
  ctx.fillRect(0, 0, w * 0.34, mansardY);
  ctx.fillRect(w * 0.66, 0, w * 0.34, mansardY);

  // Shingle lines on mansard roof
  ctx.strokeStyle = 'rgba(18, 22, 34, 0.45)';
  ctx.lineWidth = 2.5;
  for (let y = 28; y < mansardY; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w * 0.34, y);
    ctx.moveTo(w * 0.66, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();

  // Cream watercolor cornice molding across roof transition
  ctx.save();
  ctx.fillStyle = '#ede4d2';
  ctx.fillRect(0, mansardY - 18, w, 34);
  ctx.strokeStyle = '#4a2b1d';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, mansardY - 18, w, 34);
  ctx.restore();

  // Cream stone quoins along left & right facade edges
  ctx.save();
  const quoinH = 54;
  for (let y = mansardY + 28; y < h - 30; y += quoinH * 1.35) {
    const qw = (Math.floor(y / 60) % 2 === 0) ? 74 : 52;
    ctx.fillStyle = '#eae1cf';
    ctx.strokeStyle = '#4c2c1d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(14, y, qw, quoinH, 4);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(w - 14 - qw, y, qw, quoinH, 4);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Cream stone keystone trims around the two upper dormer windows (mapped to x=±1.72, y=+1.18)
  // Shape coords: width=6.5 (x in [-3.25, +3.25]), height=4.65 (y in [-2.325, +2.325])
  // Dormer centers in UV: u = 0.5 ± 1.72/6.5 = 0.235 and 0.765; v = 0.5 + 1.18/4.65 = 0.754 -> canvasY = (1 - 0.754)*h = 0.246*h
  const dormerXs = [w * 0.235, w * 0.765];
  const dormerCy = h * 0.246;
  for (const dx of dormerXs) {
    ctx.save();
    ctx.strokeStyle = '#efe6d5';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.arc(dx, dormerCy - 20, 128, Math.PI, 0, false);
    ctx.lineTo(dx + 128, dormerCy + 110);
    ctx.lineTo(dx - 128, dormerCy + 110);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = '#47281a';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  // Painted evergreen & holly wreath on the top central brick pediment
  const cx = w / 2;
  ctx.save();
  ctx.strokeStyle = '#2d5a3b';
  ctx.lineWidth = 38;
  ctx.beginPath();
  ctx.arc(cx, h * 0.14, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#3f764e';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(cx, h * 0.14, 72, 0, Math.PI * 2);
  ctx.stroke();
  // Red holly berries & ribbon bow on wreath
  const berryAngles = [0.3, 1.1, 2.0, 2.9, 3.8, 4.7, 5.5];
  ctx.fillStyle = '#b9362f';
  for (const a of berryAngles) {
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 72, h * 0.14 + Math.sin(a) * 72, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Small burgundy bow at bottom of wreath
  ctx.fillStyle = '#992824';
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.14 + 72);
  ctx.lineTo(cx - 34, h * 0.14 + 106);
  ctx.lineTo(cx - 12, h * 0.14 + 114);
  ctx.lineTo(cx, h * 0.14 + 84);
  ctx.lineTo(cx + 12, h * 0.14 + 114);
  ctx.lineTo(cx + 34, h * 0.14 + 106);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Small eyebrow cream cartouche: "EST. LONDON"
  ctx.save();
  ctx.fillStyle = '#f2ead9';
  ctx.strokeStyle = '#47281a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(cx - 210, h * 0.238, 420, 62, 31);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4a241b';
  ctx.font = '600 28px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EST. LONDON · WORKSHOP', cx, h * 0.238 + 32);
  ctx.restore();

  // Grand arched storefront signboard: "WINTERLIGHT PRINTING CO."
  // Positioned cleanly above the central cutaway arch crown (arch crown at v = 0.5 + 0.48/4.65 = 0.603 -> canvasY = 0.397*h)
  const signY = h * 0.335;
  ctx.save();
  ctx.fillStyle = '#6c221c';
  ctx.strokeStyle = '#efe6d4';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(cx - 670, signY - 62, 1340, 124, 22);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#3c1813';
  ctx.lineWidth = 4;
  ctx.strokeRect(cx - 654, signY - 48, 1308, 96);

  ctx.fillStyle = '#f5eedf';
  ctx.font = '700 58px Georgia, "Palatino Linotype", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WINTERLIGHT PRINTING CO.', cx, signY + 2);
  ctx.restore();

  // Cream stone arch trim hugging the central workshop cutaway opening
  // Cutaway arch center at u=0.5 (x=w/2), arch springs at y = -0.55 -> v = 0.5 - 0.55/4.65 = 0.381 -> canvasY = 0.619*h
  const archSpringY = h * 0.619;
  const archLeftX = w * (0.5 - 2.32 / 6.5);
  const archRightX = w * (0.5 + 2.32 / 6.5);
  const archRx = (archRightX - archLeftX) * 0.5;
  const archRy = archSpringY - h * (0.5 - 0.48 / 4.65);

  ctx.save();
  ctx.strokeStyle = '#efe6d4';
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.moveTo(archLeftX, h);
  ctx.lineTo(archLeftX, archSpringY);
  ctx.ellipse(cx, archSpringY, archRx, archRy, 0, Math.PI, 0, false);
  ctx.lineTo(archRightX, h);
  ctx.stroke();

  ctx.strokeStyle = '#47281a';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // Snow dusting clinging gently along the bottom brick skirt
  ctx.save();
  ctx.fillStyle = '#edf1f6';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h - 54);
  ctx.bezierCurveTo(w * 0.14, h - 78, w * 0.24, h - 38, w * 0.34, h - 42);
  ctx.lineTo(w * 0.34, h);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w * 0.66, h);
  ctx.lineTo(w * 0.66, h - 46);
  ctx.bezierCurveTo(w * 0.78, h - 38, w * 0.88, h - 82, w, h - 52);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  applyPaperMottling(ctx, w, h, 2025, 0.055);
  return canvas;
}

/**
 * 2. Matching 90° Folded Watercolor Brick Side Wall.
 */
export function drawSideBrickWallCanvas(): HTMLCanvasElement {
  const w = 1024;
  const h = 1152;
  const { canvas, ctx } = makeCanvas(w, h);

  paintWatercolorBricks(ctx, w, h, 92, 44, 1904);

  // Cream cornice molding at top
  ctx.fillStyle = '#ede4d2';
  ctx.fillRect(0, 0, w, 46);
  ctx.strokeStyle = '#4a2b1d';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, w, 46);

  // White folded cardboard crease border along front join edge (left/right edges)
  ctx.fillStyle = '#f3ede0';
  ctx.fillRect(0, 0, 18, h);
  ctx.fillRect(w - 18, 0, 18, h);

  // Gentle snow mound banked along the bottom of the brick wall
  ctx.fillStyle = '#eef2f7';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h - 72);
  ctx.bezierCurveTo(w * 0.28, h - 98, w * 0.65, h - 48, w, h - 76);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  applyPaperMottling(ctx, w, h, 2026, 0.05);
  return canvas;
}

/**
 * 3. Vintage Holiday Gazette Poster (3 selectable watercolor editions on click).
 */
export function paintSantaPosterCanvas(
  canvas: HTMLCanvasElement,
  editionIndex: 0 | 1 | 2 = 0,
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Aged parchment cream paper
  ctx.fillStyle = '#f3ebd8';
  ctx.beginPath();
  ctx.roundRect(16, 16, w - 32, h - 32, 8);
  ctx.fill();

  // Inner ink frame
  ctx.strokeStyle = '#4b291d';
  ctx.lineWidth = 5;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.lineWidth = 2;
  ctx.strokeRect(46, 46, w - 92, h - 92);

  // Header text
  ctx.fillStyle = '#6f221b';
  ctx.font = '700 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('WINTERLIGHT', w / 2, 96);
  ctx.fillStyle = '#3b2117';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText(`— Holiday Gazette · No. ${editionIndex + 1} —`, w / 2, 128);

  const cx = w / 2;
  const cy = 345;

  // Inner pale watercolor wash backdrop
  ctx.fillStyle = editionIndex === 2 ? '#e9ded2' : editionIndex === 1 ? '#d4deec' : '#dce5ec';
  ctx.fillRect(72, 152, w - 144, 336);
  ctx.strokeStyle = '#4b291d';
  ctx.lineWidth = 3;
  ctx.strokeRect(72, 152, w - 144, 336);

  ctx.strokeStyle = '#3b2117';
  ctx.lineWidth = 3.5;

  if (editionIndex === 0) {
    // Edition 0: Jolly Santa & toy sack
    ctx.fillStyle = '#9b6b43';
    ctx.beginPath();
    ctx.ellipse(cx + 58, cy + 28, 56, 74, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#b4352d';
    ctx.beginPath();
    ctx.moveTo(cx - 102, 488);
    ctx.quadraticCurveTo(cx - 92, 326, cx, 316);
    ctx.quadraticCurveTo(cx + 92, 326, cx + 102, 488);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8f4ea';
    ctx.beginPath();
    ctx.ellipse(cx, 318, 54, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f4ccb4';
    ctx.beginPath();
    ctx.arc(cx, 266, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#df7d6e';
    ctx.beginPath();
    ctx.arc(cx - 16, 272, 7, 0, Math.PI * 2);
    ctx.arc(cx + 16, 272, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2d1a12';
    ctx.beginPath();
    ctx.arc(cx - 11, 260, 3.2, 0, Math.PI * 2);
    ctx.arc(cx + 11, 260, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b4352d';
    ctx.beginPath();
    ctx.moveTo(cx - 38, 244);
    ctx.quadraticCurveTo(cx - 10, 174, cx + 48, 198);
    ctx.quadraticCurveTo(cx + 22, 224, cx + 38, 244);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8f4ea';
    ctx.beginPath();
    ctx.roundRect(cx - 42, 234, 84, 20, 10);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 52, 200, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#7b251d';
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText('JOLLY SANTA', w / 2, 548);
    ctx.fillStyle = '#3b2117';
    ctx.font = '700 38px Georgia, serif';
    ctx.fillText('SPOTTED!', w / 2, 594);
  } else if (editionIndex === 1) {
    // Edition 1: Reindeer Airmail Express
    ctx.fillStyle = '#faf2d6';
    ctx.beginPath();
    ctx.arc(cx - 88, 220, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Prancing watercolor reindeer
    ctx.fillStyle = '#996441';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 16, 68, 34, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Neck & head
    ctx.beginPath();
    ctx.moveTo(cx + 38, cy - 8);
    ctx.lineTo(cx + 68, cy - 78);
    ctx.lineTo(cx + 108, cy - 70);
    ctx.quadraticCurveTo(cx + 114, cy - 54, cx + 90, cy - 48);
    ctx.lineTo(cx + 66, cy + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Antlers
    ctx.beginPath();
    ctx.moveTo(cx + 66, cy - 78);
    ctx.lineTo(cx + 52, cy - 122);
    ctx.lineTo(cx + 36, cy - 134);
    ctx.moveTo(cx + 58, cy - 102);
    ctx.lineTo(cx + 76, cy - 118);
    ctx.stroke();

    // Bounding legs
    ctx.beginPath();
    ctx.moveTo(cx - 48, cy + 28);
    ctx.lineTo(cx - 88, cy + 88);
    ctx.moveTo(cx - 28, cy + 34);
    ctx.lineTo(cx - 38, cy + 96);
    ctx.moveTo(cx + 38, cy + 28);
    ctx.lineTo(cx + 88, cy + 82);
    ctx.moveTo(cx + 22, cy + 34);
    ctx.lineTo(cx + 42, cy + 96);
    ctx.stroke();

    // Mail satchel + red nose
    ctx.fillStyle = '#b4352d';
    ctx.fillRect(cx - 24, cy - 14, 46, 36);
    ctx.strokeRect(cx - 24, cy - 14, 46, 36);
    ctx.beginPath();
    ctx.arc(cx + 106, cy - 64, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#7b251d';
    ctx.font = '700 32px Georgia, serif';
    ctx.fillText('REINDEER', w / 2, 548);
    ctx.fillStyle = '#3b2117';
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText('AIRMAIL EXPRESS', w / 2, 594);
  } else {
    // Edition 2: Hot Mulled Cider & Pies
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.85)';
    ctx.lineWidth = 6;
    for (const sx of [-28, 0, 28]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx, 290);
      ctx.bezierCurveTo(cx + sx - 16, 250, cx + sx + 18, 220, cx + sx - 4, 184);
      ctx.stroke();
    }

    ctx.strokeStyle = '#3b2117';
    ctx.lineWidth = 3.5;

    // Cinnamon stick
    ctx.fillStyle = '#7e4829';
    ctx.save();
    ctx.translate(cx + 34, 292);
    ctx.rotate(0.45);
    ctx.fillRect(-8, -42, 16, 76);
    ctx.strokeRect(-8, -42, 16, 76);
    ctx.restore();

    // Cozy copper/burgundy mug
    ctx.fillStyle = '#b44d31';
    ctx.beginPath();
    ctx.roundRect(cx - 72, 304, 144, 144, 14);
    ctx.fill();
    ctx.stroke();

    // Handle
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#b44d31';
    ctx.beginPath();
    ctx.arc(cx + 76, 376, 34, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#3b2117';

    // Creamy spiced foam top & holly sprig
    ctx.fillStyle = '#f8f2e4';
    ctx.beginPath();
    ctx.ellipse(cx, 306, 70, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2d5c3b';
    ctx.beginPath();
    ctx.ellipse(cx - 18, 404, 22, 10, -0.4, 0, Math.PI * 2);
    ctx.ellipse(cx + 18, 404, 22, 10, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c43a32';
    ctx.beginPath();
    ctx.arc(cx, 408, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#7b251d';
    ctx.font = '700 32px Georgia, serif';
    ctx.fillText('HOT MULLED', w / 2, 548);
    ctx.fillStyle = '#3b2117';
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText('CIDER & PIES', w / 2, 594);
  }

  applyPaperMottling(ctx, w, h, 2027 + editionIndex, 0.065);
}

export function drawSantaPosterCanvas(editionIndex: 0 | 1 | 2 = 0): HTMLCanvasElement {
  const { canvas } = makeCanvas(512, 680);
  paintSantaPosterCanvas(canvas, editionIndex);
  return canvas;
}

/**
 * 4. Exterior Watercolor Pine Tree Prop (for flanking left & right brick piers).
 */
export function drawOuterPineTreeCanvas(variant: 0 | 1): HTMLCanvasElement {
  const w = 480;
  const h = 768;
  const { canvas, ctx } = makeCanvas(w, h);
  const cx = w / 2;

  // Trunk
  ctx.fillStyle = '#6c432b';
  ctx.strokeStyle = '#3a2216';
  ctx.lineWidth = 4;
  ctx.fillRect(cx - 22, h - 135, 44, 110);
  ctx.strokeRect(cx - 22, h - 135, 44, 110);

  const tiers = variant === 0 ? 4 : 5;
  const topY = 54;
  const botY = h - 120;
  const rand = seededRand(variant === 0 ? 441 : 449);

  for (let i = tiers - 1; i >= 0; i--) {
    const t0 = i / tiers;
    const t1 = (i + 1.18) / tiers;
    const yTop = topY + (botY - topY) * t0 * 0.85;
    const yBot = topY + (botY - topY) * Math.min(1, t1);
    const halfW = 68 + i * 36;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, yTop);
    ctx.quadraticCurveTo(cx + halfW * 0.65, (yTop + yBot) * 0.55, cx + halfW, yBot);
    ctx.quadraticCurveTo(cx + halfW * 0.45, yBot + 16, cx, yBot + 6);
    ctx.quadraticCurveTo(cx - halfW * 0.45, yBot + 16, cx - halfW, yBot);
    ctx.quadraticCurveTo(cx - halfW * 0.65, (yTop + yBot) * 0.55, cx, yTop);
    ctx.closePath();

    const grad = ctx.createLinearGradient(cx - halfW, yTop, cx + halfW, yBot);
    grad.addColorStop(0, '#36683e');
    grad.addColorStop(0.55, '#295331');
    grad.addColorStop(1, '#1e3e25');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#2d1c14';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Sketchy pine needle hatches
    ctx.clip();
    ctx.strokeStyle = 'rgba(26, 36, 22, 0.35)';
    ctx.lineWidth = 2;
    for (let s = 0; s < 24; s++) {
      const sx = cx + (rand() - 0.5) * halfW * 1.6;
      const sy = yTop + rand() * (yBot - yTop);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (sx > cx ? 14 : -14), sy + 12);
      ctx.stroke();
    }

    // Soft snow puff dusted on top slope
    ctx.fillStyle = '#f2f0e8';
    ctx.beginPath();
    ctx.ellipse(cx - halfW * 0.28, yBot - 16, halfW * 0.34, 14, -0.25, 0, Math.PI * 2);
    ctx.ellipse(cx + halfW * 0.32, yBot - 14, halfW * 0.32, 13, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  applyPaperMottling(ctx, w, h, 450 + variant, 0.05);
  return canvas;
}

/**
 * 5. Right-side Watercolor Gift-Wrapping Counter & Stacked Parcels.
 */
export function drawRightGiftCounterCanvas(): HTMLCanvasElement {
  const w = 640;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);

  // Oak counter desk
  ctx.fillStyle = '#99653c';
  ctx.strokeStyle = '#3a2114';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(70, 230, 490, 240, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#7e502e';
  ctx.fillRect(92, 272, 446, 178);
  ctx.strokeRect(92, 272, 446, 178);

  // Tabletop overhang
  ctx.fillStyle = '#b47d4e';
  ctx.beginPath();
  ctx.roundRect(48, 206, 534, 34, 6);
  ctx.fill();
  ctx.stroke();

  // Stacked wrapped Christmas gifts on counter
  const drawBox = (x: number, y: number, bw: number, bh: number, boxCol: string, ribCol: string) => {
    ctx.fillStyle = boxCol;
    ctx.strokeStyle = '#3a2114';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(x, y, bw, bh, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ribCol;
    ctx.fillRect(x + bw * 0.44, y, bw * 0.12, bh);
    ctx.fillRect(x, y + bh * 0.42, bw, bh * 0.14);
  };

  drawBox(118, 108, 128, 98, '#9f362d', '#e4bc69');
  drawBox(144, 44, 78, 64, '#3e6d48', '#b83c32');
  drawBox(290, 124, 114, 82, '#c89e64', '#8e2d25');

  // Paper scroll / ribbon spool on right
  ctx.fillStyle = '#f3ebd8';
  ctx.beginPath();
  ctx.roundRect(448, 134, 62, 72, 10);
  ctx.fill();
  ctx.stroke();

  applyPaperMottling(ctx, w, h, 470, 0.05);
  return canvas;
}

/**
 * 6a. Fluttering Curling Red Watercolor Ribbon for Spectacles Rabbit Desk (12fps).
 */
export function drawDeskHandsRibbonCanvas(): HTMLCanvasElement {
  const w = 256;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);

  // Flowing red watercolor ribbon loop across desk paper
  ctx.strokeStyle = '#3a2114';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(28, 74);
  ctx.bezierCurveTo(78, 32, 134, 98, 178, 56);
  ctx.bezierCurveTo(202, 34, 224, 62, 232, 82);
  ctx.stroke();

  ctx.strokeStyle = '#b9362f';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(28, 74);
  ctx.bezierCurveTo(78, 32, 134, 98, 178, 56);
  ctx.bezierCurveTo(202, 34, 224, 62, 232, 82);
  ctx.stroke();

  return canvas;
}

/**
 * 6b. Hinged Rabbit Arm + Watercolor Kraft Parcel Cube for Ladder Rabbit (pivots at top-right shoulder).
 */
export function drawLadderArmParcelCanvas(): HTMLCanvasElement {
  const w = 320;
  const h = 320;
  const { canvas, ctx } = makeCanvas(w, h);

  // Shoulder pivot sits near (236, 224) -> arm reaches up-left toward parcel at (96, 98)
  ctx.strokeStyle = '#3a2114';
  ctx.lineWidth = 4;

  // Red-striped sleeve & white paw reaching up-left
  ctx.fillStyle = '#e7ccb8';
  ctx.beginPath();
  ctx.moveTo(234, 218);
  ctx.lineTo(148, 144);
  ctx.lineTo(132, 166);
  ctx.lineTo(212, 238);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#b94435';
  ctx.fillRect(172, 174, 42, 16);

  // Cute white paw grasping parcel
  ctx.fillStyle = '#faf6ee';
  ctx.beginPath();
  ctx.ellipse(134, 148, 20, 15, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 3D Isometric Kraft-Paper Gift Cube
  // Top diamond
  ctx.fillStyle = '#cfa776';
  ctx.beginPath();
  ctx.moveTo(96, 48);
  ctx.lineTo(150, 74);
  ctx.lineTo(96, 102);
  ctx.lineTo(42, 74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left face
  ctx.fillStyle = '#b68957';
  ctx.beginPath();
  ctx.moveTo(42, 74);
  ctx.lineTo(96, 102);
  ctx.lineTo(96, 164);
  ctx.lineTo(42, 134);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right face
  ctx.fillStyle = '#9b7043';
  ctx.beginPath();
  ctx.moveTo(96, 102);
  ctx.lineTo(150, 74);
  ctx.lineTo(150, 134);
  ctx.lineTo(96, 164);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Twine cross ties
  ctx.strokeStyle = '#532d1c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(69, 61);
  ctx.lineTo(123, 88);
  ctx.lineTo(123, 149);
  ctx.moveTo(123, 61);
  ctx.lineTo(69, 88);
  ctx.lineTo(69, 149);
  ctx.stroke();

  // Brass split-pin rivet dot at shoulder
  ctx.fillStyle = '#d4a652';
  ctx.beginPath();
  ctx.arc(224, 224, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  return canvas;
}

/**
 * 6c. Rotating Spoked Cast-Iron Printing Press Flywheel.
 */
export function drawPressFlywheelCanvas(): HTMLCanvasElement {
  const s = 320;
  const { canvas, ctx } = makeCanvas(s, s);
  const cx = s / 2;
  const cy = s / 2;

  // Solid warm parchment cardstock backing inside wheel so extruded disc never shows black holes
  ctx.fillStyle = '#ebe3d0';
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#312319';
  ctx.lineWidth = 4;

  // Spokes
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.strokeStyle = '#4e5d40';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 116, cy + Math.sin(a) * 116);
    ctx.stroke();

    ctx.strokeStyle = '#2d2118';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Outer rim
  ctx.strokeStyle = '#48573b';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#2d2118';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 129, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 107, 0, Math.PI * 2);
  ctx.stroke();

  // Brass center hub
  ctx.fillStyle = '#cf9e4c';
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  return canvas;
}

/**
 * 7. Watercolor Folded Paper Envelope (used both for flying stream and snow pocket).
 */
export function drawEnvelopeBodyCanvas(): HTMLCanvasElement {
  const w = 512;
  const h = 340;
  const { canvas, ctx } = makeCanvas(w, h);

  // Cream watercolor paper envelope body
  ctx.fillStyle = '#f3ede0';
  ctx.strokeStyle = '#3f271b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(12, 12, w - 24, h - 24, 6);
  ctx.fill();
  ctx.stroke();

  // Diagonal folded envelope back creases
  ctx.strokeStyle = 'rgba(63, 39, 27, 0.72)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(w * 0.5, h * 0.56);
  ctx.lineTo(w - 14, 14);
  ctx.moveTo(14, h - 14);
  ctx.lineTo(w * 0.40, h * 0.45);
  ctx.moveTo(w - 14, h - 14);
  ctx.lineTo(w * 0.60, h * 0.45);
  ctx.stroke();

  // Subtle watercolor shading inside lower fold
  ctx.fillStyle = 'rgba(204, 190, 168, 0.25)';
  ctx.beginPath();
  ctx.moveTo(14, h - 14);
  ctx.lineTo(w * 0.5, h * 0.48);
  ctx.lineTo(w - 14, h - 14);
  ctx.closePath();
  ctx.fill();

  applyPaperMottling(ctx, w, h, 801, 0.055);
  return canvas;
}

/**
 * 7b. Hinged Triangular Envelope Flap (top edge sits at y = 0 for clean hinge rotation).
 */
export function paintEnvelopeFlapCanvas(
  canvas: HTMLCanvasElement,
  sealColor = '#a42d26',
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.beginPath();
  ctx.moveTo(12, 8);
  ctx.lineTo(w - 12, 8);
  ctx.lineTo(w * 0.5, h - 18);
  ctx.closePath();

  ctx.fillStyle = '#f6f0e4';
  ctx.fill();
  ctx.strokeStyle = '#3f271b';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Embossed wax seal at tip of flap with tiny raised star impression
  ctx.fillStyle = sealColor;
  ctx.beginPath();
  ctx.arc(w * 0.5, h - 52, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 20, 14, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 248, 232, 0.45)';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? 8.5 : 3.5;
    const x = w * 0.5 + Math.cos(a) * r;
    const y = h - 52 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  applyPaperMottling(ctx, w, h, 802, 0.05);
}

export function drawEnvelopeFlapCanvas(sealColor = '#a42d26'): HTMLCanvasElement {
  const { canvas } = makeCanvas(512, 210);
  paintEnvelopeFlapCanvas(canvas, sealColor);
  return canvas;
}

function drawCardMotifIllustration(
  ctx: CanvasRenderingContext2D,
  motif: CardMotif,
  cx: number,
  cy: number,
  scale: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  if (motif === 'holly') {
    ctx.fillStyle = '#2d5c3b';
    ctx.beginPath();
    ctx.ellipse(-24, 0, 24, 11, -0.35, 0, Math.PI * 2);
    ctx.ellipse(24, 0, 24, 11, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b13028';
    ctx.beginPath();
    ctx.arc(0, 4, 8, 0, Math.PI * 2);
    ctx.arc(-9, 12, 6, 0, Math.PI * 2);
    ctx.arc(9, 12, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (motif === 'robin') {
    // Pine twig
    ctx.strokeStyle = '#4b2d1b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-40, 22);
    ctx.lineTo(42, 16);
    ctx.stroke();
    // Plump robin body
    ctx.fillStyle = '#7b583e';
    ctx.strokeStyle = '#3b2117';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 18, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Wing & tail
    ctx.beginPath();
    ctx.moveTo(-18, 4);
    ctx.lineTo(-42, 12);
    ctx.lineTo(-22, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Red breast
    ctx.fillStyle = '#cc4836';
    ctx.beginPath();
    ctx.ellipse(10, 2, 12, 13, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Beak & eye
    ctx.fillStyle = '#3b2117';
    ctx.beginPath();
    ctx.arc(16, -6, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d49a45';
    ctx.beginPath();
    ctx.moveTo(22, -5);
    ctx.lineTo(32, -2);
    ctx.lineTo(22, 1);
    ctx.closePath();
    ctx.fill();
  } else if (motif === 'star') {
    ctx.fillStyle = '#e5b85c';
    ctx.strokeStyle = '#4f2c1f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 - Math.PI / 2;
      const r = i % 2 === 0 ? (i % 4 === 0 ? 28 : 19) : 8;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Festive crimson sleigh motif
    ctx.strokeStyle = '#c89b44';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-34, 18);
    ctx.lineTo(24, 18);
    ctx.bezierCurveTo(38, 18, 40, 2, 28, 2);
    ctx.stroke();

    ctx.fillStyle = '#b13028';
    ctx.strokeStyle = '#3f2117';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-34, -10);
    ctx.quadraticCurveTo(-22, 12, 0, 12);
    ctx.quadraticCurveTo(20, 12, 28, -4);
    ctx.lineTo(14, 12);
    ctx.lineTo(-26, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function wrapCenteredLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * 7c. Dynamic Custom Letterpress Holiday Greeting Card (supports 3D mesh & 1200x780 PNG export).
 */
export function paintGreetingCardCanvas(
  canvas: HTMLCanvasElement,
  config: CardConfig = DEFAULT_CARD_CONFIG,
): void {
  const w = canvas.width;
  const h = canvas.height;
  const s = w / 768;
  const ctx = canvas.getContext('2d')!;

  // Thick cream cardstock
  ctx.fillStyle = '#faf6ed';
  ctx.fillRect(0, 0, w, h);

  // Soft winter pale-blue & warm hearth watercolor washes
  const wash1 = ctx.createRadialGradient(w * 0.22, h * 0.28, 20 * s, w * 0.22, h * 0.28, 260 * s);
  wash1.addColorStop(0, 'rgba(176, 194, 218, 0.34)');
  wash1.addColorStop(1, 'rgba(176, 194, 218, 0)');
  ctx.fillStyle = wash1;
  ctx.fillRect(0, 0, w, h);

  const wash2 = ctx.createRadialGradient(w * 0.78, h * 0.68, 20 * s, w * 0.78, h * 0.68, 240 * s);
  wash2.addColorStop(0, 'rgba(218, 190, 160, 0.26)');
  wash2.addColorStop(1, 'rgba(218, 190, 160, 0)');
  ctx.fillStyle = wash2;
  ctx.fillRect(0, 0, w, h);

  // Delicate double ink border
  ctx.strokeStyle = '#4f2c1f';
  ctx.lineWidth = 4 * s;
  ctx.strokeRect(22 * s, 22 * s, w - 44 * s, h - 44 * s);
  ctx.strokeStyle = 'rgba(145, 42, 34, 0.45)';
  ctx.lineWidth = 2 * s;
  ctx.strokeRect(34 * s, 34 * s, w - 68 * s, h - 68 * s);

  // Watercolor motif at top center
  drawCardMotifIllustration(ctx, config.motif, w / 2, 102 * s, s);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const hasRecipient = config.recipient.trim().length > 0;
  if (hasRecipient) {
    ctx.fillStyle = '#731f1a';
    ctx.font = `700 ${Math.round(38 * s)}px Georgia, "Palatino Linotype", serif`;
    ctx.fillText(`For ${config.recipient.trim()}`, w / 2, 178 * s, w - 120 * s);
  } else {
    ctx.fillStyle = '#731f1a';
    ctx.font = `700 ${Math.round(46 * s)}px Georgia, "Palatino Linotype", serif`;
    ctx.fillText('CHRISTMAS POP-UP', w / 2, 186 * s);
  }

  // Wrapped custom holiday message
  ctx.fillStyle = '#3e2318';
  const msgFontSize = config.message.length > 52 ? 25 * s : 32 * s;
  ctx.font = `italic ${Math.round(msgFontSize)}px Georgia, "Palatino Linotype", serif`;
  const lines = wrapCenteredLines(ctx, config.message || DEFAULT_CARD_CONFIG.message, w - 140 * s, 3);
  const lineH = msgFontSize * 1.32;
  const msgStartY = (lines.length > 1 ? 256 : 268) * s;
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], w / 2, msgStartY + i * lineH);
  }

  // Footer signature
  ctx.fillStyle = 'rgba(79, 44, 31, 0.78)';
  ctx.font = `600 ${Math.round(20 * s)}px Georgia, serif`;
  const senderLabel = config.sender.trim() || DEFAULT_CARD_CONFIG.sender;
  ctx.fillText(senderLabel.toUpperCase(), w / 2, 392 * s, w - 160 * s);

  // Collector Master Printer Gold Rosette Seal (unlocked at 7/7 secrets!)
  if (config.collectorSealUnlocked) {
    ctx.save();
    ctx.translate(w - 108 * s, h - 98 * s);
    ctx.fillStyle = '#d3a244';
    ctx.strokeStyle = '#6d4713';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      const r = (i % 2 === 0 ? 34 : 29) * s;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff5d9';
    ctx.font = `700 ${Math.round(10 * s)}px Georgia, serif`;
    ctx.fillText('MASTER', 0, -6 * s);
    ctx.fillText('7 / 7', 0, 8 * s);
    ctx.restore();
  }

  applyPaperMottling(ctx, w, h, 803, 0.05);
}

export function drawGreetingCardCanvas(config: CardConfig = DEFAULT_CARD_CONFIG): HTMLCanvasElement {
  const { canvas } = makeCanvas(768, 480);
  paintGreetingCardCanvas(canvas, config);
  return canvas;
}

/**
 * 9a. Cozy Attic Dormer Paper Silhouettes (Spectacled Owl & Sleepy Cat).
 */
export function drawAtticSilhouetteCanvas(kind: 'owl' | 'cat'): HTMLCanvasElement {
  const s = 256;
  const { canvas, ctx } = makeCanvas(s, s);
  const cx = s / 2;

  ctx.fillStyle = '#332018';
  ctx.strokeStyle = '#f5ebd6';
  ctx.lineWidth = 4;

  if (kind === 'owl') {
    // Perched spectacled snowy owl silhouette
    ctx.beginPath();
    ctx.ellipse(cx, 160, 48, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Ear tufts
    ctx.beginPath();
    ctx.moveTo(cx - 38, 114);
    ctx.lineTo(cx - 50, 82);
    ctx.lineTo(cx - 18, 102);
    ctx.moveTo(cx + 38, 114);
    ctx.lineTo(cx + 50, 82);
    ctx.lineTo(cx + 18, 102);
    ctx.fill();
    // Big glowing amber glasses eyes
    ctx.fillStyle = '#ffd573';
    ctx.beginPath();
    ctx.arc(cx - 16, 132, 11, 0, Math.PI * 2);
    ctx.arc(cx + 16, 132, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#21140f';
    ctx.beginPath();
    ctx.arc(cx - 16, 132, 4.5, 0, Math.PI * 2);
    ctx.arc(cx + 16, 132, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Curled sleepy cat silhouette with upright ears & curling tail
    ctx.beginPath();
    ctx.ellipse(cx + 6, 182, 56, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - 28, 146, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 48, 130);
    ctx.lineTo(cx - 52, 98);
    ctx.lineTo(cx - 30, 120);
    ctx.moveTo(cx - 22, 120);
    ctx.lineTo(cx - 6, 98);
    ctx.lineTo(cx - 4, 132);
    ctx.fill();
    // Tail curl
    ctx.strokeStyle = '#332018';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 56, 188);
    ctx.quadraticCurveTo(cx + 88, 148, cx + 60, 126);
    ctx.stroke();
    // Tiny warm eyes
    ctx.fillStyle = '#ffd573';
    ctx.beginPath();
    ctx.arc(cx - 36, 144, 3.8, 0, Math.PI * 2);
    ctx.arc(cx - 20, 144, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

/**
 * 9b. Watercolor Hanging Crescent Moon & Folk Paper Stars for Interactive Sky.
 */
export function drawSkyMoonCanvas(): HTMLCanvasElement {
  const s = 384;
  const { canvas, ctx } = makeCanvas(s, s);
  const cx = s * 0.56;
  const cy = s * 0.54;
  const rOuter = 112;
  const innerCx = cx + 52;
  const innerCy = cy - 8;
  const rInner = 96;

  // Hanging craft thread
  ctx.strokeStyle = 'rgba(246, 240, 224, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 26, 0);
  ctx.lineTo(cx - 26, cy - rOuter + 14);
  ctx.stroke();

  const startAngle = -0.44 * Math.PI;
  const endAngle = 0.48 * Math.PI;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, startAngle, endAngle, true);
  const bx = cx + Math.cos(endAngle) * rOuter;
  const by = cy + Math.sin(endAngle) * rOuter;
  const tx = cx + Math.cos(startAngle) * rOuter;
  const ty = cy + Math.sin(startAngle) * rOuter;
  ctx.arc(
    innerCx,
    innerCy,
    rInner,
    Math.atan2(by - innerCy, bx - innerCx),
    Math.atan2(ty - innerCy, tx - innerCx),
    false,
  );
  ctx.closePath();

  const grad = ctx.createLinearGradient(90, 90, 270, 320);
  grad.addColorStop(0, '#fff7dc');
  grad.addColorStop(1, '#e6c889');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#533c1c';
  ctx.lineWidth = 3;
  ctx.stroke();

  applyPaperMottling(ctx, s, s, 951, 0.05);
  return canvas;
}

export function drawSkyPaperStarCanvas(): HTMLCanvasElement {
  const s = 192;
  const { canvas, ctx } = makeCanvas(s, s);
  const cx = s / 2;
  const cy = s / 2;

  ctx.strokeStyle = 'rgba(246, 240, 224, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, cy - 64);
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const r = i % 2 === 0 ? (i % 4 === 0 ? 68 : 48) : 22;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffe5a3';
  ctx.fill();
  ctx.strokeStyle = '#533c1c';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  return canvas;
}

/**
 * 9c. Flying Watercolor Santa Sleigh & Reindeer Cameo (for Postbox / Moon / 7-7 Finale).
 */
export function drawSkySantaSleighCanvas(): HTMLCanvasElement {
  const w = 768;
  const h = 320;
  const { canvas, ctx } = makeCanvas(w, h);

  // Gold reins
  ctx.strokeStyle = '#e6bd62';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(220, 185);
  ctx.quadraticCurveTo(370, 212, 590, 152);
  ctx.stroke();

  // Crimson watercolor sleigh
  ctx.fillStyle = '#b4352d';
  ctx.strokeStyle = '#3b2117';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(56, 150);
  ctx.quadraticCurveTo(86, 218, 154, 222);
  ctx.quadraticCurveTo(212, 222, 232, 174);
  ctx.lineTo(192, 186);
  ctx.quadraticCurveTo(140, 188, 92, 146);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold runner
  ctx.strokeStyle = '#e4b85e';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(70, 246);
  ctx.lineTo(220, 246);
  ctx.bezierCurveTo(256, 246, 260, 214, 236, 208);
  ctx.stroke();

  // Tiny Santa waving in sleigh
  ctx.fillStyle = '#b4352d';
  ctx.strokeStyle = '#3b2117';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(134, 154, 24, Math.PI, 0);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f8f4ea';
  ctx.beginPath();
  ctx.arc(134, 128, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#b4352d';
  ctx.beginPath();
  ctx.moveTo(120, 120);
  ctx.lineTo(136, 94);
  ctx.lineTo(148, 120);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Two prancing watercolor reindeer connected cleanly by gold harness
  const drawDeer = (ox: number, oy: number, lead: boolean) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.fillStyle = '#8b5739';
    ctx.strokeStyle = '#3b2117';
    ctx.lineWidth = 3.5;

    ctx.beginPath();
    ctx.ellipse(0, 0, 40, 20, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Neck & head
    ctx.beginPath();
    ctx.moveTo(22, -6);
    ctx.lineTo(42, -44);
    ctx.lineTo(66, -40);
    ctx.quadraticCurveTo(70, -30, 56, -24);
    ctx.lineTo(36, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Antlers
    ctx.beginPath();
    ctx.moveTo(42, -44);
    ctx.lineTo(36, -72);
    ctx.moveTo(39, -58);
    ctx.lineTo(52, -66);
    ctx.stroke();

    // Bounding legs
    ctx.beginPath();
    ctx.moveTo(-28, 12);
    ctx.lineTo(-56, 44);
    ctx.moveTo(24, 10);
    ctx.lineTo(56, 42);
    ctx.stroke();

    if (lead) {
      ctx.fillStyle = '#d93f32';
      ctx.beginPath();
      ctx.arc(68, -36, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  drawDeer(410, 174, false);
  drawDeer(590, 156, true);

  applyPaperMottling(ctx, w, h, 962, 0.05);
  return canvas;
}

/**
 * 9d. Mini Wrapped Watercolor Parcel Props (spawned beside Bunny Desk on click).
 */
export function drawMiniParcelCanvas(variant: 0 | 1 | 2): HTMLCanvasElement {
  const s = 192;
  const { canvas, ctx } = makeCanvas(s, s);

  const schemes = [
    { top: '#b83c33', left: '#982c25', right: '#7b221c', rib: '#e7bd66' },
    { top: '#3c6e49', left: '#2c5537', right: '#21422a', rib: '#c43a32' },
    { top: '#d2aa77', left: '#b68c58', right: '#9a7243', rib: '#8d2a23' },
  ];
  const pal = schemes[variant];
  const cx = s / 2;

  ctx.strokeStyle = '#3a2114';
  ctx.lineWidth = 4;

  // Top diamond
  ctx.fillStyle = pal.top;
  ctx.beginPath();
  ctx.moveTo(cx, 38);
  ctx.lineTo(cx + 56, 66);
  ctx.lineTo(cx, 96);
  ctx.lineTo(cx - 56, 66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left face
  ctx.fillStyle = pal.left;
  ctx.beginPath();
  ctx.moveTo(cx - 56, 66);
  ctx.lineTo(cx, 96);
  ctx.lineTo(cx, 158);
  ctx.lineTo(cx - 56, 128);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right face
  ctx.fillStyle = pal.right;
  ctx.beginPath();
  ctx.moveTo(cx, 96);
  ctx.lineTo(cx + 56, 66);
  ctx.lineTo(cx + 56, 128);
  ctx.lineTo(cx, 158);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ribbon bands & bow
  ctx.strokeStyle = pal.rib;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(cx - 28, 52);
  ctx.lineTo(cx + 28, 81);
  ctx.lineTo(cx + 28, 143);
  ctx.moveTo(cx + 28, 52);
  ctx.lineTo(cx - 28, 81);
  ctx.lineTo(cx - 28, 143);
  ctx.stroke();

  ctx.fillStyle = pal.rib;
  ctx.beginPath();
  ctx.ellipse(cx - 12, 58, 12, 7, -0.4, 0, Math.PI * 2);
  ctx.ellipse(cx + 12, 58, 12, 7, 0.4, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

/**
 * 10. Archway Watercolor Cheer Garland (12-bulb diegetic progress bar).
 */
export function drawArchGarlandCanvas(): HTMLCanvasElement {
  const w = 1024;
  const h = 420;
  const { canvas, ctx } = makeCanvas(w, h);

  const cx = w / 2;
  const rx = w * 0.46;
  const ry = h * 0.72;
  const cy = h * 0.86;
  const rand = seededRand(20261209);

  // Scalloped pine boughs following the arch arc
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = Math.PI - t * Math.PI;
    const x = cx + Math.cos(a) * rx;
    const y = cy - Math.sin(a) * ry;

    for (let j = 0; j < 4; j++) {
      const ox = x + (rand() - 0.5) * 32;
      const oy = y + (rand() - 0.5) * 26;
      const angle = a + Math.PI * 0.5 + (rand() - 0.5) * 0.9;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(angle);
      ctx.fillStyle = j % 2 === 0 ? '#2b5837' : '#3a6d45';
      ctx.strokeStyle = '#241711';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22 + rand() * 8, 9 + rand() * 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (i % 4 === 2) {
      // Cluster of crimson winter berries
      ctx.fillStyle = '#9c2d25';
      ctx.strokeStyle = '#3a2115';
      ctx.lineWidth = 1.6;
      for (const [dx, dy] of [[-5, -3], [5, -1], [0, 5]]) {
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // Crimson bow ties at left & right arch springings
  for (const bx of [cx - rx, cx + rx]) {
    ctx.fillStyle = '#8c2a23';
    ctx.strokeStyle = '#3a2115';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(bx - 16, cy - 10, 18, 9, -0.35, 0, Math.PI * 2);
    ctx.ellipse(bx + 16, cy - 10, 18, 9, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  applyPaperMottling(ctx, w, h, 988, 0.04);
  return canvas;
}

/**
 * 11. Diegetic Bunny Proof Card held up by the Spectacles Rabbit during Moment V.
 */
export function paintBunnyProofCanvas(
  canvas: HTMLCanvasElement,
  config: CardConfig = DEFAULT_CARD_CONFIG,
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f5efe2';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.strokeStyle = 'rgba(58, 33, 21, 0.38)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  drawCardMotifIllustration(ctx, config.motif, w / 2, 76, 0.72);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8c2a23';
  ctx.font = '700 28px Georgia, serif';
  const headline = config.recipient.trim()
    ? `For ${config.recipient.trim()}`
    : "THE SCRIBE'S PROOF";
  ctx.fillText(headline, w / 2, 138, w - 80);

  ctx.fillStyle = '#3a2115';
  ctx.font = 'italic 22px Georgia, serif';
  const lines = wrapCenteredLines(
    ctx,
    config.message || DEFAULT_CARD_CONFIG.message,
    w - 92,
    2,
  );
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], w / 2, 196 + i * 30);
  }

  ctx.fillStyle = 'rgba(58, 33, 21, 0.7)';
  ctx.font = '600 15px Georgia, serif';
  ctx.fillText((config.sender || DEFAULT_CARD_CONFIG.sender).toUpperCase(), w / 2, 286, w - 90);

  applyPaperMottling(ctx, w, h, 994, 0.045);
}

/**
 * 8. Deep Midnight Winter Sky Backdrop (#050b1b -> #101d3c) with soft stars.
 */
export function drawNightSkyBackdropCanvas(): HTMLCanvasElement {
  const w = 1536;
  const h = 1024;
  const { canvas, ctx } = makeCanvas(w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#040918');
  grad.addColorStop(0.58, '#08122b');
  grad.addColorStop(1, '#152548');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const rand = seededRand(7721);
  for (let i = 0; i < 160; i++) {
    const x = rand() * w;
    const y = rand() * h * 0.78;
    const r = 0.7 + rand() * 1.8;
    ctx.fillStyle = `rgba(246, 240, 224, ${0.18 + rand() * 0.55})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  applyPaperMottling(ctx, w, h, 909, 0.035);
  return canvas;
}
