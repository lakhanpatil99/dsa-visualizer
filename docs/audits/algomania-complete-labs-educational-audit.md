# AlgoMania — Complete Website, Interactive Labs & Educational Experience Audit

**Audit Date:** 2026-12-15  
**Repository Root:** `D:\download\dsa-visualizer-main\dsa-visualizer-main`  
**Branch Audited:** `feature/new-certificate-seals`  
**HEAD Commit:** `5cd5f33` (`feat(certificates): replace certificate seals with 4K SVG and 2048px PDF seal assets`)  
**Audit Mode:** **PHASE 0 READ-ONLY INVESTIGATION** — Zero application source code modified; this document (`docs/audits/algomania-complete-labs-educational-audit.md`) is the sole new artifact created.

---

## Severity & Classification Legend

- **P0 (Critical Correctness / Production Risk):** Infinite loops, runtime `NaN`/crashes, severely broken counters/logic in live interactive execution, or risk to production stability.
- **P1 (Major Educational / Usability Gap):** Advertised but unimplemented features, missing conceptual explanations across core CS/system-design labs, dead UI wiring, or confusing interactions that mislead beginners.
- **P2 (Important Improvement):** Static pseudocode highlighting, missing guided walkthroughs, UI polish, heuristic estimation clarity, or missing unit/UI test coverage.
- **P3 (Optional Enhancement):** Supplementary analogies, extra scenarios, advanced challenges, or quality-of-life conveniences.

*Software bugs and missing educational content are explicitly separated throughout this report.*

---

## 1. Executive Summary

AlgoMania is a **Next.js 14.2.32 (Pages Router)** educational platform combining **DSA visualizers**, **real-world system design / distributed systems browser labs**, **coding competitions with tiered certificates**, **paid Razorpay digital products**, **paid internships**, and **live webinars**.

### Key Audit Findings at a Glance

1. **Clear Split in Educational Maturity:**
   - The **Distributed Systems Labs** (`/labs/kafka` and `/labs/message-broker`) and **Homepage Interactive Showcases** (`/`) already deliver modern, guided educational experiences (`LearningPanel.js` in Kafka; `LabLearningExperience.js` with interactive quizzes and `localStorage` completion tracking in Message Broker; live synchronized pseudocode on homepage cards).
   - Conversely, almost all **core DSA Visualizers** (`/sorting`, `/graphs`, `/trees`, `/strings`, `/backtracking`, `/dynamic-programming`, `/compare`, `/graphs/route-lab`, and all 6 routes under `/data-structures/*`) provide minimal static `ComplexityBox` + un-synchronized `PseudocodePanel` (hardcoded `currentLine={1}`) with **zero structured theory, intuition, internal mechanics, real-world context, or knowledge checks**. Only `/app` (`SortingStudioPro.js`) synchronizes pseudocode lines and supports multi-algorithm telemetry comparison.
2. **No Redis Lab Exists (P1 Documentation / Discovery Gap):**
   - There is **no `/labs/redis` route** and **no Redis interactive simulator** anywhere in the repository. Redis currently appears only as a topic key (`'redis'`) in homepage `ConceptDiscoveryGrid.js`, a sample post title in `lib/home/realWorldSimulations.js` (`"How Sharded Redis Counters Survive 1M Likes/Min"`), and Chapter 03 of the paid PDF playbook (`pages/system-design-notes.js`).
3. **Advertised but Unimplemented DSA Features (P1):**
   - **AVL Trees** are advertised in `src/components/Navbar.js` (`badge: 'BST & AVL'`) and `pages/trees.js`, but `src/pages/TreeVisualizer.js` only implements standard BST insertion and traversals (no AVL rotations, no delete/search UI controls).
   - **Rabin-Karp** and **Sudoku Solver** are listed in `src/engine/AlgorithmRegistry.js` (`/strings?algo=rabin_karp`, `/backtracking?algo=sudoku`), but `pages/strings.js` only runs KMP and `pages/backtracking.js` only runs N-Queens.
   - Deep links like `/sorting?algo=quick` or `/graphs?algo=dijkstra` ignore the `?algo=` query parameter on initial load in several legacy visualizers.
4. **Critical Numerical & Simulation Bugs Discovered (P0 / P1):**
   - **P0 — Infinite Loop in Jump Search (`src/data-structures/models/SearchingModel.js:159-180`):** `const step = Math.floor(Math.sqrt(n))` is never incremented inside the jump `while` loop (`step += Math.floor(Math.sqrt(n))` missing), freezing the browser tab whenever `target > array[Math.floor(Math.sqrt(n)) - 1]` (which occurs immediately with the default array + default target `42`).
   - **P0 — Division by Zero in Interpolation Search (`SearchingModel.js:240` & `src/algorithms/searching/searching.js:191`):** Empirical check on `[5, 5, 5, 5]` targeting `5` produces `index: NaN, currentValue: undefined` because `array[high] - array[low] === 0`.
   - **P0/P1 — Incorrect Sorting Performance Counters & Stale State:** `quickSort.js` passes `compIdx = -1` so `SortingVisualizer` and `/compare` record **0 comparisons**; `selectionSort.js` double-counts comparisons on minimum updates; `mergeSort.js` counts tail flush writes as comparisons; `SortingVisualizer.js:202` reads stale React `currentStep` state (`0`) for `totalSteps`; `pages/compare.js` runs two sorts **sequentially** while claiming side-by-side latency (which also measures `setTimeout` animation frames).
   - **P1 — Kafka Payment Lab Offset Counter Desync (`src/components/kafka/labs/LabPaymentSection.js:95-98, 150-151`):** Reads `offsetCountersRef.current[num % 3]` while routing via `deterministicHash(paymentId) % 3` and incrementing `offsetCountersRef.current[initialEvt.partition]`. Also contains `wasCompleted || true` (always truthy).
   - **P1 — Audio Event Mismatches:** `pages/strings.js` checks `st.type === 'match'` / `'pattern_found'` while `kmp.js` emits `'match_found'`; `pages/backtracking.js` checks `st.action` while `nQueens.js` emits `st.type`.
5. **Verification Baseline:**
   - `npm test` (`node --test tests/*.test.mjs`): **388 tests across 62 suites passed, 0 failed, 0 skipped** (duration ~20.95s).
   - `npm run build` (`next build` on Next 14.2.32): **Succeeded (`BUILD_EXIT=0`)**, compiling all **46 static/ISR pages** plus API routes.
   - `npm run lint` (`next lint`): **Exited with code 1 (`LINT_EXIT=1`)** because ESLint interactive setup has never been configured.

---

## 2. Verified Project Architecture

- **Framework:** Next.js `14.2.32` (**Pages Router** under `pages/`; there is **no `app/` directory**, though `tailwind.config.js` lists `./app/**/*.{js,ts,jsx,tsx}`). Static export mode is toggleable via `STATIC_EXPORT` in `next.config.js`.
- **UI & Visualization Stack:** React `18.2.0`, Tailwind CSS `3.4.17` (`darkMode: 'class'`), `three` `0.187.0` (bundled dependency), SVG / HTML canvases for visualizers, Web Audio + Howler `2.2.4` (`src/audio/`), custom CSS + editorial palette (`#FAF8F3` cream / `#FFFDF8` card / `#24231F` ink / `#EF592A` vermilion / `#28533D` forest).
- **Root Wrapper (`pages/_app.js`):** Wraps all pages in `AuthProvider` -> `ThemeProvider` -> `AudioProvider`, and mounts global UI helpers (`BackToTopButton`, `AutomationAcademyPromoModal`, `AlgoManiaAssistant`).
- **Authentication & Authorization:**
  - Dual Firebase Client/Admin + MongoDB (`mongoose` `8.18.0`) JWT/user synchronization (`src/contexts/AuthContext.js`, `lib/auth.js`).
  - Client route guard (`src/components/ProtectedRoute.js`) redirects unauthenticated users to `/login?returnUrl=...` and unverified users to `/verify-email`.
  - Feature-level guard (`src/components/ProtectedFeature.js`) gates cloud progress saving (`SaveProgressButton.js`).
- **Simulation Engines (Pure Browser / Client-Side JS):**
  - Kafka Lab: `lib/kafka/kafkaSimulationEngine.js`
  - Message Broker Lab: `lib/messaging/brokerSimulationEngine.js`
  - Sorting Studio Pro: `lib/sorting/sortingStudioEngine.js`
  - Homepage Interactive Labs: `lib/home/homepageLabEngine.js`, `lib/home/linkedListPlayground.js`, `lib/home/realWorldSimulations.js`
  - Legacy DSA Engines: `src/algorithms/*` + `src/data-structures/models/*` + `src/engine/{AlgorithmRegistry,ExecutionEngine,TraceBuilder}.js`
  - **Architectural Truth:** **100% of interactive labs and visualizations run locally in the browser** with deterministic JS state machines. None connect to live Apache Kafka brokers, Redis servers, or RabbitMQ instances.
- **Database, Payments & Career Stack (Protected Infrastructure):**
  - 16 Mongoose models under `models/` (`User`, `Progress`, `PaymentOrder`, `PaymentRecord`, `ProductPurchase`, `WebhookEvent`, `Certificate`, `InternshipProgram`, `InternshipApplication`, `CompetitionChallenge`, `CompetitionSubmission`, `CompetitionAchievement`, `Webinar`, `WebinarPurchase`, `OnboardingEvent`, `AdminAuditLog`).
  - Razorpay (`razorpay` `2.9.8`) checkouts for System Design Notes (`₹15`), Cold Email & Outreach Tracker (`₹30`), Internships (`₹99`), and Webinars.

---

## 3. Complete Website Route Inventory

Every route below was directly observed in `pages/` and confirmed in the `next build` (`Route (pages)`) manifest.

### 3.1 Public Content, Career, Auth & Utility Pages

| Route | Entry File | Auth Gating (`ProtectedRoute`) | Build Type | Primary Role |
|---|---|---|---|---|
| `/` | `pages/index.js` | Public | Static (`○`) | Homepage with embedded DSA & Real-World System Labs + Certificate Verification |
| `/algorithms` | `pages/algorithms.js` | Public | Static (`○`) | Searchable catalog & category index backed by `GLOBAL_SEARCH_ITEMS` |
| `/labs/kafka` | `pages/labs/kafka.js` | **Public** | Static (`○`) | Kafka Distributed Systems Lab (Studio + Labs 01–10) |
| `/labs/message-broker` | `pages/labs/message-broker.js` | **Public** | Static (`○`) | Message Broker & Queue Visualizer (12 Interactive Labs) |
| `/competitions` | `pages/competitions/index.js` | Public browse / Auth submit | Static (`○`) | Coding challenges + tiered certificates (Bronze/Silver/Gold) |
| `/internships` | `pages/internships/index.js` | Public | Static (`○`) | Internship tracks landing page |
| `/internships/apply` | `pages/internships/apply.js` | Client Auth flow | Static (`○`) | Internship application + ₹99 Razorpay checkout |
| `/internships/my-applications` | `pages/internships/my-applications.js` | Auth flow | Static (`○`) | Applicant application tracker |
| `/internships/payment-status` | `pages/internships/payment-status.js` | Auth flow | Static (`○`) | Razorpay return status verification |
| `/webinars` | `pages/webinars/index.js` | Public | ISR (`●`, 30s) | Automation Academy & Live Webinars listing |
| `/webinars/[slug]` | `pages/webinars/[slug].js` | Public / Paid enroll | Dynamic (`ƒ`) | Webinar detail, Razorpay enrollment, meeting link & certificate claim |
| `/certificates` | `pages/certificates/index.js` | Auth flow | Static (`○`) | User earned certificates & PDF download |
| `/certificates/verify` | `pages/certificates/verify/index.js` | Public | Static (`○`) | Public Credential ID verification form |
| `/certificates/verify/[certificateId]` | `pages/certificates/verify/[certificateId].js` | Public | Dynamic (`ƒ`) | Public verification record view |
| `/system-design-notes` | `pages/system-design-notes.js` | Public preview / Paid unlock | Static (`○`) | Paid ₹15 System Design Playbook (10 chapters incl. Redis & Kafka) |
| `/cold-email-playbook` | `pages/cold-email-playbook.js` | Public preview / Paid unlock | Static (`○`) | Paid ₹30 XLSX Outreach Tracker |
| `/cold-emails` | `pages/cold-emails.js` | Public preview / Paid unlock | Static (`○`) | Companion route to Cold Email Outreach product |
| `/my-downloads` | `pages/my-downloads.js` | Auth flow | Static (`○`) | Unlocked PDF/XLSX product downloads |
| `/my-webinars` | `pages/my-webinars.js` | Auth flow | Static (`○`) | Enrolled webinars & claim links |
| `/account` | `pages/account.js` | Auth flow | Static (`○`) | Account profile & deletion controls |
| `/dashboard` | `pages/dashboard.js` | `ProtectedRoute` | Static (`○`) | User progress & competition stats (`ProgressDashboard`) |
| `/admin` | `pages/admin/index.js` | Admin Auth | Static (`○`) | Admin portal (applications, payments, certificate issue/revoke) |
| `/admin/webinars` | `pages/admin/webinars.js` | Admin Auth | Static (`○`) | Admin webinar CRUD, attendance & purchases |
| `/login` | `pages/login.js` | Public | Static (`○`) | Firebase + email/password login |
| `/register` | `pages/register.js` | Public | Static (`○`) | Account registration + Brevo onboarding trigger |
| `/verify-email` | `pages/verify-email.js` | Public / Auth | Static (`○`) | Email verification gate + onboarding completion |
| `/forgot-password` | `pages/forgot-password.js` | Public | Static (`○`) | Password reset |
| `/contact`, `/privacy`, `/refund-policy`, `/terms`, `/404` | `pages/{contact,privacy,refund-policy,terms,404}.js` | Public | Static (`○`) | Legal, contact, and error pages |
| `/test-auth` | `pages/test-auth.js` | Public (unprotected) | Static (`○`) | Legacy manual `/api/auth/register` & `/api/auth/login` test utility page (**P2 cleanup candidate**) |

