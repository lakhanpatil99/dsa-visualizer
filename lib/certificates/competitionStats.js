import { COMPETITION_CHALLENGES } from '../competitions/challengesData.js';
import { toPdfSafeText, trimPlainText } from '../internships/projectDetails.js';

export const MILESTONE_CONFIGS = Object.freeze({
  bronze: { tier: 'bronze', type: 'competition_bronze', target: 20 },
  silver: { tier: 'silver', type: 'competition_silver', target: 100 },
  gold: { tier: 'gold', type: 'competition_gold', target: 200 },
});

const CATEGORY_LABELS = Object.freeze({
  arrays: 'Arrays',
  strings: 'Strings',
  sorting: 'Sorting',
  searching: 'Searching',
  hashing: 'Hashing',
  stacks: 'Stacks',
  queues: 'Queues',
  'linked-lists': 'Linked Lists',
  trees: 'Trees',
  heaps: 'Heaps',
  graphs: 'Graphs',
  'dynamic-programming': 'DP',
  greedy: 'Greedy',
  backtracking: 'Backtracking',
  recursion: 'Recursion',
  'general-dsa': 'General DSA',
  'data-structures': 'Data Structures',
});

const LANGUAGE_LABELS = Object.freeze({
  javascript: 'JavaScript',
  js: 'JavaScript',
  typescript: 'TypeScript',
  ts: 'TypeScript',
  python: 'Python',
  python3: 'Python',
  py: 'Python',
  cpp: 'C++',
  'c++': 'C++',
  c: 'C',
  java: 'Java',
  go: 'Go',
  rust: 'Rust',
});

const DIFFICULTY_RANK = Object.freeze({
  Hard: 3,
  Medium: 2,
  Easy: 1,
});

const CHALLENGE_BY_ID = new Map(
  COMPETITION_CHALLENGES.map((ch) => [ch.challengeId, ch])
);

export function resolveTierFromInput(tierOrType) {
  if (typeof tierOrType !== 'string') return null;
  const norm = tierOrType.trim().toLowerCase().replace(/^competition_/, '');
  if (norm === 'bronze' || norm === 'silver' || norm === 'gold') {
    return norm;
  }
  return null;
}

export function getMilestoneThreshold(tierOrType) {
  const tier = resolveTierFromInput(tierOrType);
  return tier ? MILESTONE_CONFIGS[tier].target : null;
}

