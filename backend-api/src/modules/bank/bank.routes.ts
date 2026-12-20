import { Router } from 'express';
import {
  assertDocId,
  assertIdempotencyKey,
  assertNonEmptyString,
  assertPositiveInt,
} from '../../shared/validators/common.js';
import { createRateLimiter } from '../security/rateLimit.js';
import { getLedgerHistory, getPlayerAccount, transferFunds } from './bank.service.js';

export const bankRouter = Router();
const transferLimiter = createRateLimiter(10, 60_000);

bankRouter.get('/account', async (req, res, next) => {
  try {
    const account = await getPlayerAccount(req.user!.uid);
    res.json(account);
  } catch (err) {
    next(err);
  }
});

bankRouter.get('/ledger', async (req, res, next) => {
  try {
    const limitRaw = typeof req.query.limit === 'string' ? Number(req.query.limit) : 20;
    const entries = await getLedgerHistory(req.user!.uid, Number.isFinite(limitRaw) ? limitRaw : 20);
    res.json({ items: entries });
  } catch (err) {
    next(err);
  }
});

bankRouter.post('/transfer', transferLimiter, async (req, res, next) => {
  try {
    const idempotencyKey = assertIdempotencyKey(req.header('Idempotency-Key'));
    const toAccountId = assertDocId(req.body?.toAccountId, 'toAccountId');
    const amount = assertPositiveInt(req.body?.amount, 'amount', 100_000_000);
    const reasonCode =
      typeof req.body?.reasonCode === 'string'
        ? assertNonEmptyString(req.body.reasonCode, 'reasonCode', 40)
        : 'P2P_TRANSFER';

    const result = await transferFunds({
      senderUid: req.user!.uid,
      toAccountId,
      amount,
      reasonCode,
      idempotencyKey,
    });

    res.status(result.replayed ? 200 : 201).json(result);
  } catch (err) {
    next(err);
  }
});
