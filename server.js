import express from 'express';
import OpenAI from 'openai';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '12mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/status', (_req, res) => {
  res.json({ ok: true, aiConfigured: Boolean(process.env.OPENAI_API_KEY), quoteConfigured: false });
});

app.post('/api/analyze', async (req, res) => {
  try {
    const { image, timeframe, mode = 'quick' } = req.body || {};
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ error: 'کلید هوش مصنوعی روی سرور تنظیم نشده است. تحلیل آنلاین هنوز فعال نیست.' });
    }
    if (typeof image !== 'string' || !/^data:image\/(png|jpeg|webp);base64,/.test(image)) {
      return res.status(400).json({ error: 'تصویر معتبر ارسال نشده است. لطفاً تصویر PNG، JPG یا WebP انتخاب کن.' });
    }
    if (!['M15', 'M5', 'M1'].includes(timeframe)) {
      return res.status(400).json({ error: 'بازه زمانی نامعتبر است.' });
    }
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const detail = mode === 'pro' ? 'تحلیل آموزشی دقیق و مرحله‌به‌مرحله' : 'تحلیل سریع و خلاصه';
    const prompt = `تو دستیار آموزشی تحلیل نمودار طلا (XAUUSD) هستی. این تصویر تایم‌فریم ${timeframe} است. نوع پاسخ: ${detail}.\n\nقواعد مهم: فقط اطلاعاتی را بیان کن که واقعاً از تصویر قابل مشاهده است. قیمت، اندیکاتور، سطح یا الگوی نامشخص را حدس نزن. اگر نوشته‌ها یا محور قیمت خوانا نیستند صریح بگو. این یک تصویر ثابت است و داده زنده یا کندل‌های آینده در دسترس نیست. هیچ‌وقت صرفاً بر اساس یک تصویر دستور قطعی خرید یا فروش نده. اگر مرحله M15 است فقط زمینه، روند و نواحی احتمالی را بررسی کن؛ اگر M5 است فقط ستاپ و تأییدهای قابل مشاهده را بررسی کن؛ اگر M1 است ساختار خرد، BOS و انگالفینگ قابل مشاهده را بررسی کن. در پایان حتماً یکی از وضعیت‌های «قابل بررسی در مرحله بعد»، «انتظار»، یا «تصویر ناکافی» را انتخاب کن. این خروجی توصیه مالی نیست. پاسخ فارسی با این قالب باشد: ۱) کیفیت تصویر ۲) مشاهدات قابل اتکا ۳) تحلیل تایم‌فریم ۴) موارد تأییدنشده ۵) نتیجه مرحله و شرط لازم برای ادامه.`;
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || 'gpt-6.2-sol',
      input: [{ role: 'user', content: [
        { type: 'input_text', text: prompt },
        { type: 'input_image', image_url: image, detail: 'high' }
      ] }]
    });
    res.json({ analysis: response.output_text || 'پاسخ متنی از مدل دریافت نشد.' });
  } catch (err) {
    console.error('AI analysis error:', err?.message || err);
    res.status(500).json({ error: 'ارتباط با سرویس تحلیل ناموفق بود. تنظیمات سرور و دسترسی API را بررسی کن.' });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`GoldPilot running on port ${port}`));
