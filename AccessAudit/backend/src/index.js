import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { JSDOM } from 'jsdom';
import axe from 'axe-core';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const FETCH_TIMEOUT_MS = 15000;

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
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      return res.status(400).json({ error: 'Only http:// and https:// URLs are supported.' });
    }
  } catch {
    return res.status(400).json({ error: 'Invalid URL format.' });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(parsedUrl.toString(), {
      headers: {
        'User-Agent': 'AccessAudit/1.0 (+https://accessaudit.local)',
        Accept: 'text/html,application/xhtml+xml'
      },
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      return res.status(502).json({
        error: `Target website returned HTTP ${response.status} (${response.statusText || 'Error'}).`
      });
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
      return res.status(422).json({
        error: `Unsupported content type "${contentType || 'unknown'}". Only HTML webpages can be audited.`
      });
    }

    const html = await response.text();
    const dom = new JSDOM(html, { url: parsedUrl.toString(), runScripts: 'outside-only' });
    dom.window.eval(axe.source);

    const results = await dom.window.axe.run(dom.window.document);

    const imageIssues = Array.from(dom.window.document.querySelectorAll('img'))
      .map((img) => {
        const hasAlt = img.hasAttribute('alt');
        const altValue = img.getAttribute('alt');
        const isEmptyAlt = hasAlt && altValue.trim() === '';
        if (hasAlt && !isEmptyAlt) return null;

        const src = img.getAttribute('src') || '(no src attribute)';
        const issue = !hasAlt
          ? 'Missing alt attribute'
          : 'Empty alt attribute (only valid if image is purely decorative)';
        const recommendation = `<img src="${src}" alt="Descriptive text explaining the image" />`;

        return {
          src,
          issue,
          recommendation
        };
      })
      .filter(Boolean);

    res.json({
      url: parsedUrl.toString(),
      timestamp: new Date().toISOString(),
      summary: {
        violations: results.violations.length,
        passes: results.passes.length,
        incomplete: results.incomplete.length,
        inapplicable: results.inapplicable.length
      },
      imageIssues,
      violations: results.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        description: v.description,
        help: v.help,
        helpUrl: v.helpUrl,
        nodes: v.nodes.length,
        targets: v.nodes.slice(0, 3).map((n) => n.target.join(' '))
      }))
    });
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      return res.status(504).json({ error: 'Request timed out while fetching the target website.' });
    }
    const code = err.cause?.code || err.code;
    if (code === 'ENOTFOUND') {
      return res.status(502).json({ error: `Could not resolve hostname "${parsedUrl.hostname}".` });
    }
    if (code === 'ECONNREFUSED') {
      return res.status(502).json({ error: `Connection refused by "${parsedUrl.hostname}".` });
    }
    res.status(500).json({ error: err.message || 'Failed to run accessibility audit.' });
  }
});

app.listen(PORT, () => {
  console.log(`AccessAudit backend running on http://localhost:${PORT}`);
});
