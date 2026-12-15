/**
 * AlgoMania Kafka Distributed Systems Lab — Curriculum Metadata,
 * 10 Structured Labs, Real-World Scenarios, Configuration Specs & Knowledge Checks.
 */

export const LAB_SECTIONS = [
  { id: 'studio', code: 'STUDIO', title: 'Simulation Studio', shortTitle: 'Studio' },
  { id: 'lab-01', code: 'LAB 01', title: 'High Throughput', shortTitle: '01 Throughput' },
  { id: 'lab-02', code: 'LAB 02', title: 'Kafka Partitions', shortTitle: '02 Partitions' },
  { id: 'lab-03', code: 'LAB 03', title: 'Payment Streaming', shortTitle: '03 Payments' },
  { id: 'lab-04', code: 'LAB 04', title: 'Message Brokers', shortTitle: '04 Brokers' },
  { id: 'lab-05', code: 'LAB 05', title: 'Consumer Groups', shortTitle: '05 Groups' },
  { id: 'lab-06', code: 'LAB 06', title: 'Replication & ISR', shortTitle: '06 Replication' },
  { id: 'lab-07', code: 'LAB 07', title: 'Offsets & Semantics', shortTitle: '07 Offsets' },
  { id: 'lab-08', code: 'LAB 08', title: 'Retries & DLQ', shortTitle: '08 Retries/DLQ' },
  { id: 'lab-09', code: 'LAB 09', title: 'Real-World Systems', shortTitle: '09 Real-World' },
  { id: 'lab-10', code: 'LAB 10', title: 'Config Playground', shortTitle: '10 Config' },
];

