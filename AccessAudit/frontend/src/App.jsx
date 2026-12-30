import { useState, useEffect } from 'react';
import { jsPDF } from 'jspdf';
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
  Download,
  Palette,
  ArrowLeftRight
} from 'lucide-react';

const SAMPLE_URLS = ['https://example.com', 'https://wikipedia.org', 'https://github.com'];
const IMPACT_FILTERS = ['all', 'critical', 'serious', 'moderate', 'minor'];
const VALID_ROUTES = ['dashboard', 'scanner', 'contrast', 'history', 'reports', 'settings'];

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

const WCAG_PRINCIPLES = [
  {
    id: 'perceivable',
    title: '1. Perceivable',
    criteria: '1.1.1 Non-text Content · 1.4.3 Contrast (Minimum)',
    description: 'Information and UI components must be presentable to users in ways they can perceive.'
  },
  {
    id: 'operable',
    title: '2. Operable',
    criteria: '2.1.1 Keyboard · 2.4.3 Focus Order',
    description: 'User interface components and navigation must be operable via keyboard and assistive tech.'
  },
  {
    id: 'understandable',
    title: '3. Understandable',
    criteria: '3.3.2 Labels or Instructions · 3.1.1 Language of Page',
    description: 'Information and the operation of the user interface must be clear and predictable.'
  },
  {
    id: 'robust',
    title: '4. Robust',
    criteria: '4.1.2 Name, Role, Value · 4.1.1 Parsing',
    description: 'Content must be robust enough to be interpreted reliably by assistive technologies.'
  }
];

function getCodeFixSuggestion(violation) {
  const id = violation.id || '';
  if (/contrast/i.test(id)) {
    return {
      label: 'Recommended CSS Fix',
      code: `/* Ensure at least 4.5:1 contrast for normal text */\n.text-element {\n  color: #f8fafc;\n  background-color: #0f172a;\n}`
    };
  }
  if (/image-alt|img/i.test(id)) {
    return {
      label: 'Recommended HTML Fix',
      code: `<img src="image.png" alt="Concise description of the image" />`
    };
  }
  if (/label/i.test(id)) {
    return {
      label: 'Recommended HTML Fix',
      code: `<label for="input-id">Field Label</label>\n<input id="input-id" type="text" />`
    };
  }
  if (/landmark|main|region/i.test(id)) {
    return {
      label: 'Recommended HTML Fix',
      code: `<main>\n  <!-- Primary page content -->\n</main>`
    };
  }
  if (/html-has-lang/i.test(id)) {
    return {
      label: 'Recommended HTML Fix',
      code: `<html lang="en">`
    };
  }
  if (/document-title/i.test(id)) {
    return {
      label: 'Recommended HTML Fix',
      code: `<head>\n  <title>Descriptive Page Title</title>\n</head>`
    };
  }
  if (/link-name|button-name/i.test(id)) {
    return {
      label: 'Recommended HTML Fix',
      code: `<button type="button" aria-label="Descriptive action">Action</button>`
    };
  }
  return {
    label: 'Recommended HTML / ARIA Fix',
    code: `<!-- Use semantic HTML and valid ARIA attributes for: ${id} -->`
  };
}

