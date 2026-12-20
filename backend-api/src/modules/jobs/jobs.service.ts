import { randomUUID } from 'node:crypto';
import { firestoreDb } from '../../config/firebase.js';
import { AppError } from '../../shared/errors/AppError.js';
import type { AccountDoc, JobDoc, LedgerEntryDoc } from '../../shared/types/economy.js';
import { calculateTaxSplit, TREASURY_ACCOUNT_ID } from '../economy/economy.service.js';

export interface ShiftPayoutResult {
  txId: string;
  jobId: string;
  workerType: 'real' | 'bot';
  gross: number;
  tax: number;
  net: number;
  newBalance: number;
  replayed: boolean;
}

export async function listActiveJobs(): Promise<JobDoc[]> {
  const snap = await firestoreDb.collection('jobs').where('active', '==', true).limit(30).get();
  return snap.docs.map((d) => d.data() as JobDoc);
}

/**
 * Kasb smenasini yakunlash va maosh to'lash (server-authoritative).
 * Bot vs. Real Ishchi mantiqi: 'real' o'yinchilar smena vaqti va tax splitting bilan to'liq haq oladi;
 * 'bot' ish o'rinlari o'yinchi tomonidan bevosita so'ralmaydi (anti-cheat).
 */
export async function completePlayerShift(params: {
  uid: string;
  jobId: string;
  idempotencyKey: string;
}): Promise<ShiftPayoutResult> {
  const jobRef = firestoreDb.collection('jobs').doc(params.jobId);
  const playerRef = firestoreDb.collection('players').doc(params.uid);
  const accountId = `player_${params.uid}`;
  const accountRef = firestoreDb.collection('accounts').doc(accountId);
  const treasuryRef = firestoreDb.collection('accounts').doc(TREASURY_ACCOUNT_ID);
  const idemRef = firestoreDb.collection('idempotency_keys').doc(params.idempotencyKey);

  return firestoreDb.runTransaction(async (tx) => {
    const idemSnap = await tx.get(idemRef);
    if (idemSnap.exists) {
      const saved = idemSnap.data() as { uid: string; responseSnapshot: ShiftPayoutResult };
      if (saved.uid !== params.uid) {
        throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'Idempotency key belongs to another user');
      }
      return { ...saved.responseSnapshot, replayed: true };
    }

    const [jobSnap, playerSnap, accountSnap, treasurySnap] = await Promise.all([
      tx.get(jobRef),
      tx.get(playerRef),
      tx.get(accountRef),
      tx.get(treasuryRef),
    ]);

    if (!jobSnap.exists) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found');
    }
    const job = jobSnap.data() as JobDoc;
    if (!job.active) {
      throw new AppError(409, 'JOB_INACTIVE', 'Job is currently inactive');
    }
    if (job.workerType !== 'real') {
      throw new AppError(403, 'BOT_JOB_ONLY', 'This slot is reserved for bot workers');
    }
    if (!playerSnap.exists || !accountSnap.exists) {
      throw new AppError(404, 'PLAYER_NOT_FOUND', 'Player or account not found');
    }

    const player = playerSnap.data() as { lastShiftCompletedAt?: number };
    const account = accountSnap.data() as AccountDoc;
    const now = Date.now();
    const minCooldownMs = Math.max(10, job.shiftDurationSec) * 1000;

    if (player.lastShiftCompletedAt && now - player.lastShiftCompletedAt < minCooldownMs) {
      throw new AppError(429, 'SHIFT_COOLDOWN', 'Shift duration has not elapsed yet');
    }

    const { gross, tax, net } = calculateTaxSplit(job.baseSalary, job.taxRate);
    const newBalance = account.balance + net;
    const txId = randomUUID();

    tx.update(accountRef, {
      balance: newBalance,
      version: account.version + 1,
      updatedAt: now,
    });
    tx.update(playerRef, {
      bankBalance: newBalance,
      jobId: job.jobId,
      lastShiftCompletedAt: now,
      updatedAt: now,
    });

    const playerEntry: LedgerEntryDoc = {
      entryId: randomUUID(),
      txId,
      accountId,
      ownerId: params.uid,
      amount: net,
      reasonCode: 'JOB_SALARY',
      idempotencyKey: params.idempotencyKey,
      createdAt: now,
    };
    tx.set(firestoreDb.collection('ledger_entries').doc(playerEntry.entryId), playerEntry);

    if (tax > 0) {
      if (treasurySnap.exists) {
        const treasuryAcc = treasurySnap.data() as AccountDoc;
        tx.update(treasuryRef, {
          balance: treasuryAcc.balance + tax,
          version: treasuryAcc.version + 1,
          updatedAt: now,
        });
      } else {
        const treasuryAcc: AccountDoc = {
          accountId: TREASURY_ACCOUNT_ID,
          ownerId: 'system',
          ownerType: 'treasury',
          balance: tax,
          currency: 'UZS_SIM',
          version: 1,
          updatedAt: now,
        };
        tx.set(treasuryRef, treasuryAcc);
      }
      const taxEntry: LedgerEntryDoc = {
        entryId: randomUUID(),
        txId,
        accountId: TREASURY_ACCOUNT_ID,
        ownerId: 'system',
        amount: tax,
        reasonCode: 'INCOME_TAX',
        idempotencyKey: params.idempotencyKey,
        createdAt: now,
      };
      tx.set(firestoreDb.collection('ledger_entries').doc(taxEntry.entryId), taxEntry);
    }

    const result: ShiftPayoutResult = {
      txId,
      jobId: job.jobId,
      workerType: 'real',
      gross,
      tax,
      net,
      newBalance,
      replayed: false,
    };

    tx.set(idemRef, {
      uid: params.uid,
      endpoint: 'POST /api/jobs/complete-shift',
      status: 'completed',
      responseSnapshot: result,
      expiresAt: now + 24 * 60 * 60 * 1000,
    });

    return result;
  });
}
