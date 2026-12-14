import express from 'express';
import OpenAI from 'openai';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, 'public');
const indexFile = path.join(publicDir, 'index.html');
const app = express();
const BUILD_ID = 'goldpilot-web-2026-12-14-r2';

app.disable('x-powered-by');
app.use(express.json({ limit: '12mb' }));

// Explicit health/status routes make deployment diagnosis unambiguous.
app.get('/healthz', (_req, res) => {
  res.status(200).json({ ok: true, service: 'goldpilot', build: BUILD_ID });
});

app.get('/api/status', (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'goldpilot',
    build: BUILD_ID,
    aiConfigured: Boolean(process.env.OPENAI_API_KEY),
    model: process.env.OPENAI_MODEL || 'gpt-6.3-astra',
    quoteConfigured: false
  });
});

// Serve the app shell explicitly instead of relying on static index resolution.
app.get('/', (_req, res) => {
  if (!fs.existsSync(indexFile)) {
    return res.status(500).send('GoldPilot deployment error: public/index.html is missing.');
  }
  return res.sendFile(indexFile);
});

app.use(express.static(publicDir, { index: 'index.html' }));

app.post('/api/analyze', async (req, res) => {
  try {
    const { image, timeframe, mode = 'quick' } = req.body || {};
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ error: 'کلید هوش مصنوعی روی سرور تنظیم نشده است؛ تحلیل آنلاین فعال نیست.' });
    }
    if (typeof image !== 'string' || !/^data:image\/(png|jpeg|webp);base64,/.test(image)) {
      return res.status(400).json({ error: 'تصویر معتبر ارسال نشده است. لطفاً PNG، JPG یا WebP انتخاب کن.' });
    }
    if (!['M15', 'M5', 'M1'].includes(timeframe)) {
      return res.status(400).json({ error: 'بازه زمانی نامعتبر است.' });
    }

    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const detail = mode === 'pro' ? 'تحلیل آموزشی دقیق و مرحله‌به‌مرحله' : 'تحلیل سریع و خلاصه';
    const prompt = `تو دستیار آموزشی تحلیل نمودار طلا (XAUUSD) هستی. این تصویر تایم‌فریم ${timeframe} است. نوع پاسخ: ${detail}.\n\nقواعد: فقط اطلاعات قابل مشاهده را بیان کن؛ قیمت، اندیکاتور، سطح یا الگوی نامشخص را حدس نزن. اگر محور قیمت یا نوشته‌ها خوانا نیستند صریح بگو. تصویر ثابت است و داده زنده یا کندل‌های آینده در دسترس نیست. از یک تصویر به‌تنهایی دستور قطعی خرید یا فروش صادر نکن. در M15 فقط زمینه، روند و نواحی احتمالی را بررسی کن؛ در M5 ستاپ و تأییدهای قابل مشاهده؛ در M1 ساختار خرد، BOS و انگالفینگ قابل مشاهده را بررسی کن. در پایان یکی از وضعیت‌های «قابل بررسی در مرحله بعد»، «انتظار»، یا «تصویر ناکافی» را انتخاب کن. این خروجی توصیه مالی نیست. پاسخ فارسی با قالب: ۱) کیفیت تصویر ۲) مشاهدات قابل اتکا ۳) تحلیل تایم‌فریم ۴) موارد تأییدنشده ۵) نتیجه مرحله و شرط لازم برای ادامه.`;

    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || 'gpt-6.3-astra',
      input: [{
        role: 'user',
        content: [
          { type: 'input_text', text: prompt },
          { type: 'input_image', image_url: image, detail: 'high' }
        ]
      }]
    });
    return res.json({ analysis: response.output_text || 'پاسخ متنی از مدل دریافت نشد.' });
  } catch (err) {
    console.error('AI analysis error:', err?.message || err);
    return res.status(500).json({ error: 'ارتباط با سرویس تحلیل ناموفق بود. تنظیمات کلید، مدل و دسترسی API را بررسی کن.' });
  }
});

app.use((req, res) => {
  res.status(404).json({ error: 'مسیر پیدا نشد.', path: req.path, build: BUILD_ID });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, '0.0.0.0', () => {
  console.log(`GoldPilot ${BUILD_ID} running on port ${port}`);
  console.log(`Public directory: ${publicDir}; index exists: ${fs.existsSync(indexFile)}`);
});
