import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { transformSync } from 'next/dist/build/swc/index.js';

import {
  EDUCATION_GUIDES,
  TOPIC_OVERRIDES,
  getEducationGuide,
  listRegisteredGuideIds,
  validatePhaseDGuide,
} from '../lib/education/index.js';
import { LAB_SECTIONS, LAB_LEARNING_GUIDES } from '../lib/kafka/kafkaCatalog.js';
import { MESSAGING_LABS } from '../lib/messaging/messagingLabsCatalog.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

let tmpDir;
let LabLearningShell;
let LearningPanel;

function transpileComponent(relPath, outName, rewrites = {}) {
  const absSrc = path.join(ROOT, relPath);
  let code = fs.readFileSync(absSrc, 'utf8');
  for (const [k, v] of Object.entries(rewrites)) {
    code = code.replaceAll(k, v);
  }
  const transformed = transformSync(code, {
    filename: absSrc,
    jsc: {
      parser: { syntax: 'ecmascript', jsx: true },
      transform: { react: { runtime: 'classic' } },
      target: 'es2022',
    },
    module: { type: 'es6' },
  });
  const outAbs = path.join(tmpDir, outName);
  fs.writeFileSync(outAbs, transformed.code, 'utf8');
  return pathToFileURL(outAbs).href;
}

