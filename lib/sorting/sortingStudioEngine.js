/**
 * AlgoMania Sorting Studio Pro — Pure Deterministic Trace & Benchmark Engine.
 * Produces instant, line-synced frame histories for all 9 sorting algorithms
 * without blocking timers, enabling smooth animations, time-travel scrubbing,
 * step backward/forward, inversion telemetry, and instant cross-algorithm benchmarking.
 */

export const SORTING_CATALOG = [
  {
    id: 'bubble',
    name: 'Bubble Sort',
    family: 'Exchange',
    stable: true,
    inPlace: true,
    complexity: { time: 'O(n²)', space: 'O(1)', bestCase: 'O(n)', averageCase: 'O(n²)', worstCase: 'O(n²)' },
    pseudocode: `function bubbleSort(arr):
  n = length(arr)
  for i from 0 to n-1:
    swapped = false
    for j from 0 to n-i-1:
      if arr[j] > arr[j+1]:
        swap(arr[j], arr[j+1])
        swapped = true
    if not swapped:
      break
  return arr`,
  },
  {
    id: 'selection',
    name: 'Selection Sort',
    family: 'Selection',
    stable: false,
    inPlace: true,
    complexity: { time: 'O(n²)', space: 'O(1)', bestCase: 'O(n²)', averageCase: 'O(n²)', worstCase: 'O(n²)' },
    pseudocode: `function selectionSort(arr):
  n = length(arr)
  for i from 0 to n - 2:
    minIdx = i
    for j from i + 1 to n - 1:
      if arr[j] < arr[minIdx]:
        minIdx = j
    if minIdx != i:
      swap(arr[i], arr[minIdx])
  return arr`,
  },
  {
    id: 'insertion',
    name: 'Insertion Sort',
    family: 'Insertion',
    stable: true,
    inPlace: true,
    complexity: { time: 'O(n²)', space: 'O(1)', bestCase: 'O(n)', averageCase: 'O(n²)', worstCase: 'O(n²)' },
    pseudocode: `function insertionSort(arr):
  for i from 1 to length(arr) - 1:
    key = arr[i]
    j = i - 1
    while j >= 0 and arr[j] > key:
      arr[j + 1] = arr[j]
      j = j - 1
    arr[j + 1] = key
  return arr`,
  },
  {
    id: 'quick',
    name: 'Quick Sort',
    family: 'Divide & Conquer',
    stable: false,
    inPlace: true,
    complexity: { time: 'O(n log n)', space: 'O(log n)', bestCase: 'O(n log n)', averageCase: 'O(n log n)', worstCase: 'O(n²)' },
    pseudocode: `function quickSort(arr, low, high):
  if low < high:
    pi = partition(arr, low, high)
    quickSort(arr, low, pi - 1)
    quickSort(arr, pi + 1, high)

function partition(arr, low, high):
  pivot = arr[high]
  i = low - 1
  for j = low to high - 1:
    if arr[j] < pivot:
      i++
      swap(arr[i], arr[j])
  swap(arr[i + 1], arr[high])
  return i + 1`,
  },
  {
    id: 'merge',
    name: 'Merge Sort',
    family: 'Divide & Conquer',
    stable: true,
    inPlace: false,
    complexity: { time: 'O(n log n)', space: 'O(n)', bestCase: 'O(n log n)', averageCase: 'O(n log n)', worstCase: 'O(n log n)' },
    pseudocode: `function mergeSort(arr, left, right):
  if left < right:
    mid = (left + right) / 2
    mergeSort(arr, left, mid)
    mergeSort(arr, mid + 1, right)
    merge(arr, left, mid, right)

function merge(arr, left, mid, right):
  leftArr = arr[left:mid+1], rightArr = arr[mid+1:right+1]
  while i < leftArr.len and j < rightArr.len:
    if leftArr[i] <= rightArr[j]:
      arr[k++] = leftArr[i++]
    else:
      arr[k++] = rightArr[j++]
  // Flush remaining elements`,
  },
  {
    id: 'heap',
    name: 'Heap Sort',
    family: 'Selection / Tree',
    stable: false,
    inPlace: true,
    complexity: { time: 'O(n log n)', space: 'O(1)', bestCase: 'O(n log n)', averageCase: 'O(n log n)', worstCase: 'O(n log n)' },
    pseudocode: `function heapSort(arr):
  buildMaxHeap(arr)
  for i from n - 1 down to 1:
    swap(arr[0], arr[i])
    maxHeapify(arr, 0, i)
  return arr`,
  },
  {
    id: 'counting',
    name: 'Counting Sort',
    family: 'Non-Comparison',
    stable: true,
    inPlace: false,
    complexity: { time: 'O(n + k)', space: 'O(k)', bestCase: 'O(n + k)', averageCase: 'O(n + k)', worstCase: 'O(n + k)' },
    pseudocode: `function countingSort(arr, maxVal):
  count = array of zeros of size maxVal + 1
  for x in arr:
    count[x] += 1
  for i from 1 to maxVal:
    count[i] += count[i - 1]
  output = array of size length(arr)
  for i from length(arr) - 1 down to 0:
    output[count[arr[i]] - 1] = arr[i]
    count[arr[i]] -= 1
  return output`,
  },
  {
    id: 'radix',
    name: 'Radix Sort',
    family: 'Non-Comparison',
    stable: true,
    inPlace: false,
    complexity: { time: 'O(d · (n + b))', space: 'O(n + b)', bestCase: 'O(d · (n + b))', averageCase: 'O(d · (n + b))', worstCase: 'O(d · (n + b))' },
    pseudocode: `function radixSort(arr):
  maxVal = max(arr)
  exp = 1
  while maxVal / exp > 0:
    countingSortByDigit(arr, exp)
    exp *= 10
  return arr`,
  },
  {
    id: 'shell',
    name: 'Shell Sort',
    family: 'Gap Insertion',
    stable: false,
    inPlace: true,
    complexity: { time: 'O(n log n)', space: 'O(1)', bestCase: 'O(n log n)', averageCase: 'O(n^(4/3))', worstCase: 'O(n²)' },
    pseudocode: `function shellSort(arr):
  gap = n / 2
  while gap > 0:
    for i from gap to n - 1:
      temp = arr[i], j = i
      while j >= gap and arr[j - gap] > temp:
        arr[j] = arr[j - gap]
        j -= gap
      arr[j] = temp
    gap = gap / 2
  return arr`,
  },
];

