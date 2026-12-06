/**
 * Phone mockups (1080×2340, a 390×844pt screen at ~2.8×) of four Today-screen designs.
 * Run: node mockups.mjs   → writes option-a.png … option-d.png
 */
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

import { arch, saffMark, scene, star8, text, W } from '../../../marketing/tools/render.mjs';

const H = 2340;
const GREEN = '#0B7A4F';
const ACCENT = '#10A36A';
const INK = '#14161A';
const GREY = '#6B6B70';
const BG = '#F3F3F1';
const S = 2.77; // pt → px

const pt = (v) => v * S;

function page(inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${BG}"/>${inner}</svg>`;
}

function statusBar(dark) {
  const c = dark ? '#FFFFFF' : INK;
  return `${text('1:48', { x: pt(40), y: pt(34), size: pt(15), weight: 600, color: c }).svg}
    <rect x="${W - pt(64)}" y="${pt(22)}" width="${pt(26)}" height="${pt(12)}" rx="${pt(3)}" fill="none" stroke="${c}" stroke-width="2"/>
    <rect x="${W - pt(61)}" y="${pt(25)}" width="${pt(12)}" height="${pt(6)}" rx="${pt(1)}" fill="${c}"/>`;
}

function tabBar() {
  const y = H - pt(96);
  const items = ['Today', 'Gardens', 'Chat', 'You'];
  return `<rect x="${pt(16)}" y="${y}" width="${W - pt(32)}" height="${pt(62)}" rx="${pt(31)}" fill="#FFFFFF" opacity="0.96"/>
    <rect x="${pt(22)}" y="${y + pt(6)}" width="${pt(82)}" height="${pt(50)}" rx="${pt(25)}" fill="#EEF5F1"/>
    ${items
      .map((t, i) => {
        const cx = pt(16) + ((W - pt(32)) / 4) * (i + 0.5);
        return `<circle cx="${cx}" cy="${y + pt(24)}" r="${pt(8)}" fill="none" stroke="${i === 0 ? GREEN : GREY}" stroke-width="5"/>` + text(t, { x: cx, y: y + pt(50), size: pt(11), weight: 500, color: i === 0 ? GREEN : GREY, align: 'center' }).svg;
      })
      .join('')}`;
}

const FRIENDS = [
  { name: 'Ali', bg: '#DCE6F7', fg: '#2F5AA8', sent: true, streak: 12, time: '1:05 PM' },
  { name: 'Vynora', bg: '#EADFF3', fg: '#6B3F8F', sent: false, streak: 4 },
  { name: 'Sara', bg: '#D6EEE4', fg: '#226B52', sent: true, streak: 30, time: '12:40 PM' },
];

function avatar(cx, cy, r, f, ring = true) {
  const ringSvg = ring
    ? f.sent
      ? `<circle cx="${cx}" cy="${cy}" r="${r + pt(4)}" fill="none" stroke="${ACCENT}" stroke-width="${pt(2.5)}"/>`
      : `<circle cx="${cx}" cy="${cy}" r="${r + pt(4)}" fill="none" stroke="#D0D0CB" stroke-width="${pt(2.5)}" stroke-dasharray="${pt(5)} ${pt(4)}"/>`
    : '';
  return `${ringSvg}<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f.bg}"/>${text(f.name[0], { x: cx, y: cy + r * 0.36, size: r, weight: 600, color: f.fg, align: 'center' }).svg}`;
}

