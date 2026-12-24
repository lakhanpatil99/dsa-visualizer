import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
  confirmPasswordReset,
  checkActionCode,
  applyActionCode,
  updateProfile,
  updatePassword,
  verifyBeforeUpdateEmail,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  deleteUser
} from 'firebase/auth';
import { auth, googleProvider } from './firebase.js';

/**
 * Translates Firebase error codes to friendly, human-readable error messages.
 */
export function getFriendlyAuthErrorMessage(error) {
  if (!error) return 'An unexpected error occurred. Please try again.';
  const code = error.code || '';

  switch (code) {
    case 'auth/email-already-in-use':
      return 'This email address is already registered. Please log in or use password reset.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
      return 'Invalid email or password. Please double check your credentials and try again.';
    case 'auth/weak-password':
      return 'Your password is too weak. Please use at least 6 characters with a combination of letters and numbers.';
    case 'auth/password-does-not-meet-requirements':
      return 'This password does not meet the account security requirements. Please include a stronger combination of characters.';
    case 'auth/too-many-requests':
      return 'Too many unsuccessful attempts. Access has been temporarily disabled. Please wait a few minutes or reset your password.';
    case 'auth/network-request-failed':
      return 'Network connection error. Please check your internet connection and try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in cancelled. The Google sign-in window was closed before completion.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site and retry.';
    case 'auth/requires-recent-login':
      return 'This action is sensitive and requires recent authentication. Please log out and log in again before proceeding.';
    case 'auth/user-disabled':
      return 'This account has been suspended or disabled. Please contact support.';
    case 'auth/expired-action-code':
      return 'This verification link has expired. Please request a new verification email.';
    case 'auth/invalid-action-code':
      return 'This verification link is invalid or has already been used.';
    default:
      return error.message || 'Authentication error. Please try again.';
  }
}

/**
 * Build ActionCodeSettings for email verification and password resets
 */
function getActionCodeSettings() {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  return {
    url: `${origin}/verify-email?mode=action`,
    handleCodeInApp: true
  };
}

/**
 * Register a new user with full name, email, and password.
 * Dispatches verification email automatically.
 */
export async function registerWithEmailPassword(fullName, email, password) {
  if (!auth) throw new Error('Firebase Auth is not initialized');
  const normalizedEmail = email.toLowerCase().trim();

  // Create Firebase user
  const userCredential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
  const user = userCredential.user;

  // Update display name
  if (fullName && fullName.trim()) {
    try {
      await updateProfile(user, { displayName: fullName.trim() });
    } catch (e) {
      console.warn('Could not update display name during registration:', e);
    }
  }

  // Send email verification
  let verificationSent = false;
  try {
    await sendEmailVerification(user, getActionCodeSettings());
    verificationSent = true;
  } catch (err) {
    console.error('Error dispatching initial verification email:', err);
    verificationSent = false;
  }

  return {
    user,
    verificationSent
  };
}

/**
 * Authenticate existing user with email and password.
 */
export async function loginWithEmailPassword(email, password) {
  if (!auth) throw new Error('Firebase Auth is not initialized');
  const normalizedEmail = email.toLowerCase().trim();
  const userCredential = await signInWithEmailAndPassword(auth, normalizedEmail, password);
  
  // Reload user to get freshest emailVerified flag
  try {
    await userCredential.user.reload();
  } catch (e) {
    console.warn('Could not reload user after login:', e);
  }

  return userCredential.user;
}

/**
 * Authenticate with Google OAuth.
 */
