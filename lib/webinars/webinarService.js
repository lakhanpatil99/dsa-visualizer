import crypto from 'crypto';
import QRCode from 'qrcode';
import dbConnect from '../dbConnect.js';
import Webinar from '../../models/Webinar.js';
import WebinarPurchase from '../../models/WebinarPurchase.js';
import WebhookEvent from '../../models/WebhookEvent.js';
import User from '../../models/User.js';
import Certificate from '../../models/Certificate.js';
import { paymentProvider } from '../payments/PaymentProvider.js';
import { getRazorpayConfig } from '../payments/razorpayConfig.js';
import { recordAdminAuditLog } from '../admin/adminAuth.js';
import {
  AUTOMATION_CATEGORY_CATALOG,
  CATEGORY_LABELS,
  DEFAULT_WEBINAR_PRICE_INR,
  PLATFORM_LABELS,
  STARTER_N8N_WEBINAR_TEMPLATE,
  WEBINAR_ORDER_REUSE_WINDOW_MS,
  evaluateMeetingLinkEligibility,
  isAttendanceEligibleForCertificate,
  normalizeSlug,
  sanitizePublicWebinar,
} from './webinarConfig.js';

const inFlightWebinarOrders = new Map();

export async function ensureWebinarDb(logPrefix = '[webinars]') {
  let isConnected = false;
  try {
    const conn = await dbConnect();
    if (conn && conn.connection && conn.connection.readyState === 1) {
      isConnected = true;
    }
  } catch (err) {
    console.warn(`${logPrefix} MongoDB connection warning:`, err?.message || 'Unknown');
  }
  return {
    isConnected,
    unavailableInProd: process.env.NODE_ENV === 'production' && !isConnected,
  };
}

export async function ensureWebinarPurchaseIndexes() {
  try {
    await WebinarPurchase.collection.createIndex(
      { firebaseUid: 1, webinarId: 1 },
      {
        unique: true,
        partialFilterExpression: { paymentStatus: 'paid' },
        name: 'uniq_paid_webinar_purchase_per_user',
      }
    );
  } catch (err) {
    console.warn('[webinars] Index check note:', err?.message || 'Unknown');
  }
}

export function verifyWebinarWebhookSignature(rawBody, signature, env = process.env) {
  if (!rawBody || !signature) return false;
  const dedicatedSecret = (env.RAZORPAY_WEBINAR_WEBHOOK_SECRET || '').trim();
  const secret = dedicatedSecret || getRazorpayConfig().webhookSecret;
  if (!secret) return false;

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');

  try {
    const expected = Buffer.from(expectedSignature, 'hex');
    const actual = Buffer.from(String(signature).trim(), 'hex');
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function sanitizePurchaseForStudent(purchase, webinar) {
  if (!purchase) return null;
  const obj = typeof purchase.toObject === 'function' ? purchase.toObject() : { ...purchase };
  const publicWebinar = webinar ? sanitizePublicWebinar(webinar) : null;
  return {
    purchaseId: obj.purchaseId,
    orderId: obj.orderId,
    webinarId: String(obj.webinarId),
    webinarSlug: obj.webinarSlug,
    webinarTitle: publicWebinar?.title || obj.webinarTitleSnapshot || '',
    amountPaise: obj.amount,
    amountInr: typeof obj.amount === 'number' ? obj.amount / 100 : publicWebinar?.price || DEFAULT_WEBINAR_PRICE_INR,
    currency: obj.currency || 'INR',
    razorpayOrderId: obj.razorpayOrderId || null,
    razorpayPaymentId: obj.razorpayPaymentId || null,
    paymentStatus: obj.paymentStatus,
    accessStatus: obj.accessStatus,
    accessGrantedAt: obj.accessGrantedAt ? new Date(obj.accessGrantedAt).toISOString() : null,
    attendanceStatus: obj.attendanceStatus || 'pending',
    attendanceUpdatedAt: obj.attendanceUpdatedAt ? new Date(obj.attendanceUpdatedAt).toISOString() : null,
    certificateEligible: Boolean(obj.certificateEligible),
    certificateId: obj.certificateId || null,
    certificateStatus: obj.certificateStatus || 'not_eligible',
    certificateIssuedAt: obj.certificateIssuedAt ? new Date(obj.certificateIssuedAt).toISOString() : null,
    createdAt: obj.createdAt ? new Date(obj.createdAt).toISOString() : null,
    webinar: publicWebinar,
  };
}

export async function listPublishedWebinars({ category } = {}) {
  const query = { status: 'published' };
  if (category && category !== 'all') {
    query.category = String(category).trim();
  }
  const docs = await Webinar.find(query)
    .sort({ isFeatured: -1, scheduledAt: 1, createdAt: -1 })
    .lean();
  return docs.map(sanitizePublicWebinar);
}

export async function getPublishedWebinarBySlug(slug) {
  const normalized = normalizeSlug(slug);
  if (!normalized) return null;
  const doc = await Webinar.findOne({ slug: normalized, status: 'published' }).lean();
  return sanitizePublicWebinar(doc);
}

export async function listAllWebinarsAdmin() {
  const docs = await Webinar.find({})
    .select('+meetingUrl')
    .sort({ createdAt: -1 })
    .lean();

  const webinarIds = docs.map((d) => d._id);
  const stats = webinarIds.length
    ? await WebinarPurchase.aggregate([
        { $match: { webinarId: { $in: webinarIds } } },
        {
          $group: {
            _id: '$webinarId',
            paidCount: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, 1, 0] } },
            attendedCount: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$paymentStatus', 'paid'] },
                      { $in: ['$attendanceStatus', ['attended', 'completed']] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            issuedCertCount: {
              $sum: { $cond: [{ $eq: ['$certificateStatus', 'issued'] }, 1, 0] },
            },
            revenuePaise: {
              $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0] },
            },
          },
        },
      ])
    : [];

  const statsMap = new Map(stats.map((s) => [String(s._id), s]));

  return docs.map((doc) => {
    const pub = sanitizePublicWebinar(doc);
    const s = statsMap.get(String(doc._id)) || {};
    return {
      ...pub,
      meetingUrl: doc.meetingUrl || '',
      hasMeetingUrl: Boolean(doc.meetingUrl && doc.meetingUrl.trim()),
      stats: {
        paidCount: s.paidCount || 0,
        attendedCount: s.attendedCount || 0,
        issuedCertCount: s.issuedCertCount || 0,
        revenueInr: Math.round((s.revenuePaise || 0) / 100),
      },
    };
  });
}

function validateMeetingUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (!trimmed) return '';
  if (!/^https:\/\/[a-zA-Z0-9.-]+/.test(trimmed)) {
    throw Object.assign(
      new Error('Meeting URL must be a valid https:// Google Meet or Zoom link.'),
      { statusCode: 400, code: 'INVALID_MEETING_URL' }
    );
  }
  return trimmed;
}

export function validateThumbnailPath(thumbnail) {
  if (!thumbnail) return '/images/automation-academy-banner.png';
  const trimmed = String(thumbnail).trim();
  if (trimmed.startsWith('/images/') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) && trimmed.length <= 350000) {
    return trimmed;
  }
  throw Object.assign(
    new Error('Thumbnail must be an /images/ asset path, https:// URL, or uploaded PNG/JPG/WebP image under 250KB.'),
    { statusCode: 400, code: 'INVALID_THUMBNAIL' }
  );
}

export async function createAdminWebinar({ payload, adminUser, ipAddress = '' }) {
  const title = typeof payload?.title === 'string' ? payload.title.trim() : '';
  const description = typeof payload?.description === 'string' ? payload.description.trim() : '';
  if (!title || !description) {
    return {
      statusCode: 400,
      body: { success: false, code: 'VALIDATION_ERROR', message: 'Title and description are required.' },
    };
  }

  const slug = normalizeSlug(payload?.slug || title);
  if (!slug) {
    return {
      statusCode: 400,
      body: { success: false, code: 'INVALID_SLUG', message: 'A valid URL slug is required.' },
    };
  }

  const existingSlug = await Webinar.findOne({ slug }).lean();
  if (existingSlug) {
    return {
      statusCode: 409,
      body: { success: false, code: 'SLUG_CONFLICT', message: `A webinar with slug "${slug}" already exists.` },
    };
  }

  const rawPrice = Number(payload?.price ?? DEFAULT_WEBINAR_PRICE_INR);
  if (!Number.isFinite(rawPrice) || rawPrice < 1 || rawPrice > 100000) {
    return {
      statusCode: 400,
      body: { success: false, code: 'INVALID_PRICE', message: 'Price must be between ₹1 and ₹100,000.' },
    };
  }

  let meetingUrl = '';
  let thumbnail = '/images/automation-academy-banner.png';
  try {
    meetingUrl = validateMeetingUrl(payload?.meetingUrl);
    thumbnail = validateThumbnailPath(payload?.thumbnail);
  } catch (err) {
    return {
      statusCode: err.statusCode || 400,
      body: { success: false, code: err.code || 'VALIDATION_ERROR', message: err.message },
    };
  }

  const learningOutcomes = Array.isArray(payload?.learningOutcomes)
    ? payload.learningOutcomes.map((s) => String(s).trim()).filter(Boolean).slice(0, 30)
    : [];

  const status = ['draft', 'published'].includes(payload?.status) ? payload.status : 'draft';
  if (status === 'published' && (!payload?.scheduledAt || !meetingUrl)) {
    return {
      statusCode: 400,
      body: {
        success: false,
        code: 'PUBLISH_REQUIRES_SCHEDULE_AND_LINK',
        message: 'Set scheduled date/time and a private meeting URL before publishing.',
      },
    };
  }

  const durationMinutes = payload?.durationMinutes ? Number(payload.durationMinutes) : null;
  const doc = await Webinar.create({
    title,
    slug,
    description,
    category: CATEGORY_LABELS[payload?.category] ? payload.category : 'n8n_automation',
    thumbnail,
    learningOutcomes,
    instructor: typeof payload?.instructor === 'string' ? payload.instructor.trim() : '',
    price: Math.round(rawPrice),
    currency: 'INR',
    platform: ['google_meet', 'zoom'].includes(payload?.platform) ? payload.platform : 'google_meet',
    scheduledAt: payload?.scheduledAt ? new Date(payload.scheduledAt) : null,
    duration: typeof payload?.duration === 'string' ? payload.duration.trim() : '',
    durationMinutes: Number.isFinite(durationMinutes) ? durationMinutes : null,
    meetingUrl,
    meetingLinkReleaseAt: payload?.meetingLinkReleaseAt ? new Date(payload.meetingLinkReleaseAt) : null,
    status,
    isFeatured: Boolean(payload?.isFeatured),
    scheduleNote: typeof payload?.scheduleNote === 'string' ? payload.scheduleNote.trim() : '',
    createdBy: adminUser.email || adminUser.uid,
    updatedBy: adminUser.email || adminUser.uid,
  });

  await recordAdminAuditLog({
    action: 'WEBINAR_CREATED',
    performedBy: adminUser.email || adminUser.uid,
    targetType: 'Webinar',
    targetId: String(doc._id),
    details: { slug: doc.slug, status: doc.status, price: doc.price, hasMeetingUrl: Boolean(meetingUrl) },
    ipAddress,
  });

  return {
    statusCode: 201,
    body: {
      success: true,
      webinar: {
        ...sanitizePublicWebinar(doc),
        meetingUrl,
        hasMeetingUrl: Boolean(meetingUrl),
      },
    },
  };
}

