export function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  maxAttempts = 20,
  message = 'Too many authentication attempts. Please try again later.',
} = {}) {
  const buckets = new Map();

  function limiter(req, res, next) {
    if (process.env.DISABLE_RATE_LIMIT === 'true') {
      return next();
    }

    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const existing = buckets.get(key) || [];
    const recent = existing.filter((ts) => now - ts < windowMs);

    if (recent.length >= maxAttempts) {
      const oldest = recent[0];
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        message,
        retryAfterSeconds: retryAfterSec,
      });
    }

    recent.push(now);
    buckets.set(key, recent);
    return next();
  }

  limiter.reset = () => buckets.clear();
  return limiter;
}

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 25,
  message: 'Too many authentication attempts from this address. Please try again later.',
});
