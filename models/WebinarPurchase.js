import mongoose from 'mongoose';

export const WEBINAR_PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];
export const WEBINAR_ACCESS_STATUSES = ['locked', 'active', 'revoked'];
export const WEBINAR_ATTENDANCE_STATUSES = [
  'pending',
  'attended',
  'not_attended',
  'completed',
];
export const WEBINAR_CERT_STATUSES = [
  'not_eligible',
  'pending',
  'issued',
  'revoked',
];

const WebinarPurchaseSchema = new mongoose.Schema(
  {
    purchaseId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    orderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    firebaseUid: {
      type: String,
      required: true,
      index: true,
    },
    userEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    studentName: {
      type: String,
      trim: true,
      default: '',
    },
    webinarId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Webinar',
      required: true,
      index: true,
    },
    webinarSlug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    webinarTitleSnapshot: {
      type: String,
      trim: true,
      default: '',
    },
    // Canonical payment amount stored in paise (e.g., 3900 for Rs. 39)
    amount: {
      type: Number,
      required: true,
      min: 100,
    },
    currency: {
      type: String,
      enum: ['INR'],
      default: 'INR',
    },
    razorpayOrderId: {
      type: String,
      unique: true,
      sparse: true,
    },
    razorpayPaymentId: {
      type: String,
      unique: true,
      sparse: true,
    },
    razorpaySignature: {
      type: String,
      default: null,
    },
    paymentMode: {
      type: String,
      enum: ['test', 'live'],
      default: 'live',
    },
    paymentStatus: {
      type: String,
      required: true,
      enum: WEBINAR_PAYMENT_STATUSES,
      default: 'pending',
      index: true,
    },
    accessStatus: {
      type: String,
      required: true,
      enum: WEBINAR_ACCESS_STATUSES,
      default: 'locked',
      index: true,
    },
    accessGrantedAt: {
      type: Date,
      default: null,
    },
    failedAt: {
      type: Date,
      default: null,
    },
    failureReason: {
      type: String,
      default: '',
    },
    refundId: {
      type: String,
      default: null,
    },
    refundedAt: {
      type: Date,
      default: null,
    },
    attendanceStatus: {
      type: String,
      required: true,
      enum: WEBINAR_ATTENDANCE_STATUSES,
      default: 'pending',
      index: true,
    },
    attendanceUpdatedBy: {
      type: String,
      default: '',
    },
    attendanceUpdatedAt: {
      type: Date,
      default: null,
    },
    attendanceNotes: {
      type: String,
      trim: true,
      default: '',
    },
    certificateEligible: {
      type: Boolean,
      default: false,
    },
    certificateId: {
      type: String,
      default: null,
      index: true,
    },
    certificateStatus: {
      type: String,
      enum: WEBINAR_CERT_STATUSES,
      default: 'not_eligible',
    },
    certificateIssuedAt: {
      type: Date,
      default: null,
    },
    webhookEventIds: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Guarantees at most one active paid entitlement per student per webinar,
// even across concurrent verification and webhook callbacks.
WebinarPurchaseSchema.index(
  { firebaseUid: 1, webinarId: 1 },
  {
    unique: true,
    partialFilterExpression: { paymentStatus: 'paid' },
    name: 'uniq_paid_webinar_purchase_per_user',
  }
);

WebinarPurchaseSchema.index({ webinarId: 1, paymentStatus: 1, createdAt: -1 });
WebinarPurchaseSchema.index({ firebaseUid: 1, createdAt: -1 });

export default mongoose.models.WebinarPurchase ||
  mongoose.model('WebinarPurchase', WebinarPurchaseSchema);
