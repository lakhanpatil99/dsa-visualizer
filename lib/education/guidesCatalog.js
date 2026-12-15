import { normalizeLearningGuide } from './curriculumSchema.js';

/**
 * Central educational guide registry for AlgoMania (Phase D verified edition).
 * Zero external API calls or database dependencies; strictly aligned with actual controls
 * and verified simulation behavior across Algorithms, Data Structures, and Conceptual Redis.
 */
export const EDUCATION_GUIDES = {
  sorting: {
    id: 'sorting',
    title: 'Sorting Algorithms: Order, Comparisons & Writes',
    category: 'Sorting Suite',
    complexityHint: 'Comparison bounds Ω(n log n); Distribution up to O(n + k)',
    summary:
      'Sorting arranges items in monotonic order so binary search, range queries, deduplication, and ranking work efficiently.',
    introduction: {
      whatItIs:
        'Sorting rearranges an array of items into ascending order using either element-to-element comparisons or non-comparison key/digit counting.',
      whyItMatters:
        'Ordered collections unlock O(log n) binary search, fast database merge joins, median/percentile ranking, and deduplication.',
      problemSolved:
        'Turns O(n) linear scans on unordered buffers into structured order with explicit CPU vs auxiliary memory trade-offs.',
    },
    theory: {
      intuition:
        'Local quadratic sorts (Bubble, Selection, Insertion) scan passes sequentially, whereas Divide & Conquer sorts (Merge, Quick) or Heap/Shell sorts reduce inversions globally.',
      mechanics:
        'Every emitted trace increments Comparisons only on element-to-element checks, Swaps/Writes on buffer writes/exchanges, and Execution Step per trace frame. Counting and Radix Sort avoid comparing two elements altogether.',
      architecture:
        'Input Array Preset -> Active Algorithm Trace Engine -> Comparisons / Swaps Counter + Bar Chart / Color Pointers -> Verified Ascending Array',
      keyTerms: [
        { term: 'Comparison', definition: 'Testing relative order between two array values.' },
        { term: 'Swap / Write', definition: 'Exchanging two indices or writing a merged/placed key.' },
        { term: 'Stability', definition: 'Equal keys keep their original input relative order.' },
        { term: 'In-Place', definition: 'Uses O(1) or O(log n) auxiliary space without duplicating the array.' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Trace Example on [5, 3, 8, 1]',
      exampleSteps: [
        'Start with [5, 3, 8, 1] via Random or Custom Array input.',
        'Selection Sort scans [3, 8, 1] to locate min(1) using 3 comparisons, then swaps 1 into slot [0].',
        'Passes repeat across suffixes until [1, 3, 5, 8] settles in 6 exact comparisons.',
        'Switch to Bubble Sort or Insertion Sort on "Nearly Sorted" presets to observe early termination skipping unnecessary swaps.',
      ],
      watchFor: [
        'Merge Sort reports 0 in-place swaps and counts temporary array placements as writes during merge.',
        'Counting Sort & Radix Sort handle negative integers cleanly via minimum-value offset shifting without losing inputs.',
      ],
      expectedOutput:
        'Orange bars mark active comparison/pivot slots, green bars confirm locked sorted positions, and Comparisons / Swaps counters update deterministically per step.',
    },
    controlGuides: [
      {
        control: 'Algorithm Selector / Preset Generators',
        action: 'Switches among all 9 sorting algorithms and loads Random / Worst (Rev) (/sorting) or 5 presets (/app) while resetting counters.',
      },
      {
        control: 'Play / Pause / Step / Reset Controls',
        action: 'Controls trace animation playback (plus Bars & Arcs, Scatter Nodes, Heat Spectrum, and 9-Algo Race on /app).',
      },
      {
        control: 'Comparisons & Swaps / Writes Telemetry',
        action: 'Reports exact Phase-A verified element comparison and swap/write counts from execution.',
      },
    ],
    limitations: {
      whenToUse:
        'Use Merge Sort, Quick Sort, or Heap Sort for general inputs; use Insertion Sort on tiny (n <= 32) or nearly sorted slices.',
      whenNotToUse:
        'Avoid O(n²) sorts on large arrays; avoid Radix/Counting Sort when keys are unbounded floating-point strings or massive key ranges (large k).',
      realWorldUse:
        'Database ORDER BY external merge sorting, Timsort (Python & Java objects), and Introsort (C++ std::sort).',
    },
    simulationNote:
      'Runs purely in browser memory over sample arrays to visualize comparisons, swaps/writes, and step frames.',
    quiz: {
      question: 'Which sorting algorithm guarantees O(n log n) worst-case time even on reverse-sorted input while preserving stability?',
      options: [
        'Bubble Sort',
        'Merge Sort',
        'Lomuto Quick Sort',
        'Selection Sort',
      ],
      correctIndex: 1,
      explanation:
        'Merge Sort splits evenly at midpoints and merges stably with O(n) work per tree level, locking O(n log n) worst-case runtime.',
    },
    stepHints: {
      compare: 'Evaluating relative order between two candidate indices.',
      swap: 'Exchanging element positions toward sorted order.',
      write: 'Writing placed value directly into buffer slot.',
      pivot: 'Partitioning values smaller left and larger right of pivot.',
      complete: 'Array satisfies monotonic ascending order across every index.',
    },
  },

  searching: {
    id: 'searching',
    title: 'Searching Algorithms: Linear, Binary, Jump & Interpolation',
    category: 'Memory Structures',
    complexityHint: 'Linear O(n) · Jump O(√n) · Binary O(log n) · Interpolation Avg O(log log n) / Worst O(n)',
    summary:
      'Locate target elements sequentially or exploit sorted order via midpoint halving, block jumps, or proportional linear interpolation.',
    introduction: {
      whatItIs:
        'Searching checks an array for a target number and returns either its first discovered index or -1 when absent.',
      whyItMatters:
        'Sub-linear search makes million-row indexes, autocomplete ranges, and time-series seeks respond in a handful of comparisons.',
      problemSolved:
        'Eliminates checking every element sequentially whenever sorted order guarantees monotonic bounds.',
    },
    theory: {
      intuition:
        'Linear Search scans left-to-right regardless of order. Binary Search splits the active [low, high] range in half; Jump Search skips √n blocks ahead; Interpolation estimates where target falls linearly between arr[low] and arr[high].',
      mechanics:
        'Binary, Jump, and Interpolation Search depend mathematically on ascending sorted arrays. Jump Search advances block cursor monotonically (`step` updated per jump) to avoid infinite loops; Interpolation guards `arr[high] === arr[low]` to avoid zero-division NaN.',
      architecture:
        'Target Key + Array -> Precondition Check (Sorted?) -> Active Window [low, high] Probe -> Step Trace & Index Match',
      keyTerms: [
        { term: 'Sorted Invariant', definition: 'arr[i] <= arr[i+1] across all indices, required for sub-linear algorithms.' },
        { term: 'Jump Block (√n)', definition: 'Stride size balancing coarse skips against short within-block linear scans.' },
        { term: 'Zero-Denominator Guard', definition: 'Checking arr[low] === arr[high] directly instead of dividing by zero in Interpolation.' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Tracing Target = 42 on [8, 15, 23, 34, 42, 56, 67, 78, 89, 95]',
      exampleSteps: [
        'Leave Binary Search active with Target = 42 and click "Compute Search Trace".',
        'Step 1 checks midpoint index [4] = 42 directly (or converges within 3 comparisons).',
        'Click "Unsorted Array" to observe why Linear Search still works while Binary/Jump/Interpolation warn you or offer "Sort Array Now".',
        'Test Jump Search and Interpolation Search with identical arrays or missing targets to confirm clean termination.',
      ],
      watchFor: [
        'Dimmed bars indicate indices already eliminated from the candidate [low, high] window.',
        'Look at the complexity badge: Interpolation reports Avg O(log log n) · Worst O(n) for clustered/skewed keys.',
      ],
      expectedOutput:
        'Active probed bar highlights orange (?); exact match locks green (✓) with final comparison count inside Stepper Controls.',
    },
    controlGuides: [
      {
        control: 'Compute Search Trace',
        action: 'Executes SearchingModel trace capture synchronously for your array + target input.',
      },
      {
        control: '← Prev / Next →',
        action: 'Moves frame-by-frame through every comparison, jump, or window shrink.',
      },
      {
        control: 'Sorted Array / Unsorted Array / Sort Array Now',
        action: 'Tests sorted vs unsorted preconditions cleanly without silent mutation.',
      },
    ],
    limitations: {
      whenToUse:
        'Use Linear Search on unsorted lists; Binary Search for general sorted arrays; Interpolation only on sorted uniformly distributed numbers.',
      whenNotToUse:
        'Never run Binary, Jump, or Interpolation Search on unsorted arrays; Interpolation degrades to O(n) on exponentially skewed values.',
      realWorldUse:
        'B-Tree database index page search, sorted log binary-seek by timestamp, and telephone/numeric lookup directories.',
    },
    simulationNote:
      'Browser-only deterministic trace capture on small arrays (up to ~10 elements) for step-by-step clarity.',
    quiz: {
      question: 'Why does Interpolation Search need a guard when arr[low] === arr[high]?',
      options: [
        'Because Binary Search becomes slower than Linear Search',
        'Because (arr[high] - arr[low]) equals 0 and dividing by zero yields NaN index access',
        'Because Jump Search resets block size to 1',
        'Because sorted arrays cannot hold duplicate values',
      ],
      correctIndex: 1,
      explanation:
        'When both endpoints hold equal values, the interpolation denominator becomes 0; checking arr[low] === target avoids NaN.',
    },
    stepHints: {
      probe: 'Inspecting candidate midpoint or estimated index.',
      jump: 'Advancing block boundary forward by √n stride.',
      found: 'Target matched at highlighted array slot.',
      not_found: 'Window exhausted cleanly — target not present (-1).',
    },
  },

  graphs: {
    id: 'graphs',
    title: 'Graph Traversals, Shortest Paths & Spanning Trees',
    category: 'Graph Algorithms',
    complexityHint: 'BFS/DFS O(V + E) · Dijkstra/A* O((V + E) log V) · Bellman-Ford O(VE)',
    summary:
      'Traverse interconnected vertices and weighted edges to measure reachability, lowest-cost paths, DAG dependencies, or Minimum Spanning Trees.',
    introduction: {
      whatItIs:
        'A graph G = (V, E) connects vertices via directed or undirected weighted edges, letting algorithms explore neighborhoods or relax path distances.',
      whyItMatters:
        'Social networks, GPS road routing, package dependency resolution, and network topology backbone planning are all graph problems.',
      problemSolved:
        'Prevents infinite cycles via visited tracking while finding shortest paths or minimal acyclic spanning trees.',
    },
    theory: {
      intuition:
        'BFS expands layer-by-layer (FIFO Queue); DFS dives deep recursively; Dijkstra greedily locks minimum non-negative distances; Bellman-Ford relaxes all edges V−1 passes to detect negative weights/cycles.',
      mechanics:
        'Kruskal sorts edges ascending and accepts cycle-free connections using Union-Find; Topological Sort (Kahn) iteratively emits vertices whose in-degree reaches 0 on Directed Acyclic Graphs (DAGs).',
      architecture:
        'Vertices & Edges Graph -> Source/Target & Mode Selection -> Deterministic Step Trace -> Relaxed Frontier & Optimal Path Highlight',
      keyTerms: [
        { term: 'Edge Relaxation', definition: 'Replacing dist[v] whenever dist[u] + weight(u,v) < dist[v].' },
        { term: 'Visited Set', definition: 'Prevents re-visiting settled nodes when cycles exist.' },
        { term: 'Minimum Spanning Tree', definition: 'Cycle-free subset of edges linking all vertices with minimum sum weight.' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Comparing Dijkstra vs Bellman-Ford on Weighted Network',
      exampleSteps: [
        'Keep Source = A and Target = F, then click "Run Simulation" on Dijkstra.',
        'Watch orange active edges relax shortest paths step-by-step until dark-green highlights the shortest route.',
        'Switch to Bellman-Ford (?algo=bellman_ford) or Topological Sort and step using ⏮ Prev / ⏭ Next.',
        'Toggle Directed Mode or drag vertices directly on canvas to test different topologies.',
      ],
      watchFor: [
        'Selecting Topological Sort enforces Directed Mode automatically because DAG ordering requires directed edges.',
        'Use the timeline slider to scrub backward and inspect earlier distance estimates.',
      ],
      expectedOutput:
        'Dark-green thick edges show the winning path or MST edges, with total cost/status shown in the bottom status pill.',
    },
    controlGuides: [
      {
        control: 'Algorithm Selector & Directed Toggle',
        action: 'Switches among BFS, DFS, Dijkstra, A*, Bellman-Ford, Kruskal MST, and Topological Sort.',
      },
      {
        control: '▶ Run Simulation / ⏮ Prev / ⏭ Next / ↺ Reset',
        action: 'Controls live animation, single-step inspection, and speed (0.5x–2x).',
      },
      {
        control: 'Timeline Range Scrubber & Drag Nodes',
        action: 'Jumps directly to any captured trace frame or repositions vertices cleanly on the canvas.',
      },
    ],
    limitations: {
      whenToUse:
        'Use BFS for unweighted shortest hops, Dijkstra/A* for non-negative weights, Bellman-Ford for negative edges, and Kruskal for MST.',
      whenNotToUse:
        'Never run Dijkstra on negative-weight edges; never run Topological Sort on graphs with directed cycles.',
      realWorldUse:
        'Road navigation (Dijkstra/A*), distributed build/task schedulers (Kahn DAG), and fiber/power grid cabling (MST).',
    },
    simulationNote:
      'Executes deterministically in browser canvas over small editable vertex-edge networks.',
    quiz: {
      question: 'Which graph algorithm correctly handles negative edge weights (and flags negative cycles)?',
      options: ['Breadth-First Search', 'Dijkstra', 'Bellman-Ford', 'Kruskal MST'],
      correctIndex: 2,
      explanation:
        'Bellman-Ford relaxes every edge V−1 times, allowing negative weights and detecting negative-weight cycles on pass V.',
    },
    stepHints: {
      visit: 'Exploring neighbor edges outward from active vertex.',
      complete: 'Graph traversal / shortest-path relaxation finished.',
    },
  },

  routelab: {
    id: 'routelab',
    title: 'Route & Pathfinding Laboratory (Dijkstra vs A*)',
    category: 'Interactive Lab',
    complexityHint: 'Dijkstra O((V + E) log V) · A* Guided by Euclidean h(n)',
    summary:
      'Compares exhaustive Dijkstra shortest path computation against coordinate-guided A* heuristic search across an 8-hub US highway map.',
    introduction: {
      whatItIs:
        'An applied pathfinding lab running both Dijkstra (g(n) only) and A* (f(n) = g(n) + h(n)) across weighted continental city corridors in kilometers.',
      whyItMatters:
        'Shows how spatial heuristics narrow search space toward a known goal without sacrificing optimal distance when the heuristic is admissible.',
      problemSolved:
        'Demonstrates why map routing engines combine exact road weights with geometric straight-line estimates.',
    },
    theory: {
      intuition:
        'Dijkstra explores equally in all directions from the origin; A* adds straight-line Euclidean distance to prioritize hubs closer to the destination.',
      mechanics:
        'When f(n) = g(n) + h(n) uses an admissible heuristic h(n) that never overestimates true highway distance, A* discovers the same minimal-km corridor while examining fewer hubs.',
      architecture:
        'Starting Hub + Destination Hub -> 8-Node / 11-Edge Highway Graph -> Dijkstra + A* Solvers -> Side-by-Side Path & km Comparison',
      keyTerms: [
        { term: 'g(n)', definition: 'Exact accumulated highway distance from Starting Hub to hub n.' },
        { term: 'h(n)', definition: 'Estimated Euclidean coordinate distance from hub n to Destination Hub.' },
        { term: 'Admissible Heuristic', definition: 'Never overestimates true remaining cost, preserving optimality.' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Routing Seattle -> NYC Across 8 Continental Hubs',
      exampleSteps: [
        'Leave Starting Hub = Seattle and Destination Hub = NYC, or choose any distinct pair.',
        'Click "Find Optimal Route" (also auto-updates when dropdowns change).',
        'Inspect the orange highlighted path across canvas segments and read Path Comparison Summary below.',
      ],
      watchFor: [
        'Selecting the same hub for Starting Hub and Destination Hub disables Find Optimal Route cleanly.',
      ],
      expectedOutput:
        'Displays both Dijkstra and A* chosen city hops alongside total route distance in km.',
    },
    controlGuides: [
      {
        control: 'Starting Hub / Destination Hub Dropdowns',
        action: 'Sets endpoints across the 8 city nodes and recomputes optimal highway corridors.',
      },
      {
        control: 'Find Optimal Route',
        action: 'Runs Dijkstra and A* simulations and refreshes the Path Comparison Summary cards.',
      },
    ],
    limitations: {
      whenToUse:
        'Use A* whenever spatial coordinates provide a fast admissible distance lower bound.',
      whenNotToUse:
        'If weights represent non-spatial latency/cost unrelated to geometry, fall back to Dijkstra or Bellman-Ford.',
      realWorldUse:
        'Open-source & commercial turn-by-turn GPS routing, autonomous robotics planning, and game NPC navigation.',
    },
    simulationNote:
      'Fixed 8-hub / 11-corridor continental graph with educational km weights in browser memory.',
    quiz: {
      question: 'In A* search (`f(n) = g(n) + h(n)`), what does `g(n)` represent?',
      options: [
        'Estimated heuristic distance left to goal',
        'Exact shortest distance already traveled from start to node n',
        'Total number of vertices in the graph',
        'Speed limit along all highways',
      ],
      correctIndex: 1,
      explanation:
        'g(n) is the exact accumulated cost from the start vertex to n, while h(n) estimates remaining distance to the destination.',
    },
  },

  compare: {
    id: 'compare',
    title: 'Side-by-Side Algorithm Comparison Lab',
    category: 'Benchmark Lab',
    complexityHint: 'Empirical Comparison & Swap/Write Count Comparison on Identical Input',
    summary:
      'Executes two chosen sorting algorithms on identical input arrays so beginners can contrast operation counts directly.',
    introduction: {
      whatItIs:
        'A dual-canvas comparison view pairing two sorting algorithms side-by-side against identical numbers.',
      whyItMatters:
        'Seeing O(n²) vs O(n log n) side-by-side makes asymptotic growth concrete rather than abstract symbols.',
      problemSolved:
        'Eliminates unfair dataset differences by cloning the exact same input array for Algo 1 and Algo 2.',
    },
    theory: {
      intuition:
        'An algorithm that takes quadratically many comparisons (n(n-1)/2) rapidly exceeds recursive O(n log n) strategies as dataset inversions rise.',
      mechanics:
        'After Phase A counter unification, Comps counts actual element-to-element comparisons and Swaps counts swaps/writes cleanly on both canvases.',
      architecture:
        'Shared Dataset -> Cloned Input Buffers (Arr 1 & Arr 2) -> Sequential Animated Runs -> Comps / Swaps / Animation Time Cards',
      keyTerms: [
        { term: 'Controlled Dataset', definition: 'Identical cloned initial array fed to both Algo 1 and Algo 2.' },
        { term: 'Comps & Swaps', definition: 'Operation counts isolated per algorithm execution.' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Racing Bubble Sort (Algo 1) vs Quick Sort (Algo 2)',
      exampleSteps: [
        'Choose Bubble Sort for Algo 1 and Quick Sort for Algo 2.',
        'Click "Start Dual" and wait for Algo 1 then Algo 2 bars to animate to completion.',
        'Compare final Comps and Swaps counters under each chart; click "New Dataset" to test another input.',
      ],
      watchFor: [
        'Algo 1 animates first followed sequentially by Algo 2; watch operation counts (Comps & Swaps) rather than raw animation ms.',
      ],
      expectedOutput:
        'Both bar charts reach ascending sorted order with independent Comps, Swaps, and Time (ms) totals displayed below each panel.',
    },
    controlGuides: [
      {
        control: 'Algo 1 / Algo 2 Selectors',
        action: 'Pairs any two sorting algorithms (Bubble, Selection, Insertion, Quick, Merge, Heap).',
      },
      {
        control: 'New Dataset',
        action: 'Generates a fresh shared 14-element array and zeroes previous metric cards.',
      },
      {
        control: 'Start Dual',
        action: 'Executes both chosen algorithms against identical copies of the active dataset.',
      },
    ],
    limitations: {
      whenToUse:
        'Use Comps and Swaps metrics to teach why O(n log n) algorithms do dramatically less work than O(n²) ones.',
      whenNotToUse:
        'Do not treat displayed "Time (ms)" as real production CPU latency—it measures visual animation frame delays (`sleep`) rather than unthrottled execution.',
      realWorldUse:
        'Choosing hybrid sort thresholds and benchmarking algorithm operation counts on representative workloads.',
    },
    simulationNote:
      'Algo 1 and Algo 2 execute sequentially with animation frame delays, so reported Time (ms) reflects visual playback duration rather than raw CPU runtime.',
    quiz: {
      question: 'Which metrics in Side-by-Side Comparison most reliably reflect algorithmic efficiency independent of animation frame delay?',
      options: [
        'Comps and Swaps counts on identical input arrays',
        'Wall-clock ms including sleep animation timers',
        'Number of CSS bars rendered',
        'Browser window width',
      ],
      correctIndex: 0,
      explanation:
        'Operation counts (comparisons and swaps/writes) directly measure algorithmic work independent of UI animation speed.',
    },
  },

  trees: {
    id: 'trees',
    title: 'Binary Search Tree (BST) & Recursive Traversals',
    category: 'Tree Structures',
    complexityHint: 'Avg Search/Insert O(h) = O(log n) · Skewed Worst O(n) · Traversal O(n)',
    summary:
      'Orders smaller values left and larger values right inside binary nodes, exposing 4 traversal visitation sequences.',
    introduction: {
      whatItIs:
        'A hierarchical tree where every node satisfies left subtree keys < node.value < right subtree keys.',
      whyItMatters:
        'Hierarchical ordering bridges array binary search with dynamic linked pointer insertion and underpins balanced database indexes.',
      problemSolved:
        'Supports dynamic ordered insertions without shifting contiguous elements in arrays.',
    },
    theory: {
      intuition:
        'Inserting walks left or right from root until hitting null. Inorder (Left-Root-Right) extracts sorted ascending order; Level Order visits breadth-first top-to-bottom.',
      mechanics:
        'This lab implements standard unbalanced BST insertion and 4 traversals (`inorder`, `preorder`, `postorder`, `levelorder`). Self-balancing AVL/Red-Black rotations are not implemented here, so inserting ascending numbers visually demonstrates skewed height O(n).',
      architecture:
        'Root Node -> Left (<) / Right (>) Pointers -> Recursive Depth or BFS Level Traversal -> Traversal Order Tape',
      keyTerms: [
        { term: 'BST Property', definition: 'All left descendants < node < all right descendants.' },
        { term: 'Tree Height (h)', definition: 'Maximum root-to-leaf path edges governing operation steps.' },
        { term: 'Skewed Degeneration', definition: 'Inserting sorted values unbalances an unrotated BST toward a chain of height n.' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Inspecting Inorder vs Level Order on Default BST',
      exampleSteps: [
        'Select "Inorder (Left, Root, Right)" and click "Execute Traversal" to confirm sorted ascending output.',
        'Switch to "Level Order (BFS)" and re-run to watch nodes highlight breadth-first layer by layer.',
        'Test "Clear Entire Tree" then insert ascending keys (10, 20, 30, 40) to observe right-skewed shape.',
      ],
      watchFor: [
        'This page teaches unbalanced BST behavior and traversals only (AVL rotations are intentionally not claimed).',
      ],
      expectedOutput:
        'Nodes pulse during traversal and populate the green TRAVERSAL ORDER tape beneath the canvas.',
    },
    controlGuides: [
      {
        control: 'Node Value + + Insert Node',
        action: 'Walks left/right from root and attaches a new BST leaf node.',
      },
      {
        control: 'Reset Default / Clear Entire Tree',
        action: 'Restores the balanced 7-node starter tree or empties all nodes cleanly.',
      },
      {
        control: 'Traversal Routine + Execute Traversal',
        action: 'Animates Inorder, Preorder, Postorder, or Level Order across active tree nodes.',
      },
    ],
    limitations: {
      whenToUse:
        'Use standard BSTs to learn recursive pointer branching and DFS/BFS tree traversals.',
      whenNotToUse:
        'Never deploy unbalanced BSTs directly on adversarial sorted keys in production; use self-balancing Red-Black, AVL, or B+ Trees.',
      realWorldUse:
        'Basis for B+ Tree storage indexes (PostgreSQL/MySQL), AST evaluation, and ordered std::map / TreeMap containers.',
    },
    simulationNote:
      'Implements standard unbalanced BST insertion & 4 traversals in browser SVG canvas (no AVL auto-rotation).',
    quiz: {
      question: 'Which traversal on a valid Binary Search Tree produces output in sorted ascending order?',
      options: ['Preorder', 'Inorder', 'Postorder', 'Level Order'],
      correctIndex: 1,
      explanation:
        'Inorder processes all smaller left subtree nodes, then current node, then all larger right subtree nodes.',
    },
  },

  dp: {
    id: 'dp',
    title: 'Dynamic Programming: Overlapping Subproblems & Tabulation',
    category: 'Dynamic Programming',
    complexityHint: 'Knapsack O(nW) · Coin Change O(n · Amount) · LCS O(|s1| · |s2|)',
    summary:
      'Solves combinatorial optimization problems by storing small base-case subproblems in a table and building larger states deterministically.',
    introduction: {
      whatItIs:
        'Tabulation converts exponential recursive branching into polynomial-time iterative table transitions.',
      whyItMatters:
        'Turns impossible O(2^n) naive searches into instant millisecond solutions for diffs, routing, budgeting, and bioinformatics.',
      problemSolved:
        'Eliminates solving identical overlapping subproblems millions of times repeatedly.',
    },
    theory: {
      intuition:
        'Start from trivial empty/zero base states in row/column 0, then compute each next cell directly from already-solved smaller neighbors.',
      mechanics:
        '0/1 Knapsack maximizes include vs exclude item value; Coin Change tracks minimum coins needed per sub-amount; LCS adds 1 on matching characters or carries max(top, left).',
      architecture:
        'Base Cases Row/Col 0 -> State Transition Recurrence -> Tabulation Grid -> Green Final Optimal Cell + Backtracked Solution',
      keyTerms: [
        { term: 'Overlapping Subproblems', definition: 'Identical smaller states revisited across different decision paths.' },
        { term: 'Optimal Substructure', definition: 'Global optimum derives from optimal solutions of sub-states.' },
        { term: 'Tabulation Grid', definition: 'Bottom-up matrix filled deterministically from smaller to larger indices.' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Tracing Optimal Choice Across Tabulation Matrices',
      exampleSteps: [
        'Inspect row 0 / column 0 base zeros in the active DP matrix.',
        'Trace how intermediate cells lead into the dark-green highlighted final bottom-right cell.',
        'Switch tabs between Knapsack, Coins, and LCS in the left sidebar (syncing ?algo= in URL) and tweak inputs.',
      ],
      watchFor: [
        'Compare pseudo-polynomial capacity scaling in Knapsack/Coins (`O(nW)` / `O(nA)`) vs pure string lengths `O(MN)` in LCS.',
      ],
      expectedOutput:
        'Dark-green terminal cell marks the final optimum, paired with selected items, minimum coin count, or reconstructed subsequence below.',
    },
    controlGuides: [
      {
        control: 'Knapsack / Coins / LCS Switcher',
        action: 'Switches between the three DP problem families and synchronizes URL parameters.',
      },
      {
        control: 'Parameter Inputs & Compute Button',
        action: 'Recomputes the entire DP table and updates both optimal cell and selected path summary.',
      },
    ],
    limitations: {
      whenToUse:
        'Use DP when recursive brute-force repeats subproblems and transitions depend on compact state parameters.',
      whenNotToUse:
        'Avoid tabulation when state dimensions explode (huge weights without coordinate compression) or subproblems never overlap.',
      realWorldUse:
        'Git line-diff LCS, spelling correction edit distance, cloud VM packing, and Bellman-Ford shortest paths.',
    },
    simulationNote:
      'Executes deterministic DP table solvers locally on compact inputs so every cell fits legibly on screen.',
    quiz: {
      question: 'Which property explains why Dynamic Programming saves massive runtime compared to naive recursion?',
      options: [
        'Randomizing pivot selections',
        'Computing each overlapping subproblem once and reusing stored table results',
        'Always running in O(1) memory',
        'Ignoring base cases',
      ],
      correctIndex: 1,
      explanation:
        'DP avoids exponential redundant work whenever recursive calls revisit identical overlapping subproblem states.',
    },
  },

  strings: {
    id: 'strings',
    title: 'KMP Pattern Matching & Prefix (π) Table',
    category: 'String Algorithms',
    complexityHint: 'Precompute π O(m) · Search O(n) · Total O(n + m)',
    summary:
      'Knuth-Morris-Pratt (KMP) matches patterns across text in linear O(n + m) time by jumping pattern cursors via the precomputed π table.',
    introduction: {
      whatItIs:
        'KMP searches a Text String (T) for occurrences of Pattern String (P) using a self-overlap prefix-suffix array (π) instead of naive text backtracking.',
      whyItMatters:
        'Guarantees linear worst-case search even on worst-case repetitive strings like "AAAAAB" in "AAAAAAAAAAAB".',
      problemSolved:
        'Avoids re-scanning previously matched text characters whenever a mismatch occurs late in a pattern.',
    },
    theory: {
      intuition:
        'Every entry π[k] records how many leading characters of Pattern P also appear immediately before index k, revealing exact safe restart offsets.',
      mechanics:
        'Step traces highlight Text String index `textIdx`, Pattern index `patternIdx`, and fallback jumps (`j = pi[j-1]`) when characters differ.',
      architecture:
        'Pattern (P) -> Compute π (Prefix-Suffix) Table -> Forward Text Scan -> Matched Green Indices',
      keyTerms: [
        { term: 'π (LPS) Table', definition: 'Longest proper prefix length of P[0..k] matching a suffix of P[0..k].' },
        { term: 'Zero Backtracking', definition: 'Text index never moves backward, locking O(n) text pass time.' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Inspecting KMP Mismatch Fallback on Pattern "ABABCABAB"',
      exampleSteps: [
        'Examine the computed π table below Pattern P before stepping.',
        'Click "Next →" repeatedly until a partial overlap mismatches and observe pattern index fallback cleanly via π.',
        'Verify green tiles mark every discovered start index inside Text String (T).',
      ],
      watchFor: [
        'Rabin-Karp Rolling Hash is intentionally NOT implemented here — `/strings` executes and teaches KMP cleanly.',
      ],
      expectedOutput:
        'Active pointers highlight in orange/green across T and P while Match Found indices summarize at bottom right.',
    },
    controlGuides: [
      {
        control: 'Text String (T) & Pattern String (P)',
        action: 'Lets you edit custom strings and recompute π + KMP step trace.',
      },
      {
        control: '← Prev / Next →',
        action: 'Steps forward and backward across individual character comparisons and π jumps.',
      },
    ],
    limitations: {
      whenToUse:
        'Use KMP when strict deterministic O(n + m) worst-case single-pattern guarantees matter.',
      whenNotToUse:
        'For multi-keyword dictionaries, use Aho-Corasick; for very long natural-language patterns, Boyer-Moore skips even more characters in average case.',
      realWorldUse:
        'Editor find/replace, bioinformatics sequence matching, and protocol packet signature scanners.',
    },
    simulationNote:
      'Executes pure browser KMP trace and π computation; Rabin-Karp is not implemented on this route.',
    quiz: {
      question: 'What information does KMP’s π[j-1] lookup tell the algorithm on a mismatch at pattern[j]?',
      options: [
        'How many characters backward to rewind the Text cursor i',
        'The next shorter pattern prefix index j that already matches immediately before the mismatch',
        'Whether the text is sorted alphabetically',
        'Total hash collisions in the string',
      ],
      correctIndex: 1,
      explanation:
        'π[j-1] gives the longest valid matched prefix length we can retain without rewinding text pointer i.',
    },
  },

  backtracking: {
    id: 'backtracking',
    title: 'Backtracking & Constraint Pruning (N-Queens)',
    category: 'Backtracking',
    complexityHint: 'Worst O(N!) with Early Conflict Branch Pruning',
    summary:
      'Builds candidate queen placements step-by-step and prunes conflicting diagonals or columns immediately instead of exploring hopeless branches.',
    introduction: {
      whatItIs:
        'Depth-first state-space search over a grid that tries valid placements, recurses to the next step, and undoes choices ("backtracks") on dead ends.',
      whyItMatters:
        'Constraint pruning shrinks astronomical combinatorial search trees into tractable real-world solvers.',
      problemSolved:
        'Eliminates testing millions of complete board permutations whose top rows already violate rules.',
    },
    theory: {
      intuition:
        'Place one queen per row/column; if a square shares row, column, or either diagonal with an existing queen, stop expanding that branch right away.',
      mechanics:
        'Each recursion step records either a queen placement, a conflict mark (`✕`), a backtrack undo, or a discovered valid N-Queens solution.',
      architecture:
        'Empty N×N Board -> Candidate Placement -> Safe Check (Col / Diagonals) -> Recurse Next or Prune & Backtrack',
      keyTerms: [
        { term: 'Branch Pruning', definition: 'Abandoning partial states as soon as any constraint breaks.' },
        { term: 'State Undo (Backtrack)', definition: 'Resetting cell to 0 after exploring a candidate subtree.' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Tracing 4×4 N-Queens Conflicts & First Solution',
      exampleSteps: [
        'Start with 4×4 board size and click "Step →" repeatedly.',
        'Watch orange `✕` flashes highlight attacked diagonal/column squares and skip entire invalid subtrees.',
        'Track Total Solutions Discovered increment as complete non-attacking boards form.',
      ],
      watchFor: [
        'Sudoku Solver is intentionally NOT implemented here — `/backtracking` renders and traces N-Queens (4×4 to 6×6).',
      ],
      expectedOutput:
        'Green ♛ markers render placed queens, orange `✕` indicates conflict checks, and Total Solutions Discovered counts valid arrangements.',
    },
    controlGuides: [
      {
        control: 'Board Size Selector (4×4..6×6)',
        action: 'Regenerates the complete N-Queens recursion trace for size N.',
      },
      {
        control: '← Undo / Step →',
        action: 'Moves step-by-step forward and backward through recursive placements and conflict prunes.',
      },
    ],
    limitations: {
      whenToUse:
        'Use backtracking when exact constraint satisfaction or complete enumeration is required with strong pruning.',
      whenNotToUse:
        'Large-N optimization instances (e.g., N=1000 scheduling) require heuristics, local search, SAT solvers, or ILP instead of pure backtracking.',
      realWorldUse:
        'Timetable constraint solving, compiler register allocation, regex engines, and SAT/CSP solvers.',
    },
    simulationNote:
      'Bounded interactive N-Queens board (4×4 to 6×6) in browser memory; Sudoku is not implemented on this route.',
    quiz: {
      question: 'Why does conflict pruning prevent N-Queens from checking all N^(N²) board combinations?',
      options: [
        'It only places queens on black squares',
        'It halts invalid partial prefixes immediately instead of filling remaining rows underneath an attack',
        'It sorts the columns numerically first',
        'It stores every failed board inside a heap',
      ],
      correctIndex: 1,
      explanation:
        'Detecting column or diagonal conflicts early cuts off huge fruitless subtrees before recursion deepens.',
    },
    stepHints: {
      conflict: 'Attack conflict detected — pruning branch and advancing candidate square.',
      solution: 'Complete valid N-Queens arrangement reached.',
    },
  },

  stack: {
    id: 'stack',
    title: 'Stack (LIFO): Bounded Sequential Storage & Top Pointer',
    category: 'Memory Structures',
    complexityHint: 'Push O(1) · Pop O(1) · Peek O(1) · Bounded Capacity: 8 Slots',
    summary:
      'Last-In, First-Out (LIFO) linear structure where all insertions and removals occur exclusively at the TOP slot.',
    introduction: {
      whatItIs:
        'A stack restricts access to a single active endpoint (`TOP`), storing items sequentially so the most recently pushed value pops first.',
      whyItMatters:
        'Every function call frame in CPU execution, browser Back history, undo stacks, and DFS traversal relies on LIFO stacks.',
      problemSolved:
        'Provides guaranteed O(1) reversal/nesting context tracking without shifting middle indices.',
    },
    theory: {
      intuition:
        'Think of stacked plates or nested function scopes: you always add on top (`Push`) and lift the topmost plate (`Pop`).',
      mechanics:
        'Backed by `StackModel(8)` with explicit overflow capacity guard (`items.length >= 8`) and underflow protection on empty pops, shifting only the `TOP` pointer index.',
      architecture:
        'Input Number -> Push / Pop / Peek -> StackModel (8-Slot Bounded Array) -> Sliding TOP Pointer Cylinder',
      keyTerms: [
        { term: 'LIFO', definition: 'Last-In, First-Out ordering between pushed and popped items.' },
        { term: 'Stack Overflow', definition: 'Attempting Push when bounded capacity (8 slots in this lab) is already full.' },
        { term: 'Stack Underflow', definition: 'Attempting Pop or Peek when occupancy is 0.' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Observing TOP Pointer Movement & Overflow Boundary',
      exampleSteps: [
        'Notice the 4 starter values [18, 42, 65, 88] with the orange TOP pointer pointing to [88].',
        'Enter a number and click Push — occupancy climbs toward 8/8 and TOP slides upward.',
        'Click Pop to watch 88/new-top exit first; push beyond 8 items to trigger the Stack Overflow warning guard.',
      ],
      watchFor: [
        'Notice only the green TOP slot can be peeked or popped directly.',
      ],
      expectedOutput:
        'Vertical cylinder slots animate active slots in orange while Top Value, Push, and Pop counters update in the left sidebar.',
    },
    controlGuides: [
      {
        control: 'Push / Pop / Peek',
        action: 'Mutates or inspects exclusively the TOP element in O(1) time with capacity & empty checks.',
      },
      {
        control: 'Clear Stack',
        action: 'Empties all slots cleanly and resets occupancy to 0/8.',
      },
    ],
    limitations: {
      whenToUse:
        'Use stacks for parenthesis matching, DFS backtracking, call-frame tracking, and expression evaluation.',
      whenNotToUse:
        'Do not use a stack when FIFO fairness is needed or arbitrary middle elements must be searched in sub-linear time.',
      realWorldUse:
        'JVM / V8 call stacks, editor Ctrl+Z undo buffers, browser Back navigation history, and syntax parsers.',
    },
    simulationNote:
      'Browser simulation backed by StackModel with a bounded 8-slot capacity so overflow behavior is observable.',
    quiz: {
      question: 'If you push 10, 20, then 30 onto an empty Stack and call Pop twice, which element remains on TOP?',
      options: ['30', '20', '10', 'None (empty)'],
      correctIndex: 2,
      explanation:
        'Pop #1 removes 30 (last in); Pop #2 removes 20; element 10 remains at TOP.',
    },
  },

  queue: {
    id: 'queue',
    title: 'Circular Buffer Queue (FIFO): Front & Rear Pointers',
    category: 'Memory Structures',
    complexityHint: 'Enqueue O(1) · Dequeue O(1) · Zero Array Shifting (Modulo Wrap)',
    summary:
      'First-In, First-Out (FIFO) circular ring buffer avoiding O(n) element shifting by wrapping Front and Rear pointers around 8 fixed slots.',
    introduction: {
      whatItIs:
        'A queue admits incoming elements at `REAR` (Enqueue) and removes the oldest waiting element at `FRONT` (Dequeue).',
      whyItMatters:
        'Ensures strict arrival-order fairness without paying O(n) array copy overhead on every dequeue.',
      problemSolved:
        'Naive `array.shift()` shifts every remaining element in O(n); circular index arithmetic `(index + 1) % capacity` keeps both ends O(1).',
    },
    theory: {
      intuition:
        'When elements leave the front slots `[0..2]`, freed slots stay reusable! Instead of shifting `[3..7]` left, the `REAR` pointer wraps around to `[0]` when new items arrive.',
      mechanics:
        'Displays BOTH View 1 (8 physical ring slots with H/T markers) and View 2 (logical HEAD -> TAIL order) from `QueueModel(8)`.',
      architecture:
        'Enqueue Input -> Rear Pointer (index+1)%8 -> 8-Slot Circular Ring Buffer -> Front Pointer Dequeue -> Logical FIFO Stream',
      keyTerms: [
        { term: 'FIFO', definition: 'First-In, First-Out delivery order preserving arrival sequence.' },
        { term: 'Circular Wrap-Around', definition: 'Modulo indexing reusing freed lower slots in O(1) time without shifting memory.' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Seeing Circular Wrap-Around Across Both Views',
      exampleSteps: [
        'Observe 5 initial values occupying slots [0..4] (`FRONT` at [0], `REAR` at [4]).',
        'Click Dequeue twice to free physical slots [0] and [1] — notice slots [2..4] NEVER shift left!',
        'Enqueue 4 new numbers to watch `REAR` wrap cleanly back into free slot [0] in View 1 while View 2 keeps logical FIFO sequence.',
      ],
      watchFor: [
        'Compare View 1 (Physical Circular Buffer) vs View 2 (Logical FIFO Transit Stream) whenever Front index > Rear index.',
      ],
      expectedOutput:
        'Physical slots show `FRONT`/`REAR`/`H/T` tags and `Active`/`Full`/`Empty` buffer state cleanly.',
    },
    controlGuides: [
      {
        control: 'Enqueue / Dequeue / Peek / Clear',
        action: 'Modifies `QueueModel(8)` front/rear ring pointers in constant O(1) steps with overflow/empty guards.',
      },
    ],
    limitations: {
      whenToUse:
        'Use circular FIFO queues for BFS traversal, OS task scheduling, print/IO buffers, and bounded producer-consumer rings.',
      whenNotToUse:
        'Not suitable when highest-priority items must jump ahead of older arrivals (use a Binary Heap / Priority Queue instead).',
      realWorldUse:
        'Linux kernel ring buffers, CPU run queues, audio/video streaming jitter buffers, and HTTP worker pools.',
    },
    simulationNote:
      'In-browser QueueModel circular ring of capacity 8 showing physical slot indices alongside logical order.',
    quiz: {
      question: 'Why does a circular buffer queue achieve O(1) Dequeue compared to calling Array.shift() on a flat JavaScript array?',
      options: [
        'Circular buffers sort elements descending automatically',
        'Only the FRONT index advances modulo capacity without moving remaining elements in memory',
        'Circular buffers disable capacity limits',
        'Dequeue deletes from the REAR instead',
      ],
      correctIndex: 1,
      explanation:
        'Advancing `head = (head + 1) % capacity` updates one integer pointer instead of copying n−1 elements.',
    },
  },

  'linked-list': {
    id: 'linked-list',
    title: 'Linked List: Pointer Nodes Across Singly, Doubly & Circular Topologies',
    category: 'Memory Structures',
    complexityHint: 'O(1) Head/Tail Mutation · O(n) Index Traversal & Search',
    summary:
      'Links non-contiguous heap nodes via `next` (and optional `prev` / circular `tail -> head`) pointers rather than contiguous array indices.',
    introduction: {
      whatItIs:
        'Each node stores a data value plus reference pointer(s) linking logically ordered slots anywhere in memory.',
      whyItMatters:
        'Demonstrates pointer manipulation (`head = head.next`), O(1) endpoint splicing, and pointer tradeoffs vs contiguous arrays.',
      problemSolved:
        'Grows or trims endpoints without allocating fixed capacities or shifting subsequent array elements.',
    },
    theory: {
      intuition:
        'Instead of sitting side-by-side at `base + i * size`, nodes find neighbors by following `→` arrows; in Doubly lists, `←` lets traversal move backward too.',
      mechanics:
        'Switching between `singly`, `doubly`, and `circular` updates pointer arrows (`→`, `←`, `⟲ loops to HEAD`, `NULL`) immediately while maintaining `HEAD` and `TAIL` bounds in `LinkedListModel`.',
      architecture:
        'Topology Variant (`singly`/`doubly`/`circular`) -> HEAD / TAIL Pointers -> Node Cards + Link Connectors -> Traversal Pulse',
      keyTerms: [
        { term: 'HEAD / TAIL', definition: 'Entry and terminal node pointers tracking list boundaries.' },
        { term: 'Null Termination', definition: 'Marks end of Singly/Doubly chains; Circular links TAIL back to HEAD.' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Comparing Singly, Doubly & Circular Pointer Loops',
      exampleSteps: [
        'Inspect starter chain [12 → 24 → 36 → 48 → NULL] with HEAD=12 and TAIL=48.',
        'Switch topology pills (`singly` / `doubly` / `circular`) to watch bidirectional `←` arrows and `⟲ loops to HEAD` change live.',
        'Try `+ Insert Head`, `- Delete Head`, `+ Insert Tail`, and `▶ Traverse` to trace node visitation.',
      ],
      watchFor: [
        'Random access (reaching element k) cannot compute `base + k` directly — pointer hops cost O(n).',
      ],
      expectedOutput:
        'Updates Total Nodes, HEAD, and TAIL readouts plus live green/amber node badges and animated traversal highlighting.',
    },
    controlGuides: [
      {
        control: 'singly / doubly / circular Buttons',
        action: 'Switches pointer connector visuals and underlying LinkedListModel topology.',
      },
      {
        control: '+ Insert Head / + Insert Tail / - Delete Head / - Delete Tail',
        action: 'Mutates endpoints and re-links HEAD/TAIL pointers.',
      },
      {
        control: '▶ Traverse / Clear List',
        action: 'Sequentially walks from HEAD along active links or resets the list to empty.',
      },
    ],
    limitations: {
      whenToUse:
        'Use linked structures when frequent O(1) splicing/unlinking with known node references matters (e.g., LRU cache doubly-linked nodes).',
      whenNotToUse:
        'Avoid linked lists for random indexing (`arr[i]`) or tight CPU-cache numerical scanning — contiguous arrays outperform pointer chasing.',
      realWorldUse:
        'Hash-map LRU eviction chains, OS free-memory blocks, and browser tab/playlist sequences.',
    },
    simulationNote:
      'Browser LinkedListModel simulation rendering current sidebar operations (head/tail insert/delete, topology switch, and traverse).',
    quiz: {
      question: 'Why does finding the 500th element in a Linked List take O(n) instead of O(1) like an array?',
      options: [
        'Linked lists sort values alphabetically on access',
        'Nodes are not contiguous in memory, so pointers must be followed sequentially node by node from HEAD',
        'HEAD and TAIL cannot coexist in a linked list',
        'Deleting from HEAD automatically compacts the entire heap',
      ],
      correctIndex: 1,
      explanation:
        'Without contiguous memory offsets, accessing index k requires following k pointer links starting from HEAD.',
    },
  },

  heap: {
    id: 'heap',
    title: 'Binary Heap & Priority Queue (Tree + Array Mapping)',
    category: 'Memory Structures',
    complexityHint: 'Peek Root O(1) · Insert (Sift-Up) & Extract Root (Sift-Down) O(log n)',
    summary:
      'Maintains a complete binary tree inside a flat array where every parent dominates (Max-Heap) or stays smaller than (Min-Heap) its children.',
    introduction: {
      whatItIs:
        'A partial ordering tree structure giving instant O(1) access to the highest-priority or smallest key and O(log n) updates.',
      whyItMatters:
        'Powers Dijkstra’s shortest-path priority queue, OS task schedulers, Top-K streaming leaderboards, and Heap Sort.',
      problemSolved:
        'Maintains running min/max extremes dynamically without re-sorting the entire collection (`O(n log n)`) on each arrival.',
    },
    theory: {
      intuition:
        'Every element is packed level-by-level left-to-right into a dense array. No node pointers are required because index math locates relatives immediately!',
      mechanics:
        'For any index `i`, parent is `Math.floor((i - 1) / 2)`, left child is `2i + 1`, and right child is `2i + 2`. Switching between Max-Heap and Min-Heap triggers bottom-up `Heapify` and verifies invariant validity.',
      architecture:
        'Insert/Extract -> Sift-Up / Sift-Down Swaps -> Synchronized SVG Complete Tree + Flat Array [2i+1, 2i+2] View',
      keyTerms: [
        { term: 'Heap Invariant', definition: 'Parent >= Children (Max-Heap) or Parent <= Children (Min-Heap).' },
        { term: 'Sift-Up / Sift-Down', definition: 'Swapping violated parent/child pairs along one root-to-leaf path (<= log n height).' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Sifting a Large Value Up & Checking Array Index Alignment',
      exampleSteps: [
        'Observe Max-Heap starter array `[90, 75, 80, 50, 65, 45, 70]` rendered as BOTH SVG Tree and Array Cells.',
        'Insert `99` and click `Insert (Sift-Up)` — watch it bubble upward to replace root `90` in <= 3 swaps.',
        'Click `Extract Root` to watch last leaf swap to root and sift down, or switch `Max-Heap` <-> `Min-Heap`.',
      ],
      watchFor: [
        'Check left sidebar Invariant Check badge (`✓ Valid`) alongside Tree Height `⌊log2(n)⌋`.',
      ],
      expectedOutput:
        'Both top SVG tree and bottom array representation update identically with green root `[0]` and orange swapped indices.',
    },
    controlGuides: [
      {
        control: 'Max-Heap / Min-Heap Toggle',
        action: 'Converts comparator polarity and re-heapifies existing keys cleanly.',
      },
      {
        control: 'Insert (Sift-Up) / Extract Root',
        action: 'Appends + bubbles up or removes `[0]` + sifts down while animating active indices.',
      },
      {
        control: 'Build Sample / Clear',
        action: 'Reloads the balanced 7-element sample heap or clears all nodes.',
      },
    ],
    limitations: {
      whenToUse:
        'Use Binary Heaps when you repeatedly need the min or max element under streaming inserts/extractions.',
      whenNotToUse:
        'Do not use a Heap for arbitrary value lookups (`search(x)` is O(n)) or sorted range scans (use a BST/B-Tree instead).',
      realWorldUse:
        'Dijkstra/A* open-frontier priority queues, streaming median dual-heaps, and OS real-time schedulers.',
    },
    simulationNote:
      'In-browser HeapModel simulation keeping SVG tree coordinates and underlying contiguous array synchronized.',
    quiz: {
      question: 'In a 0-indexed array storing a Binary Heap, where are the left and right children of index `i` located?',
      options: [
        'i + 1 and i + 2',
        '2i + 1 and 2i + 2',
        'i / 2 and i * 2',
        'At the end of the array only',
      ],
      correctIndex: 1,
      explanation:
        'Dense level-order packing guarantees left child = 2i + 1 and right child = 2i + 2 for 0-based arrays.',
    },
  },

  'hash-table': {
    id: 'hash-table',
    title: 'Hash Table: Hashing, Collisions, Load Factor & Resizing',
    category: 'Memory Structures',
    complexityHint: 'Avg Lookup/Insert/Delete O(1) · Worst All-Collide O(n)',
    summary:
      'Maps arbitrary string keys directly into fixed bucket slots via deterministic polynomial hashing, resolving slot collisions via chaining or probing.',
    introduction: {
      whatItIs:
        'An associative key-value table computing bucket index `h(key) % capacity` so lookups jump straight to a slot without scanning.',
      whyItMatters:
        'Dictionaries, JavaScript `Map`/`Object`, database hash joins, and Redis in-memory key dictionaries run on hash table principles.',
      problemSolved:
        'Delivers average O(1) lookups even as stored pairs scale into millions — provided collisions and load factor stay managed.',
    },
    theory: {
      intuition:
        'Distinct keys sometimes hash to the same slot (a collision). Separate Chaining hangs a short linked chain inside each slot; Linear Probing scans forward slot-by-slot until finding an empty/matching bucket.',
      mechanics:
        'Uses polynomial hash `h(key) = (∑ c × 31^i) % capacity`. In Linear Probing, deleting inserts a `TOMBSTONE` marker so ongoing search probe chains do not break prematurely; `Resize` re-hashes pairs when capacity switches between 10 and 16.',
      architecture:
        'Key String -> Polynomial Hash `h(key) % C` -> Bucket Slot -> Chaining List OR Linear Probing (+ Tombstones)',
      keyTerms: [
        { term: 'Load Factor (α)', definition: 'Ratio `storedPairs / capacity`; high α increases collision probability.' },
        { term: 'Separate Chaining', definition: 'Each slot holds a bucket chain of colliding keys.' },
        { term: 'Tombstone', definition: 'Special deleted-slot marker preserving Linear Probing search chains.' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Triggering & Resolving Collisions Across Chaining vs Probing',
      exampleSteps: [
        'Inspect starter keys (`alpha`, `beta`, `gamma`, `delta`) with capacity 10 and Load Factor α = 0.4.',
        'Insert several new key-value pairs until Total Collisions > 0 and read the step-by-step EXECUTION TRACE at bottom.',
        'Switch between Separate Chaining and Linear Probing, delete a key to observe `TOMBSTONE`, then click Resize (→ 16) to watch re-hashing.',
      ],
      watchFor: [
        'Watch Total Probes climb sharply as Load Factor α approaches 1.0 under Linear Probing ("clustering").',
      ],
      expectedOutput:
        'Highlights the probed bucket index in orange and records hash + probe steps inside EXECUTION TRACE.',
    },
    controlGuides: [
      {
        control: 'Chaining / Linear Probe',
        action: 'Switches collision resolution policy across all existing buckets cleanly.',
      },
      {
        control: 'Store Pair (Hash & Insert) · Lookup Key · Delete Key',
        action: 'Computes polynomial hash trace and updates Load Factor, Collisions, and Probes counters.',
      },
      {
        control: 'Resize (→ 16 / → 10) / Clear Table',
        action: 'Re-hashes keys into new bucket capacity or empties all slots.',
      },
    ],
    limitations: {
      whenToUse:
        'Use hash tables for exact-key lookups, caches, frequency maps, and O(1) membership sets.',
      whenNotToUse:
        'Hash tables have unordered buckets — never use plain hashing for sorted range queries (`BETWEEN a AND b`) or prefix autocompletion (use B-Trees/Tries).',
      realWorldUse:
        'JSON/object dictionaries, compiler symbol tables, Redis keyspace hash dict, and caching layers.',
    },
    simulationNote:
      'Browser HashTableModel computing polynomial hash mod 10/16 deterministically without real persistent storage.',
    quiz: {
      question: 'Why does Linear Probing mark deleted slots with a TOMBSTONE instead of resetting them straight to null?',
      options: [
        'To prevent memory allocation errors in JavaScript',
        'So lookups for later keys that probed past that slot during insertion don’t stop prematurely at null',
        'To sort keys alphabetically inside buckets',
        'To convert Separate Chaining into a Binary Heap',
      ],
      correctIndex: 1,
      explanation:
        'A raw null slot stops linear probing loops too early, causing keys placed further along the cluster to appear missing.',
    },
  },

  redis: {
    id: 'redis',
    title: 'Redis Architecture, Caching, Data Types & Eviction (Conceptual Scope)',
    category: 'System Design & Caching Reference',
    complexityHint: 'In-Memory RAM Access (~sub-ms local) · O(1) String/Hash/Set/List Ops · O(log n) Sorted Sets',
    summary:
      'Conceptual engineering reference explaining Redis internals, data types, TTL expiration, caching patterns, and AlgoMania’s exact current Redis scope.',
    introduction: {
      whatItIs:
        'Redis (Remote Dictionary Server) is an in-memory data structure store used as an ultra-fast cache, session store, rate-limiter, and pub/sub or stream engine.',
      whyItMatters:
        'Disk-backed relational databases incur disk I/O and heavy lock contention at scale; serving hot keys directly from RAM protects primary databases from traffic spikes.',
      problemSolved:
        'Reduces p99 read latency from milliseconds of disk/join queries down to fast in-memory dictionary operations.',
    },
    theory: {
      intuition:
        'Redis keeps active datasets directly in RAM rather than waiting on random disk seeks, processing commands over an epoll/kqueue single-threaded command event loop (eliminating mutex lock contention between threads).',
      mechanics:
        'Core data types match specific access patterns: Strings (counters `INCR`, serialized JSON), Hashes (`HGET`/`HSET` object fields), Lists (`LPUSH`/`RPOP` queues), Sets (`SADD` unique members), Sorted Sets (`ZADD`/`ZRANGE` leaderboards via skip list + hash dict), and Streams (`XADD` append logs). Memory bounds rely on `TTL` expiry (passive on read + active random sampling) and eviction policies (`allkeys-lru`, `allkeys-lfu`, `volatile-ttl`, `noeviction`).',
      architecture:
        'App Service -> Lookup Redis RAM (Hit? Return fast!) -> Cache Miss -> Query Primary DB -> Write Back with TTL (`SET key val EX 60`)',
      keyTerms: [
        { term: 'Cache Hit vs Miss', definition: 'Hit serves directly from Redis RAM; Miss falls through to DB and populates cache.' },
        { term: 'TTL (Time-To-Live)', definition: 'Automatic key expiration deadline preventing stale cache bloat.' },
        { term: 'Eviction (LRU / LFU)', definition: 'Discarding least-recently or least-frequently used keys once `maxmemory` is full.' },
        { term: 'Redis vs Kafka', definition: 'Redis optimizes mutable low-latency RAM state; Kafka optimizes durable disk commit logs and replayable multi-group streams.' },
      ],
    },
    walkthrough: {
      exampleTitle: 'Cache-Aside Read Pattern & Rate Limiter Flow',
      exampleSteps: [
        'Step 1 (Cache Hit): Client calls `GET profile:42`; Redis finds key in RAM and returns immediately with 0 DB load.',
        'Step 2 (Cache Miss): First request for `profile:99` returns `nil`; backend reads PostgreSQL, then sets `SET profile:99 <json> EX 300`.',
        'Step 3 (Compare vs Brokers): Visit AlgoMania Kafka Lab 04 (`/labs/kafka?lab=lab-04`) to contrast Kafka durable partition logs vs queues & pub/sub.',
      ],
      watchFor: [
        'Scope Check: AlgoMania currently provides Redis theory in System Design Notes Ch. 03 and Kafka Lab 04 comparisons — there is NO standalone `/labs/redis` interactive server simulator in the repository yet.',
      ],
      expectedOutput:
        'Conceptual reference only: read this guide alongside System Design Notes (`/system-design-notes`) and Kafka Lab 04 (`/labs/kafka?lab=lab-04`).',
    },
    controlGuides: [
      {
        control: 'Kafka Lab 04 (`/labs/kafka?lab=lab-04`)',
        action: 'Interactive comparison contrasting ephemeral pub/sub & queues with Kafka’s durable append-only log.',
      },
      {
        control: 'System Design Notes (`/system-design-notes`)',
        action: 'Covers Chapter 03 ("Redis & Sharded Counters: Why Memory Saves You") in printable/viewable notes.',
      },
    ],
    limitations: {
      whenToUse:
        'Use Redis for hot-key caching, distributed locks/rate limiters, real-time Sorted Set leaderboards, and ephemeral session storage.',
      whenNotToUse:
        'Never treat volatile un-replicated Redis RAM as your sole primary system of record for financial/audit data, or store datasets vastly exceeding RAM capacity.',
      realWorldUse:
        'API token-bucket rate limiters, gaming Sorted Set leaderboards, e-commerce session carts, and sharded viral like counters.',
    },
    simulationNote:
      'Verified Scope Disclosure: AlgoMania does NOT currently include an interactive `/labs/redis` simulator or live Redis instance connection; Redis content exists strictly as conceptual system-design guidance and Lab 04 comparison material.',
    quiz: {
      question: 'Which description accurately separates Redis from Apache Kafka in production architectures?',
      options: [
        'Redis replaces relational SQL schemas for multi-terabyte joins; Kafka stores temporary CSS assets',
        'Redis excels at low-latency mutable in-memory structures & caching with TTL/eviction; Kafka excels at durable partitioned disk event logs with consumer replay',
        'Kafka deletes every message on first read, while Redis never supports TTL expiration',
        'Neither system can be scaled horizontally across shards/partitions',
      ],
      correctIndex: 1,
      explanation:
        'Redis optimizes fast in-memory state/caching/leaderboards (with optional persistence), while Kafka persists durable partitioned event logs for independent consumer replay.',
    },
  },
};

export const TOPIC_OVERRIDES = {
  sorting: {
    bubble: {
      title: 'Bubble Sort: Adjacent Swap Passes & Early Termination',
      complexityHint: 'Best O(n) · Avg/Worst O(n²) · Space O(1) · Stable',
    },
    selection: {
      title: 'Selection Sort: Global Minimum Selection (Minimal Swaps)',
      complexityHint: 'Best/Avg/Worst O(n²) · Comparisons n(n−1)/2 · Swaps ≤ n−1',
    },
    insertion: {
      title: 'Insertion Sort: Adaptive Ordered Prefix Shifting',
      complexityHint: 'Best O(n) · Avg/Worst O(n²) · Space O(1) · Stable',
    },
    merge: {
      title: 'Merge Sort: Divide, Conquer & Stable Merge',
      complexityHint: 'Best/Avg/Worst O(n log n) · Space O(n) · 0 Swaps (Writes)',
    },
    quick: {
      title: 'Quick Sort: Pivot Partitioning & In-Place Recursion',
      complexityHint: 'Avg O(n log n) · Worst O(n²) · Stack Space O(log n)',
      stepHints: {
        pivot: 'Selected pivot index; partitioning smaller keys left and larger right.',
      },
    },
    heap: {
      title: 'Heap Sort: Max-Heap Extraction Without Auxiliary Array',
      complexityHint: 'Best/Avg/Worst O(n log n) · Space O(1) · Unstable',
    },
    shell: {
      title: 'Shell Sort: Diminishing-Gap Insertion Passes',
      complexityHint: 'Avg ~O(n^(3/2)) / Gap-Dependent · Worst O(n²) · Space O(1)',
    },
    counting: {
      title: 'Counting Sort: Non-Comparison Frequency Placement (Supports Negatives)',
      complexityHint: 'O(n + k) · 0 Element Comparisons · Offset Shifts Negative Keys',
    },
    radix: {
      title: 'Radix Sort: LSD Digit-Bucket Distribution (Supports Negatives)',
      complexityHint: 'O(d · (n + b)) · 0 Element Comparisons · Sign-Separated Buckets',
    },
  },
  searching: {
    linear: {
      title: 'Linear Search: Sequential Scan (Works on Any Unsorted/Sorted Input)',
      complexityHint: 'Best O(1) · Avg/Worst O(n) · No Sorted Precondition',
    },
    binary: {
      title: 'Binary Search: Logarithmic Midpoint Halving',
      complexityHint: 'Best O(1) · Avg/Worst O(log n) · Requires Sorted Array',
    },
    jump: {
      title: 'Jump Search: Monotonic √n Block Skipping',
      complexityHint: 'Time O(√n) · Space O(1) · Requires Sorted Array',
      walkthrough: {
        exampleTitle: 'Block Jumps of √10 = 3 on [8, 15, 23, 34, 42, 56, 67, 78, 89, 95]',
        exampleSteps: [
          'Target = 42 triggers jump cursor checks advancing deterministically by block size 3.',
          'Once block tail exceeds 42, Search performs a short backward-bounded linear scan inside that block.',
          'Handles small arrays, target < first, and target > last cleanly with zero infinite loops.',
        ],
        watchFor: [
          'Only indices inside the narrowed [prev, step] block remain active once linear scan starts.',
        ],
        expectedOutput:
          'Highlights each jumped block endpoint in orange before locking match [4] = 42 in green.',
      },
    },
    interpolation: {
      title: 'Interpolation Search: Proportional Position Probe',
      complexityHint: 'Avg O(log log n) · Worst O(n) · Requires Sorted Numeric Array',
      walkthrough: {
        exampleTitle: 'Proportional Index Probe & Equal-Endpoint Guard',
        exampleSteps: [
          'Computes estimated probe index proportional to `(target - arr[low]) / (arr[high] - arr[low])`.',
          'If `arr[low] === arr[high]` (single-element window or duplicates), checks equality directly without dividing by zero.',
          'Works best when sorted keys grow roughly linearly across the active window.',
        ],
        watchFor: [
          'Watch the badge report `Avg O(log log n) · Worst O(n)` rather than assuming uniform speed on exponential data.',
        ],
        expectedOutput:
          'Converges on uniform sorted numbers in minimal probes; terminates cleanly without NaN even on constant arrays.',
      },
    },
  },
  graphs: {
    bfs: {
      title: 'Breadth-First Search (BFS): FIFO Hop-Distance Frontier',
      complexityHint: 'Time O(V + E) · Shortest Path by Edge Count',
    },
    dfs: {
      title: 'Depth-First Search (DFS): Recursive Branch Exploration',
      complexityHint: 'Time O(V + E) · Cycle & Reachability Discovery',
    },
    dijkstra: {
      title: 'Dijkstra: Greedy Non-Negative Shortest Path',
      complexityHint: 'Time O((V + E) log V) · Non-Negative Edge Weights Only',
    },
    astar: {
      title: 'A* Search: Heuristic-Guided Optimal Pathfinding',
      complexityHint: 'Time O((V + E) log V) · f(n) = g(n) + h(n)',
    },
    bellman: {
      title: 'Bellman-Ford: V−1 Edge Relaxations (Negative Weights Supported)',
      complexityHint: 'Time O(V · E) · Detects Negative Cycles',
    },
    kruskal: {
      title: 'Kruskal’s MST: Sorted Edge Acceptance via Union-Find',
      complexityHint: 'Time O(E log E) · Minimum Total Weight Without Cycles',
    },
    topological: {
      title: 'Topological Sort (Kahn’s DAG Ordering): Zero In-Degree Scheduling',
      complexityHint: 'Time O(V + E) · Requires Directed Acyclic Graph (DAG)',
    },
  },
  dp: {
    knapsack: {
      title: '0/1 Knapsack: Weight-Constrained Optimal Subset Selection',
      complexityHint: 'Time O(N · W) · Space O(N · W)',
    },
    coin: {
      title: 'Coin Change: Minimum Coins Optimal Substructure',
      complexityHint: 'Time O(N · Amount) · Unbounded Coin Reuse',
      walkthrough: {
        exampleTitle: 'Building Optimal Coin Counts for Amount = 11 with [1, 2, 5]',
        exampleSteps: [
          'Initialize base `dp[0] = 0` coins needed for amount 0.',
          'For each sub-amount 1..11, try subtracting each available coin and compute `1 + dp[subAmount - coin]`.',
          'Confirm minimum for 11 settles at 3 coins (5 + 5 + 1).',
        ],
        watchFor: [
          'Unreachable amounts preserve an infinity sentinel reported gracefully as impossible.',
        ],
        expectedOutput:
          'Green terminal cell displays minimum coin count (`3`) matching the bottom summary bar.',
      },
    },
    lcs: {
      title: 'Longest Common Subsequence (LCS): 2D Prefix Matching',
      complexityHint: 'Time O(M · N) · Diagonal +1 on Character Match',
      walkthrough: {
        exampleTitle: 'Aligning "AGGTAB" vs "GXTXAYB"',
        exampleSteps: [
          'Row 0 and Col 0 initialize all empty-prefix LCS lengths to 0.',
          'Whenever `s1[i-1] === s2[j-1]`, cell `(i,j)` adds `1 + dp[i-1][j-1]` diagonally.',
          'When characters differ, cell inherits `max(dp[i-1][j], dp[i][j-1])`.',
        ],
        watchFor: [
          'Subsequence characters do not need to be contiguous like substring matching in KMP.',
        ],
        expectedOutput:
          'Bottom-right green cell shows length (`4`) and reconstructs `GTAB` in the summary bar.',
      },
    },
  },
  'linked-list': {
    singly: {
      title: 'Singly Linked List: Forward `next` Pointers to NULL',
      complexityHint: 'O(1) Insert/Delete Head · O(1) Insert Tail · O(n) Tail Delete/Search',
    },
    doubly: {
      title: 'Doubly Linked List: Bidirectional `prev` ↔ `next` Pointers',
      complexityHint: 'O(1) Insert/Delete Both Ends · Extra prev Pointer per Node',
    },
    circular: {
      title: 'Circular Linked List: Ring Topology (`TAIL.next -> HEAD`)',
      complexityHint: 'Continuous Ring Traversal · Guard Loops via Node Count / Start Check',
    },
  },
};



/**
 * Resolves a normalized learning guide safely for any labId + optional topicId.
 * Returns { found: boolean, guide: normalizedGuide, requestedLabId, requestedTopicId }.
 */
export function getEducationGuide(labId, topicId = null) {
  const safeLab = typeof labId === 'string' ? labId.trim().toLowerCase() : '';
  const safeTopic = typeof topicId === 'string' ? topicId.trim().toLowerCase() : '';

  const baseRaw = safeLab ? EDUCATION_GUIDES[safeLab] : null;
  if (!baseRaw) {
    return {
      found: false,
      requestedLabId: safeLab,
      requestedTopicId: safeTopic,
      guide: normalizeLearningGuide(null, {
        id: safeLab || 'unconfigured',
        title: safeLab ? `${safeLab.toUpperCase()} — Guide Coming Soon` : 'Educational Guide Pending',
      }),
    };
  }

  const override = safeTopic && TOPIC_OVERRIDES[safeLab]?.[safeTopic]
    ? TOPIC_OVERRIDES[safeLab][safeTopic]
    : null;

  const mergedRaw = override
    ? {
      ...baseRaw,
      ...override,
      id: `${safeLab}:${safeTopic}`,
      stepHints: {
        ...(baseRaw.stepHints || {}),
        ...(override.stepHints || {}),
      },
    }
    : baseRaw;

  return {
    found: true,
    requestedLabId: safeLab,
    requestedTopicId: safeTopic,
    guide: normalizeLearningGuide(mergedRaw, {
      id: safeLab,
      title: baseRaw.title,
      category: baseRaw.category,
    }),
  };
}

export function listRegisteredGuideIds() {
  return Object.keys(EDUCATION_GUIDES);
}