export async function initializeStarterWebinarAdmin({ adminUser, ipAddress = '' }) {
  const existing = await Webinar.findOne({ slug: STARTER_N8N_WEBINAR_TEMPLATE.slug })
    .select('+meetingUrl')
    .lean();
  if (existing) {
    return {
      statusCode: 200,
      body: {
        success: true,
        alreadyExists: true,
        webinar: {
          ...sanitizePublicWebinar(existing),
          meetingUrl: existing.meetingUrl || '',
          hasMeetingUrl: Boolean(existing.meetingUrl),
        },
      },
    };
  }

  return createAdminWebinar({
    payload: STARTER_N8N_WEBINAR_TEMPLATE,
    adminUser,
    ipAddress,
  });
}

export async function updateAdminWebinar({ webinarId, payload, adminUser, ipAddress = '' }) {
  const doc = await Webinar.findById(webinarId).select('+meetingUrl');
  if (!doc) {
    return {
      statusCode: 404,
      body: { success: false, code: 'WEBINAR_NOT_FOUND', message: 'Webinar not found.' },
    };
  }

  if (typeof payload.title === 'string' && payload.title.trim()) {
    doc.title = payload.title.trim();
  }
  if (typeof payload.description === 'string' && payload.description.trim()) {
    doc.description = payload.description.trim();
  }
  if (typeof payload.slug === 'string' && payload.slug.trim()) {
    const nextSlug = normalizeSlug(payload.slug);
    if (!nextSlug) {
      return { statusCode: 400, body: { success: false, code: 'INVALID_SLUG', message: 'Invalid slug.' } };
    }
    if (nextSlug !== doc.slug) {
      const clash = await Webinar.findOne({ slug: nextSlug, _id: { $ne: doc._id } }).lean();
      if (clash) {
        return { statusCode: 409, body: { success: false, code: 'SLUG_CONFLICT', message: 'Slug already in use.' } };
      }
      doc.slug = nextSlug;
    }
  }
  if (payload.category && CATEGORY_LABELS[payload.category]) {
    doc.category = payload.category;
  }
  if (payload.thumbnail !== undefined) {
    try {
      doc.thumbnail = validateThumbnailPath(payload.thumbnail);
    } catch (err) {
      return { statusCode: 400, body: { success: false, code: err.code, message: err.message } };
    }
  }
  if (Array.isArray(payload.learningOutcomes)) {
    doc.learningOutcomes = payload.learningOutcomes.map((s) => String(s).trim()).filter(Boolean).slice(0, 30);
  }
  if (typeof payload.instructor === 'string') {
    doc.instructor = payload.instructor.trim();
  }
  if (payload.price !== undefined) {
    const p = Number(payload.price);
    if (!Number.isFinite(p) || p < 1 || p > 100000) {
      return { statusCode: 400, body: { success: false, code: 'INVALID_PRICE', message: 'Invalid webinar price.' } };
    }
    doc.price = Math.round(p);
  }
  if (payload.platform !== undefined && ['google_meet', 'zoom', ''].includes(payload.platform)) {
    doc.platform = payload.platform;
  }
  if (payload.scheduledAt !== undefined) {
    doc.scheduledAt = payload.scheduledAt ? new Date(payload.scheduledAt) : null;
  }
  if (payload.duration !== undefined) {
    doc.duration = typeof payload.duration === 'string' ? payload.duration.trim() : '';
  }
  if (payload.durationMinutes !== undefined) {
    const dm = Number(payload.durationMinutes);
    doc.durationMinutes = Number.isFinite(dm) && dm > 0 ? dm : null;
  }
  if (payload.meetingUrl !== undefined) {
    try {
      doc.meetingUrl = validateMeetingUrl(payload.meetingUrl);
    } catch (err) {
      return { statusCode: 400, body: { success: false, code: err.code, message: err.message } };
    }
  }
  if (payload.meetingLinkReleaseAt !== undefined) {
    doc.meetingLinkReleaseAt = payload.meetingLinkReleaseAt ? new Date(payload.meetingLinkReleaseAt) : null;
  }
  if (typeof payload.isFeatured === 'boolean') {
    doc.isFeatured = payload.isFeatured;
  }
  if (typeof payload.scheduleNote === 'string') {
    doc.scheduleNote = payload.scheduleNote.trim();
  }
  if (typeof payload.cancellationReason === 'string') {
    doc.cancellationReason = payload.cancellationReason.trim();
  }
  if (payload.status && ['draft', 'published', 'completed', 'cancelled', 'archived'].includes(payload.status)) {
    if (payload.status === 'published' && (!doc.scheduledAt || !doc.meetingUrl)) {
      return {
        statusCode: 400,
        body: {
          success: false,
          code: 'PUBLISH_REQUIRES_SCHEDULE_AND_LINK',
          message: 'Please set session date/time and private meeting URL before publishing.',
        },
      };
    }
    doc.status = payload.status;
  }

  doc.updatedBy = adminUser.email || adminUser.uid;
  await doc.save();

  await recordAdminAuditLog({
    action: 'WEBINAR_UPDATED',
    performedBy: adminUser.email || adminUser.uid,
    targetType: 'Webinar',
    targetId: String(doc._id),
    details: {
      slug: doc.slug,
      status: doc.status,
      price: doc.price,
      scheduledAt: doc.scheduledAt,
      meetingLinkReleaseAt: doc.meetingLinkReleaseAt,
      hasMeetingUrl: Boolean(doc.meetingUrl),
    },
    ipAddress,
  });

  return {
    statusCode: 200,
    body: {
      success: true,
      webinar: {
        ...sanitizePublicWebinar(doc),
        meetingUrl: doc.meetingUrl || '',
        hasMeetingUrl: Boolean(doc.meetingUrl),
      },
    },
  };
}

