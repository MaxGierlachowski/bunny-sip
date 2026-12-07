import { createJSONStorage } from 'zustand/middleware'

/** Web persistence (used for the browser build and Playwright tests). */
export const storage = createJSONStorage(() => localStorage)
