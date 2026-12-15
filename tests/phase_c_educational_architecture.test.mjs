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
  REQUIRED_GUIDE_SECTIONS,
  normalizeLearningGuide,
  validateLearningGuide,
  interpretSimulationEvent,
  EDUCATION_GUIDES,
  TOPIC_OVERRIDES,
  getEducationGuide,
  listRegisteredGuideIds,
} from '../lib/education/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

let tmpBuildDir;
let ResultInterpreterBanner;
let LabLearningShell;
let EducationErrorBoundary;
let VisualizerLayout;

function transpileFileToTemp(srcRelPath, outRelPath, importRewrites = {}) {
  const absSrc = path.join(ROOT, srcRelPath);
  let source = fs.readFileSync(absSrc, 'utf8');

  for (const [specifier, replacement] of Object.entries(importRewrites)) {
    source = source.replaceAll(specifier, replacement);
  }

  const transformed = transformSync(source, {
    filename: absSrc,
    jsc: {
      parser: { syntax: 'ecmascript', jsx: true },
      transform: { react: { runtime: 'classic' } },
      target: 'es2022',
    },
    module: { type: 'es6' },
  });

  const absOut = path.join(tmpBuildDir, outRelPath);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });
  fs.writeFileSync(absOut, transformed.code, 'utf8');
  return pathToFileURL(absOut).href;
}

