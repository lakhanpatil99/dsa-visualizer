import crypto from 'crypto';
import { computeInternshipPeriod, toPdfSafeText } from './projectDetails.js';

export const OFFER_LETTER_FEE_PAISE = 5900;
export const OFFER_LETTER_FEE_INR = 59;
export const OFFER_LETTER_ORDER_TYPE = 'internship_offer_letter';
export const OFFER_LETTER_PAYMENT_PURPOSE = 'internship_offer_letter';

export const APPROVED_OFFER_APPLICATION_STATUSES = new Set([
  'APPROVED',
  'IN_PROGRESS',
  'COMPLETED',
]);

export const OFFER_ID_REGEX = /^ALG-OFR-(\d{4})-([A-F0-9]{10,16})$/i;

export const TRACK_OFFER_CONTENT = {
  java: {
    roleTitle: 'Java Engineering Intern',
    langLabel: 'Java',
    focusArea: 'data structures, object-oriented design, testing and backend development',
  },
  python: {
    roleTitle: 'Python Engineering Intern',
    langLabel: 'Python',
    focusArea: 'algorithmic systems, asynchronous workflows, testing and backend development',
  },
  cpp: {
    roleTitle: 'C++ Engineering Intern',
    langLabel: 'C++',
    focusArea: 'memory models, systems programming, testing and low-latency algorithms',
  },
};

export const DURATION_DISPLAY_LABELS = {
  '1_month': '1 Month',
  '2_months': '2 Months',
  '3_months': '3 Months',
};

