import withAuth from '../../../lib/auth.js';
import dbConnect from '../../../lib/dbConnect.js';
import InternshipOfferLetter from '../../../models/InternshipOfferLetter.js';
import memoryStore from '../../../lib/memoryStore.js';
import { isUserAdmin, recordAdminAuditLog } from '../../../lib/admin/adminAuth.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  if (!isUserAdmin(req.user)) {
    return res.status(403).json({
      success: false,
      code: 'ADMIN_ACCESS_REQUIRED',
      message: 'Administrative privileges required.',
    });
  }

  const { offerId, applicationId, reason } = req.body || {};
  const trimmedReason = typeof reason === 'string' ? reason.trim() : '';

  if (!offerId && !applicationId) {
    return res.status(400).json({
      success: false,
      message: 'offerId or applicationId is required.',
    });
  }
  if (!trimmedReason || trimmedReason.length < 3) {
    return res.status(400).json({
      success: false,
      code: 'REVOCATION_REASON_REQUIRED',
      message: 'A clear revocation reason is required.',
    });
  }

  let isConnected = false;
  try {
    const conn = await dbConnect();
    if (conn && conn.connection && conn.connection.readyState === 1) {
      isConnected = true;
    }
  } catch {}

  const updates = {
    status: 'REVOKED',
    revokedReason: trimmedReason,
    revokedAt: new Date(),
    revokedByUid: req.user.uid,
  };

  let updatedOffer = null;
  if (isConnected) {
    const query = offerId
      ? { offerId: String(offerId).trim().toUpperCase() }
      : { applicationId: String(applicationId).trim() };
    updatedOffer = await InternshipOfferLetter.findOneAndUpdate(
      query,
      { $set: updates },
      { new: true }
    );
  } else {
    const existing = offerId
      ? memoryStore.getOfferLetterByOfferId(offerId)
      : memoryStore.getOfferLetterByApplicationId(String(applicationId).trim());
    if (existing) {
      updatedOffer = memoryStore.updateOfferLetter(existing.applicationId, updates);
    }
  }

  if (!updatedOffer) {
    return res.status(404).json({
      success: false,
      message: 'Internship Offer Letter not found.',
    });
  }

  await recordAdminAuditLog({
    adminUser: req.user,
    action: 'REVOKE_OFFER_LETTER',
    targetId: updatedOffer.offerId,
    targetType: 'InternshipOfferLetter',
    details: {
      applicationId: updatedOffer.applicationId,
      reason: trimmedReason,
    },
    isConnected,
  });

  return res.status(200).json({
    success: true,
    offerLetter: {
      offerId: updatedOffer.offerId,
      applicationId: updatedOffer.applicationId,
      status: updatedOffer.status,
      revokedReason: updatedOffer.revokedReason,
      revokedAt: updatedOffer.revokedAt,
    },
  });
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