export const LAB_LEARNING_GUIDES = {
  studio: {
    title: 'How Events Flow Through Kafka',
    whatWeBuild:
      'An end-to-end Kafka streaming pipeline connecting Producers, Brokers, Partitioned Topics, and Consumer Groups.',
    whatHappens:
      'Sending an event hashes its key into a destination partition, appends it at an immutable sequential offset, and queues a consumer poll to process and commit.',
    experimentHint:
      'Toggle a message key vs keyless round-robin, switch Speed (1x/2x/4x), pause mid-flight, or step one lifecycle transition at a time.',
    failureHint:
      'Produce a burst with keys and inspect how identical keys consistently land on the same partition while different keys fan out.',
    technicalDetails:
      'In Apache Kafka, records in a topic partition are strictly append-only and ordered by monotonically increasing 64-bit offsets. Partition selection uses Murmur2 hashing on the serialized record key when present, or a sticky/round-robin partitioner when key === null. Under the hood, Kafka achieves high throughput via Sequential Disk I/O, the Linux OS Page Cache, and Zero-Copy (`sendfile` transfers bytes directly from kernel page cache to network socket without user-space copies). (Client-side educational simulation only — no live Kafka broker process connected.)',
    quiz: {
      question: 'What guarantees strict message ordering for related events (e.g., for the same order ID)?',
      options: [
        'Sending all events with the same partition key so they map to the same partition',
        'Increasing the number of independent topics',
        'Using random keyless distribution across partitions',
      ],
      correctIndex: 0,
      explanation:
        'Kafka only guarantees strict ordering within a single partition. Assigning the same key routes related events to the same partition.',
    },
  },
  'lab-01': {
    title: 'Why Partitioned Parallelism Beats Single-Lane Queues',
    whatWeBuild:
      'A side-by-side simulated benchmark comparing a traditional single sequential processor against a partitioned Kafka consumer cluster.',
    whatHappens:
      'Incoming bursts queue behind one worker in the sequential lane, while Kafka partitions split work across multiple concurrent consumers.',
    experimentHint:
      'Raise Producer burst to 10,000 events, then increase Partitions and Consumers from 1 up to 6 and watch backlog drain.',
    failureHint:
      'Set Partitions to 1 while keeping 4 Consumers — notice parallelism caps at min(partitions, consumers) = 1.',
    technicalDetails:
      'Maximum consumer parallelism inside a single consumer group equals the partition count of the topic. Extra consumers beyond the partition count remain idle standby instances unless more partitions are added. Real Kafka clusters pair partition parallelism with producer batching (`batch.size` + `linger.ms`), sequential disk appends, and kernel Page Cache + Zero-Copy (`sendfile`) socket streaming. (All metrics shown here are deterministic educational simulations.)',
    quiz: {
      question: 'If a topic has 3 partitions and 6 consumers in one consumer group, how many consumers actively read partitions?',
      options: ['3 consumers (one per partition)', 'All 6 consumers share each partition', '1 consumer reads all 3 partitions'],
      correctIndex: 0,
      explanation:
        'Within one consumer group, each partition is assigned to at most one consumer at a time, leaving 3 consumers idle.',
    },
  },
  'lab-02': {
    title: 'Inside the Orders Topic: Keys, Partitions & Offsets',
    whatWeBuild:
      'An interactive `orders` topic starting with Partitions P0, P1, and P2 where every event exposes its key, partition, and sequential offset.',
    whatHappens:
      'Keyed messages (`order-101`) deterministically route to `hash(key) % partitionCount`, while keyless messages balance round-robin.',
    experimentHint:
      'Send `order-101` twice to verify ordering within the same partition, then click Add Partition (`P3`) and send `order-101` again.',
    failureHint:
      'Notice how increasing partition count changes `hash(key) % N` for future events — new events for `order-101` may land in a different partition!',
    technicalDetails:
      'Changing a topic partition count breaks historical key-to-partition modulo affinity (`hash(k) % N`). Systems requiring strict lifetime ordering either pre-size partitions carefully or plan explicit stream draining during scaling.',
    quiz: {
      question: 'When `orders` grows from 3 partitions to 4 partitions, what happens to existing messages already stored in P0–P2?',
      options: [
        'Existing messages stay where they were written; only new key hashes shift across 4 partitions',
        'Kafka automatically re-hashes and moves all historical messages',
        'All existing offsets reset back to 0',
      ],
      correctIndex: 0,
      explanation:
        'Historical records remain immutable in their original partitions; only newly produced keyed messages hash modulo 4.',
    },
  },
  'lab-03': {
    title: 'Simulated Payment Event Pipeline & Idempotency',
    whatWeBuild:
      'A fictional fintech payment pipeline (`Customer → Payment API → Producer → Kafka → Consumers → Status`) with strict simulation isolation.',
    whatHappens:
      'Each payment uses `paymentId` (e.g., `PAY-1001`) as its Kafka key so `INITIATED → AUTHORIZED → COMPLETED/FAILED` transitions stay ordered.',
    experimentHint:
      'Trigger 5 or 20 concurrent payments, trigger a failure, then click Retry Payment to observe idempotent duplicate protection.',
    failureHint:
      'Replay or retry an already processed event ID — the consumer’s idempotency store detects the duplicate so ₹499 is never charged twice.',
    technicalDetails:
      'Note: This is a pure client-side educational fintech simulator with zero real payment gateway calls. Production Kafka payment systems pair partition keying (`paymentId`) with transactional outbox patterns and an idempotency ledger.',
    quiz: {
      question: 'Why do we use `paymentId` (e.g., PAY-1001) as the Kafka message key in payment streams?',
      options: [
        'So state transitions for the same payment stay ordered inside one partition',
        'To broadcast the payment to every consumer in a group simultaneously',
        'To bypass consumer offset commits',
      ],
      correctIndex: 0,
      explanation:
        'Keying by `paymentId` guarantees `PAYMENT_INITIATED` is processed before `PAYMENT_AUTHORIZED` and `PAYMENT_COMPLETED` for that payment.',
    },
  },
  'lab-04': {
    title: 'Point-to-Point vs Queues vs Pub/Sub vs Kafka',
    whatWeBuild:
      'An interactive architecture switcher animating the exact same sample event through four distinct messaging paradigms.',
    whatHappens:
      'Compare how ephemeral queues delete messages upon Ack, whereas Kafka retains an append-only event log readable by multiple groups.',
    experimentHint:
      'Switch architectures and send the same event; watch Consumer B miss messages in Queue mode vs receive them independently in Kafka.',
    failureHint:
      'Try reading historical messages after processing: traditional queues discard acknowledged jobs, while Kafka keeps events for retention replay.',
    technicalDetails:
      'Traditional message queues (RabbitMQ / SQS classic queues) use push or per-item leasing and delete jobs after Ack. Ephemeral Pub/Sub (such as classic Redis Pub/Sub) broadcasts only to online subscribers without history, whereas Redis Streams stores bounded RAM-oriented append streams and Kafka persists durable multi-day distributed disk commit logs (`retention.ms` / `retention.bytes` or `cleanup.policy=compact` keeping the latest value per key) with independent pull offsets for time-travel replay.',
    quiz: {
      question: 'What differentiates Kafka’s log model from a classic work queue after a consumer acknowledges an event?',
      options: [
        'Kafka retains the event on disk until retention expires so other groups can replay it',
        'Kafka immediately deletes the message from the broker',
        'Kafka forbids multiple consumers from reading the same topic',
      ],
      correctIndex: 0,
      explanation:
        'Kafka consumers advance their own offset pointers without mutating or deleting the shared log.',
    },
  },
  'lab-05': {
    title: 'Consumer Groups, Rebalancing & Independent Readers',
    whatWeBuild:
      'Topic `orders` (`P0–P3`) connected to Consumer Group A (add/remove/fail consumers) plus an independent Group B (`Analytics`).',
    whatHappens:
      'Group Coordinator assigns each partition to one consumer in Group A, while Group B reads all 4 partitions completely independently.',
    experimentHint:
      'Remove or fail Consumer B and watch Kafka rebalance its partitions automatically among surviving consumers in Group A.',
    failureHint:
      'Add 5 consumers to a 4-partition topic and observe why the 5th consumer stays standby with 0 assigned partitions.',
    technicalDetails:
      'Consumer Group rebalancing (via Eager or Cooperative Sticky assignors) redistributes partition ownership when group membership changes. Different `group.id` values never compete for partitions — every group gets the full stream.',
    quiz: {
      question: 'How do two independent services (Billing & Analytics) both receive every order event from `orders`?',
      options: [
        'Each service uses its own distinct Consumer Group ID',
        'Both services share the same Consumer Group ID',
        'Each consumer reads only Partition 0',
      ],
      correctIndex: 0,
      explanation:
        'Separate Consumer Groups maintain separate offsets and receive full copies of every topic partition.',
    },
  },
  'lab-06': {
    title: 'Brokers, Replication, ISR & Fault Tolerance',
    whatWeBuild:
      'A 3-Broker cluster (`Broker 1`, `Broker 2`, `Broker 3`) hosting replicated partitions with Leaders, Followers, and In-Sync Replicas (ISR).',
    whatHappens:
      'Producers write to the partition Leader, which replicates bytes to ISR Followers. Killing a leader broker triggers ISR leader election.',
    experimentHint:
      'Configure `Replication Factor = 3` and `min.insync.replicas = 2`, then click Simulate Broker Failure on Broker 1.',
    failureHint:
      'Bring down TWO brokers when `min.insync.replicas = 2` and `acks = all` — observe writes pause (`NOT_ENOUGH_REPLICAS`) instead of risking data loss.',
    technicalDetails:
      'Availability vs durability trade-off: with `replication.factor=3`, `min.insync.replicas=2`, and `acks=all`, Kafka tolerates 1 broker failure with zero data loss. If 2 brokers fail, active ISR drops to 1 (< 2) so `acks=all` producers reject writes safely.',
    quiz: {
      question: 'With Replication Factor = 3, `min.insync.replicas = 2`, and `acks = all`, how many brokers can fail while still accepting writes?',
      options: ['At most 1 broker', 'Up to 2 brokers', 'All 3 brokers'],
      correctIndex: 0,
      explanation:
        'At least 2 in-sync replicas must remain alive to satisfy `min.insync.replicas=2`, so losing 1 of 3 brokers still leaves 2 alive.',
    },
  },
  'lab-07': {
    title: 'Offsets, Commits, Crashes & Delivery Semantics',
    whatWeBuild:
      'An interactive partition timeline separating Current Read Position, Committed Offset Checkpoint, and Delivery Semantics.',
    whatHappens:
      'Step through events, crash a consumer before committing, restart to watch duplicate redelivery (`at-least-once`), or replay from Offset 0.',
    experimentHint:
      'Switch to Manual Commit, process 2 events WITHOUT clicking Commit Offset, simulate Consumer Crash, then Restart Consumer.',
    failureHint:
      'Compare `at-most-once` (commits before processing → crash drops messages) vs `at-least-once` (crash before commit → replays processed messages).',
    technicalDetails:
      'Kafka stores committed checkpoints in the internal `__consumer_offsets` topic. True end-to-end exactly-once requires Kafka transactional/idempotent writes OR atomic consumer DB commits + idempotent consumers.',
    quiz: {
      question: 'What happens if a consumer processes Event #4, crashes BEFORE committing Offset #5, and then restarts?',
      options: [
        'Kafka redelivers Event #4 (at-least-once delivery)',
        'Event #4 is permanently skipped',
        'All partitions delete Event #4',
      ],
      correctIndex: 0,
      explanation:
        'Because the committed offset never advanced past #4, the restarted consumer resumes reading at Offset #4.',
    },
  },
  'lab-08': {
    title: 'Retries, Exponential Backoff & Dead Letter Queues',
    whatWeBuild:
      'A resilient error-handling flow (`Producer → orders → Consumer → Retry Queue (100ms, 200ms, 400ms) → orders.DLQ`).',
    whatHappens:
      'Triggering a consumer processing failure moves poison messages across bounded exponential backoff retries until moved to the Dead Letter Topic.',
    experimentHint:
      'Trigger a Processing Failure and step/watch the retry counter climb (`Attempt 1 → 2 → 3`) with increasing backoff before landing in `orders.DLQ`.',
    failureHint:
      'Keep poison messages out of the hot main partition by isolating them into Retry/DLQ topics so healthy orders aren’t blocked forever.',
    technicalDetails:
      'Blocking retries directly inside the poll loop risks consumer group rebalance timeouts (`max.poll.interval.ms`). Non-blocking retry topics + exponential backoff preserve partition throughput while isolating unprocessable payloads into a DLQ for inspection.',
    quiz: {
      question: 'Why should exhausted poison messages move to a Dead Letter Topic (DLQ) instead of retrying infinitely in the main loop?',
      options: [
        'So corrupted messages do not stall healthy events in that partition forever',
        'Because Kafka automatically deletes failed messages after 1ms',
        'To reset every consumer group offset back to 0',
      ],
      correctIndex: 0,
      explanation:
        'Routing permanently failing events to a DLQ keeps the main consumer progressing on valid records while preserving bad payloads for debugging.',
    },
  },
  'lab-09': {
    title: 'Real-World Event-Driven Streaming Architectures',
    whatWeBuild:
      '7 interactive fictional industry event pipelines: Food Delivery, Zomato-Style Orders, E-Commerce, Banking, Ride-Booking, Notifications, and Real-Time Analytics.',
    whatHappens:
      'Switch domain presets, emit realistic domain events, and watch one immutable stream fan out concurrently to multiple independent consumer microservices.',
    experimentHint:
      'Select Food Delivery Tracking and emit an order event — notice Restaurant, Driver Assignment, and Notification Services consume concurrently.',
    failureHint:
      'Switch to Ride-Booking GPS telemetry and watch high-frequency keyed driver updates stay strictly ordered per trip/driver ID.',
    technicalDetails:
      'All 7 architectures are fictional educational simulations inspired by common industry patterns. Notice how decoupling producers from downstream microservices lets new analytics/notification consumers attach with zero producer changes.',
    quiz: {
      question: 'Why does an Order Service publish an `OrderPlaced` event to Kafka instead of synchronously calling 4 downstream services?',
      options: [
        'Loose coupling: producers don’t block on slow/down downstream services, and new consumers can subscribe independently',
        'Because HTTP requests cannot carry JSON payloads',
        'So downstream consumers can overwrite each other’s offsets',
      ],
      correctIndex: 0,
      explanation:
        'Event streaming decouples services temporally and structurally: slow notification services never crash checkout.',
    },
  },
  'lab-10': {
    title: 'Kafka Configuration & Performance Trade-Off Playground',
    whatWeBuild:
      'An interactive tuner pairing real Apache Kafka configuration properties (`batch.size`, `linger.ms`, `acks`, `compression.type`, etc.) with live impact explanations.',
    whatHappens:
      'Adjust any knob to recalculate simulated throughput, tail latency, durability, network bandwidth, and fault tolerance instantly.',
    experimentHint:
      'Compare `acks=0` + huge `batch.size` + `lz4` compression (maximum throughput) vs `acks=all` + `min.insync.replicas=2` (maximum durability).',
    failureHint:
      'Notice how increasing `linger.ms` improves batch compression and throughput while trading a few milliseconds of producer latency.',
    technicalDetails:
      'Real Kafka tuning balances Latency (`linger.ms=0`, small batches), Throughput (`batch.size=64KB+`, `linger.ms=20ms`, `zstd`/`lz4` compression, Zero-Copy `sendfile`), Durability (`acks=all`, `replication.factor=3`, `min.insync.replicas=2`), and Storage Retention (`retention.ms` time/size deletion vs `cleanup.policy=compact` retaining the latest offset per message key). Simulator knobs map 1-to-1 to official property keys using deterministic browser-only formulas.',
    quiz: {
      question: 'Which configuration combination favors higher producer throughput via larger compressed batches at the cost of a small delay?',
      options: [
        'Increasing `batch.size` and `linger.ms` alongside `compression.type=lz4`',
        'Setting `linger.ms=0` and disabling compression',
        'Reducing topic partition count to 1',
      ],
      correctIndex: 0,
      explanation:
        'A brief `linger.ms` lets the producer accumulate records into fuller `batch.size` chunks so compression ratios & I/O efficiency soar.',
    },
  },
};

