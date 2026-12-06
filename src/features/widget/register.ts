import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { widgetTaskHandler } from './taskHandler';

// Registered before the app itself loads, so the widget still draws even if something in
// the app's start-up can't run in the background.
if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTaskHandler);
