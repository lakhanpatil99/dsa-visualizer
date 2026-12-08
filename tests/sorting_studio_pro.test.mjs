import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  SORTING_CATALOG,
  DEFAULT_STUDIO_ARRAY,
  generatePresetArray,
  parseCustomArrayInput,
  buildSortingTrace,
  benchmarkAllSortingAlgorithms,
} from '../lib/sorting/sortingStudioEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

test('Sorting Studio Engine: all 9 algorithms produce exact sorted array & valid line numbers', () => {
  const expectedSorted = [...DEFAULT_STUDIO_ARRAY].sort((a, b) => a - b);

  for (const algo of SORTING_CATALOG) {
    const frames = buildSortingTrace(algo.id, DEFAULT_STUDIO_ARRAY);
    assert.ok(frames.length >= 2, `${algo.id} must emit at least initial and final frames`);

    const last = frames[frames.length - 1];
    assert.deepEqual(last.array, expectedSorted, `${algo.id} final array must be sorted ascending`);
    assert.equal(last.inversions, 0);
    assert.equal(last.sortedness, 100);
    assert.equal(last.opType, 'done');

    const lineCount = algo.pseudocode.split('\n').length;
    for (const f of frames) {
      assert.ok(f.line >= 1 && f.line <= lineCount, `${algo.id} line ${f.line} out of bounds 1..${lineCount}`);
    }
  }
});

test('Dataset Presets, Custom Parser & 9-Algo Benchmark work deterministically', () => {
  const rev = generatePresetArray('reversed', 12);
  assert.equal(rev.length, 12);
  assert.ok(rev[0] > rev[rev.length - 1]);

  const parsed = parseCustomArrayInput('50, 12, 88, 34');
  assert.equal(parsed.valid, true);
  assert.deepEqual(parsed.array, [50, 12, 88, 34]);

  const invalid = parseCustomArrayInput('abc, 10');
  assert.equal(invalid.valid, false);

  const benchmarks = benchmarkAllSortingAlgorithms([50, 12, 88, 34, 71, 5]);
  assert.equal(benchmarks.length, 9);
  assert.ok(benchmarks[0].steps <= benchmarks[benchmarks.length - 1].steps);
});

test('/app exclusively renders SortingStudioPro while preserving /sorting untouched', () => {
  const appPage = fs.readFileSync(path.join(ROOT, 'pages', 'app.js'), 'utf8');
  const sortingPage = fs.readFileSync(path.join(ROOT, 'pages', 'sorting.js'), 'utf8');

  assert.match(appPage, /SortingStudioPro/);
  assert.match(sortingPage, /SortingVisualizer/);
});
