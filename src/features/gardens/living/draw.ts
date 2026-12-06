import { Skia, type SkCanvas, type SkPaint } from '@shopify/react-native-skia';

import type { SkyPeriod } from '@/features/prayer/times';

import { WOOD_START, type TreeModel } from './model';

/**
 * Draws a living garden scene into a Skia canvas. Pure worklet, so it runs every frame on
 * the UI thread (animated gardens) or once on the JS thread (stills and share images).
 */

export type GardenPalette = {
  skyTop: string;
  skyBottom: string;
  sun: string;
  glow: string;
  hillFar: string;
  hillNear: string;
  ground: string;
  groundDark: string;
  grass: string;
  bark: string;
  barkLight: string;
  leafDark: string;
  leaf: string;
  leafLight: string;
  masjid: string;
  night: boolean;
};

export const GARDEN_PALETTES: Record<SkyPeriod, GardenPalette> = {
  dawn: {
    skyTop: '#D9D3E2', skyBottom: '#F7E3D3', sun: '#F4B98C', glow: '#FAD4B6', hillFar: '#D9CED3', hillNear: '#C9D3C2',
    ground: '#A9C99A', groundDark: '#93B886', grass: '#7FA872', bark: '#7A5B45', barkLight: '#9B7A60',
    leafDark: '#46745A', leaf: '#6A9F72', leafLight: '#C9D9A8', masjid: '#C9C3C9', night: false,
  },
  morning: {
    skyTop: '#C6DFEE', skyBottom: '#EEF5F1', sun: '#F8D78F', glow: '#FCEBC4', hillFar: '#C9DCDF', hillNear: '#B9D8BE',
    ground: '#9ACD8C', groundDark: '#83BD78', grass: '#6FAE63', bark: '#7A5B45', barkLight: '#A07E62',
    leafDark: '#2F6F4C', leaf: '#4E9564', leafLight: '#A9D58E', masjid: '#B9CFC9', night: false,
  },
  afternoon: {
    skyTop: '#D3E2E8', skyBottom: '#F7EEDB', sun: '#F5C46A', glow: '#FBE3B4', hillFar: '#D4D7CC', hillNear: '#C4D6B2',
    ground: '#A5CB86', groundDark: '#8FBB72', grass: '#79AC5F', bark: '#7A5B45', barkLight: '#A3805F',
    leafDark: '#3A6E48', leaf: '#5C985E', leafLight: '#C2D98A', masjid: '#C6CBBE', night: false,
  },
  sunset: {
    skyTop: '#D6C0D0', skyBottom: '#F8D5BE', sun: '#EF9A70', glow: '#F7C2A0', hillFar: '#D5C0C0', hillNear: '#C4BBA8',
    ground: '#A4B98A', groundDark: '#8EA676', grass: '#7C9665', bark: '#6E5242', barkLight: '#93725C',
    leafDark: '#4F6E55', leaf: '#71946A', leafLight: '#E2C48E', masjid: '#C9B6B6', night: false,
  },
  night: {
    skyTop: '#0E1729', skyBottom: '#1F2B47', sun: '#EFE7CC', glow: '#3A4766', hillFar: '#1E2A44', hillNear: '#22324C',
    ground: '#25384A', groundDark: '#1F3040', grass: '#2E4A55', bark: '#3B3140', barkLight: '#4E4252',
    leafDark: '#1F4A47', leaf: '#2B5E55', leafLight: '#3F7A66', masjid: '#26324F', night: true,
  },
};

export type GardenFrame = {
  width: number;
  height: number;
  /** seconds */
  t: number;
  /** 0–1 growth of the main tree */
  g: number;
  /** extra wind from a tap, decays to 0 */
  gust: number;
  /** horizontal bend from dragging, roughly −1…1 */
  bend: number;
  /** seconds since the last tap burst (large = none) */
  burstAge: number;
  burstX: number;
  burstY: number;
  palette: GardenPalette;
  main: TreeModel;
  left: TreeModel;
  right: TreeModel;
  /** show the far masjid and hills (off for tiny thumbnails) */
  scenery: boolean;
  /** The streak broke: leaves fall and growth pauses until you pray together again. */
  winter?: boolean;
};

const WINTER_LEAVES = { leafDark: '#7B5A3C', leaf: '#B37D46', leafLight: '#E0AE6A', grass: '#A0A381' };

