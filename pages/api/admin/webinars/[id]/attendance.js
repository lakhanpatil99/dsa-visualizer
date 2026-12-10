import mongoose from 'mongoose';
import withAuth from '../../../../../lib/auth.js';
import { isUserAdmin } from '../../../../../lib/admin/adminAuth.js';
import {
  ensureWebinarDb,
  updateAttendanceAdmin,
} from '../../../../../lib/webinars/webinarService.js';

function getClientIp(req) {
  return (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').toString().split(',')[0].trim();
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (!isUserAdmin(req.user)) {
    return res.status(403).json({
      success: false,
      code: 'ADMIN_ACCESS_REQUIRED',
      message: 'Administrative privileges required.',
    });
  }

  if (req.method !== 'PATCH' && req.method !== 'POST') {
    res.setHeader('Allow', 'PATCH, POST');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const webinarId = typeof req.query?.id === 'string' ? req.query.id.trim() : '';
  if (!mongoose.Types.ObjectId.isValid(webinarId)) {
    return res.status(400).json({ success: false, message: 'Invalid webinar ID.' });
  }

  const { isConnected, unavailableInProd } = await ensureWebinarDb('[api/admin/webinars/attendance]');
  if (unavailableInProd || !isConnected) {
    return res.status(503).json({ success: false, message: 'Database temporarily unavailable.' });
  }

  const ipAddress = getClientIp(req);
  const body = req.body || {};

  try {
    if (Array.isArray(body.updates)) {
      const results = [];
      for (const item of body.updates.slice(0, 200)) {
        const r = await updateAttendanceAdmin({
          webinarId,
          purchaseId: item.purchaseId,
          attendanceStatus: item.attendanceStatus,
          notes: item.notes,
          issueCertificate: Boolean(item.issueCertificate),
          forceReissue: Boolean(item.forceReissue),
          adminUser: req.user,
          ipAddress,
        });
        results.push({ purchaseId: item.purchaseId, ...r.body });
      }
      return res.status(200).json({ success: true, results });
    }

    const result = await updateAttendanceAdmin({
      webinarId,
      purchaseId: body.purchaseId,
      attendanceStatus: body.attendanceStatus,
      notes: body.notes,
      issueCertificate: Boolean(body.issueCertificate),
      forceReissue: Boolean(body.forceReissue),
      adminUser: req.user,
      ipAddress,
    });
    return res.status(result.statusCode).json(result.body);
  } catch (err) {
    console.error('[api/admin/webinars/attendance] Failed:', err?.message || 'Unknown');
    return res.status(500).json({ success: false, message: 'Failed to update attendance.' });
  }
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: true });
