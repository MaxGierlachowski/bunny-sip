// Background tasks are defined before anything else (expo-task-manager and the widget library run them headless),
// then Expo Router starts.
import './src/features/reminders/background'
import './src/widgets'
import 'expo-router/entry'
