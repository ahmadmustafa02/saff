import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';

import { BG_COLORS, GLASSES_COLORS, HAIR, HIJAB_COLORS, OUTFIT_COLORS, SKIN, TOPI_COLORS, type AvatarConfig, type FaceShape } from './model';

const CX = 100;
const CY = 94;
const EYE_Y = 96;
const EYE_DX = 17;

type Face = { hw: number; top: number; chin: number; jaw: number };
const FACES: Record<FaceShape, Face> = {
  round: { hw: 44, top: 48, chin: 142, jaw: 34 },
  oval: { hw: 41, top: 46, chin: 146, jaw: 28 },
  long: { hw: 38, top: 44, chin: 151, jaw: 28 },
  square: { hw: 43, top: 48, chin: 144, jaw: 39 },
};

/** Blend two #RRGGBB colours (t = 0 → a, 1 → b). */
function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `#${pa
    .map((v, i) =>
      Math.round(v + (pb[i] - v) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}
const shade = (c: string, t = 0.18) => mix(c, '#000000', t);
const light = (c: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 150;
};

function headPath({ hw, top, chin, jaw }: Face) {
  return `M${CX} ${top}C${CX + hw * 0.62} ${top} ${CX + hw} ${top + hw * 0.42} ${CX + hw} ${CY}C${CX + hw} ${CY + 30} ${CX + jaw} ${chin} ${CX} ${chin}C${CX - jaw} ${chin} ${CX - hw} ${CY + 30} ${CX - hw} ${CY}C${CX - hw} ${top + hw * 0.42} ${CX - hw * 0.62} ${top} ${CX} ${top}Z`;
}

const BEARD_EXT = { none: 0, short: 2, medium: 12, long: 28 } as const;

/**
 * A Saff avatar, drawn from its recipe. Faceless by design: no eyes, brows, nose or mouth. `crop="face"` zooms in on the face (option tiles).
 * The caller clips it (usually to a circle).
 */
export function AvatarArt({ config: a, size, crop = 'bust' }: { config: AvatarConfig; size: number; crop?: 'bust' | 'face' }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const f = FACES[a.face];
  const skin = SKIN[a.skin];
  const skinShade = shade(skin, 0.14);
  const hair = HAIR[a.hair];
  const outfit = OUTFIT_COLORS[a.outfit];
  const mouthY = f.chin - 19;
  const head = headPath(f);
  const sister = a.kind === 'sister';
  const viewBox = crop === 'face' ? '28 26 144 144' : '10 8 180 180';

  return (
    <Svg width={size} height={size} viewBox={viewBox}>
      <Rect x="0" y="0" width="200" height="200" fill={BG_COLORS[a.bg]} />
      <Outfit color={outfit} sister={sister} />
      {sister ? (
        <HijabBack a={a} f={f} head={head} />
      ) : (
        <>
          <Path d={`M85 ${f.chin - 22}L85 152Q100 160 115 152L115 ${f.chin - 22}Z`} fill={skin} />
          <Ellipse cx={CX} cy={f.chin + 3} rx={17} ry={7} fill={skinShade} />
          {[-1, 1].map((s) => (
            <G key={s}>
              <Ellipse cx={CX + s * f.hw} cy={EYE_Y + 1} rx={6.5} ry={10} fill={skin} />
              <Ellipse cx={CX + s * (f.hw + 1)} cy={EYE_Y + 1} rx={3} ry={5.5} fill={skinShade} />
            </G>
          ))}
        </>
      )}
      <Path d={head} fill={skin} />
      {!sister ? <Beard a={a} f={f} mouthY={mouthY} hair={hair} /> : null}
      {sister ? <HijabFront a={a} f={f} /> : <Sideburns f={f} hair={hair} />}

      {!sister && a.beard !== 'none' && a.beardStyle !== 'sunnah' ? (
        <Path
          d={`M${CX - 17} ${mouthY - 3}C${CX - 12} ${mouthY - 10} ${CX - 3} ${mouthY - 9} ${CX} ${mouthY - 7}C${CX + 3} ${mouthY - 9} ${CX + 12} ${mouthY - 10} ${CX + 17} ${mouthY - 3}C${CX + 8} ${mouthY - 6} ${CX - 8} ${mouthY - 6} ${CX - 17} ${mouthY - 3}Z`}
          fill={hair}
        />
      ) : null}

      {a.glasses !== 'none' ? <Glasses a={a} f={f} /> : null}
      {sister ? (
        a.hijab === 'pinned' ? (
          <G>
            <Circle cx={CX + f.hw + 4} cy={f.chin - 6} r={3.6} fill="#D4A64A" />
            <Circle cx={CX + f.hw + 3} cy={f.chin - 7.2} r={1.2} fill="#FFF6DE" />
          </G>
        ) : null
      ) : (
        <Topi a={a} f={f} skin={skin} uid={uid} />
      )}
    </Svg>
  );
}

function Outfit({ color, sister }: { color: string; sister: boolean }) {
  const dark = shade(color, 0.12);
  return (
    <G>
      <Path d="M18 200C24 166 56 152 82 148L118 148C144 152 176 166 182 200Z" fill={color} />
      {!sister ? (
        <G>
          <Path d="M82 148Q100 162 118 148L118 155Q100 168 82 155Z" fill={dark} />
          <Path d="M100 162L100 200" stroke={dark} strokeWidth={2.4} />
          <Circle cx={100} cy={174} r={2.3} fill={dark} />
          <Circle cx={100} cy={187} r={2.3} fill={dark} />
        </G>
      ) : null}
    </G>
  );
}

function Sideburns({ f, hair }: { f: Face; hair: string }) {
  const capB = f.top + 27;
  return (
    <G>
      {[-1, 1].map((s) => (
        <Path
          key={s}
          d={`M${CX + s * (f.hw - 0.5)} ${capB - 2}L${CX + s * (f.hw - 0.5)} ${CY + 4}L${CX + s * (f.hw - 5)} ${CY}L${CX + s * (f.hw - 6)} ${capB - 2}Z`}
          fill={hair}
        />
      ))}
    </G>
  );
}

function Beard({ a, f, mouthY, hair }: { a: AvatarConfig; f: Face; mouthY: number; hair: string }) {
  if (a.beard === 'none') return null;
  const e = BEARD_EXT[a.beard];
  const { hw, chin, jaw } = f;
  if (a.beardStyle === 'goatee') {
    return (
      <Path
        d={`M${CX - 15} ${mouthY + 5}Q${CX} ${mouthY + 1} ${CX + 15} ${mouthY + 5}C${CX + 17} ${chin + e * 0.8} ${CX + 8} ${chin + e + 1} ${CX} ${chin + e + 1}C${CX - 8} ${chin + e + 1} ${CX - 17} ${chin + e * 0.8} ${CX - 15} ${mouthY + 5}Z`}
        fill={hair}
      />
    );
  }
  const lip = a.beardStyle === 'sunnah' ? `Q${CX} ${mouthY + 22} ${CX + 22} ${mouthY - 7}` : `Q${CX} ${mouthY - 14} ${CX + 22} ${mouthY - 7}`;
  const d =
    `M${CX + hw - 0.5} ${CY + 2}` +
    `C${CX + hw + 1} ${CY + 30 + e * 0.3} ${CX + jaw + 6} ${chin + e} ${CX} ${chin + e}` +
    `C${CX - jaw - 6} ${chin + e} ${CX - hw - 1} ${CY + 30 + e * 0.3} ${CX - hw + 0.5} ${CY + 2}` +
    `L${CX - hw + 6} ${CY + 2}` +
    `C${CX - hw + 9} ${EYE_Y + 22} ${CX - 32} ${EYE_Y + 25} ${CX - 22} ${mouthY - 7}` +
    lip +
    `C${CX + 32} ${EYE_Y + 25} ${CX + hw - 9} ${EYE_Y + 22} ${CX + hw - 6} ${CY + 2}Z`;
  return <Path d={d} fill={hair} opacity={a.beard === 'short' ? 0.9 : 1} />;
}

function Glasses({ a, f }: { a: AvatarConfig; f: Face }) {
  const c = GLASSES_COLORS[a.glassesColor];
  const half = a.glasses === 'round' ? 11.5 : a.glasses === 'square' ? 13 : 14;
  const y = EYE_Y;
  const lens = (x: number) =>
    a.glasses === 'round' ? (
      <Circle key={x} cx={x} cy={y} r={11.5} />
    ) : a.glasses === 'square' ? (
      <Rect key={x} x={x - 13} y={y - 10} width={26} height={20} rx={4} />
    ) : (
      <Rect key={x} x={x - 14} y={y - 9} width={28} height={18} rx={9} />
    );
  const gap = CX - (CX - EYE_DX + half);
  return (
    <G stroke={c} strokeWidth={2.6} fill="#FFFFFF" fillOpacity={0.16} strokeLinecap="round">
      {lens(CX - EYE_DX)}
      {lens(CX + EYE_DX)}
      <Path d={`M${CX - gap} ${y - 1}Q${CX} ${y - 5} ${CX + gap} ${y - 1}`} fill="none" />
      {[-1, 1].map((s) => (
        <Path key={s} d={`M${CX + s * (EYE_DX + half)} ${y - 3}L${CX + s * (f.hw + 0.5)} ${y - 5}`} fill="none" />
      ))}
    </G>
  );
}

function Topi({ a, f, skin, uid }: { a: AvatarConfig; f: Face; skin: string; uid: string }) {
  const color = TOPI_COLORS[a.topiColor];
  const dark = light(color) ? shade(color, 0.13) : mix(color, '#FFFFFF', 0.12);
  const accent = light(color) ? shade(color, 0.22) : mix(color, '#FFFFFF', 0.28);
  const capB = f.top + 27;
  const x0 = CX - f.hw - 3;
  const x1 = CX + f.hw + 3;
  const highlight = (
    <Ellipse cx={CX - f.hw * 0.38} cy={f.top + 1} rx={11} ry={4.5} fill="#FFFFFF" opacity={0.22} transform={`rotate(-18 ${CX - f.hw * 0.38} ${f.top + 1})`} />
  );

  if (a.topi === 'sindhi') {
    const d = `M${x0} ${capB + 2}L${x0 + 1} ${f.top - 6}Q${CX} ${f.top - 14} ${x1 - 1} ${f.top - 6}L${x1} ${capB + 2}Q${CX} ${capB + 6} ${x0} ${capB + 2}Z`;
    const gold = '#D4A64A';
    const zig: string[] = [];
    for (let x = x0 + 2, i = 0; x <= x1 - 2; x += 6, i++) zig.push(`${i === 0 ? 'M' : 'L'}${x} ${f.top + 8 + (i % 2 ? -3 : 3)}`);
    return (
      <G>
        <Path d={d} fill={color} />
        <Path d={`M${x0 + 1} ${f.top - 6}Q${CX} ${f.top - 14} ${x1 - 1} ${f.top - 6}Q${CX} ${f.top} ${x0 + 1} ${f.top - 6}Z`} fill={accent} opacity={0.7} />
        <Path d={zig.join('')} stroke={gold} strokeWidth={1.8} fill="none" strokeLinejoin="round" />
        {[-24, -12, 0, 12, 24].map((dx) => (
          <G key={dx}>
            <Circle cx={CX + dx} cy={f.top + 16} r={2.4} fill="#FFFFFF" stroke={gold} strokeWidth={1} />
          </G>
        ))}
        <Path d={`M${CX - 13} ${capB + 6}L${CX - 13} ${capB - 4}Q${CX} ${capB - 16} ${CX + 13} ${capB - 4}L${CX + 13} ${capB + 6}Z`} fill={skin} />
        <Path
          d={`M${CX - 13} ${capB + 4}L${CX - 13} ${capB - 4}Q${CX} ${capB - 16} ${CX + 13} ${capB - 4}L${CX + 13} ${capB + 4}`}
          stroke={gold}
          strokeWidth={1.6}
          fill="none"
        />
      </G>
    );
  }

  const dome = `M${x0} ${capB}C${x0} ${f.top - 21} ${x1} ${f.top - 21} ${x1} ${capB}Q${CX} ${capB + 5} ${x0} ${capB}Z`;
  const band = `M${x0} ${capB}Q${CX} ${capB + 5} ${x1} ${capB}L${x1} ${capB - 7}Q${CX} ${capB - 2} ${x0} ${capB - 7}Z`;
  const holes: { x: number; y: number }[] = [];
  if (a.topi === 'crochet') {
    for (let row = 0; row < 5; row++) {
      const y = capB - 12 - row * 8;
      for (let x = x0 + 4 + (row % 2) * 4.5; x < x1 - 2; x += 9) holes.push({ x, y });
    }
  }
  return (
    <G>
      {a.topi === 'crochet' ? (
        <Defs>
          <ClipPath id={`dome${uid}`}>
            <Path d={dome} />
          </ClipPath>
        </Defs>
      ) : null}
      <Path d={dome} fill={color} />
      {a.topi === 'crochet' ? (
        <G clipPath={`url(#dome${uid})`}>
          {holes.map((h) => (
            <Circle key={`${h.x}-${h.y}`} cx={h.x} cy={h.y} r={2} fill={accent} />
          ))}
        </G>
      ) : null}
      <Path d={band} fill={a.topi === 'crochet' ? accent : dark} opacity={a.topi === 'crochet' ? 0.75 : 1} />
      {a.topi === 'kufi' ? (
        <Path d={`M${x0 + 3} ${capB - 10}Q${CX} ${capB - 4} ${x1 - 3} ${capB - 10}`} stroke={accent} strokeWidth={1.4} fill="none" opacity={0.8} />
      ) : null}
      {highlight}
    </G>
  );
}

