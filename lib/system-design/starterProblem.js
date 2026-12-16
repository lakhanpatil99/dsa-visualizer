/**
 * Starter URL Shortener problem specification wired for Phase 3 validation,
 * replaced/expanded with the full HLD & LLD catalogs in Phases 4-6.
 */
export const STARTER_PROBLEMS = [
  {
    id: 'url-shortener',
    track: 'hld',
    title: 'Design a URL Shortener (bit.ly / TinyURL)',
    difficulty: 'Beginner',
    summary:
      'Turn long web URLs into short links like algm.io/x9K2 and redirect millions of clicks quickly.',
    requirements: [
      'Shorten a long URL into a unique 7-character code.',
      'Redirect short links to original URLs in < 20 ms.',
      'Prevent duplicate key collisions under concurrent writes.',
    ],
    scale: [
      '100M reads/day (100:1 read-to-write ratio)',
      '10K redirects/sec peak',
      '~100 GB stored links over 5 years',
    ],
    topics: ['Caching', 'ID Generation', 'API Gateway', 'SQL / NoSQL Storage'],
    allowedNodes: null,
    hints: [
      'Start with a Web Client sending traffic through an API Gateway or Load Balancer into a Backend Service.',
      'Millions of people click the same viral short link repeatedly—add Redis or an In-Memory Cache on the read path before hitting the database.',
      'Use a Unique ID Generator (like Base62/Snowflake) connected from the Backend Service, and save mappings durably in a SQL or NoSQL database.',
    ],
    tradeOffs: [
      'Pre-generated Base62 keys avoid runtime collision retries, whereas hashing requires conflict checks.',
      '301 permanent redirect saves server load via browser caching; 302 temporary redirect preserves accurate click analytics.',
    ],
    walkthroughCaptions: {
      'web-client': 'User clicks algm.io/x9K2 in their browser.',
      'mobile-client': 'Mobile app opens a shortened link.',
      'api-gateway': 'API Gateway routes traffic and shields backend services.',
      'load-balancer': 'Load Balancer picks a healthy shortener server.',
      service: 'URL Shortener Service checks cache first or builds a new short code.',
      'id-generator': 'Unique ID Generator allocates a collision-free Base62 code.',
      'in-memory-cache': 'In-Memory Cache (Redis) serves hot redirects in under 1 ms.',
      'sql-db': 'Database stores durable code -> long URL rows.',
      'nosql-db': 'Database persists code -> long URL key-value records horizontally.',
    },
    rules: [
      {
        type: 'requiredCapability',
        anyOf: ['web-client', 'mobile-client', 'client'],
        whatYouDid: 'You did not add a Client (Web or Mobile) entry point.',
        whyItIsAProblem:
          'Every web system starts when a real user clicks a link from a browser or phone.',
        doThisInstead: 'Add a Web Client (or Mobile Client) and connect it to your gateway or service.',
      },
      {
        type: 'requiredCapability',
        anyOf: ['service', 'serverless-function'],
        whatYouDid: 'There is no Backend Service to shorten or look up URLs.',
        whyItIsAProblem:
          'Without application logic, nothing can validate links or return 301/302 redirects.',
        doThisInstead: 'Place a Backend Service between your entry layer and storage.',
      },
      {
        type: 'requiredCapability',
        anyOf: ['sql-db', 'nosql-db'],
        whatYouDid: 'You have no Database to store short-to-long URL mappings permanently.',
        whyItIsAProblem:
          'If your server restarts, all created short links vanish—like writing phone numbers only on sticky notes.',
        doThisInstead: 'Add a SQL Database (PostgreSQL/MySQL) or NoSQL Database (MongoDB/Cassandra) and connect it from your service.',
      },
      {
        type: 'requiredCapability',
        anyOf: ['in-memory-cache'],
        whatYouDid: 'There is no Cache (Redis / In-Memory Cache) for hot short links.',
        whyItIsAProblem:
          'URL shorteners have 100x more reads than writes; hitting disk on every click slows redirects and overloads the DB.',
        doThisInstead: 'Add Redis or In-Memory Cache connected from your Backend Service.',
      },
      {
        type: 'requiredPath',
        from: { anyOf: ['web-client', 'mobile-client', 'client'] },
        to: { anyOf: ['sql-db', 'nosql-db'] },
        whatYouDid: 'Traffic from the Client cannot reach your Database through connected arrows.',
        whyItIsAProblem:
          'Disjoint boxes cannot pass requests end-to-end when creating or reading links.',
        doThisInstead: 'Trace arrows Client → Gateway/LB → Backend Service → Database.',
      },
      {
        type: 'forbiddenDirectConnection',
        from: { anyOf: ['web-client', 'mobile-client', 'client'] },
        to: { anyOf: ['sql-db', 'nosql-db', 'in-memory-cache'] },
        whatYouDid: 'You connected the Client directly to your Database or Cache.',
        whyItIsAProblem:
          'Giving browsers direct DB access exposes every table and credential—like handing every customer the store vault key.',
        doThisInstead: 'Route Client requests through an API Gateway / Load Balancer and Backend Service first.',
      },
      {
        type: 'order',
        entry: { anyOf: ['web-client', 'mobile-client', 'client'] },
        before: { anyOf: ['api-gateway', 'load-balancer', 'cdn'] },
        after: { anyOf: ['service', 'serverless-function'] },
        whatYouDid: 'Requests reach your Backend Service without passing an API Gateway or Load Balancer first.',
        whyItIsAProblem:
          'Single servers bottleneck fast; front-door routing balances spikes across instances cleanly.',
        doThisInstead: 'Put a Load Balancer or API Gateway before your Backend Service.',
      },
      {
        type: 'optionalImprovement',
        anyOf: ['id-generator'],
        whatYouDid: 'Tip: Consider adding a Unique ID Generator node.',
        whyItIsAProblem:
          'Random strings can collide at scale, whereas dedicated Base62/Snowflake IDs guarantee uniqueness.',
        doThisInstead: 'Attach an ID Generator to your Backend Service to produce clean short codes.',
      },
    ],
    referenceSolution: {
      nodes: [
        { id: 'ref-client', type: 'web-client', position: { x: 40, y: 180 } },
        { id: 'ref-gw', type: 'api-gateway', position: { x: 280, y: 180 } },
        { id: 'ref-svc', type: 'service', position: { x: 520, y: 180 } },
        { id: 'ref-cache', type: 'redis', position: { x: 780, y: 60 } },
        { id: 'ref-id', type: 'id-generator', position: { x: 780, y: 180 } },
        { id: 'ref-db', type: 'postgresql', position: { x: 780, y: 300 } },
      ],
      edges: [
        { source: 'ref-client', target: 'ref-gw' },
        { source: 'ref-gw', target: 'ref-svc' },
        { source: 'ref-svc', target: 'ref-cache' },
        { source: 'ref-svc', target: 'ref-id' },
        { source: 'ref-svc', target: 'ref-db' },
      ],
    },
  },
];

export function getStarterProblem(id = 'url-shortener') {
  return STARTER_PROBLEMS.find((p) => p.id === id) || STARTER_PROBLEMS[0];
}
