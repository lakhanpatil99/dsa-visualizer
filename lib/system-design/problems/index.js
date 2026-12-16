import { urlShortenerProblem } from './hld/urlShortener.js';
import { rateLimiterProblem } from './hld/rateLimiter.js';
import { notificationSystemProblem } from './hld/notificationSystem.js';
import { whatsappChatProblem } from './hld/whatsappChat.js';
import { fileStorageProblem } from './hld/fileStorage.js';
import { newsFeedProblem } from './hld/newsFeed.js';
import { instagramProblem } from './hld/instagram.js';
import { youtubeProblem } from './hld/youtube.js';
import { rideHailingProblem } from './hld/rideHailing.js';
import { foodDeliveryProblem } from './hld/foodDelivery.js';
import { ticketBookingProblem } from './hld/ticketBooking.js';
import { flashSaleProblem } from './hld/flashSale.js';
import { paymentSystemProblem } from './hld/paymentSystem.js';
import { ecommerceOrdersProblem } from './hld/ecommerceOrders.js';
import { searchAutocompleteProblem } from './hld/searchAutocomplete.js';
import { webCrawlerProblem } from './hld/webCrawler.js';
import { jobSchedulerProblem } from './hld/jobScheduler.js';
import { distributedCacheProblem } from './hld/distributedCache.js';
import { messageQueueProblem } from './hld/messageQueue.js';
import { collaborativeEditorProblem } from './hld/collaborativeEditor.js';
import { leaderboardProblem } from './hld/leaderboard.js';
import { webhookDeliveryProblem } from './hld/webhookDelivery.js';
import { metricsLoggingProblem } from './hld/metricsLogging.js';
import { parkingLotProblem } from './lld/parkingLot.js';
import { elevatorProblem } from './lld/elevator.js';
import { vendingMachineProblem } from './lld/vendingMachine.js';
import { libraryManagementProblem } from './lld/libraryManagement.js';
import { movieSeatBookingProblem } from './lld/movieSeatBooking.js';

export const HLD_PROBLEMS = Object.freeze([
  urlShortenerProblem,
  rateLimiterProblem,
  notificationSystemProblem,
  whatsappChatProblem,
  fileStorageProblem,
  newsFeedProblem,
  instagramProblem,
  youtubeProblem,
  rideHailingProblem,
  foodDeliveryProblem,
  ticketBookingProblem,
  flashSaleProblem,
  paymentSystemProblem,
  ecommerceOrdersProblem,
  searchAutocompleteProblem,
  webCrawlerProblem,
  jobSchedulerProblem,
  distributedCacheProblem,
  messageQueueProblem,
  collaborativeEditorProblem,
  leaderboardProblem,
  webhookDeliveryProblem,
  metricsLoggingProblem,
]);

export const LLD_PROBLEMS = Object.freeze([
  parkingLotProblem,
  elevatorProblem,
  vendingMachineProblem,
  libraryManagementProblem,
  movieSeatBookingProblem,
]);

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
