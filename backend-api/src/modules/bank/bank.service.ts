import { randomUUID } from 'node:crypto';
import { firestoreDb } from '../../config/firebase.js';
import { AppError } from '../../shared/errors/AppError.js';
import type { AccountDoc, LedgerEntryDoc } from '../../shared/types/economy.js';
import {
  calculateTaxSplit,
  P2P_FEE_PERCENT,
  TREASURY_ACCOUNT_ID,
} from '../economy/economy.service.js';

export interface TransferResult {
  txId: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  fee: number;
  netReceived: number;
  newBalance: number;
  replayed: boolean;
}

export async function getPlayerAccount(uid: string): Promise<AccountDoc> {
  const accountId = `player_${uid}`;
  const snap = await firestoreDb.collection('accounts').doc(accountId).get();
  if (!snap.exists) {
    throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Bank account not found');
  }
  return snap.data() as AccountDoc;
}

export async function getLedgerHistory(uid: string, limitCount = 20): Promise<LedgerEntryDoc[]> {
  const safeLimit = Math.min(50, Math.max(1, Math.trunc(limitCount)));
  const snap = await firestoreDb
    .collection('ledger_entries')
    .where('ownerId', '==', uid)
    .orderBy('createdAt', 'desc')
    .limit(safeLimit)
    .get();
  return snap.docs.map((d) => d.data() as LedgerEntryDoc);
}

/** Atomar Double-Entry P2P o'tkazma (idempotencyKey bilan takroriy yechilishdan himoyalangan) */
export async function transferFunds(params: {
  senderUid: string;
  toAccountId: string;
  amount: number;
  reasonCode: string;
  idempotencyKey: string;
}): Promise<TransferResult> {
  const fromAccountId = `player_${params.senderUid}`;
  if (fromAccountId === params.toAccountId) {
    throw new AppError(400, 'SELF_TRANSFER', 'Cannot transfer to the same account');
  }

  const idemRef = firestoreDb.collection('idempotency_keys').doc(params.idempotencyKey);
  const fromRef = firestoreDb.collection('accounts').doc(fromAccountId);
  const toRef = firestoreDb.collection('accounts').doc(params.toAccountId);
  const treasuryRef = firestoreDb.collection('accounts').doc(TREASURY_ACCOUNT_ID);
  const playerRef = firestoreDb.collection('players').doc(params.senderUid);

  return firestoreDb.runTransaction(async (tx) => {
    const idemSnap = await tx.get(idemRef);
    if (idemSnap.exists) {
      const saved = idemSnap.data() as { uid: string; responseSnapshot: TransferResult };
      if (saved.uid !== params.senderUid) {
        throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'Idempotency key belongs to another user');
      }
      return { ...saved.responseSnapshot, replayed: true };
    }

    const [fromSnap, toSnap, treasurySnap] = await Promise.all([
      tx.get(fromRef),
      tx.get(toRef),
      tx.get(treasuryRef),
    ]);

    if (!fromSnap.exists) {
      throw new AppError(404, 'SENDER_NOT_FOUND', 'Sender account not found');
    }
    if (!toSnap.exists) {
      throw new AppError(404, 'RECIPIENT_NOT_FOUND', 'Recipient account not found');
    }

    const fromAcc = fromSnap.data() as AccountDoc;
    const toAcc = toSnap.data() as AccountDoc;
    if (fromAcc.ownerId !== params.senderUid) {
      throw new AppError(403, 'FORBIDDEN', 'Account ownership mismatch');
    }

    const { tax: fee, net: netReceived } = calculateTaxSplit(params.amount, P2P_FEE_PERCENT);
    if (fromAcc.balance < params.amount) {
      throw new AppError(409, 'INSUFFICIENT_FUNDS', 'Insufficient bank balance');
    }

    const now = Date.now();
    const txId = randomUUID();
    const newFromBalance = fromAcc.balance - params.amount;
    const newToBalance = toAcc.balance + netReceived;

    tx.update(fromRef, {
      balance: newFromBalance,
      version: fromAcc.version + 1,
      updatedAt: now,
    });
    tx.update(playerRef, {
      bankBalance: newFromBalance,
      updatedAt: now,
    });
    tx.update(toRef, {
      balance: newToBalance,
      version: toAcc.version + 1,
      updatedAt: now,
    });
    if (toAcc.ownerType === 'player') {
      tx.update(firestoreDb.collection('players').doc(toAcc.ownerId), {
        bankBalance: newToBalance,
        updatedAt: now,
      });
    }

    const entries: LedgerEntryDoc[] = [
      {
        entryId: randomUUID(),
        txId,
        accountId: fromAccountId,
        ownerId: fromAcc.ownerId,
        amount: -params.amount,
        reasonCode: params.reasonCode,
        idempotencyKey: params.idempotencyKey,
        createdAt: now,
      },
      {
        entryId: randomUUID(),
        txId,
        accountId: params.toAccountId,
        ownerId: toAcc.ownerId,
        amount: netReceived,
        reasonCode: params.reasonCode,
        idempotencyKey: params.idempotencyKey,
        createdAt: now,
      },
    ];

    if (fee > 0) {
      if (treasurySnap.exists) {
        const treasuryAcc = treasurySnap.data() as AccountDoc;
        tx.update(treasuryRef, {
          balance: treasuryAcc.balance + fee,
          version: treasuryAcc.version + 1,
          updatedAt: now,
        });
      } else {
        const treasuryAcc: AccountDoc = {
          accountId: TREASURY_ACCOUNT_ID,
          ownerId: 'system',
          ownerType: 'treasury',
          balance: fee,
          currency: 'UZS_SIM',
          version: 1,
          updatedAt: now,
        };
        tx.set(treasuryRef, treasuryAcc);
      }
      entries.push({
        entryId: randomUUID(),
        txId,
        accountId: TREASURY_ACCOUNT_ID,
        ownerId: 'system',
        amount: fee,
        reasonCode: 'P2P_FEE',
        idempotencyKey: params.idempotencyKey,
        createdAt: now,
      });
    }

    for (const entry of entries) {
      tx.set(firestoreDb.collection('ledger_entries').doc(entry.entryId), entry);
    }

    const result: TransferResult = {
      txId,
      fromAccountId,
      toAccountId: params.toAccountId,
      amount: params.amount,
      fee,
      netReceived,
      newBalance: newFromBalance,
      replayed: false,
    };

    tx.set(idemRef, {
      uid: params.senderUid,
      endpoint: 'POST /api/bank/transfer',
      status: 'completed',
      responseSnapshot: result,
      expiresAt: now + 24 * 60 * 60 * 1000,
    });

    return result;
  });
}
