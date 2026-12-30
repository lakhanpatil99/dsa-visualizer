import withAuth from '../../../lib/auth.js';
import dbConnect from '../../../lib/dbConnect.js';
import InternshipApplication from '../../../models/InternshipApplication.js';
import InternshipOfferLetter from '../../../models/InternshipOfferLetter.js';
import PaymentOrder from '../../../models/PaymentOrder.js';
import Certificate from '../../../models/Certificate.js';
import memoryStore from '../../../lib/memoryStore.js';
import { computeOfferSectionState, OFFER_LETTER_FEE_PAISE, OFFER_LETTER_ORDER_TYPE } from '../../../lib/internships/offerLetterConfig.js';
import { sanitizeOfferLetterForClient, sanitizeOfferOrderForClient } from '../../../lib/internships/offerLetterService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  try {
    const connection = await dbConnect();
    let applications = [];
    let certificates = [];
    let offerLetters = [];
    let offerOrders = [];

    if (connection?.connection?.readyState === 1) {
      [applications, certificates, offerLetters, offerOrders] = await Promise.all([
        InternshipApplication.find({ firebaseUid: req.user.uid }).sort({ createdAt: -1 }),
        Certificate.find({ firebaseUid: req.user.uid, type: 'internship' })
          .select('certificateId sourceKey type title status issueDate verificationUrl')
          .lean(),
        InternshipOfferLetter.find({ firebaseUid: req.user.uid }).lean(),
        PaymentOrder.find({ firebaseUid: req.user.uid, orderType: OFFER_LETTER_ORDER_TYPE })
          .sort({ createdAt: -1 })
          .lean(),
      ]);
    } else if (process.env.NODE_ENV !== 'production') {
      applications = memoryStore.getApplicationsByUser(req.user.uid);
      certificates = memoryStore.getCertificatesByUser(req.user.uid)
        .filter((certificate) => certificate.type === 'internship');
      offerLetters = memoryStore.getOfferLettersByUser(req.user.uid);
      offerOrders = memoryStore
        .getAllPaymentOrders()
        .filter((o) => o.firebaseUid === req.user.uid && o.orderType === OFFER_LETTER_ORDER_TYPE)
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    } else {
      throw new Error('MongoDB is not connected.');
    }

    const synchronizedApplications = applications.map((application) => {
      const app = typeof application.toObject === 'function' ? application.toObject() : { ...application };
      const certificate = certificates.find((item) =>
        (app.certificateId && item.certificateId === app.certificateId) ||
        item.sourceKey === `internship:${app.applicationId}`
      );
      const offerLetter = offerLetters.find((o) => o.applicationId === app.applicationId) || null;
      const appOfferOrders = offerOrders.filter((o) => o.applicationId === app.applicationId);
      const { state, reason, reasonAppSafe } = computeOfferSectionState(app, offerLetter, appOfferOrders);

      return {
        ...app,
        // A database certificate document, not the application boolean alone,
        // is the authority for whether a downloadable official credential exists.
        certificateIssued: Boolean(certificate),
        certificateId: certificate?.certificateId || null,
        officialCertificate: certificate ? {
          certificateId: certificate.certificateId,
          title: certificate.title,
          status: certificate.status,
          issueDate: certificate.issueDate,
          verificationUrl: certificate.verificationUrl ||
            `https://www.algomania.in/certificates/verify/${certificate.certificateId}`
        } : null,
        offerLetterState: {
          state,
          reason,
          reasonAppSafe: reasonAppSafe || reason,
          feeInr: 59,
          feePaise: OFFER_LETTER_FEE_PAISE,
          offerLetter: state === 'UNLOCKED' || state === 'REFUNDED_OR_REVOKED'
            ? sanitizeOfferLetterForClient(offerLetter)
            : null,
          latestOrder: sanitizeOfferOrderForClient(appOfferOrders[0] || null),
        },
      };
    });

    return res.status(200).json({
      success: true,
      applications: synchronizedApplications,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('[MyInternshipApplications] Unable to synchronize applications:', error?.message || 'Unknown error');
    return res.status(503).json({
      success: false,
      code: 'APPLICATION_DATA_UNAVAILABLE',
      message: 'Your application status is temporarily unavailable. Please retry shortly.'
    });
  }
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
