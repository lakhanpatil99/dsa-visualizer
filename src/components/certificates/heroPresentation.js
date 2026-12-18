export const CREDENTIAL_HERO_THEMES = Object.freeze({
  competition_bronze: Object.freeze({
    key: 'competition_bronze',
    palette: ['#ffc89a', '#e07a2f', '#7a3410'],
    kindLabel: 'COMPETITION',
    tierWord: 'BRONZE',
    badgeSubtext: 'SOLVED',
    defaultMilestone: '20',
  }),
  competition_silver: Object.freeze({
    key: 'competition_silver',
    palette: ['#f5f8fb', '#aab6c4', '#5b6878'],
    kindLabel: 'COMPETITION',
    tierWord: 'SILVER',
    badgeSubtext: 'SOLVED',
    defaultMilestone: '100',
  }),
  competition_gold: Object.freeze({
    key: 'competition_gold',
    palette: ['#fff0b0', '#f0b92c', '#8a5a00'],
    kindLabel: 'COMPETITION',
    tierWord: 'GOLD',
    badgeSubtext: 'SOLVED',
    defaultMilestone: '200',
  }),
  webinar: Object.freeze({
    key: 'webinar',
    palette: ['#8be8b8', '#1fae6e', '#0e4d33'],
    kindLabel: 'WEBINAR CERTIFICATE',
    tierWord: 'ATTENDED',
    badgeText: 'LIVE',
    badgeSubtext: 'WEBINAR',
  }),
  internship: Object.freeze({
    key: 'internship',
    palette: ['#ffb995', '#f15a29', '#8a2d0a'],
    kindLabel: 'INTERNSHIP',
    tierWord: 'COMPLETED',
    badgeText: 'INT',
    badgeSubtext: 'INTERN',
  }),
  default: Object.freeze({
    key: 'default',
    palette: ['#d4e4dc', '#4c7c64', '#1f4230'],
    kindLabel: 'OFFICIAL CREDENTIAL',
    tierWord: 'VERIFIED',
    badgeText: 'ALG',
    badgeSubtext: 'VERIFIED',
  }),
});

export function formatShortCredentialId(certificateId) {
  const clean = typeof certificateId === 'string' ? certificateId.trim() : '';
  if (!clean) return 'ID VERIFIED';
  return clean.length > 10 ? `ID …${clean.slice(-8)}` : `ID ${clean}`;
}

export function getCredentialHeroPresentation(certificate = {}) {
  const rawType = typeof certificate?.type === 'string' ? certificate.type.trim().toLowerCase() : '';
  const rawTier = typeof certificate?.tier === 'string' ? certificate.tier.trim().toLowerCase() : '';

  let config = CREDENTIAL_HERO_THEMES.default;
  if (rawType === 'competition_gold' || (rawType.includes('competition') && rawTier === 'gold') || rawType.includes('gold')) {
    config = CREDENTIAL_HERO_THEMES.competition_gold;
  } else if (rawType === 'competition_silver' || (rawType.includes('competition') && rawTier === 'silver') || rawType.includes('silver')) {
    config = CREDENTIAL_HERO_THEMES.competition_silver;
  } else if (rawType === 'competition_bronze' || (rawType.includes('competition') && rawTier === 'bronze') || rawType.includes('bronze')) {
    config = CREDENTIAL_HERO_THEMES.competition_bronze;
  } else if (rawType === 'webinar' || rawType.includes('webinar')) {
    config = CREDENTIAL_HERO_THEMES.webinar;
  } else if (rawType === 'internship' || rawType.includes('intern')) {
    config = CREDENTIAL_HERO_THEMES.internship;
  }

  const badgeText =
    config.badgeText ||
    (Number.isFinite(Number(certificate?.milestoneCount)) && Number(certificate.milestoneCount) > 0
      ? String(Math.round(Number(certificate.milestoneCount)))
      : config.defaultMilestone || 'ALG');

  return {
    themeKey: config.key,
    palette: config.palette,
    kindLabel:
      config.key === 'default' && rawType
        ? rawType.replace(/_/g, ' ').toUpperCase()
        : config.kindLabel,
    tierWord: config.tierWord,
    badgeText,
    badgeSubtext: config.badgeSubtext,
    shortId: formatShortCredentialId(certificate?.certificateId),
  };
}

export function parseDifficultyCounts(line) {
  if (typeof line !== 'string' || !line.trim()) return null;
  const easyMatch = line.match(/Easy\s+(\d+)/i);
  const medMatch = line.match(/Medium\s+(\d+)/i);
  const hardMatch = line.match(/Hard\s+(\d+)/i);
  if (!easyMatch && !medMatch && !hardMatch) return null;
  const easy = easyMatch ? Number(easyMatch[1]) : 0;
  const medium = medMatch ? Number(medMatch[1]) : 0;
  const hard = hardMatch ? Number(hardMatch[1]) : 0;
  if (easy + medium + hard <= 0) return null;
  return { easy, medium, hard };
}

export function parseSplitItems(line) {
  if (typeof line !== 'string' || !line.trim()) return [];
  return line
    .split(/\s*·\s*/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function parseLanguageAcceptance(line) {
  if (typeof line !== 'string' || !line.trim()) return null;
  const accMatch = line.match(/ACCEPTANCE:\s*([0-9]+%)/i);
  const langMatch = line.match(/LANGUAGES:\s*([^·]+)/i);
  if (!accMatch && !langMatch) return null;
  return {
    acceptance: accMatch ? accMatch[1].trim() : null,
    languages: langMatch ? langMatch[1].trim() : null,
  };
}