export async function createWebinarOrder({ user, webinarSlug, webinarId, correlationId, provider = paymentProvider }) {
  await ensureWebinarPurchaseIndexes();

  const query = webinarId
    ? { _id: webinarId }
    : { slug: normalizeSlug(webinarSlug) };

  if ((!webinarId && !query.slug) || !user?.uid || !user?.email) {
    return {
      statusCode: 400,
      body: { success: false, code: 'INVALID_REQUEST', message: 'Valid webinar identifier and user are required.' },
    };
  }

  const webinar = await Webinar.findOne(query).lean();
  if (!webinar) {
    return {
      statusCode: 404,
      body: { success: false, code: 'WEBINAR_NOT_FOUND', message: 'Webinar not found.' },
    };
  }

  if (webinar.status !== 'published') {
    return {
      statusCode: 400,
      body: {
        success: false,
        code: 'WEBINAR_NOT_AVAILABLE',
        message: 'This webinar is not currently open for enrollment.',
      },
    };
  }

  const lockKey = `${user.uid}:${String(webinar._id)}`;
  if (inFlightWebinarOrders.has(lockKey)) {
    return inFlightWebinarOrders.get(lockKey);
  }

  const execution = (async () => {
    const existingPaid = await WebinarPurchase.findOne({
      firebaseUid: user.uid,
      webinarId: webinar._id,
      paymentStatus: 'paid',
      accessStatus: 'active',
    }).lean();

    if (existingPaid) {
      return {
        statusCode: 409,
        body: {
          success: false,
          code: 'ALREADY_UNLOCKED',
          message: 'You have already unlocked this live webinar.',
          purchase: sanitizePurchaseForStudent(existingPaid, webinar),
        },
      };
    }

    const authoritativeAmountPaise = Math.round(
      (Number(webinar.price) > 0 ? Number(webinar.price) : DEFAULT_WEBINAR_PRICE_INR) * 100
    );

    const cutoff = new Date(Date.now() - WEBINAR_ORDER_REUSE_WINDOW_MS);
    const openOrder = await WebinarPurchase.findOne({
      firebaseUid: user.uid,
      webinarId: webinar._id,
      paymentStatus: 'pending',
      amount: authoritativeAmountPaise,
      createdAt: { $gte: cutoff },
      razorpayOrderId: { $exists: true, $ne: null },
    })
      .sort({ createdAt: -1 })
      .lean();

    const cfg = getRazorpayConfig();

    if (openOrder) {
      return {
        statusCode: 200,
        body: {
          success: true,
          reused: true,
          orderId: openOrder.orderId,
          purchaseId: openOrder.purchaseId,
          razorpayOrderId: openOrder.razorpayOrderId,
          keyId: cfg.keyId,
          mode: cfg.mode,
          amountPaise: openOrder.amount,
          currency: openOrder.currency,
          webinar: sanitizePublicWebinar(webinar),
        },
      };
    }

    const dbUser = await User.findOne({ firebaseUid: user.uid }).select('_id displayName username').lean();
    const orderId = `wbn_ord_${crypto.randomBytes(8).toString('hex')}`;
    const purchaseId = `wbn_pur_${crypto.randomBytes(8).toString('hex')}`;

    const rzOrder = await provider._createRazorpayOrder({
      amount: authoritativeAmountPaise,
      currency: 'INR',
      receipt: orderId,
      notes: {
        orderType: 'webinar',
        webinarId: String(webinar._id),
        webinarSlug: webinar.slug,
        purchaseId,
        userId: user.uid,
        userEmail: user.email,
        mode: cfg.mode,
        correlationId: correlationId || '',
      },
    });

    await WebinarPurchase.create({
      purchaseId,
      orderId,
      userId: dbUser?._id || null,
      firebaseUid: user.uid,
      userEmail: user.email.toLowerCase().trim(),
      studentName: user.name || dbUser?.displayName || dbUser?.username || user.email.split('@')[0],
      webinarId: webinar._id,
      webinarSlug: webinar.slug,
      webinarTitleSnapshot: webinar.title,
      amount: authoritativeAmountPaise,
      currency: 'INR',
      razorpayOrderId: rzOrder.id,
      paymentMode: cfg.mode,
      paymentStatus: 'pending',
      accessStatus: 'locked',
    });

    return {
      statusCode: 200,
      body: {
        success: true,
        reused: false,
        orderId,
        purchaseId,
        razorpayOrderId: rzOrder.id,
        keyId: cfg.keyId,
        mode: cfg.mode,
        amountPaise: authoritativeAmountPaise,
        currency: 'INR',
        webinar: sanitizePublicWebinar(webinar),
      },
    };
  })();

  inFlightWebinarOrders.set(lockKey, execution);
  try {
    return await execution;
  } finally {
    inFlightWebinarOrders.delete(lockKey);
  }
}

async function grantWebinarPurchaseIdempotent({ purchase, razorpayPaymentId, razorpaySignature = null, eventId = null, provider = paymentProvider }) {
  const now = new Date();
  const update = {
    $set: {
      paymentStatus: 'paid',
      accessStatus: 'active',
      accessGrantedAt: purchase.accessGrantedAt || now,
      razorpayPaymentId: razorpayPaymentId || purchase.razorpayPaymentId,
      ...(razorpaySignature ? { razorpaySignature } : {}),
    },
    ...(eventId ? { $addToSet: { webhookEventIds: eventId } } : {}),
  };

  try {
    const updated = await WebinarPurchase.findOneAndUpdate(
      {
        _id: purchase._id,
        paymentStatus: { $ne: 'refunded' },
      },
      update,
      { new: true }
    );
    return { purchase: updated || purchase, duplicateAutoRefunded: false };
  } catch (err) {
    if (err.code === 11000) {
      // Another concurrent payment already unlocked this (firebaseUid, webinarId).
      const canonical = await WebinarPurchase.findOne({
        firebaseUid: purchase.firebaseUid,
        webinarId: purchase.webinarId,
        paymentStatus: 'paid',
        accessStatus: 'active',
      });

      if (canonical && String(canonical._id) === String(purchase._id)) {
        return { purchase: canonical, duplicateAutoRefunded: false };
      }

      if (canonical && razorpayPaymentId && razorpayPaymentId !== canonical.razorpayPaymentId) {
        let refundId = null;
        try {
          const refund = await provider.createRefund(razorpayPaymentId, {
            amount: purchase.amount,
            notes: {
              reason: 'duplicate_webinar_purchase',
              webinarId: String(purchase.webinarId),
              firebaseUid: purchase.firebaseUid,
            },
          });
          refundId = refund?.id || null;
        } catch (refundErr) {
          console.error('[webinars] Duplicate auto-refund failed:', refundErr?.message || 'Unknown');
        }

        await WebinarPurchase.findByIdAndUpdate(purchase._id, {
          $set: {
            paymentStatus: 'refunded',
            accessStatus: 'revoked',
            razorpayPaymentId,
            refundId,
            refundedAt: new Date(),
            failureReason: 'Duplicate captured payment automatically refunded.',
          },
        });

        return { purchase: canonical, duplicateAutoRefunded: Boolean(refundId) };
      }
      if (canonical) return { purchase: canonical, duplicateAutoRefunded: false };
    }
    throw err;
  }
}

