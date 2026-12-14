// Reanimated's Jest helpers (web implementation, see `resolver` in jest.config.js).
require('react-native-reanimated').setUpTests()

// Gesture Handler v3 installs UI runtime bindings for worklet gestures on import, which the web Worklets used in
// Jest cannot provide. Tests get inert gestures; taps still go through Pressable.
jest.mock('react-native-gesture-handler', () => {
  const { View } = jest.requireActual('react-native')
  const passThrough = ({ children }: { children: React.ReactNode }) => children
  const gesture = () => ({})
  return {
    GestureHandlerRootView: View,
    GestureDetector: passThrough,
    Directions: { RIGHT: 1, LEFT: 2, UP: 4, DOWN: 8 },
    usePanGesture: gesture,
    useFlingGesture: gesture,
    useSimultaneousGestures: gesture,
  }
})

// Purchases: the web build's fake store (instant purchases, fixed prices) instead of the RevenueCat native module.
jest.mock('@/lib/purchases', () => jest.requireActual('@/lib/purchases.web'))
