/**
 * Pure SVG shape resolver for <VerifiedTick type="..." />.
 * Client- and Node-test-safe (no JSX or CSS imports).
 */

export const VERIFIED_TICK_PATHS = Object.freeze({
  internship: 'M80 30l40 14v32c0 26-18 42-40 50-22-8-40-24-40-50V44z',
  competition: 'M80 30l43 25v50l-43 25-43-25V55z',
  webinar:
    'M80 28l13 11 17-2 5 16 15 9-6 16 6 16-15 9-5 16-17-2-13 11-13-11-17 2-5-16-15-9 6-16-6-16 15-9 5-16 17 2z',
  tick: 'M58 81l15 15 31-32',
});

export function resolveVerifiedTickShape(type) {
  const raw = typeof type === 'string' ? type.trim().toLowerCase() : '';
  if (raw === 'internship' || raw.includes('intern') || raw === 'offer_letter') {
    return { kind: 'internship', path: VERIFIED_TICK_PATHS.internship };
  }
  if (raw === 'webinar' || raw.includes('webinar')) {
    return { kind: 'webinar', path: VERIFIED_TICK_PATHS.webinar };
  }
  // Competition (bronze/silver/gold) and any unknown fallback use the hexagon
  return { kind: 'competition', path: VERIFIED_TICK_PATHS.competition };
}