export async function verifyWebinarPayment({
  user,
  orderId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  provider = paymentProvider,
}) {
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return {
      statusCode: 400,
      body: { success: false, code: 'MISSING_FIELDS', message: 'Missing payment verification details.' },
    };
  }

  const purchase = await WebinarPurchase.findOne(
    orderId ? { orderId } : { razorpayOrderId }
  );

  if (!purchase) {
    return {
      statusCode: 404,
      body: { success: false, code: 'ORDER_NOT_FOUND', message: 'Webinar payment order not found.' },
    };
  }

  if (purchase.firebaseUid !== user.uid) {
    return {
      statusCode: 403,
      body: { success: false, code: 'FORBIDDEN', message: 'You are not authorized to verify this payment.' },
    };
  }

  if (purchase.razorpayOrderId !== razorpayOrderId) {
    return {
      statusCode: 400,
      body: { success: false, code: 'ORDER_MISMATCH', message: 'Order ID does not match stored checkout order.' },
    };
  }

  const webinar = await Webinar.findById(purchase.webinarId).lean();

  if (purchase.paymentStatus === 'paid' && purchase.accessStatus === 'active') {
    return {
      statusCode: 200,
      body: {
        success: true,
        alreadyVerified: true,
        message: 'Congratulations! Your webinar access is unlocked.',
        purchase: sanitizePurchaseForStudent(purchase, webinar),
      },
    };
  }

  const validSig = provider.verifyPaymentSignature({
    orderId: razorpayOrderId,
    paymentId: razorpayPaymentId,
    signature: razorpaySignature,
  });

  if (!validSig) {
    return {
      statusCode: 400,
      body: { success: false, code: 'INVALID_SIGNATURE', message: 'Payment signature verification failed.' },
    };
  }

  const payment = await provider.fetchPayment(razorpayPaymentId);
  if (!payment || payment.order_id !== razorpayOrderId) {
    return {
      statusCode: 400,
      body: { success: false, code: 'PAYMENT_ORDER_MISMATCH', message: 'Payment does not belong to this order.' },
    };
  }

  if (payment.amount !== purchase.amount || (payment.currency && payment.currency !== purchase.currency)) {
    return {
      statusCode: 400,
      body: { success: false, code: 'AMOUNT_MISMATCH', message: 'Payment amount mismatch detected.' },
    };
  }

  if (payment.status !== 'captured') {
    if (payment.status === 'failed') {
      await WebinarPurchase.findByIdAndUpdate(purchase._id, {
        $set: {
          paymentStatus: 'failed',
          failedAt: new Date(),
          failureReason: payment.error_description || 'Payment failed.',
        },
      });
      return {
        statusCode: 402,
        body: { success: false, code: 'PAYMENT_FAILED', message: 'Payment failed. Please try again.' },
      };
    }

    return {
      statusCode: 202,
      body: {
        success: false,
        pending: true,
        code: 'PAYMENT_PENDING',
        message: 'Payment is awaiting final capture confirmation from Razorpay.',
      },
    };
  }

  const { purchase: finalPurchase, duplicateAutoRefunded } = await grantWebinarPurchaseIdempotent({
    purchase,
    razorpayPaymentId,
    razorpaySignature,
    provider,
  });

  return {
    statusCode: 200,
    body: {
      success: true,
      duplicateAutoRefunded,
      message: 'Congratulations! Your webinar access is unlocked.',
      purchase: sanitizePurchaseForStudent(finalPurchase, webinar),
    },
  };
}

