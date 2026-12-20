export type UserRole = 'player' | 'moderator' | 'admin';

export type AccountOwnerType = 'player' | 'business' | 'treasury';

export type WorkerType = 'real' | 'bot';

export type BusinessStatus = 'active' | 'paused' | 'closed';

/** Barcha pul qiymatlari butun son (integer) ko'rinishida saqlanadi */
export interface PlayerDoc {
  uid: string;
  name: string;
  district: string;
  jobId: string | null;
  cashBalance: number;
  bankBalance: number;
  /** Faqat zaxira maydon — real pulga chiqarish tizimi hozircha o'chirilgan */
  withdrawableBalance: number;
  reputation: number;
  updatedAt: number;
}

export interface AccountDoc {
  accountId: string;
  ownerId: string;
  ownerType: AccountOwnerType;
  balance: number;
  currency: 'UZS_SIM';
  /** Optimistik ziddiyat nazorati uchun */
  version: number;
  updatedAt: number;
}

/** O'zgarmas Double-Entry buxgalteriya yozuvi */
export interface LedgerEntryDoc {
  entryId: string;
  txId: string;
  accountId: string;
  ownerId: string;
  /** Manfiy (-) chiqim, musbat (+) kirim — butun son */
  amount: number;
  reasonCode: string;
  idempotencyKey: string;
  createdAt: number;
}

export interface JobDoc {
  jobId: string;
  title: string;
  workerType: WorkerType;
  /** Butun son */
  baseSalary: number;
  shiftDurationSec: number;
  /** 0 dan 100 gacha butun foiz yoki 0.0–1.0 oralig'i (server config bilan bir xil) */
  taxRate: number;
  active: boolean;
}

export interface BusinessDoc {
  businessId: string;
  ownerId: string;
  propertyId: string;
  accountId: string;
  typeCode: string;
  status: BusinessStatus;
  workerSlots: number;
  botWorkers: number;
  realWorkers: number;
  taxRate: number;
  lastTickAt: number;
}
