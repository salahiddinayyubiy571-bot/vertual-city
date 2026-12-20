import { Router } from 'express';
import { assertDocId, assertNonEmptyString } from '../../shared/validators/common.js';
import { createRateLimiter } from '../security/rateLimit.js';

export const npcAiRouter = Router();
const npcLimiter = createRateLimiter(12, 60_000);

const ALLOWED_NPC_ACTIONS = new Set(['none', 'greet', 'suggest_job', 'show_directions']);

/**
 * Gemini API faqat server tomonida chaqiriladi (GEMINI_API_KEY mijozga berilmaydi).
 * AI hech qachon to'g'ridan-to'g'ri pul/mulk bermaydi — faqat ruxsat etilgan action qaytaradi.
 */
npcAiRouter.post('/talk', npcLimiter, async (req, res, next) => {
  try {
    const npcId = assertDocId(req.body?.npcId, 'npcId');
    const message = assertNonEmptyString(req.body?.message, 'message', 300);

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      // Kalit sozlanmagan muhitda xavfsiz deterministik javob (graceful fallback)
      res.json({
        npcId,
        reply: 'Salom! Namanganga xush kelibsiz. Hozir AI dialog xizmati sozlanmoqda.',
        action: 'greet',
        source: 'fallback',
      });
      return;
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: 'Sen Virtual City Life (Namangan) o\'yinidagi do\'stona NPC san. Faqat qisqa o\'zbekcha javob ber. Hech qachon pul yoki mulk va\'da qilma. JSON format: {"reply":"...","action":"none|greet|suggest_job|show_directions"}',
              },
            ],
          },
          contents: [{ role: 'user', parts: [{ text: message }] }],
          generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 160 },
        }),
      }
    );

    if (!response.ok) {
      res.json({
        npcId,
        reply: 'Kechirasiz, hozir biroz bandman. Keyinroq gaplashaylik.',
        action: 'none',
        source: 'fallback',
      });
      return;
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    let parsed: { reply?: unknown; action?: unknown } = {};
    try {
      parsed = JSON.parse(rawText) as { reply?: unknown; action?: unknown };
    } catch {
      parsed = {};
    }

    const reply =
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim().slice(0, 300)
        : 'Salom! Sizga qanday yordam bera olaman?';
    const action =
      typeof parsed.action === 'string' && ALLOWED_NPC_ACTIONS.has(parsed.action)
        ? parsed.action
        : 'none';

    res.json({ npcId, reply, action, source: 'gemini' });
  } catch (err) {
    next(err);
  }
});
