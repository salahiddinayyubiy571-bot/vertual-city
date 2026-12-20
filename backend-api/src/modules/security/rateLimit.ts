import type { NextFunction, Request, Response } from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

/** Oddiy xotiradagi rate limiter (qo'shimcha Redis/kutubxonasiz MVP uchun) */
export function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, Bucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.user?.uid ?? req.ip ?? 'anon';
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      // Memory leak oldini olish uchun oddiy tozalash
      if (buckets.size > 5000) {
        for (const [k, v] of buckets) {
          if (v.resetAt <= now) buckets.delete(k);
        }
      }
      next();
      return;
    }

    if (existing.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests' });
      return;
    }

    existing.count += 1;
    next();
  };
}