describe('Phase D — Educational Content, Technical Accuracy & Lab Alignment', () => {
  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'algomania-phase-d-'));
    const reactUrl = import.meta.resolve('react');
    const schemaUrl = pathToFileURL(path.join(ROOT, 'lib/education/curriculumSchema.js')).href;
    const catalogUrl = pathToFileURL(path.join(ROOT, 'lib/education/guidesCatalog.js')).href;
    const kafkaCatalogUrl = pathToFileURL(path.join(ROOT, 'lib/kafka/kafkaCatalog.js')).href;

    const bannerUrl = transpileComponent(
      'src/components/education/ResultInterpreterBanner.js',
      'ResultInterpreterBanner.mjs',
      {
        "from 'react'": `from '${reactUrl}'`,
        '../../../lib/education/curriculumSchema.js': schemaUrl,
      }
    );

    const shellUrl = transpileComponent(
      'src/components/education/LabLearningShell.js',
      'LabLearningShell.mjs',
      {
        "from 'react'": `from '${reactUrl}'`,
        '../../../lib/education/curriculumSchema.js': schemaUrl,
        '../../../lib/education/guidesCatalog.js': catalogUrl,
        './ResultInterpreterBanner.js': bannerUrl,
      }
    );

    const kafkaPanelUrl = transpileComponent(
      'src/components/kafka/LearningPanel.js',
      'LearningPanel.mjs',
      {
        "from 'react'": `from '${reactUrl}'`,
        '../../../lib/kafka/kafkaCatalog': kafkaCatalogUrl,
      }
    );

    ({ default: LabLearningShell } = await import(shellUrl));
    ({ default: LearningPanel } = await import(kafkaPanelUrl));
  });

  after(() => {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  // ===========================================================================
  // 1. COMPLETE COVERAGE & PHASE D SCHEMA VALIDATION
  // ===========================================================================

  test('All 15 algorithm, data structure, and Redis conceptual guides satisfy strict Phase D completeness', () => {
    const expectedIds = [
      'backtracking',
      'compare',
      'dp',
      'graphs',
      'hash-table',
      'heap',
      'linked-list',
      'queue',
      'redis',
      'routelab',
      'searching',
      'sorting',
      'stack',
      'strings',
      'trees',
    ];
    assert.deepEqual(listRegisteredGuideIds().sort(), expectedIds);

    for (const id of expectedIds) {
      const check = validatePhaseDGuide(EDUCATION_GUIDES[id]);
      assert.equal(
        check.valid,
        true,
        `Guide "${id}" failed Phase D checks: ${check.errors.join('; ')}`
      );
      const res = getEducationGuide(id);
      assert.equal(res.found, true);
      assert.ok(res.guide.theory.architecture.length > 5);
      assert.ok(res.guide.walkthrough.expectedOutput.length > 5);
      assert.ok(res.guide.controlGuides.length >= 1);
    }

    // All topic overrides merge cleanly without losing Phase D completeness
    for (const [labId, overrides] of Object.entries(TOPIC_OVERRIDES)) {
      for (const topicId of Object.keys(overrides)) {
        const res = getEducationGuide(labId, topicId);
        assert.equal(res.found, true);
        assert.equal(res.guide.isMissingContent, false);
        assert.ok(res.guide.title.length > 5);
      }
    }
  });

  // ===========================================================================
  // 2. TECHNICAL ACCURACY & REDIS ACTUAL SCOPE DISCLOSURE
  // ===========================================================================

  test('Technical accuracy: searching bounds, BST scope, KMP/N-Queens disclosures, Compare caveat, and Redis actual scope', () => {
    // Searching / Interpolation complexity accuracy
    const interp = getEducationGuide('searching', 'interpolation').guide;
    assert.match(interp.complexityHint, /Avg O\(log log n\)/);
    assert.match(interp.complexityHint, /Worst O\(n\)/);
    assert.match(interp.theory.mechanics, /arr\[high\] === arr\[low\]/);

    // Trees honestly state unbalanced BST + no AVL claim
    const treesGuide = getEducationGuide('trees').guide;
    assert.match(treesGuide.simulationNote, /unbalanced BST/i);
    assert.match(treesGuide.simulationNote, /no AVL/i);

    // Strings & Backtracking honestly state KMP-only and N-Queens-only
    const stringsGuide = getEducationGuide('strings').guide;
    assert.match(stringsGuide.simulationNote, /Rabin-Karp is not implemented/i);
    const backGuide = getEducationGuide('backtracking').guide;
    assert.match(backGuide.simulationNote, /Sudoku is not implemented/i);

    // Compare lab distinguishes visual animation delay from raw CPU latency
    const compareGuide = getEducationGuide('compare').guide;
    assert.match(compareGuide.simulationNote, /visual playback duration|animation/i);

    // Redis actual existing implementation & scope verification:
    // No /labs/redis page exists in repo; guide discloses this explicitly without false claims
    assert.equal(fs.existsSync(path.join(ROOT, 'pages', 'labs', 'redis.js')), false);
    const redisGuide = getEducationGuide('redis').guide;
    assert.match(redisGuide.simulationNote, /does NOT currently include an interactive `\/labs\/redis`/i);
    assert.match(redisGuide.theory.mechanics, /Sorted Sets|TTL|allkeys-lru/i);
    assert.match(redisGuide.theory.architecture, /Cache Miss/i);
  });

  // ===========================================================================
  // 3. KAFKA & MESSAGE BROKER CURRICULUM COMPLETENESS + INTERNALS
  // ===========================================================================

  test('Kafka and Message Broker catalogs cover all labs cleanly with Zero-Copy, Sequential Disk I/O, Retention & Simulation disclosures', () => {
    assert.equal(LAB_SECTIONS.length, 11);
    for (const sec of LAB_SECTIONS) {
      const guide = LAB_LEARNING_GUIDES[sec.id];
      assert.ok(guide, `Missing Kafka guide for section ${sec.id}`);
      assert.ok(guide.whatWeBuild && guide.whatHappens && guide.experimentHint && guide.failureHint && guide.technicalDetails);
      assert.ok(guide.quiz && Array.isArray(guide.quiz.options) && guide.quiz.options.length === 3);
      assert.ok(guide.quiz.correctIndex >= 0 && guide.quiz.correctIndex < guide.quiz.options.length);
    }

    // Verify Zero-Copy, Sequential Disk I/O, Page Cache, Log Compaction, and Redis Streams vs Kafka comparisons
    assert.match(LAB_LEARNING_GUIDES.studio.technicalDetails, /Zero-Copy/i);
    assert.match(LAB_LEARNING_GUIDES.studio.technicalDetails, /Sequential Disk I\/O/i);
    assert.match(LAB_LEARNING_GUIDES.studio.technicalDetails, /Page Cache/i);
    assert.match(LAB_LEARNING_GUIDES.studio.technicalDetails, /no live Kafka broker/i);
    assert.match(LAB_LEARNING_GUIDES['lab-04'].technicalDetails, /Redis Streams/i);
    assert.match(LAB_LEARNING_GUIDES['lab-10'].technicalDetails, /cleanup\.policy=compact/i);

    // Message Broker 12 labs all complete
    assert.equal(MESSAGING_LABS.length, 12);
    for (const lab of MESSAGING_LABS) {
      assert.ok(lab.learningGuide?.overview);
      assert.ok(lab.learningGuide?.conceptArchitecture);
      assert.ok(lab.learningGuide?.internals);
      assert.ok(lab.learningGuide?.realWorldUseCase);
      assert.ok(Array.isArray(lab.learningGuide?.commonMistakes) && lab.learningGuide.commonMistakes.length >= 2);
      assert.ok(lab.learningGuide?.quiz?.options?.length === 4);
    }
  });

  // ===========================================================================
  // 4. CONTEXTUAL GUIDANCE MATCHES ACTUAL RENDERED CONTROLS & INITIAL DEMOS
  // ===========================================================================

  test('Contextual guidance and worked examples match real source controls & initial values', () => {
    const checks = [
      {
        labId: 'linked-list',
        file: 'src/data-structures/visualizers/LinkedListVisualizer.js',
        mustExistInSource: ['+ Insert Head', '+ Insert Tail', '- Delete Head', '- Delete Tail', 'Traverse', '12, 24, 36, 48'],
        mustNotClaim: ['insertAtIndex', 'Search Node Button'],
      },
      {
        labId: 'stack',
        file: 'src/data-structures/visualizers/StackVisualizer.js',
        mustExistInSource: ['18, 42, 65, 88', 'Push', 'Pop', 'Peek'],
      },
      {
        labId: 'queue',
        file: 'src/data-structures/visualizers/QueueVisualizer.js',
        mustExistInSource: ['Enqueue', 'Dequeue', '8 FIXED SLOTS'],
      },
      {
        labId: 'heap',
        file: 'src/data-structures/visualizers/HeapVisualizer.js',
        mustExistInSource: ['Insert (Sift-Up)', 'Extract Root', 'Build Sample', '90, 75, 80, 50, 65, 45, 70'],
      },
      {
        labId: 'hash-table',
        file: 'src/data-structures/visualizers/HashTableVisualizer.js',
        mustExistInSource: ['Chaining', 'Linear Probe', 'Store Pair (Hash & Insert)', 'TOMBSTONE', 'alpha'],
      },
      {
        labId: 'routelab',
        file: 'pages/graphs/route-lab.js',
        mustExistInSource: ['Starting Hub', 'Destination Hub', 'Find Optimal Route', 'Seattle', 'NYC'],
      },
    ];

    for (const c of checks) {
      const src = fs.readFileSync(path.join(ROOT, c.file), 'utf8');
      for (const token of c.mustExistInSource) {
        assert.ok(src.includes(token), `Source ${c.file} missing expected token: ${token}`);
      }
      const guide = getEducationGuide(c.labId).guide;
      const serialized = JSON.stringify(guide);
      if (c.mustNotClaim) {
        for (const forbidden of c.mustNotClaim) {
          assert.equal(serialized.includes(forbidden), false, `${c.labId} guide must not reference unrendered "${forbidden}"`);
        }
      }
    }
  });

  // ===========================================================================
  // 5. ALL REMAINING LABS WIRED & MOBILE/DESKTOP RENDERING VERIFIED
  // ===========================================================================

  test('All remaining Data Structure, Route Lab, Compare, Kafka, and Messaging pages integrate companions cleanly', () => {
    const remainingFiles = [
      { file: 'pages/graphs/route-lab.js', pattern: /LabLearningShell.*labId="routelab"/ },
      { file: 'pages/compare.js', pattern: /LabLearningShell.*labId="compare"/ },
      { file: 'src/data-structures/visualizers/StackVisualizer.js', pattern: /LabLearningShell.*labId="stack"/ },
      { file: 'src/data-structures/visualizers/QueueVisualizer.js', pattern: /LabLearningShell.*labId="queue"/ },
      { file: 'src/data-structures/visualizers/LinkedListVisualizer.js', pattern: /LabLearningShell.*labId="linked-list"/ },
      { file: 'src/data-structures/visualizers/HeapVisualizer.js', pattern: /LabLearningShell.*labId="heap"/ },
      { file: 'src/data-structures/visualizers/HashTableVisualizer.js', pattern: /LabLearningShell.*labId="hash-table"/ },
      { file: 'src/components/kafka/KafkaLabDashboard.js', pattern: /ResultInterpreterBanner/ },
      { file: 'src/components/kafka/labs/LabBrokersSection.js', pattern: /<LabLearningShell[\s\S]*?labId="redis"/ },
      { file: 'src/components/messaging/MessageBrokerLabDashboard.js', pattern: /ResultInterpreterBanner/ },
    ];

    for (const item of remainingFiles) {
      const content = fs.readFileSync(path.join(ROOT, item.file), 'utf8');
      assert.match(content, item.pattern, `${item.file} missing expected educational wiring`);
      assert.match(content, /ResultInterpreterBanner|showInterpreter/, `${item.file} must wire ResultInterpreterBanner or showInterpreter`);
    }

    // Real JSX responsive render across representative Phase D guides + Kafka LearningPanel
    for (const id of ['redis', 'stack', 'queue', 'linked-list', 'heap', 'hash-table', 'routelab', 'compare']) {
      const html = renderToStaticMarkup(
        React.createElement(LabLearningShell, { labId: id, defaultOpen: true, showInterpreter: true })
      );
      assert.match(html, /data-testid="lab-learning-shell"/);
      assert.match(html, /Architecture \/ Data Flow/);
      assert.match(html, /grid-cols-1/);
      assert.match(html, /flex-wrap/);
      assert.match(html, /min-w-0/);
    }

    const kafkaPanelHtml = renderToStaticMarkup(
      React.createElement(LearningPanel, { activeSectionId: 'studio' })
    );
    assert.match(kafkaPanelHtml, /How Events Flow Through Kafka/);
    assert.match(kafkaPanelHtml, /Knowledge Check/);
  });
});
