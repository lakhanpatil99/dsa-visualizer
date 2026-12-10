import {
  ensureWebinarDb,
  getPublishedWebinarBySlug,
} from '../../../../lib/webinars/webinarService.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0, must-revalidate');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const slug = typeof req.query?.slug === 'string' ? req.query.slug : '';
  if (!slug.trim()) {
    return res.status(400).json({ success: false, message: 'Webinar slug is required.' });
  }

  const { isConnected, unavailableInProd } = await ensureWebinarDb('[api/webinars/slug]');
  if (unavailableInProd) {
    return res.status(503).json({ success: false, message: 'Service temporarily unavailable.' });
  }
  if (!isConnected) {
    return res.status(404).json({ success: false, message: 'Webinar not found.' });
  }

  try {
    const webinar = await getPublishedWebinarBySlug(slug);
    if (!webinar) {
      return res.status(404).json({ success: false, message: 'Published webinar not found.' });
    }
    return res.status(200).json({ success: true, webinar });
  } catch (err) {
    console.error('[api/webinars/slug] Lookup failed:', err?.message || 'Unknown');
    return res.status(500).json({ success: false, message: 'Failed to load webinar details.' });
  }
}