function clamp01(x: number) {
  'worklet';
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function easeOut(x: number) {
  'worklet';
  const p = clamp01(x);
  return 1 - (1 - p) * (1 - p) * (1 - p);
}

/** Overshoots a little before settling, for leaves popping in. */
function easeBack(x: number) {
  'worklet';
  const p = clamp01(x);
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
}

function noise(i: number) {
  'worklet';
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** The same colour at a given alpha (avoids grey fringes from fading to black-transparent). */
function withAlpha(color: string, alpha: number) {
  'worklet';
  const c = Skia.Color(color);
  const out = new Float32Array(4);
  out[0] = c[0];
  out[1] = c[1];
  out[2] = c[2];
  out[3] = alpha;
  return out;
}

function fill(color: string, alpha = 1): SkPaint {
  'worklet';
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(color));
  if (alpha < 1) p.setAlphaf(alpha);
  return p;
}

/**
 * One tree. (ox, oy) is where the trunk meets the ground; `scale` is pixels per unit.
 * Returns the canopy centre so particles know where to start.
 */
function drawTree(
  canvas: SkCanvas,
  m: TreeModel,
  ox: number,
  oy: number,
  scale: number,
  g: number,
  t: number,
  wind: number,
  bend: number,
  pal: GardenPalette,
  winter = false,
): { cx: number; cy: number; spread: number } {
  'worklet';
  // A young tree is small; it reaches full size as the friendship's streak grows.
  const plantScale = scale;
  scale = scale * (0.42 + 0.58 * easeOut((g - WOOD_START) / 0.5));
  const n = m.branches.length;
  const bx: number[] = new Array(n);
  const by: number[] = new Array(n);
  const tx: number[] = new Array(n);
  const ty: number[] = new Array(n);
  const ang: number[] = new Array(n);
  const prog: number[] = new Array(n);
  const thick = 0.55 + 0.45 * clamp01((g - WOOD_START) / 0.5);

  for (let i = 0; i < n; i++) {
    const b = m.branches[i];
    const p = easeOut((g - b.birth) / 0.12);
    prog[i] = p;
    const sway =
      (Math.sin(t * 1.25 + b.phase) * 0.018 + Math.sin(t * 0.63 + b.phase * 1.7) * 0.011) * (b.depth + 1) * (0.6 + wind) +
      bend * 0.055 * (b.depth + 1);
    let baseX = 0;
    let baseY = 0;
    let a = b.rel + sway;
    if (b.parent >= 0) {
      const pi = b.parent;
      baseX = bx[pi] + (tx[pi] - bx[pi]) * b.at;
      baseY = by[pi] + (ty[pi] - by[pi]) * b.at;
      a = ang[pi] + b.rel + sway;
    }
    ang[i] = a;
    bx[i] = baseX;
    by[i] = baseY;
    tx[i] = baseX + Math.cos(a) * b.len * p;
    ty[i] = baseY + Math.sin(a) * b.len * p;
  }

  // Sprout (and the seed before it): fades out as the woody tree takes over.
  const sproutAlpha = 1 - clamp01((g - (WOOD_START - 0.03)) / 0.07);
  if (sproutAlpha > 0) {
    const sp = easeOut((g - 0.06) / 0.2);
    const sway = Math.sin(t * 1.6) * 0.05 * (0.6 + wind) + bend * 0.12;
    const h = 0.3 * sp;
    const topX = ox + Math.sin(sway) * h * plantScale;
    const topY = oy - Math.cos(sway) * h * plantScale;
    // A small patch of turned soil where the seed was planted.
    const soil = fill(pal.night ? '#3A3242' : '#8C6B52', sproutAlpha);
    canvas.drawOval(Skia.XYWHRect(ox - 0.16 * plantScale, oy - 0.02 * plantScale, 0.32 * plantScale, 0.06 * plantScale), soil);
    const soilHi = fill(pal.night ? '#4A4052' : '#A5825F', sproutAlpha * 0.8);
    canvas.drawOval(Skia.XYWHRect(ox - 0.11 * plantScale, oy - 0.016 * plantScale, 0.2 * plantScale, 0.026 * plantScale), soilHi);
    if (g < 0.09) {
      // The seed, glowing softly: something is about to begin.
      const halo = fill('#FFE9A8', (0.35 + 0.25 * Math.sin(t * 2)) * sproutAlpha);
      halo.setMaskFilter(Skia.MaskFilter.MakeBlur(0, 0.03 * plantScale, true));
      canvas.drawCircle(ox, oy - 0.02 * plantScale, 0.05 * plantScale, halo);
      const seed = fill('#6E4F3A', sproutAlpha);
      canvas.drawOval(Skia.XYWHRect(ox - 0.035 * plantScale, oy - 0.04 * plantScale, 0.07 * plantScale, 0.045 * plantScale), seed);
    }
    if (sp > 0) {
      const stem = Skia.Paint();
      stem.setAntiAlias(true);
      stem.setStyle(1);
      stem.setStrokeWidth(Math.max(2, 0.022 * plantScale));
      stem.setStrokeCap(1);
      stem.setColor(Skia.Color(pal.leafDark));
      stem.setAlphaf(sproutAlpha);
      const path = Skia.PathBuilder.Make();
      path.moveTo(ox, oy);
      path.quadTo(ox + 0.03 * plantScale * sp, oy - h * plantScale * 0.55, topX, topY);
      canvas.drawPath(path.detach(), stem);
      const leafOpen = easeBack((g - 0.1) / 0.12);
      for (let s = -1; s <= 1; s += 2) {
        const len = 0.15 * plantScale * leafOpen;
        const la = -Math.PI / 2 + s * (0.95 + Math.sin(t * 2.1 + s) * 0.06) + sway;
        const ex = topX + Math.cos(la) * len;
        const ey = topY + Math.sin(la) * len;
        const nx = -Math.sin(la) * len * 0.42;
        const ny = Math.cos(la) * len * 0.42;
        const leaf = Skia.PathBuilder.Make();
        leaf.moveTo(topX, topY);
        leaf.quadTo((topX + ex) / 2 + nx, (topY + ey) / 2 + ny, ex, ey);
        leaf.quadTo((topX + ex) / 2 - nx, (topY + ey) / 2 - ny, topX, topY);
        canvas.drawPath(leaf.detach(), fill(s < 0 ? pal.leaf : pal.leafLight, sproutAlpha));
      }
    }
  }

  // Branches: tapered limbs, darker on the shaded side.
  const bark = fill(pal.bark);
  const barkLight = fill(pal.barkLight, 0.7);
  for (let i = 0; i < n; i++) {
    if (prog[i] <= 0.001) continue;
    const b = m.branches[i];
    const x0 = ox + bx[i] * scale;
    const y0 = oy + by[i] * scale;
    const x1 = ox + tx[i] * scale;
    const y1 = oy + ty[i] * scale;
    const w0 = b.w0 * scale * thick * Math.sqrt(prog[i]) * 0.5;
    const w1 = b.w1 * scale * thick * prog[i] * 0.5;
    const nx = -Math.sin(ang[i]);
    const ny = Math.cos(ang[i]);
    const limb = Skia.PathBuilder.Make();
    limb.moveTo(x0 + nx * w0, y0 + ny * w0);
    limb.lineTo(x1 + nx * w1, y1 + ny * w1);
    limb.lineTo(x1 - nx * w1, y1 - ny * w1);
    limb.lineTo(x0 - nx * w0, y0 - ny * w0);
    limb.close();
    canvas.drawPath(limb.detach(), bark);
    canvas.drawCircle(x1, y1, w1, bark);
    if (i === 0) {
      const flare = Skia.PathBuilder.Make();
      flare.moveTo(x0 - w0 * 2.1, y0 + 1);
      flare.quadTo(x0 - w0 * 0.9, y0 - w0 * 0.2, x0 - w0 * 0.85, y0 - w0 * 2.2);
      flare.lineTo(x0 + w0 * 0.85, y0 - w0 * 2.2);
      flare.quadTo(x0 + w0 * 0.9, y0 - w0 * 0.2, x0 + w0 * 2.1, y0 + 1);
      flare.close();
      canvas.drawPath(flare.detach(), bark);
    }
    if (b.depth <= 1) {
      const hl = Skia.PathBuilder.Make();
      hl.moveTo(x0 - nx * w0 * 0.55, y0 - ny * w0 * 0.55);
      hl.lineTo(x1 - nx * w1 * 0.55, y1 - ny * w1 * 0.55);
      hl.lineTo(x1 - nx * w1 * 0.1, y1 - ny * w1 * 0.1);
      hl.lineTo(x0 - nx * w0 * 0.1, y0 - ny * w0 * 0.1);
      hl.close();
      canvas.drawPath(hl.detach(), barkLight);
    }
  }

  // Foliage in three tonal layers: shadow, body, light. Gives the canopy volume.
  const nc = m.clusters.length;
  const cx: number[] = new Array(nc);
  const cy: number[] = new Array(nc);
  const cs: number[] = new Array(nc);
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  let minX = 1e9;
  let maxX = -1e9;
  for (let c = 0; c < nc; c++) {
    const cl = m.clusters[c];
    // In winter only a few leaves cling on.
    const s = easeBack((g - cl.birth) / 0.1) * (winter ? (noise(c + 17) < 0.22 ? 0.3 : 0) : 1);
    cs[c] = s;
    const flutter = Math.sin(t * 2.2 + cl.phase) * 0.012 * (0.6 + wind * 1.5);
    cx[c] = ox + (tx[cl.branch] + flutter) * scale;
    cy[c] = oy + (ty[cl.branch] - cl.r * 0.25) * scale;
    if (s > 0.05) {
      sumX += cx[c];
      sumY += cy[c];
      count++;
      if (cx[c] < minX) minX = cx[c];
      if (cx[c] > maxX) maxX = cx[c];
    }
  }
  // Shadow layer under each puff separates the canopy into soft, overlapping volumes.
  const shade = fill(pal.leafDark, 0.92);
  for (let c = 0; c < nc; c++) {
    const s = cs[c];
    if (s <= 0.01) continue;
    const cl = m.clusters[c];
    const r = cl.r * scale * s;
    canvas.drawCircle(cx[c] + r * 0.06, cy[c] + r * 0.16, r * 1.04, shade);
    for (let k = 0; k < 3; k++) {
      const a = cl.sat[k * 3];
      const d = cl.sat[k * 3 + 1];
      canvas.drawCircle(cx[c] + Math.cos(a) * r * d + r * 0.05, cy[c] + Math.sin(a) * r * d + r * 0.14, r * cl.sat[k * 3 + 2] * 1.02, shade);
    }
  }
  // Lit layer: a soft gradient per puff, brightest toward the sun (upper right).
  const lit = Skia.Paint();
  lit.setAntiAlias(true);
  const cLight = Skia.Color(pal.leafLight);
  const cBody = Skia.Color(pal.leaf);
  const cDark = Skia.Color(pal.leafDark);
  for (let c = 0; c < nc; c++) {
    const s = cs[c];
    if (s <= 0.01) continue;
    const cl = m.clusters[c];
    const r = cl.r * scale * s;
    lit.setShader(
      Skia.Shader.MakeRadialGradient({ x: cx[c] + r * 0.35, y: cy[c] - r * 0.5 }, r * 1.55, [cLight, cBody, cDark], [0, 0.5, 1], 0),
    );
    canvas.drawCircle(cx[c], cy[c], r * 0.94, lit);
    for (let k = 0; k < 3; k++) {
      const a = cl.sat[k * 3];
      const d = cl.sat[k * 3 + 1];
      canvas.drawCircle(cx[c] + Math.cos(a) * r * d, cy[c] + Math.sin(a) * r * d, r * cl.sat[k * 3 + 2] * 0.9, lit);
    }
  }

  // Blossoms: five-petal flowers that breathe with the wind.
  if (g > 0.68 && !winter) {
    const petal = fill(pal.night ? '#C9B8D6' : '#F7C9D9');
    const petalHi = fill('#FFFFFF', pal.night ? 0.5 : 0.9);
    const heart = fill('#F2C14E');
    for (let i = 0; i < m.blossoms.length; i++) {
      const bl = m.blossoms[i];
      const s = easeBack((g - bl.birth) / 0.06) * cs[bl.cluster];
      if (s <= 0.02) continue;
      const cl = m.clusters[bl.cluster];
      const x = cx[bl.cluster] + bl.ox * cl.r * scale * 0.9;
      const y = cy[bl.cluster] + bl.oy * cl.r * scale * 0.9;
      const pr = bl.r * scale * s * (1 + Math.sin(t * 3 + i) * 0.04);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + i;
        canvas.drawCircle(x + Math.cos(a) * pr * 0.75, y + Math.sin(a) * pr * 0.75, pr * 0.62, k === 0 ? petalHi : petal);
      }
      canvas.drawCircle(x, y, pr * 0.32, heart);
    }
  }

  // Fruit (pomegranates) hanging on short stems, swinging a little.
  if (g > 0.94 && !winter) {
    const stem = Skia.Paint();
    stem.setAntiAlias(true);
    stem.setStyle(1);
    stem.setStrokeWidth(Math.max(1, 0.006 * scale));
    stem.setColor(Skia.Color(pal.bark));
    const fruit = fill(pal.night ? '#8E3B3B' : '#D2463C');
    const shine = fill('#FFFFFF', pal.night ? 0.25 : 0.55);
    for (let i = 0; i < m.fruits.length; i++) {
      const f = m.fruits[i];
      const s = easeBack((g - f.birth) / 0.04) * cs[f.cluster];
      if (s <= 0.02) continue;
      const cl = m.clusters[f.cluster];
      const topX = cx[f.cluster] + f.ox * cl.r * scale;
      const topY = cy[f.cluster] + cl.r * scale * 0.55;
      const swing = Math.sin(t * 1.9 + i * 1.3) * (0.12 + wind * 0.3);
      const len = 0.035 * scale;
      const fx = topX + Math.sin(swing) * len;
      const fy = topY + Math.cos(swing) * len;
      const line = Skia.PathBuilder.Make();
      line.moveTo(topX, topY);
      line.lineTo(fx, fy);
      canvas.drawPath(line.detach(), stem);
      const r = f.r * scale * s;
      canvas.drawCircle(fx, fy + r * 0.6, r, fruit);
      canvas.drawCircle(fx - r * 0.35, fy + r * 0.25, r * 0.3, shine);
    }
  }

  return count > 0 ? { cx: sumX / count, cy: sumY / count, spread: Math.max(20, maxX - minX) } : { cx: ox, cy: oy - 0.15 * scale, spread: 30 };
}