function saffList(y) {
  const rowH = pt(64);
  let out = `${text('Your saff', { x: pt(32), y, size: pt(15), weight: 600, color: INK }).svg}
    ${text('2 of 3 sent Dhuhr', { x: W - pt(32), y, size: pt(13), weight: 600, color: GREEN, align: 'right' }).svg}
    <rect x="${pt(16)}" y="${y + pt(12)}" width="${W - pt(32)}" height="${rowH * 3}" rx="${pt(22)}" fill="#FFFFFF"/>`;
  FRIENDS.forEach((f, i) => {
    const cy = y + pt(12) + rowH * i + rowH / 2;
    out += avatar(pt(48), cy, pt(18), f);
    out += text(f.name, { x: pt(80), y: cy - pt(2), size: pt(16), weight: 500, color: INK }).svg;
    out += text(f.sent ? `Sent Dhuhr · ${f.time}` : 'Not sent yet', { x: pt(80), y: cy + pt(16), size: pt(12.5), weight: 400, color: GREY }).svg;
    out += f.sent
      ? ''
      : `<rect x="${W - pt(150)}" y="${cy - pt(16)}" width="${pt(70)}" height="${pt(32)}" rx="${pt(16)}" fill="#EEF5F1"/>` + text('Nudge', { x: W - pt(115), y: cy + pt(5), size: pt(13), weight: 600, color: GREEN, align: 'center' }).svg;
    out += text(`🔥`.length ? `${f.streak}` : '', { x: W - pt(40), y: cy + pt(6), size: pt(15), weight: 500, color: INK, align: 'right' }).svg;
    out += `<path d="${flame(W - pt(70), cy)}" fill="${f.sent ? '#F59E0B' : '#D4D4D1'}"/>`;
    if (i < 2) out += `<rect x="${pt(80)}" y="${y + pt(12) + rowH * (i + 1)}" width="${W - pt(96)}" height="1.5" fill="rgba(0,0,0,0.08)"/>`;
  });
  return out;
}

function flame(x, y) {
  const s = pt(0.55);
  return `M${x} ${y + 12 * s} C${x - 9 * s} ${y + 12 * s} ${x - 11 * s} ${y + 2 * s} ${x - 6 * s} ${y - 6 * s} C${x - 5 * s} ${y - 1 * s} ${x - 2 * s} ${y + 1 * s} ${x - 1 * s} ${y - 2 * s} C${x} ${y - 7 * s} ${x - 2 * s} ${y - 11 * s} ${x + 1 * s} ${y - 15 * s} C${x + 9 * s} ${y - 8 * s} ${x + 10 * s} ${y + 2 * s} ${x + 7 * s} ${y + 8 * s} C${x + 5 * s} ${y + 11 * s} ${x + 2 * s} ${y + 12 * s} ${x} ${y + 12 * s} Z`;
}

