# AccessAudit

A full-stack **Web Accessibility Checker** built with React, Vite, Express, `jsdom`, and `axe-core`.

## Features

- **Dashboard**: Overview metrics (average score, recent scans, violations, passed checks) and severity breakdown.
- **URL Scanner**: Automated WCAG 2.1 auditing with `axe-core`, image `alt` checks, keyboard accessibility checks, form label checks, code-level HTML/CSS fix suggestions, and WCAG 2.1 principle breakdown.
- **WCAG Colour Contrast Checker**: Real-time foreground/background contrast ratio calculator (AA/AAA) with accessible color suggestions.
- **Scan History**: Searchable local history with one-click report reopening.
- **Detailed Reports & Exports**: Interactive score ring, severity/score charts, remediation table, **PDF** export (`jsPDF`), and **JSON** export.
- **Settings**: Dark/Light theme, compact display mode, WCAG target standard, and history preferences.

## Project Structure

```
AccessAudit/
├── backend/          # Express API + axe-core accessibility engine
│   ├── src/
│   │   └── index.js
│   ├── .env.example
│   └── package.json
├── frontend/         # React + Vite web interface
│   ├── src/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
└── package.json      # Root scripts to run frontend & backend
```

## Setup & Execution

1. **Install dependencies** (from `AccessAudit/`):
   ```bash
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```

2. **Configure environment** (optional, defaults are pre-configured in `backend/.env`):
   ```env
   PORT=5000
   CORS_ORIGIN=http://localhost:5173
   ```

3. **Start development servers** (frontend + backend):
   ```bash
   npm run dev
   ```
   - **Frontend**: `http://localhost:5173` (proxies `/api` to `http://localhost:5000`)
   - **Backend**: `http://localhost:5000` (`GET /api/health`, `POST /api/audit`)

4. **Production build**:
   ```bash
   npm run build
   npm start
   ```
