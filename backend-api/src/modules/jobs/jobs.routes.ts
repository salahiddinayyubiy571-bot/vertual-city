import { Router } from 'express';
import { assertDocId, assertIdempotencyKey } from '../../shared/validators/common.js';
import { createRateLimiter } from '../security/rateLimit.js';
import { completePlayerShift, listActiveJobs } from './jobs.service.js';

export const jobsRouter = Router();
const shiftLimiter = createRateLimiter(10, 60_000);

jobsRouter.get('/', async (_req, res, next) => {
  try {
    const jobs = await listActiveJobs();
    res.json({ items: jobs });
  } catch (err) {
    next(err);
  }
});

jobsRouter.post('/complete-shift', shiftLimiter, async (req, res, next) => {
  try {
    const idempotencyKey = assertIdempotencyKey(req.header('Idempotency-Key'));
    const jobId = assertDocId(req.body?.jobId, 'jobId');
    const result = await completePlayerShift({
      uid: req.user!.uid,
      jobId,
      idempotencyKey,
    });
    res.status(result.replayed ? 200 : 201).json(result);
  } catch (err) {
    next(err);
  }
});
