import mongoose from 'mongoose';
import withAuth from '../../../../../lib/auth.js';
import { isUserAdmin } from '../../../../../lib/admin/adminAuth.js';
import {
  ensureWebinarDb,
  updateAdminWebinar,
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

  if (req.method !== 'PATCH' && req.method !== 'PUT') {
    res.setHeader('Allow', 'PATCH, PUT');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const webinarId = typeof req.query?.id === 'string' ? req.query.id.trim() : '';
  if (!mongoose.Types.ObjectId.isValid(webinarId)) {
    return res.status(400).json({ success: false, message: 'Invalid webinar ID.' });
  }

  const { isConnected, unavailableInProd } = await ensureWebinarDb('[api/admin/webinars/id]');
  if (unavailableInProd || !isConnected) {
    return res.status(503).json({ success: false, message: 'Database temporarily unavailable.' });
  }

  try {
    const result = await updateAdminWebinar({
      webinarId,
      payload: req.body || {},
      adminUser: req.user,
      ipAddress: getClientIp(req),
    });
    return res.status(result.statusCode).json(result.body);
  } catch (err) {
    console.error('[api/admin/webinars/id] PATCH failed:', err?.message || 'Unknown');
    return res.status(500).json({ success: false, message: 'Failed to update webinar.' });
  }
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: true });
