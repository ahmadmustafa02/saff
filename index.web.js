// Web entry: Skia draws with CanvasKit (WebAssembly), which must finish loading before
// any Skia code is evaluated, so the router is required only once it's ready.
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

LoadSkiaWeb({ locateFile: (file) => `/${file}` }).then(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('expo-router/entry');
});
