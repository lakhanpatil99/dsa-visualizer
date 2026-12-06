// Pure deterministic trace generators for the Homepage Interactive Algorithm Lab.
// Supports 10 genuinely implemented algorithms across Sorting, Searching, Graphs, and Trees.

export const LAB_ALGORITHMS = [
  {
    id: 'bubble',
    name: 'Bubble Sort',
    type: 'array',
    category: 'Sorting',
    time: 'O(n²)',
    space: 'O(1)',
    route: '/sorting?algo=bubble',
    pseudocode: [
      'for i = 0 to n - 2:',
      '  for j = 0 to n - i - 2:',
      '    if arr[j] > arr[j + 1]:',
      '      swap(arr[j], arr[j + 1])',
      '  mark arr[n - i - 1] sorted',
    ],
  },
  {
    id: 'selection',
    name: 'Selection Sort',
    type: 'array',
    category: 'Sorting',
    time: 'O(n²)',
    space: 'O(1)',
    route: '/sorting?algo=selection',
    pseudocode: [
      'for i = 0 to n - 2:',
      '  minIdx = i',
      '  for j = i + 1 to n - 1:',
      '    if arr[j] < arr[minIdx]: minIdx = j',
      '  swap(arr[i], arr[minIdx])',
    ],
  },
  {
    id: 'insertion',
    name: 'Insertion Sort',
    type: 'array',
    category: 'Sorting',
    time: 'O(n²)',
    space: 'O(1)',
    route: '/sorting?algo=insertion',
    pseudocode: [
      'for i = 1 to n - 1:',
      '  key = arr[i], j = i - 1',
      '  while j >= 0 and arr[j] > key:',
      '    arr[j + 1] = arr[j]; j -= 1',
      '  arr[j + 1] = key',
    ],
  },
  {
    id: 'merge',
    name: 'Merge Sort',
    type: 'array',
    category: 'Sorting',
    time: 'O(n log n)',
    space: 'O(n)',
    route: '/sorting?algo=merge',
    pseudocode: [
      'if left >= right: return',
      'mid = (left + right) / 2',
      'mergeSort(arr, left, mid)',
      'mergeSort(arr, mid + 1, right)',
      'merge(arr, left, mid, right)',
    ],
  },
  {
    id: 'quick',
    name: 'Quick Sort',
    type: 'array',
    category: 'Sorting',
    time: 'O(n log n)',
    space: 'O(log n)',
    route: '/sorting?algo=quick',
    pseudocode: [
      'pivot = arr[high], i = low - 1',
      'for j = low to high - 1:',
      '  if arr[j] <= pivot:',
      '    i += 1; swap(arr[i], arr[j])',
      'swap(arr[i + 1], arr[high])',
    ],
  },
  {
    id: 'heap',
    name: 'Heap Sort',
    type: 'array',
    category: 'Sorting',
    time: 'O(n log n)',
    space: 'O(1)',
    route: '/sorting?algo=heap',
    pseudocode: [
      'buildMaxHeap(arr)',
      'for end = n - 1 down to 1:',
      '  swap(arr[0], arr[end])',
      '  siftDown(arr, 0, end)',
      '  mark arr[end] sorted',
    ],
  },
  {
    id: 'binary_search',
    name: 'Binary Search',
    type: 'search',
    category: 'Searching',
    time: 'O(log n)',
    space: 'O(1)',
    route: '/data-structures/searching?algo=binary',
    pseudocode: [
      'low = 0, high = n - 1',
      'while low <= high:',
      '  mid = floor((low + high) / 2)',
      '  if arr[mid] == target: return mid',
      '  else adjust low or high',
    ],
  },
  {
    id: 'bfs',
    name: 'Breadth-First Search (BFS)',
    type: 'graph',
    category: 'Graphs',
    time: 'O(V + E)',
    space: 'O(V)',
    route: '/graphs?algo=bfs',
    pseudocode: [
      'queue = [start]; visited.add(start)',
      'while queue not empty:',
      '  u = queue.dequeue()',
      '  for v in neighbors(u):',
      '    if v not visited: enqueue(v)',
    ],
  },
  {
    id: 'dfs',
    name: 'Depth-First Search (DFS)',
    type: 'graph',
    category: 'Graphs',
    time: 'O(V + E)',
    space: 'O(V)',
    route: '/graphs?algo=dfs',
    pseudocode: [
      'dfs(u):',
      '  visited.add(u)',
      '  for v in neighbors(u):',
      '    if v not visited:',
      '      dfs(v)',
    ],
  },
  {
    id: 'tree_inorder',
    name: 'BST Inorder Traversal',
    type: 'tree',
    category: 'Trees',
    time: 'O(n)',
    space: 'O(h)',
    route: '/trees',
    pseudocode: [
      'inorder(node):',
      '  if node is null: return',
      '  inorder(node.left)',
      '  visit(node.value)',
      '  inorder(node.right)',
    ],
  },
];