function hill(canvas: SkCanvas, w: number, y: number, amp: number, phase: number, color: string, bottom: number) {
  'worklet';
  const p = Skia.PathBuilder.Make();
  p.moveTo(0, y);
  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    const x0 = ((i - 1) / steps) * w;
    const x1 = (i / steps) * w;
    const y1 = y + Math.sin(i * 1.3 + phase) * amp;
    p.quadTo((x0 + x1) / 2, y + Math.sin((i - 0.5) * 1.3 + phase) * amp * 1.4, x1, y1);
  }
  p.lineTo(w, bottom);
  p.lineTo(0, bottom);
  p.close();
  canvas.drawPath(p.detach(), fill(color));
}

/** Where the waterfall's pool sits; the river starts here. */
function poolAt(w: number, h: number, groundY: number) {
  'worklet';
  return { x: w * 0.2, y: groundY - h * 0.035 };
}

const STREAMS = [
  { x: 0.115, w: 0.038, lip: 0.255 },
  { x: 0.185, w: 0.03, lip: 0.235 },
  { x: 0.245, w: 0.022, lip: 0.205 },
];

/** A mossy rock cliff behind the trees with three streams pouring down it. */
function drawFalls(canvas: SkCanvas, w: number, h: number, groundY: number, t: number, pal: GardenPalette) {
  'worklet';
  const night = pal.night;
  const pool = poolAt(w, h, groundY);
  const top = groundY - h * 0.3;
  // The cliff: a rounded boulder shape with a lighter face catching the light.
  const rock = Skia.PathBuilder.Make();
  rock.moveTo(w * 0.02, pool.y + h * 0.02);
  rock.cubicTo(w * 0.0, top + h * 0.12, w * 0.04, top + h * 0.02, w * 0.11, top + h * 0.01);
  rock.cubicTo(w * 0.17, top - h * 0.02, w * 0.25, top + h * 0.0, w * 0.29, top + h * 0.05);
  rock.cubicTo(w * 0.35, top + h * 0.09, w * 0.37, top + h * 0.2, w * 0.36, pool.y + h * 0.02);
  rock.close();
  const rp = Skia.Paint();
  rp.setAntiAlias(true);
  rp.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: w * 0.04, y: top },
      { x: w * 0.34, y: pool.y },
      [Skia.Color(night ? '#3A4058' : '#8E8780'), Skia.Color(night ? '#242A3E' : '#5E5852')],
      null,
      0,
    ),
  );
  canvas.drawPath(rock.detach(), rp);
  // Facets and ledges.
  const facet = fill(night ? '#454B66' : '#A39B92', 0.55);
  const ledge = Skia.PathBuilder.Make();
  ledge.moveTo(w * 0.05, top + h * 0.1);
  ledge.quadTo(w * 0.09, top + h * 0.05, w * 0.12, top + h * 0.06);
  ledge.lineTo(w * 0.1, top + h * 0.14);
  ledge.close();
  canvas.drawPath(ledge.detach(), facet);
  const ledge2 = Skia.PathBuilder.Make();
  ledge2.moveTo(w * 0.29, top + h * 0.08);
  ledge2.quadTo(w * 0.33, top + h * 0.12, w * 0.34, top + h * 0.2);
  ledge2.lineTo(w * 0.3, top + h * 0.16);
  ledge2.close();
  canvas.drawPath(ledge2.detach(), facet);

  // The streams: bright water with streaks that run down the face.
  const water = Skia.Paint();
  water.setAntiAlias(true);
  for (let i = 0; i < STREAMS.length; i++) {
    const st = STREAMS[i];
    const x = w * st.x;
    const sw = w * st.w;
    const y0 = groundY - h * st.lip;
    const y1 = pool.y + h * 0.005;
    water.setShader(
      Skia.Shader.MakeLinearGradient({ x, y: y0 }, { x, y: y1 }, [Skia.Color(night ? '#7E9CC4' : '#D6F2FA'), Skia.Color(night ? '#4D6C9A' : '#79C6E0')], null, 0),
    );
    const fall = Skia.PathBuilder.Make();
    // A curved lip at the top where the water tips over the edge.
    fall.moveTo(x - sw * 0.55, y0 + h * 0.006);
    fall.quadTo(x, y0 - h * 0.012, x + sw * 0.55, y0 + h * 0.006);
    fall.lineTo(x + sw * 0.62, y1);
    fall.lineTo(x - sw * 0.62, y1);
    fall.close();
    canvas.drawPath(fall.detach(), water);
    // Flowing streaks
    const streak = Skia.Paint();
    streak.setAntiAlias(true);
    streak.setStyle(1);
    streak.setStrokeCap(1);
    streak.setStrokeWidth(Math.max(1, sw * 0.12));
    streak.setColor(Skia.Color('#FFFFFF'));
    for (let k = 0; k < 5; k++) {
      const lane = x + (k / 4 - 0.5) * sw * 0.8;
      const ph = (t * (0.55 + i * 0.12) + noise(i * 10 + k + 900)) % 1;
      const len = (y1 - y0) * 0.22;
      const ya = y0 + ph * (y1 - y0 + len) - len;
      const yb = Math.min(y1, ya + len);
      if (yb <= y0) continue;
      streak.setAlphaf((night ? 0.35 : 0.6) * Math.sin(ph * Math.PI));
      const sp = Skia.PathBuilder.Make();
      sp.moveTo(lane, Math.max(y0, ya));
      sp.lineTo(lane, yb);
      canvas.drawPath(sp.detach(), streak);
    }
  }

  // Moss and greenery clinging to the rock.
  const moss = [pal.leafDark, pal.leaf, pal.leafLight];
  const clumps: [number, number, number][] = [
    [0.05, 0.06, 0.035],
    [0.09, 0.0, 0.03],
    [0.155, -0.012, 0.022],
    [0.3, 0.04, 0.03],
    [0.34, 0.12, 0.028],
    [0.03, 0.17, 0.03],
    [0.335, 0.22, 0.026],
  ];
  for (let i = 0; i < clumps.length; i++) {
    const [cx, cy, r] = clumps[i];
    const sway = Math.sin(t * 1.2 + i) * h * 0.002;
    for (let k = 0; k < 3; k++) {
      canvas.drawCircle(w * cx + (k - 1) * h * r * 0.7 + sway, top + h * cy + (k === 1 ? -h * r * 0.35 : 0), h * r * (k === 1 ? 1 : 0.75), fill(moss[(i + k) % 3]));
    }
  }
}

