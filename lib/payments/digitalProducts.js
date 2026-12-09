import path from 'path';

/**
 * Authoritative server-side digital product catalog.
 * Prices, currencies, and private asset locations are owned exclusively by the server.
 */
export const SYSTEM_DESIGN_NOTES_PRODUCT_ID = 'system-design-notes';
export const COLD_EMAIL_PLAYBOOK_PRODUCT_ID = 'cold-email-playbook';
export const OUTREACH_TRACKER_PRODUCT_ID = 'outreach-tracker';

export const DIGITAL_PRODUCTS = Object.freeze({
  [SYSTEM_DESIGN_NOTES_PRODUCT_ID]: Object.freeze({
    productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
    name: 'AlgoMania Premium System Design Playbook',
    shortName: 'AlgoMania System Design Playbook',
    subtitle: 'High-Load System Design Playbook — Volume 2',
    description: 'AlgoMania Premium System Design Playbook (PDF)',
    amountPaise: 1500, // ₹15.00 INR
    amountInr: 15,
    currency: 'INR',
    format: 'PDF',
    contentType: 'application/pdf',
    pageCount: 40,
    downloadFilename: 'AlgoMania_System_Design_Playbook.pdf',
    privateAssetRelativePath: path.join(
      'private-assets',
      'AlgoMania_HighLoad_System_Design_Playbook_Vol2.pdf'
    ),
  }),
  [COLD_EMAIL_PLAYBOOK_PRODUCT_ID]: Object.freeze({
    productId: COLD_EMAIL_PLAYBOOK_PRODUCT_ID,
    name: 'AlgoMania Cold Email & Referral Playbook',
    shortName: 'Cold Email Playbook',
    subtitle: 'High-Signal Engineering Outreach Templates & Follow-Up Cadence',
    description: 'Step-by-step cold email templates, referral requests, and polite 3-touch follow-up guide (PDF).',
    amountPaise: 3000, // ₹30.00 INR
    amountInr: 30,
    currency: 'INR',
    format: 'PDF',
    contentType: 'application/pdf',
    pageCount: 4,
    downloadFilename: 'AlgoMania_Cold_Email_Playbook.pdf',
    privateAssetRelativePath: path.join(
      'private-assets',
      'AlgoMania_Cold_Email_Playbook.pdf'
    ),
  }),
  [OUTREACH_TRACKER_PRODUCT_ID]: Object.freeze({
    productId: OUTREACH_TRACKER_PRODUCT_ID,
    name: 'AlgoMania Outreach & 30-Day Execution Tracker',
    shortName: 'Outreach Tracker (XLSX)',
    subtitle: 'Clean Blank Spreadsheet Template + 30-Day Job Search Plan',
    description: 'Reusable Excel (.xlsx) outreach pipeline & 30-day execution checklist template (no personal data).',
    amountPaise: 3000, // ₹30.00 INR
    amountInr: 30,
    currency: 'INR',
    format: 'XLSX',
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    downloadFilename: 'AlgoMania_Outreach_Tracker_Template.xlsx',
    privateAssetRelativePath: path.join(
      'private-assets',
      'AlgoMania_Outreach_Tracker.xlsx'
    ),
  }),
});

/**
 * Looks up a valid digital product by ID. Returns null for unknown/invalid IDs.
 *
 * @param {string} productId
 * @returns {object|null}
 */
export function getDigitalProduct(productId) {
  if (!productId || typeof productId !== 'string') return null;
  const normalized = productId.trim();
  if (!Object.prototype.hasOwnProperty.call(DIGITAL_PRODUCTS, normalized)) {
    return null;
  }
  return DIGITAL_PRODUCTS[normalized];
}

/**
 * Resolves the safe, server-only path to the digital product's private PDF asset
 * and guards against path traversal outside `private-assets`.
 *
 * @param {string} productId
 * @returns {string|null}
 */
export function resolvePrivateAssetPath(productId) {
  const product = getDigitalProduct(productId);
  if (!product) return null;

  const privateRoot = path.resolve(process.cwd(), 'private-assets');
  const resolved = path.resolve(process.cwd(), product.privateAssetRelativePath);
  const relative = path.relative(privateRoot, resolved);

  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Invalid private asset path resolution.');
  }

  return resolved;
}

/**
 * Returns sanitized public metadata for digital products (never exposing private filesystem paths).
 */
export function listPublicDigitalProducts({ includeSystemDesign = false } = {}) {
  return Object.values(DIGITAL_PRODUCTS)
    .filter((p) => includeSystemDesign || p.productId !== SYSTEM_DESIGN_NOTES_PRODUCT_ID)
    .map(({ privateAssetRelativePath, ...publicFields }) => publicFields);
}

export default {
  SYSTEM_DESIGN_NOTES_PRODUCT_ID,
  COLD_EMAIL_PLAYBOOK_PRODUCT_ID,
  OUTREACH_TRACKER_PRODUCT_ID,
  DIGITAL_PRODUCTS,
  getDigitalProduct,
  resolvePrivateAssetPath,
  listPublicDigitalProducts,
};
