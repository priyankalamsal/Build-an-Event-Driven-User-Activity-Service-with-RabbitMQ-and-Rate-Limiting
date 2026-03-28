class SlidingWindowRateLimiterStore {
  constructor({
    windowMs = 60_000,
    maxRequests = 50,
    timeProvider = () => Date.now()
  } = {}) {
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;
    this.timeProvider = timeProvider;
    this.requestsByIp = new Map();
  }

  check(ipAddress) {
    const now = this.timeProvider();
    const windowStart = now - this.windowMs;
    const existingRequests = this.requestsByIp.get(ipAddress) || [];
    const activeRequests = existingRequests.filter(
      (timestamp) => timestamp > windowStart
    );

    if (activeRequests.length >= this.maxRequests) {
      this.requestsByIp.set(ipAddress, activeRequests);
      const retryAfterMs = activeRequests[0] + this.windowMs - now;

      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000))
      };
    }

    activeRequests.push(now);
    this.requestsByIp.set(ipAddress, activeRequests);

    return {
      allowed: true,
      remaining: this.maxRequests - activeRequests.length,
      retryAfterSeconds: 0
    };
  }
}

function createRateLimiter({
  windowMs = 60_000,
  maxRequests = 50,
  store = new SlidingWindowRateLimiterStore({ windowMs, maxRequests })
} = {}) {
  return function rateLimiter(req, res, next) {
    const ipAddress = req.ip || req.socket.remoteAddress || "unknown";
    const result = store.check(ipAddress);

    res.set("X-RateLimit-Limit", String(maxRequests));
    res.set("X-RateLimit-Remaining", String(result.remaining));

    if (!result.allowed) {
      res.set("Retry-After", String(result.retryAfterSeconds));
      return res.status(429).json({
        message: "Rate limit exceeded. Try again later.",
        retryAfter: result.retryAfterSeconds
      });
    }

    return next();
  };
}

module.exports = {
  SlidingWindowRateLimiterStore,
  createRateLimiter
};

