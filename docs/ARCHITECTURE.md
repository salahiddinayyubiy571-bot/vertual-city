# Virtual City Life (Namangan) — Texnik Arxitektura

**Repository:** `salahiddinayyubiy571-bot/life-city` (Private)  
**Rejim:** Low-Spec / Bepul-ustuvor MVP  
**Platformalar:** Windows PC, Android, iOS (yagona UE5 loyiha)

---

## 1. Yagona Iqtisodiyot va Server Aloqasi (REST + UE5)

Uchala platforma **bitta umumiy dunyo va yagona iqtisodiyotga** ulanadi. Har bir o'yinchi akkaunti qurilmaga emas, Firebase UID'ga bog'lanadi (cross-play + cross-progression).

```text
  [Windows PC]   [Android]   [iOS]     (Yagona UE5 Client)
       |             |         |
       +------+------+---------+
              |
              +---> HTTPS REST API (JWT Token) ---> [backend-api (Node.js/TS)]
              |     (profil, bank, xarid, maosh,     - Cloud Run'ga tayyor
              |      soliq, biznes, P2P savdo,       - Anti-cheat + Idempotency
              |      Gemini NPC AI proxy)            - Firebase Admin SDK
              |                                            |
              |                                            v
              |                                   [Firebase Auth + Firestore]
              |                                   (yagona doimiy baza, RULES yopiq)
              |
              +---> UDP / Real-vaqt ---> [UE5 Dedicated Server (Shards)]
                    (harakat, transport,  (Namangan tumanlari bo'yicha;
                     animatsiya, zona)     ichki REST orqali backendga murojaat)
```

### Vazifalar taqsimoti
- **REST API (`backend-api`):** Barcha doimiy ma'lumotlar — auth, profil, bank, soliq, biznes, kasblar (`Bot vs. Real Ishchi`), uy-joy, transport egaligi, inventar, P2P savdo, Gemini API NPC proxy.
- **UE5 Dedicated Server:** Faqat real-vaqt 3D simulyatsiya — o'yinchi harakati, transport fizikasi, yaqin atrofdagi ko'rinish (interest management). Moliyaviy amallarni o'zi hal qilmaydi, faqat tasdiqlangan hodisani `backend-api`ga uzatadi.
- **Tumanlararo kengayish (Sharding):** Namangan tumanlari yuklama oshganda alohida shardlarga bo'linadi; `multiplayer-sync` moduli o'yinchini mos serverga yo'naltiradi.

---

## 2. Monorepo Papkalar Tuzilishi

```text
life-city/
├── ue5-client/         # Yagona UE5 loyiha (PC/Android/iOS)
│   ├── Config/         # Platforma profillari
│   ├── Content/        # Maps/Namangan, Characters, Vehicles, Buildings, UI, Audio, Data
│   ├── Plugins/        # VCLCore, VCLNetwork, VCLEconomy, VCLVehicles, VCLNPC, VCLUI
│   └── Source/         # VirtualCityLife C++ yadro
├── backend-api/        # Node.js (Express/TS) modulli monolit
│   ├── src/config/     # Muhit va Firebase/Gemini sozlamalari
│   ├── src/shared/     # errors, middleware, types, utils, validators
│   └── src/modules/    # 15 modul (auth, players, economy, bank, business, jobs,
│                       #   properties, vehicles, inventory, trade, social,
│                       #   npc-ai, multiplayer-sync, admin, security)
├── firebase/           # rules/firestore.rules, indexes/, SCHEMA.md, emulators/
├── blender-assets/     # osm-data/namangan, source/, exports/ (fbx, lod), scripts/
└── docs/               # ARCHITECTURE.md, adr/, api/, economy/, gdd/
```

---

## 3. Bepul Stek Chegaralari va Cheklovlar