function snapButton(x, y, w, label = 'Snap Dhuhr', left = '1:32:06 left') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${pt(58)}" rx="${pt(29)}" fill="${GREEN}"/>
    <rect x="${x + pt(22)}" y="${y + pt(19)}" width="${pt(22)}" height="${pt(18)}" rx="${pt(4)}" fill="none" stroke="#FFFFFF" stroke-width="5"/>
    <circle cx="${x + pt(33)}" cy="${y + pt(28)}" r="${pt(4.5)}" fill="none" stroke="#FFFFFF" stroke-width="5"/>
    ${text(label, { x: x + pt(54), y: y + pt(35), size: pt(17), weight: 600, color: '#FFFFFF' }).svg}
    <rect x="${x + w - pt(124)}" y="${y + pt(8)}" width="${pt(116)}" height="${pt(42)}" rx="${pt(21)}" fill="rgba(255,255,255,0.16)"/>
    ${text(left, { x: x + w - pt(66), y: y + pt(34), size: pt(14), weight: 500, color: '#FFFFFF', align: 'center' }).svg}`;
}

function prayerStrip(y) {
  const items = [
    ['Fajr', '5:24', 'done'],
    ['Dhuhr', '11:57', 'open'],
    ['Asr', '3:21', 'later'],
    ['Maghrib', '4:59', 'later'],
    ['Isha', '6:27', 'later'],
  ];
  const w = (W - pt(32) - pt(8) * 4) / 5;
  return items
    .map(([n, t, st], i) => {
      const x = pt(16) + i * (w + pt(8));
      const bg = st === 'open' ? GREEN : '#FFFFFF';
      const fg = st === 'open' ? '#FFFFFF' : INK;
      const dot =
        st === 'done'
          ? `<circle cx="${x + w / 2}" cy="${y + pt(20)}" r="${pt(9)}" fill="${ACCENT}"/><path d="M${x + w / 2 - pt(4)} ${y + pt(20)} l${pt(3)} ${pt(3)} l${pt(5)} ${-pt(6)}" stroke="#FFF" stroke-width="5" fill="none" stroke-linecap="round"/>`
          : st === 'open'
            ? `<circle cx="${x + w / 2}" cy="${y + pt(20)}" r="${pt(9)}" fill="rgba(255,255,255,0.25)"/><circle cx="${x + w / 2}" cy="${y + pt(20)}" r="${pt(4)}" fill="#FFFFFF"/>`
            : `<circle cx="${x + w / 2}" cy="${y + pt(20)}" r="${pt(8)}" fill="none" stroke="#D0D0CB" stroke-width="4"/>`;
      return `<rect x="${x}" y="${y}" width="${w}" height="${pt(78)}" rx="${pt(18)}" fill="${bg}"/>${dot}
        ${text(n, { x: x + w / 2, y: y + pt(50), size: pt(12.5), weight: 600, color: fg, align: 'center' }).svg}
        ${text(t, { x: x + w / 2, y: y + pt(66), size: pt(11), weight: 400, color: st === 'open' ? 'rgba(255,255,255,0.8)' : GREY, align: 'center' }).svg}`;
    })
    .join('');
}

function label(letter, name) {
  return `<rect x="${pt(16)}" y="${H - pt(150) - pt(36)}" width="0" height="0"/>`;
}
void label;

// ───────────── A · Sky card ─────────────
function optionA() {
  const cardY = pt(56);
  const cardH = pt(330);
  return page(`
    ${statusBar(false)}
    ${text('Sunday, 19 Jumada II', { x: pt(24), y: pt(50) - pt(2), size: pt(13), weight: 600, color: GREY }).svg}
    <clipPath id="ca"><rect x="${pt(16)}" y="${cardY + pt(8)}" width="${W - pt(32)}" height="${cardH}" rx="${pt(30)}"/></clipPath>
    <g clip-path="url(#ca)"><g transform="translate(0 ${cardY + pt(8) - pt(40)})">${scene('noon', cardH + pt(40), { id: 'a', masjidScale: 0.62 })}</g></g>
    <rect x="${pt(30)}" y="${cardY + pt(26)}" width="${pt(104)}" height="${pt(30)}" rx="${pt(15)}" fill="rgba(255,255,255,0.75)"/>
    <circle cx="${pt(45)}" cy="${cardY + pt(41)}" r="${pt(4)}" fill="${ACCENT}"/>
    ${text('Now open', { x: pt(56), y: cardY + pt(46), size: pt(13), weight: 600, color: INK }).svg}
    ${text('Dhuhr', { x: pt(32), y: cardY + pt(112), size: pt(52), weight: 700, color: INK, tracking: -0.03 }).svg}
    ${text('until 3:21 PM', { x: pt(34), y: cardY + pt(138), size: pt(15), weight: 500, color: '#3F4247' }).svg}
    ${snapButton(pt(28), cardY + cardH - pt(68), W - pt(56))}
    ${prayerStrip(cardY + cardH + pt(24))}
    ${saffList(cardY + cardH + pt(140))}
    ${tabBar()}`);
}

// ───────────── B · Prayer ring ─────────────
function optionB() {
  const sceneH = pt(500);
  const cx = W / 2;
  const cy = pt(250);
  const r = pt(108);
  const segs = 5;
  const gap = 0.07;
  let ring = '';
  for (let i = 0; i < segs; i++) {
    const a0 = -Math.PI / 2 + (i / segs) * Math.PI * 2 + gap;
    const a1 = -Math.PI / 2 + ((i + 1) / segs) * Math.PI * 2 - gap;
    const col = i === 0 ? ACCENT : i === 1 ? '#FFFFFF' : 'rgba(255,255,255,0.35)';
    ring += `<path d="M${cx + Math.cos(a0) * r} ${cy + Math.sin(a0) * r} A${r} ${r} 0 0 1 ${cx + Math.cos(a1) * r} ${cy + Math.sin(a1) * r}" stroke="${col}" stroke-width="${pt(12)}" fill="none" stroke-linecap="round"/>`;
  }
  return page(`
    ${scene('noon', sceneH, { id: 'b', masjidScale: 0.55 })}
    <rect x="0" y="0" width="${W}" height="${sceneH}" fill="rgba(20,40,70,0.08)"/>
    ${statusBar(false)}
    <circle cx="${cx}" cy="${cy}" r="${r + pt(30)}" fill="rgba(255,255,255,0.35)"/>
    ${ring}
    ${text('DHUHR', { x: cx, y: cy - pt(30), size: pt(13), weight: 600, color: GREEN, align: 'center', tracking: 0.16 }).svg}
    ${text('1:32:06', { x: cx, y: cy + pt(14), size: pt(40), weight: 700, color: INK, align: 'center', tracking: -0.02 }).svg}
    ${text('left · 1 of 5 sent', { x: cx, y: cy + pt(40), size: pt(13), weight: 500, color: '#3F4247', align: 'center' }).svg}
    <rect x="0" y="${sceneH - pt(30)}" width="${W}" height="${H - sceneH + pt(30)}" rx="${pt(30)}" fill="${BG}"/>
    ${snapButton(pt(16), sceneH + pt(4), W - pt(32))}
    ${saffList(sceneH + pt(102))}
    ${tabBar()}`);
}

// ───────────── C · Sun path ─────────────
function optionC() {
  const sceneH = pt(470);
  const x0 = pt(30);
  const x1 = W - pt(30);
  const base = pt(300);
  const peak = pt(110);
  const pathD = `M${x0} ${base} Q${W / 2} ${peak - pt(120)} ${x1} ${base}`;
  const at = (u) => {
    const a = 1 - u;
    return { x: a * a * x0 + 2 * a * u * (W / 2) + u * u * x1, y: a * a * base + 2 * a * u * (peak - pt(120)) + u * u * base };
  };
  const marks = [
    ['Fajr', 0.04, 'done'],
    ['Dhuhr', 0.45, 'open'],
    ['Asr', 0.66, 'later'],
    ['Maghrib', 0.86, 'later'],
    ['Isha', 0.97, 'later'],
  ];
  const sun = at(0.52);
  return page(`
    ${scene('noon', sceneH, { id: 'c', masjidScale: 0.5, moon: [0.5, 0.05] })}
    <rect x="0" y="0" width="${W}" height="${pt(60)}" fill="url(#cfade)"/>
    ${statusBar(false)}
    <path d="${pathD}" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-dasharray="4 14" stroke-linecap="round" opacity="0.95"/>
    <circle cx="${sun.x}" cy="${sun.y}" r="${pt(30)}" fill="#F8D78F" opacity="0.35"/>
    <circle cx="${sun.x}" cy="${sun.y}" r="${pt(15)}" fill="#F8D78F"/>
    ${marks
      .map(([n, u, st]) => {
        const p = at(u);
        const c =
          st === 'done'
            ? `<circle cx="${p.x}" cy="${p.y}" r="${pt(11)}" fill="${ACCENT}"/><path d="M${p.x - pt(5)} ${p.y} l${pt(3.5)} ${pt(3.5)} l${pt(6)} ${-pt(7)}" stroke="#FFF" stroke-width="5" fill="none" stroke-linecap="round"/>`
            : st === 'open'
              ? `<circle cx="${p.x}" cy="${p.y}" r="${pt(16)}" fill="rgba(16,163,106,0.25)"/><circle cx="${p.x}" cy="${p.y}" r="${pt(9)}" fill="${GREEN}"/>`
              : `<circle cx="${p.x}" cy="${p.y}" r="${pt(8)}" fill="#FFFFFF" stroke="#C9D6DC" stroke-width="4"/>`;
        return c + text(n, { x: p.x, y: p.y + pt(30), size: pt(12), weight: 600, color: st === 'open' ? GREEN : '#3F4247', align: 'center' }).svg;
      })
      .join('')}
    ${text('Sunday, 19 Jumada II', { x: pt(24), y: pt(76), size: pt(13), weight: 600, color: '#3F4247' }).svg}
    <rect x="0" y="${sceneH - pt(30)}" width="${W}" height="${H - sceneH + pt(30)}" rx="${pt(30)}" fill="${BG}"/>
    ${text('Dhuhr', { x: pt(24), y: sceneH + pt(40), size: pt(44), weight: 700, color: INK, tracking: -0.03 }).svg}
    ${text('Now open · until 3:21 PM', { x: pt(26), y: sceneH + pt(66), size: pt(14), weight: 500, color: GREY }).svg}
    ${snapButton(pt(16), sceneH + pt(88), W - pt(32))}
    ${saffList(sceneH + pt(184))}
    ${tabBar()}`);
}

// ───────────── D · Saff first ─────────────
function optionD() {
  const sceneH = pt(520);
  const r = pt(34);
  const spacing = pt(108);
  const cx0 = W / 2 - spacing;
  return page(`
    ${scene('noon', sceneH, { id: 'd', masjidScale: 0.5 })}
    ${statusBar(false)}
    <rect x="${pt(24)}" y="${pt(52)}" width="${pt(112)}" height="${pt(30)}" rx="${pt(15)}" fill="rgba(255,255,255,0.75)"/>
    <circle cx="${pt(39)}" cy="${pt(67)}" r="${pt(4)}" fill="${ACCENT}"/>
    ${text('Dhuhr · open', { x: pt(50), y: pt(72), size: pt(13), weight: 600, color: INK }).svg}
    ${text('1:32:06 left', { x: W - pt(24), y: pt(72), size: pt(15), weight: 600, color: INK, align: 'right' }).svg}
    ${text('Your saff, right now', { x: W / 2, y: pt(130), size: pt(15), weight: 600, color: '#3F4247', align: 'center' }).svg}
    <rect x="${pt(20)}" y="${pt(148)}" width="${W - pt(40)}" height="${pt(150)}" rx="${pt(28)}" fill="rgba(255,255,255,0.72)"/>
    ${FRIENDS.map((f, i) => {
      const cx = cx0 + i * spacing;
      const cy = pt(206);
      const badge = f.sent
        ? `<circle cx="${cx + r * 0.75}" cy="${cy + r * 0.75}" r="${pt(10)}" fill="${ACCENT}" stroke="#FFF" stroke-width="5"/><path d="M${cx + r * 0.75 - pt(4)} ${cy + r * 0.75} l${pt(3)} ${pt(3)} l${pt(5)} ${-pt(6)}" stroke="#FFF" stroke-width="4" fill="none" stroke-linecap="round"/>`
        : `<circle cx="${cx + r * 0.75}" cy="${cy + r * 0.75}" r="${pt(10)}" fill="#F5C46A" stroke="#FFF" stroke-width="5"/>`;
      return avatar(cx, cy, r, f) + badge +
        text(f.name, { x: cx, y: cy + r + pt(26), size: pt(13), weight: 600, color: INK, align: 'center' }).svg +
        text(f.sent ? f.time : 'Waiting', { x: cx, y: cy + r + pt(42), size: pt(11), weight: 500, color: f.sent ? GREEN : '#B07A1A', align: 'center' }).svg;
    }).join('')}
    <rect x="0" y="${sceneH - pt(30)}" width="${W}" height="${H - sceneH + pt(30)}" rx="${pt(30)}" fill="${BG}"/>
    ${snapButton(pt(16), sceneH + pt(4), W - pt(32), 'Snap Dhuhr', 'You: not sent')}
    ${prayerStrip(sceneH + pt(80))}
    <rect x="${pt(16)}" y="${sceneH + pt(178)}" width="${W - pt(32)}" height="${pt(70)}" rx="${pt(22)}" fill="#FFFFFF"/>
    ${text('Vynora hasn’t sent Dhuhr yet', { x: pt(34), y: sceneH + pt(208), size: pt(15), weight: 600, color: INK }).svg}
    ${text('Send a gentle nudge', { x: pt(34), y: sceneH + pt(228), size: pt(12.5), weight: 400, color: GREY }).svg}
    <rect x="${W - pt(110)}" y="${sceneH + pt(197)}" width="${pt(78)}" height="${pt(32)}" rx="${pt(16)}" fill="#EEF5F1"/>
    ${text('Nudge', { x: W - pt(71), y: sceneH + pt(218), size: pt(13), weight: 600, color: GREEN, align: 'center' }).svg}
    ${tabBar()}`);
}

void arch;
void star8;
void saffMark;

await mkdir('.', { recursive: true });
for (const [name, fn] of [
  ['option-a', optionA],
  ['option-b', optionB],
  ['option-c', optionC],
  ['option-d', optionD],
]) {
  await sharp(Buffer.from(fn())).resize(540).png().toFile(`${name}.png`);
  console.log('wrote', name);
}
