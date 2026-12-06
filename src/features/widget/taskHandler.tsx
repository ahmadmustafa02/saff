'use no memo'; // The widget library calls these as plain functions: the React Compiler's hooks would break them.

import { FlexWidget, TextWidget, type WidgetTaskHandlerProps } from 'react-native-android-widget';

import { renderSaffWidget } from './SaffWidget';
import { readSnapshot } from './snapshot';

/**
 * Runs in the background when Android asks a widget to draw: when it's added, resized, and
 * every 30 minutes. It reads the saved snapshot and works out prayer times on the phone.
 * If anything fails it still draws a plain card (with the reason), never an empty box.
 */
export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  try {
    renderWidget(renderSaffWidget(widgetInfo.widgetName, readSnapshot(), widgetInfo.width, widgetInfo.height));
  } catch (e) {
    renderWidget(
      <FlexWidget
        clickAction="OPEN_APP"
        style={{ width: 'match_parent', height: 'match_parent', borderRadius: 24, backgroundColor: '#0B7A4F', padding: 14, justifyContent: 'center' }}>
        <TextWidget text="Saff" style={{ fontSize: 20, color: '#FFFFFF' }} />
        <TextWidget text="Open Saff to refresh" style={{ fontSize: 12, color: '#D6F0E2' }} />
        <TextWidget text={String(e instanceof Error ? e.message : e).slice(0, 80)} style={{ fontSize: 9, color: '#9FD3B8' }} maxLines={2} />
      </FlexWidget>,
    );
  }
}
