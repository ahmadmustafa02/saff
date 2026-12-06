import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { chrome } from '@/theme/tokens';

/**
 * Positions for the floating tab bar, the Snap button and toasts,
 * respecting the home indicator / gesture bar on every device.
 */
export function useFloatingInsets() {
  const insets = useSafeAreaInsets();
  // The tab bar is docked to the bottom edge; this is the space it keeps below its tabs.
  const tabBarBottom = Math.max(insets.bottom, 10);
  const ctaBottom = tabBarBottom + chrome.tabBarHeight + chrome.gap;
  const toastBottom = ctaBottom + chrome.ctaHeight + chrome.gap;
  /** Scroll padding so the last row clears the tab bar and the Snap button. */
  const contentBottom = ctaBottom + chrome.ctaHeight + 24;
  return { insets, tabBarBottom, ctaBottom, toastBottom, contentBottom };
}
