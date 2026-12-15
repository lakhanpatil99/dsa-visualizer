import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SearchingModel } from '../src/data-structures/models/SearchingModel.js';
import { SearchingAlgorithms } from '../src/algorithms/searching/searching.js';

import { bubbleSort } from '../src/algorithms/sorting/bubbleSort.js';
import { selectionSort } from '../src/algorithms/sorting/selectionSort.js';
import { insertionSort } from '../src/algorithms/sorting/insertionSort.js';
import { quickSort } from '../src/algorithms/sorting/quickSort.js';
import { mergeSort } from '../src/algorithms/sorting/mergeSort.js';
import { heapSort } from '../src/algorithms/sorting/heapSort.js';
import { countingSort } from '../src/algorithms/sorting/countingSort.js';
import { radixSort } from '../src/algorithms/sorting/radixSort.js';
import { shellSort } from '../src/algorithms/sorting/shellSort.js';

import {
  SORTING_CATALOG,
  buildSortingTrace,
} from '../lib/sorting/sortingStudioEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function referenceSorted(arr) {
  return [...arr].sort((a, b) => a - b);
}

function referenceLinearContains(arr, target) {
  return arr.includes(target);
}

async function runLegacyWithSortingVisualizerRules(sortFn, input) {
  let comparisons = 0;
  let swaps = 0;
  let prevStep = 0;
  let monotonic = true;
  const steps = [];

  const result = await sortFn(
    [...input],
    async (arrSnapshot, currIdx, compIdx, pivIdx, step, isSwap) => {
      if (step <= prevStep) monotonic = false;
      prevStep = step;
      steps.push(step);

      if (isSwap) {
        swaps += 1;
      } else if (currIdx !== -1 && compIdx !== -1) {
        comparisons += 1;
      }
    },
    0 // zero delay for fast deterministic test execution
  );

  return {
    result,
    comparisons,
    swaps,
    totalSteps: prevStep,
    monotonic,
    callbackCount: steps.length,
    steps,
  };
}

// =============================================================================
// CATEGORY A — SEARCHING ALGORITHMS (ISSUES A1 & A2)
// =============================================================================

test('Issue A1 Regression: SearchingModel.jumpSearch terminates cleanly and matches oracle across all boundary cases', () => {
  const edgeArrays = [
    [],
    [10],
    [10, 20],
    [10, 20, 30], // n < jumpSize^2 variants and non-divisible block lengths
    [5, 10, 15, 20, 25],
    [8, 15, 23, 34, 42, 56, 67, 78, 89, 95], // default SearchingVisualizer array (previously hung on target 42)
    [1, 2, 2, 2, 3, 4, 4, 9, 10, 11, 15], // duplicates + non-divisible by floor(sqrt(11))=3
    [-50, -20, -5, 0, 12, 99, 500],
  ];

  for (const arr of edgeArrays) {
    const model = new SearchingModel(arr);
    const probes = [
      -1000,
      arr[0],
      arr[arr.length - 1],
      arr[Math.floor(arr.length / 2)],
      2,
      42,
      95,
      9999,
    ].filter((v) => v !== undefined);
    if (arr.length === 0) probes.push(42);

    for (const target of probes) {
      const res = model.jumpSearch(target);
      assert.equal(res.success, true, `Failed on arr=[${arr}] target=${target}`);
      const expectedExists = referenceLinearContains(arr, target);
      assert.equal(res.found, expectedExists, `Membership mismatch for target=${target} in [${arr}]`);
      if (expectedExists) {
        assert.ok(res.index >= 0 && res.index < arr.length);
        assert.equal(arr[res.index], target);
      } else {
        assert.equal(res.index, -1);
      }
      assert.ok(res.trace.length >= 1, 'Trace must record at least one step');
    }
  }

  // Large array termination & accuracy check (n = 2000)
  const largeArr = Array.from({ length: 2000 }, (_, i) => i * 3 - 500);
  const largeModel = new SearchingModel(largeArr);
  assert.equal(largeModel.jumpSearch(-500).index, 0);
  assert.equal(largeModel.jumpSearch(largeArr[1999]).index, 1999);
  assert.equal(largeModel.jumpSearch(largeArr[1234]).index, 1234);
  assert.equal(largeModel.jumpSearch(largeArr[1234] + 1).found, false);

  // Unsorted input & invalid target validation
  const unsorted = new SearchingModel([30, 10, 20]);
  assert.equal(unsorted.jumpSearch(10).error, 'UNSORTED_ARRAY');
  assert.equal(new SearchingModel([1, 2, 3]).jumpSearch('not-a-number').error, 'INVALID_INPUT');
});

