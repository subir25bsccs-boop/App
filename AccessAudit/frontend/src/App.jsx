import { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Globe,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Gauge,
  ExternalLink,
  Loader2,
  LayoutDashboard,
  ScanSearch,
  History,
  TrendingUp,
  Clock,
  ArrowRight,
  Trash2
} from 'lucide-react';

const SAMPLE_URLS = ['https://example.com', 'https://wikipedia.org', 'https://github.com'];
const IMPACT_FILTERS = ['all', 'critical', 'serious', 'moderate', 'minor'];

const INITIAL_SCANS = [
  {
    id: 'seed-1',
    url: 'https://example.com',
    timestamp: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    score: 94,
    summary: { violations: 1, passes: 16, incomplete: 0, inapplicable: 42 },
    violations: [
      {
        id: 'landmark-one-main',
        impact: 'moderate',
        description: 'Ensures the document has a main landmark',
        help: 'Document should have one main landmark',
        helpUrl: 'https://dequeuniversity.com/rules/axe/4.10/landmark-one-main',
        nodes: 1
      }
    ]
  },
  {
    id: 'seed-2',
    url: 'https://wikipedia.org',
    timestamp: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
    score: 88,
    summary: { violations: 3, passes: 22, incomplete: 1, inapplicable: 38 },
    violations: [
      {
        id: 'color-contrast',
        impact: 'serious',
        description: 'Ensures the contrast between foreground and background colors meets WCAG 2 AA',
        help: 'Elements must meet minimum color contrast ratio thresholds',
        helpUrl: 'https://dequeuniversity.com/rules/axe/4.10/color-contrast',
        nodes: 4
      },
      {
        id: 'image-alt',
        impact: 'critical',
        description: 'Ensures <img> elements have alternate text or a role of none or presentation',
        help: 'Images must have alternate text',
        helpUrl: 'https://dequeuniversity.com/rules/axe/4.10/image-alt',
        nodes: 2
      },
      {
        id: 'region',
        impact: 'moderate',
        description: 'Ensures all page content is contained by landmarks',
        help: 'All page content should be contained by landmarks',
        helpUrl: 'https://dequeuniversity.com/rules/axe/4.10/region',
        nodes: 3
      }
    ]
  }
];

