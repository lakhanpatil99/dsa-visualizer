/**
 * AlgoMania Smart Website Guide — Local Knowledge Base (Zero API / Zero Backend).
 * Every route, price, track, and milestone here is derived strictly from
 * verified AlgoMania application modules.
 */

import { ANDROID_APP_PLAY_STORE_URL } from '../platform/androidAppPromo.js';

export const ASSISTANT_NAME = 'AlgoMania Assistant';
export const ASSISTANT_STATUS = 'Online · Website Guide';
export const SUPPORT_EMAIL = 'teamalgomania@gmail.com';
export const SUPPORT_MAILTO =
  'mailto:teamalgomania@gmail.com?subject=AlgoMania%20Website%20Assistance';

export const WELCOME_GREETING =
  "Hey there! 👋 Welcome to AlgoMania. I'm your personal learning guide. I can help you explore internships, courses, certificates, algorithm visualizations, pricing, and more.";

export const WELCOME_HEADER = {
  title: 'Your guide to AlgoMania.',
  subtitle:
    'Ask me anything about internships, certificates, learning resources, algorithm visualizations, or payments.',
};

export const APP_WELCOME_GREETING =
  "Hey there! 👋 Welcome to AlgoMania. I'm your personal learning guide. Ask me about interactive algorithm visualizers, distributed systems labs, certificates, or support.";

export const APP_WELCOME_HEADER = {
  title: 'Your guide to AlgoMania.',
  subtitle:
    'Ask me anything about algorithm visualizations, interactive labs, certificates, or account support.',
};

export const INITIAL_SUGGESTIONS = [
  'What is AlgoMania?',
  'How do I download the app?',
  'How do internships work?',
  'What is the internship price?',
  'How can I get my certificate?',
  'How can I verify my certificate?',
  'What is the DSA Visualizer?',
  'What are System Design Notes?',
  'How do I contact support?',
];

export const APP_INITIAL_SUGGESTIONS = [
  'What is AlgoMania?',
  'What is the DSA Visualizer?',
  'How can I verify my certificate?',
  'How do I contact support?',
];

export const POPULAR_QUESTION_CHIPS = [
  'How can I get my certificate?',
  'What are System Design Notes?',
  'How can I verify my certificate?',
];

/**
 * Filter and order starter suggestions to only the visible Popular questions chips,
 * while keeping full FAQ/suggestion data intact for typed queries and existing rules.
 */
export function getVisiblePopularQuestions(suggestions = INITIAL_SUGGESTIONS) {
  if (!Array.isArray(suggestions)) return [];
  const available = new Set(suggestions);
  return POPULAR_QUESTION_CHIPS.filter((question) => available.has(question));
}

export const FALLBACK_RESPONSE = {
  intentId: 'fallback',
  category: 'support',
  isFallback: true,
  answer:
    "I'm not completely sure about that yet. Our AlgoMania team can help you with this.",
  actions: [
    {
      label: 'Email teamalgomania@gmail.com',
      href: SUPPORT_MAILTO,
      external: true,
    },
  ],
  followUps: [
    'What is the internship price?',
    'How can I verify my certificate?',
    'What are System Design Notes?',
  ],
};

/**
 * Structured FAQ intents organized across Categories A–G.
 * Each intent provides:
 * - id: unique identifier
 * - category: topic bucket for context boosts
 * - sampleQuestions: canonical phrasings (weighted highest)
 * - phrases: strong multi-word expressions
 * - keywords: single terms (with optional weight, fuzzy-matched cleanly)
 * - answer: concise, structured, accurate reply
 * - actions: verified internal Next.js routes
 * - followUps: contextual next question chips
 */
