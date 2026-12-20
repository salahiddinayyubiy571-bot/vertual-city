# Virtual City Life (Namangan) — Texnik Arxitektura Hujjati

**Rol:** Chief Architect  
**Repository:** `virtual-city-life` (Private GitHub Monorepo)  
**Platformalar:** Windows PC, Android, iOS (yagona Unreal Engine 5 loyiha)  
**Holat:** 1-bosqich — Papkalar tuzilishi va boshlang'ich arxitektura hujjati (hali kod yozilmagan).

---

## 1. Loyiha haqida qisqacha

**Virtual City Life (Namangan)** — real hayotga yaqin, ochiq dunyoli, ko'p o'yinchili (Life-RP & Economy Simulator) loyiha. O'yinchilar Namangan shahri asosidagi virtual dunyoda yashaydi, ishlaydi, biznes yuritadi, uy va transportga ega bo'ladi, muloqot qiladi va aqlli NPC personajlar bilan hamkorlik qiladi.

---

## 2. Tanlangan texnologiyalar to'plami

| Qatlam | Texnologiya | Sababi / Bepul ustuvorlik |
|---|---|---|
| **O'yin dvijogi** | Unreal Engine 5 (C++ / Blueprint) | PC, Android va iOS uchun yagona loyiha, World Partition, Dedicated Server |
| **3D & Xarita manbasi** | Blender + OpenStreetMap (Namangan) | Bepul (Open Source) modellashtirish, real Namangan yo'l va binolar asosini olish |
| **Backend API** | Node.js (Express / TypeScript) | Cloud Run'ga tayyor, tezkor REST API, modulli monolit tuzilma |
| **Auth & Ma'lumotlar bazasi** | Firebase (Authentication + Firestore) | Spark bepul tarifda tez start, kross-platforma akkaunt va hujjatli baza |
| **AI NPC** | Gemini API (Function Calling bilan) | Faqat Backend API orqali chaqiriladi (API kalit mijozga aslo berilmaydi) |
| **Versiya nazorati** | GitHub Free (Private monorepo) | Kod va hujjatlar uchun; katta binary assetlar uchun Git LFS limiti (10 GiB bepul) doirasida nazorat |

---

## 3. Yuqori darajali tizim arxitekturasi

```text
+-----------------------------------------------------------------------+
|                     UE5 CLIENT (PC / Android / iOS)                   |
|        (Blender + OpenStreetMap Namangan, CommonUI, Enhanced Input)   |
+-------------------+-------------------------------+-------------------+
                    |                               |
       (HTTPS REST / Auth Token)         (Real-vaqt o'yin harakati /
                    |                     transport sinxronizatsiyasi)
                    v                               v
+-----------------------------------+   +-------------------------------+
|    BACKEND API (Node.js / TS)     |   |  UE5 DEDICATED / SHARD LAYER  |
|  Cloud Run'ga tayyor Modulli API  |<->| (Hudud/Tuman bo'yicha sharding|
|  - Auth & Security (Anti-Cheat)   |   |  — yuklamaga qarab kengayadi) |
|  - Economy, Bank, Soliq, Ledger   |   +-------------------------------+
|  - Bot vs. Real Ishchi mantiqi    |
|  - NPC AI Proxy (Gemini API)      |
+---------+----------------+--------+
          |                |
          v                v
+------------------+   +--------------------+
|     Firebase     |   |     Gemini API     |
| Auth + Firestore |   | (Function Calling, |
|  (Tranzaksiya +  |   |  faqat server-side)|
|  idempotencyKey) |   +--------------------+
+------------------+
```

---

## 4. Monorepo papkalar tuzilishi