### 3.2 Dedicated Algorithm & Data Structure Visualizer Routes

| Route | Entry File | Primary Component | Auth Gating (`ProtectedRoute`) | Implementation Status |
|---|---|---|---|---|
| `/app` | `pages/app.js` | `src/components/sorting/SortingStudioPro.js` | Yes | **Implemented** (9 sorting algorithms + 9-way benchmark) |
| `/sorting` | `pages/sorting.js` | `src/pages/SortingVisualizer.js` | Yes | **Implemented** (9 algorithms; has counter/closure bugs) |
| `/compare` | `pages/compare.js` | Inline page component | Yes | **Implemented** (6 algorithms; runs sequentially, not parallel) |
| `/graphs` | `pages/graphs.js` | `src/pages/GraphVisualizer.js` | Yes | **Implemented** (7 graph algorithms + presets + draw mode) |
| `/graphs/route-lab` | `pages/graphs/route-lab.js` | Inline page component | Yes | **Implemented** (Dijkstra & A* on 8 US hubs; unused state present) |
| `/trees` | `pages/trees.js` | `src/pages/TreeVisualizer.js` | Yes | **Partial** (BST insert + 3 DFS traversals only; **no AVL, no delete, no search**) |
| `/strings` | `pages/strings.js` | Inline page component | Yes | **Partial** (KMP only; **Rabin-Karp unimplemented**) |
| `/backtracking` | `pages/backtracking.js` | Inline page component | Yes | **Partial** (N-Queens 4..8 only; **Sudoku unimplemented**) |
| `/dynamic-programming` | `pages/dynamic-programming.js` | Inline page component | Yes | **Implemented** (0/1 Knapsack, Coin Change, LCS) |
| `/data-structures` | `pages/data-structures.js` | Inline hub page | Yes | **Implemented** (links to 6 DS labs) |
| `/data-structures/stack` | `pages/data-structures/stack.js` | `StackVisualizer.js` via `DataStructureVisualizer.js` | Yes | **Implemented** |
| `/data-structures/queue` | `pages/data-structures/queue.js` | `QueueVisualizer.js` via `DataStructureVisualizer.js` | Yes | **Implemented** (Circular Queue) |
| `/data-structures/linked-list` | `pages/data-structures/linked-list.js` | `LinkedListVisualizer.js` via `DataStructureVisualizer.js` | Yes | **Implemented** (Singly, Doubly, Circular; 2 dead handlers) |
| `/data-structures/heap` | `pages/data-structures/heap.js` | `HeapVisualizer.js` via `DataStructureVisualizer.js` | Yes | **Implemented** (Max/Min Binary Heap) |
| `/data-structures/hash-table` | `pages/data-structures/hash-table.js` | `HashTableVisualizer.js` via `DataStructureVisualizer.js` | Yes | **Implemented** (Separate Chaining & Linear Probing) |
| `/data-structures/searching` | `pages/data-structures/searching.js` | `SearchingVisualizer.js` via `DataStructureVisualizer.js` | Yes | **Implemented with P0 Bug** (Linear, Binary, Jump [hangs], Interpolation [`NaN` risk]) |

### 3.3 Backend API Endpoints (`pages/api/`, 48 Files + 1 Stray File)

- **Admin (9 endpoints):** `/api/admin/applications`, `/api/admin/issue-certificate`, `/api/admin/payments`, `/api/admin/revoke-certificate`, `/api/admin/update-application`, `/api/admin/webinars`, `/api/admin/webinars/[id]`, `/api/admin/webinars/[id]/attendance`, `/api/admin/webinars/[id]/purchases`.
- **Auth & Onboarding (8 endpoints):** `/api/auth/delete-account`, `/api/auth/login`, `/api/auth/progress`, `/api/auth/register`, `/api/auth/sync-user`, `/api/auth/user`, `/api/auth/onboarding/complete`, `/api/auth/onboarding/initiate`.
- **Certificates (3 endpoints):** `/api/certificates/my-certificates`, `/api/certificates/download/[id]`, `/api/certificates/verify/[id]`.
- **Competitions (3 endpoints):** `/api/competitions/challenges`, `/api/competitions/stats`, `/api/competitions/submit`.
- **Internships (3 endpoints):** `/api/internships/apply`, `/api/internships/my-applications`, `/api/internships/programs`.
- **Digital Product Payments & Downloads (11 endpoints):** `/api/download/[productId]`, `/api/system-design-notes/download`, `/api/pay/{create-order,my-downloads,status,verify,webhook}`, `/api/payments/{create-intent,create-order,status,verify}`.
- **Webhooks & Webinars (11 endpoints):** `/api/webhooks/razorpay`, `/api/webinars`, `/api/webinars/[slug]`, `/api/webinars/[slug]/access`, `/api/webinars/[slug]/meeting-link`, `/api/webinars/certificate/claim`, `/api/webinars/{create-order,my-webinars,status,verify-payment,webhook}`.
- **Stray Repository Artifacts Observed:** `pages/api/gui` (1-byte file), `aaaatxt`, and `jgj` at repo root. **Do not delete during audit; flag for P3 owner cleanup.**

---

## 4. Complete Lab Inventory (Including Embedded & Sub-Tab Labs)

Counting **dedicated routes**, **multi-lab modules inside Kafka & Message Broker**, and **interactive homepage sandboxes**:

| Group | Lab / Module | Location | Scope | Implementation Status |
|---|---|---|---|---|
| **Kafka Lab (`/labs/kafka`)** | Simulation Studio | `KafkaLabDashboard.js` (`studio`) | Event produce, partition route, ISR replicate, consumer poll | **Implemented** |
| Kafka Lab | Lab 01: High Throughput | `LabThroughputSection.js` | Sequential vs Kafka multi-partition race | **Implemented** (Simulated) |
| Kafka Lab | Lab 02: Kafka Partitions | `LabPartitionsSection.js` | FNV-1a key hashing vs round-robin | **Implemented** (Simulated) |
| Kafka Lab | Lab 03: Payment Streaming | `LabPaymentSection.js` | Producer -> Kafka -> Consumer -> Idempotency DB | **Implemented** (Bugs at L95/L150) |
| Kafka Lab | Lab 04: Message Brokers | `LabBrokersSection.js` | Kafka vs RabbitMQ vs Redis Streams comparison | **Conceptual Interactive Quiz/Scenario** |
| Kafka Lab | Lab 05: Consumer Groups | `LabConsumerGroupsSection.js` | Partition assignment & failover rebalance | **Implemented** (Simulated) |
| Kafka Lab | Lab 06: Replication & ISR | `LabReplicationSection.js` | 3-Broker cluster, ISR & `min.insync.replicas` | **Implemented** (Simulated) |
| Kafka Lab | Lab 07: Offsets & Semantics | `LabOffsetsSection.js` | Offsets, consumer crash, At-Most/At-Least/Exactly-Once | **Implemented** (At-most-once drop edge) |
| Kafka Lab | Lab 08: Retries & DLQ | `LabRetryDlqSection.js` | Exponential retry -> Dead-Letter Queue & replay | **Implemented** (Simulated) |
| Kafka Lab | Lab 09: Real-World Systems | `LabRealWorldSection.js` | 7 industry event streams | **Implemented** (Simulated presets) |
| Kafka Lab | Lab 10: Config Playground | `KafkaConfigurationPanel.js` | 8 Kafka tuning parameters & modeled trade-offs | **Implemented** (Formula model) |
| **Message Broker Lab (`/labs/message-broker`)** | Lab 1: Queue Fundamentals | `FundamentalsAndProducerLab.js` | FIFO enqueue/dequeue | **Implemented** |
| Message Broker Lab | Lab 2: Producer & Consumer | `FundamentalsAndProducerLab.js` | Scaling producers vs consumers | **Implemented** |
| Message Broker Lab | Lab 3: Kafka Architecture | `KafkaArchitectureAndPartitionsLab.js` | Cluster topology & partitions | **Implemented** |
| Message Broker Lab | Lab 4: Topics & Partitions | `KafkaArchitectureAndPartitionsLab.js` | Key routing & partition addition | **Implemented** |
| Message Broker Lab | Lab 5: Consumer Groups | `KafkaArchitectureAndPartitionsLab.js` | Multi-group pub/sub + rebalance | **Implemented** |
| Message Broker Lab | Lab 6: RabbitMQ Exchanges | `RabbitMqExchangesLab.js` | Direct, Fanout, Topic (`*`/`#`), Headers (`all`/`any`) | **Implemented** |
| Message Broker Lab | Lab 7: Acknowledgement | `AckRetryOrderingLabs.js` | Ack / Nack + requeue / Worker crash | **Implemented** |
| Message Broker Lab | Lab 8: Retry & DLQ | `AckRetryOrderingLabs.js` | Retry budget -> DLQ + manual replay | **Implemented** |
| Message Broker Lab | Lab 9: Message Ordering | `AckRetryOrderingLabs.js` | Parallel workers (disorder) vs Per-Key FIFO | **Implemented** |
| Message Broker Lab | Lab 10: Kafka Replication | `ThroughputBackpressureLabs.js` | 3-Broker failover & `acks` | **Implemented** |
| Message Broker Lab | Lab 11: Throughput & Perf | `ThroughputBackpressureLabs.js` | Rate, payload KB, partitions, delay bottlenecking | **Implemented** (Formula model) |
| Message Broker Lab | Lab 12: Backpressure & Lag | `ThroughputBackpressureLabs.js` | Queue depth, lag & drop policy ticks | **Implemented** |
| **Homepage `/` Embedded Labs** | Concept Discovery Grid | `ConceptDiscoveryGrid.js` | 15 interactive conceptual cards | **Implemented** |
| Homepage `/` | Real-World Sim Showcase | `RealWorldShowcase.js` | Maps (Dijkstra/A*), Zomato Dispatch, Feed Rank, LRU Cache | **Implemented** |
| Homepage `/` | Linked List Memory Lab | `LinkedListShowcase.js` | Singly/Doubly/Circular pointer addresses (`0x...`) | **Implemented** |
| Homepage `/` | Sync Execution Preview | `FeaturedInteractivePreview.js` | Bubble/Selection/Insertion/Merge/Quick/Heap/BinarySearch/BFS/DFS/BST | **Implemented** |
| **Dedicated DSA Visualizers** | 16 DSA Routes | See Section 3.2 table | Sorting Studio, Legacy Sorting, Compare, Graphs, Route Lab, Trees, Strings, Backtracking, DP, Stack, Queue, Linked List, Heap, Hash Table, Searching | **11 Full, 3 Partial, 1 Buggy (`/searching`)** |
| **Redis Lab** | *(None)* | N/A | Requested in audit prompt; **absent from codebase** | **Not Implemented** |

**Totals Verified:**  
- **37 top-level / sub-path non-API UI pages** + **48 API endpoints** + **`_app.js` / `_document.js` / `_error.js` / `404.js`** (46 pre-rendered static pages + dynamic SSR pages & APIs verified by `next build`).  
- **16 dedicated DSA routes**, **2 distributed systems lab portals (11 Kafka modules + 12 Message Broker labs = 23 distributed lab experiences)**, and **4 homepage interactive lab sections**.

---

## 5. Lab-by-Lab Architecture & Dependency Maps

### 5.1 Kafka Distributed Systems Lab (`/labs/kafka`)
- **Entry & Shell:** `pages/labs/kafka.js` -> `KafkaLabDashboard.js` (owns `activeLabId` state, `studioState` via `createInitialStudioState()`, timers for auto-step simulation, and config drawer).
- **Engine (`lib/kafka/kafkaSimulationEngine.js`):** Pure functions returning immutable state copies. Holds `PIPELINE_STAGES`, `DEFAULT_KAFKA_CONFIG`, `PAYMENT_LIFECYCLE`, `deterministicHash`, `routePartition`, `rebalanceConsumerGroup`, `createInitialStudioState`, `produceStudioEvent`, `stepStudioSimulation`, `computeThroughputModel`, `advanceThroughputRace`, `createPaymentEventRecord`, `evaluateBrokerCluster`, and `evaluateConfigEffects`.
- **Catalog (`lib/kafka/kafkaCatalog.js`):** Defines `LAB_SECTIONS` (11 sections), `LAB_LEARNING_GUIDES`, `REAL_WORLD_SCENARIOS` (7 presets), and `CONFIG_DEFINITIONS` (8 parameters).
- **Core UI Components:** `KafkaArchitectureCanvas.js` (4-column SVG/card pipeline), `SimulationControls.js` (Produce, Step, Auto-Run, Reset, Key/Topic/Partition controls), `EventStreamInspector.js` (event lifecycle inspector + live log), `KafkaConfigurationPanel.js`, and `LearningPanel.js`.
- **Sub-Lab Components (`src/components/kafka/labs/`):** 9 standalone child labs managing isolated local `useState` synchronized via props or imported engine helpers (`LabThroughputSection`, `LabPartitionsSection`, `LabPaymentSection`, `LabBrokersSection`, `LabConsumerGroupsSection`, `LabReplicationSection`, `LabOffsetsSection`, `LabRetryDlqSection`, `LabRealWorldSection`).
- **Dependency Risk:** Modifying `kafkaSimulationEngine.js` exports or state shapes affects both `KafkaLabDashboard.js` and `tests/kafka_lab.test.mjs`. Adding sibling educational overlays inside `LearningPanel.js` or outside sub-lab state handlers is safe and decoupled.