export const DEFAULT_STUDIO_ARRAY = [52, 28, 84, 38, 76, 16, 92, 44, 68, 20, 60, 32, 72, 12];

export function countInversions(arr) {
  let inv = 0;
  for (let i = 0; i < arr.length; i += 1) {
    for (let j = i + 1; j < arr.length; j += 1) {
      if (arr[i] > arr[j]) inv += 1;
    }
  }
  return inv;
}

export function generatePresetArray(preset = 'random', size = 14) {
  const n = Math.max(6, Math.min(32, Number(size) || 14));

  if (preset === 'reversed') {
    return Array.from({ length: n }, (_, i) =>
      Math.round(96 - (i * 80) / Math.max(1, n - 1))
    );
  }

  if (preset === 'nearly_sorted') {
    const base = Array.from({ length: n }, (_, i) =>
      Math.round(14 + (i * 80) / Math.max(1, n - 1))
    );
    for (let i = 1; i < n - 1; i += 4) {
      [base[i], base[i + 1]] = [base[i + 1], base[i]];
    }
    return base;
  }

  if (preset === 'few_unique') {
    const palette = [18, 36, 54, 72, 90];
    return Array.from({ length: n }, (_, i) => palette[(i * 7 + 3) % palette.length]);
  }

  if (preset === 'pyramid') {
    const mid = Math.floor(n / 2);
    return Array.from({ length: n }, (_, i) => {
      const dist = Math.abs(i - mid);
      return Math.round(94 - (dist * 74) / Math.max(1, mid));
    });
  }

  return Array.from({ length: n }, () => Math.floor(Math.random() * 86) + 12);
}

