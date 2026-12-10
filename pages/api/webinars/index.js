import {
  AUTOMATION_CATEGORY_CATALOG,
  ensureWebinarDb,
  listPublishedWebinars,
} from '../../../lib/webinars/webinarService.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0, must-revalidate');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const { isConnected, unavailableInProd } = await ensureWebinarDb('[api/webinars]');
  if (unavailableInProd || !isConnected) {
    return res.status(unavailableInProd ? 503 : 200).json({
      success: !unavailableInProd,
      webinars: [],
      categories: AUTOMATION_CATEGORY_CATALOG,
      ...(unavailableInProd ? { message: 'Webinar catalog temporarily unavailable.' } : {}),
    });
  }

  try {
    const category = typeof req.query?.category === 'string' ? req.query.category.trim() : undefined;
    const webinars = await listPublishedWebinars({ category });
    return res.status(200).json({
      success: true,
      webinars,
      categories: AUTOMATION_CATEGORY_CATALOG,
    });
  } catch (err) {
    console.error('[api/webinars] Failed listing published webinars:', err?.message || 'Unknown');
    return res.status(500).json({ success: false, message: 'Unable to load webinars right now.' });
  }
}
