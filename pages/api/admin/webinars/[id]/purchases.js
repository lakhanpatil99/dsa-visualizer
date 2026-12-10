import mongoose from 'mongoose';
import withAuth from '../../../../../lib/auth.js';
import { isUserAdmin } from '../../../../../lib/admin/adminAuth.js';
import {
  ensureWebinarDb,
  listWebinarPurchasesAdmin,
} from '../../../../../lib/webinars/webinarService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (!isUserAdmin(req.user)) {
    return res.status(403).json({
      success: false,
      code: 'ADMIN_ACCESS_REQUIRED',
      message: 'Administrative privileges required.',
    });
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const webinarId = typeof req.query?.id === 'string' ? req.query.id.trim() : '';
  if (!mongoose.Types.ObjectId.isValid(webinarId)) {
    return res.status(400).json({ success: false, message: 'Invalid webinar ID.' });
  }

  const { isConnected, unavailableInProd } = await ensureWebinarDb('[api/admin/webinars/purchases]');
  if (unavailableInProd || !isConnected) {
    return res.status(503).json({ success: false, message: 'Database temporarily unavailable.' });
  }

  const result = await listWebinarPurchasesAdmin(webinarId);
  return res.status(result.statusCode).json(result.body);
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: true });
