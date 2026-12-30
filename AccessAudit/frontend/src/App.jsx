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
  FileBarChart2,
  Settings,
  TrendingUp,
  Clock,
  ArrowRight,
  Trash2,
  Download
} from 'lucide-react';

const SAMPLE_URLS = ['https://example.com', 'https://wikipedia.org', 'https://github.com'];
const IMPACT_FILTERS = ['all', 'critical', 'serious', 'moderate', 'minor'];
const VALID_ROUTES = ['dashboard', 'scanner', 'history', 'reports', 'settings'];

function getRouteFromHash() {
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  return VALID_ROUTES.includes(hash) ? hash : 'dashboard';
}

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

function validateUrl(raw) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter a website URL to scan.' };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { valid: false, error: 'URL must use http:// or https://.' };
    }
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return { valid: false, error: 'Please enter a valid website URL (e.g., https://example.com).' };
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return { valid: false, error: 'Please enter a valid website URL (e.g., https://example.com).' };
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState(getRouteFromHash);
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

  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('accessaudit_settings');
      return saved
        ? JSON.parse(saved)
        : { wcagLevel: 'WCAG 2.1 AA', saveHistory: true, maxHistory: 10 };
    } catch {
      return { wcagLevel: 'WCAG 2.1 AA', saveHistory: true, maxHistory: 10 };
    }
  });

  useEffect(() => {
    const onHashChange = () => setActiveTab(getRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('accessaudit_scans', JSON.stringify(recentScans));
    } catch {
      // ignore storage errors
    }
  }, [recentScans]);

  useEffect(() => {
    try {
      localStorage.setItem('accessaudit_settings', JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
  }, [settings]);

  function navigate(route) {
    if (!VALID_ROUTES.includes(route)) return;
    window.location.hash = `#/${route}`;
    setActiveTab(route);
  }

  async function runAudit(targetUrl) {
    const rawInput = targetUrl ?? url;
    const validation = validateUrl(rawInput);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    const cleanUrl = validation.url;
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
      if (settings.saveHistory) {
        setRecentScans((prev) => [scanRecord, ...prev].slice(0, settings.maxHistory));
      }
      navigate('scanner');
    } catch (err) {
      if (err instanceof TypeError && err.message === 'Failed to fetch') {
        setError('Unable to reach the AccessAudit backend server. Please ensure it is running.');
      } else {
        setError(err.message || 'An unexpected error occurred during the scan.');
      }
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
    navigate('scanner');
  }

  function downloadJsonReport(scan) {
    const blob = new Blob([JSON.stringify(scan, null, 2)], { type: 'application/json' });
    const downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = `accessaudit-${new Date(scan.timestamp).toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(downloadUrl);
  }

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

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'scanner', label: 'Scanner', icon: ScanSearch },
    { id: 'history', label: 'History', icon: History },
    { id: 'reports', label: 'Reports', icon: FileBarChart2 },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  return (
    <div className="app-shell">
      <nav className="navbar">
        <div className="navbar-inner">
          <div className="brand" onClick={() => navigate('dashboard')} style={{ cursor: 'pointer' }}>
            <span className="brand-icon">
              <ShieldCheck size={20} />
            </span>
            <span>AccessAudit</span>
          </div>

          <div className="nav-links" role="tablist" aria-label="Main navigation">
            {navItems.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                className={`nav-link ${activeTab === id ? 'active' : ''}`}
                onClick={() => navigate(id)}
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <span className="nav-badge">{settings.wcagLevel}</span>
        </div>
      </nav>

      <main className="container">
        {activeTab === 'dashboard' && (
          <div className="dashboard-view">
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
                onClick={() => navigate('scanner')}
              >
                <ScanSearch size={18} />
                <span>New Scan</span>
              </button>
            </section>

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

            <div className="dashboard-grid">
              <section className="panel" aria-label="Recent Scans">
                <div className="panel-header">
                  <h2>Recent Scans</h2>
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => navigate('history')}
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
                    onChange={(e) => {
                      setUrl(e.target.value);
                      if (error) setError('');
                    }}
                    aria-label="Website URL"
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'url-error' : undefined}
                    className={error ? 'input-error' : ''}
                  />
                </div>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 size={18} className="spin" />
                      <span>Scanning...</span>
                    </>
                  ) : (
                    <span>Scan Website</span>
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
              <div id="url-error" className="error-box" role="alert">
                <AlertTriangle size={20} />
                <span>{error}</span>
              </div>
            )}

            {loading && (
              <div className="panel" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }} aria-live="polite">
                <Loader2 size={32} className="spin" style={{ color: 'var(--accent)', marginBottom: '0.75rem' }} />
                <h2 style={{ fontSize: '1.1rem', marginBottom: '0.35rem' }}>Scanning Webpage...</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  Fetching HTML content and running axe-core accessibility checks.
                </p>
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

                {report.imageIssues && (
                  <div style={{ marginTop: '2rem' }}>
                    <div className="filter-bar">
                      <h2>Image Alt Attribute Issues ({report.imageIssues.length})</h2>
                    </div>
                    {report.imageIssues.length === 0 ? (
                      <div className="violation-card" style={{ textAlign: 'center', color: 'var(--success)' }}>
                        All detected images have descriptive alt attributes.
                      </div>
                    ) : (
                      <div className="violations-list">
                        {report.imageIssues.map((img, idx) => (
                          <article key={`${img.src}-${idx}`} className="violation-card">
                            <div className="violation-header">
                              <h3 className="violation-title">{img.issue}</h3>
                              <span className="badge serious">img alt</span>
                            </div>
                            <p className="violation-desc">
                              Affected image: <code>{img.src}</code>
                            </p>
                            <div className="violation-footer" style={{ display: 'block' }}>
                              <div style={{ marginBottom: '0.35rem', color: 'var(--text-secondary)' }}>
                                Recommended HTML correction:
                              </div>
                              <code style={{ display: 'block', padding: '0.5rem 0.75rem', background: 'var(--bg-card)', borderRadius: '0.375rem', overflowX: 'auto', color: 'var(--accent)' }}>
                                {img.recommendation}
                              </code>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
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
                <button type="button" className="text-btn danger" onClick={() => setRecentScans([])}>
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

        {activeTab === 'reports' && (
          <section className="panel" aria-label="Accessibility Reports">
            <div className="panel-header">
              <h2>Exportable Reports</h2>
              <span className="panel-subtitle">Download JSON audit summaries</span>
            </div>
            {recentScans.length === 0 ? (
              <p className="empty-text">Run a scan first to generate downloadable reports.</p>
            ) : (
              <div className="recent-list">
                {recentScans.map((scan) => (
                  <div key={scan.id} className="report-row">
                    <div className="recent-item-main">
                      <FileBarChart2 size={18} className="muted-icon" />
                      <div className="recent-item-text">
                        <strong>{scan.url}</strong>
                        <span>
                          Score: {scan.score}% · {scan.summary.violations} violations ·{' '}
                          {new Date(scan.timestamp).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <div className="report-actions">
                      <button
                        type="button"
                        className="sample-chip"
                        onClick={() => openScanReport(scan)}
                      >
                        View
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => downloadJsonReport(scan)}
                      >
                        <Download size={14} />
                        <span>JSON</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'settings' && (
          <section className="panel" aria-label="Settings">
            <div className="panel-header">
              <h2>Audit Settings</h2>
              <span className="panel-subtitle">Preferences saved locally</span>
            </div>
            <div className="settings-list">
              <div className="setting-row">
                <div>
                  <strong>WCAG Target Standard</strong>
                  <p>Display badge and target compliance level for audits.</p>
                </div>
                <select
                  className="setting-select"
                  value={settings.wcagLevel}
                  onChange={(e) => setSettings((s) => ({ ...s, wcagLevel: e.target.value }))}
                  aria-label="WCAG Target Standard"
                >
                  <option value="WCAG 2.1 AA">WCAG 2.1 AA</option>
                  <option value="WCAG 2.2 AA">WCAG 2.2 AA</option>
                  <option value="WCAG 2.1 AAA">WCAG 2.1 AAA</option>
                </select>
              </div>

              <div className="setting-row">
                <div>
                  <strong>Save Scan History</strong>
                  <p>Automatically store completed scans in browser localStorage.</p>
                </div>
                <input
                  type="checkbox"
                  className="setting-checkbox"
                  checked={settings.saveHistory}
                  onChange={(e) => setSettings((s) => ({ ...s, saveHistory: e.target.checked }))}
                  aria-label="Save Scan History"
                />
              </div>

              <div className="setting-row">
                <div>
                  <strong>Max Stored Scans</strong>
                  <p>Maximum number of recent scans to retain.</p>
                </div>
                <select
                  className="setting-select"
                  value={settings.maxHistory}
                  onChange={(e) => setSettings((s) => ({ ...s, maxHistory: Number(e.target.value) }))}
                  aria-label="Max Stored Scans"
                >
                  <option value={5}>5 scans</option>
                  <option value={10}>10 scans</option>
                  <option value={25}>25 scans</option>
                </select>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
