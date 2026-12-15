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

  // Password reset modal has ONLY one primary Send Reset Link action (no duplicate inline Change Now form)
  assert.match(passwordModalCode, /onForgotPassword/);
  assert.match(passwordModalCode, /Send Reset Link/);
  assert.match(passwordModalCode, /aria-label="Close password reset dialog"/);
  assert.doesNotMatch(passwordModalCode, /Change Now/);
  assert.doesNotMatch(passwordModalCode, /updateCurrentUserPassword/);
  assert.doesNotMatch(passwordModalCode, /Update Password Immediately/);

  // Account Settings removes duplicate password form cleanly
  const accountCode = fs.readFileSync(path.join(ROOT, 'pages', 'account.js'), 'utf8');
  assert.doesNotMatch(accountCode, /Security Credentials/);
  assert.doesNotMatch(accountCode, /Change Password/);
  assert.match(accountCode, /<ProtectedRoute>/);
  assert.match(accountCode, /Update Name/);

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
  assert.match(dashboardCode, /title="Verified email"/);
  assert.match(dashboardCode, /aria-label="Verified email"/);
  assert.doesNotMatch(dashboardCode, /Email Auth|Google Auth/);
  assert.match(dashboardCode, /algomania_dash_cache_v1:/);
  assert.match(dashboardCode, /initialUidFetchedRef/);
  assert.doesNotMatch(dashboardCode, /Synchronizing learner identity/);
  assert.match(pageCode, /<ProtectedRoute>/);
  assert.match(profileApiCode, /requireEmailVerified: true/);
});

test('ProgressService deduplicates concurrent reads and invalidates cache after saveProgress', async () => {
  const { default: ProgressService } = await import('../src/services/progressService.js');
  const originalFetch = globalThis.fetch;
  let getCalls = 0;

  try {
    globalThis.fetch = async (url, init) => {
      if (!init || init.method === 'GET') {
        getCalls += 1;
        await new Promise((r) => setTimeout(r, 15));
        return {
          ok: true,
          async json() {
            return {
              success: true,
              progress: [
                { algorithmType: 'sorting', algorithmName: 'Bubble Sort', completionStatus: 'completed', timeSpent: 12 },
              ],
            };
          },
        };
      }
      return {
        ok: true,
        async json() {
          return { success: true, progressId: 'p1', progress: {} };
        },
      };
    };

    const svc = new ProgressService('mock-token');
    const [summary, listRes] = await Promise.all([
      svc.getProgressSummary(),
      svc.fetchProgress(),
    ]);

    assert.equal(getCalls, 1, 'Expected concurrent getProgressSummary + fetchProgress to issue 1 GET call');
    assert.equal(summary.completed, 1);
    assert.equal(listRes.progress.length, 1);

    // Second read within 5s reuses cached response cleanly
    await svc.fetchProgress();
    assert.equal(getCalls, 1);

    // Saving progress clears cache so next read fetches fresh state
    await svc.saveProgress({ algorithmType: 'sorting', algorithmName: 'Merge Sort', completionStatus: 'completed' });
    await svc.fetchProgress();
    assert.equal(getCalls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Navbar Sign Out button, Dashboard responsive breakpoints, and 6 SVG badge icons pass UI invariants', () => {
  const navbarCode = fs.readFileSync(path.join(ROOT, 'src', 'components', 'Navbar.js'), 'utf8');
  const badgesCode = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'dashboard', 'AchievementBadgesSection.js'),
    'utf8'
  );
  const dashboardCode = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'ProgressDashboard.js'),
    'utf8'
  );
  const pageCode = fs.readFileSync(path.join(ROOT, 'pages', 'dashboard.js'), 'utf8');

  // Desktop & Mobile Navbar Sign Out presentation + responsive drawer safety
  assert.match(navbarCode, /aria-label="Sign out of your AlgoMania account"/);
  assert.match(navbarCode, /onClick=\{logout\}/);
  assert.match(navbarCode, /min-h-\[44px\].*Sign Out/s);
  assert.match(navbarCode, /grid-cols-2 xs:grid-cols-4/);
  assert.match(navbarCode, /max-h-\[calc\(100dvh-4\.25rem\)\]/);

  // All 6 new SVG badge files & locked grayscale styling intact
  for (const file of [
    '/badges/01-verified-identity.svg',
    '/badges/02-lab-explorer.svg',
    '/badges/03-bronze-flame.svg',
    '/badges/04-silver-contender.svg',
    '/badges/05-gold-master.svg',
    '/badges/06-certified-scholar.svg',
  ]) {
    assert.ok(badgesCode.includes(file), `Missing badge asset reference: ${file}`);
  }
  assert.match(badgesCode, /width="48"/);
  assert.match(badgesCode, /height="48"/);
  assert.match(badgesCode, /grayscale\(1\) opacity\(\.45\)/);

  // Responsive overflow, tabular numerals, and reduced-motion discipline on Dashboard
  assert.match(pageCode, /overflow-x-clip/);
  assert.match(dashboardCode, /tabular-nums/);
  assert.match(dashboardCode, /motion-reduce:transform-none/);
  assert.match(dashboardCode, /grid-cols-2 sm:grid-cols-4 lg:grid-cols-2/);
});
