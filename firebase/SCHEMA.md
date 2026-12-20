# Firestore Ma'lumotlar Sxemasi (Yengil MVP)

Barcha yozish amallari faqat `backend-api` (Firebase Admin SDK) orqali bajariladi.
Mijozlar `firestore.rules` orqali moliyaviy va egalik kolleksiyalariga yoza olmaydi.

## Kolleksiyalar

| Kolleksiya | Asosiy maydonlar | Izoh |
|---|---|---|
| `users/{uid}` | `email`, `role` (`player`/`moderator`/`admin`), `status`, `createdAt` | Akkaunt ma'lumoti |
| `players/{uid}` | `name`, `district`, `jobId`, `cashBalance`, `bankBalance`, `withdrawableBalance`, `reputation`, `updatedAt` | `withdrawableBalance` — **faqat zaxira maydon** (pul chiqarish hali yoqilmagan) |
| `accounts/{accountId}` | `ownerId`, `ownerType` (`player`/`business`/`treasury`), `balance`, `currency`, `version` | Bank hisob raqami (`version` — ziddiyat nazorati) |
| `ledger_entries/{entryId}` | `txId`, `accountId`, `ownerId`, `amount` (`+/-`), `reasonCode`, `idempotencyKey`, `createdAt` | O'zgarmas (immutable) Double-Entry tarixi |
| `jobs/{jobId}` | `title`, `baseSalary`, `shiftDurationSec`, `workerType` (`real`/`bot`), `active`, `taxRate` | **Bot vs. Real Ishchi** farqi shu maydonda saqlanadi |
| `properties/{propertyId}` | `district`, `type`, `ownerId`, `tenantId`, `price`, `rentPrice`, `status`, `rentDueAt` | Namangan uy/do'kon egaligi |
| `businesses/{businessId}` | `ownerId`, `propertyId`, `typeCode`, `accountId`, `status`, `workerSlots`, `botWorkers`, `realWorkers`, `taxRate`, `lastTickAt` | Biznes va xodimlar balansi |
| `vehicles/{vehicleId}` | `ownerId`, `modelCode`, `plate`, `fuel`, `condition`, `garageId` | Transport holati |
| `inventory/{uid}/items/{itemId}` | `itemCode`, `quantity`, `lockedInTradeId`, `updatedAt` | Shaxsiy buyumlar |
| `trades/{tradeId}` | `participants[]`, `offers`, `confirmations`, `status`, `updatedAt` | Ikki tomonlama tasdiqlanadigan P2P savdo |
| `idempotency_keys/{key}` | `uid`, `endpoint`, `status`, `responseSnapshot`, `expiresAt` | Takroriy to'lovga qarshi server-only kalit |
| `economy_config/{docId}` | `defaultTaxRate`, `p2pTransferFeeRate`, `botSalaryMultiplier`, `updatedAt` | Umumiy soliq va iqtisodiy parametrlar |
| `audit_logs/{logId}` | `actorId`, `action`, `targetId`, `meta`, `createdAt` | Server-only xavfsizlik jurnali |
| `npc_memories/{memoryId}` | `npcId`, `uid`, `summary`, `updatedAt` | Gemini API NPC qisqa xotirasi |

## Spark (Bepul) tarifini tejash qoidalari
- Barcha moliyaviy qiymatlar **butun son (`int`)** ko'rinishida saqlanadi (kasr xatolarisiz).
- `players` va `accounts` bo'yicha admin tekshiruvida `get()` o'rniga Custom Claim (`request.auth.token.role`) ishlatiladi (**0 qo'shimcha o'qish**).
- Katta ro'yxatlarda doim `limit(20)` va yuqoridagi composite indexlar ishlatiladi.
