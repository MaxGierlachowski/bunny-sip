/**
 * EXPO_PUBLIC_PURCHASES=on turns selling on: Plus, coin packs and mystery boxes. Off by default: the app then neither
 * sells nor advertises anything, and the store SDK is never started. Who already has Plus keeps it either way.
 */
export const PURCHASES = process.env.EXPO_PUBLIC_PURCHASES === 'on'