/** The pool at the foot of the falls: churning foam and a soft mist. */
function drawPool(canvas: SkCanvas, w: number, h: number, groundY: number, t: number, night: boolean) {
  'worklet';
  const pool = poolAt(w, h, groundY);
  const pw = w * 0.36;
  const ph = h * 0.05;
  canvas.drawOval(Skia.XYWHRect(pool.x - pw / 2 - 3, pool.y - ph / 2 + 2, pw + 6, ph + 4), fill(night ? '#1E3040' : '#86B77B', 0.9));
  const pp = Skia.Paint();
  pp.setAntiAlias(true);
  pp.setShader(
    Skia.Shader.MakeLinearGradient({ x: 0, y: pool.y - ph / 2 }, { x: 0, y: pool.y + ph / 2 }, [Skia.Color(night ? '#3E5E8C' : '#A8DDEB'), Skia.Color(night ? '#2A4470' : '#6FB9D2')], null, 0),
  );
  canvas.drawOval(Skia.XYWHRect(pool.x - pw / 2, pool.y - ph / 2, pw, ph), pp);
  // Foam where each stream lands.
  for (let i = 0; i < STREAMS.length; i++) {
    const x = w * STREAMS[i].x;
    for (let k = 0; k < 4; k++) {
      const r = h * (0.009 + 0.004 * Math.abs(Math.sin(t * 5 + i * 2 + k * 1.7)));
      canvas.drawCircle(x + (k - 1.5) * w * STREAMS[i].w * 0.45, pool.y - h * 0.004 + Math.sin(t * 4 + k) * 1.2, r, fill('#FFFFFF', night ? 0.55 : 0.92));
    }
  }
  // Mist rising off the water.
  const mist = fill('#FFFFFF', night ? 0.12 : 0.32);
  mist.setMaskFilter(Skia.MaskFilter.MakeBlur(0, h * 0.02, true));
  canvas.drawOval(Skia.XYWHRect(pool.x - pw * 0.42, pool.y - h * 0.06 + Math.sin(t * 0.8) * 2, pw * 0.84, h * 0.06), mist);
}

