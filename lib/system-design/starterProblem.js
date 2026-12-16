/**
 * Starter problem brief metadata used during Phase 2 canvas editing
 * (expanded with full HLD & LLD problems, rules, hints, and reference graphs in Phases 4-6).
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
    scale: ['100M reads/day (100:1 read-to-write ratio)', '10K redirects/sec peak', '~100 GB stored links over 5 years'],
    topics: ['Caching', 'ID Generation', 'API Gateway', 'SQL / NoSQL Storage'],
    starterNodes: ['web-client', 'api-gateway', 'service', 'in-memory-cache', 'sql-db'],
  },
];

export function getStarterProblem(id = 'url-shortener') {
  return STARTER_PROBLEMS.find((p) => p.id === id) || STARTER_PROBLEMS[0];
}
