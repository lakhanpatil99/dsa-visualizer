import crypto from 'crypto';

export const RECENT_LOGIN_MAX_AGE_SECONDS = 300; // 5 minutes

export function makePseudonymIds(firebaseUid) {
  const hash = crypto
    .createHash('sha256')
    .update(String(firebaseUid || ''))
    .digest('hex')
    .slice(0, 24);
  return {
    anonUid: `deleted_${hash}`,
    anonEmail: `deleted+${hash}@deleted.invalid`,
  };
}

/**
 * Confirms recent login BEFORE any deletion/anonymisation, runs idempotent
 * cleanup across MongoDB collections (deleting User last so retries always work),
 * and deletes Firebase Authentication credentials via Admin SDK when available.
 */
export async function executeAccountDeletion({
  user,
  dbUser,
  models,
  adminSdk,
  nowSeconds = Math.floor(Date.now() / 1000),
}) {
  const { firebaseUid } = user || {};
  const authTime = user?.authTime;

  if (!firebaseUid) {
    return {
      statusCode: 400,
      body: {
        success: false,
        code: 'INVALID_USER',
        message: 'Authenticated user identity missing.',
      },
    };
  }

  // Gate: never delete or anonymise any data until recent sign-in is verified
  if (
    authTime === null ||
    authTime === undefined ||
    !Number.isFinite(Number(authTime)) ||
    nowSeconds - Number(authTime) > RECENT_LOGIN_MAX_AGE_SECONDS
  ) {
    return {
      statusCode: 403,
      body: {
        success: false,
        code: 'REAUTH_REQUIRED',
        message:
          'For your security, please verify your recent sign-in before deleting your account.',
      },
    };
  }

  const { anonUid, anonEmail } = makePseudonymIds(firebaseUid);
  const nowDate = new Date(nowSeconds * 1000);
  const dbUserId = dbUser?._id;

  const progressConditions = [{ firebaseUid }];
  if (dbUserId) {
    progressConditions.push({ userId: dbUserId });
  }

  // 1. Delete non-financial user activity & profile progress idempotently
  await models.Progress.deleteMany({ $or: progressConditions });
  await models.CompetitionSubmission.deleteMany({ firebaseUid });
  await models.CompetitionAchievement.deleteMany({ firebaseUid });
  await models.OnboardingEvent.deleteMany({ firebaseUid });

  // Unpaid & uncertified internship applications are deleted outright
  await models.InternshipApplication.deleteMany({
    firebaseUid,
    paymentStatus: { $ne: 'PAID_VERIFIED' },
    certificateIssued: { $ne: true },
  });

  // Paid or certified internship applications keep only anonymised audit/credential references
  await models.InternshipApplication.updateMany(
    { firebaseUid },
    {
      $set: {
        firebaseUid: anonUid,
        userEmail: anonEmail,
        fullName: 'Deleted User',
        contactNumber: '[deleted]',
        college: '[deleted]',
        branch: '[deleted]',
        learningObjectives: '[deleted]',
        priorExperience: '',
        projectSummary: '[deleted]',
        githubUrl: '',
      },
    }
  );

  // 2. Tax & accounting records (8-year legal retention) with active digital/webinar access revoked
  await models.ProductPurchase.updateMany(
    { firebaseUid },
    {
      $set: {
        firebaseUid: anonUid,
        userEmail: anonEmail,
        entitlementStatus: 'REVOKED',
        revokedAt: nowDate,
        revocationReason: 'Account deleted by user',
      },
    }
  );

  await models.WebinarPurchase.updateMany(
    { firebaseUid },
    {
      $set: {
        firebaseUid: anonUid,
        userEmail: anonEmail,
        studentName: 'Deleted User',
        accessStatus: 'revoked',
        revokedAt: nowDate,
      },
    }
  );

  await models.PaymentOrder.updateMany(
    { firebaseUid },
    {
      $set: {
        firebaseUid: anonUid,
        userEmail: anonEmail,
      },
    }
  );

  await models.PaymentRecord.updateMany(
    { firebaseUid },
    {
      $set: {
        firebaseUid: anonUid,
        userEmail: anonEmail,
      },
    }
  );

  // 3. Keep earned certificates and offer letters publicly verifiable without retaining private login email
  await models.Certificate.updateMany(
    { firebaseUid },
    {
      $set: {
        firebaseUid: anonUid,
        userEmail: anonEmail,
      },
    }
  );

  if (models.InternshipOfferLetter) {
    await models.InternshipOfferLetter.updateMany(
      { firebaseUid },
      {
        $set: {
          firebaseUid: anonUid,
          userEmail: anonEmail,
          'snapshot.college': '[deleted]',
          'snapshot.branch': '[deleted]',
          'snapshot.academicYear': '[deleted]',
        },
      }
    );
  }

  // 4. Delete User record LAST so retries after any earlier error still locate everything cleanly
  await models.User.deleteOne({
    $or: [{ firebaseUid }, ...(dbUserId ? [{ _id: dbUserId }] : [])],
  });

  // 5. Delete Firebase Authentication credentials server-side when Admin SDK is available
  let firebaseDeleted = false;
  let requiresClientAuthDelete = false;
  const adminAuth = adminSdk?.auth ? adminSdk.auth() : null;

  if (adminAuth && typeof adminAuth.deleteUser === 'function') {
    try {
      await adminAuth.deleteUser(firebaseUid);
      firebaseDeleted = true;
    } catch (fbErr) {
      if (fbErr?.code === 'auth/user-not-found') {
        firebaseDeleted = true;
      } else {
        console.error('Firebase Admin deleteUser failure during account deletion:', fbErr);
        return {
          statusCode: 502,
          body: {
            success: false,
            code: 'PARTIAL_DELETION_RETRY',
            message:
              'Your account data was cleared, but sign-in removal did not finish. Please retry now to complete deletion.',
          },
        };
      }
    }
  } else {
    requiresClientAuthDelete = true;
  }

  return {
    statusCode: 200,
    body: {
      success: true,
      firebaseDeleted,
      requiresClientAuthDelete,
      message: 'Account and associated learning data deleted successfully.',
    },
  };
}
