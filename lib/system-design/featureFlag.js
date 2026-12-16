/**
 * Feature flag gate for AlgoMania System Design Lab.
 * Note: NEXT_PUBLIC_* must be read via static dot-notation so Next.js/Webpack
 * inlines the compile-time value in client bundles as well as SSR/Node.
 */
export function isSystemDesignLabEnabled() {
  return process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB === 'true';
}