export const LAB_GRAPH_DATA = {
  nodes: [
    { id: 'A', x: 75, y: 110 },
    { id: 'B', x: 175, y: 48 },
    { id: 'C', x: 175, y: 172 },
    { id: 'D', x: 285, y: 48 },
    { id: 'E', x: 285, y: 172 },
    { id: 'F', x: 375, y: 110 },
  ],
  edges: [
    ['A', 'B'],
    ['A', 'C'],
    ['B', 'D'],
    ['C', 'E'],
    ['B', 'E'],
    ['D', 'F'],
    ['E', 'F'],
  ],
};

export const LAB_TREE_DATA = {
  nodes: [
    { id: 50, x: 210, y: 38, left: 25, right: 75 },
    { id: 25, x: 120, y: 105, left: 12, right: 37 },
    { id: 75, x: 300, y: 105, left: 62, right: 88 },
    { id: 12, x: 70, y: 175, left: null, right: null },
    { id: 37, x: 170, y: 175, left: null, right: null },
    { id: 62, x: 250, y: 175, left: null, right: null },
    { id: 88, x: 350, y: 175, left: null, right: null },
  ],
  edges: [
    [50, 25],
    [50, 75],
    [25, 12],
    [25, 37],
    [75, 62],
    [75, 88],
  ],
};

