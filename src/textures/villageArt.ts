import { applyPaperMottling } from './paperTextures';
import {
  ALL_MOMENTS_MASK,
  DEFAULT_CARD_CONFIG,
  getRecipientInitial,
  type CardConfig,
  type CardMotif,
} from '../state/cardCustomization';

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
 * Shared snow-dusted crimson & antique-gold window bauble illustration.
 * Used BOTH for the single personalised 3D shopfront window ornament in the world
 * AND as the matching recipient motif painted onto their postcard!
 */
export function drawSnowDustedOrnamentGraphic(
  ctx: CanvasRenderingContext2D,
  initial: string,
  cx: number,
  cy: number,
  radius: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Pine sprig & brass hanging ring above ornament
  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = Math.max(1.5, radius * 0.06);
  ctx.beginPath();
  ctx.moveTo(0, -radius * 1.55);
  ctx.lineTo(0, -radius * 1.12);
  ctx.stroke();

  // Frosted evergreen needles
  ctx.fillStyle = '#2d5b3a';
  for (const ang of [-0.65, -0.32, 0.32, 0.65]) {
    ctx.save();
    ctx.translate(0, -radius * 1.32);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.44, radius * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Brass scalloped cap
  ctx.fillStyle = '#cfa048';
  ctx.beginPath();
  ctx.roundRect(-radius * 0.24, -radius * 1.16, radius * 0.48, radius * 0.22, radius * 0.06);
  ctx.fill();
  ctx.stroke();

  // Crimson berry glass/paper bauble body
  const baubleGrad = ctx.createRadialGradient(
    -radius * 0.28,
    -radius * 0.28,
    radius * 0.1,
    0,
    0,
    radius,
  );
  baubleGrad.addColorStop(0, '#c2463a');
  baubleGrad.addColorStop(0.65, '#8e2820');
  baubleGrad.addColorStop(1, '#611914');
  ctx.fillStyle = baubleGrad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = Math.max(1.8, radius * 0.07);
  ctx.stroke();

  // Delicate gold equator filigree ring
  ctx.strokeStyle = 'rgba(238, 204, 128, 0.72)';
  ctx.lineWidth = Math.max(1.2, radius * 0.045);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  // Soft snow-dusting cap settled across top shoulder of ornament
  ctx.fillStyle = '#f3f4f8';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.98, -Math.PI * 0.84, -Math.PI * 0.16, false);
  ctx.bezierCurveTo(
    radius * 0.55,
    -radius * 0.46,
    radius * 0.15,
    -radius * 0.68,
    -radius * 0.12,
    -radius * 0.54,
  );
  ctx.bezierCurveTo(
    -radius * 0.42,
    -radius * 0.42,
    -radius * 0.68,
    -radius * 0.62,
    -radius * 0.86,
    -radius * 0.48,
  );
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = Math.max(1.2, radius * 0.045);
  ctx.stroke();

  // Recipient monogram initial (or 8-point gold Winterlight star when blank)
  if (initial) {
    ctx.fillStyle = '#f8f1df';
    ctx.font = `600 ${Math.round(radius * 1.06)}px "Cormorant Garamond", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initial, 0, radius * 0.08);
  } else {
    ctx.fillStyle = '#f2d28b';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 - Math.PI / 2;
      const r = i % 2 === 0 ? (i % 4 === 0 ? radius * 0.44 : radius * 0.3) : radius * 0.13;
      const px = Math.cos(a) * r;
      const py = radius * 0.06 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Paints the 3D snow-dusted shopfront window ornament cutout canvas.
 */
export function paintPersonalOrnamentCanvas(
  canvas: HTMLCanvasElement,
  recipient: string,
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const initial = getRecipientInitial(recipient);
  drawSnowDustedOrnamentGraphic(ctx, initial, w * 0.5, h * 0.58, w * 0.32);
  applyPaperMottling(ctx, w, h, 3091, 0.04);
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
    ctx.strokeStyle = '#3a2115';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(-26, 0, 25, 11, -0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(26, 0, 25, 11, 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b13028';
    for (const [bx, by, br] of [
      [0, 3, 8],
      [-10, 11, 6.2],
      [10, 11, 6.2],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (motif === 'robin') {
    ctx.strokeStyle = '#4b2d1b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-40, 22);
    ctx.lineTo(42, 16);
    ctx.stroke();

    ctx.fillStyle = '#7b583e';
    ctx.strokeStyle = '#3b2117';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 18, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-18, 4);
    ctx.lineTo(-42, 12);
    ctx.lineTo(-22, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#cc4836';
    ctx.beginPath();
    ctx.ellipse(10, 2, 12, 13, 0.2, 0, Math.PI * 2);
    ctx.fill();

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
 * Shared progressive letterpress postcard renderer!
 * - On the press bed (`isLiveBedProof = true`), layers appear piece-by-piece as each Moment (I..XII)
 *   is found (`unlockedMask` bits 0..11): stamp, ink, border, illustration, wax seal, name, postmark, etc.
 * - For the Finale card / Save PNG (`isLiveBedProof = false`), renders the complete finished 12-pass card!
 */
export function paintProgressivePostcardCanvas(
  canvas: HTMLCanvasElement,
  config: CardConfig = DEFAULT_CARD_CONFIG,
  isLiveBedProof = false,
): void {
  const w = canvas.width;
  const h = canvas.height;
  const s = w / 768;
  const ctx = canvas.getContext('2d')!;
  const mask = isLiveBedProof ? config.unlockedMask : ALL_MOMENTS_MASK;
  const hasBit = (bit: number) => ((mask >> bit) & 1) === 1;

  // Base cotton paper sheet
  ctx.fillStyle = '#faf5ea';
  ctx.fillRect(0, 0, w, h);

  // Subtle pencil guide crosshairs when still on press bed before completion
  if (isLiveBedProof && mask !== ALL_MOMENTS_MASK) {
    ctx.save();
    ctx.strokeStyle = 'rgba(58, 33, 21, 0.14)';
    ctx.lineWidth = 1.2 * s;
    ctx.setLineDash([6 * s, 6 * s]);
    ctx.strokeRect(36 * s, 36 * s, w - 72 * s, h - 72 * s);
    ctx.restore();
  }

  // Piece VII (bit 6): Second-colour watercolour pigment wash
  if (hasBit(6)) {
    const wash1 = ctx.createRadialGradient(
      w * 0.22,
      h * 0.28,
      18 * s,
      w * 0.22,
      h * 0.28,
      255 * s,
    );
    wash1.addColorStop(0, 'rgba(176, 196, 220, 0.34)');
    wash1.addColorStop(1, 'rgba(176, 196, 220, 0)');
    ctx.fillStyle = wash1;
    ctx.fillRect(0, 0, w, h);

    const wash2 = ctx.createRadialGradient(
      w * 0.78,
      h * 0.7,
      18 * s,
      w * 0.78,
      h * 0.7,
      240 * s,
    );
    wash2.addColorStop(0, 'rgba(220, 190, 156, 0.28)');
    wash2.addColorStop(1, 'rgba(220, 190, 156, 0)');
    ctx.fillStyle = wash2;
    ctx.fillRect(0, 0, w, h);
  }

  // Piece I (bit 0): Press-bed registration crop ticks (live bed proof only)
  if (isLiveBedProof && hasBit(0)) {
    ctx.save();
    ctx.strokeStyle = 'rgba(58, 33, 21, 0.45)';
    ctx.lineWidth = 1.6 * s;
    const m = 16 * s;
    const len = 14 * s;
    for (const [cx, cy, dx, dy] of [
      [m, m, 1, 1],
      [w - m, m, -1, 1],
      [m, h - m, 1, -1],
      [w - m, h - m, -1, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * len, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Piece VI (bit 5): Double ornate letterpress border
  if (hasBit(5)) {
    ctx.strokeStyle = '#4a291c';
    ctx.lineWidth = 3.8 * s;
    ctx.strokeRect(24 * s, 24 * s, w - 48 * s, h - 48 * s);
    ctx.strokeStyle = 'rgba(140, 42, 35, 0.52)';
    ctx.lineWidth = 1.8 * s;
    ctx.strokeRect(35 * s, 35 * s, w - 70 * s, h - 70 * s);
  }

  // Piece IX (bit 8): Antique gold corner star filigree
  if (hasBit(8)) {
    ctx.fillStyle = '#c89b44';
    for (const [fx, fy] of [
      [48 * s, 48 * s],
      [w - 48 * s, 48 * s],
      [48 * s, h - 48 * s],
      [w - 48 * s, h - 48 * s],
    ]) {
      ctx.beginPath();
      ctx.arc(fx, fy, 4.2 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Piece X (bit 9): Perforated Holiday Penny Postage Stamp (upper-right)
  if (hasBit(9)) {
    ctx.save();
    const sx = w - 122 * s;
    const sy = 52 * s;
    const sw = 66 * s;
    const sh = 78 * s;
    ctx.fillStyle = '#f3ead7';
    ctx.strokeStyle = '#3a2115';
    ctx.lineWidth = 1.8 * s;
    ctx.setLineDash([3.5 * s, 2.5 * s]);
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.setLineDash([]);

    ctx.fillStyle = '#8c2a23';
    ctx.fillRect(sx + 6 * s, sy + 6 * s, sw - 12 * s, sh - 12 * s);

    ctx.fillStyle = '#f6efe0';
    ctx.font = `600 ${Math.round(11 * s)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('1d', sx + sw * 0.5, sy + 20 * s);
    ctx.beginPath();
    ctx.arc(sx + sw * 0.5, sy + 43 * s, 11 * s, 0, Math.PI * 2);
    ctx.strokeStyle = '#f6efe0';
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();
    ctx.font = `600 ${Math.round(8 * s)}px Georgia, serif`;
    ctx.fillText('LONDON', sx + sw * 0.5, sy + sh - 11 * s);
    ctx.restore();
  }

  // Piece IV (bit 3): Circular King's Road Postmark & Wavy Cancel Lines
  if (hasBit(3)) {
    ctx.save();
    const px = w - 132 * s;
    const py = 96 * s;
    ctx.strokeStyle = 'rgba(58, 33, 21, 0.62)';
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.arc(px, py, 26 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, 21 * s, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(58, 33, 21, 0.72)';
    ctx.font = `600 ${Math.round(7.5 * s)}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText("KING'S RD", px, py - 5 * s);
    ctx.fillText('25 DEC', px, py + 6 * s);

    if (config.editionMark === 'christmasDay') {
      ctx.fillStyle = '#8c2a23';
      ctx.font = `600 ${Math.round(7 * s)}px Inter, sans-serif`;
      ctx.fillText('CHRISTMAS DAY · 25 DEC', px, py + 36 * s);
    }

    for (let wy = -10; wy <= 10; wy += 10) {
      ctx.beginPath();
      ctx.moveTo(px + 24 * s, py + wy * s);
      ctx.bezierCurveTo(
        px + 42 * s,
        py + (wy - 5) * s,
        px + 54 * s,
        py + (wy + 5) * s,
        px + 72 * s,
        py + wy * s,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  // Piece VIII (bit 7): Central Watercolour Motif + Recipient's Personalised Ornament Motif!
  const initial = getRecipientInitial(config.recipient);
  if (hasBit(7)) {
    drawCardMotifIllustration(ctx, config.motif, w / 2, 102 * s, s);
    // Matching snow-dusted crimson ornament motif in upper-left!
    drawSnowDustedOrnamentGraphic(ctx, initial, 94 * s, 98 * s, 26 * s);
  } else if (initial) {
    // Even early in proofing, once recipient is named, faint sketch of their ornament appears
    ctx.save();
    ctx.globalAlpha = 0.85;
    drawSnowDustedOrnamentGraphic(ctx, initial, 94 * s, 98 * s, 24 * s);
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (config.isReply) {
    ctx.fillStyle = '#8c2a23';
    ctx.font = `600 ${Math.round(11 * s)}px Inter, sans-serif`;
    ctx.fillText('IN REPLY', w / 2, 148 * s);
  }

  // Piece II (bit 1): Recipient Name / Salutation
  if (hasBit(1) || config.recipient.trim().length > 0) {
    const hasRecipient = config.recipient.trim().length > 0;
    ctx.fillStyle = hasBit(6) ? '#7a221c' : '#3a2115';
    if (hasRecipient) {
      ctx.font = `700 ${Math.round(38 * s)}px "Cormorant Garamond", Georgia, serif`;
      ctx.fillText(`For ${config.recipient.trim()}`, w / 2, 180 * s, w - 210 * s);
    } else {
      ctx.font = `700 ${Math.round(36 * s)}px "Cormorant Garamond", Georgia, serif`;
      ctx.fillText('WINTERLIGHT GREETINGS', w / 2, 180 * s, w - 210 * s);
    }
  }

  // Piece III (bit 2): Sepia Key-Plate Rules & Sender Imprint
  if (hasBit(2)) {
    ctx.strokeStyle = 'rgba(58, 33, 21, 0.35)';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(w * 0.3, 214 * s);
    ctx.lineTo(w * 0.7, 214 * s);
    ctx.moveTo(w * 0.26, 362 * s);
    ctx.lineTo(w * 0.74, 362 * s);
    ctx.stroke();

    ctx.fillStyle = 'rgba(58, 33, 21, 0.78)';
    ctx.font = `600 ${Math.round(17 * s)}px Georgia, serif`;
    const senderLabel = config.sender.trim() || DEFAULT_CARD_CONFIG.sender;
    ctx.fillText(senderLabel.toUpperCase(), w / 2, 392 * s, w - 220 * s);
  }

  // Piece V (bit 4): Handwritten / Italic Holiday Greeting
  if (hasBit(4)) {
    ctx.fillStyle = '#3a2115';
    const msgText = config.message.trim() || DEFAULT_CARD_CONFIG.message;
    const msgFontSize = msgText.length > 56 ? 25 * s : 31 * s;
    ctx.font = `italic ${Math.round(msgFontSize)}px "Cormorant Garamond", Georgia, serif`;
    const lines = wrapCenteredLines(ctx, msgText, w - 168 * s, 3);
    const lineH = msgFontSize * 1.3;
    const startY = (lines.length === 3 ? 250 : lines.length === 2 ? 264 : 282) * s;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], w / 2, startY + i * lineH);
    }
  }

  // Piece XI (bit 10): Embossed Wax Seal Rosette (lower-right)
  if (hasBit(10)) {
    ctx.save();
    ctx.translate(w - 96 * s, h - 92 * s);
    ctx.fillStyle = config.sealColor;
    ctx.strokeStyle = 'rgba(36, 16, 12, 0.45)';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 29 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 244, 224, 0.38)';
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 22 * s, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 246, 228, 0.82)';
    ctx.font = `700 ${Math.round(16 * s)}px Georgia, serif`;
    ctx.fillText(initial || 'W', 0, 1 * s);
    ctx.restore();
  }

  // Piece XII (bit 11): Master Printer Gold Foil Colophon Seal (lower-left)
  if (hasBit(11) || config.collectorSealUnlocked) {
    ctx.save();
    ctx.translate(96 * s, h - 92 * s);
    ctx.fillStyle = '#cfa044';
    ctx.strokeStyle = '#6b4714';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      const r = (i % 2 === 0 ? 28 : 24) * s;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff6df';
    ctx.font = `700 ${Math.round(8.5 * s)}px Inter, sans-serif`;
    ctx.fillText('XII · PRESS', 0, -4 * s);
    ctx.fillText('LONDON', 0, 7 * s);
    ctx.restore();
  }

  // Subtle impression tally at bottom margin while on the press bed
  if (isLiveBedProof) {
    let count = 0;
    for (let b = 0; b < 12; b++) {
      if (hasBit(b)) count++;
    }
    ctx.fillStyle = 'rgba(58, 33, 21, 0.52)';
    ctx.font = `500 ${Math.round(12 * s)}px Inter, sans-serif`;
    ctx.fillText(
      count === 0
        ? 'PRESS BED PROOF · AWAITING FIRST IMPRESSION'
        : `LIVE PRESS PROOF · ${count} OF 12 IMPRESSIONS STRUCK`,
      w / 2,
      h - 46 * s,
    );
  }

  applyPaperMottling(ctx, w, h, 803, 0.048);
}

/**
 * Pop-Up Book Opening Sheet (Phase 1 Cream Page -> Phase 2 Sepia Ink Sketch -> Phase 3 Watercolour Wash).
 */
export function drawOpeningBookSpreadCanvas(
  stage: 'ink' | 'wash',
): HTMLCanvasElement {
  const w = 1536;
  const h = 1024;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  if (stage === 'wash') {
    // Watercolour sky, brick, fir, snow & warm window blooms
    const skyWash = ctx.createLinearGradient(0, 60, 0, h * 0.56);
    skyWash.addColorStop(0, 'rgba(25, 44, 88, 0.62)');
    skyWash.addColorStop(1, 'rgba(138, 166, 204, 0.25)');
    ctx.fillStyle = skyWash;
    ctx.beginPath();
    ctx.roundRect(110, 76, w - 220, h * 0.52, 24);
    ctx.fill();

    // Distant snow hills wash
    ctx.fillStyle = 'rgba(208, 220, 236, 0.65)';
    ctx.beginPath();
    ctx.moveTo(110, h * 0.56);
    ctx.quadraticCurveTo(w * 0.28, h * 0.36, w * 0.52, h * 0.48);
    ctx.quadraticCurveTo(w * 0.76, h * 0.34, w - 110, h * 0.54);
    ctx.lineTo(w - 110, h * 0.66);
    ctx.lineTo(110, h * 0.66);
    ctx.closePath();
    ctx.fill();

    // Central brick workshop terracotta wash
    ctx.fillStyle = 'rgba(168, 72, 54, 0.72)';
    ctx.fillRect(w * 0.35, h * 0.28, w * 0.3, h * 0.44);

    // Warm golden amber window & arch glow
    const amber = ctx.createRadialGradient(
      w * 0.5,
      h * 0.56,
      16,
      w * 0.5,
      h * 0.56,
      190,
    );
    amber.addColorStop(0, 'rgba(255, 198, 96, 0.88)');
    amber.addColorStop(1, 'rgba(255, 184, 78, 0)');
    ctx.fillStyle = amber;
    ctx.fillRect(w * 0.28, h * 0.3, w * 0.44, h * 0.5);

    // Flanking village bakery & toymaker washes
    ctx.fillStyle = 'rgba(196, 134, 88, 0.58)';
    ctx.fillRect(w * 0.17, h * 0.38, w * 0.15, h * 0.34);
    ctx.fillStyle = 'rgba(116, 142, 168, 0.58)';
    ctx.fillRect(w * 0.68, h * 0.38, w * 0.15, h * 0.34);

    // Evergreen pine washes
    ctx.fillStyle = 'rgba(48, 96, 62, 0.72)';
    for (const tx of [w * 0.33, w * 0.5, w * 0.67]) {
      ctx.beginPath();
      ctx.moveTo(tx, h * 0.38);
      ctx.lineTo(tx - 46, h * 0.72);
      ctx.lineTo(tx + 46, h * 0.72);
      ctx.closePath();
      ctx.fill();
    }

    // Crimson postbox splash
    ctx.fillStyle = 'rgba(178, 48, 40, 0.82)';
    ctx.fillRect(w * 0.26, h * 0.62, 34, 78);
    return canvas;
  }

  // Stage === 'ink': Hand-drawn sepia architectural pen-and-ink sketch on the open cream folio
  ctx.strokeStyle = '#3a2115';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Double folio book border & center spine fold line
  ctx.lineWidth = 3;
  ctx.strokeRect(78, 56, w - 156, h - 112);
  ctx.lineWidth = 1.4;
  ctx.strokeRect(92, 70, w - 184, h - 140);

  ctx.save();
  ctx.strokeStyle = 'rgba(58, 33, 21, 0.25)';
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 56);
  ctx.lineTo(w * 0.5, h - 56);
  ctx.stroke();
  ctx.restore();

  // Horizon hills & crescent moon ink sketch
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(w * 0.24, h * 0.2, 38, -0.45 * Math.PI, 0.55 * Math.PI, true);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(116, h * 0.54);
  ctx.quadraticCurveTo(w * 0.28, h * 0.36, w * 0.48, h * 0.47);
  ctx.quadraticCurveTo(w * 0.74, h * 0.34, w - 116, h * 0.53);
  ctx.stroke();

  // Central Winterlight Workshop ink elevation
  const wx = w * 0.35;
  const wy = h * 0.28;
  const ww = w * 0.3;
  const wh = h * 0.44;
  ctx.lineWidth = 3.2;
  ctx.strokeRect(wx, wy + 52, ww, wh - 52);
  // Arched pediment & mansard
  ctx.beginPath();
  ctx.moveTo(wx - 12, wy + 52);
  ctx.lineTo(wx + ww * 0.25, wy + 10);
  ctx.quadraticCurveTo(w * 0.5, wy - 28, wx + ww * 0.75, wy + 10);
  ctx.lineTo(wx + ww + 12, wy + 52);
  ctx.stroke();

  // Storefront cutaway arch & dormer windows
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - 110, wy + wh);
  ctx.lineTo(w * 0.5 - 110, wy + wh - 150);
  ctx.arc(w * 0.5, wy + wh - 150, 110, Math.PI, 0, false);
  ctx.lineTo(w * 0.5 + 110, wy + wh);
  ctx.stroke();

  for (const dx of [w * 0.42, w * 0.58]) {
    ctx.beginPath();
    ctx.arc(dx, wy + 86, 26, Math.PI, 0, false);
    ctx.lineTo(dx + 26, wy + 128);
    ctx.lineTo(dx - 26, wy + 128);
    ctx.closePath();
    ctx.stroke();
  }

  // Flanking village shop outlines
  ctx.lineWidth = 2.2;
  ctx.strokeRect(w * 0.17, h * 0.39, w * 0.15, h * 0.33);
  ctx.strokeRect(w * 0.68, h * 0.39, w * 0.15, h * 0.33);

  // Foreground postbox, pine trees & railway oval sketch lines
  ctx.strokeRect(w * 0.26, h * 0.62, 34, 78);
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.81, w * 0.34, 58, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Handwritten sepia plate title at bottom of page
  ctx.fillStyle = '#3a2115';
  ctx.font = 'italic 28px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Plate I — King’s Road Printing House & Winter Village', w * 0.5, h - 96);

  return canvas;
}

/**
 * Enriched Workshop Interior Cutout 1: Miniature Broadsheet Print hanging on overhead drying line.
 */
export function drawDryingPrintCanvas(variant: number): HTMLCanvasElement {
  const w = 220;
  const h = 290;
  const { canvas, ctx } = makeCanvas(w, h);

  // Cream sheet
  ctx.fillStyle = '#f5eee0';
  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(22, 38, w - 44, h - 54, 4);
  ctx.fill();
  ctx.stroke();

  // Inner ink border
  ctx.strokeStyle = 'rgba(140, 42, 35, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 52, w - 68, h - 82);

  // Miniature motif inside drying sheet
  const motifs: CardMotif[] = ['holly', 'robin', 'star', 'sleigh'];
  drawCardMotifIllustration(ctx, motifs[variant % 4], w * 0.5, 118, 0.9);

  // Simulated letterpress type rules
  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = 3;
  for (let ly = 172; ly <= 216; ly += 15) {
    const half = ly === 202 ? 42 : 54;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - half, ly);
    ctx.lineTo(w * 0.5 + half, ly);
    ctx.stroke();
  }

  // Tiny wooden clothespin clipped at top center
  ctx.fillStyle = '#b98552';
  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(w * 0.5 - 10, 8, 20, 44, 4);
  ctx.fill();
  ctx.stroke();

  applyPaperMottling(ctx, w, h, 4100 + variant, 0.045);
  return canvas;
}

/**
 * Enriched Workshop Interior Cutout 2: Printer's Ink-Pot Taboret (glass jars of crimson, pine & sepia ink + brass brayer).
 */
export function drawInkPotTaboretCanvas(): HTMLCanvasElement {
  const w = 360;
  const h = 440;
  const { canvas, ctx } = makeCanvas(w, h);

  // Narrow tall oak printer's taboret stand (flat wooden plinth base at bottom!)
  ctx.fillStyle = '#8e5c36';
  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(56, 178, 248, 248, 6);
  ctx.fill();
  ctx.stroke();

  // Shelf recess & rag cubby
  ctx.fillStyle = '#6d4426';
  ctx.fillRect(78, 212, 204, 186);
  ctx.strokeRect(78, 212, 204, 186);

  // Middle shelf with stacked ink tins
  ctx.fillStyle = '#9e6940';
  ctx.fillRect(78, 298, 204, 18);
  ctx.strokeRect(78, 298, 204, 18);

  // Flat bottom wooden plinth
  ctx.fillStyle = '#7c4e2c';
  ctx.fillRect(46, 408, 268, 26);
  ctx.strokeRect(46, 408, 268, 26);

  // Tabletop overhang
  ctx.fillStyle = '#ad7749';
  ctx.beginPath();
  ctx.roundRect(42, 158, 276, 24, 5);
  ctx.fill();
  ctx.stroke();

  // Three glass apothecary ink pots on top (Crimson Berry, Forest Pine, Sepia Umber)
  const pots = [
    { x: 82, col: '#9e2b24', label: 'R' },
    { x: 154, col: '#2b5b3c', label: 'G' },
    { x: 226, col: '#3c2418', label: 'K' },
  ];
  for (const p of pots) {
    ctx.fillStyle = '#e7dfd0';
    ctx.beginPath();
    ctx.roundRect(p.x, 86, 54, 72, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = p.col;
    ctx.beginPath();
    ctx.roundRect(p.x + 6, 104, 42, 48, 7);
    ctx.fill();

    // Cream paper label
    ctx.fillStyle = '#f6efe0';
    ctx.fillRect(p.x + 12, 116, 30, 22);
    ctx.strokeRect(p.x + 12, 116, 30, 22);

    // Cork stopper
    ctx.fillStyle = '#b98958';
    ctx.fillRect(p.x + 15, 68, 24, 18);
    ctx.strokeRect(p.x + 15, 68, 24, 18);
  }

  // Brass ink brayer roller resting on lower shelf
  ctx.fillStyle = '#cfa048';
  ctx.fillRect(102, 256, 98, 28);
  ctx.strokeRect(102, 256, 98, 28);
  ctx.fillStyle = '#5c361e';
  ctx.fillRect(200, 263, 52, 14);
  ctx.strokeRect(200, 263, 52, 14);

  applyPaperMottling(ctx, w, h, 4210, 0.05);
  return canvas;
}

/**
 * Enriched Workshop Interior Cutout 3: Neat Deckle-Edge Cotton Paper Ream Stacks (flat base!).
 */
export function drawPaperReamStackCanvas(): HTMLCanvasElement {
  const w = 380;
  const h = 380;
  const { canvas, ctx } = makeCanvas(w, h);

  // Low wooden pallet plinth
  ctx.fillStyle = '#8a5934';
  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = 4;
  ctx.fillRect(38, 336, 304, 34);
  ctx.strokeRect(38, 336, 304, 34);

  // 4 stacked wrapped & open reams of heavy cream cotton rag paper
  const reams = [
    { x: 48, y: 266, rw: 284, rh: 70, wrap: '#c59c6d' },
    { x: 56, y: 198, rw: 268, rh: 68, wrap: '#efe6d4' },
    { x: 64, y: 132, rw: 252, rh: 66, wrap: '#8e3028' },
    { x: 76, y: 74, rw: 228, rh: 58, wrap: '#f5efe2' },
  ];

  for (const r of reams) {
    ctx.fillStyle = r.wrap;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.rw, r.rh, 4);
    ctx.fill();
    ctx.stroke();

    // Deckle sheet striations
    ctx.strokeStyle = 'rgba(58, 33, 21, 0.28)';
    ctx.lineWidth = 1.6;
    for (let sy = r.y + 11; sy < r.y + r.rh - 8; sy += 10) {
      ctx.beginPath();
      ctx.moveTo(r.x + 8, sy);
      ctx.lineTo(r.x + r.rw - 8, sy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#3a2115';
    ctx.lineWidth = 4;

    // Crimson belly-band seal
    ctx.fillStyle = '#efe6d4';
    ctx.fillRect(r.x + r.rw * 0.4, r.y, r.rw * 0.2, r.rh);
    ctx.strokeRect(r.x + r.rw * 0.4, r.y, r.rw * 0.2, r.rh);
  }

  applyPaperMottling(ctx, w, h, 4310, 0.05);
  return canvas;
}

/**
 * Tiny watercolor dormouse/spectacle-mouse curiosity cutout (peeks out of paper reams & type drawer!).
 */
export function drawPeekMouseCanvas(hatColor = '#8c2a23'): HTMLCanvasElement {
  const s = 192;
  const { canvas, ctx } = makeCanvas(s, s);
  const cx = s * 0.5;

  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = 3.5;

  // Round ears
  ctx.fillStyle = '#bfa089';
  ctx.beginPath();
  ctx.arc(cx - 34, 84, 20, 0, Math.PI * 2);
  ctx.arc(cx + 34, 84, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e5beb6';
  ctx.beginPath();
  ctx.arc(cx - 34, 84, 11, 0, Math.PI * 2);
  ctx.arc(cx + 34, 84, 11, 0, Math.PI * 2);
  ctx.fill();

  // Plump mouse head & paws
  ctx.fillStyle = '#c8aa92';
  ctx.beginPath();
  ctx.ellipse(cx, 116, 40, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cozy knitted nightcap
  ctx.fillStyle = hatColor;
  ctx.beginPath();
  ctx.moveTo(cx - 34, 92);
  ctx.quadraticCurveTo(cx - 4, 34, cx + 44, 54);
  ctx.quadraticCurveTo(cx + 18, 72, cx + 32, 92);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f6f0e2';
  ctx.beginPath();
  ctx.arc(cx + 46, 54, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bright eyes & pink nose
  ctx.fillStyle = '#24140e';
  ctx.beginPath();
  ctx.arc(cx - 13, 112, 3.8, 0, Math.PI * 2);
  ctx.arc(cx + 13, 112, 3.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d4746a';
  ctx.beginPath();
  ctx.arc(cx, 124, 5, 0, Math.PI * 2);
  ctx.fill();

  // Little paws gripping the edge at bottom
  ctx.fillStyle = '#edd8c8';
  ctx.beginPath();
  ctx.ellipse(cx - 24, 150, 12, 9, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 24, 150, 12, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  return canvas;
}

/**
 * Rolling Watercolour Sledging Hills Cutout (layered backdrop ridges behind the village street).
 */
export function drawSledgingHillCanvas(variant: 0 | 1): HTMLCanvasElement {
  const w = 1024;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.beginPath();
  if (variant === 0) {
    ctx.moveTo(12, h - 6);
    ctx.lineTo(12, h * 0.48);
    ctx.bezierCurveTo(w * 0.22, h * 0.14, w * 0.46, h * 0.24, w * 0.68, h * 0.52);
    ctx.bezierCurveTo(w * 0.82, h * 0.68, w * 0.92, h * 0.58, w - 12, h * 0.66);
    ctx.lineTo(w - 12, h - 6);
  } else {
    ctx.moveTo(12, h - 6);
    ctx.lineTo(12, h * 0.66);
    ctx.bezierCurveTo(w * 0.18, h * 0.54, w * 0.36, h * 0.64, w * 0.54, h * 0.4);
    ctx.bezierCurveTo(w * 0.74, h * 0.14, w * 0.88, h * 0.28, w - 12, h * 0.46);
    ctx.lineTo(w - 12, h - 6);
  }
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, h * 0.14, 0, h);
  grad.addColorStop(0, '#eef1f7');
  grad.addColorStop(0.55, '#d6dfee');
  grad.addColorStop(1, '#bcc9df');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = '#3a2a22';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Sledge runner tracks curving down the slope
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(110, 132, 168, 0.48)';
  ctx.lineWidth = 3;
  const startX = variant === 0 ? w * 0.26 : w * 0.76;
  const endX = variant === 0 ? w * 0.78 : w * 0.22;
  for (const off of [-8, 8]) {
    ctx.beginPath();
    ctx.moveTo(startX, h * 0.24 + off);
    ctx.quadraticCurveTo(w * 0.52, h * 0.52 + off, endX, h * 0.86 + off);
    ctx.stroke();
  }

  // Tiny distant hedgerow tufts
  const rand = seededRand(5100 + variant);
  ctx.fillStyle = '#345840';
  for (let i = 0; i < 9; i++) {
    const tx = 90 + rand() * (w - 180);
    const ty = h * 0.52 + rand() * (h * 0.32);
    ctx.beginPath();
    ctx.moveTo(tx, ty - 28);
    ctx.lineTo(tx - 14, ty);
    ctx.lineTo(tx + 14, ty);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  applyPaperMottling(ctx, w, h, 5120 + variant, 0.045);
  return canvas;
}

/**
 * Miniature Toboggan Sledger Cutout (coasts cheerfully down the sledging hill!).
 */
export function drawTobogganSledgerCanvas(): HTMLCanvasElement {
  const w = 240;
  const h = 180;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = 3.5;

  // Wooden toboggan runners
  ctx.strokeStyle = '#7a4b2a';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(30, 146);
  ctx.lineTo(176, 146);
  ctx.bezierCurveTo(204, 146, 208, 116, 186, 112);
  ctx.stroke();

  // Little rabbit in red scarf riding the toboggan
  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = 3;
  ctx.fillStyle = '#2e5d3e';
  ctx.beginPath();
  ctx.ellipse(106, 118, 28, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f5eee2';
  ctx.beginPath();
  ctx.arc(118, 86, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Long rabbit ears streaming back
  ctx.beginPath();
  ctx.ellipse(98, 66, 18, 6, 0.35, 0, Math.PI * 2);
  ctx.ellipse(102, 56, 17, 6, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fluttering crimson scarf tail
  ctx.fillStyle = '#b4352d';
  ctx.beginPath();
  ctx.moveTo(106, 98);
  ctx.quadraticCurveTo(64, 86, 38, 102);
  ctx.lineTo(44, 116);
  ctx.quadraticCurveTo(72, 102, 112, 106);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  return canvas;
}

/**
 * Snow-Dusted Silver Winter Birch Tree Cutout (for Forest Edge variety alongside conifers).
 */
export function drawWinterBirchCanvas(variant: 0 | 1): HTMLCanvasElement {
  const w = 420;
  const h = 720;
  const { canvas, ctx } = makeCanvas(w, h);
  const cx = w * 0.5;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Pale cream-silver birch trunk extending cleanly to bottom row
  ctx.fillStyle = '#ece6da';
  ctx.strokeStyle = '#3a261c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 24, h - 4);
  ctx.quadraticCurveTo(cx - 14, h * 0.55, cx - (variant === 0 ? 8 : -6), 110);
  ctx.lineTo(cx + (variant === 0 ? 6 : 18), 110);
  ctx.quadraticCurveTo(cx + 16, h * 0.55, cx + 26, h - 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Delicate bare winter branches + snow cushions
  const branches: Array<[number, number, number, number]> = [
    [cx - 4, 380, cx - 128, 276],
    [cx + 6, 340, cx + 134, 240],
    [cx - 4, 260, cx - 110, 162],
    [cx + 4, 224, cx + 112, 134],
    [cx, 160, cx - 64, 78],
    [cx + 2, 148, cx + 68, 72],
  ];
  for (const [x0, y0, x1, y1] of branches) {
    ctx.strokeStyle = '#4a3326';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5, y0 - 18, x1, y1);
    ctx.stroke();

    // Snow cushion resting on top of branch
    ctx.strokeStyle = '#f2f4f8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo((x0 + x1) * 0.35 + x0 * 0.3, (y0 + y1) * 0.5 - 8);
    ctx.lineTo(x1, y1 - 5);
    ctx.stroke();
  }

  // Characteristic dark birch bark lenticel dashes
  ctx.fillStyle = '#3b281e';
  for (let by = 160; by < h - 24; by += 38) {
    ctx.fillRect(cx - 10 + ((by * 7) % 9), by, 14, 4);
  }

  applyPaperMottling(ctx, w, h, 5300 + variant, 0.04);
  return canvas;
}

/**
 * Frozen Village Skating Pond Surface Canvas (mirror watercolour ice + skate figure-eight tracings).
 */
export function drawSkatingPondCanvas(): HTMLCanvasElement {
  const w = 1024;
  const h = 680;
  const { canvas, ctx } = makeCanvas(w, h);
  const cx = w * 0.5;
  const cy = h * 0.5;
  const rx = w * 0.45;
  const ry = h * 0.43;

  // Outer snowy stone bank rim
  ctx.fillStyle = '#eef1f7';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + 26, ry + 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mirror winter-ice watercolour gradient
  const iceGrad = ctx.createRadialGradient(
    cx - rx * 0.2,
    cy - ry * 0.15,
    24,
    cx,
    cy,
    rx,
  );
  iceGrad.addColorStop(0, '#dce8f5');
  iceGrad.addColorStop(0.58, '#b5cae2');
  iceGrad.addColorStop(1, '#8ca6c6');
  ctx.fillStyle = iceGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#4c5e78';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Delicate white figure-eight skate blade etchings across the ice
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(248, 250, 255, 0.58)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.34, cy, rx * 0.36, ry * 0.48, 0.12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.34, cy, rx * 0.36, ry * 0.48, -0.12, 0, Math.PI * 2);
  ctx.stroke();

  // Warm lantern shimmer reflections on ice
  const glow = ctx.createRadialGradient(cx, cy - ry * 0.25, 10, cx, cy - ry * 0.25, 180);
  glow.addColorStop(0, 'rgba(255, 214, 138, 0.36)');
  glow.addColorStop(1, 'rgba(255, 214, 138, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // Snow cushions & smooth river stones along pond rim
  const rand = seededRand(6120);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const sx = cx + Math.cos(a) * rx;
    const sy = cy + Math.sin(a) * ry;
    ctx.fillStyle = i % 3 === 0 ? '#9aa2ad' : '#f3f5fa';
    ctx.strokeStyle = '#3a2e28';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 22 + rand() * 16, 13 + rand() * 8, a + Math.PI * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  applyPaperMottling(ctx, w, h, 6150, 0.04);
  return canvas;
}

/**
 * Village Square Wreath & Roasted-Chestnut Market Kiosk Cutout (Moment VIII world unfold).
 */
export function drawVillageMarketKioskCanvas(): HTMLCanvasElement {
  const w = 460;
  const h = 540;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = 4;

  // Timber stall counter (flat base!)
  ctx.fillStyle = '#8b5a36';
  ctx.fillRect(68, 318, 324, 214);
  ctx.strokeRect(68, 318, 324, 214);

  // Upright posts
  ctx.fillStyle = '#734828';
  ctx.fillRect(78, 148, 22, 174);
  ctx.strokeRect(78, 148, 22, 174);
  ctx.fillRect(360, 148, 22, 174);
  ctx.strokeRect(360, 148, 22, 174);

  // Striped burgundy & cream pitched canopy dusted with snow
  for (let i = 0; i < 7; i++) {
    const x0 = 52 + i * 51;
    ctx.fillStyle = i % 2 === 0 ? '#9b2e26' : '#f4ede0';
    ctx.beginPath();
    ctx.roundRect(x0, 96, 52, 66, [4, 4, 18, 18]);
    ctx.fill();
    ctx.stroke();
  }

  // Snow cap on canopy roof
  ctx.fillStyle = '#f2f4f8';
  ctx.beginPath();
  ctx.moveTo(46, 102);
  ctx.quadraticCurveTo(w * 0.5, 48, w - 46, 102);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Signboard: "WREATHS & CIDER"
  ctx.fillStyle = '#f4ede0';
  ctx.fillRect(108, 166, 244, 42);
  ctx.strokeRect(108, 166, 244, 42);
  ctx.fillStyle = '#6c221c';
  ctx.font = '700 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('WREATHS & CIDER', w * 0.5, 193);

  // Hanging pine wreaths & copper cider urn
  for (const wx of [138, 230, 322]) {
    ctx.strokeStyle = '#2d5b3a';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(wx, 266, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#b4352d';
    ctx.beginPath();
    ctx.arc(wx, 242, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  applyPaperMottling(ctx, w, h, 6400, 0.048);
  return canvas;
}

/**
 * Stone Arched Village Footbridge Cutout (Moment XII world unfold).
 */
export function drawStoneFootbridgeCanvas(): HTMLCanvasElement {
  const w = 560;
  const h = 300;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#cbb89c';
  ctx.strokeStyle = '#3a281c';
  ctx.lineWidth = 4;

  // Arched stone bridge profile with flat stone abutments at bottom
  ctx.beginPath();
  ctx.moveTo(20, h - 6);
  ctx.lineTo(20, 152);
  ctx.quadraticCurveTo(w * 0.5, 58, w - 20, 152);
  ctx.lineTo(w - 20, h - 6);
  ctx.lineTo(w - 132, h - 6);
  ctx.arc(w * 0.5, h - 6, w * 0.5 - 148, 0, Math.PI, true);
  ctx.lineTo(20, h - 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ashlar stone blocks & snow parapet crest
  ctx.strokeStyle = 'rgba(58, 40, 28, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 60; x < w - 50; x += 52) {
    ctx.beginPath();
    ctx.moveTo(x, 108);
    ctx.lineTo(x, 168);
    ctx.stroke();
  }

  ctx.fillStyle = '#f2f4f8';
  ctx.strokeStyle = '#3a281c';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(18, 152);
  ctx.quadraticCurveTo(w * 0.5, 56, w - 18, 152);
  ctx.quadraticCurveTo(w * 0.5, 76, 18, 168);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  applyPaperMottling(ctx, w, h, 6500, 0.05);
  return canvas;
}

/**
 * Curiosity Mini-Props:
 * - Baker's warm croissant tray
 * - Toymaker's dapple rocking horse
 * - Pine-bough red squirrel
 * - Pediment wreath wren
 */
export function drawCuriosityVignetteCanvas(
  kind: 'croissants' | 'rockingHorse' | 'squirrel' | 'wren',
): HTMLCanvasElement {
  const s = 220;
  const { canvas, ctx } = makeCanvas(s, s);
  const cx = s * 0.5;
  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = 3.5;

  if (kind === 'croissants') {
    // Wooden baker's peel holding 2 golden croissants & steam curls
    ctx.fillStyle = '#9c683d';
    ctx.beginPath();
    ctx.roundRect(24, 128, 172, 22, 8);
    ctx.fill();
    ctx.stroke();

    for (const bx of [76, 142]) {
      ctx.fillStyle = '#d99b43';
      ctx.beginPath();
      ctx.arc(bx, 114, 24, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(248, 244, 236, 0.85)';
    ctx.lineWidth = 4;
    for (const sx of [76, 110, 144]) {
      ctx.beginPath();
      ctx.moveTo(sx, 80);
      ctx.bezierCurveTo(sx - 12, 58, sx + 12, 42, sx - 2, 22);
      ctx.stroke();
    }
  } else if (kind === 'rockingHorse') {
    // Dapple-grey wooden rocking horse on crimson rockers
    ctx.strokeStyle = '#9b2e26';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, 108, 78, 0.22 * Math.PI, 0.78 * Math.PI, false);
    ctx.stroke();

    ctx.strokeStyle = '#3a2115';
    ctx.lineWidth = 3.5;
    ctx.fillStyle = '#dfdcd4';
    ctx.beginPath();
    ctx.ellipse(cx, 114, 38, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + 22, 102);
    ctx.lineTo(cx + 42, 60);
    ctx.lineTo(cx + 66, 68);
    ctx.lineTo(cx + 46, 114);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crimson saddle
    ctx.fillStyle = '#a42d26';
    ctx.fillRect(cx - 14, 92, 28, 18);
    ctx.strokeRect(cx - 14, 92, 28, 18);
  } else if (kind === 'squirrel') {
    // Russet red squirrel holding a golden acorn
    ctx.fillStyle = '#b45934';
    ctx.beginPath();
    ctx.ellipse(cx - 28, 116, 24, 42, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(cx + 10, 128, 24, 30, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx + 22, 88, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#7c4d28';
    ctx.beginPath();
    ctx.arc(cx + 46, 116, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Tiny holiday wren/robin peeking with holly berry
    ctx.fillStyle = '#7e593e';
    ctx.beginPath();
    ctx.ellipse(cx, 122, 34, 28, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#c94635';
    ctx.beginPath();
    ctx.ellipse(cx + 10, 126, 18, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#24140e';
    ctx.beginPath();
    ctx.arc(cx + 16, 108, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d49a44';
    ctx.beginPath();
    ctx.moveTo(cx + 32, 110);
    ctx.lineTo(cx + 48, 114);
    ctx.lineTo(cx + 32, 119);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  return canvas;
}
