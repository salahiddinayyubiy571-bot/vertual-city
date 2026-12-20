import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { firestoreDb } from '../../config/firebase.js';
import { AppError } from '../../shared/errors/AppError.js';
import type { BusinessDoc } from '../../shared/types/economy.js';
import { assertDocId, assertNonEmptyString, assertPositiveInt } from '../../shared/validators/common.js';
import { DEFAULT_TAX_RATE_PERCENT } from '../economy/economy.service.js';

export const businessRouter = Router();

businessRouter.get('/mine', async (req, res, next) => {
  try {
    const snap = await firestoreDb
      .collection('businesses')
      .where('ownerId', '==', req.user!.uid)
      .limit(20)
      .get();
    res.json({ items: snap.docs.map((d) => d.data() as BusinessDoc) });
  } catch (err) {
    next(err);
  }
});

businessRouter.post('/', async (req, res, next) => {
  try {
    const uid = req.user!.uid;
    const propertyId = assertDocId(req.body?.propertyId, 'propertyId');
    const typeCode = assertNonEmptyString(req.body?.typeCode, 'typeCode', 40);
    const workerSlots = assertPositiveInt(req.body?.workerSlots ?? 2, 'workerSlots', 20);

    const propertyRef = firestoreDb.collection('properties').doc(propertyId);
    const businessId = randomUUID();
    const businessRef = firestoreDb.collection('businesses').doc(businessId);

    const created = await firestoreDb.runTransaction(async (tx) => {
      const propSnap = await tx.get(propertyRef);
      if (!propSnap.exists) {
        throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property not found');
      }
      const prop = propSnap.data() as { ownerId?: string };
      if (prop.ownerId !== uid) {
        throw new AppError(403, 'NOT_PROPERTY_OWNER', 'You must own this property to open a business');
      }

      const now = Date.now();
      const business: BusinessDoc = {
        businessId,
        ownerId: uid,
        propertyId,
        accountId: `biz_${businessId}`,
        typeCode,
        status: 'active',
        workerSlots,
        botWorkers: 0,
        realWorkers: 0,
        taxRate: DEFAULT_TAX_RATE_PERCENT,
        lastTickAt: now,
      };
      tx.set(businessRef, business);
      return business;
    });

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});
