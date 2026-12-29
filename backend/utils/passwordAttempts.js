import { createHitCounter } from "./hitCounter.js";

const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60_000;

// Limits password guesses per account, on top of the per-address limit, so
// spreading guesses over many addresses doesn't help. Each attempt counts before
// the password is checked, so parallel guesses can't slip through.
const createPasswordAttempts = ({ max = MAX_ATTEMPTS, windowMs = WINDOW_MS } = {}) => {
  const counter = createHitCounter({ windowMs });

  const start = (key, res) => {
    const { count, retryAfterSeconds } = counter.hit(key);
    if (count <= max) return;

    const minutes = Math.ceil(retryAfterSeconds / 60);
    const error = new Error(`Too many password attempts. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`);
    error.status = 429;
    error.code = "RATE_LIMITED";
    res.setHeader("Retry-After", retryAfterSeconds);
    throw error;
  };

  return { start, clear: counter.clear };
};

export { createPasswordAttempts };
