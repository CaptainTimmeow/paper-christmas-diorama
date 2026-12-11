const INK = '#3a2115';
const BERRY = '#8c2a23';
const PINE = '#2d5738';
const GOLD = '#c89b44';
const CREAM = '#f4efe2';

function strokeInk(ctx: CanvasRenderingContext2D, lineWidth = 2.4): void {
  ctx.strokeStyle = INK;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

export function drawAdventThumbIcon(
  ctx: CanvasRenderingContext2D,
  day: number,
  cx: number,
  cy: number,
  r: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  strokeInk(ctx, 1.8);

  if (day === 1 || day === 10) {
    // Taper candle & flame
    ctx.fillStyle = CREAM;
    ctx.fillRect(-r * 0.16, -r * 0.25, r * 0.32, r * 0.72);
    ctx.strokeRect(-r * 0.16, -r * 0.25, r * 0.32, r * 0.72);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.44, r * 0.14, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (day === 2) {
    // Robin pair silhouette
    ctx.fillStyle = '#7e5638';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = BERRY;
    ctx.beginPath();
    ctx.arc(r * 0.12, r * 0.06, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (day === 3 || day === 20 || day === 25) {
    // Gold 6-point star / gift burst
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const ang = (i * Math.PI) / 6 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 0.62 : r * 0.26;
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (day === 4 || day === 8 || day === 19) {
    // Glowing brass street/paper lantern
    ctx.fillStyle = '#ffd573';
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, -r * 0.25);
    ctx.lineTo(r * 0.28, -r * 0.25);
    ctx.lineTo(r * 0.2, r * 0.32);
    ctx.lineTo(-r * 0.2, r * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (day === 5 || day === 13) {
    // Gingerbread / bun motif
    ctx.fillStyle = '#b47441';
    ctx.beginPath();
    ctx.arc(0, -r * 0.28, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-r * 0.24, -r * 0.04, r * 0.48, r * 0.46);
    ctx.strokeRect(-r * 0.24, -r * 0.04, r * 0.48, r * 0.46);
  } else if (day === 6 || day === 24) {
    // Clog / stocking
    ctx.fillStyle = BERRY;
    ctx.beginPath();
    ctx.roundRect(-r * 0.16, -r * 0.45, r * 0.34, r * 0.62, r * 0.08);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(r * 0.06, r * 0.24, r * 0.36, r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (day === 7 || day === 21) {
    // Holly wreath
    ctx.strokeStyle = PINE;
    ctx.lineWidth = r * 0.28;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = BERRY;
    ctx.beginPath();
    ctx.arc(0, -r * 0.38, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (day === 9 || day === 11 || day === 22) {
    // Coat & cap badge / song sheet
    ctx.fillStyle = BERRY;
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, r * 0.42);
    ctx.lineTo(-r * 0.18, -r * 0.18);
    ctx.lineTo(r * 0.18, -r * 0.18);
    ctx.lineTo(r * 0.28, r * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(0, -r * 0.32, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (day === 12 || day === 17) {
    // Ember glow / bonfire
    ctx.fillStyle = '#cf5a2e';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.55);
    ctx.quadraticCurveTo(r * 0.36, 0, r * 0.24, r * 0.38);
    ctx.lineTo(-r * 0.24, r * 0.38);
    ctx.quadraticCurveTo(-r * 0.36, 0, 0, -r * 0.55);
    ctx.fill();
    ctx.stroke();
  } else if (day === 14) {
    // Green mail rail car
    ctx.fillStyle = PINE;
    ctx.fillRect(-r * 0.46, -r * 0.22, r * 0.92, r * 0.44);
    ctx.strokeRect(-r * 0.46, -r * 0.22, r * 0.92, r * 0.44);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(-r * 0.24, r * 0.3, r * 0.1, 0, Math.PI * 2);
    ctx.arc(r * 0.24, r * 0.3, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (day === 15 || day === 18) {
    // Little animal silhouette
    ctx.fillStyle = day === 15 ? '#e4e8f0' : '#be6938';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.08, r * 0.36, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.26, -r * 0.18, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Ribbon parcel / book stack (16, 23)
    ctx.fillStyle = BERRY;
    ctx.fillRect(-r * 0.36, -r * 0.32, r * 0.72, r * 0.64);
    ctx.strokeRect(-r * 0.36, -r * 0.32, r * 0.72, r * 0.64);
    ctx.fillStyle = GOLD;
    ctx.fillRect(-r * 0.07, -r * 0.32, r * 0.14, r * 0.64);
    ctx.fillRect(-r * 0.36, -r * 0.07, r * 0.72, r * 0.14);
  }

  ctx.restore();
}

export function paintAdventCalendarBoardCanvas(
  doorOrder: number[],
  inSeason: boolean,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 688;
  c.height = 848;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, c.width, c.height);

  // Double engraved ink rules
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, c.width - 36, c.height - 36);
  ctx.strokeStyle = BERRY;
  ctx.lineWidth = 2;
  ctx.strokeRect(27, 27, c.width - 54, c.height - 54);

  // Header
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Winterlight Advent', c.width / 2, 74);

  ctx.fillStyle = BERRY;
  ctx.font = '500 18px "Inter", sans-serif';
  ctx.fillText('KING’S ROAD · DECEMBER', c.width / 2, 112);

  // Header hairline
  ctx.strokeStyle = 'rgba(58, 33, 21, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(64, 132);
  ctx.lineTo(c.width - 64, 132);
  ctx.stroke();

  // 5x5 cell thumbnails rendered into the recessed backing behind doors
  const gridLeft = 62;
  const gridTop = 152;
  const cellW = 112.8;
  const cellH = 128;

  for (let i = 0; i < 25; i++) {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const day = doorOrder[i];
    const x = gridLeft + col * cellW;
    const y = gridTop + row * cellH;
    const padX = 11;
    const padY = 10;

    ctx.fillStyle = '#e7ddc7';
    ctx.fillRect(x + padX, y + padY, cellW - padX * 2, cellH - padY * 2);
    ctx.strokeStyle = 'rgba(58, 33, 21, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + padX, y + padY, cellW - padX * 2, cellH - padY * 2);

    drawAdventThumbIcon(ctx, day, x + cellW * 0.5, y + cellH * 0.5, 34);
  }

  // Footer
  ctx.fillStyle = 'rgba(58, 33, 21, 0.72)';
  ctx.font = 'italic 22px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(
    inSeason ? 'Open today’s numbered window' : 'Sealed until 1 December',
    c.width / 2,
    c.height - 44,
  );

  return c;
}

export function paintAdventDoorFaceCanvas(
  day: number,
  mode: 'closed' | 'today' | 'future',
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 186;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = mode === 'today' ? '#fbf6ea' : CREAM;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = mode === 'today' ? GOLD : 'rgba(58, 33, 21, 0.72)';
  ctx.lineWidth = mode === 'today' ? 5 : 3;
  ctx.strokeRect(4, 4, c.width - 8, c.height - 8);

  ctx.strokeStyle = mode === 'today' ? BERRY : 'rgba(58, 33, 21, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(12, 12, c.width - 24, c.height - 24);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle =
    mode === 'today'
      ? GOLD
      : mode === 'future'
        ? 'rgba(58, 33, 21, 0.58)'
        : INK;
  ctx.font =
    mode === 'today'
      ? '600 62px "Cormorant Garamond", Georgia, serif'
      : '500 54px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(String(day), c.width / 2, c.height / 2 + 2);

  if (mode === 'today') {
    ctx.fillStyle = BERRY;
    ctx.beginPath();
    ctx.arc(c.width / 2, c.height - 28, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

export function drawGiltStarCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.translate(80, 80);

  ctx.fillStyle = GOLD;
  strokeInk(ctx, 4.5);
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 - Math.PI / 2;
    const r = i % 2 === 0 ? 60 : 25;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#efd287';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

export function drawGingerbreadRowCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 280;
  c.height = 140;
  const ctx = c.getContext('2d')!;

  const centers = [52, 140, 228];
  for (const cx of centers) {
    ctx.save();
    ctx.translate(cx, 74);
    ctx.fillStyle = '#b46f38';
    strokeInk(ctx, 3.2);

    // Gingerbread figure outline
    ctx.beginPath();
    ctx.arc(0, -32, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(-24, -14, 48, 20, 9);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(-14, -12, 28, 42, 8);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(-14, 22, 12, 26, 5);
    ctx.roundRect(2, 22, 12, 26, 5);
    ctx.fill();
    ctx.stroke();

    // Icing smile & buttons
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(-6, -34, 2.5, 0, Math.PI * 2);
    ctx.arc(6, -34, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = BERRY;
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.arc(0, 11, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return c;
}

export function drawStNicholasClogsCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 200;
  c.height = 140;
  const ctx = c.getContext('2d')!;
  strokeInk(ctx, 3.2);

  for (const [ox, oy, tilt] of [
    [68, 92, -0.08],
    [130, 96, 0.06],
  ]) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(tilt);

    // Orange sitting inside sabot
    ctx.fillStyle = '#db7c26';
    ctx.beginPath();
    ctx.arc(4, -28, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Green leaf sprig
    ctx.fillStyle = PINE;
    ctx.beginPath();
    ctx.ellipse(12, -46, 9, 4, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Wooden clog
    ctx.fillStyle = '#c28d4f';
    ctx.beginPath();
    ctx.moveTo(-28, -4);
    ctx.quadraticCurveTo(0, -16, 28, -14);
    ctx.quadraticCurveTo(38, 12, 12, 20);
    ctx.lineTo(-22, 20);
    ctx.quadraticCurveTo(-36, 12, -28, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  return c;
}

export function drawHollyWreathCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 180;
  c.height = 180;
  const ctx = c.getContext('2d')!;
  ctx.translate(90, 90);
  strokeInk(ctx, 3);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? PINE : '#3a6e46';
    ctx.beginPath();
    ctx.ellipse(0, -52, 13, 24, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    ctx.fillStyle = BERRY;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 50, Math.sin(a) * 50, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Crimson bow at bottom
  ctx.fillStyle = BERRY;
  ctx.beginPath();
  ctx.ellipse(-16, 54, 15, 9, -0.3, 0, Math.PI * 2);
  ctx.ellipse(16, 54, 15, 9, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  return c;
}

export function drawToySoldierCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 240;
  const ctx = c.getContext('2d')!;
  ctx.translate(80, 124);
  strokeInk(ctx, 3.4);

  // Busby cap
  ctx.fillStyle = '#241e1b';
  ctx.beginPath();
  ctx.roundRect(-24, -104, 48, 52, 14);
  ctx.fill();
  ctx.stroke();

  // Face
  ctx.fillStyle = '#f3d8b6';
  ctx.beginPath();
  ctx.arc(0, -40, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crimson tunic
  ctx.fillStyle = BERRY;
  ctx.fillRect(-22, -22, 44, 52);
  ctx.strokeRect(-22, -22, 44, 52);

  // Gold cross belt
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-18, -18);
  ctx.lineTo(18, 26);
  ctx.moveTo(18, -18);
  ctx.lineTo(-18, 26);
  ctx.stroke();

  // Blue trousers + black boots
  strokeInk(ctx, 3.4);
  ctx.fillStyle = '#2c3d59';
  ctx.fillRect(-16, 30, 14, 50);
  ctx.strokeRect(-16, 30, 14, 50);
  ctx.fillRect(2, 30, 14, 50);
  ctx.strokeRect(2, 30, 14, 50);

  ctx.fillStyle = '#1f1b18';
  ctx.fillRect(-20, 80, 18, 16);
  ctx.strokeRect(-20, 80, 18, 16);
  ctx.fillRect(2, 80, 18, 16);
  ctx.strokeRect(2, 80, 18, 16);
  return c;
}

export function drawChestnutBrazierCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 180;
  c.height = 220;
  const ctx = c.getContext('2d')!;
  strokeInk(ctx, 3.6);

  // Tripod iron legs
  ctx.fillStyle = '#2d2926';
  ctx.beginPath();
  ctx.moveTo(58, 128);
  ctx.lineTo(42, 204);
  ctx.lineTo(54, 204);
  ctx.lineTo(72, 128);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(122, 128);
  ctx.lineTo(138, 204);
  ctx.lineTo(126, 204);
  ctx.lineTo(108, 128);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Iron drum bowl
  ctx.fillStyle = '#3b3430';
  ctx.beginPath();
  ctx.roundRect(42, 68, 96, 66, 12);
  ctx.fill();
  ctx.stroke();

  // Glowing coals & roasted chestnuts
  ctx.fillStyle = '#e0642b';
  ctx.beginPath();
  ctx.ellipse(90, 68, 42, 16, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#6c3c1e';
  for (const [cx, cy] of [
    [68, 62],
    [88, 56],
    [108, 62],
    [98, 66],
    [76, 67],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 8, 6, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  return c;
}

export function drawStLuciaTrayCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 200;
  c.height = 170;
  const ctx = c.getContext('2d')!;
  strokeInk(ctx, 3.2);

  // Wooden tray stand
  ctx.fillStyle = '#8b5c37';
  ctx.beginPath();
  ctx.roundRect(26, 114, 148, 24, 6);
  ctx.fill();
  ctx.stroke();

  // Candle wreath base on tray
  ctx.fillStyle = PINE;
  ctx.beginPath();
  ctx.ellipse(100, 106, 56, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Saffron Lussekatter buns
  ctx.fillStyle = '#dfa03b';
  for (const bx of [62, 100, 138]) {
    ctx.beginPath();
    ctx.ellipse(bx, 102, 18, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Four St Lucia taper candles
  for (const cx of [54, 84, 116, 146]) {
    ctx.fillStyle = CREAM;
    ctx.fillRect(cx - 5, 48, 10, 46);
    ctx.strokeRect(cx - 5, 48, 10, 46);
    ctx.fillStyle = '#ffd15c';
    ctx.beginPath();
    ctx.ellipse(cx, 36, 6, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  return c;
}

export function drawSnowDogCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 220;
  c.height = 190;
  const ctx = c.getContext('2d')!;
  strokeInk(ctx, 3.2);

  // Snow terrier body
  ctx.fillStyle = '#e7edf6';
  ctx.beginPath();
  ctx.ellipse(122, 128, 56, 40, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Wagging tail
  ctx.beginPath();
  ctx.ellipse(174, 102, 12, 22, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Front legs grounded cleanly
  ctx.beginPath();
  ctx.roundRect(76, 146, 18, 34, 8);
  ctx.roundRect(142, 146, 18, 34, 8);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.beginPath();
  ctx.arc(74, 84, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Floppy ears
  ctx.fillStyle = '#cbd5e4';
  ctx.beginPath();
  ctx.ellipse(98, 72, 12, 22, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crimson ribbon collar
  ctx.fillStyle = BERRY;
  ctx.beginPath();
  ctx.roundRect(54, 106, 46, 14, 5);
  ctx.fill();
  ctx.stroke();

  // Coal eye & nose
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(68, 76, 4.5, 0, Math.PI * 2);
  ctx.arc(44, 84, 6, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

export function drawGiftBookStackCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 200;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  strokeInk(ctx, 3);

  const books: Array<[number, number, number, number, string]> = [
    [28, 108, 144, 32, BERRY],
    [36, 76, 128, 30, PINE],
    [46, 46, 108, 28, '#38516e'],
  ];
  for (const [x, y, w, h, col] of books) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.stroke();

    // Cream page edge block
    ctx.fillStyle = CREAM;
    ctx.fillRect(x + 12, y + 6, w - 24, h - 12);
  }

  // Gold ribbon & bow atop stack
  ctx.fillStyle = GOLD;
  ctx.fillRect(93, 46, 14, 94);
  ctx.strokeRect(93, 46, 14, 94);
  ctx.beginPath();
  ctx.ellipse(84, 38, 14, 8, -0.35, 0, Math.PI * 2);
  ctx.ellipse(116, 38, 14, 8, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  return c;
}

export function drawBonfireCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 180;
  c.height = 180;
  const ctx = c.getContext('2d')!;
  strokeInk(ctx, 3.2);

  // Flame layers
  ctx.fillStyle = '#e26a26';
  ctx.beginPath();
  ctx.moveTo(90, 18);
  ctx.quadraticCurveTo(138, 86, 118, 134);
  ctx.lineTo(62, 134);
  ctx.quadraticCurveTo(42, 86, 90, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffd159';
  ctx.beginPath();
  ctx.moveTo(90, 50);
  ctx.quadraticCurveTo(116, 96, 104, 132);
  ctx.lineTo(76, 132);
  ctx.quadraticCurveTo(64, 96, 90, 50);
  ctx.fill();

  // Crossed timber logs
  ctx.fillStyle = '#6c4226';
  for (const ang of [-0.28, 0.28]) {
    ctx.save();
    ctx.translate(90, 144);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.roundRect(-56, -12, 112, 24, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  return c;
}

export function drawStockingCanvas(variant: 'berry' | 'pine'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 140;
  c.height = 190;
  const ctx = c.getContext('2d')!;
  strokeInk(ctx, 3.2);

  ctx.fillStyle = variant === 'berry' ? BERRY : PINE;
  ctx.beginPath();
  ctx.moveTo(42, 42);
  ctx.lineTo(86, 42);
  ctx.lineTo(86, 120);
  ctx.quadraticCurveTo(118, 130, 114, 158);
  ctx.quadraticCurveTo(110, 178, 72, 174);
  ctx.quadraticCurveTo(38, 168, 42, 128);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fleece cuff
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.roundRect(36, 20, 56, 28, 8);
  ctx.fill();
  ctx.stroke();

  return c;
}
