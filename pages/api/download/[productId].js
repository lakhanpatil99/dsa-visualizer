import fs from 'fs';
import { extractBearerToken, verifyIdToken } from '../../../lib/auth.js';
import { checkRateLimit, getRateLimitClientKey } from '../../../lib/rateLimit.js';
import {
  authorizeProductDownload,
  createSignedDownloadToken,
  verifySignedDownloadToken,
} from '../../../lib/payments/downloadAccess.js';
import { SYSTEM_DESIGN_NOTES_PRODUCT_ID } from '../../../lib/payments/digitalProducts.js';
import {
  ensureDbConnection,
  PAY_UNLOCK_PRODUCT_IDS,
} from '../../../lib/payments/payUnlockService.js';

async function authenticateDownload(req, requestedProductId) {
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
    if (requestedProductId && tokenResult.payload.productId !== requestedProductId) {
      return {
        ok: false,
        statusCode: 403,
        code: 'PRODUCT_MISMATCH',
        message: 'Download link does not match this product.',
      };
    }
    return { ok: true, uid: tokenResult.payload.uid };
  }

  const token = extractBearerToken(req);
  if (!token) {
    return {
      ok: false,
      statusCode: 401,
      code: 'UNAUTHORIZED',
      message: 'Authentication required. Please sign in to download.',
    };
  }

  try {
    const decoded = await verifyIdToken(token);
    const provider = decoded.firebase?.sign_in_provider || 'password';
    const isVerified = decoded.email_verified === true || provider === 'google.com';
    if (!isVerified) {
      return {
        ok: false,
        statusCode: 403,
        code: 'EMAIL_VERIFICATION_REQUIRED',
        message: 'Email verification is required before downloading.',
      };
    }
    return { ok: true, uid: decoded.uid };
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

  const productId =
    typeof req.query?.productId === 'string' ? req.query.productId.trim() : '';

  if (productId === SYSTEM_DESIGN_NOTES_PRODUCT_ID) {
    return res.status(403).json({
      success: false,
      code: 'PLAYBOOK_VIEW_ONLY',
      message: 'System Design Playbook is protected view-only inside the inline reader and cannot be downloaded.',
    });
  }

  if (!productId || !PAY_UNLOCK_PRODUCT_IDS.has(productId)) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_PRODUCT_ID',
      message: 'Valid productId is required.',
    });
  }

  const authResult = await authenticateDownload(req, productId);
  if (!authResult.ok) {
    return res.status(authResult.statusCode).json({
      success: false,
      code: authResult.code,
      message: authResult.message,
    });
  }

  const rate = checkRateLimit({
    key: `pay-download:${getRateLimitClientKey(req, authResult.uid)}`,
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    return res.status(429).json({
      success: false,
      code: 'RATE_LIMITED',
      message: 'Too many download requests. Please wait a minute and try again.',
    });
  }

  const { isConnected, unavailableInProd } = await ensureDbConnection('[api/download]');
  if (unavailableInProd) {
    return res.status(503).json({
      success: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database service is temporarily unavailable. Please retry shortly.',
    });
  }

  const access = await authorizeProductDownload({
    uid: authResult.uid,
    productId,
    isConnected,
  });

  if (!access.authorized) {
    return res.status(access.statusCode).json({
      success: false,
      code: access.code,
      message: access.message,
    });
  }

  // POST returns a short-lived (60s) signed download URL
  if (req.method === 'POST') {
    const dlToken = createSignedDownloadToken({
      uid: authResult.uid,
      productId: access.product.productId,
      ttlSeconds: 60,
    });
    return res.status(200).json({
      success: true,
      expiresInSeconds: 60,
      downloadUrl: `/api/download/${encodeURIComponent(access.product.productId)}?dl=${encodeURIComponent(dlToken)}`,
      filename: access.product.downloadFilename,
    });
  }

  // Log every file download cleanly without leaking secrets
  console.info(
    `[DownloadAudit] uid=${authResult.uid} productId=${access.product.productId} orderId=${access.purchase?.orderId || 'n/a'} ip=${getRateLimitClientKey(req, 'anon')} at=${new Date().toISOString()}`
  );

  const fileBuffer = fs.readFileSync(access.assetPath);
  const contentType =
    access.product.contentType ||
    (access.product.format === 'XLSX'
      ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      : 'application/pdf');

  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Length', String(fileBuffer.length));
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${access.product.downloadFilename}"`
  );
  return res.status(200).send(fileBuffer);
}
