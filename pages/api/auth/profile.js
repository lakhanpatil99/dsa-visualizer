import dbConnect from '../../../lib/dbConnect.js';
import User from '../../../models/User.js';
import { withAuth } from '../../../lib/auth.js';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '512kb',
    },
  },
};

export const MAX_DISPLAY_NAME_LENGTH = 60;
export const MAX_AVATAR_DATA_URL_LENGTH = 280000;
const ALLOWED_IMAGE_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/i;

/**
 * Validates and normalizes profile update payloads cleanly on the server.
 * Prevents SVG/script data URIs and overly large payloads from entering MongoDB.
 */
export function validateProfilePatchPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Invalid profile update payload.' };
  }

  const updates = {};
  let hasField = false;

  if (Object.prototype.hasOwnProperty.call(body, 'displayName')) {
    if (typeof body.displayName !== 'string') {
      return { valid: false, message: 'Display name must be a text string.' };
    }
    const cleanName = body.displayName.replace(/[\u0000-\u001F\u007F]/g, '').trim();
    if (cleanName.length < 2 || cleanName.length > MAX_DISPLAY_NAME_LENGTH) {
      return {
        valid: false,
        message: `Display name must be between 2 and ${MAX_DISPLAY_NAME_LENGTH} characters.`,
      };
    }
    updates.displayName = cleanName;
    hasField = true;
  }

  if (body.removePhoto === true) {
    updates.photoURL = '';
    hasField = true;
  } else if (Object.prototype.hasOwnProperty.call(body, 'photoDataUrl')) {
    if (typeof body.photoDataUrl !== 'string') {
      return { valid: false, message: 'Profile photo payload must be a valid image string.' };
    }
    const cleanPhoto = body.photoDataUrl.trim();
    if (!cleanPhoto) {
      return { valid: false, message: 'Profile photo cannot be empty.' };
    }
    if (cleanPhoto.length > MAX_AVATAR_DATA_URL_LENGTH) {
      return {
        valid: false,
        message: 'Cropped image is too large. Please choose a smaller image or zoom.',
      };
    }
    if (!ALLOWED_IMAGE_DATA_URL_REGEX.test(cleanPhoto)) {
      return {
        valid: false,
        message: 'Only cropped JPEG, PNG, or WebP profile images are permitted.',
      };
    }
    updates.photoURL = cleanPhoto;
    hasField = true;
  }

  if (!hasField) {
    return { valid: false, message: 'No profile fields provided to update.' };
  }

  return { valid: true, updates };
}

export function createProfilePatchHandler({
  dbConnectFn = dbConnect,
  userModel = User,
} = {}) {
  return async function profilePatchHandler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

    if (req.method !== 'PATCH') {
      res.setHeader('Allow', 'PATCH');
      return res.status(405).json({
        success: false,
        message: 'Method not allowed. Use PATCH to update profile.',
      });
    }

    const validation = validateProfilePatchPayload(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    try {
      await dbConnectFn();
      const firebaseUid = req.user?.firebaseUid || req.user?.uid;
      const email = req.user?.email ? req.user.email.toLowerCase().trim() : '';

      let user = firebaseUid ? await userModel.findOne({ firebaseUid }) : null;
      if (!user && email && req.user?.emailVerified === true) {
        user = await userModel.findOne({ email });
      }

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User profile record not found. Please refresh and try again.',
        });
      }

      Object.assign(user, validation.updates, { updatedAt: new Date() });
      await user.save();

      return res.status(200).json({
        success: true,
        message: 'Profile updated successfully.',
        user: typeof user.toJSON === 'function' ? user.toJSON() : user,
      });
    } catch (error) {
      console.error('[Profile API] Update failed:', error?.message || 'Unknown error');
      return res.status(500).json({
        success: false,
        message: 'Failed to save profile changes. Please try again.',
      });
    }
  };
}

export default withAuth(createProfilePatchHandler(), { requireEmailVerified: true });
