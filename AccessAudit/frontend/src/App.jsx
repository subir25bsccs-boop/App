import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';

export default function App() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    setError('');
    setReport(null);

    try {
      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Audit failed');
      }
      setReport(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container">
      <header>
        <div className="brand">
          <ShieldCheck size={34} />
          <span>AccessAudit</span>
        </div>
        <p className="subtitle">
          Automated WCAG web accessibility checker powered by axe-core
        </p>
      </header>

      <form className="audit-form" onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="Enter a website URL (e.g., https://example.com)"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          aria-label="Website URL"
        />
        <button type="submit" disabled={loading}>
          {loading ? 'Auditing...' : 'Run Audit'}
        </button>
      </form>

      {error && <div className="error-box" role="alert">{error}</div>}

      {report && (
        <section aria-label="Audit Results">
          <div className="summary-grid">
            <div className="summary-card">
              <span className="count">{report.summary.violations}</span>
              <span className="label">Violations</span>
            </div>
            <div className="summary-card">
              <span className="count">{report.summary.passes}</span>
              <span className="label">Passes</span>
            </div>
            <div className="summary-card">
              <span className="count">{report.summary.incomplete}</span>
              <span className="label">Incomplete</span>
            </div>
          </div>

          <div className="violations-list">
            {report.violations.map((v) => (
              <article key={v.id} className="violation-card">
                <div className="violation-header">
                  <strong>{v.help}</strong>
                  <span className="badge">{v.impact || 'minor'}</span>
                </div>
                <p style={{ color: '#cbd5e1', marginBottom: '0.5rem' }}>
                  {v.description}
                </p>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                  <span>Affected elements: {v.nodes}</span>
                  <a href={v.helpUrl} target="_blank" rel="noreferrer">
                    Learn more
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