| Texnologiya | Bepul tarif / litsenziya | Asosiy chegara va e'tibor nuqtasi |
|---|---|---|
| **GitHub Free (Private)** | Cheksiz private repo; Git LFS: **10 GiB saqlash + 10 GiB/oy trafik** (2 GB/fayl) | Katta `.uasset`/`.blend` fayllar tez to'ldiradi; versiya soni va teksturalarni ixcham tutish shart |
| **Firebase Spark** | Auth, Crashlytics, FCM va boshlang'ich Firestore bepul kvotasi | Yuqori o'qish/yozish tezda limitga uriladi: butun sonli balans, `limit(20)`, `get()`siz rules, Custom Claim |
| **Cloud Run Starter** | Past trafikda oyma-oy bepul so'rov/CPU kvotasi | Sovuq start (cold start) mumkin; *UE5 Dedicated Server bu bepul kvotaga kirmaydi* (keyinchalik pullik VPS/VM kerak) |
| **Blender + OSM** | **100% bepul (Open Source)** | Namangan OpenStreetMap xom geometriyasini to'g'ridan-to'g'ri mobilga qo'yib bo'lmaydi; LOD va optimizatsiya shart |
| **Unreal Engine 5** | **$1,000,000** gacha yalpi daromad — **0% royalti** (so'ng 5%; EGS dasturida 3.5%) | PC'da kuchli, ammo Android/iOS'da Nanite/Lumen'siz mobil profil va kichik RAM byudjeti shart |

*Muhim eslatma:* `GEMINI_API_KEY` va Firebase Admin kalitlari hech qachon mijoz ilovaga (PC/Android/iOS) yoki GitHub'ga joylashtirilmaydi.

---

## 4. Server-Authoritative Anti-Cheat Qoidalari

1. **Mijozga ishonmaslik:** UE5 mijozidan kelgan balans, narx, maosh, daromad yoki egalik qiymatlari rad etiladi — ular faqat serverda hisoblanadi.
2. **Yopiq Firestore qoidalari:** `firebase/rules/firestore.rules` barcha moliyaviy va egalik kolleksiyalariga (`players`, `accounts`, `ledger_entries`, `properties`, `businesses`, `vehicles`, `trades`) mijoz yozishini to'liq bloklaydi (`allow write: if false`).
3. **Atomar tranzaksiya + `idempotencyKey`:** Har bir xarid, P2P o'tkazma va maosh to'lovi Firestore tranzaksiyasida bajariladi va noyob `idempotencyKey` bilan takroriy yechilishdan himoyalanadi.
4. **O'zgarmas Double-Entry Ledger:** Har bir pul o'zgarishi `ledger_entries` kolleksiyasiga manfiy/musbat yozuv bo'lib tushadi (`audit_logs` bilan birga).
5. **P2P savdo va Bot vs. Real Ishchi:**
   - Savdoda bir tomon taklifni o'zgartirsa, ikkinchi tomon tasdig'i avtomatik bekor bo'ladi.
   - `jobs` va `businesses` modullarida `workerType` (`real` / `bot`) farqlanib, soxta ish/smena vaqtini server tekshiradi.
6. **Xavfsiz AI NPC:** Gemini API Function Calling orqali taklif etilgan amallar bevosita pul bermaydi — faqat server ruxsat bergan ro'yxatdan o'tadi.

---

## 5. `withdrawableBalance` Zaxira Maydoni

- **Hozirgi holat:** Real pulga chiqarish (cash-out / payout) tizimi **ishlab chiqilmagan va o'chirilgan**.
- **Sxema tayyorgarligi:** `players/{uid}` hujjatida `withdrawableBalance: 0` (butun son, server-only) **faqat zaxira maydon** sifatida saqlanadi.
- **Xavfsizlik:** Mijoz ilova bu maydonni o'zgartira olmaydi; oddiy o'yin balansi (`cashBalance`, `bankBalance`) bilan aralashtirilmaydi.
- **Kelajak sharti:** Haqiqiy pulga chiqarish yoqilishi uchun alohida huquqiy tekshiruv, KYC, soliq va alohida to'lov shlyuzi tasdig'i talab etiladi.

---

## 6. Keyingi bosqich (Tasdiq kutilmoqda)

1. `backend-api` uchun yengil boshlang'ich TypeScript tiplar va server-authoritative `auth` / `security` qoidalari (maksimum 2–3 fayl).
2. `economy` + `bank` (atomar o'tkazma va soliq) hamda `jobs` (`Bot vs. Real Ishchi`) modullari.
