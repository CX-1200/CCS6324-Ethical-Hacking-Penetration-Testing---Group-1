
require('dotenv').config();
const express  = require('express');
const session  = require('express-session');
const path     = require('path');
const db       = require('./config/db');


const app  = express();
const PORT = process.env.PORT || 3000;

// ─── Request parsing ───────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Static files ──────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, '../public')));

// ─── Session ───────────────────────────────────────────────────────────────
// VULN V-08 + V-05: insecure cookie flags, saveUninitialized=true
app.use(session({
  secret:            process.env.SESSION_SECRET,
  resave:            false,
  saveUninitialized: true,     // VULN V-05: session for every visitor
  cookie: {
    secure:   false,            // VULN V-08: works over HTTP
    httpOnly: false,            // VULN V-02 related: JS can read cookie
    maxAge:   24 * 60 * 60 * 1000
  }
}));

// REST API v1
const apiRoutes = require('./routes/api');

// ─── Routes ────────────────────────────────────────────────────────────────
const authRoutes    = require('./routes/auth');
const studentRoutes = require('./routes/student');
const teacherRoutes = require('./routes/teacher');
const parentRoutes  = require('./routes/parent');
const adminRoutes   = require('./routes/admin');
const catalogRoutes = require('./routes/catalog');

app.use('/',        authRoutes);
app.use('/student', studentRoutes);
app.use('/teacher', teacherRoutes);
app.use('/parent',  parentRoutes);
app.use('/admin',   adminRoutes);
app.use('/api/v1', apiRoutes);
app.use('/catalog', catalogRoutes);

// ─── 404 Handler ───────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).send(`
    <!DOCTYPE html><html><head><meta charset="UTF-8"><title>404</title>
    <style>body{font-family:sans-serif;background:#0d1117;color:#e6edf3;
      display:flex;flex-direction:column;align-items:center;justify-content:center;
      height:100vh;gap:.5rem}
    h1{color:#f85149;font-size:3rem;margin:0}
    p{color:#8b949e} a{color:#58a6ff}</style></head>
    <body>
      <h1>404</h1>
      <p>Page not found: <code>${req.method} ${req.path}</code></p>
      <a href="/">← Go home</a>
    </body></html>
  `);
});

// ─── Global Error Handler ──────────────────────────────────────────────────
// VULN V-07: stack trace + internal path + SQL detail exposed to client
// ✅ Real fix: only return generic message; log details to server log file only
app.use((err, req, res, next) => {
  // Always log full error server-side
  console.error(`[ERROR] ${req.method} ${req.path}`, err);

  // V-07: expose everything to client (intentional vuln)
  res.status(err.status || 500).json({
    error:   err.message,           // internal error detail
    stack:   err.stack,             // file paths + line numbers
    path:    req.path,
    method:  req.method
  });
});

// ─── Start ─────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`[SERVER] MyEduConnect → http://localhost:${PORT}`);
  console.log(`[SERVER] Vulnerable Lab Mode — DO NOT USE IN PRODUCTION`);
});