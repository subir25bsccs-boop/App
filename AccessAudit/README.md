# AccessAudit

A web accessibility checker built with React, Vite, Express, and `axe-core`.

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

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```
2. Start development servers:
   ```bash
   npm run dev
   ```
   - Frontend: http://localhost:5173
   - Backend: http://localhost:5000