### 5.2 Message Broker & Queue Visualizer (`/labs/message-broker`)
- **Entry & Shell:** `pages/labs/message-broker.js` -> `MessageBrokerLabDashboard.js` (tracks `activeLabNumber` `1..12`, category filter, beginner walkthrough toggles, and persists completed labs/quiz state in `localStorage`).
- **Engine (`lib/messaging/brokerSimulationEngine.js`, 1409 lines):** Houses 6 independent deterministic simulation families: Queue FIFO (`createQueueSimState`, `produceQueueMessage`, `consumeNextMessage`, `stepQueueSimulation`), Kafka Multi-Partition (`createKafkaLabState`, `produceKafkaLabRecord`, `pollKafkaConsumerGroup`, `rebalanceKafkaGroupMembers`), RabbitMQ Exchange Router (`createRabbitMqState`, `matchRabbitTopicPattern`, `matchRabbitHeaders`, `publishRabbitMessage`, etc.), Ack State Machine (`createAckLabState`, `deliverNextAckMessage`, `acknowledgeAckMessage`, `nackAckMessage`, `simulateAckCrashMidWork`), Retry/DLQ (`createRetryDlqState`, `stepRetryDlqPipeline`, `replayDlqJob`), Ordering/Throughput/Backpressure (`createOrderingLabState`, `computeBrokerThroughputModel`, `createBackpressureLabState`, `stepBackpressureTick`), and Broker Cluster Failover (`evaluateBrokerCluster`).
- **Grouped Lab Components (`src/components/messaging/labs/`):** `FundamentalsAndProducerLab.js` (Labs 1–2), `KafkaArchitectureAndPartitionsLab.js` (Labs 3–5), `RabbitMqExchangesLab.js` (Lab 6), `AckRetryOrderingLabs.js` (Labs 7–9), `ThroughputBackpressureLabs.js` (Labs 10–12).
- **Educational Layer:** `LabLearningExperience.js` reads `MESSAGING_LABS[i].learningGuide` (`lib/messaging/messagingLabsCatalog.js`) and tracks objective checkoffs and 4-option quizzes.

### 5.3 Sorting Studio Pro (`/app`) & Legacy Sorting (`/sorting`) vs Compare (`/compare`)
- **Modern Track (`/app`):** `pages/app.js` -> `ProtectedRoute` -> `SortingStudioPro.js` -> `lib/sorting/sortingStudioEngine.js` (`9` algorithms: `bubble`, `selection`, `insertion`, `quick`, `merge`, `heap`, `counting`, `radix`, `shell`). Pre-computes deterministic step frames (`buildSortingTrace`) with comparisons, writes/swaps, inversions, and active pseudocode line index, plus `benchmarkAllSortingAlgorithms` for the 9-algorithm race.
- **Legacy Track (`/sorting`):** `pages/sorting.js` -> `ProtectedRoute` -> `src/pages/SortingVisualizer.js` -> async imperative functions under `src/algorithms/sorting/*.js`. Uses `VisualizerLayout`, `Controls`, `ComplexityBox`, `PseudocodePanel`, `SaveProgressButton`, and `useAudio`.
- **Compare Page (`/compare`):** `pages/compare.js` -> `ProtectedRoute` -> imports 6 sorting functions (`bubble`, `selection`, `insertion`, `merge`, `quick`, `heap`) and runs them sequentially using `await` (`timeMs = performance.now()` around delayed animation callbacks).

### 5.4 Graph Visualizer (`/graphs`) & Route Laboratory (`/graphs/route-lab`)
- **Graphs (`/graphs`):** `pages/graphs.js` -> `ProtectedRoute` -> `src/pages/GraphVisualizer.js` (1079 lines) + 7 algorithm modules (`bfs`, `dfs`, `dijkstra`, `astar`, `bellmanFord`, `kruskal`, `topologicalSort`, `MinHeap.js`). Supports SVG drag/add/delete/draw edges, directed/undirected, weighted/unweighted, negative-cycle error handling in Bellman-Ford, presets, and `aStarSearch` heuristic mode toggling (`admissible`, `zero`, `euclidean`).
- **Route Lab (`/graphs/route-lab`):** `pages/graphs/route-lab.js` -> `ProtectedRoute` -> Interactive 8-US-hub logistics network with 11 weighted edges running `WeightedGraph.dijkstraWithTrace` and `aStarSearch`. Note: contains unused `activeAlgo`/`activeWaypoints` state.

### 5.5 Trees (`/trees`), Strings (`/strings`), Backtracking (`/backtracking`), Dynamic Programming (`/dynamic-programming`)
- **`/trees` (`TreeVisualizer.js`):** Wraps `BinarySearchTree` (`src/algorithms/trees/bst.js`) and `traversals.js` (inorder, preorder, postorder). Renders SVG nodes at fixed vertical spacing `640px`-wide / depth `50 + depth * 70`. No AVL logic, no delete/search UI.
- **`/strings` (`pages/strings.js`):** Imports `computeLPS` and `kmpSearchSteps` (`src/algorithms/strings/kmp.js`). Animates LPS failure-function array and text-pattern alignment tape. Does **not** import or run Rabin-Karp.
- **`/backtracking` (`pages/backtracking.js`):** Imports `solveNQueensSteps` (`src/algorithms/backtracking/nQueens.js`) for board `N = 4..8`. Does **not** run Sudoku.
- **`/dynamic-programming` (`pages/dynamic-programming.js`):** Imports `knapsackSteps`, `coinChangeSteps`, `lcsSteps` from `src/algorithms/dynamicProgramming/`. Interactive 2D DP tables and cell highlight playback.

### 5.6 Data Structures Lab Hub (`/data-structures/*`)
- Shared Shell: `pages/data-structures/*.js` -> `ProtectedRoute` -> `DataStructureVisualizer.js` -> switches on `type` prop to mount `{Stack,Queue,LinkedList,Heap,HashTable,Searching}Visualizer.js`.
- Each Visualizer holds a React `useRef` to an OOP Model class in `src/data-structures/models/{Stack,Queue,LinkedList,Heap,HashTable,Searching}Model.js` + `OperationValidator.js` + shared `ComplexityBox`, `PseudocodePanel` (hardcoded `currentLine={1}`), `SaveProgressButton`, `AudioControls`.
- **Dead / Orphan Legacy Code Discovered:** Five files in `src/algorithms/dataStructures/{stack,queue,linkedList,heap,hashTable}.js` and `src/algorithms/searching/searching.js` are **no longer used by UI pages** (only imported in legacy tests `tests/dsa_algorithms.test.mjs`).

### 5.7 Homepage Interactive Labs (`/`)
- `pages/index.js` mounts four educational sandboxes directly on the public landing page without authentication:
  1. `ConceptDiscoveryGrid.js`: 15 interactive topic mini-labs (`hashmap`, `linkedlist`, `binarytree`, `sorting`, `queue`, `stack`, `graph`, `heap`, `dp`, `recursion`, `slidingwindow`, `binarysearch`, `trie`, `bitmanip`, `redis`).
  2. `RealWorldShowcase.js`: 4 production-inspired simulations (`lib/home/realWorldSimulations.js`) — Google Maps Shortest Path (Dijkstra/A*), Zomato Dispatch (Priority/Greedy scoring), Feed Ranking (weights & sort), LRU Cache (`Map` eviction).
  3. `LinkedListShowcase.js`: Pointer playground (`lib/home/linkedListPlayground.js`) exposing memory hex addresses (`next`, `prev`, `HEAD`, `TAIL`, `NULL`) across Singly/Doubly/Circular lists and 9 mutation/traversal ops.
  4. `FeaturedInteractivePreview.js`: 10-algorithm stepper (`lib/home/homepageLabEngine.js`) with synchronized 5-line pseudocode highlighting, CMP/SWAPS telemetry, 1x/2x/4x playback, and deep links to visualizers.

---

## 6. Exact File and Component Mapping

| Feature Area | Route | Main Component | Simulation Engine / Model | UI Subcomponents & Shared Helpers |
|---|---|---|---|---|
| **Kafka Lab** | `/labs/kafka` | `src/components/kafka/KafkaLabDashboard.js` | `lib/kafka/kafkaSimulationEngine.js`, `lib/kafka/kafkaCatalog.js` | `KafkaArchitectureCanvas`, `SimulationControls`, `EventStreamInspector`, `KafkaConfigurationPanel`, `LearningPanel`, 9 files in `src/components/kafka/labs/` |
| **Message Broker Lab** | `/labs/message-broker` | `src/components/messaging/MessageBrokerLabDashboard.js` | `lib/messaging/brokerSimulationEngine.js`, `lib/messaging/messagingLabsCatalog.js` | `CoreBrokerFlowVisualizer`, `BrokerMetricsPanel`, `LabLearningExperience`, 5 files in `src/components/messaging/labs/` |
| **Sorting Studio Pro** | `/app` | `src/components/sorting/SortingStudioPro.js` | `lib/sorting/sortingStudioEngine.js` | Inline race view, SVG/bar view, synchronized pseudocode |
| **Legacy Sorting** | `/sorting` | `src/pages/SortingVisualizer.js` | `src/algorithms/sorting/*.js` (9 files) | `VisualizerLayout`, `Controls`, `ComplexityBox`, `PseudocodePanel`, `SaveProgressButton` |
| **Algorithm Compare** | `/compare` | `pages/compare.js` | Imports 6 sorting fns from `src/algorithms/sorting/` | Inline dual bar arrays + sequential timer |
| **Graphs** | `/graphs` | `src/pages/GraphVisualizer.js` | `src/algorithms/graphs/{bfs,dfs,dijkstra,astar,bellmanFord,kruskal,topologicalSort,MinHeap}.js` | `Navbar`, `Footer`, `ComplexityBox`, `PseudocodePanel`, `SaveProgressButton` |
| **Route Lab** | `/graphs/route-lab` | `pages/graphs/route-lab.js` | `dijkstra.js` (`WeightedGraph`), `astar.js` (`aStarSearch`) | `VisualizerLayout`, `ComplexityBox`, `PseudocodePanel` |
| **Trees** | `/trees` | `src/pages/TreeVisualizer.js` | `src/algorithms/trees/{bst,traversals}.js` | `VisualizerLayout`, `ComplexityBox`, `PseudocodePanel`, `SaveProgressButton` |
| **Strings** | `/strings` | `pages/strings.js` | `src/algorithms/strings/kmp.js` | `VisualizerLayout`, `ComplexityBox`, `PseudocodePanel` |
| **Backtracking** | `/backtracking` | `pages/backtracking.js` | `src/algorithms/backtracking/nQueens.js` | `VisualizerLayout`, `ComplexityBox`, `PseudocodePanel` |
| **Dynamic Programming** | `/dynamic-programming` | `pages/dynamic-programming.js` | `src/algorithms/dynamicProgramming/{knapsack,coinChange,lcs}.js` | `VisualizerLayout`, `ComplexityBox`, `PseudocodePanel` |
| **Data Structures** | `/data-structures/*` | `src/pages/DataStructureVisualizer.js` | `src/data-structures/models/*Model.js`, `OperationValidator.js` | `src/data-structures/visualizers/*Visualizer.js` |
| **Homepage Sandboxes** | `/` | `pages/index.js` | `lib/home/{homepageLabEngine,linkedListPlayground,realWorldSimulations}.js` | `ConceptDiscoveryGrid`, `RealWorldShowcase`, `LinkedListShowcase`, `FeaturedInteractivePreview` |
| **Global Catalog / Search** | `/algorithms` + `Ctrl+K` | `pages/algorithms.js`, `Navbar.js` | `lib/search/catalogSearch.js`, `src/engine/AlgorithmRegistry.js` | `GlobalSearchModal` (inside `Navbar.js`) |

---

## 7. Every Interactive Control Inventory

*Note on Simulation Mode: All interactive controls across all labs execute **Simulated** client-side JavaScript logic (with UI state persisted to React state or `localStorage` in Message Broker Lab, and optional user completion status persisted to MongoDB via `/api/auth/progress` when clicking `SaveProgressButton` while signed in & email-verified).*

### 7.1 Kafka Distributed Systems Lab (`/labs/kafka`)