export async function processWebinarWebhook({
  rawBody,
  signature,
  eventIdHeader,
  provider = paymentProvider,
  env = process.env,
}) {
  if (!signature) {
    return { statusCode: 401, body: { success: false, message: 'Missing X-Razorpay-Signature header.' } };
  }

  const sigValid = verifyWebinarWebhookSignature(rawBody, signature, env);
  if (!sigValid) {
    return { statusCode: 401, body: { success: false, message: 'Invalid webhook signature.' } };
  }

  let body;
  try {
    body = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf-8') : String(rawBody));
  } catch {
    return { statusCode: 400, body: { success: false, message: 'Malformed JSON body.' } };
  }

  const eventId = eventIdHeader || body.event_id || `wbn_evt_${crypto.randomBytes(8).toString('hex')}`;
  const eventType = body.event;
  if (!eventType) {
    return { statusCode: 400, body: { success: false, message: 'Missing event type.' } };
  }

  const existingEvent = await WebhookEvent.findOne({ eventId }).lean();
  if (existingEvent && existingEvent.status === 'PROCESSED') {
    return { statusCode: 200, body: { success: true, duplicate: true, message: 'Duplicate event — already processed.' } };
  }

  const paymentEntity = body.payload?.payment?.entity || {};
  const orderEntity = body.payload?.order?.entity || {};
  const refundEntity = body.payload?.refund?.entity || {};
  const razorpayOrderId = paymentEntity.order_id || orderEntity.id || null;
  const razorpayPaymentId = paymentEntity.id || refundEntity.payment_id || null;

  await WebhookEvent.findOneAndUpdate(
    { eventId },
    {
      $setOnInsert: {
        eventId,
        eventType,
        status: 'PROCESSING',
        razorpayOrderId,
        razorpayPaymentId,
        payload: body,
        processingResult: 'in_progress',
      },
    },
    { upsert: true, new: true }
  );

  let processingResult = 'ignored';
  let retryable = false;

  try {
    const query = razorpayOrderId
      ? { razorpayOrderId }
      : razorpayPaymentId
        ? { razorpayPaymentId }
        : null;
    const purchase = query ? await WebinarPurchase.findOne(query) : null;

    if (!purchase) {
      processingResult = 'ignored_non_webinar_or_unknown_order';
    } else if (eventType === 'payment.captured' || eventType === 'order.paid') {
      if (purchase.paymentStatus === 'refunded') {
        processingResult = 'ignored_already_refunded';
      } else {
        const entityAmount = paymentEntity.amount ?? orderEntity.amount;
        const entityCurrency = paymentEntity.currency ?? orderEntity.currency;
        if (typeof entityAmount === 'number' && entityAmount !== purchase.amount) {
          processingResult = 'amount_mismatch';
        } else if (entityCurrency && entityCurrency !== purchase.currency) {
          processingResult = 'currency_mismatch';
        } else {
          const { duplicateAutoRefunded } = await grantWebinarPurchaseIdempotent({
            purchase,
            razorpayPaymentId,
            eventId,
            provider,
          });
          processingResult = duplicateAutoRefunded
            ? 'webinar_duplicate_auto_refunded'
            : 'webinar_access_granted';
        }
      }
    } else if (eventType === 'payment.failed') {
      if (purchase.paymentStatus !== 'paid' && purchase.paymentStatus !== 'refunded') {
        await WebinarPurchase.findByIdAndUpdate(purchase._id, {
          $set: {
            paymentStatus: 'failed',
            accessStatus: 'locked',
            failedAt: new Date(),
            failureReason: paymentEntity.error_description || 'Payment failed.',
            razorpayPaymentId: razorpayPaymentId || purchase.razorpayPaymentId,
          },
          $addToSet: { webhookEventIds: eventId },
        });
        processingResult = 'webinar_payment_marked_failed';
      } else {
        processingResult = 'ignored_already_settled';
      }
    } else if (
      eventType === 'refund.created' ||
      eventType === 'refund.processed' ||
      eventType === 'payment.refunded'
    ) {
      await WebinarPurchase.findByIdAndUpdate(purchase._id, {
        $set: {
          paymentStatus: 'refunded',
          accessStatus: 'revoked',
          certificateEligible: false,
          certificateStatus: purchase.certificateId ? 'revoked' : 'not_eligible',
          refundId: refundEntity.id || purchase.refundId,
          refundedAt: new Date(),
        },
        $addToSet: { webhookEventIds: eventId },
      });

      if (purchase.certificateId) {
        await Certificate.findOneAndUpdate(
          { certificateId: purchase.certificateId },
          {
            $set: {
              status: 'REVOKED',
              revokedReason: 'Webinar purchase refunded',
              revokedAt: new Date(),
            },
          }
        );
      }
      processingResult = 'webinar_access_revoked_on_refund';
    } else {
      processingResult = `ignored_event_type:${eventType}`;
    }
  } catch (err) {
    console.error('[webinars/webhook] Processing error:', err?.message || 'Unknown');
    processingResult = `error:${err?.message || 'unknown'}`;
    retryable = true;
  }

  const finalStatus = retryable
    ? 'FAILED_RETRYABLE'
    : processingResult.startsWith('ignored')
      ? 'IGNORED'
      : 'PROCESSED';

  await WebhookEvent.findOneAndUpdate(
    { eventId },
    { $set: { status: finalStatus, processedAt: new Date(), processingResult } }
  );

  if (retryable) {
    return { statusCode: 500, body: { success: false, message: 'Retryable failure.', result: processingResult } };
  }

  return { statusCode: 200, body: { success: true, message: 'Webhook processed.', result: processingResult } };
}

export async function getWebinarOrderStatus({ user, orderId, webinarSlug }) {
  const query = orderId
    ? { orderId, firebaseUid: user.uid }
    : { webinarSlug: normalizeSlug(webinarSlug), firebaseUid: user.uid };

  const purchase = await WebinarPurchase.findOne(query).sort({ createdAt: -1 }).lean();
  if (!purchase) {
    return { statusCode: 404, body: { success: false, message: 'No checkout order found.' } };
  }
  const webinar = await Webinar.findById(purchase.webinarId).lean();
  return {
    statusCode: 200,
    body: {
      success: true,
      purchase: sanitizePurchaseForStudent(purchase, webinar),
    },
  };
}

export async function listStudentWebinars(user) {
  const purchases = await WebinarPurchase.find({
    firebaseUid: user.uid,
    paymentStatus: { $in: ['paid', 'refunded'] },
  })
    .sort({ createdAt: -1 })
    .lean();

  const webinarIds = purchases.map((p) => p.webinarId);
  const webinars = webinarIds.length
    ? await Webinar.find({ _id: { $in: webinarIds } }).select('+meetingUrl').lean()
    : [];
  const webinarMap = new Map(webinars.map((w) => [String(w._id), w]));

  const now = new Date();
  return purchases.map((p) => {
    const webinar = webinarMap.get(String(p.webinarId)) || null;
    const meetingState = evaluateMeetingLinkEligibility({ webinar, purchase: p, now });
    return {
      ...sanitizePurchaseForStudent(p, webinar),
      meetingAvailability: {
        eligible: meetingState.eligible,
        code: meetingState.code,
        message: meetingState.message,
        releaseAt: meetingState.releaseAt || null,
        platformLabel: webinar ? PLATFORM_LABELS[webinar.platform || 'google_meet'] : null,
      },
    };
  });
}