export const FAQ_INTENTS = [
  // ── Category A: General ───────────────────────────────────────────────────
  {
    id: 'what_is_algomania',
    category: 'general',
    sampleQuestions: [
      'What is AlgoMania?',
      'Tell me about AlgoMania',
      'What does this website do?',
      'How do I get started on AlgoMania?',
    ],
    phrases: [
      'what is algomania',
      'about algomania',
      'how does algomania work',
      'who is algomania for',
      'get started',
    ],
    keywords: ['algomania', 'platform', 'overview', 'website', 'courses', 'learn'],
    answer:
      'AlgoMania is an interactive computer science and engineering learning platform built for students, developers, and interview candidates. On AlgoMania you can:\n\n• Run step-by-step interactive DSA visualizations and compare algorithms side by side\n• Apply for mentored Java, Python, and C++ engineering internships\n• Solve challenges in the Competition Arena and earn verifiable certificates\n• Unlock the 40-page System Design Notes Playbook (₹15)',
    actions: [
      { label: 'Explore Algorithms Catalog', href: '/algorithms' },
      { label: 'View Internships', href: '/internships' },
      { label: 'Open DSA Workspace', href: '/app' },
    ],
    followUps: [
      'What is the DSA Visualizer?',
      'How do internships work?',
      'What are System Design Notes?',
    ],
  },

  // ── Category B: Internships ───────────────────────────────────────────────
  {
    id: 'internship_price',
    category: 'internships',
    sampleQuestions: [
      'What is the internship price?',
      'How much is the internship?',
      'Is internship free?',
      'Internship fee?',
      'How to pay for internship?',
    ],
    phrases: [
      'internship price',
      'internship fee',
      'internship cost',
      'internship charges',
      'how much is the internship',
      'how much does internship cost',
      'is internship free',
      'is the internship free',
      'pay for internship',
      'registration fee',
      'application fee',
      '99',
    ],
    keywords: ['price', 'fee', 'cost', 'charges', 'free', 'rupees', 'inr', 'payment'],
    contextBoostCategories: ['internships'],
    contextBoostPaths: ['/internships', '/internships/apply'],
    answer:
      'AlgoMania engineering internships have a fixed one-time registration fee of ₹99 (not free), processed securely through Razorpay.\n\nThis ₹99 fee covers application processing, onboarding into your chosen track (Java, Python, or C++), mentored project sprint evaluation, and official verifiable certificate issuance upon completion review.',
    actions: [
      { label: 'Apply Now (₹99)', href: '/internships/apply' },
      { label: 'View Internship Details', href: '/internships' },
    ],
    followUps: [
      'How do internships work?',
      'What internship tracks are available?',
      'How can I get my certificate?',
    ],
  },
  {
    id: 'internship_tracks',
    category: 'internships',
    sampleQuestions: [
      'What internship tracks are available?',
      'Which domains are offered in internships?',
      'Can I do a Java, Python, or C++ internship?',
    ],
    phrases: [
      'internship tracks',
      'internship domains',
      'available tracks',
      'java internship',
      'python internship',
      'cpp internship',
      'c++ internship',
      'internship duration',
      '1 month',
      '2 months',
      '3 months',
    ],
    keywords: ['tracks', 'domains', 'java', 'python', 'cpp', 'duration', 'months', 'fellowship'],
    contextBoostCategories: ['internships'],
    contextBoostPaths: ['/internships', '/internships/apply'],
    answer:
      'AlgoMania currently offers 3 remote mentored internship tracks with flexible 1, 2, or 3-month durations:\n\n• Java Enterprise & Algorithm Engineering (Java 21, Spring Boot 3, JPA/Hibernate, Multithreading)\n• Python Backend & Computational Systems (Python 3.12, FastAPI, AsyncIO, SQLAlchemy, Redis)\n• C++ Systems, Memory & Algorithm Engineering (Modern C++20, CMake, Valgrind/Sanitizers, STL Allocators)',
    actions: [
      { label: 'Compare All Tracks', href: '/internships' },
      { label: 'Start Application', href: '/internships/apply' },
    ],
    followUps: [
      'What is the internship price?',
      'How do internships work?',
      'How do I track my application?',
    ],
  },
  {
    id: 'internships_overview',
    category: 'internships',
    sampleQuestions: [
      'How do internships work?',
      'Tell me about AlgoMania internships',
      'How to apply for an internship?',
    ],
    phrases: [
      'how do internships work',
      'how to apply for internship',
      'apply for internship',
      'internship process',
      'internship selection',
      'about internship',
    ],
    keywords: ['internship', 'internships', 'apply', 'fellowship', 'mentor', 'sprint', 'program'],
    answer:
      'AlgoMania Internships are remote, mentored project labs built around real systems and algorithmic engineering.\n\nHow it works:\n1. Pick your track (Java, Python, or C++) and duration (1, 2, or 3 months) on the Apply wizard.\n2. Fill in your academic and background details.\n3. Complete the one-time ₹99 Razorpay registration fee.\n4. Complete sprint deliverables and mentor code review to unlock your official verified certificate.',
    actions: [
      { label: 'Explore Internships', href: '/internships' },
      { label: 'Apply for Internship', href: '/internships/apply' },
      { label: 'My Applications', href: '/internships/my-applications' },
    ],
    followUps: [
      'What is the internship price?',
      'What internship tracks are available?',
      'How do I track my application?',
    ],
  },
  {
    id: 'internship_tracking',
    category: 'internships',
    sampleQuestions: [
      'How do I track my application?',
      'Where can I see my internship application status?',
      'How do I check if my internship payment went through?',
    ],
    phrases: [
      'track application',
      'application status',
      'my applications',
      'internship status',
      'check application',
    ],
    keywords: ['track', 'status', 'application', 'applications', 'pending', 'submitted'],
    contextBoostCategories: ['internships'],
    contextBoostPaths: ['/internships/my-applications', '/internships/payment-status'],
    answer:
      'Sign in with the account you used to apply and visit the My Applications portal. It automatically syncs your submitted internship applications, shows live Razorpay payment verification status, and includes a Check Payment Status refresh button if your status hasn’t updated yet.',
    actions: [
      { label: 'Open My Applications', href: '/internships/my-applications' },
      { label: 'View Certificates Vault', href: '/certificates' },
    ],
    followUps: [
      'My Razorpay payment had an issue',
      'How can I get my certificate?',
    ],
  },

  // ── Category C: Certificates ──────────────────────────────────────────────
  {
    id: 'certificate_how_to_get',
    category: 'certificates',
    sampleQuestions: [
      'How can I get my certificate?',
      'How do I earn and download a certificate?',
      'When will I receive my certificate?',
    ],
    phrases: [
      'get my certificate',
      'get certificate',
      'earn certificate',
      'download certificate',
      'internship certificate',
      'competition certificate',
      'my certificates',
      'receive certificate',
    ],
    keywords: ['certificate', 'certificates', 'credential', 'download', 'pdf', 'unlock', 'vault'],
    contextBoostCategories: ['certificates'],
    contextBoostPaths: ['/certificates'],
    answer:
      'You can earn official AlgoMania certificates in two ways:\n\n1. Internships: Complete your track deliverables and mentor review after your verified ₹99 application payment.\n2. Competitions Arena: Solve unique algorithmic challenges to unlock Bronze (20 problems), Silver (100 problems), and Gold (200 problems) milestones.\n\nOnce issued, open My Certificates to preview your credential, copy a shareable verification URL, or download the official PDF.',
    actions: [
      { label: 'Open My Certificates', href: '/certificates' },
      { label: 'Competition Arena', href: '/competitions' },
      { label: 'Explore Internships', href: '/internships' },
    ],
    followUps: [
      'How can I verify my certificate?',
      'Where do I find my Certificate ID?',
      'Certificate verification says not found',
    ],
  },
  {
    id: 'certificate_verify',
    category: 'certificates',
    sampleQuestions: [
      'How can I verify my certificate?',
      'How do recruiters verify an AlgoMania certificate?',
      'Where is the certificate verification page?',
    ],
    phrases: [
      'verify my certificate',
      'verify certificate',
      'verify credential',
      'certificate verification',
      'check authenticity',
      'recruiter verification',
      'scan qr',
    ],
    keywords: ['verify', 'verification', 'authentic', 'authenticity', 'qr', 'recruiter', 'registry'],
    contextBoostCategories: ['certificates'],
    contextBoostPaths: ['/certificates/verify'],
    answer:
      'Anyone — students, recruiters, or colleges — can verify an AlgoMania certificate publicly with no sign-in required.\n\nGo to the Public Verification Registry and enter the unique Certificate ID printed on the credential (for example, `ALG-INT-2026-...`), or scan the QR code printed on the certificate.',
    actions: [
      { label: 'Verify a Certificate', href: '/certificates/verify' },
      { label: 'Open My Certificates', href: '/certificates' },
    ],
    followUps: [
      'Where do I find my Certificate ID?',
      'Certificate verification says not found',
    ],
  },
  {
    id: 'certificate_find_id',
    category: 'certificates',
    sampleQuestions: [
      'Where do I find my Certificate ID?',
      'Where is my credential ID located?',
    ],
    phrases: [
      'certificate id',
      'credential id',
      'credential reference',
      'find my id',
      'where is certificate id',
    ],
    keywords: ['id', 'reference', 'locate', 'issued'],
    contextBoostCategories: ['certificates'],
    answer:
      'Your unique Certificate ID is printed directly on the issued certificate PDF (and encoded in its QR code). You can also sign in and view all issued Certificate IDs inside your Certificate Vault on the Certificates page.',
    actions: [
      { label: 'Open Certificate Vault', href: '/certificates' },
      { label: 'Verify a Certificate', href: '/certificates/verify' },
    ],
    followUps: [
      'How can I verify my certificate?',
      'Certificate verification says not found',
    ],
  },
  {
    id: 'certificate_failed_verification',
    category: 'certificates',
    sampleQuestions: [
      'Certificate verification says not found',
      'Why did my certificate verification fail?',
      'My certificate is still locked',
    ],
    phrases: [
      'verification failed',
      'not found',
      'invalid certificate',
      'certificate locked',
      'pending certificate',
      'cannot verify certificate',
    ],
    keywords: ['failed', 'invalid', 'missing', 'locked', 'error'],
    contextBoostCategories: ['certificates'],
    contextBoostPaths: ['/certificates', '/certificates/verify'],
    answer:
      'If verification fails or your certificate looks locked:\n\n• Double-check the exact Certificate ID characters and hyphens (all uppercase, no extra spaces), or scan the certificate QR code directly\n• Check the Pending & Locked section in My Certificates to confirm mentor review or the competition problem milestone (20 / 100 / 200 solved) is complete\n• Still stuck? Email teamalgomania@gmail.com with your registered email and ID.',
    actions: [
      { label: 'Check My Certificates', href: '/certificates' },
      { label: 'Try Verification Registry', href: '/certificates/verify' },
      { label: 'Email Support', href: SUPPORT_MAILTO, external: true },
    ],
    followUps: [
      'How can I get my certificate?',
      'How do I contact support?',
    ],
  },

  // ── Category D: DSA Visualizer & Learning Platform ────────────────────────
  {
    id: 'dsa_visualizer',
    category: 'dsa',
    sampleQuestions: [
      'What is the DSA Visualizer?',
      'How does the algorithm visualizer work?',
      'Tell me about the interactive visualizations',
    ],
    phrases: [
      'dsa visualizer',
      'algorithm visualizer',
      'visualize algorithms',
      'step by step',
      'compare algorithms',
      'side by side',
      'big o',
      'complexity',
    ],
    keywords: [
      'visualizer',
      'visualization',
      'visualizations',
      'dsa',
      'sorting',
      'graphs',
      'trees',
      'compare',
      'playground',
      'workspace',
    ],
    contextBoostCategories: ['dsa'],
    answer:
      'The AlgoMania DSA Visualizer turns textbook algorithms into interactive step-by-step simulations.\n\nYou can play/pause execution, step forward one swap or comparison at a time, adjust playback speed, inspect live pointer highlights paired with synchronized code, view time/space complexity metrics, and even compare two algorithms side by side in Comparison Mode.',
    actions: [
      { label: 'Browse All Algorithms', href: '/algorithms' },
      { label: 'Sorting Visualizer', href: '/sorting' },
      { label: 'Algorithm Comparison', href: '/compare' },
      { label: 'Open Workspace', href: '/app' },
    ],
    followUps: [
      'Which algorithms are supported?',
      'Where are Coding Competitions?',
      'How do I save my learning progress?',
    ],
  },
  {
    id: 'algorithms_catalog',
    category: 'dsa',
    sampleQuestions: [
      'Which algorithms are supported?',
      'What data structures and topics can I practice?',
      'Where are Coding Competitions?',
    ],
    phrases: [
      'which algorithms',
      'what algorithms',
      'supported algorithms',
      'data structures',
      'dynamic programming',
      'shortest path',
      'route lab',
      'coding competitions',
      'competition arena',
      'all topics',
    ],
    keywords: [
      'algorithms',
      'catalog',
      'searching',
      'backtracking',
      'strings',
      'competitions',
      'challenges',
      'arena',
      'dijkstra',
      'bfs',
      'dfs',
      'quicksort',
    ],
    contextBoostCategories: ['dsa'],
    answer:
      'AlgoMania covers major CS domains in interactive visualizers:\n\n• Sorting: Bubble, Selection, Insertion, Quick, Merge, Heap, Counting, Radix, Shell Sort\n• Searching & Structures: Linear, Binary, Jump, Interpolation Search, Linked List, Stack, Queue, Heap, Hash Table\n• Graphs & Trees: BFS, DFS, Dijkstra’s, A*, Bellman-Ford, Kruskal’s MST, Route Lab, Binary Trees\n• Advanced: Dynamic Programming, Strings (KMP, Rabin-Karp), Backtracking (N-Queens, Sudoku), plus Coding Competitions.',
    actions: [
      { label: 'Explore Full Catalog', href: '/algorithms' },
      { label: 'Graph Traversals', href: '/graphs' },
      { label: 'Data Structures Hub', href: '/data-structures' },
      { label: 'Competition Arena', href: '/competitions' },
    ],
    followUps: [
      'What is the DSA Visualizer?',
      'What are System Design Notes?',
    ],
  },

  // ── Category D2: Kafka Distributed Systems Lab ───────────────────────────
  {
    id: 'kafka_lab',
    category: 'dsa',
    sampleQuestions: [
      'What is the Kafka Distributed Systems Lab?',
      'How do Kafka partitions and consumer groups work?',
      'Can I simulate Kafka brokers and failures?',
    ],
    phrases: [
      'kafka lab',
      'kafka distributed systems',
      'event streaming',
      'message brokers',
      'consumer groups',
      'dead letter queue',
      'broker failure',
    ],
    keywords: ['kafka', 'partitions', 'offset', 'offsets', 'consumer', 'broker', 'dlq', 'isr'],
    contextBoostCategories: ['dsa'],
    contextBoostPaths: ['/labs/kafka'],
    answer:
      'The AlgoMania Kafka Distributed Systems Lab lets you visually produce events, watch partition key hashing, observe consumer group rebalancing, trigger broker failures & leader elections, test payment stream idempotency, inspect offsets/commits, and experiment with retries & Dead Letter Queues across 10 interactive labs.',
    actions: [{ label: 'Open Kafka Systems Lab', href: '/labs/kafka' }],
    followUps: [
      'What are System Design Notes?',
      'What is the DSA Visualizer?',
    ],
  },

  // ── Category E: System Design Notes ──────────────────────────────────────
  {
    id: 'system_design_notes',
    category: 'notes',
    sampleQuestions: [
      'What are System Design Notes?',
      'How do I unlock and download the System Design PDF?',
      'How much do System Design Notes cost?',
    ],
    phrases: [
      'system design notes',
      'system design',
      'design notes',
      'system design playbook',
      'playbook',
      'download pdf',
      'pdf notes',
      '15',
      'notes price',
    ],
    keywords: ['notes', 'playbook', 'pdf', 'chapter', 'chapters', 'preview', 'scalable'],
    contextBoostCategories: ['notes'],
    contextBoostPaths: ['/system-design-notes'],
    answer:
      'The AlgoMania Master System Design Playbook (Vol. 2) is a 40-page illustrated engineering PDF spanning 10 chapters and 35+ model interview Q&As built around scaling to 1 million likes in 60 seconds.\n\n• Preview the first 3 pages completely free on the System Design Notes page\n• Unlock the full 40-page PDF for a one-time ₹15 Razorpay payment\n• Re-download anytime once unlocked on your signed-in account.',
    actions: [
      { label: 'Open System Design Notes', href: '/system-design-notes' },
    ],
    followUps: [
      'My Razorpay payment had an issue',
      'How do I create an account?',
    ],
  },

  // ── Category F: Account & Navigation ─────────────────────────────────────
  {
    id: 'account_login_register',
    category: 'account',
    sampleQuestions: [
      'How do I create an account?',
      'Where do I sign in or reset my password?',
      'How do I save my learning progress?',
    ],
    phrases: [
      'create account',
      'sign up',
      'sign in',
      'log in',
      'login',
      'register',
      'forgot password',
      'reset password',
      'verify email',
      'learning progress',
      'my dashboard',
    ],
    keywords: ['account', 'profile', 'dashboard', 'password', 'email', 'auth', 'progress'],
    contextBoostCategories: ['account'],
    contextBoostPaths: ['/login', '/register', '/dashboard', '/account', '/forgot-password'],
    answer:
      'Creating a free AlgoMania account lets you save completed algorithm progress in your Dashboard, track internship applications, unlock System Design Notes, and download earned certificates.\n\n• New here? Register and verify your email\n• Returning user? Sign in or use Forgot Password to recover access.',
    actions: [
      { label: 'Sign In', href: '/login' },
      { label: 'Create Account', href: '/register' },
      { label: 'Learning Dashboard', href: '/dashboard' },
      { label: 'Forgot Password', href: '/forgot-password' },
    ],
    followUps: [
      'What is AlgoMania?',
      'How do I track my application?',
    ],
  },
  {
    id: 'site_navigation',
    category: 'account',
    sampleQuestions: [
      'Where can I find pages on AlgoMania?',
      'Show me key pages on this website',
    ],
    phrases: [
      'navigate website',
      'site map',
      'find pages',
      'where is',
      'show menu',
      'all sections',
    ],
    keywords: ['navigation', 'navigate', 'menu', 'pages', 'links', 'directory'],
    answer:
      'Here are the main destinations across AlgoMania:\n\n• Catalog & Visualizers: /algorithms, /compare, /app\n• Distributed Systems Labs: /labs/message-broker and /labs/kafka\n• Internships: /internships, /internships/apply, /internships/my-applications\n• Certificates: /certificates and public /certificates/verify\n• Resources & Practice: /system-design-notes and /competitions\n• Account: /dashboard and /account',
    actions: [
      { label: 'Catalog', href: '/algorithms' },
      { label: 'Message Broker Lab', href: '/labs/message-broker' },
      { label: 'Internships', href: '/internships' },
      { label: 'System Design Notes', href: '/system-design-notes' },
    ],
    followUps: [
      'What is the DSA Visualizer?',
      'How do I contact support?',
    ],
  },

  // ── Category G: Payment & Technical Support ──────────────────────────────
  {
    id: 'payment_support',
    category: 'support',
    sampleQuestions: [
      'My Razorpay payment had an issue',
      'Payment was deducted but status did not update',
      'Payment failed or was cancelled',
    ],
    phrases: [
      'payment issue',
      'payment failed',
      'payment cancelled',
      'payment pending',
      'money deducted',
      'amount deducted',
      'razorpay failed',
      'razorpay issue',
      'payment status',
      'refund',
      'not unlocked',
    ],
    keywords: ['razorpay', 'payment', 'deducted', 'cancelled', 'stuck', 'receipt', 'refund'],
    contextBoostCategories: ['support', 'internships', 'notes'],
    contextBoostPaths: ['/internships/payment-status', '/internships/my-applications', '/system-design-notes'],
    answer:
      'If a Razorpay payment was cancelled, pending, or deducted without updating right away:\n\n1. For Internships (₹99): Open My Applications and click Check Payment Status to sync directly with Razorpay.\n2. For System Design Notes (₹15): Refresh the System Design Notes page while signed into the same account.\n3. If it still looks stuck, email teamalgomania@gmail.com with your registered email and Razorpay Payment/Order ID.',
    actions: [
      { label: 'Check My Applications', href: '/internships/my-applications' },
      { label: 'System Design Notes', href: '/system-design-notes' },
      { label: 'Email Support Team', href: SUPPORT_MAILTO, external: true },
    ],
    followUps: [
      'How do I contact support?',
      'How do I track my application?',
    ],
  },
  {
    id: 'contact_support',
    category: 'support',
    sampleQuestions: [
      'How do I contact support?',
      'What is the support email?',
      'I need help from the AlgoMania team',
    ],
    phrases: [
      'contact support',
      'support email',
      'help desk',
      'customer support',
      'reach out',
      'talk to human',
      'talk to team',
      'technical issue',
      'bug report',
    ],
    keywords: ['support', 'contact', 'email', 'help', 'assist', 'assistance', 'team', 'issue', 'bug'],
    contextBoostCategories: ['support'],
    answer:
      'You can reach the AlgoMania team directly at teamalgomania@gmail.com.\n\nTo get the fastest help, please include:\n• Your registered account email\n• The page or feature you were using\n• Your Certificate ID or Razorpay Payment ID (if applicable)',
    actions: [
      { label: 'Email teamalgomania@gmail.com', href: SUPPORT_MAILTO, external: true },
      { label: 'My Applications', href: '/internships/my-applications' },
    ],
    followUps: [
      'What is the internship price?',
      'How can I verify my certificate?',
      'What are System Design Notes?',
    ],
  },
  {
    id: 'android_app_download',
    category: 'general',
    sampleQuestions: [
      'How do I download the app?',
      'How can I get the AlgoMania app?',
      'Is there a mobile app for AlgoMania?',
      'What is the Play Store link?',
      'Do you have an Android app?',
      'Is the AlgoMania app available on iPhone or iOS?',
    ],
    phrases: [
      'download app',
      'download the app',
      'get algomania app',
      'algomania app',
      'algomania android app',
      'android app',
      'mobile app',
      'phone app',
      'play store',
      'playstore',
      'google play',
      'play store link',
      'app link',
      'install app',
      'iphone app',
      'ios app',
      'app store',
      'app kaise download',
      'app download kaise',
      'app download karna',
      'app kahan se download',
      'algomania ka app',
      'mobile me app',
      'phone me app',
      'phone mein app',
      'app hai kya',
      'app milega',
      'download kaise kare',
    ],
    keywords: [
      'playstore',
      'android',
      'apk',
      'iphone',
      'ios',
      'app',
    ],
    answer: `You can download the official AlgoMania Android app on Google Play:\n\n${ANDROID_APP_PLAY_STORE_URL}\n\n• Android users: Install directly from Google Play using the link above.\n• iPhone / iPad (iOS) users: A native iOS App Store app is not available, so you can use the full AlgoMania experience directly in your browser at https://www.algomania.in.`,
    actions: [
      {
        label: 'Open on Google Play',
        href: ANDROID_APP_PLAY_STORE_URL,
        external: true,
      },
      { label: 'Explore Algorithms Catalog', href: '/algorithms' },
    ],
    followUps: [
      'What is the DSA Visualizer?',
      'How do internships work?',
      'How can I verify my certificate?',
    ],
  },
];
