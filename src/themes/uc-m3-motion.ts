/**
 * Material 3 Expressive motion is springs, not curves
 * (androidx material3 ExpressiveMotionTokens). These are those springs
 * sampled into CSS `linear()` easings, released at 99.8% settled:
 * fast spatial (stiffness 800, damping 0.6) for shape and press, default
 * spatial (stiffness 380, damping 0.8) for things that move.
 */
export const M3E_SPRING_FAST =
  'linear(0, 0.078, 0.256, 0.469, 0.672, 0.839, 0.962, 1.041, 1.082, 1.095, 1.089, 1.072, 1.052, 1.033, 1.017, 1.005, 0.997, 0.992, 0.991, 0.991, 0.993, 0.995, 0.997, 0.998, 1)';
export const M3E_SPRING_FAST_MS = 366;
export const M3E_SPRING_DEFAULT =
  'linear(0, 0.044, 0.148, 0.279, 0.415, 0.544, 0.657, 0.753, 0.83, 0.889, 0.934, 0.966, 0.988, 1.002, 1.01, 1.014, 1.015, 1.015, 1.013, 1.011, 1.009, 1.007, 1.005, 1.004, 1)';
export const M3E_SPRING_DEFAULT_MS = 400;