| Control Name | Purpose | Source File | Handler | Input | Logic & State Changes | Output | Validation | Educational Explanation | Potential Confusion |
|---|---|---|---|---|---|---|---|---|---|
| **Lab Tabs (Studio, Lab 01..Lab 10)** | Switch module | `KafkaLabDashboard.js` | `setActiveLabId(tab.id)` | Tab click | Switches active component; resets/retains studio state separately | Selected lab view + header guide | Fixed enum list | Organizes concepts from single stream to config trade-offs | Sub-lab local states reset on unmount when switching away from Labs 01–10 (except `studioState`) |
| **Produce Event** | Emit Kafka message | `SimulationControls.js` -> `KafkaLabDashboard.js` | `onProduce` -> `produceStudioEvent()` | Key, Payload, Strategy, Partitions | Computes FNV-1a hash or round-robin partition, appends `brokerLogs[p]`, logs event | New message enters `PRODUCED` / Partition log | Blank key auto-falls back to round-robin | Demonstrates how keys pin events to partitions for ordering | Users expect keyed events to load-balance evenly across partitions; keys intentionally stick to one partition |
| **Step Simulation** | Advance 1 pipeline stage | `SimulationControls.js` | `onStep` -> `stepStudioSimulation()` | Button click | Advances `PRODUCED -> PARTITIONED -> REPLICATED -> CONSUMED` or polls partition offset | Pipeline node glow + offset advance | Disabled/no-op on empty log | Shows asynchronous decoupling between producer write and consumer read | Users confuse broker disk append with consumer offset commit |
| **Auto-Run / Pause** | Continuous tick loop | `SimulationControls.js` | `setIsRunning(!isRunning)` | Toggle button | `setInterval` ticks simulation + emits events based on rate | Continuous animated stream | Cleanly cleared on unmount | Simulates sustained streaming load | Speed depends on client timer tick, not real network latency |
| **Partition Count / Failure Toggle (Studio/Brokers)** | Test scaling & broker outage | `LabBrokersSection.js`, `LabReplicationSection.js` | Toggle alive state -> `evaluateBrokerCluster()` | Broker 1–3 toggles, RF, `min.insync.replicas`, `acks` | Filters alive ISR per partition, elects first alive replica as leader, checks `aliveIsr.length >= minIsr` | `LEADER_NOT_AVAILABLE` / `NOT_ENOUGH_REPLICAS` or new leader badge | `minIsr` clamped `[1..rf]`, `rf` clamped `[1..3]` | Demonstrates leader election, ISR quorum & durability vs availability | Fixed 3-partition topology `[P0, P1, P2]`; `acks='1'` still allows writes even if `aliveIsr < minIsr` (matches Kafka) |
| **Throughput Race Controls (`Lab 01`)** | Compare 1-worker vs N-partition Kafka | `LabThroughputSection.js` | `computeThroughputModel`, `advanceThroughputRace` | Producers, Partitions, Consumers, Batch Size, Speed | Runs `requestAnimationFrame`/interval race draining sequential queue vs partition queues | Live EPS, latency ms, speedup badge | Numbers clamped >= 1 | Shows `min(partitions, consumers)` parallelism & batch amortization | Speedup is mathematically modeled rather than real CPU/IO throughput |
| **Payment Simulator (`Lab 03`)** | Demonstrate idempotency on duplicate retries | `LabPaymentSection.js` | `handleSendPayment` / `createPaymentEventRecord` | Payment ID, amount, duplicate toggle | Routes partition, increments offset ref, runs `setTimeout` stages, checks idempotency ledger | Shows `PROCESSED` vs `SKIPPED_DUPLICATE` | Auto-generates ID if omitted | Explains at-least-once delivery + idempotent DB sink | **Bug (`L95`, `L150`):** reads wrong partition counter index & `wasCompleted \|\| true` always sets completed flag |
| **Consumer Group Rebalance (`Lab 05`)** | Assign partitions to alive consumers | `LabConsumerGroupsSection.js` | `rebalanceConsumerGroup(partitions, consumers)` | Add/Remove/Fail consumers, Partition count | Round-robins `0..partitions-1` over `HEALTHY` consumers; marks excess as `IDLE_STANDBY` | Ownership badges per consumer | Excess consumers capped to idle | Shows 1-partition-per-consumer-per-group invariant & idle waste when `consumers > partitions` | Assumes Cooperative/RoundRobin instant switch without showing real Stop-The-World rebalance pause |
| **Offsets & Delivery Semantics (`Lab 07`)** | Explore At-Most/At-Least/Exactly-Once | `LabOffsetsSection.js` | Mode selector + Consume/Crash/Restart triggers | Delivery mode, crash trigger | Updates `readPosition` and `committedOffset` according to mode; Crash simulates uncommitted replay or transactional skip | Duplicate badge or reprocessed offset | Deterministic state transitions | Explains why offset commit timing governs duplicates vs data loss | At-most-once updates `readPosition` and `committedOffset` cleanly in one synchronous click unless explicit mid-step crash is triggered |
| **Retries & DLQ (`Lab 08`)** | Handle poison messages | `LabRetryDlqSection.js` | Enqueue, Fail Toggle, Step, Replay DLQ | Fail rate / poison pill toggle, `maxRetries` | Retries until attempt > `maxRetries`, moves message to DLQ; Replay reinjects to main queue | Attempt counter, DLQ list | Bounds retry counter >= 1 | Shows non-blocking failure isolation via DLQ | Replay preserves original payload without schema repair |
| **Config Playground (`Lab 10`)** | Tune 8 broker/client knobs | `KafkaConfigurationPanel.js` | Slider/Select `onChange` -> `evaluateConfigEffects()` | `partitions`, `replicationFactor`, `batchSizeKb`, `lingerMs`, `consumerCount`, `pollBatchSize`, `retentionHours`, `maxRetries` | Recomputes `throughputMultiplier`, `estimatedLatencyMs`, `durabilityLevel`, `idleConsumers` | Live trade-off cards | Bounds per knob in `CONFIG_DEFINITIONS` | Teaches throughput vs latency vs durability trade-offs | Heuristic multipliers; `retentionHours` updates label string only, does not expire Studio logs |

### 7.2 Message Broker & Queue Visualizer (`/labs/message-broker`)

| Control Name | Purpose | Source File | Handler | Input | Logic & State Changes | Output | Validation | Educational Explanation | Potential Confusion |
|---|---|---|---|---|---|---|---|---|---|
| **12 Lab Cards + Category Filters** | Select broker lesson | `MessageBrokerLabDashboard.js` | `setActiveLabNumber`, filter state | Click / category chip | Loads matching lab panel + `LabLearningExperience` guide | Active lab workspace + checklist | Fixed 1..12 index | Structured progression from FIFO queues to RabbitMQ, Kafka & backpressure | Two labs (Kafka Replication & Throughput) overlap conceptually with `/labs/kafka` |
| **Queue Enqueue / Dequeue / Step (Labs 1–2)** | Demonstrate FIFO queue & worker scaling | `FundamentalsAndProducerLab.js` | `produceQueueMessage`, `consumeNextMessage`, `stepQueueSimulation` | Payload text, producer/consumer counts | Appends to `pendingQueue`, transitions to `processingList`, tracks `produced`/`consumed`/`succeeded` | Moving job cards + stage label (`QUEUE_EMPTY` on empty) | Rejects empty dequeue cleanly | Shows queue buffering & worker concurrency | Queue ordering is strict single-queue FIFO, unlike partitioned Kafka |
| **RabbitMQ Exchange Builder (Lab 6)** | Add exchanges, queues, wildcard bindings & publish | `RabbitMqExchangesLab.js` | `addRabbitExchange`, `addRabbitQueue`, `addRabbitBinding`, `publishRabbitMessage` | Exchange type (`direct`/`fanout`/`topic`/`headers`), routing key, binding pattern (`*`, `#`), headers (`all`/`any`) | DP regex/token matcher (`matchRabbitTopicPattern`), header evaluator (`matchRabbitHeaders`), copies message to all bound queues or increments unrouted | Queued message per matched binding or dropped warning | Duplicate binding guarded | Demonstrates Exchange -> Binding -> Queue decoupling & wildcard `*` (1 word) vs `#` (0+ words) | Beginners think messages go straight to queues rather than exchanges |
| **Ack / Nack / Crash Simulator (Lab 7)** | Show delivery guarantees | `AckRetryOrderingLabs.js` | `deliverNextAckMessage`, `acknowledgeAckMessage`, `nackAckMessage`, `simulateAckCrashMidWork` | Button clicks, `requeueOnNack` toggle | Moves in-flight message to Acked, Requeued (head/tail), or DLQ; Crash redelivers unacked in-flight item | In-flight slot, Acked/Redelivered counts | Guards empty/no-in-flight state | Explains why unacknowledged work is redelivered after crash | Confuses redelivery with exactly-once processing |
| **Retry & DLQ / Ordering (Labs 8–9)** | Compare unkeyed vs keyed ordering & DLQ | `AckRetryOrderingLabs.js` | `enqueueRetryJob`, `stepRetryDlqPipeline`, `replayDlqJob`, `emitOrderingBatch`, `stepOrderingLab` | Poison toggle, parallel workers vs partition-key mode | Steps retries up to cap -> DLQ; ordering mode proves parallel shared queue breaks order while keyed partition preserves order | Ordered/out-of-order log compare | Bounds counts non-negative | Shows why parallel shared queues break causal order | Beginners expect fast workers to finish in FIFO order |
| **Throughput & Backpressure Sliders (Labs 11–12)** | Observe queue overflow & lag | `ThroughputBackpressureLabs.js` | `computeBrokerThroughputModel`, `stepBackpressureTick` | `producerCount`, `consumerCount`, rates, `messageSizeKb`, `partitions`, `processingDelayMs`, `maxQueueSize`, `dropPolicy` | Computes lane saturation, queue growth, drops excess when `dropPolicy` triggered (`DROP_NEW` / `DROP_OLDEST`) | Saturation %, bandwidth Mbps, latency ms, bottleneck text | Clamped >= 1 | Explains Little's-style backlog growth & lag when ingress > egress | Bandwidth calculated from `totalIncomingRate`, even if throttled/dropped |
| **Learning Guide Accordion & Quiz** | Interactive knowledge check | `LabLearningExperience.js` | Objective checkboxes, quiz answer select | Clicks | Checks selected index vs `quiz.correctIndex`; saves solved lab IDs to `localStorage` | Correct/Incorrect explanation + progress bar | Deterministic index match | Reinforces terminology & anti-patterns immediately after interaction | Quiz progress stored in browser `localStorage` only (not synced to MongoDB account progress) |

### 7.3 Dedicated DSA Visualizers Control Inventory

| Route / File | Controls Inventory | Input & Validation | Logic & State Changes | Real vs Simulated & Known Issues |
|---|---|---|---|---|
| **`/app`** (`SortingStudioPro.js`) | Algorithm selector (9 algos), Array preset selector (`random`, `nearlySorted`, `reversed`, `fewUnique`), Custom CSV array input, Array size slider, Speed slider, Play/Pause, Step Back/Forward, Reset, **Benchmark All 9 Race** button | CSV parsed (`parseCustomArrayInput`), numbers clamped/filtered; empty/invalid falls back or warns | Pre-builds deterministic frames in `buildSortingTrace`, steps frame index | Client-side; pseudocode line highlighting works (`1-to-1`). Ignores URL `?algo=` on initial mount |
| **`/sorting`** (`SortingVisualizer.js`) | Algorithm selector (9 algos), Size slider, Speed slider, Play/Pause/Stop/Reset, Generate New Array, Custom Array input, Audio mute/volume, `SaveProgressButton` | Array parsed cleanly; `Reset` cancels running async token | Imperative `async/await` algorithm execution firing React state callbacks | **Bugs:** QuickSort reports 0 comparisons; SelectionSort double-counts; MergeSort counts flushes as comparisons; `totalSteps` sets `0`; ignores `?algo=` query param |
| **`/compare`** (`pages/compare.js`) | Algorithm A dropdown, Algorithm B dropdown (6 algos each), Size slider, Speed slider, Generate Array, Run Comparison | Generates shared array copy `[...array]` for both sorts | Runs `algoA` first (`await`), **then** `algoB` (`await`), measures `performance.now()` over animation loop | **Misleading metric:** "Time (ms)" includes artificial animation `sleep` latency + runs sequentially, not parallel |
| **`/graphs`** (`GraphVisualizer.js`) | Algorithm selector (7 algos), Preset loader, Start/Target node selectors, Heuristic mode (`admissible`/`zero`/`euclidean`), Directed & Weighted toggles, Add Node/Edge/Draw Edge modes, Reset/Run/Pause/Step, Save Progress | Rejects negative weights in Dijkstra (via check/message) and catches Bellman-Ford negative cycles | Runs graph module with trace playback | **P1:** Hardcodes `currentLine={1}` on `PseudocodePanel` |
| **`/graphs/route-lab`** (`pages/graphs/route-lab.js`) | Source hub selector (8 US hubs), Destination hub selector, Algorithm toggle (Dijkstra vs A*), Play/Pause/Step/Reset | Disables same-node edge issues cleanly | Computes `WeightedGraph.dijkstraWithTrace` or `aStarSearch` on 11 fixed edges | Works cleanly; `activeAlgo`/`activeWaypoints` state is dead/unused; `PseudocodePanel` line static (`1`) |
| **`/trees`** (`TreeVisualizer.js`) | Node value numeric input, Insert button, Traversal selector (Inorder/Preorder/Postorder), Run Traversal, Randomize/Reset, Save Progress | Numeric validation on insert | Inserts into `BinarySearchTree`; recursive layout `x` offset halves by depth | **Major Gap:** Advertises `BST & AVL`, has **NO AVL balancing, NO Delete, NO Search**, and SVG `640px` overflows on skewed trees (depth >= 6) |
| **`/strings`** (`pages/strings.js`) | Text input, Pattern input, Run KMP, Step/Play/Pause/Reset, Speed | Validates non-empty text/pattern | Computes LPS array + step trace (`kmpSearchSteps`) | **Major Gap:** Rabin-Karp advertised in Registry/Navbar, missing here; audio checks `'match'` instead of `'match_found'` |
| **`/backtracking`** (`pages/backtracking.js`) | Board Size `N` (`4..8`), Run N-Queens, Play/Pause/Step/Reset, Speed | Clamped `4 <= N <= 8` | Pre-generates `solveNQueensSteps(n)` trace | **Major Gap:** Sudoku advertised in Registry/Navbar, missing here; audio checks `st.action` (`undefined`) instead of `st.type` |
| **`/dynamic-programming`** (`pages/dynamic-programming.js`) | Problem tabs (`0/1 Knapsack`, `Coin Change`, `LCS`), problem inputs (items/capacity, coins/amount, 2 strings), Solve & Step controls | Bounded numeric/string lengths | Generates 2D/1D table step frames | Solid interactive DP table; lacks beginner derivation ("why subproblem `dp[i][w]` works") |
| **`/data-structures/{stack,queue,linked-list,heap,hash-table,searching}`** | Push/Pop/Peek (`Stack`), Enqueue/Dequeue (`Queue`), Head/Tail/Reverse/Traverse + Type (`Singly`/`Doubly`/`Circular` in `LinkedList`), Insert/Extract/Build/Min-Max (`Heap`), Set/Get/Delete + Mode (`Chaining`/`LinearProbing` in `HashTable`), Array/Target + Algo (`Linear`/`Binary`/`Jump`/`Interpolation` in `Searching`) | `OperationValidator.js` + model checks | Calls `modelRef.current` OOP methods -> animates trace | **Bugs:** `LinkedListVisualizer` omits UI buttons for `insertAtIndex` & `search`; **`SearchingModel.jumpSearch` loops infinitely**; **`SearchingModel.interpolationSearch` divides by zero (`NaN`)**; `SearchingVisualizer` displays `O(log n)` for Interpolation Search instead of `O(log log n)` |

---

## 8. Kafka Technical Audit (Deep Analysis)

All 21 required Kafka engineering concepts were audited directly against `lib/kafka/kafkaSimulationEngine.js`, `lib/kafka/kafkaCatalog.js`, `KafkaLabDashboard.js`, and all 9 sub-labs in `src/components/kafka/labs/`.

### 8.1 Feature Classification Matrix (21 Core Kafka Concepts)

