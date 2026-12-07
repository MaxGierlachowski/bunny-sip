// Background tasks are defined before anything else (expo-task-manager runs them headless), then Expo Router starts.
import './src/features/reminders/background'
import 'expo-router/entry'
