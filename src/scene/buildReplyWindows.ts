import * as THREE from 'three';
import type { PaperGrainSet } from '../textures/paperTextures';
import type { AdventHostsHandle } from './buildVillageWorld';
import type { ReplyWindowRecord } from '../state/replies';
import { MAX_WINDOW_SLOTS } from '../state/replies';

interface WindowSlotSpec {
  hostKey: 'bakery' | 'clockhouse' | 'toymaker' | 'chapel';
  fx: number; // fraction of building cropped width relative to center
  fy: number; // fraction of building cropped height above base
  fw: number; // fraction of width
  fh: number; // fraction of height
}

// 12 window slots: 3 per village building, measured directly from building PNG elevations
const WINDOW_SLOTS: WindowSlotSpec[] = [
  { hostKey: 'bakery', fx: -0.2, fy: 0.616, fw: 0.135, fh: 0.13 },
  { hostKey: 'bakery', fx: 0.2, fy: 0.616, fw: 0.135, fh: 0.13 },
  { hostKey: 'bakery', fx: 0.25, fy: 0.23, fw: 0.095, fh: 0.085 },
  { hostKey: 'clockhouse', fx: -0.19, fy: 0.505, fw: 0.12, fh: 0.105 },
  { hostKey: 'clockhouse', fx: 0.19, fy: 0.505, fw: 0.12, fh: 0.105 },
  { hostKey: 'clockhouse', fx: 0.34, fy: 0.19, fw: 0.1, fh: 0.11 },
  { hostKey: 'toymaker', fx: -0.22, fy: 0.54, fw: 0.14, fh: 0.11 },
  { hostKey: 'toymaker', fx: 0.2, fy: 0.54, fw: 0.12, fh: 0.11 },
  { hostKey: 'toymaker', fx: -0.23, fy: 0.775, fw: 0.095, fh: 0.08 },
  { hostKey: 'chapel', fx: -0.32, fy: 0.29, fw: 0.11, fh: 0.14 },
  { hostKey: 'chapel', fx: 0.32, fy: 0.29, fw: 0.11, fh: 0.14 },
  { hostKey: 'chapel', fx: 0.0, fy: 0.575, fw: 0.075, fh: 0.095 },
];

function paintReplyWindowCanvas(initial: string, sealColor: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  // Warm illuminated candlelit paper window pane
  ctx.fillStyle = '#ffcf7c';
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle darker leaded frame border
  ctx.strokeStyle = '#6c4223';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, c.width - 8, c.height - 8);

  // Mullion hairline cross behind initial
  ctx.strokeStyle = 'rgba(58, 33, 21, 0.24)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(c.width / 2, 10);
  ctx.lineTo(c.width / 2, c.height - 10);
  ctx.moveTo(10, c.height / 2);
  ctx.lineTo(c.width - 10, c.height / 2);
  ctx.stroke();

  // Soft cream medallion behind monogram initial
  ctx.fillStyle = 'rgba(244, 239, 226, 0.86)';
  ctx.beginPath();
  ctx.arc(c.width / 2, c.height / 2 - 4, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Painted sender initial
  ctx.fillStyle = '#3a2115';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 58px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(initial || 'F', c.width / 2, c.height / 2);

  // Seal-colour wax dot at lower sill
  ctx.fillStyle = sealColor || '#8c2a23';
  ctx.beginPath();
  ctx.arc(c.width / 2, c.height - 26, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2115';
  ctx.lineWidth = 2;
  ctx.stroke();

  return c;
}

export interface ReplyWindowsHandles {
  syncReplies: (records: ReplyWindowRecord[], glowSlotIndex?: number | null) => void;
  update: (t: number, dt: number) => void;
  disableShadows: () => void;
}

export function buildReplyWindows(
  hosts: AdventHostsHandle,
  grain: PaperGrainSet,
): ReplyWindowsHandles {
  const hostMap = {
    bakery: hosts.bakery,
    clockhouse: hosts.clockhouse,
    toymaker: hosts.toymaker,
    chapel: hosts.chapel,
  };

  const slotMeshes: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    litKey: string | null;
    glowTimer: number;
  }> = [];

  const paneGrain = grain.getTiledGrain(1, 1);

  for (let i = 0; i < MAX_WINDOW_SLOTS; i++) {
    const spec = WINDOW_SLOTS[i];
    const host = hostMap[spec.hostKey];
    const w = host.width * spec.fw;
    const h = host.height * spec.fh;

    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.72,
      metalness: 0.0,
      bumpMap: paneGrain.bumpMap,
      bumpScale: 0.015,
      emissive: new THREE.Color('#ffd37e'),
      emissiveIntensity: 0.78,
    });
    const mesh = new THREE.Mesh(geo, mat);
    // Parented cleanly onto building front face at z = +0.035; unlit slots are invisible!
    mesh.position.set(host.width * spec.fx, host.height * spec.fy, 0.035);
    mesh.castShadow = false;
    mesh.visible = false;
    host.group.add(mesh);

    slotMeshes.push({
      mesh,
      mat,
      litKey: null,
      glowTimer: 0,
    });
  }

  const syncReplies = (records: ReplyWindowRecord[], glowSlotIndex: number | null = null) => {
    const newest = records.slice(-MAX_WINDOW_SLOTS);
    for (let i = 0; i < MAX_WINDOW_SLOTS; i++) {
      const slot = slotMeshes[i];
      const rec = newest[i];
      if (!rec) {
        slot.mesh.visible = false;
        slot.litKey = null;
        continue;
      }

      if (slot.litKey !== rec.key) {
        const old = slot.mat.map;
        const tex = new THREE.CanvasTexture(paintReplyWindowCanvas(rec.initial, rec.sealColor));
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        slot.mat.map = tex;
        slot.mat.emissiveMap = tex;
        slot.mat.needsUpdate = true;
        if (old) old.dispose();
        slot.litKey = rec.key;
      }

      slot.mesh.visible = true;
      if (glowSlotIndex === i) {
        slot.glowTimer = 1.2;
      }
    }
  };

  return {
    syncReplies,
    update(t: number, dt: number) {
      for (const slot of slotMeshes) {
        if (!slot.mesh.visible) continue;
        if (slot.glowTimer > 0) {
          slot.glowTimer = Math.max(0, slot.glowTimer - dt);
          const p = 1 - slot.glowTimer / 1.2;
          const pulse = Math.sin(p * Math.PI);
          slot.mat.emissiveIntensity = 0.78 + pulse * 0.9;
        } else {
          slot.mat.emissiveIntensity = 0.74 + Math.sin(t * 2.1 + slot.mesh.position.x) * 0.06;
        }
      }
    },
    disableShadows() {
      for (const slot of slotMeshes) {
        slot.mesh.castShadow = false;
      }
    },
  };
}