| # | Concept | Classification | Evidence & Internal Simulation Behavior | Beginner Misconception / Missing Depth |
|---|---|---|---|---|
| 1 | **What is Kafka & why companies use it** | **Implemented & Verified** | `kafkaCatalog.js` (`LAB_LEARNING_GUIDES.studio`), `LabRealWorldSection.js` (7 industry scenarios) | Assumes familiarity with event-driven decoupling vs synchronous REST calls |
| 2 | **Kafka vs traditional message queue** | **Conceptually Represented** | `LabBrokersSection.js` compares Kafka, RabbitMQ, and Redis Streams side-by-side (`LAB_LEARNING_GUIDES['lab-04']`) | Does not show replayability side-by-side in an animated live log retention vs destructive pop timeline |
| 3 | **What is a Topic** | **Implemented & Verified** | `SimulationControls.js` (`orders`, `payments`, etc.), `KafkaArchitectureCanvas.js` topic containers | Beginners often confuse a Topic (logical stream) with a Queue (single buffer deleted on read) |
| 4 | **Why Partitions exist (Parallelism & Scale)** | **Implemented & Verified** | `LabThroughputSection.js` (`Lab 01`) & `LabPartitionsSection.js` (`Lab 02`) model partition fan-out (`activeParallelLanes = min(partitions, consumers)`) | Doesn't visually demonstrate partition count reduction impossibility or shard hot-key saturation interactively |
| 5 | **Message distribution across partitions** | **Implemented & Verified** | `routePartition()` (`kafkaSimulationEngine.js`): round-robin `(roundRobinCounter % partitionCount)` when keyless | Default studio event often uses key routing; round-robin behavior is clearly testable in Lab 02 |
| 6 | **How message keys affect partition selection** | **Implemented & Verified** | `deterministicHash(key)` uses 32-bit **FNV-1a** (`2166136261`, prime `16777619`, unsigned `>>> 0`) `% partitionCount` (production Kafka uses **Murmur2**, FNV-1a is an accurate deterministic educational equivalent) | Beginners assume keys sort data or guarantee uniform distribution; Lab 02 should explain hash skew ("hot key") |
| 7 | **What is an Offset** | **Implemented & Verified** | `brokerLogs[p]` array index + `LabOffsetsSection.js` (`Lab 07`) tracks `logEndOffset`, `readPosition`, and `committedOffset` | Lab 03 (`LabPaymentSection.js:95-98`) has a desync bug reading `offsetCountersRef.current[num % 3]` before incrementing `offsetCountersRef.current[initialEvt.partition]` |
| 8 | **Why ordering is guaranteed only within a partition** | **Conceptually Represented** | `LabPartitionsSection.js` (`Lab 02`) notes same-key events land in same partition; cross-partition global order not explicitly dramatized with interleaved timestamps in Kafka lab (handled better in Message Broker Lab 9) | Beginners assume Kafka preserves global chronological order across all partitions of a topic |
| 9 | **What is a Consumer Group** | **Implemented & Verified** | `LabConsumerGroupsSection.js` (`Lab 05`) + `rebalanceConsumerGroup()` assigns each partition to at most 1 consumer per group (`IDLE_STANDBY` if excess consumers) | Multi-group pub/sub broadcast (2 independent groups reading same log at independent offsets) is in Message Broker Lab 5, less interactive in Kafka Lab 05 |
| 10 | **How parallel consumption works** | **Implemented & Verified** | `LabThroughputSection.js` (`min(partitions, consumers)`) + `LabConsumerGroupsSection.js` | Beginners think adding 10 consumers speeds up a 3-partition topic |
| 11 | **Consumer join/leave (Rebalancing)** | **Implemented & Verified** | `rebalanceConsumerGroup()` recalculates partition ownership on Fail/Restore/Add Consumer | Shows instantaneous ownership transfer; omits rebalance protocol pause ("stop-the-world" vs Cooperative Sticky) and consumer heartbeat/poll timeout (`max.poll.interval.ms`) |
| 12 | **What is Replication** | **Implemented & Verified** | `evaluateBrokerCluster()` (`Lab 06`) maps 3 partitions across 3 brokers with `replicationFactor` (`1..3`) | No replication lag / follower fetch latency simulation; followers stay strictly synced while alive |
| 13 | **Leader & Follower Replicas** | **Implemented & Verified** | `LabReplicationSection.js` displays Leader (`L`) and Follower (`F`) assignments; producers/consumers interact with leader (`aliveIsr[0]`) | Does not animate asynchronous follower pull replication lag (`replica.lag.time.max.ms`) |
| 14 | **What happens when a Broker fails** | **Implemented & Verified** | `LabReplicationSection.js` Broker toggles trigger automatic leader failover to next alive ISR (`leaderElected = true`) or `LEADER_NOT_AVAILABLE` / `NOT_ENOUGH_REPLICAS` when `acks='all'` and `aliveIsr.length < minIsr` | **Simulation nuance:** Only 3 fixed brokers exist; cleanly verifies ISR durability invariants |
| 15 | **What is High Throughput** | **Conceptually Represented** | `computeThroughputModel()` computes synthetic EPS (`baseWorkerRate * activeParallelLanes * batchMultiplier`) and draws race bars | Simplified formula — not a measurement of real disk/network I/O. Needs explicit disclaimer in UI |
| 16 | **How Batching improves performance** | **Conceptually Represented** | `batchMultiplier = 1 + Math.min(0.65, Math.log2(batch / 10 + 1) * 0.22)` in Lab 01 + `batchSizeKb`/`lingerMs` in Lab 10 (`evaluateConfigEffects`) | Only adjusts numeric telemetry gauges; does not animate batch accumulation waiting for `linger.ms` or `batch.size` before network send |
| 17 | **Zero-Copy (`sendfile` / Page Cache bypass)** | **Not Implemented** *(Text mention only)* | Only referenced conceptually in prose (and Ch. 04 of paid notes); **no interactive visualization** of User-space vs Kernel-space memory copies | Complete beginners cannot see why Kafka avoids JVM heap/user-space copy buffers when streaming disk segments to NIC |
| 18 | **Sequential Disk Access & OS Page Cache** | **Not Implemented** *(Text mention only)* | Treated only as append-only UI array rendering | Beginners think "disk = slow"; needs diagram comparing random seek vs sequential append + OS page cache |
| 19 | **Retention (`retention.hours` & Log Compaction)** | **Conceptually Represented** | `Lab 10` (`retentionHours` config) updates string `storageWindowLabel` (`"${c.retentionHours} hr retention log"`) | Does **not** actually expire old messages in Studio or demonstrate Key-based **Log Compaction** (`cleanup.policy=compact`) |
| 20 | **Event Streaming vs Static Request/Response** | **Implemented & Verified** | Pipeline flow in `KafkaLabDashboard.js` + 7 presets in `LabRealWorldSection.js` | Good mental model; could contrast REST synchronous failure cascading vs buffered log replay |
| 21 | **Real-world Kafka use cases** | **Implemented & Verified** | `LabRealWorldSection.js` (`food_delivery`, `zomato_events`, `ecommerce`, `banking`, `ride_booking`, `notifications`, `analytics`) | Strong coverage; could link directly to interactive failures in those domains |

---

## 9. Redis Technical Audit

**Finding Classification: NOT IMPLEMENTED (P1 Missing Feature Claimed in Audit Prompt Scope)**

A repository-wide inspection confirmed:
1. **No Redis Route or Simulator:** There is no `/labs/redis`, no `lib/redis/*`, and no Redis simulation engine anywhere in `pages/`, `src/`, or `lib/`.
2. **Where Redis Currently Appears:**
   - **Homepage `ConceptDiscoveryGrid.js`:** Contains a topic card/key `'redis'` (concept card overview only — not a live interactive Redis CLI/TTL/Eviction simulator).
   - **Homepage `lib/home/realWorldSimulations.js`:** Sample post string (`"How Sharded Redis Counters Survive 1M Likes/Min"`, line 336) used as sortable payload data inside the Feed Ranking demo, plus `LRU_CACHE_DEMO` showcasing basic JavaScript `Map` eviction capacity (`capacity: 3` or similar — not Redis commands).
   - **Paid System Design Notes (`pages/system-design-notes.js:43-47`):** Chapter 03 covers *"Redis & Sharded Counters: Why Memory Saves You"* (`100ns RAM`, `Sharded keys`, `HyperLogLog`) as PDF study notes, not an interactive web lab.
   - **Kafka Lab 04 (`LabBrokersSection.js`):** Mentions Redis Streams briefly in a 3-way comparison table against Kafka & RabbitMQ.

### Missing Redis Educational Capabilities (For Future Design)
None of the following Redis operations or concepts exist interactively yet: `GET`/`SET`/`INCR`, Lists (`LPUSH`/`RPOP`), Sets (`SADD`), Sorted Sets (`ZADD`/`ZRANGE`), Hashes (`HSET`), active/passive **TTL** & `EXPIRE` expiration sweeps, **Cache-Aside (Read-Through/Write-Through) Hit/Miss** visualization against a mock slow DB, **Eviction policies** (`allkeys-lru`, `volatile-lru`, `allkeys-lfu`, `noeviction`), **Pub/Sub** vs **Redis Streams**, single-threaded event loop vs DB locks, and memory vs disk persistence (`RDB`/`AOF`).

---

## 10. Message Broker & Queue Technical Audit (`/labs/message-broker`)

The Message Broker & Queue Visualizer (`pages/labs/message-broker.js` -> `MessageBrokerLabDashboard.js`, powered by `lib/messaging/brokerSimulationEngine.js` & `lib/messaging/messagingLabsCatalog.js`) is the **most pedagogically complete module in the repository**.

### 10.1 What Each Implemented Lab Demonstrates

- **Labs 1–2 (`FundamentalsAndProducerLab.js`):** Demonstrates **point-to-point FIFO queueing**, showing how fast bursts from multiple producers buffer cleanly in memory instead of crashing slower consumers (`enqueue` -> `processing` -> `succeeded`), and safely guards against empty consumption (`QUEUE_EMPTY`).
- **Labs 3–5 (`KafkaArchitectureAndPartitionsLab.js`):** Contrasts log-based topics against destructive queues, adds dynamic partition creation (`rebalanceKafkaGroupMembers`), shows FNV-1a key routing vs round-robin, and demonstrates multiple independent consumer groups maintaining separate offsets.
- **Lab 6 (`RabbitMqExchangesLab.js`):** Authentic pure-JS **RabbitMQ topology simulator**: creates `direct`, `fanout`, `topic`, and `headers` exchanges, binds queues, and evaluates bindings accurately:
  - `direct`: exact `bindingKey === routingKey`
  - `fanout`: delivers to all bound queues ignoring routing key
  - `topic`: `matchRabbitTopicPattern()` uses dynamic programming where `*` matches exactly 1 dot-delimited word and `#` matches 0 or more words
  - `headers`: `matchRabbitHeaders()` checks `x-match: 'all' | 'any'` across header KV pairs.
  - Dropped/unrouted messages are surfaced clearly instead of vanishing silently.
- **Labs 7–8 (`AckRetryOrderingLabs.js`):** Implements an explicit **Delivery State Machine**: In-Flight -> `ACK` (delete from broker) vs `NACK` (`requeue: true/false`) vs `Worker Crash Mid-Work` (auto-requeue unacked item). Poison pills demonstrate retry exhaustion moving to a Dead-Letter Queue (`DLQ`) with manual replay.
- **Lab 9 (`AckRetryOrderingLabs.js`):** Side-by-side comparison proving why **concurrent consumers on 1 queue** reorder messages (`P1->P3->P2`), while **Per-Key Partitioned Queueing** maintains strict order per entity ID while still running partitions in parallel.
- **Labs 10–12 (`ThroughputBackpressureLabs.js`):** Combines 3-broker ISR replication (`evaluateBrokerCluster`), bottleneck diagnosis (`computeBrokerThroughputModel`), and live queue overflow / **Backpressure** (`stepBackpressureTick`) with drop policies (`DROP_NEW`, `DROP_OLDEST`).

### 10.2 Key Gaps Remaining in Message Broker Lab
- **Kafka vs RabbitMQ Semantics Matrix:** Push (RabbitMQ prefetch/QoS backpressure) vs Pull (Kafka consumer poll batching) is explained in text (`LabLearningExperience.js`), not simulated interactively as push-overflow vs pull-controlled pacing.
- **Delivery Semantics Proof:** `Exactly-once` is conceptual/idempotent only; network partition / commit-failure duplicate emission after DB write isn't dramatized inside Lab 7.
- **Progress Persistence Split:** Quiz completion & lab checkmarks save to `localStorage` only, isolated from user `/dashboard` progress (`Progress` MongoDB collection).

---

## 11. Algorithms Audit