const UTC_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatOfferDate(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getUTCDate()} ${UTC_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function isOfferLetterId(id) {
  if (!id || typeof id !== 'string') return false;
  return OFFER_ID_REGEX.test(id.trim());
}

export function generateOfferId(issuedAt = new Date()) {
  const year = new Date(issuedAt).getUTCFullYear();
  const suffix = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `ALG-OFR-${year}-${suffix}`;
}

export function getOfferVerificationUrl(offerId) {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_BASE_URL ||
    'https://www.algomania.in';
  const cleanBase = String(baseUrl).replace(/\/+$/, '');
  return `${cleanBase}/certificates/verify/${encodeURIComponent(offerId)}`;
}

export function resolveWeeklyHoursText(weeklyHours) {
  if (weeklyHours === null || weeklyHours === undefined || weeklyHours === '') {
    return '10 to 20 hours';
  }
  const n = Number(weeklyHours);
  if (!Number.isFinite(n) || n < 1 || n > 48) {
    return '10 to 20 hours';
  }
  const formatted = Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
  return `${formatted} hours`;
}

export function sanitizeFieldText(value, fallback = '') {
  const safe = toPdfSafeText(value);
  return safe || fallback;
}

export function extractFirstName(fullName) {
  const safe = sanitizeFieldText(fullName);
  if (!safe) return '';
  const parts = safe.split(/\s+/).filter(Boolean);
  return parts[0] || safe;
}

export function validateOfferSnapshotInputs(application, issuedAt = new Date()) {
  if (!application || typeof application !== 'object') {
    return {
      ok: false,
      missingFields: ['application'],
      message: 'Internship application record was not found.',
    };
  }

  const missingFields = [];
  const applicationId = sanitizeFieldText(application.applicationId);
  const fullName = sanitizeFieldText(application.fullName);
  const college = sanitizeFieldText(application.college);
  const branch = sanitizeFieldText(application.branch);
  const academicYear = sanitizeFieldText(application.academicYear);
  const domain = String(application.domain || '').trim().toLowerCase();
  const duration = String(application.duration || '').trim().toLowerCase();

  if (!applicationId) missingFields.push('applicationId');
  if (!fullName) missingFields.push('fullName');
  if (!college) missingFields.push('college');
  if (!branch) missingFields.push('branch');
  if (!academicYear) missingFields.push('academicYear');
  if (!TRACK_OFFER_CONTENT[domain]) missingFields.push('domain');
  if (!DURATION_DISPLAY_LABELS[duration]) missingFields.push('duration');

  const period = DURATION_DISPLAY_LABELS[duration]
    ? computeInternshipPeriod({
        startDate: application.verifiedStartDate || null,
        endDate: application.verifiedEndDate || null,
        preferredStartDate: application.preferredStartDate || null,
        duration,
      })
    : null;

  const parsedStart = period?.startDate || null;
  if (!parsedStart || Number.isNaN(parsedStart.getTime())) {
    missingFields.push('startDate');
  }

  const parsedEnd = period?.endDate || null;
  if (!parsedEnd || Number.isNaN(parsedEnd.getTime())) {
    if (!missingFields.includes('startDate')) {
      missingFields.push('endDate');
    }
  }

  if (missingFields.length > 0) {
    return {
      ok: false,
      missingFields,
      message: `Cannot generate Internship Offer Letter: missing or invalid application fields (${missingFields.join(', ')}).`,
    };
  }

  const trackMeta = TRACK_OFFER_CONTENT[domain];
  const durationLabel = DURATION_DISPLAY_LABELS[duration];
  const issueDateObj = new Date(issuedAt);

  return {
    ok: true,
    missingFields: [],
    snapshot: {
      fullName,
      firstName: extractFirstName(fullName),
      college,
      branch,
      academicYear,
      domain,
      domainTitle: sanitizeFieldText(application.domainTitle, trackMeta.roleTitle),
      roleTitle: trackMeta.roleTitle,
      duration,
      durationLabel,
      startDate: parsedStart,
      endDate: parsedEnd,
      weeklyHoursText: resolveWeeklyHoursText(application.weeklyHours),
      issuedAt: issueDateObj,
      issuerNames: {
        ctoName: 'Om Dandagvhal',
        ctoRole: 'Chief Technology Officer',
        ceoName: 'Lakhansing Patil',
        ceoRole: 'Founder and CEO',
      },
    },
  };
}

export function buildOfferLetterClauses(snapshot) {
  const domainKey = String(snapshot?.domain || 'java').toLowerCase();
  const trackMeta = TRACK_OFFER_CONTENT[domainKey] || TRACK_OFFER_CONTENT.java;
  const hoursCommitment = snapshot?.weeklyHoursText || '10 to 20 hours';

  return {
    page1: [
      {
        title: '1. Role and responsibilities.',
        body: `You will work on mentored project sprints in ${trackMeta.langLabel}, covering ${trackMeta.focusArea}. You are expected to complete each assigned task, submit work through the channel given by your mentor, respond to review comments and be able to explain the code you submit.`,
      },
      {
        title: '2. Time commitment.',
        body: `The expected commitment is ${hoursCommitment} per week, arranged around your college timetable, and never more than 48 hours in any week. Deadlines for each sprint will be shared in advance.`,
      },
      {
        title: '3. Attendance and leave.',
        body: 'Attend scheduled reviews on time. Request planned leave from your mentor at least 48 hours in advance, stating the dates and reason. In an emergency or illness, inform your mentor as soon as reasonably possible. Examination leave is allowed on request, and pending deadlines may be rescheduled. Unexplained absence for seven consecutive days may lead to withdrawal after a written reminder.',
      },
      {
        title: '4. Mentorship and evaluation.',
        body: 'A mentor will review your submissions for correctness, code quality, testing and your understanding of the solution. You may be asked to revise work before a milestone is accepted.',
      },
      {
        title: '5. Completion certificate.',
        body: 'A certificate is issued only after the required milestones have passed mentor review. This offer letter is not proof of completion. A certificate obtained through false information or copied work may be revoked.',
      },
    ],
    page2: [
      {
        title: '6. Conduct and academic integrity.',
        body: 'Treat mentors and participants with respect. Plagiarism, sharing solutions for others to submit, harassment and misuse of the platform are not permitted. Disclose any use of AI tools when your mentor asks, and remain responsible for everything you submit.',
      },
      {
        title: '7. Confidentiality.',
        body: "Do not publish or share private programme material, access details or another participant's information. This duty continues after the internship ends.",
      },
      {
        title: '8. Intellectual property.',
        body: "You retain ownership of original code you write. You permit AlgoMania to access and review it for running and assessing the programme. AlgoMania's platform, materials and brand remain its property.",
      },
      {
        title: '9. Ending the internship.',
        body: 'You may withdraw by written notice to your mentor or to teamalgomania@gmail.com. AlgoMania may end the internship for a breach of these terms after giving you a chance to respond. Serious misconduct may end it immediately.',
      },
      {
        title: '10. Nature of engagement.',
        body: 'This is an unpaid training internship. No stipend or salary is payable. It does not create employment, and it does not promise a job, interview or placement.',
      },
      {
        title: '11. Fees and refunds.',
        body: 'The programme registration fee is Rs. 99 and the optional offer letter fee is Rs. 59. Duplicate charges and paid items that cannot be delivered are refunded as described in the Refund Policy.',
      },
      {
        title: '12. Privacy and disputes.',
        body: 'Your personal data is handled under the AlgoMania Privacy Policy. This offer is governed by the laws of India. Courts at Nashik, Maharashtra have jurisdiction, without limiting your rights as a consumer.',
      },
    ],
  };
}

export const SAMPLE_SPECIMEN_OFFER = {
  offerId: 'ALG-OFR-2026-SPECIMEN',
  applicationId: 'APP-SPECIMEN',
  issueDateText: '30 December 2026',
  fullName: 'Aarav Sharma (specimen name)',
  firstName: 'Aarav',
  academicYear: 'Third Year',
  branch: 'Computer Engineering',
  college: 'Example College of Engineering',
  domain: 'java',
  roleTitle: 'Java Engineering Intern',
  duration: '1_month',
  durationLabel: '1 Month',
  startDateText: '1 January 2027',
  endDateText: '1 February 2027',
  weeklyHoursText: '10 to 20 hours',
};

export function computeOfferSectionState(application, offerLetter, orders = []) {
  if (offerLetter) {
    if (offerLetter.status === 'REVOKED' || offerLetter.paymentStatus === 'REFUNDED') {
      return {
        state: 'REFUNDED_OR_REVOKED',
        reason:
          offerLetter.revokedReason ||
          'This Internship Offer Letter was refunded or revoked and is no longer valid.',
      };
    }
    if (offerLetter.status === 'VALID' && offerLetter.paymentStatus === 'PAID_VERIFIED') {
      return {
        state: 'UNLOCKED',
        reason: null,
      };
    }
  }

  const offerOrders = (orders || []).filter(
    (o) => o && o.orderType === OFFER_LETTER_ORDER_TYPE
  );
  const hasRefundedOrder = offerOrders.some((o) => o.status === 'REFUNDED');
  if (hasRefundedOrder && !offerOrders.some((o) => o.status === 'PAID_VERIFIED' || o.status === 'CREATED')) {
    return {
      state: 'REFUNDED_OR_REVOKED',
      reason: 'Payment for this Internship Offer Letter was refunded.',
    };
  }

  const hasPendingOrder = offerOrders.some((o) =>
    ['CREATED', 'PENDING', 'AUTHORIZED', 'CAPTURED', 'PAID_VERIFIED'].includes(o.status)
  );
  if (hasPendingOrder) {
    return {
      state: 'PAYMENT_PENDING',
      reason: 'Payment order is pending confirmation. Use Check payment status to sync.',
    };
  }

  const isRegistrationPaid = application?.paymentStatus === 'PAID_VERIFIED';
  const isApproved = APPROVED_OFFER_APPLICATION_STATUSES.has(application?.status);

  if (isRegistrationPaid && isApproved) {
    return {
      state: 'READY_TO_PAY',
      reason: null,
    };
  }

  let lockedReason = 'Complete internship registration and wait for approval to unlock.';
  let lockedReasonAppSafe = 'Complete internship registration and wait for approval to unlock.';
  if (!isRegistrationPaid) {
    lockedReason = 'Locked until your ₹99 internship registration fee is verified.';
    lockedReasonAppSafe = 'Locked until your internship registration step is verified.';
  } else if (!isApproved) {
    lockedReason = 'Locked until your internship application is reviewed and approved.';
    lockedReasonAppSafe = lockedReason;
  }

  return {
    state: 'LOCKED',
    reason: lockedReason,
    reasonAppSafe: lockedReasonAppSafe,
  };
}