export function formatTopicLabel(category) {
  const clean = trimPlainText(category || '', 48).toLowerCase();
  if (!clean) return '';
  if (CATEGORY_LABELS[clean]) return CATEGORY_LABELS[clean];
  return clean
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatLanguageLabel(language) {
  const clean = trimPlainText(language || '', 32);
  if (!clean) return '';
  const lower = clean.toLowerCase();
  if (LANGUAGE_LABELS[lower]) return LANGUAGE_LABELS[lower];
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function truncateLabel(value, maxLength = 26) {
  const clean = trimPlainText(value || '');
  if (!clean) return '';
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, Math.max(4, maxLength - 3)).trimEnd()}...`;
}

function toUtcDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatUtcDate(date) {
  const d = toUtcDate(date);
  if (!d) return null;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function toUtcDayKey(date) {
  const d = toUtcDate(date);
  if (!d) return null;
  return d.toISOString().slice(0, 10);
}

/**
 * Pure snapshot computation for a competition milestone tier.
 * Chronologically freezes stats at the exact Nth unique solved challenge (20 / 100 / 200)
 * so solving additional problems later never alters a previously earned milestone snapshot.
 */
export function computeCompetitionMilestoneStatsFromRecords({
  submissions = [],
  challengesMap = CHALLENGE_BY_ID,
  tier = 'bronze',
  enforceThreshold = true,
} = {}) {
  const canonicalTier = resolveTierFromInput(tier);
  if (!canonicalTier || !Array.isArray(submissions) || submissions.length === 0) {
    return null;
  }

  const threshold = MILESTONE_CONFIGS[canonicalTier].target;
  const mapLookup =
    challengesMap instanceof Map
      ? challengesMap
      : new Map(
          Array.isArray(challengesMap)
            ? challengesMap.map((ch) => [ch.challengeId, ch])
            : Object.entries(challengesMap || {})
        );

  const normalizedSubs = submissions
    .filter((sub) => sub && typeof sub.challengeId === 'string' && sub.challengeId.trim())
    .map((sub, idx) => {
      const submittedDate = toUtcDate(sub.submittedAt || sub.createdAt);
      return {
        challengeId: sub.challengeId.trim(),
        status: typeof sub.status === 'string' ? sub.status.trim().toUpperCase() : '',
        language: trimPlainText(sub.language || '', 32),
        submittedDate,
        submittedMs: submittedDate ? submittedDate.getTime() : idx,
        submissionId: String(sub.submissionId || idx),
      };
    })
    .sort((a, b) => {
      if (a.submittedMs !== b.submittedMs) return a.submittedMs - b.submittedMs;
      return a.submissionId.localeCompare(b.submissionId);
    });

  if (normalizedSubs.length === 0) return null;

  const acceptedSubs = normalizedSubs.filter((s) => s.status === 'ACCEPTED');
  if (acceptedSubs.length === 0) return null;

  // Deduplicate unique accepted solves chronologically up to threshold
  const firstSolveByChallenge = new Map();
  for (const sub of acceptedSubs) {
    if (!firstSolveByChallenge.has(sub.challengeId)) {
      firstSolveByChallenge.set(sub.challengeId, sub);
      if (firstSolveByChallenge.size >= threshold) {
        break;
      }
    }
  }

  const uniqueFirstSolves = Array.from(firstSolveByChallenge.values());
  if (enforceThreshold && uniqueFirstSolves.length < threshold) {
    return null;
  }
  if (uniqueFirstSolves.length === 0) return null;

  const solvedChallengeSet = new Set(firstSolveByChallenge.keys());
  const cutoffSub = uniqueFirstSolves[uniqueFirstSolves.length - 1];
  const cutoffMs = cutoffSub.submittedMs;

  // All submissions up to the exact unlock instant for true acceptance rate
  const subsUpToCutoff = normalizedSubs.filter((s) => s.submittedMs <= cutoffMs);
  const totalSubmissionsUpToCutoff = subsUpToCutoff.length;
  const acceptedUpToCutoff = subsUpToCutoff.filter(
    (s) => s.status === 'ACCEPTED' && solvedChallengeSet.has(s.challengeId)
  ).length;
  const acceptanceRate =
    totalSubmissionsUpToCutoff > 0
      ? Math.min(100, Math.max(0, Math.round((acceptedUpToCutoff / totalSubmissionsUpToCutoff) * 100)))
      : null;

  // Period & Active Days from real solve timestamps (never invented)
  const timedSolves = uniqueFirstSolves.filter((s) => s.submittedDate !== null);
  let period = null;
  if (timedSolves.length > 0) {
    const firstDate = timedSolves[0].submittedDate;
    const milestoneDate = timedSolves[timedSolves.length - 1].submittedDate;
    const dayKeys = new Set(timedSolves.map((s) => toUtcDayKey(s.submittedDate)).filter(Boolean));
    const firstLabel = formatUtcDate(firstDate);
    const milestoneLabel = formatUtcDate(milestoneDate);
    const activeDays = dayKeys.size;
    if (firstLabel && milestoneLabel) {
      const span = firstLabel === milestoneLabel ? firstLabel : `${firstLabel} \u2013 ${milestoneLabel}`;
      period = {
        firstSolveAt: firstDate.toISOString(),
        milestoneUnlockedAt: milestoneDate.toISOString(),
        activeDays,
        label: activeDays > 0 ? `${span} \u00B7 ${activeDays} active ${activeDays === 1 ? 'day' : 'days'}` : span,
      };
    }
  }

  // Difficulty & Topics across the exact snapshot solved problems
  const difficulty = { easy: 0, medium: 0, hard: 0 };
  const topicCounts = new Map();
  const solvedMetaEntries = [];

  for (const solve of uniqueFirstSolves) {
    const meta = mapLookup.get(solve.challengeId);
    if (!meta) continue;

    const diff = meta.difficulty === 'Hard' ? 'Hard' : meta.difficulty === 'Medium' ? 'Medium' : meta.difficulty === 'Easy' ? 'Easy' : null;
    if (diff === 'Easy') difficulty.easy += 1;
    else if (diff === 'Medium') difficulty.medium += 1;
    else if (diff === 'Hard') difficulty.hard += 1;

    const topicLabel = formatTopicLabel(meta.category);
    if (topicLabel) {
      topicCounts.set(topicLabel, (topicCounts.get(topicLabel) || 0) + 1);
    }

    solvedMetaEntries.push({
      challengeId: solve.challengeId,
      title: trimPlainText(meta.title || solve.challengeId, 80),
      difficulty: diff || 'Easy',
      rank: DIFFICULTY_RANK[diff] || 1,
      submittedMs: solve.submittedMs,
      order: Number.isFinite(meta.order) ? meta.order : 0,
    });
  }

  const totalCatalogMatched = difficulty.easy + difficulty.medium + difficulty.hard;
  const hasDifficulty = totalCatalogMatched > 0;

  const topics = Array.from(topicCounts.entries())
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0]);
    })
    .slice(0, 5)
    .map(([label, count]) => ({ label, count }));

  // Languages (max 3 unique accepted languages up to cutoff)
  const langSet = [];
  for (const solve of uniqueFirstSolves) {
    const formatted = formatLanguageLabel(solve.language);
    if (formatted && !langSet.includes(formatted)) {
      langSet.push(formatted);
      if (langSet.length === 3) break;
    }
  }

  // Hardest problems solved: top 3 sorted by difficulty desc -> recency desc -> catalog order desc
  const hardestSolved = [...solvedMetaEntries]
    .sort((a, b) => {
      if (b.rank !== a.rank) return b.rank - a.rank;
      if (b.submittedMs !== a.submittedMs) return b.submittedMs - a.submittedMs;
      return b.order - a.order;
    })
    .slice(0, 3)
    .map((entry) => ({
      challengeId: entry.challengeId,
      title: entry.title,
      shortTitle: truncateLabel(entry.title, 26),
      difficulty: entry.difficulty,
      difficultyLetter: entry.difficulty.charAt(0).toUpperCase(),
    }));

  // Optional strictly factual tier-specific observation line
  let tierNote = null;
  if (canonicalTier === 'bronze' && uniqueFirstSolves.length >= 20) {
    tierNote =
      difficulty.medium + difficulty.hard > 0
        ? 'Established foundational problem-solving mastery across core algorithmic patterns.'
        : 'Demonstrated foundational fluency across verified core programming challenges.';
  } else if (canonicalTier === 'silver' && uniqueFirstSolves.length >= 100) {
    tierNote =
      topics.length >= 5
        ? 'Sustained consistency spanning multiple data-structure and algorithmic categories.'
        : 'Sustained algorithmic problem-solving consistency across 100 verified challenges.';
  } else if (canonicalTier === 'gold' && uniqueFirstSolves.length >= 200) {
    tierNote =
      difficulty.hard > 0
        ? 'Achieved comprehensive mastery spanning core foundations through Hard-tier challenges.'
        : 'Achieved comprehensive problem-solving breadth across 200 verified challenges.';
  }

  return {
    tier: canonicalTier,
    totalSolved: uniqueFirstSolves.length,
    difficulty: hasDifficulty ? difficulty : null,
    topics,
    languages: langSet,
    hardestSolved,
    period,
    acceptanceRate,
    tierNote,
  };
}

/**
 * Sample dummy milestone stats shown ONLY in LOCKED / SAMPLE PREVIEW mode
 * so learners can inspect the enriched design before unlocking a tier.
 */
export function getSampleCompetitionMilestoneStats(tierInput = 'bronze') {
  const tier = resolveTierFromInput(tierInput) || 'bronze';

  if (tier === 'gold') {
    return {
      tier: 'gold',
      totalSolved: 200,
      difficulty: { easy: 64, medium: 120, hard: 16 },
      topics: [
        { label: 'Arrays', count: 20 },
        { label: 'Trees', count: 18 },
        { label: 'DP', count: 18 },
        { label: 'Strings', count: 17 },
        { label: 'Graphs', count: 15 },
      ],
      languages: ['JavaScript'],
      hardestSolved: [
        { challengeId: 'dp-18', title: 'Word Break II All Paths', shortTitle: 'Word Break II All Paths', difficulty: 'Hard', difficultyLetter: 'H' },
        { challengeId: 'grp-14', title: 'Alien Dictionary Topological', shortTitle: 'Alien Dictionary Top...', difficulty: 'Hard', difficultyLetter: 'H' },
        { challengeId: 'bkt-12', title: 'N-Queens Count Solutions', shortTitle: 'N-Queens Count Solutions', difficulty: 'Hard', difficultyLetter: 'H' },
      ],
      period: {
        activeDays: 42,
        label: '02 Apr 2026 \u2013 18 Jun 2026 \u00B7 42 active days',
      },
      acceptanceRate: 81,
      tierNote: 'Achieved comprehensive mastery spanning core foundations through Hard-tier challenges.',
      isSample: true,
    };
  }

  if (tier === 'silver') {
    return {
      tier: 'silver',
      totalSolved: 100,
      difficulty: { easy: 38, medium: 54, hard: 8 },
      topics: [
        { label: 'Arrays', count: 16 },
        { label: 'Strings', count: 14 },
        { label: 'Trees', count: 12 },
        { label: 'Graphs', count: 11 },
        { label: 'DP', count: 10 },
      ],
      languages: ['JavaScript'],
      hardestSolved: [
        { challengeId: 'grp-11', title: 'Minimum Spanning Tree Cost', shortTitle: 'Minimum Spanning Tree...', difficulty: 'Hard', difficultyLetter: 'H' },
        { challengeId: 'tr-16', title: 'Serialize and Deserialize Tree', shortTitle: 'Serialize and Deserial...', difficulty: 'Hard', difficultyLetter: 'H' },
        { challengeId: 'dp-09', title: 'Longest Increasing Subsequence', shortTitle: 'Longest Increasing Sub...', difficulty: 'Medium', difficultyLetter: 'M' },
      ],
      period: {
        activeDays: 24,
        label: '10 May 2026 \u2013 22 Jun 2026 \u00B7 24 active days',
      },
      acceptanceRate: 78,
      tierNote: 'Sustained consistency spanning multiple data-structure and algorithmic categories.',
      isSample: true,
    };
  }

  return {
    tier: 'bronze',
    totalSolved: 20,
    difficulty: { easy: 12, medium: 7, hard: 1 },
    topics: [
      { label: 'Arrays', count: 6 },
      { label: 'Strings', count: 5 },
      { label: 'Hashing', count: 4 },
      { label: 'Sorting', count: 3 },
      { label: 'Trees', count: 2 },
    ],
    languages: ['JavaScript'],
    hardestSolved: [
      { challengeId: 'arr-19', title: 'Trapping Rain Water Volume', shortTitle: 'Trapping Rain Water...', difficulty: 'Hard', difficultyLetter: 'H' },
      { challengeId: 'str-10', title: 'Longest Palindromic Substring', shortTitle: 'Longest Palindromic...', difficulty: 'Medium', difficultyLetter: 'M' },
      { challengeId: 'hash-04', title: 'Group Anagrams Together', shortTitle: 'Group Anagrams Together', difficulty: 'Medium', difficultyLetter: 'M' },
    ],
    period: {
      activeDays: 8,
      label: '01 Jun 2026 \u2013 14 Jun 2026 \u00B7 8 active days',
    },
    acceptanceRate: 84,
    tierNote: 'Established foundational problem-solving mastery across core algorithmic patterns.',
    isSample: true,
  };
}

/**
 * Safely read persisted submissions from MongoDB or dev MemoryStore to compute
 * historical milestone stats on demand when an older certificate lacks metadata.milestoneStats.
 */
export async function resolveCompetitionMilestoneStats({
  firebaseUid,
  tier,
  CompetitionSubmissionModel = null,
  isConnected = false,
  memoryStore = null,
} = {}) {
  const canonicalTier = resolveTierFromInput(tier);
  if (!firebaseUid || !canonicalTier) return null;

  let submissions = [];
  if (isConnected && CompetitionSubmissionModel) {
    submissions = await CompetitionSubmissionModel.find({ firebaseUid })
      .select('submissionId challengeId status language submittedAt createdAt')
      .sort({ submittedAt: 1 })
      .lean();
  } else if (memoryStore && process.env.NODE_ENV !== 'production') {
    submissions = memoryStore.getSubmissionsByUser(firebaseUid);
  }

  if (!Array.isArray(submissions) || submissions.length === 0) {
    return null;
  }

  return computeCompetitionMilestoneStatsFromRecords({
    submissions,
    tier: canonicalTier,
    enforceThreshold: true,
  });
}

/**
 * Normalize raw/persisted milestoneStats (whether freshly computed or stored
 * in Certificate.metadata) into one canonical view model shared identically
 * between browser preview and downloaded PDF.
 */
export function buildCompetitionCertificateViewModel(cert = {}, theme = null) {
  const type = trimPlainText(cert?.type || '');
  const tier = resolveTierFromInput(cert?.tier || type);
  if (!type.startsWith('competition_') || !tier) {
    return { hasMilestoneDetails: false };
  }

  const rawStats = cert?.metadata?.milestoneStats || cert?.milestoneStats || null;
  if (!rawStats || typeof rawStats !== 'object') {
    return { hasMilestoneDetails: false };
  }

  const count = Number.isFinite(Number(cert?.milestoneCount)) && Number(cert.milestoneCount) > 0
    ? Math.round(Number(cert.milestoneCount))
    : Number.isFinite(Number(rawStats.totalSolved)) && Number(rawStats.totalSolved) > 0
      ? Math.round(Number(rawStats.totalSolved))
      : null;

  const periodLine = trimPlainText(rawStats?.period?.label || '', 100);

  let difficultyLine = '';
  const diff = rawStats.difficulty;
  if (diff && typeof diff === 'object') {
    const easy = Number.isFinite(Number(diff.easy)) ? Math.max(0, Math.round(Number(diff.easy))) : 0;
    const medium = Number.isFinite(Number(diff.medium)) ? Math.max(0, Math.round(Number(diff.medium))) : 0;
    const hard = Number.isFinite(Number(diff.hard)) ? Math.max(0, Math.round(Number(diff.hard))) : 0;
    if (easy + medium + hard > 0) {
      difficultyLine = `Easy ${easy} \u00B7 Medium ${medium} \u00B7 Hard ${hard}`;
    }
  }

  const topicsList = Array.isArray(rawStats.topics)
    ? rawStats.topics
        .map((t) => {
          const lbl = trimPlainText(t?.label || '', 28);
          const cnt = Number(t?.count);
          if (!lbl || !Number.isFinite(cnt) || cnt <= 0) return null;
          return `${lbl} (${Math.round(cnt)})`;
        })
        .filter(Boolean)
        .slice(0, 5)
    : [];
  const topicsLine = topicsList.join(' \u00B7 ');

  const languagesList = Array.isArray(rawStats.languages)
    ? rawStats.languages.map((l) => trimPlainText(l, 20)).filter(Boolean).slice(0, 3)
    : [];
  const rateNum = Number(rawStats.acceptanceRate);
  const acceptanceText =
    rawStats.acceptanceRate !== null &&
    rawStats.acceptanceRate !== undefined &&
    Number.isFinite(rateNum) &&
    rateNum >= 0 &&
    rateNum <= 100
      ? `${Math.round(rateNum)}%`
      : '';

  const langAndAccParts = [];
  if (languagesList.length > 0) langAndAccParts.push(`LANGUAGES: ${languagesList.join(', ')}`);
  if (acceptanceText) langAndAccParts.push(`ACCEPTANCE: ${acceptanceText}`);
  const languageAcceptanceLine = langAndAccParts.join('   \u00B7   ');

  const hardestList = Array.isArray(rawStats.hardestSolved)
    ? rawStats.hardestSolved
        .map((h) => {
          const shortTitle = truncateLabel(h?.shortTitle || h?.title || '', 26);
          const letter = trimPlainText(h?.difficultyLetter || (h?.difficulty ? h.difficulty.charAt(0) : ''), 1).toUpperCase();
          if (!shortTitle) return null;
          return letter ? `${shortTitle} (${letter})` : shortTitle;
        })
        .filter(Boolean)
        .slice(0, 3)
    : [];
  const hardestLine = hardestList.join(' \u00B7 ');

  const tierNote = trimPlainText(rawStats.tierNote || '', 110);

  // If NO enrichable metric lines exist cleanly (e.g. legacy incomplete record),
  // preserve the exact original simple certificate layout.
  const hasAnyLine = Boolean(
    periodLine || difficultyLine || topicsLine || languageAcceptanceLine || hardestLine
  );
  if (!hasAnyLine) {
    return { hasMilestoneDetails: false };
  }

  const baseLine1 = typeof theme?.narrative?.line1 === 'string'
    ? theme.narrative.line1
    : 'for demonstrating algorithmic mastery by successfully solving';
  const baseLine2 = typeof theme?.narrative?.line2 === 'function'
    ? theme.narrative.line2(count)
    : `${count || getMilestoneThreshold(tier)}+ unique algorithmic challenges verified on the AlgoMania Competition Platform.`;
  const summaryNarrative = toPdfSafeText(`${baseLine1} ${baseLine2}`) || `${baseLine1} ${baseLine2}`;

  return {
    hasMilestoneDetails: true,
    tier,
    count,
    summaryNarrative,
    periodLine,
    difficultyLine,
    topicsLine,
    languageAcceptanceLine,
    hardestLine,
    tierNote,
    difficulty: diff || null,
    topics: Array.isArray(rawStats.topics) ? rawStats.topics.slice(0, 5) : [],
    languages: languagesList,
    acceptanceRate: acceptanceText ? Math.round(rateNum) : null,
    hardestSolved: hardestList,
  };
}
