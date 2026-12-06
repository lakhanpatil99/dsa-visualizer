/**
 * Lightweight sliding-window in-memory rate limiter for sensitive endpoints.
 * Bounds map size to avoid unbounded memory growth in long-lived instances.
 */

const globalBuckets = global.__algomania_rate_limit_buckets || new Map();
if (!global.__algomania_rate_limit_buckets) {
  global.__algomania_rate_limit_buckets = globalBuckets;
}

const MAX_BUCKETS = 5000;

/**
 * Extracts a stable client identifier from the request (user UID preferred, else IP).
 *
 * @param {object} req
 * @param {string} [uid]
 * @returns {string}
 */
export function getRateLimitClientKey(req, uid) {
  if (uid) return `uid:${uid}`;
  const forwarded = req.headers?.['x-forwarded-for'];
  const ip = typeof forwarded === 'string'
    ? forwarded.split(',')[0].trim()
    : req.socket?.remoteAddress || 'unknown';
  return `ip:${ip}`;
}

/**
 * Checks whether a request is within the allowed rate limit.
 *
 * @param {{ key: string, maxRequests: number, windowMs: number }} options
 * @returns {{ allowed: boolean, remaining: number, retryAfterSeconds: number }}
 */
export function checkRateLimit({ key, maxRequests = 20, windowMs = 60_000 }) {
  const now = Date.now();
  const windowStart = now - windowMs;

  if (globalBuckets.size >= MAX_BUCKETS && !globalBuckets.has(key)) {
    const oldestKey = globalBuckets.keys().next().value;
    if (oldestKey) globalBuckets.delete(oldestKey);
  }

  const timestamps = (globalBuckets.get(key) || []).filter((ts) => ts > windowStart);
  if (timestamps.length >= maxRequests) {
    const oldestInWindow = timestamps[0] || now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldestInWindow + windowMs - now) / 1000));
    globalBuckets.set(key, timestamps);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  timestamps.push(now);
  globalBuckets.set(key, timestamps);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function clearRateLimitBuckets() {
  globalBuckets.clear();
}

export default {
  checkRateLimit,
  getRateLimitClientKey,
  clearRateLimitBuckets,
};