/** Point on the river's centre line, u = 0 (far, by the hills) … 1 (near, bottom of the view). */
function riverPoint(w: number, h: number, groundY: number, u: number) {
  'worklet';
  // A gentle S-curve that stays left of the tree.
  const pool = poolAt(w, h, groundY);
  const x0 = pool.x + w * 0.06;
  const y0 = pool.y + h * 0.012;
  const x1 = w * 0.4;
  const y1 = groundY + h * 0.03;
  const x2 = w * 0.06;
  const y2 = groundY + h * 0.11;
  const x3 = w * 0.26;
  const y3 = h * 1.03;
  const a = 1 - u;
  return {
    x: a * a * a * x0 + 3 * a * a * u * x1 + 3 * a * u * u * x2 + u * u * u * x3,
    y: a * a * a * y0 + 3 * a * a * u * y1 + 3 * a * u * u * y2 + u * u * u * y3,
  };
}

/** "Gardens beneath which rivers flow": a stream through the meadow, with moving light on it. */
function drawRiver(canvas: SkCanvas, w: number, h: number, groundY: number, t: number, night: boolean) {
  'worklet';
  const steps = 24;
  const left: { x: number; y: number }[] = [];
  const right: { x: number; y: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const c = riverPoint(w, h, groundY, u);
    const n = riverPoint(w, h, groundY, Math.min(1, u + 0.01));
    const dx = n.x - c.x;
    const dy = n.y - c.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const half = h * (0.005 + 0.07 * u * u);
    left.push({ x: c.x - (dy / len) * half, y: c.y + (dx / len) * half });
    right.push({ x: c.x + (dy / len) * half, y: c.y - (dx / len) * half });
  }
  const bank = Skia.PathBuilder.Make();
  const water = Skia.PathBuilder.Make();
  bank.moveTo(left[0].x, left[0].y);
  water.moveTo(left[0].x, left[0].y);
  for (let i = 1; i <= steps; i++) {
    bank.lineTo(left[i].x - 2, left[i].y + 1);
    water.lineTo(left[i].x, left[i].y);
  }
  for (let i = steps; i >= 0; i--) {
    bank.lineTo(right[i].x + 2, right[i].y + 1);
    water.lineTo(right[i].x, right[i].y);
  }
  bank.close();
  water.close();
  canvas.drawPath(bank.detach(), fill(night ? '#1E3040' : '#86B77B', 0.9));
  const wp = Skia.Paint();
  wp.setAntiAlias(true);
  wp.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: 0, y: groundY - h * 0.04 },
      { x: 0, y: h },
      [Skia.Color(night ? '#3A5A86' : '#BFE6EE'), Skia.Color(night ? '#22385C' : '#7CC3D6')],
      null,
      0,
    ),
  );
  canvas.drawPath(water.detach(), wp);
  // Flowing glints: travel downstream along the centre line.
  const glint = fill('#FFFFFF', 0.7);
  for (let i = 0; i < 9; i++) {
    const u = (t * 0.05 + noise(i + 300)) % 1;
    const c = riverPoint(w, h, groundY, u);
    const sz = h * (0.004 + 0.02 * u * u);
    glint.setAlphaf((night ? 0.35 : 0.75) * Math.sin(u * Math.PI));
    canvas.drawOval(Skia.XYWHRect(c.x - sz * 1.6 + (noise(i + 310) - 0.5) * sz * 3, c.y - sz * 0.25, sz * 3.2, sz * 0.5), glint);
  }
}

/** A date palm: curved, ringed trunk and drooping fronds that sway. */
function drawPalm(canvas: SkCanvas, x: number, baseY: number, hgt: number, g: number, t: number, wind: number, pal: GardenPalette) {
  'worklet';
  const grow = clamp01(g);
  const ht = hgt * (0.55 + 0.45 * grow);
  const sway = Math.sin(t * 0.9) * 0.04 * (0.6 + wind);
  const topX = x + Math.sin(0.12 + sway) * ht;
  const topY = baseY - Math.cos(0.12 + sway) * ht;
  const trunk = Skia.Paint();
  trunk.setAntiAlias(true);
  trunk.setStyle(1);
  trunk.setStrokeCap(1);
  trunk.setStrokeWidth(Math.max(3, ht * 0.06));
  trunk.setColor(Skia.Color(pal.night ? '#3E3442' : '#9A7652'));
  const tp = Skia.PathBuilder.Make();
  tp.moveTo(x, baseY);
  tp.quadTo(x - ht * 0.05, baseY - ht * 0.55, topX, topY);
  canvas.drawPath(tp.detach(), trunk);
  const ring = fill(pal.night ? '#2E2632' : '#7E5E40', 0.8);
  for (let i = 1; i < 9; i++) {
    const u = i / 9;
    const px = (1 - u) * (1 - u) * x + 2 * (1 - u) * u * (x - ht * 0.05) + u * u * topX;
    const py = (1 - u) * (1 - u) * baseY + 2 * (1 - u) * u * (baseY - ht * 0.55) + u * u * topY;
    canvas.drawOval(Skia.XYWHRect(px - ht * 0.032, py - 1, ht * 0.064, 2.2), ring);
  }
  const frondCol = [pal.leafDark, pal.leaf, pal.leafLight];
  for (let k = 0; k < 8; k++) {
    const base = -Math.PI / 2 + (k - 3.5) * 0.42;
    const a = base + Math.sin(t * 1.3 + k) * 0.06 * (0.6 + wind) + sway;
    const len = ht * (0.42 + noise(k + 400) * 0.12);
    const ex = topX + Math.cos(a) * len;
    const ey = topY + Math.sin(a) * len + len * 0.45 * Math.abs(Math.cos(a));
    const mx = topX + Math.cos(a) * len * 0.55;
    const my = topY + Math.sin(a) * len * 0.55 - len * 0.12;
    const fr = Skia.PathBuilder.Make();
    fr.moveTo(topX, topY);
    fr.quadTo(mx, my - len * 0.08, ex, ey);
    fr.quadTo(mx, my + len * 0.1, topX, topY);
    canvas.drawPath(fr.detach(), fill(frondCol[k % 3]));
  }
  if (g > 0.95) {
    const date = fill(pal.night ? '#6E4A2E' : '#C9772E');
    for (let i = 0; i < 7; i++) {
      canvas.drawCircle(topX - 6 + (i % 4) * 4, topY + 6 + Math.floor(i / 4) * 4, 2.4, date);
    }
  }
}

