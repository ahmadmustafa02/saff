import { requestWidgetUpdate } from 'react-native-android-widget';

import { WIDGETS, renderSaffWidget } from './SaffWidget';
import { readSnapshot } from './snapshot';

/** Redraw every Saff widget on the home screen with the latest snapshot. */
export async function refreshWidgets() {
  const snap = readSnapshot();
  await Promise.all(
    Object.values(WIDGETS).map((name) =>
      requestWidgetUpdate({ widgetName: name, renderWidget: (info) => renderSaffWidget(name, snap, info.width, info.height) }).catch(() => {}),
    ),
  );
}
