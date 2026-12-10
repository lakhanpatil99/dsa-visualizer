import withAuth from '../../../../lib/auth.js';
import { isUserAdmin } from '../../../../lib/admin/adminAuth.js';
import {
  createAdminWebinar,
  ensureWebinarDb,
  initializeStarterWebinarAdmin,
  listAllWebinarsAdmin,
} from '../../../../lib/webinars/webinarService.js';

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

  const { isConnected, unavailableInProd } = await ensureWebinarDb('[api/admin/webinars]');
  if (unavailableInProd || !isConnected) {
    return res.status(503).json({
      success: false,
      message: 'Database temporarily unavailable.',
    });
  }

  if (req.method === 'GET') {
    try {
      const webinars = await listAllWebinarsAdmin();
      return res.status(200).json({ success: true, webinars });
    } catch (err) {
      console.error('[api/admin/webinars] GET failed:', err?.message || 'Unknown');
      return res.status(500).json({ success: false, message: 'Failed to load webinars.' });
    }
  }

  if (req.method === 'POST') {
    const ipAddress = getClientIp(req);
    try {
      if (req.body?.action === 'init_starter') {
        const resStarter = await initializeStarterWebinarAdmin({
          adminUser: req.user,
          ipAddress,
        });
        return res.status(resStarter.statusCode).json(resStarter.body);
      }

      const result = await createAdminWebinar({
        payload: req.body || {},
        adminUser: req.user,
        ipAddress,
      });
      return res.status(result.statusCode).json(result.body);
    } catch (err) {
      console.error('[api/admin/webinars] POST failed:', err?.message || 'Unknown');
      return res.status(500).json({ success: false, message: 'Failed to save webinar.' });
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ success: false, message: 'Method Not Allowed' });
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: true });
