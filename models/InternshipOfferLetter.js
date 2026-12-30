import mongoose from 'mongoose';

const OfferSnapshotSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    firstName: { type: String, required: true, trim: true },
    college: { type: String, required: true, trim: true },
    branch: { type: String, required: true, trim: true },
    academicYear: { type: String, required: true, trim: true },
    domain: { type: String, required: true, trim: true },
    domainTitle: { type: String, required: true, trim: true },
    roleTitle: { type: String, required: true, trim: true },
    duration: { type: String, required: true, trim: true },
    durationLabel: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    weeklyHoursText: { type: String, required: true, trim: true },
    issuedAt: { type: Date, required: true },
    issuerNames: {
      ctoName: { type: String, default: 'Om Dandagvhal' },
      ctoRole: { type: String, default: 'Chief Technology Officer' },
      ceoName: { type: String, default: 'Lakhansing Patil' },
      ceoRole: { type: String, default: 'Founder and CEO' },
    },
  },
  { _id: false }
);

const InternshipOfferLetterSchema = new mongoose.Schema(
  {
    offerId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    applicationId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    firebaseUid: {
      type: String,
      required: true,
      index: true,
    },
    userEmail: {
      type: String,
      default: null,
      lowercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['VALID', 'REVOKED'],
      default: 'VALID',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['PAID_VERIFIED', 'REFUNDED'],
      default: 'PAID_VERIFIED',
    },
    amountPaise: {
      type: Number,
      default: 5900,
    },
    razorpayOrderId: {
      type: String,
      default: null,
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      default: null,
      index: true,
    },
    razorpayRefundId: {
      type: String,
      default: null,
    },
    refundedAt: {
      type: Date,
      default: null,
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedReason: {
      type: String,
      default: null,
    },
    revokedByUid: {
      type: String,
      default: null,
    },
    consentAcceptedAt: {
      type: Date,
      default: null,
    },
    snapshot: {
      type: OfferSnapshotSchema,
      required: true,
    },
    verificationUrl: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

InternshipOfferLetterSchema.index({ firebaseUid: 1, applicationId: 1 });
InternshipOfferLetterSchema.index({ firebaseUid: 1, status: 1 });

export default mongoose.models.InternshipOfferLetter ||
  mongoose.model('InternshipOfferLetter', InternshipOfferLetterSchema);
