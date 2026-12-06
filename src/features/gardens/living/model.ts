/**
 * The shape of a friendship's tree. Generated once from a seed (the friendship), so each
 * garden has its own tree that keeps its shape as it grows. Units are normalised: the trunk
 * stands at (0, 0) and the grown tree is about 1 unit tall.
 */
export type Branch = {
  parent: number;
  /** where on the parent it starts, 0 = base, 1 = tip */
  at: number;
  /** angle relative to the parent (radians); the trunk's is absolute */
  rel: number;
  len: number;
  w0: number;
  w1: number;
  depth: number;
  /** growth level (0–1) at which this branch starts to grow */
  birth: number;
  phase: number;
};

export type Cluster = {
  branch: number;
  r: number;
  birth: number;
  phase: number;
  /** satellites around the main puff: [angle, distance, size] × 3 */
  sat: number[];
};

export type Blossom = { cluster: number; ox: number; oy: number; r: number; birth: number };
export type Fruit = { cluster: number; ox: number; r: number; birth: number };

export type TreeModel = {
  branches: Branch[];
  clusters: Cluster[];
  blossoms: Blossom[];
  fruits: Fruit[];
  /** slight lean of the whole tree */
  lean: number;
};

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Small deterministic random generator (mulberry32). */
function rng(seed: string) {
  let a = hash(seed) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MAX_DEPTH = 4;
/** Growth level at which the woody tree takes over from the sprout. */
export const WOOD_START = 0.27;

export function makeTree(seed: string): TreeModel {
  const r = rng(seed);
  const between = (a: number, b: number) => a + (b - a) * r();
  const branches: Branch[] = [];
  const clusters: Cluster[] = [];
  const blossoms: Blossom[] = [];
  const fruits: Fruit[] = [];
  const lean = between(-0.07, 0.07);

  branches.push({ parent: -1, at: 0, rel: -Math.PI / 2 + lean, len: 0.3, w0: 0.09, w1: 0.052, depth: 0, birth: WOOD_START, phase: r() * 6.28 });

  const grow = (index: number) => {
    const b = branches[index];
    if (b.depth >= MAX_DEPTH) return;
    const count = b.depth === 0 ? 3 : r() < 0.3 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const leader = count === 3 && i === 2;
      const side = i === 0 ? -1 : 1;
      const spread = b.depth === 0 ? between(0.5, 0.72) : between(0.32, 0.58);
      const rel = leader ? between(-0.14, 0.14) : side * spread + between(-0.08, 0.08);
      const len = b.len * (leader ? between(0.7, 0.8) : between(0.68, 0.84)) * (b.depth === 0 ? 1.05 : 1);
      branches.push({
        parent: index,
        at: leader ? 1 : b.depth === 0 ? between(0.82, 1) : between(0.7, 1),
        rel,
        len,
        w0: b.w1 * (leader ? 0.92 : 0.86),
        w1: b.w1 * 0.6,
        depth: b.depth + 1,
        birth: WOOD_START + (b.depth + 1) * 0.06 + between(0, 0.03),
        phase: r() * 6.28,
      });
      grow(branches.length - 1);
    }
  };
  grow(0);

  // Inner foliage first (drawn behind), then the outer puffs at the twig tips.
  const order = branches.map((b, i) => ({ b, i })).sort((x, y) => x.b.depth - y.b.depth);
  order.forEach(({ b, i }) => {
    const crown = b.depth === 0;
    const inner = b.depth === 1;
    const big = b.depth === 2;
    clusters.push({
      branch: i,
      r: (crown ? 0.13 : inner ? 0.12 : big ? 0.1 : 0.08) + between(0, 0.025),
      // The trunk's own crown arrives first, so a young sapling already has leaves.
      birth: crown ? WOOD_START + 0.03 : b.birth + 0.03,
      phase: r() * 6.28,
      sat: [0, 1, 2].flatMap((k) => [k * 2.1 + between(-0.6, 0.6), between(0.55, 0.85), between(0.55, 0.8)]),
    });
  });

  clusters.forEach((_, ci) => {
    const n = 2 + Math.floor(r() * 2);
    for (let k = 0; k < n; k++) {
      blossoms.push({ cluster: ci, ox: between(-0.8, 0.8), oy: between(-0.8, 0.5), r: between(0.016, 0.022), birth: between(0.7, 0.78) });
    }
    if (r() < 0.38) fruits.push({ cluster: ci, ox: between(-0.5, 0.5), r: between(0.018, 0.024), birth: between(0.95, 0.99) });
  });

  return { branches, clusters, blossoms, fruits, lean };
}

/** Streak days → growth level (0–1), eased between the stage milestones. */
const ANCHORS: [number, number][] = [
  [0, 0.05],
  [3, 0.16],
  [7, 0.3],
  [30, 0.6],
  [40, 0.72],
  [100, 0.86],
  [365, 1],
];

export function growthFor(days: number): number {
  if (days <= 0) return ANCHORS[0][1];
  for (let i = 1; i < ANCHORS.length; i++) {
    const [d1, g1] = ANCHORS[i];
    const [d0, g0] = ANCHORS[i - 1];
    if (days <= d1) return g0 + ((days - d0) / (d1 - d0)) * (g1 - g0);
  }
  return 1;
}