export const REAL_WORLD_SCENARIOS = [
  {
    id: 'food_delivery',
    name: 'Food Delivery Order Tracking',
    badge: 'Fictional Simulation',
    topic: 'food-orders',
    partitions: 3,
    producer: 'Checkout Order Service',
    flowSummary: 'Customer Places Order → Order Service → Kafka (`food-orders`) → 4 Downstream Microservices',
    keyField: 'orderId',
    consumers: [
      { id: 'c-rest', name: 'Restaurant Kitchen Service', group: 'kitchen-group' },
      { id: 'c-driver', name: 'Delivery Assignment Service', group: 'dispatch-group' },
      { id: 'c-notif', name: 'Push & SMS Notification Service', group: 'notify-group' },
      { id: 'c-track', name: 'Customer Live Tracker', group: 'tracker-group' },
    ],
    samplePayloads: [
      { key: 'ORD-501', type: 'ORDER_PLACED', detail: '2x Masala Dosa · Kitchen notified' },
      { key: 'ORD-501', type: 'DRIVER_ASSIGNED', detail: 'Rider R-19 dispatched (1.2 km)' },
      { key: 'ORD-502', type: 'ORDER_PREPARED', detail: 'Packed at Merchant #12' },
    ],
  },
  {
    id: 'zomato_events',
    name: 'Zomato-Style Hyperlocal Events',
    badge: 'Fictional Simulation',
    topic: 'hyperlocal-events',
    partitions: 4,
    producer: 'Cart & Kitchen Telemetry Gateway',
    flowSummary: 'Menu & Cart Activity → Gateway → Kafka (`hyperlocal-events`) → Surge, Kitchen SLA & Alerts',
    keyField: 'zoneId',
    consumers: [
      { id: 'z-sla', name: 'Kitchen Prep SLA Engine', group: 'sla-group' },
      { id: 'z-eta', name: 'Dynamic ETA Predictor', group: 'eta-group' },
      { id: 'z-push', name: 'Customer Status Push', group: 'push-group' },
    ],
    samplePayloads: [
      { key: 'ZONE-BLR-04', type: 'KITCHEN_ACCEPTED', detail: 'Prep ETA 14 mins' },
      { key: 'ZONE-MUM-02', type: 'PEAK_DEMAND_SPIKE', detail: '420 orders/min in zone' },
    ],
  },
  {
    id: 'ecommerce',
    name: 'E-Commerce Order Processing',
    badge: 'Fictional Simulation',
    topic: 'ecom-orders',
    partitions: 3,
    producer: 'Storefront Checkout API',
    flowSummary: 'Buy Now → Storefront → Kafka (`ecom-orders`) → Inventory, Warehouse & Invoice Groups',
    keyField: 'customerId',
    consumers: [
      { id: 'e-inv', name: 'Inventory Reservation Worker', group: 'inventory-group' },
      { id: 'e-ship', name: 'Warehouse Fulfillment Service', group: 'shipping-group' },
      { id: 'e-tax', name: 'Invoice & Receipt Builder', group: 'billing-group' },
    ],
    samplePayloads: [
      { key: 'CUST-88', type: 'CART_CHECKED_OUT', detail: 'SKU #KBD-90 · Reserve 1 unit' },
      { key: 'CUST-91', type: 'SHIPMENT_MANIFESTED', detail: 'Warehouse Hub North' },
    ],
  },
  {
    id: 'banking',
    name: 'Banking Transaction Events',
    badge: 'Fictional Simulation',
    topic: 'ledger-txns',
    partitions: 4,
    producer: 'Core Ledger Gateway',
    flowSummary: 'UPI / Card Transfer → Core Gateway → Kafka (`ledger-txns`) → Fraud AI, Audit & Alerts',
    keyField: 'accountId',
    consumers: [
      { id: 'b-fraud', name: 'Real-Time Fraud Scorer', group: 'fraud-group' },
      { id: 'b-audit', name: 'Immutable Compliance Sink', group: 'audit-group' },
      { id: 'b-alert', name: 'Instant Balance SMS Engine', group: 'sms-group' },
    ],
    samplePayloads: [
      { key: 'ACC-4402', type: 'DEBIT_SETTLED', detail: '₹2,450 · Merchant POS' },
      { key: 'ACC-7719', type: 'FRAUD_CHECK_PASSED', detail: 'Risk Score 0.03 (Low)' },
    ],
  },
  {
    id: 'ride_booking',
    name: 'Ride-Booking Location Updates',
    badge: 'Fictional Simulation',
    topic: 'driver-gps-stream',
    partitions: 6,
    producer: 'Driver Mobile Telemetry',
    flowSummary: 'GPS Ping (every 2s) → Ingest Edge → Kafka (`driver-gps-stream`) → Matchmaker & Map UI',
    keyField: 'driverId',
    consumers: [
      { id: 'r-match', name: 'Geo-Spatial Dispatch Matcher', group: 'matcher-group' },
      { id: 'r-eta', name: 'Live Rider Map Updater', group: 'map-group' },
      { id: 'r-fare', name: 'Distance & Surge Metering', group: 'fare-group' },
    ],
    samplePayloads: [
      { key: 'DRV-304', type: 'GPS_PING', detail: 'Lat 12.9716, Lng 77.5946 · 34 km/h' },
      { key: 'DRV-118', type: 'TRIP_STARTED', detail: 'Pickup verified · Route locked' },
    ],
  },
  {
    id: 'notifications',
    name: 'Multi-Channel Notification Delivery',
    badge: 'Fictional Simulation',
    topic: 'notifications-outbox',
    partitions: 3,
    producer: 'Domain Event Fan-Out',
    flowSummary: 'Trigger Event → Kafka (`notifications-outbox`) → Email, Push & WhatsApp Worker Pools',
    keyField: 'userId',
    consumers: [
      { id: 'n-email', name: 'Transactional Email Pool', group: 'email-workers' },
      { id: 'n-push', name: 'FCM / APNs Mobile Push', group: 'push-workers' },
      { id: 'n-digest', name: 'Preference Rate-Limiter', group: 'prefs-workers' },
    ],
    samplePayloads: [
      { key: 'USR-902', type: 'CERT_ISSUED_NOTICE', detail: 'Push + Email queued' },
      { key: 'USR-114', type: 'REMINDER_TRIGGERED', detail: 'Throttled via quiet-hours rule' },
    ],
  },
  {
    id: 'analytics',
    name: 'Real-Time Clickstream Analytics',
    badge: 'Fictional Simulation',
    topic: 'clickstream-events',
    partitions: 4,
    producer: 'Web & Mobile SDK Collector',
    flowSummary: 'Page & Visualizer Clicks → Collector → Kafka (`clickstream-events`) → Windowed Metrics & Warehouse',
    keyField: 'sessionId',
    consumers: [
      { id: 'a-flink', name: '60s Tumbling Window Aggregator', group: 'stream-agg' },
      { id: 'a-lake', name: 'Columnar Lakehouse Loader', group: 'lakehouse-sink' },
      { id: 'a-anomaly', name: 'Latency Anomaly Detector', group: 'ops-monitor' },
    ],
    samplePayloads: [
      { key: 'SESS-82A', type: 'LAB_STEP_EXECUTED', detail: 'Sorting Lab · 2ms render' },
      { key: 'SESS-19C', type: 'SEARCH_SUBMITTED', detail: 'Query="System Design"' },
    ],
  },
];

