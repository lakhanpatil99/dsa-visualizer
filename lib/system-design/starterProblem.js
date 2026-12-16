import { HLD_PROBLEMS, getProblemById } from './problems/index.js';

export const STARTER_PROBLEMS = HLD_PROBLEMS;

export function getStarterProblem(id = 'url-shortener') {
  return getProblemById(id, 'hld');
}
