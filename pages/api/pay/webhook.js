import {
  ensureDbConnection,
  processPayWebhook,
} from '../../../lib/payments/payUnlockService.js';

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
    console.error('[pay/webhook] Failed reading raw body:', err.message);
    return res.status(400).json({ success: false, message: 'Unable to read request body.' });
  }

  const { isConnected, unavailableInProd } = await ensureDbConnection('[pay/webhook]');
  if (unavailableInProd) {
    return res.status(503).json({
      success: false,
      message: 'Database temporarily unavailable. Retry required.',
    });
  }

  const result = await processPayWebhook({
    rawBody,
    signature: req.headers['x-razorpay-signature'],
    eventIdHeader: req.headers['x-razorpay-event-id'],
    isConnected,
  });

  return res.status(result.statusCode).json(result.body);
}