| Category | Implemented Algorithms | Advertised / Missing | Complexity Match (`displayed` vs `actual`) | Verified Bugs & Edge Cases |
|---|---|---|---|---|
| **Sorting (Studio `/app`)** | 9: Bubble, Selection, Insertion, Quick (Lomuto), Merge, Heap, Counting, Radix, Shell (`lib/sorting/sortingStudioEngine.js`) | None missing among 9 | Matches implementation time/space | **Minor:** Counting/Radix handle integers cleanly in studio presets, but negative values in custom CSV input need verification if negative offset isn't normalized in counting/radix buckets |
| **Sorting (Legacy `/sorting`)** | 9 matching algorithms under `src/algorithms/sorting/*.js` | None missing among 9; **ignores `?algo=` query param** | QuickSort (`O(n log n)` avg / `O(n²)` worst), MergeSort, etc. text matches | **P0/P1 Counter Bugs:** `quickSort.js:28` passes `compIdx = -1` -> **`0` comparisons counted**; `selectionSort.js:12,18` double-counts on min update; `mergeSort.js:49,58` counts remainder flushes as comparisons; `SortingVisualizer.js:202` sets `totalSteps(currentStep)` reading stale state `0` |
| **Compare (`/compare`)** | 6: Bubble, Selection, Insertion, Merge, Quick, Heap | Counting, Radix, Shell absent from `/compare` | Inherits Quick/Selection/Merge callback counting errors | **P1 Misleading Timing:** Runs `algoA` **then** `algoB` sequentially; timer includes animation delay sleeps, not compute latency |
| **Graphs (`/graphs`)** | 7: BFS, DFS, Dijkstra, A*, Bellman-Ford, Kruskal, Topological Sort (`src/algorithms/graphs/`) | All 7 work; **ignores `?algo=` query param** on initial load | Matches `WeightedGraph`, `MinHeap`, Union-Find & relaxation counts | Handles disconnected graphs, cycles, and Bellman-Ford negative cycles (`throw`/`catch`). Dijkstra rejects negative edge weights explicitly (`dijkstra.js:16-18`) |
| **Route Lab (`/graphs/route-lab`)** | 2: Dijkstra, A* on fixed 8-node US hub map | N/A | Correct shortest path + admissible Euclidean heuristic | Contains unused `activeAlgo` & `activeWaypoints` state; `PseudocodePanel` locked to line `1` |
| **Trees (`/trees`)** | BST Insert + Inorder/Preorder/Postorder (`src/algorithms/trees/{bst,traversals}.js`) | **P1 Missing:** **AVL Trees** advertised in `Navbar.js` & `pages/trees.js`; no Delete or Search UI | BST average `O(log n)` / worst `O(n)` accurate | **P1 Layout Bug:** Skewed tree insertion (e.g., sorted sequence) overflows fixed `640px`-wide SVG bounds beyond depth 5–6; missing `delete` & `search` controls |
| **String Matching (`/strings`)** | KMP (`computeLPS`, `kmpSearchSteps` in `src/algorithms/strings/kmp.js`) | **P1 Missing:** **Rabin-Karp** (`AlgorithmRegistry.js`, `Navbar.js`) | KMP `O(n + m)` time / `O(m)` space accurate | **P1 Bug:** `pages/strings.js:40-46` checks `st.type === 'match'` / `'pattern_found'` while `kmp.js` emits `'match_found'`, playing mismatch audio during matches |
| **Backtracking (`/backtracking`)** | N-Queens `4 <= N <= 8` (`src/algorithms/backtracking/nQueens.js`) | **P1 Missing:** **Sudoku Solver** (`AlgorithmRegistry.js`, `Navbar.js`) | `O(N!)` exponential upper bound accurate | **P1 Bug:** `pages/backtracking.js:36-42` inspects `st.action` (`undefined`) instead of `st.type` emitted by `nQueens.js` |
| **Dynamic Programming (`/dynamic-programming`)** | 0/1 Knapsack (`O(n·W)`), Coin Change (`O(n·amount)`), LCS (`O(m·n)`) | All 3 implemented cleanly | Matches DP table iteration complexity | Needs beginner subproblem intuition & reconstruction path trace explanation |
| **Greedy** | Dijkstra & Kruskal tagged `paradigm: 'Greedy'` in `AlgorithmRegistry.js`; Zomato dispatch in `realWorldSimulations.js`; competition problems (`greedy-01`..`14`) | No standalone `/greedy` visualizer route | N/A | Dedicated Activity Selection / Huffman Coding visualizer absent |
| **Searching (`/data-structures/searching`)** | Linear, Binary, Jump, Interpolation (`SearchingModel.js`) | None | **Bug:** Displays `O(log n)` badge for Interpolation Search (`SearchingVisualizer.js:322`) instead of `O(log log n)` | **P0 Infinite Loop** in `jumpSearch` (`const step`); **P0 Zero-Div `NaN`** in `interpolationSearch` on flat ranges |

*(Report continues in Part 2 appended below: Sections 12 through 21.)*

---

## 12. Data Structures Audit

| Structure | Internal Representation | Supported Operations (Model & UI) | Complexity Accuracy | Edge Cases & Verified Defects |
|---|---|---|---|---|
| **Stack** (`/data-structures/stack`) | Bounded JS Array (`StackModel`, default `capacity = 8`) | `push`, `pop`, `peek`, `clear`, `setCapacity`, invariant history | `O(1)` push/pop/peek accurate | Clean overflow (`OVERFLOW`) and underflow (`UNDERFLOW`) errors; rejects `isNaN` via `OperationValidator` & model |
| **Queue** (`/data-structures/queue`) | **Fixed Circular Buffer Array** (`QueueModel`, default `capacity = 8`, `(tail + 1) % capacity`) | `enqueue`, `dequeue`, `peekFront`, `peekRear`, `clear` | Genuine `O(1)` enqueue & dequeue (avoids `Array.shift()` `O(n)`) | Clean wrap-around modular arithmetic; handles overflow & underflow |
| **Linked List** (`/data-structures/linked-list`) | `LinkedListNode { data, next, prev, id }` (`LinkedListModel`, `singly \| doubly \| circular`) | UI exposes `insertAtHead`, `insertAtTail`, `deleteHead`, `deleteTail`, `reverse`, `traverse`, `clear` | `O(1)` head ops, `O(n)` index/tail ops (note: Model tracks `this.tail` so tail insert is `O(1)`, tail delete on singly still scans `O(n)`) | **P1 Dead Handlers (`LinkedListVisualizer.js:18-19, 92-110, 138-152`):** `insertAtIndex` and `search` exist in both model and component handlers, but **no input/button renders them** in the sidebar (`LinkedListShowcase.js` on `/` DOES expose all 9 ops!) |
| **Binary Heap** (`/data-structures/heap`) | Implicit complete binary tree array (`HeapModel`, `max \| min`, `parent`, `leftChild`, `rightChild`) | `insert` (sift-up), `extractRoot` (sift-down), `buildHeap` (Floyd `O(n)` bottom-up), `verifyInvariant`, `clear`, `setType` | Matches `O(log n)` insert/extract & Floyd `O(n)` build-heap | Tracks comparisons & swaps cleanly; verifies heap invariant after edits |
| **Hash Table** (`/data-structures/hash-table`) | Bucket arrays (`separateChaining`) or tombstone slots (`linearProbing`), default `capacity = 10` | `set`, `get`, `delete` (splite or `{ isDeleted: true }` tombstones), `setCollisionMode`, `resize`, `clear` | Average `O(1)`, worst `O(n)` accurate | Auto-doubles capacity (`capacity * 2`, cap `< 24`) when load factor exceeds `0.8` (chaining) or `0.7` (probing); **UI/Educational note:** resize cap `< 24` isn't clearly explained to users when probing slows near capacity 20+ |
| **Searching** (`/data-structures/searching`) | Sorted/unsorted numeric array (`SearchingModel`) | Linear, Binary, Jump, Interpolation Search | **P1 Badge Error:** `SearchingVisualizer.js:322` labels Interpolation Search as `O(log n)` instead of `O(log log n)` | **P0 Hang (`jumpSearch`, L160):** `const step` never advances; **P0 `NaN` (`interpolationSearch`, L240):** divides by `array[high] - array[low]` when `0` |
| **Unused Legacy Code** | `src/algorithms/dataStructures/{stack,queue,linkedList,heap,hashTable}.js` & `src/algorithms/searching/searching.js` | N/A (not imported by any `pages/` route; verified via search across `pages/`, `src/`, `lib/`) | N/A | Only covered by `tests/dsa_algorithms.test.mjs`; creates maintenance drift risk vs active `src/data-structures/models/` |

---

## 13. Numerical & Simulation Correctness Audit

Each numerical formula below was inspected directly in the source code and classified by mathematical validity.

| Calculation / Metric | Source File & Function | Exact Formula / Logic Observed | Units & Assumptions | Classification | Edge Cases & Verified Inaccuracies |
|---|---|---|---|---|---|
| **Kafka Key Partitioning** | `lib/kafka/kafkaSimulationEngine.js` -> `deterministicHash` / `routePartition` | **FNV-1a 32-bit:** `hash = 2166136261`; loop `hash ^= charCode; hash = Math.imul(hash, 16777619)`; return `(hash >>> 0) % partitionCount` | Partition index `0..N-1` (keyless falls back to `roundRobinCounter % partitionCount`) | **Mathematically Exact** (Deterministic Hash Mod) | Accurately models sticky partitioning; differs from Apache Kafka's default `Murmur2` (`toPositive(murmur2(key)) % numPartitions`), so cross-hash outputs differ from JVM broker bytes |
| **Kafka Throughput & Latency Model** | `lib/kafka/kafkaSimulationEngine.js` -> `computeThroughputModel` | `baseWorkerRate = 120 * speed`; `batchMultiplier = 1 + Math.min(0.65, Math.log2(batch/10 + 1) * 0.22)`; `incomingRate = producers * 340`; `activeLanes = min(partitions, consumers)`; `kafkaThroughput = round(baseWorkerRate * activeLanes * batchMultiplier)`; `kafkaLatencyMs = max(4, round(45 / activeLanes + (incoming > kafka ? 65 : 6)))` | Events/sec (`EPS`) & ms; synthetic constants (`120`, `340`, `0.65`, `0.22`) | **Simplified Educational Estimate** | Purely analytical scaling law — not real broker/socket timing; saturation jump `+65ms` is step-discontinuous at `incomingRate > kafkaThroughput` |
| **Kafka Config Trade-offs** | `lib/kafka/kafkaSimulationEngine.js` -> `evaluateConfigEffects` | `parallelism = min(partitions, consumerCount)`; `batchScore = min(1, (batchSizeKb/128)*0.65 + (lingerMs/50)*0.35)`; `compressionBonus` (`none:1, snappy:1.18, lz4:1.25, zstd:1.3`); `throughputMultiplier = Number((parallelism * (1 + batchScore * 0.8) * compressionBonus).toFixed(1))`; `ackLatencyPenalty = acks==='0'? 1 : acks==='1'? 6 : 14 + (rf-1)*3`; `estimatedLatencyMs = round(lingerMs + ackLatencyPenalty + 4 / max(1, parallelism))` | Multiplier (`x`) & `ms` | **Simplified Educational Estimate** | Additive latency + fixed compression constants illustrate directional trade-offs well, not hardware benchmarks |
| **ISR Quorum & Leader Failover** | `kafkaSimulationEngine.js` & `brokerSimulationEngine.js` -> `evaluateBrokerCluster` | `rf = clamp(rf, 1, 3)`, `minIsr = clamp(minIsr, 1, rf)`; `aliveIsr = replicas.filter(alive)`; `leader = aliveIsr[0] ?? null`; `canAcceptWrites = !offline && (acks === 'all' ? aliveIsr.length >= minIsr : true)` | Boolean availability & Partition IDs `0..2` | **Mathematically Exact** (Fixed 3-Broker State Machine) | Accurately enforces Kafka ISR invariants for 3 brokers (`min.insync.replicas` only enforced when `acks='all'`) |
| **Kafka Payment Offset Tracking** | `src/components/kafka/labs/LabPaymentSection.js` (L95–98, L150–151) | Line 95 reads `offsetCountersRef.current[num % 3]` while routing happens by `deterministicHash(paymentId) % 3` and line 98 increments `offsetCountersRef.current[initialEvt.partition]` | Integer offset | **P1 Implementation Bug** | Assigned offset on event metadata can diverge from partition append offset when `num % 3 !== deterministicHash % 3`; L150 `wasCompleted \|\| true` always sets completed flag |
| **Message Broker Bandwidth & Latency** | `lib/messaging/brokerSimulationEngine.js` -> `computeBrokerThroughputModel` | `effectiveLanes = min(partCount, cCount)`; `delayCappedPerWorker = min(cCap, round(1000/delayMs))`; `payloadPenalty` (`>64KB: 0.65`, `>16KB: 0.85`, else `1`); `totalDrainCapacity = max(1, round(effectiveLanes * delayCappedPerWorker * payloadPenalty))`; `saturationPct = min(200, round((totalIncomingRate / totalDrainCapacity) * 100))`; `bandwidthMbps = Number(((totalIncomingRate * sizeKb * 8) / 1000).toFixed(2))`; `estimatedLatencyMs = round(delayMs + (saturationPct > 100 ? (saturationPct - 100)*1.8 : 4))` | `events/s`, `Mbps`, `ms`, `%` (clamped at `200%`) | **Simplified Educational Estimate** | (1) Uses decimal `1000` divisor (`KB * 8 / 1000` -> `Mbps`); (2) Computes bandwidth from `totalIncomingRate` rather than `deliveredPerSec`; (3) Linear tail penalty `(saturationPct - 100)*1.8` replaces queueing-theory growth (`L = lambda * W`) |
| **A* Admissible Heuristic Scale** | `src/algorithms/graphs/astar.js` -> `aStarSearch` (L68–89) | Scans edges: `ratio = edge.weight / rawEuclidean(u, v)`; sets `scaleRatio = minRatio`; `h(n) = round(rawEuclidean(n, goal) * scaleRatio * 100) / 100` | Scaled graph units | **Mathematically Exact** (Constraint-Normalized Admissibility) | Because `scaleRatio <= min(w / d_E)`, triangle inequality guarantees `h(u) <= true_dist(u, goal)` across arbitrary screen pixel coordinates (`admissible` mode). Switching to `euclidean` disables scaling (`scaleRatio = 1`), risking overestimation if edge weights < pixel distances |
| **Hash Table Load Factor & Polynomial Hash** | `src/data-structures/models/HashTableModel.js` (L37–48, L76–79) | `hashVal = (hashVal * 31 + charCode) % capacity` (taken mod inside loop); `loadFactor = count / capacity`; auto-resize `capacity * 2` when `loadFactor > 0.8` (chaining) or `0.7` (probing) if `capacity < 24` | Ratio & Bucket Index `[0..capacity-1]` | **Mathematically Exact** | Modulo inside loop prevents 32/53-bit overflow cleanly; resize silently stops above capacity `20` (`20 < 24` resizes once to `40`, `24+` never resizes), yielding `TABLE_FULL` on linear probing once 40 slots fill |
| **Heap Parent/Child & Height** | `src/data-structures/models/HeapModel.js` (L51–61, L315) | `parent = floor((i-1)/2)`, `left = 2*i+1`, `right = 2*i+2`, `height = floor(log2(n)) + 1` | 0-indexed node slots & levels | **Mathematically Exact** | Empty heap returns `height: 0` cleanly; handles root size 1 without NaN |
| **Jump Search Step Loop** | `SearchingModel.js` (L159–180) | `const step = Math.floor(Math.sqrt(n));` inside `while (array[min(step, n) - 1] < t)` without reassigning `step` | Array index | **P0 Math/Control Bug** | Infinite loop (`const step`) freezes execution on `target > array[step-1]` |
| **Interpolation Probe** | `SearchingModel.js` (L240) & `searching.js` (L191) | `low + floor(((t - array[low]) * (high - low)) / (array[high] - array[low]))` | Array index | **P0 Edge-Case Defect** | Emits `index: NaN` on `[5,5,5,5]` (zero denominator when `low < high && array[low] === array[high]`) |
| **Sorting Comparison Counters** | `src/algorithms/sorting/{quickSort,selectionSort,mergeSort}.js`, `SortingVisualizer.js`, `pages/compare.js` | Counts callbacks where `currIdx !== -1 && compIdx !== -1` | Comparison count / `ms` | **P0/P1 Counter Defects** | QuickSort counts `0` comparisons; SelectionSort double-counts; MergeSort counts remainder writes as comparisons; `/compare` measures animation frame delay `sleep` as "Time (ms)" |