export async function getStudentWebinarDetails({ user, slug }) {
  const normalized = normalizeSlug(slug);
  const webinar = await Webinar.findOne({ slug: normalized }).select('+meetingUrl').lean();
  if (!webinar) return null;

  // Draft/archived webinars stay strictly hidden on student detail endpoints unless the user actually bought it earlier
  const purchase = user?.uid
    ? await WebinarPurchase.findOne({
        firebaseUid: user.uid,
        webinarId: webinar._id,
        paymentStatus: { $in: ['paid', 'refunded'] },
      })
        .sort({ createdAt: -1 })
        .lean()
    : null;

  if (webinar.status !== 'published' && !purchase) {
    return null;
  }

  const publicWebinar = sanitizePublicWebinar(webinar);
  const meetingState = purchase
    ? evaluateMeetingLinkEligibility({ webinar, purchase })
    : null;

  return {
    webinar: publicWebinar,
    purchase: purchase
      ? {
          ...sanitizePurchaseForStudent(purchase, webinar),
          meetingAvailability: {
            eligible: meetingState.eligible,
            code: meetingState.code,
            message: meetingState.message,
            releaseAt: meetingState.releaseAt || null,
          },
        }
      : null,
  };
}

export async function getAuthorizedMeetingLink({ user, slug }) {
  const normalized = normalizeSlug(slug);
  const webinar = await Webinar.findOne({ slug: normalized }).select('+meetingUrl').lean();
  if (!webinar) {
    return { statusCode: 404, body: { success: false, code: 'WEBINAR_NOT_FOUND', message: 'Webinar not found.' } };
  }

  const purchase = await WebinarPurchase.findOne({
    firebaseUid: user.uid,
    webinarId: webinar._id,
    paymentStatus: { $in: ['paid', 'refunded'] },
  })
    .sort({ createdAt: -1 })
    .lean();

  const eligibility = evaluateMeetingLinkEligibility({ webinar, purchase });
  if (!eligibility.eligible) {
    const statusCode =
      eligibility.code === 'PAYMENT_REQUIRED' || eligibility.code === 'ACCESS_REVOKED' ? 403 : 200;
    return {
      statusCode,
      body: {
        success: statusCode === 200,
        eligible: false,
        code: eligibility.code,
        message: eligibility.message,
        releaseAt: eligibility.releaseAt || null,
      },
    };
  }

  return {
    statusCode: 200,
    body: {
      success: true,
      eligible: true,
      code: eligibility.code,
      platform: eligibility.platform,
      platformLabel: eligibility.platformLabel,
      meetingUrl: eligibility.meetingUrl,
    },
  };
}

export async function listWebinarPurchasesAdmin(webinarId) {
  const webinar = await Webinar.findById(webinarId).lean();
  if (!webinar) {
    return { statusCode: 404, body: { success: false, message: 'Webinar not found.' } };
  }
  const purchases = await WebinarPurchase.find({ webinarId: webinar._id })
    .sort({ createdAt: -1 })
    .lean();

  return {
    statusCode: 200,
    body: {
      success: true,
      webinar: sanitizePublicWebinar(webinar),
      purchases: purchases.map((p) => ({
        ...sanitizePurchaseForStudent(p, webinar),
        studentName: p.studentName || '',
        userEmail: p.userEmail || '',
      })),
    },
  };
}

export async function issueWebinarCertificateForPurchase({
  purchase,
  webinar,
  adminUser = null,
  forceReissue = false,
  ipAddress = '',
}) {
  if (!purchase || !webinar) {
    return {
      statusCode: 404,
      body: { success: false, code: 'NOT_FOUND', message: 'Purchase or webinar record not found.' },
    };
  }

  if (!isAttendanceEligibleForCertificate(purchase)) {
    return {
      statusCode: 400,
      body: {
        success: false,
        code: 'ATTENDANCE_REQUIRED',
        message: 'Verified payment and confirmed live webinar attendance are required before issuing a certificate.',
      },
    };
  }

  await Certificate.collection.createIndex(
    { sourceKey: 1 },
    { unique: true, sparse: true, name: 'certificate_sourceKey_unique' }
  );

  const sourceKey = `webinar:${String(webinar._id)}:${purchase.firebaseUid}`;
  const existingCert = await Certificate.findOne({ sourceKey });

  if (existingCert && existingCert.status === 'VALID' && !forceReissue) {
    if (purchase.certificateId !== existingCert.certificateId || purchase.certificateStatus !== 'issued') {
      await WebinarPurchase.findByIdAndUpdate(purchase._id, {
        $set: {
          certificateEligible: true,
          certificateId: existingCert.certificateId,
          certificateStatus: 'issued',
          certificateIssuedAt: existingCert.issueDate || new Date(),
        },
      });
    }
    return {
      statusCode: 200,
      body: {
        success: true,
        alreadyIssued: true,
        certificate: existingCert.toObject(),
      },
    };
  }

  if (existingCert && forceReissue) {
    existingCert.status = 'REVOKED';
    existingCert.revokedReason = 'Superseded by authorized reissue';
    existingCert.revokedAt = new Date();
    existingCert.sourceKey = `${sourceKey}:superseded:${Date.now()}`;
    await existingCert.save();
  }

  const dbUser = await User.findOne({ firebaseUid: purchase.firebaseUid })
    .select('displayName username email')
    .lean();

  const recipientName = (
    purchase.studentName ||
    dbUser?.displayName ||
    dbUser?.username ||
    purchase.userEmail.split('@')[0]
  ).trim();

  const year = new Date().getFullYear();
  const certificateId = `ALG-WBN-${year}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const verificationUrl = `https://www.algomania.in/certificates/verify/${certificateId}`;
  let qrCodeDataUrl = '';
  try {
    qrCodeDataUrl = await QRCode.toDataURL(verificationUrl);
  } catch {}

  const webinarDate = webinar.scheduledAt ? new Date(webinar.scheduledAt) : new Date();
  const certDoc = await Certificate.create({
    certificateId,
    sourceKey,
    firebaseUid: purchase.firebaseUid,
    userEmail: purchase.userEmail,
    recipientName,
    type: 'webinar',
    title: webinar.title,
    description:
      'For successfully participating in the AlgoMania Live Automation Webinar and learning practical workflow automation concepts.',
    domain: CATEGORY_LABELS[webinar.category] || 'Automation Academy',
    duration: webinar.duration || (webinar.durationMinutes ? `${webinar.durationMinutes} Minutes` : 'Live Session'),
    startDate: webinarDate,
    endDate: webinarDate,
    issueDate: new Date(),
    status: 'VALID',
    verificationUrl,
    qrCodeDataUrl,
    metadata: {
      webinarId: String(webinar._id),
      webinarSlug: webinar.slug,
      webinarTitle: webinar.title,
      webinarDate: webinarDate.toISOString(),
      instructor: webinar.instructor || '',
      platform: webinar.platform || 'google_meet',
      purchaseId: purchase.purchaseId,
    },
  });

  await WebinarPurchase.findByIdAndUpdate(purchase._id, {
    $set: {
      certificateEligible: true,
      certificateId: certDoc.certificateId,
      certificateStatus: 'issued',
      certificateIssuedAt: certDoc.issueDate,
    },
  });

  if (adminUser) {
    await recordAdminAuditLog({
      action: forceReissue ? 'WEBINAR_CERTIFICATE_REISSUED' : 'WEBINAR_CERTIFICATE_ISSUED',
      performedBy: adminUser.email || adminUser.uid,
      targetType: 'Certificate',
      targetId: certDoc.certificateId,
      details: {
        webinarId: String(webinar._id),
        purchaseId: purchase.purchaseId,
        recipientName,
      },
      ipAddress,
    });
  }

  return {
    statusCode: 200,
    body: {
      success: true,
      alreadyIssued: false,
      certificate: certDoc.toObject(),
    },
  };
}