```text
virtual-city-life/
├── ue5-client/                  # Yagona Unreal Engine 5 loyihasi (PC, Android, iOS)
│   ├── Config/                  # Engine va platforma profillari (Windows / Android / iOS)
│   ├── Content/                 # Maps/Namangan, Characters, Vehicles, Buildings, UI, Audio, VFX, Data
│   ├── Plugins/                 # Modulli C++ plaginlar (VCLCore, VCLNetwork, VCLEconomy, VCLVehicles, VCLNPC, VCLUI)
│   └── Source/VirtualCityLife/  # Asosiy UE5 C++ modul va target fayllari
├── backend-api/                 # Node.js (Express/TypeScript) — Cloud Run'ga tayyor modulli monolit
│   ├── src/
│   │   ├── config/              # Muhit o'zgaruvchilari va Firebase/Gemini konfiguratsiyasi
│   │   ├── shared/              # middleware, types, utils, errors, validators
│   │   └── modules/             # 15 ta ajratilgan biznes/o'yin moduli
│   └── tests/                   # Unit va integratsiya testlari (anti-cheat, tranzaksiya)
├── firebase/                    # Firebase konfiguratsiyasi (Auth + Firestore)
│   ├── rules/                   # Firestore xavfsizlik qoidalari (mijozdan balans yozishni bloklash)
│   ├── indexes/                 # Murakkab so'rovlar uchun Firestore indekslari
│   └── emulators/               # Lokal sinov uchun Firebase Emulator sozlamalari
├── blender-assets/              # 3D modellar va Namangan xarita manbalari
│   ├── osm-data/namangan/       # OpenStreetMap xom ma'lumotlari
│   ├── source/                  # buildings, vehicles, characters, props, textures (.blend)
│   ├── exports/                 # fbx, lod (UE5 ga import uchun optimallashtirilgan)
│   └── scripts/                 # Blender avtomatik eksport skriptlari
└── docs/                        # Texnik va o'yin dizayni hujjatlari
    ├── ARCHITECTURE.md          # Ushbu asosiy arxitektura hujjati
    ├── api/                     # REST endpoint spetsifikatsiyalari
    ├── economy/                 # Iqtisodiyot balansi, soliq va Bot vs. Real Ishchi qoidalari
    ├── gdd/                     # Game Design Document (Namangan tumanlari, kasblar, bizneslar)
    └── adr/                     # Architecture Decision Records (muhim qarorlar tarixi)
```

---

## 5. `/backend-api/src/modules` — 15 ta modul taqsimoti

| # | Modul | Asosiy mas'uliyat |
|---|---|---|
| 1 | `auth` | Firebase Auth tokenini tekshirish, sessiya va foydalanuvchi rollari (`player`, `moderator`, `admin`) |
| 2 | `players` | O'yinchi profili, personaj ko'rinishi, cross-progression, `withdrawableBalance` **(faqat zaxira maydon)** |
| 3 | `economy` | Umumiy iqtisodiy qoidalar, soliq stavkalari, pul kirimi/chiqimi (faucet/sink), o'zgarmas ledger |
| 4 | `bank` | Naqd/karta balans, P2P o'tkazma, depozit/kredit, Firestore atomar tranzaksiya + `idempotencyKey` |
| 5 | `business` | Shaxsiy biznes ochish, zaxira/ombor, narx, soliq hisobi, kundalik foyda/zarar |
| 6 | `jobs` | Kasblar, smena/vazifalar, maosh to'lash, **Bot vs. Real Ishchi** mantiqi |
| 7 | `properties` | Namangan uy/kvartira/do'kon sotib olish, ijaraga olish, kommunal to'lovlar |
| 8 | `vehicles` | Avtomobil va transport egaligi, yoqilg'i, shikastlanish/ta'mirlash, garaj |
| 9 | `inventory` | Kiyimlar, buyumlar, resurslar va slot/egalik boshqaruvi |
| 10 | `trade` | O'yinchilar o'rtasida ikki tomonlama tasdiqlanadigan xavfsiz savdo |
| 11 | `social` | Do'stlar, jamoalar, chat, bloklash/shikoyat (report), shahar tadbirlari |
| 12 | `npc-ai` | Gemini API server-side proxy (Function Calling), NPC xotira, token limiti va kesh |
| 13 | `multiplayer-sync` | Shard/tuman yo'naltirish, heartbeat, sessiya qulfi (bir vaqtda 2 qurilma nazorati), versiya mosligi |
| 14 | `admin` | Moderatsiya, iqtisodiy monitoring, ban/unban, audit loglar |
| 15 | `security` | Server-authoritative anti-cheat tekshiruvlar, rate limiting, `idempotencyKey`, shubhali oqimlar filtri |

