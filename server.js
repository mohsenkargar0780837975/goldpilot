import express from 'express';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });
app.use(express.static(path.join(__dirname, 'public')));
app.get('/api/status', (_req, res) => res.json({ ok: true, aiConfigured: Boolean(process.env.OPENAI_API_KEY), model: process.env.OPENAI_MODEL || 'gpt-6.3-astra' }));
app.post('/api/analyze', upload.single('chart'), async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) return res.status(503).json({ error: 'کلید هوش مصنوعی هنوز روی سرور تنظیم نشده است.' });
    if (!req.file) return res.status(400).json({ error: 'تصویر نمودار دریافت نشد.' });
    const timeframe = String(req.body.timeframe || '').toUpperCase();
    if (!['M15', 'M5', 'M1'].includes(timeframe)) return res.status(400).json({ error: 'تایم‌فریم نامعتبر است.' });
    const mime = req.file.mimetype;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) return res.status(400).json({ error: 'فرمت تصویر باید JPG، PNG یا WEBP باشد.' });
    const base64 = req.file.buffer.toString('base64');
    const prompt = `تو دستیار آموزشی تحلیل تکنیکال طلا (XAUUSD) هستی. تصویر نمودار تایم‌فریم ${timeframe} را بررسی کن. فقط اطلاعاتی را بیان کن که واقعاً از تصویر قابل مشاهده است؛ قیمت، اندیکاتور یا سطحی را جعل نکن. اگر نوشته‌ها/قیمت‌ها خوانا نیستند صریح بگو. این ابزار سیگنال قطعی یا توصیه مالی نمی‌دهد.\nبرای M15: فقط روند ساختاری، EMAها در صورت قابل مشاهده بودن، نواحی حمایت/مقاومت و وضعیت ستاپ را بررسی کن و در پایان دقیقاً مشخص کن مرحله بعدی لازم است یا انتظار.\nبرای M5: فقط در صورتی که زمینه M15 قبلاً تأیید شده باشد بررسی کامل ستاپ و تغییر ساختار را انجام بده؛ چون ممکن است زمینه قبلی در دسترس نباشد، از کاربر خلاصه تأیید M15 را بخواه و بدون آن نتیجه ورود نده.\nبرای M1: فقط در صورت وجود تأیید M15 و M5 که کاربر در متن توضیح داده، BOS و انگالفینگ و محل احتمالی ورود/حدضرر/هدف را بررسی کن؛ اگر اطلاعات لازم نیست، صریحاً عدم امکان تأیید را اعلام کن.\nپاسخ فارسی، منظم و کوتاه با بخش‌های: «آنچه می‌بینم»، «تحلیل»، «موارد نامشخص»، «نتیجه مرحله»، «قدم بعدی».`;
    const upstream = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-6.3-astra',
        input: [{ role: 'user', content: [ { type: 'input_text', text: prompt }, { type: 'input_image', image_url: `data:${mime};base64,${base64}`, detail: 'high' } ] }]
      })
    });
    const data = await upstream.json();
    if (!upstream.ok) return res.status(upstream.status).json({ error: data?.error?.message || 'ارتباط با سرویس هوش مصنوعی ناموفق بود.' });
    const output = (data.output || []).flatMap(x => x.content || []).filter(x => x.type === 'output_text').map(x => x.text).join('\n');
    res.json({ text: output || 'پاسخ متنی از سرویس دریافت نشد.' });
  } catch (e) {
    res.status(500).json({ error: 'خطای سرور هنگام تحلیل تصویر: ' + (e.message || 'نامشخص') });
  }
});
const port = Number(process.env.PORT || 3000);
app.listen(port, '0.0.0.0', () => console.log(`GoldPilot listening on ${port}`));