export async function updateAttendanceAdmin({
  webinarId,
  purchaseId,
  attendanceStatus,
  notes = '',
  issueCertificate = false,
  forceReissue = false,
  adminUser,
  ipAddress = '',
}) {
  if (!['pending', 'attended', 'not_attended', 'completed'].includes(attendanceStatus)) {
    return { statusCode: 400, body: { success: false, message: 'Invalid attendanceStatus.' } };
  }

  const [webinar, purchase] = await Promise.all([
    Webinar.findById(webinarId).lean(),
    WebinarPurchase.findOne({ purchaseId, webinarId }),
  ]);

  if (!webinar || !purchase) {
    return { statusCode: 404, body: { success: false, message: 'Webinar or purchase record not found.' } };
  }

  if (purchase.paymentStatus !== 'paid' || purchase.accessStatus !== 'active') {
    return {
      statusCode: 400,
      body: {
        success: false,
        code: 'PAYMENT_NOT_VERIFIED',
        message: 'Attendance and certificate eligibility require a verified paid purchase.',
      },
    };
  }

  const eligible = attendanceStatus === 'attended' || attendanceStatus === 'completed';
  purchase.attendanceStatus = attendanceStatus;
  purchase.attendanceUpdatedBy = adminUser.email || adminUser.uid;
  purchase.attendanceUpdatedAt = new Date();
  if (typeof notes === 'string') purchase.attendanceNotes = notes.trim();
  purchase.certificateEligible = eligible;
  if (!eligible && !purchase.certificateId) {
    purchase.certificateStatus = 'not_eligible';
  } else if (eligible && !purchase.certificateId) {
    purchase.certificateStatus = 'pending';
  }
  await purchase.save();

  await recordAdminAuditLog({
    action: 'WEBINAR_ATTENDANCE_UPDATED',
    performedBy: adminUser.email || adminUser.uid,
    targetType: 'WebinarPurchase',
    targetId: purchase.purchaseId,
    details: {
      webinarId: String(webinar._id),
      attendanceStatus,
      certificateEligible: eligible,
    },
    ipAddress,
  });

  let issuedCertificate = null;
  if (eligible && (issueCertificate || forceReissue)) {
    const res = await issueWebinarCertificateForPurchase({
      purchase,
      webinar,
      adminUser,
      forceReissue,
      ipAddress,
    });
    if (res.body?.success) {
      issuedCertificate = res.body.certificate;
    }
  }

  const refreshed = await WebinarPurchase.findById(purchase._id).lean();
  return {
    statusCode: 200,
    body: {
      success: true,
      purchase: sanitizePurchaseForStudent(refreshed, webinar),
      certificate: issuedCertificate,
    },
  };
}

export async function claimStudentWebinarCertificate({ user, webinarSlug }) {
  const webinar = await Webinar.findOne({ slug: normalizeSlug(webinarSlug) }).lean();
  if (!webinar) {
    return { statusCode: 404, body: { success: false, message: 'Webinar not found.' } };
  }

  const purchase = await WebinarPurchase.findOne({
    firebaseUid: user.uid,
    webinarId: webinar._id,
    paymentStatus: 'paid',
    accessStatus: 'active',
  });

  if (!purchase) {
    return {
      statusCode: 403,
      body: { success: false, code: 'PURCHASE_REQUIRED', message: 'Purchase this webinar to earn a certificate.' },
    };
  }

  if (!isAttendanceEligibleForCertificate(purchase)) {
    return {
      statusCode: 403,
      body: {
        success: false,
        code: 'ATTENDANCE_PENDING',
        message: 'Your certificate eligibility is pending. Attend the live webinar and wait for attendance confirmation.',
      },
    };
  }

  return issueWebinarCertificateForPurchase({ purchase, webinar });
}

export { AUTOMATION_CATEGORY_CATALOG };
