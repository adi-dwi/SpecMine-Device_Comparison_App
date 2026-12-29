// Counts hits per key within a time window, in this process only.
const createHitCounter = ({ windowMs, maxKeys = 10_000 }) => {
  const buckets = new Map();
  let lastCleanupAt = 0;

  const removeExpired = (now) => {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
    lastCleanupAt = now;
  };

  const removeEarliest = () => {
    let earliestKey;
    let earliestResetAt = Infinity;
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt < earliestResetAt) {
        earliestKey = key;
        earliestResetAt = bucket.resetAt;
      }
    }
    if (earliestKey !== undefined) buckets.delete(earliestKey);
  };

  const hit = (key) => {
    const now = Date.now();
    if (now - lastCleanupAt >= windowMs) removeExpired(now);

    let bucket = buckets.get(key);
    if (!bucket && buckets.size >= maxKeys) {
      removeExpired(now);
      if (buckets.size >= maxKeys) removeEarliest();
    }
    if (!bucket || bucket.resetAt <= now) bucket = { count: 0, resetAt: now + windowMs };

    bucket.count += 1;
    buckets.set(key, bucket);
    return { count: bucket.count, resetAt: bucket.resetAt, retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000) };
  };

  return { hit, clear: (key) => buckets.delete(key) };
};

export { createHitCounter };
