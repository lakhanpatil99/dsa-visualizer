/**
 * Node palette & capability taxonomy for AlgoMania System Design Lab.
 * Generic architectural icons live in /system-design/icons/*.svg.
 * Official vendor SVGs live in /system-design/icons/brands/*.svg
 * (Amazon S3 reuses /system-design/icons/object-storage.svg by design).
 */

export const NODE_CATEGORIES = Object.freeze([
  { id: 'all', label: 'All Nodes', accent: '#EF592A' },
  { id: 'client', label: 'Clients', accent: '#64748b' },
  { id: 'net', label: 'Edge & Network', accent: '#3b82f6' },
  { id: 'compute', label: 'Compute', accent: '#8b5cf6' },
  { id: 'data', label: 'Storage & DB', accent: '#10b981' },
  { id: 'cache', label: 'Cache & Locks', accent: '#f43f5e' },
  { id: 'messaging', label: 'Messaging', accent: '#f59e0b' },
  { id: 'external', label: 'External & Apps', accent: '#ec4899' },
  { id: 'ops', label: 'Auth & Ops', accent: '#06b6d4' },
  { id: 'brands', label: 'Popular Tools', accent: '#28533D' },
]);

export const NODE_PALETTE = Object.freeze([
  // Clients
  {
    id: 'web-client',
    label: 'Web Client',
    category: 'client',
    icon: '/system-design/icons/web-client.svg',
    color: '#64748b',
    keywords: ['browser', 'web', 'frontend', 'user', 'spa', 'client'],
    description: 'Users opening your app from a browser on laptop or phone.',
    capabilities: ['web-client', 'client'],
  },
  {
    id: 'mobile-client',
    label: 'Mobile Client',
    category: 'client',
    icon: '/system-design/icons/mobile-client.svg',
    color: '#64748b',
    keywords: ['ios', 'android', 'app', 'phone', 'mobile', 'client'],
    description: 'Native iOS or Android app sending API requests over mobile networks.',
    capabilities: ['mobile-client', 'client'],
  },

  // Edge & Network
  {
    id: 'dns',
    label: 'DNS',
    category: 'net',
    icon: '/system-design/icons/dns.svg',
    color: '#3b82f6',
    keywords: ['domain', 'route53', 'lookup', 'nameserver', 'ip'],
    description: 'Translates your domain name into server IP addresses fast.',
    capabilities: ['dns'],
  },
  {
    id: 'cdn',
    label: 'CDN',
    category: 'net',
    icon: '/system-design/icons/cdn.svg',
    color: '#3b82f6',
    keywords: ['edge', 'cloudflare', 'cloudfront', 'akamai', 'static', 'video', 'cache'],
    description: 'Delivers images, video, and files from servers near the user.',
    capabilities: ['cdn', 'edge-cache'],
  },
  {
    id: 'load-balancer',
    label: 'Load Balancer',
    category: 'net',
    icon: '/system-design/icons/load-balancer.svg',
    color: '#3b82f6',
    keywords: ['lb', 'alb', 'nlb', 'proxy', 'traffic', 'health check'],
    description: 'Splits incoming traffic evenly across healthy backend servers.',
    capabilities: ['load-balancer'],
  },
  {
    id: 'api-gateway',
    label: 'API Gateway',
    category: 'net',
    icon: '/system-design/icons/api-gateway.svg',
    color: '#3b82f6',
    keywords: ['gateway', 'routing', 'rest', 'graphql', 'ingress', 'edge'],
    description: 'Single front door that checks requests and routes them to services.',
    capabilities: ['api-gateway'],
  },
  {
    id: 'rate-limiter',
    label: 'Rate Limiter',
    category: 'net',
    icon: '/system-design/icons/rate-limiter.svg',
    color: '#3b82f6',
    keywords: ['throttle', 'quota', 'token bucket', 'sliding window', 'ddos', '429'],
    description: 'Blocks abusive spikes by capping requests per user or IP.',
    capabilities: ['rate-limiter'],
  },
  {
    id: 'websocket-server',
    label: 'WebSocket Server',
    category: 'net',
    icon: '/system-design/icons/websocket-server.svg',
    color: '#3b82f6',
    keywords: ['ws', 'realtime', 'duplex', 'chat', 'socket', 'push', 'live'],
    description: 'Keeps two-way live connections open for instant updates and chat.',
    capabilities: ['websocket-server', 'realtime-gateway'],
  },

  // Compute
  {
    id: 'service',
    label: 'Backend Service',
    category: 'compute',
    icon: '/system-design/icons/service.svg',
    color: '#8b5cf6',
    keywords: ['api', 'microservice', 'server', 'backend', 'app server', 'core'],
    description: 'Runs your main business logic, rules, and API endpoints.',
    capabilities: ['service', 'compute'],
  },
  {
    id: 'worker',
    label: 'Background Worker',
    category: 'compute',
    icon: '/system-design/icons/worker.svg',
    color: '#8b5cf6',
    keywords: ['consumer', 'async', 'job', 'processor', 'transcoder', 'queue consumer'],
    description: 'Processes slow or queued tasks asynchronously without blocking users.',
    capabilities: ['worker', 'compute'],
  },
  {
    id: 'serverless-function',
    label: 'Serverless Function',
    category: 'compute',
    icon: '/system-design/icons/serverless-function.svg',
    color: '#8b5cf6',
    keywords: ['lambda', 'faas', 'cloud function', 'trigger', 'event compute'],
    description: 'Auto-scaling snippet of code triggered on demand by events or HTTP.',
    capabilities: ['serverless-function', 'worker', 'compute'],
  },
  {
    id: 'scheduler',
    label: 'Job Scheduler',
    category: 'compute',
    icon: '/system-design/icons/scheduler.svg',
    color: '#8b5cf6',
    keywords: ['cron', 'timer', 'delayed job', 'batch', 'schedule'],
    description: 'Triggers recurring or future jobs on an exact time schedule.',
    capabilities: ['scheduler'],
  },
  {
    id: 'id-generator',
    label: 'Unique ID Generator',
    category: 'compute',
    icon: '/system-design/icons/id-generator.svg',
    color: '#8b5cf6',
    keywords: ['snowflake', 'short code', 'base62', 'uuid', 'key', 'sequence'],
    description: 'Creates collision-free unique keys like short URLs or order IDs.',
    capabilities: ['id-generator'],
  },

  // Storage & DB
  {
    id: 'sql-db',
    label: 'SQL Database',
    category: 'data',
    icon: '/system-design/icons/sql-db.svg',
    color: '#10b981',
    keywords: ['relational', 'rdbms', 'acid', 'transactions', 'tables', 'postgres', 'mysql'],
    description: 'Structured tables with strong ACID transactions and relations.',
    capabilities: ['sql-db', 'database'],
  },
  {
    id: 'nosql-db',
    label: 'NoSQL Database',
    category: 'data',
    icon: '/system-design/icons/nosql-db.svg',
    color: '#10b981',
    keywords: ['document', 'key value', 'wide column', 'dynamodb', 'scale'],
    description: 'Flexible schema database built for massive horizontal write scale.',
    capabilities: ['nosql-db', 'database'],
  },
  {
    id: 'object-storage',
    label: 'Object Storage',
    category: 'data',
    icon: '/system-design/icons/object-storage.svg',
    color: '#10b981',
    keywords: ['blob', 's3', 'files', 'images', 'video', 'buckets', 'media'],
    description: 'Stores huge files, photos, backups, and videos durably and cheaply.',
    capabilities: ['object-storage'],
  },
  {
    id: 'search-index',
    label: 'Search Index',
    category: 'data',
    icon: '/system-design/icons/search-index.svg',
    color: '#10b981',
    keywords: ['full text', 'trie', 'autocomplete', 'inverted index', 'search'],
    description: 'Finds matching words, prefixes, and ranked results in milliseconds.',
    capabilities: ['search-index'],
  },
  {
    id: 'data-warehouse',
    label: 'Data Warehouse',
    category: 'data',
    icon: '/system-design/icons/data-warehouse.svg',
    color: '#10b981',
    keywords: ['olap', 'bigquery', 'snowflake', 'redshift', 'reporting', 'bi'],
    description: 'Columnar database for heavy historical queries and business analytics.',
    capabilities: ['data-warehouse', 'analytics'],
  },

  // Cache & Locks
  {
    id: 'in-memory-cache',
    label: 'In-Memory Cache',
    category: 'cache',
    icon: '/system-design/icons/in-memory-cache.svg',
    color: '#f43f5e',
    keywords: ['ram', 'fast read', 'ttl', 'lru', 'memcached', 'redis', 'cache'],
    description: 'Keeps hot data in RAM so reads finish in under a millisecond.',
    capabilities: ['in-memory-cache', 'cache'],
  },
  {
    id: 'distributed-lock',
    label: 'Distributed Lock',
    category: 'cache',
    icon: '/system-design/icons/distributed-lock.svg',
    color: '#f43f5e',
    keywords: ['mutex', 'lease', 'zookeeper', 'etcd', 'redlock', 'seat hold', 'double booking'],
    description: 'Makes sure only one server claims a shared resource or seat at a time.',
    capabilities: ['distributed-lock'],
  },

  // Messaging
  {
    id: 'message-queue',
    label: 'Message Queue',
    category: 'messaging',
    icon: '/system-design/icons/message-queue.svg',
    color: '#f59e0b',
    keywords: ['sqs', 'queue', 'buffer', 'async', 'jobs', 'fifo'],
    description: 'Holds tasks safely until background workers are ready to run them.',
    capabilities: ['message-queue'],
  },
  {
    id: 'event-stream',
    label: 'Event Stream',
    category: 'messaging',
    icon: '/system-design/icons/event-stream.svg',
    color: '#f59e0b',
    keywords: ['kafka', 'kinesis', 'log', 'stream', 'events', 'partition'],
    description: 'Append-only log of events for high-throughput replayable pipelines.',
    capabilities: ['event-stream', 'message-queue'],
  },
  {
    id: 'pub-sub',
    label: 'Pub / Sub Topic',
    category: 'messaging',
    icon: '/system-design/icons/pub-sub.svg',
    color: '#f59e0b',
    keywords: ['fanout', 'broadcast', 'sns', 'topic', 'subscribers'],
    description: 'Broadcasts one message to multiple independent subscriber queues.',
    capabilities: ['pub-sub', 'message-queue'],
  },
  {
    id: 'dead-letter-queue',
    label: 'Dead-Letter Queue',
    category: 'messaging',
    icon: '/system-design/icons/dead-letter-queue.svg',
    color: '#f59e0b',
    keywords: ['dlq', 'failed', 'retry', 'poison pill', 'error queue'],
    description: 'Catches failed messages after retries so valid traffic keeps flowing.',
    capabilities: ['dead-letter-queue'],
  },

  // External & Apps
  {
    id: 'webhook',
    label: 'Webhook Target',
    category: 'external',
    icon: '/system-design/icons/webhook.svg',
    color: '#ec4899',
    keywords: ['callback', 'http post', 'partner endpoint', 'external'],
    description: 'External customer URL that receives real-time signed HTTP event callbacks.',
    capabilities: ['webhook'],
  },
  {
    id: 'notification-service',
    label: 'Notification Router',
    category: 'external',
    icon: '/system-design/icons/notification-service.svg',
    color: '#ec4899',
    keywords: ['alerts', 'preferences', 'template', 'dispatch'],
    description: 'Formats templates, checks user preferences, and picks delivery channels.',
    capabilities: ['notification-service'],
  },
  {
    id: 'email-provider',
    label: 'Email Provider',
    category: 'external',
    icon: '/system-design/icons/email-provider.svg',
    color: '#ec4899',
    keywords: ['smtp', 'ses', 'sendgrid', 'brevo', 'mail'],
    description: 'Third-party relay that delivers transactional or alert emails.',
    capabilities: ['email-provider', 'delivery-provider'],
  },
  {
    id: 'sms-provider',
    label: 'SMS Provider',
    category: 'external',
    icon: '/system-design/icons/sms-provider.svg',
    color: '#ec4899',
    keywords: ['twilio', 'otp', 'text message', 'telecom'],
    description: 'Third-party telecom gateway that sends OTPs and text alerts.',
    capabilities: ['sms-provider', 'delivery-provider'],
  },
  {
    id: 'push-provider',
    label: 'Push Provider (APNs/FCM)',
    category: 'external',
    icon: '/system-design/icons/push-provider.svg',
    color: '#ec4899',
    keywords: ['fcm', 'apns', 'firebase', 'mobile push', 'alert'],
    description: 'Apple and Google push gateways that wake up users’ phones.',
    capabilities: ['push-provider', 'delivery-provider'],
  },
  {
    id: 'chat-app',
    label: 'Messaging Partner App',
    category: 'external',
    icon: '/system-design/icons/chat-app.svg',
    color: '#ec4899',
    keywords: ['slack', 'whatsapp', 'discord', 'external chat'],
    description: 'External chat channel receiving real-time bot or webhook messages.',
    capabilities: ['chat-app'],
  },
  {
    id: 'payment-gateway',
    label: 'Payment Gateway',
    category: 'external',
    icon: '/system-design/icons/payment-gateway.svg',
    color: '#ec4899',
    keywords: ['stripe', 'razorpay', 'psp', 'card', 'upi', 'checkout'],
    description: 'External PSP handling card charges, UPI, refunds, and settlements.',
    capabilities: ['payment-gateway'],
  },

  // Auth & Ops
  {
    id: 'auth-service',
    label: 'Auth Service',
    category: 'ops',
    icon: '/system-design/icons/auth-service.svg',
    color: '#06b6d4',
    keywords: ['jwt', 'oauth', 'login', 'identity', 'permissions', 'session'],
    description: 'Verifies user identities, tokens, and permissions safely.',
    capabilities: ['auth-service'],
  },
  {
    id: 'service-discovery',
    label: 'Service Discovery',
    category: 'ops',
    icon: '/system-design/icons/service-discovery.svg',
    color: '#06b6d4',
    keywords: ['consul', 'etcd', 'eureka', 'registry', 'heartbeat'],
    description: 'Tracks live server addresses as microservices scale up or restart.',
    capabilities: ['service-discovery'],
  },
  {
    id: 'monitoring',
    label: 'Metrics & Monitoring',
    category: 'ops',
    icon: '/system-design/icons/monitoring.svg',
    color: '#06b6d4',
    keywords: ['prometheus', 'grafana', 'latency', 'alerts', 'dashboard', 'timeseries'],
    description: 'Collects latency, CPU, and error charts and alerts engineers early.',
    capabilities: ['monitoring'],
  },
  {
    id: 'logging',
    label: 'Centralized Logging',
    category: 'ops',
    icon: '/system-design/icons/logging.svg',
    color: '#06b6d4',
    keywords: ['logs', 'elk', 'fluentd', 'audit trail', 'traces'],
    description: 'Gathers searchable logs from every server in one central place.',
    capabilities: ['logging'],
  },
  {
    id: 'analytics',
    label: 'Analytics Engine',
    category: 'ops',
    icon: '/system-design/icons/analytics.svg',
    color: '#06b6d4',
    keywords: ['clicks', 'metrics', 'funnel', 'views', 'counter'],
    description: 'Counts page views, clicks, and user trends without slowing live APIs.',
    capabilities: ['analytics'],
  },

  // Popular Real-World Brand & Cloud Nodes
  {
    id: 'redis',
    label: 'Redis',
    category: 'brands',
    icon: '/system-design/icons/brands/redis.svg',
    color: '#EF4444',
    keywords: ['redis', 'cache', 'in-memory', 'ttl', 'sorted set', 'lock', 'rate limit'],
    description: 'Ultra-fast in-memory data store for caching, counters, locks, and feeds.',
    capabilities: ['in-memory-cache', 'cache', 'distributed-lock', 'redis'],
  },
  {
    id: 'kafka',
    label: 'Apache Kafka',
    category: 'brands',
    icon: '/system-design/icons/brands/kafka.svg',
    color: '#374151',
    keywords: ['kafka', 'event stream', 'topic', 'partition', 'queue', 'pub sub'],
    description: 'Distributed event log built for high-volume replayable message streams.',
    capabilities: ['event-stream', 'pub-sub', 'message-queue', 'kafka'],
  },
  {
    id: 'rabbitmq',
    label: 'RabbitMQ',
    category: 'brands',
    icon: '/system-design/icons/brands/rabbitmq.svg',
    color: '#FF7A18',
    keywords: ['rabbitmq', 'amqp', 'queue', 'broker', 'pub sub', 'routing'],
    description: 'Reliable message broker with flexible routing, ACKs, and worker queues.',
    capabilities: ['message-queue', 'pub-sub', 'rabbitmq'],
  },
  {
    id: 'postgresql',
    label: 'PostgreSQL',
    category: 'brands',
    icon: '/system-design/icons/brands/postgresql.svg',
    color: '#4169E1',
    keywords: ['postgres', 'postgresql', 'sql', 'acid', 'relational', 'transactions'],
    description: 'Battle-tested relational SQL database with strict ACID guarantees.',
    capabilities: ['sql-db', 'database', 'postgresql'],
  },
  {
    id: 'mysql',
    label: 'MySQL',
    category: 'brands',
    icon: '/system-design/icons/brands/mysql.svg',
    color: '#005A7A',
    keywords: ['mysql', 'sql', 'relational', 'innodb', 'database'],
    description: 'Widely used open-source SQL database for structured transactional data.',
    capabilities: ['sql-db', 'database', 'mysql'],
  },
  {
    id: 'mongodb',
    label: 'MongoDB',
    category: 'brands',
    icon: '/system-design/icons/brands/mongodb.svg',
    color: '#47A248',
    keywords: ['mongodb', 'nosql', 'document', 'json', 'database'],
    description: 'Document NoSQL database storing flexible JSON-like records at scale.',
    capabilities: ['nosql-db', 'database', 'mongodb'],
  },
  {
    id: 'cassandra',
    label: 'Apache Cassandra',
    category: 'brands',
    icon: '/system-design/icons/brands/cassandra.svg',
    color: '#1287B1',
    keywords: ['cassandra', 'nosql', 'wide column', 'high write', 'time series', 'chat'],
    description: 'Masterless NoSQL database built for massive write throughput across regions.',
    capabilities: ['nosql-db', 'database', 'cassandra'],
  },
  {
    id: 'elasticsearch',
    label: 'Elasticsearch',
    category: 'brands',
    icon: '/system-design/icons/brands/elasticsearch.svg',
    color: '#005571',
    keywords: ['elasticsearch', 'elk', 'search', 'inverted index', 'logs', 'autocomplete'],
    description: 'Distributed search and log engine powered by inverted indexes.',
    capabilities: ['search-index', 'logging', 'elasticsearch'],
  },
  {
    id: 'nginx',
    label: 'NGINX',
    category: 'brands',
    icon: '/system-design/icons/brands/nginx.svg',
    color: '#009639',
    keywords: ['nginx', 'reverse proxy', 'load balancer', 'api gateway', 'ingress'],
    description: 'High-speed reverse proxy, load balancer, and API gateway server.',
    capabilities: ['load-balancer', 'api-gateway', 'nginx'],
  },
  {
    id: 'docker',
    label: 'Docker Container',
    category: 'brands',
    icon: '/system-design/icons/brands/docker.svg',
    color: '#1D4ED8',
    keywords: ['docker', 'container', 'service', 'microservice', 'runtime'],
    description: 'Packages a backend service and its runtime cleanly into a container.',
    capabilities: ['service', 'compute', 'docker'],
  },
  {
    id: 'kubernetes',
    label: 'Kubernetes Cluster',
    category: 'brands',
    icon: '/system-design/icons/brands/kubernetes.svg',
    color: '#326CE5',
    keywords: ['kubernetes', 'k8s', 'pods', 'orchestrator', 'autoscaling', 'service'],
    description: 'Runs, heals, and auto-scales containerized services across many machines.',
    capabilities: ['service', 'compute', 'service-discovery', 'kubernetes'],
  },
  {
    id: 'amazon-s3',
    label: 'Amazon S3',
    category: 'brands',
    icon: '/system-design/icons/object-storage.svg',
    color: '#10b981',
    keywords: ['s3', 'aws', 'object storage', 'bucket', 'files', 'media', 'blob'],
    description: 'Durable cloud object storage bucket for videos, images, and backups.',
    capabilities: ['object-storage', 'amazon-s3'],
  },
]);