/** Far on the hill: a white palace with golden domes, catching the light. */
function drawPalace(canvas: SkCanvas, mx: number, my: number, ms: number, pal: GardenPalette) {
  'worklet';
  const wall = fill(pal.night ? pal.masjid : '#FBF7EE');
  const shade = fill(pal.night ? '#202A44' : '#E9E0CF');
  const gold = fill(pal.night ? '#5B5A6E' : '#E2BB5C');
  const domeAt = (cx: number, base: number, dw: number, dh: number, paint: SkPaint) => {
    const d = Skia.PathBuilder.Make();
    d.moveTo(cx - dw / 2, base);
    d.cubicTo(cx - dw / 2, base - dh * 0.62, cx - dw * 0.16, base - dh * 0.72, cx, base - dh);
    d.cubicTo(cx + dw * 0.16, base - dh * 0.72, cx + dw / 2, base - dh * 0.62, cx + dw / 2, base);
    d.close();
    canvas.drawPath(d.detach(), paint);
  };
  canvas.drawRect(Skia.XYWHRect(mx - 34 * ms, my - 18 * ms, 68 * ms, 20 * ms), wall);
  canvas.drawRect(Skia.XYWHRect(mx, my - 18 * ms, 34 * ms, 20 * ms), shade);
  domeAt(mx, my - 17 * ms, 30 * ms, 30 * ms, gold);
  domeAt(mx - 22 * ms, my - 17 * ms, 14 * ms, 13 * ms, gold);
  domeAt(mx + 22 * ms, my - 17 * ms, 14 * ms, 13 * ms, gold);
  for (const side of [-1, 1]) {
    const tx = mx + side * 40 * ms;
    canvas.drawRect(Skia.XYWHRect(tx - 2.5 * ms, my - 50 * ms, 5 * ms, 52 * ms), wall);
    const cap = Skia.PathBuilder.Make();
    cap.moveTo(tx - 3.5 * ms, my - 49 * ms);
    cap.lineTo(tx, my - 60 * ms);
    cap.lineTo(tx + 3.5 * ms, my - 49 * ms);
    cap.close();
    canvas.drawPath(cap.detach(), gold);
  }
  const win = fill(pal.night ? '#F3C771' : '#E5D6BC');
  for (let i = -2; i <= 2; i++) canvas.drawRect(Skia.XYWHRect(mx + i * 11 * ms - 2 * ms, my - 12 * ms, 4 * ms, 8 * ms), win);
}

