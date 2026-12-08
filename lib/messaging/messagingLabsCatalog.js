/**
 * AlgoMania Message Broker & Queue Visualizer — 12-Lab Curriculum Catalog.
 * Pure metadata, learning guides, real-world architecture scenarios, common
 * mistakes, and Knowledge Check quizzes for all 12 interactive labs.
 */

export const LAB_CATEGORIES = [
  'All',
  'Queueing',
  'Apache Kafka',
  'RabbitMQ',
  'Reliability',
  'Performance',
];

export const DIFFICULTY_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export const MESSAGING_LABS = [
  {
    id: 'queue-fundamentals',
    number: 1,
    title: 'Message Queue Fundamentals',
    shortDescription:
      'Send messages into a FIFO queue, inspect pending payloads, pause consumers, and observe strict FIFO decoupling.',
    category: 'Queueing',
    difficulty: 'Beginner',
    estimatedTime: '6 min',
    pipelineDiagram: 'PRODUCER → MESSAGE BROKER → QUEUE → CONSUMER',
    objectives: [
      'Understand asynchronous producer-consumer decoupling through a broker queue.',
      'Observe how messages buffer safely in FIFO order when consumers pause or slow down.',
      'Verify why consumers never read nonexistent messages from an empty queue.',
    ],
    learningGuide: {
      overview:
        'A message queue buffers asynchronous work between senders (producers) and workers (consumers). Instead of waiting synchronously for downstream services to finish, a producer hands the payload to the broker and moves on immediately.',
      conceptArchitecture:
        'Producer → Broker Ingress → Persistent FIFO Queue Buffer → Active Consumer Pull/Push',
      stepByStep: [
        'Click "Send Message" to append a new structured event into the broker queue.',
        'Watch the payload land at the tail of the FIFO queue while pending count increments.',
        'Pause the consumer and enqueue several messages to observe safe asynchronous buffering.',
        'Resume and click "Process Next" (or batch process) to drain messages strictly head-first.',
      ],
      internals:
        'Messages are stored in insertion order (FIFO). Once a queue deletes or acknowledges the head element, pending depth shrinks immediately. Attempting to consume from an empty queue cleanly waits without decrementing metrics below zero.',
      realWorldUseCase:
        'E-Commerce Order Checkout: When a customer places an order, the checkout API pushes an OrderPlaced message into a queue so receipt PDF generation and inventory updates happen reliably in the background.',
      commonMistakes: [
        'Assuming HTTP synchronous calls scale as gracefully as queues during traffic spikes.',
        'Forgetting that standard FIFO queues remove messages once delivered and acknowledged.',
      ],
      keyTakeaways: [
        'Queues decouple producer speed from consumer speed and absorb burst traffic.',
        'Strict FIFO ensures the oldest queued message is delivered first on a single lane.',
      ],
      quiz: {
        question: 'What happens to new messages when the consumer of a healthy message queue pauses?',
        options: [
          'They buffer safely inside the broker queue until the consumer resumes.',
          'The producer immediately deletes them to keep queue depth at zero.',
          'The queue drops them unless the producer retries forever synchronously.',
          'Queue counters turn negative until the consumer restarts.',
        ],
        correctIndex: 0,
        explanation:
          'Message brokers decouple availability and speed: incoming messages sit buffered in the queue while consumers are paused or offline.',
      },
    },
  },
  {
    id: 'producer-consumer',
    number: 2,
    title: 'Producer & Consumer Simulation',
    shortDescription:
      'Scale multiple producers and consumers, tune generation/processing speeds, toggle auto traffic, and watch live metrics.',
    category: 'Queueing',
    difficulty: 'Beginner',
    estimatedTime: '8 min',
    pipelineDiagram: 'MULTI-PRODUCERS → SHARED BROKER QUEUE → COMPETING CONSUMERS',
    objectives: [
      'Model competing-consumer work sharing across multiple producers and workers.',
      'Compare producer arrival rates vs aggregate consumer throughput on queue depth.',
      'Track produced, consumed, pending, processing, succeeded, and failed counters accurately.',
    ],
    learningGuide: {
      overview:
        'Production workloads rarely have one sender and one receiver. Scaling out competing consumers pulls messages concurrently from a shared work queue so total drain capacity scales with worker count.',
      conceptArchitecture:
        'Producers (1..N) → Shared Broker Work Queue → Worker Pool (Consumers 1..M)',
      stepByStep: [
        'Add an extra Producer and enable Auto Production to stream concurrent events.',
        'Pause Consumer-1 or lower consumer speed to watch pending depth climb rapidly.',
        'Add a second/third Consumer or raise processing speed to restore equilibrium.',
        'Notice that when the queue hits 0 pending, active consumers wait idle rather than fabricating reads.',
      ],
      internals:
        'In a competing-consumer queue, each message is dispatched to at most one free consumer at a time. Live totals always satisfy produced >= consumed + pending.',
      realWorldUseCase:
        'Notification Fanout Workers: Webhooks, payment confirmations, and password resets push tasks into a job queue where autoscaled worker containers pull and execute SMTP/SMS calls.',
      commonMistakes: [
        'Scaling producers without monitoring downstream database connections consumed by workers.',
        'Allowing unbounded retries without backoff, turning 1 worker failure into queue saturation.',
      ],
      keyTakeaways: [
        'Adding competing consumers increases parallel processing capacity cleanly.',
        'Sustained producer rate > total consumer capacity always produces growing queue backlog.',
      ],
      quiz: {
        question:
          'In a competing-consumer queue with 10 pending messages and 3 idle consumers, how many consumers receive message #1?',
        options: [
          'All 3 consumers receive an identical copy of message #1.',
          'Exactly 1 consumer processes message #1 while others claim #2 and #3.',
          'None until at least 10 consumers exist.',
          'The producer receives it back as confirmation.',
        ],
        correctIndex: 1,
        explanation:
          'Point-to-point queues distribute distinct messages across competing consumers—each message goes to one worker, not all of them.',
      },
    },
  },
  {
    id: 'kafka-architecture',
    number: 3,
    title: 'Apache Kafka Architecture',
    shortDescription:
      'Explore append-only distributed logs across Brokers 1–3, Topic "orders", Partitions 0–2, offsets, and non-destructive reads.',
    category: 'Apache Kafka',
    difficulty: 'Intermediate',
    estimatedTime: '8 min',
    pipelineDiagram: 'PRODUCER → KAFKA BROKERS (1..3) → TOPIC "orders" (P0..P2) → CONSUMER GROUPS',
    objectives: [
      'Distinguish Kafka append-only partitioned logs from traditional destructive queues.',
      'Inspect per-partition sequential offsets, leader broker placement, keys, and timestamps.',
      'Understand how independent consumer groups read identical log events via offsets.',
    ],
    learningGuide: {
      overview:
        'Apache Kafka stores events in durable, append-only partition logs split across multiple brokers. Unlike traditional queues that pop and delete messages, Kafka keeps records until retention expires and tracks reader progress via integer offsets.',
      conceptArchitecture:
        'Producer → Partition Router → Broker Leaders (B1..B3) → Partition Logs (P0, P1, P2) → Consumer Offset Cursors',
      stepByStep: [
        'Produce several keyed events (e.g. "order-101", "user-42") into topic "orders".',
        'Observe which Broker owns the leader partition (P0→B1, P1→B2, P2→B3) and inspect assigned offsets (0, 1, 2...).',
        'Poll events using a Consumer Group and watch the offset pointer move WITHOUT deleting partition records.',
      ],
      internals:
        'Each partition is an ordered immutable sequence of bytes. Offsets (0, 1, 2, …) are monotonically increasing integers local to a single partition—not global across the topic.',
      realWorldUseCase:
        'Food Delivery & Analytics Pipeline: Real-time courier GPS pings enter topic "orders" once; dispatch service, fraud engine, and Snowflake ETL all read the same stream independently without blocking each other.',
      commonMistakes: [
        'Treating Kafka like an ephemeral queue that deletes messages right after one consumer reads them.',
        'Expecting sequential global ordering across multiple partitions.',
      ],
      keyTakeaways: [
        'Kafka reads are non-destructive: multiple teams replay the exact same log independently.',
        'Offsets identify each consumer group position inside every partition.',
      ],
      quiz: {
        question: 'What happens to a record in a Kafka partition immediately after a consumer reads and commits its offset?',
        options: [
          'It is immediately deleted from disk by the broker.',
          'It stays in the partition log until retention policy expires it, allowing replay by other groups.',
          'It moves to Partition 0 automatically.',
          'Its offset decreases back to zero.',
        ],
        correctIndex: 1,
        explanation:
          'Kafka retains messages per time/size retention policies—committing an offset simply saves the consumer group cursor.',
      },
    },
  },
  {
    id: 'kafka-topics-partitions',
    number: 4,
    title: 'Kafka Topics & Partitions',
    shortDescription:
      'Create custom topics, tune partition counts & replication factors, switch key-hash vs round-robin routing, and inspect ordering.',
    category: 'Apache Kafka',
    difficulty: 'Intermediate',
    estimatedTime: '8 min',
    pipelineDiagram: 'PRODUCER + KEY → HASH / ROUND-ROBIN ROUTER → PARTITION P0..Pn',
    objectives: [
      'Compare deterministic Key-Hash partitioning against Round-Robin distribution.',
      'Configure valid Replication Factors constrained by available cluster brokers.',
      'Verify why ordering holds strictly inside a partition rather than globally across partitions.',
    ],
    learningGuide: {
      overview:
        'Topics are logical streams subdivided into physical partitions for horizontal scaling. Partition count governs maximum parallel consumer concurrency, while keys ensure related events land on the same shard.',
      conceptArchitecture:
        'Custom Topic Config (Partitions P, RF <= 3) → Key-Hash (hash(key) % P) OR Round-Robin (seq % P)',
      stepByStep: [
        'Create a custom topic (e.g. "payments") with 4 partitions and replication factor 2 or 3.',
        'Send multiple messages sharing key "acct-900" in Key-Hash mode: verify every event enters the identical partition.',
        'Switch to Round-Robin (or empty key) and watch throughput spread evenly across all partitions.',
      ],
      internals:
        'Hash partitioning computes a deterministic 32-bit digest modulo N partitions. Notice how increasing partition counts later shifts key-to-partition mappings unless carefully planned.',
      realWorldUseCase:
        'Banking Ledger Updates: Keying events by account_id guarantees every debit and credit for a single customer arrives sequentially on one partition, preventing negative balance race conditions.',
      commonMistakes: [
        'Setting replication factor higher than total alive brokers (invalid cluster configuration).',
        'Using a skewed hot key (e.g., default "system") that floods one partition while others sit empty.',
      ],
      keyTakeaways: [
        'Key-hash preserves per-entity order; round-robin maximizes balanced partition spread.',
        'Replication factor cannot exceed the number of brokers in the cluster.',
      ],
      quiz: {
        question: 'Why must all events for the same order_id share a message key in Kafka?',
        options: [
          'To skip replication across follower brokers.',
          'So hash(key) % P routes all lifecycle events for that order to the same ordered partition.',
          'To reduce message payload bytes to zero.',
          'So consumers bypass offset commits.',
        ],
        correctIndex: 1,
        explanation:
          'Kafka guarantees ordering within a single partition; routing all events for one entity key into that partition preserves causal order (Created → Paid → Shipped).',
      },
    },
  },
  {
    id: 'kafka-consumer-groups',
    number: 5,
    title: 'Kafka Consumer Groups',
    shortDescription:
      'Add or remove consumers in Consumer Group A, resize partitions, trigger rebalancing, inspect ownership, and track offset lag.',
    category: 'Apache Kafka',
    difficulty: 'Intermediate',
    estimatedTime: '9 min',
    pipelineDiagram: 'PARTITIONS P0..Pn → COORDINATOR REBALANCE → CONSUMER GROUP A',
    objectives: [
      'Enforce Kafka’s core invariant: 1 partition is owned by at most 1 consumer per group.',
      'Observe what happens when active consumers exceed partition count (idle standby consumers).',
      'Watch group rebalancing, partition reassignment, committed offsets, and consumer lag live.',
    ],
    learningGuide: {
      overview:
        'Within a Consumer Group, Kafka divides partitions exclusively among active consumers so work scales horizontally without duplicate reads. Adding consumers beyond partition count leaves extras idle as warm standbys.',
      conceptArchitecture:
        'Topic Partitions (N) → Group Coordinator → Active Consumers (M) | Max Parallelism = min(N, M)',
      stepByStep: [
        'Start with 3 Partitions and 3 Consumers in Group A: observe balanced 1-to-1 ownership.',
        'Add a 4th Consumer and trigger Rebalance: see Consumer-4 enter IDLE state (unassigned).',
        'Pause Consumer-2 to trigger failover rebalance so surviving members immediately adopt its partitions.',
      ],
      internals:
        'Consumer lag on Partition P equals (Log End Offset − Committed Offset). When a consumer fails heartbeats, the group coordinator revokes partitions and redistributes ownership.',
      realWorldUseCase:
        'Microservices Fraud Scoring: During holiday sales, engineering doubles Kubernetes pods up to topic partition count to clear lag spikes without changing topic configuration.',
      commonMistakes: [
        'Spinning up 20 consumers on a 4-partition topic and wondering why 16 instances stay completely idle.',
        'Putting independent services inside the same consumer.group.id instead of separate groups.',
      ],
      keyTakeaways: [
        'Effective parallelism inside one Consumer Group is capped at partition count.',
        'Rebalancing automatically reassigns partitions when consumers join, leave, or crash.',
      ],
      quiz: {
        question:
          'You have a topic with 3 partitions and 5 healthy consumers inside Consumer Group A. How many consumers are actively assigned partitions?',
        options: [
          'All 5 share the 3 partitions concurrently.',
          'At most 3 consumers receive partitions; 2 consumers remain idle standbys.',
          'Only 1 consumer reads all 3 partitions.',
          'The broker refuses to assign any partition.',
        ],
        correctIndex: 1,
        explanation:
          'Because a partition can only be owned by a single consumer within one group, extra consumers above partition count stay idle.',
      },
    },
  },
  {
    id: 'rabbitmq-exchanges',
    number: 6,
    title: 'RabbitMQ Exchanges & Routing',
    shortDescription:
      'Explore genuine RabbitMQ semantics: Producer → Exchange (Direct, Fanout, Topic * / #, Headers) → Bindings → Queues → Consumers.',
    category: 'RabbitMQ',
    difficulty: 'Intermediate',
    estimatedTime: '10 min',
    pipelineDiagram: 'PRODUCER → EXCHANGE (DIRECT / FANOUT / TOPIC / HEADERS) → BINDINGS → QUEUES → CONSUMERS',
    objectives: [
      'Differentiate RabbitMQ smart-broker Exchange routing from Kafka dumb-broker partitioned logs.',
      'Build custom Exchanges, Queues, and Routing Bindings across all 4 exchange types.',
      'Test AMQP Topic wildcards (* single segment, # zero-or-more) and Headers (all vs any) live.',
    ],
    learningGuide: {
      overview:
        'In RabbitMQ, producers never publish directly to queues—they publish to Exchanges. The broker evaluates Binding rules on the exchange and routes copies into zero, one, or many destination Queues.',
      conceptArchitecture:
        'Producer → Exchange (Direct | Fanout | Topic | Headers) → Evaluated Bindings → Destination Queues → Consumers',
      stepByStep: [
        'Select Topic Exchange ("topic_logs") and publish routing key "order.india.paid". Watch "order.#" and "*.india.*" match while "payment.*" rejects.',
        'Switch to Fanout Exchange and see every bound queue receive a copy regardless of routing key.',
        'Use Direct Exchange for exact routing keys, or Headers Exchange with x-match "all" vs "any". Create your own queue/binding and test immediately.',
      ],
      internals:
        'Topic wildcards split routing keys on dots: "*" matches exactly one token ("order.*" matches "order.created", NOT "order.us.created"), whereas "#" matches zero or more tokens.',
      realWorldUseCase:
        'Multi-Service Order Routing: Publishing one "order.created.high_value" event lets RabbitMQ fanout simultaneously to billing queue, real-time analytics queue, and VIP concierge alerts without tight producer coupling.',
      commonMistakes: [
        'Confusing "*" (one segment) with "#" (zero or more segments) in Topic exchange bindings.',
        'Publishing with a routing key that matches zero bindings—the exchange silently drops unroutable messages unless alternate-exchange is configured.',
      ],
      keyTakeaways: [
        'RabbitMQ concentrates routing intelligence in Exchanges & Bindings inside the broker.',
        'Direct matches exact strings, Fanout broadcasts unconditionally, Topic evaluates * / # wildcards, Headers checks key-value attributes.',
      ],
      quiz: {
        question: 'Which Topic binding key matches "order.eu.vip.created" in RabbitMQ?',
        options: [
          '"order.*.created" (one wildcard star)',
          '"order.#.created" (hash matches zero or more dot segments)',
          '"payment.#"',
          '"*.created"',
        ],
        correctIndex: 1,
        explanation:
          'In AMQP/RabbitMQ, "*" matches exactly one dot-separated word ("eu.vip" is two words), while "#" matches zero or more words.',
      },
    },
  },
  {
    id: 'message-acknowledgement',
    number: 7,
    title: 'Message Acknowledgement',
    shortDescription:
      'Compare Auto vs Manual Ack, trace PENDING → DELIVERED → PROCESSING → ACKNOWLEDGED, test NACK + Requeue, and simulate mid-crash loss.',
    category: 'Reliability',
    difficulty: 'Intermediate',
    estimatedTime: '8 min',
    pipelineDiagram: 'PENDING → DELIVERED → PROCESSING → ACKNOWLEDGED (OR NACK → REQUEUE / REJECT)',
    objectives: [
      'Walk messages cleanly across PENDING, DELIVERED, PROCESSING, and ACKNOWLEDGED states.',
      'Understand why Auto-Ack risks silent data loss if a worker crashes mid-processing.',
      'Compare NACK with requeue=true vs requeue=false (rejected/dead).',
    ],
    learningGuide: {
      overview:
        'At-least-once reliability requires brokers to keep unacknowledged messages tracked until consumers confirm completion. With Manual Ack, crashing mid-work returns the message to another worker.',
      conceptArchitecture:
        'Broker Queue (PENDING) → Dispatch (DELIVERED) → Worker (PROCESSING) → ACK (Delete) | NACK (Requeue / Reject)',
      stepByStep: [
        'Enqueue a message in Manual Ack mode, Deliver it, then Start Processing.',
        'Click "Crash Consumer Mid-Work": notice the broker preserves reliability by marking the message REQUEUED.',
        'Switch to Auto Ack mode and trigger "Crash Consumer Mid-Work" to witness permanent silent message loss!',
      ],
      internals:
        'Auto-Ack removes the message from broker memory the microsecond it hits the network socket. Manual Ack waits for explicit ACK over the channel before purging the delivery tag.',
      realWorldUseCase:
        'Payment Settlement Capture: A worker charging cards via gateway must only ACK after database ledger persistence commits—otherwise a container OOM crash drops paid transactions.',
      commonMistakes: [
        'Enabling Auto-Ack in production on critical jobs to save one tiny network round-trip.',
        'Returning requeue=true forever on a malformed payload ("poison pill") causing an infinite CPU spin.',
      ],
      keyTakeaways: [
        'Manual Ack protects work against consumer crashes; Auto-Ack trades durability for zero-overhead dispatch.',
        'NACK + requeue=true recovers transient glitches; requeue=false drops or routes to DLQ.',
      ],
      quiz: {
        question: 'When should a payment worker send its Manual ACK to the message broker?',
        options: [
          'Immediately upon opening the TCP socket before parsing JSON.',
          'Only after the payment gateway call and local DB commit succeed.',
          'Before consuming any message from the queue.',
          'Never—brokers delete queued messages randomly anyway.',
        ],
        correctIndex: 1,
        explanation:
          'Sending ACK only after side-effects and persistence succeed prevents losing work if the consumer crashes mid-execution.',
      },
    },
  },
  {
    id: 'retry-dlq',
    number: 8,
    title: 'Message Retry & Dead Letter Queue',
    shortDescription:
      'Route failed payloads through bounded retries with reasons, isolate poison pills in the Dead Letter Queue, and test safe replay.',
    category: 'Reliability',
    difficulty: 'Intermediate',
    estimatedTime: '8 min',
    pipelineDiagram: 'MAIN QUEUE → CONSUMER → FAILURE → RETRY QUEUE (N ATTEMPTS) → DEAD LETTER QUEUE',
    objectives: [
      'Separate transient errors (retried) from persistent poison pills (isolated in DLQ).',
      'Configure max retry thresholds and inspect retry counter increments + failure metadata.',
      'Learn why idempotency keys are essential whenever retries or DLQ replays occur.',
    ],
    learningGuide: {
      overview:
        'Transient timeouts resolve after brief retries, whereas malformed JSON or revoked user tokens fail indefinitely. Bounding retries and quarantining exhausted messages in a Dead Letter Queue keeps the Main Queue healthy.',
      conceptArchitecture:
        'Main Queue → Consumer Worker → [Transient Failure] → Retry Queue (attempt <= max) | [Exhausted] → Dead Letter Queue',
      stepByStep: [
        'Configure Max Retries (e.g. 2 or 3) and inject a failing message with reason "Gateway 504 Timeout".',
        'Step simulation: watch retryCount climb through Retry Queue back to Consumer until limit is exceeded.',
        'Inspect the quarantined item in the DLQ with its failure history, fix it / toggle recovery, and click Replay.',
      ],
      internals:
        'Delayed retry topics/queues prevent failing jobs from blocking fresh events at the head of the Main Queue. Every retry must assume downstream handlers could see duplicate deliveries—making idempotency critical.',
      realWorldUseCase:
        'Banking Webhook & KYC Pipelines: Rate-limited external partners trigger exponential backoff retries; unparseable legacy payloads land in DLQ for engineering triage and safe replay.',
      commonMistakes: [
        'Requeueing directly at the head of the main queue without backoff, starving healthy traffic.',
        'Replaying DLQ messages without idempotency keys, accidentally double-charging customers.',
      ],
      keyTakeaways: [
        'DLQs isolate poison pills so healthy traffic keeps flowing cleanly.',
        'Because retries produce at-least-once delivery, consumers must be idempotent.',
      ],
      quiz: {
        question: 'Why must consumers processing messages from a Retry Queue or DLQ replay be idempotent?',
        options: [
          'Because partial work may have executed before failure, causing duplicate delivery if retried.',
          'Because DLQ automatically compresses messages using gzip.',
          'Because Kafka limits message size to 1 KB.',
          'Because idempotency removes the need for exchanges.',
        ],
        correctIndex: 0,
        explanation:
          'At-least-once retry pipelines mean a task can run partially, crash before ACK, and run again—idempotency ensures duplicate execution leaves state consistent.',
      },
    },
  },
  {
    id: 'message-ordering',
    number: 9,
    title: 'Message Ordering',
    shortDescription:
      'Compare unordered parallel queue completion against strict per-key partition ordering (Arrival Order vs Completion Order).',
    category: 'Apache Kafka',
    difficulty: 'Intermediate',
    estimatedTime: '7 min',
    pipelineDiagram: 'A: SINGLE QUEUE + MULTI CONSUMERS (RACE)  vs  B: KEYED PARTITION (STRICT SEQUENCE)',
    objectives: [
      'Demonstrate why competing consumers break completion order even when arrival order is FIFO.',
      'Prove how Kafka keyed partitions guarantee causal execution order per entity.',
      'Spot real race conditions (e.g. OrderShipped finishing before OrderCreated).',
    ],
    learningGuide: {
      overview:
        'Even if messages enter a queue strictly in sequence [#1 Created, #2 Paid, #3 Shipped], handing them to multiple competing consumers lets faster workers overtake slower ones—inverting completion order.',
      conceptArchitecture:
        'Single Queue + 3 Consumers (Out-of-Order Completion)  vs  Key-Hashed Partition + Single Partition Owner (Strict Order)',
      stepByStep: [
        'Select "Single Queue + Multiple Consumers" and emit sequence [Created, Paid, Shipped].',
        'Step simulation: notice fast Consumer-2 finishes #2 Paid BEFORE slow Consumer-1 finishes #1 Created!',
        'Switch to "Kafka Partition + Message Key": all 3 events share key "order-77" on one partition and complete in exact [1, 2, 3] order.',
      ],
      internals:
        'Strict ordering requires single-threaded serial execution per correlation unit. Horizontal parallelism comes from hashing different keys (order-77, order-78) into distinct partitions—never splitting one order across two threads.',
      realWorldUseCase:
        'Inventory Reservation & User Status Updates: Ensuring "Account Suspended" executes after "Account Created" requires keying by user_id on partitioned streams.',
      commonMistakes: [
        'Assuming a FIFO queue preserves downstream completion order when 5 worker pods consume concurrently.',
        'Demanding global total ordering across millions of unrelated entities instead of per-key ordering.',
      ],
      keyTakeaways: [
        'Arrival order is NOT completion order when multiple consumers read the same queue.',
        'Partitioning by entity key achieves both high scalability and strict per-entity sequence.',
      ],
      quiz: {
        question:
          'Why can three events [M1, M2, M3] pushed into a FIFO RabbitMQ queue finish out of order?',
        options: [
          'Because competing consumers pull M1, M2, M3 concurrently and finish at different processing speeds.',
          'Because FIFO queues sort messages alphabetically.',
          'Because exchanges always reverse routing keys.',
          'Because partitions duplicate M2 automatically.',
        ],
        correctIndex: 0,
        explanation:
          'Competing consumers dequeue sequentially, but asynchronous network/DB latency causes Consumer B (holding M2) to finish before Consumer A (holding M1).',
      },
    },
  },
  {
    id: 'kafka-replication',
    number: 10,
    title: 'Kafka Replication & Fault Tolerance',
    shortDescription:
      'Toggle Broker crashes, watch In-Sync Replicas (ISR) shrink, observe leader election, and trigger NOT_ENOUGH_REPLICAS.',
    category: 'Apache Kafka',
    difficulty: 'Advanced',
    estimatedTime: '9 min',
    pipelineDiagram: 'LEADER BROKER → ISR FOLLOWER REPLICAS → FAILOVER ELECTION / MIN.INSYNC.REPLICAS GUARD',
    objectives: [
      'Trace Leader and Follower replica roles across Broker 1, Broker 2, and Broker 3.',
      'Observe automatic Leader Election from surviving In-Sync Replicas (ISR) when a leader crashes.',
      'Understand write refusal when alive ISR falls below min.insync.replicas under acks="all".',
    ],
    learningGuide: {
      overview:
        'Distributed brokers fail—disks fill up and VMs reboot. Kafka replicates partitions across multiple brokers so surviving followers elect a new leader instantly while min.insync.replicas guards against unsafe writes.',
      conceptArchitecture:
        'Producer (acks=all) → Partition Leader → Follower Sync → ISR Set | Crash Triggers Leader Election',
      stepByStep: [
        'Inspect cluster healthy baseline: Replication Factor = 3, min.insync.replicas = 2, acks = "all".',
        'Crash Broker 1: watch Partition 0 elect Broker 2 from surviving ISR [2, 3] and keep accepting writes!',
        'Now also crash Broker 2: ISR drops to 1 (< min.insync.replicas 2) — click "Attempt Write" to see NOT_ENOUGH_REPLICAS reject unsafe writes.',
      ],
      internals:
        'With acks="all", a leader only acknowledges writes once min.insync.replicas followers have persisted the append. Lowering acks="1" permits writes on a lone survivor at the cost of potential uncommitted data loss.',
      realWorldUseCase:
        'Multi-AZ Cloud Ledger: Spreading RF=3 partitions across 3 Availability Zones survives an entire AWS/GCP zone outage cleanly with zero committed transaction loss.',
      commonMistakes: [
        'Setting min.insync.replicas equal to replication factor (e.g. 3/3): any single broker maintenance halts all cluster writes.',
        'Using replication factor = 1 in production—any disk failure permanently destroys topic data.',
      ],
      keyTakeaways: [
        'Rule of thumb for strong durability: Replication Factor = 3, min.insync.replicas = 2, acks = "all".',
        'ISR tracks replicas caught up with the leader and safe for immediate election.',
      ],
      quiz: {
        question:
          'With Replication Factor = 3, min.insync.replicas = 2, and acks = "all", how many brokers can fail while keeping writes available?',
        options: [
          'Zero brokers can fail.',
          'At most 1 broker can fail (2 ISR remain >= min.insync.replicas 2).',
          'All 3 brokers can fail.',
          'Only follower brokers can fail; leader failure stops all writes forever.',
        ],
        correctIndex: 1,
        explanation:
          'Surviving 1 failure leaves 2 in-sync replicas, meeting min.insync.replicas=2 and electing a new leader from ISR; a 2nd failure drops ISR to 1 and safely rejects writes.',
      },
    },
  },
  {
    id: 'throughput-performance',
    number: 11,
    title: 'Message Throughput & Performance',
    shortDescription:
      'Tune producers, consumers, rates/sec, message size, partitions, and delay with live simulated telemetry & SVG charts.',
    category: 'Performance',
    difficulty: 'Intermediate',
    estimatedTime: '8 min',
    pipelineDiagram: 'PRODUCER RATE + PAYLOAD SIZE → PARTITION LANES → CONSUMER CAPACITY & LATENCY CHARTS',
    objectives: [
      'Identify whether system bottlenecks sit at producer rate, partition count, payload size, or consumer capacity.',
      'Visualize deterministic simulated throughput, latency, and bottleneck alerts in live charts.',
      'Tune partition concurrency vs worker count to maximize end-to-end delivery rate.',
    ],
    learningGuide: {
      overview:
        'High-throughput messaging depends on balancing producer ingress, partition lanes, network serialization bytes, and downstream consumer latency. Adding consumers past partition count or bottlenecking on slow I/O yields diminishing returns.',
      conceptArchitecture:
        'Input Load (Producers × Rate × Size) ↔ Parallel Lanes (min(Partitions, Consumers)) ↔ Worker Cost (Delay)',
      stepByStep: [
        'Adjust Producer Rate/sec and Message Size KB to inspect incoming MB/s pressure.',
        'Notice the bottleneck badge alert when processing delay or too few partitions throttle aggregate drain.',
        'Increase Partitions and Consumers proportionally while reducing per-message I/O delay to stabilize throughput.',
      ],
      internals:
        'Simulated throughput tracks deterministic rates: Effective Capacity = min(Partitions, Consumers) × (1000ms / processingDelayMs). Payload size scales network saturation overhead linearly.',
      realWorldUseCase:
        'IoT Telemetry Ingestion: Millions of smart meters stream compact metrics; right-sizing partition counts and keeping per-message handlers under 20ms avoids saturating broker & worker tiers.',
      commonMistakes: [
        'Sending multi-megabyte binary blobs through a message broker instead of passing an object-storage URL.',
        'Ignoring synchronous N+1 database queries inside consumer handlers.',
      ],
      keyTakeaways: [
        'Parallel drain capacity is constrained by min(partitions, consumers) and handler execution delay.',
        'Small messages + concurrent consumers deliver orders-of-magnitude higher msg/sec throughput.',
      ],
      quiz: {
        question:
          'If each consumer takes 100ms per message (10 msg/sec max) and your topic has 2 partitions, what happens if you deploy 8 consumers?',
        options: [
          'Throughput jumps to 80 msg/sec automatically.',
          'Only 2 consumers bind to partitions (capped at ~20 msg/sec); the remaining 6 stay idle.',
          'Latency drops to 0ms.',
          'The broker merges all partitions into 1.',
        ],
        correctIndex: 1,
        explanation:
          'Partition count caps active consumer lanes within a group; adding more consumers without increasing partitions yields zero extra throughput.',
      },
    },
  },
  {
    id: 'backpressure-lag',
    number: 12,
    title: 'Backpressure & Consumer Lag',
    shortDescription:
      'Trigger traffic surges, pause consumers, observe live queue growth & lag SVG charts, detect backpressure alerts, and test recovery.',
    category: 'Performance',
    difficulty: 'Advanced',
    estimatedTime: '9 min',
    pipelineDiagram: 'BURST INFLOW > CONSUMER DRAIN → RISING LAG & BACKPRESSURE → SCALE WORKERS & RECOVERY',
    objectives: [
      'Visualize Consumer Lag = (Produced Offset − Consumed Offset) evolving over time.',
      'Trigger burst spikes and consumer slowdowns to observe Elevated / Backpressure / Critical states.',
      'Practice recovery strategies: unpausing consumers, scaling workers, or throttling producer arrival.',
    ],
    learningGuide: {
      overview:
        'Whenever arrival rate exceeds drain rate for sustained windows, consumer lag grows linearly, memory buffers bloat, and freshness degrades. Backpressure awareness prevents catastrophic OOM broker crashes.',
      conceptArchitecture:
        'Arrival Rate (λ) vs Drain Rate (μ) → Lag Delta = max(0, λ − μ)/sec → Pressure State & Auto-Recovery',
      stepByStep: [
        'Run steady healthy flow (producer rate <= consumer drain) to observe flat near-zero lag.',
        'Surge Producer Rate or Pause Consumers: watch the live SVG Backlog & Lag trend chart climb sharply.',
        'Observe status shift Healthy → Elevated → Backpressure → Critical, then scale Consumers or Throttle Producers to drain backlog back down cleanly.',
      ],
      internals:
        'Lag is non-negative cumulative drift between log-end offset and committed consumer progress. Recovering from deep lag requires net negative delta (drain rate strictly greater than arrival rate).',
      realWorldUseCase:
        'Flash Sale Notifications & Fraud Alerts: During midnight ticket drops, SMS gateways throttle down; engineering monitors consumer lag telemetry and autoscales stateless workers or sheds non-critical events.',
      commonMistakes: [
        'Alerting only on broker CPU instead of monitoring consumer lag—brokers look healthy until disks hit 100% or SLAs breach.',
        'Restarting overwhelmed consumers endlessly instead of fixing slow downstream dependencies.',
      ],
      keyTakeaways: [
        'Backpressure occurs whenever ingress exceeds service rate (λ > μ).',
        'Recovering backlog requires excess drain headroom above steady-state inflow.',
      ],
      quiz: {
        question:
          'If producers emit 500 msg/s and consumers drain 500 msg/s while a 10,000-message lag already exists, what happens to the lag?',
        options: [
          'The 10,000-message lag drains immediately in 20 seconds.',
          'The lag stays flat at 10,000 forever—draining existing lag requires drain capacity strictly greater than 500 msg/s.',
          'The lag becomes negative.',
          'Consumers automatically reset offset to skip the 10,000 messages.',
        ],
        correctIndex: 1,
        explanation:
          'Matching ingress only stops further growth; burning down existing backlog demands surplus capacity (μ > λ) or reduced incoming traffic.',
      },
    },
  },
];

export const LAB_BY_ID = Object.freeze(
  MESSAGING_LABS.reduce((acc, lab) => {
    acc[lab.id] = lab;
    return acc;
  }, {})
);
