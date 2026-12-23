// Tests cover the selling app; __tests__/purchases-off.test.tsx covers the default without purchases.
process.env.EXPO_PUBLIC_PURCHASES = 'on'

module.exports = {
  preset: 'jest-expo',
  // Reanimated and Worklets resolve to their web implementation in tests (Reanimated testing guide).
  resolver: 'react-native-reanimated/jest/resolver',
  // Skia's Jest setup: CanvasKit (WebAssembly) is loaded in the environment and the package is mocked on top of it.
  testEnvironment: '@shopify/react-native-skia/jestEnv.js',
  setupFiles: ['@shopify/react-native-skia/jestSetup.js'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  // jest-expo's list plus the ESM-only UI packages.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-native-svg|@shopify/react-native-skia|sonner-native|lucide-react-native|uniwind)',
  ],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1', '^@shared/(.*)$': '<rootDir>/../shared/$1' },
  // Files in ../shared resolve their imports (Babel runtime) from this app.
  moduleDirectories: ['node_modules', '<rootDir>/node_modules'],
  testPathIgnorePatterns: ['/node_modules/', '/e2e/'],
}