function computeScore(summary) {
  const total = summary.passes + summary.violations;
  return total > 0 ? Math.round((summary.passes / total) * 100) : 100;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);
  const [impactFilter, setImpactFilter] = useState('all');
  const [recentScans, setRecentScans] = useState(() => {
    try {
      const saved = localStorage.getItem('accessaudit_scans');
      return saved ? JSON.parse(saved) : INITIAL_SCANS;
    } catch {
      return INITIAL_SCANS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('accessaudit_scans', JSON.stringify(recentScans));
    } catch {
      // ignore storage errors
    }
  }, [recentScans]);

  async function runAudit(targetUrl) {
    const cleanUrl = (targetUrl ?? url).trim();
    if (!cleanUrl) return;

    setUrl(cleanUrl);
    setLoading(true);
    setError('');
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

      const score = computeScore(data.summary);
      const scanRecord = {
        id: `scan-${Date.now()}`,
        ...data,
        score
      };

      setReport(scanRecord);
      setRecentScans((prev) => [scanRecord, ...prev].slice(0, 10));
      setActiveTab('scanner');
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

  function openScanReport(scan) {
    setReport(scan);
    setUrl(scan.url);
    setError('');
    setImpactFilter('all');
    setActiveTab('scanner');
  }

  function clearHistory() {
    setRecentScans([]);
  }

  // Aggregate statistics across recent scans
  const totalScans = recentScans.length;
  const avgScore = totalScans > 0
    ? Math.round(recentScans.reduce((acc, s) => acc + s.score, 0) / totalScans)
    : 0;
  const totalViolations = recentScans.reduce((acc, s) => acc + s.summary.violations, 0);
  const totalPasses = recentScans.reduce((acc, s) => acc + s.summary.passes, 0);

  const severityCounts = recentScans.reduce(
    (acc, scan) => {
      scan.violations.forEach((v) => {
        const key = v.impact || 'minor';
        if (acc[key] !== undefined) acc[key] += 1;
      });
      return acc;
    },
    { critical: 0, serious: 0, moderate: 0, minor: 0 }
  );
  const maxSeverity = Math.max(1, ...Object.values(severityCounts));

  const filteredViolations = report
    ? report.violations.filter((v) => impactFilter === 'all' || v.impact === impactFilter)
    : [];

  return (
    <div className="app-shell">
      <nav className="navbar">
        <div className="navbar-inner">
          <div className="brand" onClick={() => setActiveTab('dashboard')} style={{ cursor: 'pointer' }}>
            <span className="brand-icon">
              <ShieldCheck size={20} />
            </span>
            <span>AccessAudit</span>
          </div>

          <div className="nav-links" role="tablist" aria-label="Main navigation">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'dashboard'}
              className={`nav-link ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('dashboard')}
            >
              <LayoutDashboard size={16} />
              <span>Dashboard</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'scanner'}
              className={`nav-link ${activeTab === 'scanner' ? 'active' : ''}`}
              onClick={() => setActiveTab('scanner')}
            >
              <ScanSearch size={16} />
              <span>Scanner</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              className={`nav-link ${activeTab === 'history' ? 'active' : ''}`}
              onClick={() => setActiveTab('history')}
            >
              <History size={16} />
              <span>History</span>
            </button>
          </div>

          <span className="nav-badge">WCAG 2.1</span>
        </div>
      </nav>

      <main className="container">
        {activeTab === 'dashboard' && (
          <div className="dashboard-view">
            {/* Welcome Section */}
            <section className="welcome-banner">
              <div>
                <h1>Welcome to AccessAudit</h1>
                <p>
                  Monitor WCAG compliance, run instant accessibility audits, and track remediation
                  progress across your web properties.
                </p>
              </div>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setActiveTab('scanner')}
              >
                <ScanSearch size={18} />
                <span>New Scan</span>
              </button>
            </section>

            {/* Score Cards */}
            <section className="summary-grid" aria-label="Accessibility Score Cards">
              <div className="summary-card">
                <div className="summary-icon info">
                  <Gauge size={22} />
                </div>
                <div className="summary-info">
                  <div className="count">{avgScore}%</div>
                  <div className="label">Avg. Score</div>
                </div>
              </div>
              <div className="summary-card">
                <div className="summary-icon accent">
                  <TrendingUp size={22} />
                </div>
                <div className="summary-info">
                  <div className="count">{totalScans}</div>
                  <div className="label">Recent Scans</div>
                </div>
              </div>
              <div className="summary-card">
                <div className="summary-icon danger">
                  <AlertTriangle size={22} />
                </div>
                <div className="summary-info">
                  <div className="count">{totalViolations}</div>
                  <div className="label">Violations</div>
                </div>
              </div>
              <div className="summary-card">
                <div className="summary-icon success">
                  <CheckCircle2 size={22} />
                </div>
                <div className="summary-info">
                  <div className="count">{totalPasses}</div>
                  <div className="label">Passed Checks</div>
                </div>
              </div>
            </section>

            {/* Dashboard Two-Column Grid: Recent Scans & Accessibility Statistics */}
            <div className="dashboard-grid">
              <section className="panel" aria-label="Recent Scans">
                <div className="panel-header">
                  <h2>Recent Scans</h2>
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => setActiveTab('history')}
                  >
                    View all
                  </button>
                </div>
                {recentScans.length === 0 ? (
                  <p className="empty-text">No scans recorded yet. Run your first audit!</p>
                ) : (
                  <div className="recent-list">
                    {recentScans.slice(0, 5).map((scan) => (
                      <button
                        key={scan.id}
                        type="button"
                        className="recent-item"
                        onClick={() => openScanReport(scan)}
                      >
                        <div className="recent-item-main">
                          <Globe size={16} className="muted-icon" />
                          <div className="recent-item-text">
                            <strong>{scan.url}</strong>
                            <span>
                              <Clock size={12} /> {new Date(scan.timestamp).toLocaleString()}
                            </span>
                          </div>
                        </div>
                        <div className="recent-item-meta">
                          <span className={`score-pill ${scan.score >= 90 ? 'good' : scan.score >= 70 ? 'warn' : 'bad'}`}>
                            {scan.score}%
                          </span>
                          <ArrowRight size={15} className="muted-icon" />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section className="panel" aria-label="Accessibility Statistics">
                <div className="panel-header">
                  <h2>Accessibility Statistics</h2>
                  <span className="panel-subtitle">By severity</span>
                </div>
                <div className="stats-bars">
                  {(['critical', 'serious', 'moderate', 'minor']).map((level) => {
                    const count = severityCounts[level];
                    const pct = Math.round((count / maxSeverity) * 100);
                    return (
                      <div key={level} className="stat-row">
                        <div className="stat-label-row">
                          <span className="stat-name">{level}</span>
                          <span className="stat-count">{count}</span>
                        </div>
                        <div className="stat-track">
                          <div
                            className={`stat-fill ${level}`}
                            style={{ width: `${count === 0 ? 0 : Math.max(8, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        )}

        {activeTab === 'scanner' && (
          <div>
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
                      <div className="count">{report.score}%</div>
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
          </div>
        )}

        {activeTab === 'history' && (
          <section className="panel" aria-label="Scan History">
            <div className="panel-header">
              <h2>Scan History ({recentScans.length})</h2>
              {recentScans.length > 0 && (
                <button type="button" className="text-btn danger" onClick={clearHistory}>
                  <Trash2 size={14} />
                  <span>Clear</span>
                </button>
              )}
            </div>
            {recentScans.length === 0 ? (
              <p className="empty-text">No scan history available.</p>
            ) : (
              <div className="recent-list">
                {recentScans.map((scan) => (
                  <button
                    key={scan.id}
                    type="button"
                    className="recent-item"
                    onClick={() => openScanReport(scan)}
                  >
                    <div className="recent-item-main">
                      <Globe size={16} className="muted-icon" />
                      <div className="recent-item-text">
                        <strong>{scan.url}</strong>
                        <span>
                          {scan.summary.violations} violations · {scan.summary.passes} passes ·{' '}
                          {new Date(scan.timestamp).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="recent-item-meta">
                      <span className={`score-pill ${scan.score >= 90 ? 'good' : scan.score >= 70 ? 'warn' : 'bad'}`}>
                        {scan.score}%
                      </span>
                      <ArrowRight size={15} className="muted-icon" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
