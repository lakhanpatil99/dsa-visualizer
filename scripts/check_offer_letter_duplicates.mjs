/**
 * Read-only duplicate check script to inspect production/staging MongoDB
 * BEFORE creating partial unique indexes on PaymentOrder or InternshipOfferLetter.
 *
 * Usage:
 *   MONGODB_URI="mongodb+srv://..." node scripts/check_offer_letter_duplicates.mjs
 *
 * This script performs ONLY read-only aggregations (no writes, no index creation).
 */

import mongoose from 'mongoose';

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI environment variable is required.');
    process.exit(1);
  }

  await mongoose.connect(uri, {
    maxPoolSize: 2,
    serverSelectionTimeoutMS: 8000,
  });

  try {
    const db = mongoose.connection.db;
    const paymentOrders = db.collection('paymentorders');
    const offerLetters = db.collection('internshipofferletters');

    const duplicateCreatedOrders = await paymentOrders
      .aggregate([
        { $match: { orderType: 'internship_offer_letter', status: 'CREATED' } },
        {
          $group: {
            _id: '$applicationId',
            count: { $sum: 1 },
            orderIds: { $push: '$razorpayOrderId' },
          },
        },
        { $match: { count: { $gt: 1 } } },
      ])
      .toArray();

    const duplicatePaidOrders = await paymentOrders
      .aggregate([
        { $match: { orderType: 'internship_offer_letter', status: 'PAID_VERIFIED' } },
        {
          $group: {
            _id: '$applicationId',
            count: { $sum: 1 },
            orderIds: { $push: '$razorpayOrderId' },
            paymentIds: { $push: '$razorpayPaymentId' },
          },
        },
        { $match: { count: { $gt: 1 } } },
      ])
      .toArray();

    const duplicateOffersByApp = await offerLetters
      .aggregate([
        {
          $group: {
            _id: '$applicationId',
            count: { $sum: 1 },
            offerIds: { $push: '$offerId' },
          },
        },
        { $match: { count: { $gt: 1 } } },
      ])
      .toArray();

    const duplicateOffersById = await offerLetters
      .aggregate([
        {
          $group: {
            _id: '$offerId',
            count: { $sum: 1 },
            applicationIds: { $push: '$applicationId' },
          },
        },
        { $match: { count: { $gt: 1 } } },
      ])
      .toArray();

    const summary = {
      duplicateCreatedOrders,
      duplicatePaidOrders,
      duplicateOffersByApp,
      duplicateOffersById,
      safeToAddIndexes:
        duplicateCreatedOrders.length === 0 &&
        duplicatePaidOrders.length === 0 &&
        duplicateOffersByApp.length === 0 &&
        duplicateOffersById.length === 0,
    };

    console.log(JSON.stringify(summary, null, 2));
    if (!summary.safeToAddIndexes) {
      process.exitCode = 2;
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
