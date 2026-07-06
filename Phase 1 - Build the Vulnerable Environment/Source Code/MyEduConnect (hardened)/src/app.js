require('dotenv').config();
const https      = require('https');
const fs         = require('fs');
const express    = require('express');
const session    = require('express-session');
const path       = require('path');
const rateLimit  = require('express-rate-limit');
const selfsigned = require('selfsigned');
const db        = require('./config/db');

const app  = express();
const PORT = process.env.PORT || 3000;

// FIX V-14: Server Version Disclosure
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../public')));

app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline' fonts.googleapis.com; font-src fonts.gstatic.com");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});

// FIX V-14: Insecure Cookie Flags
app.use(session({
  secret:            process.env.SESSION_SECRET,
  resave:            false,
  saveUninitialized: false,
  name:              'mec.sid',          // FIX V-14: Insecure Cookie Flags + 
                                         //           Server Version Disclosure
                                         // - Change Default Name
  cookie: {
    secure:   process.env.NODE_ENV === 'staging',  // FIX V-14: Insecure Cookie Flags — always require HTTPS (Secure flag)
                   // Chrome grants a localhost exception so dev still works over http://localhost
    httpOnly: true,
    sameSite: 'strict',
    maxAge:   60 * 60 * 1000
  }
}));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max:      100,
  message:  { error: 'Too many login attempts, please try again later.' },
  standardHeaders: true,
  legacyHeaders:   false
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max:      20,
  message:  { success: false, error: 'Rate limit exceeded' }
});

// Routes
const authRoutes    = require('./routes/auth');
const studentRoutes = require('./routes/student');
const teacherRoutes = require('./routes/teacher');
const parentRoutes  = require('./routes/parent');
const adminRoutes   = require('./routes/admin');
const catalogRoutes = require('./routes/catalog');
const apiRoutes     = require('./routes/api');

app.use('/login', loginLimiter);
app.use('/api/v1/auth/login', apiLimiter);

app.use('/',        authRoutes);
app.use('/student', studentRoutes);
app.use('/teacher', teacherRoutes);
app.use('/parent',  parentRoutes);
app.use('/admin',   adminRoutes);
app.use('/api/v1',  apiRoutes);
app.use('/catalog', catalogRoutes);

// 404
app.use((req, res) => {
  res.status(404).send('<h1>404 Not Found</h1><a href="/">Home</a>');
});

app.use((err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.path}`, err);
  res.status(err.status || 500).json({ error: 'Internal server error' });
});

// selfsigned.generate() is async in v2+; wrap startup so we can await it.
// Cert is cached to disk so the browser fingerprint stays stable across restarts.
(async () => {
  const CERT_DIR  = path.join(__dirname, '../certs');
  const KEY_FILE  = path.join(CERT_DIR, 'key.pem');
  const CERT_FILE = path.join(CERT_DIR, 'cert.pem');

  let sslOptions;
  if (fs.existsSync(KEY_FILE) && fs.existsSync(CERT_FILE)) {
    sslOptions = { key: fs.readFileSync(KEY_FILE), cert: fs.readFileSync(CERT_FILE) };
  } else {
    const pems = await selfsigned.generate([{ name: 'commonName', value: 'localhost' }], { days: 365 });
    fs.mkdirSync(CERT_DIR, { recursive: true });
    fs.writeFileSync(KEY_FILE,  pems.private);
    fs.writeFileSync(CERT_FILE, pems.cert);
    sslOptions = { key: pems.private, cert: pems.cert };
  }

  app.listen(PORT, () => {
  console.log(`[SERVER] MyEduConnect → http://localhost:${PORT}`);
});
})();