function computeScore(summary, extraIssues = 0) {
  const failed = summary.violations + extraIssues;
  const total = summary.passes + failed;
  return total > 0 ? Math.round((summary.passes / total) * 100) : 100;
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

function relativeLuminance({ r, g, b }) {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function getContrastRatio(fgHex, bgHex) {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  if (!fg || !bg) return null;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function suggestAccessibleForeground(fgHex, bgHex, targetRatio = 4.5) {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  if (!fg || !bg) return null;
  const bgLum = relativeLuminance(bg);
  const lighten = bgLum < 0.5;

  for (let step = 1; step <= 20; step++) {
    const factor = step / 20;
    const candidate = {
      r: Math.round(lighten ? fg.r + (255 - fg.r) * factor : fg.r * (1 - factor)),
      g: Math.round(lighten ? fg.g + (255 - fg.g) * factor : fg.g * (1 - factor)),
      b: Math.round(lighten ? fg.b + (255 - fg.b) * factor : fg.b * (1 - factor))
    };
    const candHex = `#${[candidate.r, candidate.g, candidate.b]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')}`;
    const ratio = getContrastRatio(candHex, bgHex);
    if (ratio && ratio >= targetRatio) {
      return { hex: candHex, ratio };
    }
  }
  return { hex: lighten ? '#ffffff' : '#000000', ratio: getContrastRatio(lighten ? '#ffffff' : '#000000', bgHex) };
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
  const [fgColor, setFgColor] = useState('#f8fafc');
  const [bgColor, setBgColor] = useState('#0f172a');
  const [historyQuery, setHistoryQuery] = useState('');
  const [reportSeverityFilter, setReportSeverityFilter] = useState('all');
  const [issueSearch, setIssueSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [wcagFilter, setWcagFilter] = useState('all');

  const [recentScans, setRecentScans] = useState(() => {
    try {
      const saved = localStorage.getItem('accessaudit_scans');
      return saved ? JSON.parse(saved) : INITIAL_SCANS;
    } catch {
      return INITIAL_SCANS;
    }
  });

const DEFAULT_SETTINGS = {
  wcagLevel: 'WCAG 2.1 AA',
  saveHistory: true,
  maxHistory: 10,
  theme: 'dark',
  compactMode: false,
  showCodeFixes: true
};

  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('accessaudit_settings');
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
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
    document.documentElement.setAttribute('data-theme', settings.theme || 'dark');
    document.documentElement.setAttribute('data-density', settings.compactMode ? 'compact' : 'comfortable');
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

      const extraIssues =
        (data.imageIssues?.length || 0) +
        (data.keyboardIssues?.length || 0) +
        (data.formIssues?.length || 0);
      const score = computeScore(data.summary, extraIssues);
      const scanRecord = {
        id: `scan-${Date.now()}`,
        ...data,
        failedChecks: data.summary.violations + extraIssues,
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

  function downloadPdfReport(scan) {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const margin = 44;
    const maxWidth = 507;
    let y = 50;

    const addLine = (text, size = 10, bold = false, color = [30, 41, 59]) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(size);
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(String(text), maxWidth);
      lines.forEach((line) => {
        if (y > 770) {
          doc.addPage();
          y = 50;
        }
        doc.text(line, margin, y);
        y += size * 1.4;
      });
    };

    // Header
    addLine('AccessAudit — Web Accessibility Report', 18, true, [2, 132, 199]);
    y += 4;
    addLine(`Website: ${scan.url}`, 11, true);
    addLine(`Scan Date: ${new Date(scan.timestamp).toLocaleString()}`, 10, false, [100, 116, 139]);
    addLine(`WCAG Target: ${settings.wcagLevel}`, 10, false, [100, 116, 139]);
    y += 10;

    // Score Summary
    addLine('Summary', 13, true, [15, 23, 42]);
    addLine(
      `Overall Score: ${scan.score}%   |   Passed Checks: ${scan.summary.passes}   |   Violations: ${scan.summary.violations}   |   Manual Review: ${scan.summary.incomplete}`,
      10
    );
    y += 12;

    // Detected Issues
    addLine(`Detected Issues (${scan.violations.length})`, 13, true, [15, 23, 42]);
    y += 4;

    if (scan.violations.length === 0) {
      addLine('No automated accessibility violations detected.', 10, false, [16, 185, 129]);
    } else {
      scan.violations.forEach((v, idx) => {
        const fix = getCodeFixSuggestion(v);
        addLine(`${idx + 1}. ${v.help} [${(v.impact || 'minor').toUpperCase()}]`, 11, true);
        addLine(`Description: ${v.description}`, 9.5, false, [71, 85, 105]);
        addLine(`Affected Elements: ${v.nodes}   |   Reference: ${v.helpUrl}`, 9, false, [100, 116, 139]);
        addLine(`${fix.label}: ${fix.code.replace(/\n/g, ' ')}`, 9, false, [2, 132, 199]);
        y += 8;
      });
    }

    doc.save(`AccessAudit-Report-${new Date(scan.timestamp).toISOString().slice(0, 10)}.pdf`);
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
    ? report.violations.filter((v) => {
        const matchesSeverity = impactFilter === 'all' || v.impact === impactFilter;
        const q = issueSearch.trim().toLowerCase();
        const matchesSearch =
          !q ||
          v.help.toLowerCase().includes(q) ||
          v.description.toLowerCase().includes(q) ||
          v.id.toLowerCase().includes(q);

        let matchesCategory = true;
        if (categoryFilter === 'perceivable') matchesCategory = /contrast|image|alt|media/i.test(v.id);
        else if (categoryFilter === 'operable') matchesCategory = /tabindex|focus|link|bypass|heading/i.test(v.id);
        else if (categoryFilter === 'understandable') matchesCategory = /label|lang|form/i.test(v.id);
        else if (categoryFilter === 'robust') matchesCategory = /aria|role|landmark|region|html/i.test(v.id);

        let matchesWcag = true;
        if (wcagFilter === '1.1.1') matchesWcag = /image|alt/i.test(v.id);
        else if (wcagFilter === '1.4.3') matchesWcag = /contrast/i.test(v.id);
        else if (wcagFilter === '2.1.1') matchesWcag = /tabindex|focus|keyboard/i.test(v.id);
        else if (wcagFilter === '3.3.2') matchesWcag = /label|form/i.test(v.id);
        else if (wcagFilter === '4.1.2') matchesWcag = /aria|role|name/i.test(v.id);

        return matchesSeverity && matchesSearch && matchesCategory && matchesWcag;
      })
    : [];

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'scanner', label: 'Scanner', icon: ScanSearch },
    { id: 'contrast', label: 'Contrast', icon: Palette },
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
              <div id="url-error" className="error-box" role="alert" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <AlertTriangle size={20} />
                  <span>{error}</span>
                </div>
                {url.trim() && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => runAudit()}
                    disabled={loading}
                  >
                    Retry
                  </button>
                )}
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
                      <div className="label">Overall Score</div>
                    </div>
                  </div>
                  <div className="summary-card">
                    <div className="summary-icon danger">
                      <AlertTriangle size={22} />
                    </div>
                    <div className="summary-info">
                      <div className="count">{report.failedChecks ?? report.summary.violations}</div>
                      <div className="label">Failed Checks</div>
                    </div>
                  </div>
                  <div className="summary-card">
                    <div className="summary-icon success">
                      <CheckCircle2 size={22} />
                    </div>
                    <div className="summary-info">
                      <div className="count">{report.summary.passes}</div>
                      <div className="label">Passed Checks</div>
                    </div>
                  </div>
                  <div className="summary-card">
                    <div className="summary-icon warning">
                      <HelpCircle size={22} />
                    </div>
                    <div className="summary-info">
                      <div className="count">{report.summary.incomplete}</div>
                      <div className="label">Manual Review</div>
                    </div>
                  </div>
                </div>

                <div className="filter-bar">
                  <h2>Violations ({filteredViolations.length})</h2>
                  <div className="filter-pills" role="group" aria-label="Filter by impact">
                    {IMPACT_FILTERS.map((level) => {
                      const count = level === 'all'
                        ? report.violations.length
                        : report.violations.filter((v) => (v.impact || 'minor') === level).length;
                      return (
                        <button
                          key={level}
                          type="button"
                          className={`filter-pill ${impactFilter === level ? 'active' : ''}`}
                          onClick={() => setImpactFilter(level)}
                        >
                          {level.charAt(0).toUpperCase() + level.slice(1)} ({count})
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
                  <input
                    type="text"
                    placeholder="Search issues by keyword or rule ID..."
                    value={issueSearch}
                    onChange={(e) => setIssueSearch(e.target.value)}
                    aria-label="Search accessibility issues"
                    style={{
                      flex: '1 1 220px',
                      padding: '0.55rem 0.85rem',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-default)',
                      background: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      fontSize: '0.88rem'
                    }}
                  />
                  <select
                    className="setting-select"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    aria-label="Filter by WCAG category"
                  >
                    <option value="all">All Categories</option>
                    <option value="perceivable">Perceivable</option>
                    <option value="operable">Operable</option>
                    <option value="understandable">Understandable</option>
                    <option value="robust">Robust</option>
                  </select>
                  <select
                    className="setting-select"
                    value={wcagFilter}
                    onChange={(e) => setWcagFilter(e.target.value)}
                    aria-label="Filter by WCAG criteria"
                  >
                    <option value="all">All WCAG Criteria</option>
                    <option value="1.1.1">1.1.1 Non-text Content</option>
                    <option value="1.4.3">1.4.3 Contrast (Minimum)</option>
                    <option value="2.1.1">2.1.1 Keyboard</option>
                    <option value="3.3.2">3.3.2 Labels or Instructions</option>
                    <option value="4.1.2">4.1.2 Name, Role, Value</option>
                  </select>
                </div>

                {filteredViolations.length === 0 ? (
                  <div className="violation-card" style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    No violations found for this filter.
                  </div>
                ) : (
                  <div className="violations-list">
                    {filteredViolations.map((v) => {
                      const isHighPriority = v.impact === 'critical' || v.impact === 'serious';
                      const fix = getCodeFixSuggestion(v);
                      return (
                        <article
                          key={v.id}
                          className="violation-card"
                          style={isHighPriority ? { borderLeft: '4px solid var(--danger)' } : undefined}
                        >
                          <div className="violation-header">
                            <h3 className="violation-title">
                              {isHighPriority && (
                                <span style={{ color: 'var(--danger)', marginRight: '0.5rem', fontSize: '0.8rem', textTransform: 'uppercase' }}>
                                  [Priority Fix]
                                </span>
                              )}
                              {v.help}
                            </h3>
                            <span className={`badge ${v.impact || 'minor'}`}>
                              {v.impact || 'minor'}
                            </span>
                          </div>
                          <p className="violation-desc">{v.description}</p>
                          {v.targets && v.targets.length > 0 && (
                            <p className="violation-desc" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                              Original target(s): <code>{v.targets.join(', ')}</code>
                            </p>
                          )}
                          <div style={{ marginBottom: '0.85rem' }}>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.3rem' }}>
                              {fix.label}:
                            </div>
                            <pre style={{ margin: 0, padding: '0.55rem 0.75rem', background: 'var(--bg-card)', borderRadius: '0.375rem', overflowX: 'auto', color: 'var(--accent)', fontSize: '0.82rem' }}>
                              <code>{fix.code}</code>
                            </pre>
                          </div>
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
                      );
                    })}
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
                {report.keyboardIssues && (
                  <div style={{ marginTop: '2rem' }}>
                    <div className="filter-bar">
                      <h2>Keyboard Accessibility Issues ({report.keyboardIssues.length})</h2>
                    </div>
                    {report.keyboardIssues.length === 0 ? (
                      <div className="violation-card" style={{ textAlign: 'center', color: 'var(--success)' }}>
                        No keyboard accessibility issues detected.
                      </div>
                    ) : (
                      <div className="violations-list">
                        {report.keyboardIssues.map((kb, idx) => (
                          <article key={`${kb.element}-${idx}`} className="violation-card">
                            <div className="violation-header">
                              <h3 className="violation-title">{kb.issue}</h3>
                              <span className="badge moderate">keyboard</span>
                            </div>
                            <p className="violation-desc">
                              Affected element: <code>{kb.element}</code>
                            </p>
                            <div className="violation-footer" style={{ display: 'block' }}>
                              <div style={{ marginBottom: '0.35rem', color: 'var(--text-secondary)' }}>
                                Recommended correction:
                              </div>
                              <div style={{ color: 'var(--accent)', fontSize: '0.88rem' }}>
                                {kb.recommendation}
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {report.formIssues && (
                  <div style={{ marginTop: '2rem' }}>
                    <div className="filter-bar">
                      <h2>Form Label Issues ({report.formIssues.length})</h2>
                    </div>
                    {report.formIssues.length === 0 ? (
                      <div className="violation-card" style={{ textAlign: 'center', color: 'var(--success)' }}>
                        All detected form fields have accessible labels.
                      </div>
                    ) : (
                      <div className="violations-list">
                        {report.formIssues.map((f, idx) => (
                          <article key={`${f.field}-${idx}`} className="violation-card">
                            <div className="violation-header">
                              <h3 className="violation-title">{f.issue}</h3>
                              <span className="badge serious">form label</span>
                            </div>
                            <p className="violation-desc">
                              Affected field: <code>{f.field}</code>
                            </p>
                            <div className="violation-footer" style={{ display: 'block' }}>
                              <div style={{ marginBottom: '0.35rem', color: 'var(--text-secondary)' }}>
                                Corrected HTML example:
                              </div>
                              <pre style={{ margin: 0, padding: '0.5rem 0.75rem', background: 'var(--bg-card)', borderRadius: '0.375rem', overflowX: 'auto', color: 'var(--accent)', fontSize: '0.84rem' }}>
                                <code>{f.recommendation}</code>
                              </pre>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div style={{ marginTop: '2rem' }}>
                  <div className="filter-bar">
                    <h2>WCAG 2.1 Principles Breakdown</h2>
                  </div>
                  <div className="features-grid">
                    {WCAG_PRINCIPLES.map((principle) => {
                      let count = 0;
                      if (principle.id === 'perceivable') {
                        count = (report.imageIssues?.length || 0) +
                          report.violations.filter((v) => /contrast|image|alt|media/i.test(v.id)).length;
                      } else if (principle.id === 'operable') {
                        count = (report.keyboardIssues?.length || 0) +
                          report.violations.filter((v) => /tabindex|focus|link|bypass|heading/i.test(v.id)).length;
                      } else if (principle.id === 'understandable') {
                        count = (report.formIssues?.length || 0) +
                          report.violations.filter((v) => /label|lang|form/i.test(v.id)).length;
                      } else {
                        count = report.violations.filter((v) => /aria|role|landmark|region|html/i.test(v.id)).length;
                      }
                      return (
                        <article key={principle.id} className="feature-card">
                          <div className="violation-header">
                            <h3>{principle.title}</h3>
                            <span className={`score-pill ${count === 0 ? 'good' : 'warn'}`}>
                              {count === 0 ? 'Passed' : `${count} issues`}
                            </span>
                          </div>
                          <p style={{ fontSize: '0.8rem', color: 'var(--accent)', marginBottom: '0.4rem' }}>
                            {principle.criteria}
                          </p>
                          <p>{principle.description}</p>
                        </article>
                      );
                    })}
                  </div>
                </div>
                <div style={{ marginTop: '2rem' }}>
                  <div className="filter-bar">
                    <h2>Manual Review Required ({report.summary.incomplete})</h2>
                  </div>
                  <div className="panel" style={{ borderLeft: '4px solid var(--warning)' }}>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                      {report.summary.incomplete === 0
                        ? 'No items require manual review for this scan.'
                        : `${report.summary.incomplete} check(s) could not be conclusively determined by automated rules (for example, text contrast over background images or complex custom widgets) and require manual human verification.`}
                    </p>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}

        {activeTab === 'contrast' && (() => {
          const ratio = getContrastRatio(fgColor, bgColor);
          const formattedRatio = ratio ? ratio.toFixed(2) : '—';
          const passAA = ratio ? ratio >= 4.5 : false;
          const passAAA = ratio ? ratio >= 7.0 : false;
          const passLargeAA = ratio ? ratio >= 3.0 : false;
          const suggestion = ratio && !passAA ? suggestAccessibleForeground(fgColor, bgColor, 4.5) : null;

          return (
            <section className="panel" aria-label="WCAG Colour Contrast Checker">
              <div className="panel-header">
                <h2>WCAG Colour Contrast Checker</h2>
                <span className="panel-subtitle">Real-time AA / AAA ratio</span>
              </div>

              <div className="contrast-controls">
                <div className="color-field">
                  <label htmlFor="fg-color">Foreground Color</label>
                  <div className="color-input-group">
                    <input
                      id="fg-color"
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(fgColor) ? fgColor : '#000000'}
                      onChange={(e) => setFgColor(e.target.value)}
                    />
                    <input
                      type="text"
                      value={fgColor}
                      onChange={(e) => setFgColor(e.target.value)}
                      aria-label="Foreground Hex"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setFgColor(bgColor);
                    setBgColor(fgColor);
                  }}
                  title="Swap colors"
                >
                  <ArrowLeftRight size={16} />
                  <span>Swap</span>
                </button>

                <div className="color-field">
                  <label htmlFor="bg-color">Background Color</label>
                  <div className="color-input-group">
                    <input
                      id="bg-color"
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(bgColor) ? bgColor : '#ffffff'}
                      onChange={(e) => setBgColor(e.target.value)}
                    />
                    <input
                      type="text"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      aria-label="Background Hex"
                    />
                  </div>
                </div>
              </div>

              <div
                className="contrast-preview"
                style={{ backgroundColor: bgColor, color: fgColor }}
              >
                <div style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                  Large Text Preview (18pt+ / 24px)
                </div>
                <p style={{ fontSize: '1rem' }}>
                  Normal body text preview: The quick brown fox jumps over the lazy dog.
                </p>
              </div>

              <div className="contrast-results">
                <div className="contrast-ratio-box">
                  <span className="label">Contrast Ratio</span>
                  <strong className="ratio-value">{formattedRatio}:1</strong>
                </div>
                <div className={`wcag-badge ${passAA ? 'pass' : 'fail'}`}>
                  Normal AA (4.5:1): {passAA ? 'PASS' : 'FAIL'}
                </div>
                <div className={`wcag-badge ${passAAA ? 'pass' : 'fail'}`}>
                  Normal AAA (7.0:1): {passAAA ? 'PASS' : 'FAIL'}
                </div>
                <div className={`wcag-badge ${passLargeAA ? 'pass' : 'fail'}`}>
                  Large AA (3.0:1): {passLargeAA ? 'PASS' : 'FAIL'}
                </div>
              </div>

              {suggestion && (
                <div className="suggestion-box">
                  <div>
                    <strong>Suggested Improvement:</strong> Change foreground to{' '}
                    <code>{suggestion.hex}</code> for a{' '}
                    <strong>{suggestion.ratio.toFixed(2)}:1</strong> contrast ratio (WCAG AA).
                  </div>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setFgColor(suggestion.hex)}
                  >
                    Apply {suggestion.hex}
                  </button>
                </div>
              )}
            </section>
          );
        })()}

        {activeTab === 'history' && (() => {
          const filteredHistory = recentScans.filter((s) =>
            s.url.toLowerCase().includes(historyQuery.trim().toLowerCase())
          );
          return (
            <section className="panel" aria-label="Scan History">
              <div className="panel-header">
                <h2>Scan History ({filteredHistory.length})</h2>
                {recentScans.length > 0 && (
                  <button type="button" className="text-btn danger" onClick={() => setRecentScans([])}>
                    <Trash2 size={14} />
                    <span>Clear All</span>
                  </button>
                )}
              </div>
              {recentScans.length > 0 && (
                <div style={{ marginBottom: '1rem' }}>
                  <input
                    type="text"
                    placeholder="Filter history by website URL..."
                    value={historyQuery}
                    onChange={(e) => setHistoryQuery(e.target.value)}
                    aria-label="Filter scan history"
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.9rem',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-default)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-primary)',
                      fontSize: '0.9rem'
                    }}
                  />
                </div>
              )}
              {filteredHistory.length === 0 ? (
                <p className="empty-text">No matching scan history available.</p>
              ) : (
                <div className="recent-list">
                  {filteredHistory.map((scan) => (
                    <div key={scan.id} className="report-row">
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
                      <div className="report-actions">
                        <span className={`score-pill ${scan.score >= 90 ? 'good' : scan.score >= 70 ? 'warn' : 'bad'}`}>
                          {scan.score}%
                        </span>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => openScanReport(scan)}
                        >
                          Scanner
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => {
                            setReport(scan);
                            navigate('reports');
                          }}
                        >
                          Report
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })()}

        {activeTab === 'reports' && (() => {
          const activeReport = report || recentScans[0] || null;
          const sevCounts = activeReport
            ? activeReport.violations.reduce(
                (acc, v) => {
                  const k = v.impact || 'minor';
                  if (acc[k] !== undefined) acc[k] += 1;
                  return acc;
                },
                { critical: 0, serious: 0, moderate: 0, minor: 0 }
              )
            : { critical: 0, serious: 0, moderate: 0, minor: 0 };
          const maxSev = Math.max(1, ...Object.values(sevCounts));
          const ringColor = activeReport
            ? activeReport.score >= 90
              ? 'var(--success)'
              : activeReport.score >= 70
                ? 'var(--warning)'
                : 'var(--danger)'
            : 'var(--accent)';
          const circumference = 2 * Math.PI * 42;
          const dashOffset = activeReport
            ? circumference - (activeReport.score / 100) * circumference
            : circumference;

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <section className="panel" aria-label="Detailed Accessibility Results">
                <div className="panel-header">
                  <div>
                    <h2>Detailed Accessibility Results</h2>
                    <span className="panel-subtitle">Scores, charts, WCAG references &amp; remediation table</span>
                  </div>
                  {activeReport && (
                    <div className="report-actions">
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => downloadPdfReport(activeReport)}
                        style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
                      >
                        <Download size={14} />
                        <span>Download PDF</span>
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => downloadJsonReport(activeReport)}
                      >
                        <Download size={14} />
                        <span>JSON</span>
                      </button>
                    </div>
                  )}
                </div>

                {!activeReport ? (
                  <p className="empty-text">Run a scan first to view detailed accessibility results.</p>
                ) : (
                  <>
                    <div className="report-selector">
                      <label htmlFor="report-select">Selected Scan:</label>
                      <select
                        id="report-select"
                        className="setting-select"
                        value={activeReport.id}
                        onChange={(e) => {
                          const found = recentScans.find((s) => s.id === e.target.value);
                          if (found) setReport(found);
                        }}
                      >
                        {recentScans.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.url} ({s.score}% — {new Date(s.timestamp).toLocaleDateString()})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="results-overview-grid">
                      <div className="score-ring-card">
                        <svg width="110" height="110" viewBox="0 0 100 100" aria-label={`Score ${activeReport.score}%`}>
                          <circle cx="50" cy="50" r="42" fill="none" stroke="var(--bg-card)" strokeWidth="10" />
                          <circle
                            cx="50"
                            cy="50"
                            r="42"
                            fill="none"
                            stroke={ringColor}
                            strokeWidth="10"
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            strokeDashoffset={dashOffset}
                            transform="rotate(-90 50 50)"
                          />
                          <text x="50" y="54" textAnchor="middle" fill="var(--text-primary)" fontSize="20" fontWeight="700">
                            {activeReport.score}%
                          </text>
                        </svg>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '1.05rem' }}>Overall Score</div>
                          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                            {activeReport.summary.passes} passed · {activeReport.summary.violations} failed
                          </div>
                        </div>
                      </div>

                      <div className="stats-bars" style={{ justifyContent: 'center' }}>
                        {(['critical', 'serious', 'moderate', 'minor']).map((level) => {
                          const count = sevCounts[level];
                          const pct = Math.round((count / maxSev) * 100);
                          const isSelected = reportSeverityFilter === level;
                          return (
                            <button
                              key={level}
                              type="button"
                              className={`stat-row interactive-bar ${isSelected ? 'selected' : ''}`}
                              onClick={() => setReportSeverityFilter(isSelected ? 'all' : level)}
                              title={`Click to ${isSelected ? 'clear' : 'filter'} ${level} issues`}
                              style={{ background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', padding: '0.25rem 0.4rem', borderRadius: '0.375rem' }}
                            >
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
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {recentScans.length > 1 && (
                      <div style={{ marginBottom: '1.75rem', padding: '1.1rem 1.25rem', background: 'var(--bg-card)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                          <strong style={{ fontSize: '0.92rem' }}>Scan Score Comparison</strong>
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Click a bar to inspect</span>
                        </div>
                        <div className="score-chart-grid" role="group" aria-label="Scan score comparison chart">
                          {recentScans.slice(0, 6).map((s) => {
                            const active = s.id === activeReport.id;
                            return (
                              <button
                                key={s.id}
                                type="button"
                                className={`score-bar-col ${active ? 'active' : ''}`}
                                onClick={() => {
                                  setReport(s);
                                  setReportSeverityFilter('all');
                                }}
                                title={`${s.url}: ${s.score}%`}
                              >
                                <span className="score-bar-val">{s.score}%</span>
                                <div className="score-bar-track">
                                  <div
                                    className={`score-bar-fill ${s.score >= 90 ? 'good' : s.score >= 70 ? 'warn' : 'bad'}`}
                                    style={{ height: `${Math.max(10, s.score)}%` }}
                                  />
                                </div>
                                <span className="score-bar-label">{s.url.replace(/^https?:\/\//, '').slice(0, 14)}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="table-wrapper">
                      <table className="results-table">
                        <thead>
                          <tr>
                            <th>Issue</th>
                            <th>Severity</th>
                            <th>Elements</th>
                            <th>WCAG Reference</th>
                            <th>Recommendation</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(() => {
                            const rows = activeReport.violations.filter(
                              (v) => reportSeverityFilter === 'all' || (v.impact || 'minor') === reportSeverityFilter
                            );
                            if (rows.length === 0) {
                              return (
                                <tr>
                                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--success)' }}>
                                    No violations detected for this filter.
                                  </td>
                                </tr>
                              );
                            }
                            return rows.map((v) => {
                              const fix = getCodeFixSuggestion(v);
                              return (
                                <tr key={v.id}>
                                  <td>
                                    <strong>{v.help}</strong>
                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{v.id}</div>
                                  </td>
                                  <td>
                                    <span className={`badge ${v.impact || 'minor'}`}>{v.impact || 'minor'}</span>
                                  </td>
                                  <td>{v.nodes}</td>
                                  <td>
                                    <a href={v.helpUrl} target="_blank" rel="noreferrer" className="violation-link">
                                      <span>Docs</span>
                                      <ExternalLink size={13} />
                                    </a>
                                  </td>
                                  <td>
                                    <code style={{ fontSize: '0.78rem', color: 'var(--accent)' }}>{fix.label}</code>
                                  </td>
                                </tr>
                              );
                            });
                          })()}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            </div>
          );
        })()}

        {activeTab === 'settings' && (
          <section className="panel" aria-label="Settings">
            <div className="panel-header">
              <div>
                <h2>Audit &amp; Display Settings</h2>
                <span className="panel-subtitle">Theme and display preferences saved locally</span>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSettings(DEFAULT_SETTINGS)}
              >
                Reset Defaults
              </button>
            </div>
            <div className="settings-list">
              <div className="setting-row">
                <div>
                  <strong>Theme Mode</strong>
                  <p>Switch between dark and light interface themes.</p>
                </div>
                <select
                  className="setting-select"
                  value={settings.theme}
                  onChange={(e) => setSettings((s) => ({ ...s, theme: e.target.value }))}
                  aria-label="Theme Mode"
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                </select>
              </div>

              <div className="setting-row">
                <div>
                  <strong>Compact Display Mode</strong>
                  <p>Use tighter padding and spacing across cards and tables.</p>
                </div>
                <input
                  type="checkbox"
                  className="setting-checkbox"
                  checked={settings.compactMode}
                  onChange={(e) => setSettings((s) => ({ ...s, compactMode: e.target.checked }))}
                  aria-label="Compact Display Mode"
                />
              </div>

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