export const CONFIG_DEFINITIONS = [
  {
    key: 'partitions',
    label: 'Partition Count',
    kafkaProperty: 'num.partitions',
    min: 1,
    max: 8,
    step: 1,
    unit: '',
    description: 'More partitions unlock higher consumer parallelism inside a group.',
  },
  {
    key: 'replicationFactor',
    label: 'Replication Factor',
    kafkaProperty: 'default.replication.factor',
    min: 1,
    max: 3,
    step: 1,
    unit: 'x',
    description: 'Number of broker copies kept per partition for fault tolerance.',
  },
  {
    key: 'batchSizeKb',
    label: 'Producer Batch Size',
    kafkaProperty: 'batch.size',
    min: 16,
    max: 256,
    step: 16,
    unit: ' KB',
    description: 'Larger batches raise throughput by amortizing network round-trips.',
  },
  {
    key: 'lingerMs',
    label: 'Producer Linger Time',
    kafkaProperty: 'linger.ms',
    min: 0,
    max: 100,
    step: 5,
    unit: ' ms',
    description: 'Brief wait window so records coalesce into fuller batches.',
  },
  {
    key: 'consumerCount',
    label: 'Consumer Instances',
    kafkaProperty: 'group.members (simulated)',
    min: 1,
    max: 8,
    step: 1,
    unit: '',
    description: 'Active parallel consumers in one group (capped effectively at partitions).',
  },
  {
    key: 'pollBatchSize',
    label: 'Consumer Poll Batch Size',
    kafkaProperty: 'max.poll.records',
    min: 50,
    max: 1000,
    step: 50,
    unit: ' rec',
    description: 'Maximum records returned per consumer `.poll()` call.',
  },
  {
    key: 'retentionHours',
    label: 'Message Retention',
    kafkaProperty: 'retention.ms',
    min: 1,
    max: 168,
    step: 1,
    unit: ' hr',
    description: 'How long Kafka keeps immutable logs available for replay.',
  },
  {
    key: 'maxRetries',
    label: 'Max Retry Attempts',
    kafkaProperty: 'dlq.max.retries (app pattern)',
    min: 1,
    max: 5,
    step: 1,
    unit: '',
    description: 'Retries attempted before routing a poison event to the DLQ.',
  },
];
