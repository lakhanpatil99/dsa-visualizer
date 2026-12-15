/**
 * Canonical schema, defensive normalization, structural validation, and read-only
 * simulation event interpretation for AlgoMania's reusable educational layer.
 *
 * Strictly pure JS — zero imports from simulation engines, auth, payments, or APIs.
 */

export const REQUIRED_GUIDE_SECTIONS = Object.freeze([
  'introduction',
  'theory',
  'walkthrough',
  'limitations',
  'quiz',
]);

export const DEFAULT_EMPTY_GUIDE = Object.freeze({
  id: 'unconfigured',
  title: 'Educational Guide Pending',
  category: 'Interactive Lab',
  summary:
    'Interactive companion content for this topic is not published yet. You can continue using the live simulation freely.',
  introduction: Object.freeze({
    whatItIs: '',
    whyItMatters: '',
    problemSolved: '',
  }),
  theory: Object.freeze({
    intuition: '',
    mechanics: '',
    architecture: '',
    keyTerms: Object.freeze([]),
  }),
  walkthrough: Object.freeze({
    exampleTitle: '',
    exampleSteps: Object.freeze([]),
    watchFor: Object.freeze([]),
    expectedOutput: '',
  }),
  controlGuides: Object.freeze([]),
  simulationNote: '',
  limitations: Object.freeze({
    whenToUse: '',
    whenNotToUse: '',
    realWorldUse: '',
  }),
  quiz: null,
  stepHints: Object.freeze({}),
});

function toSafeText(value, fallback = '') {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return fallback;
}

function toSafeStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => toSafeText(item, ''))
    .filter((item) => item.length > 0);
}

function toSafeTermsArray(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') {
        const clean = toSafeText(item, '');
        return clean ? { term: clean, definition: '' } : null;
      }
      if (item && typeof item === 'object') {
        const term = toSafeText(item.term, '');
        const definition = toSafeText(item.definition, '');
        return term ? { term, definition } : null;
      }
      return null;
    })
    .filter(Boolean);
}

function toSafeControlGuides(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const control = toSafeText(item.control, '');
      const action = toSafeText(item.action, '');
      return control && action ? { control, action } : null;
    })
    .filter(Boolean);
}

function normalizeQuiz(rawQuiz) {
  if (!rawQuiz || typeof rawQuiz !== 'object') return null;
  const question = toSafeText(rawQuiz.question, '');
  const options = toSafeStringArray(rawQuiz.options);
  if (!question || options.length < 2) return null;

  const rawIdx = Number(rawQuiz.correctIndex);
  const validIndex = Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < options.length;
  if (!validIndex) return null;

  return {
    question,
    options,
    correctIndex: rawIdx,
    explanation: toSafeText(
      rawQuiz.explanation,
      'Review the Learn & Walkthrough tabs to verify why this answer holds.'
    ),
  };
}

/**
 * Safely normalizes any raw or partial guide object without ever throwing or mutating input.
 */
export function normalizeLearningGuide(rawGuide, fallbackMeta = {}) {
  const safeFallbackTitle = toSafeText(fallbackMeta?.title, DEFAULT_EMPTY_GUIDE.title);
  const safeFallbackId = toSafeText(fallbackMeta?.id, 'unconfigured');
  const safeFallbackCategory = toSafeText(fallbackMeta?.category, DEFAULT_EMPTY_GUIDE.category);

  if (!rawGuide || typeof rawGuide !== 'object') {
    return {
      ...DEFAULT_EMPTY_GUIDE,
      id: safeFallbackId,
      title: safeFallbackTitle,
      category: safeFallbackCategory,
      isMissingContent: true,
    };
  }

  const introSrc = rawGuide.introduction && typeof rawGuide.introduction === 'object'
    ? rawGuide.introduction
    : {};
  const theorySrc = rawGuide.theory && typeof rawGuide.theory === 'object'
    ? rawGuide.theory
    : {};
  const walkSrc = rawGuide.walkthrough && typeof rawGuide.walkthrough === 'object'
    ? rawGuide.walkthrough
    : {};
  const limSrc = rawGuide.limitations && typeof rawGuide.limitations === 'object'
    ? rawGuide.limitations
    : {};

  const introduction = {
    whatItIs: toSafeText(introSrc.whatItIs, ''),
    whyItMatters: toSafeText(introSrc.whyItMatters, ''),
    problemSolved: toSafeText(introSrc.problemSolved, ''),
  };

  const theory = {
    intuition: toSafeText(theorySrc.intuition, ''),
    mechanics: toSafeText(theorySrc.mechanics, ''),
    architecture: toSafeText(theorySrc.architecture, ''),
    keyTerms: toSafeTermsArray(theorySrc.keyTerms),
  };

  const walkthrough = {
    exampleTitle: toSafeText(walkSrc.exampleTitle, ''),
    exampleSteps: toSafeStringArray(walkSrc.exampleSteps),
    watchFor: toSafeStringArray(walkSrc.watchFor),
    expectedOutput: toSafeText(walkSrc.expectedOutput, ''),
  };

  const controlGuides = toSafeControlGuides(rawGuide.controlGuides);
  const simulationNote = toSafeText(rawGuide.simulationNote, '');

  const limitations = {
    whenToUse: toSafeText(limSrc.whenToUse, ''),
    whenNotToUse: toSafeText(limSrc.whenNotToUse, ''),
    realWorldUse: toSafeText(limSrc.realWorldUse, ''),
  };

  const quiz = normalizeQuiz(rawGuide.quiz);
  const stepHints = rawGuide.stepHints && typeof rawGuide.stepHints === 'object' && !Array.isArray(rawGuide.stepHints)
    ? { ...rawGuide.stepHints }
    : {};

  const hasCoreText = Boolean(
    introduction.whatItIs ||
    theory.intuition ||
    theory.mechanics ||
    walkthrough.exampleSteps.length > 0
  );

  return {
    id: toSafeText(rawGuide.id, safeFallbackId),
    title: toSafeText(rawGuide.title, safeFallbackTitle),
    category: toSafeText(rawGuide.category, safeFallbackCategory),
    summary: toSafeText(
      rawGuide.summary,
      introduction.whatItIs || DEFAULT_EMPTY_GUIDE.summary
    ),
    complexityHint: toSafeText(rawGuide.complexityHint, ''),
    introduction,
    theory,
    walkthrough,
    limitations,
    controlGuides,
    simulationNote,
    quiz,
    stepHints,
    isMissingContent: !hasCoreText,
  };
}