const PALETTE_BY_ID = Object.freeze(
  NODE_PALETTE.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {})
);

export function getNodeDefinition(nodeTypeId) {
  if (!nodeTypeId || typeof nodeTypeId !== 'string') return null;
  return PALETTE_BY_ID[nodeTypeId.trim().toLowerCase()] || null;
}

export function nodeSatisfiesCapability(nodeTypeOrCapabilities, targetCapability) {
  if (!targetCapability) return false;
  const target = String(targetCapability).trim().toLowerCase();
  if (!nodeTypeOrCapabilities) return false;

  if (Array.isArray(nodeTypeOrCapabilities)) {
    return nodeTypeOrCapabilities.some((cap) => String(cap).toLowerCase() === target);
  }

  if (typeof nodeTypeOrCapabilities === 'object') {
    const caps = nodeTypeOrCapabilities.capabilities || [];
    const nodeType = nodeTypeOrCapabilities.nodeType || nodeTypeOrCapabilities.id || '';
    if (String(nodeType).toLowerCase() === target) return true;
    return caps.some((cap) => String(cap).toLowerCase() === target);
  }

  const def = getNodeDefinition(String(nodeTypeOrCapabilities));
  if (!def) return String(nodeTypeOrCapabilities).toLowerCase() === target;
  if (def.id === target) return true;
  return def.capabilities.includes(target);
}

export function filterNodePalette({ category = 'all', query = '', allowedNodeIds = null } = {}) {
  const normalizedCat = String(category || 'all').trim().toLowerCase();
  const q = String(query || '').trim().toLowerCase();
  const allowSet =
    Array.isArray(allowedNodeIds) && allowedNodeIds.length > 0
      ? new Set(allowedNodeIds.map((id) => String(id).toLowerCase()))
      : null;

  return NODE_PALETTE.filter((node) => {
    if (allowSet && !allowSet.has(node.id)) return false;
    if (normalizedCat && normalizedCat !== 'all' && node.category !== normalizedCat) return false;
    if (!q) return true;

    const haystack = [
      node.id,
      node.label,
      node.category,
      node.description,
      ...(node.keywords || []),
      ...(node.capabilities || []),
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}