export async function loginWithGoogle() {
  if (!auth) throw new Error('Firebase Auth is not initialized');
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

/**
 * Send or resend verification email with continuation settings.
 */
export async function resendVerificationEmail(user = null) {
  const targetUser = user || (auth ? auth.currentUser : null);
  if (!targetUser) throw new Error('No user is currently signed in');
  await sendEmailVerification(targetUser, getActionCodeSettings());
  return true;
}

/**
 * Applies a verification code sent to the user's email.
 */
export async function confirmEmailVerification(oobCode) {
  if (!auth) throw new Error('Firebase Auth is not initialized');
  await applyActionCode(auth, oobCode);
  if (auth.currentUser) {
    try {
      await auth.currentUser.reload();
    } catch (e) {
      console.warn('Could not reload user after applying action code:', e);
    }
  }
  return true;
}

/**
 * Reloads user profile and verifies refreshed status.
 */
export async function reloadCurrentUser() {
  if (!auth || !auth.currentUser) return null;
  await auth.currentUser.reload();
  return auth.currentUser;
}

/**
 * Trigger password reset email.
 */
export async function requestPasswordReset(email) {
  if (!auth) throw new Error('Firebase Auth is not initialized');
  const normalizedEmail = email.toLowerCase().trim();
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  await sendPasswordResetEmail(auth, normalizedEmail, {
    url: `${origin}/login`
  });
  return true;
}

/**
 * Verifies a Firebase password reset oobCode and returns the target account email.
 */
export async function verifyPasswordResetActionCode(
  oobCode,
  { authInstance = auth, verifyFn = verifyPasswordResetCode } = {}
) {
  if (!authInstance) throw new Error('Firebase Auth is not initialized');
  if (!oobCode || typeof oobCode !== 'string' || !oobCode.trim()) {
    const err = new Error('Missing password reset verification code.');
    err.code = 'MISSING_OOB_CODE';
    throw err;
  }
  const email = await verifyFn(authInstance, oobCode.trim());
  return { email };
}

/**
 * Applies a Firebase password reset oobCode with the user's chosen new password.
 */
export async function confirmPasswordResetAction(
  oobCode,
  newPassword,
  { authInstance = auth, confirmFn = confirmPasswordReset } = {}
) {
  if (!authInstance) throw new Error('Firebase Auth is not initialized');
  if (!oobCode || typeof oobCode !== 'string' || !oobCode.trim()) {
    const err = new Error('Missing password reset verification code.');
    err.code = 'MISSING_OOB_CODE';
    throw err;
  }
  await confirmFn(authInstance, oobCode.trim(), newPassword);
  return { success: true };
}

/**
 * Inspects metadata for a Firebase email action code (email change, recovery, etc.).
 */
export async function inspectEmailActionCode(
  oobCode,
  { authInstance = auth, checkFn = checkActionCode } = {}
) {
  if (!authInstance) throw new Error('Firebase Auth is not initialized');
  if (!oobCode || typeof oobCode !== 'string' || !oobCode.trim()) {
    const err = new Error('Missing email action code.');
    err.code = 'MISSING_OOB_CODE';
    throw err;
  }
  return await checkFn(authInstance, oobCode.trim());
}

/**
 * Applies a one-time Firebase email action code (verifyEmail, verifyAndChangeEmail, recoverEmail)
 * and reloads any active signed-in user in the current tab safely.
 */
export async function applyEmailActionCode(
  oobCode,
  { authInstance = auth, applyFn = applyActionCode } = {}
) {
  if (!authInstance) throw new Error('Firebase Auth is not initialized');
  if (!oobCode || typeof oobCode !== 'string' || !oobCode.trim()) {
    const err = new Error('Missing email action code.');
    err.code = 'MISSING_OOB_CODE';
    throw err;
  }
  await applyFn(authInstance, oobCode.trim());
  if (authInstance.currentUser && typeof authInstance.currentUser.reload === 'function') {
    try {
      await authInstance.currentUser.reload();
    } catch (e) {
      console.warn('Could not reload user after applying action code:', e);
    }
  }
  return {
    applied: true,
    emailVerified: Boolean(authInstance.currentUser?.emailVerified),
  };
}

/**
 * Change current user password.
 */
export async function updateCurrentUserPassword(newPassword) {
  if (!auth || !auth.currentUser) throw new Error('No user signed in');
  await updatePassword(auth.currentUser, newPassword);
  return true;
}

/**
 * Update current user profile.
 */
export async function updateCurrentUserProfile(profileData) {
  if (!auth || !auth.currentUser) throw new Error('No user signed in');
  await updateProfile(auth.currentUser, profileData);
  return true;
}

/**
 * Change user email address with re-verification.
 */
export async function changeCurrentUserEmail(newEmail) {
  if (!auth || !auth.currentUser) throw new Error('No user signed in');
  const normalizedEmail = newEmail.toLowerCase().trim();
  await verifyBeforeUpdateEmail(auth.currentUser, normalizedEmail, getActionCodeSettings());
  return true;
}

/**
 * Sign out from Firebase.
 */
export async function logoutUser() {
  if (!auth) return;
  await signOut(auth);
}

/**
 * Synchronize Firebase user with MongoDB backend idempotently.
 */
export async function syncUserWithBackend(idToken, options = {}) {
  const response = await fetch('/api/auth/sync-user', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${idToken}`
    },
    body: JSON.stringify({
      legalAccepted: options?.legalAccepted === true
    })
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const err = new Error(errorData.message || `Failed to sync user with backend (${response.status})`);
    err.code = errorData.code || null;
    err.status = response.status;
    throw err;
  }

  const data = await response.json();
  return data.user;
}

/**
 * Re-authenticate signed-in email/password user before sensitive actions.
 */
export async function reauthenticateWithPassword(password) {
  if (!auth || !auth.currentUser) throw new Error('No user is currently signed in.');
  if (!auth.currentUser.email) throw new Error('Account email is unavailable.');
  const credential = EmailAuthProvider.credential(auth.currentUser.email, password);
  await reauthenticateWithCredential(auth.currentUser, credential);
  return auth.currentUser.getIdToken(true);
}

/**
 * Re-authenticate signed-in Google user before sensitive actions.
 */
export async function reauthenticateWithGoogle() {
  if (!auth || !auth.currentUser) throw new Error('No user is currently signed in.');
  await reauthenticateWithPopup(auth.currentUser, googleProvider);
  return auth.currentUser.getIdToken(true);
}

/**
 * Delete account in MongoDB and Firebase safely.
 * Backend confirms recent login BEFORE touching any database records.
 */
export async function deleteUserAccount(idToken) {
  const token =
    idToken ||
    (auth?.currentUser ? await auth.currentUser.getIdToken() : null);

  if (!token) {
    const err = new Error('Please sign in again to continue.');
    err.code = 'REAUTH_REQUIRED';
    throw err;
  }

  const response = await fetch('/api/auth/delete-account', {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(data.message || 'Failed to delete account from database');
    err.code = data.code || (response.status === 403 ? 'REAUTH_REQUIRED' : 'DELETE_FAILED');
    err.status = response.status;
    throw err;
  }

  // Fallback for environments where Admin SDK did not delete Firebase Auth server-side
  if (data.requiresClientAuthDelete && auth && auth.currentUser) {
    try {
      await deleteUser(auth.currentUser);
    } catch (fbErr) {
      if (fbErr?.code !== 'auth/user-not-found') {
        throw fbErr;
      }
    }
  }

  return data;
}