export function generateLabSteps(algoId, inputArray = [48, 19, 65, 27, 82, 14, 56, 33], target = 56) {
  const arr = [...inputArray];
  const steps = [];
  let comparisons = 0;
  let swaps = 0;

  const pushArrayStep = (state) => {
    steps.push({
      kind: 'array',
      array: [...arr],
      comparing: state.comparing || [],
      swapping: state.swapping || [],
      sorted: state.sorted ? [...state.sorted] : [],
      comparisons,
      swaps,
      line: state.line || 0,
      message: state.message,
    });
  };

  if (algoId === 'bubble') {
    const sorted = new Set();
    pushArrayStep({ line: 0, message: 'Ready to execute Bubble Sort.' });
    for (let i = 0; i < arr.length - 1; i++) {
      for (let j = 0; j < arr.length - i - 1; j++) {
        comparisons++;
        pushArrayStep({
          comparing: [j, j + 1],
          sorted,
          line: 2,
          message: `Comparing arr[${j}] (${arr[j]}) and arr[${j + 1}] (${arr[j + 1]}).`,
        });
        if (arr[j] > arr[j + 1]) {
          [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
          swaps++;
          pushArrayStep({
            swapping: [j, j + 1],
            sorted,
            line: 3,
            message: `Swapped arr[${j}] and arr[${j + 1}] → [${arr[j]}, ${arr[j + 1]}].`,
          });
        }
      }
      sorted.add(arr.length - 1 - i);
      pushArrayStep({
        sorted,
        line: 4,
        message: `Locked index ${arr.length - 1 - i} (${arr[arr.length - 1 - i]}) in sorted suffix.`,
      });
    }
    for (let k = 0; k < arr.length; k++) sorted.add(k);
    pushArrayStep({ sorted, line: 4, message: 'Bubble Sort complete. Array is sorted.' });
    return steps;
  }

  if (algoId === 'selection') {
    const sorted = new Set();
    pushArrayStep({ line: 0, message: 'Starting Selection Sort.' });
    for (let i = 0; i < arr.length - 1; i++) {
      let minIdx = i;
      for (let j = i + 1; j < arr.length; j++) {
        comparisons++;
        pushArrayStep({
          comparing: [minIdx, j],
          sorted,
          line: 3,
          message: `Comparing current min arr[${minIdx}] (${arr[minIdx]}) with arr[${j}] (${arr[j]}).`,
        });
        if (arr[j] < arr[minIdx]) minIdx = j;
      }
      if (minIdx !== i) {
        [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
        swaps++;
        pushArrayStep({
          swapping: [i, minIdx],
          sorted,
          line: 4,
          message: `Placed minimum ${arr[i]} at index ${i}.`,
        });
      }
      sorted.add(i);
    }
    sorted.add(arr.length - 1);
    pushArrayStep({ sorted, line: 4, message: 'Selection Sort complete.' });
    return steps;
  }

  if (algoId === 'insertion') {
    const sorted = new Set([0]);
    pushArrayStep({ sorted, line: 0, message: 'Element 0 is trivially sorted.' });
    for (let i = 1; i < arr.length; i++) {
      const key = arr[i];
      let j = i - 1;
      pushArrayStep({
        comparing: [i],
        sorted,
        line: 1,
        message: `Picking key arr[${i}] = ${key} to insert into sorted prefix.`,
      });
      while (j >= 0 && arr[j] > key) {
        comparisons++;
        arr[j + 1] = arr[j];
        swaps++;
        pushArrayStep({
          swapping: [j, j + 1],
          sorted,
          line: 3,
          message: `Shifted ${arr[j + 1]} right to index ${j + 1}.`,
        });
        j--;
      }
      if (j >= 0) comparisons++;
      arr[j + 1] = key;
      sorted.add(i);
      pushArrayStep({
        sorted,
        line: 4,
        message: `Inserted key ${key} at index ${j + 1}.`,
      });
    }
    pushArrayStep({ sorted, line: 4, message: 'Insertion Sort complete.' });
    return steps;
  }

  if (algoId === 'merge') {
    const sorted = new Set();
    pushArrayStep({ line: 0, message: 'Dividing array recursively for Merge Sort.' });
    const mergeRange = (l, m, r) => {
      const left = arr.slice(l, m + 1);
      const right = arr.slice(m + 1, r + 1);
      let i = 0;
      let j = 0;
      let k = l;
      while (i < left.length && j < right.length) {
        comparisons++;
        pushArrayStep({
          comparing: [l + i, m + 1 + j],
          sorted,
          line: 4,
          message: `Merging [${l}..${r}]: comparing ${left[i]} and ${right[j]}.`,
        });
        if (left[i] <= right[j]) {
          arr[k++] = left[i++];
        } else {
          arr[k++] = right[j++];
          swaps++;
        }
        pushArrayStep({ swapping: [k - 1], sorted, line: 4, message: `Wrote ${arr[k - 1]} to index ${k - 1}.` });
      }
      while (i < left.length) {
        arr[k++] = left[i++];
        pushArrayStep({ swapping: [k - 1], sorted, line: 4, message: `Flushed ${arr[k - 1]} to index ${k - 1}.` });
      }
      while (j < right.length) {
        arr[k++] = right[j++];
        pushArrayStep({ swapping: [k - 1], sorted, line: 4, message: `Flushed ${arr[k - 1]} to index ${k - 1}.` });
      }
      if (l === 0 && r === arr.length - 1) {
        for (let idx = 0; idx < arr.length; idx++) sorted.add(idx);
      }
    };
    const sort = (l, r) => {
      if (l >= r) return;
      const m = Math.floor((l + r) / 2);
      sort(l, m);
      sort(m + 1, r);
      mergeRange(l, m, r);
    };
    sort(0, arr.length - 1);
    pushArrayStep({ sorted, line: 4, message: 'Merge Sort complete.' });
    return steps;
  }

  if (algoId === 'quick') {
    const sorted = new Set();
    pushArrayStep({ line: 0, message: 'Starting Quick Sort with Lomuto partition.' });
    const partition = (low, high) => {
      const pivot = arr[high];
      let i = low - 1;
      for (let j = low; j < high; j++) {
        comparisons++;
        pushArrayStep({
          comparing: [j, high],
          sorted,
          line: 2,
          message: `Comparing arr[${j}] (${arr[j]}) against pivot ${pivot}.`,
        });
        if (arr[j] <= pivot) {
          i++;
          if (i !== j) {
            [arr[i], arr[j]] = [arr[j], arr[i]];
            swaps++;
            pushArrayStep({
              swapping: [i, j],
              sorted,
              line: 3,
              message: `Moved ${arr[i]} ≤ pivot into left partition.`,
            });
          }
        }
      }
      [arr[i + 1], arr[high]] = [arr[high], arr[i + 1]];
      swaps++;
      sorted.add(i + 1);
      pushArrayStep({
        swapping: [i + 1, high],
        sorted,
        line: 4,
        message: `Placed pivot ${pivot} at final sorted index ${i + 1}.`,
      });
      return i + 1;
    };
    const qs = (l, h) => {
      if (l < h) {
        const pi = partition(l, h);
        qs(l, pi - 1);
        qs(pi + 1, h);
      } else if (l === h) {
        sorted.add(l);
      }
    };
    qs(0, arr.length - 1);
    for (let k = 0; k < arr.length; k++) sorted.add(k);
    pushArrayStep({ sorted, line: 4, message: 'Quick Sort complete.' });
    return steps;
  }

  if (algoId === 'heap') {
    const sorted = new Set();
    const n = arr.length;
    pushArrayStep({ line: 0, message: 'Building Max-Heap before extraction.' });
    const heapify = (size, root) => {
      let largest = root;
      const left = 2 * root + 1;
      const right = 2 * root + 2;
      if (left < size) {
        comparisons++;
        if (arr[left] > arr[largest]) largest = left;
      }
      if (right < size) {
        comparisons++;
        if (arr[right] > arr[largest]) largest = right;
      }
      if (largest !== root) {
        [arr[root], arr[largest]] = [arr[largest], arr[root]];
        swaps++;
        pushArrayStep({
          swapping: [root, largest],
          sorted,
          line: 3,
          message: `Sifted ${arr[root]} up to restore Max-Heap property.`,
        });
        heapify(size, largest);
      }
    };
    for (let i = Math.floor(n / 2) - 1; i >= 0; i--) heapify(n, i);
    for (let end = n - 1; end > 0; end--) {
      [arr[0], arr[end]] = [arr[end], arr[0]];
      swaps++;
      sorted.add(end);
      pushArrayStep({
        swapping: [0, end],
        sorted,
        line: 2,
        message: `Extracted heap max ${arr[end]} to sorted index ${end}.`,
      });
      heapify(end, 0);
    }
    sorted.add(0);
    pushArrayStep({ sorted, line: 4, message: 'Heap Sort complete.' });
    return steps;
  }

  if (algoId === 'binary_search') {
    const sortedArr = [...arr].sort((a, b) => a - b);
    const searchTarget = sortedArr.includes(target) ? target : sortedArr[Math.min(5, sortedArr.length - 1)];
    let low = 0;
    let high = sortedArr.length - 1;
    steps.push({
      kind: 'search',
      array: sortedArr,
      low,
      high,
      mid: null,
      found: null,
      target: searchTarget,
      comparisons: 0,
      swaps: 0,
      line: 0,
      message: `Searching sorted array for target ${searchTarget}.`,
    });
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      comparisons++;
      const isMatch = sortedArr[mid] === searchTarget;
      steps.push({
        kind: 'search',
        array: sortedArr,
        low,
        high,
        mid,
        found: isMatch ? mid : null,
        target: searchTarget,
        comparisons,
        swaps: 0,
        line: isMatch ? 3 : 2,
        message: isMatch
          ? `Found target ${searchTarget} at index ${mid} in ${comparisons} comparisons!`
          : sortedArr[mid] < searchTarget
          ? `arr[${mid}] (${sortedArr[mid]}) < ${searchTarget}: moving low → ${mid + 1}.`
          : `arr[${mid}] (${sortedArr[mid]}) > ${searchTarget}: moving high → ${mid - 1}.`,
      });
      if (isMatch) break;
      if (sortedArr[mid] < searchTarget) low = mid + 1;
      else high = mid - 1;
    }
    return steps;
  }

  if (algoId === 'bfs' || algoId === 'dfs') {
    const adj = {};
    LAB_GRAPH_DATA.nodes.forEach((n) => {
      adj[n.id] = [];
    });
    LAB_GRAPH_DATA.edges.forEach(([u, v]) => {
      adj[u].push(v);
      adj[v].push(u);
    });

    const visited = [];
    if (algoId === 'bfs') {
      const seen = new Set(['A']);
      const queue = ['A'];
      steps.push({
        kind: 'graph',
        visited: [],
        active: 'A',
        frontier: [...queue],
        comparisons: 0,
        swaps: 0,
        line: 0,
        message: 'Initialized BFS queue with start node A.',
      });
      while (queue.length > 0) {
        const u = queue.shift();
        visited.push(u);
        steps.push({
          kind: 'graph',
          visited: [...visited],
          active: u,
          frontier: [...queue],
          comparisons: ++comparisons,
          swaps: 0,
          line: 2,
          message: `Dequeued and visited node ${u}.`,
        });
        for (const v of adj[u]) {
          if (!seen.has(v)) {
            seen.add(v);
            queue.push(v);
            steps.push({
              kind: 'graph',
              visited: [...visited],
              active: v,
              frontier: [...queue],
              comparisons: ++comparisons,
              swaps: 0,
              line: 4,
              message: `Discovered neighbor ${v} from ${u}; enqueued.`,
            });
          }
        }
      }
    } else {
      const seen = new Set();
      const walk = (u) => {
        seen.add(u);
        visited.push(u);
        steps.push({
          kind: 'graph',
          visited: [...visited],
          active: u,
          frontier: [],
          comparisons: ++comparisons,
          swaps: 0,
          line: 1,
          message: `Exploring depth-first at node ${u}.`,
        });
        for (const v of adj[u]) {
          if (!seen.has(v)) {
            walk(v);
          }
        }
      };
      walk('A');
    }
    steps.push({
      kind: 'graph',
      visited: [...visited],
      active: null,
      frontier: [],
      comparisons,
      swaps: 0,
      line: 4,
      message: `${algoId.toUpperCase()} traversal complete: ${visited.join(' → ')}.`,
    });
    return steps;
  }

  // tree_inorder
  const nodeMap = {};
  LAB_TREE_DATA.nodes.forEach((n) => {
    nodeMap[n.id] = n;
  });
  const visitedTree = [];
  const inorder = (id) => {
    if (id === null) return;
    const node = nodeMap[id];
    inorder(node.left);
    visitedTree.push(id);
    steps.push({
      kind: 'tree',
      visited: [...visitedTree],
      active: id,
      comparisons: ++comparisons,
      swaps: 0,
      line: 3,
      message: `Visited node ${id} in sorted Inorder sequence: [${visitedTree.join(', ')}].`,
    });
    inorder(node.right);
  };
  steps.push({
    kind: 'tree',
    visited: [],
    active: 50,
    comparisons: 0,
    swaps: 0,
    line: 0,
    message: 'Starting Inorder Traversal at root 50.',
  });
  inorder(50);
  steps.push({
    kind: 'tree',
    visited: [...visitedTree],
    active: null,
    comparisons,
    swaps: 0,
    line: 4,
    message: `Inorder traversal complete: ${visitedTree.join(' → ')}.`,
  });
  return steps;
}
