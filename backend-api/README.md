# Virtual City Life (Namangan) — Backend API

Cloud Run'ga tayyor, yengil Node.js (Express + TypeScript) + Firebase (Auth + Firestore) backend.

## API Yo'llari

| Method | Path | Himoya | Vazifa |
|---|---|---|---|
| `GET` | `/health` | Ochiq | Server holati (Cloud Run health check) |
| `GET` | `/api/players/me` | Bearer Token | Shaxsiy profilni olish |
| `POST` | `/api/players/init` | Bearer Token | Birinchi profil va bank hisobini yaratish (`withdrawableBalance: 0`) |
| `PATCH` | `/api/players/me` | Bearer Token | Faqat ismni yangilash (balansga yozish taqiqlangan) |
| `GET` | `/api/bank/account` | Bearer Token | Bank hisob balansi |
| `GET` | `/api/bank/ledger` | Bearer Token | O'zgarmas Double-Entry tarixi (`limit` max 50) |
| `POST` | `/api/bank/transfer` | Bearer Token + `Idempotency-Key` | Atomar P2P o'tkazma + soliq (`treasury_namangan`) |
| `GET` | `/api/jobs` | Bearer Token | Faol kasblar ro'yxati (`real` / `bot`) |
| `POST` | `/api/jobs/complete-shift` | Bearer Token + `Idempotency-Key` | `real` ishchi smenasini yakunlash, cooldown va soliq |
| `GET` | `/api/businesses/mine` | Bearer Token | O'yinchining bizneslari |
| `POST` | `/api/businesses` | Bearer Token | Egasi tasdiqlangan mulkda biznes ochish |
| `POST` | `/api/trades` | Bearer Token | P2P savdo ochish |
| `PATCH` | `/api/trades/:tradeId/offer` | Bearer Token | Taklifni o'zgartirish (2-tomon tasdig'i avtomatik bekor) |
| `POST` | `/api/npc-ai/talk` | Bearer Token | Server-side Gemini NPC AI proxy (xavfsiz fallback bilan) |
| `GET` | `/api/admin/economy-summary` | `role: admin` | Shahar g'azna balansi |

## Muhit o'zgaruvchilari
`.env.example` fayliga qarang. Hech qachon `.env` yoki kalitlarni GitHub'ga yuklamang.
