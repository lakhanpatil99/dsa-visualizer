import { DEFAULT_INTERNSHIP_PROGRAMS, getProgramByDomain, validateDomain } from './internshipData.js';

export const CUSTOM_PROJECT_CHOICE = '__custom__';
export const PROJECT_TITLE_MAX = 60;
export const PROJECT_SUMMARY_MAX = 120;
export const TECH_STACK_MIN = 1;
export const TECH_STACK_MAX = 6;
export const VALID_WEEKLY_HOURS = Object.freeze([10, 15, 20]);

export const TRACK_PROJECT_SUGGESTIONS = Object.freeze({
  java: [
    'Concurrent Task Pipeline',
    'URL Shortener with Caching',
    'Order Management Microservice',
  ],
  python: [
    'Async Data Streaming Pipeline',
    'FastAPI Inventory Service',
    'Redis Pub/Sub Event Processor',
  ],
  cpp: [
    'Custom Memory Allocator',
    'Cache-Friendly Data Structure Library',
    'Memory Leak Detector',
  ],
});

const TRACK_TECH_ACHIEVEMENTS = Object.freeze({
  java: {
    'Java 21': 'Built modular Java 21 services applying SOLID design principles and clean architecture',
    'Spring Boot 3': 'Engineered RESTful API architectures with Spring Boot 3 and modular services',
    'JPA / Hibernate': 'Modeled relational persistence and entity workflows using JPA / Hibernate',
    'Multithreading & Concurrency': 'Implemented concurrent task execution with synchronized memory safety',
    'JUnit 5': 'Validated service modules and edge cases using automated JUnit 5 tests',
    PostgreSQL: 'Designed indexed relational data schemas and queries in PostgreSQL',
    Docker: 'Packaged containerized backend workloads using Docker configurations',
  },
  python: {
    'Python 3.12': 'Developed structured Python 3.12 modules for backend and algorithmic systems',
    FastAPI: 'Implemented high-throughput asynchronous API services using FastAPI',
    AsyncIO: 'Built non-blocking concurrent I/O execution flows with Python AsyncIO',
    SQLAlchemy: 'Designed relational data access models and sessions using SQLAlchemy',
    PyTest: 'Validated core system behavior through repeatable PyTest test suites',
    Redis: 'Integrated low-latency caching and pub/sub messaging using Redis',
    NumPy: 'Optimized computational routines and vector workloads using NumPy',
  },
  cpp: {
    'Modern C++20': 'Engineered deterministic systems modules using Modern C++20 and RAII',
    CMake: 'Structured modular native compilation and build targets using CMake',
    'Valgrind / AddressSanitizer': 'Verified memory safety and leak-free execution with Valgrind and sanitizers',
    'Google Test': 'Authored unit test suites and edge-case assertions using Google Test',
    'STL Custom Allocators': 'Designed cache-friendly containers and custom memory allocation patterns',
    'Linux Systems': 'Implemented low-level systems components targeting Linux environments',
  },
});

/**
 * Normalize plain text safely: strips ASCII control characters, collapses
 * whitespace, preserves punctuation/HTML-like tokens as literal plain text.
 */
export function trimPlainText(value, maxLength = null) {
  if (typeof value !== 'string') return '';
  const cleaned = value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (typeof maxLength === 'number' && maxLength > 0 && cleaned.length > maxLength) {
    return cleaned.slice(0, maxLength).trim();
  }
  return cleaned;
}

/**
 * Normalize strings for pdf-lib StandardFonts (WinAnsi encoding) so unsupported
 * symbols never throw while preserving printable ASCII/WinAnsi characters cleanly.
 */