describe('Phase C — Reusable Educational Architecture', () => {
  before(async () => {
    tmpBuildDir = fs.mkdtempSync(path.join(os.tmpdir(), 'algomania-phase-c-'));

    const reactUrl = import.meta.resolve('react');
    const schemaUrl = pathToFileURL(path.join(ROOT, 'lib/education/curriculumSchema.js')).href;
    const catalogUrl = pathToFileURL(path.join(ROOT, 'lib/education/guidesCatalog.js')).href;
    const themeUrl = transpileFileToTemp(
      'context/ThemeContext.js',
      'ThemeContext.mjs',
      {
        'from "react"': `from '${reactUrl}'`,
        "from 'react'": `from '${reactUrl}'`,
      }
    );

    // Lightweight next/link shim for isolated server render testing of VisualizerLayout
    const nextLinkShim = path.join(tmpBuildDir, 'next-link-shim.mjs');
    fs.writeFileSync(
      nextLinkShim,
      `import React from '${reactUrl}'; export default function Link({ href, children, ...rest }) { return React.createElement('a', { href: typeof href === 'string' ? href : '/', ...rest }, children); }\n`,
      'utf8'
    );

    const bannerUrl = transpileFileToTemp(
      'src/components/education/ResultInterpreterBanner.js',
      'ResultInterpreterBanner.mjs',
      {
        "from 'react'": `from '${reactUrl}'`,
        '../../../lib/education/curriculumSchema.js': schemaUrl,
      }
    );

    const shellUrl = transpileFileToTemp(
      'src/components/education/LabLearningShell.js',
      'LabLearningShell.mjs',
      {
        "from 'react'": `from '${reactUrl}'`,
        '../../../lib/education/curriculumSchema.js': schemaUrl,
        '../../../lib/education/guidesCatalog.js': catalogUrl,
        './ResultInterpreterBanner.js': bannerUrl,
      }
    );

    const layoutUrl = transpileFileToTemp(
      'src/components/VisualizerLayout.js',
      'VisualizerLayout.mjs',
      {
        "from 'react'": `from '${reactUrl}'`,
        "from 'next/link'": `from '${pathToFileURL(nextLinkShim).href}'`,
        "from '../../context/ThemeContext'": `from '${themeUrl}'`,
      }
    );

    ({ default: ResultInterpreterBanner } = await import(bannerUrl));
    ({ default: LabLearningShell, EducationErrorBoundary } = await import(shellUrl));
    ({ default: VisualizerLayout } = await import(layoutUrl));
  });

  after(() => {
    if (tmpBuildDir && fs.existsSync(tmpBuildDir)) {
      fs.rmSync(tmpBuildDir, { recursive: true, force: true });
    }
  });

  // ===========================================================================
  // 1. LIB/EDUCATION SCHEMA, CATALOG & VALIDATION
  // ===========================================================================

  test('All registered EDUCATION_GUIDES pass strict schema validation', () => {
    const ids = listRegisteredGuideIds();
    for (const coreId of ['backtracking', 'dp', 'graphs', 'searching', 'sorting', 'strings', 'trees']) {
      assert.ok(ids.includes(coreId), `Missing expected core guide '${coreId}'`);
    }
    assert.equal(REQUIRED_GUIDE_SECTIONS.length, 5);

    for (const id of ids) {
      const validation = validateLearningGuide(EDUCATION_GUIDES[id]);
      assert.equal(
        validation.valid,
        true,
        `Guide '${id}' failed schema validation: ${validation.errors.join('; ')}`
      );

      const resolved = getEducationGuide(id);
      assert.equal(resolved.found, true);
      assert.equal(resolved.guide.isMissingContent, false);
      assert.ok(resolved.guide.quiz.options.length === 4);
    }

    // Topic overrides resolve cleanly with merged hints & maintained structure
    for (const [labId, overrides] of Object.entries(TOPIC_OVERRIDES)) {
      for (const topicId of Object.keys(overrides)) {
        const res = getEducationGuide(labId, topicId);
        assert.equal(res.found, true);
        assert.equal(res.guide.id, `${labId}:${topicId}`);
        assert.equal(res.guide.isMissingContent, false);
      }
    }
  });

  // ===========================================================================
  // 2. COMPONENT RENDERING (REAL JSX VIA REACT-DOM/SERVER)
  // ===========================================================================

  test('ResultInterpreterBanner renders idle, active, warning, and completed simulation events cleanly', () => {
    const idleHtml = renderToStaticMarkup(
      React.createElement(ResultInterpreterBanner, {
        event: null,
        topicLabel: 'Binary Search Trace',
        idleMessage: 'Press Compute Search Trace.',
      })
    );
    assert.match(idleHtml, /data-testid="result-interpreter-banner"/);
    assert.match(idleHtml, /Binary Search Trace/);
    assert.match(idleHtml, /Press Compute Search Trace\./);
    assert.match(idleHtml, /IDLE/);

    const activeHtml = renderToStaticMarkup(
      React.createElement(ResultInterpreterBanner, {
        compact: true,
        topicLabel: 'Quick Sort',
        event: {
          opType: 'swap',
          actionText: 'Swapped index 1 and 3',
          comparisons: 4,
          swaps: 1,
          sortedness: 50,
        },
      })
    );
    assert.match(activeHtml, /Swapped index 1 and 3/);
    assert.match(activeHtml, /4 comparisons · 1 swaps\/writes · 50% sorted/);
    assert.match(activeHtml, /SWAP/);

    const completeHtml = renderToStaticMarkup(
      React.createElement(ResultInterpreterBanner, {
        event: { isMatch: true, explanation: 'Target 42 found at index 4.' },
      })
    );
    assert.match(completeHtml, /Target 42 found at index 4\./);
    assert.match(completeHtml, /MATCH FOUND/);
  });

  test('LabLearningShell renders cleanly collapsed, expanded, standalone, and with wrapped children', () => {
    // Collapsed header (default)
    const collapsedHtml = renderToStaticMarkup(
      React.createElement(LabLearningShell, {
        labId: 'searching',
        topicId: 'interpolation',
      })
    );
    assert.match(collapsedHtml, /data-testid="lab-learning-shell"/);
    assert.match(collapsedHtml, /Interpolation Search: Proportional Position Probe/);
    assert.match(collapsedHtml, /Avg O\(log log n\) · Worst O\(n\)/);
    assert.match(collapsedHtml, /Open Learning Guide/);
    assert.match(collapsedHtml, /aria-expanded="false"/);
    assert.doesNotMatch(collapsedHtml, /role="tablist"/);

    // Expanded with Learn content + live ResultInterpreterBanner strip
    const expandedHtml = renderToStaticMarkup(
      React.createElement(LabLearningShell, {
        labId: 'graphs',
        topicId: 'bellman',
        defaultOpen: true,
        showInterpreter: true,
        interpreterLabel: 'Bellman-Ford Trace',
        event: { opType: 'visit', message: 'Relaxed edge A -> C (weight 2).' },
      })
    );
    assert.match(expandedHtml, /aria-expanded="true"/);
    assert.match(expandedHtml, /Hide Guide/);
    assert.match(expandedHtml, /Bellman-Ford: V−1 Edge Relaxations/);
    assert.match(expandedHtml, /Relaxed edge A -&gt; C \(weight 2\)\./);
    assert.match(expandedHtml, /1 · Introduction &amp; Purpose/);
    assert.match(expandedHtml, /2 · How It Works Internally/);
    assert.match(expandedHtml, /Knowledge Check/);
  });

  // ===========================================================================
  // 3. NO INTERFERENCE WITH SIMULATION STATE
  // ===========================================================================

  test('Strict read-only guarantees: frozen simulation events are never mutated & wrapped controls stay untouched', () => {
    const frozenEvent = Object.freeze({
      opType: 'compare',
      comparisons: 7,
      swaps: 2,
      actionText: 'Comparing [2] and [3]',
      nested: Object.freeze({ a: 1 }),
    });
    const frozenGuide = Object.freeze({
      ...EDUCATION_GUIDES.sorting,
      stepHints: Object.freeze({ ...EDUCATION_GUIDES.sorting.stepHints }),
    });

    assert.doesNotThrow(() => {
      const interpreted = interpretSimulationEvent(frozenEvent, { guide: frozenGuide });
      assert.equal(interpreted.badge, 'COMPARE');
      assert.match(interpreted.detail, /Comparing \[2\] and \[3\]/);

      renderToStaticMarkup(
        React.createElement(ResultInterpreterBanner, {
          event: frozenEvent,
          guide: frozenGuide,
        })
      );
      renderToStaticMarkup(
        React.createElement(LabLearningShell, {
          labId: 'sorting',
          topicId: 'quick',
          defaultOpen: true,
          showInterpreter: true,
          event: frozenEvent,
        })
      );
    });

    // Wrapped lab simulation child renders identically whether companion is collapsed or expanded
    const MockSimChild = () =>
      React.createElement(
        'div',
        { 'data-testid': 'mock-sim-canvas' },
        React.createElement('button', { type: 'button' }, 'Play Simulation'),
        React.createElement('span', null, 'Comparisons: 12')
      );

    const withCollapsed = renderToStaticMarkup(
      React.createElement(
        LabLearningShell,
        { labId: 'sorting', defaultOpen: false },
        React.createElement(MockSimChild)
      )
    );
    const withExpanded = renderToStaticMarkup(
      React.createElement(
        LabLearningShell,
        { labId: 'sorting', defaultOpen: true },
        React.createElement(MockSimChild)
      )
    );

    const expectedChildMarkup = '<div data-testid="mock-sim-canvas"><button type="button">Play Simulation</button><span>Comparisons: 12</span></div>';
    assert.ok(withCollapsed.includes(expectedChildMarkup));
    assert.ok(withExpanded.includes(expectedChildMarkup));

    // Dependency isolation check: lib/education and src/components/education must NOT import engines/auth/payments
    const protectedImportsPattern = /(?:import\s+[^;]*from\s+|require\s*\().*(sortingStudioEngine|kafkaSimulationEngine|brokerSimulationEngine|SearchingModel|AuthContext|razorpay|firebase|mongoose)/;
    const filesToCheck = [
      'lib/education/curriculumSchema.js',
      'lib/education/guidesCatalog.js',
      'src/components/education/ResultInterpreterBanner.js',
      'src/components/education/LabLearningShell.js',
    ];
    for (const rel of filesToCheck) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.doesNotMatch(src, protectedImportsPattern, `${rel} must remain decoupled from engines/auth/payments`);
    }
  });

  // ===========================================================================
  // 4. MISSING-CONTENT & ERROR HANDLING
  // ===========================================================================

  test('Gracefully handles missing guides, null/malformed schemas, invalid quizzes, and component errors', () => {
    // Missing catalog lookup
    const unknown = getEducationGuide('quantum-fourier-unknown', 'none');
    assert.equal(unknown.found, false);
    assert.equal(unknown.guide.isMissingContent, true);

    // Corrupt / partial normalizations never throw
    assert.equal(normalizeLearningGuide(null).isMissingContent, true);
    assert.equal(normalizeLearningGuide(undefined).isMissingContent, true);
    assert.equal(normalizeLearningGuide({ quiz: { question: 'Q?', options: ['A'], correctIndex: 9 } }).quiz, null);
    assert.equal(normalizeLearningGuide({ quiz: { question: 'Q?', options: ['A', 'B'], correctIndex: -1 } }).quiz, null);

    const badValidation = validateLearningGuide({ id: 'partial' });
    assert.equal(badValidation.valid, false);
    assert.ok(badValidation.errors.length >= 3);

    // Event interpreter resilience on null/corrupt objects/primitives
    assert.equal(interpretSimulationEvent(undefined).isIdle, true);
    assert.equal(interpretSimulationEvent('   ').isIdle, true);
    assert.equal(interpretSimulationEvent(42).detail, '42');
    assert.doesNotThrow(() => {
      interpretSimulationEvent({
        get explanation() {
          throw new Error('boom getter');
        },
      });
    });

    // LabLearningShell renders friendly missing-content fallback without throwing
    const missingHtml = renderToStaticMarkup(
      React.createElement(LabLearningShell, {
        labId: 'unauthored-future-lab',
        defaultOpen: true,
      })
    );
    assert.match(missingHtml, /data-testid="missing-guide-fallback"/);
    assert.match(missingHtml, /Curriculum Pending/);
    assert.match(missingHtml, /coming soon/i);

    // LabLearningShell with corrupt custom guide missing valid quiz disables quiz tab cleanly
    const partialCustomHtml = renderToStaticMarkup(
      React.createElement(LabLearningShell, {
        defaultOpen: true,
        guide: {
          id: 'partial-test',
          title: 'Custom Partial Topic',
          introduction: { whatItIs: 'Minimal explanation.' },
          quiz: { question: 'Invalid', options: ['OnlyOne'], correctIndex: 5 },
        },
      })
    );
    assert.match(partialCustomHtml, /Custom Partial Topic/);
    assert.match(partialCustomHtml, /Minimal explanation\./);

    // EducationErrorBoundary catches render errors safely while preserving external simulation children
    const derived = EducationErrorBoundary.getDerivedStateFromError(new Error('bad companion widget'));
    assert.equal(derived.hasError, true);
    assert.equal(derived.errorMessage, 'bad companion widget');

    const boundaryInstance = new EducationErrorBoundary({ children: null });
    boundaryInstance.state = derived;
    const fallbackRendered = renderToStaticMarkup(boundaryInstance.render());
    assert.match(fallbackRendered, /data-testid="education-error-fallback"/);
    assert.match(fallbackRendered, /Interactive lab controls remain active/);
  });

  // ===========================================================================
  // 5. RESPONSIVE BEHAVIOR & VISUALIZER LAYOUT INTEGRATION
  // ===========================================================================

  test('VisualizerLayout preserves backwards compatibility and integrates learningCompanion cleanly', () => {
    // Existing usage without learningCompanion
    const baseHtml = renderToStaticMarkup(
      React.createElement(
        VisualizerLayout,
        { title: 'Legacy Call', category: 'Suite' },
        React.createElement('div', null, 'Canvas Content')
      )
    );
    assert.match(baseHtml, /Legacy Call/);
    assert.match(baseHtml, /Canvas Content/);
    assert.doesNotMatch(baseHtml, /data-testid="lab-learning-shell"/);

    // With learningCompanion
    const integratedHtml = renderToStaticMarkup(
      React.createElement(
        VisualizerLayout,
        {
          title: 'Sorting Lab',
          learningCompanion: React.createElement(LabLearningShell, {
            labId: 'sorting',
            topicId: 'merge',
            defaultOpen: true,
          }),
        },
        React.createElement('div', null, 'Sorting Canvas')
      )
    );
    assert.match(integratedHtml, /Sorting Canvas/);
    assert.match(integratedHtml, /data-testid="lab-learning-shell"/);
    assert.match(integratedHtml, /Merge Sort: Divide, Conquer &amp; Stable Merge/);

    // Assert mobile-safe responsive utilities across companion markup
    assert.match(integratedHtml, /min-w-0/);
    assert.match(integratedHtml, /flex-wrap/);
    assert.match(integratedHtml, /grid-cols-1/);
  });

  // ===========================================================================
  // 6. EXISTING LAB INTEGRATION & NO REGRESSION IN EXISTING CONTROLS
  // ===========================================================================

  test('All integrated labs wire LabLearningShell & ResultInterpreterBanner while preserving existing controls', () => {
    const integrations = [
      {
        file: 'src/pages/SortingVisualizer.js',
        labId: 'sorting',
        requiredControls: ['handleStart', 'handlePause', 'handleResume', 'handleReset', 'Controls', 'PseudocodePanel'],
      },
      {
        file: 'src/components/sorting/SortingStudioPro.js',
        labId: 'sorting',
        requiredControls: ['selectAlgorithm', 'benchmarkAllSortingAlgorithms', 'buildSortingTrace'],
      },
      {
        file: 'src/data-structures/visualizers/SearchingVisualizer.js',
        labId: 'searching',
        requiredControls: ['handleStartSearch', 'handleStepForward', 'handleStepBackward', 'SearchingModel'],
      },
      {
        file: 'src/pages/GraphVisualizer.js',
        labId: 'graphs',
        requiredControls: ['handlePlayToggle', 'handleStepNext', 'handleStepPrev', 'handleReset', 'handleAlgorithmChange'],
      },
      {
        file: 'src/pages/TreeVisualizer.js',
        labId: 'trees',
        requiredControls: ['handleAdd', 'handleResetDefault', 'handleClear', 'handleTraversal'],
      },
      {
        file: 'pages/dynamic-programming.js',
        labId: 'dp',
        requiredControls: ['handleTabSelect', 'handleComputeKnapsack', 'handleComputeCoinChange', 'handleComputeLCS'],
      },
      {
        file: 'pages/strings.js',
        labId: 'strings',
        requiredControls: ['kmpSearch', 'computePiTable', 'handleNextStep'],
      },
      {
        file: 'pages/backtracking.js',
        labId: 'backtracking',
        requiredControls: ['solveNQueens', 'handleNextStep'],
      },
    ];

    for (const entry of integrations) {
      const content = fs.readFileSync(path.join(ROOT, entry.file), 'utf8');
      assert.match(content, /LabLearningShell/, `${entry.file} must integrate LabLearningShell`);
      assert.match(content, new RegExp(`labId=["']${entry.labId}["']`), `${entry.file} must bind labId="${entry.labId}"`);
      if (entry.file !== 'src/components/sorting/SortingStudioPro.js') {
        assert.match(content, /ResultInterpreterBanner/, `${entry.file} must render ResultInterpreterBanner`);
      } else {
        assert.match(content, /showInterpreter/, `${entry.file} must enable showInterpreter`);
      }

      // Guide lookup succeeds for every integrated lab
      assert.equal(getEducationGuide(entry.labId).found, true);

      // Existing lab controls & engines must remain intact
      for (const controlSymbol of entry.requiredControls) {
        assert.ok(
          content.includes(controlSymbol),
          `${entry.file} lost existing control/engine symbol: ${controlSymbol}`
        );
      }
    }
  });
});
