import dbConnect from '../dbConnect.js';
import Certificate from '../../models/Certificate.js';
import CompetitionSubmission from '../../models/CompetitionSubmission.js';
import { validateGithubUrl } from '../internships/projectDetails.js';
import {
  buildCompetitionCertificateViewModel,
  resolveCompetitionMilestoneStats,
} from './competitionStats.js';

const PUBLIC_CERTIFICATE_FIELDS = [
  'certificateId',
  'firebaseUid',
  'recipientName',
  'type',
  'title',
  'description',
  'domain',
  'tier',
  'milestoneCount',
  'duration',
  'startDate',
  'endDate',
  'issueDate',
  'status',
  'revokedReason',
  'revokedAt',
  'founderName',
  'founderTitle',
  'metadata'
].join(' ');

/**
 * Normalize public credential references without assuming a particular
 * historical prefix. Existing IDs remain resolvable.
 */
export function normalizeCertificateId(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  if (normalized.length < 3 || normalized.length > 96) return null;
  if (!/^[A-Z0-9][A-Z0-9-]*$/.test(normalized)) return null;
  return normalized;
}

function safeText(value, maxLength = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function safeDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * MongoDB is the sole authority for public credential verification.
 * A connection/query failure is intentionally thrown so callers can return
 * an unavailable response instead of incorrectly declaring a credential invalid.
 */
export async function getPublicCertificateById(rawId) {
  const certificateId = normalizeCertificateId(rawId);
  if (!certificateId) {
    return { status: 'INVALID_ID', certificate: null };
  }

  const connection = await dbConnect();
  if (!connection || connection.connection?.readyState !== 1) {
    throw new Error('Certificate registry database is unavailable.');
  }

  const record = await Certificate.findOne({ certificateId })
    .select(PUBLIC_CERTIFICATE_FIELDS)
    .lean();

  if (!record) {
    return { status: 'NOT_FOUND', certificate: null };
  }

  if (record.status !== 'VALID' && record.status !== 'REVOKED') {
    throw new Error('Certificate record has an unrecognized status.');
  }
  const rawMeta = record.metadata && typeof record.metadata === 'object' ? record.metadata : {};
  const projectTitle = safeText(rawMeta.projectTitle, 60);
  const projectSummary = safeText(rawMeta.projectSummary, 120);
  const techStack = Array.isArray(rawMeta.techStack)
    ? rawMeta.techStack.map((item) => safeText(item, 40)).filter(Boolean).slice(0, 6)
    : [];
  const githubCheck = validateGithubUrl(rawMeta.githubUrl || '');

  const projectDetails = projectTitle
    ? {
        collegeBranch: [safeText(rawMeta.college, 90), safeText(rawMeta.branch, 70)]
          .filter(Boolean)
          .join(' · ') || null,
        projectTitle,
        projectSummary: projectSummary || null,
        techStack,
        totalHours: Number.isFinite(Number(rawMeta.totalHours)) && Number(rawMeta.totalHours) > 0
          ? Math.round(Number(rawMeta.totalHours))
          : null,
        githubUrl: githubCheck.valid && githubCheck.value ? githubCheck.value : null,
      }
    : null;

  let competitionDetails = null;
  if (safeText(record.type, 48).startsWith('competition_')) {
    let compStats = rawMeta.milestoneStats || null;
    if (!compStats && record.firebaseUid) {
      try {
        compStats = await resolveCompetitionMilestoneStats({
          firebaseUid: record.firebaseUid,
          tier: record.tier || record.type,
          CompetitionSubmissionModel: CompetitionSubmission,
          isConnected: true,
        });
      } catch {
        compStats = null;
      }
    }

    if (compStats) {
      const compVm = buildCompetitionCertificateViewModel({
        type: record.type,
        tier: record.tier,
        milestoneCount: record.milestoneCount,
        metadata: { milestoneStats: compStats },
      });
      if (compVm.hasMilestoneDetails) {
        competitionDetails = {
          periodLine: compVm.periodLine || null,
          difficultyLine: compVm.difficultyLine || null,
          topicsLine: compVm.topicsLine || null,
          languageAcceptanceLine: compVm.languageAcceptanceLine || null,
          hardestLine: compVm.hardestLine || null,
        };
      }
    }
  }

  const status = record.status;
  const certificate = {
    certificateId: safeText(record.certificateId, 96),
    recipientName: safeText(record.recipientName, 160),
    type: safeText(record.type, 48),
    title: safeText(record.title, 240),
    description: safeText(record.description, 700),
    domain: safeText(record.domain, 120) || null,
    tier: safeText(record.tier, 32) || null,
    milestoneCount: Number.isFinite(record.milestoneCount) ? record.milestoneCount : null,
    duration: safeText(record.duration, 80) || null,
    startDate: safeDate(record.startDate),
    endDate: safeDate(record.endDate),
    issueDate: safeDate(record.issueDate),
    status,
    revokedReason: status === 'REVOKED' && record.metadata?.publicRevocationReason === true
      ? safeText(record.revokedReason, 300)
      : null,
    revokedAt: status === 'REVOKED' ? safeDate(record.revokedAt) : null,
    founderName: safeText(record.founderName || 'Lakhansing Patil', 120),
    founderTitle: safeText(record.founderTitle || 'Founder & CEO', 120),
    projectDetails,
    competitionDetails,
  };

  return { status, certificate };
}
