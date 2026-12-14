import { Platform } from 'react-native'
import { registerWidgetTaskHandler } from 'react-native-android-widget'
import { widgetTaskHandler } from './task'

/**
 * Android home screen widgets (react-native-android-widget, configured in app.json). The handler is registered by the
 * entry file (index.ts) before Expo Router, because the launcher can start the JS bundle headless for a widget event.
 */
if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTaskHandler)
