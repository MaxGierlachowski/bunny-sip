/** Shared motion tokens (PLAN section 3: springs with damping ~14, stiffness ~170; UI transitions 200 to 300 ms). */
export const spring = { damping: 14, stiffness: 170 } as const
export const pressSpring = { damping: 18, stiffness: 400 } as const
export const PRESS_SCALE = 0.96
export const duration = { fast: 150, base: 250, slow: 400 } as const
