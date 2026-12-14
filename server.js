import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, 'public');
const indexFile = path.join(publicDir, 'index.html');
const app = express();
const BUILD_ID = 'goldpilot-no-api-2026-12-14-v1';

app.disable('x-powered-by');
app.get('/healthz', (_req, res) => res.status(200).json({ok:true, service:'goldpilot', build:BUILD_ID}));
app.get('/api/status', (_req, res) => res.status(200).json({
  ok:true, service:'goldpilot', build:BUILD_ID,
  aiConfigured:false, aiMode:'local-rule-based', quoteConfigured:false
}));
app.get('/', (_req,res) => {
  if (!fs.existsSync(indexFile)) return res.status(500).send('GoldPilot deployment error: public/index.html is missing.');
  return res.sendFile(indexFile);
});
app.use(express.static(publicDir, {index:'index.html'}));
app.post('/api/analyze', (_req,res) => res.status(410).json({
  error:'این نسخه تحلیل تصویر با هوش مصنوعی ندارد؛ از ارزیابی قانون‌محور داخل برنامه استفاده کن.'
}));
app.use((req,res)=>res.status(404).json({error:'مسیر پیدا نشد.',path:req.path,build:BUILD_ID}));
const port=Number(process.env.PORT)||3000;
app.listen(port,'0.0.0.0',()=>console.log(`GoldPilot ${BUILD_ID} running on port ${port}`));
