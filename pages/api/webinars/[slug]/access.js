import withAuth from '../../../../lib/auth.js';
import Certificate from '../../../../models/Certificate.js';
import {
  ensureWebinarDb,
  getStudentWebinarDetails,
} from '../../../../lib/webinars/webinarService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const slug = typeof req.query?.slug === 'string' ? req.query.slug : '';
  const { isConnected, unavailableInProd } = await ensureWebinarDb('[api/webinars/access]');
  if (unavailableInProd || !isConnected) {
    return res.status(503).json({ success: false, message: 'Webinar service temporarily unavailable.' });
  }

  try {
    const details = await getStudentWebinarDetails({ user: req.user, slug });
    if (!details) {
      return res.status(404).json({ success: false, message: 'Webinar not found.' });
    }

    let certificate = null;
    if (details.purchase?.certificateId) {
      certificate = await Certificate.findOne({
        certificateId: details.purchase.certificateId,
        firebaseUid: req.user.uid,
      }).lean();
    }

    return res.status(200).json({
      success: true,
      webinar: details.webinar,
      purchase: details.purchase,
      certificate,
    });
  } catch (err) {
    console.error('[api/webinars/access] Error:', err?.message || 'Unknown');
    return res.status(500).json({ success: false, message: 'Unable to check webinar access.' });
  }
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
