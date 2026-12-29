import { createHitCounter } from "../utils/hitCounter.js";

const createRateLimit = ({
  windowMs = 60_000,
  max = 100,
  keyPrefix = "api",
  maxKeys = 10_000,
} = {}) => {
  const counter = createHitCounter({ windowMs, maxKeys });

  return (req, res, next) => {
    const { count, resetAt, retryAfterSeconds } = counter.hit(`${keyPrefix}:${req.ip}`);

    res.setHeader("RateLimit-Limit", max);
    res.setHeader("RateLimit-Remaining", Math.max(0, max - count));
    res.setHeader("RateLimit-Reset", Math.ceil(resetAt / 1000));

    if (count > max) {
      res.setHeader("Retry-After", retryAfterSeconds);
      return res.status(429).json({
        message: "Too many requests. Please try again shortly.",
        code: "RATE_LIMITED",
        requestId: req.requestId,
      });
    }

    return next();
  };
};

export { createRateLimit };
