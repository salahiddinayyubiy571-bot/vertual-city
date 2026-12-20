import { Router } from 'express';
import { firestoreDb } from '../../config/firebase.js';
import { requireRole } from '../../shared/middleware/auth.js';
import { TREASURY_ACCOUNT_ID } from '../economy/economy.service.js';

export const adminRouter = Router();

// Barcha admin yo'llari faqat Firebase Custom Claim role='admin' uchun ochiq
adminRouter.use(requireRole('admin'));

adminRouter.get('/economy-summary', async (_req, res, next) => {
  try {
    const treasurySnap = await firestoreDb.collection('accounts').doc(TREASURY_ACCOUNT_ID).get();
    const treasuryBalance = treasurySnap.exists
      ? (treasurySnap.data() as { balance?: number }).balance ?? 0
      : 0;
    res.json({ treasuryAccountId: TREASURY_ACCOUNT_ID, treasuryBalance });
  } catch (err) {
    next(err);
  }
});
