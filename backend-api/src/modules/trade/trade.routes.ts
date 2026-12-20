import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { firestoreDb } from '../../config/firebase.js';
import { AppError } from '../../shared/errors/AppError.js';
import { assertDocId, assertPositiveInt } from '../../shared/validators/common.js';
import { createRateLimiter } from '../security/rateLimit.js';

export const tradeRouter = Router();
const tradeLimiter = createRateLimiter(15, 60_000);

interface TradeDoc {
  tradeId: string;
  participants: [string, string];
  offers: Record<string, { cash: number }>;
  confirmations: Record<string, boolean>;
  status: 'open' | 'completed' | 'cancelled';
  updatedAt: number;
}

tradeRouter.post('/', tradeLimiter, async (req, res, next) => {
  try {
    const uid = req.user!.uid;
    const targetUid = assertDocId(req.body?.targetUid, 'targetUid');
    if (uid === targetUid) {
      throw new AppError(400, 'SELF_TRADE', 'Cannot trade with yourself');
    }
    const tradeId = randomUUID();
    const trade: TradeDoc = {
      tradeId,
      participants: [uid, targetUid],
      offers: { [uid]: { cash: 0 }, [targetUid]: { cash: 0 } },
      confirmations: { [uid]: false, [targetUid]: false },
      status: 'open',
      updatedAt: Date.now(),
    };
    await firestoreDb.collection('trades').doc(tradeId).set(trade);
    res.status(201).json(trade);
  } catch (err) {
    next(err);
  }
});

/** Taklif o'zgartirilganda ikkinchi tomon tasdig'i avtomatik bekor qilinadi (anti-scam) */
tradeRouter.patch('/:tradeId/offer', tradeLimiter, async (req, res, next) => {
  try {
    const uid = req.user!.uid;
    const rawTradeId = Array.isArray(req.params.tradeId)
      ? req.params.tradeId[0]
      : req.params.tradeId;
    const tradeId = assertDocId(rawTradeId, 'tradeId');
    const cash = req.body?.cash === 0 ? 0 : assertPositiveInt(req.body?.cash, 'cash', 50_000_000);
    const ref = firestoreDb.collection('trades').doc(tradeId);

    const updated = await firestoreDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new AppError(404, 'TRADE_NOT_FOUND', 'Trade not found');
      const trade = snap.data() as TradeDoc;
      if (trade.status !== 'open') throw new AppError(409, 'TRADE_CLOSED', 'Trade is no longer open');
      if (!trade.participants.includes(uid)) throw new AppError(403, 'FORBIDDEN', 'Not a trade participant');

      const otherUid = trade.participants.find((p) => p !== uid)!;
      const nextTrade: TradeDoc = {
        ...trade,
        offers: { ...trade.offers, [uid]: { cash } },
        confirmations: { [uid]: false, [otherUid]: false },
        updatedAt: Date.now(),
      };
      tx.set(ref, nextTrade);
      return nextTrade;
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});