export function toPdfSafeText(value, maxLength = null) {
  const plain = trimPlainText(value, maxLength);
  if (!plain) return '';
  // Replace non-WinAnsi characters safely while retaining ASCII, middle dot (\u00B7), em/en dash, quotes
  return plain.replace(/[^\x20-\x7E\xA0-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function durationToMonths(duration) {
  if (typeof duration !== 'string') return null;
  const norm = duration.trim().toLowerCase();
  if (norm === '1_month' || norm === '1 month') return 1;
  if (norm === '2_months' || norm === '2 months') return 2;
  if (norm === '3_months' || norm === '3 months') return 3;
  return null;
}

export function formatDurationLabel(duration) {
  const months = durationToMonths(duration);
  if (!months) return trimPlainText(duration || '2 Months', 40) || '2 Months';
  return months === 1 ? '1 Month' : `${months} Months`;
}

/**
 * Compute total internship hours = duration (months) x 4 weeks x weeklyHours.
 */
export function computeInternshipHours(duration, weeklyHours) {
  const months = durationToMonths(duration);
  const weekly = Number(weeklyHours);
  if (!months || !VALID_WEEKLY_HOURS.includes(weekly)) return null;
  return months * 4 * weekly;
}

export function parseUtcDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    // Parse YYYY-MM-DD cleanly in UTC to avoid timezone day drift
    const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (isoDateOnly) {
      const y = Number(isoDateOnly[1]);
      const m = Number(isoDateOnly[2]) - 1;
      const d = Number(isoDateOnly[3]);
      const dt = new Date(Date.UTC(y, m, d));
      return Number.isNaN(dt.getTime()) ? null : dt;
    }
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

export function addMonthsUtc(startDate, months) {
  const start = parseUtcDate(startDate);
  if (!start || !Number.isFinite(months) || months <= 0) return null;
  const year = start.getUTCFullYear();
  const month = start.getUTCMonth();
  const day = start.getUTCDate();
  const target = new Date(Date.UTC(year, month + months, 1));
  const lastDayOfTargetMonth = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDayOfTargetMonth));
  return target;
}

export function formatShortUtcDate(value) {
  const date = parseUtcDate(value);
  if (!date) return null;
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * Resolve internship start date, computed end date, and display period string.
 */
export function computeInternshipPeriod({
  startDate = null,
  endDate = null,
  preferredStartDate = null,
  duration = null,
} = {}) {
  const resolvedStart = parseUtcDate(startDate) || parseUtcDate(preferredStartDate);
  if (!resolvedStart) return null;

  const months = durationToMonths(duration) || 2;
  const resolvedEnd = parseUtcDate(endDate) || addMonthsUtc(resolvedStart, months);
  if (!resolvedEnd) return null;

  const startLabel = formatShortUtcDate(resolvedStart);
  const endLabel = formatShortUtcDate(resolvedEnd);
  if (!startLabel || !endLabel) return null;

  return {
    startDate: resolvedStart,
    endDate: resolvedEnd,
    startLabel,
    endLabel,
    periodLabel: `${startLabel} to ${endLabel}`,
  };
}

export function validateGithubUrl(rawUrl) {
  const trimmed = trimPlainText(rawUrl || '');
  if (!trimmed) {
    return { valid: true, value: '' };
  }
  if (trimmed.length > 200) {
    return { valid: false, value: trimmed, error: 'GitHub link must be 200 characters or fewer.' };
  }
  if (/\s/.test(trimmed)) {
    return { valid: false, value: trimmed, error: 'GitHub link must be a valid https:// URL.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname || !parsed.hostname.includes('.')) {
      return { valid: false, value: trimmed, error: 'GitHub link must be a valid https:// URL.' };
    }
    return { valid: true, value: trimmed };
  } catch {
    return { valid: false, value: trimmed, error: 'GitHub link must be a valid https:// URL.' };
  }
}

export function getCanonicalTrackTechnologies(domain) {
  const canonical = validateDomain(domain);
  if (!canonical) return [];
  const program = getProgramByDomain(canonical);
  return Array.isArray(program?.technologies) ? program.technologies : [];
}

/**
 * Choose exactly 2 concise achievement lines for the track, filtered first by
 * selected techStack and falling back to the track's first two highlights.
 */
export function buildTrackAchievements(domain, techStack = []) {
  const canonical = validateDomain(domain);
  const program = canonical ? getProgramByDomain(canonical) : null;
  const templates = canonical ? TRACK_TECH_ACHIEVEMENTS[canonical] || {} : {};
  const selected = [];

  if (Array.isArray(techStack)) {
    for (const tech of techStack) {
      const line = templates[tech];
      if (line && !selected.includes(line)) {
        selected.push(line);
        if (selected.length === 2) break;
      }
    }
  }

  const fallbackHighlights = Array.isArray(program?.learningObjectives)
    ? program.learningObjectives
    : [];

  for (const highlight of fallbackHighlights) {
    if (selected.length >= 2) break;
    const clean = trimPlainText(highlight).replace(/\.$/, '');
    if (clean && !selected.includes(clean)) {
      selected.push(clean);
    }
  }

  return selected.slice(0, 2);
}

/**
 * Validate & sanitize all new internship project fields cleanly for both client
 * wizard navigation and authoritative backend submission.
 */
export function validateInternshipProjectInput(input = {}, domainInput = '') {
  const canonical = validateDomain(domainInput || input.domain);
  const allowedTech = canonical ? getCanonicalTrackTechnologies(canonical) : [];
  const suggestions = canonical ? TRACK_PROJECT_SUGGESTIONS[canonical] || [] : [];
  const fieldErrors = {};

  const projectChoice = trimPlainText(input.projectChoice || '');
  const rawTitle = trimPlainText(input.projectTitle || '');
  const rawCustomTitle = trimPlainText(input.customProjectName || '');
  const effectiveTitle = rawTitle || (projectChoice === CUSTOM_PROJECT_CHOICE ? rawCustomTitle : projectChoice);

  if (projectChoice && projectChoice !== CUSTOM_PROJECT_CHOICE && !suggestions.includes(projectChoice)) {
    fieldErrors.projectChoice = 'Please choose one of the listed track projects or "My own project".';
  }

  if (!effectiveTitle || effectiveTitle.length < 3) {
    fieldErrors.projectTitle = 'Project title is required (minimum 3 characters).';
  } else if (effectiveTitle.length > PROJECT_TITLE_MAX) {
    fieldErrors.projectTitle = `Project title must be ${PROJECT_TITLE_MAX} characters or fewer.`;
  }

  const projectSummary = trimPlainText(input.projectSummary || '');
  if (!projectSummary || projectSummary.length < 10) {
    fieldErrors.projectSummary = 'Project summary is required (minimum 10 characters).';
  } else if (projectSummary.length > PROJECT_SUMMARY_MAX) {
    fieldErrors.projectSummary = `Project summary must be ${PROJECT_SUMMARY_MAX} characters or fewer.`;
  }

  const rawStack = Array.isArray(input.techStack) ? input.techStack : [];
  const validTechStack = [];
  for (const item of rawStack) {
    const clean = trimPlainText(item);
    if (!clean) continue;
    if (allowedTech.length > 0 && !allowedTech.includes(clean)) {
      fieldErrors.techStack = 'Selected technologies must belong to the chosen track.';
      break;
    }
    if (!validTechStack.includes(clean)) {
      validTechStack.push(clean);
    }
  }

  if (!fieldErrors.techStack) {
    if (validTechStack.length < TECH_STACK_MIN) {
      fieldErrors.techStack = 'Select at least 1 technology from the track core stack.';
    } else if (validTechStack.length > TECH_STACK_MAX) {
      fieldErrors.techStack = `Select at most ${TECH_STACK_MAX} technologies.`;
    }
  }

  const weeklyHours = Number(input.weeklyHours);
  if (!VALID_WEEKLY_HOURS.includes(weeklyHours)) {
    fieldErrors.weeklyHours = 'Select a weekly commitment of 10, 15, or 20 hours per week.';
  }

  const githubCheck = validateGithubUrl(input.githubUrl);
  if (!githubCheck.valid) {
    fieldErrors.githubUrl = githubCheck.error;
  }

  const errors = Object.values(fieldErrors);
  const valid = errors.length === 0;

  return {
    valid,
    errors,
    fieldErrors,
    sanitized: {
      projectChoice: projectChoice || (suggestions.includes(effectiveTitle) ? effectiveTitle : CUSTOM_PROJECT_CHOICE),
      projectTitle: effectiveTitle.slice(0, PROJECT_TITLE_MAX),
      projectSummary: projectSummary.slice(0, PROJECT_SUMMARY_MAX),
      techStack: validTechStack.slice(0, TECH_STACK_MAX),
      weeklyHours: VALID_WEEKLY_HOURS.includes(weeklyHours) ? weeklyHours : 15,
      githubUrl: githubCheck.valid ? githubCheck.value : '',
    },
  };
}

/**
 * Sample dummy project dataset for "Preview Cert" modal so the layout can be
 * inspected cleanly across Java, Python, and C++ tracks under the SAMPLE watermark.
 */
export function getSampleInternshipCertificateData(domainInput = 'Java', recipientName = 'Candidate Engineer') {
  const canonical = validateDomain(domainInput) || 'java';
  const program = getProgramByDomain(canonical) || DEFAULT_INTERNSHIP_PROGRAMS[0];
  const suggestions = TRACK_PROJECT_SUGGESTIONS[canonical] || TRACK_PROJECT_SUGGESTIONS.java;

  const sampleSummaries = {
    java: 'Built a fault-tolerant concurrent job runner with priority queues, bounded thread pools, and REST monitoring.',
    python: 'Designed an async event ingestion pipeline with schema validation, Redis batching, and benchmarked worker pools.',
    cpp: 'Implemented a slab-based custom memory allocator verified leak-free under multi-threaded stress benchmarks.',
  };

  return {
    certificateId: 'SAMPLE-INTERNSHIP-PREVIEW',
    recipientName: trimPlainText(recipientName, 80) || 'Candidate Engineer',
    title: program.title,
    domain: program.domain === 'cpp' ? 'C++ Development' : `${program.domain.charAt(0).toUpperCase()}${program.domain.slice(1)} Development`,
    duration: '2 Months',
    startDate: '2026-06-01',
    endDate: '2026-08-01',
    type: 'internship',
    issueDate: Date.now(),
    verificationUrl: 'https://www.algomania.in/certificates/sample',
    metadata: {
      domainKey: canonical,
      college: 'National Institute of Technology',
      branch: 'Computer Science & Engineering',
      projectTitle: suggestions[0],
      projectSummary: sampleSummaries[canonical] || sampleSummaries.java,
      techStack: (program.technologies || []).slice(0, 4),
      weeklyHours: 15,
      totalHours: 120,
      githubUrl: '',
    },
  };
}

/**
 * Build one canonical middle-section view model shared identically between
 * CertificatePreviewModal (screen preview) and PdfCertificateGenerator (PDF).
 */
export function buildInternshipCertificateViewModel(cert = {}) {
  const meta = cert?.metadata && typeof cert.metadata === 'object' ? cert.metadata : {};
  const type = trimPlainText(cert?.type || 'internship');
  if (type !== 'internship') {
    return { hasProjectDetails: false };
  }

  const projectTitle = trimPlainText(cert.projectTitle ?? meta.projectTitle ?? '', PROJECT_TITLE_MAX);
  const projectSummary = trimPlainText(cert.projectSummary ?? meta.projectSummary ?? '', PROJECT_SUMMARY_MAX);
  const rawStack = Array.isArray(cert.techStack)
    ? cert.techStack
    : Array.isArray(meta.techStack)
      ? meta.techStack
      : [];
  const techStack = rawStack
    .map((item) => trimPlainText(item, 40))
    .filter(Boolean)
    .slice(0, TECH_STACK_MAX);

  // Old records without project fields render the exact existing simple certificate
  if (!projectTitle || !projectSummary || techStack.length === 0) {
    return { hasProjectDetails: false };
  }

  const college = trimPlainText(cert.college ?? meta.college ?? '', 90);
  const branch = trimPlainText(cert.branch ?? meta.branch ?? '', 70);
  const collegeBranchLine = [college, branch].filter(Boolean).join(' · ');

  const durationLabel = formatDurationLabel(cert.duration || '2 Months');
  const rawDomain = trimPlainText(meta.domainKey || cert.domain || 'Software Engineering', 80);
  const canonicalTrack = validateDomain(meta.domainKey || cert.domain);
  const trackProgram = canonicalTrack ? getProgramByDomain(canonicalTrack) : null;
  const trackTitle =
    trimPlainText(trackProgram?.title || cert.domain || 'Software Engineering Internship', 80);

  const period = computeInternshipPeriod({
    startDate: cert.startDate,
    endDate: cert.endDate,
    preferredStartDate: meta.preferredStartDate,
    duration: cert.duration,
  });

  const weeklyHours = Number(cert.weeklyHours ?? meta.weeklyHours);
  const explicitTotal = Number(cert.totalHours ?? meta.totalHours);
  const computedHours =
    Number.isFinite(explicitTotal) && explicitTotal > 0
      ? Math.round(explicitTotal)
      : computeInternshipHours(cert.duration, weeklyHours);

  const periodParts = [];
  if (period?.periodLabel) periodParts.push(period.periodLabel);
  if (computedHours) periodParts.push(`${computedHours} Hours`);
  const periodHoursLine = periodParts.join(' · ');

  const completionLine = `for successfully completing a ${durationLabel} Remote Internship in ${trackTitle}`;
  const skillsLine = techStack.join(' · ');
  const achievements = buildTrackAchievements(canonicalTrack || rawDomain, techStack);
  const githubCheck = validateGithubUrl(cert.githubUrl ?? meta.githubUrl ?? '');

  return {
    hasProjectDetails: true,
    college,
    branch,
    collegeBranchLine,
    completionLine,
    periodHoursLine,
    startLabel: period?.startLabel || null,
    endLabel: period?.endLabel || null,
    totalHours: computedHours || null,
    weeklyHours: VALID_WEEKLY_HOURS.includes(weeklyHours) ? weeklyHours : null,
    projectTitle,
    projectSummary,
    techStack,
    skillsLine,
    achievements,
    githubUrl: githubCheck.valid && githubCheck.value ? githubCheck.value : null,
  };
}
