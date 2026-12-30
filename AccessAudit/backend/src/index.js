import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { JSDOM } from 'jsdom';
import axe from 'axe-core';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'accessaudit-backend' });
});

app.post('/api/audit', async (req, res) => {
  const { url } = req.body;
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'A valid URL is required.' });
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(url.startsWith('http') ? url : `https://${url}`);
  } catch {
    return res.status(400).json({ error: 'Invalid URL format.' });
  }

  try {
    const response = await fetch(parsedUrl.toString(), {
      headers: { 'User-Agent': 'AccessAudit/1.0' }
    });
    if (!response.ok) {
      return res.status(502).json({ error: `Failed to fetch URL (HTTP ${response.status}).` });
    }

    const html = await response.text();
    const dom = new JSDOM(html, { url: parsedUrl.toString(), runScripts: 'outside-only' });
    dom.window.eval(axe.source);

    const results = await dom.window.axe.run(dom.window.document);

    res.json({
      url: parsedUrl.toString(),
      timestamp: new Date().toISOString(),
      summary: {
        violations: results.violations.length,
        passes: results.passes.length,
        incomplete: results.incomplete.length,
        inapplicable: results.inapplicable.length
      },
      violations: results.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        description: v.description,
        help: v.help,
        helpUrl: v.helpUrl,
        nodes: v.nodes.length
      }))
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to run accessibility audit.' });
  }
});

app.listen(PORT, () => {
  console.log(`AccessAudit backend running on http://localhost:${PORT}`);
});