test('Issue A2 Regression: SearchingModel.interpolationSearch prevents division by zero and handles uniform & extreme arrays', () => {
  // Original bug reproduction: uniform array where arr[low] === arr[high]
  const uniform = new SearchingModel([5, 5, 5, 5]);
  const hitUniform = uniform.interpolationSearch(5);
  assert.equal(hitUniform.success, true);
  assert.equal(hitUniform.found, true);
  assert.equal(Number.isNaN(hitUniform.index), false);
  assert.equal([5, 5, 5, 5][hitUniform.index], 5);

  const missBelow = uniform.interpolationSearch(3);
  assert.equal(missBelow.found, false);
  assert.equal(missBelow.index, -1);

  const missAbove = uniform.interpolationSearch(7);
  assert.equal(missAbove.found, false);
  assert.equal(missAbove.index, -1);

  // Sub-range with equal endpoints inside larger array: [1, 5, 5, 5, 5, 100]
  const partialUniform = new SearchingModel([1, 5, 5, 5, 5, 100]);
  const hitPartial = partialUniform.interpolationSearch(5);
  assert.equal(hitPartial.found, true);
  assert.equal([1, 5, 5, 5, 5, 100][hitPartial.index], 5);
  assert.equal(partialUniform.interpolationSearch(6).found, false);

  // Empty, single-element, negatives, large numbers, boundaries
  assert.equal(new SearchingModel([]).interpolationSearch(10).found, false);
  assert.equal(new SearchingModel([42]).interpolationSearch(42).index, 0);
  assert.equal(new SearchingModel([42]).interpolationSearch(10).found, false);

  const negAndLarge = [-1000000, -50, -10, 0, 25, 1000000, 5000000];
  const mNeg = new SearchingModel(negAndLarge);
  for (const t of [-2000000, -1000000, -10, 0, 25, 5000000, 9999999]) {
    const r = mNeg.interpolationSearch(t);
    const exists = referenceLinearContains(negAndLarge, t);
    assert.equal(r.found, exists);
    if (exists) assert.equal(negAndLarge[r.index], t);
    assert.ok(r.trace.every((st) => st.index === -1 || Number.isInteger(st.index)));
  }

  // Unsorted rejection
  assert.equal(new SearchingModel([10, 5, 20]).interpolationSearch(5).error, 'UNSORTED_ARRAY');
});

test('Issues A1 & A2: Legacy SearchingAlgorithms fixes & SearchingVisualizer Interpolation badge contract', () => {
  const legacy = new SearchingAlgorithms();
  legacy.setArray([5, 5, 5, 5]);
  const interpHit = legacy.interpolationSearch(5);
  assert.equal(interpHit[interpHit.length - 1].found, true);
  assert.equal(Number.isNaN(interpHit[0].currentIndex), false);

  legacy.setArray([1, 5, 5, 5, 100]);
  assert.equal(legacy.interpolationSearch(6).pop().found, false);

  legacy.setArray([]);
  assert.equal(legacy.jumpSearch(10).length, 0);

  legacy.setArray([8, 15, 23, 34, 42, 56, 67, 78, 89, 95]);
  const jumpTrace = legacy.jumpSearch(42);
  const lastJump = jumpTrace[jumpTrace.length - 1];
  assert.equal(lastJump.found, true);
  assert.equal(lastJump.currentIndex, 4);

  const vizSrc = fs.readFileSync(
    path.join(ROOT, 'src/data-structures/visualizers/SearchingVisualizer.js'),
    'utf8'
  );
  assert.match(vizSrc, /O\(log log n\)/);
  assert.match(vizSrc, /O\(n\)/);
});