---

## 14. Existing Educational Content Inventory

| Route / Module | Existing Educational Components & Explanations | Assessment |
|---|---|---|
| `/labs/message-broker` | `LabLearningExperience.js` + `messagingLabsCatalog.js`: Every one of 12 labs includes `overview`, `conceptArchitecture`, `stepByStep`, `internals`, `realWorldUseCase`, `commonMistakes`, `keyTakeaways`, and interactive 4-option `quiz` with rationales + completion progress | **Gold Standard Reference** inside current repo |
| `/labs/kafka` | `LearningPanel.js` + `kafkaCatalog.js` (`LAB_LEARNING_GUIDES`): Title, plain summary, key concept bullets, real-world scenario context, & inline telemetry tooltips across Studio + Labs 01–10 | **Strong**, lacks interactive quizzes, completion tracking, zero-copy/disk diagrams, and step-by-step "what just happened" interpretation box |
| `/` Homepage (`ConceptDiscoveryGrid`, `RealWorldShowcase`, `LinkedListShowcase`, `FeaturedInteractivePreview`) | Interactive 15-card concept explorer, 4 production case-study demos, live pointer hex-address narrative, and 1-to-1 synchronized 5-line pseudocode traces | **Strong**, beginner-friendly gateway, though users clicking "Open Full Visualizer" drop into barren legacy labs |
| `/app` (`SortingStudioPro.js`) | Synchronized multi-line pseudocode + live inversion counter + sortedness presets + 9-algo benchmark race | **Basic+**: Great mechanics & trace sync, lacks beginner "Why use Shell vs Merge vs Quick?" theory & quizzes |
| `/sorting`, `/graphs`, `/graphs/route-lab`, `/trees`, `/strings`, `/backtracking`, `/dynamic-programming`, `/compare`, `/data-structures/*` | Static `ComplexityBox` (`Best / Avg / Worst / Space`) + static `PseudocodePanel` (`currentLine={1}` hardcoded) + single-sentence step status text in DS visualizers | **Severe Educational Deficit**: No "What is it?", "Why do we need it?", "Problem solved", worked visual walkthrough, "Understand the result" interpreter, industry mapping, limitations, or quiz |
| `/system-design-notes` & `/competitions` | Paid ₹15 PDF Playbook covers 10 deep architecture chapters (incl. Redis & Kafka); `/competitions` offers 200+ coding problems across 16 categories | Offline PDF / Problem bank; does not integrate into interactive visualizers |

---

## 15. Missing Theory and Explanation Matrix

12 Pedagogical Dimensions: **(1) Definition, (2) Purpose, (3) Problem Solved, (4) Working/Intuition, (5) Internal Process, (6) Worked Example, (7) Interaction, (8) Result Feedback, (9) Result Interpretation, (10) Industry Use, (11) Limitations/When NOT to Use, (12) Comparison vs Alternatives**.

| Lab / Module | 1 Def | 2 Purp | 3 Prob | 4 Work | 5 Int | 6 Ex | 7 Try | 8 Res | 9 Interp | 10 Ind | 11 Lim | 12 Cmp | Coverage Grade |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Message Broker Lab** (`/labs/message-broker`) | C | C | C | C | C | B | C | C | B | C | B | C | **Complete Explanation** (minor gaps in push vs pull demo) |
| **Kafka Lab** (`/labs/kafka`) | C | C | C | B | L | B | C | C | L | C | L | B | **Basic / Lacks Internals Depth** (Zero-copy, sequential disk, KRaft/compaction, hot-key skew, quiz missing) |
| **Redis Lab** *(Absent)* | N | N | N | N | N | N | N | N | N | N | N | N | **No Explanation / Not Implemented** |
| **Sorting Studio** (`/app`) | B | N | N | B | L | L | C | C | L | N | L | B | **Explanation Lacks Depth** |
| **Legacy Sorting** (`/sorting`) | L | N | N | N | N | N | C | M | N | N | N | N | **No Explanation + Misleading Counters** (`M` on Quick/Merge/Sel) |
| **Compare** (`/compare`) | N | N | N | N | N | N | C | M | N | N | N | M | **Potentially Misleading** (sequential timer measures sleep delays) |
| **Graphs** (`/graphs`) | L | N | N | N | L | B | C | C | N | N | N | N | **No Structured Explanation** (hardcoded pseudocode line `1`) |
| **Route Lab** (`/graphs/route-lab`) | B | B | B | L | L | C | C | C | L | B | N | L | **Basic Explanation** |
| **Trees** (`/trees`) | L | N | N | N | N | N | L | B | N | N | N | N | **Misleading Badge** (`BST & AVL` advertised, no AVL/Delete/Search) |
| **Dynamic Programming** (`/dynamic-programming`) | L | N | N | N | L | C | C | C | N | N | N | N | **No Structured Explanation** |
| **Strings (`/strings`) & Backtracking (`/backtracking`)** | L | N | N | L | L | C | C | B | N | N | N | N | **Incomplete + Advertised Algos Missing** (Rabin-Karp, Sudoku) |
| **Data Structures** (`/data-structures/{stack,queue,linked-list,heap,hash-table}`) | B | N | N | L | B | B | C | C | L | N | N | N | **Basic Telemetry, Zero Guided Theory** |
| **Searching** (`/data-structures/searching`) | L | N | N | L | L | C | M | M | N | N | N | M | **Critical Defects + Misleading Badge** (`jumpSearch` hang, `NaN`, `O(log n)` badge) |

*Legend: `C` = Complete, `B` = Basic, `L` = Lacks Depth, `N` = None, `M` = Misleading / Buggy.*

---

## 16. Beginner Confusion & UX Findings

1. **`/sorting` & `/app` & `/graphs` — Ignored Deep-Link `?algo=` Parameters (`P1`):**
   - `AlgorithmRegistry.js` routes users from `/algorithms` and `Ctrl+K` Search to `/sorting?algo=quick`, `/graphs?algo=dijkstra`, etc. Visualizers ignore the query parameter and always reset to `'bubble'` or `'bfs'`. Beginners think they are viewing QuickSort while Bubble Sort runs.
   - *Fix Risk:* Low (`useRouter().query.algo` sync on mount).
2. **`/data-structures/searching` — Instant Tab Freeze on Default Jump Search (`P0`):**
   - Selecting Jump Search on default data (`42`) immediately enters an infinite `while` loop (`const step` in `SearchingModel.js:160`).
   - *Fix Risk:* Low inside `SearchingModel.jumpSearch`, critical to fix before adding tutorials around it.
3. **`/sorting` & `/compare` — Broken Comparison Counts & Timing Illusion (`P0/P1`):**
   - Running QuickSort prints `Comparisons: 0`, teaching students that QuickSort makes 0 comparisons. `/compare` claims to race algorithms in parallel while running them back-to-back and reporting animation `setTimeout` duration as execution speed (`ms`).
   - *Fix Risk:* Medium (requires callback contract normalization across legacy sorting functions or migrating `/sorting` & `/compare` to read pure steps from `sortingStudioEngine.js`).
4. **`/trees` — "BST & AVL" Advertised Without Self-Balancing (`P1`):**
   - Beginners following "BST & AVL" insert sorted values `10, 20, 30, 40, 50, 60`, see a diagonal right-skewed chain overflow the SVG (`width=640px`), and never see AVL rotations—forming an incorrect mental model of AVL behavior.
5. **`/labs/kafka` vs `/labs/message-broker` — Unclear Navigation Relationship (`P2`):**
   - Both portals are public, both teach Consumer Groups, Replication/ISR, Ordering, Retries/DLQ, and Throughput, with slightly different component UX (`LearningPanel.js` vs `LabLearningExperience.js`), yet neither explains *"Start here if new to queues (`/labs/message-broker`), go here for deep Kafka internals (`/labs/kafka`)."*
6. **Hardcoded `PseudocodePanel` Highlighting (`P1`):**
   - `SortingVisualizer`, `GraphVisualizer`, `TreeVisualizer`, `RouteLab`, `Strings`, `Backtracking`, `DP`, and all 6 DS visualizers pass `currentLine={1}` permanently. Beginners watch animations run while line 1 remains frozen forever, contrasting starkly with the homepage preview (`FeaturedInteractivePreview.js`).
7. **Auth Friction Divide Between Labs (`P1/P2`):**
   - `/labs/kafka` and `/labs/message-broker` are 100% public, whereas `/sorting`, `/trees`, `/graphs`, and `/data-structures/*` block unauthenticated visitors via `ProtectedRoute` before they can even try what the homepage preview promised (high drop-off risk — note auth policy itself must remain protected unless explicitly changed by owner).
