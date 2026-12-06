import mongoose from 'mongoose';

/**
 * Authoritative purchase & entitlement record for paid digital products
 * (e.g., `system-design-notes`).
 *
 * Enforces one canonical entitlement record per (firebaseUid, productId),
 * plus unique sparse constraints on Razorpay order and payment IDs.
 */
const ProductPurchaseSchema = new mongoose.Schema(
  {
    purchaseId: {
      type: String,
      required: true,
      unique: true,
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
    },
    productId: {
      type: String,
      required: true,
      index: true,
    },
    orderId: {
      type: String,
      default: null,
      index: true,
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
    amountPaise: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    paymentStatus: {
      type: String,
      required: true,
      enum: [
        'PENDING_PAYMENT',
        'PENDING',
        'AUTHORIZED',
        'CAPTURED',
        'PAID_VERIFIED',
        'FAILED',
        'CANCELLED',
        'REFUNDED',
        'REVERSED',
      ],
      default: 'PENDING_PAYMENT',
      index: true,
    },
    entitlementStatus: {
      type: String,
      required: true,
      enum: ['LOCKED', 'UNLOCKED', 'REVOKED'],
      default: 'LOCKED',
      index: true,
    },
    unlockedAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revocationReason: {
      type: String,
      default: null,
    },
    downloadCount: {
      type: Number,
      default: 0,
    },
    lastDownloadedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

ProductPurchaseSchema.index({ firebaseUid: 1, productId: 1 }, { unique: true });

export default mongoose.models.ProductPurchase ||
  mongoose.model('ProductPurchase', ProductPurchaseSchema);
