import crypto from 'crypto';
import fs from 'fs';
import ProductPurchase from '../../models/ProductPurchase.js';
import PaymentOrder from '../../models/PaymentOrder.js';
import memoryStore from '../memoryStore.js';
import {
  SYSTEM_DESIGN_NOTES_PRODUCT_ID,
  getDigitalProduct,
  resolvePrivateAssetPath,
} from './digitalProducts.js';

const DEFAULT_DOWNLOAD_TTL_SECONDS = 120;

function getDownloadTokenSecret() {
  const secret =
    process.env.DOWNLOAD_TOKEN_SECRET ||
    process.env.RAZORPAY_KEY_SECRET ||
    process.env.JWT_SECRET;
  if (secret && secret.trim()) {
    return secret.trim();
  }
  if (process.env.NODE_ENV === 'test') {
    return 'test_download_signing_secret_algomania';
  }
  throw new Error('Download token signing secret is not configured.');
}

/**
 * Generates a short-lived HMAC-SHA256 signed download token bound to uid + productId + exp.
 */
export function createSignedDownloadToken({
  uid,
  productId = SYSTEM_DESIGN_NOTES_PRODUCT_ID,
  ttlSeconds = DEFAULT_DOWNLOAD_TTL_SECONDS,
  nowMs = Date.now(),
}) {
  if (!uid || typeof uid !== 'string') {
    throw new Error('User UID is required to create a download token.');
  }
  const product = getDigitalProduct(productId);
  if (!product) {
    throw new Error('Invalid productId for download token.');
  }

  const payload = {
    uid,
    productId: product.productId,
    exp: nowMs + ttlSeconds * 1000,
    nonce: crypto.randomBytes(8).toString('hex'),
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getDownloadTokenSecret())
    .update(encodedPayload)
    .digest('base64url');

  return `${encodedPayload}.${signature}`;
}

/**
 * Verifies a short-lived signed download token and checks expiry.
 */
export function verifySignedDownloadToken(token, nowMs = Date.now()) {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return { valid: false, code: 'INVALID_DOWNLOAD_TOKEN', message: 'Invalid download token.' };
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, code: 'INVALID_DOWNLOAD_TOKEN', message: 'Malformed download token.' };
  }

  const [encodedPayload, providedSig] = parts;
  let expectedSig;
  try {
    expectedSig = crypto
      .createHmac('sha256', getDownloadTokenSecret())
      .update(encodedPayload)
      .digest('base64url');
  } catch (err) {
    return { valid: false, code: 'SERVER_CONFIG_ERROR', message: err.message };
  }

  try {
    const a = Buffer.from(expectedSig, 'utf-8');
    const b = Buffer.from(providedSig, 'utf-8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false, code: 'INVALID_DOWNLOAD_TOKEN', message: 'Invalid download signature.' };
    }
  } catch {
    return { valid: false, code: 'INVALID_DOWNLOAD_TOKEN', message: 'Invalid download signature.' };
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf-8'));
  } catch {
    return { valid: false, code: 'INVALID_DOWNLOAD_TOKEN', message: 'Corrupted download token.' };
  }

  if (!payload || !payload.uid || !payload.productId || typeof payload.exp !== 'number') {
    return { valid: false, code: 'INVALID_DOWNLOAD_TOKEN', message: 'Incomplete download token.' };
  }

  if (nowMs > payload.exp) {
    return {
      valid: false,
      code: 'DOWNLOAD_URL_EXPIRED',
      statusCode: 410,
      message: 'This temporary download link has expired. Please click Download PDF again.',
    };
  }

  if (!getDigitalProduct(payload.productId)) {
    return { valid: false, code: 'INVALID_PRODUCT_ID', statusCode: 400, message: 'Invalid product.' };
  }

  return { valid: true, payload };
}

/**
 * Verifies authoritative database entitlement and resolves the private PDF buffer/metadata.
 */
export async function authorizeProductDownload({
  uid,
  productId = SYSTEM_DESIGN_NOTES_PRODUCT_ID,
  isConnected,
  assetPathOverride = null,
}) {
  const product = getDigitalProduct(productId);
  if (!product) {
    return {
      authorized: false,
      statusCode: 400,
      code: 'INVALID_PRODUCT_ID',
      message: 'Invalid product requested.',
    };
  }

  let purchase = null;
  let order = null;

  if (isConnected) {
    purchase = await ProductPurchase.findOne({ firebaseUid: uid, productId: product.productId });
    if (purchase?.orderId) {
      order = await PaymentOrder.findOne({ orderId: purchase.orderId });
    }
  } else {
    purchase = memoryStore.getProductPurchase(uid, product.productId);
    if (purchase?.orderId) {
      order = memoryStore.getPaymentOrder(purchase.orderId);
    }
  }

  if (!purchase) {
    return {
      authorized: false,
      statusCode: 403,
      code: 'ENTITLEMENT_REQUIRED',
      message: 'Purchase required. Please unlock the System Design Playbook to download.',
    };
  }

  if (
    purchase.entitlementStatus === 'REVOKED' ||
    purchase.paymentStatus === 'REFUNDED' ||
    purchase.paymentStatus === 'REVERSED' ||
    order?.status === 'REFUNDED'
  ) {
    return {
      authorized: false,
      statusCode: 403,
      code: 'ENTITLEMENT_REVOKED',
      message: 'Access revoked because the associated payment was refunded or reversed.',
    };
  }

  if (purchase.entitlementStatus !== 'UNLOCKED' || purchase.paymentStatus !== 'PAID_VERIFIED') {
    return {
      authorized: false,
      statusCode: 403,
      code: 'ENTITLEMENT_REQUIRED',
      message: 'Payment verification is pending or incomplete. Complete verification before downloading.',
    };
  }

  const assetPath = assetPathOverride || resolvePrivateAssetPath(product.productId);
  if (!assetPath || !fs.existsSync(assetPath)) {
    return {
      authorized: false,
      statusCode: 500,
      code: 'PDF_ASSET_UNAVAILABLE',
      message: 'The requested playbook PDF is temporarily unavailable. Please contact support.',
    };
  }

  // Record download audit counters non-blockingly
  const now = new Date();
  if (isConnected) {
    ProductPurchase.updateOne(
      { _id: purchase._id },
      { $inc: { downloadCount: 1 }, $set: { lastDownloadedAt: now } }
    ).catch((err) => console.warn('[download] Failed to increment download count:', err.message));
  } else {
    memoryStore.updateProductPurchase(uid, product.productId, {
      downloadCount: (purchase.downloadCount || 0) + 1,
      lastDownloadedAt: now,
    });
  }

  return {
    authorized: true,
    statusCode: 200,
    product,
    purchase,
    assetPath,
  };
}

export default {
  createSignedDownloadToken,
  verifySignedDownloadToken,
  authorizeProductDownload,
};
