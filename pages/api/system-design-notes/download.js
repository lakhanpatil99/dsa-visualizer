import fs from 'fs';
import { extractBearerToken, verifyIdToken } from '../../../lib/auth.js';
import dbConnect from '../../../lib/dbConnect.js';
import { SYSTEM_DESIGN_NOTES_PRODUCT_ID } from '../../../lib/payments/digitalProducts.js';
import {
  authorizeProductDownload,
  createSignedDownloadToken,
  verifySignedDownloadToken,
} from '../../../lib/payments/downloadAccess.js';
import { checkRateLimit, getRateLimitClientKey } from '../../../lib/rateLimit.js';

async function authenticateRequest(req) {
  // Path 1: Short-lived signed download token on GET (supports mobile browsers / native download sheets)
  if (req.method === 'GET' && req.query?.dl) {
    const tokenResult = verifySignedDownloadToken(String(req.query.dl));
    if (!tokenResult.valid) {
      return {
        ok: false,
        statusCode: tokenResult.statusCode || 401,
        code: tokenResult.code,
        message: tokenResult.message,
      };
    }
    return {
      ok: true,
      uid: tokenResult.payload.uid,
      productId: tokenResult.payload.productId,
    };
  }

  // Path 2: Standard Firebase Bearer token authentication
  const token = extractBearerToken(req);
  if (!token) {
    return {
      ok: false,
      statusCode: 401,
      code: 'UNAUTHORIZED',
      message: 'Authentication token required. Please sign in.',
    };
  }

  try {
    const decoded = await verifyIdToken(token);
    if (decoded.email_verified !== true) {
      return {
        ok: false,
        statusCode: 403,
        code: 'EMAIL_VERIFICATION_REQUIRED',
        message: 'Email verification is required to download your notes.',
      };
    }
    return {
      ok: true,
      uid: decoded.uid,
      productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
    };
  } catch (err) {
    const expired = err.code === 'TOKEN_EXPIRED' || err.code === 'TOKEN_REVOKED';
    return {
      ok: false,
      statusCode: 401,
      code: expired ? err.code : 'INVALID_TOKEN',
      message: expired
        ? 'Your session has expired. Please sign in again.'
        : 'Invalid authentication credentials.',
    };
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const authResult = await authenticateRequest(req);
  if (!authResult.ok) {
    return res.status(authResult.statusCode).json({
      success: false,
      code: authResult.code,
      message: authResult.message,
    });
  }

  const rate = checkRateLimit({
    key: `download:${getRateLimitClientKey(req, authResult.uid)}`,
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    return res.status(429).json({
      success: false,
      code: 'RATE_LIMITED',
      message: 'Too many download requests. Please wait a minute and retry.',
    });
  }

  let isConnected = false;
  try {
    const conn = await dbConnect();
    if (conn && conn.connection && conn.connection.readyState === 1) {
      isConnected = true;
    }
  } catch (err) {
    console.warn('[system-design-notes/download] MongoDB connection warning:', err.message);
  }

  if (process.env.NODE_ENV === 'production' && !isConnected) {
    return res.status(503).json({
      success: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database service is temporarily unavailable. Please retry shortly.',
    });
  }

  const access = await authorizeProductDownload({
    uid: authResult.uid,
    productId: authResult.productId,
    isConnected,
  });

  if (!access.authorized) {
    return res.status(access.statusCode).json({
      success: false,
      code: access.code,
      message: access.message,
    });
  }

  // POST returns a short-lived (120s) signed download URL for seamless mobile/desktop download
  if (req.method === 'POST') {
    try {
      const signedToken = createSignedDownloadToken({
        uid: authResult.uid,
        productId: access.product.productId,
        ttlSeconds: 120,
      });
      return res.status(200).json({
        success: true,
        downloadUrl: `/api/system-design-notes/download?dl=${encodeURIComponent(signedToken)}`,
        filename: access.product.downloadFilename,
        expiresInSeconds: 120,
      });
    } catch (err) {
      console.error('[system-design-notes/download] Token issuance error:', err.message);
      return res.status(500).json({
        success: false,
        code: 'DOWNLOAD_LINK_FAILED',
        message: 'Unable to prepare secure download link. Please retry.',
      });
    }
  }

  // GET streams the private PDF securely
  try {
    const isInline = req.query?.inline === '1' || req.query?.inline === 'true';
    const disposition = isInline ? 'inline' : 'attachment';
    const stat = fs.statSync(access.assetPath);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${access.product.downloadFilename}"`
    );
    res.setHeader('Content-Length', stat.size);

    const stream = fs.createReadStream(access.assetPath);
    stream.on('error', (streamErr) => {
      console.error('[system-design-notes/download] Stream error:', streamErr.message);
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          code: 'PDF_STREAM_FAILED',
          message: 'Failed to stream the PDF. Please retry.',
        });
      } else {
        res.end();
      }
    });
    stream.pipe(res);
  } catch (err) {
    console.error('[system-design-notes/download] File read error:', err.message);
    return res.status(500).json({
      success: false,
      code: 'PDF_ASSET_UNAVAILABLE',
      message: 'The requested playbook PDF is temporarily unavailable. Please contact support.',
    });
  }
}
