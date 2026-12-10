import mongoose from 'mongoose';

export const WEBINAR_CATEGORIES = [
  'n8n_automation',
  'ai_agents',
  'email_automation',
  'internship_job_automation',
  'google_sheets_automation',
  'personal_productivity',
];

export const WEBINAR_STATUSES = [
  'draft',
  'published',
  'completed',
  'cancelled',
  'archived',
];

export const WEBINAR_PLATFORMS = ['google_meet', 'zoom', ''];

const WebinarSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid webinar slug format'],
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    category: {
      type: String,
      required: true,
      enum: WEBINAR_CATEGORIES,
      default: 'n8n_automation',
      index: true,
    },
    thumbnail: {
      type: String,
      trim: true,
      default: '/images/automation-academy-banner.png',
      maxlength: 600,
    },
    learningOutcomes: {
      type: [String],
      default: [],
    },
    instructor: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    price: {
      type: Number,
      required: true,
      default: 39,
      min: 1,
      max: 100000,
    },
    currency: {
      type: String,
      enum: ['INR'],
      default: 'INR',
    },
    platform: {
      type: String,
      enum: WEBINAR_PLATFORMS,
      default: 'google_meet',
    },
    scheduledAt: {
      type: Date,
      default: null,
      index: true,
    },
    duration: {
      type: String,
      trim: true,
      default: '',
      maxlength: 80,
    },
    durationMinutes: {
      type: Number,
      default: null,
      min: 5,
      max: 600,
    },
    // Defense-in-depth: excluded by default from queries unless explicitly selected with '+meetingUrl'
    meetingUrl: {
      type: String,
      trim: true,
      default: '',
      select: false,
      maxlength: 1000,
    },
    meetingLinkReleaseAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      required: true,
      enum: WEBINAR_STATUSES,
      default: 'draft',
      index: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    scheduleNote: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    createdBy: {
      type: String,
      trim: true,
      default: '',
    },
    updatedBy: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

WebinarSchema.index({ status: 1, scheduledAt: 1 });
WebinarSchema.index({ category: 1, status: 1 });

export default mongoose.models.Webinar || mongoose.model('Webinar', WebinarSchema);
