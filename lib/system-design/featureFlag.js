/**
 * Feature flag gate for AlgoMania System Design Lab.
 * Enabled by default so users can access /labs/system-design on live deployments;
 * set NEXT_PUBLIC_SYSTEM_DESIGN_LAB=false to disable the route and links.
 * Note: NEXT_PUBLIC_* must be read via static dot-notation so Next.js/Webpack
 * inlines the compile-time value in client bundles as well as SSR/Node.
 */
export function isSystemDesignLabEnabled() {
  return process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB !== 'false';
}