8. **`/data-structures/linked-list` Missing Sidebar Operations (`P1`):**
   - Beginners can reverse or insert at head/tail, while `insertAtIndex` and `search` handlers sit unreachable in code (though present on the homepage's `LinkedListShowcase`).

---

## 17. Recommended Unified Educational Architecture

### Core Design Principle: Non-Invasive Companion Layer (Single Source of Truth)
The educational layer MUST **observe** simulation outputs (step frames, metrics, model traces) without owning or mutating simulation state, timers, payment hooks, or auth providers.

```text
+-----------------------------------------------------------------------+
| Interactive Lab Shell (ProtectedRoute if existing, VisualizerLayout)  |
|  +-------------------------------+  +------------------------------+  |
|  | Existing Visualization Canvas |  | Shared LabEducationalDrawer  |  |
|  | & Simulation State (UNTOUCHED |  | (Pure static content +       |  |
|  | single source of truth)       |  |  read-only step interpreter) |  |
|  +---------------+---------------+  +--------------+---------------+  |
|                  |  read-only snapshot             ^                  |
|                  +-------(step/metrics/event)------+                  |
+-----------------------------------------------------------------------+
```

### Recommended Architecture Pattern (Smallest Safe Extension)
1. **Static Structured Knowledge Registry (`lib/education/*.js`) — Zero Paid AI / Zero New Backend APIs Required:**
   - Reuse and generalize the proven schema already succeeding in `lib/messaging/messagingLabsCatalog.js`:
     - `1. Introduction` (What is it, Why it exists, Problem solved)
     - `2. Theory & Internals` (Plain-English model + CS mechanics + SVG/Mermaid diagram data + key terms)
     - `3. Worked Visual Demonstration` (Deterministic micro-example walkthrough, e.g., 5 elements or 3 brokers)
     - `4. Live Lab Contextual Hints & Action Interpreter` (Read-only selector mapping current `activeStep` / `actionType` / `telemetry` -> "What just happened & why")
     - `5. Industry Applications & Anti-Patterns` (Where used + When NOT to use + Comparison table)
     - `6. Knowledge Check` (2–3 verified MCQs + hands-on sandbox goal e.g. *"Trigger `NOT_ENOUGH_REPLICAS` by disabling 2 brokers under `acks='all'`"*).
2. **Two Reusable Presentational Components (`src/components/education/`):**
   - `LabLearningShell.js`: Responsive collapsible drawer / tabbed companion (`Learn` | `Trace Interpreter` | `Quiz & Challenges`) modeled cleanly after `src/components/messaging/LabLearningExperience.js` and styled in AlgoMania's `#FAF8F3` / `#EF592A` / `#28533D` design tokens.
   - `ResultInterpreterBanner.js`: Lightweight read-only pill translating the latest user click or step event into a 1-sentence beginner explanation (reusing existing `step.explanation` / `activeStep.message` where already emitted!).
3. **Why This Is Safe:**
   - Zero changes to `models/`, `pages/api/`, `AuthContext.js`, `razorpay`, `kafkaSimulationEngine.js`, or `brokerSimulationEngine.js`.
   - Zero external API keys or LLM calls needed for static verified engineering curricula (note: `tests/` already enforces zero-paid-API invariants in chat/audio components).
   - Incremental rollout: can be attached page-by-page without altering existing control bindings.

---

## 18. Exact Future Implementation File Map

*Prerequisite before Phase 1+ content rollout:* Fix the verified P0/P1 simulation defects first under separate approved PRs so tutorials never teach broken outputs.

| Target Lab | Proposed Enhancement | Existing File | Proposed New File (if needed) | Relevant Existing Function / Hook | Safe Integration Point | State / API Impact | Regression Risk | Verification Test | Safe Rollback |
|---|---|---|---|---|---|---|---|---|---|
| **Searching** *(P0 Bugfix)* | Fix infinite loop (`let step` update), interpolation `div === 0` guard, & `O(log log n)` badge | `src/data-structures/models/SearchingModel.js`, `SearchingVisualizer.js` | None | `jumpSearch`, `interpolationSearch`, L322 JSX | Directly inside `jumpSearch` & `interpolationSearch` | Local trace only; 0 API | **Low** | Unit tests covering `[5,5,5,5]` & `target > sqrt(n)` | Revert commit in 2 files |
| **Legacy Sorting & Compare** *(P0/P1 Bugfix)* | Normalize comparison/write counters & separate compute benchmark from animation sleep | `src/algorithms/sorting/{quick,merge,selection}Sort.js`, `SortingVisualizer.js`, `pages/compare.js` | None (or reuse `lib/sorting/sortingStudioEngine.js`) | `quickSort`, `mergeSort`, `selectionSort`, callback in `SortingVisualizer` | Trace emission / callback args; honor `router.query.algo` | Local state only; 0 API | **Medium** | Assert exact comparison counts vs `sortingStudioEngine` | Revert 5 files |
| **Shared Education Framework** | Generalized static educational wrapper & interactive quiz component | `src/components/messaging/LabLearningExperience.js` (reference only) | `src/components/education/LabLearningShell.js`, `ResultInterpreterBanner.js`, `lib/education/dsaCurriculumCatalog.js` | Presentational React props only | Render alongside `VisualizerLayout` / dashboard panels | None (pure props + optional localStorage) | **Low** | Component smoke render + static schema validation test | Remove JSX wrapper tag |
| **DSA Visualizers** (`/sorting`, `/app`, `/graphs`, `/graphs/route-lab`, `/trees`, `/strings`, `/backtracking`, `/dynamic-programming`, `/data-structures/*`) | Wire curriculum guides, dynamic `currentLine` pseudocode sync, Result Interpreter, Linked List UI buttons, Tree delete/AVL or honest labels | `src/pages/*Visualizer.js`, `src/components/sorting/SortingStudioPro.js`, `src/data-structures/visualizers/*.js`, `pages/{strings,backtracking,dynamic-programming,compare,graphs/route-lab}.js` | `lib/education/{sorting,graphs,trees,dp,strings,dataStructures}Guides.js` | Existing `step` / `trace` state variables | Pass read-only `activeTopic` + `latestEvent` props to `LabLearningShell` & wire real `currentLine` | Read-only state consumption; **0 DB/API** | **Low–Medium** | Run `tests/dsa_algorithms.test.mjs`, `tests/data_structures_models.test.mjs`, + new trace sync assertions | Toggle/remove companion wrapper |
| **Kafka Lab** (`/labs/kafka`) | Fix Payment Lab L95/L150 offset bug; add Zero-Copy/Page-Cache/Sequential-IO/Compaction visual diagrams & interactive quizzes | `src/components/kafka/LearningPanel.js`, `lib/kafka/kafkaCatalog.js`, `src/components/kafka/labs/LabPaymentSection.js` | `src/components/kafka/labs/LabInternalsDiagram.js` | `LearningPanel`, `handleSendPayment` | Extend `LAB_LEARNING_GUIDES` schema & add visual diagram tab inside `LearningPanel` | Local UI state only; 0 engine mutation needed | **Low** | Run `tests/kafka_lab.test.mjs` + assert quiz & payment counter tests | Revert `LearningPanel` / catalog additions |
| **Message Broker Lab** (`/labs/message-broker`) | Add Push-vs-Pull prefetch simulation toggle & cross-link banner to `/labs/kafka` | `lib/messaging/messagingLabsCatalog.js`, `src/components/messaging/MessageBrokerLabDashboard.js` | None | `MESSAGING_LABS` | Banner link + optional Lab 7/12 micro-demo | Local UI only; existing `localStorage` key unchanged | **Low** | `tests/messaging_lab.test.mjs` | Revert catalog/banner edit |
| **Redis Lab** *(Net-New Future Lab)* | Interactive Redis In-Memory, Data Types, TTL Expiration, LRU Eviction, Cache-Aside & Pub/Sub Lab | `lib/search/catalogSearch.js`, `src/components/Navbar.js` (nav link) | `pages/labs/redis.js`, `lib/redis/redisSimulationEngine.js`, `lib/redis/redisCatalog.js`, `src/components/redis/*` | Net-new pure-JS engine mirroring `kafkaSimulationEngine` pattern | Standalone route `/labs/redis` indexed in `GLOBAL_SEARCH_ITEMS` | Standalone client state; **0 backend APIs** | **Low** (isolated route) | New `tests/redis_lab.test.mjs` following `kafka_lab.test.mjs` pattern | Delete `/labs/redis` & catalog entry |

---

## 19. Protected Files & Regression Risks

**DO NOT MODIFY these production-critical subsystems during educational enhancements without dedicated security, payment, and integration test review:**

1. **Authentication & Route Protection:**
   - `lib/auth.js`, `src/contexts/AuthContext.js`, `context/AuthContext.js`, `src/components/ProtectedRoute.js`, `src/components/ProtectedFeature.js`, `pages/api/auth/*`, `pages/login.js`, `pages/register.js`, `pages/verify-email.js`, `pages/forgot-password.js`.
2. **Payments, Webhooks & Entitlements:**
   - `pages/api/pay/*`, `pages/api/payments/*`, `pages/api/webhooks/*`, `pages/api/webinars/*`, `pages/api/download/*`, `pages/api/system-design-notes/download.js`, `pages/system-design-notes.js`, `pages/cold-email-playbook.js`, `pages/cold-emails.js`, `pages/my-downloads.js`, `lib/memoryStore.js`.
3. **Certificates & Admin Governance:**
   - `lib/certificates/*`, `public/seals/*`, `pages/api/certificates/*`, `pages/api/admin/*`, `pages/certificates/*`, `pages/admin/*`.
4. **Internships, Competitions, Brevo Onboarding & Chatbot/Audio Core:**
   - `pages/api/internships/*`, `pages/api/competitions/*`, `pages/competitions/index.js`, `lib/competitions/*`, `src/services/brevo/*`, `src/audio/*`, `src/components/chatbot/*`.
5. **All 16 Database Schemas:** `models/*.js` (preserve all indexes, fields, and constraints).
6. **Verified Pure Simulation Cores:** Keep existing function signatures intact in `lib/kafka/kafkaSimulationEngine.js`, `lib/messaging/brokerSimulationEngine.js`, and `lib/sorting/sortingStudioEngine.js` (all heavily covered by `.test.mjs` unit suites).

### Key Regression Risk Areas When Adding Education UI
- **Mobile Horizontal Overflow / Touch Targets:** Existing chatbot/header tests verify header layout and viewport safety; any new drawer or learning accordion MUST wrap cleanly on `< 640px` without breaking SVG canvases (`TreeVisualizer`, `GraphVisualizer`, `KafkaArchitectureCanvas`).
- **Tailwind Scan Paths & Dark Mode (`ThemeContext`):** Visualizers mix cream/dark palettes (`dark:*` vs inline `isDarkMode`); new education components must test both modes cleanly.
- **Audio Trigger Deconfliction:** Visualizer step loops interact with `useAudio` / `useBubbleSound`; adding step narration banners must not trigger duplicate sound dispatches inside `useEffect`.

---

## 20. Testing & Verification Results

All checks below were executed directly during this audit on **unmodified production code**:

1. **Existing Test Suite (`npm test` -> `node --test tests/*.test.mjs` across 39 test files):**
   - **Result:** **PASS (`exit code 0`)**
   - **Counts Observed:** `tests 388` | `suites 62` | `pass 388` | `fail 0` | `cancelled 0` | `skipped 0` | `todo 0` | `duration_ms 20950.1339` (~21s).
   - *Covered suites verified:* Audio Engine, Brevo Onboarding, Competition Bank & Milestones, Certificate Redesign/Seals/PDF generation, FAQ Chatbot/Voice, Checkout Performance/Reliability, Kafka Lab Engine & Catalog (`kafka_lab.test.mjs`), Message Broker 12-Lab Suite (`messaging_lab.test.mjs`), Webinar Discovery/Security, and `withAuth` Middleware.
   - *Verified Audit Coverage Gap:* `tests/dsa_algorithms.test.mjs` only checks 3 sorting functions + Graph BFS + BST + unused `src/algorithms/dataStructures/` files; **`SearchingModel.jumpSearch` and `interpolationSearch` edge cases, `SortingVisualizer` comparison counters, `/compare`, `TreeVisualizer`, `/strings`, and `/backtracking` currently lack regression tests.**
2. **Empirical Edge-Case Verification (`node -e` read-only check):**
   - Executed `SearchingModel.interpolationSearch(5)` on `[5, 5, 5, 5]` -> Returned `{ success: true, found: false, index: NaN, comparisons: 1, trace: [{ ..., index: NaN, currentValue: undefined, explanation: 'Estimated probe position [NaN] = undefined using interpolation formula.' }] }` (**P0 defect confirmed**).
   - `SearchingModel.jumpSearch(target)` on L159–180 verified by code inspection to hold `const step = Math.floor(Math.sqrt(n))` without increment inside `while`, causing infinite loop whenever `target > array[step - 1]` (**not executed in Node to avoid process hang**).
3. **Production Build (`npm run build` -> `next build` on Next 14.2.32):**
   - **Result:** **PASS (`BUILD_EXIT=0`, duration 42s)**
   - Compiled successfully and generated **46/46 static/ISR pages** plus all API routes cleanly (non-fatal ISR warning for `/webinars` due to absent `.env.local` `MONGODB_URI` in local workspace).
4. **Lint Check (`npm run lint` -> `next lint`):**
   - **Result:** **EXITED WITH CODE 1 (`LINT_EXIT=1`)** because `.eslintrc.*` interactive configuration is not yet set up in the repository.

### Recommended Future QA & Test Expansion
- **Numerical Correctness Tests:** Add Node tests for `SearchingModel` (infinite loop timeout guard, uniform array interpolation, empty/1-element), legacy sorting counter parity vs `sortingStudioEngine`, `HashTableModel` probing full-capacity behavior, and `computeBrokerThroughputModel` edge clamping.
- **Educational Schema Tests:** Assert every visualizer topic entry in future `lib/education/*` contains all 6 pedagogical sections, valid quiz `correctIndex`, and zero missing route keys.
- **Playwright / Browser E2E Tests:** Verify interactive button state transitions, SVG bounds on skewed BST depth >= 8, mobile 375px overflow, and dark/light contrast across `/labs/kafka`, `/labs/message-broker`, `/app`, `/sorting`, and `/data-structures/*`.

---

## 21. Prioritized Implementation Roadmap (Future Approval Required)

| Priority | Action Item | Rationale | Scope / Target Files |
|---|---|---|---|
| **P0** | Fix Jump Search infinite loop & Interpolation zero-division `NaN` | Prevents browser freeze & broken trace on default inputs | `src/data-structures/models/SearchingModel.js`, `src/algorithms/searching/searching.js` |
| **P0** | Fix Sorting comparison/step counters (Quick/Selection/Merge/`SortingVisualizer`) & Interpolation complexity badge (`O(log log n)`) | Eliminates false telemetry (`0` comparisons on QuickSort, `totalSteps: 0`, wrong complexity badge) | `src/algorithms/sorting/{quickSort,mergeSort,selectionSort}.js`, `src/pages/SortingVisualizer.js`, `src/data-structures/visualizers/SearchingVisualizer.js` |
| **P1** | Fix Kafka Payment Lab offset ref mismatch & `wasCompleted \|\| true`, plus Strings/Backtracking audio event keys | Restores accurate partition/offset telemetry & correct audio feedback | `src/components/kafka/labs/LabPaymentSection.js`, `pages/strings.js`, `pages/backtracking.js` |
| **P1** | Resolve advertised vs unimplemented mismatches (`BST & AVL` on `/trees`, `Rabin-Karp` on `/strings`, `Sudoku` on `/backtracking`, `?algo=` deep links, `LinkedListVisualizer` hidden buttons) | Prevents learner confusion & dead navigation links from `Navbar`/`AlgorithmRegistry` | `src/pages/TreeVisualizer.js`, `pages/strings.js`, `pages/backtracking.js`, `src/data-structures/visualizers/LinkedListVisualizer.js`, `src/components/Navbar.js`, `src/engine/AlgorithmRegistry.js` |
| **P1** | Build shared `LabLearningShell` + structured educational guides across all DSA Visualizers (`/app`, `/sorting`, `/graphs`, `/graphs/route-lab`, `/trees`, `/dp`, `/strings`, `/backtracking`, `/data-structures/*`) & sync `PseudocodePanel` `currentLine` | Closes the massive pedagogical gap between Message Broker/Kafka labs and DSA pages without touching engine logic | `src/components/education/*`, `lib/education/*`, DSA visualizers |
| **P1** | Design & implement dedicated **Redis Interactive Lab** (`/labs/redis`) covering Strings/Lists/Sets/ZSets/Hashes, TTL expiry, Cache-Aside Hit/Miss, LRU/LFU eviction & Pub/Sub | Fulfills Redis interactive lab expectation & pairs live playground with System Design Notes Ch. 03 | `pages/labs/redis.js`, `lib/redis/redisSimulationEngine.js`, `src/components/redis/*` |
| **P2** | Enhance Kafka Lab (`LearningPanel.js`) with **Zero-Copy (`sendfile`)**, **Sequential Disk I/O + Page Cache**, **Log Compaction**, **Hot-Key Skew**, and **Interactive Quizzes** matching Message Broker Lab | Elevates Kafka Lab from great mechanics to complete systems engineering mastery | `lib/kafka/kafkaCatalog.js`, `src/components/kafka/LearningPanel.js` |
| **P2** | Improve `/compare` accuracy (separate true compute benchmark from animated playback / or run concurrent frames cleanly) & clarify simulated vs benchmark units in throughput models | Eliminates false latency impressions caused by timer delays | `pages/compare.js`, `LabThroughputSection.js`, `ThroughputBackpressureLabs.js` |
| **P2** | Sync Message Broker Lab completion & quiz progress optionally for signed-in users & add DSA automated regression tests | Unifies learner milestone tracking & protects against future regressions | `tests/*`, `MessageBrokerLabDashboard.js` |
| **P3** | Repository hygiene: configure ESLint (`npm run lint`), remove or archive orphan files (`pages/api/gui`, `aaaatxt`, `jgj`, `/test-auth`, unused legacy `src/algorithms/dataStructures/`) after owner confirmation | Clean codebase & green CI lint step | Root config & cleanup PR |
