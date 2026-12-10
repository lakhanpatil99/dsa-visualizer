/**
 * AlgoMania Automation Academy — Pure Domain Config, Catalog Metadata,
 * Validation Helpers, and Access/Eligibility Rules.
 */

export const DEFAULT_WEBINAR_PRICE_INR = 39;
export const WEBINAR_ORDER_REUSE_WINDOW_MS = 15 * 60 * 1000;

export const AUTOMATION_CATEGORY_CATALOG = [
  {
    id: 'n8n_automation',
    label: 'n8n Automation',
    shortLabel: 'n8n Workflows',
    description: 'Visual node-based workflows, webhooks, triggers, and API orchestrations without heavy boilerplate.',
  },
  {
    id: 'ai_agents',
    label: 'AI Agents',
    shortLabel: 'AI Agents',
    description: 'Connect LLM steps with structured tools, classification prompts, and safe human-in-the-loop reviews.',
  },
  {
    id: 'email_automation',
    label: 'Email Automation',
    shortLabel: 'Email & Gmail',
    description: 'Automate Gmail triggers, filtered routing, template personalization, and follow-up tracking responsibly.',
  },
  {
    id: 'internship_job_automation',
    label: 'Internship & Job Automation',
    shortLabel: 'Career Workflows',
    description: 'Streamline job-board monitoring, application logging, and portfolio updates into structured trackers.',
  },
  {
    id: 'google_sheets_automation',
    label: 'Google Sheets Automation',
    shortLabel: 'Google Sheets',
    description: 'Turn spreadsheets into live automation backends with read/append/update workflows and clean deduplication.',
  },
  {
    id: 'personal_productivity',
    label: 'Personal Productivity',
    shortLabel: 'Productivity',
    description: 'Build reliable digests, deadline reminders, and task-routing bots that save repetitive effort daily.',
  },
];

export const CATEGORY_LABELS = Object.fromEntries(
  AUTOMATION_CATEGORY_CATALOG.map((cat) => [cat.id, cat.label])
);

export const PLATFORM_LABELS = {
  google_meet: 'Google Meet',
  zoom: 'Zoom',
  '': 'To be announced',
};

/**
 * Starter curriculum blueprint for "n8n Automation Masterclass — From Zero to Your First Workflow".
 * Remains strictly unpublished (draft) with empty schedule/instructor/meetingUrl until admin populates real values.
 */
export const STARTER_N8N_WEBINAR_TEMPLATE = Object.freeze({
  title: 'n8n Automation Masterclass — From Zero to Your First Workflow',
  slug: 'n8n-automation-masterclass',
  description:
    'Learn how to build practical automation workflows using n8n. Understand triggers, nodes, integrations and real-world automation examples.',
  category: 'n8n_automation',
  thumbnail: '/images/automation-academy-banner.png',
  price: DEFAULT_WEBINAR_PRICE_INR,
  currency: 'INR',
  platform: 'google_meet',
  instructor: '',
  duration: '',
  durationMinutes: null,
  scheduledAt: null,
  meetingUrl: '',
  meetingLinkReleaseAt: null,
  status: 'draft',
  isFeatured: true,
  learningOutcomes: [
    'What is automation?',
    'What is n8n?',
    'Understanding triggers',
    'Understanding nodes',
    'Building your first workflow',
    'Connecting Gmail',
    'Google Sheets integration',
    'Personalized email workflows',
    'AI agent introduction',
    'Real-world automation examples',
    'Practical workflow demonstration',
    'Workflow testing and debugging',
  ],
});

export function normalizeSlug(value) {
  if (!value || typeof value !== 'string') return '';
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}

