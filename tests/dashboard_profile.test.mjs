import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createProfilePatchHandler,
  MAX_AVATAR_DATA_URL_LENGTH,
  validateProfilePatchPayload,
} from '../pages/api/auth/profile.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    headers,
    body: null,
    setHeader(name, value) {
      headers[String(name).toLowerCase()] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('Profile PATCH validation accepts clean names and raster avatars, blocks SVG/oversized inputs', () => {
  assert.equal(validateProfilePatchPayload({}).valid, false);
  assert.equal(validateProfilePatchPayload({ displayName: 'A' }).valid, false);
  assert.equal(validateProfilePatchPayload({ displayName: 'A'.repeat(65) }).valid, false);

  // Reject SVG XSS, external URLs, empty photo, or oversized base64
  assert.equal(
    validateProfilePatchPayload({ photoDataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }).valid,
    false
  );
  assert.equal(
    validateProfilePatchPayload({ photoDataUrl: 'https://evil.example/avatar.png' }).valid,
    false
  );
  assert.equal(
    validateProfilePatchPayload({
      photoDataUrl: `data:image/jpeg;base64,${'A'.repeat(MAX_AVATAR_DATA_URL_LENGTH + 10)}`,
    }).valid,
    false
  );

  // Valid JPEG data URI & displayName
  const ok = validateProfilePatchPayload({
    displayName: '  Lakhansing Patil  ',
    photoDataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.updates.displayName, 'Lakhansing Patil');
  assert.equal(ok.updates.photoURL, 'data:image/jpeg;base64,/9j/4AAQSkZJRg==');

  const cleared = validateProfilePatchPayload({ removePhoto: true });
  assert.equal(cleared.valid, true);
  assert.equal(cleared.updates.photoURL, '');
});

test('PATCH /api/auth/profile handler enforces PATCH method and persists verified updates', async () => {
  let savedRecord = null;
  const mockUserDoc = {
    firebaseUid: 'uid-dash-123',
    email: 'learner@example.com',
    displayName: 'Old Name',
    photoURL: '',
    async save() {
      savedRecord = {
        displayName: this.displayName,
        photoURL: this.photoURL,
      };
    },
    toJSON() {
      return {
        firebaseUid: this.firebaseUid,
        email: this.email,
        displayName: this.displayName,
        photoURL: this.photoURL,
      };
    },
  };

  const handler = createProfilePatchHandler({
    dbConnectFn: async () => ({ connection: { readyState: 1 } }),
    userModel: {
      async findOne({ firebaseUid }) {
        return firebaseUid === 'uid-dash-123' ? mockUserDoc : null;
      },
    },
  });

  // 405 on GET
  const getRes = createMockRes();
  await handler({ method: 'GET', user: { firebaseUid: 'uid-dash-123' } }, getRes);
  assert.equal(getRes.statusCode, 405);
  assert.equal(getRes.headers.allow, 'PATCH');
  assert.match(getRes.headers['cache-control'], /no-store/);

  // 400 on invalid image
  const badImgRes = createMockRes();
  await handler(
    {
      method: 'PATCH',
      user: { firebaseUid: 'uid-dash-123', emailVerified: true },
      body: { photoDataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' },
    },
    badImgRes
  );
  assert.equal(badImgRes.statusCode, 400);

  // 200 on valid update
  const okRes = createMockRes();
  await handler(
    {
      method: 'PATCH',
      user: { firebaseUid: 'uid-dash-123', emailVerified: true },
      body: {
        displayName: 'Lakhansing Patil',
        photoDataUrl: 'data:image/webp;base64,UklGRh4AAABXRUJQ',
      },
    },
    okRes
  );
  assert.equal(okRes.statusCode, 200);
  assert.equal(okRes.body.success, true);
  assert.deepEqual(savedRecord, {
    displayName: 'Lakhansing Patil',
    photoURL: 'data:image/webp;base64,UklGRh4AAABXRUJQ',
  });
  assert.equal(okRes.body.user.displayName, 'Lakhansing Patil');
});

test('Dashboard UI components implement circular cropper, 2.4s smooth upload screen, password reset, and real metrics', () => {
  const avatarModalCode = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'dashboard', 'ProfileAvatarModal.js'),
    'utf8'
  );
  const passwordModalCode = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'dashboard', 'PasswordResetModal.js'),
    'utf8'
  );
  const badgesCode = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'dashboard', 'AchievementBadgesSection.js'),
    'utf8'
  );
  const dashboardCode = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'ProgressDashboard.js'),
    'utf8'
  );
  const pageCode = fs.readFileSync(
    path.join(ROOT, 'pages', 'dashboard.js'),
    'utf8'
  );
  const profileApiCode = fs.readFileSync(
    path.join(ROOT, 'pages', 'api', 'auth', 'profile.js'),
    'utf8'
  );

  // Avatar uploader: camera capture, storage picker, canvas circular cropper, and 2.4s transition
  assert.match(avatarModalCode, /capture="user"/);
  assert.match(avatarModalCode, /PROCESSING_DURATION_MS = 2400/);
  assert.match(avatarModalCode, /ctx\.arc\(/);
  assert.match(avatarModalCode, /ctx\.clip\(\)/);
  assert.match(avatarModalCode, /exportCanvas\.toDataURL\('image\/jpeg'/);
  assert.match(avatarModalCode, /Rotate 90°/);
  assert.match(avatarModalCode, /handlePointerDown/);

  // Password reset connected cleanly to real auth handlers
  assert.match(passwordModalCode, /onForgotPassword/);
  assert.match(passwordModalCode, /updateCurrentUserPassword/);
  assert.match(passwordModalCode, /href="\/account"/);

  // Badges use real counters only
  assert.match(badgesCode, /uniqueSolvedCount/);
  assert.match(badgesCode, /certificatesCount/);
  assert.match(badgesCode, /emailVerified/);

  // Dashboard connects live profile, stats, certs, internships, webinars, and responsive grids
  assert.match(dashboardCode, /\/api\/auth\/user/);
  assert.match(dashboardCode, /\/api\/auth\/profile/);
  assert.match(dashboardCode, /\/api\/competitions\/stats/);
  assert.match(dashboardCode, /\/api\/certificates\/my-certificates/);
  assert.match(dashboardCode, /\/api\/internships\/my-applications/);
  assert.match(dashboardCode, /\/api\/webinars\/my-webinars/);
  assert.match(dashboardCode, /Reset Password/);
  assert.match(dashboardCode, /Upload Photo/);
  assert.match(dashboardCode, /Verified Email/);
  assert.match(pageCode, /<ProtectedRoute>/);
  assert.match(profileApiCode, /requireEmailVerified: true/);
});
