import dbConnect from '../../../lib/dbConnect';
import admin from '../../../lib/firebaseAdmin';
import User from '../../../models/User';
import Progress from '../../../models/Progress';
import InternshipApplication from '../../../models/InternshipApplication';
import InternshipOfferLetter from '../../../models/InternshipOfferLetter';
import CompetitionSubmission from '../../../models/CompetitionSubmission';
import CompetitionAchievement from '../../../models/CompetitionAchievement';
import OnboardingEvent from '../../../models/OnboardingEvent';
import ProductPurchase from '../../../models/ProductPurchase';
import WebinarPurchase from '../../../models/WebinarPurchase';
import PaymentOrder from '../../../models/PaymentOrder';
import PaymentRecord from '../../../models/PaymentRecord';
import Certificate from '../../../models/Certificate';
import { withAuth } from '../../../lib/auth';
import { executeAccountDeletion } from '../../../lib/auth/accountDeletionService';

/**
 * Account Deletion API Endpoint (Protected)
 * Confirms recent login first, then idempotently deletes/anonymises MongoDB records
 * and deletes Firebase Authentication credentials.
 */
async function handler(req, res) {
  if (req.method !== 'DELETE') {
    return res.status(405).json({
      success: false,
      message: 'Method not allowed. Use DELETE to remove account.',
    });
  }

  try {
    if (process.env.NODE_ENV !== 'test' || req._mockDb) {
      await dbConnect();
    }

    const result = await executeAccountDeletion({
      user: req.user,
      dbUser: req.dbUser,
      models: {
        User,
        Progress,
        InternshipApplication,
        InternshipOfferLetter,
        CompetitionSubmission,
        CompetitionAchievement,
        OnboardingEvent,
        ProductPurchase,
        WebinarPurchase,
        PaymentOrder,
        PaymentRecord,
        Certificate,
      },
      adminSdk: admin,
    });
    return res.status(result.statusCode).json(result.body);
  } catch (error) {
    console.error('Account deletion error:', error);
    return res.status(500).json({
      success: false,
      code: 'PARTIAL_DELETION_RETRY',
      message: 'Account deletion encountered a temporary error. You can safely retry.',
    });
  }
}

export default withAuth(handler, { requireEmailVerified: false });