/**
 * Validates whether a guide satisfies the full AlgoMania educational contract.
 */
export function validateLearningGuide(rawGuide) {
  const errors = [];
  const warnings = [];

  if (!rawGuide || typeof rawGuide !== 'object') {
    return {
      valid: false,
      errors: ['Guide must be a non-null object.'],
      warnings,
    };
  }

  if (!toSafeText(rawGuide.id)) errors.push('Missing guide.id');
  if (!toSafeText(rawGuide.title)) errors.push('Missing guide.title');

  if (!rawGuide.introduction || typeof rawGuide.introduction !== 'object') {
    errors.push('Missing introduction section.');
  } else {
    if (!toSafeText(rawGuide.introduction.whatItIs)) errors.push('Missing introduction.whatItIs');
    if (!toSafeText(rawGuide.introduction.problemSolved)) errors.push('Missing introduction.problemSolved');
  }

  if (!rawGuide.theory || typeof rawGuide.theory !== 'object') {
    errors.push('Missing theory section.');
  } else {
    if (!toSafeText(rawGuide.theory.intuition)) errors.push('Missing theory.intuition');
    if (!toSafeText(rawGuide.theory.mechanics)) errors.push('Missing theory.mechanics');
  }

  if (!rawGuide.walkthrough || typeof rawGuide.walkthrough !== 'object') {
    errors.push('Missing walkthrough section.');
  } else if (toSafeStringArray(rawGuide.walkthrough.exampleSteps).length === 0) {
    errors.push('Missing walkthrough.exampleSteps');
  }

  if (!rawGuide.limitations || typeof rawGuide.limitations !== 'object') {
    warnings.push('Missing limitations section.');
  }

  if (!normalizeQuiz(rawGuide.quiz)) {
    errors.push('Missing or invalid quiz (needs question, >=2 options, valid integer correctIndex).');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validates full Phase D pedagogical completeness across all 10 criteria:
 * definitions, purpose, internal working, architecture, demonstrations,
 * contextual guidance, outputs, real-world examples, limitations, and quiz.
 */
export function validatePhaseDGuide(rawGuide) {
  const base = validateLearningGuide(rawGuide);
  const errors = [...base.errors];

  if (!rawGuide || typeof rawGuide !== 'object') {
    return { valid: false, errors, warnings: base.warnings };
  }

  if (!toSafeText(rawGuide.introduction?.whyItMatters)) {
    errors.push('Missing introduction.whyItMatters (purpose).');
  }
  if (!toSafeText(rawGuide.theory?.architecture)) {
    errors.push('Missing theory.architecture.');
  }
  if (!toSafeText(rawGuide.walkthrough?.expectedOutput)) {
    errors.push('Missing walkthrough.expectedOutput (outputs explanation).');
  }
  if (!Array.isArray(rawGuide.controlGuides) || rawGuide.controlGuides.length === 0) {
    errors.push('Missing controlGuides (contextual guidance matching real UI controls).');
  }
  if (!toSafeText(rawGuide.limitations?.whenNotToUse)) {
    errors.push('Missing limitations.whenNotToUse.');
  }
  if (!toSafeText(rawGuide.limitations?.realWorldUse)) {
    errors.push('Missing limitations.realWorldUse.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings: base.warnings,
  };
}

/**
 * Translates any read-only simulation event or step snapshot into a concise beginner banner.
 * Never mutates `event` and never throws on unexpected shapes.
 */
export function interpretSimulationEvent(event, options = {}) {
  const idleMessage = toSafeText(
    options?.idleMessage,
    'Ready. Run or step through the simulation to see live beginner explanations of each action.'
  );
  const topicLabel = toSafeText(options?.topicLabel, 'Simulation Trace');
  const guideHints =
    options?.guide?.stepHints && typeof options.guide.stepHints === 'object'
      ? options.guide.stepHints
      : {};

  try {
    if (event === null || event === undefined) {
      return {
        headline: topicLabel,
        detail: idleMessage,
        badge: 'IDLE',
        tone: 'info',
        isIdle: true,
      };
    }

    if (typeof event === 'string') {
      const text = event.trim();
      if (!text) {
        return {
          headline: topicLabel,
          detail: idleMessage,
          badge: 'IDLE',
          tone: 'info',
          isIdle: true,
        };
      }
      return {
        headline: topicLabel,
        detail: text,
        badge: 'LIVE',
        tone: 'active',
        isIdle: false,
      };
    }

    if (typeof event !== 'object') {
      return {
        headline: topicLabel,
        detail: toSafeText(event, idleMessage),
        badge: 'TRACE',
        tone: 'info',
        isIdle: false,
      };
    }

    const opKey = toSafeText(event.opType || event.type || event.stage || event.status, '').toLowerCase();
    const mappedHint = opKey && guideHints[opKey] ? toSafeText(guideHints[opKey], '') : '';

    // Pick best human explanation from heterogeneous visualizer state objects
    const rawDetail = toSafeText(
      event.explanation ||
      event.actionText ||
      event.message ||
      event.statusMessage ||
      event.detail ||
      mappedHint,
      ''
    );

    const hasNumericTelemetry =
      typeof event.comparisons === 'number' ||
      typeof event.swaps === 'number' ||
      typeof event.currentStep === 'number' ||
      typeof event.index === 'number';

    if (!rawDetail && !hasNumericTelemetry && !opKey) {
      return {
        headline: topicLabel,
        detail: idleMessage,
        badge: 'IDLE',
        tone: 'info',
        isIdle: true,
      };
    }

    // Tone derivation
    let tone = 'info';
    let badge = opKey ? opKey.toUpperCase() : 'STEP';

    if (
      event.isCompleted ||
      event.isMatch ||
      event.found === true ||
      opKey === 'found' ||
      opKey === 'complete' ||
      opKey === 'done' ||
      opKey === 'sorted' ||
      opKey === 'committed'
    ) {
      tone = 'success';
      badge = event.isMatch ? 'MATCH FOUND' : opKey ? opKey.toUpperCase() : 'COMPLETE';
    } else if (
      opKey === 'swap' ||
      opKey === 'conflict' ||
      opKey === 'not_found' ||
      opKey === 'dlq' ||
      event.isError ||
      event.warning
    ) {
      tone = opKey === 'conflict' || opKey === 'not_found' || opKey === 'dlq' || event.isError ? 'warning' : 'active';
    } else if (event.isRunning || opKey === 'compare' || opKey === 'probe' || opKey === 'jump' || opKey === 'visit') {
      tone = 'active';
    } else if (event.isPaused) {
      tone = 'info';
      badge = 'PAUSED';
    }

    const metricParts = [];
    if (typeof event.comparisons === 'number' && Number.isFinite(event.comparisons)) {
      metricParts.push(`${event.comparisons} comparisons`);
    }
    if (typeof event.swaps === 'number' && Number.isFinite(event.swaps)) {
      metricParts.push(`${event.swaps} swaps/writes`);
    }
    if (typeof event.sortedness === 'number' && Number.isFinite(event.sortedness)) {
      metricParts.push(`${event.sortedness}% sorted`);
    }
    if (toSafeText(event.pathCost)) {
      metricParts.push(toSafeText(event.pathCost));
    }

    const detail =
      rawDetail ||
      (metricParts.length > 0
        ? `Current state: ${metricParts.join(' · ')}.`
        : idleMessage);

    const combinedDetail =
      mappedHint && rawDetail && !rawDetail.toLowerCase().includes(mappedHint.toLowerCase())
        ? `${rawDetail} — ${mappedHint}`
        : detail;

    return {
      headline: toSafeText(event.headline, topicLabel),
      detail: combinedDetail,
      badge,
      tone,
      isIdle: Boolean(event.isIdle),
      metricsSummary: metricParts.join(' · '),
    };
  } catch {
    return {
      headline: topicLabel,
      detail: idleMessage,
      badge: 'SAFE',
      tone: 'info',
      isIdle: true,
    };
  }
}
