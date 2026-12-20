import { Router } from 'express';
import { firestoreDb } from '../../config/firebase.js';
import { AppError } from '../../shared/errors/AppError.js';
import type { AccountDoc, PlayerDoc } from '../../shared/types/economy.js';
import { assertNonEmptyString } from '../../shared/validators/common.js';

export const playersRouter = Router();

/** Profilni olish yoki birinchi kirishda xavfsiz boshlang'ich profil yaratish */
playersRouter.get('/me', async (req, res, next) => {
  try {
    const uid = req.user!.uid;
    const playerRef = firestoreDb.collection('players').doc(uid);
    const snap = await playerRef.get();
    if (!snap.exists) {
      throw new AppError(404, 'PLAYER_NOT_FOUND', 'Player profile not initialized');
    }
    res.json(snap.data() as PlayerDoc);
  } catch (err) {
    next(err);
  }
});

playersRouter.post('/init', async (req, res, next) => {
  try {
    const uid = req.user!.uid;
    const name = assertNonEmptyString(req.body?.name, 'name', 32);
    const playerRef = firestoreDb.collection('players').doc(uid);
    const accountId = `player_${uid}`;
    const accountRef = firestoreDb.collection('accounts').doc(accountId);

    const profile = await firestoreDb.runTransaction(async (tx) => {
      const existing = await tx.get(playerRef);
      if (existing.exists) {
        return existing.data() as PlayerDoc;
      }

      const now = Date.now();
      const player: PlayerDoc = {
        uid,
        name,
        district: 'namangan_markaz',
        jobId: null,
        cashBalance: 0,
        bankBalance: 0,
        withdrawableBalance: 0, // Faqat zaxira maydon — cash-out o'chirilgan
        reputation: 0,
        updatedAt: now,
      };
      const account: AccountDoc = {
        accountId,
        ownerId: uid,
        ownerType: 'player',
        balance: 0,
        currency: 'UZS_SIM',
        version: 1,
        updatedAt: now,
      };

      tx.set(playerRef, player);
      tx.set(accountRef, account);
      return player;
    });

    res.status(201).json(profile);
  } catch (err) {
    next(err);
  }
});

/** Faqat xavfsiz kosmetik maydonni yangilash — balans/withdrawableBalance o'zgartirilmaydi */
playersRouter.patch('/me', async (req, res, next) => {
  try {
    const uid = req.user!.uid;
    const name = assertNonEmptyString(req.body?.name, 'name', 32);
    const playerRef = firestoreDb.collection('players').doc(uid);
    const snap = await playerRef.get();
    if (!snap.exists) {
      throw new AppError(404, 'PLAYER_NOT_FOUND', 'Player profile not found');
    }
    const now = Date.now();
    await playerRef.update({ name, updatedAt: now });
    res.json({ uid, name, updatedAt: now });
  } catch (err) {
    next(err);
  }
});
