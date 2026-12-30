import { useState } from 'react';
import {
  ShieldCheck,
  Globe,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Gauge,
  ExternalLink,
  Loader2,
  Sparkles,
  FileCheck2
} from 'lucide-react';

const SAMPLE_URLS = ['https://example.com', 'https://wikipedia.org', 'https://github.com'];
const IMPACT_FILTERS = ['all', 'critical', 'serious', 'moderate', 'minor'];

export default function App() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);
  const [impactFilter, setImpactFilter] = useState('all');

  async function runAudit(targetUrl) {
    const cleanUrl = (targetUrl ?? url).trim();
    if (!cleanUrl) return;

    setUrl(cleanUrl);
    setLoading(true);
    setError('');
    setReport(null);
    setImpactFilter('all');

    try {
      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: cleanUrl })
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

  function handleSubmit(e) {
    e.preventDefault();
    runAudit();
  }

  const filteredViolations = report
    ? report.violations.filter((v) => impactFilter === 'all' || v.impact === impactFilter)
    : [];

  const totalChecks = report
    ? report.summary.passes + report.summary.violations
    : 0;
  const score = totalChecks > 0
    ? Math.round((report.summary.passes / totalChecks) * 100)
    : 100;

  return (
    <div className="app-shell">
      <nav className="navbar">
        <div className="navbar-inner">
          <div className="brand">
            <span className="brand-icon">
              <ShieldCheck size={20} />
            </span>
            <span>AccessAudit</span>
          </div>
          <span className="nav-badge">WCAG 2.1 / axe-core</span>
        </div>
      </nav>

      <main className="container">
        <section className="hero">
          <h1>Web Accessibility Checker</h1>
          <p>
            Inspect any public webpage for WCAG accessibility violations, contrast issues, and
            missing ARIA attributes in seconds.
          </p>
        </section>

        <section className="audit-card" aria-label="URL Audit Form">
          <form className="audit-form" onSubmit={handleSubmit}>
            <div className="input-wrapper">
              <Globe size={18} className="input-icon" />
              <input
                type="text"
                placeholder="Enter a website URL (e.g., https://example.com)"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                aria-label="Website URL"
              />
            </div>
            <button type="submit" className="btn-primary" disabled={loading || !url.trim()}>
              {loading ? (
                <>
                  <Loader2 size={18} className="spin" />
                  <span>Auditing...</span>
                </>
              ) : (
                <span>Run Audit</span>
              )}
            </button>
          </form>

          <div className="quick-samples">
            <span>Try a sample:</span>
            {SAMPLE_URLS.map((sample) => (
              <button
                key={sample}
                type="button"
                className="sample-chip"
                onClick={() => runAudit(sample)}
                disabled={loading}
              >
                {sample.replace('https://', '')}
              </button>
            ))}
          </div>
        </section>

        {error && (
          <div className="error-box" role="alert">
            <AlertTriangle size={20} />
            <span>{error}</span>
          </div>
        )}

        {!report && !loading && !error && (
          <section className="features-grid" aria-label="Capabilities">
            <article className="feature-card">
              <div className="feature-icon">
                <Sparkles size={20} />
              </div>
              <h3>Automated axe-core Engine</h3>
              <p>Runs industry-standard accessibility rules directly against rendered DOM trees.</p>
            </article>
            <article className="feature-card">
              <div className="feature-icon">
                <AlertTriangle size={20} />
              </div>
              <h3>Severity Classification</h3>
              <p>Prioritize fixes by impact level—from critical blockers to minor enhancements.</p>
            </article>
            <article className="feature-card">
              <div className="feature-icon">
                <FileCheck2 size={20} />
              </div>
              <h3>Actionable Guidance</h3>
              <p>Every finding includes affected element counts and direct WCAG remediation links.</p>
            </article>
          </section>
        )}

        {report && (
          <section aria-label="Audit Results">
            <div className="report-header">
              <div className="report-meta">
                Audited: <strong>{report.url}</strong>
              </div>
              <div className="report-meta">
                {new Date(report.timestamp).toLocaleString()}
              </div>
            </div>

            <div className="summary-grid">
              <div className="summary-card">
                <div className="summary-icon info">
                  <Gauge size={22} />
                </div>
                <div className="summary-info">
                  <div className="count">{score}%</div>
                  <div className="label">Pass Rate</div>
                </div>
              </div>
              <div className="summary-card">
                <div className="summary-icon danger">
                  <AlertTriangle size={22} />
                </div>
                <div className="summary-info">
                  <div className="count">{report.summary.violations}</div>
                  <div className="label">Violations</div>
                </div>
              </div>
              <div className="summary-card">
                <div className="summary-icon success">
                  <CheckCircle2 size={22} />
                </div>
                <div className="summary-info">
                  <div className="count">{report.summary.passes}</div>
                  <div className="label">Passes</div>
                </div>
              </div>
              <div className="summary-card">
                <div className="summary-icon warning">
                  <HelpCircle size={22} />
                </div>
                <div className="summary-info">
                  <div className="count">{report.summary.incomplete}</div>
                  <div className="label">Incomplete</div>
                </div>
              </div>
            </div>

            <div className="filter-bar">
              <h2>Violations ({filteredViolations.length})</h2>
              <div className="filter-pills" role="group" aria-label="Filter by impact">
                {IMPACT_FILTERS.map((level) => (
                  <button
                    key={level}
                    type="button"
                    className={`filter-pill ${impactFilter === level ? 'active' : ''}`}
                    onClick={() => setImpactFilter(level)}
                  >
                    {level.charAt(0).toUpperCase() + level.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {filteredViolations.length === 0 ? (
              <div className="violation-card" style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                No violations found for this filter.
              </div>
            ) : (
              <div className="violations-list">
                {filteredViolations.map((v) => (
                  <article key={v.id} className="violation-card">
                    <div className="violation-header">
                      <h3 className="violation-title">{v.help}</h3>
                      <span className={`badge ${v.impact || 'minor'}`}>
                        {v.impact || 'minor'}
                      </span>
                    </div>
                    <p className="violation-desc">{v.description}</p>
                    <div className="violation-footer">
                      <span>Affected elements: <strong>{v.nodes}</strong></span>
                      <a
                        href={v.helpUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="violation-link"
                      >
                        <span>Remediation guide</span>
                        <ExternalLink size={14} />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