// =============================================================================
// CATEGORY B & REQ #7 — SORTING CORRECTNESS & NEGATIVE COUNTING/RADIX SUPPORT
// =============================================================================

test('Sorting Correctness: All 9 legacy & 9 studio algorithms sort edge cases cleanly without mutating inputs', async () => {
  const legacyAlgos = [
    ['bubble', bubbleSort],
    ['selection', selectionSort],
    ['insertion', insertionSort],
    ['quick', quickSort],
    ['merge', mergeSort],
    ['heap', heapSort],
    ['counting', countingSort],
    ['radix', radixSort],
    ['shell', shellSort],
  ];

  // Deterministic PRNG array of size 120 including negatives
  let seed = 1337;
  const largeMixed = Array.from({ length: 120 }, () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed % 401) - 200;
  });

  const testCases = [
    [],
    [0],
    [42],
    [-7],
    [5, 3, 8, 1],
    [1, 2, 3, 4],
    [4, 3, 2, 1],
    [2, 2, 2, 2],
    [5, -3, 8, -1, 0],
    [-100, -5, -999, 0, -5, 12],
    largeMixed,
  ];

  for (const input of testCases) {
    const snapshot = [...input];
    const expected = referenceSorted(input);

    for (const [name, fn] of legacyAlgos) {
      const actual = await fn(input, null, 0);
      assert.deepEqual(input, snapshot, `Legacy ${name} mutated input array`);
      assert.deepEqual(actual, expected, `Legacy ${name} failed to sort [${input.slice(0, 8)}...]`);

      // Determinism check
      const again = await fn(input, null, 0);
      assert.deepEqual(again, expected);
    }

    for (const meta of SORTING_CATALOG) {
      const frames = buildSortingTrace(meta.id, input);
      assert.deepEqual(input, snapshot, `Studio ${meta.id} mutated input array`);
      assert.deepEqual(frames[frames.length - 1].array, expected, `Studio ${meta.id} failed to sort`);
    }
  }
});

// =============================================================================
// CATEGORY C — NUMERICAL ACCURACY FOR COMPARISONS, WRITES & MONOTONIC STEPS
// =============================================================================

