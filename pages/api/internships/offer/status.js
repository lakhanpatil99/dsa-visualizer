import withAuth from '../../../../lib/auth.js';
import dbConnect from '../../../../lib/dbConnect.js';
import { getOfferLetterStatus } from '../../../../lib/internships/offerLetterService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const { applicationId, reconcile } = req.query || {};
  if (!applicationId || typeof applicationId !== 'string') {
    return res.status(400).json({ success: false, message: 'applicationId is required.' });
  }

  let isConnected = false;
  try {
    const conn = await dbConnect();
    if (conn && conn.connection && conn.connection.readyState === 1) {
      isConnected = true;
    }
  } catch (err) {
    console.warn('[offer/status] DB connection error:', err.message);
  }

  if (process.env.NODE_ENV === 'production' && !isConnected) {
    return res.status(503).json({
      success: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database service is temporarily unavailable. Please try again.',
    });
  }

  const shouldReconcile = reconcile === '1' || reconcile === 'true';
  const result = await getOfferLetterStatus({
    user: req.user,
    applicationId: applicationId.trim(),
    reconcile: shouldReconcile,
    isConnected,
  });

  return res.status(result.statusCode).json(result.body);
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
