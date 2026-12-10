import { Asset } from 'expo-asset';
import { Image } from 'expo-image';
import { Platform } from 'react-native';

/** The art the first screen shows straight away: without it the hero flashes empty for a moment. */
const FIRST_SCREEN = [
  require('@/assets/images/clay/hero-exact-sky-clear.jpg'),
  require('@/assets/images/clay/hero-dusk.jpg'),
  require('@/assets/images/clay/hero-night.jpg'),
  require('@/assets/images/clay/noor-x-body.png'),
  require('@/assets/images/clay/noor-x-arm.png'),
  require('@/assets/images/clay/noor-flower.png'),
  require('@/assets/images/clay/noor-idle.png'),
  require('@/assets/images/clay/noor-wave.png'),
  require('@/assets/images/clay/noor-cheer.png'),
  require('@/assets/images/clay/noor-sleep.png'),
  require('@/assets/images/clay/noor-worry.png'),
  require('@/assets/images/clay/cloud-1.png'),
  require('@/assets/images/clay/cloud-2.png'),
  require('@/assets/images/clay/cloud-3.png'),
  require('@/assets/images/clay/butterfly-warm.png'),
  require('@/assets/images/clay/butterfly-cool.png'),
  require('@/assets/images/clay/window-done.png'),
  require('@/assets/images/clay/window-open.png'),
  require('@/assets/images/clay/window-later.png'),
  require('@/assets/images/clay/window-missed.png'),
];

/** Loads the first screen's art, but never holds the app up for more than `maxMs`. */
export function preloadFirstScreen(maxMs = 4000): Promise<void> {
  const load =
    Platform.OS === 'web'
      ? Image.prefetch(FIRST_SCREEN.map((m) => Asset.fromModule(m).uri)).then(() => undefined)
      : Asset.loadAsync(FIRST_SCREEN).then(() => undefined);
  return Promise.race([load.catch(() => undefined), new Promise<void>((r) => setTimeout(r, maxMs))]);
}
