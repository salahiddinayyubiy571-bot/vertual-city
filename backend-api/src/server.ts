import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { adminRouter } from './modules/admin/admin.routes.js';
import { bankRouter } from './modules/bank/bank.routes.js';
import { businessRouter } from './modules/business/business.routes.js';
import { jobsRouter } from './modules/jobs/jobs.routes.js';
import { npcAiRouter } from './modules/npc-ai/npcAi.routes.js';
import { playersRouter } from './modules/players/players.routes.js';
import { createRateLimiter } from './modules/security/rateLimit.js';
import { tradeRouter } from './modules/trade/trade.routes.js';
import { AppError } from './shared/errors/AppError.js';
import { requireAuth } from './shared/middleware/auth.js';

const app = express();

const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // UE5 native mijozlarda Origin bo'lmasligi mumkin
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new AppError(403, 'CORS_DENIED', 'Origin not allowed'));
    },
  })
);

app.use(express.json({ limit: '64kb' }));

// Asosiy xavfsizlik sarlavhalari
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// Sog'liq tekshiruvi (Cloud Run uchun)
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'virtual-city-life-backend' });
});

// Barcha himoyalangan API yo'llari
const apiLimiter = createRateLimiter(120, 60_000);
app.use('/api', requireAuth, apiLimiter);
app.use('/api/players', playersRouter);
app.use('/api/bank', bankRouter);
app.use('/api/jobs', jobsRouter);
app.use('/api/businesses', businessRouter);
app.use('/api/trades', tradeRouter);
app.use('/api/npc-ai', npcAiRouter);
app.use('/api/admin', adminRouter);

// Noma'lum yo'llar
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Markazlashgan xato qayta ishlagich (ichki stack trace mijozga oshkor qilinmaydi)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message, code: err.code });
    return;
  }
  console.error('Unhandled API error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

const port = Number(process.env.PORT ?? 8080);
app.listen(port, '0.0.0.0', () => {
  console.log(`Virtual City Life backend listening on port ${port}`);
});