export function sanitizePublicWebinar(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const priceInr = Number.isFinite(Number(obj.price)) && Number(obj.price) > 0
    ? Number(obj.price)
    : DEFAULT_WEBINAR_PRICE_INR;

  // Strictly omit private meetingUrl from every public serialization
  return {
    id: String(obj._id || obj.id || ''),
    title: obj.title || '',
    slug: obj.slug || '',
    description: obj.description || '',
    category: obj.category || 'n8n_automation',
    categoryLabel: CATEGORY_LABELS[obj.category] || 'Automation',
    thumbnail: obj.thumbnail || '/images/automation-academy-banner.png',
    learningOutcomes: Array.isArray(obj.learningOutcomes) ? obj.learningOutcomes : [],
    instructor: obj.instructor || '',
    price: priceInr,
    pricePaise: Math.round(priceInr * 100),
    currency: obj.currency || 'INR',
    platform: obj.platform || 'google_meet',
    platformLabel: PLATFORM_LABELS[obj.platform || 'google_meet'] || 'Live Session',
    scheduledAt: obj.scheduledAt ? new Date(obj.scheduledAt).toISOString() : null,
    duration: obj.duration || (obj.durationMinutes ? `${obj.durationMinutes} mins` : ''),
    durationMinutes: Number.isFinite(obj.durationMinutes) ? obj.durationMinutes : null,
    meetingLinkReleaseAt: obj.meetingLinkReleaseAt
      ? new Date(obj.meetingLinkReleaseAt).toISOString()
      : null,
    status: obj.status || 'draft',
    isFeatured: Boolean(obj.isFeatured),
    scheduleNote: obj.scheduleNote || '',
    cancellationReason: obj.cancellationReason || '',
    createdAt: obj.createdAt ? new Date(obj.createdAt).toISOString() : null,
    updatedAt: obj.updatedAt ? new Date(obj.updatedAt).toISOString() : null,
  };
}

/**
 * Evaluates whether an enrolled student can view/join the live meeting link right now.
 * Pure & deterministic so it can be unit tested cleanly.
 */
export function evaluateMeetingLinkEligibility({ webinar, purchase, now = new Date() }) {
  if (!purchase || purchase.paymentStatus !== 'paid' || purchase.accessStatus !== 'active') {
    return {
      eligible: false,
      code: purchase?.paymentStatus === 'refunded' ? 'ACCESS_REVOKED' : 'PAYMENT_REQUIRED',
      message:
        purchase?.paymentStatus === 'refunded'
          ? 'Your webinar access was revoked following a refund.'
          : 'Purchase this webinar to unlock live session access.',
      meetingUrl: null,
    };
  }

  if (!webinar) {
    return {
      eligible: false,
      code: 'WEBINAR_NOT_FOUND',
      message: 'Webinar details are unavailable.',
      meetingUrl: null,
    };
  }

  if (webinar.status === 'cancelled') {
    return {
      eligible: false,
      code: 'WEBINAR_CANCELLED',
      message: webinar.cancellationReason
        ? `This live session has been cancelled: ${webinar.cancellationReason}`
        : 'This live session has been cancelled.',
      meetingUrl: null,
    };
  }

  if (webinar.status === 'draft' || webinar.status === 'archived') {
    return {
      eligible: false,
      code: 'WEBINAR_NOT_ACTIVE',
      message: 'Your meeting link will be available before the live session.',
      meetingUrl: null,
    };
  }

  if (webinar.status === 'completed') {
    return {
      eligible: false,
      code: 'WEBINAR_COMPLETED',
      message:
        'This live session has concluded. Your webinar entitlement and participation record remain saved in My Webinars.',
      meetingUrl: null,
    };
  }

  const trimmedUrl = typeof webinar.meetingUrl === 'string' ? webinar.meetingUrl.trim() : '';
  if (!trimmedUrl) {
    return {
      eligible: false,
      code: 'LINK_NOT_ADDED',
      message: 'Your meeting link will be available before the live session.',
      meetingUrl: null,
    };
  }

  const releaseAt = webinar.meetingLinkReleaseAt ? new Date(webinar.meetingLinkReleaseAt) : null;
  const nowDate = new Date(now);
  if (releaseAt && !Number.isNaN(releaseAt.getTime()) && nowDate.getTime() < releaseAt.getTime()) {
    return {
      eligible: false,
      code: 'LINK_NOT_RELEASED',
      message: 'Your meeting link will be available before the live session.',
      releaseAt: releaseAt.toISOString(),
      meetingUrl: null,
    };
  }

  return {
    eligible: true,
    code: 'LINK_AVAILABLE',
    message: 'Your live webinar room is open.',
    platform: webinar.platform || 'google_meet',
    platformLabel: PLATFORM_LABELS[webinar.platform || 'google_meet'] || 'Live Session',
    meetingUrl: trimmedUrl,
    releaseAt: releaseAt ? releaseAt.toISOString() : null,
  };
}

export function isAttendanceEligibleForCertificate(purchase) {
  if (!purchase) return false;
  return (
    purchase.paymentStatus === 'paid' &&
    purchase.accessStatus === 'active' &&
    (purchase.attendanceStatus === 'attended' || purchase.attendanceStatus === 'completed')
  );
}