---

## 6. Muhim arxitektura va xavfsizlik tamoyillari

1. **Server-Authoritative Iqtisodiyot:** Balans, xarid, maosh, soliq, ijara va savdo amallari **faqat `backend-api`** tomonidan tasdiqlanadi. UE5 mijozidan kelgan balans qiymatlariga hech qachon ishonilmaydi.
2. **Firestore himoyasi:** Mijoz ilovalari Firestore'dagi moliyaviy hujjatlarga to'g'ridan-to'g'ri yozishi `firebase/rules` orqali bloklanadi; barcha yozishlar `backend-api` (Firebase Admin SDK) orqali bajariladi.
3. **Takroriy tranzaksiyaga qarshi himoya:** Har bir moliyaviy so'rovda noyob `idempotencyKey` ishlatiladi va Firestore atomar tranzaksiyasida tekshiriladi.
4. **AI xavfsizligi:** `GEMINI_API_KEY` faqat `backend-api` muhit o'zgaruvchilarida saqlanadi. Gemini Function Calling orqali taklif qilingan harakatlar faqat ruxsat etilgan ro'yxat bo'yicha server tekshiruvidan o'tadi.
5. **Zaxira maydon (`withdrawableBalance`):** Real pulga chiqarish tizimi hozirgi bosqichda **amalga oshirilmaydi** — ma'lumotlar modelida faqat zaxira maydon sifatida saqlanadi.
6. **Kengaytirish (Sharding):** Namangan shahri kelajakda mantiqiy tuman/shardlarga bo'linadi; o'yinchilar `multiplayer-sync` orqali mos shardga yo'naltiriladi, iqtisodiyot va profil esa yagona Firestore bazasida qoladi.

---

## 7. Bepul tarif doirasidagi muhim cheklovlar (Eslatma)

- **Firebase Spark:** Auth va boshlang'ich Firestore prototipi uchun bepul; ammo ko'p o'yinchili real hayotda Firestore o'qish/yozish limitlarini tejash (kesh, batch, faqat kerakli maydonlarni yangilash) zarur.
- **GitHub Free (Git LFS):** Oyiga **10 GiB saqlash** va **10 GiB yuklab olish** bepul limiti mavjud (`2 GB` / fayl). Katta `.uasset`/`.blend` fayllarni optimallashtirib borish kerak.
- **Cloud Run Starter / Bepul kvota:** `backend-api` konteynerini past trafikda arzon/bepul kvotada ishlatish mumkin; biroq **UE5 Dedicated Game Server** doimiy ishlaganda alohida pullik server resursi talab qiladi.
- **Blender + OpenStreetMap:** Namangan OSM ma'lumotlarini to'g'ridan-to'g'ri mobilga import qilib bo'lmaydi — polygon sonini kamaytirish, LOD va tekstura optimizatsiyasi majburiy.

---

## 8. Keyingi bosqichlar (Tasdiq kutilmoqda)

1. `firebase/` ichida Firestore kolleksiya sxemasi va `firestore.rules` (mijoz yozishini bloklash).
2. `backend-api/` boshlang'ich TypeScript/Express skeleti va `auth` + `players` + `security` modullari.
3. `economy`, `bank` va `jobs` (Bot vs. Real Ishchi mantiqi + `withdrawableBalance` zaxira maydoni).