export function drawGardenScene(canvas: SkCanvas, f: GardenFrame) {
  'worklet';
  const { width: w, height: h, t } = f;
  const pal: GardenPalette = f.winter ? { ...f.palette, ...WINTER_LEAVES } : f.palette;
  // A deeper meadow than a plain landscape: room for the river to wind toward you.
  const groundY = h * 0.79;

  // Sky
  const sky = Skia.Paint();
  sky.setShader(Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: 0, y: groundY }, [Skia.Color(pal.skyTop), Skia.Color(pal.skyBottom)], null, 0));
  canvas.drawRect(Skia.XYWHRect(0, 0, w, h), sky);
  // A luminous band along the horizon: the light of a garden that isn't quite of this world.
  const haze = Skia.Paint();
  haze.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: 0, y: groundY - h * 0.42 },
      { x: 0, y: groundY },
      [withAlpha(pal.night ? '#3A4766' : '#FFF4D6', 0), withAlpha(pal.night ? '#3A4766' : '#FFF4D6', pal.night ? 0.35 : 0.75)],
      null,
      0,
    ),
  );
  canvas.drawRect(Skia.XYWHRect(0, groundY - h * 0.42, w, h * 0.42), haze);

  // Sun or crescent, with a soft glow.
  const sunX = w * 0.8;
  const sunY = h * (pal.night ? 0.16 : 0.2);
  const glow = Skia.Paint();
  glow.setShader(
    Skia.Shader.MakeRadialGradient({ x: sunX, y: sunY }, h * 0.22, [withAlpha(pal.glow, 0.95), withAlpha(pal.glow, 0)], null, 0),
  );
  canvas.drawCircle(sunX, sunY, h * 0.22, glow);
  const sr = h * 0.05;
  if (pal.night) {
    const moon = Skia.PathBuilder.Make();
    moon.addCircle(sunX, sunY, sr);
    const bite = Skia.PathBuilder.Make();
    bite.addCircle(sunX + sr * 0.45, sunY - sr * 0.25, sr * 0.85);
    const crescent = Skia.Path.MakeFromOp(moon.detach(), bite.detach(), 0);
    if (crescent) canvas.drawPath(crescent, fill(pal.sun));
    for (let i = 0; i < 18; i++) {
      const x = noise(i) * w;
      const y = noise(i + 40) * groundY * 0.6;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.6 + noise(i + 7)) + i));
      canvas.drawCircle(x, y, 0.6 + noise(i + 9) * 1.1, fill('#DDE4F2', tw));
    }
  } else {
    // Soft rays of light fanning down from the sun, slowly breathing.
    const ray = Skia.Paint();
    ray.setAntiAlias(true);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (0.58 + i * 0.07) + Math.sin(t * 0.25 + i) * 0.015;
      const len = h * 1.3;
      const spread = 0.022 + noise(i + 500) * 0.02;
      const ex1 = sunX + Math.cos(a - spread) * len;
      const ey1 = sunY + Math.sin(a - spread) * len;
      const ex2 = sunX + Math.cos(a + spread) * len;
      const ey2 = sunY + Math.sin(a + spread) * len;
      ray.setShader(
        Skia.Shader.MakeLinearGradient({ x: sunX, y: sunY }, { x: (ex1 + ex2) / 2, y: (ey1 + ey2) / 2 }, [withAlpha('#FFFBEA', 0.26 + 0.08 * Math.sin(t * 0.5 + i)), withAlpha('#FFFBEA', 0)], null, 0),
      );
      const beam = Skia.PathBuilder.Make();
      beam.moveTo(sunX, sunY);
      beam.lineTo(ex1, ey1);
      beam.lineTo(ex2, ey2);
      beam.close();
      canvas.drawPath(beam.detach(), ray);
    }
    canvas.drawCircle(sunX, sunY, sr, fill(pal.sun));
    // Two slow clouds
    const cloud = fill('#FFFFFF', 0.85);
    for (let i = 0; i < 2; i++) {
      const span = w + 160;
      const x = ((noise(i + 3) * span + t * (6 + i * 3)) % span) - 80;
      const y = h * (0.12 + i * 0.13);
      const s = h * (0.035 + i * 0.008);
      canvas.drawOval(Skia.XYWHRect(x - s * 1.6, y - s * 0.55, s * 3.2, s * 1.1), cloud);
      canvas.drawOval(Skia.XYWHRect(x - s * 0.7, y - s * 1.0, s * 1.6, s * 1.3), cloud);
    }
  }

  if (f.scenery) {
    hill(canvas, w, groundY - h * 0.17, h * 0.03, 0.4, pal.hillFar, h);
    // On the far hill: a white palace with golden domes.
    drawPalace(canvas, w * 0.63, groundY - h * 0.165, h * 0.0016, pal);
    hill(canvas, w, groundY - h * 0.08, h * 0.02, 2.1, pal.hillNear, h);
    drawFalls(canvas, w, h, groundY, t, pal);
  }

  // Ground: a soft mound with grass that moves with the wind.
  const ground = Skia.PathBuilder.Make();
  ground.moveTo(0, groundY + h * 0.02);
  ground.quadTo(w * 0.5, groundY - h * 0.05, w, groundY + h * 0.02);
  ground.lineTo(w, h);
  ground.lineTo(0, h);
  ground.close();
  canvas.drawPath(ground.detach(), fill(pal.ground));
  const lower = Skia.PathBuilder.Make();
  lower.moveTo(0, groundY + h * 0.09);
  lower.quadTo(w * 0.5, groundY + h * 0.05, w, groundY + h * 0.09);
  lower.lineTo(w, h);
  lower.lineTo(0, h);
  lower.close();
  canvas.drawPath(lower.detach(), fill(pal.groundDark));

  if (f.scenery) {
    drawRiver(canvas, w, h, groundY, t, pal.night);
    drawPool(canvas, w, h, groundY, t, pal.night);
  }

  const grass = Skia.Paint();
  grass.setAntiAlias(true);
  grass.setStyle(1);
  grass.setStrokeCap(1);
  grass.setStrokeWidth(Math.max(0.8, h * 0.0032));
  grass.setColor(Skia.Color(pal.grass));
  grass.setAlphaf(0.75);
  const blades = Math.round(w / 5);
  for (let i = 0; i < blades; i++) {
    const x = (i / blades) * w + noise(i) * 6;
    if (f.g < WOOD_START + 0.05 && Math.abs(x - w / 2) < w * 0.14) continue;
    const curve = (x - w / 2) / (w / 2);
    const y = groundY - h * 0.05 * (1 - curve * curve) + h * 0.03 + noise(i + 3) * h * 0.04;
    const len = h * (0.02 + noise(i + 5) * 0.025);
    const lean = Math.sin(t * 1.4 + x * 0.04) * (0.25 + f.gust * 0.5) + f.bend * 0.3;
    const blade = Skia.PathBuilder.Make();
    blade.moveTo(x, y);
    blade.quadTo(x + lean * len * 0.3, y - len * 0.6, x + lean * len, y - len);
    canvas.drawPath(blade.detach(), grass);
  }

  // Flowers along the river from the start, filling the whole meadow as the garden grows.
  if (f.scenery && !f.winter) {
    for (let i = 0; i < 10; i++) {
      const u = 0.25 + noise(i + 600) * 0.7;
      const c = riverPoint(w, h, groundY, u);
      const side = i % 2 ? 1 : -1;
      const x = c.x + side * h * (0.02 + 0.06 * u * u + 0.01);
      const y = c.y + noise(i + 610) * h * 0.01;
      const r = h * (0.005 + 0.006 * u);
      const col = i % 3 === 0 ? '#F7C9D9' : i % 3 === 1 ? '#FFFFFF' : '#C9B6F2';
      for (let k = 0; k < 5; k++) {
        const a2 = (k / 5) * Math.PI * 2 + Math.sin(t * 0.8 + i) * 0.2;
        canvas.drawCircle(x + Math.cos(a2) * r, y + Math.sin(a2) * r, r * 0.8, fill(pal.night ? '#8E8FB0' : col));
      }
      canvas.drawCircle(x, y, r * 0.5, fill('#F2C14E'));
    }
  }
  if (f.g > 0.6 && !f.winter) {
    const fa = clamp01((f.g - 0.6) / 0.25);
    const count = Math.round(4 + fa * 10);
    for (let i = 0; i < count; i++) {
      const x = w * (0.06 + noise(i + 70) * 0.88);
      if (Math.abs(x - w / 2) < w * 0.08) continue;
      const curve = (x - w / 2) / (w / 2);
      const y = groundY - h * 0.05 * (1 - curve * curve) + h * 0.045 + noise(i + 80) * h * 0.03;
      const r = h * 0.009 * Math.min(1, fa * 1.5);
      const col = i % 3 === 0 ? '#F7C9D9' : i % 3 === 1 ? '#FFFFFF' : '#F6D27A';
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + Math.sin(t + i) * 0.2;
        canvas.drawCircle(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.8, fill(pal.night ? '#8E8FB0' : col));
      }
      canvas.drawCircle(x, y, r * 0.55, fill('#F2C14E'));
    }
  }

  const scale = h * 0.6;
  const wind = f.gust;
  const treeY = groundY - h * 0.015;
  // Companion trees join at Garden, and they're full grown in the Orchard.
  if (f.g > 0.84) {
    const cg = 0.5 + clamp01((f.g - 0.84) / 0.16) * 0.48;
    // Companions stand on the right so the waterfall on the left stays in view.
    drawPalm(canvas, w * 0.9, treeY + h * 0.03, h * 0.42, cg, t + 1.3, wind * 0.6, pal);
    drawTree(canvas, f.left, w * 0.76, treeY + h * 0.07, scale * 0.32, cg, t + 2.1, wind * 0.6, f.bend * 0.5, pal, !!f.winter);
  }
  if (f.g > WOOD_START) {
    const sh = fill(pal.night ? '#0B1322' : '#2F4A2C', 0.22 * clamp01((f.g - WOOD_START) / 0.2));
    sh.setMaskFilter(Skia.MaskFilter.MakeBlur(0, h * 0.012, true));
    const sw = scale * (0.18 + 0.42 * clamp01((f.g - WOOD_START) / 0.5));
    canvas.drawOval(Skia.XYWHRect(w * 0.5 - sw / 2 + f.bend * 6, treeY - h * 0.012, sw, h * 0.03), sh);
  }
  const crown = drawTree(canvas, f.main, w * 0.5, treeY, scale, f.g, t, wind, f.bend, pal, !!f.winter);

  // Winter: a few amber leaves let go and drift down.
  if (f.winter && f.g > WOOD_START) {
    for (let i = 0; i < 7; i++) {
      const period = 6 + (i % 3) * 1.7;
      const ph = (t / period + noise(i + 51)) % 1;
      const x = crown.cx + (noise(i + 61) - 0.5) * crown.spread * 1.3 + Math.sin(t * 1.1 + i) * 14 + ph * 24;
      const y = crown.cy + ph * (groundY - crown.cy);
      const leaf = fill(i % 2 ? '#C98B4E' : '#A86B3A', Math.sin(ph * Math.PI) * 0.9);
      canvas.save();
      canvas.rotate((t * 70 + i * 60) % 360, x, y);
      canvas.drawOval(Skia.XYWHRect(x - 4, y - 2, 8, 4), leaf);
      canvas.restore();
    }
  }

  // Petals drifting down from a blossoming tree.
  if (f.g > 0.72 && !f.winter) {
    const petal = fill(pal.night ? '#B9A8C9' : '#F7C9D9', 0.95);
    for (let i = 0; i < 9; i++) {
      const period = 5.5 + (i % 4) * 1.3;
      const ph = (t / period + noise(i + 11)) % 1;
      const x = crown.cx + (noise(i + 21) - 0.5) * crown.spread * 1.2 + Math.sin(t * 1.3 + i) * 10 + ph * 18;
      const y = crown.cy + ph * (groundY - crown.cy);
      const a = Math.sin(ph * Math.PI);
      petal.setAlphaf(a * 0.95);
      canvas.save();
      canvas.rotate((t * 90 + i * 40) % 360, x, y);
      canvas.drawOval(Skia.XYWHRect(x - 3.2, y - 1.8, 6.4, 3.6), petal);
      canvas.restore();
    }
  }

  if (!pal.night && f.scenery) {
    // Two birds gliding far away.
    const bird = Skia.Paint();
    bird.setAntiAlias(true);
    bird.setStyle(1);
    bird.setStrokeCap(1);
    bird.setStrokeWidth(1.4);
    bird.setColor(Skia.Color('#6B6F74'));
    bird.setAlphaf(0.55);
    for (let i = 0; i < 2; i++) {
      const span = w + 80;
      const bx = ((t * (9 + i * 4) + noise(i + 700) * span) % span) - 40;
      const by = h * (0.28 + i * 0.07) + Math.sin(t * 0.7 + i) * 4;
      const flap = Math.sin(t * 6 + i * 2) * 3;
      const b = Skia.PathBuilder.Make();
      b.moveTo(bx - 6, by - flap * 0.5);
      b.quadTo(bx - 3, by - 3 - flap, bx, by);
      b.quadTo(bx + 3, by - 3 - flap, bx + 6, by - flap * 0.5);
      canvas.drawPath(b.detach(), bird);
    }
    // Motes of light drifting upward: quiet, slow, golden.
    for (let i = 0; i < 12; i++) {
      const life = (t * 0.06 + noise(i + 800)) % 1;
      const x = w * noise(i + 810) + Math.sin(t * 0.8 + i) * 8;
      const y = groundY - life * h * 0.7;
      canvas.drawCircle(x, y, 1.3 + noise(i + 820) * 1.2, fill('#FFF2C4', Math.sin(life * Math.PI) * 0.75));
    }
    // Butterflies around the canopy once it has grown.
    if (f.g > 0.5 && !f.winter) {
      for (let i = 0; i < 2; i++) {
        const cxB = crown.cx + Math.sin(t * (0.45 + i * 0.2) + i * 3) * crown.spread * 0.75;
        const cyB = crown.cy + h * 0.14 + Math.cos(t * (0.6 + i * 0.15) + i) * h * 0.08;
        const wing = Math.abs(Math.sin(t * 14 + i * 5));
        const colA = i ? '#F6C667' : '#F7A8C4';
        canvas.drawOval(Skia.XYWHRect(cxB - 5 * wing - 1, cyB - 3, 5 * wing, 6), fill(colA, 0.95));
        canvas.drawOval(Skia.XYWHRect(cxB + 1, cyB - 3, 5 * wing, 6), fill(colA, 0.95));
        canvas.drawOval(Skia.XYWHRect(cxB - 0.8, cyB - 2.5, 1.6, 5), fill('#5A4A3A'));
      }
    }
  }

  // Fireflies after dark.
  if (pal.night && f.g > 0.25) {
    const blur = Skia.MaskFilter.MakeBlur(0, 3.5, true);
    for (let i = 0; i < 7; i++) {
      const x = crown.cx + Math.sin(t * (0.25 + noise(i) * 0.3) + i * 2) * crown.spread * 0.9;
      const y = crown.cy + h * 0.1 + Math.cos(t * (0.2 + noise(i + 4) * 0.3) + i) * h * 0.18;
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(t * (1 + noise(i + 2)) + i));
      const halo = fill('#F6E27A', pulse * 0.7);
      halo.setMaskFilter(blur);
      canvas.drawCircle(x, y, 4, halo);
      canvas.drawCircle(x, y, 1.4, fill('#FFF6C2', pulse));
    }
  }

  // A tap shakes loose petals (or leaves) from where you touched.
  if (f.burstAge < 2.6) {
    const life = f.burstAge;
    const blooming = f.g > 0.72;
    const colorA = blooming ? (pal.night ? '#B9A8C9' : '#F7C9D9') : pal.leaf;
    const colorB = blooming ? '#FFFFFF' : pal.leafLight;
    for (let i = 0; i < 14; i++) {
      const vx = (noise(i + 101) - 0.5) * 140;
      const vy = -40 - noise(i + 131) * 90;
      const x = f.burstX + vx * life + Math.sin(life * 4 + i) * 8;
      const y = f.burstY + vy * life + 0.5 * 160 * life * life;
      if (y > groundY + h * 0.05) continue;
      const alpha = 1 - clamp01(life / 2.6);
      const p = fill(i % 3 === 0 ? colorB : colorA, alpha);
      canvas.save();
      canvas.rotate((life * 240 + i * 50) % 360, x, y);
      canvas.drawOval(Skia.XYWHRect(x - 3.4, y - 1.9, 6.8, 3.8), p);
      canvas.restore();
    }
  }
}