function HijabBack({ a, f, head }: { a: AvatarConfig; f: Face; head: string }) {
  const c = HIJAB_COLORS[a.hijabColor];
  const dark = shade(c, 0.16);
  const { hw, top, chin } = f;
  const d =
    `M${CX} ${top - 15}` +
    `C${CX + hw + 24} ${top - 15} ${CX + hw + 22} ${CY + 18} ${CX + hw + 15} ${chin - 4}` +
    `C${CX + hw + 11} ${chin + 12} ${CX + 52} 158 ${CX + 70} 176L${CX + 80} 200L${CX - 80} 200L${CX - 70} 176` +
    `C${CX - 52} 158 ${CX - hw - 11} ${chin + 12} ${CX - hw - 15} ${chin - 4}` +
    `C${CX - hw - 22} ${CY + 18} ${CX - hw - 24} ${top - 15} ${CX} ${top - 15}Z`;
  return (
    <G>
      <Path d={d} fill={c} />
      <Path d={head} fill={dark} transform={`translate(${CX} ${CY + 4}) scale(1.1) translate(${-CX} ${-(CY + 4)})`} />
      {a.hijab === 'wrap' ? (
        <G>
          <Path
            d={`M${CX - hw - 10} ${chin - 2}C${CX - 20} ${chin + 26} ${CX + 40} ${chin + 16} ${CX + 78} 196L${CX + 80} 200L${CX + 40} 200C${CX + 20} ${chin + 34} ${CX - 30} ${chin + 30} ${CX - hw - 10} ${chin - 2}Z`}
            fill={dark}
            opacity={0.55}
          />
        </G>
      ) : (
        <Path d={`M${CX} ${chin + 6}Q${CX - 4} ${chin + 26} ${CX} 200`} stroke={dark} strokeWidth={2.2} fill="none" opacity={0.6} />
      )}
    </G>
  );
}

function HijabFront({ a, f }: { a: AvatarConfig; f: Face }) {
  const c = HIJAB_COLORS[a.hijabColor];
  const { hw, top } = f;
  const d = `M${CX - hw - 3} ${CY + 10}C${CX - hw - 3} ${top - 30} ${CX + hw + 3} ${top - 30} ${CX + hw + 3} ${CY + 10}L${CX + hw - 5} ${CY + 10}C${CX + hw - 7} ${top + 14} ${CX - hw + 7} ${top + 14} ${CX - hw + 5} ${CY + 10}Z`;
  return (
    <G>
      <Path d={d} fill={c} />
      {a.hijab === 'wrap' ? (
        <Path d={`M${CX - hw + 2} ${top + 18}Q${CX} ${top + 2} ${CX + hw - 2} ${top + 18}`} stroke={shade(c, 0.16)} strokeWidth={2} fill="none" opacity={0.7} />
      ) : null}
    </G>
  );
}
