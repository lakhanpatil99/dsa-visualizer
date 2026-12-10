import {
  ensureWebinarDb,
  processWebinarWebhook,
} from '../../../lib/webinars/webinarService.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

function getRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  let rawBody;
  try {
    rawBody = await getRawBody(req);
  } catch (err) {
    console.error('[api/webinars/webhook] Failed reading raw body:', err?.message || 'Unknown');
    return res.status(400).json({ success: false, message: 'Unable to read request body.' });
  }

  const { isConnected, unavailableInProd } = await ensureWebinarDb('[api/webinars/webhook]');
  if (unavailableInProd || !isConnected) {
    return res.status(503).json({
      success: false,
      message: 'Database temporarily unavailable. Retry required.',
    });
  }

  const result = await processWebinarWebhook({
    rawBody,
    signature: req.headers['x-razorpay-signature'],
    eventIdHeader: req.headers['x-razorpay-event-id'],
  });

  return res.status(result.statusCode).json(result.body);
}