test('Issues A3 & A4 Regression: Legacy sorting comparison, write, and monotonic step counts match independent derivation', async () => {
  // Hand-verified counts on [5, 3, 8, 1] (n = 4):
  // - Bubble: 3 + 2 + 1 = 6 comparisons, 4 swaps
  // - Selection: 3 + 2 + 1 = 6 comparisons, 2 swaps
  // - Insertion: i=1 (5>3: 1 cmp, 1 shift + 1 write), i=2 (5>8: 1 cmp + 1 write), i=3 (8>1,5>1,3>1: 3 cmps, 3 shifts + 1 write) => 5 comps, 7 writes
  // - Quick (Lomuto): [0..3] pivot=1 (3 cmps, 1 swap), [1..3] pivot=5 (2 cmps, 2 swaps incl self-swap) => 5 comps, 3 swaps
  // - Merge: split [5,3] (1 cmp, 2 writes) + [8,1] (1 cmp, 2 writes) + merge [3,5]+[1,8] (3 cmps, 4 writes) => 5 comps, 8 writes
  // - Heap: build max-heap (3 cmps, 1 swap) + 3 extractions & sift-downs (3 cmps, 5 swaps) => 6 comps, 6 swaps
  // - Counting & Radix: non-comparison => 0 comps, 4 writes each
  // - Shell (gaps 2, 1): gap 2 (2 cmps, 2 writes), gap 1 (5 cmps, 7 writes) => 7 comps, 9 writes
  const expectedOnSample = [
    { name: 'bubble', fn: bubbleSort, comps: 6, writes: 4 },
    { name: 'selection', fn: selectionSort, comps: 6, writes: 2 },
    { name: 'insertion', fn: insertionSort, comps: 5, writes: 7 },
    { name: 'quick', fn: quickSort, comps: 5, writes: 3 },
    { name: 'merge', fn: mergeSort, comps: 5, writes: 8 },
    { name: 'heap', fn: heapSort, comps: 6, writes: 6 },
    { name: 'counting', fn: countingSort, comps: 0, writes: 4 },
    { name: 'radix', fn: radixSort, comps: 0, writes: 4 },
    { name: 'shell', fn: shellSort, comps: 7, writes: 9 },
  ];

  const sample = [5, 3, 8, 1];
  for (const spec of expectedOnSample) {
    const legacy = await runLegacyWithSortingVisualizerRules(spec.fn, sample);
    assert.equal(legacy.comparisons, spec.comps, `${spec.name} comparison count mismatch`);
    assert.equal(legacy.swaps, spec.writes, `${spec.name} write/swap count mismatch`);
    assert.equal(legacy.monotonic, true, `${spec.name} steps must increase strictly monotonically`);
    assert.equal(
      legacy.totalSteps,
      legacy.callbackCount,
      `${spec.name} totalSteps (${legacy.totalSteps}) must equal sequential callback count (${legacy.callbackCount})`
    );
    assert.deepEqual(
      legacy.steps,
      Array.from({ length: legacy.callbackCount }, (_, idx) => idx + 1),
      `${spec.name} steps must form exact 1..N sequence`
    );

    // Confirm parity with SortingStudioPro engine counts on the same array
    const studioFrames = buildSortingTrace(spec.name, sample);
    const studioLast = studioFrames[studioFrames.length - 1];
    assert.equal(legacy.comparisons, studioLast.comparisons, `${spec.name} legacy vs studio comparison parity`);
    assert.equal(legacy.swaps, studioLast.swaps, `${spec.name} legacy vs studio write parity`);
  }

  // Sorted input [1, 2, 3, 4] verification (early termination + best-case invariants)
  const sortedSample = [1, 2, 3, 4];
  const bubbleSorted = await runLegacyWithSortingVisualizerRules(bubbleSort, sortedSample);
  assert.equal(bubbleSorted.comparisons, 3);
  assert.equal(bubbleSorted.swaps, 0);

  const selectionSorted = await runLegacyWithSortingVisualizerRules(selectionSort, sortedSample);
  assert.equal(selectionSorted.comparisons, 6);
  assert.equal(selectionSorted.swaps, 0);

  const insertionSorted = await runLegacyWithSortingVisualizerRules(insertionSort, sortedSample);
  assert.equal(insertionSorted.comparisons, 3);
  assert.equal(insertionSorted.swaps, 3);

  const mergeSorted = await runLegacyWithSortingVisualizerRules(mergeSort, sortedSample);
  assert.equal(mergeSorted.comparisons, 4);
  assert.equal(mergeSorted.swaps, 8);
});

test('UI Regression Contracts: SortingVisualizer & compare.js counter and totalSteps fixes', () => {
  const vizSrc = fs.readFileSync(path.join(ROOT, 'src/pages/SortingVisualizer.js'), 'utf8');
  assert.match(vizSrc, /let localStep = 0;/);
  assert.match(vizSrc, /setTotalSteps\(localStep\)/);
  assert.doesNotMatch(vizSrc, /setTotalSteps\(currentStep\)/);

  // Comparison branch must run before pivot branch when currIdx !== -1 && compIdx !== -1
  const swapPos = vizSrc.indexOf('if (isSwap)');
  const cmpPos = vizSrc.indexOf('else if (currIdx !== -1 && compIdx !== -1)');
  const pivPos = vizSrc.indexOf('else if (pivIdx !== -1)');
  assert.ok(swapPos !== -1 && cmpPos !== -1 && pivPos !== -1);
  assert.ok(swapPos < cmpPos && cmpPos < pivPos, 'Comparison check must precede pivot-only fallback');

  const compareSrc = fs.readFileSync(path.join(ROOT, 'pages/compare.js'), 'utf8');
  assert.match(compareSrc, /setStatsA\(\{ comparisons: 0, swaps: 0, timeMs: 0 \}\)/);
  assert.match(compareSrc, /setStatsB\(\{ comparisons: 0, swaps: 0, timeMs: 0 \}\)/);
});
