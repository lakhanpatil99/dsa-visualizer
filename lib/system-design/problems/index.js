import { urlShortenerProblem } from './hld/urlShortener.js';
import { rateLimiterProblem } from './hld/rateLimiter.js';
import { notificationSystemProblem } from './hld/notificationSystem.js';
import { whatsappChatProblem } from './hld/whatsappChat.js';
import { fileStorageProblem } from './hld/fileStorage.js';

export const HLD_PROBLEMS = Object.freeze([
  urlShortenerProblem,
  rateLimiterProblem,
  notificationSystemProblem,
  whatsappChatProblem,
  fileStorageProblem,
]);

export const LLD_PROBLEMS = Object.freeze([]);

export const ALL_PROBLEMS = Object.freeze([...HLD_PROBLEMS, ...LLD_PROBLEMS]);

const PROBLEMS_BY_ID = Object.freeze(
  ALL_PROBLEMS.reduce((acc, problem) => {
    acc[problem.id] = problem;
    return acc;
  }, {})
);

export function getAllProblems() {
  return ALL_PROBLEMS;
}

export function getProblemsByTrack(track = 'hld') {
  const normalized = String(track || 'hld').trim().toLowerCase();
  return ALL_PROBLEMS.filter((p) => p.track === normalized);
}

export function getProblemById(id, fallbackTrack = 'hld') {
  if (typeof id === 'string') {
    const clean = id.trim().toLowerCase();
    if (PROBLEMS_BY_ID[clean]) return PROBLEMS_BY_ID[clean];
  }
  const byTrack = getProblemsByTrack(fallbackTrack);
  return byTrack[0] || ALL_PROBLEMS[0];
}
