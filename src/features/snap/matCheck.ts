import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import jpeg from 'jpeg-js';
import { loadTensorflowModel, type TfliteModel } from 'react-native-fast-tflite';

import { LABELS } from './labels';

/**
 * On-device prayer-mat check. MobileNet v1 (ImageNet, 8-bit, 224×224) runs on the phone;
 * the photo is never uploaded, and is deleted as soon as it has been checked.
 *
 * ImageNet has a "prayer rug" class, but real mats shot on a floor (often at night, at an
 * angle) are frequently read as other fabrics: doormat, quilt, velvet, wool, towel. Those
 * count toward the score too. This raises the effort to cheat; it is not proof.
 */
const SIZE = 224;
const PRAYER_RUG = 742;
const FABRIC: Record<number, number> = {
  540: 0.8, // doormat
  751: 0.6, // quilt
  886: 0.5, // velvet
  912: 0.5, // wool
  435: 0.4, // bath towel
  795: 0.3, // shower curtain
};

export type MatResult = {
  ok: boolean;
  /** 0–1, how sure we are it's a prayer mat */
  score: number;
  /** the model's top guesses, for tuning and diagnostics */
  top: { label: string; p: number }[];
};

let modelPromise: Promise<TfliteModel> | null = null;

/** Load once and keep it; call early (when the snap screen opens) so the check is instant. */
export function warmUpMatModel(): Promise<TfliteModel> {
  if (!modelPromise) {
    // fast-tflite reads the model through a URL. In release builds a bundled asset is a resource
    // name, not a URL, so copy it to a real file first and load it from its file:// path.
    modelPromise = (async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const asset = Asset.fromModule(require('../../../assets/models/mobilenet.tflite'));
      await asset.downloadAsync();
      return loadTensorflowModel({ url: asset.localUri ?? asset.uri }, []);
    })();
    modelPromise.catch((e) => {
      console.warn('[mat] model failed to load', e);
      modelPromise = null;
    });
  }
  return modelPromise;
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Upright, centre-cropped to a square, shrunk to 224×224, as raw RGB bytes. The first render
 * applies the photo's rotation, so the crop uses the image's real (upright) size.
 */
async function toInputTensor(uri: string, width?: number, height?: number): Promise<Uint8Array> {
  let square;
  if (width && height) {
    // Fast path: the camera already saved the photo upright, so one crop + resize is enough.
    const side = Math.floor(Math.min(width, height));
    try {
      square = await ImageManipulator.manipulate(uri)
        .crop({ originX: Math.floor((width - side) / 2), originY: Math.floor((height - side) / 2), width: side, height: side })
        .resize({ width: SIZE, height: SIZE })
        .renderAsync();
    } catch {
      square = null;
    }
  }
  if (!square) {
    // Safe path: render upright first, then crop using the real size.
    const upright = await ImageManipulator.manipulate(uri).resize({ width: 640 }).renderAsync();
    const w = upright.width;
    const h = upright.height;
    const side = Math.floor(Math.min(w, h));
    square = await ImageManipulator.manipulate(upright)
      .crop({ originX: Math.floor((w - side) / 2), originY: Math.floor((h - side) / 2), width: side, height: side })
      .resize({ width: SIZE, height: SIZE })
      .renderAsync();
  }
  const saved = await square.saveAsync({ format: SaveFormat.JPEG, compress: 0.95, base64: true });
  deleteQuietly(saved.uri);
  if (!saved.base64) throw new Error('Could not read the photo');
  const { data, width: outW, height: outH } = jpeg.decode(base64ToBytes(saved.base64), { useTArray: true, formatAsRGBA: false });
  if (outW !== SIZE || outH !== SIZE || data.length < SIZE * SIZE * 3) throw new Error(`Unexpected image size ${outW}×${outH}`);
  // An exact-size copy: the model needs exactly 224×224×3 bytes.
  return Uint8Array.from(data.subarray(0, SIZE * SIZE * 3));
}

function deleteQuietly(uri: string) {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // Temporary cache file; the OS cleans it up anyway.
  }
}

export async function checkPrayerMat(photo: { uri: string; width?: number; height?: number }): Promise<MatResult> {
  try {
    const model = await warmUpMatModel();
    const input = await toInputTensor(photo.uri, photo.width, photo.height);
    const [out] = model.runSync([input.buffer as ArrayBuffer]);
    const probs = new Uint8Array(out);
    const p = (i: number) => probs[i] / 255;

    const rug = p(PRAYER_RUG);
    let fabric = 0;
    for (const [i, weight] of Object.entries(FABRIC)) fabric += p(Number(i)) * weight;
    const score = Math.min(1, rug + fabric);

    const ranked = [...probs.keys()].sort((a, b) => probs[b] - probs[a]);
    const top5 = ranked.slice(0, 5);
    const ok = rug >= 0.08 || score >= 0.3 || top5.includes(PRAYER_RUG) || (top5[0] in FABRIC && p(top5[0]) >= 0.2);
    const top = ranked.slice(0, 3).map((i) => ({ label: LABELS[i] ?? String(i), p: p(i) }));
    console.log('[mat]', ok ? 'PASS' : 'MISS', 'score', score.toFixed(2), top.map((t) => `${t.label} ${(t.p * 100).toFixed(0)}%`).join(', '));
    return { ok, score, top };
  } finally {
    deleteQuietly(photo.uri);
  }
}