export function parseCustomArrayInput(raw) {
  if (!raw || typeof raw !== 'string') return { valid: false, error: 'Enter comma-separated numbers.' };
  const parts = raw
    .split(/[\s,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) {
    return { valid: false, error: 'Please provide at least 2 numbers.' };
  }
  if (parts.length > 32) {
    return { valid: false, error: 'Maximum 32 elements supported for visual clarity.' };
  }
  const nums = [];
  for (const p of parts) {
    const val = Number(p);
    if (!Number.isFinite(val)) {
      return { valid: false, error: `"${p}" is not a valid number.` };
    }
    nums.push(Math.max(1, Math.min(999, Math.round(val))));
  }
  return { valid: true, array: nums };
}

/**
 * Generates a complete deterministic frame-by-frame trace for the given algorithm.
 */
export function buildSortingTrace(algoId, initialArray) {
  const arr = [...(initialArray || DEFAULT_STUDIO_ARRAY)];
  const n = arr.length;
  const maxInversions = Math.max(1, (n * (n - 1)) / 2);
  const frames = [];
  let comparisons = 0;
  let swaps = 0;
  let reads = 0;

  const pushFrame = ({
    currentIndex = -1,
    comparingIndex = -1,
    pivotIndex = -1,
    sortedSet = new Set(),
    opType = 'init',
    line = 1,
    actionText = 'Ready',
  } = {}) => {
    const inv = opType === 'done' ? 0 : countInversions(arr);
    const sortedness =
      opType === 'done'
        ? 100
        : Math.max(0, Math.min(100, Math.round((1 - inv / maxInversions) * 100)));

    frames.push({
      step: frames.length,
      array: [...arr],
      currentIndex,
      comparingIndex,
      pivotIndex,
      sortedIndices: Array.from(sortedSet),
      opType,
      line,
      actionText,
      comparisons,
      swaps,
      reads,
      inversions: inv,
      sortedness,
    });
  };

  pushFrame({
    opType: 'init',
    line: 1,
    actionText: `Loaded ${n} elements. Press Play or Step Forward to begin tracing.`,
  });

  const sortedSet = new Set();

  if (algoId === 'bubble') {
    for (let i = 0; i < n - 1; i += 1) {
      let swapped = false;
      for (let j = 0; j < n - i - 1; j += 1) {
        comparisons += 1;
        reads += 2;
        pushFrame({
          currentIndex: j,
          comparingIndex: j + 1,
          sortedSet,
          opType: 'compare',
          line: 6,
          actionText: `Compare arr[${j}] (${arr[j]}) vs arr[${j + 1}] (${arr[j + 1]})`,
        });
        if (arr[j] > arr[j + 1]) {
          [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
          swaps += 1;
          swapped = true;
          pushFrame({
            currentIndex: j,
            comparingIndex: j + 1,
            sortedSet,
            opType: 'swap',
            line: 7,
            actionText: `Swap arr[${j}] ↔ arr[${j + 1}] (${arr[j]} and ${arr[j + 1]})`,
          });
        }
      }
      sortedSet.add(n - 1 - i);
      if (!swapped) {
        for (let k = 0; k < n - 1 - i; k += 1) sortedSet.add(k);
        pushFrame({
          sortedSet,
          opType: 'compare',
          line: 10,
          actionText: 'No swaps in pass — array already sorted early!',
        });
        break;
      }
    }
  } else if (algoId === 'selection') {
    for (let i = 0; i < n - 1; i += 1) {
      let minIdx = i;
      pushFrame({
        currentIndex: i,
        pivotIndex: minIdx,
        sortedSet,
        opType: 'pivot',
        line: 4,
        actionText: `Start pass i=${i}, assume minIdx=${i} (${arr[i]})`,
      });
      for (let j = i + 1; j < n; j += 1) {
        comparisons += 1;
        reads += 2;
        pushFrame({
          currentIndex: j,
          comparingIndex: minIdx,
          pivotIndex: minIdx,
          sortedSet,
          opType: 'compare',
          line: 6,
          actionText: `Check arr[${j}] (${arr[j]}) < current min arr[${minIdx}] (${arr[minIdx]})`,
        });
        if (arr[j] < arr[minIdx]) {
          minIdx = j;
          pushFrame({
            currentIndex: j,
            pivotIndex: minIdx,
            sortedSet,
            opType: 'pivot',
            line: 7,
            actionText: `New minimum found at index ${minIdx} (${arr[minIdx]})`,
          });
        }
      }
      if (minIdx !== i) {
        [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
        swaps += 1;
        pushFrame({
          currentIndex: i,
          comparingIndex: minIdx,
          sortedSet,
          opType: 'swap',
          line: 9,
          actionText: `Swap minimum arr[${minIdx}] into sorted slot [${i}]`,
        });
      }
      sortedSet.add(i);
    }
  } else if (algoId === 'insertion') {
    sortedSet.add(0);
    for (let i = 1; i < n; i += 1) {
      const key = arr[i];
      reads += 1;
      let j = i - 1;
      pushFrame({
        currentIndex: i,
        pivotIndex: i,
        sortedSet,
        opType: 'pivot',
        line: 3,
        actionText: `Select key = arr[${i}] (${key}) to insert into sorted prefix [0..${i - 1}]`,
      });
      while (j >= 0 && arr[j] > key) {
        comparisons += 1;
        reads += 1;
        arr[j + 1] = arr[j];
        swaps += 1;
        pushFrame({
          currentIndex: j,
          comparingIndex: j + 1,
          pivotIndex: i,
          sortedSet,
          opType: 'swap',
          line: 6,
          actionText: `Shift arr[${j}] (${arr[j]}) right to slot [${j + 1}]`,
        });
        j -= 1;
      }
      if (j >= 0) comparisons += 1;
      arr[j + 1] = key;
      swaps += 1;
      sortedSet.add(i);
      pushFrame({
        currentIndex: j + 1,
        sortedSet,
        opType: 'write',
        line: 8,
        actionText: `Placed key ${key} cleanly at index [${j + 1}]`,
      });
    }
  } else if (algoId === 'quick') {
    const partition = (low, high) => {
      const pivot = arr[high];
      reads += 1;
      pushFrame({
        pivotIndex: high,
        sortedSet,
        opType: 'pivot',
        line: 8,
        actionText: `Pivot selected: arr[${high}] = ${pivot} over [${low}..${high}]`,
      });
      let i = low - 1;
      for (let j = low; j < high; j += 1) {
        comparisons += 1;
        reads += 1;
        pushFrame({
          currentIndex: j,
          pivotIndex: high,
          sortedSet,
          opType: 'compare',
          line: 11,
          actionText: `Compare arr[${j}] (${arr[j]}) < pivot (${pivot})`,
        });
        if (arr[j] < pivot) {
          i += 1;
          [arr[i], arr[j]] = [arr[j], arr[i]];
          swaps += 1;
          pushFrame({
            currentIndex: i,
            comparingIndex: j,
            pivotIndex: high,
            sortedSet,
            opType: 'swap',
            line: 13,
            actionText: `Swap arr[${i}] ↔ arr[${j}] to move smaller element left`,
          });
        }
      }
      [arr[i + 1], arr[high]] = [arr[high], arr[i + 1]];
      swaps += 1;
      sortedSet.add(i + 1);
      pushFrame({
        currentIndex: i + 1,
        comparingIndex: high,
        pivotIndex: i + 1,
        sortedSet,
        opType: 'swap',
        line: 14,
        actionText: `Place pivot ${pivot} into final sorted position [${i + 1}]`,
      });
      return i + 1;
    };

    const qs = (low, high) => {
      if (low < high) {
        const pi = partition(low, high);
        qs(low, pi - 1);
        qs(pi + 1, high);
      } else if (low === high && low >= 0 && low < n) {
        sortedSet.add(low);
      }
    };
    qs(0, n - 1);
  } else if (algoId === 'merge') {
    const merge = (left, mid, right) => {
      const leftArr = arr.slice(left, mid + 1);
      const rightArr = arr.slice(mid + 1, right + 1);
      reads += right - left + 1;
      let i = 0;
      let j = 0;
      let k = left;
      while (i < leftArr.length && j < rightArr.length) {
        comparisons += 1;
        pushFrame({
          currentIndex: left + i,
          comparingIndex: mid + 1 + j,
          sortedSet,
          opType: 'compare',
          line: 11,
          actionText: `Merge compare ${leftArr[i]} vs ${rightArr[j]}`,
        });
        if (leftArr[i] <= rightArr[j]) {
          arr[k] = leftArr[i];
          i += 1;
        } else {
          arr[k] = rightArr[j];
          j += 1;
        }
        swaps += 1;
        if (left === 0 && right === n - 1) sortedSet.add(k);
        pushFrame({
          currentIndex: k,
          sortedSet,
          opType: 'write',
          line: 12,
          actionText: `Write merged value ${arr[k]} into index [${k}]`,
        });
        k += 1;
      }
      while (i < leftArr.length) {
        arr[k] = leftArr[i];
        swaps += 1;
        if (left === 0 && right === n - 1) sortedSet.add(k);
        pushFrame({
          currentIndex: k,
          sortedSet,
          opType: 'write',
          line: 15,
          actionText: `Flush left remainder ${arr[k]} → [${k}]`,
        });
        i += 1;
        k += 1;
      }
      while (j < rightArr.length) {
        arr[k] = rightArr[j];
        swaps += 1;
        if (left === 0 && right === n - 1) sortedSet.add(k);
        pushFrame({
          currentIndex: k,
          sortedSet,
          opType: 'write',
          line: 15,
          actionText: `Flush right remainder ${arr[k]} → [${k}]`,
        });
        j += 1;
        k += 1;
      }
    };

    const ms = (left, right) => {
      if (left < right) {
        const mid = Math.floor((left + right) / 2);
        ms(left, mid);
        ms(mid + 1, right);
        merge(left, mid, right);
      }
    };
    ms(0, n - 1);
  } else if (algoId === 'heap') {
    const heapify = (sizeLimit, rootIdx) => {
      let largest = rootIdx;
      const left = 2 * rootIdx + 1;
      const right = 2 * rootIdx + 2;

      if (left < sizeLimit) {
        comparisons += 1;
        reads += 2;
        if (arr[left] > arr[largest]) largest = left;
      }
      if (right < sizeLimit) {
        comparisons += 1;
        reads += 2;
        if (arr[right] > arr[largest]) largest = right;
      }
      if (largest !== rootIdx) {
        [arr[rootIdx], arr[largest]] = [arr[largest], arr[rootIdx]];
        swaps += 1;
        pushFrame({
          currentIndex: rootIdx,
          comparingIndex: largest,
          pivotIndex: rootIdx,
          sortedSet,
          opType: 'swap',
          line: 5,
          actionText: `Heapify swap arr[${rootIdx}] ↔ child arr[${largest}]`,
        });
        heapify(sizeLimit, largest);
      }
    };

    for (let i = Math.floor(n / 2) - 1; i >= 0; i -= 1) {
      heapify(n, i);
    }
    pushFrame({
      pivotIndex: 0,
      sortedSet,
      opType: 'pivot',
      line: 2,
      actionText: `Max-Heap constructed with root max = ${arr[0]}`,
    });

    for (let i = n - 1; i > 0; i -= 1) {
      [arr[0], arr[i]] = [arr[i], arr[0]];
      swaps += 1;
      sortedSet.add(i);
      pushFrame({
        currentIndex: 0,
        comparingIndex: i,
        sortedSet,
        opType: 'swap',
        line: 4,
        actionText: `Extract max root ${arr[i]} → finalized slot [${i}]`,
      });
      heapify(i, 0);
    }
  } else if (algoId === 'counting') {
    if (n > 0) {
      const minVal = Math.min(...arr);
      const maxVal = Math.max(...arr);
      const range = maxVal - minVal + 1;
      const count = new Array(range).fill(0);
      for (let i = 0; i < n; i += 1) {
        reads += 1;
        count[arr[i] - minVal] += 1;
        pushFrame({
          currentIndex: i,
          sortedSet,
          opType: 'compare',
          line: 4,
          actionText: `Count frequency of value ${arr[i]} → count=${count[arr[i] - minVal]}`,
        });
      }
      for (let i = 1; i < range; i += 1) count[i] += count[i - 1];
      const output = new Array(n);
      for (let i = n - 1; i >= 0; i -= 1) {
        output[count[arr[i] - minVal] - 1] = arr[i];
        count[arr[i] - minVal] -= 1;
      }
      for (let i = 0; i < n; i += 1) {
        arr[i] = output[i];
        swaps += 1;
        sortedSet.add(i);
        pushFrame({
          currentIndex: i,
          sortedSet,
          opType: 'write',
          line: 9,
          actionText: `Write stable counting output ${arr[i]} at index [${i}]`,
        });
      }
    }
  } else if (algoId === 'radix') {
    if (n > 0) {
      const minVal = Math.min(...arr);
      const shift = minVal < 0 ? -minVal : 0;
      const work = shift > 0 ? arr.map((v) => v + shift) : [...arr];
      const maxVal = Math.max(...work, 0);
      for (let exp = 1; Math.floor(maxVal / exp) > 0; exp *= 10) {
        const output = new Array(n);
        const count = new Array(10).fill(0);
        for (let i = 0; i < n; i += 1) {
          reads += 1;
          const digit = Math.floor(work[i] / exp) % 10;
          count[digit] += 1;
        }
        for (let d = 1; d < 10; d += 1) count[d] += count[d - 1];
        for (let i = n - 1; i >= 0; i -= 1) {
          const digit = Math.floor(work[i] / exp) % 10;
          output[count[digit] - 1] = work[i];
          count[digit] -= 1;
        }
        for (let i = 0; i < n; i += 1) {
          work[i] = output[i];
          arr[i] = shift > 0 ? output[i] - shift : output[i];
          swaps += 1;
          pushFrame({
            currentIndex: i,
            sortedSet,
            opType: 'write',
            line: 5,
            actionText: `Radix exp=${exp} pass: placed ${arr[i]} at slot [${i}]`,
          });
        }
      }
    }
  } else if (algoId === 'shell') {
    for (let gap = Math.floor(n / 2); gap > 0; gap = Math.floor(gap / 2)) {
      for (let i = gap; i < n; i += 1) {
        const temp = arr[i];
        reads += 1;
        let j = i;
        while (j >= gap) {
          comparisons += 1;
          reads += 1;
          pushFrame({
            currentIndex: j,
            comparingIndex: j - gap,
            sortedSet,
            opType: 'compare',
            line: 6,
            actionText: `Gap=${gap}: compare arr[${j - gap}] (${arr[j - gap]}) > ${temp}`,
          });
          if (arr[j - gap] > temp) {
            arr[j] = arr[j - gap];
            swaps += 1;
            pushFrame({
              currentIndex: j,
              comparingIndex: j - gap,
              sortedSet,
              opType: 'swap',
              line: 7,
              actionText: `Gap=${gap}: shift arr[${j - gap}] → [${j}]`,
            });
            j -= gap;
          } else {
            break;
          }
        }
        arr[j] = temp;
        swaps += 1;
        pushFrame({
          currentIndex: j,
          sortedSet,
          opType: 'write',
          line: 9,
          actionText: `Gap=${gap}: inserted ${temp} at [${j}]`,
        });
      }
    }
  }

  for (let i = 0; i < n; i += 1) sortedSet.add(i);
  pushFrame({
    sortedSet,
    opType: 'done',
    line: algoId === 'bubble' ? 11 : algoId === 'selection' ? 10 : 1,
    actionText: `Completed! Array fully sorted in ${frames.length} traced steps (${comparisons} comparisons, ${swaps} writes/swaps).`,
  });

  return frames;
}

/**
 * Runs deterministic telemetry benchmarks across all 9 algorithms on the current array.
 */
export function benchmarkAllSortingAlgorithms(inputArray) {
  return SORTING_CATALOG.map((meta) => {
    const frames = buildSortingTrace(meta.id, inputArray);
    const last = frames[frames.length - 1];
    return {
      id: meta.id,
      name: meta.name,
      family: meta.family,
      stable: meta.stable,
      inPlace: meta.inPlace,
      time: meta.complexity.time,
      steps: Math.max(0, frames.length - 1),
      comparisons: last?.comparisons || 0,
      swaps: last?.swaps || 0,
      reads: last?.reads || 0,
    };
  }).sort((a, b) => a.steps - b.steps);
}
