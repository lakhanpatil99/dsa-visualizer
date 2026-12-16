import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { ALGORITHMS } from '../src/engine/AlgorithmRegistry.js';
import { GLOBAL_SEARCH_ITEMS } from '../lib/search/catalogSearch.js';
import {
  listRegisteredGuideIds,
  getEducationGuide,
  validatePhaseDGuide,
} from '../lib/education/index.js';
import { LAB_SECTIONS, LAB_LEARNING_GUIDES } from '../lib/kafka/kafkaCatalog.js';
import { MESSAGING_LABS } from '../lib/messaging/messagingLabsCatalog.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function resolveNextPageFile(routePath) {
  const clean = routePath.split('?')[0].replace(/\/$/, '') || '/index';
  const candidateA = path.join(ROOT, 'pages', `${clean}.js`);
  const candidateB = path.join(ROOT, 'pages', clean, 'index.js');
  return fs.existsSync(candidateA) || fs.existsSync(candidateB);
}

describe('Phase E — Complete Regression & Production Readiness Verification', () => {
  test('Zero unauthorized modifications exist in protected backend, auth, payment, certificate, webinar, or dashboard files', () => {
    const modifiedFiles = execFileSync('git', ['diff', '--name-only', 'HEAD'], {
      cwd: ROOT,
      encoding: 'utf8',
    })
      .split(/\r?\n/)
      .map((f) => f.trim())
      .filter(Boolean);

    const forbiddenPrefixes = [
      'pages/api/',
      'models/',
      'lib/auth.js',
      'lib/firebase',
      'lib/payments/',
      'lib/certificates/',
      'lib/webinars/webinarService.js',
      'lib/webinars/webinarConfig.js',
      'lib/internships/',
      'lib/competitions/',
      'lib/dbConnect.js',
      'lib/mongodb.js',
      'src/contexts/',
      'src/components/payments/',
      'src/components/certificates/',
      'src/components/webinars/',
      'src/components/ProtectedRoute.js',
      'src/components/ProtectedFeature.js',
      'src/components/SaveProgressButton.js',
      'pages/login.js',
      'pages/register.js',
      'pages/certificates/',
      'pages/webinars/',
      'pages/internships/',
      'pages/admin/',
      'pages/system-design-notes.js',
      'pages/index.js',
    ];

    // Dashboard & Account Settings pages must preserve ProtectedRoute security wrappers
    const dashboardPageSrc = fs.readFileSync(path.join(ROOT, 'pages/dashboard.js'), 'utf8');
    const accountPageSrc = fs.readFileSync(path.join(ROOT, 'pages/account.js'), 'utf8');
    const progressDashboardSrc = fs.readFileSync(path.join(ROOT, 'src/components/ProgressDashboard.js'), 'utf8');
    const authServiceSrc = fs.readFileSync(path.join(ROOT, 'lib/authService.js'), 'utf8');
    assert.match(dashboardPageSrc, /<ProtectedRoute>/);
    assert.match(accountPageSrc, /<ProtectedRoute>/);
    assert.match(progressDashboardSrc, /<ProtectedFeature>/);
    assert.match(authServiceSrc, /export async function requestPasswordReset/);
    assert.match(authServiceSrc, /export async function registerWithEmailPassword/);
    assert.match(authServiceSrc, /export async function syncUserWithBackend/);

    for (const file of modifiedFiles) {
      for (const prefix of forbiddenPrefixes) {
        assert.equal(
          file.startsWith(prefix),
          false,
          `Protected file modified unexpectedly: ${file} (matches ${prefix})`
        );
      }
    }

    // Verify Navbar.js source preserves the 3 Phase B curriculum badge updates and omits unsupported claims,
    // independent of whether those updates are staged, committed, or uncommitted.
    const navbarSource = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.js'), 'utf8');
    assert.match(
      navbarSource,
      /label:\s*'Tree Structures',\s*href:\s*'\/trees',\s*badge:\s*'BST & Traversals'/
    );
    assert.match(
      navbarSource,
      /label:\s*'String Matching',\s*href:\s*'\/strings',\s*badge:\s*'KMP Pattern Search'/
    );
    assert.match(
      navbarSource,
      /label:\s*'Backtracking Lab',\s*href:\s*'\/backtracking',\s*badge:\s*'N-Queens Solver'/
    );
    assert.doesNotMatch(navbarSource, /\b(AVL|Rabin-Karp|Sudoku)\b/);

    // Ensure Navbar.js preserves core Dashboard, Workspace, and Sign Out contracts
    assert.match(navbarSource, /href="\/dashboard"/);
    assert.match(navbarSource, /href="\/app"/);
    assert.match(navbarSource, /onClick=\{logout\}/);
    assert.match(navbarSource, /Sign Out/);
  });

  test('Every route in AlgorithmRegistry and GLOBAL_SEARCH_ITEMS resolves to a concrete Next.js page', () => {
    for (const algo of ALGORITHMS) {
      assert.equal(
        resolveNextPageFile(algo.route),
        true,
        `AlgorithmRegistry route missing Next.js page: ${algo.route}`
      );
    }

    for (const item of GLOBAL_SEARCH_ITEMS) {
      if (typeof item.route === 'string' && item.route.startsWith('/')) {
        assert.equal(
          resolveNextPageFile(item.route),
          true,
          `GLOBAL_SEARCH_ITEMS route missing Next.js page: ${item.route}`
        );
      }
    }
  });

  test('Protected API endpoints, progress synchronization, certificates, payments, webinars & dashboards remain intact', () => {
    const criticalFiles = [
      'pages/api/auth/progress.js',
      'pages/api/auth/login.js',
      'pages/api/auth/register.js',
      'pages/api/auth/sync-user.js',
      'pages/api/pay/create-order.js',
      'pages/api/pay/verify.js',
      'pages/api/pay/webhook.js',
      'pages/api/webinars/create-order.js',
      'pages/api/webinars/verify-payment.js',
      'pages/api/webinars/webhook.js',
      'pages/api/certificates/verify/[id].js',
      'pages/api/certificates/download/[id].js',
      'pages/dashboard.js',
      'src/components/SaveProgressButton.js',
      'src/components/ProgressDashboard.js',
      'pages/certificates/verify/[certificateId].js',
      'pages/webinars/index.js',
      'pages/system-design-notes.js',
    ];

    for (const rel of criticalFiles) {
      assert.equal(fs.existsSync(path.join(ROOT, rel)), true, `Critical system file missing: ${rel}`);
    }

    const progressApi = fs.readFileSync(path.join(ROOT, 'pages/api/auth/progress.js'), 'utf8');
    assert.match(progressApi, /withAuth/);
    assert.match(progressApi, /\['sorting', 'data-structures', 'trees', 'graphs'\]/);
  });

  test('All labs, educational catalogs, and responsive layout classes pass production readiness invariants', () => {
    // All 15 guides complete & pass Phase D schema
    const ids = listRegisteredGuideIds();
    assert.equal(ids.length, 15);
    for (const id of ids) {
      const { guide, found } = getEducationGuide(id);
      assert.equal(found, true);
      assert.equal(validatePhaseDGuide(guide).valid, true);
    }

    // All 11 Kafka sections + 12 Messaging labs complete
    assert.equal(LAB_SECTIONS.length, 11);
    assert.ok(LAB_SECTIONS.every((s) => Boolean(LAB_LEARNING_GUIDES[s.id]?.quiz)));
    assert.equal(MESSAGING_LABS.length, 12);
    assert.ok(MESSAGING_LABS.every((l) => Boolean(l.learningGuide?.quiz)));

    // Responsive utilities verified on shared layouts & dashboards
    const responsiveFiles = [
      'src/components/VisualizerLayout.js',
      'src/components/education/LabLearningShell.js',
      'src/components/education/ResultInterpreterBanner.js',
      'src/components/kafka/KafkaLabDashboard.js',
      'src/components/kafka/LearningPanel.js',
      'src/components/messaging/MessageBrokerLabDashboard.js',
      'src/components/messaging/LabLearningExperience.js',
      'src/components/sorting/SortingStudioPro.js',
    ];
    for (const rel of responsiveFiles) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.match(src, /sm:|md:|lg:|xl:/, `${rel} missing responsive breakpoint classes`);
      assert.match(src, /grid-cols-1|flex-col|flex-wrap/, `${rel} missing mobile stacking/wrapping classes`);
    }
  });
});
